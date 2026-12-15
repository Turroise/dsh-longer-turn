[中文](README.zh-CN.md) | [English](README.md)

# DSH Turn-Resident

**v0.0.2** — event-driven resident single-turn execution and collapsible process presentation for DeepSeek Harness (DSH).

This project keeps a long-running task in **one DSH turn** while subagents, background jobs, humans, watchers, and sentinel events keep arriving. Waiting is event-driven: no polling, no model heartbeat, no frozen session, and no tool call held open to keep the turn alive. The WebUI gathers intermediate reasoning, text, tool output, GenUI cards, and text tables into an indented process region that folds after each response and collapses to the final report when the turn completes.

Pinned baseline: **DSH 0.3.0-rc.2**. Optional visual integration: **dsh-claude-style 0.23.2**.

## Features

- **Same turn across hours or days.** A resident turn stays open while waiting. New input and events wake the host loop in the same turn; only an explicit finish, user cancel, disable, unload, or a fatal error closes it.
- **Event-driven, zero idle model cost.** Parked waiting uses no timers and makes no model requests. A 30-hour virtual-clock test confirms zero model calls while waiting.
- **All event sources.** Human queue/steer, subagent messages and settlement, background jobs, Host watchers (file/directory, process, port, command, HTTP, time/timeout, webhook), and sentinel events. Sources are preserved verbatim; retries are idempotent.
- **Explicit completion.** `turn_resident_finish` opens the final-report phase. The model writes a normal visible report covering every output-producing step in the output ledger, then calls `turn_resident_report_submit`. A qualified report is the terminal assistant message of the turn, with no later assistant step or leftover input. Missing coverage is rejected and revised in the same turn.
- **WebUI two-level folding.** Resident turns give each response a source/time/status header; after its output settles, that entry folds (manually expandable). Once the turn has a qualified report and ends `completed`, the outer process folds, leaving the final report, human messages, and stop/error/degraded notices visible. Eligible ordinary completed turns use the same outer fold by default, with native step groups inside. Nodes stay mounted, so GenUI interactive state survives collapse and expand; rendering of streamed reasoning, text, tools, GenUI cards, and tables stays on the native DSH/theme pipeline.
- **`dsh-claude-style` compatibility.** Reasoning and tool rows inside entries and ordinary folds keep the native step-process grouping, so thought and command rows stay in `dsh-claude-style`'s collapsible boxes instead of being flattened. The resident outer controls use the theme's tokens (including `--dsh-claude-chip`, motion/easing, and reduced-motion behavior), with host token fallbacks for other themes. Light/dark, six palettes, narrow viewports, keyboard navigation, and browser find-to-reveal are supported.
- **Honest recovery.** Parked state is process-local. After a host restart, watchers and pending events recover, and the old turn is replaced by a new turn with a visible degraded-resume notice — never disguised as the same turn.

## How installation works (this is a patch bundle, not a single pure plugin)

DSH 0.3.0-rc.2 has no public API to park a turn without blocking `agent/turn-stopping`, and no extension slot to change the native whole-turn folding semantics. This project therefore ships **three parts** installed together by `scripts/install.sh`:

1. **Host plugins** — `turn-resident` (parked lifecycle, event ingress, ledger, finish protocol, control tools) and `turn-watcher` (watchers, sentinel compatibility).
2. **A minimal kernel patch** to `@deepseek-ai/dsh-agent-loop@0.3.0-rc.2` (explicit parked phase after all `turn-stopping` listeners settle).
3. **A rebuilt `@deepseek-ai/dsh-client-ui-chat@0.3.0-rc.2`** with the resident folding layer.

Installing means running `scripts/install.sh`, which adds these pieces to a DSH **profile** by overriding the built-in `agent-loop` and `ui-chat` entries. It does **not** modify the global DSH installation. A normal `dsh plugin install` of a Host-only package would **not** patch the kernel or WebUI; that is why the installer exists. Everything is version-pinned and reversible.

> **Heads-up:** changing a live DSH profile can make DSH hot-reload its plugins and interrupt an in-flight turn. Install or roll back when no long-running turn is running.

## Changes in v0.0.2

