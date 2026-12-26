/**
 * Internal-round projection for the two-level process presentation.
 *
 * A turn's process content is grouped by triggering input: a new human input
 * or an external event (subagent, background job, watcher, sentinel, schedule,
 * …) starts a new internal round; tool results and continuation steps stay in
 * the current round. Native thinking disclosures and tool rows remain the
 * content of each round.
 */
import type { ChatNode } from '../contract/chat-nodes.ts'
import type { ChatNodeStore } from '../contract/snapshot.ts'
import type { ResidentEntryData, ResidentTurnData } from '../resident/resident-turn.ts'

export interface InternalRoundTrigger {
  readonly kind: string
  readonly summary?: string
  readonly time: number
  readonly seq: number
  readonly step?: number
}

export type RoundTriggerIndex = ReadonlyMap<number, readonly InternalRoundTrigger[]>

export type InternalRoundPhase = 'running' | 'waiting' | 'completed' | 'interrupted'

export interface InternalRoundData {
  readonly id: string
  readonly turn: number
  readonly index: number
  readonly triggerKind: string
  readonly triggerSummary?: string
  readonly triggerTime: number
  readonly triggerSeq: number
  /** First line of the round's last visible response text (round-end summary). */
  readonly lastText?: string
  readonly firstStep: number
  readonly lastStep: number
  readonly steps: readonly number[]
  readonly entryCount: number
  readonly thoughtCount: number
  readonly outputCount: number
  readonly toolCallCount: number
  readonly recordCount: number
  readonly phase: InternalRoundPhase
  readonly live: boolean
  readonly ended: boolean
}

/** Minimal round identity handed to each flow row for data attributes. */
export interface InternalRoundRef {
  readonly id: string
  readonly turn: number
  readonly index: number
}

/** Context injections that belong to the current round rather than starting one. */
const INJECTED_CONTEXT_KINDS = new Set([
  'runtime-context', 'system', 'agent-instructions', 'skill-catalog', 'time-context',
  'dsh-mnemon', 'session-reference', 'plan-mode', 'compact-checkpoint', 'spine-checkpoint',
  'turn-resident-degraded',
  // Legacy sessions created by v0.0.8 auto-injected a compaction digest
  // (source.kind 'turn-resident/compaction'); v0.0.9 removed that injection.
  // Treat any historical record as injected context, never as a round trigger
  // or synthetic user prompt.
  'turn-resident/compaction',
  // v0.1.0: natural-language end instruction notice from the Host; it is a
  // hidden runtime instruction, never a user-visible trigger/context row.
  'turn-resident/user-end',
  // v0.1.2: one-time Host decision prompt (finish/wait) is a hidden runtime
  // notice; the model's decision and final report remain user-visible.
  'turn-resident/decision',
  'system-prompt', 'developer', 'context',
])

/** Whether a message source kind starts a new internal round. */
export function isTriggerSourceKind(kind: string | undefined): boolean {
  if (kind === undefined || kind === '' || kind === 'unknown') return false
  if (INJECTED_CONTEXT_KINDS.has(kind)) return false
  return true
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {}
}

function textOfContent(content: unknown): string {
  if (!Array.isArray(content)) return ''
  const parts: string[] = []
  for (const block of content) {
    if (typeof block !== 'object' || block === null) continue
    const item = block as { type?: unknown; text?: unknown }
    if (item.type === 'text' && typeof item.text === 'string') parts.push(item.text)
  }
  return parts.join(' ').trim()
}

function firstLine(text: string, max = 96): string {
  const line = text.split('\n').map(part => part.trim()).find(part => part !== '') ?? ''
  return line.length > max ? `${line.slice(0, max)}…` : line
}

function triggerSummary(source: Record<string, unknown>, content: unknown, kind: string): string | undefined {
  for (const key of ['watchName', 'summary', 'name']) {
    if (typeof source[key] === 'string' && source[key] !== '') return String(source[key]).slice(0, 96)
  }
  const trigger = record(source.trigger)
  if (typeof trigger.detail === 'string' && trigger.detail !== '') return trigger.detail.slice(0, 96)
  if (kind === 'user') return undefined
  const text = firstLine(textOfContent(content))
  return text === '' ? undefined : text
}

