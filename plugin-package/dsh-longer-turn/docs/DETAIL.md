# dsh-longer-turn

Event-driven resident single-turn execution and collapsible process presentation for DeepSeek Harness (DSH 0.3.0-rc.3).

This bundle installs three cooperating pieces as one manageable Plugins entry:

- **Resident-turn kernel overlay** — replaces the built-in `agent-loop` row with a build that parks a turn explicitly after all `agent/turn-stopping` listeners settle, waiting for inbox events with zero model requests and no timers.
- **Host plugins** — `turn-resident` (parked lifecycle, event ingress, output ledger, `turn_resident_*` tools, final-report protocol) and `turn-watcher` (file/directory/process/port/command/HTTP/time/webhook watchers plus sentinel 0.16/0.17 compatibility).
- **Rebuilt `ui-chat`** — per-response process entries and an outer whole-turn fold. Every process node stays mounted while collapsed (`hidden="until-found"`), including GenUI cards and tables, so interactive state survives collapse and expand. Once the turn has a qualified final report and ends `completed`, only the final report, human messages and stop/error/degraded notices remain visible.

## Turn on the Plugins page

After installation, `dsh-longer-turn` appears under **Plugins** in the sidebar (Installed plugins) as a regular bundle card with its title, description and component rows. Switching it off removes the bundle layer and restores the built-in `agent-loop` and `ui-chat` rows; switching it on re-applies the whole feature. Per-row switches and the normal plugin-management API work on the rows `turn-resident-agent-loop`, `turn-resident`, `turn-watcher` and `turn-resident-ui-chat`.

Resident mode stays **off by default per session**. Enable it with `turn_resident_enable`, or set `autoEnable: true` on a profile override of the `turn-resident` row. Finish a resident task with `turn_resident_finish`, then follow the two-step final report: (1) call `turn_resident_report_submit` with `coveredSteps`/`unresolved` (no report body), and (2) in the following assistant response write the complete visible final report as pure text with no tool calls. The Host validates coverage and seals the turn at that pure-text boundary. This keeps the final report outside the collapsed process on dsh-Go mobile clients (behavioral compatibility only; no dsh-Go code copied or modified).

## v0.0.3: outer task container, stats, scroll and session switch

- Each eligible turn has a clickable task-container header showing accurate status (`Running`, `Waiting`, `Completed`, `Failed`, `Stopped`) and total duration from the `turn/start`/`turn/end` events. The header remains visible when collapsed; the final report, human messages, and stop/error/degraded notices stay outside.
- Cumulative statistics at the top of the process and per-round footer statistics use one definition from real session/ledger records: `rounds`, `thinking`, `output`, `tool` calls and `record` entries. Each record belongs to one round, so the outer totals equal the sum of the actual round stats.
- Each internal round's process body has a bounded maximum height with its own scrollbar and top/bottom fade masks. Collapsing a round folds only thinking/tool/process rows; that round's visible assistant output text and footer stats remain visible. Only the outer collapse hides the whole process.
- A per-session switch below the composer (right-aligned) controls this plugin for that session only. It defaults to on, is stored as `plugin:turn-resident/setting` in the session log, is independent per session and survives refresh, session switching and host restarts. Turning it on does not auto-enable resident mode; turning it off fail-opens the session (parked turn closes natively, further resident/watcher/sentinel work is refused or ignored, native DSH is unaffected).
- Decorative vertical rails left of user prompts and between the collapsed process/status row and the final report are removed.

## Compatibility and rollback

Pinned to DSH 0.3.0-rc.3 and the rebuilt `@deepseek-ai/dsh-client-ui-chat` 0.3.0-rc.3. The installer takes a backup of the profile manifest and patch before installing; its rollback restores them and removes the staged package. Real-profile changes take effect through DSH's profile reload/hot-reload, or after a restart when hot reload is off.
