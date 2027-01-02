# dsh-longer-turn Technical Details (v0.2.0)

## Architecture

`dsh-longer-turn` targets **DSH 0.4.0-rc.2** (Node.js **≥ 22**) and packages four coordinated layers:

1. **Kernel overlay (`payload/kernel/agent-loop-0.4.0-rc.2/`)**
   - Adds explicit parked-turn state (`enableTurnResidency`, `disableTurnResidency`, `parkTurn`, `resolvePark`, `sealTurn`), `setStopHandler`, `setWakeGate`, and `forceCancel`.
   - Emits `agent/parked`, `agent/unparked`, and `agent/stop-forced`.
   - Calls `parkInboxOff()` during agent teardown to prevent listener leaks.
   - Prevents `cancel()` from force-aborting when `stopHandler` explicitly returns `"native"`.

2. **Guarded Timeline (`payload/kernel/timeline-0.4.0-rc.2/`)**
   - Replaces `timeline-experimental` when `dsh-longer-turn` is ordered after `@deepseek-ai/dsh-timeline` in `dsh.profile.bundles`.
   - Pauses interval summaries while `agent.getTurnResidency().parked === true`.
   - Uses bounded exponential backoff (1, 2, 4, 8, capped at 15 minutes) instead of permanent cutoff, and resets retry counters on `agent/unparked`, `turn/start`, and idle transitions.
   - Records `finishKind`, `usage`, `maxTokens`, and byte counts on abnormal summary termination.
   - Uses a relative path in `cordis.patch.yml` so DSH discovers its browser client.

3. **Host plugins (`payload/host/`)**
   - `turn-resident/index.js`: thin orchestrator wiring Cordis events, `turnResident` service, Typert remote methods (`state`, `setEnabled`, `stop`), `subagent-protocol.js`, and cleanup.
   - `turn-resident/lib/constants.js`: `Config` schema, record identifiers, and `LT_*` env helpers (with one-time deprecated `TR_*` fallback).
   - `turn-resident/lib/prompts.js`: static `MAIN_POLICY_PROMPT`, drain/user-end prompts, source allowlists, and clause-level natural-end detection.
   - `turn-resident/lib/utils.js`: pure helpers, session header checks, descendant checks, and `collectPendingHolds`.
   - `turn-resident/lib/holds.js`: metadata-driven hold-probe and wake-source registry (`alwaysOwned`, `autoParkOnly`).
   - `turn-resident/lib/checkpoint.js`: atomic checkpoints, recovery prompt synthesis, and resume scan.
   - `turn-resident/lib/drain.js`: graceful stop, draining timeout fallback, idempotent forced-stop accounting, and wake suppression.
   - `turn-resident/lib/finish.js`: current-turn ledger digest, finish guards, explicit completion, and implicit visible pure-text completion.
   - `turn-resident/lib/wait.js`: wait intent lifecycle, recheck/timeout timers, silent auto-park, empty-wake bounding, and `notifyHoldChanged`.
   - `turn-resident/lib/state.js`: session state management, volatile config updates (preserving `turnOpen`), promotion, and event delivery.
   - `turn-resident/lib/commands.js`: source classification, natural-end handling, `/long-turn`, tool registrations, and `session/event` handling (gating hot-path hold scans away from streaming/telemetry/compaction events).
   - `turn-watcher/`: persistent watch service (`watch_{create,list,cancel,status}`) and `dsh-sentinel` 0.16/0.17 sidecar compatibility layer; `followupRestorers` uses a `Map` cleaned on `agent/disposed`.

4. **Client UI (`source/ui-chat/` → `payload/ui/ui-chat/`)**
   - Two-level process folding with settled rounds collapsed and running/waiting rounds expanded.
   - Hidden internal notices (`user-end`, compaction notices) and grouped plugin settings cards.
   - Uses a relative path in `cordis.patch.yml` so DSH registers its browser client.

## Extension Contract (`turnResident` Service)

```js
// Hold probe registration (returns disposer)
const disposeProbe = turnResident.registerHoldProbe('my-plugin', ({ agent, session, sessionId, state }) => {
  return pending ? 'pending' : null
}, {
  alwaysOwned: false,   // if true, treated as owned even when present in turn baseline
  autoParkOnly: false,  // if true, stop boundary auto-parks even when autoFinishWhenUndecided is ON
})

// External wake source registration (returns disposer)
const disposeWake = turnResident.registerWakeSource('my-relay')

// Finish guard (returns disposer)
const disposeGuard = turnResident.registerFinishGuard('my-guard', async (input) => {
  return { allow: true } // or { allow: false, code, message }
})

// Notify Host that external hold state changed
turnResident.notifyHoldChanged(sessionId)
```

## Configuration & Storage

- Volatile settings (entry id `turn-resident`): `globalLongTurnEnabled` (default `true`), `subagentDecisionProtocol` (default `false`), `autoFinishWhenUndecided` (default `false`).
- Never add `config:` to the `turn-resident` row in `cordis.patch.yml`; defaults come from the Host schema so `configForms` saves succeed.
- Runtime data lives under `$DSH_HOME/longer-turn/` (`checkpoints/` and `watcher-state/`).
- Environment variables: `LT_WAIT_RECHECK_MS`, `LT_DRAIN_TIMEOUT_MS`, `LT_CHECKPOINT_DIR` (legacy `TR_*` aliases remain supported with a one-time warning).

## Packaging Boundaries

- `scripts/sync-plugin-package.py` copies only runtime artifacts into `plugin-package/dsh-longer-turn/payload/` (excluding upstream `src/`, `*.map`, `lib/types/`, `docs/preview*.svg`, and upstream README files).
- `manifest.json` tracks runtime bundle files and canonical kernel/UI patches only.
