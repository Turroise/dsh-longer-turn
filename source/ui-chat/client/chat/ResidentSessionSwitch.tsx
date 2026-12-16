/** Session-scoped on/off switch for the longer-turn presentation (composer dock, right aligned). */
import { useSyncExternalStore, useState } from 'react'
import css from './ResidentSessionSwitch.module.css'

export interface ResidentSessionSwitchInjected {
  readonly residentSwitch: {
    readonly enabled: { getSnapshot(): boolean; subscribe(listener: () => void): () => void }
    setEnabled(enabled: boolean): Promise<void>
  }
}

export function ResidentSessionSwitch({ residentSwitch, t }: any) {
  const enabled = useSyncExternalStore(residentSwitch.enabled.subscribe, residentSwitch.enabled.getSnapshot) as boolean
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const toggle = async (): Promise<void> => {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await residentSwitch.setEnabled(!enabled)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setPending(false)
    }
  }
  const label = t('resident.switch.label')
  return (
    <div className={css.row} data-resident-switch-row="true">
      <button
        type="button"
        role="switch"
        className={css.switch}
        aria-checked={enabled}
        aria-label={label}
        title={t('resident.switch.hint')}
        data-resident-session-switch="true"
        data-resident-session-enabled={enabled ? 'true' : 'false'}
        disabled={pending}
        onClick={() => { void toggle() }}
      >
        <span className={css.label} data-resident-switch-label>{label}</span>
        <span className={css.track} data-on={enabled ? 'true' : 'false'} aria-hidden="true">
          <span className={css.knob} />
        </span>
      </button>
      {error !== null && <span className={css.error} role="status" data-resident-switch-error>{error}</span>}
    </div>
  )
}
