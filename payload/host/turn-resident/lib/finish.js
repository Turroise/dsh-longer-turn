/**
 * dsh-longer-turn Host core module: finish (v0.2.0, DSH 0.4.0-rc.2).
 */
import { RECORD_TURN, RECORD_EVENT, RECORD_DEGRADED, RECORD_SETTING, RECORD_COMMAND, RECORD_WAIT, RECORD_STOP, RECORD_CHECKPOINT, RECORD_FINISH, DEFAULT_ENABLED, MAX_EMPTY_WAKES, DEFAULT_WAIT_RECHECK_MS, MAX_FINISH_REMINDERS, MAX_FINISH_REJECTIONS, DEFAULT_DRAIN_TIMEOUT_MS, MAX_WAIT_TIMEOUT_MS, readPositiveEnvNumber, readNonEmptyEnvString } from './constants.js'
import { MAIN_POLICY_SECTION, MAIN_POLICY_MARKER, MAIN_POLICY_PROMPT, DRAIN_PROMPT, USER_END_PROMPT, previewOf, summarizeSource, contentTextOf, isNaturalUserEndText, HUMAN_INPUT_KINDS, BUILTIN_ASYNC_WAKE_KINDS, SYNTHETIC_CONTEXT_KINDS, SYNTHETIC_CONTEXT_FORMS } from './prompts.js'
import { jsonSafe, uniqueStrings, sessionIdOf, durationOf, outerStatusOf, waitStatusFields, finalizeDelivered, sessionHeader, isMainSessionHeader, isMainSession, isDescendantAgent, collectPendingHolds } from './utils.js'
import { holdKeyOf, countPrefix, matchesHoldToken, resolveSources } from './holds.js'

