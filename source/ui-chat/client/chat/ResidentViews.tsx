/** Renderers for the turn-resident outer process control and per-entry headers. */
import { memo, useCallback, useEffect, useState } from 'react'
import { IconChevronDownOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { isResidentDegradedSource, residentTurnDurationMs, residentTurnStatus, type ResidentEntryData } from '../resident/resident-turn.ts'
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
  'turn-resident/wait': 'resident.source.system',
  'turn-resident-wait': 'resident.source.system',
  'turn-resident/wait-timeout': 'resident.source.system',
  'wait-all-gone': 'resident.source.system',
  'wait-sources-gone': 'resident.source.system',
  'waits-gone': 'resident.source.system',
  'holds-gone': 'resident.source.system',
  'wait-timeout': 'resident.source.system',
  'wait-lost': 'resident.source.system',
  'wait-lost-holds': 'resident.source.system',
  'lost-holds': 'resident.source.system',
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

export function isSystemTriggerKind(kind: string): boolean {
  return /^(?:turn-resident\/|turn-resident-)?wait(?:$|[-/])/.test(kind)
    || /^(?:holds|sources?)[-_ ]?gone$/.test(kind)
    || /^(?:wait|wait-timeout|wait-lost|lost-holds|turn-resident-wait|turn-resident\/wait-timeout)\b/.test(kind)
    || kind === 'runtime-context' || kind === 'system'
}

export function sourceLabel(t: any, kind: string): string {
  const key = SOURCE_KEYS[kind]
  if (key !== undefined) return t(key)
  if (isSystemTriggerKind(kind)) return t('resident.source.system')
  return t('resident.source.other')
}

/** Readable trigger summary; synthetic wait wake steps map Host summary/kind to a localized label. */
export function triggerSummaryText(t: any, kind: string, summary?: string): string {
  const raw = summary ?? ''
  const haystack = `${kind} ${raw}`
  if (/all[-_ ]?gone|holds[-_ ]?gone|sources?[-_ ]?(?:gone|ended)|等待源结束/i.test(haystack)) return t('resident.trigger.waitAllGone')
  if (/time[-_ ]?out|等待超时/i.test(haystack)) return t('resident.trigger.waitTimeout')
  if (/(?:lost|missing|drop)(?:[-_ ]?holds?)?\b|丢失/i.test(haystack)) return t('resident.trigger.waitLost')
  return raw
}

const HOLD_SOURCE_KEYS: Record<string, string> = {
  job: 'resident.source.job',
  jobs: 'resident.source.job',
  'tool-jobs': 'resident.source.job',
  subagent: 'resident.source.subagent',
  watcher: 'resident.source.watcher',
  sentinel: 'resident.source.sentinel',
  schedule: 'resident.source.schedule',
  user: 'resident.source.user',
  agent: 'resident.source.agent',
  team: 'resident.source.agent',
  'team-message': 'resident.source.agent',
}

function holdLabel(t: any, hold: string): string {
  const prefix = hold.split(/[:/]/)[0] ?? ''
  const key = HOLD_SOURCE_KEYS[prefix]
  return key === undefined ? hold : `${t(key)}[${hold}]`
}

function reasonLabel(t: any, reason: string): string {
  if (/all[-_ ]?gone|holds[-_ ]?gone|sources?[-_ ]?(?:gone|ended)/i.test(reason)) return t('resident.wait.reason.allGone')
  if (/time[-_ ]?out|deadline|checkpoint/i.test(reason)) return t('resident.wait.reason.timeout')
  if (/lost|missing|drop/i.test(reason)) return t('resident.wait.reason.lost')
  if (/user|await/i.test(reason)) return t('resident.wait.reason.user')
  return reason
}

/** Readable active-wait summary for the outer toggle (holds, awaiting user, checkpoint deadline). */
export function waitDetailText(t: any, holds: readonly string[], awaitUser: boolean, deadline: number | null, reason: string | null): string {
  const parts: string[] = []
  if (holds.length > 0) parts.push(t('resident.wait.holds', { holds: holds.map(hold => holdLabel(t, hold)).join(' · ') }))
  if (awaitUser) parts.push(t('resident.wait.user'))
  if (deadline !== null && Number.isFinite(deadline) && deadline > 0) parts.push(t('resident.wait.deadline', { time: formatClock(deadline) }))
  if (reason !== null && reason !== '') {
    const code = /^(?:auto-owned-holds|auto-hold\b.+|await-user|timeout-checkpoint)$/i.test(reason)
    if (!code) {
      if (parts.length === 0) parts.push(reasonLabel(t, reason))
      else if (/^(?:auto|explicit|await|timeout)/i.test(reason) === false && reason.length <= 80) parts.push(reason)
    }
  }
  return parts.join(' · ')
}

function entryPreview(entry: ResidentEntryData): string {
  if (entry.textPreview !== '') return entry.textPreview
  if (entry.sourceSummary !== undefined) return entry.sourceSummary
  if (entry.toolCallCount > 0) return ''
  return ''
}

function formatDuration(ms: number, t: any): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor(total / 60) % 60
  const seconds = total % 60
  if (hours > 0) return t('resident.duration.hours', { hours, minutes, seconds })
  if (total >= 60) return t('resident.duration.minutes', { minutes, seconds })
  return t('resident.duration.seconds', { seconds })
}

function useLiveNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [active])
  return now
}

const STAT_KEYS = ['rounds', 'thinking', 'output', 'tool', 'record'] as const

/**
 * Outer whole-turn process disclosure; collapsed only after a qualified final report.
 * The runtime node renderer supplies `useGroupAction` from the chat owner. Keep the
 * hook behind one adapter component so this component never selects between
 * different hook implementations across renders (Rules of Hooks).
 */
export const ResidentProcessNodeView = memo(function ResidentProcessNodeView(props: any) {
  if (typeof props.useGroupAction !== 'function') return null
  return <ResidentProcessNodeContent {...props} />
})

function ResidentProcessNodeContent(props: any) {
  const { resident, t, useGroupAction } = props
  const turnData = resident?.turnData
  const live = turnData !== undefined && turnData.turnClosed !== true
  const now = useLiveNow(live)
  const open = resident !== undefined && resident.active === true && turnData?.hasProcess !== false && resident.outerOpen === true
  // The cumulative stats row belongs to the outer collapsible region: it uses
  // the same viewport fold clock as the round blocks (theme-matched 200ms
  // ease-out height), so the whole region above the final answer animates as
  // one and no row is hidden synchronously.
  const revealStats = useCallback(() => {
    if (!open && resident?.setOuterOpen !== undefined) resident.setOuterOpen(true)
  }, [open, resident])
  const statsRef = useGroupAction(!open, revealStats)
  if (resident === undefined || resident.active !== true) return null
  if (turnData?.hasProcess === false) return null
  const roundCount = typeof resident.roundCount === 'number' ? resident.roundCount : 0
  const baseStatus = residentTurnStatus(turnData)
  // v0.0.8 graceful stop: a successful wrap-up ends the DSH turn as completed
  // while Host status reports drainOutcome:'summarized' / stopRequested:true;
  // the outer process row shows Stopped for that outcome (force ends via
  // interrupted/cancelled and already resolves to Stopped).
  const stoppedByDrain = resident.stopRequested === true || resident.drainOutcome === 'summarized'
  const status = stoppedByDrain && baseStatus === 'completed' ? 'stopped' : baseStatus
  const durationMs = residentTurnDurationMs(turnData, live ? now : undefined)
  const durationText = formatDuration(durationMs, t)
  const headerText = t('resident.header.status', { status: t(`resident.status.label.${status}`), duration: durationText })
  const waitHolds: readonly string[] = Array.isArray(resident.boundHolds) && resident.boundHolds.length > 0
    ? resident.boundHolds
    : (Array.isArray(resident.pendingHolds) ? resident.pendingHolds : [])
  const waitDeadline = typeof resident.waitDeadline === 'number' && Number.isFinite(resident.waitDeadline) ? resident.waitDeadline : null
  const waitingActive = live && (status === 'waiting' || resident.waiting === true)
  const waitText = waitingActive
    ? waitDetailText(t, waitHolds, resident.awaitUser === true, waitDeadline, typeof resident.waitReason === 'string' ? resident.waitReason : null)
    : ''
  const waitAttrs = waitingActive ? {
    'data-resident-waiting': 'true',
    'data-resident-wait-mode': typeof resident.waitMode === 'string' && resident.waitMode !== '' ? resident.waitMode : undefined,
    'data-resident-wait-reason': typeof resident.waitReason === 'string' && resident.waitReason !== '' ? resident.waitReason : undefined,
    'data-resident-wait-holds': waitHolds.length > 0 ? waitHolds.join('|') : undefined,
    'data-resident-await-user': resident.awaitUser === true ? 'true' : undefined,
    'data-resident-wait-deadline': waitDeadline !== null ? String(waitDeadline) : undefined,
    'data-recent-wake': typeof resident.recentWake === 'string' && resident.recentWake !== '' ? resident.recentWake : undefined,
    'data-empty-wake-count': resident.emptyWakeCount > 0 ? String(resident.emptyWakeCount) : undefined,
    'data-resident-finish-detach': resident.finishDetach === true ? 'true' : undefined,
  } : {}
  const stats = resident.stats ?? { rounds: roundCount, thinking: 0, output: 0, tool: 0, record: 0 }
  const totalAttrs = {
    'data-resident-total-rounds': stats.rounds,
    'data-resident-total-thinking': stats.thinking,
    'data-resident-total-output': stats.output,
    'data-resident-total-tool': stats.tool,
    'data-resident-total-record': stats.record,
  }
  return (
    <>
      <div
        ref={statsRef}
        className={css.statsRowClip}
        data-resident-stats="true"
        data-resident-stats-scope="turn"
        data-resident-stats-turn={resident.turn}
        data-resident-motion=""
        {...totalAttrs}
      >
        <div className={css.statsRow}>
          <span className={css.statsTitle}>{t('resident.stats.title')}</span>
          {STAT_KEYS.map(key => (
            <span key={key} className={css.statItem} data-resident-stat={key} data-resident-stat-value={stats[key]}>
              <span key={stats[key]} className={css.rollValue} data-resident-stat-roll="true">{t(`resident.stats.${key}`, { count: stats[key] })}</span>
            </span>
          ))}
        </div>
      </div>
      <button
        type="button"
        className={css.process}
        data-resident-process="true"
        data-resident-forced={turnData.forced === true ? 'true' : undefined}
        // dsh-claude-style 0.23.4's generic fold handler (sO) intercepts clicks on
        // any [aria-expanded] control inside the chat flow and defers the real
        // click until its own height animation ends (~200ms) unless the trigger
        // matches [data-turn-process]/[data-turn-trigger]. Mark our outer trigger
        // so the skin lets this control (and its viewport fold clock) handle the
        // toggle; otherwise the stats row and round block animate sequentially.
        data-turn-trigger=""
        data-resident-process-turn={resident.turn}
        data-resident-process-open={open ? 'true' : 'false'}
        data-resident-qualified={resident.qualified ? 'true' : 'false'}
        data-resident-outer-eligible={resident.outerEligible ? 'true' : 'false'}
        data-resident-outer-foldable={resident.outerFoldable ? 'true' : 'false'}
        data-resident-outer-key={resident.reportKey}
        data-resident-round-count={roundCount}
        data-resident-final-step={resident.finalStep ?? undefined}
        data-resident-status={status}
        data-resident-duration-ms={durationMs}
        data-resident-duration-live={live && turnData.startTime > 0 ? 'true' : undefined}
        data-resident-start-time={turnData.startTime > 0 ? turnData.startTime : undefined}
        data-resident-end-time={turnData.endTime ?? undefined}
        {...totalAttrs}
        aria-expanded={resident.outerFoldable ? open : true}
        disabled={!resident.outerFoldable}
        data-resident-pending-holds={resident.pendingHolds?.length ? resident.pendingHolds.join('|') : undefined}
        data-resident-finish-outcome={resident.finishOutcome ?? undefined}
        data-resident-finish-reminders={resident.finishReminderCount > 0 ? String(resident.finishReminderCount) : undefined}
        data-resident-outer-draining={resident.draining === true ? 'true' : undefined}
        data-resident-drain-outcome={resident.drainOutcome ?? undefined}
        data-resident-stop-requested={resident.stopRequested === true ? 'true' : undefined}
        data-resident-drain-reason={resident.drainReason ?? undefined}
        {...waitAttrs}
        title={waitingActive && waitText !== ''
          ? `${headerText} — ${waitText}`
          : (resident.pendingHolds?.length ? `${headerText} — ${resident.pendingHolds.join(' · ')}` : undefined)}
        onClick={(event) => {
          event.currentTarget.focus()
          resident.setOuterOpen(!open)
        }}
      >
        <span className={css.processRow} data-resident-process-row="true">
          <span className={css.processLabel} data-resident-header-label>{headerText}</span>
          {roundCount > 1 && (
            <span className={css.count} data-resident-header-rounds>
              {t('resident.process.rounds', { count: roundCount })}
            </span>
          )}
          <span className={css.chevron} data-resident-process-chevron="true" aria-hidden="true"><IconChevronDownOutlineRegular size={14} /></span>
        </span>
        {waitingActive && waitText !== '' && (
          <span className={css.waitDetail} data-resident-wait-detail="true" data-resident-wait-text={waitText}>
            <span className={css.waitGlyph} data-resident-wait-glyph="true" aria-hidden="true" />
            <span className={css.waitText}>{waitText}</span>
          </span>
        )}
      </button>
    </>
  )
}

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
