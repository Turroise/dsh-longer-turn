import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import { JsonBlock } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { ConversationLocationDataStore, ConversationTurnDataMap } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { ChatNodeHookContext, ChatNodeOwnerProps, ChatFlowSlotProps, UsePresentation } from '../contract/slots.ts'
import { hasAssistantReplyContent } from '../contract/assistant-content.ts'
import type { ChatNode } from '../contract/chat-nodes.ts'
import type { ChatNodeStore } from '../contract/snapshot.ts'
import { isAtOrOutside } from '../contract/group-tree.ts'
import { turnProcessAlwaysOpen } from '../contract/turn-process.ts'
import { residentEntryOpen, residentOuterOpen, residentRoundOpen, turnProcessOpen } from '../stores.ts'
import {
  isResidentDegradedSource, residentOuterEligible, residentOuterFoldable, residentOuterKey, residentPresentationActive, useResidentLiveStatus, useResidentNodeGate,
} from '../resident/resident-turn.ts'
import { aggregateRoundStats, collectTriggerNodes, deriveInternalRounds, type InternalRoundRef } from './internal-rounds.ts'
import { hiddenOrCollapsing } from './flow-motion.ts'
import { stepRunsGrouped } from './step-process.ts'
import css from './ChatView.module.css'
import residentCss from './Resident.module.css'

interface ChatNodeSeatProps extends ChatNodeOwnerProps {
  readonly nodeKey: string
  /** A replaced Builder must rebind keyed hooks even when references and keys survive. */
  readonly nodeStore: ChatNodeStore
  readonly useChatNode: ChatFlowSlotProps['useChatNode']
  readonly useChatNodeProcess: ChatFlowSlotProps['useChatNodeProcess']
  readonly usePresentation: UsePresentation
  readonly useStore: ChatFlowSlotProps['useStore']
  readonly actions: ChatFlowSlotProps['actions']
  readonly renderSlot: ChatFlowSlotProps['renderSlot']
  readonly t: ChatFlowSlotProps['t']
  readonly useChatNodeBottom: ChatFlowSlotProps['useChatNodeBottom']
  readonly deferCollapse: boolean
  readonly useGroupAction: ChatFlowSlotProps['useGroupAction']
  /** Internal round owning this row, when the turn uses round presentation. */
  readonly internalRound?: InternalRoundRef | undefined
  /** Member of a native process group whose root manages resident visibility. */
  readonly insideGroup?: boolean | undefined
}

type RoutedChatNodeOwner = {
  [Kind in ChatNode['kind']]: ChatNodeOwnerProps & { readonly node: ChatNode<Kind> }
}[ChatNode['kind']]

function turnDataOf(node: ChatNode | undefined): ConversationLocationDataStore<ConversationTurnDataMap> | undefined {
  const location = node?.location
  return location?.kind === 'turn' || location?.kind === 'step' ? location.turn.data : undefined
}

function routedKindIsReply(node: ChatNode | undefined, groupPart: string | undefined): boolean {
  return node?.kind === 'assistant-step' && groupPart !== 'reasoning'
}

function turnOf(node: ChatNode | undefined): number | undefined {
  const location = node?.location
  return location?.kind === 'turn' || location?.kind === 'step' ? location.turn.turn : undefined
}

/**
 * Subscribe, apply Turn-process visibility, and dispatch one stable Context key.
 * Policy reads select this seat's own conclusion, so a mode change re-renders
 * only seats whose visibility actually changes.
 */
