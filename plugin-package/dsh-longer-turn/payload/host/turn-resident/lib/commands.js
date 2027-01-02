import { createHash } from 'node:crypto'
/**
 * dsh-longer-turn Host core module: commands (v0.2.0, DSH 0.4.0-rc.2).
 */
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { RECORD_TURN, RECORD_EVENT, RECORD_DEGRADED, RECORD_SETTING, RECORD_COMMAND, RECORD_WAIT, RECORD_STOP, RECORD_CHECKPOINT, RECORD_FINISH, DEFAULT_ENABLED, MAX_EMPTY_WAKES, DEFAULT_WAIT_RECHECK_MS, MAX_FINISH_REMINDERS, MAX_FINISH_REJECTIONS, DEFAULT_DRAIN_TIMEOUT_MS, MAX_WAIT_TIMEOUT_MS, readPositiveEnvNumber, readNonEmptyEnvString } from './constants.js'
import { MAIN_POLICY_SECTION, MAIN_POLICY_MARKER, MAIN_POLICY_PROMPT, DRAIN_PROMPT, USER_END_PROMPT, previewOf, summarizeSource, contentTextOf, isNaturalUserEndText, HUMAN_INPUT_KINDS, BUILTIN_ASYNC_WAKE_KINDS, SYNTHETIC_CONTEXT_KINDS, SYNTHETIC_CONTEXT_FORMS } from './prompts.js'
import { jsonSafe, uniqueStrings, sessionIdOf, durationOf, outerStatusOf, waitStatusFields, finalizeDelivered, sessionHeader, isMainSessionHeader, isMainSession, isDescendantAgent, collectPendingHolds } from './utils.js'
import { holdKeyOf, countPrefix, matchesHoldToken, resolveSources } from './holds.js'

