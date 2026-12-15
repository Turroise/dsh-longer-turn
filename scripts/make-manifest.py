#!/usr/bin/env python3
"""Regenerate manifest.json for the dsh-turn-resident repository.
Usage: python3 scripts/make-manifest.py [repo-root]
"""
import hashlib
import json
import os
import sys
import time

root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..'))

# Upstream pins for @deepseek-ai/dsh 0.3.0-rc.2.
DSH_VERSION = '0.3.0-rc.2'
AGENT_LOOP_SHA256 = '0fd3fdba8bc06c1b88e364495b93ee19809f6ea55eb9d00ab52268b2dc3c14d0'


def sha(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


payload_files = []
all_files = []
for dirpath, dirnames, filenames in os.walk(root):
    dirnames[:] = sorted(d for d in dirnames if d not in ('.git', 'node_modules', 'smoke-runs'))
    for name in sorted(filenames):
        full = os.path.join(dirpath, name)
        rel = os.path.relpath(full, root).replace(os.sep, '/')
        if rel == 'manifest.json':
            continue
        entry = {'path': rel, 'sha256': sha(full), 'bytes': os.path.getsize(full)}
        all_files.append(entry)
        if rel.startswith('payload/'):
            payload_files.append(entry)

manifest = {
    'package': 'dsh-turn-resident',
    'packageVersion': '0.0.2',
    'generatedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
    'pins': {
        'dsh': DSH_VERSION,
        'dsh-claude-style': '0.23.2',
        'dsh-client-ui-chat': DSH_VERSION,
        'dsh-agent-loop': DSH_VERSION,
        'agent-loop-patch': '0.3.0-rc.2-turn-resident-v1',
        'ui-chat-patch': '0.3.0-rc.2-resident-v2',
    },
    'upstream': {
        'agentLoopPath': 'node_modules/@deepseek-ai/dsh-agent-loop/lib/index.js',
        'agentLoopSha256': AGENT_LOOP_SHA256,
        'themePath': '~/.dsh/profiles/web/node_modules/dsh-claude-style',
        'themeVersion': '0.23.2',
        'uiChatUpstreamVersion': DSH_VERSION,
    },
    'note': 'install.sh stages the pinned kernel overlay, Host plugins, and rebuilt ui-chat into a DSH profile. It refuses the real ~/.dsh unless --allow-real-profile is passed. Editing a live profile can trigger DSH hot reload; install when no long-running turn is active.',
    'files': payload_files,
    'allPackageFiles': all_files,
}
out = os.path.join(root, 'manifest.json')
with open(out, 'w') as f:
    json.dump(manifest, f, indent=2, ensure_ascii=False)
    f.write('\n')
print(json.dumps({'ok': True, 'manifest': out, 'payloadFiles': len(payload_files), 'allFiles': len(all_files)}))
