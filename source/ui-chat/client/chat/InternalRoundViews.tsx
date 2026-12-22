/** Internal-round blocks: header/event indicators, default-expanded scrollable events, stats footer. */
import { memo, useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import {
  IconChevronDownOutlineRegular, IconChevronUpOutlineRegular, IconContextInjectionOutlineRegular,
  IconSparkleRegular, IconThinkOutlineRegular,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { ChatFlowSlotProps } from '../contract/slots.ts'
import { residentOuterOpen, residentRoundOpen } from '../stores.ts'
import {
  residentOuterEligible, residentOuterFoldable, residentOuterKey, residentPresentationActive,
} from '../resident/resident-turn.ts'
import type { InternalRoundData } from './internal-rounds.ts'
import { useProcessScroll } from './use-process-scroll.ts'
import { isSystemTriggerKind, sourceLabel, triggerSummaryText } from './ResidentViews.tsx'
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

/** Source/trigger column: single-line ellipsis at rest; overflow-only marquee on hover/focus. */
function RoundSource({ round, t, triggerSummary, systemTrigger }: {
  readonly round: InternalRoundData
  readonly t: ChatFlowSlotProps['t']
  readonly triggerSummary: string
  readonly systemTrigger: boolean
}) {
  const text = `${sourceLabel(t, round.triggerKind)}${triggerSummary !== '' ? `[${triggerSummary}]` : ''}`
  const outerRef = useRef<HTMLSpanElement | null>(null)
  const innerRef = useRef<HTMLSpanElement | null>(null)
  const [distance, setDistance] = useState(0)
  useLayoutEffect(() => {
    const outer = outerRef.current
    const inner = innerRef.current
    if (outer === null || inner === null) return
    const measure = (): void => {
      const next = Math.max(0, Math.ceil(inner.scrollWidth - outer.clientWidth))
      setDistance(prev => prev === next ? prev : next)
    }
    measure()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    observer?.observe(outer)
    observer?.observe(inner)
    window.addEventListener('resize', measure)
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure) }
  }, [text])
  const overflow = distance > 1
  const duration = Math.max(1.2, Math.min(9, distance / 38))
  const style = {
    '--resident-marquee-distance': `-${distance}px`,
    '--resident-marquee-duration': `${duration.toFixed(2)}s`,
  } as CSSProperties
  return (
    <span
      ref={outerRef}
      className={css.roundSource}
      data-internal-round-source={round.triggerKind}
      data-internal-round-source-label
      data-internal-round-trigger="true"
      data-internal-round-trigger-text={triggerSummary || undefined}
      data-marquee-overflow={overflow ? 'true' : 'false'}
      data-marquee-distance={distance}
      style={style}
    >
      {systemTrigger && (
        <span className={css.triggerIcon} data-internal-round-system-icon="true" aria-hidden="true"><IconContextInjectionOutlineRegular size={12} /></span>
      )}
      <span ref={innerRef} className={css.roundTriggerText} data-resident-marquee-text="true">{text}</span>
    </span>
  )
}

function RoundHeaderTokens({ round, t, triggerSummary, systemTrigger, durationMs }: {
  readonly round: InternalRoundData
  readonly t: ChatFlowSlotProps['t']
  readonly triggerSummary: string
  readonly systemTrigger: boolean
  readonly durationMs: number
}) {
  return (
    <>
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
              <span key={count} className={css.rollValue} data-round-event-roll="true">{t(`resident.stats.${key}`, { count })}</span>{' '}
            </span>
          )
        })}
      </span>
      <RoundSource round={round} t={t} triggerSummary={triggerSummary} systemTrigger={systemTrigger} />
      {round.triggerTime > 0 && <span className={css.roundTime} data-internal-round-time="true">{formatClock(round.triggerTime)}</span>}
      <span className={css.roundStatus} data-status={round.phase} data-internal-round-status-token="true">{t(phaseKey(round.phase))}</span>
      <span className={css.roundDuration} data-internal-round-duration={durationMs}>{roundDurationText(durationMs)}</span>
    </>
  )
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
  // v0.0.5+ (t95): completed rounds default collapsed; the currently
  // executing round is auto-expanded while running and auto-collapses once it
  // ends (next running round auto-expands). v0.1.1 (t149): a round waiting on
  // a running tool/job/park is still in progress, so `waiting` stays expanded
  // too — running→waiting must never auto-collapse (and leave a blank gap);
  // waiting→running stays open, and only the final completed/interrupted phase
  // collapses by default. A manual toggle is stored and respected; outer
  // collapse still hides everything.
  const roundDefaultOpen = round.phase === 'running' || round.phase === 'waiting'
  const roundOpen = useStore(state => active && data !== undefined
    ? residentRoundOpen(state, data.turn, round.index, roundDefaultOpen) : roundDefaultOpen)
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
  const triggerSummary = triggerSummaryText(t, round.triggerKind, round.triggerSummary)
  const systemTrigger = isSystemTriggerKind(round.triggerKind)
  const activityIcon = round.thoughtCount > 0
    ? <IconThinkOutlineRegular />
    : round.toolCallCount > 0 ? <IconSparkleRegular size={14} /> : <IconContextInjectionOutlineRegular size={14} />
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
        {hasProcess ? (
          <button
            type="button"
            className={css.roundToggle}
            aria-expanded={roundOpen}
            data-turn-trigger=""
            onClick={(event) => { event.currentTarget.focus(); toggleRound() }}
          >
            <span className={css.roundLeading} aria-hidden="true">
              <span className={css.roundActivityIcon} data-internal-round-activity-icon="true">{activityIcon}</span>
              <span className={css.roundChevron} data-internal-round-chevron="true">
                {roundOpen ? <IconChevronUpOutlineRegular /> : <IconChevronDownOutlineRegular />}
              </span>
            </span>
            <RoundHeaderTokens round={round} t={t} triggerSummary={triggerSummary} systemTrigger={systemTrigger} durationMs={durationMs} />
          </button>
        ) : (
          <div className={css.roundStatic} data-internal-round-static="true">
            <span className={css.roundLeading} aria-hidden="true">
              <span className={css.roundActivityIcon} data-internal-round-activity-icon="true">{activityIcon}</span>
            </span>
            <RoundHeaderTokens round={round} t={t} triggerSummary={triggerSummary} systemTrigger={systemTrigger} durationMs={durationMs} />
          </div>
        )}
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
