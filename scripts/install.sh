#!/usr/bin/env bash
# dsh-longer-turn package installer.
#
# Installs the self-contained `dsh-longer-turn` DSH bundle package (kernel
# overlay, Host plugins turn-resident + turn-watcher/sentinel compat, rebuilt
# ui-chat) into a DSH profile, links it into the profile node_modules, adds it
# to `dsh.profile.bundles` so it is listed and manageable in Plugins, and
# writes only the extra isolated-test rows (deterministic model, scripted
# adapter, extra inserts, preserved ui-chat settings) into the profile patch.
# Never writes the installed DSH package. Isolated targets are the default;
# installing into the real ~/.dsh requires --allow-real-profile.
#
# Usage:
#   install.sh --dsh-home <isolated-dir> --profile <web|headless> [options]
#
# Options:
#   --shadow <dir>             create a disposable shadow runtime there with the
#                              patched ui-chat package (required for UI folding
#                              unless the caller replaces ui-chat another way)
#   --fresh-profile            reset the isolated profile bundle list (and patch)
#                              to base + target profile (+ optional bundles)
#   --upgrade                  upgrade an existing longer-turn / legacy
#                              turn-resident install in this DSH_HOME in place:
#                              take a backup of the CURRENT profile, strip only
#                              the installer-generated patch block (preserving
#                              every other profile change), then install this
#                              version. The legacy root stays on disk so a
#                              rollback restores a usable previous install.
#   --with-theme               mount real dsh-claude-style 0.23.2-0.23.5 read-only
#   --with-genui               mount real @changfenhuang/dsh-genui read-only
#   --with-workspace-changes   mount official @deepseek-ai/dsh-workspace-changes
#   --deterministic            scripted-model oriented isolated profile: disable
#                              title/instruction LLM plugins, uncompressed session
#                              log, agent-default-model = scripted/scripted-model
#   --scripted-adapter <path>  insert a scripted LLM adapter Host plugin
#   --extra-insert <id>=<path> insert an extra Host plugin (repeatable)
#   --dsh-install <dir>        DSH 0.4.0-rc.2 install (default env DSH_INSTALL_DIR)
#   --real-profile-modules <d> read-only source of real profile plugins
#   --theme-dir <dir>          override path of dsh-claude-style
#   --genui-dir <dir>          override path of @changfenhuang/dsh-genui
#   --allow-real-profile       explicitly allow installing into the real ~/.dsh
#                              (web profile only, no --fresh-profile/--shadow)
#   --keep-residual-config     do not clean residual `config:` on profile
#                              `turn-resident` rows; report them and fail
set -euo pipefail

SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd)
PKG_ROOT=$(cd "$SCRIPT_DIR/.." && pwd)
DSH_INSTALL_DIR=${DSH_INSTALL_DIR:-}
REAL_DSH=$(python3 - <<'PY'
import os
print(os.path.realpath(os.path.expanduser('~/.dsh')))
PY
)
REAL_PROFILE_MODULES=${REAL_PROFILE_MODULES:-$REAL_DSH/profiles/web/node_modules}

DSH_HOME_ARG=""
PROFILE=web
SHADOW=""
FRESH=0
DETERMINISTIC=0
WITH_THEME=0
WITH_GENUI=0
WITH_WS=0
SCRIPTED_ADAPTER=""
THEME_DIR=""
GENUI_DIR=""
EXTRA_INSERTS=()
ALLOW_REAL=0
UPGRADE=0
KEEP_RESIDUAL_CONFIG=0

usage() { awk 'NR>1 && /^set -euo pipefail$/{exit} NR>1{print}' "$0"; exit 2; }

while [ "$#" -gt 0 ]; do
  case "$1" in
    --dsh-home) DSH_HOME_ARG=${2:?}; shift 2 ;;
    --profile) PROFILE=${2:?}; shift 2 ;;
    --shadow) SHADOW=${2:?}; shift 2 ;;
    --fresh-profile) FRESH=1; shift ;;
    --upgrade) UPGRADE=1; shift ;;
    --deterministic) DETERMINISTIC=1; shift ;;
    --with-theme) WITH_THEME=1; shift ;;
    --with-genui) WITH_GENUI=1; shift ;;
    --with-workspace-changes) WITH_WS=1; shift ;;
    --scripted-adapter) SCRIPTED_ADAPTER=${2:?}; shift 2 ;;
    --extra-insert) EXTRA_INSERTS+=("${2:?}"); shift 2 ;;
    --dsh-install) DSH_INSTALL_DIR=${2:?}; shift 2 ;;
    --real-profile-modules) REAL_PROFILE_MODULES=${2:?}; shift 2 ;;
    --theme-dir) THEME_DIR=${2:?}; shift 2 ;;
    --genui-dir) GENUI_DIR=${2:?}; shift 2 ;;
    --allow-real-profile) ALLOW_REAL=1; shift ;;
    --keep-residual-config) KEEP_RESIDUAL_CONFIG=1; shift ;;
    -h|--help) usage ;;
    *) echo "unknown option: $1" >&2; usage ;;
  esac
