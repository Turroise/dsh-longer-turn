#!/usr/bin/env bash
# Reproduce the patched agent-loop bundle from the installed 0.4.0-rc.2 original
# plus the packaged unified diff. Writes only to the requested output path;
# never modifies the installed package.
# Usage: apply.sh <output-index.js>
set -euo pipefail

if [ "$#" -lt 1 ]; then
  echo "usage: $0 <output-index.js>" >&2
  exit 2
fi

HERE=$(cd "$(dirname "$0")" && pwd)
DSH_INSTALL_DIR=${DSH_INSTALL_DIR:-}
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
[ -n "$DSH_INSTALL_DIR" ] || { echo "DSH installation not found; set DSH_INSTALL_DIR=<dir>" >&2; exit 2; }
SRC="$DSH_INSTALL_DIR/node_modules/@deepseek-ai/dsh-agent-loop/lib/index.js"
if [ ! -f "$SRC" ]; then SRC="$DSH_INSTALL_DIR/../dsh-agent-loop/lib/index.js"; fi
PATCH="$HERE/agent-loop-0.4.0-rc.2.patch"
OUT=$1

if [ ! -f "$SRC" ]; then
  echo "installed agent-loop source not found: $SRC" >&2
  exit 3
fi
PKG_JSON="$(cd "$(dirname "$SRC")/.." && pwd)/package.json"
if [ -f "$PKG_JSON" ]; then
  FOUND_VERSION=$(python3 - "$PKG_JSON" <<'PYV' 2>/dev/null || true
import json, sys
print(json.load(open(sys.argv[1])).get("version", ""))
PYV
)
  if [ "$FOUND_VERSION" != "0.4.0-rc.2" ]; then
    echo "expected official dsh-agent-loop 0.4.0-rc.2 at $SRC, found ${FOUND_VERSION:-unknown}" >&2
    exit 4
  fi
fi
mkdir -p "$(dirname "$OUT")"
cp "$SRC" "$OUT"
if command -v patch >/dev/null 2>&1; then
  patch -s "$OUT" < "$PATCH"
else
  python3 - "$OUT" "$PATCH" <<'PY'
import sys
out, patch = sys.argv[1], sys.argv[2]
# Minimal unified-diff applier fallback when GNU patch is unavailable.
import re
src = open(out).read().splitlines(keepends=True)
patch_lines = open(patch).read().splitlines(keepends=True)
hunks = []
cur = None
for line in patch_lines[2:]:
    m = re.match(r'^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@', line)
    if m:
        if cur: hunks.append(cur)
        cur = {'old_start': int(m.group(1)), 'lines': []}
    elif cur is not None and not line.startswith('\\'):
        cur['lines'].append(line)
if cur: hunks.append(cur)
offset = 0
for h in hunks:
    idx = h['old_start'] - 1 + offset
    out_lines = []
    consumed = 0
    for line in h['lines']:
        tag, text = line[0], line[1:]
        if tag == ' ':
            assert src[idx + consumed] == text, (idx + consumed, text)
            out_lines.append(text); consumed += 1
        elif tag == '-':
            assert src[idx + consumed] == text, (idx + consumed, text)
            consumed += 1
        elif tag == '+':
            out_lines.append(text)
    src[idx:idx + consumed] = out_lines
    offset += len(out_lines) - consumed
open(out, 'w').writelines(src)
PY
fi
echo "patched $OUT"
