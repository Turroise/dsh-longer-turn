/**
 * Pure utility functions and session/hold inspection helpers exported by
 * dsh-longer-turn Host core (v0.2.0).
 */

export function jsonSafe(value) {
  if (value === undefined) return undefined
  try {
    return JSON.parse(JSON.stringify(value, (_key, item) => {
      if (typeof item === 'bigint') return item.toString()
      if (typeof item === 'number' && !Number.isFinite(item)) return null
      if (item instanceof Error) return { name: item.name, message: item.message }
      if (typeof item === 'function') return undefined
      return item
    }))
  } catch {
    return { error: 'json-unsafe' }
  }
}

export function uniqueStrings(values) {
  const out = []
  const seen = new Set()
  for (const value of values ?? []) {
    const text = String(value ?? '')
    if (!text || seen.has(text)) continue
    seen.add(text)
    out.push(text)
  }
  return out
}

export function sessionIdOf(target) {
  if (typeof target === 'string' && target.length > 0) return target
  if (target && typeof target === 'object') {
    if (typeof target.sessionId === 'string' && target.sessionId.length > 0) return target.sessionId
    if (typeof target.session?.id === 'string' && target.session.id.length > 0) return target.session.id
    if (typeof target.id === 'string' && target.id.length > 0) return target.id
  }
  return ''
}

export function durationOf(state) {
  if (!state || state.turnStartedAt == null) return 0
  const end = state.turnOpen ? Date.now() : (state.turnEndedAt ?? Date.now())
  return Math.max(0, end - state.turnStartedAt)
}

export function outerStatusOf(state) {
  if (!state) return null
  if (state.draining === true || state.phase === 'draining') return 'stopping'
  if (state.turnOpen) {
    if (state.phase === 'standby') return 'standby'
    if (state.phase === 'finalizing') return 'finalizing'
    if (state.phase === 'parked' || state.waiting === true) return 'waiting'
    return 'running'
  }
  if (state.phase === 'completed' || state.turnEndReason === 'completed') {
    if (state.turnResident === true && (state.drainOutcome === 'forced' || state.stopRequested === true)) return 'stopped'
    return 'completed'
  }
  if (state.turnEndReason === 'aborted' || state.turnEndReason === 'cancelled'
    || state.turnEndReason === 'interrupted' || state.turnEndReason === 'stopped') return 'stopped'
  if (state.turnEndReason != null) return 'failed'
  if (state.lastExit === 'disabled' || state.lastExit === 'cancelled') return 'stopped'
  if (state.lastExit === 'error') return 'failed'
  return null
}

export function waitStatusFields(state) {
  if (!state) {
    return {
      waiting: false,
      waitMode: null,
      waitReason: null,
      boundSources: [],
      awaitUser: false,
      waitDeadline: null,
      waitTimeoutMs: null,
      waitDeclaredAt: null,
      waitId: null,
      recentWake: null,
      emptyWakeCount: 0,
    }
  }
  const active = state.activeWait ?? null
  return {
    waiting: state.waiting === true || active !== null,
    waitMode: active?.mode ?? state.waitMode ?? null,
    waitReason: active?.reason ?? state.waitReason ?? null,
    boundSources: Array.isArray(active?.boundSources) ? [...active.boundSources] : [...(state.boundSources ?? [])],
    awaitUser: active ? active.awaitUser === true : state.awaitUser === true,
    waitDeadline: active?.deadline ?? state.waitDeadline ?? null,
    waitTimeoutMs: active?.timeoutMs ?? state.waitTimeoutMs ?? null,
    waitDeclaredAt: active?.declaredAt ?? state.waitDeclaredAt ?? null,
    waitId: active?.waitId ?? state.waitId ?? null,
    recentWake: state.recentWake ? jsonSafe(state.recentWake) : null,
    emptyWakeCount: state.emptyWakeCount ?? 0,
  }
}

/**
 * Commit a successfully routed delivery: remember it in memory first, then try
 * to persist the receipt. Receipt persistence is best-effort; once the route
 * succeeded the id stays deduped even when persistence fails.
 */
export function finalizeDelivered(state, dedupeKey, record, appendReceipt) {
  state.delivered.set(dedupeKey, record)
  try {
    if (typeof appendReceipt === 'function') {
      const outcome = appendReceipt()
      if (outcome === false) return false
    }
    return true
  } catch {
    return false
  }
}

export function sessionHeader(session) {
  try {
    if (session && session.header && typeof session.header === 'object') return session.header
    if (session && typeof session.headerSnapshot === 'function') return session.headerSnapshot()
  } catch { /* contained */ }
  return undefined
}

