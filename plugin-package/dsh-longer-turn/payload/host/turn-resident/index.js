/**
 * dsh-longer-turn Host core (v0.2.0, DSH 0.4.0-rc.2).
 *
 * Orchestrates modular lifecycle components under ./lib/, registers the
 * `turnResident` service (including metadata-driven registerHoldProbe and
 * registerWakeSource), wires Cordis lifecycle events, and mounts the optional
 * subagent decision protocol.
 */
import { registerSubagentProtocol } from './subagent-protocol.js'
import { PLUGIN_NAME, Config } from './lib/constants.js'
import { MAIN_POLICY_SECTION, MAIN_POLICY_PROMPT } from './lib/prompts.js'
import {
  finalizeDelivered,
  sessionHeader,
  isMainSessionHeader,
  isMainSession,
  isDescendantAgent,
  sessionIdOf,
  collectPendingHolds,
} from './lib/utils.js'
import { createHoldRegistry } from './lib/holds.js'
import { createCheckpointModule } from './lib/checkpoint.js'
import { createDrainModule } from './lib/drain.js'
import { createFinishModule } from './lib/finish.js'
import { createWaitModule } from './lib/wait.js'
import { createStateModule } from './lib/state.js'
import { createCommandsModule } from './lib/commands.js'

export const name = PLUGIN_NAME
export const inject = ['agents', 'tools', 'sessions']
export {
  Config,
  finalizeDelivered,
  sessionHeader,
  isMainSessionHeader,
  isMainSession,
  isDescendantAgent,
  collectPendingHolds,
}

