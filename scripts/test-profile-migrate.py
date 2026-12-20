#!/usr/bin/env python3
"""Regression tests for residual `turn-resident` config cleanup (no install)."""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "scripts" / "profile-migrate.py"
BUNDLE_PATCH = ROOT / "plugin-package" / "dsh-longer-turn" / "cordis.patch.yml"
passed = 0
failed = []


def check(name, cond, detail=""):
    global passed
    if cond:
        passed += 1
        print(f"PASS {name}")
    else:
        failed.append(name)
        print(f"FAIL {name} {detail}")


def run(args, text=None):
    if text is None:
        return subprocess.run([sys.executable, str(SCRIPT)] + args, capture_output=True, text=True)
    with tempfile.TemporaryDirectory() as td:
        p = Path(td) / "patch.yml"
        p.write_text(text, encoding="utf-8")
        return subprocess.run([sys.executable, str(SCRIPT)] + args[:1] + [str(p)] + args[2:],
                              capture_output=True, text=True)


def migrate_text(text, extra=None):
    with tempfile.TemporaryDirectory() as td:
        p = Path(td) / "cordis.patch.yml"
        p.write_text(text, encoding="utf-8")
        out = Path(td) / "migrated.yml"
        bak = Path(td) / "removed.yml"
        cmd = [sys.executable, str(SCRIPT), "--patch", str(p), "--output", str(out),
               "--removed-backup", str(bak)] + (extra or [])
        r = subprocess.run(cmd, capture_output=True, text=True)
        bak_info = {
            "exists": bak.exists(),
            "text": bak.read_text(encoding="utf-8") if bak.exists() else "",
            "mode": oct(bak.stat().st_mode & 0o777) if bak.exists() else None,
        }
        return r, out.read_text(encoding="utf-8") if out.exists() else None, bak_info


# 1. top-level row with name + config only -> whole row removed, backup contains values (600), stdout has no value
src = """- id: other
  config:
    a: 1
- id: turn-resident
  name: dsh-longer-turn/host
  config:
    globalLongTurnEnabled: false
    secretValue: SHOULD_NOT_APPEAR_IN_STDOUT
- id: ui-chat
  config:
    residentProcess: extended
"""
r, out, bak = migrate_text(src)
summ = json.loads(r.stdout)
check("top-level overrides detected", len(summ.get("turnResidentConfigOverrides", [])) == 1 and
      summ["turnResidentConfigOverrides"][0]["keys"] == ["globalLongTurnEnabled", "secretValue"])
check("top-level name+config row removed", "id: turn-resident\n" not in out and "secretValue" not in out)
check("ui-chat config untouched", "- id: ui-chat" in out and "residentProcess: extended" in out)
check("other row untouched", "- id: other\n  config:\n    a: 1" in out)
check("stdout has no config values", "SHOULD_NOT_APPEAR_IN_STDOUT" not in r.stdout)
check("backup keeps raw removed block (mode 600)", bak["exists"] and
      "SHOULD_NOT_APPEAR_IN_STDOUT" in bak["text"] and bak["mode"] == "0o600")
check("ok true after cleanup", summ["ok"] is True)

# 2. top-level row with custom/other keys -> config removed only, row preserved
src2 = """- id: turn-resident
  name: dsh-longer-turn/host
  disabled: false
  config:
    globalLongTurnEnabled: false
"""
r2, out2, _ = migrate_text(src2)
s2 = json.loads(r2.stdout)
check("row with other keys preserved", "- id: turn-resident" in out2 and "disabled: false" in out2 and "name: dsh-longer-turn/host" in out2)
check("config block removed from row with other keys", "config:" not in out2 and "globalLongTurnEnabled" not in out2)
check("removed action config-removed", s2["turnResidentConfigRemoved"][0]["action"] == "config-removed")
check("removed action records keptKeys", s2["turnResidentConfigRemoved"][0].get("keptKeys") == ["disabled"])

# 3. nested insert child with config -> config removed, other children kept
src3 = """- insert:
    - id: turn-resident
      name: dsh-longer-turn/host
      config:
        subagentDecisionProtocol: true
    - id: custom-plugin
      name: /tmp/custom.js
"""
r3, out3, _ = migrate_text(src3)
s3 = json.loads(r3.stdout)
check("insert override scope detected", s3["turnResidentConfigOverrides"][0]["scope"] == "insert")
check("insert child config removed, children kept", "- id: turn-resident" in out3 and "custom-plugin" in out3
      and "subagentDecisionProtocol" not in out3 and "config:" not in out3)

