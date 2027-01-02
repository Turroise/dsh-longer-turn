/**
 * Hold-probe and wake-source registry (v0.2.0 metadata-driven contract).
 *
 * External plugins register probes with `{ alwaysOwned?: boolean, autoParkOnly?: boolean }`
 * and external wake source kinds via `registerWakeSource(sourceKind)`. No
 * external plugin names are hardcoded in core.
 */
import { collectPendingHolds } from './utils.js'

export function holdKeyOf(hold) {
  const text = String(hold)
  const parts = text.split(':')
  if (parts[0] === 'job' && parts.length >= 2) return `job:${parts[1]}`
  if (parts[0] === 'subagent' && parts.length >= 2) return `subagent:${parts[1]}`
  if (parts[0] === 'watcher' && parts.length >= 2) return `watcher:${parts[1]}`
  if (parts[0] === 'watcher-events') return 'watcher-events'
  if (parts[0] === 'sentinel') return 'sentinel'
  if (parts[0] === 'probe' && parts.length >= 2) return `probe:${parts[1]}`
  return text
}

export function countPrefix(holds, prefix) {
  let total = 0
  for (const hold of holds) {
    const text = String(hold)
    if (!text.startsWith(prefix)) continue
    const num = Number(text.slice(prefix.length))
    total += Number.isFinite(num) && num > 0 ? num : 1
  }
  return total
}

export function matchesHoldToken(hold, token) {
  const t = String(token).trim()
  if (t === '') return false
  const full = String(hold)
  if (full === t || holdKeyOf(full) === t) return true
  const parts = full.split(':')
  if (parts[0] === t) return true
  if (parts.includes(t)) return true
  if (full.startsWith(`${t}:`)) return true
  return false
}

export function resolveSources(liveHolds, sources) {
  const bound = []
  const matched = []
  const unknown = []
  for (const raw of sources) {
    const token = String(raw ?? '').trim()
    if (token === '') continue
    let found = false
    for (const hold of liveHolds) {
      if (!matchesHoldToken(hold, token)) continue
      found = true
      const key = holdKeyOf(hold)
      if (!bound.includes(key)) bound.push(key)
      if (!matched.includes(hold)) matched.push(hold)
    }
    if (!found && !unknown.includes(token)) unknown.push(token)
  }
  return { bound, matched, unknown }
}

export function createHoldRegistry(ctx) {
  /** @type {Map<string, { fn: Function, alwaysOwned: boolean, autoParkOnly: boolean }>} */
  const holdProbes = new Map()
  /** @type {Set<string>} */
  const wakeSources = new Set()

  function registerHoldProbe(id, fn, options = {}) {
    if (typeof id !== 'string' || id.length === 0 || typeof fn !== 'function') return () => {}
    const key = id.slice(0, 80)
    const entry = {
      fn,
      alwaysOwned: options?.alwaysOwned === true,
      autoParkOnly: options?.autoParkOnly === true,
    }
    holdProbes.set(key, entry)
    return () => {
      if (holdProbes.get(key) === entry) holdProbes.delete(key)
    }
  }

  function registerWakeSource(sourceKind) {
    if (typeof sourceKind !== 'string') return () => {}
    const kind = sourceKind.trim()
    if (kind.length === 0 || kind.length > 120) return () => {}
    wakeSources.add(kind)
    return () => {
      wakeSources.delete(kind)
    }
  }

  function probeEntryForKey(holdKey) {
    const text = String(holdKey ?? '')
    if (!text.startsWith('probe:')) return null
    const id = text.split(':')[1]
    if (!id) return null
    return holdProbes.get(id) ?? null
  }

  function isAlwaysOwnedHoldKey(holdKey) {
    return probeEntryForKey(holdKey)?.alwaysOwned === true
  }

  function isAutoParkOnlyHoldKey(holdKey) {
    return probeEntryForKey(holdKey)?.autoParkOnly === true
  }

  function isRegisteredWakeSource(kind) {
    return typeof kind === 'string' && wakeSources.has(kind)
  }

  function collectHolds(state) {
    return collectPendingHolds(ctx, state, holdProbes)
  }

  function captureTurnBaseline(state) {
    const holds = collectHolds(state)
    state.turnBaseline = {
      keys: new Set(holds.map(holdKeyOf)),
      sentinelCount: countPrefix(holds, 'sentinel:'),
      watcherEventsCount: countPrefix(holds, 'watcher-events:'),
    }
  }

  function ensureTurnBaseline(state) {
    if (state.turnBaseline === null || state.turnBaseline === undefined) captureTurnBaseline(state)
  }

  function collectOwnedHolds(state) {
    ensureTurnBaseline(state)
    const base = state.turnBaseline
    const holds = collectHolds(state)
    const sentinelNow = countPrefix(holds, 'sentinel:')
    const eventsNow = countPrefix(holds, 'watcher-events:')
    const owned = []
    let newWatcher = false
    for (const hold of holds) {
      const text = String(hold)
      const kind = text.split(':')[0]
      const key = holdKeyOf(text)
      if (kind === 'job') {
        if (!base.keys.has(key)) owned.push(text)
      } else if (kind === 'subagent') {
        owned.push(text)
      } else if (kind === 'watcher') {
        if (!base.keys.has(key)) {
          owned.push(text)
          newWatcher = true
        }
      } else if (kind === 'watcher-events') {
        if (eventsNow > base.watcherEventsCount || newWatcher) owned.push(text)
      } else if (kind === 'sentinel') {
        if (sentinelNow > base.sentinelCount) owned.push(text)
      } else if (kind === 'probe') {
        if (!base.keys.has(key) || isAlwaysOwnedHoldKey(key)) owned.push(text)
      } else if (!base.keys.has(key)) {
        owned.push(text)
      }
    }
    return owned
  }

  function liveBoundHolds(state, boundSources) {
    const holds = collectHolds(state)
    const live = (boundSources ?? []).filter(key => holds.some(hold => holdKeyOf(hold) === key))
    const matched = holds.filter(hold => live.includes(holdKeyOf(hold)))
    return { holds, live, matched }
  }

  function clear() {
    holdProbes.clear()
    wakeSources.clear()
  }

  return {
    holdProbes,
    wakeSources,
    registerHoldProbe,
    registerWakeSource,
    isAlwaysOwnedHoldKey,
    isAutoParkOnlyHoldKey,
    isRegisteredWakeSource,
    collectHolds,
    captureTurnBaseline,
    ensureTurnBaseline,
    collectOwnedHolds,
    liveBoundHolds,
    clear,
  }
}