export function apply(ctx, config = {}) {
  const maxReportAttempts = Number.isInteger(config?.maxReportAttempts) && config.maxReportAttempts > 0
    ? config.maxReportAttempts
    : 5
  const holdRegistry = createHoldRegistry(ctx)
  /** @type {Map<string, (input: any) => any>} */
  const finishGuards = new Map()
  /** @type {Map<object, any>} */
  const byAgent = new Map()
  /** @type {Map<string, any>} */
  const bySession = new Map()
  /** @type {Array<() => void>} */
  const offs = []

  // Shared runtime bag connecting modular lifecycle helpers without circular imports.
  const rt = {
    ctx,
    config,
    byAgent,
    bySession,
    finishGuards,
    maxReportAttempts,
    holdProbes: holdRegistry.holdProbes,
    collectHolds: holdRegistry.collectHolds,
    captureTurnBaseline: holdRegistry.captureTurnBaseline,
    ensureTurnBaseline: holdRegistry.ensureTurnBaseline,
    collectOwnedHolds: holdRegistry.collectOwnedHolds,
    liveBoundHolds: holdRegistry.liveBoundHolds,
    isAlwaysOwnedHoldKey: holdRegistry.isAlwaysOwnedHoldKey,
    isAutoParkOnlyHoldKey: holdRegistry.isAutoParkOnlyHoldKey,
    isRegisteredWakeSource: holdRegistry.isRegisteredWakeSource,
    registerHoldProbe: holdRegistry.registerHoldProbe,
    registerWakeSource: holdRegistry.registerWakeSource,
  }

  Object.assign(rt, createCheckpointModule(rt))
  Object.assign(rt, createDrainModule(rt))
  Object.assign(rt, createFinishModule(rt))
  Object.assign(rt, createWaitModule(rt))
  Object.assign(rt, createStateModule(rt))
  Object.assign(rt, createCommandsModule(rt))

  const serviceProto = {
    enable(agentOrSessionId, opts) {
      const found = typeof agentOrSessionId === 'string' ? ctx.agents.get(agentOrSessionId) : agentOrSessionId
      return rt.enableAgent(found, opts)
    },
    disable(agentOrSessionId, reason) {
      const found = typeof agentOrSessionId === 'string' ? ctx.agents.get(agentOrSessionId) : agentOrSessionId
      return rt.disableAgent(found, reason)
    },
    finish(agentOrSessionId, opts) {
      const found = typeof agentOrSessionId === 'string' ? ctx.agents.get(agentOrSessionId) : agentOrSessionId
      return rt.finishAgent(found, opts)
    },
    /**
     * Notify the Host that an external hold source's pending state changed.
     * Returns true when a synthetic wake or active-wait update was performed,
     * and never calls the model if the hold is still live.
     */
    notifyHoldChanged(sessionId) {
      return rt.notifyHoldChanged(sessionId)
    },
    /**
     * Register a hold probe for main-agent sessions.
     * @param {string} id
     * @param {(arg: any) => any} fn
     * @param {{ alwaysOwned?: boolean, autoParkOnly?: boolean }} [options]
     * @returns {() => void} disposer
     */
    registerHoldProbe(id, fn, options = {}) {
      return holdRegistry.registerHoldProbe(id, fn, options)
    },
    /**
     * Register an external message `source.kind` allowed to wake/promote a resident turn.
     * @param {string} sourceKind
     * @returns {() => void} disposer
     */
    registerWakeSource(sourceKind) {
      return holdRegistry.registerWakeSource(sourceKind)
    },
    /**
     * Register a finish guard for main-agent resident turns.
     * @param {string} id
     * @param {(input: any) => any} fn
     * @returns {() => void} disposer
     */
    registerFinishGuard(id, fn) {
      if (typeof id !== 'string' || id.length === 0 || typeof fn !== 'function') return () => {}
      const key = id.slice(0, 80)
      finishGuards.set(key, fn)
      return () => { if (finishGuards.get(key) === fn) finishGuards.delete(key) }
    },
    pendingHolds(sessionId) {
      const state = bySession.get(sessionId)
      return state ? [...(state.pendingHolds ?? [])] : []
    },
    state(sessionId) {
      const sid = sessionIdOf(sessionId) ?? (typeof sessionId === 'string' ? sessionId : '')
      return rt.statusOf(sid)
    },
    // Backward-compatible alias: pre-v0.2.0 service exposed this snapshot as `status`.
    status: rt.statusOf,
    setEnabled(sessionId, enabled) {
      return rt.setEnabledInternal(sessionId, enabled, { source: 'ui' })
    },
    stop(sessionId, mode) {
      return rt.stopRequest(sessionId, mode)
    },
    deliverEvent: rt.deliverEvent,
    listDelivered: rt.listDelivered,
    configRefs() {
      return {
        globalLongTurnEnabled: config?.globalLongTurnEnabled,
        subagentDecisionProtocol: config?.subagentDecisionProtocol,
        autoFinishWhenUndecided: config?.autoFinishWhenUndecided,
      }
    },
    syncConfig() {
      rt.applyConfigChange([['globalLongTurnEnabled'], ['subagentDecisionProtocol'], ['autoFinishWhenUndecided']])
    },
    shutdown() {
      cleanup()
    },
  }

  Object.defineProperty(serviceProto, '@deepseek-ai/dsh-typert-protocol/remote-methods', {
    configurable: true,
    value: Object.freeze({
      version: 1,
      methods: Object.freeze([
        Object.freeze({ method: 'state', invocation: Object.freeze({ kind: 'direct' }) }),
        Object.freeze({ method: 'setEnabled', invocation: Object.freeze({ kind: 'direct' }) }),
        Object.freeze({ method: 'stop', invocation: Object.freeze({ kind: 'direct' }) }),
      ]),
    }),
  })
  const service = Object.create(serviceProto)
  service.typertRemote = Object.freeze({ service, serviceKey: 'turnResident', namespace: 'turnResident' })

  // ---- event wiring -------------------------------------------------------

  offs.push(ctx.on('loader/volatile-update', (paths) => {
    try {
      rt.applyConfigChange(paths)
    } catch (error) {
      ctx.logger?.warn?.(`turn-resident: volatile config update failed: ${String(error)}`)
    }
  }))

  offs.push(ctx.on('agent/created', ({ agent, source }) => {
    const existing = byAgent.get(agent)
    if (!existing) {
      rt.attach(agent, source)
      return
    }
    if (source === 'resume' && !existing.pendingDegraded) {
      rt.resumeScan(existing, source)
    }
  }))

  offs.push(ctx.on('agent/parked', (payload) => {
    const state = byAgent.get(payload.agent)
    if (!state) return
    state.parkedSince = Date.now()
    state.waiting = true
    if (state.draining !== true) rt.armWaitTimers(state)
    rt.writeCheckpoint(state, 'parked')
    if (state.draining === true) rt.emitState(state)
    else rt.setPhase(state, 'parked')
  }))

  offs.push(ctx.on('agent/unparked', (payload) => {
    const state = byAgent.get(payload.agent)
    if (!state) return
    rt.clearWaitTimers(state)
    state.parkedSince = undefined
    state.waiting = false
    rt.writeCheckpoint(state, 'unparked')
    if (payload.reason === 'event' && state.activeWait) {
      state.recentWake = {
        kind: 'event',
        label: 'event',
        at: Date.now(),
        turn: state.turn,
        waitId: state.activeWait.waitId,
        synthetic: false,
        emptyWakeCount: state.emptyWakeCount ?? 0,
      }
    }
    if (state.draining === true) {
      if (state.phase !== 'draining') rt.setPhase(state, 'draining', { reason: 'draining' })
      else rt.emitState(state)
    } else if (payload.reason === 'event' && state.phase === 'parked') rt.setPhase(state, 'active')
  }))

  offs.push(ctx.on('agent/stop-forced', (payload) => {
    try {
      const state = byAgent.get(payload?.agent ?? payload)
      if (state) rt.handleForcedStop(state, payload?.cause ?? { kind: 'user' })
    } catch (error) {
      ctx.logger?.warn?.(`turn-resident: stop-forced handler failed: ${String(error)}`)
    }
  }))

  offs.push(ctx.on('agent/error', (payload) => {
    const state = byAgent.get(payload.agent)
    if (!state) return
    state.lastAgentError = {
      at: Date.now(),
      message: String(payload.error?.message ?? payload.error ?? ''),
      turn: payload.turn,
      step: payload.step,
    }
    const idle = state.agent.status === 'idle' && !state.turnOpen
    if (idle) rt.failOpen(state, 'error', { reason: 'agent-error-idle' })
  }))

  offs.push(ctx.on('agent/disposed', ({ agent }) => {
    const state = byAgent.get(agent)
    if (!state) return
    byAgent.delete(agent)
    if (bySession.get(state.sessionId) === state) bySession.delete(state.sessionId)
    rt.clearWaitTimers(state)
    rt.clearDrainTimer(state)
    state.mode = 'off'
    state.pendingSubmission = null
    state.reportDraft = null
    rt.setPhase(state, 'off', { lastExit: 'disposed' })
  }))

  offs.push(ctx.on('agent/turn-stopping', (payload) => {
    try {
      const state = byAgent.get(payload.agent)
      if (!state || state.mainSession !== true) return
      if (!rt.globalLongTurnEnabled()) return
      if (state.enabled === false && !rt.isForcedTurn(state)) return
      if (payload.signal?.aborted === true) return
      if (state.draining === true) {
        if (!state.drainInstructionSent) {
          rt.issueDrainInstruction(state)
          return
        }
        rt.validateDrainSummary(state)
        return
      }
      if (state.phase === 'finalizing' && state.finishOutcome != null) {
        rt.validateFinishSummary(state)
        return
      }
      if (!state.turnOpen) return
      if (state.turnResident !== true && !rt.isForcedTurn(state)) {
        rt.maybePromoteForHolds(state, 'stop')
        if (state.turnResident !== true && !rt.isForcedTurn(state)) return
      }
      if (state.phase === 'finalizing') return
      rt.evaluateAutoStop(state, payload)
    } catch (error) {
      const state = byAgent.get(payload.agent)
      if (state && (state.turnResident || rt.isForcedTurn(state))) {
        try { state.agent.disableTurnResidency?.('auto-probe-error') } catch { /* fail-open */ }
        state.pendingHolds = []
        rt.setPhase(state, state.turnOpen ? 'active' : 'standby', { reason: 'auto-probe-error' })
      } else if (state) {
        rt.failOpen(state, 'error', { reason: `turn-stopping-validation-error: ${String(error)}` })
      }
    }
  }))

  offs.push(ctx.on('session/event', (session, event) => {
    const state = bySession.get(session.id)
    if (!state || state.session !== session) return
    try {
      rt.handleSessionEvent(state, event)
    } catch (error) {
      ctx.logger?.warn?.(`turn-resident: session event handler failed: ${String(error)}`)
    }
  }))

  const toolDisposers = rt.registerToolsAndCommands()

  let disposeMainPolicy = null
  let subagentModule = null
  try {
    subagentModule = registerSubagentProtocol({
      ctx,
      readEnabled: () => rt.subagentDecisionProtocolEnabled(),
      isMainSession: (session) => isMainSession(session),
      resolveParentMain: rt.resolveParentMainAgent,
      warn: (message) => ctx.logger?.warn?.(message),
    })
  } catch (error) {
    ctx.logger?.warn?.(`turn-resident: subagent protocol module failed: ${String(error)}`)
  }

  if (typeof ctx.inject === 'function') {
    try {
      ctx.inject(['settings'], (settingsCtx) => {
        try {
          settingsCtx.effect(() => settingsCtx.settings.configure({ auto: false }, ctx.fiber))
        } catch (error) {
          ctx.logger?.warn?.(`turn-resident: settings presentation registration failed: ${String(error)}`)
        }
      })
    } catch (error) {
      ctx.logger?.warn?.(`turn-resident: settings injection failed: ${String(error)}`)
    }
    try {
      ctx.inject(['systemPrompt'], (promptCtx) => {
        try {
          disposeMainPolicy = promptCtx.systemPrompt.section({
            name: MAIN_POLICY_SECTION,
            order: promptCtx.systemPrompt.getSectionOrder('PLAN_POLICY') + 10,
            replacement: '',
            retirement: 'The turn-resident main policy no longer applies.',
            text: (context) => {
              const session = context?.session ?? context?.agent?.session
              return rt.mainPolicyActiveForSession(session) ? MAIN_POLICY_PROMPT : ''
            },
          })
        } catch (error) {
          ctx.logger?.warn?.(`turn-resident: main policy section failed: ${String(error)}`)
        }
      })
    } catch (error) {
      ctx.logger?.warn?.(`turn-resident: systemPrompt injection failed: ${String(error)}`)
    }
  }

  function cleanup() {
    if (typeof disposeMainPolicy === 'function') {
      try { disposeMainPolicy() } catch { /* contained */ }
      disposeMainPolicy = null
    }
    if (subagentModule && typeof subagentModule.dispose === 'function') {
      try { subagentModule.dispose() } catch { /* contained */ }
      subagentModule = null
    }
    for (const state of [...byAgent.values()]) {
      rt.clearWaitTimers(state)
      rt.clearDrainTimer(state)
      try { state.agent.setStopHandler?.(null) } catch { /* contained */ }
      try { state.agent.setWakeGate?.(null) } catch { /* contained */ }
      if (typeof state.agent.disableTurnResidency === 'function') {
        try { state.agent.disableTurnResidency('unloaded') } catch { /* fail-open */ }
      }
      state.mode = 'off'
      state.pendingSubmission = null
      state.reportDraft = null
      try { rt.emitState({ ...state, phase: 'off', lastExit: 'unloaded' }) } catch { /* contained */ }
    }
    for (const off of offs.splice(0)) {
      try { off() } catch { /* contained */ }
    }
    for (const dispose of toolDisposers.splice(0)) {
      try { dispose() } catch { /* contained */ }
    }
    holdRegistry.clear()
    finishGuards.clear()
    byAgent.clear()
    bySession.clear()
  }

  ctx.provide('turnResident', service)
  ctx.effect(() => () => cleanup(), 'turnResident.cleanup()')
}
