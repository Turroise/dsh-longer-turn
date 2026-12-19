/** Session-scoped on/off switch for the longer-turn presentation (composer dock, right aligned). */
import { useSyncExternalStore, useState } from 'react'
import { Switch } from '@deepseek-ai/dsh-client-ui-primitives/client'
import css from './ResidentSessionSwitch.module.css'

export interface ResidentSessionSwitchInjected {
  readonly residentSwitch: {
    readonly enabled: { getSnapshot(): boolean; subscribe(listener: () => void): () => void }
    readonly mainSession?: { getSnapshot(): boolean; subscribe(listener: () => void): () => void }
    readonly globalEnabled?: { getSnapshot(): boolean; subscribe(listener: () => void): () => void }
    setEnabled(enabled: boolean): Promise<void>
  }
}

const TRUE_STORE = { getSnapshot: () => true, subscribe: () => () => {} }

export function ResidentSessionSwitch({ residentSwitch, t }: any) {
  const enabled = useSyncExternalStore(residentSwitch.enabled.subscribe, residentSwitch.enabled.getSnapshot) as boolean
  const mainStore = residentSwitch.mainSession ?? TRUE_STORE
  const globalStore = residentSwitch.globalEnabled ?? TRUE_STORE
  const mainSession = useSyncExternalStore(mainStore.subscribe, mainStore.getSnapshot) as boolean
  const globalState = useSyncExternalStore(globalStore.subscribe, globalStore.getSnapshot) as boolean | { globalLongTurnEnabled?: boolean } | undefined
  const globalEnabled = typeof globalState === 'boolean' ? globalState : globalState?.globalLongTurnEnabled !== false
  const effective = enabled && globalEnabled
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Child/subagent sessions never present active long-turn mode; the Host
  // reports mainSession=false for them (origin subagent / delegation depth /
  // parent chain) and the per-session switch is hidden entirely. Keep this
  // after every hook so mainSession flips never change the hook order.
  if (!mainSession) return null
  const toggle = async (next: boolean): Promise<void> => {
    if (pending || !globalEnabled) return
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
  const globalOff = !globalEnabled
  return (
    <div
      className={css.entry}
      data-resident-switch-row="true"
      data-resident-main-session="true"
      data-resident-global-enabled={globalEnabled ? 'true' : 'false'}
    >
      <span className={css.label} data-resident-switch-label>{label}</span>
      <span
        className={css.control}
        data-resident-session-switch="true"
        data-resident-session-enabled={effective ? 'true' : 'false'}
        data-resident-session-setting={enabled ? 'true' : 'false'}
        data-resident-global-enabled={globalEnabled ? 'true' : 'false'}
        data-resident-switch-disabled-reason={globalOff ? 'global-off' : pending ? 'pending' : undefined}
      >
        <Switch
          checked={effective}
          onChange={(next) => { void toggle(next) }}
          label={label}
          title={globalOff ? t('resident.settings.globalOffHint') : t('resident.switch.hint')}
          disabled={pending || globalOff}
        />
      </span>
      {error !== null && <span className={css.error} role="status" data-resident-switch-error>{error}</span>}
    </div>
  )
}