done

[ -n "$DSH_HOME_ARG" ] || { echo "--dsh-home is required" >&2; exit 2; }
case "$PROFILE" in web|headless) ;; *) echo "unsupported profile: $PROFILE (web|headless)" >&2; exit 2 ;; esac
if [ -z "$DSH_INSTALL_DIR" ]; then
  NPM_ROOT=$(npm root -g 2>/dev/null || true)
  if [ -n "$NPM_ROOT" ] && [ -f "$NPM_ROOT/@deepseek-ai/dsh/package.json" ]; then
    DSH_INSTALL_DIR="$NPM_ROOT/@deepseek-ai/dsh"
  elif command -v dsh >/dev/null 2>&1; then
    DSH_BIN_REAL=$(python3 - "$(command -v dsh)" <<'PY'
import os, sys
print(os.path.realpath(sys.argv[1]))
PY
)
    DSH_INSTALL_DIR=$(cd "$(dirname "$DSH_BIN_REAL")/.." 2>/dev/null && pwd || true)
  fi
fi
[ -n "$DSH_INSTALL_DIR" ] || { echo "DSH installation not found; pass --dsh-install <dir> or set DSH_INSTALL_DIR" >&2; exit 2; }


abs_of() {
  python3 - "$1" <<'PY'
import os, sys
print(os.path.realpath(os.path.abspath(os.path.expanduser(sys.argv[1]))))
PY
}