export function createFinishModule(rt) {
  function currentLedger(state) {
    return state.ledger.map(entry => jsonSafe(entry))
  }

  function ledgerDigestFor(state, opts = {}) {
    try {
      const allRounds = Array.isArray(state.rounds) ? state.rounds : []
      const sourceRounds = state.turn == null
        ? allRounds
        : allRounds.filter(entry => entry.turn == null || entry.turn === state.turn)
      const roundsTotal = sourceRounds.length
      const previewLimit = Math.min(360, Math.max(80, Math.floor(14000 / Math.max(1, roundsTotal))))
      const rounds = sourceRounds.map(entry => ({
        step: entry.step ?? null,
        turn: entry.turn ?? state.turn ?? null,
        hasVisibleText: entry.hasVisibleText === true,
        toolCallCount: Number(entry.toolCallCount) || 0,
        preview: String(entry.textPreview ?? entry.preview ?? '').slice(0, previewLimit),
        outputs: Array.isArray(entry.outputs) ? entry.outputs.slice(0, 20) : [],
      }))
      const allOutputs = []
      const addOutput = (p) => { if (typeof p === 'string' && p.length > 0 && !allOutputs.includes(p)) allOutputs.push(p) }
      for (const entry of sourceRounds) for (const p of entry.outputs ?? []) addOutput(p)
      for (const p of state.outputs ?? []) addOutput(p)
      const holds = []
      try { for (const hold of rt.collectOwnedHolds(state)) holds.push(hold) } catch { /* contained */ }
      const digest = {
        v: 1,
        kind: 'ledger-digest',
        reason: opts.reason ?? 'finish',
        scope: 'current-long-turn',
        currentTurn: state.turn ?? null,
        turn: state.turn ?? null,
        omittedPriorTurns: Math.max(0, allRounds.length - sourceRounds.length),
        roundsTotal,
        ledgerCount: (state.ledger ?? []).length,
        totalRounds: roundsTotal,
        totalToolCalls: rounds.reduce((sum, r) => sum + (Number(r.toolCallCount) || 0), 0),
        outputsTotal: allOutputs.length,
        outputs: allOutputs,
        rounds,
        goal: state.goalInfo
          ? { preview: String(state.goalInfo.preview ?? '').slice(0, 200), digest: state.goalInfo.digest ?? null }
          : null,
        unresolvedHolds: holds.slice(0, 10),
        previewLimit,
        note: "Host ledger digest scoped to THIS long turn only (current turn; bounded; ALL of this long turn's work captured in the Host ledger of this turn is listed above; earlier completed long turns are NOT included). Earlier conversation messages may have been compacted by DSH; use this digest plus saved outputs to synthesize ALL of this long turn's work in the final pure-text report. Do not repeat earlier long turns and do not invent work not listed here.",
      }
      let serialized = JSON.stringify(digest)
      if (serialized.length > 18000 && digest.outputs.length > 0) {
        let kept = digest.outputs.slice()
        while (kept.length > 0 && JSON.stringify({ ...digest, outputs: kept }).length > 18000) {
          kept = kept.slice(0, Math.max(0, kept.length - Math.max(1, Math.ceil(kept.length / 4))))
        }
        digest.outputs = kept
        digest.outputsOmitted = allOutputs.length - kept.length
        digest.truncated = digest.outputsOmitted > 0
        serialized = JSON.stringify(digest)
      }
      return digest
    } catch {
      return null
    }
  }

  function finishDenialFromGuard(decision) {
    if (!decision || typeof decision !== 'object' || decision.allow !== false) return null
    const code = typeof decision.code === 'string' && decision.code.length > 0 ? decision.code : 'UNFINISHED_WORK'
    const message = typeof decision.message === 'string' && decision.message.length > 0
      ? decision.message
      : 'Finish blocked by a finish guard; continue the work or provide the missing completion evidence.'
    return {
      accepted: false,
      code,
      message,
      ...(decision.retryAfterMs != null ? { retryAfterMs: decision.retryAfterMs } : {}),
      ...(decision.review != null ? { review: decision.review } : {}),
    }
  }

  function finishStateAfterGuards(state, guardInput) {
    if (!state || state.agent !== guardInput.agent) return { accepted: false, turn: state?.turn ?? null, reason: 'unknown-agent' }
    if (!rt.globalLongTurnEnabled()) return { accepted: false, turn: state.turn, reason: 'global-disabled' }
    if (state.enabled === false && !rt.isForcedTurn(state)) return { accepted: false, turn: state.turn, reason: 'session-disabled' }
    if (state.draining === true) return { accepted: false, turn: state.turn, reason: 'draining' }
    if (state.phase === 'finalizing') return { accepted: false, turn: state.turn, reason: 'already-finalizing' }
    if (!state.turnOpen) return { accepted: false, turn: state.turn, reason: 'not-running' }
    if (state.phase === 'off' || state.phase === 'degraded') return { accepted: false, turn: state.turn, reason: 'not-active' }
    if (state.turnResident !== true && !rt.isForcedTurn(state)) return { accepted: false, turn: state.turn, reason: 'standby' }
    if (state.phase !== guardInput.phase || state.turn !== guardInput.turn) {
      return { accepted: false, turn: state.turn, reason: 'state-changed' }
    }
    return null
  }

  function commitFinishAgent(state, opts) {
    const outcome = opts.outcome
    const detach = opts.detach
    const reason = opts.reason
    state.finishOutcome = outcome
    state.finishDeclaredAt = Date.now()
    state.finishDetached = detach
    state.finishDetach = detach
    state.finishReminderCount = 0
    state.finishRejectCount = 0
    state.decisionPrompted = false
    state.postFinishToolCalls = false
    state.waitIntent = null
    rt.clearActiveWait(state, 'disarm', { emit: false })
    state.pendingHolds = []
    state.reason = reason
    state.finalizingLedger = currentLedger(state)
    state.pendingSubmission = null
    state.reportDraft = null
    state.attempts = 0
    rt.setPhase(state, 'finalizing')
    rt.armKernelResidency(state, { auto: true })
    appendFinishRecord(state, {
      v: 1,
      kind: 'finish',
      phase: 'declared',
      turn: state.turn,
      outcome,
      detach,
      reason,
      source: opts.source === 'user-end' ? 'user-end' : 'tool',
      time: state.finishDeclaredAt,
    })
    rt.writeCheckpoint(state, 'finish-declared')
    const ledgerDigest = ledgerDigestFor(state, { reason: 'finish' })
    state.lastDigestCompactionCount = state.compactionCount ?? 0
    return {
      accepted: true,
      turn: state.turn,
      outcome,
      detach,
      reason,
      protocol: 'finish-summary',
      ledgerDigest,
      instruction: outcome === 'gate'
        ? 'Next assistant response: write the visible gate report as PURE TEXT with NO tool calls (major gate, options, recommendation, small decisions already made), scoped to THIS long turn only (do not repeat earlier long turns). Write natural user-facing prose in the user\'s language/tone; do NOT open with or wrap in a fixed boilerplate label. That text is validated and sealed as the final answer.'
        : 'Next assistant response: write the visible final report as PURE TEXT with NO tool calls, synthesizing ALL of the work, results, deliverables and unresolved items of THIS long turn only (do not re-summarize earlier completed long turns; mention earlier context only if changed or needed). Use ledgerDigest if earlier context was compacted. Write natural user-facing prose in the user\'s language/tone; do NOT open with or wrap in a fixed boilerplate label. That text is validated and sealed as the final answer.',
    }
  }

  function finishAgent(agent, opts = {}) {
    const state = rt.byAgent.get(agent)
    if (!state) return { accepted: false, turn: null, reason: 'unknown-agent' }
    if (state.mainSession !== true) return { accepted: false, turn: state.turn, reason: 'not-main-session' }
    if (!rt.globalLongTurnEnabled()) return { accepted: false, turn: state.turn, reason: 'global-disabled' }
    if (state.enabled === false && !rt.isForcedTurn(state)) return { accepted: false, turn: state.turn, reason: 'session-disabled' }
    if (state.draining === true) return { accepted: false, turn: state.turn, reason: 'draining' }
    if (state.phase === 'finalizing') return { accepted: false, turn: state.turn, reason: 'already-finalizing' }
    if (!state.turnOpen) return { accepted: false, turn: state.turn, reason: 'not-running' }
    if (state.turnResident !== true && !rt.isForcedTurn(state)) {
      return {
        accepted: false,
        turn: state.turn,
        reason: 'standby',
        hint: 'This turn is in native standby: finish is not needed. Reply normally to end it; call finish only after the turn becomes resident.',
      }
    }
    if (state.phase === 'off' || state.phase === 'degraded') return { accepted: false, turn: state.turn, reason: 'not-active' }
    const outcomeRaw = opts.outcome
    const outcome = outcomeRaw === 'gate' ? 'gate' : (outcomeRaw === 'complete' || outcomeRaw === undefined || outcomeRaw === null ? 'complete' : null)
    if (outcome === null) return { accepted: false, turn: state.turn, reason: 'invalid-outcome' }
    const detach = opts.detach === true
    const reason = typeof opts.reason === 'string' && opts.reason.length > 0
      ? opts.reason
      : 'explicit-finish'
    const guardInput = {
      sessionId: state.sessionId,
      agent,
      outcome,
      reason,
      phase: state.phase,
      turn: state.turn,
      detach,
      summary: typeof opts.summary === 'string' ? opts.summary : undefined,
    }
    const guards = [...(rt.finishGuards ?? new Map()).entries()]
    const finishAfterGuards = () => {
      const blocked = finishStateAfterGuards(state, guardInput)
      if (blocked) return blocked
      return commitFinishAgent(state, { ...opts, outcome, reason, detach })
    }
    const runGuards = (startIndex) => {
      for (let index = startIndex; index < guards.length; index += 1) {
        const [id, fn] = guards[index]
        let decision
        try {
          decision = fn(guardInput)
        } catch (error) {
          rt.ctx.logger?.warn?.(`turn-resident: finish guard "${id}" failed (fail-open): ${String(error)}`)
          continue
        }
        if (decision && typeof decision.then === 'function') {
          return Promise.resolve(decision).then(
            (value) => finishDenialFromGuard(value) ?? runGuards(index + 1),
            (error) => {
              rt.ctx.logger?.warn?.(`turn-resident: finish guard "${id}" failed (fail-open): ${String(error)}`)
              return runGuards(index + 1)
            },
          )
        }
        const denial = finishDenialFromGuard(decision)
        if (denial) return denial
      }
      return finishAfterGuards()
    }
    return runGuards(0)
  }

  function validateFinishSummary(state) {
    if (!state || state.phase !== 'finalizing' || state.finishOutcome == null) return false
    const draft = state.reportDraft
    const visible = draft?.hasVisibleText === true
    const pureText = draft != null && draft.toolCallCount === 0
    const postFinishTools = state.postFinishToolCalls === true
    const valid = draft != null && visible && pureText && !postFinishTools
    if (valid) {
      const record = {
        v: 1,
        kind: 'finish',
        phase: 'sealed',
        turn: state.turn,
        outcome: state.finishOutcome,
        detach: state.finishDetached === true,
        reason: state.reason ?? undefined,
        finalStep: draft.step,
        finalSeq: draft.seq,
        finalMessageId: draft.messageId,
        time: Date.now(),
      }
      appendFinishRecord(state, record)
      state.pendingHolds = []
      state.postFinishToolCalls = false
      state.waitIntent = null
      rt.clearWaitTimers(state)
      state.activeWait = null
      rt.clearWaitFields(state)
      state.reason = null
      state.phase = 'completed'
      rt.writeCheckpoint(state, 'finish-sealed')
      try { state.agent.sealTurn?.('finish-sealed') } catch { /* fail-open */ }
      rt.emitState(state)
      return true
    }
    state.finishRejectCount = (state.finishRejectCount ?? 0) + 1
    const rejectReason = draft == null
      ? 'missing-summary'
      : (postFinishTools ? 'tool-calls-after-finish' : (!visible ? 'summary-not-visible' : 'tool-calls-in-summary'))
    state.postFinishToolCalls = false
    appendFinishRecord(state, {
      v: 1,
      kind: 'finish',
      phase: 'rejected',
      turn: state.turn,
      outcome: state.finishOutcome,
      detach: state.finishDetached === true,
      reason: rejectReason,
      rejectCount: state.finishRejectCount,
      time: Date.now(),
    })
    // v0.1.4: an invalid final response must never inject another same-turn
    // prompt (that would create an extra internal round). Record the rejection
    // and fail open immediately; the rejected record keeps the evidence.
    state.lastExit = 'finish-summary-rejected'
    state.reason = rejectReason
    rt.failOpen(state, 'finish-summary-rejected', { reason: rejectReason })
    rt.writeCheckpoint(state, 'finish-rejected')
    rt.emitState(state)
    return false
  }

  function maybeCompleteFromLastVisibleText(state, opts = {}) {
    try {
      if (!state || state.mainSession !== true || state.turnOpen !== true) return false
      if (state.enabled === false && !rt.isForcedTurn(state)) return false
      if (!rt.globalLongTurnEnabled()) return false
      if (state.draining === true || state.phase === 'finalizing' || state.phase === 'completed' || state.finishOutcome != null) return false
      if (!rt.isResidentTurn(state)) return false
      if (state.waitIntent != null) return false
      if (opts.requireNoHolds !== false) {
        const owned = rt.collectOwnedHolds(state)
        if (owned.length > 0) return false
      }
      if (rt.hasQueuedInput(state)) return false
      const last = (state.ledger ?? []).slice(-1)[0]
      if (!last || last.hasVisibleText !== true || last.toolCallCount !== 0) return false
      if (!String(last.textPreview ?? '').trim()) return false
      const reason = typeof opts.reason === 'string' ? opts.reason : 'implicit-complete'
      const source = typeof opts.source === 'string' ? opts.source : 'implicit'
      const now = Date.now()
      state.finishOutcome = 'complete'
      state.finishDeclaredAt = now
      state.finishDetached = false
      state.finishDetach = false
      state.finishReminderCount = 0
      state.finishRejectCount = 0
      state.decisionPrompted = false
      state.postFinishToolCalls = false
      state.reason = reason
      state.pendingHolds = []
      state.waitIntent = null
      rt.clearWaitTimers(state)
      state.activeWait = null
      rt.clearWaitFields(state)
      state.finalizingLedger = currentLedger(state)
      appendFinishRecord(state, {
        v: 1,
        kind: 'finish',
        phase: 'declared',
        turn: state.turn,
        outcome: 'complete',
        detach: false,
        reason,
        source,
        time: now,
      })
      appendFinishRecord(state, {
        v: 1,
        kind: 'finish',
        phase: 'sealed',
        turn: state.turn,
        outcome: 'complete',
        detach: false,
        reason,
        source,
        finalStep: last.step,
        finalSeq: last.assistantSeq,
        finalMessageId: last.assistantMessageId,
        time: now,
      })
      state.phase = 'completed'
      state.turnResident = false
      rt.writeCheckpoint(state, reason)
      try { state.agent.sealTurn?.(reason) } catch { /* fail-open */ }
      rt.emitState(state)
      return true
    } catch {
      return false
    }
  }

  function maybeImplicitComplete(state) {
    return maybeCompleteFromLastVisibleText(state, { reason: 'implicit-complete', source: 'implicit', requireNoHolds: true })
  }

  function appendFinishRecord(state, data) {
    try {
      return rt.appendRecordSafe(state, RECORD_FINISH, jsonSafe(data))
    } catch {
      return undefined
    }
  }

  return { currentLedger, ledgerDigestFor, finishDenialFromGuard, finishStateAfterGuards, commitFinishAgent, finishAgent, validateFinishSummary, maybeCompleteFromLastVisibleText, maybeImplicitComplete, appendFinishRecord }
}