function triggerNodeOf(raw: ChatNode): InternalRoundTrigger | undefined {
  if (raw.kind !== 'user' && raw.kind !== 'steering' && raw.kind !== 'context' && raw.kind !== 'turn-trigger') {
    return undefined
  }
  const data = raw.data as Record<string, unknown>
  const source = record(data.source)
  const human = raw.kind === 'user' || raw.kind === 'steering'
  const kind = human ? 'user' : (typeof source.kind === 'string' ? source.kind : '')
  if (!isTriggerSourceKind(kind)) return undefined
  const location = raw.location
  const turn = location.kind === 'step' || location.kind === 'turn' ? location.turn.turn : undefined
  if (turn === undefined) return undefined
  const step = location.kind === 'step' ? location.step.step : undefined
  const seq = typeof data.seq === 'number' ? data.seq : raw.anchorSeq
  const time = typeof data.time === 'number' ? data.time : 0
  const summary = triggerSummary(source, data.content, kind)
  return {
    kind, ...(summary === undefined ? {} : { summary }), time, seq,
    ...(step === undefined ? {} : { step }),
  }
}

/**
 * Collect trigger inputs from every materialized Chat node, grouped by turn.
 * @param nodeStore - current Chat node store.
 * @returns trigger inputs ordered by node sequence per turn.
 */
export function collectTriggerNodes(nodeStore: ChatNodeStore): Map<number, InternalRoundTrigger[]> {
  const turns = new Map<number, InternalRoundTrigger[]>()
  for (const raw of nodeStore.values()) {
    const trigger = triggerNodeOf(raw as ChatNode)
    if (trigger === undefined) continue
    const location = raw.location
    const turn = location.kind === 'step' || location.kind === 'turn' ? location.turn.turn : undefined
    if (turn === undefined) continue
    let list = turns.get(turn)
    if (list === undefined) {
      list = []
      turns.set(turn, list)
    }
    list.push(trigger)
  }
  for (const list of turns.values()) list.sort((a, b) => a.seq - b.seq || (a.step ?? 0) - (b.step ?? 0))
  return turns
}

function ledgerTrigger(entry: ResidentEntryData): InternalRoundTrigger | undefined {
  if (!isTriggerSourceKind(entry.sourceKind)) return undefined
  return {
    kind: entry.sourceKind,
    ...(entry.sourceSummary === undefined ? {} : { summary: entry.sourceSummary }),
    time: entry.time,
    seq: entry.assistantSeq || entry.firstSeq,
    step: entry.step,
  }
}

/**
 * Derive one turn's internal rounds from its process entries and trigger inputs.
 * @param data - resident-turn projection for one turn.
 * @param triggers - trigger inputs for this turn (from collectTriggerNodes).
 * @returns ordered internal rounds.
 */
