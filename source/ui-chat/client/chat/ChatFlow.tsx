/** Ordered Chat rows, local echoes, and running status share the flow slot's parent. */
import { memo, useMemo, type ReactElement } from 'react'
import type { PendingSubmission } from '@deepseek-ai/dsh-api-session-controller/client'
import { assertNever } from '@deepseek-ai/dsh-util-values'
import type { ChatFlowSlotProps } from '../contract/slots.ts'
import { ChatNodeSeat } from './ChatNodeSeat.tsx'
import { ChatGroupSeat } from './ChatGroupSeat.tsx'
import { ResidentRoundBlock } from './InternalRoundViews.tsx'
import {
  collectTriggerNodes, deriveInternalRounds, flowEntryAnchorKey, flowEntryStep,
  isTriggerSourceKind, type InternalRoundData, type InternalRoundRef,
} from './internal-rounds.ts'
import { residentPresentationActive, useResidentNodeGate } from '../resident/resident-turn.ts'
import { PendingSteeringBubble, PendingSubmissionBubble } from './MessageItem.tsx'
import { chatRenderKey } from './render-entry.ts'
import { RunningStatus } from './RunningStatus.tsx'

/** A local submission echo, or a Host-pending steering item without a local submission. */
type PendingInput = ChatFlowSlotProps['pendingInputs'][number]

/** Whether the echo is a local submission rather than a Host-pending steering item. */
function isLocalSubmission(item: PendingInput): item is PendingSubmission {
  return 'requestId' in item
}

/** Whether the echo is a local submission that opens a new Turn. */
function isTranscriptEcho(item: PendingInput): boolean {
  return isLocalSubmission(item) && item.placement === 'transcript'
}

