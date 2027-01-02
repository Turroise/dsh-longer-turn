/**
 * dsh-longer-turn Host core module: checkpoint (v0.2.0, DSH 0.4.0-rc.2).
 */
import { mkdirSync, writeFileSync, renameSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createHash } from 'node:crypto'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { RECORD_TURN, RECORD_EVENT, RECORD_DEGRADED, RECORD_SETTING, RECORD_COMMAND, RECORD_WAIT, RECORD_STOP, RECORD_CHECKPOINT, RECORD_FINISH, DEFAULT_ENABLED, MAX_EMPTY_WAKES, DEFAULT_WAIT_RECHECK_MS, MAX_FINISH_REMINDERS, MAX_FINISH_REJECTIONS, DEFAULT_DRAIN_TIMEOUT_MS, MAX_WAIT_TIMEOUT_MS, readPositiveEnvNumber, readNonEmptyEnvString } from './constants.js'
import { MAIN_POLICY_SECTION, MAIN_POLICY_MARKER, MAIN_POLICY_PROMPT, DRAIN_PROMPT, USER_END_PROMPT, previewOf, summarizeSource, contentTextOf, isNaturalUserEndText, HUMAN_INPUT_KINDS, BUILTIN_ASYNC_WAKE_KINDS, SYNTHETIC_CONTEXT_KINDS, SYNTHETIC_CONTEXT_FORMS } from './prompts.js'
import { jsonSafe, uniqueStrings, sessionIdOf, durationOf, outerStatusOf, waitStatusFields, finalizeDelivered, sessionHeader, isMainSessionHeader, isMainSession, isDescendantAgent, collectPendingHolds } from './utils.js'
import { holdKeyOf, countPrefix, matchesHoldToken, resolveSources } from './holds.js'

