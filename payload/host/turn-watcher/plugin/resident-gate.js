/**
 * Watcher/sentinel delivery gate for Host session modes.
 *
 * v0.0.4: an enabled session runs in `auto` mode (automatic long-turn) or
 * `resident` mode (explicit manual enable); both accept `deliverEvent`. `off`
 * remains fail-open and must not create sentinel batches. Unknown/missing
 * statuses and status-probe errors are treated as non-resident.
 */
export function isResidentMode(mode) {
  return mode === 'resident' || mode === 'auto'
}

export function isResidentStatus(status) {
  return isResidentMode(status?.mode)
}

/**
 * Build the isResident callback passed to SentinelCompat from a status reader.
 * @param {(sessionId: string) => { mode?: unknown } | undefined} statusOf
 * @returns {(sessionId: string) => boolean}
 */
export function residentGate(statusOf) {
  return (sessionId) => {
    try {
      return isResidentStatus(statusOf(sessionId))
    } catch {
      return false
    }
  }
}
