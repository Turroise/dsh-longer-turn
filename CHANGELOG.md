# Changelog

All notable changes to `dsh-longer-turn` (formerly `dsh-turn-resident`) are documented here.
The project follows semantic versioning within the `0.0.x` line established by v0.0.1 and v0.0.2.

## [0.0.3] — 2026-12-16 (released)

This release continues the v0.0.2 version line. The earlier `v1.0.0` tag and GitHub release were
issued with an unauthorized version jump; both have been withdrawn (the GitHub release and tag were
removed; commit `85c02cf` remains in history) and are superseded by `0.0.3` (see [1.0.0] below).

### Added

- **Outer task container with status and total duration.** Each eligible turn gets a clickable
  header showing its real status (`Running`, `Waiting`, `Completed`, `Failed`, `Stopped`) and
  total duration (for example `Completed, took 5m 10s`, localized). Completion is only shown when
  the durable `turn/end` reason is `completed` and, for resident turns, a qualified final report
  exists. Duration is derived from the `turn/start` and `turn/end` event times; it updates while
  active and is not based on the final-report timestamp. The header remains visible when the
  process is collapsed.
- **Cumulative and per-round statistics.** The top of the execution record shows task totals and
  each internal round footer shows its own counts, using one consistent definition derived from
  real session/ledger entries: `rounds` (internal rounds), `thinking` (response records with
  reasoning), `output` (response records with visible text), `tool` (tool-call blocks recorded on
  response records; tool results are not double-counted), and `record` (response records that
  produced content, one per step, including the final-report step). Each record belongs to
  exactly one round, so the outer totals equal the sum of the per-round stats. Counts are not
  estimated and token usage is not included in these counters.
- **Session-level plugin switch.** A per-session switch labeled `Longer turn` (Chinese `长任务模式`)
  below the composer (right-aligned) turns the plugin's presentation and task processing on or off
  for that session only. While off, the page falls back to native DSH rendering while the switch
  stays visible and clickable; turning it back on restores plugin rendering and reconstructs
  historical turns from retained session records. It does not
  change global plugin installation, enablement, or configuration. The setting is stored in the
  session log as the durable plugin record `plugin:turn-resident/setting`
  (`{v: 1, enabled, time, source}`); the last record for a session wins. Sessions are independent;
  new sessions and older sessions without a setting record default to **on**. Refresh, session
  switching and host restarts replay the setting, while historical session records remain
  intact. The Host exposes `turnResident/setEnabled` and `turnResident/state`; `turn_resident_status`
  includes `enabled`. No new model tool or slash command is added.
- **Bounded internal-round scrolling.** Each internal round's native process body has a bounded
  maximum height of `min(400px, 50vh)` with its own vertical scrollbar (`overflow-y: auto`), clear
  boundaries and top/bottom linear-gradient fade masks instead of growing the page without limit;
  there is no second outer scroll layer. Native thinking/tool disclosure and interactions are
  preserved inside the scroll area.

### Changed

- **DSH baseline rebased to 0.3.0-rc.3.** The pinned baseline is now DSH 0.3.0-rc.3
  (`@deepseek-ai/dsh-agent-loop` and `@deepseek-ai/dsh-client-ui-chat` 0.3.0-rc.3). The official
  agent-loop and ui-chat code is byte-identical between 0.3.0-rc.2 and 0.3.0-rc.3 (only package
  metadata/READMEs changed). Kernel paths (`agent-loop-0.3.0-rc.3*`), the UI patch name
  (`ui-chat-0.3.0-rc.3.patch`), install pins, workspace-changes dependency version and manifest
  pins were updated accordingly; the plugin version remains 0.0.3.
- **Round folding keeps visible output.** Collapsing an internal round folds only its thinking,
  tool calls and process rows; that round's visible assistant output text and footer statistics
  stay visible. Only the outer container collapse hides the whole process; the final report,
  human messages and error/degraded notices remain outside and visible.
- **Task-container presentation follows the official UI and `dsh-claude-style` conventions.**
  The outer container, status/duration wording, process-summary categories and bounded scroll
  follow the visual language of DSH's turn-process view and `dsh-claude-style` 0.23.3, using the
  theme's public CSS custom properties when installed with host-token fallbacks otherwise.
- **Removed extra vertical rails.** The decorative vertical line left of user prompts and the
  rail between the collapsed process/status row and the final report are removed.
- **Bundle distribution and Plugins visibility** (first prepared in the misnumbered 1.0.0
  release): the project is distributed as a real DSH bundle package
  `plugin-package/dsh-longer-turn/`, appears under **Plugins → Installed plugins** as
  **Longer Turn (dsh-longer-turn)** with four component rows, and is managed by its bundle and
  row switches.
