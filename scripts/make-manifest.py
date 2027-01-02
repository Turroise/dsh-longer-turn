#!/usr/bin/env python3
"""Regenerate manifest.json for the dsh-longer-turn repository.

Hashes runtime bundle artifacts under plugin-package/dsh-longer-turn/ plus
top-level patches/scripts under payload/ (omitting redundant allPackageFiles
and duplicated vendored upstream files already verified inside the bundle).

Usage: python3 scripts/make-manifest.py [repo-root]
"""
import hashlib
import json
import os
import sys
import time

root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..'))

DSH_VERSION = '0.4.0-rc.2'
AGENT_LOOP_SHA256 = 'cdaa75fcde86dc1e6b7380862b8d38257114bef24338096434b9c570e4058b6c'
BUNDLE_NAME = 'dsh-longer-turn'
BUNDLE_DIR = 'plugin-package/' + BUNDLE_NAME


def sha(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def ver(path):
    try:
        return json.load(open(path))['version']
    except Exception:
        return None


def source_for(rel):
    if rel.startswith('plugin-package/'):
        return f'plugin-package/{BUNDLE_NAME} (bundle package)'
    if rel.startswith('payload/ui/ui-chat/lib/'):
        return 'source/ui-chat (built by scripts/build-ui.mjs)'
    return 'payload'


files = []
bundle_root = os.path.join(root, BUNDLE_DIR)
for dirpath, dirnames, filenames in os.walk(bundle_root):
    dirnames[:] = sorted(d for d in dirnames if d not in ('.git', 'node_modules', '__pycache__'))
    for name in sorted(filenames):
        if name.endswith(('.pyc', '.log')):
            continue
        full = os.path.join(dirpath, name)
        rel = os.path.relpath(full, root).replace(os.sep, '/')
        files.append({
            'path': rel,
            'sha256': sha(full),
            'bytes': os.path.getsize(full),
            'source': source_for(rel),
            'role': 'bundle',
        })

# Include canonical patches and kernel apply script under payload/ (verified by install.sh).
for rel in sorted([
    'payload/kernel/agent-loop-0.4.0-rc.2.patch',
    'payload/kernel/agent-loop-0.4.0-rc.2/lib/index.js',
    'payload/kernel/timeline-0.4.0-rc.2.patch',
    'payload/kernel/apply.sh',
    'payload/ui/ui-chat-0.4.0-rc.2.patch',
]):
    full = os.path.join(root, rel)
    if os.path.isfile(full):
        files.append({
            'path': rel,
            'sha256': sha(full),
            'bytes': os.path.getsize(full),
            'source': source_for(rel),
            'role': 'payload',
        })

bundle_pkg = os.path.join(root, BUNDLE_DIR, 'package.json')
pkg_version = ver(bundle_pkg) or '0.2.0'
manifest = {
    'package': BUNDLE_NAME,
    'packageVersion': pkg_version,
    'generatedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
    'pins': {
        'dsh': DSH_VERSION,
        'dsh-longer-turn': pkg_version,
        'dsh-claude-style': '0.23.4',
        'dsh-client-ui-chat': DSH_VERSION,
        'dsh-agent-loop': DSH_VERSION,
        'dsh-timeline': DSH_VERSION,
        'dsh-genui': '0.18.2',
        'agent-loop-patch': '0.4.0-rc.2-longer-turn-v2',
        'ui-chat-patch': '0.4.0-rc.2-longer-turn-v1',
    },
    'bundle': {
        'name': BUNDLE_NAME,
        'version': pkg_version,
        'dir': BUNDLE_DIR,
        'declares': 'dsh.bundle.patch -> ./cordis.patch.yml',
    },
    'upstream': {
        'agentLoopPath': 'node_modules/@deepseek-ai/dsh-agent-loop/lib/index.js',
        'agentLoopSha256': AGENT_LOOP_SHA256,
        'themeVersion': '0.23.4',
        'uiChatUpstreamVersion': DSH_VERSION,
    },
    'note': 'install.sh stages the pinned kernel overlay, Host plugins, rebuilt ui-chat and the dsh-longer-turn bundle into a DSH profile. It refuses the real ~/.dsh unless --allow-real-profile is passed. Editing a live profile can trigger DSH hot reload; install when no long-running turn is active.',
    'files': files,
}
out = os.path.join(root, 'manifest.json')
with open(out, 'w', encoding='utf-8') as f:
    json.dump(manifest, f, indent=2, ensure_ascii=False)
    f.write('\n')
print(json.dumps({'ok': True, 'manifest': out, 'files': len(files)}))