/** Whether a session header belongs to a root/main session (not a subagent/child). */
export function isMainSessionHeader(header) {
  if (!header || typeof header !== 'object') return true
  if (header.origin === 'subagent') return false
  if (Number(header.delegationDepth) > 0) return false
  if (typeof header.parentSession === 'string' && header.parentSession.length > 0) return false
  return true
}

export function isMainSession(session) {
  return isMainSessionHeader(sessionHeader(session))
}

/** Whether a running agent belongs to a descendant session of sessionId (subagent / AgentTeams members). */
export function isDescendantAgent(ctx, agent, sessionId) {
  try {
    let header = sessionHeader(agent?.session)
    const seen = new Set()
    while (header && typeof header.parentSession === 'string' && header.parentSession.length > 0) {
      if (header.parentSession === sessionId) return true
      if (seen.has(header.parentSession)) return false
      seen.add(header.parentSession)
      const parentSession = ctx.sessions?.get?.(header.parentSession)
      header = sessionHeader(parentSession)
    }
  } catch { /* contained */ }
  return false
}

/**
 * Collect all currently live holds for a session.
 * `holdProbes` may map id -> function OR id -> { fn, alwaysOwned, autoParkOnly }.
 */
export function collectPendingHolds(ctx, state, holdProbes = new Map()) {
  const holds = []
  const sid = state.sessionId
  // DSH background jobs owned by this agent/session.
  try {
    const jobs = ctx.get?.('jobs')
    if (jobs && typeof jobs.list === 'function') {
      const listed = jobs.list(sid)
      const list = Array.isArray(listed) ? listed : (listed?.jobs ?? [])
      for (const job of list) {
        // Attached jobs are foreground calls waiting inside a tool step;
        // only detached/background jobs are async holds for a resident turn.
        if (job && job.attached !== true && (job.status === 'running' || job.status === 'stopping')) {
          holds.push(`job:${job.id ?? 'unknown'}:${job.status}`)
        }
      }
    }
  } catch { /* probe failure must not block turn end */ }
  // Running subagent / AgentTeams descendants (parentSession chain in session header).
  try {
    const raw = typeof ctx.agents?.list === 'function' ? ctx.agents.list() : []
    const all = Array.isArray(raw) ? raw : [...raw]
    for (const other of all) {
      if (!other || other === state.agent || other.status !== 'running') continue
      if (isDescendantAgent(ctx, other, sid)) holds.push(`subagent:${other.session?.id ?? 'unknown'}`)
    }
  } catch { /* contained */ }
  // Active watchers and undelivered watcher events for this session.
  try {
    const watchers = ctx.get?.('watchers')
    if (watchers && typeof watchers.list === 'function') {
      for (const watch of watchers.list(sid) ?? []) {
        if (watch) holds.push(`watcher:${watch.id ?? 'unknown'}`)
      }
      if (typeof watchers.eventsFor === 'function') {
        const pending = (watchers.eventsFor(sid, { pendingOnly: true }) ?? []).length
        if (pending > 0) holds.push(`watcher-events:${pending}`)
      }
    }
  } catch { /* contained */ }
  // Sentinel-compat pending fires.
  try {
    const compat = ctx.get?.('sentinelCompat')
    if (compat) {
      let pending = 0
      if (typeof compat.pendingFor === 'function') {
        const value = compat.pendingFor(sid)
        pending = Array.isArray(value) ? value.length : (typeof value === 'number' ? value : (value?.pending ?? value?.count ?? 0))
      } else if (Array.isArray(compat.pendingBatches)) {
        pending = compat.pendingBatches.filter(batch => batch && batch.sessionId === sid).length
      }
      if (pending > 0) holds.push(`sentinel:${pending}`)
    }
  } catch { /* contained */ }
  // Generic extension point for other plugins.
  for (const [id, entry] of holdProbes) {
    const probe = typeof entry === 'function' ? entry : entry?.fn
    if (typeof probe !== 'function') continue
    try {
      const value = probe({ agent: state.agent, session: state.session, sessionId: sid, state })
      if (Array.isArray(value)) {
        for (const item of value) if (item) holds.push(`probe:${id}${typeof item === 'string' ? `:${item}` : ''}`)
      } else if (value) {
        holds.push(`probe:${id}${typeof value === 'string' ? `:${value}` : ''}`)
      }
    } catch { /* contained */ }
  }
  return holds
}
