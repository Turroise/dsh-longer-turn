/**
 * Shared constants, record names, config schema, and environment helpers
 * for dsh-longer-turn Host core (v0.2.0, DSH 0.4.0-rc.2).
 */
import Schema from '@deepseek-ai/schemastery'

export const PLUGIN_NAME = 'dsh-longer-turn'
export const PLUGIN_VERSION = '0.2.0'
export const DSH_BASELINE_VERSION = '0.4.0-rc.2'

/** Volatile Host settings (entry id `turn-resident`; settings/configForms live values). */
export const Config = Schema.object({
  globalLongTurnEnabled: Schema.boolean().default(true).volatile(),
  subagentDecisionProtocol: Schema.boolean().default(false).volatile(),
  autoFinishWhenUndecided: Schema.boolean().default(false).volatile(),
})

export const RECORD_TURN = 'plugin:turn-resident/turn'
export const RECORD_EVENT = 'plugin:turn-resident/event'
export const RECORD_DEGRADED = 'plugin:turn-resident/degraded'
export const RECORD_SETTING = 'plugin:turn-resident/setting'
export const RECORD_COMMAND = 'plugin:turn-resident/command'
export const RECORD_WAIT = 'plugin:turn-resident/wait'
export const RECORD_STOP = 'plugin:turn-resident/stop'
export const RECORD_CHECKPOINT = 'plugin:turn-resident/checkpoint'
export const RECORD_FINISH = 'plugin:turn-resident/finish'

export const DEFAULT_ENABLED = true
export const MAX_EMPTY_WAKES = 3
export const DEFAULT_WAIT_RECHECK_MS = 30000
export const MAX_FINISH_REMINDERS = 3
export const MAX_FINISH_REJECTIONS = 3
export const DEFAULT_DRAIN_TIMEOUT_MS = 60000
export const MAX_WAIT_TIMEOUT_MS = 7 * 24 * 60 * 60 * 1000

const warnedLegacyEnv = new Set()

function warnLegacyOnce(legacy, primary, warn) {
  if (warnedLegacyEnv.has(legacy)) return
  warnedLegacyEnv.add(legacy)
  if (typeof warn === 'function') {
    warn(`dsh-longer-turn: env ${legacy} is deprecated; use ${primary} instead.`)
  }
}

/**
 * Read a positive finite number env var preferring the LT_* name and falling
 * back to the legacy TR_* name with a one-time deprecation warning.
 */
export function readPositiveEnvNumber(primary, legacy, warn) {
  const pRaw = process.env[primary]
  if (pRaw !== undefined && pRaw !== '') {
    const val = Number(pRaw)
    if (Number.isFinite(val) && val > 0) return val
  }
  const lRaw = process.env[legacy]
  if (lRaw !== undefined && lRaw !== '') {
    const val = Number(lRaw)
    if (Number.isFinite(val) && val > 0) {
      warnLegacyOnce(legacy, primary, warn)
      return val
    }
  }
  return undefined
}

/**
 * Read a non-empty string env var preferring the LT_* name and falling back to
 * the legacy TR_* name with a one-time deprecation warning.
 */
export function readNonEmptyEnvString(primary, legacy, warn) {
  const pRaw = process.env[primary]
  if (typeof pRaw === 'string' && pRaw.length > 0) return pRaw
  const lRaw = process.env[legacy]
  if (typeof lRaw === 'string' && lRaw.length > 0) {
    warnLegacyOnce(legacy, primary, warn)
    return lRaw
  }
  return undefined
}