export function deriveInternalRounds(
  data: ResidentTurnData,
  triggers: readonly InternalRoundTrigger[],
): InternalRoundData[] {
  // Final report / final answer steps contribute their reasoning and tool
  // content to the last round; only their response row stays outside.
  const entries = data.entries
  if (entries.length === 0) return []
  const byStep = new Map<number, InternalRoundTrigger>()
  const unbound: InternalRoundTrigger[] = []
  for (const trigger of triggers) {
    if (trigger.step === undefined) unbound.push(trigger)
    else if (!byStep.has(trigger.step)) byStep.set(trigger.step, trigger)
  }
  let lastSeq = Number.NEGATIVE_INFINITY
  interface Draft {
    triggerKind: string
    triggerSummary?: string
    triggerTime: number
    triggerSeq: number
    firstStep: number
    lastStep: number
    steps: number[]
    entries: ResidentEntryData[]
  }
  const drafts: Draft[] = []
  for (const entry of entries) {
    let trigger = byStep.get(entry.step)
    if (trigger === undefined) {
      const index = unbound.findIndex(candidate => candidate.seq > lastSeq && candidate.seq <= entry.firstSeq)
      if (index >= 0) trigger = unbound.splice(index, 1)[0]
    }
    lastSeq = Math.max(lastSeq, entry.firstSeq)
    const current = drafts.at(-1)
    const ledger = ledgerTrigger(entry)
    const startsNew = current === undefined
      || (trigger !== undefined && trigger.seq !== current.triggerSeq)
      || (trigger === undefined && ledger !== undefined && ledger.kind !== current.triggerKind)
    if (startsNew) {
      const chosen = trigger ?? ledger
      drafts.push({
        triggerKind: chosen?.kind ?? 'unknown',
        ...(chosen?.summary === undefined ? {} : { triggerSummary: chosen.summary }),
        triggerTime: chosen?.time ?? entry.time,
        triggerSeq: chosen?.seq ?? (entry.assistantSeq || entry.firstSeq),
        firstStep: entry.step,
        lastStep: entry.step,
        steps: [entry.step],
        entries: [entry],
      })
    } else {
      current.lastStep = entry.step
      current.steps.push(entry.step)
      current.entries.push(entry)
    }
  }
  return drafts.map((draft, index) => {
    const last = index === drafts.length - 1
    const liveEntries = draft.entries.filter(entry => entry.status === 'running' || entry.live)
    const interrupted = draft.entries.some(entry => entry.status === 'interrupted')
    const allSettled = liveEntries.length === 0
    const ended = !last || data.turnClosed || (data.resident && allSettled)
    const textEntries = draft.entries.filter(entry => entry.textPreview !== '')
    const lastTextEntry = [...textEntries].reverse().find(entry => !entry.isFinalReport) ?? textEntries.at(-1)
    const phase: InternalRoundPhase = interrupted
      ? 'interrupted'
      : !ended
        ? 'running'
        : data.resident && last && !data.turnClosed
          ? 'waiting'
          : 'completed'
    return {
      id: `${data.turn}:${index + 1}`,
      turn: data.turn,
      index: index + 1,
      triggerKind: draft.triggerKind,
      ...(draft.triggerSummary === undefined ? {} : { triggerSummary: draft.triggerSummary }),
      triggerTime: draft.triggerTime,
      triggerSeq: draft.triggerSeq,
      ...(lastTextEntry === undefined ? {} : { lastText: lastTextEntry.textPreview }),
      firstStep: draft.firstStep,
      lastStep: draft.lastStep,
      steps: draft.steps,
      entryCount: draft.entries.length,
      thoughtCount: draft.entries.filter(entry => entry.hasReasoning).length,
      outputCount: draft.entries.filter(entry => entry.hasVisibleText).length,
      toolCallCount: draft.entries.reduce((sum, entry) => sum + entry.toolCallCount, 0),
      recordCount: draft.entries.length,
      phase,
      live: !allSettled,
      ended,
    }
  })
}

/** Find the internal round containing one Step. */
export function roundForStep(rounds: readonly InternalRoundData[], step: number | undefined): InternalRoundData | undefined {
  return step === undefined ? undefined : rounds.find(round => step >= round.firstStep && step <= round.lastStep)
}

/** Resolve a flow entry's anchor node key (groups encode their first member key). */
export function flowEntryAnchorKey(entry: { readonly kind: string; readonly key: string }): string | undefined {
  if (entry.kind !== 'group') return entry.key
  try {
    const parsed: unknown = JSON.parse(entry.key)
    if (Array.isArray(parsed) && parsed[0] === 'process' && typeof parsed[1] === 'string') return parsed[1]
  } catch { /* fall through */ }
  return undefined
}

/** Resolve a flow entry's owning step from its anchor node. */
export function flowEntryStep(nodeStore: ChatNodeStore, entry: { readonly kind: string; readonly key: string }): number | undefined {
  const key = flowEntryAnchorKey(entry)
  if (key === undefined) return undefined
  const node = nodeStore.get(key) as ChatNode | undefined
  if (node === undefined) return undefined
  const location = node.location
  if (location.kind === 'step') return location.step.step
  if (node.kind === 'assistant-step') return node.data.step
  return undefined
}

/** Cumulative resident stats; outer totals are the exact sum of round stats. */
export interface InternalRoundStats {
  readonly rounds: number
  readonly thinking: number
  readonly output: number
  readonly tool: number
  readonly record: number
}

export function aggregateRoundStats(rounds: readonly InternalRoundData[]): InternalRoundStats {
  return {
    rounds: rounds.length,
    thinking: rounds.reduce((sum, round) => sum + round.thoughtCount, 0),
    output: rounds.reduce((sum, round) => sum + round.outputCount, 0),
    tool: rounds.reduce((sum, round) => sum + round.toolCallCount, 0),
    record: rounds.reduce((sum, round) => sum + round.recordCount, 0),
  }
}
