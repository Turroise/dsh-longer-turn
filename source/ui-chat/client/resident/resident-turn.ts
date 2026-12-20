/**
 * Turn-resident two-level process projection (DSH 0.3.0-rc.4 contract v1).
 * Reads only durable session events: standard interaction events plus
 * `plugin:turn-resident/turn` and `plugin:turn-resident/final-report`.
 */
import type { Context } from '@deepseek-ai/cordis'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { useSyncExternalStore } from 'react'

export type ResidentEntryStatus = 'running' | 'settled' | 'interrupted'

export interface ResidentEntryData {
  readonly step: number
  readonly sourceKind: string
  readonly sourceSummary?: string
  readonly time: number
  readonly status: ResidentEntryStatus
  readonly settled: boolean
  readonly isFinalReport: boolean
  readonly hasVisibleText: boolean
  readonly hasReasoning: boolean
  readonly toolCallCount: number
  readonly textPreview: string
  readonly assistantSeq: number
  readonly messageId?: string
  readonly firstSeq: number
  readonly live: boolean
}

export interface ResidentReportData {
  readonly reportSeq: number
  readonly reportStep: number
  readonly reportMessageId: string | null
  readonly attempt: number
  readonly unresolved: readonly string[]
  readonly time: number
}

export interface ResidentTurnData {
  readonly turn: number
  readonly resident: boolean
  /** Auto mode: Host enabled=true starts a long-turn turn without requiring an explicit enable call. */
  readonly auto: boolean
  /** Explicit per-turn `/long-turn` force record: presentation applies even when the session switch is OFF. */
  readonly forced: boolean
  readonly degraded: boolean
  readonly eligibleOrdinary: boolean
  /** Whether this turn has non-answer process content worth folding (running ordinary turns included). */
  readonly hasProcess: boolean
  readonly turnClosed: boolean
  readonly endKind?: string
  /** Real turn/start event time (ms epoch); fallback earliest ledger entry. */
  readonly startTime: number
  /** Real turn/end event time (ms epoch) when closed; fallback latest entry. */
  readonly endTime?: number
  /** Session-level feature switch gating (false disables the two-level presentation). */
  readonly sessionEnabled?: boolean
  readonly entries: readonly ResidentEntryData[]
  readonly finalStep: number | null
  readonly report: ResidentReportData | null
  readonly rejected: { readonly attempt: number; readonly missingSteps: readonly number[] } | null
}

interface StepState {
  startTime?: number
  closed: boolean
  liveFirstSeq?: number
  liveFirstTime?: number
  assistantSeq?: number
  assistantTime?: number
  messageId?: string
  interrupted?: boolean
  hasVisibleText: boolean
  hasReasoning: boolean
  hasToolCalls: boolean
  toolCalls: number
  textPreview: string
  assistantSeen: boolean
}

interface LedgerRecord {
  readonly step: number
  readonly assistantSeq?: number
  readonly assistantMessageId?: string
  readonly time?: number
  readonly sourceKind?: string
  readonly sourceSummary?: string
  readonly hasVisibleText?: boolean
  readonly hasReasoning?: boolean
  readonly toolCallCount?: number
  readonly textPreview?: string
}

interface ReportState {
  readonly status: string
  readonly attempt: number
  readonly reportStep: number | null
  readonly reportSeq: number | null
  readonly reportMessageId: string | null
  readonly ledger: readonly LedgerRecord[]
  readonly missingSteps: readonly number[]
  readonly unresolved: readonly string[]
  readonly invalidated: boolean
  readonly reason?: string
  readonly supersedesReportSeq: number | null
  readonly time: number
}

interface ResidentState {
  readonly turn: number
  resident: boolean
  auto: boolean
  forced: boolean
  degraded: boolean
  readonly steps: Map<number, StepState>
  readonly reports: ReportState[]
  endKind?: string
  turnClosed: boolean
  startTime?: number
  endTime?: number
}

function eventTurn(event: { type: string; data?: unknown }): number | undefined {
  const data = event.data as { turn?: unknown; lostTurn?: unknown } | undefined
  if (typeof data?.turn === 'number') return data.turn
  if (typeof data?.lostTurn === 'number') return data.lostTurn
  return undefined
}

function initialState(turn: number): ResidentState {
  return { turn, resident: false, auto: false, forced: false, degraded: false, steps: new Map(), reports: [], turnClosed: false }
}

