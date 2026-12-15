#!/usr/bin/env bash
# Roll back an installation made by install.sh.
# Restores the profile package.json / cordis.patch.yml backups, removes the
# staged runtime, package-created profile links, and the package-owned shadow
# runtime. Refuses the real ~/.dsh unless --allow-real-profile is given.
#
# Usage: rollback.sh --dsh-home <dir> [--allow-real-profile]
set -euo pipefail

DSH_HOME_ARG=""
ALLOW_REAL=0
while [ "$#" -gt 0 ]; do
  case "$1" in
    --dsh-home) DSH_HOME_ARG=${2:?}; shift 2 ;;
    --allow-real-profile) ALLOW_REAL=1; shift ;;
    -h|--help) sed -n '2,9p' "$0"; exit 2 ;;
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
INSTALL_ROOT="$DSH_HOME/turn-resident"
STATE="$INSTALL_ROOT/install-state.json"
if [ ! -f "$STATE" ]; then
  echo "no turn-resident install-state.json under $DSH_HOME (nothing to roll back)"
  exit 0
fi

python3 - "$STATE" <<'PY'
import json, os, shutil, sys
state_path = sys.argv[1]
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

# 1) restore profile files
for name, had in [('package.json', state.get('hadPackageJson')), ('cordis.patch.yml', state.get('hadCordisPatch'))]:
    dest = os.path.join(profile_dir, name)
    src = os.path.join(bk, name)
    if had and os.path.isfile(src):
        shutil.copy2(src, dest)
    elif not had:
        if os.path.islink(dest) or os.path.isfile(dest):
            os.unlink(dest)

# 2) remove package-created profile node_modules links
for link in state.get('createdLinks', []):
    if os.path.islink(link):
        os.unlink(link)

# 3) remove package-owned shadow runtime (only when marker is present)
shadow = state.get('shadow')
if shadow and os.path.isdir(shadow):
    marker = os.path.join(shadow, '.turn-resident-shadow')
    if os.path.isfile(marker):
        shutil.rmtree(shadow)
    else:
        raise SystemExit(f"refusing to remove shadow without package marker: {shadow}")

# 4) remove staged runtime + watcher/sentinel state + backups
remove(root)
print(json.dumps({'ok': True, 'rolledBack': dsh_home, 'profile': state.get('profile'), 'shadowRemoved': shadow or None}))
PY
