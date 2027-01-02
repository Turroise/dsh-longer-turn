#!/usr/bin/env bash
# Roll back the active installation made by install.sh.
# Validates the shadow runtime marker before mutating profile files, restores
# profile package.json / cordis.patch.yml backups, removes package-created
# profile links and the package-owned shadow runtime, and cleans staged runtime
# files under `$DSH_HOME/longer-turn` (or legacy `$DSH_HOME/turn-resident`).
# Preserves `watcher-state/` across rollback unless `--purge` is passed.
# Refuses the real ~/.dsh unless --allow-real-profile is given.
#
# Usage: rollback.sh --dsh-home <dir> [--allow-real-profile] [--purge]
set -euo pipefail

DSH_HOME_ARG=""
ALLOW_REAL=0
PURGE=0
while [ "$#" -gt 0 ]; do
  case "$1" in
    --dsh-home) DSH_HOME_ARG=${2:?}; shift 2 ;;
    --allow-real-profile) ALLOW_REAL=1; shift ;;
    --purge) PURGE=1; shift ;;
    -h|--help) sed -n '2,10p' "$0"; exit 2 ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
done
[ -n "$DSH_HOME_ARG" ] || { echo "--dsh-home is required" >&2; exit 2; }

REAL_DSH=$(python3 - <<'PY'
import os
print(os.path.realpath(os.path.expanduser('~/.dsh')))
PY
)
DSH_HOME=$(python3 - "$DSH_HOME_ARG" <<'PY'
import os, sys
print(os.path.realpath(os.path.abspath(os.path.expanduser(sys.argv[1]))))
PY
)
case "$DSH_HOME" in
  "$REAL_DSH"|"$REAL_DSH"/*)
    if [ "$ALLOW_REAL" != 1 ] || [ "$DSH_HOME" != "$REAL_DSH" ]; then
      echo "refusing to roll back real ~/.dsh without --allow-real-profile: $DSH_HOME" >&2; exit 3
    fi
    ;;
  "/") echo "refusing /" >&2; exit 3 ;;
esac

found=0
if [ -f "$DSH_HOME/longer-turn/install-state.json" ]; then
  ROOTS=("$DSH_HOME/longer-turn")
elif [ -f "$DSH_HOME/turn-resident/install-state.json" ]; then
  ROOTS=("$DSH_HOME/turn-resident")
else
  ROOTS=()
fi
for root in "${ROOTS[@]}"; do
  STATE="$root/install-state.json"
  found=1
  python3 - "$STATE" "$PURGE" <<'PY'
import json, os, shutil, sys
state_path = sys.argv[1]
purge = sys.argv[2] == '1'
state = json.load(open(state_path))
dsh_home = state['dshHome']
profile_dir = state['profileDir']
bk = state['backupDir']
root = os.path.dirname(state_path)

def remove(path):
    if os.path.islink(path) or os.path.isfile(path):
        os.unlink(path)
    elif os.path.isdir(path):
        shutil.rmtree(path)

# 0) Validate shadow marker BEFORE mutating any profile file or symlink.
shadow = state.get('shadow')
if shadow and os.path.isdir(shadow):
    marker = os.path.join(shadow, '.turn-resident-shadow')
    if not os.path.isfile(marker):
        raise SystemExit(f"refusing to remove shadow without package marker: {shadow}")

# 1) Restore profile files
for name, had in [('package.json', state.get('hadPackageJson')), ('cordis.patch.yml', state.get('hadCordisPatch'))]:
    dest = os.path.join(profile_dir, name)
    src = os.path.join(bk, name)
    if had and os.path.isfile(src):
        shutil.copy2(src, dest)
    elif not had:
        if os.path.islink(dest) or os.path.isfile(dest):
            os.unlink(dest)

# 2) Remove package-created profile node_modules links
for link in state.get('createdLinks', []):
    if os.path.islink(link):
        os.unlink(link)

# 3) Remove package-owned shadow runtime
if shadow and os.path.isdir(shadow):
    shutil.rmtree(shadow)

# 4) Remove staged package/runtime + backups + state; preserve watcher-state unless --purge.
watcher_state = os.path.join(root, 'watcher-state')
watcher_preserved = False
if purge or not os.path.isdir(watcher_state):
    remove(root)
else:
    for entry in os.listdir(root):
        if entry == 'watcher-state':
            continue
        remove(os.path.join(root, entry))
    if not os.listdir(watcher_state):
        remove(root)
    else:
        watcher_preserved = True

print(json.dumps({
    'ok': True,
    'rolledBack': dsh_home,
    'root': root,
    'profile': state.get('profile'),
    'shadowRemoved': shadow or None,
    'watcherStatePreserved': watcher_preserved,
}))
PY
done
if [ "$found" = 0 ]; then
  echo "no dsh-longer-turn or legacy turn-resident install-state.json under $DSH_HOME (nothing to roll back)"
fi
