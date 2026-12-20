/** Long-turn plugin settings page: global master switch + subagent decision protocol.
 *  Shared by the Plugins bundle page (plugins.bundle.config keyed dsh-longer-turn)
 *  and the guarded Settings section; writes only these two volatile fields through
 *  the Host configForms namespace `turn-resident` (merge-safe field sets). */
import { useSyncExternalStore, useState } from 'react'
import { Switch } from '@deepseek-ai/dsh-client-ui-primitives/client'
import css from './ResidentSettings.module.css'

const DEFAULTS = { globalLongTurnEnabled: true, subagentDecisionProtocol: false } as const
type ResidentField = keyof typeof DEFAULTS

interface SettingsFeedback {
  readonly kind: 'saved' | 'error'
  readonly conflict?: boolean
}

/** Render the two long-turn settings switches and their save state. */
export function ResidentSettings({ residentSettings, t }: any) {
  const snapshot = useSyncExternalStore(residentSettings.subscribe, residentSettings.getSnapshot) as any
  const [pendingField, setPendingField] = useState<ResidentField | null>(null)
  const [feedback, setFeedback] = useState<SettingsFeedback | null>(null)
  const status = snapshot?.status ?? 'loading'
  const ready = status === 'ready' && snapshot?.value !== null && typeof snapshot?.value === 'object'
  const writable = snapshot?.writable !== false
  const value = ready ? snapshot.value : {}
  // v0.0.8: subagent protocol is opt-in; a missing field means false, while the
  // global master switch stays on unless explicitly disabled.
  const read = (field: ResidentField): boolean => field === 'subagentDecisionProtocol' ? value[field] === true : value[field] !== false
  const startRevision = snapshot?.revision
  const toggle = async (field: ResidentField, next: boolean): Promise<void> => {
    if (pendingField !== null || !ready || !writable) return
    setPendingField(field)
    setFeedback(null)
    let ok = false
    try {
      ok = (await residentSettings.set(field, next)) === true
    } catch {
      ok = false
    }
    const latest = residentSettings.getSnapshot?.() as any
    if (ok) {
      setFeedback({ kind: 'saved' })
    } else {
      const conflict = latest?.revision !== undefined && startRevision !== undefined && latest.revision !== startRevision
      setFeedback({ kind: 'error', conflict })
    }
    setPendingField(null)
  }
  const rows: Array<{ field: ResidentField; label: string; desc: string }> = [
    { field: 'globalLongTurnEnabled', label: t('resident.settings.global.label'), desc: t('resident.settings.global.description') },
    { field: 'subagentDecisionProtocol', label: t('resident.settings.subagent.label'), desc: t('resident.settings.subagent.description') },
  ]
  return (
    <div
      className={css.page}
      data-resident-settings-page="true"
      data-resident-settings-status={status}
      data-resident-settings-writable={writable ? 'true' : 'false'}
      data-resident-settings-feedback={feedback?.kind ?? 'idle'}
      data-resident-settings-conflict={feedback?.kind === 'error' ? (feedback.conflict === true ? 'true' : 'false') : undefined}
    >
      <div className={css.head}>
        <p className={css.title}>{t('resident.settings.title')}</p>
        <p className={css.description}>{t('resident.settings.description')}</p>
      </div>
      {status === 'loading' && <p className={css.note} role="status" data-resident-settings-note="loading">{t('resident.settings.loading')}</p>}
      {status === 'unavailable' && <p className={css.note} role="status" data-resident-settings-note="unavailable">{t('resident.settings.unavailable')}</p>}
      {ready && !writable && <p className={css.note} role="status" data-resident-settings-note="readonly">{t('resident.settings.readonly')}</p>}
      <div className={css.rows}>
        {rows.map(({ field, label, desc }) => {
          const checked = read(field)
          const disabled = !ready || !writable || pendingField !== null
          return (
            <div
              key={field}
              className={css.row}
              data-resident-settings-field={field}
              data-resident-settings-value={checked ? 'true' : 'false'}
              data-resident-settings-pending={pendingField === field ? 'true' : undefined}
            >
              <div className={css.text}>
                <span className={css.label}>{label}</span>
                <p className={css.desc}>{desc}</p>
              </div>
              <span className={css.control} data-resident-settings-switch={field}>
                <Switch
                  checked={checked}
                  onChange={(next) => { void toggle(field, next) }}
                  label={label}
                  title={desc}
                  disabled={disabled}
                />
              </span>
            </div>
          )
        })}
      </div>
      <p className={css.note}>{t('resident.settings.roamingNote')}</p>
      {feedback !== null && (
        <p
          className={feedback.kind === 'error' ? css.error : css.saved}
          role="status"
          data-resident-settings-message={feedback.kind}
        >
          {t(feedback.kind === 'error' ? 'resident.settings.saveError' : 'resident.settings.saved')}
        </p>
      )}
    </div>
  )
}