export function createCommandsModule(rt) {
  function sourceKindOf(source) {
    return source && typeof source === 'object' && typeof source.kind === 'string' ? source.kind : undefined
  }

  function sourceFormOf(source) {
    return source && typeof source === 'object' && typeof source.form === 'string' ? source.form : undefined
  }

  function isContextInjectionSource(source) {
    if (!source || typeof source !== 'object') return true
    const kind = sourceKindOf(source)
    if (kind === undefined) return true
    if (SYNTHETIC_CONTEXT_KINDS.has(kind) || kind.startsWith('plugin:')) return true
    const form = sourceFormOf(source)
    if (form !== undefined && SYNTHETIC_CONTEXT_FORMS.has(form)) return true
    return false
  }

  function isHumanInputSource(source) {
    if (isContextInjectionSource(source)) return false
    const kind = sourceKindOf(source)
    if (!HUMAN_INPUT_KINDS.has(kind)) return false
    const form = sourceFormOf(source)
    if (kind === 'user' && form !== undefined && form !== 'user') return false
    return true
  }

  function isPromotableSource(source) {
    if (isHumanInputSource(source)) return true
    if (isContextInjectionSource(source)) return false
    const kind = sourceKindOf(source)
    if (!BUILTIN_ASYNC_WAKE_KINDS.has(kind) && !rt.isRegisteredWakeSource(kind)) return false
    const form = sourceFormOf(source)
    if (form !== undefined && SYNTHETIC_CONTEXT_FORMS.has(form)) return false
    return true
  }

  function maybeHandleNaturalUserEnd(state, { source, text, wasResident }) {
    try {
      if (!state || wasResident !== true || state.turnOpen !== true) return false
      if (state.draining === true || state.phase === 'finalizing' || state.phase === 'completed' || state.finishOutcome != null) return false
      if (!rt.isResidentTurn(state)) return false
      if (sourceKindOf(source) !== 'user') return false
      if (source?.turnResidentCommand || source?.commandId) return false
      if (!isHumanInputSource(source)) return false
      if (!isNaturalUserEndText(text)) return false
      if (state.userEndPending === true) return true
      state.userEndPending = true
      // Runs outside the session-append publication boundary: finishAgent
      // appends plugin records and the notice is a session message append.
      queueMicrotask(async () => {
        state.userEndPending = false
        try {
          if (!rt.globalLongTurnEnabled() || state.turnOpen !== true) return
          if (state.draining === true || state.phase === 'finalizing' || state.phase === 'completed' || state.finishOutcome != null) return
          if (!rt.isResidentTurn(state)) return
          const result = await rt.finishAgent(state.agent, { outcome: 'complete', reason: 'user-natural-end', source: 'user-end' })
          if (!result || result.accepted !== true) return
          // Clear waits/holds so this completed turn cannot be parked or woken
          // by a stale hold; normal completion (no draining / stopRequested).
          rt.clearWaitTimers(state)
          rt.retireHoldsForStop(state)
          const notice = createUserMessage({
            content: [{ type: 'text', text: USER_END_PROMPT }],
            source: { kind: 'turn-resident/user-end', form: 'notice', label: 'user-end', summary: 'user-end' },
          })
          try {
            state.agent.steer(notice)
          } catch (error) {
            rt.failOpen(state, 'error', { reason: `user-end-notice-failed: ${String(error)}` })
            return
          }
          rt.writeCheckpoint(state, 'user-natural-end')
          rt.emitState(state)
        } catch { /* contained */ }
      })
      return true
    } catch {
      return false
    }
  }

  function handleSessionEvent(state, event) {
    if (typeof event?.type === 'string' && event.type.startsWith('compaction/')) {
      // Passive only: count and persist the checkpoint, never inject a
      // user/steer/followup message or wake the model on compaction.
      state.compactionCount = (state.compactionCount ?? 0) + 1
      state.checkpointLastSeq = event.seq ?? state.checkpointLastSeq
      rt.writeCheckpoint(state, `compaction:${event.type}`)
      rt.emitState(state)
      return
    }
    if (event.type === RECORD_SETTING) {
      rt.applySettingRecord(state, event)
      return
    }
    // /long-turn force detection must run even while the session switch is
    // OFF: an armed one-shot or a long-turn-command task message forces only
    // this turn; the persistent switch stays untouched.
    if (event.type === 'user/message') {
      rt.applyLongTurnForce(state, event, state.enabled === false ? 'off-forced' : 'auto-forced')
    }
    const forcedOffActive = state.enabled === false && rt.isForcedTurn(state)
    const pluginAvailable = state.mainSession === true && rt.globalLongTurnEnabled()
    if (!pluginAvailable || (state.enabled === false && !forcedOffActive)) {
      // OFF/child is fail-open: keep only minimal turn timing bookkeeping.
      if (event.type === 'turn/start' && event.data && typeof event.data.turn === 'number') {
        state.turn = event.data.turn
        state.openTurn = event.data.turn
        state.turnStartedAt = event.time
        state.turnEndedAt = null
        state.turnEndReason = null
        state.turnResident = false
        state.turnAuto = false
        state.turnForced = false
        state.forcedTurn = null
        state.promptTurn = event.data.turn
        state.promptActive = false
        state.pendingHolds = []
        state.turnMarkerFor = null
        state.turnOpen = true
        rt.clearWaitTimers(state)
        rt.clearDrainTimer(state)
        state.draining = false
        state.waitIntent = null
        state.activeWait = null
        rt.clearWaitFields(state)
        state.finishDetach = false
        state.finishOutcome = null
        state.finishDeclaredAt = null
        state.finishDetached = false
        state.finishReminderCount = 0
        state.finishRejectCount = 0
        state.decisionPrompted = false
        state.emptyWakeCount = 0
        state.lastStep = null
        state.turnBaseline = null
      } else if (event.type === 'turn/end' && event.data && typeof event.data.turn === 'number') {
        rt.clearWaitTimers(state)
        rt.clearDrainTimer(state)
        state.draining = false
        state.waitIntent = null
        if (state.activeWait) rt.clearActiveWait(state, 'turn-end', { emit: false })
        rt.clearWaitFields(state)
        state.finishDetach = false
        state.finishReminderCount = 0
        state.finishRejectCount = 0
        state.decisionPrompted = false
        state.lastStep = null
        state.turnBaseline = null
        state.turn = event.data.turn
        state.turnEndedAt = event.time
        state.turnEndReason = event.data?.reason?.kind ?? 'unknown'
        state.turnOpen = false
        state.parkedSince = undefined
        state.turnForced = false
        state.forcedTurn = null
        state.decisionPrompted = false
      }
      return
    }
    switch (event.type) {
      case 'turn/start': {
        const turn = event.data.turn
        state.turn = turn
        state.openTurn = turn
        state.turnOpen = true
        state.turnStartedAt = event.time
        state.turnEndedAt = null
        state.turnEndReason = null
        // Every eligible main turn starts in native straight-through standby.
        state.turnResident = false
        state.turnAuto = false
        state.turnForced = false
        state.forcedTurn = null
        state.turnPromoted = false
        state.turnPromoteReason = null
        state.turnSawInitialInput = false
        state.goalInfo = null
        state.outputs = []
        state.rounds = []
        state.pendingHolds = []
        rt.clearWaitTimers(state)
        rt.clearDrainTimer(state)
        state.draining = false
        state.drainRequestedAt = null
        state.drainReason = null
        state.drainSource = null
        state.drainOutcome = null
        state.stopRequested = false
        state.drainInstructionSent = false
        state.drainFallbackSummary = null
        state.drainFallbackReason = null
        state.waitIntent = null
        state.activeWait = null
        rt.clearWaitFields(state)
        state.finishDetach = false
        state.finishOutcome = null
        state.finishDeclaredAt = null
        state.finishDetached = false
        state.finishReminderCount = 0
        state.finishRejectCount = 0
        state.decisionPrompted = false
        state.emptyWakeCount = 0
        state.lastStep = null
        state.turnBaseline = null
        state.ledger = []
        state.stepSources = new Map()
        state.reportDraft = null
        state.postFinishToolCalls = false
        state.turnMarkerFor = null
        state.lastDigestCompactionCount = state.compactionCount ?? 0
        // Prompt prefix is frozen for the whole turn at turn/start. A forced
        // hint/arm set before the turn starts makes the OFF forced turn eligible;
        // config/toggle changes only take effect at the next turn/start.
        state.promptTurn = turn
        state.promptActive = state.enabled !== false || state.pendingForcedHint != null || state.pendingArmed != null
        state.mode = state.enabled === false ? 'off' : 'auto'
        try { state.agent.disableTurnResidency?.('standby-evaluate') } catch { /* fail-open */ }
        try { rt.captureTurnBaseline(state) } catch { /* fail-open */ }
        const degraded = state.pendingDegraded
        state.pendingDegraded = null
        const hasCheckpointRecovery = state.checkpointRecovery != null && state.checkpointDelivered !== true
        rt.setPhase(state, 'standby', { reason: state.promptActive ? 'standby' : 'off' })
        if (degraded || hasCheckpointRecovery) {
          queueMicrotask(() => {
            try {
              // A structured checkpoint replaces the bare degraded notice: one
              // recovery context only, not both.
              if (degraded && !hasCheckpointRecovery) {
                const notice = createUserMessage({
                  content: [{
                    type: 'text',
                    text: `[turn-resident] 宿主重启使上一轮（turn ${degraded.lostTurn}）无法保持同一 turn；本 turn ${turn} 是新的 turn，不再属于原 turn。常驻等待已重新启用，watcher 注册与未处理事件需由 watcher 服务恢复。`,
                  }],
                  source: { kind: 'turn-resident-degraded', form: 'notice', lostTurn: degraded.lostTurn, newTurn: turn },
                })
                state.agent.steer(notice)
              }
              if (state.checkpointRecovery != null && state.checkpointDelivered !== true) {
                rt.injectCheckpointRecovery(state)
              }
            } catch (error) {
              rt.ctx.logger?.warn?.(`turn-resident: recovery notice failed: ${String(error)}`)
            }
          })
        }
        return
      }
      case 'step/start': {
        state.openStep = event.data.step
        state.lastStep = event.data.step
        state.checkpointLastSeq = event.seq ?? state.checkpointLastSeq
        if (state.activeWait) rt.clearActiveWait(state, 'step', { emit: false })
        state.waiting = false
        return
      }
      case 'step/end': {
        state.openStep = null
        state.checkpointLastSeq = event.seq ?? state.checkpointLastSeq
        rt.maybePromoteForHolds(state, 'step-end')
        if (state.turnResident === true || state.draining === true) rt.writeCheckpoint(state, 'round-end')
            return
      }
      case 'user/message': {
        const { message, source, kind } = rt.messageSource(event)
        const sourceKind = typeof source?.kind === 'string' ? source.kind : undefined
        if (sourceKind && sourceKind !== 'runtime-context' && sourceKind !== 'turn-resident/wait') {
          state.emptyWakeCount = 0
        }
        if (sourceKind && sourceKind !== 'runtime-context' && sourceKind !== 'turn-resident/reminder') {
          state.finishReminderCount = 0
        }
        // Only genuine user/async input clears a wait intent. Synthetic context
        // snapshots injected for the next step (time-context, runtime-context,
        // instructions, mnemon, ...) must not erase a wait declared in the
        // previous step; otherwise a timeout-only wait is lost before the stop
        // boundary and turns into a reminder/finish.
        if (sourceKind && !isContextInjectionSource(source)) state.waitIntent = null
        const turn = state.openTurn
        const step = state.openStep
        if (turn != null && step != null) {
          const key = `${turn}:${step}`
          if (sourceKind && !isContextInjectionSource(source) && !state.stepSources.has(key)) {
            state.stepSources.set(key, source)
          }
        }
        if (state.turnOpen) {
          const text = contentTextOf(message)
          const human = isHumanInputSource(source)
          const promotable = isPromotableSource(source)
          const wasResidentForEnd = rt.isResidentTurn(state) && state.draining !== true
            && state.phase !== 'finalizing' && state.phase !== 'completed'
          if (!state.goalInfo && human && text.length > 0) {
            state.goalInfo = {
              messageId: typeof message?.id === 'string' ? message.id : undefined,
              digest: createHash('sha256').update(text).digest('hex').slice(0, 16),
              preview: text.slice(0, 200),
              at: event.time ?? Date.now(),
            }
          }
          if (human) {
            state.decisionPrompted = false
            if (!state.turnSawInitialInput) {
              // The first genuine human input opens a native standby turn.
              state.turnSawInitialInput = true
            } else if (state.turnResident !== true && !rt.isForcedTurn(state)) {
              // A later human steer/queued followup during the open turn
              // promotes it to resident.
              rt.promoteTurn(state, 'human-steer')
            }
          } else if (promotable) {
            // An async wake/hold source (watcher/sentinel/job/subagent/team
            // message/webhook) promotes an open standby turn.
            if (!state.turnSawInitialInput) state.turnSawInitialInput = true
            if (state.turnResident !== true && !rt.isForcedTurn(state)) {
              rt.promoteTurn(state, `promote:${sourceKind}`)
            }
          }
          if (maybeHandleNaturalUserEnd(state, { source, text, wasResident: wasResidentForEnd })) return
          rt.maybePromoteForHolds(state, 'user-message')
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
        if (toolCallCount > 0) state.decisionPrompted = false
        const visibleText = content.filter(block => block.type === 'text' && typeof block.text === 'string').map(block => block.text).join('\n')
        if ((state.phase === 'finalizing' || state.phase === 'draining') && toolCallCount > 0 && (rt.isResidentTurn(state) || state.phase === 'draining')) {
          state.postFinishToolCalls = true
        }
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
        if (sourceKind !== undefined) ledgerEntry.sourceKind = sourceKind
        if (sourceSummary !== undefined) ledgerEntry.sourceSummary = sourceSummary
        state.ledger.push(ledgerEntry)
        state.checkpointLastSeq = event.seq ?? state.checkpointLastSeq
        {
          const paths = rt.extractOutputPaths(visibleText)
          for (const p of paths) if (!state.outputs.includes(p)) state.outputs.push(p)
          state.rounds.push({
            step: data.step,
            turn: data.turn,
            at: event.time,
            hasVisibleText,
            toolCallCount,
            textPreview: previewOf(content).slice(0, 300),
            outputs: paths,
          })
          if (state.rounds.length > 60) state.rounds = state.rounds.slice(-60)
          if (state.phase === 'draining' && toolCallCount > 0) state.postFinishToolCalls = true
          if (state.turnResident === true || state.draining === true || state.phase === 'draining') {
            rt.writeCheckpoint(state, 'round-end')
          }
        }
        if (state.phase === 'finalizing' || state.phase === 'draining') {
          state.reportDraft = {
            turn: data.turn,
            step: data.step,
            seq: event.seq,
            messageId: data.message.id,
            hasVisibleText,
            hasReasoning,
            toolCallCount,
            time: event.time,
            ...(sourceKind !== undefined ? { sourceKind } : {}),
          }
        }
        return
      }
      case 'turn/end': {
        const reason = event.data.reason
        state.turnEndedAt = event.time
        state.turnEndReason = typeof reason?.kind === 'string' ? reason.kind : 'unknown'
        state.checkpointLastSeq = event.seq ?? state.checkpointLastSeq
        rt.clearWaitTimers(state)
        rt.clearDrainTimer(state)
        state.draining = false
        state.drainInstructionSent = false
        if (state.activeWait) rt.clearActiveWait(state, 'turn-end', { emit: false })
        state.waitIntent = null
        rt.clearWaitFields(state)
        state.finishDetach = false
        state.lastStep = null
        state.turnBaseline = null
        state.turnOpen = false
        state.openStep = null
        state.parkedSince = undefined
        const forcedOff = state.enabled === false && rt.isForcedTurn(state)
        if (forcedOff) {
          state.turnForced = false
          state.forcedTurn = null
          state.pendingHolds = []
          state.mode = 'off'
          try { state.agent.disableTurnResidency?.('force-expire') } catch { /* fail-open */ }
        } else if (rt.isForcedTurn(state)) {
          state.turnForced = false
          state.forcedTurn = null
        }
        const meaningful = state.turnResident === true || state.turnPromoted === true
          || state.stopRequested === true || state.drainOutcome != null
        if (meaningful) rt.writeCheckpoint(state, 'turn-end')
        if (reason?.kind === 'completed' && state.phase === 'completed') {
          state.pendingHolds = []
          try { state.agent.disableTurnResidency?.('turn-complete') } catch { /* fail-open */ }
          if (forcedOff || state.enabled === false) {
            state.mode = 'off'
            rt.setPhase(state, 'off', { reason: state.drainOutcome === 'summarized' ? 'drain-summarized' : 'turn-completed' })
          } else {
            state.mode = 'auto'
            rt.setPhase(state, 'standby', { reason: state.drainOutcome === 'summarized' ? 'drain-summarized' : 'turn-completed' })
          }
          return
        }
        if (reason?.kind === 'aborted') {
          state.pendingHolds = []
          state.turnResident = false
          state.turnAuto = false
          try { state.agent.disableTurnResidency?.('turn-aborted') } catch { /* fail-open */ }
          if (state.mainSession === true && rt.globalLongTurnEnabled() && state.enabled !== false) {
            state.mode = 'auto'
            rt.setPhase(state, 'standby', {
              reason: state.drainOutcome === 'forced' ? 'drain-forced' : 'turn-aborted',
              ...(state.drainOutcome === 'forced' ? { lastExit: 'stopped' } : {}),
            })
          } else {
            rt.failOpen(state, 'cancelled', { reason: 'turn-aborted' })
          }
          return
        }
        if (reason?.kind === 'error') {
          rt.failOpen(state, 'error', { reason: 'turn-error' })
          return
        }
        if (state.mode === 'auto' && state.phase !== 'off' && state.phase !== 'degraded' && state.phase !== 'standby') {
          if (state.phase === 'finalizing' || state.phase === 'draining') {
            rt.failOpen(state, 'error', { reason: 'turn-ended-unqualified' })
          } else {
            state.pendingHolds = []
            try { state.agent.disableTurnResidency?.('auto-evaluate') } catch { /* fail-open */ }
            rt.setPhase(state, 'standby')
          }
          return
        }
        if (forcedOff) {
          rt.setPhase(state, 'off', { reason: 'long-turn-force-expired' })
          return
        }
        rt.emitState(state)
        return
      }
      default: {
        state.checkpointLastSeq = event.seq ?? state.checkpointLastSeq
        // Hot-path gate: skip full hold scans on streaming/telemetry/metadata events.
        const evType = typeof event?.type === 'string' ? event.type : ''
        if (evType && !evType.startsWith('compaction/') && !/(?:delta|chunk|title|usage|telemetry|metrics|heartbeat|progress)$/i.test(evType)) {
          rt.maybePromoteForHolds(state, `event:${evType}`)
        }
        return
      }
    }
  }

  function longTurnCommandHandler(invocation) {
    try {
      const agent = invocation?.agent
      if (!agent) return { kind: 'error', text: '/long-turn requires a live session agent.' }
      let state = rt.byAgent.get(agent)
      if (!state) {
        rt.attach(agent, 'manual')
        state = rt.byAgent.get(agent)
      }
      if (!state) return { kind: 'error', text: '/long-turn could not attach to this session.' }
      if (state.mainSession !== true) {
        return { kind: 'error', text: '/long-turn is only available in main/root sessions; child/subagent sessions run normal turns.' }
      }
      if (!rt.globalLongTurnEnabled()) {
        return { kind: 'error', text: '/long-turn is disabled because the global long-turn setting is off.' }
      }
      const text = typeof invocation.rawInput === 'string' ? invocation.rawInput.trim() : ''
      if (text.length === 0) {
        const result = rt.armLongTurn(state, typeof invocation.commandId === 'string' ? invocation.commandId : undefined)
        if (result.reason === 'persist-failed') {
          return { kind: 'error', text: '/long-turn could not persist its one-shot arm; no message was sent.' }
        }
        if (result.already) {
          return { kind: 'success', text: 'Long-turn mode is already armed for the next user message in this session.' }
        }
        return {
          kind: 'success',
          text: 'Long-turn mode armed: the next user message in this session will run as a forced long-turn turn only (the session switch is not changed).',
        }
      }
      const message = createUserMessage({
        content: [{ type: 'text', text }],
        source: {
          kind: 'user',
          form: 'user',
          ...(typeof invocation.commandId === 'string' ? { commandId: invocation.commandId } : {}),
          turnResidentCommand: 'long-turn',
        },
      })
      const busy = state.turnOpen === true || agent.status === 'running' || agent.status === 'parked'
      // Prompt-layer hint: the forced turn's system prompt must already carry
      // the round-report style contract before the first step's system prompt
      // is assembled (force is confirmed later on user/message). Active only
      // after the hinted turn ends/starts a new turn number.
      state.pendingForcedHint = {
        kind: 'task',
        messageId: message.id,
        ...(typeof invocation.commandId === 'string' ? { commandId: invocation.commandId } : {}),
        turnAtHint: state.turn,
      }
      try {
        // Busy/open turn: join the SAME turn as a normal user (steering) bubble
        // instead of opening a new turn. Idle: followup starts a forced turn.
        if (busy) agent.steer(message)
        else agent.followup(message)
      } catch (error) {
        return { kind: 'error', text: `/long-turn could not submit the task: ${String(error)}` }
      }
      return {
        kind: 'success',
        text: busy
          ? 'Long-turn task added to the current turn as a normal user steering message; this turn is forced to long-turn mode only (the session switch is not changed).'
          : 'Long-turn task submitted: this turn is forced to long-turn mode only (the session switch is not changed).',
      }
    } catch (error) {
      return { kind: 'error', text: `/long-turn failed: ${String(error)}` }
    }
  }

  function mainPolicyActiveForSession(session) {
    if (!session || typeof session.id !== 'string') return false
    const state = rt.bySession.get(session.id)
    if (!state) return false
    if (state.mainSession !== true) return false
    if (state.turnOpen || state.turnStartedAt != null) {
      // Frozen at turn/start for the lifetime of the turn (including a global
      // OFF that fails the turn open): never rewrite the system prefix mid-turn.
      if (state.promptTurn === state.turn) return state.promptActive === true
    }
    if (!rt.globalLongTurnEnabled()) return false
    if (state.pendingForcedHint && state.pendingForcedHint.turnAtHint !== state.turn) return true
    return state.enabled !== false && state.mode === 'auto'
  }

  function findMainParentInfo(agent) {
    try {
      let header = sessionHeader(agent?.session)
      let parentId = typeof header?.parentSession === 'string' ? header.parentSession : undefined
      const seen = new Set()
      while (typeof parentId === 'string' && parentId.length > 0 && !seen.has(parentId)) {
        seen.add(parentId)
        const state = rt.bySession.get(parentId)
        const session = state?.session ?? rt.ctx.sessions?.get?.(parentId)
        const parentHeader = sessionHeader(session)
        const isMain = state ? state.mainSession === true : isMainSessionHeader(parentHeader)
        if (isMain) return { sessionId: parentId, state: state ?? null }
        parentId = typeof parentHeader?.parentSession === 'string' ? parentHeader.parentSession : undefined
      }
    } catch { /* contained */ }
    return null
  }

  function resolveParentMainAgent(agent) {
    const parent = findMainParentInfo(agent)
    if (!parent) return null
    let targetAgent = parent.state?.agent ?? null
    if (targetAgent === null) {
      try {
        const raw = typeof rt.ctx.agents?.list === 'function' ? rt.ctx.agents.list() : []
        const list = Array.isArray(raw) ? raw : [...raw]
        targetAgent = list.find(item => item?.session?.id === parent.sessionId) ?? null
      } catch { /* contained */ }
    }
    if (targetAgent === null) return null
    return { state: parent.state, agent: targetAgent, sessionId: parent.sessionId }
  }

  function registerToolsAndCommands() {
    const toolDisposers = []
    try {
      toolDisposers.push(rt.ctx.tools.register(defineTool({
        name: 'turn_resident_finish',
        host: 'independent',
        description: 'Explicitly finish a RESIDENT main-agent long turn and produce its final report. Call only when the user request is fully complete (outcome:"complete") or a major gate needs user sign-off (outcome:"gate"); an ordinary assistant reply does not end a resident long turn. In native STANDBY this tool is rejected (not needed: reply normally to end). Calling it enters finalizing in the same turn: your VERY NEXT assistant response must be the visible final report as PURE TEXT with NO tool calls; it is validated and sealed as the final answer. For complete, synthesize ALL of the work, results, deliverables and unresolved items of THIS long turn only; do not re-summarize earlier completed long turns (mention earlier context only if changed or needed). For gate, explain the major gate, options, recommendation, and small decisions already made. Write natural user-facing prose in the user\'s language and tone; do NOT open with or wrap it in a fixed boilerplate label such as "Final Summary" or its Chinese equivalent; use meaningful headings only when helpful. detach:true records that remaining live holds should be ignored (live background work is not killed) and still requires the final report. The tool result includes a compact ledgerDigest scoped to this long turn only (currentTurn/scope; bounded step previews/outputs/counts) so the final pure-text report still covers earlier work in this turn after context compaction.',
        parameters: {
          outcome: {
            type: 'string',
            enum: ['complete', 'gate'],
            description: 'complete: user request fully done, deliver final results/deliverables. gate: major gate needing user decision, deliver gate/options/recommendation/small decisions.',
          },
          detach: {
            type: 'boolean',
            description: 'Optional: ignore remaining live owned holds when finishing; live background work keeps running and the pure-text final summary is still required.',
          },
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
              code: { type: 'string' },
              message: { type: 'string' },
              retryAfterMs: { type: 'number' },
              review: { type: 'object', additionalProperties: true },
              turn: { type: 'number' },
              reason: { type: 'string' },
              protocol: { type: 'string' },
              detach: { type: 'boolean' },
              outcome: { type: 'string' },
              instruction: { type: 'string' },
              ledgerDigest: { type: 'object', additionalProperties: true },
            },
          },
          render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
        },
        async execute(args, exec) {
          const agent = exec?.agent
          if (!agent) return { accepted: false, reason: 'no-agent' }
          return jsonSafe(await rt.finishAgent(agent, args ?? {}))
        },
      })))

      toolDisposers.push(rt.ctx.tools.register(defineTool({
        name: 'turn_resident_wait',
        host: 'independent',
        description: 'Declare an explicit wait at the next stop of this long turn. Default auto mode already waits for turn-owned live holds; use this only when you need to wait for user input (awaitUser:true), a one-shot deadline checkpoint (timeoutMs), or a specific subset of currently live sources (sources). It never parks without a wake path: sources must match live holds now (job:<id>, subagent:<sessionId>, watcher:<id>, sentinel, watcher-events, probe:<id>, or a full pendingHolds entry); unknown/settled sources, speculative future work, and empty waits are rejected with availableHolds/actions. A valid explicit wait from a native standby main-session turn promotes that same turn to resident (no extra calls or reminders). After every wake re-evaluate the task instead of predicting future operations; call again if another wait is needed.',
        parameters: {
          sources: {
            type: 'array',
            description: 'Live source tokens to bind (subset of currently live holds), e.g. ["job:abc"], ["subagent:session-..."], ["watcher:w1"], ["sentinel"].',
            items: { type: 'string' },
          },
          awaitUser: {
            type: 'boolean',
            description: 'Wait for the next user message in this same turn.',
          },
          timeoutMs: {
            type: 'number',
            description: 'One-shot deadline checkpoint in milliseconds (no polling; fires once and wakes the same turn).',
          },
          reason: {
            type: 'string',
            description: 'Optional short wait reason shown in status/UI.',
          },
        },
        output: {
          schema: {
            type: 'object',
            additionalProperties: true,
            properties: {
              accepted: { type: 'boolean', required: true },
              waitId: { type: 'string' },
              mode: { type: 'string' },
              boundSources: { type: 'array', items: { type: 'string' } },
              awaitUser: { type: 'boolean' },
              timeoutMs: { type: 'number' },
              deadline: { type: 'number' },
              reason: { type: 'string' },
              availableHolds: { type: 'array', items: { type: 'string' } },
              availableActions: { type: 'array', items: { type: 'string' } },
              unknownSources: { type: 'array', items: { type: 'string' } },
              hint: { type: 'string' },
              compactionPendingDigest: { type: 'object', additionalProperties: true },
              note: { type: 'string' },
            },
          },
          render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
        },
        async execute(args, exec) {
          const agent = exec?.agent
          if (!agent) return { accepted: false, reason: 'no-agent', availableHolds: [], availableActions: [] }
          return jsonSafe(rt.declareWaitIntent(agent, args ?? {}))
        },
      })))

      toolDisposers.push(rt.ctx.tools.register(defineTool({
        name: 'turn_resident_status',
        host: 'independent',
        description: 'Read-only diagnostic: report turn-resident mode, phase (standby/active/parked/finalizing/draining), turn, standby/promotion flags, wait state, draining/stop state, checkpoint/compaction indicators and ledger for this session.',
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
              ledgerDigest: { type: 'object', additionalProperties: true },
            },
          },
          render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
        },
        async execute(_args, exec) {
          const agent = exec?.agent
          if (!agent) return { sessionId: '', mode: 'off', phase: 'off', ledger: [] }
          const state = rt.byAgent.get(agent)
          const status = rt.statusOf(agent.session.id)
          const digest = state ? rt.ledgerDigestFor(state, { reason: 'status' }) : null
          if (state) state.lastDigestCompactionCount = state.compactionCount ?? 0
          return jsonSafe(digest ? { ...status, ledgerDigest: digest } : status)
        },
      })))
    } catch (error) {
      rt.ctx.logger?.warn?.(`turn-resident: tool registration failed: ${String(error)}`)
    }

    if (typeof rt.ctx.inject === 'function') {
      try {
        rt.ctx.inject(['commands'], (commandCtx) => {
          commandCtx.effect(function* () {
            yield commandCtx.commands.register({
              name: 'long-turn',
              description: 'Run a task as a forced long-turn turn (or arm the next user message); works even when the session switch is off',
              input: { hint: '<task text>' },
              handler: longTurnCommandHandler,
            })
          }, 'turn-resident: /long-turn command')
        })
      } catch (error) {
        rt.ctx.logger?.warn?.(`turn-resident: /long-turn command registration failed: ${String(error)}`)
      }
    }
    return toolDisposers
  }

  return { sourceKindOf, sourceFormOf, isContextInjectionSource, isHumanInputSource, isPromotableSource, maybeHandleNaturalUserEnd, handleSessionEvent, longTurnCommandHandler, mainPolicyActiveForSession, findMainParentInfo, resolveParentMainAgent, registerToolsAndCommands }
}