# 4. flow-style config
src4 = """- id: turn-resident
  name: dsh-longer-turn/host
  config: { globalLongTurnEnabled: false, subagentDecisionProtocol: true }
"""
r4, out4, _ = migrate_text(src4)
s4 = json.loads(r4.stdout)
check("flow-style inline detected", s4["turnResidentConfigOverrides"][0]["inline"] is True and
      set(s4["turnResidentConfigOverrides"][0]["keys"]) >= {"globalLongTurnEnabled", "subagentDecisionProtocol"})
check("flow-style row removed", "turn-resident" not in out4 or "config" not in out4)
check("flow-style cleanup ok", s4["ok"] is True)

# 5. clean profile unchanged (idempotent, no backup)
src5 = """- id: turn-resident
  name: dsh-longer-turn/host
- id: turn-resident-ui-chat
  config:
    residentProcess: extended
"""
r5, out5, bak5 = migrate_text(src5)
s5 = json.loads(r5.stdout)
check("clean profile no overrides", s5["turnResidentConfigOverrides"] == [] and s5["turnResidentConfigRemoved"] == [])
check("clean profile unchanged", out5 == src5)
check("no backup when nothing removed", not bak5["exists"])

# 6. idempotence: run migration on cleaned output again
r6, out6, _ = migrate_text(out)
s6 = json.loads(r6.stdout)
check("second run idempotent", out6 == out and s6["turnResidentConfigOverrides"] == [] and s6["turnResidentConfigRemoved"] == [])

# 7. --check is read-only and exit 3 when override present, 0 when clean
with tempfile.TemporaryDirectory() as td:
    p = Path(td) / "cordis.patch.yml"
    p.write_text(src, encoding="utf-8")
    before = p.read_bytes()
    r7 = subprocess.run([sys.executable, str(SCRIPT), "--check", "--patch", str(p)], capture_output=True, text=True)
    c7 = json.loads(r7.stdout)
    check("--check exit 3 on override", r7.returncode == 3 and c7["ok"] is False and
          c7["turnResidentConfigOverrides"][0]["keys"] == ["globalLongTurnEnabled", "secretValue"])
    check("--check read-only", p.read_bytes() == before and "SHOULD_NOT_APPEAR_IN_STDOUT" not in r7.stdout)
    p.write_text(src5, encoding="utf-8")
    r8 = subprocess.run([sys.executable, str(SCRIPT), "--check", "--patch", str(p)], capture_output=True, text=True)
    check("--check exit 0 on clean", r8.returncode == 0 and json.loads(r8.stdout)["ok"] is True)

# 8. --keep-config reports override and fails without writing
r9, out9, _ = migrate_text(src, ["--keep-config"])
s9 = json.loads(r9.stdout)
check("--keep-config fails and leaves override", r9.returncode == 2 and s9["ok"] is False and
      s9["turnResidentConfigUnresolved"] and "globalLongTurnEnabled: false" in out9)

# 9. bundle cordis.patch.yml has no config on turn-resident row
r10 = subprocess.run([sys.executable, str(SCRIPT), "--check", "--patch", str(BUNDLE_PATCH)], capture_output=True, text=True)
check("bundle turn-resident row has no config", r10.returncode == 0 and json.loads(r10.stdout)["turnResidentConfigOverrides"] == [])

# 10. insert with mixed legacy core IDs: get cleaned without false legacy failure
src11 = """- insert:
    - id: turn-resident
      name: dsh-longer-turn/host
      config:
        globalLongTurnEnabled: true
    - id: other-plugin
      name: other
- id: turn-resident
  name: dsh-longer-turn/host
"""
r11, out11, _ = migrate_text(src11)
s11 = json.loads(r11.stdout)
check("mixed insert + nested/clean top-level handled", s11["ok"] is True and "other-plugin" in out11
      and "- id: turn-resident\n  name: dsh-longer-turn/host\n" in out11 and "globalLongTurnEnabled" not in out11)

print(f"\n{passed} passed, {len(failed)} failed")
if failed:
    print("FAILED:", failed)
    raise SystemExit(1)
