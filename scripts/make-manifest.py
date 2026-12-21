#!/usr/bin/env python3
"""Regenerate manifest.json for the dsh-longer-turn repository.

Usage: python3 scripts/make-manifest.py [repo-root]
"""
import hashlib
import json
import os
import sys
import time

root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..'))

# Upstream pins for @deepseek-ai/dsh 0.3.0-rc.4.
DSH_VERSION = '0.3.0-rc.4'
AGENT_LOOP_SHA256 = '0fd3fdba8bc06c1b88e364495b93ee19809f6ea55eb9d00ab52268b2dc3c14d0'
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
        return 'plugin-package/%s (bundle package)' % BUNDLE_NAME
    if rel.startswith('payload/ui/ui-chat/lib/') and rel.endswith('/client.js'):
        return 'source/ui-chat (built by scripts/build-ui.mjs)'
    if rel.startswith('payload/ui/ui-chat/lib/'):
        return 'source/ui-chat (built by scripts/build-ui.mjs)'
    if rel.startswith('source/'):
        return 'source'
    return 'payload'


payload_files = []
all_files = []
for dirpath, dirnames, filenames in os.walk(root):
    dirnames[:] = sorted(d for d in dirnames if d not in ('.git', 'node_modules', 'smoke-runs', '__pycache__'))
    for name in sorted(filenames):
        if name.endswith(('.pyc', '.log')):
            continue
        full = os.path.join(dirpath, name)
        rel = os.path.relpath(full, root).replace(os.sep, '/')
        if rel == 'manifest.json':
            continue
        # Release notes carry the manifest SHA-256 in their At a Glance row;
        # excluding docs/releases from the manifest avoids a self-reference
        # cycle (the hash stays stable when the recorded value is filled in).
        if rel.startswith('docs/releases/'):
            continue
        entry = {'path': rel, 'sha256': sha(full), 'bytes': os.path.getsize(full)}
        all_files.append(entry)
        if rel.startswith('payload/') or rel.startswith(BUNDLE_DIR + '/'):
            role = 'bundle' if rel.startswith(BUNDLE_DIR + '/') else 'payload'
            managed = {'path': rel, 'sha256': entry['sha256'], 'bytes': entry['bytes'],
                       'source': source_for(rel), 'role': role}
            payload_files.append(managed)

bundle_pkg = os.path.join(root, BUNDLE_DIR, 'package.json')
manifest = {
    'package': BUNDLE_NAME,
    'packageVersion': ver(bundle_pkg) or '0.0.9',
    'generatedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
    'pins': {
        'dsh': DSH_VERSION,
        'dsh-longer-turn': ver(bundle_pkg) or '0.0.9',
        'dsh-claude-style': '0.23.4',
        'dsh-client-ui-chat': DSH_VERSION,
        'dsh-agent-loop': DSH_VERSION,
        'dsh-genui': '0.18.2',
        'agent-loop-patch': '0.3.0-rc.4-longer-turn-v1',
        'ui-chat-patch': '0.3.0-rc.4-longer-turn-v1',
    },
    'bundle': {
        'name': BUNDLE_NAME,
        'version': ver(bundle_pkg) or '0.0.9',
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
    'files': payload_files,
    'allPackageFiles': all_files,
}
out = os.path.join(root, 'manifest.json')
with open(out, 'w') as f:
    json.dump(manifest, f, indent=2, ensure_ascii=False)
    f.write('\n')
print(json.dumps({'ok': True, 'manifest': out, 'payloadFiles': len(payload_files), 'allFiles': len(all_files)}))
