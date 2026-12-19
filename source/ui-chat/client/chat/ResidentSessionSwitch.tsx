/** Session-scoped on/off switch for the longer-turn presentation (composer dock, right aligned). */
import { useSyncExternalStore, useState } from 'react'
import { Switch } from '@deepseek-ai/dsh-client-ui-primitives/client'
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
  const toggle = async (next: boolean): Promise<void> => {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await residentSwitch.setEnabled(next)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setPending(false)
    }
  }
  const label = t('resident.switch.label')
  return (
    <div className={css.entry} data-resident-switch-row="true">
      <span className={css.label} data-resident-switch-label>{label}</span>
      <span
        className={css.control}
        data-resident-session-switch="true"
        data-resident-session-enabled={enabled ? 'true' : 'false'}
      >
        <Switch
          checked={enabled}
          onChange={(next) => { void toggle(next) }}
          label={label}
          title={t('resident.switch.hint')}
          disabled={pending}
        />
      </span>
      {error !== null && <span className={css.error} role="status" data-resident-switch-error>{error}</span>}
    </div>
  )
}