function ensureStep(state: ResidentState, step: number): StepState {
  let entry = state.steps.get(step)
  if (entry === undefined) {
    entry = { closed: false, hasVisibleText: false, hasReasoning: false, hasToolCalls: false, toolCalls: 0, textPreview: '', assistantSeen: false }
    state.steps.set(step, entry)
  }
  return entry
}

function firstLine(text: string): string {
  const line = text.split('\n').map(part => part.trim()).find(part => part !== '')
  return line === undefined ? '' : line.slice(0, 160)
}

function applyMatch(state: ResidentState, match: any): ResidentState {
  const event = match.event
  const type: string = event.type
  const seq: number = typeof event.seq === 'number' ? event.seq : 0
  const time: number = typeof event.time === 'number' ? event.time : 0
  const data = event.data ?? {}
  if (type === 'turn/start') {
    if (state.startTime === undefined) state.startTime = time
    return state
  }
  if (type === 'plugin:turn-resident/turn') {
    if (data.resident !== false) state.resident = true
    if (data.auto === true) state.auto = true
    if (data.forced === true || data.force === true || data.longTurn === true || data.longTurnForced === true
      || (data.source === 'command' && data.forced !== false && data.longTurn !== false)) state.forced = true
    return state
  }
  // Durable per-turn force record written by the `/long-turn` Host handler.
  // The Host contract uses `plugin:turn-resident/command` with
  // kind:'force', phase:'applied', forced:true; older aliases stay tolerated.
  if (type === 'plugin:turn-resident/command') {
    if ((data.kind === 'force' || data.kind === undefined) && (data.phase === undefined || data.phase === 'applied') && data.forced === true) state.forced = true
    return state
  }
  if (type === 'plugin:turn-resident/force' || type === 'plugin:turn-resident/long-turn'
    || type === 'plugin:turn-resident/force-long-turn' || type === 'plugin:turn-resident/turn-force') {
    if (data.forced !== false && data.longTurn !== false) state.forced = true
    return state
  }
  if (type === 'plugin:turn-resident/degraded') {
    state.degraded = true
    return state
  }
  if (type === 'plugin:turn-resident/final-report') {
    const ledger: LedgerRecord[] = Array.isArray(data.ledger) ? data.ledger.filter((l: any) => l && typeof l.step === 'number') : []
    state.reports.push({
      status: typeof data.status === 'string' ? data.status : 'rejected',
      attempt: typeof data.attempt === 'number' ? data.attempt : state.reports.length + 1,
      reportStep: typeof data.reportStep === 'number' ? data.reportStep : null,
      reportSeq: typeof data.reportSeq === 'number' ? data.reportSeq : null,
      reportMessageId: typeof data.reportMessageId === 'string' ? data.reportMessageId : null,
      ledger,
      missingSteps: Array.isArray(data.missingSteps) ? data.missingSteps.filter((n: any) => typeof n === 'number') : [],
      unresolved: Array.isArray(data.unresolved) ? data.unresolved.filter((s: any) => typeof s === 'string') : [],
      invalidated: data.invalidated === true,
      ...(typeof data.reason === 'string' ? { reason: data.reason } : {}),
      supersedesReportSeq: typeof data.supersedesReportSeq === 'number' ? data.supersedesReportSeq : null,
      time: typeof data.time === 'number' ? data.time : time,
    })
    return state
  }
  if (type === 'turn/end') {
    state.turnClosed = true
    if (time > 0) state.endTime = time
    const reason = data.reason
    state.endKind = typeof reason === 'object' && reason !== null && typeof reason.kind === 'string' ? reason.kind : undefined
    return state
  }
  const stepNo: number | undefined = typeof data.step === 'number' ? data.step : undefined
  if (type === 'step/start' && stepNo !== undefined) {
    const step = ensureStep(state, stepNo)
    if (step.startTime === undefined) step.startTime = time
    return state
  }
  if (type === 'step/end' && stepNo !== undefined) {
    ensureStep(state, stepNo).closed = true
    return state
  }
  if (type === 'assistant/live-chunk' && stepNo !== undefined) {
    const step = ensureStep(state, stepNo)
    if (step.liveFirstSeq === undefined) {
      step.liveFirstSeq = seq
      step.liveFirstTime = time
    }
    const chunk = data.chunk
    if (chunk && chunk.type === 'text-delta' && typeof chunk.text === 'string' && chunk.text.trim() !== '') step.hasVisibleText = true
    if (chunk && chunk.type === 'reasoning-delta' && typeof chunk.text === 'string' && chunk.text.trim() !== '') step.hasReasoning = true
    if (chunk && chunk.type === 'block-end' && chunk.block) {
      const block = chunk.block
      if (block.type === 'text' && typeof block.text === 'string' && block.text.trim() !== '') {
        step.hasVisibleText = true
        if (step.textPreview === '') step.textPreview = firstLine(block.text)
      }
      if (block.type === 'reasoning' && typeof block.text === 'string' && block.text.trim() !== '') step.hasReasoning = true
      if (block.type !== 'text' && block.type !== 'reasoning' && block.type !== 'tool-call') step.hasVisibleText = true
      if (block.type === 'tool-call') step.hasToolCalls = true
    }
    return state
  }
  if (type === 'assistant/message' && stepNo !== undefined) {
    const step = ensureStep(state, stepNo)
    step.assistantSeen = true
    if (typeof seq === 'number' && seq > 0) step.assistantSeq = seq
    step.assistantTime = time
    if (data.message && typeof data.message.id === 'string') step.messageId = data.message.id
    step.interrupted = data.interrupted === true
    const content = data.message && Array.isArray(data.message.content) ? data.message.content : []
    let visible = false
    let reasoning = false
    let toolCalls = 0
    let preview = ''
    for (const block of content) {
      if (!block || typeof block !== 'object') continue
      if (block.type === 'text' && typeof block.text === 'string' && block.text.trim() !== '') {
        visible = true
        if (preview === '') preview = firstLine(block.text)
      } else if (block.type === 'reasoning' && typeof block.text === 'string' && block.text.trim() !== '') {
        reasoning = true
      } else if (block.type === 'tool-call' || block.type === 'tool_calls') {
        toolCalls++
      } else if (block.type !== 'text' && block.type !== 'reasoning') {
        visible = true
      }
    }
    step.hasVisibleText = visible
    step.hasReasoning = reasoning
    step.hasToolCalls = toolCalls > 0
    step.toolCalls = toolCalls
    step.textPreview = preview
    return state
  }
  if (type === 'tool/call' && stepNo !== undefined) {
    const step = ensureStep(state, stepNo)
    step.hasToolCalls = true
    step.toolCalls = Math.max(step.toolCalls, 1)
    return state
  }
  return state
}

