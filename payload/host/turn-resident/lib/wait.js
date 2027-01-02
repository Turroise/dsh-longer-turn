/**
 * dsh-longer-turn Host core module: wait (v0.2.0, DSH 0.4.0-rc.2).
 */
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { RECORD_TURN, RECORD_EVENT, RECORD_DEGRADED, RECORD_SETTING, RECORD_COMMAND, RECORD_WAIT, RECORD_STOP, RECORD_CHECKPOINT, RECORD_FINISH, DEFAULT_ENABLED, MAX_EMPTY_WAKES, DEFAULT_WAIT_RECHECK_MS, MAX_FINISH_REMINDERS, MAX_FINISH_REJECTIONS, DEFAULT_DRAIN_TIMEOUT_MS, MAX_WAIT_TIMEOUT_MS, readPositiveEnvNumber, readNonEmptyEnvString } from './constants.js'
import { MAIN_POLICY_SECTION, MAIN_POLICY_MARKER, MAIN_POLICY_PROMPT, DRAIN_PROMPT, USER_END_PROMPT, previewOf, summarizeSource, contentTextOf, isNaturalUserEndText, HUMAN_INPUT_KINDS, BUILTIN_ASYNC_WAKE_KINDS, SYNTHETIC_CONTEXT_KINDS, SYNTHETIC_CONTEXT_FORMS } from './prompts.js'
import { jsonSafe, uniqueStrings, sessionIdOf, durationOf, outerStatusOf, waitStatusFields, finalizeDelivered, sessionHeader, isMainSessionHeader, isMainSession, isDescendantAgent, collectPendingHolds } from './utils.js'
import { holdKeyOf, countPrefix, matchesHoldToken, resolveSources } from './holds.js'

