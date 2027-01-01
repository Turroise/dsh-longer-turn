# dsh-longer-turn

Event-driven long-turn residency and collapsible task-container presentation for DeepSeek Harness (DSH 0.4.0-rc.2).

**Current tree: v0.1.5** (candidate 2026-12-28, DSH 0.4.0-rc.2; not released/tagged/npm; latest published **v0.1.3**; v0.1.4 was never released and is superseded by v0.1.5, which includes its DSH 0.4.0-rc.2 adaptation). v0.1.5 offline: Host core **237/237** + final-exposure **24/24** (standby explicit-wait fix); v0.1.4 baseline suites unchanged: UI **234/234**, verify **22/22**, watcher **143/143**, config/packaging **26/26**, plugin-list **8/8 PASS**, joint smoke **22/22 + 22/22 PASS** (isolated DSH 0.4.0-rc.2). **v0.1.5 real profile live acceptance: NOT_RUN** (pending install + restart); v0.1.4 real profile live 22/22 is historical; v0.1.3 real profile live on rc.5: PASS 22/22; dsh-Go runtime **NOT_RUN**.

## Why this plugin

When external messages arrive in DSH (subagent reports, background jobs, watcher/sentinel events, human input), the current turn has usually already ended, splitting one long task across many turns. Reviewing the work then requires stitching the story together across turns.

This bundle nests turns triggered by external messages for the same user goal as **internal rounds of one long turn**. Waiting is event-driven (no polling, no injected heartbeats, no frozen session). In a resident long turn the main agent calls **`turn_resident_finish`** (complete/gate), then writes the final pure-text report synthesizing all internal rounds; the process collapses leaving the final report visible, and expanding restores every record (reasoning, text, tool output, genUI cards, tables) with nodes kept mounted.

## Scope

- Focused on reducing reading/review cost and improving the main-agent workflow; switches let the user choose; OFF restores native DSH behavior.
- Does **not** claim improved task completion rate, deliverable quality or cost savings.
- Main-agent long-turn rules apply only to main/root sessions; subagents/sub-sessions (AgentTeams members included) keep ordinary turns and optional subagent protocol guidance.

## What you get (v0.0.8)

