/** General Settings row for work-details presentation. */

import { useCallback } from 'react'
import type { SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import { TRANSCRIPT_VIEW_MODES, RESIDENT_PROCESS_MODES, type ResidentProcessMode, type TranscriptViewMode } from '../../chat-settings.ts'
import type { ChatKey } from '../locale.ts'
import { COLLAPSE_TIMINGS, FOLDED_REPLIES, type CollapseTiming, type FoldedReplies } from '../presentation-policy.ts'
import { PreferenceRow } from './PreferenceRow.tsx'

/** Registration-side work-details preference face. */
export interface TranscriptViewRowInjected {
  hooks: {
    /** Persisted work-details preference bound as useTranscriptView. */
    transcriptView: SnapshotStore<TranscriptViewMode>
    /** Persisted collapse timing bound as useCollapseTiming. */
    collapseTiming: SnapshotStore<CollapseTiming>
    /** Persisted folded-reply choice bound as useFoldedReplies. */
    foldedReplies: SnapshotStore<FoldedReplies>
    /** Persisted resident two-level process scope bound as useResidentProcess. */
    residentProcess: SnapshotStore<ResidentProcessMode>
  }
  /** Change the work-details presentation. */
  setTranscriptView: (mode: TranscriptViewMode) => void
  /** Persist collapse timing independently of the work-details mode. */
  setCollapseTiming: (timing: CollapseTiming) => void
  /** Persist which Assistant replies stay visible in a folded Turn. */
  setFoldedReplies: (replies: FoldedReplies) => void
  /** Persist the two-level resident process scope. */
  setResidentProcess: (mode: ResidentProcessMode) => void
}

/** Full Settings-row props. */
export type TranscriptViewRowProps =
  PropsRuntime<'settings.general.group.display.item'>
  & PropsLocale<'chat'>
  & InjectFace<TranscriptViewRowInjected>

const LABELS = {
  compact: 'settings.transcript.compact',
  standard: 'settings.transcript.standard',
  detailed: 'settings.transcript.detailed',
  verbose: 'settings.transcript.verbose',
} as const satisfies Record<TranscriptViewMode, ChatKey>

const COLLAPSE_LABELS = {
  completion: 'settings.collapse.completion',
  'next-input': 'settings.collapse.nextInput',
} as const satisfies Record<CollapseTiming, ChatKey>

const FOLDED_REPLY_LABELS = {
  all: 'settings.foldedReplies.all',
  final: 'settings.foldedReplies.final',
} as const satisfies Record<FoldedReplies, ChatKey>

const RESIDENT_LABELS = {
  resident: 'settings.residentProcess.resident',
  extended: 'settings.residentProcess.extended',
} as const satisfies Record<ResidentProcessMode, ChatKey>

/**
 * Render the independent, Host-backed work-details, collapse-timing, and folded-reply selectors.
 * Verbose never folds a Turn, so it omits the folded-reply selector.
 * @param props - composed Settings slot props.
 * @returns the preference row.
 */
export function TranscriptViewRow({
  useTranscriptView, setTranscriptView, useCollapseTiming, setCollapseTiming, useFoldedReplies, setFoldedReplies,
  useResidentProcess, setResidentProcess, t,
}: TranscriptViewRowProps) {
  const mode = useTranscriptView(value => value)
  const timing = useCollapseTiming(value => value)
  const replies = useFoldedReplies(value => value)
  const residentProcess = useResidentProcess(value => value)
  const selectResident = useCallback((value: string) => { setResidentProcess(value as ResidentProcessMode) }, [setResidentProcess])
  const selectMode = useCallback((value: string) => { setTranscriptView(value as TranscriptViewMode) },
    [setTranscriptView])
  const selectTiming = useCallback((value: string) => { setCollapseTiming(value as CollapseTiming) },
    [setCollapseTiming])
  const selectReplies = useCallback((value: string) => { setFoldedReplies(value as FoldedReplies) },
    [setFoldedReplies])
  return (
    <>
      <PreferenceRow
        title={t('settings.transcript.title')}
        description={t('settings.transcript.description')}
        value={mode}
        selectedLabel={t(LABELS[mode])}
        options={TRANSCRIPT_VIEW_MODES.map(id => ({ id, label: t(LABELS[id]) }))}
        onSelect={selectMode}
      />
      <PreferenceRow
        title={t('settings.collapse.title')}
        description={t('settings.collapse.description')}
        value={timing}
        selectedLabel={t(COLLAPSE_LABELS[timing])}
        options={COLLAPSE_TIMINGS.map(id => ({ id, label: t(COLLAPSE_LABELS[id]) }))}
        onSelect={selectTiming}
      />
      {mode !== 'verbose' && (
        <PreferenceRow
          title={t('settings.foldedReplies.title')}
          description={t('settings.foldedReplies.description')}
          value={replies}
          selectedLabel={t(FOLDED_REPLY_LABELS[replies])}
          options={FOLDED_REPLIES.map(id => ({ id, label: t(FOLDED_REPLY_LABELS[id]) }))}
          onSelect={selectReplies}
        />
      )}
      <PreferenceRow
        title={t('settings.residentProcess.title')}
        description={t('settings.residentProcess.description')}
        value={residentProcess}
        selectedLabel={t(RESIDENT_LABELS[residentProcess])}
        options={RESIDENT_PROCESS_MODES.map(id => ({ id, label: t(RESIDENT_LABELS[id]) }))}
        onSelect={selectResident}
      />
    </>
  )
}
