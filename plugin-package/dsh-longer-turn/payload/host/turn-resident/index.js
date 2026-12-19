/**
 * dsh-longer-turn Host core (DSH 0.3.0-rc.4; v0.0.7 main-agent finish-only lifecycle).
 *
 * Pairs with the minimal agent-loop park patch (work/core/kernel). Keeps one
 * turn open across event-driven waits, records durable plugin:turn-resident/*
 * receipts, and runs the explicit finish -> pure-text final summary protocol
 * for main sessions (manual resident keeps the two-step report protocol).
 * Volatile Host Config: globalLongTurnEnabled + subagentDecisionProtocol.
 *
 * Contracts: work/shared/CONTRACT.md (v1),
 * work/shared/V0.0.7-LIFECYCLE-ADDENDUM.md.
 */
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { appendPluginRecord } from '@deepseek-ai/dsh-session-store'
import { defineTool } from '@deepseek-ai/dsh-tools'
import Schema from '@deepseek-ai/schemastery'

export const name = 'dsh-longer-turn'
export const inject = ['agents', 'tools', 'sessions']
/** Volatile Host settings (entry id `turn-resident`; settings/configForms live values). */
export const Config = Schema.object({
  globalLongTurnEnabled: Schema.boolean().default(true).volatile(),
  subagentDecisionProtocol: Schema.boolean().default(true).volatile(),
})

const RECORD_TURN = 'plugin:turn-resident/turn'
const RECORD_REPORT = 'plugin:turn-resident/final-report'
const RECORD_EVENT = 'plugin:turn-resident/event'
const RECORD_DEGRADED = 'plugin:turn-resident/degraded'
const RECORD_SETTING = 'plugin:turn-resident/setting'
const RECORD_COMMAND = 'plugin:turn-resident/command'
const RECORD_WAIT = 'plugin:turn-resident/wait'
const DEFAULT_ENABLED = true
const MAX_EMPTY_WAKES = 3
const DEFAULT_WAIT_RECHECK_MS = 30000
const ROUND_REPORT_STYLE_SECTION = 'turn-resident:round-report-style'
const ROUND_REPORT_STYLE_MARKER = '[turn-resident round-report-style]'
const ROUND_REPORT_STYLE_MARKER_V2 = '[turn-resident round-report-style:v2]'
const ROUND_REPORT_STYLE_MARKER_V3 = '[turn-resident finish-only-lifecycle:v3]'
const ROUND_REPORT_STYLE_PROMPT = [
  `${ROUND_REPORT_STYLE_MARKER} ${ROUND_REPORT_STYLE_MARKER_V2} ${ROUND_REPORT_STYLE_MARKER_V3} This main session is in long-turn mode. During an active long turn, treat every intermediate/internal-round visible reply as a substantive phase report, not a bare one-liner: a few sentences or 3-5 concise bullets covering what was done, the key results/findings/decisions, important outputs, and the next step or blockers. Do not dump the complete final solution, full plan/analysis, or final deliverable in an intermediate round.`,
  'Keep using whatever tools the task needs in every round: do not suppress or skip tool calls, genUI cards, tables, or other rich outputs when they are useful; this style guidance limits only visible prose verbosity, not tool usage or rich UI. Rich outputs produced in an intermediate round remain part of that internal round output.',
  'Only the final report when the turn concludes should synthesize the results of ALL internal rounds and present the complete, self-contained user-facing report: full results, details, deliverables, and anything unresolved (not merely a repeat of the last intermediate round or a pointer to earlier rounds). Intermediate rounds may say details will be consolidated at the end; do not duplicate the whole deliverable early.',
  'Long-turn ending is explicit: an ordinary assistant stop does not end this main long turn. Only `turn_resident_finish` ends it: call it with `outcome:"complete"` when the user request is fully done, or `outcome:"gate"` for a major gate needing user sign-off; the next assistant response must be the pure-text final summary (no tool calls). For an initial major gate/ambiguity, use the official `ask_user_question` card first and continue the same long turn after the answer. Small decisions are made locally or by subagents. Never use `/goal`. When delegating to subagents, tell them to follow the subagent decision protocol (small decisions autonomously; one batched [NEED_LEAD_DECISION] message only for a genuine major gate; otherwise one final handoff).',
  'This style contract does not change tool, waiting, ownership, or final-report validation semantics, and it does not apply when long-turn mode is off, to non-forced turns, or to child/subagent sessions.',
].join(' ')
const SUBAGENT_PROTOCOL_SECTION = 'turn-resident:subagent-decision-protocol'
const SUBAGENT_PROTOCOL_MARKER = '[turn-resident subagent-decision-protocol]'
const SUBAGENT_PROTOCOL_PROMPT = [
  `${SUBAGENT_PROTOCOL_MARKER} You are a child/subagent session. Make small decisions autonomously and record the options considered, the chosen path, and the reason in your handoff/final report. Do NOT send one message per question or per-status pings to the lead.`,
  'Only for a genuine major gate (destructive/irreversible action, conflicting requirements, budget/scope/architecture choice that needs user sign-off, or a blocker the lead must resolve) send ONE batched message to the lead, prefixed `[NEED_LEAD_DECISION]`, containing: context, options, your recommendation, and the small decisions you already made. Use the `turn_resident_lead_decision` tool when available.',
  'If there is no major gate, finish the delegated work and send one final handoff summary (results, deliverables, decisions/reasons, unresolved items); do not send intermediate status pings.',
].join(' ')
const MAX_FINISH_REMINDERS = 3
const MAX_FINISH_REJECTIONS = 3
const RECORD_FINISH = 'plugin:turn-resident/finish'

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
 * @param config - optional { maxReportAttempts?: number } (enabled=true is always auto mode)
 */
export function sessionHeader(session) {
  try {
    if (session && session.header && typeof session.header === 'object') return session.header
    if (session && typeof session.headerSnapshot === 'function') return session.headerSnapshot()
  } catch { /* contained */ }
  return undefined
}

/** Whether a session header belongs to a root/main session (not a subagent/child). */
export function isMainSessionHeader(header) {
  if (!header || typeof header !== 'object') return true
  if (header.origin === 'subagent') return false
  if (Number(header.delegationDepth) > 0) return false
  if (typeof header.parentSession === 'string' && header.parentSession.length > 0) return false
  return true
}

export function isMainSession(session) {
  return isMainSessionHeader(sessionHeader(session))
}

/** Whether a running agent belongs to a descendant session of sessionId (subagent / AgentTeams members). */
export function isDescendantAgent(ctx, agent, sessionId) {
  try {
    let header = sessionHeader(agent?.session)
    const seen = new Set()
    while (header && typeof header.parentSession === 'string' && header.parentSession.length > 0) {
      if (header.parentSession === sessionId) return true
      if (seen.has(header.parentSession)) return false
      seen.add(header.parentSession)
      const parentSession = ctx.sessions?.get?.(header.parentSession)
      header = sessionHeader(parentSession)
    }
  } catch { /* contained */ }
  return false
}

export function collectPendingHolds(ctx, state, holdProbes = new Map()) {
  const holds = []
  const sid = state.sessionId
  // DSH background jobs owned by this agent/session.
  try {
    const jobs = ctx.get?.('jobs')
    if (jobs && typeof jobs.list === 'function') {
      const listed = jobs.list(sid)
      const list = Array.isArray(listed) ? listed : (listed?.jobs ?? [])
      for (const job of list) {
        if (job && (job.status === 'running' || job.status === 'stopping')) holds.push(`job:${job.id ?? 'unknown'}:${job.status}`)
      }
    }
  } catch { /* probe failure must not block turn end */ }
  // Running subagent / AgentTeams descendants (parentSession chain in session header).
  try {
    let all = []
    const raw = typeof ctx.agents?.list === 'function' ? ctx.agents.list() : []
    all = Array.isArray(raw) ? raw : [...raw]
    for (const other of all) {
      if (!other || other === state.agent || other.status !== 'running') continue
      if (isDescendantAgent(ctx, other, sid)) holds.push(`subagent:${other.session?.id ?? 'unknown'}`)
    }
  } catch { /* contained */ }
  // Active watchers and undelivered watcher events for this session.
  try {
    const watchers = ctx.get?.('watchers')
    if (watchers && typeof watchers.list === 'function') {
      for (const watch of watchers.list(sid) ?? []) {
        if (watch) holds.push(`watcher:${watch.id ?? 'unknown'}`)
      }
      if (typeof watchers.eventsFor === 'function') {
        const pending = (watchers.eventsFor(sid, { pendingOnly: true }) ?? []).length
        if (pending > 0) holds.push(`watcher-events:${pending}`)
      }
    }
  } catch { /* contained */ }
  // Sentinel-compat pending fires (timeout/pattern subscriptions and
  // unconsumed sidecar fires). Consumes the optional read-only pendingFor()
  // query; falls back to per-session pending batches when present.
  try {
    const compat = ctx.get?.('sentinelCompat')
    if (compat) {
      let pending = 0
      if (typeof compat.pendingFor === 'function') {
        const value = compat.pendingFor(sid)
        pending = Array.isArray(value) ? value.length : (typeof value === 'number' ? value : (value?.pending ?? value?.count ?? 0))
      } else if (Array.isArray(compat.pendingBatches)) {
        pending = compat.pendingBatches.filter(batch => batch && batch.sessionId === sid).length
      }
      if (pending > 0) holds.push(`sentinel:${pending}`)
    }
  } catch { /* contained */ }
  // Generic extension point for other plugins (and AgentTeams pending tasks).
  for (const [id, probe] of holdProbes) {
    try {
      const value = probe({ agent: state.agent, session: state.session, sessionId: sid, state })
      if (Array.isArray(value)) {
        for (const item of value) if (item) holds.push(`probe:${id}${typeof item === 'string' ? `:${item}` : ''}`)
      } else if (value) {
        holds.push(`probe:${id}${typeof value === 'string' ? `:${value}` : ''}`)
      }
    } catch { /* contained */ }
  }
  return holds
}