function fallbackState(matches: readonly any[]): ResidentState | undefined {
  let state: ResidentState | undefined
  for (const match of matches) {
    const turn = eventTurn(match.event)
    if (state === undefined) {
      if (turn === undefined) continue
      state = initialState(turn)
    }
    state = applyMatch(state, match)
  }
  return state
}

function qualifiedReport(state: ResidentState): ReportState | undefined {
  // The latest final-report record is authoritative: a later rejected record
  // supersedes an earlier qualified one. A qualified record is accepted only
  // when its reportSeq identifies the assistant message of its reportStep.
  const latest = state.reports.at(-1)
  if (latest === undefined || latest.status !== 'qualified' || latest.invalidated) return undefined
  if (latest.reportStep === null || latest.reportSeq === null) return undefined
  return state.steps.get(latest.reportStep)?.assistantSeq === latest.reportSeq ? latest : undefined
}

function rejectedReport(state: ResidentState): ReportState | undefined {
  const latest = state.reports.at(-1)
  if (latest === undefined) return undefined
  return !latest.invalidated && latest.status === 'qualified' && qualifiedReport(state) === latest ? undefined : latest
}

function hasAnyContent(step: StepState): boolean {
  return step.assistantSeen || step.liveFirstSeq !== undefined || step.hasVisibleText || step.hasReasoning || step.hasToolCalls
}