/** Render the flow without adding a DOM parent or changing keyed row positions. */
export const ChatFlow = memo(function ChatFlow({
  entries, pendingInputs, lastInputTurn, deferCollapse,
  useSession, useChat, useChatNode, useChatNodeBottom, useChatNodeProcess, useChatGroup, usePresentation, useConnectionState,
  useStore, actions, renderSlot, renderFactorySlot, t, useGroupAction, useGroupHeaderAction,
  cwd, openFile, inspectCall, inspectRequest, forkAt, loadImage,
}: ChatFlowSlotProps) {
  const nodeStore = useChat(snapshot => snapshot.nodes)
  const residentMode = usePresentation(policy => policy.residentProcess)
  const sessionEnabled = useResidentNodeGate(nodeStore)
  const running = useSession(snapshot => snapshot.running)
  const disconnected = useConnectionState(state => state === 'disconnected' || state === 'connecting')
  const latestTurnAnchor = useChat(snapshot => snapshot.navigation.items().at(-1)?.anchorKey)
  const runningStartTime = useChatNode(latestTurnAnchor ?? '', (node) => {
    const location = node?.location
    return location?.kind === 'turn' || location?.kind === 'step'
      ? location.turn.status === 'open' ? location.turn.start?.time : undefined
      : undefined
  })
  const latestTurnOpen = useChatNode(latestTurnAnchor ?? '', (node) => {
    const location = node?.location
    return (location?.kind === 'turn' || location?.kind === 'step') && location.turn.status === 'open'
  })
  const holding = !running && latestTurnOpen
  const seatProps = {
    nodeStore, useChatNode, useChatNodeBottom, useChatNodeProcess, usePresentation,
    useStore, actions, renderSlot, t, useGroupAction, deferCollapse,
    cwd, openFile, inspectCall, inspectRequest, forkAt, loadImage,
  }
  // Subscribe to the latest turn's process projection so live resident/round
  // changes (including late ledger updates) recompute round boundaries.
  useChatNodeProcess(latestTurnAnchor ?? '')
  interface FlowEntryMeta {
    readonly skip: boolean
    readonly turn?: number | undefined
    readonly round?: InternalRoundData | undefined
    readonly showHeader: boolean
    readonly showFooter: boolean
    readonly roundAnchorKey?: string | undefined
  }
  const turnForEntry = (entry: typeof entries[number]): number | undefined => {
    const anchor = flowEntryAnchorKey(entry) ?? entry.key
    const node: any = nodeStore.get(anchor)
    if (node === undefined) return undefined
    const location = node.location
    if (location?.kind === 'turn' || location?.kind === 'step') return location.turn.turn
    return node.kind === 'assistant-step' ? node.data.turn : undefined
  }
  const entryMeta = useMemo<FlowEntryMeta[]>(() => {
    const triggerIndex = collectTriggerNodes(nodeStore)
    const roundsByTurn = new Map<number, InternalRoundData[]>()
    const firstAnchorByRound = new Map<string, string>()
    const infos: FlowEntryMeta[] = entries.map((entry) => {
      const anchorKey = flowEntryAnchorKey(entry) ?? entry.key
      const node = nodeStore.get(anchorKey)
      if (node?.kind === 'resident-entry') return { skip: true, showHeader: false, showFooter: false }
      const step = flowEntryStep(nodeStore, entry)
      const location = node?.location
      const turn = location?.kind === 'turn' || location?.kind === 'step'
        ? location.turn.turn
        : node?.kind === 'assistant-step' ? node.data.turn : undefined
      if (turn === undefined || node === undefined) return { skip: false, showHeader: false, showFooter: false }
      const residentData = nodeStore.process(anchorKey)?.resident
      // `/long-turn` can force the long-turn presentation for one turn even
      // when the session switch is OFF; the switch itself is not mutated.
      const turnEnabled = sessionEnabled || residentData?.forced === true
      if (residentData === undefined || !residentData.hasProcess || !turnEnabled || !residentPresentationActive(residentData, residentMode)) {
        return { skip: false, showHeader: false, showFooter: false, ...(turn === undefined ? {} : { turn }) }
      }
      let rounds = roundsByTurn.get(turn)
      if (rounds === undefined) {
        rounds = deriveInternalRounds(residentData, triggerIndex.get(turn) ?? [])
        roundsByTurn.set(turn, rounds)
      }
      // v0.0.5: every ON turn with process content (including ordinary
      // single-round turns) uses the resident round block + event rows, so
      // native step-process headers / theme process summaries never appear
      // inside the ON presentation.
      const isGroup = entry.kind === 'group'
      const anchorSourceKind = (node.data as { source?: { kind?: string } } | undefined)?.source?.kind
      // Non-trigger context injections are never event rows themselves. When
      // one anchors a process group, the group's round membership is decided by
      // the live members below, not by the anchor.
      const contextAnchoredGroup = isGroup && node.kind === 'context' && !isTriggerSourceKind(anchorSourceKind)
      let round = step === undefined ? undefined : rounds.find(candidate =>
        step >= candidate.firstStep && step <= candidate.lastStep)
      // t101: a live step's process group is anchored on its FIRST member. In
      // a real streaming turn the first member is a non-trigger context
      // injection (agent-instructions / runtime-context / ...) whose own node
      // is excluded from event rows; while the step is running that context is
      // grouped together with the step's reasoning and tool rows. Resolving the
      // round only from the anchor node and then applying the anchor's
      // node-level exclusion dropped the whole group onto the native process
      // path (native summary/header leak outside the round). For a live round
      // with real process content (thinking/tool), assign such a group to that
      // running round (also covering turn-level anchors with no step yet).
      // Completed context-only groups keep the old exclusion so a plain-answer
      // turn stays a header-only static round. ChatGroupSeat filters the
      // non-trigger context members when it renders in round-events mode.
      const roundHasProcessContent = round !== undefined && (round.thoughtCount > 0 || round.toolCallCount > 0)
      if (round === undefined && contextAnchoredGroup) {
        round = rounds.find(candidate => candidate.phase === 'running' && (candidate.thoughtCount > 0 || candidate.toolCallCount > 0))
      }
      const processRound = round !== undefined && (round.thoughtCount > 0 || round.toolCallCount > 0)
      const excluded = isGroup
        ? contextAnchoredGroup && !(roundHasProcessContent || processRound)
        : (node.kind === 'user' || node.kind === 'steering'
          || node.kind === 'resident-process' || node.kind === 'resident-entry'
          || node.kind === 'turn-process' || node.kind === 'turn-tail'
          || node.kind === 'turn-error' || node.kind === 'turn-max-tokens'
          || node.kind === 'inherited-history'
          || (node.kind === 'context' && !isTriggerSourceKind(anchorSourceKind))
          || (node.kind === 'assistant-step' && entry.groupPart === 'response'
            && residentData.finalStep === step))
      if (round === undefined || excluded) return { skip: false, showHeader: false, showFooter: false, turn }
      return {
        skip: false, turn, round, showHeader: false, showFooter: false,
        roundAnchorKey: anchorKey,
      }
    })
    infos.forEach((info, index) => {
      if (info.round === undefined) return
      if (!firstAnchorByRound.has(info.round.id)) firstAnchorByRound.set(info.round.id, info.roundAnchorKey ?? entries[index]!.key)
    })
    return infos
  }, [entries, nodeStore, residentMode, sessionEnabled])
  // Outer toggle placement: the toggle row belongs after the last internal
  // round and immediately before the formal final report. Compute one stable
  // toggle per active turn and its final-report row (if any).
  const togglePlan = useMemo(() => {
    const residentByTurn = new Map<number, any>()
    for (const entry of entries) {
      const anchor = flowEntryAnchorKey(entry) ?? entry.key
      const resident = nodeStore.process(anchor)?.resident
      const turn = turnForEntry(entry)
      if (resident !== undefined && turn !== undefined) residentByTurn.set(turn, resident)
    }
    const plans = new Map<number, { toggleIndex: number | null; finalIndex: number | null; active: boolean }>()
    for (let index = 0; index < entries.length; index += 1) {
      const entry = entries[index]!
      if (entry.kind !== 'node') continue
      const node: any = nodeStore.get(entry.key)
      if (node === undefined) continue
      const turn = turnForEntry(entry)
      if (turn === undefined) continue
      const resident = residentByTurn.get(turn) ?? nodeStore.process(flowEntryAnchorKey(entry) ?? entry.key)?.resident
      let plan = plans.get(turn)
      if (plan === undefined) {
        plan = { toggleIndex: null, finalIndex: null, active: false }
        plans.set(turn, plan)
      }
      if (resident === undefined) continue
      const active = (sessionEnabled || resident.forced === true) && resident.hasProcess === true
        && residentPresentationActive(resident, residentMode)
      if (active) plan.active = true
      if (active && node.kind === 'resident-process' && plan.toggleIndex === null) plan.toggleIndex = index
      if (active && node.kind === 'assistant-step' && entry.groupPart === 'response') {
        const step = flowEntryStep(nodeStore, entry)
        if (resident.finalStep !== null && resident.finalStep !== undefined && step === resident.finalStep) plan.finalIndex = index
      }
    }
    return plans
  }, [entries, nodeStore, residentMode, sessionEnabled])
  const renderEntry = (entry: typeof entries[number], roundRef: InternalRoundRef | undefined, eventsMode: boolean): ReactElement[] => {
    switch (entry.kind) {
      case 'node':
        return [<ChatNodeSeat {...seatProps} key={chatRenderKey(entry)} nodeKey={entry.key}
          internalRound={roundRef}
          {...entry.groupPart === undefined ? {} : { groupPart: entry.groupPart }} />]
      case 'group':
        return [<ChatGroupSeat {...seatProps} key={chatRenderKey(entry)} groupKey={entry.key}
          internalRound={roundRef}
          residentRoundEvents={eventsMode}
          useChatGroup={useChatGroup} useGroupHeaderAction={useGroupHeaderAction} />]
      default:
        return assertNever(entry)
    }
  }
  // One block per internal round, even when excluded entries (turn-process,
  // resident-process, final response) are interleaved between its members.
  const membersByRound = new Map<string, Array<{ index: number; entry: typeof entries[number]; info: typeof entryMeta[number] }>>()
  const firstIndexByRound = new Map<string, number>()
  for (let index = 0; index < entries.length; index += 1) {
    const info = entryMeta[index]
    if (info === undefined || info.skip || info.round === undefined) continue
    const id = info.round.id
    const list = membersByRound.get(id)
    if (list === undefined) {
      membersByRound.set(id, [{ index, entry: entries[index]!, info }])
      firstIndexByRound.set(id, index)
    } else list.push({ index, entry: entries[index]!, info })
  }
  interface RowItem {
    readonly role: 'toggle' | 'final' | 'row'
    readonly turn?: number | undefined
    readonly elements: ReactElement[]
  }
  const items: RowItem[] = []
  const seenToggles = new Set<number>()
  // Rounds whose only entries are excluded from round membership (e.g. an
  // auto/forced turn whose single step is a plain final answer) still get a
  // header-only round block before the outer toggle, so the long-turn layout
  // rounds -> toggle -> final is preserved.
  const memberRoundIds = new Set<string>()
  for (const info of entryMeta) if (info.round !== undefined) memberRoundIds.add(info.round.id)
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index]!
    const info = entryMeta[index] ?? { skip: false, round: undefined, showHeader: false, showFooter: false }
    if (info.skip) continue
    const entryTurn = info.turn ?? turnForEntry(entry)
    const plan = entryTurn !== undefined ? togglePlan.get(entryTurn) : undefined
    if (info.round !== undefined) {
      if (firstIndexByRound.get(info.round.id) !== index) continue
      const round = info.round
      const members = membersByRound.get(round.id) ?? []
      const roundRef: InternalRoundRef = { id: round.id, turn: round.turn, index: round.index }
      const processRows: ReactElement[] = []
      const outputRows: ReactElement[] = []
      for (const member of members) {
        const elements = renderEntry(member.entry, roundRef, true)
        const node = member.entry.kind === 'node' ? nodeStore.get(member.entry.key) : undefined
        const isVisibleOutput = member.entry.kind === 'node'
          && member.entry.groupPart === 'response'
          && node?.kind === 'assistant-step'
        if (isVisibleOutput) outputRows.push(...elements)
        else processRows.push(...elements)
      }
      const anchorKey = members[0]?.info.roundAnchorKey ?? members[0]?.entry.key ?? round.id
      items.push({
        role: 'row', turn: round.turn,
        elements: [<ResidentRoundBlock key={`round-block:${round.id}`} round={round}
          anchorKey={anchorKey}
          processRows={processRows} outputRows={outputRows}
          useChatNodeProcess={useChatNodeProcess} usePresentation={usePresentation}
          useStore={useStore} actions={actions} useGroupAction={useGroupAction} t={t} />],
      })
      continue
    }
    // The outer process toggle row is moved below (after all rounds of its
    // turn); its original flow position renders nothing.
    if (plan?.active && entryTurn !== undefined && entry.kind === 'node' && (nodeStore.get(entry.key) as any)?.kind === 'resident-process') {
      if (seenToggles.has(entryTurn)) continue
      seenToggles.add(entryTurn)
      const toggleAnchorKey = flowEntryAnchorKey(entry) ?? entry.key
      const toggleResident = nodeStore.process(toggleAnchorKey)?.resident
      if (toggleResident !== undefined && toggleResident.hasProcess) {
        const triggers = collectTriggerNodes(nodeStore).get(entryTurn) ?? []
        for (const round of deriveInternalRounds(toggleResident, triggers)) {
          if (memberRoundIds.has(round.id)) continue
          items.push({
            role: 'row', turn: entryTurn,
            elements: [<ResidentRoundBlock key={`round-block:${round.id}`} round={round}
              anchorKey={toggleAnchorKey}
              processRows={[]} outputRows={[]}
              useChatNodeProcess={useChatNodeProcess} usePresentation={usePresentation} useStore={useStore} actions={actions} useGroupAction={useGroupAction} t={t} />],
          })
        }
      }
      items.push({ role: 'toggle', turn: entryTurn, elements: renderEntry(entry, undefined, false) })
      continue
    }
    const isFinal = plan?.active === true && plan.finalIndex === index
    items.push({ role: isFinal ? 'final' : 'row', turn: entryTurn, elements: renderEntry(entry, undefined, false) })
  }
  // Reorder: rounds (original chronological order) -> stats+toggle row ->
  // final report. For running turns without a final row the toggle goes after
  // the last row of its turn. Exactly one toggle per turn.
  const ordered = [...items]
  for (const [turn, plan] of togglePlan) {
    if (!plan.active || plan.toggleIndex === null) continue
    const togglePos = ordered.findIndex(item => item.role === 'toggle' && item.turn === turn)
    if (togglePos < 0) continue
    const [toggleItem] = ordered.splice(togglePos, 1)
    if (toggleItem === undefined) continue
    const finalPos = plan.finalIndex === null ? -1 : ordered.findIndex(item => item.role === 'final' && item.turn === turn)
    if (finalPos >= 0) {
      ordered.splice(finalPos, 0, toggleItem)
      continue
    }
    let insertAt = -1
    for (let k = ordered.length - 1; k >= 0; k -= 1) {
      if (ordered[k]!.turn === turn) { insertAt = k + 1; break }
    }
    if (insertAt < 0) insertAt = ordered.length
    ordered.splice(insertAt, 0, toggleItem)
  }
  const rows: ReactElement[] = ordered.flatMap(item => item.elements)
  // Transcript echoes open the running Turn and precede the status; steering
  // and Inbox echoes follow it, so the status stays on the running Turn's tail.
  // The first transcript echo opens the next Turn, whose first claim takes the
  // steering already pending ahead of it before that prompt; those echoes lead
  // the same Turn in claim order.
  const firstTranscript = pendingInputs.findIndex(isTranscriptEcho)
  const leadingRows: ReactElement[] = []
  const openingRows: ReactElement[] = []
  const pendingRows: ReactElement[] = []
  for (const [index, item] of pendingInputs.entries()) {
    const row = isLocalSubmission(item)
      ? <PendingSubmissionBubble key={item.requestId} submission={item}
        loadImage={loadImage} renderFactorySlot={renderFactorySlot} t={t} />
      : <PendingSteeringBubble key={item.id} content={item.content}
        loadImage={loadImage} renderFactorySlot={renderFactorySlot} t={t} />
    if (index <= firstTranscript) leadingRows.push(row)
    else if (isTranscriptEcho(item)) openingRows.push(row)
    else pendingRows.push(row)
  }
  const tail = entries.at(-1)
  const node = tail?.kind === 'node' ? nodeStore.get(tail.key) : undefined
  // An empty opening control follows the echoes that lead its Turn.
  // All rows share this keyed list so inserting the control keeps the echoes mounted.
  if (node?.kind === 'turn-process' && node.location.kind === 'turn'
    && node.location.turn.status === 'open' && node.location.turn.turn !== lastInputTurn) {
    rows.splice(rows.length - 1, 0, ...leadingRows.splice(0))
  }
  // Rows enter before the keyed status and echoes after it, so React never moves its DOM node. The
  // running bit and the Turn's end arrive separately: after the bit clears, an open latest Turn keeps
  // the status slot (hidden) until its actions row takes the slot in the same commit.
  return [
    ...rows, ...leadingRows, ...openingRows,
    ...running || holding ? [<RunningStatus key="running" startTime={runningStartTime} paused={disconnected}
      holding={holding} t={t} />] : [],
    ...pendingRows,
  ]
})
