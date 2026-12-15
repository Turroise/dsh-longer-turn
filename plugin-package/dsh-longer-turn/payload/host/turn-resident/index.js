/**
 * dsh-longer-turn Host core (DSH 0.3.0-rc.2).
 *
 * Pairs with the minimal agent-loop park patch in payload/kernel. Keeps one
 * turn open across event-driven waits, records durable plugin:turn-resident/*
 * receipts, and runs the explicit finish -> final report protocol.
 *
 * Part of the dsh-longer-turn bundle package.
 */
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { appendPluginRecord } from '@deepseek-ai/dsh-session-store'
import { defineTool } from '@deepseek-ai/dsh-tools'

export const name = 'dsh-turn-resident'
export const inject = ['agents', 'tools', 'sessions']

const RECORD_TURN = 'plugin:turn-resident/turn'
const RECORD_REPORT = 'plugin:turn-resident/final-report'
const RECORD_EVENT = 'plugin:turn-resident/event'
const RECORD_DEGRADED = 'plugin:turn-resident/degraded'

function previewOf(content) {
  const texts = []
  for (const block of content ?? []) {
    if (block && block.type === 'text' && typeof block.text === 'string') texts.push(block.text)
  }
  const joined = texts.join(' ').replace(/\s+/g, ' ').trim()
  return joined.length > 160 ? `${joined.slice(0, 157)}...` : joined
}

function summarizeSource(source) {
  if (!source || typeof source !== 'object') return undefined
  const kind = typeof source.kind === 'string' ? source.kind : 'unknown'
  if (typeof source.summary === 'string' && source.summary.length > 0) return source.summary
  if (Array.isArray(source.watchIds)) return `${kind}:${source.watchIds.join(',')}`
  if (typeof source.senderSessionId === 'string') return `${kind}:${source.senderSessionId}`
  if (typeof source.watchId === 'string') return `${kind}:${source.watchId}`
  return kind
}

/**
 * Commit a successfully routed delivery: remember it in memory first, then try
 * to persist the receipt. Receipt persistence is best-effort; once the route
 * succeeded the id stays deduped even when persistence fails.
 * Exported for focused regression tests.
 * @param state - tracked session state with a `delivered` Map.
 * @param dedupeKey - stable event id / dedupe key.
 * @param record - delivery receipt record.
 * @param appendReceipt - receipt writer; returning false or throwing means not persisted.
 * @returns whether the receipt was persisted.
 */
export function finalizeDelivered(state, dedupeKey, record, appendReceipt) {
  state.delivered.set(dedupeKey, record)
  try {
    if (typeof appendReceipt === 'function') {
      const outcome = appendReceipt()
      if (outcome === false) return false
    }
    return true
  } catch {
    return false
  }
}

/**
 * Install the Host core into a Cordis context.
 * @param ctx - Cordis context with agents/tools/sessions services.
 * @param config - optional { maxReportAttempts?: number, autoEnable?: boolean }
 */