function deriveTurnData(state: ResidentState): ResidentTurnData {
  const report = qualifiedReport(state)
  const rejected = rejectedReport(state)
  const ledgerByStep = new Map<number, LedgerRecord>()
  for (const record of state.reports) {
    if (record.status !== 'qualified') continue
    for (const entry of record.ledger) ledgerByStep.set(entry.step, entry)
  }
  const stepNumbers = [...state.steps.keys()].sort((a, b) => a - b)
  let ordinaryFinalStep: number | null = null
  // Ordinary turns and auto-mode turns without a qualified report complete as
  // normal turns: their last visible answer is the final answer exposed outside
  // the process fold.
  const autoWithoutReport = state.resident && (state.auto || state.forced) && qualifiedReport(state) === undefined
  if ((!state.resident || autoWithoutReport) && state.turnClosed && state.endKind === 'completed') {
    for (const stepNo of [...stepNumbers].reverse()) {
      const step = state.steps.get(stepNo)!
      if (!step.assistantSeen) continue
      if (step.hasVisibleText && !step.hasToolCalls) ordinaryFinalStep = stepNo
      break
    }
  }
  const finalStep = state.resident ? (report?.reportStep ?? ((state.auto || state.forced) ? ordinaryFinalStep : null)) : ordinaryFinalStep
  const entries: ResidentEntryData[] = []
  for (const stepNo of stepNumbers) {
    const step = state.steps.get(stepNo)!
    if (!hasAnyContent(step)) continue
    const ledger = ledgerByStep.get(stepNo)
    const isFinal = finalStep === stepNo
    const settled = step.closed || state.turnClosed || (isFinal && report !== undefined)
    const firstSeq = step.assistantSeq ?? step.liveFirstSeq ?? step.startTime ?? 0
    entries.push({
      step: stepNo,
      sourceKind: ledger?.sourceKind ?? 'unknown',
      ...(ledger?.sourceSummary !== undefined ? { sourceSummary: ledger.sourceSummary } : {}),
      time: ledger?.time ?? step.assistantTime ?? step.liveFirstTime ?? step.startTime ?? 0,
      status: step.interrupted === true ? 'interrupted' : settled ? 'settled' : 'running',
      settled,
      isFinalReport: isFinal,
      hasVisibleText: ledger?.hasVisibleText ?? step.hasVisibleText,
      hasReasoning: ledger?.hasReasoning ?? step.hasReasoning,
      toolCallCount: ledger?.toolCallCount ?? step.toolCalls,
      textPreview: ledger?.textPreview ?? step.textPreview,
      assistantSeq: ledger?.assistantSeq ?? step.assistantSeq ?? 0,
      ...(ledger?.assistantMessageId ?? step.messageId ? { messageId: ledger?.assistantMessageId ?? step.messageId } : {}),
      firstSeq,
      live: !settled,
    })
  }
  const entryTimes = entries.map(entry => entry.time).filter(time => Number.isFinite(time) && time > 0)
  const firstEntryTime = entryTimes.length > 0 ? Math.min(...entryTimes) : 0
  const lastEntryTime = entryTimes.length > 0 ? Math.max(...entryTimes) : 0
  const startTime = state.startTime ?? firstEntryTime
  const endTime = state.endTime ?? (state.turnClosed && lastEntryTime > 0 ? Math.max(lastEntryTime, startTime) : undefined)
  return {
    turn: state.turn,
    resident: state.resident,
    auto: state.auto,
    forced: state.forced,
    degraded: state.degraded,
    eligibleOrdinary: !state.resident && ordinaryFinalStep !== null,
    hasProcess: hasTurnProcess(state, entries, finalStep),
    turnClosed: state.turnClosed,
    ...(state.endKind !== undefined ? { endKind: state.endKind } : {}),
    startTime,
    ...(endTime === undefined ? {} : { endTime }),
    entries,
    finalStep,
    report: report === undefined || report.reportStep === null || report.reportSeq === null ? null : {
      reportSeq: report.reportSeq,
      reportStep: report.reportStep,
      reportMessageId: report.reportMessageId,
      attempt: report.attempt,
      unresolved: report.unresolved,
      time: report.time,
    },
    rejected: rejected === undefined ? null : { attempt: rejected.attempt, missingSteps: rejected.missingSteps },
  }
}

export type ResidentTurnStatus = 'running' | 'waiting' | 'completed' | 'failed' | 'stopped'

/** Per-session switch gates keyed by that session's Chat node store; default ON. */
const residentGateByStore = new WeakMap<object, ReturnType<typeof createSnapshotStore<boolean>>>()

function residentGateStore(nodeStore: object) {
  let store = residentGateByStore.get(nodeStore)
  if (store === undefined) {
    store = createSnapshotStore<boolean>(true)
    residentGateByStore.set(nodeStore, store)
  }
  return store
}

