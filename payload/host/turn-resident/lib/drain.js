/**
 * dsh-longer-turn Host core module: drain (v0.2.0, DSH 0.4.0-rc.2).
 */
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { RECORD_TURN, RECORD_EVENT, RECORD_DEGRADED, RECORD_SETTING, RECORD_COMMAND, RECORD_WAIT, RECORD_STOP, RECORD_CHECKPOINT, RECORD_FINISH, DEFAULT_ENABLED, MAX_EMPTY_WAKES, DEFAULT_WAIT_RECHECK_MS, MAX_FINISH_REMINDERS, MAX_FINISH_REJECTIONS, DEFAULT_DRAIN_TIMEOUT_MS, MAX_WAIT_TIMEOUT_MS, readPositiveEnvNumber, readNonEmptyEnvString } from './constants.js'
import { MAIN_POLICY_SECTION, MAIN_POLICY_MARKER, MAIN_POLICY_PROMPT, DRAIN_PROMPT, USER_END_PROMPT, previewOf, summarizeSource, contentTextOf, isNaturalUserEndText, HUMAN_INPUT_KINDS, BUILTIN_ASYNC_WAKE_KINDS, SYNTHETIC_CONTEXT_KINDS, SYNTHETIC_CONTEXT_FORMS } from './prompts.js'
import { jsonSafe, uniqueStrings, sessionIdOf, durationOf, outerStatusOf, waitStatusFields, finalizeDelivered, sessionHeader, isMainSessionHeader, isMainSession, isDescendantAgent, collectPendingHolds } from './utils.js'
import { holdKeyOf, countPrefix, matchesHoldToken, resolveSources } from './holds.js'

