/** Long-turn plugin settings page: three functional component groups whose
 *  header expands/collapses the switchable sub-features we own (global master
 *  switch, auto-finish when undecided, subagent decision protocol) plus
 *  always-on bundled layers (resident kernel, Host core, Timeline guard,
 *  watcher/sentinel, rebuilt Web UI). Shared by the Plugins bundle page
 *  (plugins.bundle.config keyed dsh-longer-turn) and the guarded Settings
 *  section; writes only the three volatile fields through the Host configForms
 *  namespace `turn-resident` (merge-safe field sets). */
import { useSyncExternalStore, useState } from 'react'
import { Switch } from '@deepseek-ai/dsh-client-ui-primitives/client'
import css from './ResidentSettings.module.css'

const DEFAULTS = { globalLongTurnEnabled: true, subagentDecisionProtocol: false, autoFinishWhenUndecided: false } as const
type ResidentField = keyof typeof DEFAULTS

interface SettingsFeedback {
  readonly kind: 'saved' | 'error'
  readonly conflict?: boolean
}

type GroupId = 'core' | 'decision' | 'ui'
interface ComponentGroup {
  readonly id: GroupId
  readonly titleKey: string
  readonly descKey: string
  readonly fields: readonly ResidentField[]
  readonly alwaysOn: readonly string[]
}

const GROUPS: readonly ComponentGroup[] = [
  {
    id: 'core', titleKey: 'resident.settings.group.core', descKey: 'resident.settings.group.coreDesc',
    fields: ['globalLongTurnEnabled'], alwaysOn: ['agentLoop', 'host', 'timeline'],
  },
  {
    id: 'decision', titleKey: 'resident.settings.group.decision', descKey: 'resident.settings.group.decisionDesc',
    fields: ['autoFinishWhenUndecided', 'subagentDecisionProtocol'], alwaysOn: ['watcher'],
  },
  {
    id: 'ui', titleKey: 'resident.settings.group.ui', descKey: 'resident.settings.group.uiDesc',
    fields: [], alwaysOn: ['uiChat'],
  },
]

const FIELD_KEYS: Record<ResidentField, { label: string; desc: string }> = {
  globalLongTurnEnabled: { label: 'resident.settings.global.label', desc: 'resident.settings.global.description' },
  subagentDecisionProtocol: { label: 'resident.settings.subagent.label', desc: 'resident.settings.subagent.description' },
  autoFinishWhenUndecided: { label: 'resident.settings.autoFinish.label', desc: 'resident.settings.autoFinish.description' },
}

const ALWAYS_ON_KEYS: Record<string, { label: string; desc: string }> = {
  agentLoop: { label: 'resident.settings.always.agentLoop.label', desc: 'resident.settings.always.agentLoop.desc' },
  host: { label: 'resident.settings.always.host.label', desc: 'resident.settings.always.host.desc' },
  timeline: { label: 'resident.settings.always.timeline.label', desc: 'resident.settings.always.timeline.desc' },
  watcher: { label: 'resident.settings.always.watcher.label', desc: 'resident.settings.always.watcher.desc' },
  uiChat: { label: 'resident.settings.always.uiChat.label', desc: 'resident.settings.always.uiChat.desc' },
}

/** Render the grouped component cards, their sub-switches and save state. */
export function ResidentSettings({ residentSettings, t }: any) {
  const snapshot = useSyncExternalStore(residentSettings.subscribe, residentSettings.getSnapshot) as any
  const [pendingField, setPendingField] = useState<ResidentField | null>(null)
  const [feedback, setFeedback] = useState<SettingsFeedback | null>(null)
  const [openGroups, setOpenGroups] = useState<Record<GroupId, boolean>>({ core: true, decision: true, ui: true })
  const status = snapshot?.status ?? 'loading'
  const ready = status === 'ready' && snapshot?.value !== null && typeof snapshot?.value === 'object'
  const writable = snapshot?.writable !== false
  const value = ready ? snapshot.value : {}
  // v0.0.8: subagent protocol is opt-in; v0.1.2: auto-finish is opt-in too. A
  // missing field falls back to its own default; only the global master switch
  // defaults on.
  const read = (field: ResidentField): boolean => value[field] !== undefined ? value[field] !== false : DEFAULTS[field]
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
  const toggleGroup = (id: GroupId): void => {
    setOpenGroups(prev => ({ ...prev, [id]: !prev[id] }))
  }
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
      <div className={css.groups}>
        {GROUPS.map(group => {
          const open = openGroups[group.id]
          return (
            <section
              key={group.id}
              className={css.group}
              data-resident-component-group="true"
              data-resident-component-group-id={group.id}
              data-resident-component-group-open={open ? 'true' : 'false'}
            >
              <button
                type="button"
                className={css.groupHead}
                aria-expanded={open}
                aria-controls={`resident-component-group-${group.id}`}
                data-resident-component-group-toggle={group.id}
                onClick={() => toggleGroup(group.id)}
              >
                <span className={css.groupTitles}>
                  <span className={css.groupTitle}>{t(group.titleKey)}</span>
                  <span className={css.groupDesc}>{t(group.descKey)}</span>
                </span>
                <span className={css.groupChevron} aria-hidden="true">{open ? '▾' : '▸'}</span>
              </button>
              {open && (
                <div className={css.groupBody} id={`resident-component-group-${group.id}`}>
                  <div className={css.rows}>
                    {group.fields.map(field => {
                      const checked = read(field)
                      const disabled = !ready || !writable || pendingField !== null
                      const label = t(FIELD_KEYS[field].label)
                      const desc = t(FIELD_KEYS[field].desc)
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
                    {group.alwaysOn.map(key => (
                      <div
                        key={key}
                        className={css.row}
                        data-resident-settings-always-on={key}
                        data-resident-always-on="true"
                      >
                        <div className={css.text}>
                          <span className={css.label}>{t(ALWAYS_ON_KEYS[key].label)}</span>
                          <p className={css.desc}>{t(ALWAYS_ON_KEYS[key].desc)}</p>
                        </div>
                        <span className={css.alwaysOnBadge}>{t('resident.settings.alwaysOnBadge')}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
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