export function setResidentNodeGate(nodeStore: object | undefined, enabled: boolean): void {
  if (nodeStore === undefined) return
  const store = residentGateStore(nodeStore)
  if (store.getSnapshot() !== enabled) store.set(enabled)
}

export function useResidentNodeGate(nodeStore: object): boolean {
  const store = residentGateStore(nodeStore)
  return useSyncExternalStore(store.subscribe, store.getSnapshot)
}

/** Whether the session-level switch permits the resident presentation. */
export function residentSessionEnabled(data: ResidentTurnData | undefined): boolean {
  return data?.sessionEnabled !== false
}

/** Accurate task status derived only from real turn events and ledger entries. */
export function residentTurnStatus(data: ResidentTurnData): ResidentTurnStatus {
  if (data.turnClosed) {
    if (data.endKind === 'completed') {
      // Auto-mode turns complete as ordinary turns (no qualified report needed);
      // a manual/resident turn without a qualified final report is not a normal completion.
      if (data.resident && data.report === null && !data.auto && !data.forced) return 'failed'
      return 'completed'
    }
    const kind = data.endKind ?? ''
    if (/abort|cancel|stop|interrupt|close|remove/i.test(kind)) return 'stopped'
    return 'failed'
  }
  if (data.resident && data.entries.length > 0 && data.entries.every(entry => entry.status === 'settled')) return 'waiting'
  return 'running'
}

/** Real elapsed milliseconds from turn/start to turn/end (or now while active). */
export function residentTurnDurationMs(data: ResidentTurnData, now: number = Date.now()): number {
  if (!Number.isFinite(data.startTime) || data.startTime <= 0) return 0
  if (data.turnClosed) {
    const end = data.endTime !== undefined ? data.endTime : Math.max(data.startTime, ...data.entries.map(entry => entry.time).filter(Number.isFinite), data.startTime)
    return Math.max(0, end - data.startTime)
  }
  return Math.max(0, now - data.startTime)
}

function entryForStep(data: ResidentTurnData, step: number): ResidentEntryData | undefined {
  return data.entries.find(entry => entry.step === step)
}

/**
 * Whether a Turn currently exposes process content outside its final answer.
 * A plain streaming or single-step final answer has no process to fold; any
 * reasoning, tool call, earlier step, or process-only entry makes it foldable.
 */
function hasTurnProcess(state: ResidentState, entries: readonly ResidentEntryData[], finalStep: number | null): boolean {
  if (entries.length === 0) return false
  if (state.resident) {
    // Auto / `/long-turn` forced turns are outer task containers even when the
    // model's only content is a plain final answer (no reasoning/tool calls):
    // the long-turn toggle + round header must still render instead of the
    // native turn-process row. Manual resident turns keep the process filter.
    if (state.auto || state.forced) return true
    return entries.some(entry => !entry.isFinalReport || entry.hasReasoning || entry.toolCallCount > 0)
  }
  // Ordinary turn: a lone visible answer with no reasoning/tools is not process.
  if (entries.length === 1 && !entries[0]!.hasReasoning && entries[0]!.toolCallCount === 0) {
    if (finalStep === entries[0]!.step || !state.turnClosed) return false
  }
  return entries.some(entry => !(entry.isFinalReport && entry.hasVisibleText
    && !entry.hasReasoning && entry.toolCallCount === 0))
}

/** Whether a durable message source marks a degraded-resume notice. */
export function isResidentDegradedSource(source: unknown): boolean {
  return typeof source === 'object' && source !== null
    && (source as { kind?: unknown }).kind === 'turn-resident-degraded'
}

export interface ResidentSourceData {
  readonly kind: string
  readonly summary?: string
  readonly time: number
}

function sourceSummaryOf(source: unknown): string | undefined {
  if (typeof source !== 'object' || source === null) return undefined
  const s = source as Record<string, unknown>
  for (const key of ['watchName', 'summary', 'name']) {
    if (typeof s[key] === 'string' && s[key] !== '') return String(s[key]).slice(0, 80)
  }
  const trigger = s.trigger
  if (typeof trigger === 'object' && trigger !== null && typeof (trigger as Record<string, unknown>).detail === 'string') {
    const detail = String((trigger as Record<string, unknown>).detail)
    if (detail !== '') return detail.slice(0, 80)
  }
  return undefined
}

