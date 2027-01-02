[简体中文](README.md) | [English](README.en.md)

# dsh-longer-turn

Event-driven resident single-turn execution and two-level collapsible process presentation for DeepSeek Harness (DSH **0.4.0-rc.2**).

> **Latest release: v0.2.0** (2027-01-02) · Compatible with **DSH 0.4.0-rc.2** · Full history in [GitHub Releases](https://github.com/Turroise/dsh-longer-turn/releases)

## Motivation

In long-running DSH workflows, external events (subagent reports, background jobs, watcher/sentinel fires, or follow-up user input) often arrive after a turn has ended, scattering one continuous task across many turns.

`dsh-longer-turn` keeps related external events inside internal rounds of a single long turn. Parked waits do zero polling and make zero model calls. Once completed, the process folds down to the final pure-text report while keeping every intermediate record mounted and expandable.

## Highlights & Comparison

- **Lazy residency (standby → resident)**: Ordinary single-step turns carry zero overhead and promote only on a turn-owned async hold, a valid explicit wait, human steering, or `/long-turn`.
- **Event-driven waiting & silent stop boundaries**: Active jobs, subagents, watchers, and registered external probes park silently without reminder injections; no-hold visible pure-text stops close automatically.
- **Graceful stop & checkpoint recovery**: First stop enters `draining` for a concise wrap-up summary; a second or force stop aborts immediately with a 60 s fail-open fallback and atomic checkpoints.
- **Bundled cost-guard Timeline & two-level UI**: Vendored patched Timeline pauses interval reports while parked and retries with bounded exponential backoff (15 min cap); UI folds settled rounds while keeping running/waiting rounds expanded.
- **Decoupled extension contract**: Collaborator plugins integrate via `registerHoldProbe(id, fn, options)`, `registerWakeSource(sourceKind)`, `registerFinishGuard(id, fn)`, and `notifyHoldChanged(sessionId)` with no hardcoded plugin names in core.

| Aspect | Native DSH | With This Plugin |
| --- | --- | --- |
| Long-task organization | External events frequently split turns | Events under one goal fold into internal rounds of one long turn |
| Process presentation | Scattered tool calls and replies | One outer container; collapses after completion leaving the final report |
| Completion & stop | Ends on stop; hard abort on cancel | Explicit finish for resident turns; graceful drain summary on first stop |
| Disabled / Uninstalled | Native behavior | Cleanly restores native `agent-loop`, Timeline, and `ui-chat` |

## Quick Start

**Requirements**: DSH **0.4.0-rc.2**, Node.js **≥ 22**, Python 3, `patch`; optional `dsh-claude-style` 0.23.2–0.23.5.

### 1. Isolated Trial (Optional)

```bash
git clone https://github.com/Turroise/dsh-longer-turn.git
cd dsh-longer-turn
bash scripts/install.sh --dsh-home /tmp/dsh-longer-turn-home --profile web --fresh-profile \
  --shadow /tmp/dsh-longer-turn-shadow --with-theme
```

### 2. Install & Enable

> [!IMPORTANT]
> Installation writes to your DSH profile and may trigger hot reload. Back up your profile and ensure no long-running turns are active before passing `--allow-real-profile`. Restart `dsh web` and refresh your browser to activate.

```bash
bash scripts/install.sh --dsh-home "$HOME/.dsh" --profile web --allow-real-profile
# Upgrade an existing install in place
bash scripts/install.sh --dsh-home "$HOME/.dsh" --profile web --upgrade --allow-real-profile
```

The installer orders `dsh-longer-turn` after `@deepseek-ai/dsh-timeline` and strips any residual `config:` on the profile `turn-resident` row. After restart, confirm `dsh-longer-turn` is active in the Plugins list.

## Usage

### 1. Daily Usage in DSH

1. **Ordinary prompts**: Main-agent turns start in `standby` and finish natively in one step.
2. **Automatic promotion**: Background jobs, subagents, watchers, valid explicit `turn_resident_wait` calls, or follow-up injections promote the current turn to `resident`.
3. **Explicit force**: Prefix a prompt with `/long-turn <task>` to force residency immediately.
4. **Finishing**: Call `turn_resident_finish` (`complete` or `gate`) and follow with a tool-free pure-text final report, or ask to end the turn in plain language.
5. **Stopping**: First stop enters `draining` for a wrap-up summary; a second stop aborts immediately.

### 2. Key Settings & Defaults

Configure under Plugins → **Longer Turn** (`configForms` hot reload; session switch persisted per session).

| Setting / Entry | Default | Scope | Behavior |
| --- | --- | --- | --- |
| Global long-turn (`globalLongTurnEnabled`) | ON | All main agents | OFF falls back natively and rejects `/long-turn`; ON restores while keeping per-session opt-outs |
| Session switch | ON | One session | OFF restores native behavior for that session only |
| Subagent protocol (`subagentDecisionProtocol`) | **OFF** | DSH subagents | Injects the low-noise protocol and enables `turn_resident_lead_decision` when ON |
| `autoFinishWhenUndecided` | **OFF** | Resident main agent | OFF silently parks with owned holds; ON closes visible pure-text stops (excluding `autoParkOnly` holds) |
| `/long-turn` | Command | Single turn | Does not change durable switches; steers if busy, starts a forced turn if idle |

See [docs/TOOLS.md](docs/TOOLS.md) for the full tool/watcher guide and [DETAIL.md](plugin-package/dsh-longer-turn/docs/DETAIL.md) for architecture and contracts.

### 3. Environment Variables (Optional)

| Variable | Legacy Alias (Deprecated) | Default | Description |
| --- | --- | --- | --- |
| `LT_WAIT_RECHECK_MS` | `TR_WAIT_RECHECK_MS` | `30000` | Fallback recheck interval for parked holds (ms) |
| `LT_DRAIN_TIMEOUT_MS` | `TR_DRAIN_TIMEOUT_MS` | `60000` | Graceful-stop wrap-up timeout (ms) |
| `LT_CHECKPOINT_DIR` | `TR_CHECKPOINT_DIR` | `$DSH_HOME/longer-turn/checkpoints` | Checkpoint directory |

## Uninstall & Rollback

> [!WARNING]
> Stop active long tasks before uninstalling or rolling back. Use the scripts below instead of the Plugins UI uninstall button so backups and sidecar state are properly restored or removed.

```bash
# Roll back installer changes (preserves non-empty watcher-state/)
bash scripts/rollback.sh --dsh-home "$HOME/.dsh" --allow-real-profile

# Full uninstall including watcher-state/
bash scripts/rollback.sh --dsh-home "$HOME/.dsh" --allow-real-profile --purge
```

Restart `dsh web` and refresh your browser to restore native DSH behavior.

## Compatibility & Known Limits

| Item | Details |
| --- | --- |
| DSH Version | Exactly pinned to **0.4.0-rc.2** (`engines.dsh: "0.4.0-rc.2"` covering `dsh-agent-loop`, `dsh-timeline`, and `dsh-client-ui-chat`) |
| Ecosystem | Integrates with `dsh-agent-factory` ≥ **0.2.0** via metadata-driven probe/wake registration; optional `dsh-claude-style` 0.23.2–0.23.5, `@changfenhuang/dsh-genui` 0.18.2, `dsh-sentinel` 0.16/0.17 |
| Scope | Focused on workflow organization and readability; makes no unmeasured claims about completion rate, quality, or cost savings |

- Main-agent/root sessions only; subagents and team members run normal turns (with optional subagent decision protocol).
- The cost-guard Timeline stays enabled; DSH 0.4.0-rc.2 lacks a row-locking API, so avoid disabling `turn-resident-timeline` programmatically or from legacy clients.
- `turn-resident-timeline` and `turn-resident-ui-chat` keep relative paths so DSH loads their browser clients, which displays raw paths in the Plugins component list.
- **v0.2.0 live status**: The modular refactor, decoupled APIs, and bug fixes are covered by automated unit tests and static checks; full live verification runs after restart.

<details>
<summary>Architecture & State Layout</summary>

- **Kernel patches**: Minimal overlays for `@deepseek-ai/dsh-agent-loop` 0.4.0-rc.2 (parking, graceful stop, wake gate, listener disposal) and `@deepseek-ai/dsh-timeline` 0.4.0-rc.2 (parked pause, bounded exponential backoff, diagnostics).
- **Host plugins**: `payload/host/turn-resident/` (modular `lib/{constants,prompts,utils,holds,checkpoint,drain,finish,wait,state,commands}.js` + `subagent-protocol.js`) and `payload/host/turn-watcher/`.
- **Client UI**: `source/ui-chat/` built to `payload/ui/ui-chat/lib/{index,client}.js` for two-level folding and grouped settings cards.
- **Runtime state**: Stored under `$DSH_HOME/longer-turn/`. Never add `config:` to the `turn-resident` row in `cordis.patch.yml`.

</details>

## License & Acknowledgments

Licensed under [MIT](LICENSE). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and `LICENSES/` for third-party notices. WebUI layout conventions reference the official DSH process view and `dsh-claude-style` (MIT, public CSS variables only).