- Profile installs mount the rebuilt UI under the entry id `turn-resident-ui-chat`; the Chat client now resolves settings from that form and from upstream `ui-chat`. This fixes silent fallback to the detailed transcript view, restoring `transcriptView`, `collapseTiming`, `performanceUsage`, and `dsh-claude-style` folding in profile installs.
- Native step-process grouping stays active inside resident and extended-ordinary folds, so thinking/tool rows render through `dsh-claude-style` boxes. Eligible ordinary turns keep native step groups under the outer fold and do not get synthetic per-step entry headers.
- `residentProcess` now defaults to `extended`. The installer fills in `transcriptView: standard`, `collapseTiming: completion`, `performanceUsage: detailed`, and `residentProcess: extended` only when a profile does not already specify them.
- The optional sentinel compatibility patch is now submitted upstream: [fuhefei/dsh-sentinel#23](https://github.com/fuhefei/dsh-sentinel/pull/23) (open, not yet merged).

## Install

Requirements: DSH 0.3.0-rc.2, Node.js ≥ 20, Python 3. Optional: `dsh-claude-style` 0.23.2 for the theme-aware presentation.

```bash
git clone https://github.com/Turroise/dsh-turn-resident.git
cd dsh-turn-resident

# Installs into your real DSH profile (backup is taken first).
# --dsh-install can be omitted when `npm root -g` resolves @deepseek-ai/dsh.
bash scripts/install.sh \
  --dsh-home "$HOME/.dsh" --profile web \
  --allow-real-profile
```

Then restart `dsh web` (from your host terminal if DSH runs there) and refresh the browser. If DSH hot-reloads the profile by itself, avoid doing this while a long turn is active.

The installer writes:

- runtime and watcher state under `~/.dsh/turn-resident/`
- backups of `package.json` and `cordis.patch.yml` under `~/.dsh/profiles/web/backups-turn-resident/<timestamp>/`
- a generated block at the end of `~/.dsh/profiles/web/cordis.patch.yml`

### Try it in isolation first

```bash
bash scripts/install.sh \
  --dsh-home /tmp/dsh-resident-home --profile web \
  --fresh-profile --shadow /tmp/dsh-resident-shadow \
  --with-theme
```

`--shadow` builds a disposable DSH runtime that uses the patched `ui-chat`; `--fresh-profile` makes a minimal profile. The real profile is never touched in this mode.

## Enable resident mode

Resident mode is **off by default** per session.

- In a session, ask the agent to call `turn_resident_enable` (tools: `turn_resident_enable`, `turn_resident_disable`, `turn_resident_status`). When the task is complete, it should call `turn_resident_finish`; the model then supplies the visible final report and `turn_resident_report_submit`.
- Or add `autoEnable: true` to the `turn-resident` plugin config in the generated profile patch. That makes new sessions resident automatically.

Watcher tools available to the agent: `watch_create`, `watch_list`, `watch_cancel`, `watch_status`.

`residentProcess` defaults to `extended`, so eligible ordinary completed turns also use the outer folding control (with native step groups inside). Set it to `resident` on the `turn-resident-ui-chat` plugin config to keep DSH's native presentation for ordinary and interrupted turns:

```yaml
residentProcess: resident
```

## Sentinel and watchers

The bundled watcher service runs on the Host side and wakes resident turns through the same event ingress. For sentinel:

- An active unpatched `dsh-sentinel` (0.16) uses its sidecar (`$DSH_HOME/sentinel.jsonl`); the compatibility layer delivers resident triggers into the current turn and suppresses duplicate idle followups.
- With a patched sentinel (0.17), compat disables its own delivery path so there is only one delivery. The optional patch is in `payload/optional/`; an upstream PR is open at [fuhefei/dsh-sentinel#23](https://github.com/fuhefei/dsh-sentinel/pull/23).
- Watcher events are persisted with stable IDs before delivery; retries do not duplicate a consumed event.

## Rollback / uninstall

```bash
bash scripts/rollback.sh --dsh-home "$HOME/.dsh" --allow-real-profile
```

Rollback restores the backed-up profile files, removes the package runtime, and leaves the backup directory in place. Restart `dsh web` afterwards (or refresh if only client assets changed).

## Repository layout

```
payload/
  host/turn-resident/           Host core plugin
  host/turn-watcher/            Watchers + sentinel compat
  kernel/                       agent-loop 0.3.0-rc.2 overlay + patch
  ui/ui-chat/                   rebuilt client bundle + UI patch
  optional/                     optional sentinel patches (upstream PR #23 pending)
source/ui-chat/                 modified ui-chat TypeScript/CSS source
scripts/
  install.sh  rollback.sh  make-shadow.mjs  make-manifest.py  build-ui.mjs
manifest.json                   pinned versions and file hashes
LICENSES/  THIRD_PARTY_NOTICES.md
```

## Known limitations

- Pinned to **DSH 0.3.0-rc.2**; a DSH upgrade requires regenerating the kernel patch and UI override.
- Parked turns cannot survive a host process restart; recovery creates a new turn with a visible notice.
- `dsh-claude-style` is optional; without it the controls fall back to host design tokens.
- The optional sentinel compatibility patch is proposed upstream in [fuhefei/dsh-sentinel#23](https://github.com/fuhefei/dsh-sentinel/pull/23) and is still included in `payload/optional/` until it is merged.
- This v0.0.2 is a profile patch bundle, not a self-contained single-package plugin; see “How installation works.”

## Verification

The implementation was verified in isolated DSH homes with scripted models and headless Chromium: single-turn parking across a 30-hour virtual clock with zero idle model calls, human/subagent/job/watcher/sentinel event matrices, real `dsh-genui` and real `dsh-claude-style` integration, kernel and UI test suites, and an end-to-end install/rollback smoke test. The real profile was not modified by those tests.

## License

Project code: [MIT](LICENSE). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and `LICENSES/` for upstream notices.
