/** Renderers for internal-round headers and ended-round summaries. */
import { memo, useCallback } from 'react'
import { IconChevronDownOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { ChatFlowSlotProps } from '../contract/slots.ts'
import { residentOuterOpen, residentRoundOpen } from '../stores.ts'
import {
  residentOuterEligible, residentOuterFoldable, residentOuterKey, residentPresentationActive, useResidentSessionGate,
} from '../resident/resident-turn.ts'
import type { InternalRoundData } from './internal-rounds.ts'
import { sourceLabel } from './ResidentViews.tsx'
import css from './Resident.module.css'

export interface InternalRoundRowProps {
  readonly role: 'header' | 'footer'
  readonly round: InternalRoundData
  readonly anchorKey: string
  readonly useChatNodeProcess: ChatFlowSlotProps['useChatNodeProcess']
  readonly usePresentation: ChatFlowSlotProps['usePresentation']
  readonly useStore: ChatFlowSlotProps['useStore']
  readonly actions: ChatFlowSlotProps['actions']
  readonly useGroupAction: ChatFlowSlotProps['useGroupAction']
  readonly t: ChatFlowSlotProps['t']
}

function formatClock(time: number): string {
  if (!Number.isFinite(time) || time <= 0) return ''
  const date = new Date(time)
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function countParts(round: InternalRoundData, t: ChatFlowSlotProps['t']): string[] {
  const parts: string[] = []
  if (round.thoughtCount > 0) {
    parts.push(round.thoughtCount === 1
      ? t('resident.round.thoughtOne')
      : t('resident.round.thoughts', { count: round.thoughtCount }))
  }
  if (round.toolCallCount > 0) {
    parts.push(round.toolCallCount === 1
      ? t('resident.round.commandOne')
      : t('resident.round.commands', { count: round.toolCallCount }))
  }
  return parts
}

function phaseKey(phase: InternalRoundData['phase']): string {
  return `resident.round.status.${phase}`
}

/**
 * One internal round's header or ended-round summary row. The header toggles
 * the round's own disclosure; both rows follow the turn's outer visibility
 * and reveal the outer fold (and round) on browser-find (beforematch).
 */
export const InternalRoundRow = memo(function InternalRoundRow({
  role, round, anchorKey, useChatNodeProcess, usePresentation, useStore, actions, useGroupAction, t,
}: InternalRoundRowProps) {
  useResidentSessionGate()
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
  const roundOpen = useStore(state => active && data !== undefined
    ? residentRoundOpen(state, data.turn, round.index, true) : true)
  const roundCollapsed = active && !roundOpen
  const reveal = useCallback(() => {
    if (data === undefined) return
    if (outerKey !== 0) actions.setResidentOuterOpen(data.turn, outerKey, true)
    if (roundCollapsed) actions.setResidentRoundOpen(data.turn, round.index, true)
  }, [actions, data, outerKey, roundCollapsed, round.index])
  // Round collapse folds only process rows; the stats footer stays visible.
  const hidden = collapsed
  const ref = useGroupAction(hidden, reveal)
  if (!active || data === undefined || (role === 'footer' && !round.ended)) return null
  const parts = countParts(round, t)
  const steps = round.steps.join(',')
  if (role === 'header') {
    const toggleRound = (): void => { actions.setResidentRoundOpen(data.turn, round.index, !roundOpen) }
    return (
      <div
        ref={ref}
        className={css.roundHeader}
        data-internal-round-header="true"
        data-internal-round={round.id}
        data-internal-round-turn={round.turn}
        data-internal-round-index={round.index}
        data-internal-round-steps={steps}
        data-internal-round-source={round.triggerKind}
        data-internal-round-status={round.phase}
        data-internal-round-open={roundOpen ? 'true' : 'false'}
        data-internal-round-last-text={round.lastText ?? ''}
        data-chat-anchor-key={`round:${round.turn}:${round.index}:header`}
        data-chat-flow-kind="internal-round-header"
        data-chat-turn={round.turn}
      >
        <button
          type="button"
          className={css.roundToggle}
          aria-expanded={roundOpen}
          onClick={(event) => { event.currentTarget.focus(); toggleRound() }}
        >
          <span className={css.roundChevron} aria-hidden="true"><IconChevronDownOutlineRegular size={12} /></span>
          <span className={css.roundTitle} data-internal-round-title>{t('resident.round.title', { index: round.index })}</span>
          <span className={css.roundSource} data-internal-round-source-label>{sourceLabel(t, round.triggerKind)}</span>
          {round.triggerSummary !== undefined && round.triggerSummary !== '' && (
            <span className={css.roundDetail}>{round.triggerSummary}</span>
          )}
          {round.lastText !== undefined && round.lastText !== '' && (
            <span className={css.roundLastText} data-internal-round-last-text>{round.lastText}</span>
          )}
          <span className={css.roundMeta}>
            {parts.length > 0 ? parts.join(t('message.stepProcess.comma')) : t('resident.round.noWork')}
          </span>
          {round.triggerTime > 0 && <span className={css.roundTime}>{formatClock(round.triggerTime)}</span>}
          <span className={css.roundStatus} data-status={round.phase}>{t(phaseKey(round.phase))}</span>
        </button>
      </div>
    )
  }
  return (
    <div
      ref={ref}
      className={css.roundFooter}
      data-internal-round-footer="true"
      data-internal-round={round.id}
      data-internal-round-turn={round.turn}
      data-internal-round-index={round.index}
      data-internal-round-steps={steps}
      data-internal-round-status={round.phase}
      data-internal-round-open={roundOpen ? 'true' : 'false'}
      data-round-thinking={round.thoughtCount}
      data-round-output={round.outputCount}
      data-round-tool={round.toolCallCount}
      data-round-record={round.recordCount}
      data-chat-anchor-key={`round:${round.turn}:${round.index}:footer`}
      data-chat-flow-kind="internal-round-footer"
      data-chat-turn={round.turn}
    >
      <span className={css.roundFooterTitle}>{t('resident.round.footer', { index: round.index })}</span>
      <span className={css.roundFooterStats} data-resident-round-stats="true">
        {(['thinking', 'output', 'tool', 'record'] as const).map(key => {
          const count = key === 'thinking' ? round.thoughtCount : key === 'output' ? round.outputCount : key === 'tool' ? round.toolCallCount : round.recordCount
          return (
            <span key={key} className={css.roundFooterMeta} data-resident-round-stat={key} data-resident-round-stat-value={count}>
              {t(`resident.stats.${key}`, { count })}
            </span>
          )
        })}
      </span>
      {round.lastText !== undefined && round.lastText !== '' && (
        <span className={css.roundFooterText} data-internal-round-footer-text>{round.lastText}</span>
      )}
      <span className={css.roundFooterNote} data-status={round.phase}>
        {round.phase === 'waiting'
          ? t('resident.round.waitingNote')
          : round.phase === 'interrupted'
            ? t('resident.round.interruptedNote')
            : t('resident.round.doneNote')}
      </span>
    </div>
  )
})