/** Read the input source recorded for one step (runtime context excluded). */
export function readStepSource(turnOrLocation: any, step?: number): ResidentSourceData | undefined {
  try {
    let turn = turnOrLocation
    let stepNo = step
    if (turnOrLocation?.kind === 'step') {
      turn = turnOrLocation.turn
      stepNo = turnOrLocation.step?.step
    }
    const stepLocation = turn?.steps?.find?.((s: any) => s.step === stepNo)
    const value = stepLocation?.data?.get?.('resident-source')
    if (value === undefined || value === null) return undefined
    if (value.kind === 'runtime-context' || value.kind === 'system') return undefined
    return value
  } catch { return undefined }
}

/** Turn-level metadata (location data + resident-process outer control node). */
export const residentTurnDefinition: any = {
  kind: 'resident-turn',
  target: 'chat',
  match: (event: any) => {
    if (event.type === 'turn/start') return { id: String(event.data.turn), role: 'start' }
    if (event.type === 'step/start' || event.type === 'step/end' || event.type === 'assistant/message'
      || event.type === 'assistant/live-chunk' || event.type === 'tool/call' || event.type === 'tool/result'
      || event.type === 'turn/end' || event.type === 'plugin:turn-resident/turn'
      || event.type === 'plugin:turn-resident/command'
      || event.type === 'plugin:turn-resident/force' || event.type === 'plugin:turn-resident/long-turn'
      || event.type === 'plugin:turn-resident/force-long-turn' || event.type === 'plugin:turn-resident/turn-force'
      || event.type === 'plugin:turn-resident/final-report' || event.type === 'plugin:turn-resident/degraded') {
      const turn = eventTurn(event)
      return turn === undefined ? null : { id: String(turn), role: 'update' }
    }
    return null
  },
  start: (_context: any, match: any) => applyMatch(initialState(match.event.data.turn), match),
  update: (context: any, match: any) => applyMatch(context.state ?? fallbackState(context.matches) ?? initialState(eventTurn(match.event) ?? 0), match),
  publication: (match: any) => match.event.type === 'assistant/live-chunk' ? 'animation-frame' : 'immediate',
  buildLocationData: (context: any, scope: string) => {
    if (scope !== 'turn') return null
    const state = context.state ?? fallbackState(context.matches)
    if (state === undefined) return null
    const value = deriveTurnData(state)
    return { kind: 'turn', turn: value.turn, key: 'resident-turn', value }
  },
  buildViewNode: (context: any) => {
    const state = context.state ?? fallbackState(context.matches)
    if (state === undefined) return null
    const value = deriveTurnData(state)
    const first = value.entries[0]
    if (first === undefined) return null
    const location = context.start?.location ?? context.matches[0]?.location
    return {
      key: context.key,
      kind: 'resident-process',
      id: context.id,
      target: 'chat',
      anchorSeq: first.firstSeq - 0.25,
      location,
      visibility: 'visible',
      groupTree: 'turn',
      data: { turn: value.turn },
    }
  },
}

/** Per-entry header nodes: one stable synthetic row before each response entry. */
export const residentEntryKind = 'resident-entry-step'

