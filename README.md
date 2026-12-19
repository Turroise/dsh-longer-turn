[中文](README.zh-CN.md) | [English](README.md)

# DSH Longer Turn

**v0.0.6** (released 2026-12-19) — event-driven resident single-turn execution and collapsible task-container presentation for DeepSeek Harness (DSH). Changelog: [CHANGELOG.md](CHANGELOG.md).

**Version line:** **v0.0.6** is the latest release — a Host-only brief-report style feature on top of released **v0.0.5.1** (the previous release; its tag/release/commit `1ee7e16` are not rewritten). v0.0.5.1 is a UI-alignment patch on top of v0.0.5 (the prior release, commit `226dc92`, not rewritten). v0.0.5 continues the `0.0.x` line from v0.0.3 (the prior release); the intermediate v0.0.4 candidate was never released and is folded into v0.0.5. The earlier `v1.0.0` tag/release was a misnumbered jump and has been withdrawn (release and tag removed; commit `85c02cf` retained in history); its features are included in v0.0.3 (see the changelog).

This project keeps a long-running task in **one DSH turn** while subagents, background jobs, humans, watchers, and sentinel events keep arriving. Waiting is event-driven: no polling, no model heartbeat, no frozen session, and no tool call held open to keep the turn alive. The WebUI gathers intermediate reasoning, text, tool output, GenUI cards, and text tables into a two-level collapsible process region that folds per response and collapses to the final report when the turn completes.