DSH_HOME=$(abs_of "$DSH_HOME_ARG")
DSH_INSTALL=$(abs_of "$DSH_INSTALL_DIR")
if [ -d "$DSH_INSTALL/node_modules/@deepseek-ai" ]; then DSH_NODE_MODULES="$DSH_INSTALL/node_modules"; else DSH_NODE_MODULES=$(cd "$DSH_INSTALL/../.." && pwd); fi
case "$DSH_HOME" in
  "$REAL_DSH"|"$REAL_DSH"/*)
    if [ "$ALLOW_REAL" != 1 ]; then
      echo "refusing to target real ~/.dsh: $DSH_HOME (pass --allow-real-profile for an approved live install)" >&2; exit 3
    fi
    if [ "$DSH_HOME" != "$REAL_DSH" ] || [ "$PROFILE" != web ] || [ "$FRESH" = 1 ] || [ "$DETERMINISTIC" = 1 ] || [ -n "$SHADOW" ]; then
      echo "--allow-real-profile requires the real ~/.dsh root, profile web, and no --fresh-profile/--deterministic/--shadow" >&2; exit 3
    fi
    ;;
  "$DSH_INSTALL"|"$DSH_INSTALL"/*) echo "refusing to target installed DSH tree: $DSH_HOME" >&2; exit 3 ;;
esac
[ "$DSH_HOME" != "/" ] || { echo "refusing / as DSH_HOME" >&2; exit 3; }
if [ -n "$SHADOW" ]; then
  SHADOW=$(abs_of "$SHADOW")
  case "$SHADOW" in
    "$REAL_DSH"|"$REAL_DSH"/*) echo "refusing shadow inside real ~/.dsh: $SHADOW" >&2; exit 3 ;;
    "$DSH_INSTALL"|"$DSH_INSTALL"/*) echo "refusing shadow inside installed DSH tree: $SHADOW" >&2; exit 3 ;;
  esac
  if [ -d "$SHADOW" ] && [ -n "$(ls -A "$SHADOW" 2>/dev/null || true)" ] && [ ! -f "$SHADOW/.turn-resident-shadow" ]; then
    echo "refusing to overwrite non-package directory with --shadow: $SHADOW" >&2; exit 3
  fi
fi

BUNDLE_NAME="dsh-longer-turn"
BUNDLE_SRC="$PKG_ROOT/plugin-package/$BUNDLE_NAME"
INSTALL_ROOT="$DSH_HOME/longer-turn"
LEGACY_ROOT="$DSH_HOME/turn-resident"
STAGED_BUNDLE="$INSTALL_ROOT/plugin/$BUNDLE_NAME"
[ -f "$BUNDLE_SRC/package.json" ] || { echo "bundle package missing: $BUNDLE_SRC" >&2; exit 8; }
LEGACY_WATCH_BACKUP=""
UPGRADED_FROM=""
PATCH_STATE=""
if [ -f "$INSTALL_ROOT/install-state.json" ]; then
  if [ "$UPGRADE" = 1 ]; then
    UPGRADED_FROM="longer-turn"
    PATCH_STATE="$INSTALL_ROOT/install-state.json"
  else
    echo "already installed at $DSH_HOME; run rollback.sh first, pass --upgrade, or use a fresh isolated DSH_HOME" >&2
    exit 5
  fi
elif [ -f "$LEGACY_ROOT/install-state.json" ]; then
  if [ "$UPGRADE" = 1 ]; then
    UPGRADED_FROM="legacy"
    PATCH_STATE="$LEGACY_ROOT/install-state.json"
    # Preserve watcher/sentinel state from the legacy layout. Do NOT restore
    # the legacy backup wholesale: the profile may have changed since then.
    # The legacy root is left in place so rollback.sh can restore the
    # pre-upgrade profile and the previous install stays usable.
    if [ -d "$LEGACY_ROOT/watcher-state" ]; then
      LEGACY_WATCH_BACKUP=$(mktemp -d)
      cp -a "$LEGACY_ROOT/watcher-state/." "$LEGACY_WATCH_BACKUP/"
    fi
  else
    echo "already installed (legacy layout) at $DSH_HOME; run rollback.sh first, pass --upgrade, or use a fresh isolated DSH_HOME" >&2
    exit 5
  fi
fi

# ---- version pins & manifest verification ---------------------------------
python3 - "$PKG_ROOT" "$DSH_INSTALL" "$WITH_THEME" "$THEME_DIR" "$GENUI_DIR" <<'PY'
import hashlib, json, os, sys
pkg, dsh, with_theme, theme_dir, genui_dir = sys.argv[1:6]
manifest = json.load(open(os.path.join(pkg, 'manifest.json')))
pins = manifest['pins']
def ver(p):
    return json.load(open(os.path.join(p, 'package.json')))['version']
actual = ver(dsh)
if actual != pins['dsh']:
    raise SystemExit(f"DSH version mismatch: required {pins['dsh']}, found {actual}")
for entry in manifest['files']:
    path = os.path.join(pkg, entry['path'])
    if not os.path.isfile(path):
        raise SystemExit(f"manifest file missing: {entry['path']}")
    digest = hashlib.sha256(open(path, 'rb').read()).hexdigest()
    if digest != entry['sha256']:
        raise SystemExit(f"manifest hash mismatch: {entry['path']}")
nm = os.path.join(dsh, 'node_modules')
if not os.path.isdir(os.path.join(nm, '@deepseek-ai')):
    nm = os.path.dirname(os.path.dirname(dsh))
for pkg_name in ('dsh-agent-loop', 'dsh-timeline', 'dsh-client-ui-chat'):
    pkg_json = os.path.join(nm, '@deepseek-ai', pkg_name, 'package.json')
    if os.path.isfile(pkg_json):
        found_ver = ver(os.path.join(nm, '@deepseek-ai', pkg_name))
        if found_ver != pins['dsh']:
            raise SystemExit(f"upstream {pkg_name} version mismatch: required {pins['dsh']}, found {found_ver}")
if manifest.get('upstream', {}).get('agentLoopSha256'):
    src = os.path.join(nm, '@deepseek-ai', 'dsh-agent-loop', 'lib', 'index.js')
    digest = hashlib.sha256(open(src, 'rb').read()).hexdigest()
    if digest != manifest['upstream']['agentLoopSha256']:
        raise SystemExit(f"installed dsh-agent-loop upstream hash differs from pinned {pins['dsh']} baseline")
print(f"pins ok: dsh={actual}; manifest files={len(manifest['files'])}")
PY

# Verify the packaged patched kernel reproduces from installed original + patch.
TMPK=$(mktemp)
BLOCK=""
MIGRATED=""
cleanup_tmp() {
  rm -f "${TMPK:-}" "${BLOCK:-}" "${MIGRATED:-}"
  if [ -n "${LEGACY_WATCH_BACKUP:-}" ] && [ -d "$LEGACY_WATCH_BACKUP" ]; then
    rm -rf "$LEGACY_WATCH_BACKUP"
  fi
}
trap cleanup_tmp EXIT
DSH_INSTALL_DIR="$DSH_INSTALL" bash "$PKG_ROOT/payload/kernel/apply.sh" "$TMPK" >/dev/null
if ! cmp -s "$TMPK" "$PKG_ROOT/payload/kernel/agent-loop-0.4.0-rc.2/lib/index.js"; then
  echo "kernel overlay does not match installed original + packaged patch" >&2; exit 6
fi

# ---- shadow runtime --------------------------------------------------------
if [ -n "$SHADOW" ]; then
  node "$PKG_ROOT/scripts/make-shadow.mjs" --out "$SHADOW" --dsh-install "$DSH_INSTALL" --ui-chat "$PKG_ROOT/payload/ui/ui-chat"
fi

# ---- stage the dsh-longer-turn bundle under isolated DSH_HOME --------------
mkdir -p "$INSTALL_ROOT/plugin" "$INSTALL_ROOT/backups" "$INSTALL_ROOT/watcher-state"
if [ -n "$LEGACY_WATCH_BACKUP" ] && [ -d "$LEGACY_WATCH_BACKUP" ]; then
  cp -a "$LEGACY_WATCH_BACKUP/." "$INSTALL_ROOT/watcher-state/"
  rm -rf "$LEGACY_WATCH_BACKUP"
  LEGACY_WATCH_BACKUP=""
fi
if [ -n "$SHADOW" ]; then
  LINK_NM="$SHADOW/node_modules"
else
  LINK_NM="$DSH_NODE_MODULES"
fi
rm -rf "$STAGED_BUNDLE"
cp -a "$BUNDLE_SRC" "$STAGED_BUNDLE"
# The bundle's payload imports @deepseek-ai/* from the running DSH (or the
# shadow runtime in shadow mode). Resolve them through this staged link; the
# package's own manifest/node_modules in the source tree are never touched.
ln -sfn "$LINK_NM" "$STAGED_BUNDLE/node_modules"

# The bundle's Host row must not carry a config: override; a patch-level
# config on `turn-resident` makes the settings page fail to save
# ("overridden by a home patch or command-line overlay"). Defaults come from
# the Host Config schema.
BUNDLE_PATCH="$STAGED_BUNDLE/cordis.patch.yml"
if [ -f "$BUNDLE_PATCH" ]; then
  if ! BUNDLE_CFG_JSON=$(python3 "$SCRIPT_DIR/profile-migrate.py" --check --patch "$BUNDLE_PATCH"); then
    echo "ERROR: bundle cordis.patch.yml has a config: override on the turn-resident row." >&2
    echo "       Remove it (defaults come from Host Config schema): $BUNDLE_CFG_JSON" >&2
    exit 8
  fi
fi

# ---- profile init ----------------------------------------------------------
BIN="$DSH_INSTALL/lib/bin.js"
[ -n "$SHADOW" ] && BIN="$SHADOW/lib/bin.js"
PROFILE_DIR="$DSH_HOME/profiles/$PROFILE"
if [ ! -f "$PROFILE_DIR/package.json" ]; then
  DSH_HOME="$DSH_HOME" node "$BIN" --profile "$PROFILE" --help >/dev/null 2>&1 || {
    echo "profile init failed (profile=$PROFILE, dshHome=$DSH_HOME)" >&2; exit 7
  }
fi
[ -f "$PROFILE_DIR/package.json" ] || { echo "profile not initialized: $PROFILE_DIR" >&2; exit 7; }

TS=$(date -u +%Y%m%dT%H%M%SZ)
if [ "$ALLOW_REAL" = 1 ]; then
  BK="$PROFILE_DIR/backups-longer-turn/$TS"
else
  BK="$INSTALL_ROOT/backups/$TS"
fi
# Keep backups append-only: rapid re-installs within the same second must not
# overwrite an existing snapshot (on upgrade the state may still point at it).
BK_BASE="$BK"
_n=1
while [ -e "$BK" ]; do
  BK="$BK_BASE-$_n"
  _n=$((_n + 1))
done
mkdir -p "$BK"
HAD_PKG=0; HAD_PATCH=0
if [ -f "$PROFILE_DIR/package.json" ]; then cp -a "$PROFILE_DIR/package.json" "$BK/package.json"; HAD_PKG=1; fi
if [ -f "$PROFILE_DIR/cordis.patch.yml" ]; then cp -a "$PROFILE_DIR/cordis.patch.yml" "$BK/cordis.patch.yml"; HAD_PATCH=1; fi

# Home patch is read-only here: report a residual turn-resident config override
# so the user knows the settings page may be overridden. Never modify it.
HOME_PATCH="$DSH_HOME/cordis.patch.yml"
if [ -f "$HOME_PATCH" ]; then
  set +e
  HOME_CFG_JSON=$(python3 "$SCRIPT_DIR/profile-migrate.py" --check --patch "$HOME_PATCH")
  HOME_CFG_RC=$?
  set -e
  if [ "$HOME_CFG_RC" = 3 ]; then
    echo "WARNING: home patch $HOME_PATCH has a config: override on the turn-resident row;" >&2
    echo "         DSH settings/configEditor may reject saves for this bundle. Remove that config: block manually." >&2
    echo "         details (keys/line numbers only): $HOME_CFG_JSON" >&2
  elif [ "$HOME_CFG_RC" != 0 ]; then
    echo "WARNING: failed to inspect home patch $HOME_PATCH (exit=$HOME_CFG_RC); check it manually." >&2
  fi
fi

# Resolve optional read-only plugin packages before writing anything.
THEME_SRC=""; GENUI_SRC=""; WS_SRC=""
if [ "$WITH_THEME" = 1 ]; then
  THEME_SRC=$(abs_of "${THEME_DIR:-$REAL_PROFILE_MODULES/dsh-claude-style}")
  [ -f "$THEME_SRC/package.json" ] || { echo "theme package not found: $THEME_SRC" >&2; exit 8; }
  TV=$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["version"])' "$THEME_SRC/package.json")
  case "$TV" in 0.23.2|0.23.3|0.23.4|0.23.5) ;; *) echo "theme version mismatch: required 0.23.2/0.23.3/0.23.4/0.23.5, found $TV" >&2; exit 8 ;; esac
fi
if [ "$WITH_GENUI" = 1 ]; then
  GENUI_SRC=$(abs_of "${GENUI_DIR:-$REAL_PROFILE_MODULES/@changfenhuang/dsh-genui}")
  [ -f "$GENUI_SRC/package.json" ] || { echo "genui package not found: $GENUI_SRC" >&2; exit 8; }
fi
if [ "$WITH_WS" = 1 ]; then
  WS_SRC="$DSH_NODE_MODULES/@deepseek-ai/dsh-workspace-changes"
  [ -f "$WS_SRC/package.json" ] || { echo "workspace-changes package not found: $WS_SRC" >&2; exit 8; }
fi
if [ -n "$SCRIPTED_ADAPTER" ]; then
  SCRIPTED_ADAPTER=$(abs_of "$SCRIPTED_ADAPTER")
  [ -f "$SCRIPTED_ADAPTER" ] || { echo "scripted adapter not found: $SCRIPTED_ADAPTER" >&2; exit 8; }
fi
PARSED_EXTRA=()
for item in "${EXTRA_INSERTS[@]:-}"; do
  [ -n "$item" ] || continue
  id=${item%%=*}; path=${item#*=}
  [ "$id" != "$path" ] && [ -n "$id" ] && [ -n "$path" ] || { echo "bad --extra-insert: $item" >&2; exit 2; }
  path=$(abs_of "$path")
  [ -f "$path" ] || { echo "extra insert not found: $path" >&2; exit 8; }
  PARSED_EXTRA+=("$id=$path")
done

# Link optional packages into the isolated profile node_modules (read-only targets).
LINKED_JSON="[]"
link_pkg() {
  local name="$1" src="$2"
  local dest="$PROFILE_DIR/node_modules/$name"
  mkdir -p "$(dirname "$dest")"
  if [ ! -e "$dest" ] && [ ! -L "$dest" ]; then
    ln -s "$src" "$dest"
    LINKED_JSON=$(python3 -c 'import json,sys; a=json.loads(sys.argv[1]); a.append(sys.argv[2]); print(json.dumps(a))' "$LINKED_JSON" "$dest")
  fi
}
[ -n "$THEME_SRC" ] && link_pkg dsh-claude-style "$THEME_SRC"
[ -n "$GENUI_SRC" ] && link_pkg @changfenhuang/dsh-genui "$GENUI_SRC"
[ -n "$WS_SRC" ] && link_pkg @deepseek-ai/dsh-workspace-changes "$WS_SRC"
# Recreate the bundle link on upgrade so rollback records and removes it.
if [ -L "$PROFILE_DIR/node_modules/$BUNDLE_NAME" ]; then
  rm -f "$PROFILE_DIR/node_modules/$BUNDLE_NAME"
fi
link_pkg "$BUNDLE_NAME" "$STAGED_BUNDLE"

# Update isolated profile package.json (bundles/dependencies only).
python3 - "$PROFILE_DIR/package.json" "$PROFILE" "$FRESH" "$DETERMINISTIC" \
  "$THEME_SRC" "$GENUI_SRC" "$WS_SRC" "$BUNDLE_NAME" "$STAGED_BUNDLE" <<'PY'
import json, os, sys
path, profile, fresh, det, theme, genui, ws, bundle_name, bundle_dir = sys.argv[1:10]
pkg = json.load(open(path))
pkg.setdefault('dsh', {}).setdefault('profile', {})
base = ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-headless' if profile == 'headless' else '@deepseek-ai/dsh-web-app']
optional = []
if theme: optional.append('dsh-claude-style')
if genui: optional.append('@changfenhuang/dsh-genui')
if fresh == '1':
    bundles = base + optional
else:
    cur = list(pkg['dsh']['profile'].get('bundles') or base)
    bundles = cur + [b for b in optional if b not in cur]
if bundle_name not in bundles:
    bundles.append(bundle_name)
# Ensure dsh-longer-turn appears AFTER @deepseek-ai/dsh-timeline so the
# bundle's disable row for timeline-experimental takes effect.
tl_name = '@deepseek-ai/dsh-timeline'
if tl_name in bundles and bundle_name in bundles:
    if bundles.index(bundle_name) < bundles.index(tl_name):
        bundles.remove(bundle_name)
        bundles.append(bundle_name)
pkg['dsh']['profile']['bundles'] = bundles
deps = pkg.setdefault('dependencies', {})
if theme:
    try:
        deps['dsh-claude-style'] = json.load(open(os.path.join(theme, 'package.json')))['version']
    except Exception:
        deps['dsh-claude-style'] = '0.23.2'
if genui: deps['@changfenhuang/dsh-genui'] = '0.0.0-readonly-link'
if ws: deps['@deepseek-ai/dsh-workspace-changes'] = '0.4.0-rc.2'
deps[bundle_name] = 'link:' + bundle_dir
json.dump(pkg, open(path, 'w'), indent=2)
open(path, 'a').write('\n')
PY

# Compose the profile cordis.patch.yml additions. The dsh-longer-turn bundle
# layer itself now owns agent-loop/ui-chat replacement and the Host rows; the
# profile patch only carries scenario-specific extras and preserved user UI
# settings so the bundle stays independently manageable from Plugins.
PATCH_FILE="$PROFILE_DIR/cordis.patch.yml"
BLOCK=$(mktemp)
MIGRATED=""
UI_CONFIG_LINES=""
if [ "$FRESH" != 1 ] && [ "$PROFILE" = web ] && [ -f "$PATCH_FILE" ]; then
  UI_CONFIG_LINES=$(python3 - "$PATCH_FILE" <<'PY'
import re, sys
lines = open(sys.argv[1]).read().splitlines()
allowed = {'transcriptView', 'collapseTiming', 'foldedReplies', 'performanceUsage', 'linkOpening', 'residentProcess'}
found = []
seen = set()
id_re = re.compile(r"^-\s+id:\s*(['\"]?)(ui-chat|turn-resident-ui-chat)\1\s*(?:#.*)?$")
for i, line in enumerate(lines):
    if not id_re.match(line.strip()):
        continue
    j = i + 1
    while j < len(lines) and not lines[j].startswith('- ') and not lines[j].startswith('#'):
        j += 1
    block = lines[i:j]
    in_config = False
    cfg_indent = None
    for row in block[1:]:
        stripped = row.strip()
        if not stripped or stripped.startswith('#'):
            continue
        indent = len(row) - len(row.lstrip(' '))
        if not in_config:
            m = re.match(r'^config\s*:\s*(.*)$', stripped)
            if m:
                rest = m.group(1).strip()
                if rest.startswith('{'):
                    # Extract explicit keys from inline/flow map without synthesizing defaults.
                    for k, v in re.findall(r'([A-Za-z0-9_]+)\s*:\s*([^,}]+)', rest):
                        if k in allowed and k not in seen:
                            seen.add(k)
                            found.append(f'{k}: {v.strip()}')
                    break
                in_config = True
                cfg_indent = indent
            continue
        if indent <= cfg_indent:
            break
        if ':' in stripped:
            key = stripped.split(':', 1)[0].strip()
            if key in allowed and key not in seen:
                seen.add(key)
                found.append(stripped)
print('\n'.join(found))
PY
)
fi

EXTRA_ROWS=0
{
  if [ "$FRESH" = 1 ]; then
    echo "# Generated by dsh-longer-turn package install.sh (profile=$PROFILE, fresh isolated profile)"
  else
    echo "# ---- dsh-longer-turn package block (appended by install.sh) ----"
  fi
  if [ "$DETERMINISTIC" = 1 ]; then
    cat <<'YAML'
- id: session-title-llm
  disabled: true
- id: session-title
  disabled: true
- id: agent-instructions
  disabled: true
- id: agent-default-model
  config:
    provider: scripted
    model: scripted-model
- id: session-persistence-jsonl
  config:
    root: !!js dshHomePath('sessions')
    compression: none
- id: ui-settings-general
  name: "@deepseek-ai/dsh-client-ui-settings-general"
  config:
    welcomeNoticeVersion: 2026-09-28.1
YAML
    EXTRA_ROWS=1
  fi
  if [ -n "$UI_CONFIG_LINES" ]; then
    echo "- id: turn-resident-ui-chat"
    echo "  config:"
    printf '%s\n' "$UI_CONFIG_LINES" | sed 's/^/    /'
    EXTRA_ROWS=1
  fi
  INSERT_ROWS=""
  if [ "$WITH_WS" = 1 ]; then
    INSERT_ROWS+="    - id: workspace-changes"$'\n'"      name: \"@deepseek-ai/dsh-workspace-changes\""$'\n'
  fi
  if [ -n "$SCRIPTED_ADAPTER" ]; then
    INSERT_ROWS+="    - id: smoke-scripted-model"$'\n'"      name: \"$SCRIPTED_ADAPTER\""$'\n'
  fi
  for item in "${PARSED_EXTRA[@]:-}"; do
    [ -n "$item" ] || continue
    id=${item%%=*}; path=${item#*=}
    INSERT_ROWS+="    - id: $id"$'\n'"      name: \"$path\""$'\n'
  done
  if [ -n "$INSERT_ROWS" ]; then
    echo "- insert:"
    printf '%s' "$INSERT_ROWS"
    EXTRA_ROWS=1
  fi
} > "$BLOCK"

# Conservative in-place migration: strip ONLY installer-generated blocks from
# the current profile patch (preserving any later user/system edits), then
# append the new scenario block when needed. Never restores an old backup.
REMAIN_ENTRIES=0
if [ "$FRESH" != 1 ] && [ -f "$PATCH_FILE" ]; then
  MIGRATED=$(mktemp)
  MIG_ARGS=(--patch "$PATCH_FILE" --mode auto --output "$MIGRATED")
  MIG_ARGS+=(--removed-backup "$BK/turn-resident-config.removed.yml")
  if [ "$KEEP_RESIDUAL_CONFIG" = 1 ]; then
    MIG_ARGS+=(--keep-config)
  fi
  if [ -n "$PATCH_STATE" ] && [ -f "$PATCH_STATE" ]; then
    MIG_ARGS+=(--state "$PATCH_STATE")
  fi
  if ! MIG_JSON=$(python3 "$SCRIPT_DIR/profile-migrate.py" "${MIG_ARGS[@]}"); then
    echo "profile migration failed; profile patch left unchanged: $MIG_JSON" >&2
    exit 9
  fi
  python3 - "$MIG_JSON" <<'PY'
import json, sys
try:
    summary = json.loads(sys.argv[1])
except Exception as exc:
    raise SystemExit(f"invalid migration summary: {exc}")
if summary.get('turnResidentConfigRemoved'):
    removed = summary['turnResidentConfigRemoved']
    keys = sorted({k for r in removed for k in (r.get('keys') or [])})
    print(f"WARN: removed residual config override from turn-resident row (keys: {keys}); "
          f"backup: {summary.get('removedBackup')}", file=sys.stderr)
for w in summary.get('warnings') or []:
    print(f"NOTE: {w}", file=sys.stderr)
if not summary.get('ok'):
    unresolved = summary.get('turnResidentConfigUnresolved') or []
    if unresolved:
        locs = [f"{u.get('scope')}@line {u.get('idLine')} keys={u.get('keys')}" for u in unresolved]
        raise SystemExit(
            "profile migration left residual turn-resident config override in place: "
            + "; ".join(locs)
            + " — remove the config: block from the `- id: turn-resident` row "
              "(defaults come from Host Config schema); rerun with --keep-residual-config only for inspection")
    raise SystemExit(f"profile migration left turn-resident content in place: {summary.get('legacyRemaining')}")
PY
  REMAIN_ENTRIES=$(python3 -c 'import json,sys;print(json.loads(sys.argv[1])["remainingTopLevelEntries"])' "$MIG_JSON")
fi

if [ "$FRESH" = 1 ] || [ ! -f "$PATCH_FILE" ]; then
  if [ "$EXTRA_ROWS" = 1 ]; then
    cp "$BLOCK" "$PATCH_FILE"
  else
    printf '# Generated by dsh-longer-turn package install.sh (profile=%s, fresh isolated profile)\n[]\n' "$PROFILE" > "$PATCH_FILE"
  fi
else
  if [ "$EXTRA_ROWS" = 1 ]; then
    if [ "$REMAIN_ENTRIES" -gt 0 ]; then
      printf '\n' >> "$MIGRATED"
      cat "$BLOCK" >> "$MIGRATED"
    else
      cp "$BLOCK" "$MIGRATED"
    fi
  elif [ ! -s "$MIGRATED" ]; then
    printf '[]\n' > "$MIGRATED"
  fi
  cp "$MIGRATED" "$PATCH_FILE"
fi

# ---- install state for rollback --------------------------------------------
python3 - "$INSTALL_ROOT/install-state.json" "$DSH_HOME" "$PROFILE" "$PROFILE_DIR" "$SHADOW" "$DSH_INSTALL" "$BK" "$HAD_PKG" "$HAD_PATCH" "$LINKED_JSON" "$STAGED_BUNDLE" "$WITH_THEME" "$WITH_GENUI" "$WITH_WS" "$DETERMINISTIC" "$BUNDLE_NAME" "$UPGRADED_FROM" "$PATCH_STATE" <<'PY'
import json, os, sys, time
out, dsh_home, profile, profile_dir, shadow, dsh_install, bk, had_pkg, had_patch, links, bundle_dir, theme, genui, ws, det, bundle_name, upgraded_from, patch_state = sys.argv[1:19]
backup_dir = bk
snapshot_dir = None
merged_links = list(json.loads(links))
if upgraded_from == 'longer-turn' and patch_state and os.path.isfile(patch_state):
    # Reinstalling over an existing new-layout install: rollback must keep
    # targeting the original clean base (or the retained legacy state), and
    # keep all previously created symlinks tracked so rollback removes them.
    old = json.load(open(patch_state))
    snapshot_dir = bk
    backup_dir = old.get('backupDir', bk)
    had_pkg = '1' if old.get('hadPackageJson') else '0'
    had_patch = '1' if old.get('hadCordisPatch') else '0'
    upgraded_from = old.get('upgradedFrom') or ''
    seen_links = set()
    dedup = []
    for lk in list(old.get('createdLinks') or []) + merged_links:
        if lk and lk not in seen_links:
            seen_links.add(lk)
            dedup.append(lk)
    merged_links = dedup
state = {
  'version': 2,
  'tool': 'dsh-longer-turn-package',
  'installedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
  'dshHome': dsh_home,
  'profile': profile,
  'profileDir': profile_dir,
  'shadow': shadow or None,
  'dshInstall': dsh_install,
  'backupDir': backup_dir,
  'hadPackageJson': had_pkg == '1',
  'hadCordisPatch': had_patch == '1',
  'createdLinks': merged_links,
  'bundleName': bundle_name,
  'bundlePackageDir': bundle_dir,
  'runtimeDir': bundle_dir,
  'installRoot': dsh_home + '/longer-turn',
  'upgradedFrom': upgraded_from or None,
  'legacyRootRetained': upgraded_from == 'legacy',
  'options': {'theme': theme == '1', 'genui': genui == '1', 'workspaceChanges': ws == '1', 'deterministic': det == '1'},
}
if snapshot_dir:
    state['upgradeSnapshotDir'] = snapshot_dir
json.dump(state, open(out, 'w'), indent=2)
open(out, 'a').write('\n')
PY
if [ "$WITH_THEME" = 1 ]; then
  python3 - "$INSTALL_ROOT/install-state.json" "$THEME_SRC" <<'PY'
import json, sys
p, src = sys.argv[1:3]
s = json.load(open(p)); s['themeSource'] = src; json.dump(s, open(p, 'w'), indent=2); open(p, 'a').write('\n')
PY
fi

echo "installed $BUNDLE_NAME package into $DSH_HOME (profile=$PROFILE${SHADOW:+, shadow=$SHADOW})"
echo "  bundle:  $STAGED_BUNDLE"
echo "  backup:  $BK"
echo "  patch:   $PATCH_FILE"
echo "  state:   $INSTALL_ROOT/install-state.json"