export function createDrainModule(rt) {
  function gracefulStopAvailableFor(state) {
    return Boolean(state && state.mainSession === true && rt.globalLongTurnEnabled()
      && state.turnOpen === true && (state.enabled !== false || rt.isForcedTurn(state))
      && (state.turnResident === true || rt.isForcedTurn(state))
      && state.draining !== true)
  }

  function clearDrainTimer(state) {
    if (state?.drainTimer) {
      try { clearTimeout(state.drainTimer) } catch { /* contained */ }
      state.drainTimer = null
    }
  }

  function appendStopRecord(state, data) {
    try {
      return rt.appendRecordSafe(state, RECORD_STOP, jsonSafe(data))
    } catch {
      return undefined
    }
  }

  function fallbackSummaryFor(state) {
    try {
      const cp = rt.checkpointDigest(state, 'fallback')
      const rounds = cp.rounds ?? []
      const outputs = cp.outputs ?? []
      const lastVisible = [...rounds].reverse().find(r => r.preview)
      const lines = [
        `[宿主兜底摘要 / host fallback summary] turn ${state.turn ?? '?'} stopped before the model wrote a stop summary (${state.drainFallbackReason ?? state.drainReason ?? 'forced'}).`,
        `- completed work entries: ${rounds.length}${rounds.length ? `; latest: #${rounds[rounds.length - 1].step + 1} ${String(rounds[rounds.length - 1].preview ?? '').slice(0, 240)}` : ''}`,
        `- outputs/deliverables: ${outputs.join(', ') || 'none recorded in checkpoint'}`,
        `- unsettled holds: ${(cp.holds ?? []).join(', ') || 'none recorded'}`,
        `- next suggestion: check the saved files/checkpoint (${rt.checkpointPath(state.sessionId)}) and resume from the last completed round if needed.`,
      ]
      if (lastVisible && !lines.some(line => line.includes(String(lastVisible.preview ?? '')))) {
        lines.push(`- last recorded round: ${String(lastVisible.preview).slice(0, 200)}`)
      }
      return lines.join('\n')
    } catch {
      return `[host fallback summary] turn ${state.turn ?? '?'} stopped; inspect the session ledger/checkpoint for completed work and outputs.`
    }
  }

  function retireHoldsForStop(state) {
    try {
      if (!(state.retiredHolds instanceof Set)) state.retiredHolds = new Set()
      for (const hold of rt.collectHolds(state)) state.retiredHolds.add(holdKeyOf(hold))
      for (const hold of rt.collectOwnedHolds(state)) state.retiredHolds.add(holdKeyOf(hold))
    } catch { /* contained */ }
  }

  function staleHoldKeysFromMessage(message) {
    const source = message?.source ?? {}
    const kind = typeof source.kind === 'string' ? source.kind : ''
    const keys = []
    if (kind === 'tool-jobs') {
      const match = /background job ([A-Za-z0-9_.:-]+)/.exec(contentTextOf(message))
      if (match) keys.push(`job:${match[1]}`)
      if (typeof source.jobId === 'string') keys.push(`job:${source.jobId}`)
      if (Array.isArray(source.jobIds)) for (const id of source.jobIds) keys.push(`job:${id}`)
    } else if (kind === 'watcher') {
      if (typeof source.watchId === 'string') keys.push(`watcher:${source.watchId}`)
      if (typeof source.id === 'string') keys.push(`watcher:${source.id}`)
    } else if (kind === 'sentinel') {
      keys.push('sentinel')
      if (Array.isArray(source.watchIds)) for (const id of source.watchIds) keys.push(`watcher:${id}`)
    } else if (kind === 'subagent-settled' || kind === 'subagent-report' || kind === 'agent-message' || kind === 'turn-resident-lead-decision') {
      for (const id of [source.senderSessionId, source.childSessionId, source.sessionId]) {
        if (typeof id === 'string') keys.push(`subagent:${id}`)
      }
    }
    return keys
  }

  function shouldSuppressWake(state, payload) {
    try {
      const message = payload?.message ?? payload
      if (!message || typeof message !== 'object') return false
      const source = message.source ?? {}
      const kind = typeof source.kind === 'string' ? source.kind : ''
      if (kind === 'user' || kind === 'skill-invocation') return false
      // Externally registered wake sources always wake/resume the turn and are
      // never treated as stale holds belonging to a stopped turn.
      if (rt.isRegisteredWakeSource(kind)) return false
      const asyncKind = BUILTIN_ASYNC_WAKE_KINDS.has(kind) || kind === 'tool-jobs' || kind === 'watcher' || kind === 'sentinel' || kind === 'subagent-settled'
      if (!asyncKind) return false
      if (state.draining === true) return true
      if (!(state.retiredHolds instanceof Set) || state.retiredHolds.size === 0) return false
      const keys = staleHoldKeysFromMessage(message)
      let matched = false
      for (const key of keys) {
        if (state.retiredHolds.has(key)) {
          state.retiredHolds.delete(key)
          matched = true
        }
      }
      if (matched) return true
      // A stale tool-jobs settle may carry an id the regex cannot parse; when
      // the stopped turn owned jobs, swallow such unmatched job wakes instead
      // of opening a new turn.
      if (kind === 'tool-jobs' && keys.length === 0 && [...state.retiredHolds].some(k => String(k).startsWith('job:'))) return true
      if (kind === 'sentinel' && state.retiredHolds.has('sentinel')) { state.retiredHolds.delete('sentinel'); return true }
      return false
    } catch {
      return false
    }
  }

  function issueDrainInstruction(state) {
    if (state.drainInstructionSent) return false
    state.drainInstructionSent = true
    // Anything the model did before this instruction belongs to the in-flight
    // step (it may include tool calls); only tool calls AFTER the drain
    // instruction violate the pure-text drain summary contract.
    state.postFinishToolCalls = false
    try {
      const message = createUserMessage({
        content: [{ type: 'text', text: DRAIN_PROMPT }],
        source: {
          kind: 'turn-resident/drain',
          form: 'notice',
          label: 'drain',
          summary: 'draining',
          turn: state.turn,
        },
      })
      state.drainMessageId = message.id
      state.agent.steer(message)
      rt.emitState(state)
      return true
    } catch (error) {
      rt.ctx.logger?.warn?.(`turn-resident: drain instruction failed: ${String(error)}`)
      return false
    }
  }

  function beginDrain(state, opts = {}) {
    if (!state) return { accepted: false, draining: false, reason: 'unknown-session' }
    if (!state.mainSession) return { accepted: false, draining: false, reason: 'not-resident' }
    if (!rt.globalLongTurnEnabled()) return { accepted: false, draining: false, reason: 'disabled' }
    if (state.enabled === false && !rt.isForcedTurn(state)) return { accepted: false, draining: false, reason: 'disabled' }
    if (state.draining === true) return { accepted: true, draining: true, reason: 'already-draining' }
    if (!state.turnOpen || state.turn === null) return { accepted: false, draining: false, reason: 'not-running' }
    if (state.turnResident !== true && !rt.isForcedTurn(state)) return { accepted: false, draining: false, reason: 'not-resident' }
    const now = Date.now()
    const source = typeof opts.source === 'string' && opts.source.length > 0 ? opts.source : 'user'
    const reason = typeof opts.reason === 'string' && opts.reason.length > 0 ? opts.reason : 'user'
    const wasParked = state.parkedSince !== undefined || state.waiting === true || state.phase === 'parked'
    state.draining = true
    state.drainRequestedAt = now
    state.drainReason = 'user'
    state.drainSource = source
    state.drainOutcome = null
    state.stopRequested = true
    state.drainInstructionSent = false
    state.drainFallbackSummary = null
    state.drainFallbackReason = null
    state.postFinishToolCalls = false
    state.stopCounter = (state.stopCounter ?? 0) + 1
    state.pendingHolds = []
    state.waitIntent = null
    rt.clearWaitTimers(state)
    state.activeWait = null
    state.waiting = false
    rt.clearWaitFields(state)
    state.pendingArmed = null
    state.pendingForcedHint = null
    state.reportDraft = null
    state.postFinishToolCalls = false
    retireHoldsForStop(state)
    rt.setPhase(state, 'draining', { reason: 'draining' })
    appendStopRecord(state, {
      v: 1, kind: 'stop', phase: 'requested', turn: state.turn, source, reason,
      drainReason: 'user', at: now,
    })
    rt.writeCheckpoint(state, 'drain-requested')
    clearDrainTimer(state)
    const timeout = rt.drainTimeoutMs()
    const timer = setTimeout(() => {
      state.drainTimer = null
      try {
        if (state.draining === true && state.turnOpen) {
          failDrainFallback(state, 'drain-timeout')
        }
      } catch (error) {
        rt.ctx.logger?.warn?.(`turn-resident: drain timeout failed: ${String(error)}`)
      }
    }, timeout)
    if (typeof timer.unref === 'function') timer.unref()
    state.drainTimer = timer
    if (wasParked) issueDrainInstruction(state)
    rt.emitState(state)
    return { accepted: true, draining: true }
  }

  function failDrainFallback(state, reason) {
    if (!state) return
    retireHoldsForStop(state)
    clearDrainTimer(state)
    state.draining = false
    state.drainOutcome = 'forced'
    state.stopRequested = true
    state.drainFallbackReason = reason
    state.drainFallbackSummary = fallbackSummaryFor(state)
    appendStopRecord(state, {
      v: 1, kind: 'stop', phase: 'fallback', turn: state.turn,
      reason, summary: state.drainFallbackSummary,
      source: state.drainSource ?? 'user', at: Date.now(),
    })
    rt.writeCheckpoint(state, 'drain-fallback')
    // Emit the forced record once; if forceAbortAgent triggers agent/stop-forced,
    // handleForcedStop will see the recorded (turn, stopCounter) key and skip duplicating.
    handleForcedStop(state, { kind: 'fallback', reason })
    forceAbortAgent(state, 'drain-fallback')
  }

  function forceAbortAgent(state, reason = 'force-stop') {
    const agent = state?.agent
    if (!agent) return
    try {
      if (typeof agent.forceCancel === 'function') agent.forceCancel({ kind: 'user' }, { keepInbox: true })
      else agent.cancel?.({ kind: 'user' }, { keepInbox: true })
    } catch (error) {
      rt.ctx.logger?.warn?.(`turn-resident: force abort failed: ${String(error)}`)
    }
  }

  function handleForcedStop(state, cause) {
    if (!state) return
    retireHoldsForStop(state)
    clearDrainTimer(state)
    const wasDraining = state.draining === true
    state.draining = false
    state.stopRequested = true
    if (state.drainOutcome !== 'summarized' || wasDraining) state.drainOutcome = 'forced'
    // Guard against duplicate forced-stop records when failDrainFallback or
    // stopRequest(force) invokes forceAbortAgent, which re-emits agent/stop-forced.
    const forcedKey = `${state.turn ?? 'none'}:${state.stopCounter ?? 0}`
    if (state.lastForcedStopKey === forcedKey) {
      rt.emitState(state)
      return
    }
    state.lastForcedStopKey = forcedKey
    if (!state.drainFallbackReason) {
      state.drainFallbackReason = typeof cause?.reason === 'string' && cause.reason.length > 0
        ? cause.reason
        : (cause?.kind ? `forced:${cause.kind}` : 'forced')
    }
    appendStopRecord(state, {
      v: 1, kind: 'stop', phase: 'forced', turn: state.turn,
      reason: state.drainFallbackReason, source: state.drainSource ?? 'user', at: Date.now(),
    })
    rt.writeCheckpoint(state, 'stop-forced')
    rt.emitState(state)
  }

  function validateDrainSummary(state) {
    if (!state || state.draining !== true) return false
    if (!state.drainInstructionSent) {
      issueDrainInstruction(state)
      return false
    }
    const draft = state.reportDraft
    const visible = draft?.hasVisibleText === true
    const pureText = draft != null && draft.toolCallCount === 0
    const postTools = state.postFinishToolCalls === true
    if (draft != null && visible && pureText && !postTools) {
      clearDrainTimer(state)
      state.draining = false
      state.drainOutcome = 'summarized'
      state.stopRequested = true
      state.pendingHolds = []
      state.waitIntent = null
      state.activeWait = null
      state.waiting = false
      rt.clearWaitFields(state)
      state.reason = null
      state.phase = 'completed'
      retireHoldsForStop(state)
      appendStopRecord(state, {
        v: 1, kind: 'stop', phase: 'summarized', turn: state.turn,
        drainOutcome: 'summarized', stopRequested: true,
        finalStep: draft.step, finalSeq: draft.seq, finalMessageId: draft.messageId,
        source: state.drainSource ?? 'user', at: Date.now(),
      })
      rt.writeCheckpoint(state, 'stop-summarized')
      try { state.agent.sealTurn?.('drain-summarized') } catch { /* fail-open */ }
      rt.emitState(state)
      return true
    }
    const reason = postTools ? 'drain-tool-call' : (draft == null ? 'drain-missing-summary' : (!visible ? 'drain-summary-not-visible' : 'drain-tool-call'))
    failDrainFallback(state, reason)
    return false
  }

  function stopDecisionForAgent(state, payload) {
    try {
      if (!state || state.mainSession !== true) return 'native'
      if (payload?.cause?.kind === 'disposed') return 'native'
      if (state.draining === true) return 'force'
      if (!state.turnOpen || !rt.globalLongTurnEnabled()) return 'native'
      if (state.enabled === false && !rt.isForcedTurn(state)) return 'native'
      if (state.turnResident !== true && !rt.isForcedTurn(state)) return 'native'
      const causeKind = payload?.cause?.kind ?? 'user'
      const source = causeKind === 'user' ? 'user' : `external:${causeKind}`
      const result = beginDrain(state, { source, reason: `cancel:${causeKind}` })
      return result.accepted ? 'defer' : 'native'
    } catch {
      return 'native'
    }
  }

  function stopRequest(sessionId, modeArg) {
    const sid = typeof sessionId === 'string' ? sessionId : sessionIdOf(sessionId)
    let state = sid ? rt.bySession.get(sid) : null
    if (!state && sid) {
      const live = rt.ctx.agents?.get?.(sid)
      if (live && !rt.byAgent.has(live)) {
        rt.attach(live, 'manual')
        state = rt.bySession.get(sid) ?? null
      }
    }
    const mode = (modeArg === 'force' || modeArg?.mode === 'force') ? 'force' : 'graceful'
    if (!state) {
      return jsonSafe({ accepted: false, draining: false, reason: 'not-running' })
    }
    if (!state.mainSession) return jsonSafe({ accepted: false, draining: false, reason: 'not-resident' })
    if (!rt.globalLongTurnEnabled()) return jsonSafe({ accepted: false, draining: false, reason: 'disabled' })
    if (state.enabled === false && !rt.isForcedTurn(state)) return jsonSafe({ accepted: false, draining: false, reason: 'disabled' })
    if (mode === 'force') {
      if (state.draining === true || (state.turnOpen && (state.turnResident === true || rt.isForcedTurn(state)))) {
        handleForcedStop(state, { kind: 'user' })
        forceAbortAgent(state, 'force-rpc')
        return jsonSafe({ accepted: true, draining: false, reason: 'forced' })
      }
      return jsonSafe({ accepted: false, draining: false, reason: state.turnOpen ? 'not-resident' : 'not-running' })
    }
    if (state.turnOpen === true && state.turnResident !== true && !rt.isForcedTurn(state)) {
      appendStopRecord(state, {
        v: 1, kind: 'stop', phase: 'standby-direct', turn: state.turn,
        reason: 'standby-direct', source: 'user-rpc', at: Date.now(),
      })
      rt.emitState(state)
      return jsonSafe({ accepted: false, draining: false, reason: 'not-resident' })
    }
    return jsonSafe(beginDrain(state, { source: 'user-rpc', reason: 'user-rpc' }))
  }

  return { gracefulStopAvailableFor, clearDrainTimer, appendStopRecord, fallbackSummaryFor, retireHoldsForStop, staleHoldKeysFromMessage, shouldSuppressWake, issueDrainInstruction, beginDrain, failDrainFallback, forceAbortAgent, handleForcedStop, validateDrainSummary, stopDecisionForAgent, stopRequest }
}
