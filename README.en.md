[简体中文](README.md) | [English](README.en.md)

# DSH Longer Turn

Event-driven resident single-turn execution and collapsible task-container presentation for DeepSeek Harness (DSH 0.3.0-rc.4).

> **Current release: v0.0.7** (2026-12-20; release notes live only in [GitHub Releases](https://github.com/Turroise/dsh-longer-turn/releases); this repository no longer embeds or maintains a changelog).

## Why this plugin

In DSH, when an external message arrives (a subagent report, a background job finishing, a watcher or sentinel event, human input, and so on), the current turn has usually already ended. A single long task therefore gets split into many independent turns, with the process scattered across them.

That creates two direct costs:

- **High human reading and review attention cost**: to understand what happened you have to reconstruct the story across many turns; intermediate steps and conclusions are spread out.
- **A fragmented main-agent workflow**: executing, waiting, continuing and wrapping up are not organized inside one continuous outer round.

DSH Longer Turn gathers the turns triggered by external messages for the same user goal and **nests them as internal rounds of one long turn**:

- A long task stays in **one outer DSH turn**, with internal rounds grouped by trigger source; waiting is event-driven — no polling, no injected heartbeats, no frozen session.
- When the user's goal is complete, the main agent calls the plugin's finish tool **`turn_resident_finish`** and then writes the final pure-text report.
- The final report synthesizes **all internal rounds** (results and deliverables); the process is collapsed and only the final report remains visible. Click to expand and review every intermediate record (reasoning, text, tool output, genUI cards, tables). Folding changes presentation only — nodes stay mounted and interactive state survives.

## Scope statement

- This plugin focuses on **reducing human reading/review cost and improving the main-agent session workflow**: organizing externally fragmented turns into one outer long turn that is summarized, collapsed and expandable when complete.
- The plugin provides **switches** (a per-session switch and a global long-turn switch on the Plugins settings page) so users can choose whether to enable it; turning it off restores native DSH behavior.
- This plugin **does not claim** improved task completion rates, deliverable quality or cost savings. It changes how long tasks are organized and presented across rounds; it does not change model capability and does not replace human judgment.

## Baseline

Pinned baseline: **DSH 0.3.0-rc.4**, with `@deepseek-ai/dsh-agent-loop` and `@deepseek-ai/dsh-client-ui-chat` pinned to **0.3.0-rc.4**. Optional visual integration: **dsh-claude-style 0.23.2/0.23.3/0.23.4**. Optional test integration: **@changfenhuang/dsh-genui 0.18.2**.

Offline and real verification (v0.0.7 released): UI **195/195**, Host **595/595** (including report-structure 31/31), watcher **142/142**; real 3080 acceptance **70/70** + real settings-page acceptance **18/18** in the same existing session (no new session). **The latest released version is v0.0.7; v0.0.6 is the previous release.**

## Features

- **Same turn across hours or days.** A resident turn stays open while waiting. New input and events wake the host loop in the same turn; only an explicit finish, user cancel, disable, unload, or a fatal error closes it.
- **Event-driven, zero idle model cost.** Parked waiting uses no timers and makes no model requests. A 30-hour virtual-clock test confirms zero model calls while waiting.
- **All event sources.** Human queue/steer, subagent messages and settlement, background jobs, Host watchers (file/directory, process, port, command, HTTP, time/timeout, webhook), and sentinel events. Sources are preserved verbatim; retries are idempotent.
- **Explicit completion and final synthesis (main-agent finish-only).** In a main/root session under long-turn ON/auto/forced, a plain text-only stop no longer ends the outer turn. Only an explicit call to `turn_resident_finish` (`outcome: complete` or `gate`) followed by a **pure-text, tool-free** final summary in the next assistant response closes it. The final summary synthesizes the results/deliverables of all internal rounds (or explains the gate). If the model stops without finish, the Host injects a lightweight same-turn reminder; after 3 consecutive reminders it fails open and records `finish-reminder-limit`. Any tool call after finish is rejected with a reminder; after more than 3 rejections it also fails open. `detach` only ignores remaining holds and never skips the final summary. An initial major gate may use the official `ask_user_question` card and continue the same long turn after the reply; a mid-run major gate ends the turn with `outcome: gate` and a final summary stating the gate, options, recommendation and small decisions. Manual resident mode keeps the two-step `turn_resident_report_submit` + pure-text coverage protocol (dsh-Go compatibility); auto finish seals directly with the pure-text summary.
- **Two switches on the Plugins settings page** (configForms entry `turn-resident`, Host volatile config, effective immediately on save): the **global long-turn switch** `globalLongTurnEnabled` (default on) — OFF is a master gate: all main-agent sessions are disabled, parked turns fail open and end natively, `/long-turn` and enable are refused; turning ON restores main sessions to auto (per-session opt-out retained; turns already ended fail-open are not resurrected). The **subagent decision protocol switch** `subagentDecisionProtocol` (default on) — child sessions only: injects the lightweight decision-protocol prompt and enables `turn_resident_lead_decision`; OFF injects nothing and the tool reports disabled.
- **Main/root sessions only.** Subagents/sub-sessions (`origin:'subagent'`, `delegationDepth>0` or a parentSession chain; AgentTeams members are sub-sessions) do not enter the main auto/forced/finish-only lifecycle; they keep ordinary native turns and receive the subagent protocol prompt. A main long turn still counts live child sessions as owned holds while waiting.
- **Subagent decision protocol.** The default-on system guide for child sessions lets them decide small matters themselves, recording options, choice and rationale, without pinging the main agent per question/status; only a genuine major gate sends one batched `[NEED_LEAD_DECISION]` message to the main agent via `turn_resident_lead_decision` (context, options, recommendation, already-decided small items). An open parent main turn receives it as a same-turn next step (`steer`); an idle parent gets a `followup` new turn; without a parent/non-live parent the tool returns not-delivered. The main-agent prompt reminds it to ask subagents to follow this protocol when dispatching.
- **dsh-Go mobile visibility of the final report.** The pure-text final report also stays outside the collapsed process on dsh-Go clients: manual resident uses the two-step protocol (coverage submit followed by a separate pure-text, tool-free response), and the main-agent auto finish produces a pure-text final summary as the last assistant message. Without a provider `final_answer` signature, dsh-Go treats the last text-bearing assistant message as the final answer only when no tool/assistant row follows it; the previous same-step report + `turn_resident_report_submit` left a trailing tool row after the report text, so dsh-Go folded the report into the process. With the coverage call in an earlier step, the pure-text report is the last assistant message with no later tool row. This is a plugin-side protocol fix only: dsh-Go is not modified and no dsh-Go code (AGPL-3.0) is copied; DSH Web behavior is unchanged (it uses the `plugin:turn-resident/final-report` record).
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

## Rollback / removal

```bash
bash scripts/rollback.sh --dsh-home "$HOME/.dsh" --allow-real-profile
```

`rollback.sh` rolls back the **active** install:

- If `$DSH_HOME/longer-turn/install-state.json` exists, it restores the backed-up profile `package.json` and `cordis.patch.yml`, removes the profile `node_modules` links created by the installer (including the `dsh-longer-turn` link), removes the package-owned shadow runtime if present, and deletes `$DSH_HOME/longer-turn`.
- Do not use the Plugins page's uninstall action as a substitute for `scripts/rollback.sh`: plugin-manager removal runs package-manager operations and does not restore the installer's profile backups.

Restart `dsh web` afterwards (or refresh if only client assets changed).

## Long-turn mode and settings

From v0.0.7 a main/root session is in long-turn mode by default: the **global long-turn switch** on the Plugins settings page defaults to ON, and the composer **Long-turn mode** session switch defaults to ON (per-session opt-out); no manual enable is needed. With the session switch OFF or the global switch OFF, native DSH behavior returns (a model stop ends the turn).

- `turn_resident_finish` (`outcome: complete` or `gate`) is the explicit finish tool for a main long turn: after it, output the final summary as pure text with no tool calls in the next assistant response. Stops without finish get a same-turn Host reminder (3 consecutive reminders → fail-open). An initial major gate may use `ask_user_question` and continue the same long turn after the reply; a mid-run major gate ends with `outcome: gate` and an explanatory final summary.
- `/long-turn <task>` or `/long-turn` (arm the next message) forces long-turn behavior for one turn even when the session switch is OFF; it does not alter the durable switch or leak across sessions, and is refused while globally OFF.
- Two settings-page switches: **global long-turn switch** (`globalLongTurnEnabled`, default ON) as master gate; **subagent decision protocol switch** (`subagentDecisionProtocol`, default ON) controlling the child prompt and `turn_resident_lead_decision`. Subagents/sub-sessions never enter the main auto/forced/finish-only lifecycle; they only receive the subagent protocol guidance.
- Manual resident mode remains available: `turn_resident_enable` / `turn_resident_disable` / `turn_resident_status` (or a profile override with `autoEnable: true`), using the two-step final report (`turn_resident_report_submit` coverage + pure-text report). **Do not add a `config:` override on the `turn-resident` row in `cordis.patch.yml`** — it makes the settings page save rejected by configEditor; defaults come from the Host Config schema.
- Turning the session switch off fail-opens that session immediately (a parked turn wakes and closes natively, further resident/watcher/sentinel processing is refused or ignored, native DSH continues). The setting lives in the session log (`plugin:turn-resident/setting`), defaults to on when absent, and survives refresh, session switching, and host restarts.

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
README.md  README.en.md homepage (Simplified Chinese primary / English)
CONTRIBUTING.md release-notes and changelog conventions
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
- v0.0.7 completion/gate judgment is model-guided by the prompt (no structural gate classifier); after the 3-reminder limit without finish and after more than 3 tool-call rejections after finish, the turn fails open with the reason recorded.
- The global and subagent-protocol switches are Host volatile config managed by DSH settings/configForms and take effect immediately on save; a turn ended fail-open by global OFF is not resurrected when switched back ON.
- **Not live-verified (covered offline/core/fixtures; not product failures):** `/long-turn` rejection while globally OFF; the real child prompt with protocol OFF; `turn_resident_lead_decision` not being exposed in the AgentTeams member tool schema (members have their own messaging tool; the protocol prompt says “when available” plus a batched `[NEED_LEAD_DECISION]`; plain child tool/core verified headlessly); the initial `ask_user_question` gate live (core fixtures). These are not claimed as live-verified.
- `turn_resident_lead_decision` walks the parentSession chain to the nearest main session; without a parent or with a non-live parent it returns `delivered:false`. System prompts and protocol guidance are English (consistent with the existing Host prompts).
- UI known limits: the round-header marquee is single-pass; the column process box was shadow-verified (the real profile is `processRows=flat`); the A10 count roll is per-count; roughly the first 3 frames of a turn may briefly show 2 context rows outside round events before settling (steady state is clean).
- Installing into a live profile and restarting `dsh web` require the user's explicit approval and are not performed by these scripts without `--allow-real-profile` (and the restart is always a user/host action).

## License and acknowledgments

Project code: [MIT](LICENSE). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and `LICENSES/` for upstream notices.

The WebUI's task-container layout, status/duration wording, folding behavior and process-summary conventions follow the official DSH turn-process view and `dsh-claude-style` 0.23.2/0.23.3/0.23.4 (MIT License, Copyright (c) 2026 Nwflower) as behavioral/visual references, and use the public `--dsh-claude-*` CSS custom properties when that optional theme is installed. No `dsh-claude-style` source code or stylesheet code is copied or redistributed here; its Sodium rendering engine (PolyForm Shield) and its fonts/artwork are not used or redistributed. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [`LICENSES/dsh-claude-style-MIT.txt`](LICENSES/dsh-claude-style-MIT.txt).