The project was formerly named **dsh-turn-resident** (v0.0.2). A legacy v0.0.2 installation can be migrated in place with `scripts/install.sh --upgrade`; see [Upgrading from dsh-turn-resident / earlier versions](#upgrading-from-dsh-turn-resident--earlier-versions).

Pinned baseline: **DSH 0.3.0-rc.4**, with `@deepseek-ai/dsh-agent-loop` and `@deepseek-ai/dsh-client-ui-chat` **0.3.0-rc.4**. Optional visual integration: **dsh-claude-style 0.23.2/0.23.3/0.23.4**. Optional test integration: **@changfenhuang/dsh-genui 0.18.2**.

## Changes in v0.0.6 (released)

- **Brief, substantive intermediate-round reports.** In long-turn mode (ON/auto, `/long-turn`-forced, and manual resident), a dynamic system-prompt section `turn-resident:round-report-style` (primary marker plus the `:v2` marker, order `PLAN_POLICY + 10`) tells the model to make each intermediate/internal-round visible reply a substantive phase report — a few sentences or 3–5 concise bullets covering what was done, key results/findings/decisions, important outputs, and the next step or blockers — without dumping the complete final solution, full plan/analysis or final deliverable in the middle of the turn.
- **Tools and rich output stay first-class.** The guidance limits only visible prose verbosity: intermediate rounds keep calling the tools they need and may produce genUI cards, tables and other rich outputs; rich outputs remain part of that internal round's output.
- **Final report synthesizes ALL internal rounds.** When the turn concludes, the final report gives the complete, self-contained user-facing report with full results, details, deliverables and unresolved items, synthesizing every internal round — not merely repeating the last intermediate round or pointing back to earlier ones.
- **Activation and mechanics.** The section is evaluated dynamically per step through `ctx.inject(['systemPrompt'])`; it is present exactly once (constant text, stable length, no per-step growth) for `auto` and `resident` sessions and for forced OFF turns (including the first forced step via a pending hint for `/long-turn`), and absent for OFF ordinary turns. It adds no user-visible message, tool result, session record or extra model call; prompt changes appear only as standard `system/message` admissions while the mode stays active. The style contract is model-guided; the structural two-step final-report validation/ledger coverage for manual resident turns is unchanged.
- **Host-only change.** UI, kernel and watcher are unchanged from v0.0.5.1; v0.0.5.1 is the previous release and v0.0.5 is prior; neither is rewritten. **Real 3080 verification passed (t106 39/39, same existing session, no new session).**

## Changes in v0.0.5.1 (released)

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
- **Live-DSH active-round grouping fix (t101).** Real DSH injects non-trigger context entries at step start; those context members were previously used as a group anchor and caused the whole running round to leak into the native `[data-step-process]` group. Node-level exclusion now applies only to `entry.kind === 'node'`; group ownership follows real process content, non-trigger context members are filtered out in round-events mode, and empty groups render nothing. Running-round events stay inside the round block, and completion collapse is preserved. New `suite-live-context-group` (5 checks).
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
- **UI-only patch.** Host core remains v0.0.5's `ecd3ba4a…`, and kernel/watcher are unchanged.
  **The v0.0.6 round-report-style prompt changes (t96/t98) are not included in v0.0.5.1.**

## Changes in v0.0.5 (released)

- **Outer toggle row moved directly above the final report.** Each turn has one outer toggle cluster, placed after all internal rounds and immediately before the final report (never in the middle of a round); clicking it expands the process upward while rounds remain in chronological order, and the collapsed state leaves only the toggle row plus the final report. The stats clip stays inside the toggle cluster.
- **Round events are collapsed by default.** Each internal round opens as a compact single-line header; clicking the round header opens its bounded, scrollable event list. The round's visible output report stays visible.
- **Simplified single-line round header.** The header shows `Round N → event indicators → trigger → HH:MM → status → duration`; the duration follows the status **without parentheses** (e.g. `Internal round 1 Thinking×2 Tools×2 Records×2 User 19:50 Done 4s`). The footer, duplicate per-round statistics and last-text brief were removed. Event indicators remain between the title and trigger instruction.
- **OFF restores full theme-native process presentation.** With Long-turn mode OFF no resident nodes are rendered; native process groups keep the theme's scroll box and separate per-event rows (no aggregated single row), matching stock DSH/`dsh-claude-style`; toggling remains instant, per-session and reload-free.
- **`/long-turn` slash command.** `/long-turn <task>` or `/long-turn` to arm the next message explicitly enables long-turn behavior for that turn through a durable per-turn force record recognized by auto mode and the UI. It works when the session switch is OFF (only the forced turn uses long-turn presentation), is idempotent, does not change the durable switch, and does not leak across sessions. The Host registers it via `ctx.commands.register`; the handler never forwards the command line to the model.

- **Session switch renamed and moved inline.** The per-session switch is now labeled **Long-turn mode** (Chinese: **长轮次模式**) and sits in the official composer bottom control row immediately left of the model/effort/context stats, using normal flex flow with reserved gaps (not absolute positioning). It uses the official `Switch` primitive (36×20, official label typography) while keeping the `data-resident-session-switch`/`data-resident-session-enabled` hooks and an inner `role=switch`/`aria-checked` button. Verified zero overlap at 1440/1280/390 in both default and `dsh-claude-style` themes; at ≤520px only the accessible switch track remains visible.
- **Instant per-session OFF/ON, including history.** The switch gate is keyed per session. Turning it OFF immediately removes long-turn containers, round blocks, stats rows and footers for **all** turns of that session (including already-rendered history), restoring native DSH / `dsh-claude-style` rendering without a reload; turning it ON restores them immediately. Other sessions are unaffected. The durable `plugin:turn-resident/setting` record and `turnResident/state` / `turnResident/setEnabled` RPC remain the source of truth (default on). The 2.5s state poll only updates display hints (`mode`/`pendingHolds`/`turnAuto`) after the initial load and **never overwrites a user toggle**; an in-flight initial response is epoch-guarded, and polling pauses while the tab is hidden.
- **Internal rounds show one row per event.** When Long-turn mode is ON, every turn with process content — ordinary single-round, multi-round, auto and resident — renders per-event rounds. The aggregate "N thoughts / M commands" process header and theme process summary are suppressed; every thinking, tool and record event is its own native row (collapsed by default behind the round header, one row per event when opened), and multiple think/tool blocks in the same step each get their own row (no native `[data-process-activity]` header or theme `data-dsh-claude-summary` inside the round). OFF still renders the official/theme native presentation. Per-round event indicators (thinking/tool/record counts) sit immediately right of the round title and left of the trigger instruction. All events of a round live in one bounded scroll box (`max-height: min(360px, 45vh)` with scrollbar and fade masks); visible assistant output stays outside the box (the per-round stats footer was removed).
- **Stopped, interrupted and failed turns can be folded manually.** The outer fold is decoupled from auto-collapse eligibility: any turn with process content has an enabled outer control with a stable key, and round toggles and individual event rows (`[data-disclosure-row]`) remain clickable after an aborted/error turn end. Outer and round controls carry `data-turn-trigger` so `dsh-claude-style` 0.23.4's capture-phase fold handler does not intercept them. Closed unqualified turns (no qualified report) render default-open and foldable; there is no fabricated final answer, so collapsing such a turn manually hides its last assistant output together with the process (documented product decision).
- **AgentTeams subagents keep one auto long turn.** A settled background subagent notice can be filtered to an empty pre-step decision by AgentTeams mailbox admission; the previous kernel loop treated that empty decision as turn-end and ended the auto turn while other members were still running. The kernel now re-runs the stop/hold boundary on an empty decision: fresh holds re-arm residency and re-park, queued `followup` (`next-turn`) input is consumed in the same turn as the next step, and new `next-step` messages are claimed normally. `turn/end` only happens when no holds remain (auto), a qualified report seals the turn, or plugin fails open. Covered by the headless `auto-subagent-notice` scenario; Host **550/550**.
- **Auto long-turn mode (Host).** With the per-session switch ON (`enabled=true`, the default), the Host now selects auto long-turn mode; no explicit `turn_resident_enable` is required. At each `agent/turn-stopping` boundary it checks pending holds synchronously (no awaits, no model calls): running/stopping background jobs, running subagent descendants, active watches and undelivered watcher events, and sentinel-compat pending fires (`SentinelCompat.pendingFor(sessionId)`, with per-session `pendingBatches` fallback). With holds, the existing kernel patch parks the turn and wakes it on events in the same turn; with no holds the turn ends natively with `turn/end completed`. Auto turns record `resident:true, auto:true`; a normally completed auto turn without a qualified report is shown as Completed and collapses by default with its last answer exposed. `turnResident/state` adds `mode:"auto"`, `pendingHolds` and optional `turnAuto`; `pendingHolds` is a polled (2.5s) header hint via `data-resident-pending-holds` and title (display-only; events remain authoritative). Manual `turn_resident_enable` upgrades auto to strict resident, `turn_resident_finish` enters the two-step report protocol, and OFF remains fail-open.
- **Long-turn lifecycle (two-key wait/finish intent, owned holds, all-gone wakes).** At every stop boundary the **model** declares semantic intent while the **Host** guarantees wakeability, ownership and bounds; the user keeps stop, switch-off and force-close. With the switch ON, auto mode waits by default only for **turn-owned live holds** (jobs/watchers/probes/sentinel counts that appeared or grew during this turn, plus running subagents/AgentTeams members); unrelated pre-existing holds are ignored. Without owned holds, waiting for the user, a one-shot deadline or a specific source requires an explicit `turn_resident_wait` declaration (`sources` bind existing live holds, `awaitUser`, or `timeoutMs` 1..7 days as a one-shot checkpoint); unknown/settled sources, no wake path, a disabled session or non-auto mode are rejected with actionable hints and never park. `turn_resident_finish` keeps the two-step report protocol; its `detach: true` option (auto/forced turns) declares completion while live holds remain, ends after the current step without killing holds and without writing the durable switch. If a park wake is empty or every bound source disappears (filtered AgentTeams notice, watcher expiry, subagent dispose, lost job) while no awaitUser/timer remains, the Host injects a same-turn synthetic system step (`wait sources ended`/`timed out`/`sources lost`) so the model re-evaluates instead of ending silently or dead-waiting. Consecutive empty wakes are bounded (over 3 → fail-open with reason); no arbitrary short wall-clock cap is imposed, and restart/resume with lost holds injects a re-evaluation step. Waiting status/reason/awaited source/deadline are exposed via `turnResident/state`, durable `plugin:turn-resident/wait` records and the outer waiting UI; synthetic triggers render readable labels (e.g. `System[wait sources ended]`). Covered by the core wait/ownership/all-gone/timeout/resume scenarios (Host **550/550**) and the UI waiting/synthetic checks (**160/160**).
- **Watcher sentinel pending queries.** `SentinelCompat.pendingFor(sessionId)` returns read-only descriptors for undelivered sentinel fires so Host auto holds account for watcher-sidecar batches; the per-session `pendingBatches` fallback remains when the query is absent.
- **Auto-mode sentinel delivery gate.** The watcher resolves long-turn mode through a new packaged `plugin/resident-gate.js`: `isResident` accepts `auto` and `resident` and rejects OFF/unknown/errors, so sentinel fires are delivered and can wake auto-mode turns. The earlier auto-mode 12-hour session was invalidated by a sentinel fire not being delivered at about 5 hours; a short auto-mode wake smoke (job + sentinel + watcher) passed, and the final 1-hour multi-event auto run included two sentinel wakes in the same turn.
- **Outer expand/collapse motion aligned with official/theme transitions.** The stats row (now a padding-free clip wrapper `[data-resident-stats="true"]` around `.statsRow`) and all round blocks of a folding turn move together on one motion clock: resident rounds use the theme's 200ms ease-out (`duration-move`) with no 50ms delay, while native rows keep the official motion; reduced motion still commits immediately. The outer process button and round toggles carry `data-turn-trigger` (a theme-private dependency: `dsh-claude-style` 0.23.4 guards on `[data-turn-process], [data-turn-trigger]`), so the theme's generic collapse handler does not defer or intercept the click. Final theme benchmark (120-line reasoning + tool, 1440×1000): max final-answer step 80.6→35.3px expand and 52.0→35.4px collapse, normal-frame max step 13.4–13.5% in both themes (matching the theme's native step-process fold at 13.4–13.6%); collapse motion window 367→183ms; worst frame 16.8ms with 0 frames >20ms; TaskDuration 124.3→112.1ms. Default theme: normal-frame 13.4–13.5% max step over 183ms. `clickMs` includes Playwright dispatch overhead and is not a frame metric; raw medians (expand/collapse): before-theme 78/40ms, after-theme 68/78ms, after-default 58/73ms. The flow-motion mixed closing+revealing batch TDZ (`residentBatch`) is fixed, and a dual-theme rapid-toggle regression (70ms interrupt + four 55ms toggles) passes.
- **Plain-answer auto/forced turns use the long-turn container too.** A resident/forced turn whose entries are only the final answer was previously treated as having no process (`hasTurnProcess` false / `ChatNodeSeat` hid `resident-process`), leaking the native turn-process row and duplicating `Completed` status. Auto/forced resident turns now always count as process containers; `resident-process` is hidden only when `hasProcess !== true`; `ChatFlow` creates a header-only round block for a member-less round before the toggle, preserving the single `rounds → stats → toggle → final` order. Forced record order no longer matters (both orders covered); new `suite-plain-long-turn` (4 checks); UI **160/160**.
- **DSH 0.3.0-rc.4 baseline.** DSH is pinned to **0.3.0-rc.4** (`agent-loop` and rebuilt `ui-chat` 0.3.0-rc.4; official rc.4 `agent-loop`/`ui-chat` source and lib are byte-identical to rc.3, only package metadata changed). The kernel overlay (`agent-loop-0.3.0-rc.4*`), UI patch (`ui-chat-0.3.0-rc.4.patch`), installer pins and manifest were rebased accordingly. **v0.0.5 is released and verified:** offline checks pass (UI **160/160**, Host **550/550**, watcher **142/142**, package checks), and real 3080 acceptance on the installed v0.0.5 build passed watcher-min **123/123**, job **133/133**, `/long-turn` OFF+ON **13/13**, lifecycle **5/5** (await-user, timeout, finish/detach, no-source, unrelated-hold), the 1-hour multi-event auto long-run **11/11** (one turn, 10:11–11:14 CST, 3,773s, 6 wakes = 4 jobs + 2 sentinel, 5 adapter requests, 0 idle requests, qualified final report), and AgentTeams multi-member windows **7/7** (including the final post-deploy captain turn with 6 completion notifications in the same turn and 4 members idle at turn end). **Known limitation:** the all-gone live path was **NOT_RUN** in the fresh live lifecycle run because the harness lacks a silent-disappear source; its semantics are covered by the headless core **550/550** suite and the lifecycle self-test. Other known limits: `pendingHolds` is a polled header hint, not an inline list UI; `data-turn-trigger` relies on theme 0.23.4's private guard and must be re-audited on a theme upgrade. The earlier v0.0.4 candidate was never released and is folded into v0.0.5; previous v0.0.3 results are retained but do not replace v0.0.5 validation.

## Changes in v0.0.3 (released)

- **Outer task container with status and total duration.** Each eligible turn has a clickable header showing its real status — `Running`, `Waiting`, `Completed`, `Failed`, or `Stopped` — and total duration (for example `Completed, took 5m 10s`, localized). Completion is taken only from a durable `turn/end` reason of `completed` (resident turns additionally need a qualified final report). The duration comes from the `turn/start` and `turn/end` event times, updates while active, and is not based on the final-report timestamp. The header stays visible while the process is collapsed; the final report, human messages, and stop/error/degraded notices always remain outside.
- **Cumulative and per-round statistics.** The top of the process record shows task totals and each internal round footer shows that round's own stats, all from real session/ledger records with one shared definition: `rounds` (internal rounds), `thinking` (response records with reasoning), `output` (response records with visible text), `tool` (tool-call blocks recorded on response records; tool results are not counted again), and `record` (response records that produced content, one per step, including the final-report step). Every record belongs to exactly one round, so the outer totals equal the sum of the per-round stats; counts are not estimated and tokens are not included.
- **Session-level switch.** A per-session switch labeled **Longer turn** (Chinese: **长任务模式**) below the composer (right-aligned) controls this plugin's presentation and task processing for that session only. It does not alter global plugin installation, enablement, or configuration. The setting is persisted in the session log as the durable plugin record `plugin:turn-resident/setting` (`{v: 1, enabled, time, source}`); the last record for a session wins, sessions are independent, and new or older sessions without a record default to **on**. Refresh, session switching, and host restarts replay the setting; historical records stay intact. The Host provides `turnResident/setEnabled` and `turnResident/state`, and `turn_resident_status` reports `enabled`. In v0.0.3 no new model tool or slash command was added (`/long-turn` was added in v0.0.5). Turning the switch **on does not auto-enable resident mode**: ordinary tasks remain native DSH turns unless resident mode is enabled explicitly (`turn_resident_enable` or `autoEnable: true`). Turning it **off is fail-open**: a parked turn is woken and closed natively, pending finalization/report state is cleared, further resident/watcher/sentinel processing for that session is refused or ignored, and native DSH behavior is unaffected. Turning it back on applies to subsequent events or the next turn and does not restore a parked state by itself. The switch sits in the composer dock's normal flow (wrapping to a right-aligned second row when needed) so it does not overlap the theme's bottom statistics row. While the switch is off, the page falls back to native DSH rendering for that session (the switch itself stays visible and clickable); turning it back on restores plugin rendering and reconstructs historical turns from the retained session records.
- **Bounded internal-round scrolling.** Each internal round's native process body has a bounded maximum height of `min(400px, 50vh)` with its own vertical scrollbar (`overflow-y: auto`), clear boundaries, and top/bottom linear-gradient fade masks instead of growing the page without limit; there is no second outer scroll layer, and native thinking/tool disclosure and interactions stay intact inside.
- **Round folding keeps visible output.** Collapsing an internal round folds only its thinking, tool calls, and process rows; that round's visible assistant output text and footer statistics stay visible. Only the outer collapse hides the whole process.
- **Removed extra vertical rails.** The decorative line left of user prompts and the rail between the collapsed process/status row and the final report are removed.
- **Final summary versus stage summaries.** Stage summaries are ordinary assistant text inside a round; a resident turn is marked `Completed` only after the `plugin:turn-resident/final-report` record is `qualified`, its `reportSeq` is the last assistant message, and the durable turn has ended with reason `completed`. Before that, the phase is `finalizing`/`active` and is not shown as completed.
- **dsh-Go compatible two-step final report.** `turn_resident_report_submit` records coverage first (no report text in that step); the following assistant response is a pure-text, tool-free final report validated and sealed by the Host. This keeps the final report outside the process on dsh-Go mobile clients (behavioral compatibility only; no dsh-Go code copied or modified, dsh-Go is AGPL-3.0). Same-step report+submit is rejected with a revision instruction; historical turns recorded with the old same-step layout are not rewritten and may still be folded by dsh-Go. DSH Web rendering is unchanged.

## Repository name vs. installed bundle package

- The repository (and the root `package.json`, marked `private`) is named **dsh-longer-turn**. It is the distribution repository containing the installer, payloads, source, tests/build scripts and manifest.
- The directory `plugin-package/dsh-longer-turn/` is a real, self-contained **DSH bundle package** named **dsh-longer-turn** (`dsh.bundle.patch -> ./cordis.patch.yml`). `scripts/install.sh` copies it into the DSH home, links it into the profile's `node_modules`, and records it in the profile's `dependencies` and `dsh.profile.bundles`. The names intentionally match: the repository distributes the package of the same name, while the nested package is what DSH loads and what appears in the Plugins page.

## Features

- **Same turn across hours or days.** A resident turn stays open while waiting. New input and events wake the host loop in the same turn; only an explicit finish, user cancel, disable, unload, or a fatal error closes it.
- **Event-driven, zero idle model cost.** Parked waiting uses no timers and makes no model requests. A 30-hour virtual-clock test confirms zero model calls while waiting.
- **All event sources.** Human queue/steer, subagent messages and settlement, background jobs, Host watchers (file/directory, process, port, command, HTTP, time/timeout, webhook), and sentinel events. Sources are preserved verbatim; retries are idempotent.
- **Explicit completion (two-step final report).** `turn_resident_finish` opens the final-report phase. The model first calls `turn_resident_report_submit` with `coveredSteps` and `unresolved` (no report body; step 1), then the next assistant response must be the complete visible final report as pure text with no tool calls (step 2). The Host validates coverage (excluding both report-attempt steps from the ledger) and the absence of leftover input, and seals the turn at the pure-text stop boundary. Coverage misses or a step that combines report text with a tool call are rejected and revised in the same turn. A qualified report is the terminal assistant message of the turn (`reportSeq` points to the pure-text step).
- **dsh-Go mobile visibility of the final report.** The two-step protocol also keeps the final report outside the collapsed process on dsh-Go clients. Without a provider `final_answer` signature, dsh-Go treats the last text-bearing assistant message as the final answer only when no tool/assistant row follows it; the previous same-step report + `turn_resident_report_submit` left a trailing tool row after the report text, so dsh-Go folded the report into the process. With the coverage call in an earlier step, the pure-text report is the last assistant message with no later tool row. This is a plugin-side protocol fix only: dsh-Go is not modified and no dsh-Go code (AGPL-3.0) is copied; DSH Web behavior is unchanged (it uses the `plugin:turn-resident/final-report` record).
- **WebUI task container and folding.** The outer container is available while a turn is running, waiting, or completed; its clickable header shows real status/total duration and a round count when there is more than one round (`Process · N rounds` / `Process collapsed · N rounds`, localized; omitted for 0 or 1 round). Internal rounds are grouped by trigger source, each with its own header, bounded scrolling process body, status and last-text/footer statistics; native step-process boxes stay nested. A qualified completed turn collapses the outer process by default, leaving the final report, human messages and stop/error/degraded notices visible; eligible ordinary completed turns use the same outer fold. Collapsed nodes stay mounted (`hidden="until-found"`), so GenUI interactive state survives collapse and expand; streamed reasoning, text, tools, GenUI cards, and tables stay on the native DSH/theme pipeline.
- **`dsh-claude-style` compatibility.** Native step-process groups remain intact inside resident/ordinary folds, so reasoning and tool rows render through `dsh-claude-style`'s collapsible boxes instead of being flattened. The rebuilt UI keeps the official stylesheet identity and minified CSS serialization expected by the theme's CSS integration, uses the theme's tokens where present, and supports light/dark, six palettes, narrow viewports, keyboard navigation, reduced motion, and browser find-to-reveal.
- **Lossless watcher tool output.** `watch_*` tool results use a JSON-safe serializer: `undefined`/functions are omitted, non-finite numbers and array holes become `null`, `-0` becomes `0`, and big integers are emitted as strings instead of throwing.
- **Plugins page visibility and management.** The installed bundle appears in the sidebar **Plugins** page under **Installed plugins** as **Longer Turn (dsh-longer-turn)** with its description, icon and four component rows (`turn-resident-agent-loop`, `turn-resident`, `turn-watcher`, `turn-resident-ui-chat`). Switching the bundle off removes it from `dsh.profile.bundles` and restores the built-in `agent-loop` and `ui-chat` rows; switching it on re-applies the bundle layer.
- **Honest recovery.** Parked state is process-local. After a host restart, watchers and pending events recover, and the old turn is replaced by a new turn with a visible degraded-resume notice — never disguised as the same turn.

## How installation works

DSH 0.3.0-rc.4 has no public API to park a turn without blocking `agent/turn-stopping`, and no extension slot to change native whole-turn folding. The project therefore ships three cooperating parts as one manageable bundle:

1. **A minimal kernel patch** to `@deepseek-ai/dsh-agent-loop@0.3.0-rc.4` (an explicit parked phase after all `turn-stopping` listeners settle).
2. **Host plugins** — `turn-resident` (parked lifecycle, event ingress, ledger, finish protocol, control tools) and `turn-watcher` (watchers, sentinel compatibility).
3. **A rebuilt `@deepseek-ai/dsh-client-ui-chat@0.3.0-rc.4`** with the two-level resident folding layer.

`scripts/install.sh` stages the bundle package under `$DSH_HOME/longer-turn/plugin/dsh-longer-turn`, creates a private `node_modules` link so its imports resolve through the running DSH installation, links it into the profile's `node_modules` as `dsh-longer-turn`, adds `"dsh-longer-turn": "link:<staged>"` to the profile `dependencies`, appends `dsh-longer-turn` to `dsh.profile.bundles`, and adds only scenario-specific extras to the profile `cordis.patch.yml`. The bundle patch itself disables the built-in `agent-loop` and `ui-chat` rows and inserts the resident rows. The global DSH installation is never modified.

> **Heads-up:** changing a live DSH profile can make DSH hot-reload its plugins and interrupt an in-flight turn. Install, upgrade or roll back when no long-running turn is active. With profile hot reload enabled, a bundle toggle can take effect without a restart; client module changes may still require restarting `dsh web` and refreshing the page.

## Install

Requirements: DSH 0.3.0-rc.4, Node.js ≥ 20, Python 3, a `patch` tool or Python fallback. Optional: `dsh-claude-style` 0.23.2/0.23.3/0.23.4 for the theme-aware presentation.

```bash
git clone https://github.com/Turroise/dsh-longer-turn.git
cd dsh-longer-turn

# Installs into your real DSH profile (backup is taken first).
bash scripts/install.sh \
  --dsh-home "$HOME/.dsh" --profile web \
  --allow-real-profile
```

The DSH installation is discovered portably: `DSH_INSTALL_DIR` or `--dsh-install <dir>` first, otherwise `npm root -g` → `@deepseek-ai/dsh`, otherwise the `dsh` executable on `PATH`. The installed version must be exactly `0.3.0-rc.4`.

Then restart `dsh web` (from your host terminal if DSH runs there) and refresh the browser.

The installer writes:

- the staged bundle package and watcher state under `~/.dsh/longer-turn/`
- backups of the current `package.json` and `cordis.patch.yml` under `~/.dsh/profiles/web/backups-longer-turn/<timestamp>/` (unique, append-only directories)
- `dsh-longer-turn` in the profile `dependencies` and `dsh.profile.bundles`, a `profiles/web/node_modules/dsh-longer-turn` symlink, and (when needed) a small generated block in `~/.dsh/profiles/web/cordis.patch.yml` for preserved `ui-chat` settings or isolated-test extras
- install state at `~/.dsh/longer-turn/install-state.json`

### Try it in isolation first

```bash
bash scripts/install.sh \
  --dsh-home /tmp/dsh-longer-turn-home --profile web \
  --fresh-profile --shadow /tmp/dsh-longer-turn-shadow \
  --with-theme
```

`--shadow` builds a disposable DSH runtime that uses the rebuilt `ui-chat`; `--fresh-profile` makes a minimal profile. The real profile is never touched in this mode. Without `--shadow`, the bundle patch mounts the packaged UI directly in the isolated profile (profile mode).

### Upgrading from dsh-turn-resident / earlier versions

`install.sh --upgrade` is an **in-place migration**, not a restore of the old install backup:

```bash
# Optional read-only preview of the patch transformation:
python3 scripts/profile-migrate.py \
  --patch ~/.dsh/profiles/web/cordis.patch.yml \
  --state ~/.dsh/turn-resident/install-state.json --diff

# Migrate a legacy dsh-turn-resident v0.0.2 install:
bash scripts/install.sh \
  --dsh-home "$HOME/.dsh" --profile web \
  --allow-real-profile --upgrade
```

What `--upgrade` does:

1. Backs up the **current** profile `package.json` and `cordis.patch.yml` into a new timestamped backup directory.
2. Runs `scripts/profile-migrate.py` to remove only the installer-generated patch block (the legacy `# ---- turn-resident package block ...` marker and its generated entries: `agent-loop`/`ui-chat` disables and the insert of `turn-resident-*` rows). Every other profile change — dependencies and bundle selections changed after installation, other plugin configuration, e.g. a modified `agent-default-model` provider/model — is preserved verbatim.
3. Preserves the current profile `dependencies` and `dsh.profile.bundles` as-is and only adds/updates the `dsh-longer-turn` entry.
4. Copies legacy watcher state into `$DSH_HOME/longer-turn/watcher-state` and leaves the legacy `$DSH_HOME/turn-resident` root intact so that a rollback can return to a working previous install.
5. Refuses if legacy content remains after migration (exit code 9) without modifying the profile patch. Running `install.sh` without `--upgrade` while any install is present is refused (exit code 5).

For an existing `dsh-longer-turn` install, `--upgrade` performs the same in-place migration, strips only its own generated block, and keeps the original rollback baseline (the pre-upgrade snapshot is recorded as `upgradeSnapshotDir`).

## Rollback / removal

```bash
bash scripts/rollback.sh --dsh-home "$HOME/.dsh" --allow-real-profile
```

`rollback.sh` rolls back the **active** install:

- If `$DSH_HOME/longer-turn/install-state.json` exists, it restores the backed-up profile `package.json` and `cordis.patch.yml`, removes the profile `node_modules` links created by the installer (including the `dsh-longer-turn` link), removes the package-owned shadow runtime if present, and deletes `$DSH_HOME/longer-turn`.
- Otherwise, if `$DSH_HOME/turn-resident/install-state.json` exists (a legacy install), it rolls back that legacy install layout instead.
- After a legacy `--upgrade`, the **first** rollback restores the pre-upgrade profile and removes `$DSH_HOME/longer-turn`, while the retained legacy `$DSH_HOME/turn-resident` remains usable. A second explicit rollback handles the legacy install itself.
- Do not use the Plugins page's uninstall action as a substitute for `scripts/rollback.sh`: plugin-manager removal runs package-manager operations and does not restore the installer's profile backups.

Restart `dsh web` afterwards (or refresh if only client assets changed).

## Enable resident mode

Resident mode is **off by default** per session and is separate from the session-level plugin switch (which defaults to **on**). Turning the session switch on does not auto-enable resident mode.

- In a session, ask the agent to call `turn_resident_enable` (tools: `turn_resident_enable`, `turn_resident_disable`, `turn_resident_status`). When the task is complete, it should call `turn_resident_finish`; the model then calls `turn_resident_report_submit` to record coverage, and in the following assistant response writes the complete visible final report as pure text with no tool calls.
- Or override the `turn-resident` row in the profile patch with `autoEnable: true` to make new sessions resident automatically.
- Turning the session switch off fail-opens that session immediately (a parked turn wakes and closes natively, further resident/watcher/sentinel processing for the session is refused or ignored, native DSH behavior continues). The setting lives in the session log (`plugin:turn-resident/setting`), defaults to on when absent, and survives refresh, session switching, and host restarts.

Watcher tools available to the agent: `watch_create`, `watch_list`, `watch_cancel`, `watch_status`.

`residentProcess` defaults to `extended`, so eligible ordinary completed turns also use the outer folding control (with native step groups inside). Set it to `resident` on the `turn-resident-ui-chat` row config to restrict the two-level fold to explicitly resident turns:

```yaml
residentProcess: resident
```

## Sentinel and watchers

The bundled watcher service runs on the Host side and wakes resident turns through the same event ingress. For sentinel:

- An active unpatched `dsh-sentinel` (0.16) uses its sidecar (`$DSH_HOME/sentinel.jsonl`); the compatibility layer delivers resident triggers into the current turn and suppresses duplicate idle followups.
- With a patched sentinel (0.17), compat disables its own delivery path so there is only one delivery. The optional patch is in `payload/optional/`.
- Watcher events are persisted with stable IDs before delivery; retries do not duplicate a consumed event.

## Building the UI and regenerating the manifest

The rebuilt UI payload is checked in. To rebuild it from `source/ui-chat` against a local DSH 0.3.0-rc.4 installation:

```bash
npm install                 # provides esbuild 0.25.12, or set ESBUILD_MOD to an esbuild module
export DSH_INSTALL_DIR=/path/to/@deepseek-ai/dsh   # optional when npm root -g / dsh resolves it
node scripts/build-ui.mjs
python3 scripts/sync-plugin-package.py .
python3 scripts/make-manifest.py .
```

`build-ui.mjs` writes `payload/ui/ui-chat/lib/client.js` and `lib/index.js`, strips build-time file comments so the bundle contains no local paths, and uses the official stylesheet keys (`src/client/...`) with minified CSS. `sync-plugin-package.py` copies the runtime subset into `plugin-package/dsh-longer-turn/payload/`. `make-manifest.py` records SHA-256 hashes for every file under `payload/` and `plugin-package/dsh-longer-turn/` plus the optional full-repository file list.

## Repository layout

```
plugin-package/dsh-longer-turn/  DSH bundle package (package.json, cordis.patch.yml,
                                 locale/row-locale, docs, icon, payload)
payload/
  host/turn-resident/            Host core plugin
  host/turn-watcher/             Watchers + sentinel compat
  kernel/                        agent-loop 0.3.0-rc.4 overlay + patch + apply.sh
  ui/ui-chat/                    rebuilt client bundle
  ui/ui-chat-0.3.0-rc.4.patch    unified diff against upstream ui-chat source
  optional/                      optional sentinel patches
source/ui-chat/                  modified ui-chat TypeScript/CSS source
scripts/
  install.sh  rollback.sh  profile-migrate.py  make-shadow.mjs
  build-ui.mjs  sync-plugin-package.py  make-manifest.py
manifest.json                    pinned versions and file hashes
CHANGELOG.md  CHANGELOG.zh-CN.md release history
LICENSES/  THIRD_PARTY_NOTICES.md
```

## Known limitations

- Pinned to **DSH 0.3.0-rc.4**; a DSH upgrade requires regenerating the kernel patch and UI override and re-running validation.
- Parked turns cannot survive a host process restart; recovery creates a new turn with a visible notice.
- `dsh-claude-style` is optional; without it the controls fall back to host design tokens.
- The optional sentinel compatibility patch is proposed upstream in [fuhefei/dsh-sentinel#23](https://github.com/fuhefei/dsh-sentinel/pull/23) and is included in `payload/optional/` until merged.
- The `turn-resident-ui-chat` component row shows its module specifier as a local file path in the Plugins detail page; this is required for client-module package identity resolution and is cosmetic (row title and localized metadata display normally).
- dsh-Go final-report visibility relies on the two-step final report (coverage submit followed by a separate pure-text, tool-free assistant response). A turn that writes the report text and calls `turn_resident_report_submit` in the same response is rejected with a revision instruction and has no dsh-Go-compatible fallback. Historical turns stored in the old same-step layout are not rewritten and may still be folded by dsh-Go; DSH Web still renders them from the final-report record.
- With `dsh-claude-style` 0.23.3/0.23.4 active, toggling the `dsh-longer-turn` bundle off/on on the **Plugins** page emits a theme `pageerror` (`sodium: …ChatView.module.css no longer carry the rules the table rewrites`). It is a theme stale-sheet bug in Sodium's head observer when the ui-chat module stylesheet node is disconnected/replaced — not caused by the rebuilt UI: it reproduces with the official ui-chat alone when the same style node is replaced, and the bundle switch still applies correctly. Chat pages load with zero console errors and Sodium rewrites the rules normally; the minimal fix belongs in the theme refresh guard (do not report missing rules when tracked sheets disappeared because their style nodes were disconnected).
- Installing into a live profile and restarting `dsh web` require the user's explicit approval and are not performed by these scripts without `--allow-real-profile` (and the restart is always a user/host action).

## Verification

**v0.0.6 released and verified (2026-12-19) on DSH 0.3.0-rc.4 with theme 0.23.4:** Host core suite **564/564 PASS** (including `round-style-auto`, `round-style-off`, `round-style-forced-off` and manual resident: primary+v2 markers present exactly once with stable length, `substantive`/`toolRich`/`allRounds` wording, OFF absent, no extra user-visible message; report-structure 31/31); WebUI suite **186/186 PASS** (unchanged v0.0.5.1 UI); watcher **142/142 PASS**; Plugins visibility/switching **8/8**; joint smoke **22/22 shadow + 22/22 profile**; manifests 0 mismatch; `after-turn-upgrade.sh --dry-run` preflight OK. **Real 3080 acceptance (t106): 39/39 PASS** on the installed v0.0.6 build in the same existing session (no new session; 30 validated DOM/session checks + 9 install/runtime checks): system/message has primary + v2 markers exactly once with stable length and the substantive-brief / 3–5 bullets / tools+genUI / ALL-round synthesis wording, with no marker leak into visible messages; single turn (`turn/start` seq 140 → `turn/end` seq 195 completed), 2 jobs registered+settled, 2 tool-job wakes in the same turn (steps 2/3); 2 DOM internal rounds — phase round (seq 222) prose 310 chars/3 bullets + a ```dsh-ui 2-row status table with DOM round-block `genuiCount=2`, `outputLen=1755` (genUI preserved in the intermediate round, not the full final deliverable), final round (seq 238) raw 1179 chars (prose 717) + final table covering `V006_STAGE1`/`stage1.done` and `V006_STAGE2`/`stage2.done`, longer than the intermediate round, non-repetitive, synthesis wording, after the last wake, visible; tools `bash`, `validate_dsh_ui`, `skill(genui)` with no unexpected tool errors, turn not error/aborted, no console/page errors. First run (turn 6) had no intermediate visible text only because the prompt allowed blocking `job_output(wait:true)` (product injection passed); turn 7 disallowed blocking waits and required a phase report on each notification. Both jobs settled almost simultaneously (seq 218/220), so the phase report was a batch wake: 2 internal rounds, not 3. v0.0.5.1 remains the previous release and is not rewritten; v0.0.6 changes only the Host prompt layer.

**v0.0.5.1 released and verified on DSH 0.3.0-rc.4 with theme 0.23.4:** WebUI suite **186/186 PASS** (real profile unchanged) — covers the full visual alignment, active-running round auto-expand, header marquee/right-meta columns, removed event dividers, equal event-row widths, animation/keyframe parity and live-context group ownership (`suite-live-context-group`, 5 checks); Host suite **550/550 PASS** (unchanged v0.0.5 Host `ecd3ba4a…`); watcher **142/142 PASS**; Plugins visibility/switching **8/8**; joint smoke **22/22 shadow + 22/22 profile**; manifests 0 mismatch; `after-turn-upgrade.sh --dry-run` preflight OK. **Real 3080 same-session re-verification (t103): 27/27 PASS** on the installed v0.0.5.1 build reusing an existing session (no new session created): running round header open/aria true; `[data-resident-round-events-content]` visible with 2 tool rows + context rows inside, outsideCount=0, no visible native step-process leak; steady samples 5/5 clean; after completion the round auto-collapsed with rows still mounted; border-top=0, equal widths (742.39 px at x=339.61), no horizontal overflow, header/meta/duration/final report intact, no resident console errors and no page errors. The initial live smoke (t100) passed 19/21 and exposed the running-round native leak in the real DSH context-injection path; t101 fixed the live-context group ownership. v0.0.5 is the previous release and is not rewritten. v0.0.5.1 does **not** include the v0.0.6 round-report-style prompt changes (t96/t98). Known limitations: A10 count roll is per-count (not per-digit); the marquee runs a single pass; the column-mode process box was verified in shadow mode (the real profile uses `processRows=flat`); minor transient — during roughly the first 3 frames of a turn, 2 context rows can briefly appear outside the round events content / in 1 native wrapper before settling (steady 5/5 samples clean).

**v0.0.5 released and verified on DSH 0.3.0-rc.4 with theme 0.23.4** (real profile unchanged by offline checks): WebUI suite **160/160 PASS** — covers the outer toggle above the final report, collapsed round events, simplified round header, OFF theme-native scroll box/per-event rows, official `Switch` layout at 1440/1280/390 in both themes, `/long-turn` per-turn force with the switch OFF/ON, plain-answer auto/forced turns, per-session historical OFF/ON, auto-completed rendering/`pendingHolds`, waiting state/synthetic trigger labels, outer motion/perf and stale-poll regression checks; Host suite **550/550 PASS** (including `/long-turn`, auto holds, wait/finish/detach intent, owned holds, all-gone/timeout/lost-holds and resume); watcher suite **142/142 PASS** (including `resident-gate` auto sentinel delivery and `SentinelCompat.pendingFor`); Plugins visibility/switching **8/8**; joint smoke **22/22 shadow + 22/22 profile** (internal and public); manifests 0 mismatch; `after-turn-upgrade.sh --dry-run` preflight OK. **Final-build real 3080 acceptance** passed: watcher-min **123/123** (stamp 2026-12-19T0028), job **133/133** (stamp 2026-12-19T0045), `/long-turn` **13/13** (stamp 2026-12-19T1018, OFF+ON), lifecycle **5/5** (stamp 2026-12-19T1020: await-user, timeout, finish-detach, no-source, unrelated-hold), 1-hour multi-event auto **11/11** (stamp 2026-12-19T1012, 10:11:15–11:14:08 CST / 3,773s single turn, 6 wakes = 4 jobs + 2 sentinel, 5 adapter requests, 0 idle requests, qualified final report/turn end), and AgentTeams `--members` **7/7** for turn 114 and **7/7** for the final post-deploy captain turn 118 (6 completion notifications as same-turn internal steps, 4 members idle at captain end). **Known limitation:** the all-gone live path was NOT_RUN in the live lifecycle run (the fresh harness lacks a silent-disappear source); all-gone semantics are covered by headless core **550/550** and the lifecycle self-test — all other lifecycle paths were real-verified. v0.0.4 was never released and the previous 12-hour plan is cancelled; prior v0.0.3 live evidence remains historical.

**v0.0.3 was released and verified** on **DSH 0.3.0-rc.3** with optional theme `dsh-claude-style` **0.23.2/0.23.3**:

- **WebUI suite:** 102/102 PASS — outer task container/status/duration, cumulative and per-round statistics, bounded scrolling with fade masks, round-collapse semantics, session switch layout at 1440/1280/390 with theme 0.23.3 (no overlap with bottom stats), GenUI/DOM identity, degraded/rejected/no-report paths, two-step final-report presentation.
- **Host core:** 402/402 verify checks PASS plus 31/31 report-structure checks (two-step final-report success, missing coverage, same-step rejection, tool-calls-in-report, leftover input, revision, OFF fail-open, dsh-Go fallback rule, legacy-session fixture).
- **Live 3080 acceptance** (installed v0.0.3 bundle, DSH 0.3.0-rc.3, theme 0.23.3): vNext UI audit 42/42; watcher-min session (2026-12-16T21:45) `90-verify` `ok=true`, `failed=[]`; background-job session (2026-12-16T22:45) 98/98 checks PASS.
- **Package checks:** Plugins visibility/switching 8/8 (internal and public); joint smoke 22/22 shadow + 22/22 profile-mode (internal and public); install/rollback repeatability drill; manifests 0 mismatch; `after-turn-upgrade.sh --dry-run` preflight OK.
- Earlier v0.0.2-line feature checks remain green: 30-hour virtual-clock parking with zero idle model calls, full event matrix, real `dsh-genui` and `dsh-claude-style` integration, lossless `watch_*` tool JSON, legacy `--upgrade` migration preserving current profile configuration. Isolated tests did not modify the real profile.

## License and acknowledgments

Project code: [MIT](LICENSE). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and `LICENSES/` for upstream notices.

The WebUI's task-container layout, status/duration wording, folding behavior and process-summary conventions follow the official DSH turn-process view and `dsh-claude-style` 0.23.2/0.23.3/0.23.4 (MIT License, Copyright (c) 2026 Nwflower) as behavioral/visual references, and use the public `--dsh-claude-*` CSS custom properties when that optional theme is installed. No `dsh-claude-style` source code or stylesheet code is copied or redistributed here; its Sodium rendering engine (PolyForm Shield) and its fonts/artwork are not used or redistributed. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [`LICENSES/dsh-claude-style-MIT.txt`](LICENSES/dsh-claude-style-MIT.txt).
