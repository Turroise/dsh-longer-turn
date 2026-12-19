# Changelog

All notable changes to `dsh-longer-turn` (formerly `dsh-turn-resident`) are documented here.
The project follows semantic versioning within the `0.0.x` line established by v0.0.1 and v0.0.2.

## [0.0.6] — 2026-12-19 (released)

Host brief-report style v2 release on top of released v0.0.5.1, and the **latest public release**.
**v0.0.5.1 is the previous release** and its tag/release/commit `1ee7e16` are not rewritten; v0.0.5
is the prior release (not rewritten). UI, kernel and watcher are unchanged from v0.0.5.1. Offline
checks and real 3080 acceptance on the installed v0.0.6 build have passed.

### Added

- **Dynamic round-report style system-prompt section.** `turn-resident:round-report-style` (primary
  marker `[turn-resident round-report-style]` plus v2 marker `[turn-resident round-report-style:v2]`,
  order `PLAN_POLICY + 10`) is registered via `ctx.inject(['systemPrompt'])` and evaluated per step.
  It is present for auto (ON), manual resident and `/long-turn` forced turns (including the first
  forced step on an OFF session via the pending forced hint), and absent for ordinary OFF turns.
  The constant text appears exactly once with stable length (no per-step growth), adds no
  user-visible message/tool result/session record/extra model call, and prompt changes appear only
  as standard `system/message` admissions while the mode stays active; toggling OFF withdraws it.
- **Brief but substantive phase reports.** Each intermediate/internal-round visible reply should be
  a substantive phase report — a few sentences or 3–5 concise bullets covering what was done, key
  results/findings/decisions, important outputs, and the next step or blockers — not a bare
  one-liner and not the complete final solution/plan/deliverable.
- **Tools and rich outputs preserved.** The guidance limits only visible prose verbosity:
  intermediate rounds keep calling whatever tools the task needs and may produce genUI cards,
  tables and other rich outputs, which remain part of that internal round's output.
- **Final report synthesizes ALL internal rounds.** The concluding final report is the complete,
  self-contained user-facing report (full results, details, deliverables, unresolved items)
  synthesizing every internal round, not merely a repeat of the last intermediate round or a pointer
  to earlier rounds.
- **Model-guided contract.** The Host does not structurally reject an over-long intermediate reply;
  two-step `turn_resident_report_submit` + pure-text final report and ledger coverage for manual
  resident remain the structural checks and are unchanged. The guidance is English, matching the
  existing Host prompts, and is global per active mode/turn rather than per round.

### Verification (released; offline + real 3080)

- Host core suite **564/564 PASS**, including `round-style-auto` (2 calls before/after park/wake,
  markers once, equal length, wording flags, no marker in user/assistant messages, one user message),
  `round-style-off` (native call, no markers/wording), `round-style-forced-off` (OFF turn 1 native,
  `/long-turn` forced turn 2 with markers once/stable length; sources user + long-turn-command) and
  manual resident (`main.round_style_manual_resident`); report-structure 31/31.
- WebUI suite **186/186 PASS** (unchanged v0.0.5.1 UI); watcher **142/142 PASS**.
- Package checks: Plugins visibility/switching **8/8**; joint smoke **22/22 shadow + 22/22 profile**;
  manifests 0 mismatch; public sanitized Host payload; `after-turn-upgrade.sh --dry-run` preflight OK.
