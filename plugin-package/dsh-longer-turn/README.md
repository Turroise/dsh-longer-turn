# dsh-longer-turn

Event-driven resident single-turn execution and two-level collapsible process presentation for DeepSeek Harness (**DSH 0.4.0-rc.2**, Node.js **≥ 22**).

## Overview

`dsh-longer-turn` keeps related asynchronous events (background jobs, subagents, watchers, sentinel fires, and registered external probes) inside internal rounds of one long turn. Parked waits perform no polling and make no model requests. Once complete, the outer container collapses to the final pure-text report while keeping every intermediate record mounted and expandable.

## Bundle Contents

- **Host core (`./host`)**: Modular lifecycle runtime under `payload/host/turn-resident/` (`index.js`, `subagent-protocol.js`, and `lib/*.js`) providing `turnResident` service, `turn_resident_{finish,wait,status,lead_decision}`, and `/long-turn`.
- **Host watcher (`./watcher`)**: Persistent `watch_{create,list,cancel,status}` service and `dsh-sentinel` 0.16/0.17 sidecar compatibility layer.
- **Patched `dsh-agent-loop` (`./agent-loop`)**: Minimal DSH 0.4.0-rc.2 overlay for turn parking, graceful stop, wake gate, and clean listener disposal.
- **Guarded `dsh-timeline` (relative path)**: Vendored DSH 0.4.0-rc.2 Timeline that pauses summaries while parked and retries with bounded exponential backoff (15 min cap).
- **Rebuilt `dsh-client-ui-chat` (relative path)**: Two-level folding, expanded running/waiting rounds, and grouped settings cards.

## Extension Contract (v0.2.0)

- `turnResident.registerHoldProbe(id, fn, { alwaysOwned?, autoParkOnly? })` → disposer
- `turnResident.registerWakeSource(sourceKind)` → disposer
- `turnResident.registerFinishGuard(id, fn)` → disposer
- `turnResident.notifyHoldChanged(sessionId)` → boolean

## Install & Upgrade

Install or upgrade via `scripts/install.sh` from the repository root rather than adding `config:` to the `turn-resident` patch row. Keep `dsh-longer-turn` ordered after `@deepseek-ai/dsh-timeline` in `dsh.profile.bundles`.

## Links

- [Repository README](https://github.com/Turroise/dsh-longer-turn/blob/main/README.md) · [English](https://github.com/Turroise/dsh-longer-turn/blob/main/README.en.md)
- [GitHub Releases](https://github.com/Turroise/dsh-longer-turn/releases)
- [Technical Details (EN)](docs/DETAIL.md) · [技术细节 (ZH)](docs/DETAIL.zh.md)
