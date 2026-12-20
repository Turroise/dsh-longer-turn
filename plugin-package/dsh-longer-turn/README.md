# dsh-longer-turn

Event-driven long-turn residency and collapsible task-container presentation for DeepSeek Harness (DSH 0.3.0-rc.4).

**Current release: v0.0.8** (2026-12-21; previous v0.0.7). Offline final matrix: Host core **105/105** + final-exposure **24/24**, independent verify **17/17** (including 30h virtual clock t49 13/13), UI **205/205**, watcher full **PASS** (73/73, 61/61, 12/12, 10/10, 143/143). **Real profile live acceptance: PASS 56/56** (Timeline 11/11, short QA 11/11, drain 25/25, settings 9/9); dsh-Go runtime final exposure **NOT_RUN** (structural assertions only).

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

## Install and manage

Install into a DSH profile as a bundle (`dsh-longer-turn` in `dsh.profile.bundles`) via `scripts/install.sh`; `scripts/rollback.sh` restores the backed-up profile. v0.0.8 changes kernel/Host/UI, so upgrading requires rerunning the installer; `dsh web` restart/refresh follows the README. Never add `config:` to the `turn-resident` row.

## Links

- [Repository README](https://github.com/Turroise/dsh-longer-turn/blob/main/README.md) (Simplified Chinese primary)
- [Release notes](https://github.com/Turroise/dsh-longer-turn/releases) and [v0.0.8 notes](https://github.com/Turroise/dsh-longer-turn/blob/main/docs/releases/v0.0.8.md)
- [Technical details](docs/DETAIL.md) (English) / [技术细节](docs/DETAIL.zh.md)