export const ChatNodeSeat = memo(function ChatNodeSeat({
  nodeKey, groupPart, nodeStore, useChatNode, useChatNodeProcess, usePresentation, internalRound,
  insideGroup,
  cwd, openFile, inspectCall, inspectRequest, forkAt,
  loadImage, useStore, actions, renderSlot, t, useChatNodeBottom, deferCollapse, useGroupAction,
}: ChatNodeSeatProps) {
  const sessionEnabled = useResidentNodeGate(nodeStore)
  const liveStatus = useResidentLiveStatus(nodeStore)
  const bottom = useChatNodeBottom(nodeKey)
  const node = useChatNode(nodeKey)
  const routedNode = node as ChatNode | undefined
  const turn = turnOf(routedNode)
  const processPresentation = useChatNodeProcess(nodeKey)
  const processSpec = processPresentation?.spec
  const residentMode = usePresentation(policy => policy.residentProcess)
  const residentData = processPresentation?.resident
  const residentActive = turn !== undefined && (sessionEnabled || residentData?.forced === true) && residentPresentationActive(residentData, residentMode)
  const residentQualified = residentData?.report !== null && residentData?.report !== undefined
  const outerEligible = residentActive && residentData !== undefined && residentOuterEligible(residentData)
  const outerFoldable = residentActive && residentData !== undefined && residentOuterFoldable(residentData)
  const outerKey = residentData !== undefined ? residentOuterKey(residentData, outerEligible) : 0
  const outerDefaultOpen = !outerEligible
  const outerStoredOpen = useStore(state => residentActive && turn !== undefined && outerKey !== 0
    ? residentOuterOpen(state, turn, outerKey, outerDefaultOpen) : outerDefaultOpen)
  const outerOpen = outerKey === 0 ? true : outerStoredOpen
  const outerCollapsed = residentActive && outerFoldable && !outerOpen
  const roundMode = residentActive && internalRound !== undefined
  const roundIndex = internalRound?.index
  const roundOpen = useStore(state => residentActive && turn !== undefined && roundIndex !== undefined
    ? residentRoundOpen(state, turn, roundIndex, true) : true)
  const roundCollapsed = roundMode && roundOpen === false
  const routedLocation = routedNode?.location
  const candidateStep = routedNode?.kind === 'resident-entry'
    ? (routedNode.data as { step?: number }).step
    : routedNode?.kind === 'resident-process' ? undefined
      : routedLocation?.kind === 'step' ? routedLocation.step.step : undefined
  // Only a real turn-resident task uses the per-response entry disclosure.
  // Eligible ordinary turns use the outer fold around native/dsh-claude-style
  // step groups, without a synthetic entry header per step.
  const residentEntry = residentActive && residentData !== undefined && residentData.resident === true && candidateStep !== undefined
    ? residentData.entries.find(entry => entry.step === candidateStep && !entry.isFinalReport)
    : undefined
  const entryDefaultOpen = residentEntry === undefined ? true : !residentEntry.settled
  const entryStoredOpen = useStore(state => residentActive && turn !== undefined && residentEntry !== undefined
    ? residentEntryOpen(state, turn, residentEntry.step, entryDefaultOpen) : true)
  const entryOpen = residentEntry === undefined ? true : entryStoredOpen
  const entryCollapsed = roundMode ? false : residentActive && residentEntry !== undefined && residentEntry.settled && !entryOpen
  const storedOpen = useStore(state => processSpec !== undefined
    && turnProcessOpen(state, processSpec, bottom === true && deferCollapse))
  const liveProcess = !residentActive && processPresentation !== undefined && !processPresentation.turnClosed
  const interleavedInput = !residentActive && processPresentation?.hasInterleavedInput === true
  const alwaysOpen = !residentActive && (liveProcess || interleavedInput || turnProcessAlwaysOpen(routedNode))
  const processOpen = alwaysOpen || storedOpen
  const setResidentOuter = useCallback((open: boolean) => {
    if (turn !== undefined && outerKey !== 0) actions.setResidentOuterOpen(turn, outerKey, open)
  }, [actions, turn, outerKey])
  const setResidentEntry = useCallback((step: number, open: boolean) => {
    if (turn !== undefined) actions.setResidentEntryOpen(turn, step, open)
  }, [actions, turn])
  const setOpen = useCallback((open: boolean) => {
    if (processSpec !== undefined && !alwaysOpen) {
      actions.setTurnProcessOpen(processSpec.turn, processSpec.answerStep ?? 0, open)
    }
  }, [actions, processSpec, alwaysOpen])
  const foldCompleted = usePresentation(policy => policy.foldCompletedTurns)
  const keepReplies = usePresentation(policy => policy.foldedReplies === 'all')
  // A loaded end makes a partial historical Turn eligible without its start.
  const processWindowReady = processSpec !== undefined
    && processPresentation !== undefined
    && foldCompleted
    && processPresentation.turn === processSpec.turn
    && (processPresentation.turnStarted || processPresentation.turnClosed)
  // With every reply kept, an Assistant reply stays outside whole-Turn folding; its reasoning remains process content.
  const replyRow = keepReplies
    && routedNode?.kind === 'assistant-step'
    && groupPart !== 'reasoning'
    && hasAssistantReplyContent(routedNode.data.blocks)
  const processMember = !residentActive && routedNode !== undefined
    && processWindowReady
    && !replyRow
    && !isAtOrOutside(routedNode, 'turn')
    && routedNode.anchorSeq >= processSpec.processStartSeq
    && (liveProcess || processSpec.answerAnchorSeq === null || routedNode.anchorSeq < processSpec.answerAnchorSeq
      || (groupPart === 'reasoning' && routedNode.kind === 'assistant-step' && routedNode.data.step === processSpec.answerStep))
  const processAnswer = !residentActive && routedNode !== undefined
    && processWindowReady
    && !liveProcess
    && groupPart !== 'reasoning'
    && routedNode.kind === 'assistant-step'
    && routedNode.data.step === processSpec.answerStep
  const ownsDisclosure = routedNode?.kind === 'turn-process' || processAnswer || replyRow
  const foldable = !residentActive && processWindowReady
    && (liveProcess || processMember || ownsDisclosure)
  const turnProcess = useMemo(() => processSpec === undefined
    ? undefined
    : {
      spec: processSpec,
      foldable,
      hasContent: !interleavedInput && (processSpec.inlineReasoning || (keepReplies
        ? processPresentation?.hasNonReplyProcess === true
        : processPresentation?.hasExternalProcess === true)),
      open: processOpen,
      setOpen,
    }, [
    foldable, interleavedInput, keepReplies, processOpen, processSpec,
    processPresentation?.hasExternalProcess, processPresentation?.hasNonReplyProcess, setOpen,
  ])
  const controllerInactive = residentActive
    ? routedNode?.kind === 'turn-process'
    : routedNode?.kind === 'turn-process' && foldCompleted && !foldable
  const processHidden = controllerInactive || (foldable && processMember && !processOpen)
  const residentKind = routedNode?.kind
  const humanVisible = residentKind === 'user' || residentKind === 'steering'
  const errorVisible = residentKind === 'turn-error' || residentKind === 'turn-max-tokens' || residentKind === 'turn-tail'
  const degradedVisible = isResidentDegradedSource((routedNode?.data as { source?: unknown } | undefined)?.source)
  const finalStep = residentData?.finalStep ?? null
  const inFinalStep = residentActive && candidateStep !== undefined && finalStep === candidateStep
  const finalReplyVisible = inFinalStep && routedKindIsReply(routedNode, groupPart)
  // A round collapse folds only thinking/tool/process rows; that round's
  // user-visible assistant output rows (including genUI cards inside them) stay visible.
  const visibleOutputRow = routedNode?.kind === 'assistant-step'
    && groupPart !== 'reasoning'
    && hasAssistantReplyContent(routedNode.data.blocks)
  let residentHidden = false
  if (residentActive) {
    if (residentKind === 'resident-process') {
      // Hide only turns that have no process container at all. Auto/ON and
      // `/long-turn` forced turns keep the outer control + header-only round
      // even when their only content is a plain final answer (hasProcess=true).
      residentHidden = residentData === undefined || residentData.hasProcess !== true
    } else if (residentKind === 'resident-entry') {
      residentHidden = true
    } else if (humanVisible || errorVisible || degradedVisible) {
      residentHidden = false
    } else if (finalReplyVisible) {
      residentHidden = false
    } else if (inFinalStep) {
      residentHidden = outerCollapsed || (roundCollapsed && !finalReplyVisible)
    } else if (visibleOutputRow) {
      residentHidden = outerCollapsed
    } else if (residentKind === 'turn-process') {
      residentHidden = true
    } else {
      residentHidden = outerCollapsed || roundCollapsed
    }
  } else if (residentKind === 'resident-process' || residentKind === 'resident-entry') {
    residentHidden = true
  }
  // Round blocks and native group roots own resident visibility for their
  // descendants (one animated row per block/group, no nested per-row motion),
  // so their member nodes never hide individually.
  if (residentActive && (roundMode || insideGroup === true)) residentHidden = false
  // Browser find (beforematch) on a nested hidden wrapper must reveal every
  // enclosing resident level, not just one of them. Opening both is a no-op
  // for the level already open and keeps the matched node in the DOM.
  const revealResident = useCallback(() => {
    if (outerCollapsed) setResidentOuter(true)
    if (roundCollapsed && turn !== undefined && roundIndex !== undefined) {
      actions.setResidentRoundOpen(turn, roundIndex, true)
    }
    if (!roundMode && residentEntry !== undefined && residentEntry.settled && entryCollapsed) {
      setResidentEntry(residentEntry.step, true)
    }
    if (!residentActive && processMember) setOpen(true)
  }, [outerCollapsed, setResidentOuter, roundCollapsed, turn, roundIndex, actions, setOpen, roundMode, residentEntry, setResidentEntry, entryCollapsed, residentActive, processMember])
  const revealProcess = revealResident
  const truncatedLabel = useCallback((total: number) => t('json.truncated', { total }), [t])
  const residentHiddenFinal = processHidden || residentHidden
  const wrapperRef = useGroupAction(residentHiddenFinal, revealProcess)
  const [disclosureReset] = useState(() => createSnapshotStore(0))
  const turnData = turnDataOf(routedNode)
  const hookContext = useMemo<ChatNodeHookContext>(
    () => ({ turnData, disclosureReset, useGroupAction, usePresentation }),
    [turnData, disclosureReset, useGroupAction, usePresentation],
  )
  useEffect(() => {
    if (processMember && processHidden && wrapperRef.current !== null && hiddenOrCollapsing(wrapperRef.current)) {
      disclosureReset.set(disclosureReset.getSnapshot() + 1)
    }
  }, [processMember, processHidden, wrapperRef, disclosureReset])
  const turnStatus = routedNode?.location.kind === 'turn' || routedNode?.location.kind === 'step'
    ? routedNode.location.turn.status
    : undefined
  const stepRunsGroupedHere = usePresentation(policy =>
    stepRunsGrouped(policy.stepGrouping, turnStatus === 'open', bottom === true && deferCollapse))
  const stepSource = useMemo(() => {
    if (!residentActive || candidateStep === undefined || routedLocation?.kind !== 'step') return undefined
    const targetTurn = routedLocation.turn.turn
    const candidates: { seq: number; kind: string; summary?: string; time: number }[] = []
    for (const candidate of nodeStore.values()) {
      const loc = candidate.location
      if (loc.kind !== 'step' || loc.turn.turn !== targetTurn || loc.step.step !== candidateStep) continue
      if (candidate.kind !== 'user' && candidate.kind !== 'steering' && candidate.kind !== 'context' && candidate.kind !== 'turn-trigger') continue
      const data = candidate.data as { source?: { kind?: string; watchName?: string; summary?: string; name?: string; trigger?: { detail?: string } }; seq?: number; time?: number } | undefined
      const source = data?.source
      const kind = typeof source?.kind === 'string' ? source.kind : undefined
      if (kind === undefined || kind === 'runtime-context' || kind === 'system' || kind === 'unknown') continue
      let summary: string | undefined
      for (const key of ['watchName', 'summary', 'name'] as const) {
        const value = source?.[key]
        if (typeof value === 'string' && value !== '') { summary = value.slice(0, 80); break }
      }
      if (summary === undefined && typeof source?.trigger?.detail === 'string' && source.trigger.detail !== '') {
        summary = source.trigger.detail.slice(0, 80)
      }
      candidates.push({ seq: typeof data?.seq === 'number' ? data.seq : candidate.anchorSeq, kind, ...(summary !== undefined ? { summary } : {}), time: typeof data?.time === 'number' ? data.time : 0 })
    }
    candidates.sort((a, b) => a.seq - b.seq)
    const chosen = candidates[0]
    return chosen === undefined ? undefined : { kind: chosen.kind, ...(chosen.summary !== undefined ? { summary: chosen.summary } : {}), time: chosen.time }
  }, [residentActive, candidateStep, routedLocation, nodeStore])
  const displayEntries = useMemo(() => {
    if (residentData === undefined) return []
    if (stepSource === undefined || candidateStep === undefined) return residentData.entries
    return residentData.entries.map(entry => entry.step === candidateStep && entry.sourceKind === 'unknown'
      ? {
        ...entry,
        sourceKind: stepSource.kind,
        ...(stepSource.summary !== undefined ? { sourceSummary: stepSource.summary } : {}),
      }
      : entry)
  }, [residentData, stepSource, candidateStep])
  // Only the outer control consumes the round count and cumulative stats; derive
  // them once for that seat from the same trigger inputs ChatFlow uses for rounds.
  const turnStats = useMemo(() => {
    if (!residentActive || residentData === undefined || routedNode?.kind !== 'resident-process') return undefined
    const triggers = collectTriggerNodes(nodeStore).get(residentData.turn) ?? []
    return aggregateRoundStats(deriveInternalRounds(residentData, triggers))
  }, [residentActive, residentData, routedNode?.kind, nodeStore])
  const roundCount = turnStats?.rounds
  const owner = useMemo<ChatNodeOwnerProps | null>(() => node === undefined
    ? null
    : {
      ...groupPart === undefined ? {} : { groupPart },
      useGroupAction,
      cwd,
      openFile,
      inspectCall,
      inspectRequest,
      forkAt,
      loadImage,
      turnProcess,
      stepRunsGrouped: stepRunsGroupedHere,
      ...(residentActive && residentData !== undefined ? {
        resident: {
          active: true,
          mode: residentMode,
          turn: residentData.turn,
          qualified: residentQualified,
          outerEligible,
          reportKey: outerKey,
          outerOpen,
          outerFoldable,
          outerCollapsed,
          pendingHolds: liveStatus.pendingHolds,
          boundHolds: liveStatus.boundSources,
          waiting: liveStatus.waiting,
          waitReason: liveStatus.waitReason,
          awaitUser: liveStatus.awaitUser,
          waitDeadline: liveStatus.waitDeadline,
          waitMode: liveStatus.waitMode,
          recentWake: liveStatus.recentWake,
          emptyWakeCount: liveStatus.emptyWakeCount,
          finishDetach: liveStatus.finishDetach,
          finishOutcome: liveStatus.finishOutcome ?? null,
          finishReminderCount: liveStatus.finishReminderCount ?? 0,
          draining: liveStatus.draining === true,
          drainRequestedAt: liveStatus.drainRequestedAt ?? null,
          drainReason: liveStatus.drainReason ?? null,
          gracefulStopAvailable: liveStatus.gracefulStopAvailable,
          drainOutcome: liveStatus.drainOutcome ?? null,
          stopRequested: liveStatus.stopRequested === true,
          drainSummary: liveStatus.drainSummary ?? null,
          entries: displayEntries,
          ...(roundCount === undefined ? {} : { roundCount }),
          ...(turnStats === undefined ? {} : { stats: turnStats }),
          finalStep,
          turnData: residentData,
          entryOpen: (_step: number) => entryOpen,
          setOuterOpen: setResidentOuter,
          setEntryOpen: setResidentEntry,
          useGroupAction,
        },
      } : {}),
    }, [
    node, groupPart, cwd, openFile, inspectCall, inspectRequest, forkAt,
    loadImage, turnProcess, stepRunsGroupedHere, residentActive, residentData, residentMode, residentQualified,
    outerEligible, outerFoldable, outerKey, displayEntries, roundCount, turnStats, outerOpen, outerCollapsed, finalStep, setResidentOuter, setResidentEntry, entryOpen, useGroupAction, liveStatus,
  ])
  if (routedNode === undefined || owner === null) return null
  // Rounds replace the synthetic per-step entry headers.
  if (routedNode.kind === 'resident-entry') return null
  // Runtime dispatch owns the correlation: every Node's discriminant is the
  // keyed-slot entry passed alongside that same Node. TypeScript does not
  // distribute an object containing a union into a union of objects itself.
  const routedOwner = { ...owner, node: routedNode } as RoutedChatNodeOwner
  // TurnProcessNodeView shows nothing until the Turn ends, and an empty row takes no spacing.
  const empty = routedNode.kind === 'turn-process' && turnStatus !== 'closed'
  // Messages of earlier exchanges show their actions on hover or focus.
  const earlierInput = (routedNode.kind === 'user' || routedNode.kind === 'steering') && bottom !== true
  const flowKey = groupPart === undefined || groupPart === 'response' ? routedNode.key : JSON.stringify([routedNode.key, groupPart])
  return (
    <div
      ref={wrapperRef}
      className={roundMode && !humanVisible && !finalReplyVisible && !errorVisible && !degradedVisible && routedNode.kind !== 'resident-process'
        ? `${css.flowItem} ${residentCss.roundMember}`
        : residentActive && residentEntry !== undefined && !degradedVisible ? `${css.flowItem} ${residentCss.member}` : css.flowItem}
      data-chat-anchor-key={flowKey}
      data-chat-flow-key={flowKey}
      data-chat-paging-anchor={routedNode.kind !== 'turn-process' || undefined}
      data-chat-node-key={routedNode.key}
      data-chat-group-part={groupPart}
      data-chat-flow-kind={routedNode.kind}
      data-chat-empty={empty || undefined}
      data-chat-steering-batch={routedNode.kind === 'steering' && routedNode.data.batchStart === true ? 'start' : undefined}
      data-actions-reveal={earlierInput ? 'hover' : undefined}
      data-chat-turn={turn}
      data-turn-process-member={processMember || undefined}
      data-turn-process-hidden={processHidden || undefined}
      data-resident-active={residentActive || undefined}
      data-resident-forced={residentActive && residentData?.forced === true ? 'true' : undefined}
      data-resident-hidden={residentHiddenFinal || undefined}
      data-resident-member={residentActive && residentEntry !== undefined ? `${residentData.turn}:${residentEntry.step}` : undefined}
      data-resident-final-step={inFinalStep || undefined}
      data-internal-round={roundMode ? internalRound?.id : undefined}
      data-internal-round-turn={roundMode ? internalRound?.turn : undefined}
      data-internal-round-index={roundMode ? internalRound?.index : undefined}
      data-internal-round-open={roundMode ? (roundOpen ? 'true' : 'false') : undefined}
    >
      {renderSlot('conversation.chat.node', routedOwner, {
        entryKey: routedNode.kind,
        hookContext,
        fallback: (
          <JsonBlock
            label={t('message.unknownSurface', { type: routedNode.kind })}
            payload={routedNode.data}
            truncatedLabel={truncatedLabel}
          />
        ),
      })}
    </div>
  )
})