- **Lazy auto-promotion (standby native pass-through):** a main-agent ON turn starts in standby; ordinary messages/pure-text replies end natively in one step (zero extra tools/reminders/records/delay/model calls). Only `/long-turn`, a turn-owned async hold (subagent/background job/watcher/sentinel) or human steer/queued injection promotes to resident.
- **Finish-only resident lifecycle:** resident main-agent long turns end via `turn_resident_finish` (`complete`/`gate`) + the next pure-text, tool-free final summary. v0.1.3 final: no finish-reminder/stop-decision injections; owned holds silent-park (`autoFinishWhenUndecided=true` + visible pure text → `undecided-auto-finish`), no-hold pure text → `implicit-complete`, tool-only/empty → fail-open `no-visible-completion`, invalid final → rejected record + `finish-summary-rejected`. `turn_resident_wait` and read-only `turn_resident_status` remain. `turnResident.registerFinishGuard(id, fn)` adds single-call finish pre-checks (ordinary `{accepted:false}` result, fail-open on guard errors); dsh-agent-factory 0.0.8 uses it. Removed in v0.0.8: `report_submit`/`enable`/`disable` and the old manual protocol.
- **Static prompt/tools:** one static `turn-resident:main-policy` section and statically registered tools, frozen per turn (prompt-cache safe); config/toggle changes apply next turn; promotion/drain/checkpoint/compaction use runtime `turn-resident/*` messages.
- **Graceful stop:** first stop on a resident turn enters `draining` and injects a pure-text wrap-up summary (success keeps `turn/end completed` + `drainOutcome:'summarized'`); second stop/force aborts immediately (`forced`); 60s/error/tool violation fails open with a host fallback summary (`drainSummary` + stop record); UI shows the draining dock notice and Stopped; standby/OFF/child stop natively.
- **Checkpoint / compaction defense:** compact `resident-checkpoint` at `$DSH_HOME/longer-turn/checkpoints/<sessionId>.json` on round end, hold change, finish, graceful abort, turn end and compaction events (atomic, event-driven, no timers); restart loads read-only and the successor's first real turn injects one recovery context; `compaction/*` triggers a ledger/checkpoint digest while Host ledger/rounds stay independent of the model-visible surface.
- **Plugins settings page:** grouped into three expandable component cards (Core runtime / Decisions & events / Interface) with always-on badges; sub-switches keep their hooks and persistence: `globalLongTurnEnabled` (default true), `subagentDecisionProtocol` (default **false**) and `autoFinishWhenUndecided` (default **false**) via configForms entry `turn-resident`. Global OFF is a master gate (all disabled, fail-open, `/long-turn` rejected); ON restores main agents with per-session opt-out. The subagent decision protocol is a separate low-coupling module (prompt `turn-resident:subagent-decision-protocol` + `turn_resident_lead_decision`), DSH subagents/child sessions only; AgentTeams is unaffected. Host-only bundle rows (agent-loop/host/watcher) use `dsh-longer-turn/*` subpaths and `row-locale` zh/en names; the Timeline and ui-chat rows keep relative paths (a package subpath would drop their browser clients) and show raw paths. **Do not add `config:` on the `turn-resident` patch row** (defaults come from the Host Config schema); residual profile config is detected, backed up and safely cleaned by `scripts/install.sh` (home patch is reported read-only; `profile-migrate.py --check` inspects read-only).
- **Timeline guard shipped in the bundle:** vendored patched `@deepseek-ai/dsh-timeline` 0.4.0-rc.2 (`turn-resident-timeline`, relative path `./payload/kernel/timeline-0.4.0-rc.2/lib/index.js`) replaces the official `timeline-experimental` row: parked pause, summary retries bounded to 3 (exponential backoff), `finishKind`/`usage` diagnostics, and 0.4 `AuxiliaryModel` compatibility (`config.reasoningEffort`) — no separate local runtime patch is needed. The cost-guard Timeline is always on and has no switch in the plugin settings card; the rebuilt client hides the generic component-row switch (0×0, not focusable under the rc.5 DOM). DSH 0.3.0-rc.5 has no row-level lock API, so do not disable that row programmatically; rc.4 timeline payloads are rejected by the rc.5 compatibility gate.
- **Two-level WebUI:** per-response process entries collapse as they settle; running rounds auto-expand, completed rounds collapse; outer process collapses after a qualified final report; folded nodes stay mounted (GenUI state survives). Plugins-page bundle entry with component rows and switches; disabling the bundle restores the built-in `agent-loop` and `ui-chat` rows.

## v0.0.9: normal user bubble `/long-turn`, same-turn steering, no compaction digest injection, ledgerDigest (released 2026-12-21)

- **`/long-turn <task>`** uses the normal user source and renders as an ordinary user bubble (no "Execution requested" synthetic trigger). While a long turn is open it steers into the same turn; when idle it starts a forced turn; arm semantics unchanged.
- **Compaction digest auto-injection removed**: no `[turn-resident compaction digest]` user/steer message, no new turn and no extra model call after compaction; checkpoint persistence stays passive. Historical compaction digest messages are hidden in the UI.
- **`ledgerDigest`** in `turn_resident_finish` / `turn_resident_status` / `turn_resident_wait` tool results (all retained rounds, up to 60 rounds / ~18k, early outputs; output tails truncated when oversized) replaces the removed compaction injection for early-round synthesis.
- **Timeline guard unchanged**: vendored patched `@deepseek-ai/dsh-timeline` 0.3.0-rc.4 (`timeline-experimental` disabled + relative `turn-resident-timeline`); pauses reports while parked, bounded 3-retry backoff, `finishKind`/`usage` diagnostics.
- v0.0.9 changes Host and UI: rerun `scripts/install.sh` (UI rebuilt); `turn-resident` row must not carry `config:`.

