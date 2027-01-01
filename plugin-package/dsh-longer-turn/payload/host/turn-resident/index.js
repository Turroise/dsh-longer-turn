/**
 * dsh-longer-turn Host core (DSH 0.4.0-rc.1; v0.0.7 main-agent finish-only lifecycle).
 *
 * Pairs with the minimal agent-loop park patch (packaged agent-loop patch). Keeps one
 * turn open across event-driven waits, records durable plugin:turn-resident/*
 * receipts, and runs the explicit finish -> pure-text final summary protocol
 * for main sessions (manual resident keeps the two-step report protocol).
 * Volatile Host Config: globalLongTurnEnabled + subagentDecisionProtocol.
 *
 * Lifecycle contracts: see the bundled plugin documentation.
 */
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { appendPluginRecord } from '@deepseek-ai/dsh-session-store'
import { defineTool } from '@deepseek-ai/dsh-tools'
import Schema from '@deepseek-ai/schemastery'
import { mkdirSync, writeFileSync, renameSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createHash } from 'node:crypto'
import { registerSubagentProtocol } from './subagent-protocol.js'

export const name = 'dsh-longer-turn'
export const inject = ['agents', 'tools', 'sessions']
/** Volatile Host settings (entry id `turn-resident`; settings/configForms live values). */
export const Config = Schema.object({
  globalLongTurnEnabled: Schema.boolean().default(true).volatile(),
  subagentDecisionProtocol: Schema.boolean().default(false).volatile(),
  autoFinishWhenUndecided: Schema.boolean().default(false).volatile(),
})