export function registerResidentTurnNodes(ctx: Context): void {
  const turnMatch = residentTurnDefinition.match
  ctx.uiConversation.events.register({
    ...residentTurnDefinition,
    match: {
      'turn/start': turnMatch,
      'step/start': turnMatch,
      'step/end': turnMatch,
      'assistant/message': turnMatch,
      'assistant/live-chunk': turnMatch,
      'tool/call': turnMatch,
      'tool/result': turnMatch,
      'turn/end': turnMatch,
      'plugin:turn-resident/turn': turnMatch,
      'plugin:turn-resident/command': turnMatch,
      'plugin:turn-resident/force': turnMatch,
      'plugin:turn-resident/long-turn': turnMatch,
      'plugin:turn-resident/force-long-turn': turnMatch,
      'plugin:turn-resident/turn-force': turnMatch,
      'plugin:turn-resident/final-report': turnMatch,
      'plugin:turn-resident/degraded': turnMatch,
    },
  })

  const stepDefinition: any = {
    kind: residentEntryKind,
    target: 'chat',
    match: (event: any) => {
      if (event.type === 'step/start' && typeof event.data?.turn === 'number' && typeof event.data?.step === 'number') {
        return { id: `${event.data.turn}:${event.data.step}`, role: 'start' }
      }
      if (event.type === 'assistant/message' || event.type === 'assistant/live-chunk' || event.type === 'tool/call' || event.type === 'step/end') {
        if (typeof event.data?.turn === 'number' && typeof event.data?.step === 'number') {
          return { id: `${event.data.turn}:${event.data.step}`, role: 'update' }
        }
      }
      return null
    },
    start: (_context: any, match: any) => {
      const e = match.event
      const state = initialState(e.data.turn)
      const step = ensureStep(state, e.data.step)
      if (e.type === 'step/start') step.startTime = e.time
      if (e.type === 'assistant/message' || e.type === 'assistant/live-chunk' || e.type === 'tool/call') {
        state.steps.set(e.data.step, step)
        applyMatch(state, match)
      }
      return state
    },
    update: (context: any, match: any) => applyMatch(context.state, match),
    publication: (match: any) => match.event.type === 'assistant/live-chunk' ? 'animation-frame' : 'immediate',
    buildViewNode: (context: any) => {
      const start = context.start
      if (start === undefined) return null
      const [turnStr, stepStr] = String(context.id).split(':')
      const turn = Number(turnStr)
      const step = Number(stepStr)
      const state = context.state ?? fallbackState(context.matches)
      if (state === undefined) return null
      const stepState = state.steps.get(step)
      if (stepState === undefined || !hasAnyContent(stepState)) return null
      const location = start.location
      const anchor = (stepState.assistantSeq ?? stepState.liveFirstSeq ?? stepState.startTime ?? 0) - 0.05
      return {
        key: context.key,
        kind: 'resident-entry',
        id: context.id,
        target: 'chat',
        anchorSeq: anchor,
        location,
        visibility: 'visible',
        groupTree: 'turn',
        data: { turn, step },
      }
    },
  }
  ctx.uiConversation.events.register({
    ...stepDefinition,
    match: {
      'assistant/message': stepDefinition.match,
      'assistant/live-chunk': stepDefinition.match,
      'tool/call': stepDefinition.match,
      'step/start': stepDefinition.match,
      'step/end': stepDefinition.match,
    },
  })

}

/** Whether the two-level resident presentation applies to a turn under the chosen scope. */
export function residentPresentationActive(data: ResidentTurnData | undefined, mode: string): boolean {
  if (!residentSessionEnabled(data)) return false

  if (data === undefined) return false
  return mode === 'resident'
    ? data.resident
    : mode === 'extended' ? (data.resident || data.hasProcess) : false
}

/** Whether the outer whole-turn process may collapse: qualified report, or eligible ordinary turn (extended scope). */
export function residentOuterEligible(data: ResidentTurnData): boolean {
  if (!data.turnClosed || data.endKind !== 'completed') return false
  // Auto / `/long-turn` forced turns complete as normal outer containers even
  // without a qualified final report (report path still wins when present).
  if (data.resident) return data.auto || data.forced || data.report !== null
  return data.eligibleOrdinary || data.forced
}

/**
 * Whether the reader may fold the outer process control now: a running turn
 * once process content exists, or a completed turn that qualifies for collapse.
 */
export function residentOuterFoldable(data: ResidentTurnData): boolean {
  // Manual folding is allowed whenever there is process content, including
  // closed stopped/failed/interrupted turns and auto-mode turns (auto completed
  // without a qualified report is eligible/default-collapsed via
  // residentOuterEligible; manual toggle remains available in every state).
  // Auto-collapse eligibility stays separate and only controls the default.
  return data.hasProcess
}

/**
 * Stable identity of one outer process disclosure choice. A completed
 * qualified turn keys by its report/final answer (default collapsed); a
 * running turn keys by its turn number (default open) so step and streaming
 * updates never reset the reader's manual choice; a completed unqualified or
 * auto-completed (no qualified report) turn keys by its turn number so the
 * default-open state can still be manually collapsed and persists.
 */
