# dsh-longer-turn

Event-driven resident single-turn execution and collapsible task-container presentation for DeepSeek Harness (DSH 0.3.0-rc.4).

This README describes the **v0.0.7 release (2026-12-20)**; v0.0.6 is the previous release.

Verified: UI **195/195**, Host **595/595** (report-structure 31/31), watcher **142/142**; real 3080 acceptance **70/70** + real settings-page acceptance **18/18** in the same existing session (no new session). Not live-verified (covered offline/core/fixtures): global-OFF `/long-turn` rejection, real child prompt with protocol OFF, `turn_resident_lead_decision` in AgentTeams member tool schema (prompt says when available; members use their own messaging; plain child verified headlessly), and the initial `ask_user_question` gate live.

## Why this plugin

When external messages arrive in DSH (subagent reports, background jobs, watcher/sentinel events, human input), the current turn has usually already ended, splitting one long task across many turns. Reviewing the work then requires stitching the story together across turns.

This bundle nests turns triggered by external messages for the same user goal as **internal rounds of one long turn**. Waiting is event-driven (no polling, no injected heartbeats, no frozen session). When the goal is complete, the main agent calls **`turn_resident_finish`**, then writes the final pure-text report; the report synthesizes all internal rounds, and the process is collapsed leaving the final report visible. Expanding shows every intermediate record again — reasoning, text, tool output, genUI cards and tables — with nodes kept mounted so interactive state survives.

## Scope

- Focused on reducing human reading/review cost and improving the main-agent workflow.
- Switches are provided for the user to choose; turning the plugin/session switch off restores native DSH behavior.
- Does **not** claim improved task completion rate, deliverable quality or cost savings; it changes how long tasks are organized and presented across rounds.

## What you get

- One DSH turn across subagent messages, background jobs, human input, watchers and sentinel events; waiting makes zero model requests.
- **Finish-only main-agent lifecycle:** in a main/root session, a plain text-only stop no longer ends a long turn; call `turn_resident_finish` (`outcome: complete` or `gate`) and then write the final pure-text, tool-free summary synthesizing all internal rounds. Stops without finish get same-turn reminders (3-reminder limit, then fail-open); a major gate can end the round with `outcome: gate`. Manual resident mode keeps the two-step `turn_resident_report_submit` coverage protocol; the final report stays outside the collapsed process on dsh-Go mobile clients (behavioral compatibility only; no dsh-Go code copied).
- **Plugins settings page:** two switches (`globalLongTurnEnabled`, `subagentDecisionProtocol`, both default on) via configForms entry `turn-resident`; global OFF disables all main sessions (master gate, parked turns fail open), ON restores main sessions with per-session opt-out. Do not add `config:` on the `turn-resident` patch row; defaults come from the Host Config schema.
- **Subagent decision protocol:** child sessions do not enter the main finish-only lifecycle; they get a lightweight prompt to decide small matters locally and send only a major gate as one batched `[NEED_LEAD_DECISION]` message via `turn_resident_lead_decision`, delivered into the parent main long turn as a same-turn step.
- Two-level WebUI folding built into a rebuilt `ui-chat`: per-response process entries collapse as they settle, and the outer process collapses after a qualified report. Collapsed nodes stay mounted so GenUI state survives.
- Plugins-page bundle entry with component rows and switches; turning the bundle off restores the built-in `agent-loop` and `ui-chat` rows.

## Install and manage

Install into a DSH profile as a bundle (`dsh-longer-turn` in `dsh.profile.bundles`) via the package installer in the repository (`scripts/install.sh`); `scripts/rollback.sh` restores the backed-up profile. The Plugins page lists it under Installed plugins with its component rows and switches.

## Links

- Full description and technical details: [`docs/DETAIL.md`](docs/DETAIL.md) (English) / [`docs/DETAIL.zh.md`](docs/DETAIL.zh.md) (中文).
- Release notes and version history: [GitHub Releases](https://github.com/Turroise/dsh-longer-turn/releases).