export function apply(ctx, config = {}) {
  const maxReportAttempts = Number.isInteger(config?.maxReportAttempts) && config.maxReportAttempts > 0
    ? config.maxReportAttempts
    : 5
  function waitRecheckMs() {
    const env = Number(process.env.TR_WAIT_RECHECK_MS)
    if (Number.isFinite(env) && env > 0) return env
    const cfg = Number(config?.waitRecheckMs)
    if (Number.isFinite(cfg) && cfg > 0) return cfg
    return DEFAULT_WAIT_RECHECK_MS
  }
  function readConfigBoolean(field, fallback) {
    const raw = config?.[field]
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
    return readConfigBoolean('subagentDecisionProtocol', true)
  }

  /**
   * Apply a live global settings change to all attached sessions.
   * Global OFF suspends every main session (parked turns resolve fail-open);
   * global ON restores only sessions that were suspended by the global gate
   * (a session-level opt-out stays disabled).
   */
  function applyConfigChange(paths) {
    const globalChanged = !Array.isArray(paths) || paths.length === 0
      || paths.some(path => Array.isArray(path) && path[0] === 'globalLongTurnEnabled')
    const globalOn = globalLongTurnEnabled()
    for (const state of byAgent.values()) {
      if (!state.mainSession) continue
      if (globalChanged && !globalOn) {
        if (state.mode === 'off' && state.phase === 'off' && state.lastExit === 'global-disabled') continue
        clearWaitTimers(state)
        state.waitIntent = null
        state.activeWait = null
        state.pendingHolds = []
        clearWaitFields(state)
        state.finishDetach = false
        state.finishOutcome = null
        state.finishDeclaredAt = null
        state.finishDetached = false
        state.finishReminderCount = 0
        state.finishRejectCount = 0
        state.pendingArmed = null
        state.turnAuto = false
        state.turnResident = false
        state.turnForced = false
        state.forcedTurn = null
        try { state.agent.disableTurnResidency?.('global-disabled') } catch { /* fail-open */ }
        state.mode = 'off'
        state.turnOpen = false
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
    for (const state of byAgent.values()) emitState(state)
  }
  /** @type {Map<string, (ctxArg: any) => any>} */
  const holdProbes = new Map()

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
        mainSession: state.mainSession === true,
        effectiveEnabled: effectiveEnabledOf(state),
        ...waitStatusFields(state),
      })
    } catch (error) {
      ctx.logger?.warn?.(`turn-resident: state emit failed: ${String(error)}`)
    }
  }

  function waitStatusFields(state) {
    return {
      waiting: state.waiting === true,
      waitMode: state.waitMode ?? null,
      waitReason: state.waitReason ?? null,
      boundSources: [...(state.boundSources ?? [])],
      awaitUser: state.awaitUser === true,
      waitDeadline: state.waitDeadline ?? null,
      waitTimeoutMs: state.waitTimeoutMs ?? null,
      waitDeclaredAt: state.waitDeclaredAt ?? null,
      waitId: state.waitId ?? null,
      recentWake: state.recentWake ? { ...state.recentWake } : null,
      emptyWakeCount: state.emptyWakeCount ?? 0,
      finishDetach: state.finishDetached === true || state.finishDetach === true,
      finishDetached: state.finishDetached === true || state.finishDetach === true,
      finishOutcome: state.finishOutcome ?? null,
      finishDeclaredAt: state.finishDeclaredAt ?? null,
      finishReminderCount: state.finishReminderCount ?? 0,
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
    return appendSessionRecordSafe(state.session, type, data, state)
  }

  function appendSessionRecordSafe(session, type, data, state = null) {
    try {
      const safeData = jsonSafe(data)
      return appendPluginRecord(session, type, safeData)
    } catch (error) {
      ctx.logger?.warn?.(`turn-resident: record ${type} failed: ${String(error)}`)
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
      ctx.logger?.warn?.(`turn-resident: setting scan failed: ${String(error)}`)
    }
    return result
  }

  function durationOf(state) {
    if (state.turnStartedAt == null) return null
    if (state.turnEndedAt != null) return Math.max(0, state.turnEndedAt - state.turnStartedAt)
    if (state.turnOpen) return Math.max(0, Date.now() - state.turnStartedAt)
    return null
  }

  function outerStatusOf(state) {
    if (state.turnStartedAt == null) return null
    if (state.turnOpen) {
      return state.phase === 'parked' || state.parkedSince !== undefined ? 'waiting' : 'running'
    }
    if (state.turnEndReason === 'completed') {
      if (state.turnResident === true) {
        const qualified = state.finalReport?.status === 'qualified' && state.finalReport?.turn === state.turn
        if (qualified) return 'completed'
        if (state.turnAuto === true) return 'completed'
        if (state.lastExit === 'disabled' || state.lastExit === 'cancelled') return 'stopped'
        return 'failed'
      }
      return 'completed'
    }
    if (state.turnEndReason === 'aborted' || state.turnEndReason === 'cancelled'
      || state.turnEndReason === 'interrupted' || state.turnEndReason === 'stopped') return 'stopped'
    if (state.turnEndReason != null) return 'failed'
    if (state.lastExit === 'disabled' || state.lastExit === 'cancelled') return 'stopped'
    if (state.lastExit === 'error') return 'failed'
    return null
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
    state.finalizingLedger = null
    state.reportAttemptSteps = new Set()
    state.attempts = 0
    state.turnOpen = false
    state.openTurn = null
    state.openStep = null
    state.parkedSince = undefined
    state.pendingHolds = []
    clearWaitTimers(state)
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
    state.turnForced = false
    state.forcedTurn = null
    setPhase(state, 'off', { lastExit, ...extra })
  }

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
      const reportByTurn = new Map()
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
        } else if (event.type === RECORD_REPORT && event.data && typeof event.data.turn === 'number') {
          reportByTurn.set(event.data.turn, event.data)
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
        const lastReport = reportByTurn.get(lastTurn)
        if (lastReport) state.finalReport = lastReport
        // A forced turn that is still open after a resume keeps its per-turn
        // force; a closed forced turn expired at turn/end.
        if (lastEndEvent === undefined && forcedTurns.has(lastTurn)) {
          state.forcedTurn = lastTurn
          state.turnForced = true
          state.turnResident = true
          state.turnAuto = true
        }
      }
      if (state.mainSession === true && source === 'resume' && lastResidentTurn !== null && state.enabled !== false && globalLongTurnEnabled()) {
        const ended = endByTurn.get(lastResidentTurn)
        const report = reportByTurn.get(lastResidentTurn)
        const lost = ended === undefined || ended?.kind === 'interrupted'
        if (lost && report?.status !== 'qualified') {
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
      submitStep: previous.submitStep ?? null,
      submitSeq: previous.submitSeq ?? null,
      submitMessageId: previous.submitMessageId ?? null,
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
      postFinishToolCalls: false,
      waitCounter: 0,
      waitTimer: null,
      recheckTimer: null,
      pendingLostWait: null,
      lastStep: null,
      deliveredSkipped: 0,
    }
    byAgent.set(agent, state)
    bySession.set(state.sessionId, state)
    resumeScan(state, source)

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
    if (state.mode === 'resident' || state.mode === 'degraded') return false
    state.mode = 'auto'
    state.reason = reason
    state.lastExit = null
    state.pendingHolds = []
    // Auto mode never parks unconditionally: clear any stale kernel arm and
    // decide at each agent/turn-stopping boundary from live pending holds.
    try { state.agent.disableTurnResidency?.('auto-evaluate') } catch { /* fail-open */ }
    if (state.turnOpen) {
      state.turnResident = true
      state.turnAuto = true
      setPhase(state, 'active', { reason })
      if (state.turn !== null && state.turnMarkerFor !== state.turn) {
        state.turnMarkerFor = state.turn
        const turn = state.turn
        queueMicrotask(() => {
          appendRecordSafe(state, RECORD_TURN, {
            v: 1, turn, resident: true, auto: true, reason,
            hostEpoch: `${process.pid}-${Date.now()}`, time: Date.now(),
          })
        })
      }
    } else {
      setPhase(state, 'armed', { reason })
    }
    return true
  }

  function isForcedTurn(state) {
    return state.turnForced === true && state.forcedTurn !== null && state.forcedTurn === state.turn
  }

  function isAutoLike(state) {
    if (!mainLifecycleAllowed(state)) return false
    return state.mode === 'auto' || isForcedTurn(state)
  }

  /** Reset per-turn accounting when a forced OFF turn is discovered at user/message. */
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
    clearWaitTimers(state)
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

  /**
   * Durable one-shot arm: the next ordinary user message (source.kind='user')
   * in this session starts a forced long-turn turn, even when the persistent
   * session switch is OFF.
   */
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

  /**
   * Apply the one-turn forced auto semantics when a /long-turn task message or
   * an armed ordinary user message enters the current turn. Runs for both
   * enabled=false (OFF) and enabled=true sessions without changing the
   * persistent setting record or the session-level switch.
   */
  function applyLongTurnForce(state, event, cause) {
    if (state.mainSession !== true || !globalLongTurnEnabled()) return false
    const { message, source, kind } = messageSource(event)
    let detail = null
    if (kind === 'long-turn-command') {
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
    if (state.enabled === false) {
      // Forced OFF turn: behave like an auto turn for this turn only. The
      // persistent switch stays OFF and state.mode stays 'off'.
      if (!already) resetTurnTracking(state)
      captureTurnBaseline(state)
      state.turnResident = true
      state.turnAuto = true
      if (state.phase === 'off') setPhase(state, 'active', { reason: state.reason })
      try { state.agent.disableTurnResidency?.('force-evaluate') } catch { /* fail-open */ }
    } else if (state.mode === 'off' && !already) {
      state.turnResident = true
      state.turnAuto = true
      resetTurnTracking(state)
    }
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
    // OFF turns have no turn/start auto record: write the single forced turn
    // record UI reads (resident+auto+forced). ON auto turns already wrote their
    // unique turn record and the force record above marks them as forced.
    if (state.enabled === false) {
      const turnRecord = jsonSafe({
        v: 1,
        turn,
        resident: true,
        auto: true,
        forced: true,
        source: 'command',
        reason: state.reason ?? 'long-turn-command',
        ...(detail.armId ? { armId: detail.armId } : {}),
        ...(detail.commandId ? { commandId: detail.commandId } : {}),
        hostEpoch: `${process.pid}-${Date.now()}`,
        time: Date.now(),
      })
      state.turnMarkerFor = turn
      queueMicrotask(() => { appendRecordSafe(state, RECORD_TURN, turnRecord) })
    }
    emitState(state)
    return true
  }

  function enableAgent(agent, opts = {}) {
    const state = byAgent.get(agent)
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
    state.mode = 'resident'
    state.reason = typeof opts.reason === 'string' ? opts.reason : 'enabled'
    state.lastExit = null
    state.pendingHolds = []
    state.turnAuto = false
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

  function armKernelResidency(state, opts = {}) {
    if (state.mode !== 'resident' && !(opts.auto === true && (state.mode === 'auto' || isForcedTurn(state)))) return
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
  // both steps of the two-step final-report attempt (the coverage submission
  // step and the pure-text report step). Non-report responses during
  // finalizing (e.g. a genui fence-repair correction ack) are included.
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
        '[turn-resident final report] The task finish was explicitly requested. Finish with the TWO-STEP final-report protocol in this same turn.',
        `Step 1 (your next assistant response): call the tool turn_resident_report_submit with {"coveredSteps": [${steps.join(', ')}], "unresolved": [...]}. Do not write the final report in this step; do not call any other tools.`,
        'Step 2 (the assistant response AFTER the submit tool result): write the complete visible final report as a PURE-TEXT assistant response (TextBlock, not only reasoning) summarizing the whole turn, including the result of every step below, and list unresolved items. You MUST call NO tools in that response (no tool-call blocks). That text-only response is the final answer; the Host validates and seals it at its stop boundary.',
        `You MUST cover every response step in this turn's output ledger: ${steps.length > 0 ? steps.join(', ') : '(none)'}.`,
        'The report is qualified only when turn_resident_report_submit coveredSteps includes every ledger step and the following assistant response is pure text with NO tool calls. Do not write report text and call turn_resident_report_submit in the same step.',
        'Ledger:',
        ...(lines.length > 0 ? lines : ['- (no prior response steps produced content)']),
        `LEDGER_JSON: ${JSON.stringify(ledger)}`,
      ].join('\n'),
    }
  }

  function finishAgent(agent, opts = {}) {
    const state = byAgent.get(agent)
    if (!state) return { accepted: false, turn: null, reason: 'unknown-agent' }
    if (state.mainSession !== true) return { accepted: false, turn: state.turn, reason: 'not-main-session' }
    if (!globalLongTurnEnabled()) return { accepted: false, turn: state.turn, reason: 'global-disabled' }
    if (state.enabled === false && !isForcedTurn(state)) return { accepted: false, turn: state.turn, reason: 'session-disabled' }
    if (state.mode !== 'resident' && state.mode !== 'auto' && !isForcedTurn(state)) return { accepted: false, turn: state.turn, reason: 'not-resident' }
    if (state.phase === 'finalizing') return { accepted: false, turn: state.turn, reason: 'already-finalizing' }
    if (state.phase === 'off' || state.phase === 'degraded') return { accepted: false, turn: state.turn, reason: 'not-active' }
    const outcomeRaw = opts.outcome
    const outcome = outcomeRaw === 'gate' ? 'gate' : (outcomeRaw === 'complete' || outcomeRaw === undefined || outcomeRaw === null ? 'complete' : null)
    if (outcome === null) return { accepted: false, turn: state.turn, reason: 'invalid-outcome' }
    const detach = opts.detach === true
    const reason = typeof opts.reason === 'string' && opts.reason.length > 0
      ? opts.reason
      : (outcome === 'gate' ? 'explicit-gate' : 'explicit-finish')
    // v0.0.7 main-agent finish-only lifecycle: auto/forced turns always enter
    // finalizing and require a pure-text final summary next. `detach` only
    // records that remaining live holds should be ignored; it never skips the
    // final summary. Manual resident keeps the existing two-step report path.
    if (isAutoLike(state)) {
      state.finishOutcome = outcome
      state.finishDeclaredAt = Date.now()
      state.finishDetached = detach
      state.finishDetach = detach
      state.finishReminderCount = 0
      state.finishRejectCount = 0
      state.postFinishToolCalls = false
      state.waitIntent = null
      clearActiveWait(state, 'disarm', { emit: false })
      state.pendingHolds = []
      state.reason = reason
      state.finalizingLedger = currentLedger(state)
      state.pendingSubmission = null
      state.reportDraft = null
      state.attempts = 0
      setPhase(state, 'finalizing')
      armKernelResidency(state, { auto: true })
      appendFinishRecord(state, {
        v: 1,
        kind: 'finish',
        phase: 'declared',
        turn: state.turn,
        outcome,
        detach,
        reason,
        source: 'tool',
        time: state.finishDeclaredAt,
      })
      return {
        accepted: true,
        turn: state.turn,
        outcome,
        detach,
        reason,
        protocol: 'finish-summary',
        instruction: outcome === 'gate'
          ? 'Next assistant response: write the complete visible gate summary as PURE TEXT with NO tool calls (major gate, options, recommendation, small decisions already made). That text is validated and sealed as the final answer.'
          : 'Next assistant response: write the complete visible final summary as PURE TEXT with NO tool calls, synthesizing ALL internal rounds, results, deliverables and unresolved items. That text is validated and sealed as the final answer.',
      }
    }
    state.finishOutcome = outcome
    state.finishDeclaredAt = Date.now()
    state.finishDetached = detach
    state.finishDetach = detach
    state.finishReminderCount = 0
    state.finishRejectCount = 0
    appendFinishRecord(state, {
      v: 1,
      kind: 'finish',
      phase: 'declared',
      turn: state.turn,
      outcome,
      detach,
      reason,
      source: 'tool',
      time: state.finishDeclaredAt,
    })
    const ledger = currentLedger(state)
    state.finalizingLedger = ledger
    state.attempts = 0
    state.pendingSubmission = null
    state.reportDraft = null
    state.reason = reason
    // Keep residency armed during finalizing: a rejected/leftover boundary can
    // continue in the same turn (including promoting queued next-turn input);
    // a qualified report calls sealTurn() to close the turn unconditionally.
    setPhase(state, 'finalizing')
    armKernelResidency(state, { auto: true })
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
    return { accepted: true, turn: state.turn, ledgerSteps: instruction.steps, messageId: message.id, protocol: 'two-step' }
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
      clearWaitTimers(state)
      state.activeWait = null
      clearWaitFields(state)
      state.reason = null
      state.phase = 'completed'
      try { state.agent.sealTurn?.('finish-sealed') } catch { /* fail-open */ }
      emitState(state)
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
    if (state.finishRejectCount > MAX_FINISH_REJECTIONS) {
      state.lastExit = 'finish-summary-rejected-limit'
      state.reason = 'finish-summary-rejected-limit'
      state.phase = 'active'
      state.pendingHolds = []
      state.finishOutcome = null
      try { state.agent.disableTurnResidency?.('finish-summary-rejected-limit') } catch { /* fail-open */ }
      emitState(state)
      return false
    }
    const message = createUserMessage({
      content: [{
        type: 'text',
        text: `[turn-resident] 上一响应不符合最终总结协议（${rejectReason}）。调用 turn_resident_finish 后，下一响应必须是纯文本最终总结（TextBlock，禁止任何工具调用/工具调用块），综合全部内部轮次的结果、交付物与未决项。请现在仅输出该纯文本最终总结，不要再调用任何工具。`,
      }],
      source: {
        kind: 'turn-resident/finish-reminder',
        form: 'notice',
        label: 'final-summary-only',
        summary: 'final-summary-only',
        turn: state.turn,
        rejectReason,
      },
    })
    try {
      state.agent.steer(message)
    } catch (error) {
      failOpen(state, 'error', { reason: `finish-reminder-inject-failed: ${String(error)}` })
    }
    emitState(state)
    return false
  }

  function submitReport(agent, args) {
    const state = byAgent.get(agent)
    if (!state) return { recorded: false, reason: 'unknown-agent' }
    if (state.mainSession !== true) return { recorded: false, reason: 'not-main-session' }
    if (!globalLongTurnEnabled()) return { recorded: false, reason: 'global-disabled' }
    if (state.enabled === false && !isForcedTurn(state)) return { recorded: false, reason: 'session-disabled' }
    if (state.phase !== 'finalizing') return { recorded: false, reason: 'not-finalizing' }
    if (isAutoLike(state) && state.finishOutcome != null) {
      return { recorded: false, reason: 'finish-summary-protocol', hint: 'This auto long turn seals a pure-text final summary after turn_resident_finish; report_submit is only used by manual resident mode.' }
    }
    const coveredSteps = Array.isArray(args?.coveredSteps)
      ? [...new Set(args.coveredSteps.filter(value => Number.isInteger(value)))]
      : []
    const unresolved = Array.isArray(args?.unresolved)
      ? args.unresolved.filter(value => typeof value === 'string')
      : []
    state.reportAttemptSteps.add(state.openStep)
    const ledgerSteps = computeReportLedger(state).map(entry => entry.step)
    const missingSteps = ledgerSteps.filter(step => !coveredSteps.includes(step))
    const submitEntry = state.ledger.find(entry => entry.step === state.openStep)
    const draft = state.reportDraft
    const sameStepText = draft != null && draft.step === state.openStep && draft.hasVisibleText === true
    state.pendingSubmission = {
      turn: state.turn,
      step: state.openStep,
      seq: submitEntry?.assistantSeq ?? null,
      messageId: submitEntry?.assistantMessageId ?? null,
      coveredSteps,
      unresolved,
      missingSteps,
      time: Date.now(),
    }
    return {
      recorded: true,
      turn: state.turn,
      step: state.openStep,
      protocol: 'two-step',
      coveredSteps,
      missingSteps,
      ...(sameStepText && missingSteps.length === 0 ? { sameStepReportRejected: true } : {}),
      next: missingSteps.length === 0 ? 'write-final-report-pure-text' : 'resubmit-coverage',
      hint: missingSteps.length > 0
        ? `Coverage recorded, but coveredSteps is missing ledger steps: ${missingSteps.join(', ')}. In the NEXT assistant response call turn_resident_report_submit again with complete coveredSteps, then in the assistant response after that write the pure-text final report with NO tool calls.`
        : sameStepText
          ? 'Coverage recorded. Report text in this submit step is NOT accepted as the final report (the report must be a separate pure-text assistant response). In the NEXT assistant response write ONLY the complete visible final report as pure text; call NO tools in that step.'
          : 'Coverage recorded. In the NEXT assistant response write the complete visible final report as pure text (TextBlock, no tool calls). Do NOT call any tools in that step; it is validated and sealed at its stop boundary.',
    }
  }

  function validateFinalReport(agent, signal) {
    const state = byAgent.get(agent)
    if (!state || state.phase !== 'finalizing') return
    if (state.mainSession !== true || !globalLongTurnEnabled()) return
    if (state.enabled === false && !isForcedTurn(state)) return
    // A cancelled/aborted turn must never be recorded as qualified or rejected.
    if (signal?.aborted === true) return
    const draft = state.reportDraft
    const submission = state.pendingSubmission
    const reportSourceKinds = new Set(['turn-resident-final-report', 'turn-resident-report-revision'])
    const isReportTextStep = draft != null
      && Number.isInteger(draft.step)
      && ((submission != null && Number.isInteger(submission.step) && draft.step > submission.step
          && (draft.sourceKind == null || reportSourceKinds.has(draft.sourceKind)))
        || (submission == null && draft.sourceKind != null && reportSourceKinds.has(draft.sourceKind)))
    // Both steps of the two-step report attempt are excluded from coverage:
    // the coverage submission step (added when report_submit ran) and the
    // pure-text final report step being validated now. A response to leftover
    // external input (e.g. human steer during finalizing) is a correction step
    // and stays in the coverage ledger.
    if (isReportTextStep) state.reportAttemptSteps.add(draft.step)
    // Recompute before every validation/revision: every non-report-attempt
    // response step that produced output in this turn is in the ledger,
    // including finalizing-period correction steps.
    const ledger = computeReportLedger(state)
    const ledgerSteps = ledger.map(entry => entry.step)
    const coveredSteps = submission?.coveredSteps ?? []
    const missingSteps = ledgerSteps.filter(step => !coveredSteps.includes(step))
    const visible = draft?.hasVisibleText === true
    const pureText = draft != null && draft.toolCallCount === 0
    const afterSubmit = submission != null && draft != null
      && Number.isInteger(submission.step) && Number.isInteger(draft.step)
      && draft.step > submission.step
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
    const qualified = visible && pureText && afterSubmit && missingSteps.length === 0 && !leftoverInput
    const coverageIntact = submission != null && missingSteps.length === 0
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
        submitStep: submission.step,
        submitSeq: submission.seq ?? null,
        submitMessageId: submission.messageId ?? null,
        missingSteps: [],
        coveredSteps,
        unresolved: submission.unresolved ?? [],
        ledger: ledger.map(entry => jsonSafe(entry)),
        time: Date.now(),
      })
      appendRecordSafe(state, RECORD_REPORT, record)
      state.finalReport = record
      appendFinishRecord(state, {
        v: 1,
        kind: 'finish',
        phase: 'sealed',
        turn: state.turn,
        outcome: state.finishOutcome ?? 'complete',
        detach: state.finishDetached === true,
        reason: state.reason ?? undefined,
        finalStep: draft.step,
        finalSeq: draft.seq,
        finalMessageId: draft.messageId,
        report: 'qualified',
        time: Date.now(),
      })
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
    let reason
    if (leftoverInput) reason = 'leftover-input'
    else if (submission == null) reason = 'missing-submit'
    else if (missingSteps.length > 0) reason = 'missing-coverage'
    else if (!afterSubmit) reason = 'same-step-submit'
    else if (!pureText) reason = 'tool-calls-in-report'
    else if (!visible) reason = 'no-visible-text'
    else reason = 'unknown'
    const rejected = jsonSafe({
      v: 1,
      turn: state.turn,
      status: 'rejected',
      attempt: state.attempts,
      reason,
      reportStep: draft?.step ?? null,
      reportSeq: null,
      reportMessageId: null,
      submitStep: submission?.step ?? null,
      submitSeq: submission?.seq ?? null,
      submitMessageId: submission?.messageId ?? null,
      missingSteps,
      coveredSteps,
      unresolved: submission?.unresolved ?? [],
      ledger: ledger.map(entry => jsonSafe(entry)),
      ...(leftoverInput ? {
        leftoverCount: leftover.length,
        leftoverSourceKinds,
      } : {}),
      time: Date.now(),
    })
    appendRecordSafe(state, RECORD_REPORT, rejected)
    try { ctx.emit('turn-resident/final-report', { sessionId: state.sessionId, ...rejected }) } catch { /* contained */ }
    state.reportDraft = null
    if (leftoverInput) {
      state.pendingSubmission = null
      // Let the pending non-Host input (e.g. genui fence repair) run in this
      // same turn first. At the next stop boundary this validator runs again
      // and either accepts a clean report or steers a fresh final-report
      // revision; we never qualify while leftover input exists.
      return
    }
    // Keep a complete coverage submission across a pure-text/tool-call report
    // timing mistake so the revision only needs the pure-text report step.
    // Missing coverage must be resubmitted from scratch.
    state.pendingSubmission = coverageIntact ? submission : null
    if (state.attempts >= maxReportAttempts) {
      failOpen(state, 'error', { reason: `final-report-not-qualified:${state.attempts}` })
      return
    }
    const reasons = []
    if (!submission) reasons.push('turn_resident_report_submit was not called before the final report step')
    else if (!afterSubmit) reasons.push('turn_resident_report_submit and the report text were in the same step; the report must be a separate pure-text assistant response after the submit step')
    if (missingSteps.length > 0) reasons.push(`coveredSteps is missing ledger steps: ${missingSteps.join(', ')}`)
    if (!pureText) reasons.push('the final report response contains tool calls; it must be pure text with no tool calls')
    if (!visible) reasons.push('the final report response has no visible text (TextBlock)')
    const instruction = ledgerInstruction(ledger)
    const ledgerPart = instruction.text.slice(instruction.text.indexOf('Ledger:'))
    const revisionText = coverageIntact
      ? [
          `[turn-resident report rejected, attempt ${state.attempts}/${maxReportAttempts}] ${reasons.join('; ')}.`,
          'Coverage is already recorded. In the NEXT assistant response, write ONLY the complete visible final report as a PURE-TEXT response (TextBlock, not only reasoning) with NO tool calls. Do not call turn_resident_report_submit or any other tool in that step; the Host validates and seals it at its stop boundary.',
          ledgerPart,
        ].join('\n')
      : [
          `[turn-resident report rejected, attempt ${state.attempts}/${maxReportAttempts}] ${reasons.join('; ')}.`,
          'Revise using the TWO-STEP final-report protocol in this same turn: (1) in the NEXT assistant response call turn_resident_report_submit with coveredSteps covering every ledger step and unresolved; do not write the final report in that step; (2) in the assistant response AFTER the submit tool result, write ONLY the complete visible final report as a pure-text response (TextBlock, not only reasoning) with NO tool calls. Do not combine report text and report_submit in one step.',
          ledgerPart,
        ].join('\n')
    const message = createUserMessage({
      content: [{
        type: 'text',
        text: revisionText,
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
    if (!persisted) ctx.logger?.warn?.('turn-resident: event receipt not persisted; in-memory dedupe retained')
    try { ctx.emit('turn-resident/event', { sessionId: state.sessionId, ...record, duplicate: false }) } catch { /* contained */ }
    return { delivered: true, duplicate: false, messageId: message.id, turn: state.turn }
  }

  function statusOf(sessionId) {
    const state = bySession.get(sessionId)
    if (!state) {
      const session = ctx.sessions?.get?.(sessionId)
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
        mainSession,
        effectiveEnabled: mainSession && globalOn && setting.enabled,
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
      ...(durationMs != null ? { durationMs } : {}),
      ...(outerStatus != null ? { outerStatus } : {}),
      ledger: currentLedger(state),
      ...(state.finalReport ? { finalReport: { ...state.finalReport } } : {}),
      ...(state.lastAgentError ? { lastAgentError: { ...state.lastAgentError } } : {}),
      ...waitStatusFields(state),
    })
  }

  function sessionIdOf(target) {
    if (typeof target === 'string') return target
    if (target && typeof target === 'object') {
      if (target.session && typeof target.session.id === 'string') return target.session.id
      if (target.agent && typeof target.agent.session?.id === 'string') return target.agent.session.id
    }
    return null
  }

  function applySettingRecord(state, event) {
    const enabled = event.data?.enabled === true
    state.enabled = enabled
    state.enabledSource = 'session'
    state.settingTime = typeof event.data?.time === 'number' ? event.data.time : event.time
    state.settingSeq = event.seq
    if (!enabled) {
      if (state.mode === 'resident' || state.phase !== 'off') {
        failOpen(state, 'disabled', { reason: 'session-disabled' })
      } else {
        emitState(state)
      }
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
    if (state.mode === 'off' || state.phase === 'off' || state.mode === 'degraded') enterAutoState(state, 'auto-setting')
    else emitState(state)
  }

  function setEnabledInternal(agentOrSessionId, enabled, opts = {}) {
    const sid = sessionIdOf(agentOrSessionId)
    let state = sid ? bySession.get(sid) : null
    if (!state && agentOrSessionId && typeof agentOrSessionId === 'object') {
      const agent = agentOrSessionId.agent ?? agentOrSessionId
      state = byAgent.get(agent) ?? null
    }
    if (!state && sid) {
      const liveAgent = ctx.agents?.get?.(sid)
      if (liveAgent && !byAgent.has(liveAgent)) {
        attach(liveAgent, 'manual')
        state = bySession.get(sid) ?? null
      }
    }
    const sessionId = state?.sessionId ?? sid ?? ''
    if (typeof enabled !== 'boolean') {
      const current = state?.enabled ?? readSetting(ctx.sessions?.get?.(sessionId)).enabled
      return jsonSafe({ ok: false, sessionId, enabled: current, reason: 'invalid-enabled' })
    }
    const session = state?.session ?? (sessionId ? ctx.sessions?.get?.(sessionId) : undefined)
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
      ctx.logger?.warn?.(`turn-resident: setting append failed: ${String(error)}`)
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
    const state = bySession.get(sessionId)
    if (!state) return []
    return [...state.delivered.values()].map(record => ({ ...record }))
  }

  const serviceProto = {
    enable(agentOrSessionId, opts) {
      const found = typeof agentOrSessionId === 'string' ? ctx.agents.get(agentOrSessionId) : agentOrSessionId
      const agent = found?.agent ?? found
      if (!agent) return false
      if (!byAgent.has(agent)) attach(agent, 'manual')
      return enableAgent(agent, opts)
    },
    disable(agentOrSessionId, reason) {
      const state = typeof agentOrSessionId === 'string' ? bySession.get(agentOrSessionId) : byAgent.get(agentOrSessionId)
      if (!state) return false
      return disableAgent(state.agent, reason)
    },
    finish(agentOrSessionId, opts) {
      const found = typeof agentOrSessionId === 'string' ? ctx.agents.get(agentOrSessionId) : agentOrSessionId
      const agent = found?.agent ?? found
      if (!agent) return { accepted: false, turn: null, reason: 'unknown-agent' }
      return finishAgent(agent, opts)
    },
    status: statusOf,
    registerHoldProbe(id, fn) {
      if (typeof id !== 'string' || id.length === 0 || typeof fn !== 'function') return () => {}
      const key = id.slice(0, 80)
      holdProbes.set(key, fn)
      return () => { if (holdProbes.get(key) === fn) holdProbes.delete(key) }
    },
    pendingHolds(sessionId) {
      const state = bySession.get(sessionId)
      return state ? [...(state.pendingHolds ?? [])] : []
    },
    state(sessionId) {
      const sid = sessionIdOf(sessionId) ?? (typeof sessionId === 'string' ? sessionId : '')
      return statusOf(sid)
    },
    setEnabled(sessionId, enabled) {
      return setEnabledInternal(sessionId, enabled, { source: 'ui' })
    },
    deliverEvent,
    listDelivered,
    configRefs() {
      return {
        globalLongTurnEnabled: config?.globalLongTurnEnabled,
        subagentDecisionProtocol: config?.subagentDecisionProtocol,
      }
    },
    syncConfig() {
      applyConfigChange([['globalLongTurnEnabled'], ['subagentDecisionProtocol']])
    },
    /** Snapshot helper used by tests/diagnostics; unload uses the same cleanup. */
    shutdown() {
      cleanup()
    },
  }
  // Source-mode Typert Remote markers: expose only the session switch read/write
  // methods (`turnResident/state`, `turnResident/setEnabled`) to browser clients.
  // The parameter names `sessionId`/`enabled` are wire fields; `sessionId` is
  // also the default Session resource identity used by Remote access control.
  Object.defineProperty(serviceProto, '@deepseek-ai/dsh-typert-protocol/remote-methods', {
    configurable: true,
    value: Object.freeze({
      version: 1,
      methods: Object.freeze([
        Object.freeze({ method: 'state', invocation: Object.freeze({ kind: 'direct' }) }),
        Object.freeze({ method: 'setEnabled', invocation: Object.freeze({ kind: 'direct' }) }),
      ]),
    }),
  })
  const service = Object.create(serviceProto)
  service.typertRemote = Object.freeze({ service, serviceKey: 'turnResident', namespace: 'turnResident' })

  function collectHolds(state) {
    return collectPendingHolds(ctx, state, holdProbes)
  }

  // ---- v0.0.5 wait-intent lifecycle ---------------------------------------
  // Two keys: the model declares intent (turn_resident_wait / finish detach),
  // the Host guarantees a wake path, ownership and bounded empty wakes.

  function holdKeyOf(hold) {
    const text = String(hold)
    const parts = text.split(':')
    const kind = parts[0]
    if (kind === 'job') return `job:${parts[1] ?? 'unknown'}`
    if (kind === 'probe') return `probe:${parts[1] ?? 'unknown'}`
    if (kind === 'watcher-events') return 'watcher-events'
    if (kind === 'sentinel') return 'sentinel'
    if (kind === 'watcher') return `watcher:${parts[1] ?? 'unknown'}`
    return text
  }

  function countPrefix(holds, prefix) {
    let total = 0
    for (const hold of holds) {
      const text = String(hold)
      if (!text.startsWith(prefix)) continue
      const value = Number(text.slice(prefix.length))
      if (Number.isFinite(value)) total += value
    }
    return total
  }

  function uniqueStrings(values) {
    const out = []
    for (const value of values) if (!out.includes(value)) out.push(value)
    return out
  }

  /**
   * Ownership baseline captured at turn start. Jobs/watchers/probes that were
   * already live before this turn are unrelated pre-existing holds and do not
   * keep the turn open. Descendant agents (including AgentTeams members whose
   * parentSession chain reaches this session) are the same task tree and are
   * always owned while running.
   */
  function captureTurnBaseline(state) {
    const holds = collectHolds(state)
    state.turnBaseline = {
      keys: new Set(holds.map(holdKeyOf)),
      sentinelCount: countPrefix(holds, 'sentinel:'),
      watcherEventsCount: countPrefix(holds, 'watcher-events:'),
    }
  }

  function ensureTurnBaseline(state) {
    if (state.turnBaseline === null || state.turnBaseline === undefined) captureTurnBaseline(state)
  }

  function collectOwnedHolds(state) {
    ensureTurnBaseline(state)
    const base = state.turnBaseline
    const holds = collectHolds(state)
    const sentinelNow = countPrefix(holds, 'sentinel:')
    const eventsNow = countPrefix(holds, 'watcher-events:')
    const owned = []
    let newWatcher = false
    for (const hold of holds) {
      const text = String(hold)
      const kind = text.split(':')[0]
      const key = holdKeyOf(text)
      if (kind === 'job') {
        if (!base.keys.has(key)) owned.push(text)
      } else if (kind === 'subagent') {
        owned.push(text)
      } else if (kind === 'watcher') {
        if (!base.keys.has(key)) {
          owned.push(text)
          newWatcher = true
        }
      } else if (kind === 'watcher-events') {
        if (eventsNow > base.watcherEventsCount || newWatcher) owned.push(text)
      } else if (kind === 'sentinel') {
        if (sentinelNow > base.sentinelCount) owned.push(text)
      } else if (kind === 'probe') {
        if (!base.keys.has(key)) owned.push(text)
      } else if (!base.keys.has(key)) {
        owned.push(text)
      }
    }
    return owned
  }

  function matchesHoldToken(hold, token) {
    const t = String(token).trim()
    if (t === '') return false
    const full = String(hold)
    if (full === t || holdKeyOf(full) === t) return true
    const parts = full.split(':')
    if (parts[0] === t) return true
    if (parts.includes(t)) return true
    if (full.startsWith(`${t}:`)) return true
    return false
  }

  function resolveSources(liveHolds, sources) {
    const bound = []
    const matched = []
    const unknown = []
    for (const raw of sources) {
      const token = String(raw ?? '').trim()
      if (token === '') continue
      let found = false
      for (const hold of liveHolds) {
        if (!matchesHoldToken(hold, token)) continue
        found = true
        const key = holdKeyOf(hold)
        if (!bound.includes(key)) bound.push(key)
        if (!matched.includes(hold)) matched.push(hold)
      }
      if (!found && !unknown.includes(token)) unknown.push(token)
    }
    return { bound, matched, unknown }
  }

  function liveBoundHolds(state, boundSources) {
    const holds = collectHolds(state)
    const live = (boundSources ?? []).filter(key => holds.some(hold => holdKeyOf(hold) === key))
    const matched = holds.filter(hold => live.includes(holdKeyOf(hold)))
    return { holds, live, matched }
  }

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
      return appendRecordSafe(state, RECORD_WAIT, jsonSafe(record))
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
    if (opts.emit !== false) emitState(state)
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
    const { matched } = liveBoundHolds(state, boundSources)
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
    emitState(state)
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

  /**
   * Inject one synthetic same-turn next-step message (all-gone / timeout /
   * lost-holds) so the model re-evaluates instead of the turn ending silently
   * or parking forever. Bounded by MAX_EMPTY_WAKES consecutive synthetic wakes.
   */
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
      emitState(state)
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
      failOpen(state, 'error', { reason: `wait-synthetic-inject-failed: ${String(error)}` })
      return { injected: false, error: String(error) }
    }
    emitState(state)
    return { injected: true, wakeId, messageId: message.id }
  }

  function scheduleRecheck(state, waitId) {
    const delay = waitRecheckMs()
    if (!(delay > 0)) return
    const timer = setTimeout(() => {
      state.recheckTimer = null
      try {
        const active = state.activeWait
        if (!state.turnOpen || !active || active.waitId !== waitId) return
        if (state.parkedSince === undefined) return
        const { live } = liveBoundHolds(state, active.boundSources)
        if (live.length > 0) {
          scheduleRecheck(state, waitId)
          return
        }
        if (active.awaitUser || active.timeoutMs > 0) {
          // Still wakeable by the user/timer; just stop bound sources aging.
          active.boundSources = []
          state.boundSources = []
          state.pendingHolds = []
          emitState(state)
          return
        }
        injectSyntheticWake(state, 'holds-gone', { waitId, counted: false, boundSources: active.boundSources })
      } catch (error) {
        ctx.logger?.warn?.(`turn-resident: wait recheck failed: ${String(error)}`)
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
        ctx.logger?.warn?.(`turn-resident: wait timeout failed: ${String(error)}`)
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

  function evaluateAutoStop(state, payload) {
    const emptyWake = payload?.emptyWake === true
    if (emptyWake) {
      handleEmptyWake(state)
      return
    }
    const holds = collectHolds(state)
    const explicit = state.waitIntent ?? null
    if (explicit) {
      state.waitIntent = null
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
    const owned = collectOwnedHolds(state)
    if (owned.length > 0) {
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
      return
    }
    clearActiveWait(state, 'disarm', { emit: false })
    state.waitIntent = null
    state.waiting = false
    if (hasQueuedInput(state)) {
      // New user/subagent input is already queued for the next step of this
      // same turn; process it before nagging for finish.
      emitState(state)
      return
    }
    // v0.0.7 finish-only lifecycle: no owned holds and no explicit wait is
    // NOT an end for a main long turn. Remind the model in the same turn to
    // call turn_resident_finish (complete/gate) or continue/wait; bounded by
    // MAX_FINISH_REMINDERS, then fail-open end.
    injectFinishReminder(state)
  }

  function hasQueuedInput(state) {
    try {
      const inbox = state?.agent?.inbox
      return (inbox?.nextStep?.length ?? 0) > 0 || (inbox?.nextTurn?.length ?? 0) > 0
    } catch {
      return false
    }
  }

  function injectFinishReminder(state) {
    if ((state.finishReminderCount ?? 0) >= MAX_FINISH_REMINDERS) {
      state.lastExit = 'finish-reminder-limit'
      state.reason = 'finish-reminder-limit'
      state.finishDetach = false
      state.finishOutcome = null
      state.finishDeclaredAt = null
      state.finishDetached = false
      try { state.agent.disableTurnResidency?.('finish-reminder-limit') } catch { /* fail-open */ }
      appendFinishRecord(state, {
        v: 1,
        kind: 'finish',
        phase: 'limit',
        turn: state.turn,
        reason: 'finish-reminder-limit',
        reminderCount: state.finishReminderCount ?? 0,
        time: Date.now(),
      })
      emitState(state)
      return false
    }
    state.finishReminderCount = (state.finishReminderCount ?? 0) + 1
    const message = createUserMessage({
      content: [{
        type: 'text',
        text: `[turn-resident] 长轮次仍在进行，且当前没有活跃等待源。普通回复不会结束本长轮次：如任务已完成，请调用 turn_resident_finish {"outcome":"complete"}；如遇到需要用户拍板的重大闸门，请调用 turn_resident_finish {"outcome":"gate"}；调用后下一响应必须是纯文本最终总结（禁止任何工具调用）。如仍需等待/继续，请调用 turn_resident_wait 绑定 live 来源/awaitUser/timeoutMs 或继续工作。不要使用 /goal。（提醒 ${state.finishReminderCount}/${MAX_FINISH_REMINDERS}）`,
      }],
      source: {
        kind: 'turn-resident/reminder',
        form: 'notice',
        label: 'finish-required',
        summary: 'finish-required',
        turn: state.turn,
        reminderCount: state.finishReminderCount,
      },
    })
    appendFinishRecord(state, {
      v: 1,
      kind: 'finish',
      phase: 'reminder',
      turn: state.turn,
      outcome: null,
      detach: false,
      reminderCount: state.finishReminderCount,
      messageId: message.id,
      time: Date.now(),
    })
    try {
      state.agent.steer(message)
    } catch (error) {
      failOpen(state, 'error', { reason: `finish-reminder-inject-failed: ${String(error)}` })
      return false
    }
    emitState(state)
    return true
  }

  function appendFinishRecord(state, data) {
    try {
      return appendRecordSafe(state, RECORD_FINISH, jsonSafe(data))
    } catch {
      return undefined
    }
  }

  function handleEmptyWake(state) {
    state.emptyWakeCount = (state.emptyWakeCount ?? 0) + 1
    const active = state.activeWait
    const holds = collectHolds(state)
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
          emitState(state)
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
        emitState(state)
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
    const owned = collectOwnedHolds(state)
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
    if (hasQueuedInput(state)) {
      emitState(state)
      return
    }
    injectFinishReminder(state)
  }

  function declareWaitIntent(agent, args) {
    const state = byAgent.get(agent)
    const availableHolds = state ? collectHolds(state) : []
    const availableActions = ['turn_resident_wait', 'turn_resident_finish']
    if (!state) return { accepted: false, reason: 'unknown-agent', availableHolds, availableActions }
    if (state.mainSession !== true) return { accepted: false, reason: 'not-main-session', availableHolds, availableActions }
    if (!globalLongTurnEnabled()) return { accepted: false, reason: 'global-disabled', availableHolds, availableActions }
    if (!state.turnOpen) return { accepted: false, reason: 'no-open-turn', availableHolds, availableActions }
    if (state.enabled === false && !isForcedTurn(state)) return { accepted: false, reason: 'session-disabled', availableHolds, availableActions }
    if (!isAutoLike(state)) return { accepted: false, reason: 'not-auto-mode', availableHolds, availableActions }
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
    return jsonSafe({
      accepted: true,
      waitId,
      mode,
      boundSources: resolved.bound,
      awaitUser,
      ...(timeoutMs > 0 ? { timeoutMs, deadline: state.waitIntent.deadline } : {}),
      ...(reason !== undefined ? { reason } : {}),
      availableHolds,
      note: 'Wait intent recorded. The Host binds it at the end of this step; a wait with no live wake path is never parked.',
    })
  }

  // ---- subagent lead-decision routing -------------------------------------
  function findMainParent(agent) {
    try {
      let header = sessionHeader(agent?.session)
      let parentId = typeof header?.parentSession === 'string' ? header.parentSession : undefined
      const seen = new Set()
      while (typeof parentId === 'string' && parentId.length > 0 && !seen.has(parentId)) {
        seen.add(parentId)
        const state = bySession.get(parentId)
        const session = state?.session ?? ctx.sessions?.get?.(parentId)
        const parentHeader = sessionHeader(session)
        const isMain = state ? state.mainSession === true : isMainSessionHeader(parentHeader)
        if (isMain) return { sessionId: parentId, state: state ?? null }
        parentId = typeof parentHeader?.parentSession === 'string' ? parentHeader.parentSession : undefined
      }
    } catch { /* contained */ }
    return null
  }

  function deliverLeadDecision(agent, args) {
    const base = { delivered: false, reason: null }
    if (!globalLongTurnEnabled() || !subagentDecisionProtocolEnabled()) {
      return { ...base, reason: 'disabled', hint: 'The global long-turn or subagent decision protocol setting is off.' }
    }
    if (!agent || isMainSession(agent.session)) {
      return { ...base, reason: 'not-subagent', hint: 'Only child/subagent sessions can send [NEED_LEAD_DECISION] to a main parent session.' }
    }
    const parent = findMainParent(agent)
    if (!parent) {
      return { ...base, reason: 'no-parent', hint: 'No live parent/main session exists for this child session; finish the delegated work with a normal final handoff instead.' }
    }
    const context = typeof args?.context === 'string' && args.context.trim() !== '' ? args.context.trim() : ''
    if (context === '') {
      return { ...base, reason: 'missing-context', hint: 'Provide the gate context, options, recommendation and small decisions already made.' }
    }
    const lines = ['[NEED_LEAD_DECISION]', context]
    if (Array.isArray(args?.options) && args.options.length > 0) {
      lines.push(`Options: ${args.options.map(item => typeof item === 'string' ? item : JSON.stringify(item)).join(' | ')}`)
    }
    if (typeof args?.recommendation === 'string' && args.recommendation.trim() !== '') {
      lines.push(`Recommendation: ${args.recommendation.trim()}`)
    }
    if (Array.isArray(args?.smallDecisions) && args.smallDecisions.length > 0) {
      lines.push(`Small decisions already made: ${args.smallDecisions.map(item => typeof item === 'string' ? item : JSON.stringify(item)).join(' | ')}`)
    }
    if (typeof args?.reason === 'string' && args.reason.trim() !== '') {
      lines.push(`Reason: ${args.reason.trim()}`)
    }
    const text = lines.join('\n')
    const message = createUserMessage({
      content: [{ type: 'text', text }],
      source: {
        kind: 'turn-resident-lead-decision',
        form: 'relay',
        senderSessionId: agent.session.id,
        label: 'need-lead-decision',
        summary: 'NEED_LEAD_DECISION',
        batch: true,
      },
    })
    let targetAgent = parent.state?.agent ?? null
    if (targetAgent === null) {
      try {
        const raw = typeof ctx.agents?.list === 'function' ? ctx.agents.list() : []
        const list = Array.isArray(raw) ? raw : [...raw]
        targetAgent = list.find(item => item?.session?.id === parent.sessionId) ?? null
      } catch { /* contained */ }
    }
    if (targetAgent === null) {
      return { ...base, reason: 'parent-not-live', parentSession: parent.sessionId }
    }
    const targetState = bySession.get(parent.sessionId) ?? null
    const open = targetState ? targetState.turnOpen === true : targetAgent.status === 'running'
    try {
      if (open) targetAgent.steer(message)
      else targetAgent.followup(message)
    } catch (error) {
      return { ...base, reason: `route-failed: ${String(error)}`, parentSession: parent.sessionId }
    }
    return {
      delivered: true,
      messageId: message.id,
      targetSessionId: parent.sessionId,
      targetTurn: targetState?.turn ?? null,
      mode: open ? 'same-turn' : 'followup',
      sourceKind: 'turn-resident-lead-decision',
      batch: true,
    }
  }

  // ---- event wiring -------------------------------------------------------

  offs.push(ctx.on('loader/volatile-update', (paths) => {
    try {
      applyConfigChange(paths)
    } catch (error) {
      ctx.logger?.warn?.(`turn-resident: volatile config update failed: ${String(error)}`)
    }
  }))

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
    state.waiting = true
    armWaitTimers(state)
    setPhase(state, 'parked')
  }))

  offs.push(ctx.on('agent/unparked', (payload) => {
    const state = byAgent.get(payload.agent)
    if (!state) return
    clearWaitTimers(state)
    state.parkedSince = undefined
    state.waiting = false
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
      if (!state || state.mainSession !== true) return
      if (!globalLongTurnEnabled()) return
      if (state.enabled === false && !isForcedTurn(state)) return
      if (payload.signal?.aborted === true) return
      // Auto long-turn: decide synchronously at every stop boundary. Holds arm
      // the existing kernel park; zero holds disarm it so the turn ends
      // natively with turn/end completed. No await, no model call, no polling.
      if (isAutoLike(state) && state.phase !== 'finalizing') {
        evaluateAutoStop(state, payload)
        return
      }
      if (state.phase === 'finalizing' && isAutoLike(state) && state.finishOutcome != null) {
        validateFinishSummary(state)
        return
      }
      if ((state.mode === 'resident' || state.mode === 'auto' || isForcedTurn(state)) && state.phase === 'finalizing') {
        validateFinalReport(payload.agent, payload.signal)
      }
    } catch (error) {
      const state = byAgent.get(payload.agent)
      if (state && isAutoLike(state)) {
        try { state.agent.disableTurnResidency?.('auto-probe-error') } catch { /* fail-open */ }
        state.pendingHolds = []
        setPhase(state, state.turnOpen ? 'active' : 'armed', { reason: 'auto-probe-error' })
      } else if (state) {
        failOpen(state, 'error', { reason: `turn-stopping-validation-error: ${String(error)}` })
      }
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
    if (event.type === RECORD_SETTING) {
      applySettingRecord(state, event)
      return
    }
    // /long-turn force detection must run even while the session switch is
    // OFF: an armed one-shot or a long-turn-command task message forces only
    // this turn; the persistent switch stays untouched.
    if (event.type === 'user/message') {
      applyLongTurnForce(state, event, state.enabled === false ? 'off-forced' : 'auto-forced')
    }
    const forcedOffActive = state.enabled === false && isForcedTurn(state)
    const pluginAvailable = state.mainSession === true && globalLongTurnEnabled()
    if (!pluginAvailable || (state.enabled === false && !forcedOffActive)) {
      // OFF is fail-open for the plugin: keep only minimal turn timing
      // bookkeeping for status/RPC readers; never build ledgers, write
      // resident records, arm parking, or run final-report validation.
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
        state.pendingHolds = []
        state.turnMarkerFor = null
        state.turnOpen = true
        clearWaitTimers(state)
        state.waitIntent = null
        state.activeWait = null
        clearWaitFields(state)
        state.finishDetach = false
        state.finishOutcome = null
        state.finishDeclaredAt = null
        state.finishDetached = false
        state.finishReminderCount = 0
        state.finishRejectCount = 0
        state.emptyWakeCount = 0
        state.lastStep = null
        state.turnBaseline = null
      } else if (event.type === 'turn/end' && event.data && typeof event.data.turn === 'number') {
        clearWaitTimers(state)
        state.waitIntent = null
        if (state.activeWait) clearActiveWait(state, 'turn-end', { emit: false })
        clearWaitFields(state)
        state.finishDetach = false
        state.finishReminderCount = 0
        state.finishRejectCount = 0
        state.lastStep = null
        state.turnBaseline = null
        state.turn = event.data.turn
        state.turnEndedAt = event.time
        state.turnEndReason = event.data?.reason?.kind ?? 'unknown'
        state.turnOpen = false
        state.parkedSince = undefined
        state.turnForced = false
        state.forcedTurn = null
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
        state.turnResident = state.mode === 'resident' || state.mode === 'auto'
        state.turnAuto = state.mode === 'auto'
        state.turnForced = false
        state.forcedTurn = null
        state.pendingHolds = []
        clearWaitTimers(state)
        state.waitIntent = null
        state.activeWait = null
        clearWaitFields(state)
        state.finishDetach = false
        state.finishOutcome = null
        state.finishDeclaredAt = null
        state.finishDetached = false
        state.finishReminderCount = 0
        state.finishRejectCount = 0
        state.emptyWakeCount = 0
        state.lastStep = null
        state.turnBaseline = null
        state.ledger = []
        state.stepSources = new Map()
        state.finalReport = null
        state.finalizingLedger = null
        state.reportAttemptSteps = new Set()
        state.pendingSubmission = null
        state.reportDraft = null
        state.attempts = 0
        state.turnMarkerFor = null
        if (state.mode === 'resident' || state.mode === 'auto') {
          const isAuto = state.mode === 'auto'
          // Auto mode must not park unconditionally: kernel residency stays
          // disarmed until the turn-stopping boundary finds pending holds.
          if (isAuto) {
            try { state.agent.disableTurnResidency?.('auto-evaluate') } catch { /* fail-open */ }
          } else {
            // Re-arm the kernel residency for every resident turn (finish()
            // disables parking for the final report of the previous turn).
            armKernelResidency(state)
          }
          setPhase(state, 'active', { reason: state.reason ?? (isAuto ? 'auto' : 'resident') })
          captureTurnBaseline(state)
          const degraded = state.pendingDegraded
          state.pendingDegraded = null
          queueMicrotask(() => {
            state.turnMarkerFor = turn
            appendRecordSafe(state, RECORD_TURN, {
              v: 1,
              turn,
              resident: true,
              ...(isAuto ? { auto: true } : {}),
              reason: state.reason ?? (isAuto ? 'auto' : 'resident'),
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
            const lostWait = state.pendingLostWait
            state.pendingLostWait = null
            if (lostWait && Array.isArray(lostWait.boundSources) && lostWait.boundSources.length > 0
              && lostWait.awaitUser !== true && !(lostWait.timeoutMs > 0)) {
              const { live } = liveBoundHolds(state, lostWait.boundSources)
              if (live.length === 0) {
                try {
                  state.emptyWakeCount = (state.emptyWakeCount ?? 0) + 1
                  const wakeId = makeWakeId(state)
                  const message = syntheticMessageFor(state, 'lost-holds', wakeId, lostWait.waitId, lostWait.boundSources)
                  appendWaitRecord(state, {
                    v: 1,
                    kind: 'wake',
                    phase: 'lost-holds',
                    wakeId,
                    turn,
                    ...(lostWait.waitId ? { waitId: lostWait.waitId } : {}),
                    label: 'lost-holds',
                    boundSources: lostWait.boundSources,
                    synthetic: true,
                    messageId: message.id,
                    time: Date.now(),
                  })
                  state.recentWake = {
                    kind: 'lost-holds',
                    label: 'lost-holds',
                    at: Date.now(),
                    turn,
                    ...(lostWait.waitId ? { waitId: lostWait.waitId } : {}),
                    synthetic: true,
                    emptyWakeCount: state.emptyWakeCount,
                  }
                  state.agent.steer(message)
                } catch (error) {
                  ctx.logger?.warn?.(`turn-resident: lost-holds notice failed: ${String(error)}`)
                }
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
        state.lastStep = event.data.step
        if (state.activeWait) clearActiveWait(state, 'step', { emit: false })
        state.waiting = false
        return
      }
      case 'step/end': {
        state.openStep = null
        return
      }
      case 'user/message': {
        const source = event.data?.source
        if (source?.kind && source.kind !== 'runtime-context' && source.kind !== 'turn-resident/wait') {
          state.emptyWakeCount = 0
        }
        if (source?.kind && source.kind !== 'runtime-context' && source.kind !== 'turn-resident/reminder') {
          state.finishReminderCount = 0
        }
        if (source?.kind && source.kind !== 'runtime-context') state.waitIntent = null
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
        if (state.phase === 'finalizing' && state.finishOutcome != null && toolCallCount > 0 && isAutoLike(state)) {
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
            ...(sourceKind !== undefined ? { sourceKind } : {}),
          }
        }
        return
      }
      case 'turn/end': {
        const reason = event.data.reason
        state.turnEndedAt = event.time
        state.turnEndReason = typeof reason?.kind === 'string' ? reason.kind : 'unknown'
        clearWaitTimers(state)
        if (state.activeWait) clearActiveWait(state, 'turn-end', { emit: false })
        state.waitIntent = null
        clearWaitFields(state)
        state.finishDetach = false
        state.lastStep = null
        state.turnBaseline = null
        const forcedOff = state.enabled === false && isForcedTurn(state)
        if (forcedOff) {
          // The one-turn force expires at turn/end; the persistent switch stays
          // OFF and the next turn is native again.
          state.turnForced = false
          state.forcedTurn = null
          state.pendingHolds = []
          state.mode = 'off'
          try { state.agent.disableTurnResidency?.('force-expire') } catch { /* fail-open */ }
        } else if (isForcedTurn(state)) {
          // Force expires with the turn; turnAuto/turnResident remain for the
          // completed-turn status and the next turn start resets them.
          state.turnForced = false
          state.forcedTurn = null
        }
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
          } else if (state.mode === 'auto') {
            state.pendingHolds = []
            try { state.agent.disableTurnResidency?.('auto-evaluate') } catch { /* fail-open */ }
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
        if ((state.mode === 'resident' || state.mode === 'auto') && state.phase !== 'off' && state.phase !== 'degraded') {
          if (state.phase === 'finalizing') {
            failOpen(state, 'error', { reason: 'turn-ended-unqualified' })
          } else if (state.mode === 'resident') {
            armKernelResidency(state)
            setPhase(state, 'armed')
          } else {
            state.pendingHolds = []
            try { state.agent.disableTurnResidency?.('auto-evaluate') } catch { /* fail-open */ }
            setPhase(state, 'armed')
          }
          return
        }
        if (forcedOff) {
          setPhase(state, 'off', { reason: 'long-turn-force-expired' })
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
      description: 'Explicitly finish the main-agent long turn and produce its final summary. Call only when the user request is fully complete (outcome:"complete") or a major gate needs user sign-off (outcome:"gate"); an ordinary assistant reply does not end the long turn. In auto/forced long-turn mode this enters finalizing in the same turn: your VERY NEXT assistant response must be the complete visible final summary as PURE TEXT with NO tool calls; it is validated and sealed as the final answer. For complete, synthesize ALL internal rounds/results/deliverables and unresolved items; for gate, explain the major gate, options, recommendation, and small decisions already made. detach:true records that remaining live holds should be ignored (live background work is not killed) and still requires the final summary. Manual resident mode keeps the TWO-STEP report protocol: call turn_resident_report_submit with coveredSteps, then write the pure-text final report in the following response.',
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
            turn: { type: 'number' },
            reason: { type: 'string' },
            protocol: { type: 'string' },
            detach: { type: 'boolean' },
            outcome: { type: 'string' },
            instruction: { type: 'string' },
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
      name: 'turn_resident_wait',
      host: 'independent',
      description: 'Declare an explicit wait at the next stop of this long turn. Default auto mode already waits for turn-owned live holds; use this only when you need to wait for user input (awaitUser:true), a one-shot deadline checkpoint (timeoutMs), or a specific subset of currently live sources (sources). It never parks without a wake path: sources must match live holds now (job:<id>, subagent:<sessionId>, watcher:<id>, sentinel, watcher-events, probe:<id>, or a full pendingHolds entry); unknown/settled sources, speculative future work, and empty waits are rejected with availableHolds/actions. After every wake re-evaluate the task instead of predicting future operations; call again if another wait is needed.',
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
            note: { type: 'string' },
          },
        },
        render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
      },
      async execute(args, exec) {
        const agent = exec?.agent
        if (!agent) return { accepted: false, reason: 'no-agent', availableHolds: [], availableActions: [] }
        return jsonSafe(declareWaitIntent(agent, args ?? {}))
      },
    })))

    toolDisposers.push(ctx.tools.register(defineTool({
      name: 'turn_resident_report_submit',
      host: 'independent',
      description: 'Record final-report coverage (step 1 of the two-step final-report protocol). Call this in the assistant response BEFORE the final report, listing every response step from the output ledger in coveredSteps; no report body is needed here. After it succeeds, the NEXT assistant response must be the complete visible final report as PURE TEXT with NO tool calls (no tool-call blocks); that text-only step is validated and sealed as the terminal final answer. Do not write the report text and call this tool in the same step.',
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
            next: { type: 'string' },
            protocol: { type: 'string' },
            sameStepReportRejected: { type: 'boolean' },
            reason: { type: 'string' },
          },
        },
        render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
      },
      async execute(args, exec) {
        const agent = exec?.agent
        if (!agent) return { recorded: false, reason: 'no-agent' }
        // Do NOT call exec.concludeTurn() here: the submit step is step 1 of
        // the two-step protocol. The kernel must naturally continue to the
        // next model step, where the model writes the pure-text final report;
        // validation/sealing happens at THAT step's turn-stopping boundary.
        const result = submitReport(agent, args ?? {})
        if (result.recorded === true && result.sameStepReportRejected === true
          && typeof exec.concludeTurn === 'function') {
          // Legacy same-step report+submit: force the stop boundary so Host
          // validation records a clear same-step rejection and steers the
          // required pure-text report step next.
          exec.concludeTurn()
        }
        return jsonSafe(result)
      },
    })))
    toolDisposers.push(ctx.tools.register(defineTool({
      name: 'turn_resident_lead_decision',
      host: 'independent',
      description: 'Child/subagent sessions only: send ONE batched [NEED_LEAD_DECISION] message to the parent/main session for a genuine major gate (context, options, recommendation, small decisions already made). Do not use for small decisions or status pings. Routes into the parent main long turn as a same-turn internal step when it is open/parked, or followup when idle; returns delivered:false with no-parent/not-subagent/disabled otherwise.',
      parameters: {
        context: { type: 'string', required: true, description: 'Gate context: what decision is needed and why.' },
        options: { type: 'array', items: { type: 'string' }, description: 'Concrete options for the lead/user.' },
        recommendation: { type: 'string', description: 'Your recommended option and why.' },
        smallDecisions: { type: 'array', items: { type: 'string' }, description: 'Small decisions already made autonomously (choice + reason).' },
        reason: { type: 'string', description: 'Optional short machine-readable reason.' },
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: true,
          properties: {
            delivered: { type: 'boolean', required: true },
            reason: { type: 'string' },
            messageId: { type: 'string' },
            targetSessionId: { type: 'string' },
            targetTurn: { type: 'number' },
            mode: { type: 'string' },
            hint: { type: 'string' },
          },
        },
        render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
      },
      async execute(args, exec) {
        return jsonSafe(deliverLeadDecision(exec?.agent, args ?? {}))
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
      description: 'Report turn-resident mode, phase, current turn, wait state (waiting/waitMode/waitReason/boundSources/awaitUser/waitDeadline/recentWake/pendingHolds), ledger and last final report for this session.',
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

  // ---- /long-turn slash command ------------------------------------------
  // The command handler never sends the slash command line to the model. It
  // either arms a one-shot force (no text) or submits the task text as a real
  // user message with a truthful source that forces exactly that turn.
  function longTurnCommandHandler(invocation) {
    try {
      const agent = invocation?.agent
      if (!agent) return { kind: 'error', text: '/long-turn requires a live session agent.' }
      let state = byAgent.get(agent)
      if (!state) {
        attach(agent, 'manual')
        state = byAgent.get(agent)
      }
      if (!state) return { kind: 'error', text: '/long-turn could not attach to this session.' }
      if (state.mainSession !== true) {
        return { kind: 'error', text: '/long-turn is only available in main/root sessions; child/subagent sessions run normal turns.' }
      }
      if (!globalLongTurnEnabled()) {
        return { kind: 'error', text: '/long-turn is disabled because the global long-turn setting is off.' }
      }
      const text = typeof invocation.rawInput === 'string' ? invocation.rawInput.trim() : ''
      if (text.length === 0) {
        const result = armLongTurn(state, typeof invocation.commandId === 'string' ? invocation.commandId : undefined)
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
          kind: 'long-turn-command',
          form: 'user',
          ...(typeof invocation.commandId === 'string' ? { commandId: invocation.commandId } : {}),
        },
      })
      const busy = state.turnOpen === true || agent.status === 'running'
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
        agent.followup(message)
      } catch (error) {
        return { kind: 'error', text: `/long-turn could not submit the task: ${String(error)}` }
      }
      return {
        kind: 'success',
        text: busy
          ? 'Long-turn task queued: the next turn in this session is forced to long-turn mode only (the session switch is not changed).'
          : 'Long-turn task submitted: this turn is forced to long-turn mode only (the session switch is not changed).',
      }
    } catch (error) {
      return { kind: 'error', text: `/long-turn failed: ${String(error)}` }
    }
  }

  if (typeof ctx.inject === 'function') {
    try {
      ctx.inject(['commands'], (commandCtx) => {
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
      ctx.logger?.warn?.(`turn-resident: /long-turn command registration failed: ${String(error)}`)
    }
  }

  // ---- round-report style contract (system-level, dynamic) ----------------
  // A single dynamic system-prompt section is visible to the model only while
  // a long-turn mode is active (auto/resident, or a forced OFF/ON turn). OFF
  // sessions get an empty section (withdrawn), so nothing leaks into native
  // turns. The text is a constant: it never grows per step or per wake and
  // adds no user-visible message. System-prompt admission keeps the section
  // stable across steps of the same mode.
  let disposeRoundStyle = null
  let disposeSubagentProtocol = null

  function roundStyleActiveForSession(session) {
    if (!session || typeof session.id !== 'string') return false
    const state = bySession.get(session.id)
    if (!state) return false
    if (state.mainSession !== true || !globalLongTurnEnabled()) return false
    if (isForcedTurn(state)) return true
    if (state.pendingForcedHint && state.pendingForcedHint.turnAtHint !== state.turn) return true
    return state.mode === 'auto' || state.mode === 'resident'
  }

  function subagentProtocolActiveForSession(session) {
    if (!session || typeof session.id !== 'string') return false
    if (!globalLongTurnEnabled() || !subagentDecisionProtocolEnabled()) return false
    return !isMainSession(session)
  }

  if (typeof ctx.inject === 'function') {
    try {
      // Keep the explicit plugins.bundle.config/settings page (configForms entry
      // `turn-resident`) as the only settings surface: no auto-generated page.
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
          disposeRoundStyle = promptCtx.systemPrompt.section({
            name: ROUND_REPORT_STYLE_SECTION,
            order: promptCtx.systemPrompt.getSectionOrder('PLAN_POLICY') + 10,
            replacement: '',
            retirement: 'The turn-resident round-report style contract no longer applies.',
            text: (context) => {
              const session = context?.session ?? context?.agent?.session
              return roundStyleActiveForSession(session) ? ROUND_REPORT_STYLE_PROMPT : ''
            },
          })
          disposeSubagentProtocol = promptCtx.systemPrompt.section({
            name: SUBAGENT_PROTOCOL_SECTION,
            order: promptCtx.systemPrompt.getSectionOrder('PLAN_POLICY') + 11,
            replacement: '',
            retirement: 'The turn-resident subagent decision protocol no longer applies.',
            text: (context) => {
              const session = context?.session ?? context?.agent?.session
              return subagentProtocolActiveForSession(session) ? SUBAGENT_PROTOCOL_PROMPT : ''
            },
          })
        } catch (error) {
          ctx.logger?.warn?.(`turn-resident: round-report style section failed: ${String(error)}`)
        }
      })
    } catch (error) {
      ctx.logger?.warn?.(`turn-resident: systemPrompt injection failed: ${String(error)}`)
    }
  }

  function cleanup() {
    if (typeof disposeRoundStyle === 'function') {
      try { disposeRoundStyle() } catch { /* contained */ }
      disposeRoundStyle = null
    }
    if (typeof disposeSubagentProtocol === 'function') {
      try { disposeSubagentProtocol() } catch { /* contained */ }
      disposeSubagentProtocol = null
    }
    for (const state of [...byAgent.values()]) {
      clearWaitTimers(state)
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
