/**
 * dsh-longer-turn Host core module: state (v0.2.0, DSH 0.4.0-rc.2).
 */
import { appendPluginRecord } from '@deepseek-ai/dsh-session-store'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { RECORD_TURN, RECORD_EVENT, RECORD_DEGRADED, RECORD_SETTING, RECORD_COMMAND, RECORD_WAIT, RECORD_STOP, RECORD_CHECKPOINT, RECORD_FINISH, DEFAULT_ENABLED, MAX_EMPTY_WAKES, DEFAULT_WAIT_RECHECK_MS, MAX_FINISH_REMINDERS, MAX_FINISH_REJECTIONS, DEFAULT_DRAIN_TIMEOUT_MS, MAX_WAIT_TIMEOUT_MS, readPositiveEnvNumber, readNonEmptyEnvString } from './constants.js'
import { MAIN_POLICY_SECTION, MAIN_POLICY_MARKER, MAIN_POLICY_PROMPT, DRAIN_PROMPT, USER_END_PROMPT, previewOf, summarizeSource, contentTextOf, isNaturalUserEndText, HUMAN_INPUT_KINDS, BUILTIN_ASYNC_WAKE_KINDS, SYNTHETIC_CONTEXT_KINDS, SYNTHETIC_CONTEXT_FORMS } from './prompts.js'
import { jsonSafe, uniqueStrings, sessionIdOf, durationOf, outerStatusOf, waitStatusFields, finalizeDelivered, sessionHeader, isMainSessionHeader, isMainSession, isDescendantAgent, collectPendingHolds } from './utils.js'
import { holdKeyOf, countPrefix, matchesHoldToken, resolveSources } from './holds.js'

