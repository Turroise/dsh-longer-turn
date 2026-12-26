[简体中文](README.md) | [English](README.en.md)

# DSH Longer Turn

Event-driven long-turn residency and collapsible task-container presentation for DeepSeek Harness (DSH 0.3.0-rc.5).

> **Current tree: v0.1.3** (released 2026-12-26; includes the folded v0.1.2 changes). Release notes live only in [GitHub Releases](https://github.com/Turroise/dsh-longer-turn/releases); notes for v0.1.3: [`docs/releases/v0.1.3.md`](docs/releases/v0.1.3.md).

## At a Glance

| Item | Value |
| --- | --- |
| DSH baseline | **0.3.0-rc.5**; replaced/patched official packages: `@deepseek-ai/dsh-agent-loop`, `@deepseek-ai/dsh-client-ui-chat`, `@deepseek-ai/dsh-timeline` (all rc.5) |
| Intrusion level | Minimal kernel patch + Host plugins (`turn-resident`, `turn-watcher`) + rebuilt `ui-chat`; writes only profile deps/bundles/links and a small patch block; **does not modify the global DSH install** |
| Isolated trial | `bash scripts/install.sh --dsh-home /tmp/dsh-longer-turn-home --profile web --fresh-profile --shadow /tmp/dsh-longer-turn-shadow --with-theme` |
| Reversibility | Backs up profile files before install; `bash scripts/rollback.sh --dsh-home "$HOME/.dsh" --allow-real-profile` rolls back only the active install; restarts are performed by the user |

## Before / After

| Dimension | Before (native DSH) | After (this plugin) |
| --- | --- | --- |
| Turn organization | When external messages arrive the current turn has often ended, splitting a long task across turns | External events under the same goal are nested as internal rounds of one outer long turn |
| Process presentation | Process is spread out and folded separately | One outer container; rounds expandable, collapsed on completion to leave only the final report |
| Completion boundary | A model stop ends the turn | A resident long turn ends via `turn_resident_finish` (complete/gate) + a pure-text summary; standby ends natively |
| Review and audit | Stitching context across turns | Review rounds in one container; nodes stay mounted and expandable |
| OFF / uninstall | Native behavior | Restores native behavior with no residue; session logs are not rewritten |

## Capabilities & Boundaries

**Capabilities (v0.1.3)**
- **Lazy auto-promotion (standby native pass-through):** a main-agent ON turn starts in standby; ordinary messages/pure-text replies end natively in one step (zero extra tools/reminders/records/delay/calls); only `/long-turn`, a turn-owned async hold (subagent/job/watcher/sentinel/dsh-bridge), or human injection promotes to resident.
- **`/long-turn` as a normal user bubble:** `/long-turn <task>` uses the normal user source and renders as an ordinary user bubble (no "Execution requested" trigger); while a long turn is open it steers into the same turn; when idle it starts a forced turn; arm semantics unchanged.
- **Intermediate concise stage notes + final covers only this long turn:** intermediate visible replies are concise stage notes (2–4 short bullets or 1–3 sentences: what this step did / key result or decision / next step; no restating earlier work, no mini final report; tools/genUI still used). The final report synthesizes only **this long turn's** work, results, deliverables and unresolved items and never repeats prior completed long turns; `ledgerDigest` is filtered to the current turn (`scope/currentTurn/turn/omittedPriorTurns`); the static prompt no longer narrates internal-step numbers.
- **Explicit finish and auxiliary clause-level natural end:** a resident main agent uses `turn_resident_finish` (`complete`/`gate`) + a pure-text final report; an invalid final response records a rejected finish record and fails open (`finish-summary-rejected`) without injecting a reminder. **Clause-level** natural end (zh 本轮可以结束了/圆满收工/收工/先到这里/到此为止; en this turn can end/let's wrap up/we're done/stop here/call it a day; whole-message negative guards, human only) completes normally as `user-natural-end` (not Stopped/drain); the hidden `turn-resident/user-end` notice is hidden; same turn, user bubble preserved; finish leaves holds alive; no fixed "最终总结"/"Final Summary" heading by default.
- **No-reminder stop (final):** with owned live holds and no finish/wait → silent auto-park (no prompt, no extra model call, no reminder round); `autoFinishWhenUndecided=true` with a visible pure-text last step → `undecided-auto-finish` (`complete`/source `undecided`, last pure text is the final, holds not cancelled); a live `probe:cost-gate*` keeps auto-parking to the low-price wake (explicit finish/natural end still applies).
- **No-hold stop:** a visible pure-text last step with 0 tool calls → `implicit-complete` (same turn completed, no extra call); tool-only/empty stop fails open as `no-visible-completion`; an invalid finalizing response records `finish-summary-rejected`. `waitIntent` survives synthetic context snapshots (`time-context`, `runtime-context`, instructions, plugin notices) so a timeout/deferred wait is not erased.
- **`registerFinishGuard` API:** `turnResident.registerFinishGuard(id, fn)` runs sync/async guards in registration order inside the same `turn_resident_finish` call, before any state mutation; a denial returns an ordinary tool result `{accepted:false,code,message}` (never thrown/error); a throwing guard fails open. `dsh-agent-factory` 0.0.8 integrates it for its finish review; agent-factory owns the review/wrap-up policy, this plugin only provides registration and the single-call finish flow.
- **Neutral static prompt `Ending decision`:** acceptance/handoff/only background tasks/sentinel reminder → may finish; unmet needs relying on sentinels → wait/continue; finish does not kill holds; cost-gate is just waiting for a lower price; implicit is only a safety net; when the model does not decide, the Host applies the configured default silently.
- **Graceful stop:** the first resident stop enters `draining` and injects a wrap-up summary; a second stop/force aborts immediately; 60s/error/violation fails open with a host fallback summary; UI shows the draining notice and Stopped; standby/OFF/child stop natively.
- **Checkpoint / compaction / Timeline:** persist checkpoint; no timers while parked; restart loads read-only and injects recovery context; **compaction no longer auto-injects a digest/user message** (no new turn/model call); synthesis uses `ledgerDigest` in finish/status/wait results (up to 60 rounds/~18k, early outputs); historical digests are hidden in the UI; the vendored cost-guard Timeline (rc.5) is always loaded (pauses while parked, bounded 3-retry backoff, `finishKind`/`usage` diagnostics) and cannot be switched off from the plugin settings card.
- **Two-level folding UI:** per-event folding; **running/waiting rounds stay expanded (no blank gap), only completed/interrupted default to collapsed**; manual toggle respected; nodes stay mounted (GenUI state preserved); OFF restores theme-native styling. Hidden `user-end` (and legacy decision) notices are not rendered. The plugin settings page is grouped into three expandable component cards (Core runtime / Decisions & events / Interface) with always-on badges and localized Chinese component names (Long-turn UI; cost-guard Timeline); sub-switches keep their existing hooks and persistence (`globalLongTurnEnabled` ON, `subagentDecisionProtocol` OFF, `autoFinishWhenUndecided` OFF).
- **DSH 0.3.0-rc.5 adaptation:** all payloads upgraded (agent-loop, timeline, ui-chat rc.5); fixes the rc.5 peer compatibility gate disabling the Timeline row and the missing rebuilt UI client. Host-only component rows use `dsh-longer-turn/*` subpaths + `row-locale`; the Timeline and Long-turn interface rows keep relative paths so their browser clients load.
- **Protocol slimming & static prompt/tools:** removed `report_submit`/`enable`/`disable` and manual/old report validation; kept `finish`/`wait`/read-only `status`/`/long-turn`; `subagentDecisionProtocol` defaults **OFF** (DSH subagents only); system prompt/tools frozen per turn (one `main-policy`); config/toggle changes apply next turn.
- **dsh-bridge cross-session continuity (v0.1.1):** Sub→Lead messages use source `kind:'dsh-bridge'`/`form:'relay'` and retain `senderSessionId`/`senderRole`; Lead→Sub uses `kind:'user'` as a normal user bubble (the default "Execution requested" trigger mapping is unchanged). Async wake includes dsh-bridge (not human/context/natural-end/goal/forced); standby/open promotes with `promote:dsh-bridge`; parked messages steer into the same turn.
- **`probe:dsh-bridge` hold (v0.1.1):** an owned hold eligible for wait binding and the 30s recheck; holds-gone wakes the same turn. Optional public API `turnResident.notifyHoldChanged(sessionId)`: parked with live>0 makes no model call; live=0 with no awaitUser/timeout wakes the same turn; awaitUser/timeout clears boundSources only; an active wait clears/narrows; unknown/OFF/child/non-open/draining/finalizing/completed are ignored; never opens a new turn.

**Boundaries and scope**
- Focused on **reducing reading/review cost and improving the main-agent workflow**; switches let users choose. **Does not claim** higher completion rate, deliverable quality or cost savings.
- Only main/root sessions use main long turns; subagents/sub-sessions (`origin:'subagent'`, `delegationDepth>0`, parentSession; AgentTeams members) keep ordinary turns and optional protocol guidance.
- OFF/non-enabled and global OFF keep native behavior; global OFF is a master gate (fail-open, `/long-turn` rejected, holds not killed).
- **Breaking (vs v0.0.7):** old manual tools/protocol removed; `subagentDecisionProtocol` default ON→OFF; residual `config:` on `turn-resident` in old profile/home patches must be cleaned (installer backs up and cleans profile residual; home patch is reported read-only).

## Quick Start

Requirements: DSH **0.3.0-rc.5**, Node.js ≥ 20, Python 3, `patch` (or Python fallback). Optional: `dsh-claude-style` 0.23.2–0.23.5.

### 1. Try it in isolation first

```bash
git clone https://github.com/Turroise/dsh-longer-turn.git
cd dsh-longer-turn
bash scripts/install.sh \
  --dsh-home /tmp/dsh-longer-turn-home --profile web \
  --fresh-profile --shadow /tmp/dsh-longer-turn-shadow --with-theme
```

`--shadow` creates a disposable runtime with the rebuilt UI; `--fresh-profile` uses a minimal profile; **the real `~/.dsh` is not touched**.

### 2. Real installation

> [!IMPORTANT]
> A real install writes to `~/.dsh/profiles/web` and may trigger hot reload, interrupting an active turn. Back up, confirm no long turn is active, and pass `--allow-real-profile` only with explicit approval. The installer never modifies the global DSH install; restart `dsh web` from the user/host terminal and refresh. v0.1.0 includes Host/UI changes, so upgrading requires rerunning the installer (UI rebuilt); written paths are shown by the installer.

```bash
cd dsh-longer-turn
bash scripts/install.sh --dsh-home "$HOME/.dsh" --profile web --allow-real-profile
# Then restart dsh web from the host terminal and refresh the browser
```

### 3. Daily use and defaults

Dispatch tasks normally (standby has zero overhead); use `/long-turn <task>` (or `/long-turn` to arm the next message) for a forced long turn; on a resident task the main agent calls `turn_resident_finish` and writes a pure-text final report. Settings: Plugins → **Longer Turn (dsh-longer-turn)**.

| Component / entry | Default (v0.1.3) | Scope | OFF / exception behavior |
| --- | --- | --- | --- |
| Global long-turn `globalLongTurnEnabled` | ON | All main agents | Master gate: all disabled/fail open; `/long-turn` rejected; ON restores (per-session opt-out kept) |
| Session switch (composer bottom) | ON | One session | Immediate native fallback; persisted in session log; other sessions unaffected |
| Subagent protocol `subagentDecisionProtocol` | **OFF** (was ON in v0.0.7) | DSH subagents only | OFF: no prompt; `lead_decision` disabled; AgentTeams unaffected |
| `/long-turn` | command | Single-turn force | Normal user bubble; steering when busy, forced turn when idle; no durable switch change/cross-session; rejected when global OFF |
| `autoFinishWhenUndecided` | **OFF** | Resident main agent | OFF: silent auto-park while owned holds are live; ON: `undecided-auto-finish` (last pure text is the final, holds not cancelled) |
| `turn_resident_finish` | tool | Resident main agent | `complete`/`gate` + pure-text final summary; `detach` only ignores holds; standby returns `reason:'standby'` |
| Manual resident (v0.0.7) | — | — | **Removed in v0.0.8**: `report_submit`/`enable`/`disable` and old manual protocol |

How to use the tools, when to use them, and what the long turn is waiting for: see the [tool guide](docs/TOOLS.md) (Chinese).

## Rollback / Uninstall

> [!WARNING]
> Stop active long turns first. Do not use the Plugins uninstall button instead of `scripts/rollback.sh`: package-manager uninstall does not restore the installer backup. Rollback covers only the active install and does not restore non-installer edits; restart `dsh web`/refresh if client assets or the profile changed.

```bash
bash scripts/rollback.sh --dsh-home "$HOME/.dsh" --allow-real-profile
```

`rollback.sh` restores backed-up profile files, removes installer-created links/shadow runtime, and deletes `~/.dsh/longer-turn` (including checkpoints); restart `dsh web` after rollback (refresh only for client assets).

## <details><summary>How it works & compatibility matrix</summary>

### Architecture

DSH 0.3.0-rc.5 has no public extension point to park a turn without blocking `agent/turn-stopping`, and no whole-turn folding slot. The bundle contains a **minimal kernel patch** (`agent-loop` rc.5 parked phase, graceful-stop `setStopHandler`/`forceCancel`, `setWakeGate`), **Host plugins** (`turn-resident` + `subagent-protocol.js` + `turn-watcher`), a **rebuilt `ui-chat`** (rc.5) and a **vendored patched `@deepseek-ai/dsh-timeline` 0.3.0-rc.5** (`turn-resident-timeline` replacing official `timeline-experimental`: pauses Timeline reports while parked, bounded 3-retry backoff, `finishKind`/`usage` diagnostics). The installer stages the bundle at `$DSH_HOME/longer-turn/plugin/dsh-longer-turn`, links it and adds it to `dsh.profile.bundles`; the bundle patch replaces `agent-loop`/`ui-chat`. Host-only component rows use `dsh-longer-turn/*` subpaths and `row-locale`; Timeline/interface rows use relative paths (a package subpath would make rc.5 client-modules drop the browser client). **Do not add `config:` to the `turn-resident` row** (`install.sh`/`profile-migrate.py --check` clean profile residual; home patch is reported read-only). Parked state does not survive restart: the checkpoint loads read-only and injects recovery context.

### Compatibility matrix

| Item | Support / verification status |
| --- | --- |
| DSH | **0.3.0-rc.5** (`agent-loop`, `ui-chat`, `timeline` 0.3.0-rc.5; rc.4 payloads are rejected by the rc.5 compatibility gate); other versions unverified |
| Optional theme/integrations | `dsh-claude-style` **0.23.2–0.23.5** (0.23.5 is the current environment version; falls back to host tokens; 0.23.3–0.23.5 Plugins toggle may trigger a theme `pageerror`); `@changfenhuang/dsh-genui` 0.18.2; dsh-Go final-report exposure (behavioral only) |
| Runtime/install | Node.js ≥ 20; Python 3; `--shadow`/`--fresh-profile` isolated; real profile requires `--allow-real-profile` |
| Unsupported | DSH other than 0.3.0-rc.5; `dsh-sentinel` outside 0.16/0.17; no theme means no theme styling |

</details>

## Known Limits & Unverified

### Known limits

- Pinned to DSH 0.3.0-rc.5; upgrades require regenerating patches/UI. Standby ordinary tasks do not use finish/reminders.
- Intermediate-round length and style are prompt-guided; natural end is an auxiliary clause-level heuristic (unlisted phrasing relies on prompt); stop points inject no reminder/decision prompt: owned holds silent-park (`autoFinishWhenUndecided` may auto-finish), no-hold stops use implicit-complete or fail open; cost-gate detection uses the `probe:cost-gate` key; final scope relies on the current-turn `ledgerDigest` (≤60 rounds/~18k, output tails truncated).
- Graceful draining 60s/error/violation fails open with a forced stop; the host fallback summary cannot fabricate an assistant message (dsh-Go may only see Stopped).
- Compaction: no automatic digest/user-message injection (no new turn/model call); early-round synthesis relies on the finish/status/wait `ledgerDigest` (up to 60 rounds/~18k; output tail truncation; verbatim access not guaranteed); historical compaction digests are hidden in the UI; restart recovery injects a new turn.
- Finish/gate is model-guided (no structured gate classifier); an invalid final response records a rejected finish record and fails open (`finish-summary-rejected`). Prompt/tools are frozen per turn; config/toggle changes apply next turn; ON→OFF→ON history retains earlier `system/message`.
- `subagentDecisionProtocol` defaults OFF, DSH subagents only; AgentTeams tool schema does not expose `lead_decision` (members use their own messaging + batched `[NEED_LEAD_DECISION]`).
- **Cost-guard Timeline is always on:** DSH 0.3.0-rc.5 has no row-level lock API. Our settings card shows no switch for it and the rebuilt client hides the generic switch on that bundle row, but a programmatic switch or an older client can still toggle it — do not disable `turn-resident-timeline`, or parked pause / bounded retry protection is lost.
- Grouped settings cards and Chinese names come from the rebuilt client; older clients show the raw component rows and switches only. In the Plugins component list only host-only rows are localized; the Timeline and Long-turn interface rows must keep relative paths so their browser clients load (DSH 0.3.0-rc.5 client-modules ignores package-subpath rows), so those two rows show their raw paths.
- UI/theme: marquee single-pass, column box shadow-verified (real profile flat), count roll per-count, ~3 transient frames at turn start; Sodium stale-sheet pageerror under 0.23.3/0.23.5; Plugins details show a local module path (display only).
- The auto-popping sidebar task manager is **not this plugin**: third-party `dsh-better-sidebar` 0.36.0 defaults; turn off in Settings → Side card; optional agent-identity v0.0.5 bubble mode (Sub→Lead `{kind:'user',form:'user'}`) is treated as human steer in the same turn (no code change; default dsh-bridge/relay recommended; an exact end phrase may trigger natural-end; an armed `/long-turn` may be consumed).
- Residual `turn-resident` `config:` in old profile/home patches makes settings saves fail; the installer only cleans profile residual and reports home patch read-only.

### Real profile live acceptance

- **v0.1.3 (released; includes the folded v0.1.2 changes; DSH rc.5)**: real profile live **PASS 22/22** (installed and restarted 2026-12-26); offline Host **220/220 + 24/24**, UI **234/234**, verify 22/22, watcher 143/143, migrate **26/26**.
- **v0.1.1 (historical)**: offline Host **174/174 + 24/24**, UI **223/223** (theme 0.23.5), verify **20/20** (t52 17 checks); kept as published.
- **v0.1.0 (previous release)**: real profile live **PASS 33/33** (100-v010-natural-end, existing session, 0 new sessions: zh negative/positive, en `wrap up`; hidden `user-end`, `user-natural-end` + sealed complete, same turn completed, not Stopped/drain, no fixed heading); verify 19/19.
- **v0.0.9**: real profile live **PASS 56/56** (slash 19/19, 10-minute parked 25/25, digest 12/12).

### Unverified items (marked honestly; not claimed live-verified)

- **v0.1.3 real profile live: PASS 22/22** (rc.5 kernel/Timeline, no-reminder stops, finish guard, dsh-agent-factory 0.0.8, grouped settings/Chinese names, Timeline row-switch hiding and relative-path client rows all exercised on the real page); `dsh-bridge` relies on the contracted source.
- **dsh-Go runtime: NOT_RUN** (structural assertions/offline only); upstream sentinel vitest, paid-model long tasks: NOT_RUN.
- `/long-turn` rejection with global OFF, protocol-OFF child prompt, `ask_user_question`, checkpoint restart, real compaction: offline; not separately live-tested.
- Whole-turn Timeline has 1 active-setup request (parked 0); 98/100 attempts 1–3 were harness timing/assertion issues (not product bugs); one in-flight tool rejection after natural-end is the designed revision path (same turn).

### Permissions and security boundaries

- Writing the real `~/.dsh`, installing/upgrading and restarting `dsh web` require explicit user approval; scripts default to isolated targets and only write the real profile with `--allow-real-profile`; restarts are performed by the user/host.
- The public tree contains no local paths/credentials/session UUIDs/internal evidence paths; scan (current tree + read-only history) before release; published history/tags/releases are not rewritten without explicit user approval.

## License & Acknowledgments

Project code: [MIT](LICENSE). Third-party notices: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and `LICENSES/`.

The WebUI layout, wording, folding and process-summary conventions reference the official DSH turn-process view and `dsh-claude-style` 0.23.2–0.23.5 (MIT, Copyright (c) 2026 Nwflower) interaction/visual language, and use its public `--dsh-claude-*` CSS properties; no source/stylesheets are copied or redistributed, and the Sodium engine (PolyForm Shield) and fonts/art assets are not used or redistributed. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and `LICENSES/`.