- **Final-build real 3080 acceptance (t106, 2026-12-19): 39/39 PASS** on the installed v0.0.6
  build in the same existing session (no new session; session directories unchanged; 30 validated
  DOM/session checks + 9 install/runtime checks). System messages contain the primary and v2
  markers exactly once with stable length and the substantive-brief / 3–5 bullets / tools+genUI /
  ALL-round synthesis wording; markers are not leaked into visible messages. Single turn (`turn/start`
  seq 140 → `turn/end` seq 195 completed), 2 jobs registered+settled, 2 tool-job wakes in the same
  turn (steps 2/3). 2 DOM internal rounds: phase round (seq 222) prose 310 chars/3 bullets + a
  ```dsh-ui 2-row status table with DOM round-block `genuiCount=2`, `outputLen=1755` (genUI used and
  preserved in the intermediate round, not the full final deliverable); final round (seq 238) raw
  1179 chars (prose 717) + final table covering `V006_STAGE1`/`stage1.done` and `V006_STAGE2`/
  `stage2.done`, longer than the intermediate round, non-repetitive, synthesis wording, after the
  last wake, visible. Tools `bash`, `validate_dsh_ui`, `skill(genui)`; no unexpected tool errors,
  turn not error/aborted, no console/page errors. First run (turn 6) had no intermediate visible
  text only because the prompt allowed blocking `job_output(wait:true)` (product injection passed);
  turn 7 disallowed blocking waits and required a phase report per notification. Both jobs settled
  almost simultaneously (seq 218/220), so the phase report was a batch wake: 2 internal rounds, not 3.
- **Known limitations:** brevity and all-round synthesis are model-guided (no structural prose
  check); the guidance is English and global per active mode/turn; ON→OFF→ON history keeps earlier
  admitted system messages until compaction; the forced-OFF pending-hint arm edge; previous
  v0.0.5.1 UI limits remain (marquee single pass, column box shadow-verified / real profile flat,
  count roll per-count, minor ~first 3 frames transient context rows before settling).
- v0.0.5.1 remains the previous release and is not rewritten; v0.0.6 changes only the Host prompt layer.

## [0.0.5.1] — 2026-12-19 (released)

UI-alignment patch release on top of released v0.0.5. **v0.0.5 is the previous release** and its
tag/release/commit `226dc92` are not rewritten. Host core (`ecd3ba4a…`), kernel and watcher are
unchanged from v0.0.5; the v0.0.6 round-report-style prompt changes (t96/t98) are **not** included.
Offline checks and real 3080 same-session re-verification have passed; v0.0.5.1 was the latest release at its release time (now the previous release; v0.0.6 is latest).

### Changed

- **Full visual alignment with the `dsh-claude-style` theme language** (approved A1–A11/B1–B8/C):
  round headers use 14px/500 pure tertiary text with tabular numbers (no custom pill/bold); the
  process box adapts to the theme's `processRows` mode (flat rows with dividers in the verified
  profile; the theme's column box with border, inline divider and 400px/50vh cap when column mode is
  active); the outer status row follows the official structure (label left, chevron right, no custom
  dot; waiting uses the theme awaiting color and running uses the theme shimmer/sweep); cumulative
  statistics are low-weight theme footnote text near the toggle (`Output` stays in cumulative stats,
  not in the round header); narrow 390px layouts fit with ellipsis, dark-mode hierarchy is aligned,
  and forced plain turns keep a non-clickable static header.
- **Running internal rounds auto-expand.** While an internal round is running its event list opens
  automatically; when the round ends it collapses automatically, and the next running round opens
  again. Completed rounds are collapsed by default (manual expand still works). Collapsing the outer
  process still hides all rounds; state survives outer/round toggles and node identity changes.
- **Live-DSH active-round grouping fix (t101).** Real DSH injects non-trigger context entries at step
  start; those context members were previously used as a group anchor and caused the whole running
  round to leak into the native `[data-step-process]` group. Node-level exclusion now applies only
  to `entry.kind === 'node'`; group ownership follows real process content, non-trigger context
  members are filtered out in round-events mode, and empty groups render nothing. Running-round
  events stay inside the round block, and completion collapse is preserved. New
  `suite-live-context-group` (5 checks); UI suite **186/186**.
- **Round-header marquee and aligned meta columns.** When the source/trigger text overflows one line
  it shows an ellipsis at rest; hover or keyboard focus cancels the ellipsis and smoothly scrolls the
  hidden tail into view, restoring on leave. It only triggers when overflowing and respects
  `prefers-reduced-motion`. Source text uses `flex: min-width: 0` truncation while the right-hand
  meta columns (time/status/duration) are aligned and fixed-width so long sources no longer push
  them around, including on narrow screens.
- **Removed inter-event divider lines and equalized event row widths.** The `.5px` border between
  adjacent thinking/tool/context rows (flat and column modes) is removed; all event rows, including
  rows nested in native groups, use the same full-width box model, padding and margins, with DOM
  width assertions.
- **Animation parity with the theme.** 120ms feedback, the 3s title-shine sweep, 1.2s waiting
  breathe, 0.16s count roll, running sweep/shimmer, expand/collapse, hover/focus, glyph/pulse and
  fade masks are aligned to theme timings/keyframes and respect reduced motion, with computed-style
  and keyframe assertions; the already-approved expand/collapse motion is unchanged.
- **UI-only patch.** Host core remains v0.0.5's `ecd3ba4a…`; kernel/watcher unchanged; no
  round-report-style prompt is included (that belongs to v0.0.6).

### Verification (released; offline + real 3080)

- WebUI suite **186/186 PASS** on DSH 0.3.0-rc.4 (real profile unchanged), including visual
  alignment, active-round auto-expand, header marquee/right-meta columns, removed event dividers,
  equal event-row widths, animation/keyframe parity and live-DSH context-group ownership
  (`suite-live-context-group`).
- Host suite **550/550 PASS** (unchanged v0.0.5 Host), watcher **142/142 PASS**.
- Package checks: Plugins visibility/switching **8/8**; joint smoke **22/22 shadow + 22/22 profile**;
  manifests 0 mismatch; public sanitized UI rebuild; `after-turn-upgrade.sh --dry-run` preflight OK.
- **Real 3080 same-session re-verification (t103): 27/27 PASS** on the installed v0.0.5.1 build
  reusing an existing session (no new session created): running round header open/aria true;
  `[data-resident-round-events-content]` visible with 2 tool rows + context rows inside,
  outsideCount=0, no visible native step-process leak; steady samples 5/5 clean; after completion
  the round auto-collapsed with rows still mounted; border-top=0; equal widths (742.39 px at
  x=339.61); no horizontal overflow; header/meta/duration/final intact; no resident console or
  page errors. The initial live smoke (t100) passed 19/21 and exposed the running-round native
  leak; t101 fixed live-context group ownership.
- v0.0.5 is the prior release and is not rewritten; v0.0.5.1 was the latest release at its release time (now the previous release; v0.0.6 is latest). v0.0.5.1
  does not include the v0.0.6 round-report-style prompt changes (t96/t98).
- Known limitations: the A10 count roll is per-count, not per-digit; the marquee is a single pass;
  column-mode process boxes were verified in shadow mode (the real profile uses `processRows=flat`);
  minor transient — during roughly the first 3 frames of a turn, 2 context rows can briefly appear
  outside the round events content / in 1 native wrapper before settling (steady 5/5 clean).

## [0.0.5] — 2026-12-19 (released)

This release continues the `0.0.x` line from released v0.0.3 and is the **latest release** (v0.0.3 is
the prior release). The intermediate v0.0.4 candidate was never released and is folded into v0.0.5.
Offline checks and real 3080 acceptance on the installed v0.0.5 build have passed; the one known
limitation (the all-gone live path is covered by headless tests, not a fresh live case) is documented
under Verification.

### Added

- **`/long-turn` slash command.** `/long-turn <task>` or `/long-turn` to arm the next message
  explicitly enables long-turn behavior for that turn through a durable per-turn force record that
  auto mode and the UI both recognize. It works when the session switch is OFF (only the forced turn
  uses long-turn presentation), is idempotent, does not change the durable switch, and does not leak
  across sessions. The Host registers it with `ctx.commands.register`; the handler never forwards the
  command line to the model.
- **Long-turn lifecycle: wait/finish intent, owned holds, all-gone wakes.** At every stop boundary
  the model declares completion/wait/continue intent and the Host guarantees wakeability, ownership
  and bounds. Auto mode waits by default only for turn-owned live holds (new/grown jobs, watchers,
  probes, sentinel counts, and running subagents/AgentTeams members); unrelated pre-existing holds
  are ignored. `turn_resident_wait` explicitly binds live sources, `awaitUser`, or a one-shot
  `timeoutMs` checkpoint; unknown/settled sources or no wake path are rejected with actionable hints
  and never park. `turn_resident_finish({detach:true})` lets auto/forced turns complete while holds
  remain, without killing them or altering the durable switch. Empty park wakes and all-gone /
  timed-out / lost-holds conditions inject a same-turn synthetic system step (`wait sources
  ended`/`timed out`/`sources lost`) so the model re-evaluates; consecutive empty wakes are capped
  (>3 fails open with a reason); no arbitrary short wall-clock cap is imposed. Restart/resume with
  lost holds injects a re-evaluation step. Waiting state/reason/source/deadline appear in
  `turnResident/state`, durable `plugin:turn-resident/wait` records and the waiting UI; synthetic
  triggers render readable labels. Covered by Host auto-wait/ownership/all-gone/timeout/resume
  scenarios (Host **550/550**) and UI waiting/synthetic checks (UI **160/160**).

### Changed

- **Plain-answer auto/forced turns use the long-turn container too.** Auto/forced resident turns now
  always count as process containers even when their only entry is the final answer;
  `resident-process` is hidden only when `hasProcess !== true`, and `ChatFlow` creates a header-only
  round block for a member-less round before the toggle so the single
  `rounds → stats → toggle → final` order is preserved. This removes the native turn-process leak
  and duplicate `Completed` status; forced record order is order-independent and covered by the new
  `suite-plain-long-turn` (4 checks). UI **160/160**.
- **Outer toggle row moved directly above the final report.** Each turn has one outer toggle cluster,
  placed after all internal rounds and immediately before the final report (never in the middle of a
  round); clicking it expands the process upward while rounds keep chronological order, and the
  collapsed state leaves only the toggle row plus the final report. The stats clip stays inside the
  toggle cluster.
- **Round events are collapsed by default.** Each internal round opens as a compact single-line
  header; clicking the round header opens its bounded scrollable event list, and the round's visible
  output report stays visible.
- **Simplified single-line round header.** The header shows `Round N → event indicators → trigger →
  HH:MM → status → duration`, with the duration after the status and **without parentheses** (e.g.
  `Internal round 1 Thinking×2 Tools×2 Records×2 User 19:50 Done 4s`); the footer, duplicate per-round
  statistics and last-text brief were removed. Event indicators remain between the title and trigger
  instruction.
- **OFF restores full theme-native process presentation.** With Long-turn mode OFF no resident nodes
  are rendered; native process groups keep the theme's scroll box and separate per-event rows
  (no aggregated single row), matching stock DSH/`dsh-claude-style`.

- **Session switch renamed and moved inline.** The per-session switch is now labeled **Long-turn
  mode** (Chinese: **长轮次模式**) and sits in the official composer bottom control row
  (`conversation.input.right`) immediately left of the model/effort/context stats, using normal flex
  flow with reserved gaps instead of absolute positioning. The control uses the official `Switch`
  primitive (36×20, official label typography) with the existing data hooks and an inner
  `role=switch`/`aria-checked` button. Verified zero overlap at 1440/1280/390 in default and
  `dsh-claude-style` themes; at ≤520px only the accessible switch track remains.
- **Instant per-session OFF/ON, including history.** The switch gate is keyed per session
  (`ChatNodeStore`) and synchronized from the durable `plugin:turn-resident/setting` record, RPC state
  and chat snapshots. Turning it OFF immediately removes every long-turn container, round block, stats
  row and footer for **all** turns of that session (including already-rendered history), restoring
  native DSH / `dsh-claude-style` rendering without a reload; turning it ON restores them immediately.
  Other sessions are unaffected; the persisted setting and `turnResident/state` /
  `turnResident/setEnabled` RPC remain the source of truth (default on).
- **All ON turns show one row per event.** When Long-turn mode is ON, every turn with process content
  — ordinary single-round, multi-round, auto and resident — renders per-event rounds. The aggregate
  "N thoughts / M commands" process header and theme process summary are suppressed; every thinking,
  tool and record event is its own native row (collapsed by default behind the round header, one row
  per event when opened), and multiple think/tool blocks in the same step each get their own row.
  OFF still renders the official/theme native presentation. Per-round event indicators
  (thinking/tool/record counts) sit immediately right of the round title and left of the trigger
  instruction. All events of a round live in one bounded scroll box
  (`[data-resident-round-events]`, `max-height: min(360px, 45vh)`, scrollbar and fade masks);
  visible assistant output stays outside the box (the per-round stats footer was removed).
- **Stopped, interrupted and failed turns can be folded manually.** The outer fold is decoupled from
  auto-collapse eligibility; any turn with process content has an enabled outer control with a stable
  key, and round toggles and individual event rows (`[data-disclosure-row]`) remain clickable after an
  aborted/error turn end. Outer and round controls carry `data-turn-trigger`. Closed unqualified turns
  (no qualified report) have no fabricated final answer: collapsing one manually hides its last
  assistant output together with the process.
- **Auto long-turn mode (Host).** With the switch ON (`enabled=true`, default), the Host selects auto
  long-turn mode without an explicit `turn_resident_enable`. At each `agent/turn-stopping` boundary it
  checks pending holds synchronously (no awaits, no model calls): running/stopping background jobs,
  running subagent descendants, active watches and undelivered watcher events, and sentinel-compat
  pending fires (`SentinelCompat.pendingFor(sessionId)`, with per-session `pendingBatches` fallback).
  With holds the existing kernel patch parks and wakes the same turn; with no holds the turn ends
  natively (`turn/end completed`). Auto turns record `resident:true, auto:true`; a normally completed
  auto turn without a qualified report shows Completed and collapses by default with its last answer
  exposed. `turnResident/state` adds `mode:"auto"`, `pendingHolds` and optional `turnAuto`;
  `pendingHolds` is a 2.5s-polled header hint (`data-resident-pending-holds`, title; display-only,
  events remain authoritative). Manual `turn_resident_enable` upgrades to strict resident,
  `turn_resident_finish` enters the two-step report protocol, and OFF remains fail-open.
- **Watcher sentinel pending queries.** `SentinelCompat.pendingFor(sessionId)` returns read-only
  descriptors for undelivered sentinel fires so Host auto holds account for watcher-sidecar batches;
  the per-session `pendingBatches` fallback remains when it is absent.
- **Outer expand/collapse motion aligned with official/theme transitions.** The stats row (now a
  padding-free clip wrapper `[data-resident-stats="true"]` around `.statsRow`) and all round blocks
  of a folding turn move together on one motion clock: resident rounds use the theme's 200ms ease-out
  (`duration-move`) with no 50ms delay, native rows keep the official motion, and reduced motion
  still commits immediately. The outer process button and round toggles carry `data-turn-trigger`
  (a theme-private dependency: `dsh-claude-style` 0.23.4's generic collapse handler guards on
  `[data-turn-process], [data-turn-trigger]`, so clicks are not deferred or intercepted). Final theme benchmark (120-line reasoning +
  tool, 1440×1000): max final-answer step 80.6→35.3px expand and 52.0→35.4px collapse, normal-frame
  max step 13.4–13.5% in both themes (matching the theme's native step-process fold at 13.4–13.6%);
  collapse motion window 367→183ms; worst frame 16.8ms with 0 frames >20ms; TaskDuration
  124.3→112.1ms. Default theme: normal-frame 13.4–13.5% max step over 183ms. `clickMs` includes
  Playwright dispatch overhead and is not a frame metric; raw medians (expand/collapse):
  before-theme 78/40ms, after-theme 68/78ms, after-default 58/73ms.

- **Auto long turns no longer end while AgentTeams subagents are still running.** A redundant
  `subagent-settled` notice filtered to an empty pre-step decision by AgentTeams mailbox admission
  previously hit the kernel `turnEnds && messages.length === 0` break and wrote
  `turn/end completed` while other descendants were running. The kernel now re-runs the
  stop-boundary hold evaluation on an empty decision: fresh holds re-arm residency and re-park,
  `nextTurn` (`followup`) input is consumed in the same turn as the next step, and `nextStep`
  messages are claimed normally; `turn/end` only happens when no holds remain (auto), the turn is
  sealed by a qualified report, or the plugin fails open. New headless `auto-subagent-notice`
  scenario; Host suite **550/550**.
- **Internal round duration position.** Duration follows the status without parentheses:
  `Round N → event indicators → trigger → HH:MM → status → duration` (e.g.
  `Internal round 1 Thinking×2 Tools×2 Records×2 User 19:50 Done 4s`).
### Fixed

- **Session-switch stale-poll race.** The 2.5s `turnResident/state` poll now restores `enabled` only on
  initial load; after initialization it updates only `mode`/`pendingHolds`/`turnAuto` and never
  overwrites a user toggle. The authoritative sources remain the `setEnabled` result and setting
  events; an in-flight initial response is epoch-guarded, and polling pauses while the tab is hidden.
  A stale-state regression verifies that a delayed poll cannot flip a freshly submitted OFF or ON
  back to the old value.
- **Flow-motion TDZ crash and rapid toggling.** `residentBatch` is now declared before the style loop
  in `flow-motion.ts`, so a mixed closing+revealing batch (rapid expand then collapse within the
  200ms reveal) no longer throws `ReferenceError: Cannot access 'residentBatch' before
  initialization`. A dual-theme regression covers a 70ms expand interrupt plus four 55ms toggles
  (no page/console errors, clean inline styles, restored state).

- **Auto-mode sentinel delivery gate.** The watcher plugin now resolves long-turn mode through a new
  packaged `plugin/resident-gate.js` module: `isResident` accepts `auto` and `resident` and rejects
  OFF/unknown/errors, so sentinel fires are delivered and can wake auto-mode turns.
  `SentinelCompat.pendingFor` is unchanged. The prior auto-mode 12-hour run was invalidated by a
  sentinel delivery failure at about 5 hours and is not acceptance evidence; the short auto-mode wake
  smoke (job + sentinel + watcher) passed, and the final 1-hour multi-event auto run included two
  sentinel wakes in the same turn.

### Baseline

- DSH pin is now **0.3.0-rc.4** (`agent-loop` and rebuilt `ui-chat` 0.3.0-rc.4; official rc.4
  `agent-loop`/`ui-chat` source and lib are byte-identical to rc.3, only package metadata changed);
  optional `dsh-claude-style` accepts 0.23.2/0.23.3/0.23.4 (0.23.4 is the current verification
  environment); plugin version is **0.0.5**. The kernel overlay path is
  `agent-loop-0.3.0-rc.4*` and the UI patch is `ui-chat-0.3.0-rc.4.patch`. Two-step dsh-Go final
  report, outer container/status/stats/scroll, auto mode and v0.0.3 behavior are unchanged.

### Verification (released; offline + real 3080)

- WebUI suite **160/160 PASS** on DSH 0.3.0-rc.4 (real profile unchanged), covering the outer toggle
  above the final report, collapsed round events, simplified round header, OFF theme-native scroll
  box/per-event rows, official `Switch` layout at 1440/1280/390 in both themes, `/long-turn` per-turn
  force with the switch OFF/ON, per-session historical OFF/ON, auto-completed rendering/pendingHolds,
  outer motion/perf and stale-poll regression checks.
- Host suite **550/550 PASS** (including `/long-turn` command scenarios and auto holds); watcher suite
  **142/142 PASS** (including `resident-gate` auto sentinel delivery and `SentinelCompat.pendingFor`).
- Package checks: Plugins visibility/switching **8/8**; joint smoke **22/22 shadow + 22/22 profile**
  (internal and public trees); manifests 0 mismatch; public sanitized UI rebuild; offline verification
  artifacts are retained in the development workspace.
- **Final-build real 3080 acceptance (2026-12-18/19):** watcher-min **123/123** (stamp 2026-12-19T0028);
  job **133/133** (stamp 2026-12-19T0045); `/long-turn` **13/13** (stamp 2026-12-19T1018, OFF+ON);
  lifecycle **5/5** (stamp 2026-12-19T1020: await-user, timeout, finish-detach, no-source,
  unrelated-hold); 1-hour multi-event auto **11/11** (stamp 2026-12-19T1012: 10:11:15–11:14:08 CST,
  3,773s single turn, 6 wakes = 4 jobs + 2 sentinel, 5 adapter requests, 0 idle requests, qualified
  final report and turn end); AgentTeams `--members` **7/7** for turn 114 and **7/7** for the final
  post-deploy captain turn 118 (6 completion notifications as same-turn internal steps, 4 members
  idle at captain end).
- **Known limitation:** the all-gone live path was **NOT_RUN** in the live lifecycle run because the
  fresh harness lacks a silent-disappear source; all-gone semantics are covered by the headless core
  **550/550** suite and the lifecycle self-test. All other lifecycle paths were real-verified.
- v0.0.4 was never released and the previous 12-hour plan is cancelled. Prior v0.0.3 live evidence is
  retained as historical and does not replace v0.0.5 validation.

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
