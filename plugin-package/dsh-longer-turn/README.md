# dsh-longer-turn

Event-driven long-turn residency and collapsible task-container presentation for DeepSeek Harness (DSH 0.3.0-rc.4).

**Current release: v0.1.1** (2026-12-23; previous v0.1.0). Installed on disk in the profile; the running `dsh web` awaits the coordinated restart. Offline: Host core **174/174** + final-exposure **24/24**, UI **223/223** (theme 0.23.5), verify **20/20** (t52 17 checks), watcher full **PASS** (73/73, 61/61, 12/12, 10/10, 143/143), config/packaging **26/26**. **v0.1.1 real profile live acceptance: NOT_RUN**; v0.1.0 (previous release) passed REAL 33/33; dsh-Go runtime **NOT_RUN**.

## Why this plugin

When external messages arrive in DSH (subagent reports, background jobs, watcher/sentinel events, human input), the current turn has usually already ended, splitting one long task across many turns. Reviewing the work then requires stitching the story together across turns.

This bundle nests turns triggered by external messages for the same user goal as **internal rounds of one long turn**. Waiting is event-driven (no polling, no injected heartbeats, no frozen session). In a resident long turn the main agent calls **`turn_resident_finish`** (complete/gate), then writes the final pure-text report synthesizing all internal rounds; the process collapses leaving the final report visible, and expanding restores every record (reasoning, text, tool output, genUI cards, tables) with nodes kept mounted.

## Scope

- Focused on reducing reading/review cost and improving the main-agent workflow; switches let the user choose; OFF restores native DSH behavior.
- Does **not** claim improved task completion rate, deliverable quality or cost savings.
- Main-agent long-turn rules apply only to main/root sessions; subagents/sub-sessions (AgentTeams members included) keep ordinary turns and optional subagent protocol guidance.

## What you get (v0.0.8)

- **Lazy auto-promotion (standby native pass-through):** a main-agent ON turn starts in standby; ordinary messages/pure-text replies end natively in one step (zero extra tools/reminders/records/delay/model calls). Only `/long-turn`, a turn-owned async hold (subagent/background job/watcher/sentinel) or human steer/queued injection promotes to resident.
- **Finish-only resident lifecycle:** resident main-agent long turns end via `turn_resident_finish` (`complete`/`gate`) + the next pure-text, tool-free final summary. Missing finish gets same-turn reminders (3 → fail-open); 3 post-final tool violations fail open. `turn_resident_wait` and read-only `turn_resident_status` remain. Removed in v0.0.8: `turn_resident_report_submit`, `turn_resident_enable`, `turn_resident_disable` and the old manual resident protocol.
- **Static prompt/tools:** one static `turn-resident:main-policy` section and statically registered tools, frozen per turn (prompt-cache safe); config/toggle changes apply next turn; promotion/drain/checkpoint/compaction use runtime `turn-resident/*` messages.
- **Graceful stop:** first stop on a resident turn enters `draining` and injects a pure-text wrap-up summary (success keeps `turn/end completed` + `drainOutcome:'summarized'`); second stop/force aborts immediately (`forced`); 60s/error/tool violation fails open with a host fallback summary (`drainSummary` + stop record); UI shows the draining dock notice and Stopped; standby/OFF/child stop natively.
- **Checkpoint / compaction defense:** compact `resident-checkpoint` at `$DSH_HOME/longer-turn/checkpoints/<sessionId>.json` on round end, hold change, finish, graceful abort, turn end and compaction events (atomic, event-driven, no timers); restart loads read-only and the successor's first real turn injects one recovery context; `compaction/*` triggers a ledger/checkpoint digest while Host ledger/rounds stay independent of the model-visible surface.
- **Plugins settings page:** `globalLongTurnEnabled` (default true) and `subagentDecisionProtocol` (default **false**) via configForms entry `turn-resident`. Global OFF is a master gate (all disabled, fail-open, `/long-turn` rejected); ON restores main agents with per-session opt-out. The subagent decision protocol is a separate low-coupling module (prompt `turn-resident:subagent-decision-protocol` + `turn_resident_lead_decision`), DSH subagents/child sessions only; AgentTeams is unaffected. **Do not add `config:` on the `turn-resident` patch row** (defaults come from the Host Config schema); residual profile config is detected, backed up and safely cleaned by `scripts/install.sh` (home patch is reported read-only; `profile-migrate.py --check` inspects read-only).
- **Timeline guard shipped in the bundle:** vendored `@deepseek-ai/dsh-timeline` 0.3.0-rc.4 (`turn-resident-timeline`, relative path) replaces the official `timeline-experimental` row: Timeline reports pause while a turn is parked, summary retries are bounded to 3 (exponential backoff), and failures include `finishKind`/`usage` diagnostics — no separate local runtime patch is needed.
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

## Install and manage

Install into a DSH profile as a bundle (`dsh-longer-turn` in `dsh.profile.bundles`) via `scripts/install.sh`; `scripts/rollback.sh` restores the backed-up profile. v0.0.8 changes kernel/Host/UI, so upgrading requires rerunning the installer; `dsh web` restart/refresh follows the README. Never add `config:` to the `turn-resident` row.

## Links

- [Repository README](https://github.com/Turroise/dsh-longer-turn/blob/main/README.md) (Simplified Chinese primary)
- [Release notes](https://github.com/Turroise/dsh-longer-turn/releases) and [v0.0.8 notes](https://github.com/Turroise/dsh-longer-turn/blob/main/docs/releases/v0.0.8.md)
- [Technical details](docs/DETAIL.md) (English) / [技术细节](docs/DETAIL.zh.md)
