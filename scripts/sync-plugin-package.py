#!/usr/bin/env python3
"""Sync the runtime-only dsh-longer-turn bundle payload from payload/.

The repository keeps one canonical copy of all artifacts under payload/.
The managed DSH bundle package at plugin-package/dsh-longer-turn ships only
runtime files (omitting upstream src/, source maps, preview SVGs, and upstream
README/changelog docs) to keep the tarball lean and clean.

Usage: sync-plugin-package.py [<package-root>]
"""
import hashlib
import json
import os
import shutil
import sys

root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..'))
pkg = os.path.join(root, 'plugin-package', 'dsh-longer-turn')
src = os.path.join(root, 'payload')

SUBTREES = [
    'host/turn-resident',
    'host/turn-watcher',
    'kernel/agent-loop-0.4.0-rc.2',
    'kernel/timeline-0.4.0-rc.2',
    'ui/ui-chat',
]

# Skip non-runtime directories and files inside vendored upstream overlays.
SKIP_DIRS = {'node_modules', 'src', 'docs'}
SKIP_SUFFIXES = ('.patch', '.map')
SKIP_FILENAMES = {'README.md', 'README.zh.md', 'README.i18n.yaml', 'preview.svg', 'preview.zh.svg'}


def sha(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def should_skip_dir(rel_subtree, dirname):
    if dirname in ('node_modules', '__pycache__'):
        return True
    if rel_subtree.startswith('kernel/') and dirname in SKIP_DIRS:
        return True
    if rel_subtree.startswith('kernel/') and dirname == 'types':
        return True
    return False


def should_skip_file(rel_subtree, filename):
    if filename.endswith(SKIP_SUFFIXES):
        return True
    if rel_subtree.startswith('kernel/') and filename in SKIP_FILENAMES:
        return True
    return False


if not os.path.isdir(src):
    raise SystemExit(f'payload dir missing: {src}')
if not os.path.isdir(pkg):
    raise SystemExit(f'bundle package dir missing: {pkg}')
dest_root = os.path.join(pkg, 'payload')
if os.path.isdir(dest_root):
    shutil.rmtree(dest_root)
os.makedirs(dest_root)

copied = []
for rel in SUBTREES:
    s = os.path.join(src, rel)
    if not os.path.isdir(s):
        raise SystemExit(f'source subtree missing: {s}')
    for dirpath, dirnames, filenames in os.walk(s):
        dirnames[:] = sorted(d for d in dirnames if not should_skip_dir(rel, d))
        for name in sorted(filenames):
            if should_skip_file(rel, name):
                continue
            full = os.path.join(dirpath, name)
            relpath = os.path.relpath(full, src)
            out = os.path.join(dest_root, relpath)
            os.makedirs(os.path.dirname(out), exist_ok=True)
            shutil.copy2(full, out)
            copied.append({
                'path': relpath.replace(os.sep, '/'),
                'sha256': sha(out),
                'bytes': os.path.getsize(out),
            })

# Sanity: the bundle's patch and manifest must exist and point at real files.
patch = os.path.join(pkg, 'cordis.patch.yml')
manifest = json.load(open(os.path.join(pkg, 'package.json')))
if manifest.get('name') != 'dsh-longer-turn':
    raise SystemExit(f"bundle package name must be dsh-longer-turn, found {manifest.get('name')!r}")
if manifest.get('dsh', {}).get('bundle', {}).get('patch') != './cordis.patch.yml':
    raise SystemExit('bundle package.json must declare dsh.bundle.patch = ./cordis.patch.yml')
required = [
    'payload/host/turn-resident/index.js',
    'payload/host/turn-resident/subagent-protocol.js',
    'payload/host/turn-resident/lib/constants.js',
    'payload/host/turn-resident/lib/prompts.js',
    'payload/host/turn-resident/lib/utils.js',
    'payload/host/turn-resident/lib/holds.js',
    'payload/host/turn-resident/lib/checkpoint.js',
    'payload/host/turn-resident/lib/drain.js',
    'payload/host/turn-resident/lib/finish.js',
    'payload/host/turn-resident/lib/wait.js',
    'payload/host/turn-resident/lib/state.js',
    'payload/host/turn-resident/lib/commands.js',
    'payload/host/turn-watcher/plugin/index.js',
    'payload/host/turn-watcher/plugin/resident-gate.js',
    'payload/host/turn-watcher/plugin/watchers.js',
    'payload/host/turn-watcher/sentinel/compat.js',
    'payload/kernel/agent-loop-0.4.0-rc.2/lib/index.js',
    'payload/kernel/agent-loop-0.4.0-rc.2/package.json',
    'payload/kernel/timeline-0.4.0-rc.2/lib/index.js',
    'payload/kernel/timeline-0.4.0-rc.2/lib/client.js',
    'payload/kernel/timeline-0.4.0-rc.2/package.json',
    'payload/ui/ui-chat/lib/index.js',
    'payload/ui/ui-chat/lib/client.js',
    'payload/ui/ui-chat/package.json',
]
for req in required:
    if not os.path.isfile(os.path.join(pkg, req)):
        raise SystemExit(f'missing required bundle payload file: {req}')
for lang in ('en', 'zh'):
    loc = os.path.join(pkg, 'locale', f'{lang}.json')
    if not os.path.isfile(loc):
        raise SystemExit(f'missing locale file: {loc}')
    meta = json.load(open(loc)).get('meta', {})
    if not meta.get('title') or not meta.get('description'):
        raise SystemExit(f'locale meta.title/description missing in {loc}')
    detail = meta.get('detail')
    if detail and not os.path.isfile(os.path.join(pkg, detail)):
        raise SystemExit(f'locale meta.detail missing on disk: {detail} ({loc})')
if not os.path.isfile(os.path.join(pkg, 'icon.svg')):
    raise SystemExit('missing bundle icon.svg')
if not os.path.isfile(patch):
    raise SystemExit('missing bundle cordis.patch.yml')
for row in ('agent-loop', 'host', 'watcher'):
    for lang in ('en', 'zh'):
        row_loc = os.path.join(pkg, 'row-locale', row, f'{lang}.json')
        if not os.path.isfile(row_loc):
            raise SystemExit(f'missing row locale file: {row_loc}')
        if not json.load(open(row_loc)).get('meta', {}).get('title'):
            raise SystemExit(f'row locale meta.title missing: {row_loc}')
print(json.dumps({'ok': True, 'package': 'dsh-longer-turn', 'bundleDir': pkg, 'files': len(copied), 'totalBytes': sum(c['bytes'] for c in copied)}, ensure_ascii=False))
