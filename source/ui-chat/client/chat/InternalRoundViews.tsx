/** Internal-round blocks: header/event indicators, default-expanded scrollable events, stats footer. */
import { memo, useCallback, useRef, type ReactNode } from 'react'
import { IconChevronDownOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { ChatFlowSlotProps } from '../contract/slots.ts'
import { residentOuterOpen, residentRoundOpen } from '../stores.ts'
import {
  residentOuterEligible, residentOuterFoldable, residentOuterKey, residentPresentationActive,
} from '../resident/resident-turn.ts'
import type { InternalRoundData } from './internal-rounds.ts'
import { useProcessScroll } from './use-process-scroll.ts'
import { sourceLabel, triggerSummaryText } from './ResidentViews.tsx'
import css from './Resident.module.css'

function roundDurationText(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return minutes > 0 ? `${minutes}m ${String(seconds).padStart(2, '0')}s` : `${seconds}s`
}

function formatClock(time: number): string {
  if (!Number.isFinite(time) || time <= 0) return ''
  const date = new Date(time)
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function phaseKey(phase: InternalRoundData['phase']): string {
  return `resident.round.status.${phase}`
}

const EVENT_KEYS = ['thinking', 'tool', 'record'] as const

function roundEventCount(round: InternalRoundData, key: typeof EVENT_KEYS[number]): number {
  if (key === 'thinking') return round.thoughtCount
  if (key === 'tool') return round.toolCallCount
  return round.recordCount
}

export interface ResidentRoundBlockProps {
  readonly round: InternalRoundData
  readonly anchorKey: string
  readonly processRows: ReactNode
  readonly outputRows: ReactNode
  readonly useChatNodeProcess: ChatFlowSlotProps['useChatNodeProcess']
  readonly usePresentation: ChatFlowSlotProps['usePresentation']
  readonly useStore: ChatFlowSlotProps['useStore']
  readonly actions: ChatFlowSlotProps['actions']
  readonly useGroupAction: ChatFlowSlotProps['useGroupAction']
  readonly t: ChatFlowSlotProps['t']
}

/**
 * One internal round as a single animated block: the header (title, per-round
 * event indicators, then trigger instruction), a bounded scroll box holding
 * every event row (default expanded, no aggregate summary row), the round's
 * visible output rows outside the box, and the per-round stats footer.
 * Outer collapse hides the whole block through one row-level transition.
 */
export const ResidentRoundBlock = memo(function ResidentRoundBlock({
  round, anchorKey, processRows, outputRows, useChatNodeProcess, usePresentation, useStore, actions, useGroupAction, t,
}: ResidentRoundBlockProps) {
  const presentation = useChatNodeProcess(anchorKey)
  const residentMode = usePresentation(policy => policy.residentProcess)
  const data = presentation?.resident
  const active = data !== undefined && data.hasProcess && residentPresentationActive(data, residentMode)
  const eligible = data !== undefined && residentOuterEligible(data)
  const foldable = data !== undefined && residentOuterFoldable(data)
  const outerKey = data !== undefined ? residentOuterKey(data, eligible) : 0
  const defaultOpen = !eligible
  const storedOpen = useStore(state => active && data !== undefined && outerKey !== 0
    ? residentOuterOpen(state, data.turn, outerKey, defaultOpen) : defaultOpen)
  const open = outerKey === 0 ? true : storedOpen
  const collapsed = active && foldable && !open
  // v0.0.5: when the long turn is expanded, each round's thinking/tool event
  // list starts collapsed; the round's visible output report stays visible.
  const roundOpen = useStore(state => active && data !== undefined
    ? residentRoundOpen(state, data.turn, round.index, false) : false)
  const roundCollapsed = active && !roundOpen

  const revealOuter = useCallback(() => {
    if (data === undefined) return
    if (outerKey !== 0) actions.setResidentOuterOpen(data.turn, outerKey, true)
  }, [actions, data, outerKey])
  const revealRound = useCallback(() => {
    if (data === undefined) return
    if (outerKey !== 0) actions.setResidentOuterOpen(data.turn, outerKey, true)
    if (roundCollapsed) actions.setResidentRoundOpen(data.turn, round.index, true)
  }, [actions, data, outerKey, roundCollapsed, round.index])
  const blockRef = useGroupAction(collapsed, revealOuter)
  const processRef = useGroupAction(roundCollapsed, revealRound)
  const bodyRef = useRef<HTMLDivElement | null>(null)
  const contentRef = useRef<HTMLDivElement | null>(null)
  const { edges, events } = useProcessScroll(bodyRef, contentRef, !roundCollapsed, true)

  if (!active || data === undefined) return null
  const toggleRound = (): void => { actions.setResidentRoundOpen(data.turn, round.index, !roundOpen) }
  const steps = round.steps.join(',')
  const hasProcess = Array.isArray(processRows) ? processRows.length > 0 : processRows !== undefined && processRows !== null && processRows !== false
  const roundTimes = (data.entries ?? [])
    .filter(entry => round.steps.includes(entry.step))
    .map(entry => entry.time)
    .filter(time => Number.isFinite(time) && time > 0)
  const roundEndedTime = roundTimes.length > 0 ? Math.max(...roundTimes) : round.triggerTime
  const durationMs = Math.max(0, roundEndedTime - round.triggerTime)
  const scrollClass = [css.roundScrollBody,
    edges.canScrollUp ? css.roundFadeTop : '',
    edges.canScrollDown ? css.roundFadeBottom : ''].join(' ').trim()
  return (
    <div
      ref={blockRef}
      className={css.roundBlock}
      data-resident-motion=""
      data-resident-forced={data.forced === true ? 'true' : undefined}
      data-resident-round-block={round.id}
      data-internal-round-block={round.id}
      data-internal-round-turn={round.turn}
      data-internal-round-index={round.index}
      data-internal-round-status={round.phase}
      data-internal-round-open={roundOpen ? 'true' : 'false'}
    >
      <div
        className={css.roundHeader}
        data-internal-round-header="true"
        data-internal-round={round.id}
        data-internal-round-turn={round.turn}
        data-internal-round-index={round.index}
        data-internal-round-steps={steps}
        data-internal-round-source={round.triggerKind}
        data-internal-round-status={round.phase}
        data-internal-round-open={roundOpen ? 'true' : 'false'}
        data-chat-anchor-key={`round:${round.turn}:${round.index}:header`}
        data-chat-flow-kind="internal-round-header"
        data-chat-turn={round.turn}
      >
        <button
          type="button"
          className={css.roundToggle}
          aria-expanded={roundOpen}
          data-turn-trigger=""
          onClick={(event) => { event.currentTarget.focus(); toggleRound() }}
        >
          <span className={css.roundChevron} aria-hidden="true"><IconChevronDownOutlineRegular size={12} /></span>
          <span className={css.roundTitle} data-internal-round-title>{t('resident.round.title', { index: round.index })}</span>
          <span className={css.roundEventsIndicators} data-internal-round-event-indicators="true">
            {EVENT_KEYS.map((key) => {
              const count = roundEventCount(round, key)
              if (count <= 0) return null
              return (
                <span
                  key={key}
                  className={css.roundEventIndicator}
                  data-round-event-indicator={key}
                  data-round-event-count={count}
                >
                  {t(`resident.stats.${key}`, { count })}
                </span>
              )
            })}
          </span>
          <span className={css.roundSource} data-internal-round-source-label data-internal-round-trigger="true" data-internal-round-trigger-text={triggerSummaryText(t, round.triggerKind, round.triggerSummary) || undefined}>
            {(() => {
              const summaryText = triggerSummaryText(t, round.triggerKind, round.triggerSummary)
              return <>{sourceLabel(t, round.triggerKind)}{summaryText !== '' ? `[${summaryText}]` : ''}</>
            })()}
          </span>
          {round.triggerTime > 0 && <span className={css.roundTime} data-internal-round-time="true">{formatClock(round.triggerTime)}</span>}
          <span className={css.roundStatus} data-status={round.phase} data-internal-round-status-token="true">{t(phaseKey(round.phase))}</span>
          <span className={css.roundDuration} data-internal-round-duration={durationMs}>{roundDurationText(durationMs)}</span>
        </button>
      </div>
      {hasProcess && (
        <div
          ref={processRef}
          className={css.roundEventsFrame}
          data-resident-round-events-frame={round.id}
          data-internal-round-events={round.id}
        >
          <div
            ref={bodyRef}
            className={scrollClass}
            data-resident-scroll="round"
            data-resident-round-scroll="true"
            data-resident-round-events="true"
            data-scroll-up={edges.canScrollUp || undefined}
            data-scroll-down={edges.canScrollDown || undefined}
            {...events}
          >
            <div ref={contentRef} className={css.roundScrollContent} data-resident-round-events-content="true">
              {processRows}
            </div>
          </div>
        </div>
      )}
      {outputRows}
    </div>
  )
})
