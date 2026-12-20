/** Draining notice above the composer: shown while a graceful stop is generating its wrap-up summary. */
import { useSyncExternalStore } from 'react'
import css from './ResidentDrainNotice.module.css'

export function ResidentDrainNotice({ residentDrain, t }: any) {
  const live = useSyncExternalStore(residentDrain.subscribe, residentDrain.getSnapshot) as any
  if (live?.draining !== true) return null
  const notice = t('resident.draining.notice')
  return (
    <div
      className={css.notice}
      role="status"
      aria-live="polite"
      data-resident-draining="true"
      data-resident-drain-reason={typeof live.drainReason === 'string' && live.drainReason !== '' ? live.drainReason : undefined}
      data-resident-drain-requested-at={typeof live.drainRequestedAt === 'number' ? String(live.drainRequestedAt) : undefined}
    >
      <span className={css.dot} aria-hidden="true" />
      <span className={css.text}>{notice}</span>
    </div>
  )
}