export function createWaitModule(rt) {
  function makeWaitId(state) {
    state.waitCounter = (state.waitCounter ?? 0) + 1
    return `wait-${process.pid}-${Date.now()}-${state.waitCounter}`
  }

  function makeWakeId(state) {
    state.waitCounter = (state.waitCounter ?? 0) + 1
    return `wake-${process.pid}-${Date.now()}-${state.waitCounter}`
  }

  function appendWaitRecord(state, record) {
    try {
      return rt.appendRecordSafe(state, RECORD_WAIT, jsonSafe(record))
    } catch {
      return undefined
    }
  }

  function clearWaitTimer(state) {
    if (state.waitTimer !== null && state.waitTimer !== undefined) {
      try { clearTimeout(state.waitTimer) } catch { /* contained */ }
      state.waitTimer = null
    }
  }

  function clearRecheckTimer(state) {
    if (state.recheckTimer !== null && state.recheckTimer !== undefined) {
      try { clearTimeout(state.recheckTimer) } catch { /* contained */ }
      state.recheckTimer = null
    }
  }

  function clearWaitTimers(state) {
    clearWaitTimer(state)
    clearRecheckTimer(state)
  }

  function clearWaitFields(state) {
    state.waiting = false
    state.waitMode = null
    state.waitReason = null
    state.boundSources = []
    state.awaitUser = false
    state.waitDeadline = null
    state.waitTimeoutMs = null
    state.waitDeclaredAt = null
    state.waitId = null
  }

  function clearActiveWait(state, reason = 'disarm', opts = {}) {
    const active = state.activeWait
    clearWaitTimers(state)
    if (active) {
      const consumed = {
        v: 1,
        kind: 'wait',
        phase: 'consumed',
        waitId: active.waitId,
        turn: active.turn ?? state.turn,
        reason,
        time: Date.now(),
      }
      // Consumed records are often emitted from inside session/event dispatch
      // (step/start, turn/end); defer to a microtask like the turn records so
      // plugin-record publication never runs inside the append boundary.
      queueMicrotask(() => { try { appendWaitRecord(state, consumed) } catch { /* contained */ } })
    }
    state.activeWait = null
    clearWaitFields(state)
    state.pendingHolds = []
    rt.writeCheckpoint(state, 'wait-cleared')
    if (opts.emit !== false) rt.emitState(state)
  }

  function waitModeLabel(mode) {
    if (mode === 'auto') return 'auto'
    if (mode === 'await-user') return 'await-user'
    if (mode === 'timeout') return 'timeout'
    return 'explicit'
  }

  function activateWaitPlan(state, plan) {
    if (state.activeWait) clearActiveWait(state, 'disarm', { emit: false })
    const now = Date.now()
    const waitId = typeof plan.waitId === 'string' && plan.waitId.length > 0 ? plan.waitId : makeWaitId(state)
    const boundSources = uniqueStrings(plan.boundSources ?? [])
    const awaitUser = plan.awaitUser === true
    const timeoutMs = Number.isFinite(plan.timeoutMs) && plan.timeoutMs > 0 ? Math.floor(plan.timeoutMs) : 0
    const deadline = timeoutMs > 0 ? (Number.isFinite(plan.deadline) ? plan.deadline : (Number.isFinite(plan.declaredAt) ? plan.declaredAt : now) + timeoutMs) : null
    const mode = waitModeLabel(plan.mode ?? (boundSources.length > 0 ? 'explicit' : (awaitUser ? 'await-user' : 'timeout')))
    const reason = typeof plan.reason === 'string' && plan.reason.length > 0
      ? plan.reason
      : (mode === 'auto' ? 'auto-owned-holds' : (mode === 'await-user' ? 'await-user' : (mode === 'timeout' ? 'timeout-checkpoint' : 'explicit-wait')))
    const { matched } = rt.liveBoundHolds(state, boundSources)
    const active = {
      waitId,
      turn: state.turn,
      mode,
      boundSources,
      awaitUser,
      timeoutMs,
      deadline,
      reason,
      source: plan.source ?? (mode === 'auto' ? 'auto' : 'tool'),
      declaredAt: Number.isFinite(plan.declaredAt) ? plan.declaredAt : now,
    }
    state.activeWait = active
    state.waiting = true
    state.waitMode = mode
    state.waitReason = reason
    state.boundSources = [...boundSources]
    state.awaitUser = awaitUser
    state.waitTimeoutMs = timeoutMs > 0 ? timeoutMs : null
    state.waitDeadline = deadline
    state.waitDeclaredAt = active.declaredAt
    state.waitId = waitId
    state.pendingHolds = Array.isArray(plan.pendingHolds) ? [...plan.pendingHolds] : matched
    if (mode === 'auto') {
      const summary = boundSources.slice(0, 4).join(',') + (boundSources.length > 4 ? `,+${boundSources.length - 4}` : '')
      state.reason = `auto-hold:${summary}`
    } else {
      state.reason = `wait:${mode}${boundSources.length > 0 ? `:${boundSources.slice(0, 4).join(',')}` : ''}`
    }
    state.lastExit = null
    state.agent.enableTurnResidency?.({ reason: state.reason })
    appendWaitRecord(state, {
      v: 1,
      kind: 'wait',
      phase: 'declared',
      waitId,
      turn: state.turn,
      mode,
      boundSources,
      awaitUser,
      ...(timeoutMs > 0 ? { timeoutMs, deadline } : {}),
      ...(plan.reason !== undefined ? { reason } : {}),
      source: active.source,
      time: now,
    })
    rt.writeCheckpoint(state, 'wait-declared')
    rt.emitState(state)
    return active
  }

  function syntheticMessageFor(state, label, wakeId, waitId, boundSources) {
    let text
    if (label === 'wait-timeout') {
      text = '[turn-resident] 等待检查点到期（wait-timeout）。请重新评估当前任务状态（检查后台工作/子代理/用户输入）；如需继续等待，请重新调用 turn_resident_wait 并绑定仍然 live 的来源或新的 timeoutMs；如已完成，请调用 turn_resident_finish（auto 模式可用 detach:true 立即结束）。'
    } else if (label === 'lost-holds') {
      text = '[turn-resident] 宿主重启后上一等待所绑定的来源已不可用（lost-holds）。请不要假设旧等待仍在继续：重新核对仍然 live 的来源并重新调用 turn_resident_wait，或调用 turn_resident_finish（auto 模式可用 detach:true）结束。'
    } else {
      text = '[turn-resident] 等待源已结束（holds-gone）：此前绑定的等待源均已不再活动，且没有产生可用的新消息。请重新评估当前任务：如需继续等待，调用 turn_resident_wait 绑定仍然 live 的来源/awaitUser/timeoutMs；如已完成，调用 turn_resident_finish（auto 模式可用 detach:true 立即结束）；如仍需后台工作请先发起再等待。'
    }
    return createUserMessage({
      content: [{ type: 'text', text }],
      source: {
        kind: 'turn-resident/wait',
        form: 'notice',
        label,
        summary: label,
        wakeId,
        ...(waitId ? { waitId } : {}),
        ...(boundSources && boundSources.length > 0 ? { boundSources: [...boundSources] } : {}),
        turn: state.turn,
        synthetic: true,
      },
    })
  }

  function injectSyntheticWake(state, label, info = {}) {
    if (info.counted !== true) state.emptyWakeCount = (state.emptyWakeCount ?? 0) + 1
    const now = Date.now()
    const active = state.activeWait
    const waitId = info.waitId ?? active?.waitId ?? null
    const boundSources = uniqueStrings(info.boundSources ?? active?.boundSources ?? [])
    if (state.emptyWakeCount > MAX_EMPTY_WAKES) {
      clearActiveWait(state, 'disarm', { emit: false })
      state.waitIntent = null
      state.waiting = false
      state.finishDetach = false
      state.lastExit = 'wait-empty-wake-limit'
      state.reason = 'wait-empty-wake-limit'
      try { state.agent.disableTurnResidency?.('wait-empty-wake-limit') } catch { /* fail-open */ }
      const wakeId = makeWakeId(state)
      appendWaitRecord(state, {
        v: 1,
        kind: 'wake',
        phase: 'empty-limit',
        wakeId,
        turn: state.turn,
        ...(waitId ? { waitId } : {}),
        label: 'empty-limit',
        boundSources,
        synthetic: false,
        time: now,
      })
      state.recentWake = {
        kind: 'empty-limit',
        label: 'empty-limit',
        at: now,
        turn: state.turn,
        ...(waitId ? { waitId } : {}),
        synthetic: false,
        emptyWakeCount: state.emptyWakeCount,
      }
      rt.emitState(state)
      return { injected: false, limit: true }
    }
    if (active) clearActiveWait(state, 'synthetic', { emit: false })
    state.waitIntent = null
    state.waiting = false
    state.pendingHolds = []
    const wakeId = makeWakeId(state)
    const message = syntheticMessageFor(state, label, wakeId, waitId, boundSources)
    const phase = label === 'holds-gone' ? 'all-gone' : (label === 'wait-timeout' ? 'timeout' : label)
    appendWaitRecord(state, {
      v: 1,
      kind: 'wake',
      phase,
      wakeId,
      turn: state.turn,
      ...(waitId ? { waitId } : {}),
      label: label === 'holds-gone' ? 'holds-gone' : label,
      boundSources,
      synthetic: true,
      messageId: message.id,
      time: now,
    })
    state.recentWake = {
      kind: phase,
      label,
      at: now,
      turn: state.turn,
      ...(waitId ? { waitId } : {}),
      synthetic: true,
      emptyWakeCount: state.emptyWakeCount,
    }
    try {
      state.agent.steer(message)
    } catch (error) {
      rt.failOpen(state, 'error', { reason: `wait-synthetic-inject-failed: ${String(error)}` })
      return { injected: false, error: String(error) }
    }
    rt.emitState(state)
    return { injected: true, wakeId, messageId: message.id }
  }

  function scheduleRecheck(state, waitId) {
    const delay = rt.waitRecheckMs()
    if (!(delay > 0)) return
    const timer = setTimeout(() => {
      state.recheckTimer = null
      try {
        const active = state.activeWait
        if (!state.turnOpen || !active || active.waitId !== waitId) return
        if (state.parkedSince === undefined) return
        const { live } = rt.liveBoundHolds(state, active.boundSources)
        if (live.length > 0) {
          scheduleRecheck(state, waitId)
          return
        }
        if (active.awaitUser || active.timeoutMs > 0) {
          // Still wakeable by the user/timer; just stop bound sources aging.
          active.boundSources = []
          state.boundSources = []
          state.pendingHolds = []
          rt.emitState(state)
          return
        }
        injectSyntheticWake(state, 'holds-gone', { waitId, counted: false, boundSources: active.boundSources })
      } catch (error) {
        rt.ctx.logger?.warn?.(`turn-resident: wait recheck failed: ${String(error)}`)
      }
    }, delay)
    if (typeof timer.unref === 'function') timer.unref()
    state.recheckTimer = timer
  }

  function scheduleWaitTimeout(state, waitId) {
    const active = state.activeWait
    if (!active || active.waitId !== waitId || !(active.timeoutMs > 0)) return
    const delay = Math.max(0, (active.deadline ?? Date.now()) - Date.now())
    const timer = setTimeout(() => {
      state.waitTimer = null
      try {
        const current = state.activeWait
        if (!state.turnOpen || !current || current.waitId !== waitId) return
        injectSyntheticWake(state, 'wait-timeout', { waitId, counted: false, boundSources: current.boundSources })
      } catch (error) {
        rt.ctx.logger?.warn?.(`turn-resident: wait timeout failed: ${String(error)}`)
      }
    }, delay)
    if (typeof timer.unref === 'function') timer.unref()
    state.waitTimer = timer
  }

  function armWaitTimers(state) {
    clearWaitTimer(state)
    clearRecheckTimer(state)
    const active = state.activeWait
    if (!active) return
    if (active.timeoutMs > 0) scheduleWaitTimeout(state, active.waitId)
    if (active.boundSources.length > 0) scheduleRecheck(state, active.waitId)
  }

  function autoParkOnOwnedHolds(state, owned) {
    state.decisionPrompted = false
    const boundSources = uniqueStrings(owned.map(holdKeyOf))
    const waitId = makeWaitId(state)
    activateWaitPlan(state, {
      waitId,
      mode: 'auto',
      boundSources,
      awaitUser: false,
      timeoutMs: 0,
      deadline: null,
      reason: 'auto-owned-holds',
      source: 'auto',
      pendingHolds: owned,
    })
  }

  function settleNoHoldStop(state) {
    clearActiveWait(state, 'disarm', { emit: false })
    state.waitIntent = null
    state.waiting = false
    if (rt.hasQueuedInput(state)) {
      rt.emitState(state)
      return
    }
    if (rt.maybeImplicitComplete(state)) return
    rt.failOpen(state, 'no-visible-completion', { reason: 'no-visible-completion' })
  }

  function evaluateAutoStop(state, payload) {
    const emptyWake = payload?.emptyWake === true
    if (emptyWake) {
      handleEmptyWake(state)
      return
    }
    const holds = rt.collectHolds(state)
    const explicit = state.waitIntent ?? null
    if (explicit) {
      state.waitIntent = null
      state.decisionPrompted = false
      const live = explicit.boundSources.filter(key => holds.some(hold => holdKeyOf(hold) === key))
      const hasWakePath = live.length > 0 || explicit.awaitUser === true || (explicit.timeoutMs > 0)
      if (!hasWakePath) {
        injectSyntheticWake(state, 'holds-gone', {
          waitId: explicit.waitId,
          counted: false,
          boundSources: explicit.boundSources,
        })
        return
      }
      const mode = live.length > 0 ? 'explicit' : (explicit.awaitUser ? 'await-user' : 'timeout')
      activateWaitPlan(state, {
        waitId: explicit.waitId,
        mode,
        boundSources: live,
        awaitUser: explicit.awaitUser === true,
        timeoutMs: explicit.timeoutMs,
        deadline: explicit.deadline,
        declaredAt: explicit.declaredAt,
        reason: explicit.reason,
        source: 'tool',
      })
      return
    }
    const owned = rt.collectOwnedHolds(state)
    if (owned.length > 0) {
      const ownedKeys = uniqueStrings(owned.map(holdKeyOf))
      // Auto-park-only holds (registered via registerHoldProbe(..., { autoParkOnly: true }))
      // always park quietly until their wake event; explicit finish/wait and natural-end
      // still take precedence.
      if (ownedKeys.some((key) => rt.isAutoParkOnlyHoldKey(key))) {
        autoParkOnOwnedHolds(state, owned)
        return
      }
      // v0.1.4: silent auto-park on owned holds (no stop-decision prompt, no
      // extra model round); auto-finish only when explicitly configured and
      // the last step is a visible pure-text reply.
      if (rt.autoFinishWhenUndecidedEnabled() && rt.maybeCompleteFromLastVisibleText(state, {
        reason: 'undecided-auto-finish',
        source: 'undecided',
        requireNoHolds: false,
      })) return
      autoParkOnOwnedHolds(state, owned)
      return
    }
    settleNoHoldStop(state)
  }

  function handleEmptyWake(state) {
    state.emptyWakeCount = (state.emptyWakeCount ?? 0) + 1
    const active = state.activeWait
    const holds = rt.collectHolds(state)
    if (active) {
      const live = active.boundSources.filter(key => holds.some(hold => holdKeyOf(hold) === key))
      const hasWakePath = live.length > 0 || active.awaitUser === true || active.timeoutMs > 0
      if (hasWakePath) {
        if (state.emptyWakeCount > MAX_EMPTY_WAKES) {
          clearActiveWait(state, 'disarm', { emit: false })
          state.waitIntent = null
          state.waiting = false
          state.lastExit = 'wait-empty-wake-limit'
          state.reason = 'wait-empty-wake-limit'
          try { state.agent.disableTurnResidency?.('wait-empty-wake-limit') } catch { /* fail-open */ }
          const wakeId = makeWakeId(state)
          appendWaitRecord(state, {
            v: 1,
            kind: 'wake',
            phase: 'empty-limit',
            wakeId,
            turn: state.turn,
            waitId: active.waitId,
            label: 'empty-limit',
            boundSources: active.boundSources,
            synthetic: false,
            time: Date.now(),
          })
          state.recentWake = {
            kind: 'empty-limit',
            label: 'empty-limit',
            at: Date.now(),
            turn: state.turn,
            waitId: active.waitId,
            synthetic: false,
            emptyWakeCount: state.emptyWakeCount,
          }
          rt.emitState(state)
          return
        }
        if (live.length !== active.boundSources.length) {
          active.boundSources = live
          state.boundSources = [...live]
        }
        state.pendingHolds = holds.filter(hold => live.includes(holdKeyOf(hold)))
        state.waiting = true
        if (active.mode === 'auto') {
          const summary = active.boundSources.slice(0, 4).join(',') + (active.boundSources.length > 4 ? `,+${active.boundSources.length - 4}` : '')
          state.reason = `auto-hold:${summary}`
        } else {
          state.reason = `wait:${active.mode}`
        }
        state.recentWake = {
          kind: 'empty',
          label: 'empty-wake',
          at: Date.now(),
          turn: state.turn,
          waitId: active.waitId,
          synthetic: false,
          emptyWakeCount: state.emptyWakeCount,
        }
        state.agent.enableTurnResidency?.({ reason: state.reason })
        rt.emitState(state)
        return
      }
      injectSyntheticWake(state, 'holds-gone', {
        waitId: active.waitId,
        counted: true,
        boundSources: active.boundSources,
      })
      return
    }
    // No active wait: preserve the t77 behavior for stale residency (re-arm
    // only when owned holds exist; otherwise disarm and end normally).
    const owned = rt.collectOwnedHolds(state)
    if (owned.length > 0) {
      const boundSources = uniqueStrings(owned.map(holdKeyOf))
      activateWaitPlan(state, {
        waitId: makeWaitId(state),
        mode: 'auto',
        boundSources,
        awaitUser: false,
        timeoutMs: 0,
        deadline: null,
        reason: 'auto-owned-holds',
        source: 'auto',
        pendingHolds: owned,
      })
      return
    }
    clearActiveWait(state, 'disarm', { emit: false })
    state.waitIntent = null
    state.waiting = false
    if (rt.hasQueuedInput(state)) {
      rt.emitState(state)
      return
    }
    if (rt.maybeImplicitComplete(state)) return
    rt.failOpen(state, 'no-visible-completion', { reason: 'empty-wake-no-visible-completion' })
  }

  function declareWaitIntent(agent, args) {
    const state = rt.byAgent.get(agent)
    const availableHolds = state ? rt.collectHolds(state) : []
    const availableActions = ['turn_resident_wait', 'turn_resident_finish']
    if (!state) return { accepted: false, reason: 'unknown-agent', availableHolds, availableActions }
    if (state.mainSession !== true) return { accepted: false, reason: 'not-main-session', availableHolds, availableActions }
    if (!rt.globalLongTurnEnabled()) return { accepted: false, reason: 'global-disabled', availableHolds, availableActions }
    if (state.draining === true) return { accepted: false, reason: 'draining', availableHolds, availableActions }
    if (!state.turnOpen) return { accepted: false, reason: 'no-open-turn', availableHolds, availableActions }
    if (state.enabled === false && !rt.isForcedTurn(state)) {
      return { accepted: false, reason: 'session-disabled', availableHolds, availableActions }
    }
    const wasResident = rt.isResidentTurn(state)
    if (wasResident && !rt.isAutoLike(state)) return { accepted: false, reason: 'not-auto-mode', availableHolds, availableActions }
    if (state.finishDetach) return { accepted: false, reason: 'finish-detached', availableHolds, availableActions }
    const sources = Array.isArray(args?.sources)
      ? args.sources.filter(item => typeof item === 'string' && item.trim() !== '')
      : []
    const awaitUser = args?.awaitUser === true
    const rawTimeout = Number(args?.timeoutMs)
    const timeoutMs = Number.isFinite(rawTimeout) && rawTimeout > 0
      ? Math.min(Math.floor(rawTimeout), 7 * 24 * 60 * 60 * 1000)
      : 0
    const resolved = resolveSources(availableHolds, sources)
    if (resolved.unknown.length > 0) {
      return {
        accepted: false,
        reason: 'unknown-source',
        unknownSources: resolved.unknown,
        availableHolds,
        availableActions,
        hint: 'Bind only currently live holds from availableHolds (job:<id>, subagent:<sessionId>, watcher:<id>, sentinel, watcher-events, probe:<id>), awaitUser:true, or a positive timeoutMs. Do not wait on speculative future work.',
      }
    }
    if (resolved.bound.length === 0 && !awaitUser && timeoutMs === 0) {
      return {
        accepted: false,
        reason: 'no-wake-path',
        availableHolds,
        availableActions,
        hint: 'A wait needs at least one live bound source, awaitUser:true, or a one-shot timeoutMs; otherwise let the turn finish or start the background work first.',
      }
    }
    // A valid explicit wait from native standby promotes this same open turn
    // to resident before parking; invalid requests above never promote.
    if (!wasResident) {
      const promoted = rt.promoteTurn(state, 'explicit-wait', { force: false })
      if (!promoted) return { accepted: false, reason: 'standby', availableHolds, availableActions }
    }
    const now = Date.now()
    const waitId = makeWaitId(state)
    const mode = resolved.bound.length > 0 ? 'explicit' : (awaitUser ? 'await-user' : 'timeout')
    const reason = typeof args?.reason === 'string' && args.reason.trim() !== '' ? args.reason.trim().slice(0, 300) : undefined
    state.waitIntent = {
      waitId,
      declaredStep: state.lastStep,
      mode,
      boundSources: resolved.bound,
      awaitUser,
      timeoutMs,
      deadline: timeoutMs > 0 ? now + timeoutMs : null,
      reason,
      source: 'tool',
      declaredAt: now,
    }
    state.finishReminderCount = 0
    let compactionPendingDigest
    if ((state.compactionCount ?? 0) > (state.lastDigestCompactionCount ?? 0)) {
      const digest = rt.ledgerDigestFor(state, { reason: 'wait-compaction' })
      if (digest) compactionPendingDigest = { compactionCount: state.compactionCount ?? 0, ...digest }
      state.lastDigestCompactionCount = state.compactionCount ?? 0
    }
    return jsonSafe({
      accepted: true,
      waitId,
      mode,
      boundSources: resolved.bound,
      awaitUser,
      ...(timeoutMs > 0 ? { timeoutMs, deadline: state.waitIntent.deadline } : {}),
      ...(reason !== undefined ? { reason } : {}),
      availableHolds,
      ...(compactionPendingDigest ? { compactionPendingDigest } : {}),
      note: 'Wait intent recorded. The Host binds it at the end of this step; a wait with no live wake path is never parked.',
    })
  }

  function notifyHoldChanged(sessionId) {
    try {
      const sid = sessionIdOf(sessionId)
      const state = sid ? rt.bySession.get(sid) : null
      if (!state) return false
      if (!rt.globalLongTurnEnabled()) return false
      if (state.mainSession !== true) return false
      if (state.enabled === false && !rt.isForcedTurn(state)) return false
      if (state.turnOpen !== true) return false
      if (state.draining === true || state.phase === 'finalizing' || state.phase === 'completed') return false
      if (state.parkedSince === undefined) {
        // Active turn: if a declared waitIntent lost its bound probe/limits,
        // update the intent without injecting a message or calling the model.
        const intent = state.waitIntent
        if (!intent || !Array.isArray(intent.boundSources) || intent.boundSources.length === 0) return false
        const holds = rt.collectHolds(state)
        const liveIntent = intent.boundSources.filter(key => holds.some(hold => holdKeyOf(hold) === key))
        if (liveIntent.length > 0) return false
        if (intent.awaitUser === true || Number(intent.timeoutMs) > 0) {
          intent.boundSources = []
        } else {
          state.waitIntent = null
        }
        rt.emitState(state)
        return true
      }
      const active = state.activeWait
      if (!active) {
        const owned = rt.collectOwnedHolds(state)
        if (owned.length > 0) return false
        const result = injectSyntheticWake(state, 'holds-gone', { waitId: null, counted: false, boundSources: [] })
        return result?.injected === true
      }
      const { live } = rt.liveBoundHolds(state, active.boundSources)
      if (live.length > 0) {
        // Still pending: no model call; keep the recheck timer as fallback.
        if (active.boundSources.length > 0) scheduleRecheck(state, active.waitId)
        return false
      }
      if (active.awaitUser === true || active.timeoutMs > 0) {
        // Wait remains wakeable by the user or its timer; drop exhausted
        // bound sources without ending or waking the turn.
        active.boundSources = []
        state.boundSources = []
        state.pendingHolds = []
        clearRecheckTimer(state)
        rt.emitState(state)
        return true
      }
      clearRecheckTimer(state)
      const result = injectSyntheticWake(state, 'holds-gone', {
        waitId: active.waitId,
        counted: false,
        boundSources: active.boundSources,
      })
      return result?.injected === true
    } catch {
      return false
    }
  }

  return { makeWaitId, makeWakeId, appendWaitRecord, clearWaitTimer, clearRecheckTimer, clearWaitTimers, clearWaitFields, clearActiveWait, waitModeLabel, activateWaitPlan, syntheticMessageFor, injectSyntheticWake, scheduleRecheck, scheduleWaitTimeout, armWaitTimers, autoParkOnOwnedHolds, settleNoHoldStop, evaluateAutoStop, handleEmptyWake, declareWaitIntent, notifyHoldChanged }
}
