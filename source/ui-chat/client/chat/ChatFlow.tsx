/** Ordered Chat rows, local echoes, and running status share the flow slot's parent. */
import { memo, useMemo, type ReactElement } from 'react'
import type { PendingSubmission } from '@deepseek-ai/dsh-api-session-controller/client'
import { assertNever } from '@deepseek-ai/dsh-util-values'
import type { ChatFlowSlotProps } from '../contract/slots.ts'
import { ChatNodeSeat } from './ChatNodeSeat.tsx'
import { ChatGroupSeat } from './ChatGroupSeat.tsx'
import { InternalRoundRow } from './InternalRoundViews.tsx'
import {
  collectTriggerNodes, deriveInternalRounds, flowEntryAnchorKey, flowEntryStep,
  isTriggerSourceKind, type InternalRoundData, type InternalRoundRef,
} from './internal-rounds.ts'
import { residentPresentationActive, useResidentSessionGate } from '../resident/resident-turn.ts'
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
  useResidentSessionGate()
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
    readonly round?: InternalRoundData | undefined
    readonly showHeader: boolean
    readonly showFooter: boolean
    readonly roundAnchorKey?: string | undefined
  }
  const entryMeta = useMemo<FlowEntryMeta[]>(() => {
    const triggerIndex = collectTriggerNodes(nodeStore)
    const roundsByTurn = new Map<number, InternalRoundData[]>()
    const firstAnchorByRound = new Map<string, string>()
    const lastMemberIndexByRound = new Map<string, number>()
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
      if (residentData === undefined || !residentData.hasProcess || !residentPresentationActive(residentData, residentMode)) {
        return { skip: false, showHeader: false, showFooter: false }
      }
      let rounds = roundsByTurn.get(turn)
      if (rounds === undefined) {
        rounds = deriveInternalRounds(residentData, triggerIndex.get(turn) ?? [])
        roundsByTurn.set(turn, rounds)
      }
      // A single-round ordinary turn needs no redundant round header: the
      // outer fold plus native step-process groups already say it all.
      const showRounds = residentData.resident || rounds.length > 1
      const round = !showRounds || step === undefined ? undefined : rounds.find(candidate =>
        step >= candidate.firstStep && step <= candidate.lastStep)
      const excluded = node.kind === 'user' || node.kind === 'steering'
        || node.kind === 'resident-process' || node.kind === 'resident-entry'
        || node.kind === 'turn-process' || node.kind === 'turn-tail'
        || node.kind === 'turn-error' || node.kind === 'turn-max-tokens'
        || node.kind === 'inherited-history'
        || (node.kind === 'context' && !isTriggerSourceKind((node.data as { source?: { kind?: string } } | undefined)?.source?.kind))
        || (node.kind === 'assistant-step' && entry.kind === 'node' && entry.groupPart === 'response'
          && residentData.finalStep === step)
      if (round === undefined || excluded) return { skip: false, showHeader: false, showFooter: false }
      return {
        skip: false, round, showHeader: false, showFooter: false,
        roundAnchorKey: anchorKey,
      }
    })
    infos.forEach((info, index) => {
      if (info.round === undefined) return
      if (!firstAnchorByRound.has(info.round.id)) firstAnchorByRound.set(info.round.id, info.roundAnchorKey ?? entries[index]!.key)
      lastMemberIndexByRound.set(info.round.id, index)
    })
    return infos.map((info, index) => {
      if (info.round === undefined) return info
      const first = infos.findIndex(candidate => candidate.round?.id === info.round!.id)
      return {
        ...info,
        roundAnchorKey: firstAnchorByRound.get(info.round.id),
        showHeader: first === index,
        showFooter: lastMemberIndexByRound.get(info.round.id) === index && info.round.ended,
      }
    })
  }, [entries, nodeStore, residentMode])
  const rows = entries.flatMap((entry, index) => {
    const info = entryMeta[index] ?? { skip: false, showHeader: false, showFooter: false }
    if (info.skip) return []
    const roundRef: InternalRoundRef | undefined = info.round === undefined
      ? undefined
      : { id: info.round.id, turn: info.round.turn, index: info.round.index }
    const out = []
    if (info.showHeader && info.round !== undefined) {
      out.push(<InternalRoundRow key={`round-header:${info.round.id}`} role="header" round={info.round}
        anchorKey={info.roundAnchorKey ?? entry.key} useChatNodeProcess={useChatNodeProcess}
        usePresentation={usePresentation} useStore={useStore} actions={actions}
        useGroupAction={useGroupAction} t={t} />)
    }
    switch (entry.kind) {
      case 'node':
        out.push(<ChatNodeSeat {...seatProps} key={chatRenderKey(entry)} nodeKey={entry.key}
          internalRound={roundRef}
          {...entry.groupPart === undefined ? {} : { groupPart: entry.groupPart }} />)
        break
      case 'group':
        out.push(<ChatGroupSeat {...seatProps} key={chatRenderKey(entry)} groupKey={entry.key}
          internalRound={roundRef}
          useChatGroup={useChatGroup} useGroupHeaderAction={useGroupHeaderAction} />)
        break
      default:
        assertNever(entry)
    }
    if (info.showFooter && info.round !== undefined) {
      out.push(<InternalRoundRow key={`round-footer:${info.round.id}`} role="footer" round={info.round}
        anchorKey={info.roundAnchorKey ?? entry.key} useChatNodeProcess={useChatNodeProcess}
        usePresentation={usePresentation} useStore={useStore} actions={actions}
        useGroupAction={useGroupAction} t={t} />)
    }
    return out
  })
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