export function createCheckpointModule(rt) {
  function resumeScan(state, source) {
    const session = state.session
    const agent = state.agent
    try {
      const events = session.snapshotEvents()
      let lastResidentTurn = null
      let lastAutoTurn = null
      let lastForcedTurn = null
      let lastStart = null
      let lastSetting = null
      const armRecords = new Map()
      const consumedArms = new Set()
      const forcedTurns = new Set()
      let lastArmId = null
      const waitRecords = new Map()
      const consumedWaits = new Set()
      const endByTurn = new Map()
      const endEventByTurn = new Map()
      for (const event of events) {
        if (event.type === RECORD_EVENT && event.data && typeof event.data.eventId === 'string') {
          state.delivered.set(event.data.eventId, event.data)
        } else if (event.type === RECORD_SETTING && event.data && typeof event.data.enabled === 'boolean') {
          lastSetting = event
        } else if (event.type === RECORD_COMMAND && event.data && typeof event.data === 'object') {
          if (event.data.kind === 'arm' && event.data.phase === 'armed' && typeof event.data.armId === 'string') {
            armRecords.set(event.data.armId, event.data)
            lastArmId = event.data.armId
          } else if (event.data.kind === 'force' && event.data.phase === 'applied' && event.data.forced === true) {
            if (typeof event.data.armId === 'string') consumedArms.add(event.data.armId)
            if (typeof event.data.turn === 'number') {
              forcedTurns.add(event.data.turn)
              lastForcedTurn = event.data.turn
            }
          }
        } else if (event.type === RECORD_WAIT && event.data && typeof event.data === 'object') {
          const data = event.data
          if (data.kind === 'wait' && data.phase === 'declared' && typeof data.waitId === 'string') {
            waitRecords.set(data.waitId, data)
          } else if (data.kind === 'wait' && data.phase === 'consumed' && typeof data.waitId === 'string') {
            consumedWaits.add(data.waitId)
          } else if (data.kind === 'wake' && typeof data.waitId === 'string'
            && (data.phase === 'all-gone' || data.phase === 'timeout' || data.phase === 'lost-holds' || data.phase === 'empty-limit')) {
            consumedWaits.add(data.waitId)
          }
        } else if (event.type === RECORD_TURN && event.data && typeof event.data.turn === 'number') {
          if (event.data.resident === true) {
            lastResidentTurn = event.data.turn
            if (event.data.auto === true) lastAutoTurn = event.data.turn
            if (event.data.forced === true) {
              forcedTurns.add(event.data.turn)
              lastForcedTurn = event.data.turn
            }
          }
        } else if (event.type === 'turn/start' && event.data && typeof event.data.turn === 'number') {
          lastStart = event
        } else if (event.type === 'turn/end' && event.data && typeof event.data.turn === 'number') {
          endByTurn.set(event.data.turn, event.data.reason)
          endEventByTurn.set(event.data.turn, event)
        }
      }
      if (lastSetting) {
        state.enabled = lastSetting.data.enabled
        state.enabledSource = 'session'
        state.settingTime = typeof lastSetting.data.time === 'number' ? lastSetting.data.time : lastSetting.time
        state.settingSeq = lastSetting.seq
      }
      for (const [armId, record] of armRecords) {
        if (consumedArms.has(armId)) continue
        state.pendingArmed = {
          armId,
          ...(typeof record.commandId === 'string' ? { commandId: record.commandId } : {}),
          ...(typeof record.time === 'number' ? { time: record.time } : {}),
        }
      }
      if (state.pendingArmed === null && lastArmId !== null && !consumedArms.has(lastArmId)) {
        const record = armRecords.get(lastArmId)
        if (record) state.pendingArmed = { armId: lastArmId, ...(typeof record.commandId === 'string' ? { commandId: record.commandId } : {}), ...(typeof record.time === 'number' ? { time: record.time } : {}) }
      }
      if (lastStart) {
        const lastTurn = lastStart.data.turn
        state.turn = lastTurn
        state.turnStartedAt = lastStart.time
        state.turnResident = lastTurn === lastResidentTurn
        state.turnAuto = lastTurn === lastAutoTurn
        const lastEndEvent = endEventByTurn.get(lastTurn)
        state.turnEndedAt = lastEndEvent ? lastEndEvent.time : null
        state.turnEndReason = lastEndEvent
          ? (lastEndEvent.data?.reason?.kind ?? 'unknown')
          : null
        // A forced turn that is still open after a resume keeps its per-turn
        // force; a closed forced turn expired at turn/end.
        if (lastEndEvent === undefined && forcedTurns.has(lastTurn)) {
          state.forcedTurn = lastTurn
          state.turnForced = true
          state.turnResident = true
          state.turnAuto = true
        }
      }
      if (state.mainSession === true && source === 'resume' && lastResidentTurn !== null && state.enabled !== false && rt.globalLongTurnEnabled()) {
        const ended = endByTurn.get(lastResidentTurn)
        const lost = ended === undefined || ended?.kind === 'interrupted'
        if (lost) {
          const lostAuto = lastResidentTurn === lastAutoTurn
          state.mode = lostAuto ? 'auto' : 'resident'
          state.reason = 'resumed-after-restart'
          state.pendingDegraded = { lostTurn: lastResidentTurn, reason: 'host-restart-new-turn' }
          let openWait = null
          for (const record of waitRecords.values()) {
            if (consumedWaits.has(record.waitId)) continue
            if (record.turn !== lastResidentTurn) continue
            if (openWait === null || (record.time ?? 0) >= (openWait.time ?? 0)) openWait = record
          }
          if (openWait !== null) {
            state.pendingLostWait = {
              waitId: openWait.waitId,
              turn: openWait.turn,
              boundSources: Array.isArray(openWait.boundSources) ? [...openWait.boundSources] : [],
              awaitUser: openWait.awaitUser === true,
              timeoutMs: Number(openWait.timeoutMs) || 0,
            }
          }
          if (!lostAuto && typeof agent.enableTurnResidency === 'function') {
            agent.enableTurnResidency({ reason: 'resumed-after-restart' })
          }
          const degraded = {
            v: 1,
            lostTurn: lastResidentTurn,
            reason: 'host-restart-new-turn',
            time: Date.now(),
          }
          rt.appendRecordSafe(state, RECORD_DEGRADED, degraded)
          rt.setPhase(state, 'degraded', { turn: lastResidentTurn })
          try { rt.ctx.emit('turn-resident/degraded', { sessionId: state.sessionId, ...degraded }) } catch { /* contained */ }
          return true
        }
      }
    } catch (error) {
      rt.ctx.logger?.warn?.(`turn-resident: resume scan failed: ${String(error)}`)
    }
    return false
  }

  function checkpointPath(sessionId) {
    return join(rt.checkpointRoot(), `${String(sessionId).replace(/[^A-Za-z0-9._-]/g, '_')}.json`)
  }

  function loadCheckpointFile(sessionId) {
    try {
      const raw = readFileSync(checkpointPath(sessionId), 'utf8')
      const data = JSON.parse(raw)
      if (!data || typeof data !== 'object' || data.sessionId !== sessionId) return null
      return data
    } catch {
      return null
    }
  }

  function extractOutputPaths(text) {
    if (typeof text !== 'string' || text.length === 0) return []
    const out = []
    const re = /(?:^|[\s(`'"])((?:~|\.{0,2})?\/?[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.@+-]+){1,})/g
    let match
    while ((match = re.exec(text)) !== null && out.length < 40) {
      const value = match[1].replace(/[.,;:)\]]+$/, '')
      if (value.length < 4 || value.length > 400) continue
      if (!/[./]/.test(value)) continue
      if (!out.includes(value)) out.push(value)
    }
    return out
  }

  function checkpointDigest(state, reason = 'write') {
    const holds = []
    try {
      for (const hold of rt.collectOwnedHolds(state)) holds.push(hold)
    } catch { /* contained */ }
    const outputs = []
    for (const entry of state.rounds ?? []) {
      for (const p of entry.outputs ?? []) if (!outputs.includes(p)) outputs.push(p)
    }
    for (const p of state.outputs ?? []) if (!outputs.includes(p)) outputs.push(p)
    const rounds = (state.rounds ?? []).map(entry => ({
      step: entry.step,
      turn: entry.turn,
      at: entry.at,
      hasVisibleText: entry.hasVisibleText === true,
      toolCallCount: entry.toolCallCount ?? 0,
      ...(entry.textPreview ? { preview: entry.textPreview } : {}),
    }))
    const cp = {
      v: 1,
      kind: 'resident-checkpoint',
      sessionId: state.sessionId,
      updatedAt: Date.now(),
      reason,
      turn: state.turn,
      mode: state.mode,
      phase: state.phase,
      turnOpen: state.turnOpen === true,
      turnEndReason: state.turnEndReason ?? null,
      goal: state.goalInfo ?? null,
      rounds: rounds.slice(-40),
      outputs: outputs.slice(-40),
      holds: holds.slice(0, 40),
      wait: state.waiting || state.activeWait
        ? {
            waiting: state.waiting === true,
            waitMode: state.waitMode ?? null,
            waitReason: state.waitReason ?? null,
            boundSources: [...(state.boundSources ?? [])],
            awaitUser: state.awaitUser === true,
            waitDeadline: state.waitDeadline ?? null,
            waitTimeoutMs: state.waitTimeoutMs ?? null,
          }
        : null,
      stop: {
        draining: state.draining === true,
        drainRequestedAt: state.drainRequestedAt ?? null,
        drainReason: state.drainReason ?? null,
        drainSource: state.drainSource ?? null,
        drainOutcome: state.drainOutcome ?? null,
        stopRequested: state.stopRequested === true,
        drainSummary: state.drainFallbackSummary ?? null,
      },
      finish: {
        outcome: state.finishOutcome ?? null,
        declaredAt: state.finishDeclaredAt ?? null,
        detached: state.finishDetached === true,
        reminderCount: state.finishReminderCount ?? 0,
      },
      ledgerLastSeq: state.checkpointLastSeq ?? null,
      status: {
        mode: state.mode,
        phase: state.phase,
        lastExit: state.lastExit ?? null,
        turnEndReason: state.turnEndReason ?? null,
      },
    }
    return jsonSafe(cp)
  }

  function writeCheckpoint(state, reason = 'write') {
    try {
      if (!state || state.mainSession !== true) return false
      // Trivial standby turns stay completely record/checkpoint-free.
      const meaningful = state.turnResident === true || state.turnPromoted === true
        || state.draining === true || state.stopRequested === true || state.drainOutcome != null
        || state.checkpointLoaded != null || (state.rounds?.length ?? 0) > 0
      if (!meaningful) return false
      const cp = checkpointDigest(state, reason)
      const file = checkpointPath(state.sessionId)
      mkdirSync(dirname(file), { recursive: true })
      const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
      writeFileSync(tmp, `${JSON.stringify(cp)}\n`, 'utf8')
      renameSync(tmp, file)
      state.checkpointLoaded = cp
      return true
    } catch (error) {
      rt.ctx.logger?.warn?.(`turn-resident: checkpoint write failed: ${String(error)}`)
      return false
    }
  }

  function checkpointRecoveryText(state) {
    const cp = state.checkpointRecovery
    if (!cp) return ''
    const lines = [
      `[turn-resident checkpoint recovery] Host restart/new-turn successor for session ${state.sessionId}; this is a NEW turn, not the old one. Structured checkpoint (${cp.updatedAt ? new Date(cp.updatedAt).toISOString() : 'unknown time'}):`,
      `- previous turn: ${cp.turn ?? 'unknown'} (${cp.phase ?? 'unknown'}; end=${cp.turnEndReason ?? 'none'}; reason=${cp.reason ?? 'n/a'})`,
      `- goal: ${cp.goal?.preview ?? cp.goal?.digest ?? 'not recorded'}`,
      `- completed work entries (${Array.isArray(cp.rounds) ? cp.rounds.length : 0}): ${(cp.rounds ?? []).slice(-8).map(r => `#${r.step + 1}${r.turn != null ? `(t${r.turn})` : ''}: ${String(r.preview ?? '').slice(0, 120)}`).join(' | ') || 'none'}`,
      `- outputs/deliverables: ${(cp.outputs ?? []).slice(-12).join(', ') || 'none recorded'}`,
      `- unsettled holds/watchers: ${(cp.holds ?? []).slice(0, 12).join(', ') || 'none/lost on restart'}`,
      `- wait: ${cp.wait ? JSON.stringify(cp.wait) : 'none'}`,
      `- stop: ${cp.stop ? `draining=${cp.stop.draining === true}, stopRequested=${cp.stop.stopRequested === true}, drainOutcome=${cp.stop.drainOutcome ?? 'null'}` : 'none'}`,
      `- finish: ${cp.finish ? `outcome=${cp.finish.outcome ?? 'null'}, declaredAt=${cp.finish.declaredAt ?? 'null'}` : 'none'}`,
      'Recover safely from this checkpoint: verify filesystem/process state before trusting it; do not assume old in-memory holds are still alive. If the user request was complete, call turn_resident_finish(complete) or reply normally in standby as appropriate; if a user stop was draining, give a concise recovery summary. Keep all earlier round results/outputs in the eventual final synthesis.',
    ]
    return lines.join('\n')
  }

  function injectCheckpointRecovery(state) {
    if (!state.checkpointRecovery || state.checkpointDelivered) return false
    state.checkpointDelivered = true
    const text = checkpointRecoveryText(state)
    if (!text) return false
    try {
      const message = createUserMessage({
        content: [{ type: 'text', text }],
        source: {
          kind: 'turn-resident/checkpoint',
          form: 'notice',
          label: 'checkpoint-recovery',
          summary: 'checkpoint-recovery',
          checkpointTurn: state.checkpointRecovery.turn ?? null,
        },
      })
      state.agent.steer(message)
      rt.emitState(state)
      return true
    } catch (error) {
      rt.ctx.logger?.warn?.(`turn-resident: checkpoint recovery injection failed: ${String(error)}`)
      return false
    }
  }

  return { resumeScan, checkpointPath, loadCheckpointFile, extractOutputPaths, checkpointDigest, writeCheckpoint, checkpointRecoveryText, injectCheckpointRecovery }
}