## v0.1.0: concise stage notes, current-turn final scope, natural-language end

- **Concise stage notes** for intermediate internal rounds (2–4 short bullets or 1–3 sentences: what this round did / key result or decision / next step; no restating earlier rounds or mini final report; tools/genUI still used).
- **Final report covers only this long turn**: no repetition of completed prior long turns; `ledgerDigest` is filtered to the current turn (`scope`/`currentTurn`/`turn`/`omittedPriorTurns`); finish/validation/reminders/DRAIN/USER_END follow the same scope.
- **Natural-language end**: a full-sentence user end instruction in a resident open turn (结束本轮/可以结束了/收尾吧/到此为止, end this turn/stop here/wrap up/we're done, etc.; conservative full-sentence patterns with negative guards) completes normally (`completed`, reason `user-natural-end`, `stopRequested:false`, `drainOutcome:null` — not Stopped/drain); hidden `turn-resident/user-end` notice is not shown as a trigger; same turn, no new turn, user bubble kept; standby/OFF/finalizing/draining ignore it; `/long-turn` markers excluded.
- **Natural report style**: no fixed "最终总结"/"Final Summary" heading by default; match the user's language/tone, use a meaningful heading only when helpful.
- All v0.0.9 fixes stay (`/long-turn` normal user bubble, no compaction digest auto-injection, `ledgerDigest` tool results, vendored Timeline guard); theme compatibility 0.23.2–0.23.5 (current 0.23.5). v0.1.0 changes Host and UI: rerun `scripts/install.sh` (UI rebuilt); `turn-resident` row must not carry `config:`.

## v0.1.1: dsh-bridge cross-session wake/hold, waiting round stays expanded

- **dsh-bridge cross-session continuity**: a new `'dsh-bridge'` async wake source. Sub→Lead messages arrive with source `kind:'dsh-bridge'`/`form:'relay'` and preserve `senderSessionId`/`senderRole`; Lead→Sub messages arrive as `kind:'user'` normal user bubbles (default "Execution requested" trigger mapping unchanged). The source is not treated as human/context/natural-end/goal/forced and is never suppressed; standby/open promotes to resident (`promote:dsh-bridge`), parked messages steer into the same turn.
- **`probe:dsh-bridge` owned hold**: participates in wait binding and the 30s recheck; holds-gone wakes the same turn. Optional public API `turnResident.notifyHoldChanged(sessionId)` (parked live>0 makes no model call; live=0 with no awaitUser/timeout wakes the same turn; awaitUser/timeout clears boundSources only; active wait clears/narrows; unknown/OFF/child/non-open/draining/finalizing/completed ignored; no new turn).
- **Waiting rounds stay expanded**: `running` and `waiting` rounds keep events open (no blank gap); only `completed`/`interrupted` default collapsed; manual toggle respected.
- **Sidebar task-manager popup** is not caused by this plugin: `dsh-better-sidebar` 0.36.0 defaults `autoOpenSubagent`/`autoOpenJobs`; disable them in Settings → Side card.
- v0.1.1 changes Host and UI: rerun `scripts/install.sh` (UI rebuilt); `turn-resident` row must not carry `config:`. v0.1.1 is released and installed on disk; the running `dsh web` awaits the coordinated restart.

## v0.1.5 (candidate 2026-12-28): standby explicit wait promotes the same turn

- **Fix — native standby explicit wait:** a valid `turn_resident_wait` (live source, `awaitUser`, or one-shot `timeoutMs`) from a main-session turn started in native standby now validates the wait, promotes that same turn to resident (`reason:'explicit-wait'`), then parks and wakes in the same turn. Previously the standby guard rejected the wait with `reason:'standby'`, so the turn completed and a later reply opened a new turn.
- **Invalid waits never promote:** unknown/settled sources, no wake path, global OFF, session OFF, child sessions, draining/finalizing and already-finishing turns are still rejected without promotion; no extra model calls or reminders.
- **Tool description:** `turn_resident_wait` now states that a valid explicit wait from a native standby main-session turn promotes that same turn to resident; the static main prompt is unchanged.
- **Contracts unchanged:** `turn_resident_finish`, `turn_resident_status`, `/long-turn`, settings, lazy auto-hold/human-steer promotion, Timeline and UI are unchanged; tool/API contract stays the same.
- **Verification (isolated on DSH 0.4.0-rc.2):** Host core **237/237** + final-exposure **24/24**, including `standby-explicit-wait` (10 checks) and `standby-wait-negatives` (7 checks). Real profile live v0.1.5: **NOT_RUN** (pending install + restart); v0.1.4 real profile live 22/22 is historical (never released; superseded by v0.1.5).

## v0.1.4 (candidate 2026-12-27; never released; superseded by v0.1.5): DSH 0.4.0-rc.1 adaptation (no contract change)

- **DSH 0.4.0-rc.1 baseline:** kernel overlays rebased to `agent-loop-0.4.0-rc.1` and `timeline-0.4.0-rc.1` (patches replayed on the 0.4 sources; Timeline carries the 0.4 client and the new `@deepseek-ai/dsh-auxiliary-model` peer); rebuilt `ui-chat` rebased to the 0.4 upstream sources plus the same plugin changes; `engines.dsh: >=0.4.0-rc.1 <0.4.0`; old rc.5 payloads/patch removed.
- **Host 0.4 API adaptation:** `job.attached === true` foreground jobs are no longer counted as async holds (only detached/background running/stopping jobs keep a resident turn parked); no `agentLoop.create`/agent-carrier dependence remains.
- **Auxiliary-model Timeline compatibility:** the patched Timeline uses the 0.4 `AuxiliaryModel` service (`config.reasoningEffort`; the old `reportReasoningEffort` field is rejected with a migration message).
- **Contracts unchanged:** `turnResident.registerFinishGuard(id, fn)`, state/stop/finish semantics, Timeline tools, and the no-reminder stop architecture (`autoFinishWhenUndecided`, cost-gate exception, `implicit-complete`, `finish-summary-rejected`) behave the same; `dsh-agent-factory` 0.0.10 (0.0.8+ compatible) integration is unchanged.
- **Verification (isolated on DSH 0.4.0-rc.1):** Host core 220/220 + final-exposure 24/24; UI 234/234; verify 22/22; watcher 143/143; config/packaging 26/26; plugin-list 8/8; joint shadow smoke 22/22 + 22/22. Real profile live v0.1.4: NOT_RUN at candidate time; later live-installed on DSH 0.4.0-rc.1 with **PASS 22/22** (2026-12-27; historical, never released).

## v0.1.3 final (released 2026-12-26): DSH 0.3.0-rc.5, no-reminder stops, waitIntent fix, registerFinishGuard, dsh-agent-factory 0.0.8

- **DSH 0.3.0-rc.5 baseline:** agent-loop, timeline and ui-chat payloads all 0.3.0-rc.5; `engines.dsh: >=0.3.0-rc.5 <0.3.0`; fixes the rc.5 peer compatibility gate that disabled the Timeline row.
- **No-reminder stop architecture:** removed `turn-resident/reminder` and `turn-resident/decision`; owned live holds + no finish/wait → silent auto-park; `autoFinishWhenUndecided=true` + visible pure text → `undecided-auto-finish`; cost-gate probe exception keeps auto-parking; no-hold pure text → `implicit-complete`; tool-only/empty → fail-open `no-visible-completion`; invalid final → `finish-summary-rejected` fail-open.
- **`waitIntent` retention:** synthetic `time-context`/`runtime-context`/instructions/plugin notices no longer clear a timeout/deferred wait.
- **`registerFinishGuard` API:** single-call finish pre-checks returning ordinary tool results; dsh-agent-factory 0.0.8 owns Review Packet/wrap-up policy and uses this API.
- **Verification:** Host 220/220 + 24/24; UI 234/234; verify 22/22; watcher 143/143; config/packaging 26/26; plugin-list 8/8 PASS; joint smoke 22/22 + 22/22 PASS. Real profile live v0.1.3: NOT_RUN.

## v0.1.3 rc.4 draft (superseded; never released): simplified prompt, grouped settings, host-row locale names, tool guide

- **Simplified static main policy:** work is described as this long turn's work / progress update / final report; no internal-step numbering or round self-talk; tool descriptions, notices, ledger notes and recovery texts aligned; ledger schema fields stay internal data keys.
- **Grouped settings + component localization:** three expandable cards with always-on badges; `row-locale` zh/en names and `dsh-longer-turn/*` subpaths for the host-only agent-loop, host and watcher rows. The client-bearing Timeline and ui-chat rows keep relative paths (`./payload/.../lib/index.js`): DSH 0.3.0-rc.4 client-modules ignores package-subpath rows, so both browser clients would otherwise be dropped (blank chat / missing Timeline client); those two rows therefore show raw relative paths in the Plugins component list. Timeline row has no switch in the settings card.
- **Tool guide:** `docs/TOOLS.md` documents the four long-turn tools, four watcher tools, `/long-turn`, companion tools and automatic behavior (not packaged in npm).
- **dsh-later (1.21.0) note:** a pending scheduled reminder stays red/overdue while a resident long turn is open because dsh-later waits for idle and clears its projection only after delivery; this plugin classifies dsh-later messages as genuine human input and requires no Host change. Upstream PR #18 is open (not merged, not verified in the installed version): https://github.com/dsh-plugin-collection/dsh-later/pull/18.
- **v0.1.2 changes included** (never released separately): live-hold stop decision notice, `autoFinishWhenUndecided` setting (default false), cost-gate auto-park exception, auxiliary natural-language end, hidden `turn-resident/decision` notice.

## v0.1.2: model-decided stop notice (removed in final v0.1.3), autoFinishWhenUndecided setting, cost-gate park, auxiliary natural end (never released; folded into v0.1.3)

- **Live-hold stop decision**: with live holds and no finish/wait, one hidden neutral `turn-resident/decision` notice is injected in the same turn (`form:'notice'`, `label:'stop-decision'`); the model chooses finish (ends the turn, holds stay alive) or wait/continue; no automatic park/finish at the first stop.
- **`autoFinishWhenUndecided` (default false, volatile)**: ignored notice + pure-text stop → false auto-parks; true auto-finishes as `undecided-auto-finish` (complete/source `undecided`, last pure text is the final, same turn completed, holds not cancelled); third settings switch; exposed in status; not in prompt/tools prefix.
- **Cost-gate exception**: live `probe:cost-gate*` skips the notice and auto-parks until low-price wake (0 extra calls; setting true still does not auto-finish; explicit finish/natural-end can still end).
- **Retained**: no-hold `implicit-complete`; explicit finish/gate/wait; auxiliary clause-level natural end; neutral static prompt (marker v1); concise stage notes/current-turn final scope/natural style.
- **UI**: third settings switch + hidden decision notice; index/package unchanged, client updated. Host+UI changed: rerun `scripts/install.sh --upgrade`; `turn-resident` row must not carry `config:`.

## Install and manage

Install into a DSH profile as a bundle (`dsh-longer-turn` in `dsh.profile.bundles`) via `scripts/install.sh`; `scripts/rollback.sh` restores the backed-up profile. v0.0.8 changes kernel/Host/UI, so upgrading requires rerunning the installer; `dsh web` restart/refresh follows the README. Never add `config:` to the `turn-resident` row.

## Links

- [Repository README](https://github.com/Turroise/dsh-longer-turn/blob/main/README.md) (Simplified Chinese primary)
- [Release notes](https://github.com/Turroise/dsh-longer-turn/releases) and [v0.1.3 notes](https://github.com/Turroise/dsh-longer-turn/blob/main/docs/releases/v0.1.3.md)
- [Technical details](docs/DETAIL.md) (English) / [技术细节](docs/DETAIL.zh.md)