export function residentOuterKey(data: ResidentTurnData, eligible: boolean): number {
  if (eligible) {
    if (data.report !== null) return data.report.reportSeq
    const finalEntry = data.entries.find(entry => entry.isFinalReport)
    const lastEntry = data.entries.at(-1)
    return finalEntry?.assistantSeq || data.finalStep || lastEntry?.assistantSeq || data.turn
  }
  if (data.turnClosed) return Math.max(1, data.turn)
  return -Math.max(1, data.turn)
}

export { entryForStep }


/** Live Host status hints (RPC poll) keyed per session node store; display-only. */
export interface ResidentLiveStatus {
  readonly mode: string
  readonly pendingHolds: readonly string[]
  readonly turnAuto: boolean
  /** Host wait intent: active wait, human-readable reason, bound sources, user/timer wake. */
  readonly waiting: boolean
  readonly waitReason: string | null
  readonly boundSources: readonly string[]
  readonly awaitUser: boolean
  readonly waitDeadline: number | null
  readonly waitMode: string | null
  readonly recentWake: string | null
  readonly emptyWakeCount: number
  readonly finishDetach: boolean
  /** v0.0.7 explicit finish declaration (complete/gate) and reminder count. */
  readonly finishOutcome?: 'complete' | 'gate' | null
  readonly finishReminderCount?: number
  /** v0.0.8 graceful stop: draining in progress, outcome retained until next turn/start. */
  readonly draining?: boolean
  readonly drainRequestedAt?: number | null
  readonly drainReason?: string | null
  readonly gracefulStopAvailable?: boolean
  readonly drainOutcome?: 'summarized' | 'forced' | null
  readonly stopRequested?: boolean
  readonly drainSummary?: string | null
}

const residentLiveByStore = new WeakMap<object, ReturnType<typeof createSnapshotStore<ResidentLiveStatus>>>()
export const EMPTY_LIVE_STATUS: ResidentLiveStatus = {
  mode: 'off', pendingHolds: [], turnAuto: false,
  waiting: false, waitReason: null, boundSources: [], awaitUser: false, waitDeadline: null,
  waitMode: null, recentWake: null, emptyWakeCount: 0, finishDetach: false,
  finishOutcome: null, finishReminderCount: 0,
  draining: false, drainRequestedAt: null, drainReason: null, gracefulStopAvailable: undefined,
  drainOutcome: null, stopRequested: false, drainSummary: null,
}

function residentLiveStore(nodeStore: object) {
  let store = residentLiveByStore.get(nodeStore)
  if (store === undefined) {
    store = createSnapshotStore<ResidentLiveStatus>(EMPTY_LIVE_STATUS)
    residentLiveByStore.set(nodeStore, store)
  }
  return store
}

export function setResidentLiveStatus(nodeStore: object | undefined, status: ResidentLiveStatus): void {
  if (nodeStore === undefined) return
  const store = residentLiveStore(nodeStore)
  const prev = store.getSnapshot()
  const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((item, index) => item === b[index])
  if (prev.mode === status.mode && prev.turnAuto === status.turnAuto
    && prev.waiting === status.waiting && prev.waitReason === status.waitReason
    && prev.awaitUser === status.awaitUser && prev.waitDeadline === status.waitDeadline
    && prev.waitMode === status.waitMode && prev.recentWake === status.recentWake
    && prev.emptyWakeCount === status.emptyWakeCount && prev.finishDetach === status.finishDetach
    && (prev.finishOutcome ?? null) === (status.finishOutcome ?? null)
    && (prev.finishReminderCount ?? 0) === (status.finishReminderCount ?? 0)
    && (prev.draining === true) === (status.draining === true)
    && (prev.drainRequestedAt ?? null) === (status.drainRequestedAt ?? null)
    && (prev.drainReason ?? null) === (status.drainReason ?? null)
    && (prev.gracefulStopAvailable ?? null) === (status.gracefulStopAvailable ?? null)
    && (prev.drainOutcome ?? null) === (status.drainOutcome ?? null)
    && (prev.stopRequested === true) === (status.stopRequested === true)
    && (prev.drainSummary ?? null) === (status.drainSummary ?? null)
    && sameList(prev.pendingHolds, status.pendingHolds) && sameList(prev.boundSources, status.boundSources)) return
  store.set(status)
}

export function useResidentLiveStatus(nodeStore: object): ResidentLiveStatus {
  const store = residentLiveStore(nodeStore)
  return useSyncExternalStore(store.subscribe, store.getSnapshot)
}