const RECORD_TURN = 'plugin:turn-resident/turn'
const RECORD_EVENT = 'plugin:turn-resident/event'
const RECORD_DEGRADED = 'plugin:turn-resident/degraded'
const RECORD_SETTING = 'plugin:turn-resident/setting'
const RECORD_COMMAND = 'plugin:turn-resident/command'
const RECORD_WAIT = 'plugin:turn-resident/wait'
const RECORD_STOP = 'plugin:turn-resident/stop'
const RECORD_CHECKPOINT = 'plugin:turn-resident/checkpoint'
const DEFAULT_ENABLED = true
const MAX_EMPTY_WAKES = 3
const DEFAULT_WAIT_RECHECK_MS = 30000
const MAIN_POLICY_SECTION = 'turn-resident:main-policy'
const MAIN_POLICY_MARKER = '[turn-resident main-policy:v1]'
const MAIN_POLICY_PROMPT = [
  `${MAIN_POLICY_MARKER} This main session uses turn-resident long-turn mode. A new turn starts in STANDBY: if no async hold appears and no explicit long-turn request is made, answer normally in one step; the turn ends natively without finish/wait calls.`,
  'If the current turn becomes RESIDENT (a /long-turn force/arm, an owned async hold such as a background job/subagent/watcher/sentinel wake, or a human steer/queued injection), an ordinary reply does not end it: keep working, waiting, or finish explicitly. To finish, call turn_resident_finish with outcome:"complete" (the user request is fully done) or "gate" (a major user decision is needed). Your VERY NEXT assistant response must be the complete visible final report as PURE TEXT with NO tool calls, covering THIS long turn\'s work, results, deliverables and unresolved items only; do not re-summarize or repeat conclusions from earlier completed long turns (mention earlier context only if changed or needed). For gate, give the gate, options, recommendation and small decisions already made.',
  'Keep each intermediate visible reply a concise progress update: 2-4 short bullets or 1-3 sentences covering only what this step did, key results/decisions, outputs if any, and the next step; do not restate earlier work or write a mini final report; keep using tools/genUI when useful (do not suppress tool calls).',
  'Ending decision: you decide whether THIS long turn ends or keeps waiting, based on the user\'s latest intent and the actual task progress. If the user accepted the work, handed it off, or says only a background/sentinel reminder remains, or the task is complete, end this long turn by calling turn_resident_finish(complete) (or gate for a major user decision); watchers, jobs, sentinels and probes remain alive for future turns and are woken by future events, so ending now never cancels them. If the user\'s requirements are unfinished and a live sentinel/watcher/job/subagent is needed to continue the task, keep waiting by calling turn_resident_wait bound to the live holds/sources, or continue working with tools. Holds do not force either choice. If the user says anything meaning end/wrap up this round ("本轮可以结束了", "先到这里", "收工", "圆满收工", "结束本轮", "等待哨兵触发就好", "wrap up", "we\'re done") or the task is complete, call finish rather than only replying or calling wait; an explicit natural-language user request to end or wrap up this long turn means end the long turn. If no holds are live, a plain-text stop is accepted as an implicit completion safety net, but still prefer calling finish so the ledgerDigest is included; if holds are live and you stop without finish/wait, the Host applies its configured default silently (keep waiting by auto-parking unless auto-finish-when-undecided is enabled). A live cost-gate probe means wait for the low-price window; do not end this turn merely because of that gate.',
  'Write the final report as natural user-facing prose in the user\'s language and tone; do NOT open with or wrap it in a fixed boilerplate label such as "Final Summary" or its Chinese equivalent, use meaningful headings only when helpful, and keep it specific to the current long turn. Do not number or narrate internal steps; there is only this one long turn and its work.',
  'Use the official ask_user_question card for an initial major gate; make small decisions locally; never use /goal. Wait only via turn_resident_wait bound to live owned sources/awaitUser/timeoutMs; parked waits make zero model requests. The Host keeps a ledger and checkpoint scoped to the current turn; if earlier messages were compacted, rely on the Host ledger digest in turn_resident_finish/turn_resident_status/turn_resident_wait results for earlier work in THIS long turn; the final report must synthesize ALL of this long turn\'s work. When delegating, tell subagents to follow the subagent decision protocol when enabled (small decisions autonomously; one batched [NEED_LEAD_DECISION] only for a major gate; otherwise one final handoff).',
  'Ending is explicit only for resident turns; OFF/child/standby turns keep native DSH behavior. A user stop (stop button/force cancel) enters draining: the next assistant response must be a concise pure-text phase-end summary (completed/key conclusions/output paths/unfinished/next suggestions) for this long turn only, with NO tools and no fixed boilerplate label; a second stop force-aborts immediately.',
].join(' ')
const DRAIN_PROMPT = '[turn-resident drain] 用户已请求停止当前长轮次并进入收尾（draining）。请仅输出纯文本收尾汇报，禁止任何工具调用：只总结本长轮次（当前 turn）的已完成/关键结论/产出或交付物路径/未完成项/后续建议；不要重复更早长轮次；自然措辞，不要以固定套话标题开头或包裹。用户再次停止会立即强制中止。'
const USER_END_PROMPT = '[turn-resident user-end] 用户已明确要求结束当前长轮次（不是结束某个内部小轮次）。请仅输出面向用户的纯文本最终汇报，禁止任何工具调用：只综合本长轮次（当前 turn）的工作成果、结果、交付物与未决项；不要重复或复述更早完成的其它长轮次（仅在变化/依赖必要时提及）；自然措辞、匹配用户语言与语气，不要以固定套话标题开头或包裹，可按需使用有意义的标题。宿主会校验并以此响应结束本长轮次。'
const MAX_FINISH_REMINDERS = 3
const MAX_FINISH_REJECTIONS = 3
const DEFAULT_DRAIN_TIMEOUT_MS = 60000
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
        // 0.4: attached jobs are foreground calls waiting inside a tool step;
        // only detached/background jobs are async holds for a resident turn.
        if (job && job.attached !== true && (job.status === 'running' || job.status === 'stopping')) holds.push(`job:${job.id ?? 'unknown'}:${job.status}`)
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
    return readConfigBoolean('subagentDecisionProtocol', false)
  }
  function autoFinishWhenUndecidedEnabled() {
    return readConfigBoolean('autoFinishWhenUndecided', false)
  }
  function drainTimeoutMs() {
    const env = Number(process.env.TR_DRAIN_TIMEOUT_MS)
    if (Number.isFinite(env) && env > 0) return env
    const cfg = Number(config?.drainTimeoutMs)
    if (Number.isFinite(cfg) && cfg > 0) return cfg
    return DEFAULT_DRAIN_TIMEOUT_MS
  }
  function checkpointRoot() {
    const explicit = typeof process.env.TR_CHECKPOINT_DIR === 'string' && process.env.TR_CHECKPOINT_DIR.length > 0
      ? process.env.TR_CHECKPOINT_DIR
      : null
    if (explicit) return explicit
    const home = typeof process.env.DSH_HOME === 'string' && process.env.DSH_HOME.length > 0
      ? process.env.DSH_HOME
      : join(process.env.HOME ?? '.', '.dsh')
    return join(home, 'longer-turn', 'checkpoints')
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
        clearDrainTimer(state)
        state.draining = false
        state.drainInstructionSent = false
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
        writeCheckpoint(state, 'global-disabled')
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
  /** @type {Map<string, (input: any) => any>} */
  const finishGuards = new Map()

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
        autoFinishWhenUndecided: autoFinishWhenUndecidedEnabled(),
        mainSession: state.mainSession === true,
        effectiveEnabled: effectiveEnabledOf(state),
        draining: state.draining === true,
        drainRequestedAt: state.drainRequestedAt ?? null,
        drainReason: state.drainReason ?? null,
        gracefulStopAvailable: gracefulStopAvailableFor(state),
        drainOutcome: state.drainOutcome ?? null,
        stopRequested: state.stopRequested === true,
        compactionCount: state.compactionCount ?? 0,
        checkpointAvailable: state.checkpointLoaded != null,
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
      drainSummary: state.drainFallbackSummary ?? null,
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
        if (state.drainOutcome === 'forced' || state.stopRequested === true) return 'stopped'
        if (state.turnAuto === true || state.turnResident === true) return 'completed'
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
    clearDrainTimer(state)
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
    state.turnResident = false
    state.turnPromoted = false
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
      if (state.mainSession === true && source === 'resume' && lastResidentTurn !== null && state.enabled !== false && globalLongTurnEnabled()) {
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

  // ---- v0.0.8 checkpoint, drain/stop, compaction helpers -------------------
  function checkpointPath(sessionId) {
    return join(checkpointRoot(), `${String(sessionId).replace(/[^A-Za-z0-9._-]/g, '_')}.json`)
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
      for (const hold of collectOwnedHolds(state)) holds.push(hold)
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
      ctx.logger?.warn?.(`turn-resident: checkpoint write failed: ${String(error)}`)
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
      emitState(state)
      return true
    } catch (error) {
      ctx.logger?.warn?.(`turn-resident: checkpoint recovery injection failed: ${String(error)}`)
      return false
    }
  }

  function gracefulStopAvailableFor(state) {
    return Boolean(state && state.mainSession === true && globalLongTurnEnabled()
      && state.turnOpen === true && (state.enabled !== false || isForcedTurn(state))
      && (state.turnResident === true || isForcedTurn(state))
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
      return appendRecordSafe(state, RECORD_STOP, jsonSafe(data))
    } catch {
      return undefined
    }
  }

  function fallbackSummaryFor(state) {
    try {
      const cp = checkpointDigest(state, 'fallback')
      const rounds = cp.rounds ?? []
      const outputs = cp.outputs ?? []
      const lastVisible = [...rounds].reverse().find(r => r.preview)
      const lines = [
        `[宿主兜底摘要 / host fallback summary] turn ${state.turn ?? '?'} stopped before the model wrote a stop summary (${state.drainFallbackReason ?? state.drainReason ?? 'forced'}).`,
        `- completed work entries: ${rounds.length}${rounds.length ? `; latest: #${rounds[rounds.length - 1].step + 1} ${String(rounds[rounds.length - 1].preview ?? '').slice(0, 240)}` : ''}`,
        `- outputs/deliverables: ${outputs.join(', ') || 'none recorded in checkpoint'}`,
        `- unsettled holds: ${(cp.holds ?? []).join(', ') || 'none recorded'}`,
        `- next suggestion: check the saved files/checkpoint (${checkpointPath(state.sessionId)}) and resume from the last completed round if needed.`,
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
      for (const hold of collectHolds(state)) state.retiredHolds.add(holdKeyOf(hold))
      for (const hold of collectOwnedHolds(state)) state.retiredHolds.add(holdKeyOf(hold))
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

  /**
   * True when a wake/hold message belongs to a stopped turn (or arrives while
   * draining) and must not open a new turn or promote one.
   */
  function shouldSuppressWake(state, payload) {
    try {
      const message = payload?.message ?? payload
      if (!message || typeof message !== 'object') return false
      const source = message.source ?? {}
      const kind = typeof source.kind === 'string' ? source.kind : ''
      if (kind === 'user' || kind === 'skill-invocation') return false
      // dsh-bridge relay messages always wake/resume the turn, even while a
      // drain is pending; they are never stale holds.
      if (kind === 'dsh-bridge') return false
      const asyncKind = ASYNC_WAKE_KINDS.has(kind) || kind === 'tool-jobs' || kind === 'watcher' || kind === 'sentinel' || kind === 'subagent-settled'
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
      emitState(state)
      return true
    } catch (error) {
      ctx.logger?.warn?.(`turn-resident: drain instruction failed: ${String(error)}`)
      return false
    }
  }

  function beginDrain(state, opts = {}) {
    if (!state) return { accepted: false, draining: false, reason: 'unknown-session' }
    if (!state.mainSession) return { accepted: false, draining: false, reason: 'not-resident' }
    if (!globalLongTurnEnabled()) return { accepted: false, draining: false, reason: 'disabled' }
    if (state.enabled === false && !isForcedTurn(state)) return { accepted: false, draining: false, reason: 'disabled' }
    if (state.draining === true) return { accepted: true, draining: true, reason: 'already-draining' }
    if (!state.turnOpen || state.turn === null) return { accepted: false, draining: false, reason: 'not-running' }
    if (state.turnResident !== true && !isForcedTurn(state)) return { accepted: false, draining: false, reason: 'not-resident' }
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
    clearWaitTimers(state)
    state.activeWait = null
    state.waiting = false
    clearWaitFields(state)
    state.pendingArmed = null
    state.pendingForcedHint = null
    state.reportDraft = null
    state.postFinishToolCalls = false
    retireHoldsForStop(state)
    setPhase(state, 'draining', { reason: 'draining' })
    appendStopRecord(state, {
      v: 1, kind: 'stop', phase: 'requested', turn: state.turn, source, reason,
      drainReason: 'user', at: now,
    })
    writeCheckpoint(state, 'drain-requested')
    clearDrainTimer(state)
    const timeout = drainTimeoutMs()
    const timer = setTimeout(() => {
      state.drainTimer = null
      try {
        if (state.draining === true && state.turnOpen) {
          failDrainFallback(state, 'drain-timeout')
        }
      } catch (error) {
        ctx.logger?.warn?.(`turn-resident: drain timeout failed: ${String(error)}`)
      }
    }, timeout)
    if (typeof timer.unref === 'function') timer.unref()
    state.drainTimer = timer
    if (wasParked) issueDrainInstruction(state)
    emitState(state)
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
    appendStopRecord(state, {
      v: 1, kind: 'stop', phase: 'forced', turn: state.turn, reason, source: state.drainSource ?? 'user', at: Date.now(),
    })
    writeCheckpoint(state, 'drain-fallback')
    forceAbortAgent(state, 'drain-fallback')
    emitState(state)
  }

  function forceAbortAgent(state, reason = 'force-stop') {
    const agent = state?.agent
    if (!agent) return
    try {
      if (typeof agent.forceCancel === 'function') agent.forceCancel({ kind: 'user' }, { keepInbox: true })
      else agent.cancel?.({ kind: 'user' }, { keepInbox: true })
    } catch (error) {
      ctx.logger?.warn?.(`turn-resident: force abort failed: ${String(error)}`)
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
    state.drainFallbackReason = cause?.kind ? `forced:${cause.kind}` : 'forced'
    appendStopRecord(state, {
      v: 1, kind: 'stop', phase: 'forced', turn: state.turn,
      reason: state.drainFallbackReason, source: state.drainSource ?? 'user', at: Date.now(),
    })
    writeCheckpoint(state, 'stop-forced')
    emitState(state)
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
      clearWaitFields(state)
      state.reason = null
      state.phase = 'completed'
      retireHoldsForStop(state)
      appendStopRecord(state, {
        v: 1, kind: 'stop', phase: 'summarized', turn: state.turn,
        drainOutcome: 'summarized', stopRequested: true,
        finalStep: draft.step, finalSeq: draft.seq, finalMessageId: draft.messageId,
        source: state.drainSource ?? 'user', at: Date.now(),
      })
      writeCheckpoint(state, 'stop-summarized')
      try { state.agent.sealTurn?.('drain-summarized') } catch { /* fail-open */ }
      emitState(state)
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
      if (!state.turnOpen || !globalLongTurnEnabled()) return 'native'
      if (state.enabled === false && !isForcedTurn(state)) return 'native'
      if (state.turnResident !== true && !isForcedTurn(state)) return 'native'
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
    let state = sid ? bySession.get(sid) : null
    if (!state && sid) {
      const live = ctx.agents?.get?.(sid)
      if (live && !byAgent.has(live)) {
        attach(live, 'manual')
        state = bySession.get(sid) ?? null
      }
    }
    const mode = (modeArg === 'force' || modeArg?.mode === 'force') ? 'force' : 'graceful'
    if (!state) {
      return jsonSafe({ accepted: false, draining: false, reason: 'not-running' })
    }
    if (!state.mainSession) return jsonSafe({ accepted: false, draining: false, reason: 'not-resident' })
    if (!globalLongTurnEnabled()) return jsonSafe({ accepted: false, draining: false, reason: 'disabled' })
    if (state.enabled === false && !isForcedTurn(state)) return jsonSafe({ accepted: false, draining: false, reason: 'disabled' })
    if (mode === 'force') {
      if (state.draining === true || (state.turnOpen && (state.turnResident === true || isForcedTurn(state)))) {
        handleForcedStop(state, { kind: 'user' })
        forceAbortAgent(state, 'force-rpc')
        return jsonSafe({ accepted: true, draining: false, reason: 'forced' })
      }
      return jsonSafe({ accepted: false, draining: false, reason: state.turnOpen ? 'not-resident' : 'not-running' })
    }
    if (state.turnOpen === true && state.turnResident !== true && !isForcedTurn(state)) {
      appendStopRecord(state, {
        v: 1, kind: 'stop', phase: 'standby-direct', turn: state.turn,
        reason: 'standby-direct', source: 'user-rpc', at: Date.now(),
      })
      emitState(state)
      return jsonSafe({ accepted: false, draining: false, reason: 'not-resident' })
    }
    return jsonSafe(beginDrain(state, { source: 'user-rpc', reason: 'user-rpc' }))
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
    byAgent.set(agent, state)
    bySession.set(state.sessionId, state)
    state.checkpointLoaded = loadCheckpointFile(state.sessionId)
    if (state.checkpointLoaded && (state.checkpointLoaded.turnOpen === true
      || state.checkpointLoaded.stop?.draining === true
      || state.checkpointLoaded.stop?.stopRequested === true
      || state.checkpointLoaded.stop?.drainOutcome === 'forced'
      || state.checkpointLoaded.stop?.drainOutcome === 'summarized')) {
      state.checkpointRecovery = state.checkpointLoaded
    }
    try {
      if (typeof agent.setStopHandler === 'function') {
        agent.setStopHandler((payload) => stopDecisionForAgent(state, payload))
      }
      if (typeof agent.setWakeGate === 'function') {
        agent.setWakeGate((payload) => shouldSuppressWake(state, payload))
      }
    } catch (error) {
      ctx.logger?.warn?.(`turn-resident: stop handler registration failed: ${String(error)}`)
    }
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

  /**
   * Lazily promote the current open turn from native straight-through standby
   * to resident. Only deterministic triggers call this: /long-turn force, an
   * owned async hold, or a human/queued/async event during the turn. A new
   * ordinary user prompt never promotes by itself.
   */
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
    ensureTurnBaseline(state)
    writeCheckpoint(state, 'promotion')
    emitState(state)
    return true
  }

  function maybePromoteForHolds(state, source = 'hold') {
    if (!state || !state.turnOpen || state.turnResident === true || state.draining === true) return false
    if (!mainLifecycleAllowed(state)) return false
    let owned = []
    try {
      ensureTurnBaseline(state)
      owned = collectOwnedHolds(state)
    } catch { owned = [] }
    if (owned.length === 0) return false
    const summary = owned.slice(0, 4).join(',') + (owned.length > 4 ? `,+${owned.length - 4}` : '')
    return promoteTurn(state, `auto-hold:${summary}`, { force: state.enabled === false })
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
  /**
   * Compact Host-ledger digest (model-visible only via tool results; never a
   * user message or a wake). Covers ALL retained state.rounds (up to 60) with
   * step/turn/preview/toolCallCount/hasVisibleText/outputs plus roundsTotal,
   * ledgerCount, outputs, counts. Bounded to ~18k chars; all round summaries
   * are preserved first (preview budget shrinks with round count), only the
   * outputs tail may be omitted and marked truncated/outputsOmitted.
   */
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
      try { for (const hold of collectOwnedHolds(state)) holds.push(hold) } catch { /* contained */ }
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
    if (!globalLongTurnEnabled()) return { accepted: false, turn: state.turn, reason: 'global-disabled' }
    if (state.enabled === false && !isForcedTurn(state)) return { accepted: false, turn: state.turn, reason: 'session-disabled' }
    if (state.draining === true) return { accepted: false, turn: state.turn, reason: 'draining' }
    if (state.phase === 'finalizing') return { accepted: false, turn: state.turn, reason: 'already-finalizing' }
    if (!state.turnOpen) return { accepted: false, turn: state.turn, reason: 'not-running' }
    if (state.phase === 'off' || state.phase === 'degraded') return { accepted: false, turn: state.turn, reason: 'not-active' }
    if (state.turnResident !== true && !isForcedTurn(state)) return { accepted: false, turn: state.turn, reason: 'standby' }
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
      source: opts.source === 'user-end' ? 'user-end' : 'tool',
      time: state.finishDeclaredAt,
    })
    writeCheckpoint(state, 'finish-declared')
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
    const state = byAgent.get(agent)
    if (!state) return { accepted: false, turn: null, reason: 'unknown-agent' }
    if (state.mainSession !== true) return { accepted: false, turn: state.turn, reason: 'not-main-session' }
    if (!globalLongTurnEnabled()) return { accepted: false, turn: state.turn, reason: 'global-disabled' }
    if (state.enabled === false && !isForcedTurn(state)) return { accepted: false, turn: state.turn, reason: 'session-disabled' }
    if (state.draining === true) return { accepted: false, turn: state.turn, reason: 'draining' }
    if (state.phase === 'finalizing') return { accepted: false, turn: state.turn, reason: 'already-finalizing' }
    if (!state.turnOpen) return { accepted: false, turn: state.turn, reason: 'not-running' }
    if (state.turnResident !== true && !isForcedTurn(state)) {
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
    const guards = [...finishGuards.entries()]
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
          ctx.logger?.warn?.(`turn-resident: finish guard "${id}" failed (fail-open): ${String(error)}`)
          continue
        }
        if (decision && typeof decision.then === 'function') {
          return Promise.resolve(decision).then(
            (value) => finishDenialFromGuard(value) ?? runGuards(index + 1),
            (error) => {
              ctx.logger?.warn?.(`turn-resident: finish guard "${id}" failed (fail-open): ${String(error)}`)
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
      clearWaitTimers(state)
      state.activeWait = null
      clearWaitFields(state)
      state.reason = null
      state.phase = 'completed'
      writeCheckpoint(state, 'finish-sealed')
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
    // v0.1.4: an invalid final response must never inject another same-turn
    // prompt (that would create an extra internal round). Record the rejection
    // and fail open immediately; the rejected record keeps the evidence.
    state.lastExit = 'finish-summary-rejected'
    state.reason = rejectReason
    failOpen(state, 'finish-summary-rejected', { reason: rejectReason })
    writeCheckpoint(state, 'finish-rejected')
    emitState(state)
    return false
  }

  function deliverEvent(target, event) {
    const state = typeof target === 'object' && target !== null && target.session
      ? byAgent.get(target)
      : bySession.get(typeof target === 'string' ? target : target?.id)
    if (!state) return { delivered: false, duplicate: false, reason: 'unknown-session' }
    if (state.draining === true) {
      return { delivered: false, duplicate: false, reason: 'draining' }
    }
    if (event && event.source && shouldSuppressWake(state, { message: { source: event.source, content: event.content ?? [{ type: 'text', text: event.text ?? '' }] } })) {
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
        autoFinishWhenUndecided: autoFinishWhenUndecidedEnabled(),
        mainSession,
        effectiveEnabled: mainSession && globalOn && setting.enabled,
        draining: false,
        drainRequestedAt: null,
        drainReason: null,
        gracefulStopAvailable: false,
        drainOutcome: null,
        stopRequested: false,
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
      gracefulStopAvailable: gracefulStopAvailableFor(state),
      drainOutcome: state.drainOutcome ?? null,
      stopRequested: state.stopRequested === true,
      compactionCount: state.compactionCount ?? 0,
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
    /**
     * Immediately recheck a parked/active wait after a hold probe's state
     * changed (e.g. dsh-bridge pending cleared). Returns true when a synthetic
     * same-turn wake was injected or exhausted bound sources were cleared; false
     * when nothing changed or the state is not waitable. Never opens a new turn
     * and never calls the model if the hold is still live.
     */
    notifyHoldChanged(sessionId) {
      try {
        const sid = sessionIdOf(sessionId)
        const state = sid ? bySession.get(sid) : null
        if (!state) return false
        if (!globalLongTurnEnabled()) return false
        if (state.mainSession !== true) return false
        if (state.enabled === false && !isForcedTurn(state)) return false
        if (state.turnOpen !== true) return false
        if (state.draining === true || state.phase === 'finalizing' || state.phase === 'completed') return false
        if (state.parkedSince === undefined) {
          // Active turn: if a declared waitIntent lost its bound probe/limits,
          // update the intent without injecting a message or calling the model.
          const intent = state.waitIntent
          if (!intent || !Array.isArray(intent.boundSources) || intent.boundSources.length === 0) return false
          const holds = collectHolds(state)
          const liveIntent = intent.boundSources.filter(key => holds.some(hold => holdKeyOf(hold) === key))
          if (liveIntent.length > 0) return false
          if (intent.awaitUser === true || Number(intent.timeoutMs) > 0) {
            intent.boundSources = []
          } else {
            state.waitIntent = null
          }
          emitState(state)
          return true
        }
        const active = state.activeWait
        if (!active) {
          const owned = collectOwnedHolds(state)
          if (owned.length > 0) return false
          const result = injectSyntheticWake(state, 'holds-gone', { waitId: null, counted: false, boundSources: [] })
          return result?.injected === true
        }
        const { live } = liveBoundHolds(state, active.boundSources)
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
          emitState(state)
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
    },
    registerHoldProbe(id, fn) {
      if (typeof id !== 'string' || id.length === 0 || typeof fn !== 'function') return () => {}
      const key = id.slice(0, 80)
      holdProbes.set(key, fn)
      return () => { if (holdProbes.get(key) === fn) holdProbes.delete(key) }
    },
    /**
     * Register a finish guard for main-agent resident turns. Guards run in
     * registration order after turn_resident_finish passes its basic checks
     * and before finalizing/declared-record/wait cleanup. A guard may return a
     * boolean-like allow, `{allow:false, code, message, retryAfterMs?, review?}`,
     * or a Promise of either. Re-registering the same id replaces the previous
     * guard; the returned function unregisters only this registration.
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
      return statusOf(sid)
    },
    setEnabled(sessionId, enabled) {
      return setEnabledInternal(sessionId, enabled, { source: 'ui' })
    },
    stop(sessionId, mode) {
      return stopRequest(sessionId, mode)
    },
    deliverEvent,
    listDelivered,
    configRefs() {
      return {
        globalLongTurnEnabled: config?.globalLongTurnEnabled,
        subagentDecisionProtocol: config?.subagentDecisionProtocol,
        autoFinishWhenUndecided: config?.autoFinishWhenUndecided,
      }
    },
    syncConfig() {
      applyConfigChange([['globalLongTurnEnabled'], ['subagentDecisionProtocol'], ['autoFinishWhenUndecided']])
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
        Object.freeze({ method: 'stop', invocation: Object.freeze({ kind: 'direct' }) }),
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
        // dsh-bridge pending relay is task-related even if the probe was
        // registered before this turn started; keep the turn alive for it.
        if (!base.keys.has(key) || key === 'probe:dsh-bridge') owned.push(text)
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
    writeCheckpoint(state, 'wait-cleared')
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
    writeCheckpoint(state, 'wait-declared')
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

  /**
   * Seal the last visible pure-text assistant response as the final answer
   * without another model call. Used for:
   *  - implicit-complete: resident stop with NO live owned holds (safety net);
   *  - undecided-auto-finish: live holds exist, the Host asked once, the model
   *    still gave no explicit finish/wait, and autoFinishWhenUndecided=true.
   * Explicit finish stays preferred (it returns ledgerDigest).
   */
  function maybeCompleteFromLastVisibleText(state, opts = {}) {
    try {
      if (!state || state.mainSession !== true || state.turnOpen !== true) return false
      if (state.enabled === false && !isForcedTurn(state)) return false
      if (!globalLongTurnEnabled()) return false
      if (state.draining === true || state.phase === 'finalizing' || state.phase === 'completed' || state.finishOutcome != null) return false
      if (!isResidentTurn(state)) return false
      if (state.waitIntent != null) return false
      if (opts.requireNoHolds !== false) {
        const owned = collectOwnedHolds(state)
        if (owned.length > 0) return false
      }
      if (hasQueuedInput(state)) return false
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
      clearWaitTimers(state)
      state.activeWait = null
      clearWaitFields(state)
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
      writeCheckpoint(state, reason)
      try { state.agent.sealTurn?.(reason) } catch { /* fail-open */ }
      emitState(state)
      return true
    } catch {
      return false
    }
  }

  function maybeImplicitComplete(state) {
    return maybeCompleteFromLastVisibleText(state, { reason: 'implicit-complete', source: 'implicit', requireNoHolds: true })
  }

  function isCostGateHoldKey(key) {
    return key === 'probe:cost-gate' || key.startsWith('probe:cost-gate:')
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

  /**
   * Natural stop with no owned holds, no explicit wait and no queued input:
   * seal a visible pure-text response as implicit completion; otherwise end
   * fail-open (tool-call/empty stop) without injecting any reminder message
   * that would create another internal round.
   */
  function settleNoHoldStop(state) {
    clearActiveWait(state, 'disarm', { emit: false })
    state.waitIntent = null
    state.waiting = false
    if (hasQueuedInput(state)) {
      emitState(state)
      return
    }
    if (maybeImplicitComplete(state)) return
    failOpen(state, 'no-visible-completion', { reason: 'no-visible-completion' })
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
    const owned = collectOwnedHolds(state)
    if (owned.length > 0) {
      const ownedKeys = uniqueStrings(owned.map(holdKeyOf))
      // Cost-gate exception: a live cost-gate probe means wait for the
      // low-price window; never ask the model / end the turn merely for the
      // gate. Explicit finish/wait and natural-end still take precedence.
      if (ownedKeys.some(isCostGateHoldKey)) {
        autoParkOnOwnedHolds(state, owned)
        return
      }
      // v0.1.4: silent auto-park on owned holds (no stop-decision prompt, no
      // extra model round); auto-finish only when explicitly configured and
      // the last step is a visible pure-text reply.
      if (autoFinishWhenUndecidedEnabled() && maybeCompleteFromLastVisibleText(state, {
        reason: 'undecided-auto-finish',
        source: 'undecided',
        requireNoHolds: false,
      })) return
      autoParkOnOwnedHolds(state, owned)
      return
    }
    settleNoHoldStop(state)
  }

  function hasQueuedInput(state) {
    try {
      const inbox = state?.agent?.inbox
      return (inbox?.nextStep?.length ?? 0) > 0 || (inbox?.nextTurn?.length ?? 0) > 0
    } catch {
      return false
    }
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
    if (maybeImplicitComplete(state)) return
    failOpen(state, 'no-visible-completion', { reason: 'empty-wake-no-visible-completion' })
  }

  function declareWaitIntent(agent, args) {
    const state = byAgent.get(agent)
    const availableHolds = state ? collectHolds(state) : []
    const availableActions = ['turn_resident_wait', 'turn_resident_finish']
    if (!state) return { accepted: false, reason: 'unknown-agent', availableHolds, availableActions }
    if (state.mainSession !== true) return { accepted: false, reason: 'not-main-session', availableHolds, availableActions }
    if (!globalLongTurnEnabled()) return { accepted: false, reason: 'global-disabled', availableHolds, availableActions }
    if (state.draining === true) return { accepted: false, reason: 'draining', availableHolds, availableActions }
    if (!state.turnOpen) return { accepted: false, reason: 'no-open-turn', availableHolds, availableActions }
    if (state.enabled === false && !isForcedTurn(state)) {
      return { accepted: false, reason: 'session-disabled', availableHolds, availableActions }
    }
    const wasResident = isResidentTurn(state)
    if (wasResident && !isAutoLike(state)) return { accepted: false, reason: 'not-auto-mode', availableHolds, availableActions }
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
      const promoted = promoteTurn(state, 'explicit-wait', { force: false })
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
      const digest = ledgerDigestFor(state, { reason: 'wait-compaction' })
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
    if (state.draining !== true) armWaitTimers(state)
    writeCheckpoint(state, 'parked')
    if (state.draining === true) emitState(state)
    else setPhase(state, 'parked')
  }))

  offs.push(ctx.on('agent/unparked', (payload) => {
    const state = byAgent.get(payload.agent)
    if (!state) return
    clearWaitTimers(state)
    state.parkedSince = undefined
    state.waiting = false
    writeCheckpoint(state, 'unparked')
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
      if (state.phase !== 'draining') setPhase(state, 'draining', { reason: 'draining' })
      else emitState(state)
    } else if (payload.reason === 'event' && state.phase === 'parked') setPhase(state, 'active')
  }))

  offs.push(ctx.on('agent/stop-forced', (payload) => {
    try {
      const state = byAgent.get(payload?.agent ?? payload)
      if (state) handleForcedStop(state, payload?.cause ?? { kind: 'user' })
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
    clearDrainTimer(state)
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
      // Graceful stop: after the current step (or parked wake) inject one
      // drain instruction; at the next stop validate the pure-text summary.
      if (state.draining === true) {
        if (!state.drainInstructionSent) {
          issueDrainInstruction(state)
          return
        }
        validateDrainSummary(state)
        return
      }
      if (state.phase === 'finalizing' && state.finishOutcome != null) {
        validateFinishSummary(state)
        return
      }
      if (!state.turnOpen) return
      if (state.turnResident !== true && !isForcedTurn(state)) {
        // Native straight-through standby: only owned live async holds
        // promote at the stop boundary; otherwise the turn ends natively with
        // zero records, zero reminders and zero extra model calls.
        maybePromoteForHolds(state, 'stop')
        if (state.turnResident !== true && !isForcedTurn(state)) return
      }
      if (state.phase === 'finalizing') return
      evaluateAutoStop(state, payload)
    } catch (error) {
      const state = byAgent.get(payload.agent)
      if (state && (state.turnResident || isForcedTurn(state))) {
        try { state.agent.disableTurnResidency?.('auto-probe-error') } catch { /* fail-open */ }
        state.pendingHolds = []
        setPhase(state, state.turnOpen ? 'active' : 'standby', { reason: 'auto-probe-error' })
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

  // ---- input source classification (v0.0.8 hotfix) -------------------------
  // DSH injects synthetic context messages into every real turn (agent
  // instructions, runtime/time context, mnemon recall, skill catalogs, plugin
  // recall, compaction checkpoints, ...). They are NOT human input and must
  // never promote a standby turn. Promotion uses an explicit allowlist of
  // genuine human input and async wake/hold sources, plus a form denylist for
  // synthetic context shapes. Unknown kinds never promote.
  const HUMAN_INPUT_KINDS = new Set(['user', 'skill-invocation'])
  const ASYNC_WAKE_KINDS = new Set([
    'watcher', 'sentinel', 'tool-jobs', 'subagent-settled', 'subagent-report',
    'agent-message', 'team-message', 'webhook', 'turn-resident-lead-decision',
    'dsh-bridge',
  ])
  const SYNTHETIC_CONTEXT_KINDS = new Set([
    'runtime-context', 'agent-instructions', 'time-context', 'dsh-mnemon',
    'skill-catalog', 'spine-checkpoint', 'session-reference', 'goal',
    'coordinator', 'plugin', 'model', 'tool', 'turn-resident/user-end', 'turn-resident/decision',
  ])
  const SYNTHETIC_CONTEXT_FORMS = new Set([
    'instructions', 'snapshot', 'memory-snapshot', 'bm25-recall', 'catalog', 'recall',
  ])

  function sourceKindOf(source) {
    return source && typeof source === 'object' && typeof source.kind === 'string' ? source.kind : undefined
  }
  function sourceFormOf(source) {
    return source && typeof source === 'object' && typeof source.form === 'string' ? source.form : undefined
  }
  /** DSH synthetic context injection (never human input, never a promotion trigger). */
  function isContextInjectionSource(source) {
    if (!source || typeof source !== 'object') return true
    const kind = sourceKindOf(source)
    if (kind === undefined) return true
    if (SYNTHETIC_CONTEXT_KINDS.has(kind) || kind.startsWith('plugin:')) return true
    const form = sourceFormOf(source)
    if (form !== undefined && SYNTHETIC_CONTEXT_FORMS.has(form)) return true
    return false
  }
  /** Genuine human prompt/steer/queued message. */
  function isHumanInputSource(source) {
    if (isContextInjectionSource(source)) return false
    const kind = sourceKindOf(source)
    if (!HUMAN_INPUT_KINDS.has(kind)) return false
    const form = sourceFormOf(source)
    if (kind === 'user' && form !== undefined && form !== 'user') return false
    return true
  }
  /** True only for a real human input or an allowed async wake/hold source. */
  function isPromotableSource(source) {
    if (isHumanInputSource(source)) return true
    if (isContextInjectionSource(source)) return false
    const kind = sourceKindOf(source)
    if (!ASYNC_WAKE_KINDS.has(kind)) return false
    const form = sourceFormOf(source)
    if (form !== undefined && SYNTHETIC_CONTEXT_FORMS.has(form)) return false
    return true
  }

  // ---- natural-language end intent (v0.1.2 clause/sentence level) ----------
  // A real human message may add trailing clauses ("等待哨兵/触发就好/先这样")
  // after a clear end clause; whole-message negative guards reject continue /
  // not-yet / internal-round talk. Long task descriptions still never match.
  const NATURAL_END_ZH_NEGATIVES = [
    '不要结束', '别结束', '先别结束', '先不要结束', '暂不结束', '暂时不结束', '还不能结束', '不能结束',
    '不结束', '不用结束', '不要停', '别停', '先别停', '不要收尾', '别收尾', '先别收尾', '不要终止', '别终止',
    '别收工', '先别收工', '不要收工', '先别收', '别关', '先不', '暂不', '还不结束', '不急着', '不要急',
    '继续', '接着', '下一步', '稍后', '待会', '等会', '等一下', '还没', '还没有', '没结束', '没有结束',
    '没完', '没有完成', '未完成', '先做', '做完再', '完成后', '之后再', '最后再', '内部小轮次', '内部轮次',
    '小轮次',
  ]
  const NATURAL_END_ZH_PREFIX = '(?:请|麻烦你|麻烦|那好|那|那就|好吧|好的|好|嗯|行|现在|目前|已经|已|可以|帮我|谢谢你|谢谢|辛苦你了|辛苦了)*'
  const NATURAL_END_ZH_SUFFIX = '(?:吧|了|啦|啊|呀|哦|嘛|谢谢|谢谢你|感谢|辛苦你了|辛苦了|就行|就好|就可以|没问题|拜托了)*'
  const NATURAL_END_ZH_CORE = String.raw`(?:(?:本轮|这一轮|这轮|这个长轮次|本长轮次|当前长轮次|长轮次|当前轮次|这个轮次)(?:(?:可以|先|就|已经|已|该|是时候|圆满|顺利)?(?:结束|收工|收尾|到此为止|到此结束|告一段落|到这里))|(?:先|就)?到这里|(?:圆满)?收工|到此为止|到此结束|告一段落|可以结束了|可以收尾了|收尾吧|结束吧|请收尾|开始收尾|(?:结束|停止)(?:本轮|这一轮|这轮|这个长轮次|本长轮次|当前长轮次|长轮次|当前轮次|这个轮次))`
  const NATURAL_END_ZH_RE = new RegExp(`^${NATURAL_END_ZH_PREFIX}${NATURAL_END_ZH_CORE}${NATURAL_END_ZH_SUFFIX}$`)
  const NATURAL_END_ZH_TRAIL_RE = new RegExp(`^${NATURAL_END_ZH_PREFIX}${NATURAL_END_ZH_CORE}${NATURAL_END_ZH_SUFFIX}(?:等待|等|先这样|先如此|就这样|其他没了|其它没了|没有别的了|没有其它了|即可|就好).*$`)
  const NATURAL_END_EN_NEGATIVES = /\b(?:don'?t|do not|not yet|not done|not finished|not over|keep going|keep waiting|continue|hold on|stop after|after (?:you )?finish|once (?:you )?finish|when (?:you )?finish|internal round|before (?:you )?end)\b/
  const NATURAL_END_EN_PREFIX = String.raw`(?:(?:please|kindly|ok|okay|now|so|alright|all right|right|well|great|good|fine|yes|yeah|thanks|thank you|let's|lets|can you|could you|would you|just)\s+)*`
  const NATURAL_END_EN_SUFFIX = String.raw`(?:\s+(?:please|now|thanks|thank you|for now|ok|okay|then|already|everyone|team|here))*`
  const NATURAL_END_EN_CORE = String.raw`(?:(?:this|the|current)\s+(?:long[\s-]?)?(?:turn|round)\s+(?:(?:can|may|should|could)\s+(?:end|be ended|wrap up|be wrapped up|finish|be finished|stop|be stopped)|(?:is|has)\s+(?:done|finished|complete|completed|over))|(?:end|finish|stop)\s+(?:this|the)\s+(?:long[\s-]?)?(?:turn|round)|(?:we(?:'re|\s+are)\s+done|i(?:'m|\s+am)\s+done)|(?:that's|that\s+is)\s+(?:all|it)(?:\s+for\s+now)?|all\s+done|done\s+for\s+now|wrap\s+(?:it\s+|this\s+|things\s+)?up(?:\s+(?:for\s+now))?|wrap\s+up|call\s+it\s+a\s+day|stop\s+here|finish\s+up|we\s+can\s+end\s+here)`
  const NATURAL_END_EN_RE = new RegExp(`^${NATURAL_END_EN_PREFIX}${NATURAL_END_EN_CORE}${NATURAL_END_EN_SUFFIX}$`)
  const NATURAL_END_CLAUSE_SPLIT = /[，,。.!！?？;；\n\r]+/

  function normalizeZhClause(clause) {
    try {
      return String(clause ?? '')
        .toLowerCase()
        .replace(/[\u2705\u2713\u2714\ufe0f\ud83d\ude4f\ud83d\ude0a\ud83d\udc4d\ud83c\udf89]/g, '')
        .replace(/[\s，,。.!！?？~～、;；:：]/g, '')
    } catch {
      return ''
    }
  }

  function isNaturalUserEndText(text) {
    try {
      if (typeof text !== 'string') return false
      const raw = text.trim()
      if (raw.length === 0 || raw.length > 400) return false
      const lower = raw.toLowerCase()
      // Whole-message negative guards (conservative): any request to continue /
      // not end yet / internal-round talk rejects end detection.
      if (NATURAL_END_EN_NEGATIVES.test(lower)) return false
      const compactAllZh = normalizeZhClause(lower)
      for (const neg of NATURAL_END_ZH_NEGATIVES) if (compactAllZh.includes(neg)) return false
      const clauses = raw.split(NATURAL_END_CLAUSE_SPLIT).map(part => part.trim()).filter(Boolean)
      for (const clause of clauses) {
        const en = clause.toLowerCase()
          .replace(/[，,。.!！?？~～、;；:：]+/g, ' ')
          .replace(/\s+/g, ' ').trim()
        if (en.length > 0 && en.length <= 100 && NATURAL_END_EN_RE.test(en)) return true
        const zh = normalizeZhClause(clause)
        if (zh.length > 0 && zh.length <= 60 && (NATURAL_END_ZH_RE.test(zh) || NATURAL_END_ZH_TRAIL_RE.test(zh))) return true
      }
      return false
    } catch {
      return false
    }
  }

  function maybeHandleNaturalUserEnd(state, { source, text, wasResident }) {
    try {
      if (!state || wasResident !== true || state.turnOpen !== true) return false
      if (state.draining === true || state.phase === 'finalizing' || state.phase === 'completed' || state.finishOutcome != null) return false
      if (!isResidentTurn(state)) return false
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
          if (!globalLongTurnEnabled() || state.turnOpen !== true) return
          if (state.draining === true || state.phase === 'finalizing' || state.phase === 'completed' || state.finishOutcome != null) return
          if (!isResidentTurn(state)) return
          const result = await finishAgent(state.agent, { outcome: 'complete', reason: 'user-natural-end', source: 'user-end' })
          if (!result || result.accepted !== true) return
          // Clear waits/holds so this completed turn cannot be parked or woken
          // by a stale hold; normal completion (no draining / stopRequested).
          clearWaitTimers(state)
          retireHoldsForStop(state)
          const notice = createUserMessage({
            content: [{ type: 'text', text: USER_END_PROMPT }],
            source: { kind: 'turn-resident/user-end', form: 'notice', label: 'user-end', summary: 'user-end' },
          })
          try {
            state.agent.steer(notice)
          } catch (error) {
            failOpen(state, 'error', { reason: `user-end-notice-failed: ${String(error)}` })
            return
          }
          writeCheckpoint(state, 'user-natural-end')
          emitState(state)
        } catch { /* contained */ }
      })
      return true
    } catch {
      return false
    }
  }

  function contentTextOf(message) {
    try {
      const content = Array.isArray(message?.content) ? message.content : []
      return content.filter(block => block?.type === 'text' && typeof block.text === 'string').map(block => block.text).join('\n')
    } catch {
      return ''
    }
  }

  function handleSessionEvent(state, event) {
    if (typeof event?.type === 'string' && event.type.startsWith('compaction/')) {
      // Passive only: count and persist the checkpoint, never inject a
      // user/steer/followup message or wake the model on compaction.
      state.compactionCount = (state.compactionCount ?? 0) + 1
      state.checkpointLastSeq = event.seq ?? state.checkpointLastSeq
      writeCheckpoint(state, `compaction:${event.type}`)
      emitState(state)
      return
    }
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
        clearWaitTimers(state)
        clearDrainTimer(state)
        state.draining = false
        state.waitIntent = null
        state.activeWait = null
        clearWaitFields(state)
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
        clearWaitTimers(state)
        clearDrainTimer(state)
        state.draining = false
        state.waitIntent = null
        if (state.activeWait) clearActiveWait(state, 'turn-end', { emit: false })
        clearWaitFields(state)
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
        clearWaitTimers(state)
        clearDrainTimer(state)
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
        clearWaitFields(state)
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
        try { captureTurnBaseline(state) } catch { /* fail-open */ }
        const degraded = state.pendingDegraded
        state.pendingDegraded = null
        const hasCheckpointRecovery = state.checkpointRecovery != null && state.checkpointDelivered !== true
        setPhase(state, 'standby', { reason: state.promptActive ? 'standby' : 'off' })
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
                injectCheckpointRecovery(state)
              }
            } catch (error) {
              ctx.logger?.warn?.(`turn-resident: recovery notice failed: ${String(error)}`)
            }
          })
        }
        return
      }
      case 'step/start': {
        state.openStep = event.data.step
        state.lastStep = event.data.step
        state.checkpointLastSeq = event.seq ?? state.checkpointLastSeq
        if (state.activeWait) clearActiveWait(state, 'step', { emit: false })
        state.waiting = false
        return
      }
      case 'step/end': {
        state.openStep = null
        state.checkpointLastSeq = event.seq ?? state.checkpointLastSeq
        maybePromoteForHolds(state, 'step-end')
        if (state.turnResident === true || state.draining === true) writeCheckpoint(state, 'round-end')
            return
      }
      case 'user/message': {
        const { message, source, kind } = messageSource(event)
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
          const wasResidentForEnd = isResidentTurn(state) && state.draining !== true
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
            } else if (state.turnResident !== true && !isForcedTurn(state)) {
              // A later human steer/queued followup during the open turn
              // promotes it to resident.
              promoteTurn(state, 'human-steer')
            }
          } else if (promotable) {
            // An async wake/hold source (watcher/sentinel/job/subagent/team
            // message/webhook) promotes an open standby turn.
            if (!state.turnSawInitialInput) state.turnSawInitialInput = true
            if (state.turnResident !== true && !isForcedTurn(state)) {
              promoteTurn(state, `promote:${sourceKind}`)
            }
          }
          if (maybeHandleNaturalUserEnd(state, { source, text, wasResident: wasResidentForEnd })) return
          maybePromoteForHolds(state, 'user-message')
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
        if ((state.phase === 'finalizing' || state.phase === 'draining') && toolCallCount > 0 && (isResidentTurn(state) || state.phase === 'draining')) {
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
          const paths = extractOutputPaths(visibleText)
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
            writeCheckpoint(state, 'round-end')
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
        clearWaitTimers(state)
        clearDrainTimer(state)
        state.draining = false
        state.drainInstructionSent = false
        if (state.activeWait) clearActiveWait(state, 'turn-end', { emit: false })
        state.waitIntent = null
        clearWaitFields(state)
        state.finishDetach = false
        state.lastStep = null
        state.turnBaseline = null
        state.turnOpen = false
        state.openStep = null
        state.parkedSince = undefined
        const forcedOff = state.enabled === false && isForcedTurn(state)
        if (forcedOff) {
          state.turnForced = false
          state.forcedTurn = null
          state.pendingHolds = []
          state.mode = 'off'
          try { state.agent.disableTurnResidency?.('force-expire') } catch { /* fail-open */ }
        } else if (isForcedTurn(state)) {
          state.turnForced = false
          state.forcedTurn = null
        }
        const meaningful = state.turnResident === true || state.turnPromoted === true
          || state.stopRequested === true || state.drainOutcome != null
        if (meaningful) writeCheckpoint(state, 'turn-end')
        if (reason?.kind === 'completed' && state.phase === 'completed') {
          state.pendingHolds = []
          try { state.agent.disableTurnResidency?.('turn-complete') } catch { /* fail-open */ }
          if (forcedOff || state.enabled === false) {
            state.mode = 'off'
            setPhase(state, 'off', { reason: state.drainOutcome === 'summarized' ? 'drain-summarized' : 'turn-completed' })
          } else {
            state.mode = 'auto'
            setPhase(state, 'standby', { reason: state.drainOutcome === 'summarized' ? 'drain-summarized' : 'turn-completed' })
          }
          return
        }
        if (reason?.kind === 'aborted') {
          state.pendingHolds = []
          state.turnResident = false
          state.turnAuto = false
          try { state.agent.disableTurnResidency?.('turn-aborted') } catch { /* fail-open */ }
          if (state.mainSession === true && globalLongTurnEnabled() && state.enabled !== false) {
            state.mode = 'auto'
            setPhase(state, 'standby', {
              reason: state.drainOutcome === 'forced' ? 'drain-forced' : 'turn-aborted',
              ...(state.drainOutcome === 'forced' ? { lastExit: 'stopped' } : {}),
            })
          } else {
            failOpen(state, 'cancelled', { reason: 'turn-aborted' })
          }
          return
        }
        if (reason?.kind === 'error') {
          failOpen(state, 'error', { reason: 'turn-error' })
          return
        }
        if (state.mode === 'auto' && state.phase !== 'off' && state.phase !== 'degraded' && state.phase !== 'standby') {
          if (state.phase === 'finalizing' || state.phase === 'draining') {
            failOpen(state, 'error', { reason: 'turn-ended-unqualified' })
          } else {
            state.pendingHolds = []
            try { state.agent.disableTurnResidency?.('auto-evaluate') } catch { /* fail-open */ }
            setPhase(state, 'standby')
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
      default: {
        state.checkpointLastSeq = event.seq ?? state.checkpointLastSeq
        maybePromoteForHolds(state, `event:${event.type}`)
            return
      }
    }
  }

  // ---- tools --------------------------------------------------------------

  const toolDisposers = []
  try {
    toolDisposers.push(ctx.tools.register(defineTool({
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
        return jsonSafe(await finishAgent(agent, args ?? {}))
      },
    })))

    toolDisposers.push(ctx.tools.register(defineTool({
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
        return jsonSafe(declareWaitIntent(agent, args ?? {}))
      },
    })))

    toolDisposers.push(ctx.tools.register(defineTool({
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
        const state = byAgent.get(agent)
        const status = statusOf(agent.session.id)
        const digest = state ? ledgerDigestFor(state, { reason: 'status' }) : null
        if (state) state.lastDigestCompactionCount = state.compactionCount ?? 0
        return jsonSafe(digest ? { ...status, ledgerDigest: digest } : status)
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

  // ---- static main policy prompt + subagent protocol module ----------------
  let disposeMainPolicy = null

  function mainPolicyActiveForSession(session) {
    if (!session || typeof session.id !== 'string') return false
    const state = bySession.get(session.id)
    if (!state) return false
    if (state.mainSession !== true) return false
    if (state.turnOpen || state.turnStartedAt != null) {
      // Frozen at turn/start for the lifetime of the turn (including a global
      // OFF that fails the turn open): never rewrite the system prefix mid-turn.
      if (state.promptTurn === state.turn) return state.promptActive === true
    }
    if (!globalLongTurnEnabled()) return false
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

  function resolveParentMainAgent(agent) {
    const parent = findMainParentInfo(agent)
    if (!parent) return null
    let targetAgent = parent.state?.agent ?? null
    if (targetAgent === null) {
      try {
        const raw = typeof ctx.agents?.list === 'function' ? ctx.agents.list() : []
        const list = Array.isArray(raw) ? raw : [...raw]
        targetAgent = list.find(item => item?.session?.id === parent.sessionId) ?? null
      } catch { /* contained */ }
    }
    if (targetAgent === null) return null
    return { state: parent.state, agent: targetAgent, sessionId: parent.sessionId }
  }

  let subagentModule = null
  try {
    subagentModule = registerSubagentProtocol({
      ctx,
      readEnabled: () => subagentDecisionProtocolEnabled(),
      isMainSession: (session) => isMainSession(session),
      resolveParentMain: resolveParentMainAgent,
      warn: (message) => ctx.logger?.warn?.(message),
    })
  } catch (error) {
    ctx.logger?.warn?.(`turn-resident: subagent protocol module failed: ${String(error)}`)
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
          disposeMainPolicy = promptCtx.systemPrompt.section({
            name: MAIN_POLICY_SECTION,
            order: promptCtx.systemPrompt.getSectionOrder('PLAN_POLICY') + 10,
            replacement: '',
            retirement: 'The turn-resident main policy no longer applies.',
            text: (context) => {
              const session = context?.session ?? context?.agent?.session
              return mainPolicyActiveForSession(session) ? MAIN_POLICY_PROMPT : ''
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
      clearWaitTimers(state)
      clearDrainTimer(state)
      try { state.agent.setStopHandler?.(null) } catch { /* contained */ }
      try { state.agent.setWakeGate?.(null) } catch { /* contained */ }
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
    finishGuards.clear()
    byAgent.clear()
    bySession.clear()
  }

  ctx.provide('turnResident', service)
  ctx.effect(() => () => cleanup(), 'turnResident.cleanup()')
}