export function apply(ctx, config = {}) {
  const maxReportAttempts = Number.isInteger(config?.maxReportAttempts) && config.maxReportAttempts > 0
    ? config.maxReportAttempts
    : 5
  const autoEnable = config?.autoEnable === true

  /** @type {Map<object, any>} */
  const byAgent = new Map()
  /** @type {Map<string, any>} */
  const bySession = new Map()
  /** @type {Array<() => void>} */
  const offs = []

  function emitState(state) {
    try {
      ctx.emit('turn-resident/state', {
        sessionId: state.sessionId,
        phase: state.phase,
        mode: state.mode,
        turn: state.turn,
        ...(state.reason ? { reason: state.reason } : {}),
        ...(state.lastExit ? { lastExit: state.lastExit } : {}),
        ...(state.parkedSince !== undefined ? { parkedSince: state.parkedSince } : {}),
      })
    } catch (error) {
      ctx.logger?.warn?.(`turn-resident: state emit failed: ${String(error)}`)
    }
  }

  /**
   * Produce a strictly JSON-serializable copy: omit undefined object fields,
   * normalize undefined array slots to null. Plugin records reject undefined
   * values (dsh-session-store snapshotJsonValue), so every appendPluginRecord
   * payload passes through this boundary even if a caller leaves a key unset.
   */
  function jsonSafe(value) {
    if (Array.isArray(value)) {
      return value.map((item) => {
        const safe = jsonSafe(item)
        return safe === undefined ? null : safe
      })
    }
    if (value !== null && typeof value === 'object') {
      const out = {}
      for (const [key, item] of Object.entries(value)) {
        if (item === undefined) continue
        const safe = jsonSafe(item)
        if (safe !== undefined) out[key] = safe
      }
      return out
    }
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) return null
      return Object.is(value, -0) ? 0 : value
    }
    if (typeof value === 'bigint') return value.toString()
    if (typeof value === 'function' || typeof value === 'symbol') return undefined
    return value
  }

  function appendRecordSafe(state, type, data) {
    try {
      const safeData = jsonSafe(data)
      return appendPluginRecord(state.session, type, safeData)
    } catch (error) {
      ctx.logger?.warn?.(`turn-resident: record ${type} failed: ${String(error)}`)
      return undefined
    }
  }

  function setPhase(state, phase, fields = {}) {
    state.phase = phase
    Object.assign(state, fields)
    emitState(state)
  }

  function failOpen(state, lastExit, extra = {}) {
    if (typeof state.agent.disableTurnResidency === 'function') {
      try { state.agent.disableTurnResidency(lastExit) } catch { /* fail-open */ }
    }
    state.mode = 'off'
    state.pendingSubmission = null
    state.reportDraft = null
    state.turnOpen = false
    setPhase(state, 'off', { lastExit, ...extra })
  }

  function resumeScan(state, source) {
    const session = state.session
    const agent = state.agent
    try {
      const events = session.snapshotEvents()
      let lastResidentTurn = null
      const reportByTurn = new Map()
      const endByTurn = new Map()
      for (const event of events) {
        if (event.type === RECORD_EVENT && event.data && typeof event.data.eventId === 'string') {
          state.delivered.set(event.data.eventId, event.data)
        } else if (event.type === RECORD_TURN && event.data && typeof event.data.turn === 'number') {
          if (event.data.resident === true) lastResidentTurn = event.data.turn
        } else if (event.type === RECORD_REPORT && event.data && typeof event.data.turn === 'number') {
          reportByTurn.set(event.data.turn, event.data)
        } else if (event.type === 'turn/end' && event.data && typeof event.data.turn === 'number') {
          endByTurn.set(event.data.turn, event.data.reason)
        }
      }
      if (source === 'resume' && lastResidentTurn !== null) {
        const ended = endByTurn.get(lastResidentTurn)
        const report = reportByTurn.get(lastResidentTurn)
        const lost = ended === undefined || ended?.kind === 'interrupted'
        if (lost && report?.status !== 'qualified') {
          state.mode = 'resident'
          state.reason = 'resumed-after-restart'
          state.pendingDegraded = { lostTurn: lastResidentTurn, reason: 'host-restart-new-turn' }
          if (typeof agent.enableTurnResidency === 'function') {
            agent.enableTurnResidency({ reason: 'resumed-after-restart' })
          }
          const degraded = {
            v: 1,
            lostTurn: lastResidentTurn,
            reason: 'host-restart-new-turn',
            time: Date.now(),
          }
          appendRecordSafe(state, RECORD_DEGRADED, degraded)
          setPhase(state, 'degraded', { turn: lastResidentTurn })
          try { ctx.emit('turn-resident/degraded', { sessionId: state.sessionId, ...degraded }) } catch { /* contained */ }
          return true
        }
      }
    } catch (error) {
      ctx.logger?.warn?.(`turn-resident: resume scan failed: ${String(error)}`)
    }
    return false
  }

  function revokeQualifiedReport(state, terminalReason) {
    const previous = state.finalReport
    if (!previous || previous.status !== 'qualified' || previous.turn !== state.turn) return null
    if (previous.invalidated === true) return previous
    const record = jsonSafe({
      v: 1,
      turn: previous.turn,
      status: 'cancelled',
      invalidated: true,
      attempt: previous.attempt,
      reportStep: previous.reportStep ?? null,
      reportSeq: null,
      reportMessageId: null,
      supersedesReportSeq: previous.reportSeq ?? null,
      supersedesReportMessageId: previous.reportMessageId ?? null,
      terminalReason,
      missingSteps: [],
      coveredSteps: previous.coveredSteps ?? [],
      unresolved: previous.unresolved ?? [],
      ledger: previous.ledger ?? [],
      time: Date.now(),
    })
    state.finalReport = record
    state.lastRevokedReport = {
      turn: record.turn,
      supersedesReportSeq: record.supersedesReportSeq,
      terminalReason,
      at: record.time,
    }
    try { ctx.emit('turn-resident/final-report', { sessionId: state.sessionId, ...record }) } catch { /* contained */ }
    // turn/end observers run inside the session append publication boundary;
    // defer the durable plugin record append until that boundary closes.
    queueMicrotask(() => {
      try { appendRecordSafe(state, RECORD_REPORT, record) } catch { /* contained */ }
    })
    return record
  }

  function attach(agent, source) {
    const session = agent.session
    const state = {
      agent,
      session,
      sessionId: session.id,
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
    }
    byAgent.set(agent, state)
    bySession.set(state.sessionId, state)
    resumeScan(state, source)

    if (autoEnable) {
      enableAgent(agent, { reason: 'auto-enable' })
    }
    return state
  }

  function enableAgent(agent, opts = {}) {
    const state = byAgent.get(agent)
    if (!state) return false
    if (typeof agent.enableTurnResidency !== 'function') {
      state.mode = 'off'
      setPhase(state, 'off', { lastExit: 'kernel-patch-missing', reason: opts.reason ?? 'enable' })
      return false
    }
    state.mode = 'resident'
    state.reason = typeof opts.reason === 'string' ? opts.reason : 'enabled'
    state.lastExit = null
    agent.enableTurnResidency({ reason: state.reason })
    if (state.phase === 'off' || state.phase === 'degraded') {
      setPhase(state, state.turnOpen ? 'active' : 'armed')
    } else {
      emitState(state)
    }
    // Enabling while a turn is already open: mark this turn resident for UI
    // replay just like a turn that opened in resident mode.
    if (state.turnOpen && state.turnMarkerFor !== state.turn && state.turn !== null) {
      const turn = state.turn
      state.turnMarkerFor = turn
      if (state.session) {
        appendRecordSafe(state, RECORD_TURN, {
          v: 1,
          turn,
          resident: true,
          reason: state.reason ?? 'resident',
          hostEpoch: `${process.pid}-${Date.now()}`,
          time: Date.now(),
        })
      }
    }
    return true
  }

  function armKernelResidency(state) {
    if (state.mode !== 'resident') return
    if (typeof state.agent.enableTurnResidency === 'function') {
      try {
        state.agent.enableTurnResidency({ reason: state.reason ?? 'resident' })
      } catch (error) {
        ctx.logger?.warn?.(`turn-resident: enableTurnResidency failed: ${String(error)}`)
      }
    }
  }

  function disableAgent(agent, reason = 'disabled') {
    const state = byAgent.get(agent)
    if (!state) return false
    const lastExit = reason === 'cancelled' || reason === 'unloaded' || reason === 'disposed' || reason === 'error'
      ? reason
      : 'disabled'
    failOpen(state, lastExit, { reason })
    return true
  }

  function currentLedger(state) {
    return state.ledger.map(entry => jsonSafe(entry))
  }

  // F9: the final-report ledger is recomputed on every validation/revision
  // from all response steps that produced content in this turn, excluding
  // steps that were final-report attempts themselves (they called
  // turn_resident_report_submit). Non-report responses during finalizing
  // (e.g. a genui fence-repair correction ack) are included.
  function computeReportLedger(state) {
    return state.ledger
      .filter(entry => !state.reportAttemptSteps.has(entry.step))
      .map(entry => jsonSafe(entry))
  }

  function ledgerInstruction(ledger) {
    const steps = ledger.map(entry => entry.step)
    const lines = ledger.map(entry =>
      `- step ${entry.step} (assistant seq ${entry.assistantSeq}, source=${entry.sourceKind ?? 'none'}): ${entry.textPreview ? JSON.stringify(entry.textPreview) : '(tool/reasoning only)'}`)
    return {
      steps,
      text: [
        '[turn-resident final report] The task finish was explicitly requested. Write ONE visible assistant response (TextBlock, not only reasoning) as the final report that summarizes the whole turn, including the result of every step below, and list unresolved items.',
        `You MUST cover every response step in this turn's output ledger: ${steps.length > 0 ? steps.join(', ') : '(none)'}.`,
        `In the SAME assistant response, after the visible report text, call the tool turn_resident_report_submit with {"coveredSteps": [${steps.join(', ')}], "unresolved": [...]}. The report is qualified only when coveredSteps includes every ledger step.`,
        'Ledger:',
        ...(lines.length > 0 ? lines : ['- (no prior response steps produced content)']),
        `LEDGER_JSON: ${JSON.stringify(ledger)}`,
      ].join('\n'),
    }
  }

  function finishAgent(agent, opts = {}) {
    const state = byAgent.get(agent)
    if (!state) return { accepted: false, turn: null, reason: 'unknown-agent' }
    if (state.mode !== 'resident') return { accepted: false, turn: state.turn, reason: 'not-resident' }
    if (state.phase === 'finalizing') return { accepted: false, turn: state.turn, reason: 'already-finalizing' }
    if (state.phase === 'off' || state.phase === 'degraded') return { accepted: false, turn: state.turn, reason: 'not-active' }
    const ledger = currentLedger(state)
    state.finalizingLedger = ledger
    state.attempts = 0
    state.pendingSubmission = null
    state.reportDraft = null
    state.reason = typeof opts.reason === 'string' ? opts.reason : 'explicit-finish'
    // Keep residency armed during finalizing: a rejected/leftover boundary can
    // continue in the same turn (including promoting queued next-turn input);
    // a qualified report calls sealTurn() to close the turn unconditionally.
    armKernelResidency(state)
    setPhase(state, 'finalizing')
    const instruction = ledgerInstruction(ledger)
    const message = createUserMessage({
      content: [{ type: 'text', text: instruction.text }],
      source: { kind: 'turn-resident-final-report', form: 'notice', turn: state.turn },
    })
    try {
      agent.steer(message)
    } catch (error) {
      failOpen(state, 'error', { reason: `final-report-inject-failed: ${String(error)}` })
      return { accepted: false, turn: state.turn, reason: 'inject-failed' }
    }
    return { accepted: true, turn: state.turn, ledgerSteps: instruction.steps, messageId: message.id }
  }

  function submitReport(agent, args) {
    const state = byAgent.get(agent)
    if (!state) return { recorded: false, reason: 'unknown-agent' }
    if (state.phase !== 'finalizing') return { recorded: false, reason: 'not-finalizing' }
    const coveredSteps = Array.isArray(args?.coveredSteps)
      ? [...new Set(args.coveredSteps.filter(value => Number.isInteger(value)))]
      : []
    const unresolved = Array.isArray(args?.unresolved)
      ? args.unresolved.filter(value => typeof value === 'string')
      : []
    state.reportAttemptSteps.add(state.openStep)
    const ledgerSteps = computeReportLedger(state).map(entry => entry.step)
    const missingSteps = ledgerSteps.filter(step => !coveredSteps.includes(step))
    state.pendingSubmission = {
      turn: state.turn,
      step: state.openStep,
      coveredSteps,
      unresolved,
      missingSteps,
    }
    return {
      recorded: true,
      turn: state.turn,
      step: state.openStep,
      coveredSteps,
      missingSteps,
      hint: missingSteps.length === 0
        ? 'Coverage recorded; it will be qualified at the stop boundary if the report has visible text.'
        : `Missing ledger steps: ${missingSteps.join(', ')}. Add them in a revision step.`,
    }
  }

  function validateFinalReport(agent, signal) {
    const state = byAgent.get(agent)
    if (!state || state.phase !== 'finalizing') return
    // A cancelled/aborted turn must never be recorded as qualified or rejected.
    if (signal?.aborted === true) return
    // Recompute before every validation/revision: every non-report-attempt
    // response step that produced output in this turn is in the ledger,
    // including finalizing-period correction steps.
    const ledger = computeReportLedger(state)
    const ledgerSteps = ledger.map(entry => entry.step)
    const draft = state.reportDraft
    const submission = state.pendingSubmission
    const coveredSteps = submission?.coveredSteps ?? []
    const missingSteps = ledgerSteps.filter(step => !coveredSteps.includes(step))
    const visible = draft?.hasVisibleText === true
    const sameStep = submission != null && draft != null && submission.step === draft.step
    // A qualified final report must be the true terminal: no non-Host input
    // (e.g. a dsh-genui fence-repair steer, human steer, watcher/sentinel event)
    // may remain in next-step/next-turn at this boundary. Host-owned notice
    // messages (final-report instruction / revision) are excluded.
    const hostNoticeKinds = new Set(['turn-resident-final-report', 'turn-resident-report-revision'])
    const externalNextStep = (agent.inbox?.nextStep ?? []).filter(message => !hostNoticeKinds.has(message?.source?.kind))
    const externalNextTurn = (agent.inbox?.nextTurn ?? []).filter(message => !hostNoticeKinds.has(message?.source?.kind))
    const leftoverInput = externalNextStep.length > 0 || externalNextTurn.length > 0
    const leftover = [...externalNextStep, ...externalNextTurn]
    const leftoverSourceKinds = [...new Set(leftover.map(message => message?.source?.kind ?? 'unknown'))]
    const qualified = visible && sameStep && missingSteps.length === 0 && !leftoverInput
    state.attempts += 1
    if (qualified) {
      const record = jsonSafe({
        v: 1,
        turn: state.turn,
        status: 'qualified',
        attempt: state.attempts,
        reportStep: draft.step,
        reportSeq: draft.seq,
        reportMessageId: draft.messageId,
        missingSteps: [],
        coveredSteps,
        unresolved: submission.unresolved ?? [],
        ledger: ledger.map(entry => jsonSafe(entry)),
        time: Date.now(),
      })
      appendRecordSafe(state, RECORD_REPORT, record)
      state.finalReport = record
      state.pendingSubmission = null
      state.reportDraft = null
      try { ctx.emit('turn-resident/final-report', { sessionId: state.sessionId, ...record }) } catch { /* contained */ }
      setPhase(state, 'completed')
      // Hard terminal boundary: once qualified, the kernel must close this turn
      // even if a turn-stopping listener steered or new input arrived; pending
      // input is deferred to the next turn.
      if (typeof agent.sealTurn === 'function') {
        try { agent.sealTurn('qualified-final-report') } catch (error) {
          ctx.logger?.warn?.(`turn-resident: sealTurn failed: ${String(error)}`)
        }
      }
      return
    }
    const rejected = jsonSafe({
      v: 1,
      turn: state.turn,
      status: 'rejected',
      attempt: state.attempts,
      reportStep: draft?.step ?? null,
      reportSeq: null,
      reportMessageId: null,
      missingSteps,
      coveredSteps,
      unresolved: submission?.unresolved ?? [],
      ledger: ledger.map(entry => jsonSafe(entry)),
      ...(leftoverInput ? {
        reason: 'leftover-input',
        leftoverCount: leftover.length,
        leftoverSourceKinds,
      } : {}),
      time: Date.now(),
    })
    appendRecordSafe(state, RECORD_REPORT, rejected)
    try { ctx.emit('turn-resident/final-report', { sessionId: state.sessionId, ...rejected }) } catch { /* contained */ }
    state.pendingSubmission = null
    state.reportDraft = null
    if (leftoverInput) {
      // Let the pending non-Host input (e.g. genui fence repair) run in this
      // same turn first. At the next stop boundary this validator runs again
      // and either accepts a clean report or steers a fresh final-report
      // revision; we never qualify while leftover input exists.
      return
    }
    if (state.attempts >= maxReportAttempts) {
      failOpen(state, 'error', { reason: `final-report-not-qualified:${state.attempts}` })
      return
    }
    const reasons = []
    if (!visible) reasons.push('the final report response has no visible text (TextBlock)')
    if (!submission) reasons.push('turn_resident_report_submit was not called in the final report step')
    else if (!sameStep) reasons.push('turn_resident_report_submit was not called in the same step as the visible report')
    if (missingSteps.length > 0) reasons.push(`coveredSteps is missing ledger steps: ${missingSteps.join(', ')}`)
    const instruction = ledgerInstruction(ledger)
    const message = createUserMessage({
      content: [{
        type: 'text',
        text: [
          `[turn-resident report rejected, attempt ${state.attempts}/${maxReportAttempts}] ${reasons.join('; ')}.`,
          'Revise the final report in this same turn: write the complete visible final report and call turn_resident_report_submit in the same step.',
          instruction.text.slice(instruction.text.indexOf('Ledger:')),
        ].join('\n'),
      }],
      source: { kind: 'turn-resident-report-revision', form: 'notice', missingSteps, attempt: state.attempts },
    })
    try {
      agent.steer(message)
    } catch (error) {
      failOpen(state, 'error', { reason: `revision-inject-failed: ${String(error)}` })
    }
  }

  function deliverEvent(target, event) {
    const state = typeof target === 'object' && target !== null && target.session
      ? byAgent.get(target)
      : bySession.get(typeof target === 'string' ? target : target?.id)
    if (!state) return { delivered: false, duplicate: false, reason: 'unknown-session' }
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
    if (!persisted) ctx.logger?.warn?.('turn-resident: event receipt not persisted; in-memory dedupe retained')
    try { ctx.emit('turn-resident/event', { sessionId: state.sessionId, ...record, duplicate: false }) } catch { /* contained */ }
    return { delivered: true, duplicate: false, messageId: message.id, turn: state.turn }
  }

  function statusOf(sessionId) {
    const state = bySession.get(sessionId)
    if (!state) {
      return jsonSafe({
        sessionId,
        mode: 'off',
        phase: 'off',
        turn: null,
        ledger: [],
      })
    }
    return jsonSafe({
      sessionId,
      mode: state.mode,
      phase: state.phase,
      turn: state.turn,
      ...(state.reason != null ? { reason: state.reason } : {}),
      ...(state.lastExit != null ? { lastExit: state.lastExit } : {}),
      ...(state.parkedSince !== undefined ? { parkedSince: state.parkedSince } : {}),
      ledger: currentLedger(state),
      ...(state.finalReport ? { finalReport: { ...state.finalReport } } : {}),
      ...(state.lastAgentError ? { lastAgentError: { ...state.lastAgentError } } : {}),
    })
  }

  function listDelivered(sessionId) {
    const state = bySession.get(sessionId)
    if (!state) return []
    return [...state.delivered.values()].map(record => ({ ...record }))
  }

  const service = {
    enable: (agentOrSessionId, opts) => {
      const found = typeof agentOrSessionId === 'string' ? ctx.agents.get(agentOrSessionId) : agentOrSessionId
      const agent = found?.agent ?? found
      if (!agent) return false
      if (!byAgent.has(agent)) attach(agent, 'manual')
      return enableAgent(agent, opts)
    },
    disable: (agentOrSessionId, reason) => {
      const state = typeof agentOrSessionId === 'string' ? bySession.get(agentOrSessionId) : byAgent.get(agentOrSessionId)
      if (!state) return false
      return disableAgent(state.agent, reason)
    },
    finish: (agentOrSessionId, opts) => {
      const found = typeof agentOrSessionId === 'string' ? ctx.agents.get(agentOrSessionId) : agentOrSessionId
      const agent = found?.agent ?? found
      if (!agent) return { accepted: false, turn: null, reason: 'unknown-agent' }
      return finishAgent(agent, opts)
    },
    status: statusOf,
    deliverEvent,
    listDelivered,
    /** Snapshot helper used by tests/diagnostics; unload uses the same cleanup. */
    shutdown: () => cleanup(),
  }

  // ---- event wiring -------------------------------------------------------

  offs.push(ctx.on('agent/created', ({ agent, source }) => {
    const existing = byAgent.get(agent)
    if (!existing) {
      attach(agent, source)
      return
    }
    // A listener may have attached manually before this serial agent/created
    // callback ran; still run resume degradation detection when resuming.
    if (source === 'resume' && !existing.pendingDegraded) {
      resumeScan(existing, source)
    }
  }))

  offs.push(ctx.on('agent/parked', (payload) => {
    const state = byAgent.get(payload.agent)
    if (!state) return
    state.parkedSince = Date.now()
    setPhase(state, 'parked')
  }))

  offs.push(ctx.on('agent/unparked', (payload) => {
    const state = byAgent.get(payload.agent)
    if (!state) return
    state.parkedSince = undefined
    if (payload.reason === 'event' && state.phase === 'parked') setPhase(state, 'active')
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
    // Non-terminal agent/error events can arrive while a turn is still
    // running/parked. Only fail open when the agent is genuinely not in an
    // open turn; fatal turn errors are handled by turn/end reason=error.
    const idle = state.agent.status === 'idle' && !state.turnOpen
    if (idle) failOpen(state, 'error', { reason: 'agent-error-idle' })
  }))

  offs.push(ctx.on('agent/disposed', ({ agent }) => {
    const state = byAgent.get(agent)
    if (!state) return
    byAgent.delete(agent)
    if (bySession.get(state.sessionId) === state) bySession.delete(state.sessionId)
    state.mode = 'off'
    state.pendingSubmission = null
    state.reportDraft = null
    setPhase(state, 'off', { lastExit: 'disposed' })
  }))

  // Quick report validation at the serial stop boundary. Never awaits or blocks;
  // only performs synchronous checks and may steer one revision message.
  offs.push(ctx.on('agent/turn-stopping', (payload) => {
    try {
      const state = byAgent.get(payload.agent)
      if (!state || state.mode !== 'resident' || state.phase !== 'finalizing') return
      if (payload.signal?.aborted === true) return
      validateFinalReport(payload.agent, payload.signal)
    } catch (error) {
      const state = byAgent.get(payload.agent)
      if (state) failOpen(state, 'error', { reason: `turn-stopping-validation-error: ${String(error)}` })
    }
  }))

  offs.push(ctx.on('session/event', (session, event) => {
    const state = bySession.get(session.id)
    if (!state || state.session !== session) return
    try {
      handleSessionEvent(state, event)
    } catch (error) {
      ctx.logger?.warn?.(`turn-resident: session event handler failed: ${String(error)}`)
    }
  }))

  function handleSessionEvent(state, event) {
    switch (event.type) {
      case 'turn/start': {
        const turn = event.data.turn
        state.turn = turn
        state.openTurn = turn
        state.turnOpen = true
        state.ledger = []
        state.stepSources = new Map()
        state.finalReport = null
        state.finalizingLedger = null
        state.reportAttemptSteps = new Set()
        state.pendingSubmission = null
        state.reportDraft = null
        state.attempts = 0
        state.turnMarkerFor = null
        if (state.mode === 'resident') {
          // Re-arm the kernel residency for every resident turn (finish()
          // disables parking for the final report of the previous turn).
          armKernelResidency(state)
          setPhase(state, 'active', { reason: state.reason ?? 'resident' })
          const degraded = state.pendingDegraded
          state.pendingDegraded = null
          queueMicrotask(() => {
            state.turnMarkerFor = turn
            appendRecordSafe(state, RECORD_TURN, {
              v: 1,
              turn,
              resident: true,
              reason: state.reason ?? 'resident',
              hostEpoch: `${process.pid}-${Date.now()}`,
              time: Date.now(),
            })
            if (degraded) {
              try {
                const notice = createUserMessage({
                  content: [{
                    type: 'text',
                    text: `[turn-resident] 宿主重启使上一轮（turn ${degraded.lostTurn}）无法保持同一 turn；本 turn ${turn} 是新的 turn，不再属于原 turn。常驻等待已重新启用，watcher 注册与未处理事件需由 watcher 服务恢复。`,
                  }],
                  source: { kind: 'turn-resident-degraded', form: 'notice', lostTurn: degraded.lostTurn, newTurn: turn },
                })
                state.agent.steer(notice)
              } catch (error) {
                ctx.logger?.warn?.(`turn-resident: degraded notice failed: ${String(error)}`)
              }
            }
          })
        } else {
          emitState(state)
        }
        return
      }
      case 'step/start': {
        // Never clear a recorded report submission here: a concurrent step or
        // boundary steer must not erase coverage recorded in the report step.
        // Submission/draft reset only at finish(), after validation, and on the
        // next report attempt created by a revision steer.
        state.openStep = event.data.step
        return
      }
      case 'step/end': {
        state.openStep = null
        return
      }
      case 'user/message': {
        const source = event.data?.source
        const turn = state.openTurn
        const step = state.openStep
        if (turn == null || step == null) return
        const key = `${turn}:${step}`
        if (source?.kind && source.kind !== 'runtime-context' && !state.stepSources.has(key)) {
          state.stepSources.set(key, source)
        }
        return
      }
      case 'assistant/message': {
        const data = event.data
        const content = data.message?.content ?? []
        if (content.length === 0) return
        if (data.turn !== state.turn) return
        const source = state.stepSources.get(`${data.turn}:${data.step}`)
        const hasVisibleText = content.some(block => block.type === 'text' && typeof block.text === 'string' && block.text.trim().length > 0)
        const hasReasoning = content.some(block => block.type === 'reasoning')
        const toolCallCount = content.filter(block => block.type === 'tool-call').length
        const ledgerEntry = {
          step: data.step,
          assistantSeq: event.seq,
          assistantMessageId: data.message.id,
          time: event.time,
          hasVisibleText,
          hasReasoning,
          toolCallCount,
          textPreview: previewOf(content),
        }
        const sourceKind = typeof source?.kind === 'string' ? source.kind : undefined
        const sourceSummary = summarizeSource(source)
        // A post-tool assistant step has no triggering user/message; omit the
        // source fields entirely instead of leaving undefined keys that break
        // plugin-record JSON snapshots.
        if (sourceKind !== undefined) ledgerEntry.sourceKind = sourceKind
        if (sourceSummary !== undefined) ledgerEntry.sourceSummary = sourceSummary
        state.ledger.push(ledgerEntry)
        if (state.phase === 'finalizing') {
          state.reportDraft = {
            turn: data.turn,
            step: data.step,
            seq: event.seq,
            messageId: data.message.id,
            hasVisibleText,
            hasReasoning,
            toolCallCount,
            time: event.time,
          }
        }
        return
      }
      case 'turn/end': {
        const reason = event.data.reason
        // If a qualified report was sealed/recorded but the turn still ends in
        // a non-completed terminal state (e.g. async cancel/error after the
        // Host turn-stopping listener), supersede it with an invalidated
        // final-report record and revoke it in live events/status.
        const revoked = reason?.kind !== 'completed'
          ? revokeQualifiedReport(state, reason?.kind ?? 'unknown')
          : null
        state.turnOpen = false
        state.openStep = null
        state.parkedSince = undefined
        if (reason?.kind === 'completed' && state.phase === 'completed') {
          if (state.mode === 'resident') {
            armKernelResidency(state)
            setPhase(state, 'armed')
          } else {
            setPhase(state, 'off')
          }
          return
        }
        if (reason?.kind === 'aborted') {
          failOpen(state, 'cancelled', { reason: 'turn-aborted' })
          return
        }
        if (reason?.kind === 'error') {
          failOpen(state, 'error', { reason: 'turn-error' })
          return
        }
        if (state.mode === 'resident' && state.phase !== 'off' && state.phase !== 'degraded') {
          if (state.phase === 'finalizing') {
            failOpen(state, 'error', { reason: 'turn-ended-unqualified' })
          } else {
            armKernelResidency(state)
            setPhase(state, 'armed')
          }
          return
        }
        emitState(state)
        return
      }
      default:
        return
    }
  }

  // ---- tools --------------------------------------------------------------

  const toolDisposers = []
  try {
    toolDisposers.push(ctx.tools.register(defineTool({
      name: 'turn_resident_finish',
      host: 'independent',
      description: 'Explicitly finish the turn-resident task. Call only when all work is truly complete. This enters the final report phase in the same turn: the next step writes the visible final report covering every response step, then calls turn_resident_report_submit in the same response.',
      parameters: {
        summary: {
          type: 'string',
          description: 'Optional short summary of why the task is complete.',
        },
        reason: {
          type: 'string',
          description: 'Optional machine-friendly finish reason.',
        },
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: true,
          properties: {
            accepted: { type: 'boolean', required: true },
            turn: { type: 'number' },
            reason: { type: 'string' },
          },
        },
        render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
      },
      async execute(args, exec) {
        const agent = exec?.agent
        if (!agent) return { accepted: false, reason: 'no-agent' }
        return jsonSafe(finishAgent(agent, args ?? {}))
      },
    })))

    toolDisposers.push(ctx.tools.register(defineTool({
      name: 'turn_resident_report_submit',
      host: 'independent',
      description: 'Submit coverage for the final report. Call it in the same assistant response as the visible final report text, listing every response step from the output ledger in coveredSteps.',
      parameters: {
        coveredSteps: {
          type: 'array',
          required: true,
          description: 'Every response step id from the ledger that the final report covers.',
          items: { type: 'number' },
        },
        unresolved: {
          type: 'array',
          description: 'Optional unresolved items that remain after this turn.',
          items: { type: 'string' },
        },
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: true,
          properties: {
            recorded: { type: 'boolean', required: true },
            turn: { type: 'number' },
            step: { type: 'number' },
            coveredSteps: { type: 'array', items: { type: 'number' } },
            missingSteps: { type: 'array', items: { type: 'number' } },
            hint: { type: 'string' },
            reason: { type: 'string' },
          },
        },
        render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
      },
      async execute(args, exec) {
        const agent = exec?.agent
        if (!agent) return { recorded: false, reason: 'no-agent' }
        const result = submitReport(agent, args ?? {})
        if (result.recorded === true && typeof exec.concludeTurn === 'function') {
          // Make the stop boundary run right after this step so Host validation
          // (qualify/reject + revision steer) happens before any extra model step.
          exec.concludeTurn()
        }
        return jsonSafe(result)
      },
    })))
    toolDisposers.push(ctx.tools.register(defineTool({
      name: 'turn_resident_enable',
      host: 'independent',
      description: 'Enable turn-resident mode for this session: the current/next turn stays open and parks after it stops instead of ending, until an event wakes it or explicit finish completes it. Returns the updated resident status.',
      parameters: {
        reason: { type: 'string', description: 'Optional user-facing enable reason.' },
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: true,
          properties: {
            ok: { type: 'boolean', required: true },
            sessionId: { type: 'string', required: true },
            mode: { type: 'string', required: true },
            phase: { type: 'string', required: true },
            turn: { type: 'number' },
            reason: { type: 'string' },
            lastExit: { type: 'string' },
          },
        },
        render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
      },
      async execute(args, exec) {
        const agent = exec?.agent
        if (!agent) return { ok: false, sessionId: '', mode: 'off', phase: 'off' }
        if (!byAgent.has(agent)) attach(agent, 'manual')
        const ok = enableAgent(agent, { reason: typeof args?.reason === 'string' ? args.reason : 'user-enable' })
        return jsonSafe({ ok, ...statusOf(agent.session.id) })
      },
    })))

    toolDisposers.push(ctx.tools.register(defineTool({
      name: 'turn_resident_disable',
      host: 'independent',
      description: 'Disable turn-resident mode for this session (fail-open): a parked turn closes immediately, residency is disarmed, and the session returns to ordinary DSH turn behavior.',
      parameters: {
        reason: { type: 'string', description: 'Optional user-facing disable reason.' },
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: true,
          properties: {
            ok: { type: 'boolean', required: true },
            sessionId: { type: 'string', required: true },
            mode: { type: 'string', required: true },
            phase: { type: 'string', required: true },
            turn: { type: 'number' },
            reason: { type: 'string' },
            lastExit: { type: 'string' },
          },
        },
        render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
      },
      async execute(args, exec) {
        const agent = exec?.agent
        if (!agent) return { ok: false, sessionId: '', mode: 'off', phase: 'off' }
        const ok = disableAgent(agent, typeof args?.reason === 'string' ? args.reason : 'user-disabled')
        return jsonSafe({ ok, ...statusOf(agent.session.id) })
      },
    })))

    toolDisposers.push(ctx.tools.register(defineTool({
      name: 'turn_resident_status',
      host: 'independent',
      description: 'Report turn-resident mode, phase, current turn, ledger and last final report for this session.',
      parameters: {},
      output: {
        schema: {
          type: 'object',
          additionalProperties: true,
          properties: {
            sessionId: { type: 'string', required: true },
            mode: { type: 'string', required: true },
            phase: { type: 'string', required: true },
            turn: { type: 'number' },
            reason: { type: 'string' },
            lastExit: { type: 'string' },
          },
        },
        render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
      },
      async execute(_args, exec) {
        const agent = exec?.agent
        if (!agent) return { sessionId: '', mode: 'off', phase: 'off', ledger: [] }
        return jsonSafe(statusOf(agent.session.id))
      },
    })))
  } catch (error) {
    ctx.logger?.warn?.(`turn-resident: tool registration failed: ${String(error)}`)
  }

  function cleanup() {
    for (const state of [...byAgent.values()]) {
      if (typeof state.agent.disableTurnResidency === 'function') {
        try { state.agent.disableTurnResidency('unloaded') } catch { /* fail-open */ }
      }
      state.mode = 'off'
      state.pendingSubmission = null
      state.reportDraft = null
      try { emitState({ ...state, phase: 'off', lastExit: 'unloaded' }) } catch { /* contained */ }
    }
    for (const off of offs.splice(0)) {
      try { off() } catch { /* contained */ }
    }
    for (const dispose of toolDisposers.splice(0)) {
      try { dispose() } catch { /* contained */ }
    }
    byAgent.clear()
    bySession.clear()
  }

  ctx.provide('turnResident', service)
  ctx.effect(() => () => cleanup(), 'turnResident.cleanup()')
}