- **Incremental `--upgrade`** (from the same line of work): upgrades back up the current profile,
  remove only installer-generated patch blocks, and preserve all other profile dependencies,
  bundle selections and configuration. `rollback.sh` restores the pre-upgrade profile and
  retains a legacy `turn-resident` root for a second explicit rollback when applicable.
- **UI rounds and round counts** (from the same line of work): internal rounds are grouped by
  trigger source, native step-process groups stay nested, and the outer control shows the round
  count (`Process · N rounds` / `Process collapsed · N rounds`) when more than one round exists.

### Fixed

- **Session switch no longer overlaps the theme's bottom statistics row.** The session-level switch
  now renders in the composer dock's normal flow (`flex-wrap` + full-basis right-aligned row) instead
  of absolute positioning, so it does not cover `dsh-claude-style` 0.23.3's bottom statistics row on
  1440/1280/narrow viewports. Covered by the UI suite (102/102).
- **dsh-Go mobile final-report visibility (two-step final report).** After `turn_resident_finish`, the
  model first calls `turn_resident_report_submit` with `coveredSteps`/`unresolved` (no report body),
  then the next assistant response must be the complete visible final report as pure text with no
  tool calls; the Host validates coverage (excluding both report-attempt steps from the ledger) and
  seals the turn at that pure-text stop boundary. This fixes dsh-Go folding the final report into
  the process: without a provider `final_answer` signature dsh-Go only accepts the last text-bearing
  assistant message as the final answer when no tool/assistant row follows it, and the old
  same-step report+submit left a trailing tool row. Same-step report+submit is now rejected with a
  revision instruction. This is a plugin-side behavioral compatibility fix: dsh-Go (AGPL-3.0) is not
  modified and no dsh-Go code is copied; DSH Web is unaffected.
- `watch_*` tool results are serialized as JSON-safe values (undefined/functions omitted,
  non-finite numbers and array holes become `null`, `-0` becomes `0`, big integers become
  strings), and `turn_resident_*` outputs are hardened against non-JSON values.
- Rebuilt `ui-chat` keeps the official stylesheet identity and minified CSS serialization, so
  `dsh-claude-style` 0.23.3 recognizes `ChatView.module.css` on Chat pages and rewrites its
  rules without console errors.

### Known limitations

- Pinned to DSH `0.3.0-rc.3`; a DSH upgrade requires regenerating the pinned kernel/UI patches.
- Parked state is process-local; a host restart resumes with a new turn and a visible degraded
  notice.
- With `dsh-claude-style` 0.23.3 active, toggling the bundle off/on on the **Plugins** page can
  emit a theme `pageerror` (`sodium: …ChatView.module.css no longer carry the rules the table
  rewrites`). It is a stale-sheet check in the theme's Sodium head observer when the ui-chat
  stylesheet node is replaced; it also reproduces with the official ui-chat stylesheet alone.
  Chat pages load without console errors and bundle switching still works. The fix belongs in
  the theme refresh guard, not in this project.
- The `turn-resident-ui-chat` component row displays its module specifier as a local file path
  in the Plugins detail page; this is required for client-module package identity resolution and
  is cosmetic.
- dsh-Go final-report visibility requires the two-step final report (coverage submit followed by a
  separate pure-text, tool-free assistant response). Same-step report+submit has no dsh-Go-compatible
  fallback; historical turns recorded with the old layout are not rewritten and may still be folded
  by dsh-Go (DSH Web still renders them from the final-report record).

## [1.0.0] — 2026-12-15 (withdrawn; misnumbered)

- Renamed the project from `dsh-turn-resident` to `dsh-longer-turn` and shipped the first real
  bundle package, Plugins page visibility, streaming/waiting outer folding, internal rounds with
  round counts, safe in-place `--upgrade`, portable installer scripts and lossless watcher JSON.
- **This version number was an unauthorized jump from v0.0.2 and is withdrawn.** Its content is
  carried forward in `0.0.3`; the GitHub release and tag have been removed while the commit
  history (including `85c02cf`) is retained.

## [0.0.2] — 2026-12-15

- Profile installs mount the rebuilt UI under `turn-resident-ui-chat` and resolve chat settings
  from it and upstream `ui-chat`.
- Native step-process grouping stays active inside resident and extended-ordinary folds;
  `residentProcess` defaults to `extended`.
- Optional sentinel compatibility patch submitted upstream as `dsh-sentinel#23`.

## [0.0.1] — 2026-12-15

- Initial release: resident single-turn kernel overlay, `turn-resident` and `turn-watcher` Host
  plugins, rebuilt `ui-chat` with two-level process folding, sentinel compatibility and
  isolated verification.