export function createStateModule(rt) {
  function waitRecheckMs() {
    const env = readPositiveEnvNumber('LT_WAIT_RECHECK_MS', 'TR_WAIT_RECHECK_MS', (m) => rt.ctx.logger?.warn?.(m))
    if (env !== undefined) return env
    const cfg = Number(rt.config?.waitRecheckMs)
    if (Number.isFinite(cfg) && cfg > 0) return cfg
    return DEFAULT_WAIT_RECHECK_MS
  }

  function readConfigBoolean(field, fallback) {
    const raw = rt.config?.[field]
    if (typeof raw === 'boolean') return raw
    if (raw && typeof raw.get === 'function') {
      try {
        const value = raw.get()
        if (typeof value === 'boolean') return value
      } catch { /* fallback */ }
    }
    return fallback
  }

  function globalLongTurnEnabled() {
    return readConfigBoolean('globalLongTurnEnabled', true)
  }

  function subagentDecisionProtocolEnabled() {
    return readConfigBoolean('subagentDecisionProtocol', false)
  }

  function autoFinishWhenUndecidedEnabled() {
    return readConfigBoolean('autoFinishWhenUndecided', false)
  }

  function drainTimeoutMs() {
    const env = readPositiveEnvNumber('LT_DRAIN_TIMEOUT_MS', 'TR_DRAIN_TIMEOUT_MS', (m) => rt.ctx.logger?.warn?.(m))
    if (env !== undefined) return env
    const cfg = Number(rt.config?.drainTimeoutMs)
    if (Number.isFinite(cfg) && cfg > 0) return cfg
    return DEFAULT_DRAIN_TIMEOUT_MS
  }

  function checkpointRoot() {
    const explicit = readNonEmptyEnvString('LT_CHECKPOINT_DIR', 'TR_CHECKPOINT_DIR', (m) => rt.ctx.logger?.warn?.(m))
    if (explicit) return explicit
    const home = typeof process.env.DSH_HOME === 'string' && process.env.DSH_HOME.length > 0
      ? process.env.DSH_HOME
      : join(process.env.HOME ?? '.', '.dsh')
    return join(home, 'longer-turn', 'checkpoints')
  }

  function applyConfigChange(paths) {
    const globalChanged = !Array.isArray(paths) || paths.length === 0
      || paths.some(path => Array.isArray(path) && path[0] === 'globalLongTurnEnabled')
    const globalOn = globalLongTurnEnabled()
    for (const state of rt.byAgent.values()) {
      if (!state.mainSession) continue
      if (globalChanged && !globalOn) {
        if (state.mode === 'off' && state.phase === 'off' && state.lastExit === 'global-disabled') continue
        rt.clearWaitTimers(state)
        rt.clearDrainTimer(state)
        state.draining = false
        state.drainInstructionSent = false
        state.waitIntent = null
        state.activeWait = null
        state.pendingHolds = []
        rt.clearWaitFields(state)
        state.finishDetach = false
        state.finishOutcome = null
        state.finishDeclaredAt = null
        state.finishDetached = false
        state.finishReminderCount = 0
        state.finishRejectCount = 0
        state.pendingArmed = null
        rt.writeCheckpoint(state, 'global-disabled')
        state.turnAuto = false
        state.turnResident = false
        state.turnForced = false
        state.forcedTurn = null
        try { state.agent.disableTurnResidency?.('global-disabled') } catch { /* fail-open */ }
        state.mode = 'off'
        // Preserve state.turnOpen so toggling globalLongTurnEnabled OFF -> ON
        // mid-turn keeps tracking the live underlying turn accurately.
        setPhase(state, 'off', { lastExit: 'global-disabled', reason: 'global-disabled' })
      } else if (globalChanged && globalOn) {
        if (state.mode === 'off' && state.lastExit === 'global-disabled' && state.enabled !== false) {
          state.lastExit = null
          enterAutoState(state, 'auto-setting')
        } else if (state.enabled === false && state.lastExit === 'global-disabled') {
          state.lastExit = null
          emitState(state)
        }
      }
    }
    // Config values are visible in every state snapshot.
    for (const state of rt.byAgent.values()) emitState(state)
  }

  function emitState(state) {
    try {
      rt.ctx.emit('turn-resident/state', {
        sessionId: state.sessionId,
        enabled: state.enabled,
        phase: state.phase,
        mode: state.mode,
        turn: state.turn,
        ...(state.pendingHolds?.length ? { pendingHolds: [...state.pendingHolds] } : {}),
        ...(state.turnAuto === true ? { turnAuto: true } : {}),
        ...(state.turnForced === true ? { turnForced: true } : {}),
        ...(state.pendingArmed ? { pendingArm: { ...state.pendingArmed } } : {}),
        ...(state.reason ? { reason: state.reason } : {}),
        ...(state.lastExit ? { lastExit: state.lastExit } : {}),
        ...(state.parkedSince !== undefined ? { parkedSince: state.parkedSince } : {}),
        ...(state.turnStartedAt != null ? { turnStartedAt: state.turnStartedAt } : {}),
        ...(state.turnEndedAt != null ? { turnEndedAt: state.turnEndedAt } : {}),
        ...(state.turnEndReason != null ? { turnEndReason: state.turnEndReason } : {}),
        ...(durationOf(state) != null ? { durationMs: durationOf(state) } : {}),
        globalLongTurnEnabled: globalLongTurnEnabled(),
        subagentDecisionProtocol: subagentDecisionProtocolEnabled(),
        autoFinishWhenUndecided: autoFinishWhenUndecidedEnabled(),
        mainSession: state.mainSession === true,
        effectiveEnabled: effectiveEnabledOf(state),
        draining: state.draining === true,
        drainRequestedAt: state.drainRequestedAt ?? null,
        drainReason: state.drainReason ?? null,
        gracefulStopAvailable: rt.gracefulStopAvailableFor(state),
        drainOutcome: state.drainOutcome ?? null,
        stopRequested: state.stopRequested === true,
        compactionCount: state.compactionCount ?? 0,
        checkpointAvailable: state.checkpointLoaded != null,
        ...waitStatusFields(state),
      })
    } catch (error) {
      rt.ctx.logger?.warn?.(`turn-resident: state emit failed: ${String(error)}`)
    }
  }

  function appendRecordSafe(state, type, data) {
    return appendSessionRecordSafe(state.session, type, data, state)
  }

  function appendSessionRecordSafe(session, type, data, state = null) {
    try {
      const safeData = jsonSafe(data)
      return appendPluginRecord(session, type, safeData)
    } catch (error) {
      rt.ctx.logger?.warn?.(`turn-resident: record ${type} failed: ${String(error)}`)
      return undefined
    }
  }

  function readSetting(session) {
    const result = { enabled: DEFAULT_ENABLED, enabledSource: 'default', settingTime: null, settingSeq: null }
    if (!session || typeof session.snapshotEvents !== 'function') return result
    try {
      for (const event of session.snapshotEvents()) {
        if (event.type !== RECORD_SETTING || !event.data || typeof event.data.enabled !== 'boolean') continue
        result.enabled = event.data.enabled
        result.enabledSource = 'session'
        result.settingTime = typeof event.data.time === 'number' ? event.data.time : event.time
        result.settingSeq = event.seq
      }
    } catch (error) {
      rt.ctx.logger?.warn?.(`turn-resident: setting scan failed: ${String(error)}`)
    }
    return result
  }

  function setPhase(state, phase, fields = {}) {
    state.phase = phase
    Object.assign(state, fields)
    emitState(state)
  }

  function failOpen(state, lastExit, extra = {}) {
    rt.clearDrainTimer(state)
    state.draining = false
    if (typeof state.agent.disableTurnResidency === 'function') {
      try { state.agent.disableTurnResidency(lastExit) } catch { /* fail-open */ }
    }
    state.mode = 'off'
    state.pendingSubmission = null
    state.reportDraft = null
    state.finalizingLedger = null
    state.reportAttemptSteps = new Set()
    state.attempts = 0
    state.turnOpen = false
    state.openTurn = null
    state.openStep = null
    state.parkedSince = undefined
    state.pendingHolds = []
    rt.clearWaitTimers(state)
    state.waitIntent = null
    state.activeWait = null
    state.waiting = false
    state.waitMode = null
    state.waitReason = null
    state.boundSources = []
    state.awaitUser = false
    state.waitDeadline = null
    state.waitTimeoutMs = null
    state.waitDeclaredAt = null
    state.waitId = null
    state.emptyWakeCount = 0
    state.finishDetach = false
    state.finishOutcome = null
    state.finishDeclaredAt = null
    state.finishDetached = false
    state.finishReminderCount = 0
    state.finishRejectCount = 0
    state.postFinishToolCalls = false
    state.turnBaseline = null
    state.lastStep = null
    state.turnAuto = false
    state.turnResident = false
    state.turnPromoted = false
    state.turnForced = false
    state.forcedTurn = null
    setPhase(state, 'off', { lastExit, ...extra })
  }

  function attach(agent, source) {
    const session = agent.session
    const state = {
      agent,
      session,
      sessionId: session.id,
      mainSession: isMainSession(session),
      mode: 'off',
      phase: 'off',
      turn: null,
      openTurn: null,
      openStep: null,
      turnOpen: false,
      reason: null,
      lastExit: null,
      ledger: [],
      stepSources: new Map(),
      parkedSince: undefined,
      finalReport: null,
      attempts: 0,
      pendingSubmission: null,
      reportDraft: null,
      finalizingLedger: null,
      reportAttemptSteps: new Set(),
      delivered: new Map(),
      pendingDegraded: null,
      turnMarkerFor: null,
      enabled: DEFAULT_ENABLED,
      enabledSource: 'default',
      settingTime: null,
      settingSeq: null,
      turnStartedAt: null,
      turnEndedAt: null,
      turnEndReason: null,
      turnResident: false,
      turnAuto: false,
      turnForced: false,
      forcedTurn: null,
      pendingArmed: null,
      pendingForcedHint: null,
      forceCounter: 0,
      pendingHolds: [],
      turnBaseline: null,
      waitIntent: null,
      activeWait: null,
      waiting: false,
      waitMode: null,
      waitReason: null,
      boundSources: [],
      awaitUser: false,
      waitDeadline: null,
      waitTimeoutMs: null,
      waitDeclaredAt: null,
      waitId: null,
      recentWake: null,
      emptyWakeCount: 0,
      finishDetach: false,
      finishOutcome: null,
      finishDeclaredAt: null,
      finishDetached: false,
      finishReminderCount: 0,
      finishRejectCount: 0,
      decisionPrompted: false,
      postFinishToolCalls: false,
      draining: false,
      drainRequestedAt: null,
      drainReason: null,
      drainSource: null,
      drainOutcome: null,
      stopRequested: false,
      drainInstructionSent: false,
      drainTimer: null,
      drainFallbackSummary: null,
      drainFallbackReason: null,
      drainMessageId: null,
      stopCounter: 0,
      goalInfo: null,
      outputs: [],
      promptTurn: null,
      promptActive: false,
      turnSawInitialInput: false,
      turnPromoted: false,
      turnPromoteReason: null,
      checkpointLoaded: null,
      checkpointRecovery: null,
      checkpointDelivered: false,
      checkpointLastSeq: null,
      rounds: [],
      compactionCount: 0,
      lastDigestCompactionCount: 0,
      retiredHolds: new Set(),
      waitCounter: 0,
      waitTimer: null,
      recheckTimer: null,
      pendingLostWait: null,
      lastStep: null,
      deliveredSkipped: 0,
    }
    rt.byAgent.set(agent, state)
    rt.bySession.set(state.sessionId, state)
    state.checkpointLoaded = rt.loadCheckpointFile(state.sessionId)
    if (state.checkpointLoaded && (state.checkpointLoaded.turnOpen === true
      || state.checkpointLoaded.stop?.draining === true
      || state.checkpointLoaded.stop?.stopRequested === true
      || state.checkpointLoaded.stop?.drainOutcome === 'forced'
      || state.checkpointLoaded.stop?.drainOutcome === 'summarized')) {
      state.checkpointRecovery = state.checkpointLoaded
    }
    try {
      if (typeof agent.setStopHandler === 'function') {
        agent.setStopHandler((payload) => rt.stopDecisionForAgent(state, payload))
      }
      if (typeof agent.setWakeGate === 'function') {
        agent.setWakeGate((payload) => rt.shouldSuppressWake(state, payload))
      }
    } catch (error) {
      rt.ctx.logger?.warn?.(`turn-resident: stop handler registration failed: ${String(error)}`)
    }
    rt.resumeScan(state, source)

    if (state.mainSession && globalLongTurnEnabled() && state.enabled !== false && state.mode === 'off') {
      enterAutoState(state, 'auto')
    }
    return state
  }

  function effectiveEnabledOf(state) {
    if (!state || state.mainSession !== true) return false
    if (!globalLongTurnEnabled()) return false
    return state.enabled !== false
  }

  function mainLifecycleAllowed(state) {
    if (!state || state.mainSession !== true) return false
    if (!globalLongTurnEnabled()) return false
    return state.enabled !== false || isForcedTurn(state)
  }

  function enterAutoState(state, reason = 'auto') {
    if (!state.mainSession || !globalLongTurnEnabled()) return false
    if (state.enabled === false) return false
    state.mode = 'auto'
    state.reason = reason
    state.lastExit = null
    state.pendingHolds = []
    // Auto mode never parks unconditionally: clear any stale kernel arm and
    // decide at each agent/turn-stopping boundary from live pending holds.
    try { state.agent.disableTurnResidency?.('auto-evaluate') } catch { /* fail-open */ }
    if (state.turnOpen) {
      if (state.turnResident === true) setPhase(state, 'active', { reason })
      else setPhase(state, 'standby', { reason })
    } else {
      setPhase(state, 'standby', { reason })
    }
    return true
  }

  function isForcedTurn(state) {
    return state.turnForced === true && state.forcedTurn !== null && state.forcedTurn === state.turn
  }

  function isAutoLike(state) {
    if (!mainLifecycleAllowed(state)) return false
    return state.turnResident === true || isForcedTurn(state)
  }

  function isResidentTurn(state) {
    return mainLifecycleAllowed(state) && (state.turnResident === true || isForcedTurn(state))
  }

  function promoteTurn(state, reason, opts = {}) {
    if (!state || state.mainSession !== true || !globalLongTurnEnabled()) return false
    if (state.draining === true) return false
    if (!state.turnOpen || state.turn === null) return false
    if (state.enabled === false && !isForcedTurn(state) && opts.force !== true) return false
    if (state.turnResident === true) {
      state.turnAuto = true
      return false
    }
    state.turnResident = true
    state.turnAuto = true
    state.turnPromoted = true
    state.turnPromoteReason = reason
    state.reason = reason
    state.mode = state.enabled === false ? state.mode : 'auto'
    state.lastExit = null
    if (state.phase === 'standby' || state.phase === 'off' || state.phase === 'degraded') {
      setPhase(state, 'active', { reason })
    } else {
      emitState(state)
    }
    if (state.turnMarkerFor !== state.turn) {
      state.turnMarkerFor = state.turn
      const turnForRecord = state.turn
      const forcedForRecord = isForcedTurn(state)
      queueMicrotask(() => {
        try {
          appendRecordSafe(state, RECORD_TURN, {
            v: 1,
            turn: turnForRecord,
            resident: true,
            auto: true,
            ...(forcedForRecord ? { forced: true } : {}),
            reason,
            hostEpoch: `${process.pid}-${Date.now()}`,
            time: Date.now(),
          })
        } catch { /* contained */ }
      })
    }
    rt.ensureTurnBaseline(state)
    rt.writeCheckpoint(state, 'promotion')
    emitState(state)
    return true
  }

  function maybePromoteForHolds(state, source = 'hold') {
    if (!state || !state.turnOpen || state.turnResident === true || state.draining === true) return false
    if (!mainLifecycleAllowed(state)) return false
    let owned = []
    try {
      rt.ensureTurnBaseline(state)
      owned = rt.collectOwnedHolds(state)
    } catch { owned = [] }
    if (owned.length === 0) return false
    const summary = owned.slice(0, 4).join(',') + (owned.length > 4 ? `,+${owned.length - 4}` : '')
    return promoteTurn(state, `auto-hold:${summary}`, { force: state.enabled === false })
  }

  function resetTurnTracking(state) {
    state.ledger = []
    state.stepSources = new Map()
    state.finalReport = null
    state.finalizingLedger = null
    state.reportAttemptSteps = new Set()
    state.pendingSubmission = null
    state.reportDraft = null
    state.attempts = 0
    state.pendingHolds = []
    state.openStep = null
    rt.clearWaitTimers(state)
    state.waitIntent = null
    state.activeWait = null
    state.waiting = false
    state.waitMode = null
    state.waitReason = null
    state.boundSources = []
    state.awaitUser = false
    state.waitDeadline = null
    state.waitTimeoutMs = null
    state.waitDeclaredAt = null
    state.waitId = null
    state.recentWake = null
    state.emptyWakeCount = 0
    state.finishDetach = false
    state.finishOutcome = null
    state.finishDeclaredAt = null
    state.finishDetached = false
    state.finishReminderCount = 0
    state.finishRejectCount = 0
    state.postFinishToolCalls = false
    state.lastStep = null
    state.turnBaseline = null
  }

  function messageSource(event) {
    const data = event.data && typeof event.data === 'object' ? event.data : {}
    const message = data.message && typeof data.message === 'object' ? data.message : data
    const source = message?.source ?? data.source ?? null
    return { message, source, kind: typeof source?.kind === 'string' ? source.kind : undefined }
  }

  function armLongTurn(state, commandId) {
    if (state.pendingArmed) return { armed: false, already: true, ...state.pendingArmed }
    const armId = `arm-${process.pid}-${Date.now()}-${++state.forceCounter}`
    const record = jsonSafe({
      v: 1,
      kind: 'arm',
      phase: 'armed',
      armId,
      commandId: typeof commandId === 'string' ? commandId : undefined,
      source: 'command',
      time: Date.now(),
    })
    const seq = appendRecordSafe(state, RECORD_COMMAND, record)
    if (seq === undefined) return { armed: false, reason: 'persist-failed' }
    state.pendingArmed = { armId, commandId: record.commandId, time: record.time, seq }
    state.pendingForcedHint = { kind: 'arm', armId, turnAtHint: state.turn }
    emitState(state)
    return { armed: true, already: false, armId, seq }
  }

  function applyLongTurnForce(state, event, cause) {
    if (state.mainSession !== true || !globalLongTurnEnabled()) return false
    const { message, source, kind } = messageSource(event)
    let detail = null
    if (kind === 'user' && source?.turnResidentCommand === 'long-turn') {
      // v0.0.9: /long-turn <task> uses a normal user source (renders as a
      // normal user/steering bubble) plus this marker for forced-turn semantics.
      if (state.pendingArmed) state.pendingArmed = null
      detail = {
        cause: 'task',
        commandId: typeof source?.commandId === 'string' ? source.commandId : undefined,
        messageId: typeof message?.id === 'string' ? message.id : undefined,
      }
    } else if (kind === 'user' && state.pendingArmed) {
      const armed = state.pendingArmed
      state.pendingArmed = null
      detail = {
        cause: 'arm',
        armId: armed.armId,
        commandId: armed.commandId,
        messageId: typeof message?.id === 'string' ? message.id : undefined,
      }
    }
    if (detail === null) return false
    if (state.turn === null || typeof state.turn !== 'number' || !state.turnOpen) return false
    const turn = state.turn
    state.pendingForcedHint = null
    const already = isForcedTurn(state)
    state.forcedTurn = turn
    state.turnForced = true
    state.forceCounter += 1
    state.reason = cause === 'arm' || detail.cause === 'arm' ? 'long-turn-command-arm' : 'long-turn-command'
    // /long-turn always promotes this turn to resident (also on an OFF session:
    // the persistent switch stays untouched and the force expires at turn/end).
    promoteTurn(state, state.reason, { force: true })
    if (state.enabled === false && state.mode !== 'off') state.mode = 'off'
    const forceId = `force-${process.pid}-${Date.now()}-${state.forceCounter}`
    const applied = jsonSafe({
      v: 1,
      kind: 'force',
      phase: 'applied',
      forceId,
      turn,
      forced: true,
      source: 'command',
      ...(detail.armId ? { armId: detail.armId } : {}),
      ...(detail.commandId ? { commandId: detail.commandId } : {}),
      ...(detail.messageId ? { messageId: detail.messageId } : {}),
      time: Date.now(),
    })
    queueMicrotask(() => { appendRecordSafe(state, RECORD_COMMAND, applied) })
    emitState(state)
    return true
  }

  function enableAgent(agent, opts = {}) {
    const state = rt.byAgent.get(agent)
    if (!state) return false
    if (state.mainSession !== true) {
      state.mode = 'off'
      setPhase(state, 'off', { lastExit: 'not-main-session', reason: 'not-main-session' })
      return false
    }
    if (!globalLongTurnEnabled()) {
      state.mode = 'off'
      setPhase(state, 'off', { lastExit: 'global-disabled', reason: 'global-disabled' })
      return false
    }
    if (state.enabled === false) {
      state.mode = 'off'
      setPhase(state, 'off', { lastExit: 'disabled', reason: 'session-disabled' })
      return false
    }
    if (typeof agent.enableTurnResidency !== 'function') {
      state.mode = 'off'
      setPhase(state, 'off', { lastExit: 'kernel-patch-missing', reason: opts.reason ?? 'enable' })
      return false
    }
    state.reason = typeof opts.reason === 'string' ? opts.reason : 'enabled'
    state.lastExit = null
    state.pendingHolds = []
    if (state.mode === 'off' || state.phase === 'off' || state.phase === 'degraded') {
      enterAutoState(state, state.reason)
    } else {
      emitState(state)
    }
    return true
  }

  function armKernelResidency(state, opts = {}) {
    if (!(state.turnResident === true || isForcedTurn(state) || state.draining === true)) return
    if (typeof state.agent.enableTurnResidency === 'function') {
      try {
        state.agent.enableTurnResidency({ reason: state.reason ?? 'resident' })
      } catch (error) {
        rt.ctx.logger?.warn?.(`turn-resident: enableTurnResidency failed: ${String(error)}`)
      }
    }
  }

  function disableAgent(agent, reason = 'disabled') {
    const state = rt.byAgent.get(agent)
    if (!state) return false
    const lastExit = reason === 'cancelled' || reason === 'unloaded' || reason === 'disposed' || reason === 'error'
      ? reason
      : 'disabled'
    failOpen(state, lastExit, { reason })
    return true
  }

  function deliverEvent(target, event) {
    const state = typeof target === 'object' && target !== null && target.session
      ? rt.byAgent.get(target)
      : rt.bySession.get(typeof target === 'string' ? target : target?.id)
    if (!state) return { delivered: false, duplicate: false, reason: 'unknown-session' }
    if (state.draining === true) {
      return { delivered: false, duplicate: false, reason: 'draining' }
    }
    if (event && event.source && rt.shouldSuppressWake(state, { message: { source: event.source, content: event.content ?? [{ type: 'text', text: event.text ?? '' }] } })) {
      return { delivered: false, duplicate: false, reason: 'retired-hold' }
    }
    if (state.enabled === false) {
      state.deliveredSkipped = (state.deliveredSkipped ?? 0) + 1
      return { delivered: false, duplicate: false, skipped: true, reason: 'session-disabled' }
    }
    if (!event || typeof event.id !== 'string' || event.id.length === 0) {
      return { delivered: false, duplicate: false, reason: 'missing-event-id' }
    }
    const dedupeKey = typeof event.dedupeKey === 'string' && event.dedupeKey.length > 0 ? event.dedupeKey : event.id
    if (state.delivered.has(dedupeKey)) {
      const existing = state.delivered.get(dedupeKey)
      return { delivered: false, duplicate: true, messageId: existing.messageId, turn: state.turn }
    }
    const content = Array.isArray(event.content) && event.content.length > 0
      ? event.content
      : [{ type: 'text', text: typeof event.text === 'string' ? event.text : '' }]
    const message = createUserMessage({ content, source: event.source })
    const mode = event.target ?? 'steer'
    const record = {
      v: 1,
      eventId: dedupeKey,
      messageId: message.id,
      sourceKind: event.source?.kind ?? 'unknown',
      target: mode,
      turn: state.turn ?? 0,
      time: Date.now(),
    }
    // Route first: a failed injection must not burn the dedupe key or write a
    // receipt, so an at-least-once sender can retry the same stable id.
    try {
      if (mode === 'queue') state.agent.followup(message)
      else if (mode === 'inject') state.agent.inject(message)
      else state.agent.steer(message)
    } catch (error) {
      return { delivered: false, duplicate: false, reason: `route-failed: ${String(error)}` }
    }
    // Route succeeded. Commit the in-memory dedupe entry before attempting the
    // receipt write: a receipt persistence failure must never cause a second
    // injection for this already-delivered id.
    const persisted = finalizeDelivered(state, dedupeKey, record, () => appendRecordSafe(state, RECORD_EVENT, record) !== undefined)
    if (!persisted) rt.ctx.logger?.warn?.('turn-resident: event receipt not persisted; in-memory dedupe retained')
    try { rt.ctx.emit('turn-resident/event', { sessionId: state.sessionId, ...record, duplicate: false }) } catch { /* contained */ }
    return { delivered: true, duplicate: false, messageId: message.id, turn: state.turn }
  }

  function statusOf(sessionId) {
    const state = rt.bySession.get(sessionId)
    if (!state) {
      const session = rt.ctx.sessions?.get?.(sessionId)
      const setting = readSetting(session)
      const mainSession = isMainSession(session)
      const globalOn = globalLongTurnEnabled()
      return jsonSafe({
        sessionId,
        enabled: setting.enabled,
        enabledSource: setting.enabledSource,
        mode: mainSession && globalOn && setting.enabled ? 'auto' : 'off',
        phase: 'off',
        turn: null,
        pendingHolds: [],
        globalLongTurnEnabled: globalOn,
        subagentDecisionProtocol: subagentDecisionProtocolEnabled(),
        autoFinishWhenUndecided: autoFinishWhenUndecidedEnabled(),
        mainSession,
        effectiveEnabled: mainSession && globalOn && setting.enabled,
        draining: false,
        drainRequestedAt: null,
        drainReason: null,
        gracefulStopAvailable: false,
        drainOutcome: null,
        stopRequested: false,
        drainSummary: null,
        finishOutcome: null,
        finishDeclaredAt: null,
        finishReminderCount: 0,
        finishDetach: false,
        ...waitStatusFields({}),
        ledger: [],
      })
    }
    const durationMs = durationOf(state)
    const outerStatus = outerStatusOf(state)
    return jsonSafe({
      sessionId,
      enabled: state.enabled,
      enabledSource: state.enabledSource ?? 'default',
      globalLongTurnEnabled: globalLongTurnEnabled(),
      subagentDecisionProtocol: subagentDecisionProtocolEnabled(),
      autoFinishWhenUndecided: autoFinishWhenUndecidedEnabled(),
      mainSession: state.mainSession === true,
      effectiveEnabled: effectiveEnabledOf(state),
      mode: state.mode,
      phase: state.phase,
      turn: state.turn,
      pendingHolds: [...(state.pendingHolds ?? [])],
      ...(state.turnAuto === true ? { turnAuto: true } : {}),
      ...(state.turnForced === true ? { turnForced: true } : {}),
      ...(state.pendingArmed ? { pendingArm: { ...state.pendingArmed } } : {}),
      ...(state.reason != null ? { reason: state.reason } : {}),
      ...(state.lastExit != null ? { lastExit: state.lastExit } : {}),
      ...(state.parkedSince !== undefined ? { parkedSince: state.parkedSince } : {}),
      ...(state.turnStartedAt != null ? { turnStartedAt: state.turnStartedAt } : {}),
      ...(state.turnEndedAt != null ? { turnEndedAt: state.turnEndedAt } : {}),
      ...(state.turnEndReason != null ? { turnEndReason: state.turnEndReason } : {}),
      draining: state.draining === true,
      drainRequestedAt: state.drainRequestedAt ?? null,
      drainReason: state.drainReason ?? null,
      gracefulStopAvailable: rt.gracefulStopAvailableFor(state),
      drainOutcome: state.drainOutcome ?? null,
      stopRequested: state.stopRequested === true,
      drainSummary: state.drainFallbackSummary ?? null,
      finishOutcome: state.finishOutcome ?? null,
      finishDeclaredAt: state.finishDeclaredAt ?? null,
      finishReminderCount: state.finishReminderCount ?? 0,
      finishDetach: state.finishDetach === true,
      compactionCount: state.compactionCount ?? 0,
      ...(durationMs != null ? { durationMs } : {}),
      ...(outerStatus != null ? { outerStatus } : {}),
      ledger: rt.currentLedger(state),
      ...(state.finalReport ? { finalReport: { ...state.finalReport } } : {}),
      ...(state.lastAgentError ? { lastAgentError: { ...state.lastAgentError } } : {}),
      ...waitStatusFields(state),
    })
  }

  function applySettingRecord(state, event) {
    const enabled = event.data?.enabled === true
    state.enabled = enabled
    state.enabledSource = 'session'
    state.settingTime = typeof event.data?.time === 'number' ? event.data.time : event.time
    state.settingSeq = event.seq
    if (!enabled) {
      // Session toggle changes take effect at the next turn boundary so the
      // current turn's frozen prompt/tool schema stays static.
      if (state.turnOpen) { emitState(state); return }
      state.mode = 'off'
      state.pendingHolds = []
      try { state.agent.disableTurnResidency?.('session-disabled') } catch { /* fail-open */ }
      setPhase(state, 'off', { lastExit: 'disabled', reason: 'session-disabled' })
      return
    }
    if (state.mainSession !== true) {
      state.mode = 'off'
      setPhase(state, 'off', { lastExit: 'not-main-session', reason: 'not-main-session' })
      return
    }
    if (!globalLongTurnEnabled()) {
      state.mode = 'off'
      setPhase(state, 'off', { lastExit: 'global-disabled', reason: 'global-disabled' })
      return
    }
    // ON selects auto long-turn mode: each stop boundary decides from holds;
    // it never parks unconditionally and never requires a model tool call.
    if (!state.turnOpen && (state.mode === 'off' || state.phase === 'off' || state.phase === 'standby' || state.mode === 'degraded')) {
      enterAutoState(state, 'auto-setting')
    } else {
      emitState(state)
    }
  }

  function setEnabledInternal(agentOrSessionId, enabled, opts = {}) {
    const sid = sessionIdOf(agentOrSessionId)
    let state = sid ? rt.bySession.get(sid) : null
    if (!state && agentOrSessionId && typeof agentOrSessionId === 'object') {
      const agent = agentOrSessionId.agent ?? agentOrSessionId
      state = rt.byAgent.get(agent) ?? null
    }
    if (!state && sid) {
      const liveAgent = rt.ctx.agents?.get?.(sid)
      if (liveAgent && !rt.byAgent.has(liveAgent)) {
        attach(liveAgent, 'manual')
        state = rt.bySession.get(sid) ?? null
      }
    }
    const sessionId = state?.sessionId ?? sid ?? ''
    if (typeof enabled !== 'boolean') {
      const current = state?.enabled ?? readSetting(rt.ctx.sessions?.get?.(sessionId)).enabled
      return jsonSafe({ ok: false, sessionId, enabled: current, reason: 'invalid-enabled' })
    }
    const session = state?.session ?? (sessionId ? rt.ctx.sessions?.get?.(sessionId) : undefined)
    if (!session) {
      return jsonSafe({ ok: false, sessionId, enabled: DEFAULT_ENABLED, reason: 'session-not-live' })
    }
    const mainSession = state ? state.mainSession === true : isMainSession(session)
    if (enabled === true) {
      if (!mainSession) {
        return jsonSafe({ ok: false, sessionId, enabled: state?.enabled ?? DEFAULT_ENABLED, reason: 'not-main-session', ...statusOf(sessionId) })
      }
      if (!globalLongTurnEnabled()) {
        return jsonSafe({ ok: false, sessionId, enabled: state?.enabled ?? DEFAULT_ENABLED, reason: 'global-disabled', ...statusOf(sessionId) })
      }
    }
    const current = state ? state.enabled : readSetting(session).enabled
    if (current === enabled) {
      return jsonSafe({ ok: true, sessionId, enabled, changed: false, ...statusOf(sessionId) })
    }
    const record = jsonSafe({
      v: 1,
      enabled,
      time: Date.now(),
      source: typeof opts.source === 'string' ? opts.source : 'ui',
    })
    let seq
    try {
      seq = appendPluginRecord(session, RECORD_SETTING, record)
    } catch (error) {
      rt.ctx.logger?.warn?.(`turn-resident: setting append failed: ${String(error)}`)
      return jsonSafe({ ok: false, sessionId, enabled: current, reason: 'persist-failed', detail: String(error) })
    }
    // A tracked state normally receives the record synchronously through
    // session/event; apply defensively if the event hook did not observe it.
    if (state && state.enabled !== enabled) {
      applySettingRecord(state, { type: RECORD_SETTING, seq, time: Date.now(), data: record })
    }
    return jsonSafe({ ok: true, sessionId, enabled, changed: true, seq, ...statusOf(sessionId) })
  }

  function listDelivered(sessionId) {
    const state = rt.bySession.get(sessionId)
    if (!state) return []
    return [...state.delivered.values()].map(record => ({ ...record }))
  }

  function hasQueuedInput(state) {
    try {
      const inbox = state?.agent?.inbox
      return (inbox?.nextStep?.length ?? 0) > 0 || (inbox?.nextTurn?.length ?? 0) > 0
    } catch {
      return false
    }
  }

  return { waitRecheckMs, readConfigBoolean, globalLongTurnEnabled, subagentDecisionProtocolEnabled, autoFinishWhenUndecidedEnabled, drainTimeoutMs, checkpointRoot, applyConfigChange, emitState, appendRecordSafe, appendSessionRecordSafe, readSetting, setPhase, failOpen, attach, effectiveEnabledOf, mainLifecycleAllowed, enterAutoState, isForcedTurn, isAutoLike, isResidentTurn, promoteTurn, maybePromoteForHolds, resetTurnTracking, messageSource, armLongTurn, applyLongTurnForce, enableAgent, armKernelResidency, disableAgent, deliverEvent, statusOf, applySettingRecord, setEnabledInternal, listDelivered, hasQueuedInput }
}
