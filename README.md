[中文](README.zh-CN.md) | [English](README.md)

# DSH Longer Turn

**v0.0.3** — event-driven resident single-turn execution and collapsible task-container presentation for DeepSeek Harness (DSH). Changelog: [CHANGELOG.md](CHANGELOG.md).

**Version line:** v0.0.3 continues the `0.0.x` line after v0.0.2. The earlier `v1.0.0` tag/release was a misnumbered jump and has been withdrawn (release and tag removed; commit `85c02cf` retained in history); its features are included in v0.0.3 (see the changelog).

This project keeps a long-running task in **one DSH turn** while subagents, background jobs, humans, watchers, and sentinel events keep arriving. Waiting is event-driven: no polling, no model heartbeat, no frozen session, and no tool call held open to keep the turn alive. The WebUI gathers intermediate reasoning, text, tool output, GenUI cards, and text tables into a two-level collapsible process region that folds per response and collapses to the final report when the turn completes.

The project was formerly named **dsh-turn-resident** (v0.0.2). A legacy v0.0.2 installation can be migrated in place with `scripts/install.sh --upgrade`; see [Upgrading from dsh-turn-resident / earlier versions](#upgrading-from-dsh-turn-resident--earlier-versions).

Pinned baseline: **DSH 0.3.0-rc.3**, with `@deepseek-ai/dsh-agent-loop` and `@deepseek-ai/dsh-client-ui-chat` **0.3.0-rc.3**. Optional visual integration: **dsh-claude-style 0.23.2/0.23.3**. Optional test integration: **@changfenhuang/dsh-genui 0.18.2**.

## Changes in v0.0.3

- **Outer task container with status and total duration.** Each eligible turn has a clickable header showing its real status — `Running`, `Waiting`, `Completed`, `Failed`, or `Stopped` — and total duration (for example `Completed, took 5m 10s`, localized). Completion is taken only from a durable `turn/end` reason of `completed` (resident turns additionally need a qualified final report). The duration comes from the `turn/start` and `turn/end` event times, updates while active, and is not based on the final-report timestamp. The header stays visible while the process is collapsed; the final report, human messages, and stop/error/degraded notices always remain outside.
- **Cumulative and per-round statistics.** The top of the process record shows task totals and each internal round footer shows that round's own stats, all from real session/ledger records with one shared definition: `rounds` (internal rounds), `thinking` (response records with reasoning), `output` (response records with visible text), `tool` (tool-call blocks recorded on response records; tool results are not counted again), and `record` (response records that produced content, one per step, including the final-report step). Every record belongs to exactly one round, so the outer totals equal the sum of the per-round stats; counts are not estimated and tokens are not included.
- **Session-level switch.** A per-session switch labeled **Longer turn** (Chinese: **长任务模式**) below the composer (right-aligned) controls this plugin's presentation and task processing for that session only. It does not alter global plugin installation, enablement, or configuration. The setting is persisted in the session log as the durable plugin record `plugin:turn-resident/setting` (`{v: 1, enabled, time, source}`); the last record for a session wins, sessions are independent, and new or older sessions without a record default to **on**. Refresh, session switching, and host restarts replay the setting; historical records stay intact. The Host provides `turnResident/setEnabled` and `turnResident/state`, and `turn_resident_status` reports `enabled`. No new model tool or slash command is added. Turning the switch **on does not auto-enable resident mode**: ordinary tasks remain native DSH turns unless resident mode is enabled explicitly (`turn_resident_enable` or `autoEnable: true`). Turning it **off is fail-open**: a parked turn is woken and closed natively, pending finalization/report state is cleared, further resident/watcher/sentinel processing for that session is refused or ignored, and native DSH behavior is unaffected. Turning it back on applies to subsequent events or the next turn and does not restore a parked state by itself. The switch sits in the composer dock's normal flow (wrapping to a right-aligned second row when needed) so it does not overlap the theme's bottom statistics row. While the switch is off, the page falls back to native DSH rendering for that session (the switch itself stays visible and clickable); turning it back on restores plugin rendering and reconstructs historical turns from the retained session records.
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

DSH 0.3.0-rc.3 has no public API to park a turn without blocking `agent/turn-stopping`, and no extension slot to change native whole-turn folding. The project therefore ships three cooperating parts as one manageable bundle:

1. **A minimal kernel patch** to `@deepseek-ai/dsh-agent-loop@0.3.0-rc.3` (an explicit parked phase after all `turn-stopping` listeners settle).
2. **Host plugins** — `turn-resident` (parked lifecycle, event ingress, ledger, finish protocol, control tools) and `turn-watcher` (watchers, sentinel compatibility).
3. **A rebuilt `@deepseek-ai/dsh-client-ui-chat@0.3.0-rc.3`** with the two-level resident folding layer.

`scripts/install.sh` stages the bundle package under `$DSH_HOME/longer-turn/plugin/dsh-longer-turn`, creates a private `node_modules` link so its imports resolve through the running DSH installation, links it into the profile's `node_modules` as `dsh-longer-turn`, adds `"dsh-longer-turn": "link:<staged>"` to the profile `dependencies`, appends `dsh-longer-turn` to `dsh.profile.bundles`, and adds only scenario-specific extras to the profile `cordis.patch.yml`. The bundle patch itself disables the built-in `agent-loop` and `ui-chat` rows and inserts the resident rows. The global DSH installation is never modified.

> **Heads-up:** changing a live DSH profile can make DSH hot-reload its plugins and interrupt an in-flight turn. Install, upgrade or roll back when no long-running turn is active. With profile hot reload enabled, a bundle toggle can take effect without a restart; client module changes may still require restarting `dsh web` and refreshing the page.

## Install

Requirements: DSH 0.3.0-rc.3, Node.js ≥ 20, Python 3, a `patch` tool or Python fallback. Optional: `dsh-claude-style` 0.23.3 for the theme-aware presentation.

```bash
git clone https://github.com/Turroise/dsh-longer-turn.git
cd dsh-longer-turn

# Installs into your real DSH profile (backup is taken first).
bash scripts/install.sh \
  --dsh-home "$HOME/.dsh" --profile web \
  --allow-real-profile
```

The DSH installation is discovered portably: `DSH_INSTALL_DIR` or `--dsh-install <dir>` first, otherwise `npm root -g` → `@deepseek-ai/dsh`, otherwise the `dsh` executable on `PATH`. The installed version must be exactly `0.3.0-rc.3`.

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

The rebuilt UI payload is checked in. To rebuild it from `source/ui-chat` against a local DSH 0.3.0-rc.3 installation:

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
  kernel/                        agent-loop 0.3.0-rc.3 overlay + patch + apply.sh
  ui/ui-chat/                    rebuilt client bundle
  ui/ui-chat-0.3.0-rc.3.patch    unified diff against upstream ui-chat source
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

- Pinned to **DSH 0.3.0-rc.3**; a DSH upgrade requires regenerating the kernel patch and UI override and re-running validation.
- Parked turns cannot survive a host process restart; recovery creates a new turn with a visible notice.
- `dsh-claude-style` is optional; without it the controls fall back to host design tokens.
- The optional sentinel compatibility patch is proposed upstream in [fuhefei/dsh-sentinel#23](https://github.com/fuhefei/dsh-sentinel/pull/23) and is included in `payload/optional/` until merged.
- The `turn-resident-ui-chat` component row shows its module specifier as a local file path in the Plugins detail page; this is required for client-module package identity resolution and is cosmetic (row title and localized metadata display normally).
- dsh-Go final-report visibility relies on the two-step final report (coverage submit followed by a separate pure-text, tool-free assistant response). A turn that writes the report text and calls `turn_resident_report_submit` in the same response is rejected with a revision instruction and has no dsh-Go-compatible fallback. Historical turns stored in the old same-step layout are not rewritten and may still be folded by dsh-Go; DSH Web still renders them from the final-report record.
- With `dsh-claude-style` 0.23.3 active, toggling the `dsh-longer-turn` bundle off/on on the **Plugins** page emits a theme `pageerror` (`sodium: …ChatView.module.css no longer carry the rules the table rewrites`). It is a theme stale-sheet bug in Sodium's head observer when the ui-chat module stylesheet node is disconnected/replaced — not caused by the rebuilt UI: it reproduces with the official ui-chat alone when the same style node is replaced, and the bundle switch still applies correctly. Chat pages load with zero console errors and Sodium rewrites the rules normally; the minimal fix belongs in the theme refresh guard (do not report missing rules when tracked sheets disappeared because their style nodes were disconnected).
- Installing into a live profile and restarting `dsh web` require the user's explicit approval and are not performed by these scripts without `--allow-real-profile` (and the restart is always a user/host action).

## Verification

v0.0.3 was verified on **DSH 0.3.0-rc.3** with optional theme `dsh-claude-style` **0.23.2/0.23.3**:

- **WebUI suite:** 102/102 PASS — outer task container/status/duration, cumulative and per-round statistics, bounded scrolling with fade masks, round-collapse semantics, session switch layout at 1440/1280/390 with theme 0.23.3 (no overlap with bottom stats), GenUI/DOM identity, degraded/rejected/no-report paths, two-step final-report presentation.
- **Host core:** 402/402 verify checks PASS plus 31/31 report-structure checks (two-step final-report success, missing coverage, same-step rejection, tool-calls-in-report, leftover input, revision, OFF fail-open, dsh-Go fallback rule, legacy-session fixture).
- **Live 3080 acceptance** (installed v0.0.3 bundle, DSH 0.3.0-rc.3, theme 0.23.3): vNext UI audit 42/42; watcher-min session (2026-12-16T21:45) `90-verify` `ok=true`, `failed=[]`; background-job session (2026-12-16T22:45) 98/98 checks PASS.
- **Package checks:** Plugins visibility/switching 8/8 (internal and public); joint smoke 22/22 shadow + 22/22 profile-mode (internal and public); install/rollback repeatability drill; manifests 0 mismatch; `after-turn-upgrade.sh --dry-run` preflight OK.
- Earlier v0.0.2-line feature checks remain green: 30-hour virtual-clock parking with zero idle model calls, full event matrix, real `dsh-genui` and `dsh-claude-style` integration, lossless `watch_*` tool JSON, legacy `--upgrade` migration preserving current profile configuration. Isolated tests did not modify the real profile.

## License and acknowledgments

Project code: [MIT](LICENSE). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and `LICENSES/` for upstream notices.

The WebUI's task-container layout, status/duration wording, folding behavior and process-summary conventions follow the official DSH turn-process view and `dsh-claude-style` 0.23.2/0.23.3 (MIT License, Copyright (c) 2026 Nwflower) as behavioral/visual references, and use the public `--dsh-claude-*` CSS custom properties when that optional theme is installed. No `dsh-claude-style` source code or stylesheet code is copied or redistributed here; its Sodium rendering engine (PolyForm Shield) and its fonts/artwork are not used or redistributed. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [`LICENSES/dsh-claude-style-MIT.txt`](LICENSES/dsh-claude-style-MIT.txt).
