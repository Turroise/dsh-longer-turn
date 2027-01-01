[简体中文](README.md) | [English](README.en.md)

# DSH Longer Turn

Event-driven long-turn residency and collapsible task-container presentation for DeepSeek Harness (DSH 0.4.0-rc.2).

> **Current tree: v0.1.5 candidate (DSH 0.4.0-rc.2)**. Latest release is still **v0.1.3**; v0.1.4 was never released and is superseded by v0.1.5 (which includes its DSH 0.4 adaptation); v0.1.5 is not released yet; the real profile is installed and restarted with all 5 rows active, while full 102/103 live feature acceptance is **NOT_RUN** (pending). Notes live in [GitHub Releases](https://github.com/Turroise/dsh-longer-turn/releases) and [`docs/releases/v0.1.5.md`](docs/releases/v0.1.5.md) ([v0.1.4 archive](docs/releases/v0.1.4.md)).

## At a Glance

| Item | Value |
| --- | --- |
| DSH baseline | **0.4.0-rc.2**; patched official packages: `dsh-agent-loop`, `dsh-client-ui-chat`, `dsh-timeline` (all 0.4.0-rc.2); `engines.dsh >=0.4.0-rc.2 <0.4.0` |
| Intrusion level | Minimal kernel patch + Host plugins + rebuilt `ui-chat` + vendored patched Timeline; writes only profile deps/bundles/links and a small patch block |
| Isolated trial | `bash scripts/install.sh --dsh-home /tmp/dsh-longer-turn-home --profile web --fresh-profile --shadow /tmp/dsh-longer-turn-shadow --with-theme` |
| Reversibility | Backs up profile files before install; `rollback.sh` rolls back |

## Before / After

| Dimension | Before (native DSH) | After (this plugin) |
| --- | --- | --- |
| Turn organization | External messages arrive after the turn has often ended, splitting a long task across turns | External events under the same goal are folded into internal rounds of one long turn |
| Process presentation | Process scattered and folded separately | One outer container; internal rounds expandable, collapsed after completion leaving the report |
| Completion boundary | Model stops → turn ends | Resident ends via `finish` + pure-text summary; standby ends natively |

## Capabilities & Boundaries

**Capabilities (v0.1.5)**
- **DSH 0.4.0-rc.2 adaptation:** `agent-loop`/Timeline/`ui-chat` rebased; Host excludes `attached` foreground jobs from async holds; Timeline is compatible with 0.4 `auxiliary-model`; contracts unchanged: `registerFinishGuard`, state/stop/finish, Timeline tools and no-reminder stops.
- **Lazy standby and `/long-turn`:** a main-agent ON new turn starts in standby; an ordinary reply ends natively in one step; only `/long-turn`, a turn-owned async hold, human injection, or a valid explicit `turn_resident_wait` from native standby (which promotes the same turn before waiting; invalid requests never promote) promotes to resident.
- **Concise stage notes + current-long-turn-only final:** intermediate replies are 2–4 short bullets / 1–3 sentences; the final report synthesizes only this long turn; `ledgerDigest` is filtered to the current turn.
- **Explicit finish / clause-level natural end:** `finish` (`complete`/`gate`) + pure-text final report; clause-level natural end (human only) → `user-natural-end`; hidden `user-end`; same turn; finish keeps holds alive.
- **No-reminder stops:** owned live holds without finish/wait → silent auto-park (no injected prompt, no extra model call; `autoFinishWhenUndecided=true` + visible pure-text last step → `undecided-auto-finish`; cost-gate probe exception still auto-parks). No holds: visible pure-text last step with 0 tools → `implicit-complete`; tool-only/empty stop → fail-open `no-visible-completion`; invalid finalizing response → fail-open `finish-summary-rejected`. `waitIntent` survives synthetic context snapshots.
- **`registerFinishGuard`:** `turnResident.registerFinishGuard(id, fn)` runs in registration order inside the same `turn_resident_finish` call (sync/async); a rejection is an ordinary tool result, a throw fails open; `dsh-agent-factory` 0.0.10 (0.0.8+ compatible) is integrated.
- **Graceful stop / persistence / Timeline:** first stop enters `draining` + wrap-up summary; second stop/force stops hard; 60s fail-open; standby/OFF/child stops natively; checkpoint/restart recovery; no automatic compaction injection; historical digest hidden; cost-guard Timeline always loaded.
- **dsh-bridge continuity:** Sub→Lead `dsh-bridge`/`relay`; Lead→Sub normal user bubble; async wake; `probe:dsh-bridge` participates in wait/30s recheck/holds-gone; `notifyHoldChanged(sessionId)` wakes the same turn only without awaitUser/timeout.
- **UI and protocol:** per-event folding; running/waiting stay expanded, only completed/interrupted collapse by default; hidden `user-end`; settings page with three expandable component cards and Chinese names; keeps `finish`/`wait`/`status`/`/long-turn`.

**Boundaries & scope statement**
- Focused on reducing reading/review cost and improving the main-agent workflow; switches are user-controlled. **No claim** of higher completion rate, better deliverable quality, or cost savings.
- Only main-agent/root sessions enable main long turns; subagents/child sessions (including AgentTeams members) only get ordinary turns and the optional protocol.
- OFF/unenabled and global OFF stay native; global OFF is a master gate (fail-open, `/long-turn` rejected).
- **Breaking (relative to v0.0.7):** old manual tools/protocol removed; `subagentDecisionProtocol` default ON→OFF; residual `turn-resident` `config:` must be cleaned (installer cleans profile; home patch read-only warning).

## Quick Start

Requirements: DSH **0.4.0-rc.2**, Node ≥ 20, Python 3, `patch`; optional `dsh-claude-style` 0.23.2–0.23.5.

### 1. Isolated trial

```bash
git clone https://github.com/Turroise/dsh-longer-turn.git && cd dsh-longer-turn
bash scripts/install.sh --dsh-home /tmp/dsh-longer-turn-home --profile web --fresh-profile \
  --shadow /tmp/dsh-longer-turn-shadow --with-theme
```

`--shadow` builds a throwaway UI runtime and `--fresh-profile` uses a minimal profile; the real `~/.dsh` is untouched.

### 2. Real install

> [!IMPORTANT]
> A real install writes `~/.dsh/profiles/web` and may hot-reload or interrupt an active turn. Back up first, confirm there is no active long task, and pass `--allow-real-profile` only after user approval. The installer never modifies the global DSH install; the user/host restarts `dsh web`.

```bash
bash scripts/install.sh --dsh-home "$HOME/.dsh" --profile web --allow-real-profile  # then restart dsh web and refresh the browser
```

### 3. Daily use

Dispatch tasks normally (standby has zero overhead); force a long turn with `/long-turn <task>`; on a resident turn call `turn_resident_finish` and write a pure-text final report. Settings: Plugins → **Longer Turn**.

| Component / entry | Default (v0.1.5) | Scope | OFF / exception behavior |
| --- | --- | --- | --- |
| Global long-turn `globalLongTurnEnabled` | ON | All main agents | Master gate: all disabled/fail open; `/long-turn` rejected; ON restores (per-session opt-out kept) |
| Session switch | ON | One session | Immediate native fallback; persisted; other sessions unaffected |
| Subagent protocol `subagentDecisionProtocol` | **OFF** | DSH subagents only | OFF: no prompt; `lead_decision` disabled; AgentTeams unaffected |
| `autoFinishWhenUndecided` | **OFF** | Resident main agent | OFF: silent auto-park with owned holds; ON: visible pure-text stop → `undecided-auto-finish` (last pure text is the final, holds not cancelled) |
| `/long-turn` | command | Single-turn force | Normal user bubble; busy same-turn steer, idle forced turn; no durable switch change/cross-session; rejected when global OFF |
| `turn_resident_finish` | tool | Resident main agent | `complete`/`gate` + pure-text final summary; `detach` only ignores holds |
| Manual resident (v0.0.7) | — | — | **Removed in v0.0.8**: `report_submit`/`enable`/`disable` and old manual protocol |

How to use the tools, when to use them and what you are waiting for: see [tool guide](docs/TOOLS.md).

## Rollback / Uninstall

> [!WARNING]
> Stop active long tasks before rolling back. Do not use the Plugins uninstall button instead of `scripts/rollback.sh` (it does not restore backups). Rollback only restores the active install; client assets or profile changes need a restart/refresh.

```bash
bash scripts/rollback.sh --dsh-home "$HOME/.dsh" --allow-real-profile
```

`rollback.sh` restores the backed-up profile, removes links/shadow runtime and `~/.dsh/longer-turn`; restart `dsh web` afterwards.

## <details><summary>How it works & compatibility matrix</summary>

### Architecture

DSH 0.4.0-rc.2 has no public extension point to park a turn or fold a whole turn. The bundle contains a **minimal kernel patch** (0.4.0-rc.2 `agent-loop`: parked, graceful stop, wake gate), **Host plugins** (`turn-resident` + `subagent-protocol.js` + `turn-watcher`), a **rebuilt `ui-chat`** (0.4.0-rc.2 upstream + plugin changes) and a **vendored patched `dsh-timeline`** (0.4.0-rc.2, `turn-resident-timeline` replacing `timeline-experimental`: parked pause, bounded 3-retry backoff, `finishKind`/`usage`, `AuxiliaryModel`). Host-only component rows use `dsh-longer-turn/*` subpaths + `row-locale`; Timeline/interface rows use relative paths (otherwise DSH client-modules does not register their browser clients). The installer stages the bundle, creates links and adds it to `dsh.profile.bundles`. **Do not add `config:` to the `turn-resident` row** (installer cleans profile residual; home patch read-only warning). Parked state does not survive restarts (checkpoint read-only recovery).

### Compatibility matrix

| Item | Support / verification status |
| --- | --- |
| DSH | **0.4.0-rc.2** (`agent-loop`, `ui-chat`, `timeline` all 0.4.0-rc.2; `engines.dsh >=0.4.0-rc.2 <0.4.0`); other versions unverified (released v0.1.3 targets DSH 0.3.0-rc.5) |
| Optional theme/integrations | `dsh-claude-style` 0.23.2–0.23.5; `@changfenhuang/dsh-genui` 0.18.2; `dsh-agent-factory` 0.0.10 (0.0.8+ compatible); dsh-Go final-report exposure (behavioral only) |
| Runtime/install | Node.js ≥ 20; Python 3; `--shadow`/`--fresh-profile` isolated; real profile requires `--allow-real-profile` |
| Unsupported | DSH other than 0.4.0-rc.2; `dsh-sentinel` outside 0.16/0.17; no theme means no theme styling |

</details>

## Known Limits & Unverified

### Known limits

- Pinned to DSH 0.4.0-rc.2. Standby does not use finish/reminders; natural end is an auxiliary heuristic; stops inject no reminder/decision prompt: owned holds silently park (or `autoFinishWhenUndecided`), no holds go implicit-complete / fail-open.
- **Cost-guard Timeline is always on:** DSH 0.4.0-rc.2 has no row-level lock API; the settings page has no switch for it, and the rebuilt client hides that row's switch, but programmatic/old-client toggling remains possible — do not disable `turn-resident-timeline`, or parked pause/retry protection is lost.
- Grouped settings cards and Chinese names come from the rebuilt client; older clients show raw rows/switches. In the Plugins list only host-only rows are localized; Timeline/Long-turn interface rows keep relative paths so their browser clients load (package-subpath rows are ignored by DSH client-modules) and show raw paths.
- Compaction does not inject a digest; restart recovery starts a new turn; `subagentDecisionProtocol` defaults OFF and applies to DSH subagents only. UI: marquee/column shadow/roll/Sodium pageerror.
- The auto-popping sidebar is **third-party** (`dsh-better-sidebar` 0.36.0; turn off in Settings → Side card).
- **v0.1.5 is installed but full live feature acceptance is still incomplete:** the real profile runs DSH 0.4.0-rc.2 + v0.1.5, and after restart timeline/agent-loop/host/watcher/ui-chat are all active with no incompatible entries in the log; 102/103 live feature acceptance (including cross-session standby explicit wait) is NOT_RUN (paused by the user). v0.1.4 historical baseline live PASS 22/22 (never released). dsh-later 1.21.0 pending-reminder issue has upstream PR #18 (OPEN, not merged, not verified in the installed version; no Host change needed).
- Residual `turn-resident` `config:` in old profile/home patches makes settings saves fail; the installer cleans profile residual and reports the home patch read-only.

### Real profile live acceptance

- **v0.1.3 (released; DSH 0.3.0-rc.5):** real profile live **PASS 22/22** (installed and restarted 2026-12-26); offline Host 220/220+24/24, UI 234/234, verify 22/22, watcher 143/143, migrate 26/26.
- **v0.1.4 (historical candidate; DSH 0.4.0-rc.1; never released):** real profile live **PASS 22/22** (installed and restarted 2026-12-27; historical baseline superseded by v0.1.5); isolated 0.4 shadow smoke **22/22 PASS**; other offline suites in release notes.
- **v0.1.5 (current candidate; DSH 0.4.0-rc.2):** real profile live **PARTIAL** (installed and restarted 2027-01-01; 5 rows active, no incompatible log lines; full 102/103 live feature acceptance NOT_RUN); isolated offline Host core **237/237** + final-exposure **24/24** (adds standby explicit-wait cases); other suites follow the v0.1.4 baseline (this release only rebaselines kernel/Timeline metadata and paths; logic and UI unchanged).
- Historical versions: see their `docs/releases/` archives.

### Unverified items (marked honestly; not claimed live-verified)

- **v0.1.5 / DSH 0.4.0-rc.2 live feature acceptance (102/103): NOT_RUN** (installed + restarted, 5 rows active; isolated verification is not full live feature verification). v0.1.4 real profile PASS 22/22 is the historical baseline (never released); v0.1.3 real profile PASS 22/22 is the previous release baseline.
- **dsh-Go runtime / upstream sentinel vitest / paid-model long tasks: NOT_RUN**.
- `/long-turn` rejection under global OFF, protocol-OFF subagent prompt, `ask_user_question`, checkpoint restart, real compaction: offline coverage, not separately live-tested.

### Permissions & security boundaries

- Writing the real `~/.dsh`, installing/upgrading and restarting `dsh web` require user approval; scripts operate on isolated targets by default; the public tree contains no local paths/credentials/session UUIDs; history/tags/releases are not rewritten.

## License & Acknowledgments

Project code: [MIT](LICENSE). Third-party notices: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and `LICENSES/`.

WebUI layout/copy/folding conventions reference the official DSH turn-process view and `dsh-claude-style` 0.23.2–0.23.5 (MIT, Copyright (c) 2026 Nwflower); only public `--dsh-claude-*` CSS attributes are used, no source/stylesheets copied, Sodium and fonts unused.
