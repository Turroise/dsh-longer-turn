/** Renderers for the turn-resident outer process control and per-entry headers. */
import { memo } from 'react'
import { IconChevronDownOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { isResidentDegradedSource, type ResidentEntryData } from '../resident/resident-turn.ts'
import css from './Resident.module.css'

const SOURCE_KEYS: Record<string, string> = {
  user: 'resident.source.user',
  'runtime-context': 'resident.source.system',
  'subagent-settled': 'resident.source.subagent',
  'agent-message': 'resident.source.agent',
  'team-message': 'resident.source.agent',
  'tool-jobs': 'resident.source.job',
  watcher: 'resident.source.watcher',
  'turn-resident-watcher': 'resident.source.watcher',
  sentinel: 'resident.source.sentinel',
  schedule: 'resident.source.schedule',
  webhook: 'resident.source.watcher',
  'cordis-host-runner': 'resident.source.other',
  goal: 'resident.source.other',
  'turn-resident-final-report': 'resident.source.finalReport',
  'turn-resident-report-revision': 'resident.source.revision',
  'turn-resident-degraded': 'resident.source.degraded',
  unknown: 'resident.round.source.unknown',
}

const STATUS_KEYS: Record<string, string> = {
  running: 'resident.status.running',
  settled: 'resident.status.settled',
  interrupted: 'resident.status.interrupted',
}

function formatClock(time: number): string {
  if (!Number.isFinite(time) || time <= 0) return ''
  const date = new Date(time)
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

export function sourceLabel(t: any, kind: string): string {
  const key = SOURCE_KEYS[kind]
  return key === undefined ? t('resident.source.other') : t(key)
}

function entryPreview(entry: ResidentEntryData): string {
  if (entry.textPreview !== '') return entry.textPreview
  if (entry.sourceSummary !== undefined) return entry.sourceSummary
  if (entry.toolCallCount > 0) return ''
  return ''
}

/** Outer whole-turn process disclosure; collapsed only after a qualified final report. */
export const ResidentProcessNodeView = memo(function ResidentProcessNodeView(props: any) {
  const { node, resident, t } = props
  if (resident === undefined || resident.active !== true) return null
  if (resident.turnData?.hasProcess === false) return null
  const open = resident.outerOpen
  const roundCount = typeof resident.roundCount === 'number' ? resident.roundCount : 0
  const label = resident.outerCollapsed
    ? t('resident.process.collapsed')
    : t('resident.process.expanded')
  return (
    <button
      type="button"
      className={css.process}
      data-resident-process="true"
      data-resident-process-turn={resident.turn}
      data-resident-process-open={open ? 'true' : 'false'}
      data-resident-qualified={resident.qualified ? 'true' : 'false'}
      data-resident-outer-eligible={resident.outerEligible ? 'true' : 'false'}
      data-resident-outer-foldable={resident.outerFoldable ? 'true' : 'false'}
      data-resident-outer-key={resident.reportKey}
      data-resident-round-count={roundCount}
      data-resident-final-step={resident.finalStep ?? undefined}
      aria-expanded={resident.outerFoldable ? open : true}
      disabled={!resident.outerFoldable}
      onClick={(event) => {
        event.currentTarget.focus()
        resident.setOuterOpen(!open)
      }}
    >
      <span className={css.chevron}><IconChevronDownOutlineRegular /></span>
      <span className={css.processLabel}>{label}</span>
      {roundCount > 1 && (
        <span className={css.count} data-resident-round-count-label>
          {t('resident.process.rounds', { count: roundCount })}
        </span>
      )}
    </button>
  )
})

/** One response entry header: source, time, status, preview, and manual disclosure. */
export const ResidentEntryNodeView = memo(function ResidentEntryNodeView(props: any) {
  const { node, resident, t } = props
  if (resident === undefined || resident.active !== true) return null
  const data = node.data as { turn: number; step: number }
  const entry = resident.entries.find((candidate: ResidentEntryData) => candidate.step === data.step)
  if (entry === undefined || entry.isFinalReport) return null
  const foldable = entry.settled
  const open = foldable ? resident.entries.length > 0 && !entryCollapsed(entry, resident, props) : true
  const statusKey = STATUS_KEYS[entry.status] ?? 'resident.status.settled'
  const preview = entryPreview(entry)
  return (
    <button
      type="button"
      className={css.entry}
      data-resident-entry="true"
      data-resident-entry-turn={data.turn}
      data-resident-entry-step={data.step}
      data-resident-entry-open={open ? 'true' : 'false'}
      data-resident-entry-status={entry.status}
      data-resident-source={entry.sourceKind}
      aria-expanded={open}
      disabled={!foldable}
      onClick={(event) => {
        event.currentTarget.focus()
        resident.setEntryOpen(data.step, !open)
      }}
    >
      <span className={css.chevron}><IconChevronDownOutlineRegular /></span>
      <span className={css.source}>{sourceLabel(t, entry.sourceKind)}</span>
      {entry.sourceSummary !== undefined && entry.sourceKind === 'unknown' && (
        <span className={css.summary}>{entry.sourceSummary}</span>
      )}
      <span className={css.preview}>{preview}</span>
      <span className={css.time}>{formatClock(entry.time)}</span>
      <span className={css.status} data-status={entry.status}>{t(statusKey)}</span>
    </button>
  )
})

function entryCollapsed(entry: ResidentEntryData, resident: any, props: any): boolean {
  // The seat computes the authoritative open state and passes it through
  // resident.entryOpen(step); keep a safe fallback when absent.
  if (typeof resident.entryOpen === 'function') return !resident.entryOpen(entry.step)
  return false
}


/** Always-visible degraded-resume notice (source.kind = turn-resident-degraded). */
export const ResidentDegradedNotice = memo(function ResidentDegradedNotice({ node, t }: any) {
  const data = node?.data ?? {}
  const content = Array.isArray(data.content) ? data.content : []
  const texts = content
    .filter((block: any) => block && block.type === 'text' && typeof block.text === 'string' && block.text.trim() !== '')
    .map((block: any) => block.text)
  return (
    <section
      className={css.degraded}
      data-resident-degraded-notice="true"
      data-turn-resident-degraded="true"
      role="status"
      aria-live="polite"
    >
      <span className={css.degradedTitle}>{t('resident.source.degraded')}</span>
      <span className={css.degradedBody}>
        {texts.length > 0
          ? texts.map((text: string, index: number) => <span key={index} className={css.degradedText}>{text}</span>)
          : <span className={css.degradedText}>{t('resident.source.degraded')}</span>}
      </span>
    </section>
  )
})

export { isResidentDegradedSource }
