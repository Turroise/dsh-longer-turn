/**
 * dsh-turn-watcher Host plugin (DSH 0.4.0-rc.2).
 *
 * Provides:
 * - `ctx.watchers`: persistent Host watcher service (file/directory, process,
 *   port, command, HTTP, time/timeout, webhook). Probes run on the Host and
 *   never call a model; triggered events go through `ctx.turnResident.deliverEvent`.
 * - `ctx.sentinelCompat`: dsh-sentinel 0.16/0.17 sidecar compatibility layer
 *   that routes fired batches of resident sessions into the same turn with the
 *   original `{ kind: 'sentinel', watchIds }` source.
 * - Tools: watch_create, watch_list, watch_cancel, watch_status.
 */
import { join } from 'node:path'
import { homedir } from 'node:os'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { WatcherService, toLosslessJson } from './watchers.js'
import { SentinelCompat, installSentinelFollowupSuppression } from '../sentinel/compat.js'
import { residentGate } from './resident-gate.js'

export const name = 'dsh-turn-watcher'
export const inject = ['agents', 'tools']

function dshHome() {
  return process.env.DSH_HOME ?? join(homedir(), '.dsh')
}

function renderJson(value) {
  return [{ type: 'text', text: JSON.stringify(toLosslessJson(value)) }]
}

function textBlock(text) {
  return [{ type: 'text', text }]
}

export function apply(ctx, config = {}) {
  const logger = (message) => {
    try { ctx.logger?.warn?.(`dsh-turn-watcher: ${message}`) } catch { /* contained */ }
  }
  const stateDir = typeof config.stateDir === 'string' && config.stateDir.length > 0
    ? config.stateDir
    : join(dshHome(), 'turn-watcher')
  const sentinelSidecar = typeof config.sentinelSidecar === 'string' && config.sentinelSidecar.length > 0
    ? config.sentinelSidecar
    : join(dshHome(), 'sentinel.jsonl')
  const tickMs = typeof config.tickMs === 'number' && config.tickMs >= 10 ? config.tickMs : 250
  const sentinelPollMs = typeof config.sentinelPollMs === 'number' && config.sentinelPollMs >= 10
    ? config.sentinelPollMs
    : tickMs

  // Synchronous when the Host delivery is synchronous (it is), so the
  // in-process sentinel followup guard can delegate unprocessed fires before
  // sentinel commits its own watermark; Promise-returning hosts still work via
  // await/then in callers.
  const deliver = (sessionId, event) => {
    const resident = ctx.get('turnResident')
    if (!resident || typeof resident.deliverEvent !== 'function') {
      return Promise.resolve({ delivered: false, duplicate: false, reason: 'turnResident service unavailable' })
    }
    return resident.deliverEvent(sessionId, event)
  }

  const service = new WatcherService({
    stateDir,
    deliver,
    tickMs,
    logger,
    webhookHost: typeof config.webhookHost === 'string' ? config.webhookHost : '127.0.0.1',
    webhookPort: typeof config.webhookPort === 'number' ? config.webhookPort : 0,
  })
  const compat = new SentinelCompat({
    sidecarPath: sentinelSidecar,
    statePath: join(stateDir, 'sentinel-compat-state.json'),
    deliver,
    // v0.0.4: enabled sessions run in `auto` (automatic long-turn) or
    // `resident` (explicit manual enable); both are valid deliverEvent targets.
    // Only `off` (and unknown/errored status) is non-resident.
    isResident: residentGate((sessionId) => ctx.get('turnResident')?.status?.(sessionId)),
    tickMs: sentinelPollMs,
    logger,
    ...(typeof config.sentinelMode === 'string' ? { sentinelMode: config.sentinelMode } : {}),
    ...(typeof config.sentinelModulePath === 'string' ? { sentinelModulePath: config.sentinelModulePath } : {}),
    ...(Array.isArray(config.sentinelModulePaths) ? { sentinelModulePaths: config.sentinelModulePaths } : {}),
    ...(typeof config.writeWatermark === 'boolean' ? { writeWatermark: config.writeWatermark } : {}),
  })

  ctx.provide('watchers', service)
  ctx.provide('sentinelCompat', compat)

  // Suppress duplicate idle/followup delivery from a live unpatched sentinel
  // process when compat already delivered the same fired batch into the
  // resident turn (in-process guard on agent.followup; sentinel then clears
  // pendingWakeups and persists its delivered watermark).
  const followupRestorers = new Map()
  const stopAgentCreated = ctx.on('agent/created', ({ agent }) => {
    if (!agent) return
    try {
      const prev = followupRestorers.get(agent)
      if (typeof prev === 'function') {
        try { prev() } catch { /* contained */ }
      }
      const restore = installSentinelFollowupSuppression(agent, compat, logger)
      if (typeof restore === 'function') followupRestorers.set(agent, restore)
    } catch (error) {
      logger(`followup suppression install failed: ${String(error)}`)
    }
  })
  const stopAgentDisposed = ctx.on('agent/disposed', ({ agent }) => {
    if (!agent) return
    const restore = followupRestorers.get(agent)
    if (restore === undefined) return
    followupRestorers.delete(agent)
    try { restore() } catch { /* contained */ }
  })

  const startPromise = (async () => {
    await service.start()
    await compat.start()
  })().catch((error) => { logger(`startup failed: ${String(error)}`) })

  const tools = []
  try {
    tools.push(ctx.tools.register(defineTool({
      name: 'watch_create',
      host: 'independent',
      description: 'Register a durable Host-side watch for this session. The Host probes conditions without calling the model and wakes this session when a watch fires. Kinds: file/directory (path snapshot + fs watch/poll), process (substring/regex match on /proc cmdlines), port ("[host:]port" TCP reachability), command (read-only shell line; output/exit change), http (URL status/body change), time (seconds from now or ISO timestamp), timeout (scheduled time; alias of time), webhook (returns a local POST URL). Optional pattern uses no-match→match edge semantics; maxFires retires the watch; timeoutMs fires a terminal TIMEOUT notice when nothing fired first.',
      parameters: {
        kind: {
          type: 'string',
          required: true,
          enum: ['file', 'directory', 'dir', 'process', 'port', 'command', 'http', 'time', 'timeout', 'webhook'],
          description: 'Watch kind.',
        },
        target: {
          type: 'string',
          required: true,
          description: 'Kind-specific target: path, process substring, [host:]port, shell command, URL, seconds/ISO time, or webhook label.',
        },
        note: {
          type: 'string',
          required: true,
          description: 'Why this watch exists / what to do when it fires. Delivered verbatim in every wakeup.',
        },
        pattern: { type: 'string', description: 'Optional JavaScript regex tested against probe content (or webhook payload).' },
        name: { type: 'string', description: 'Optional human label for the watch.' },
        interval_ms: { type: 'number', description: 'Probe interval in ms (default 1000, minimum 10).' },
        max_fires: { type: 'number', description: 'Retire after this many fires (default 1).' },
        cooldown_ms: { type: 'number', description: 'Suppress fires within this window after a fire (default 0).' },
        timeout_ms: { type: 'number', description: 'Optional planned deadline: fire one timeout notice if nothing fired before it.' },
        expires_at: { type: 'number', description: 'Optional silent expiry timestamp in ms since epoch.' },
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: true,
          properties: {
            id: { type: 'string', required: true },
            kind: { type: 'string', required: true },
            target: { type: 'string', required: true },
            sessionId: { type: 'string', required: true },
            note: { type: 'string', required: true },
            maxFires: { type: 'number', required: true },
            intervalMs: { type: 'number', required: true },
            webhookUrl: { type: 'string' },
            timeoutAt: { type: 'number' },
          },
        },
        render: (_args, value) => textBlock(`watch registered: ${value.id} (${value.kind} ${value.target})${value.webhookUrl ? `\nwebhook URL: ${value.webhookUrl}` : ''}`),
      },
      async execute(args, exec) {
        const sessionId = exec?.agent?.session?.id
        if (typeof sessionId !== 'string') return { id: '', kind: String(args?.kind ?? ''), target: '', sessionId: '', note: '', maxFires: 0, intervalMs: 0, error: 'no-agent' }
        const spec = {
          kind: args.kind,
          target: args.target,
          note: args.note,
          ...(args.pattern !== undefined ? { pattern: args.pattern } : {}),
          ...(args.name !== undefined ? { name: args.name } : {}),
          ...(args.interval_ms !== undefined ? { intervalMs: args.interval_ms } : {}),
          ...(args.max_fires !== undefined ? { maxFires: args.max_fires } : {}),
          ...(args.cooldown_ms !== undefined ? { cooldownMs: args.cooldown_ms } : {}),
          ...(args.timeout_ms !== undefined ? { timeoutMs: args.timeout_ms } : {}),
          ...(args.expires_at !== undefined ? { expiresAt: args.expires_at } : {}),
        }
        const watch = await service.register(sessionId, spec)
        return toLosslessJson(watch)
      },
    })))

    tools.push(ctx.tools.register(defineTool({
      name: 'watch_list',
      host: 'independent',
      description: 'List this session\'s watches (active by default) with probe state, fire budget, and pending wakeups.',
      parameters: {
        include_inactive: { type: 'boolean', description: 'Include retired and cancelled watches.' },
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: true,
          properties: {
            watches: { type: 'array', required: true, items: { type: 'object', additionalProperties: true } },
            status: { type: 'object', additionalProperties: true },
          },
        },
        render: (_args, value) => renderJson(value),
      },
      async execute(args, exec) {
        const sessionId = exec?.agent?.session?.id
        const watches = service.list(typeof sessionId === 'string' ? sessionId : undefined, { includeInactive: args?.include_inactive === true })
        return toLosslessJson({ watches, status: service.status() })
      },
    })))

    tools.push(ctx.tools.register(defineTool({
      name: 'watch_cancel',
      host: 'independent',
      description: 'Cancel one watch by id for this session.',
      parameters: {
        id: { type: 'string', required: true, description: 'Watch id (e.g. "watch-1").' },
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: true,
          properties: {
            cancelled: { type: 'boolean', required: true },
            id: { type: 'string', required: true },
          },
        },
        render: (_args, value) => textBlock(JSON.stringify(value)),
      },
      async execute(args, exec) {
        const sessionId = exec?.agent?.session?.id
        if (typeof sessionId !== 'string') return { cancelled: false, id: args.id }
        return toLosslessJson({ cancelled: service.cancel(sessionId, args.id, 'agent'), id: args.id })
      },
    })))

    tools.push(ctx.tools.register(defineTool({
      name: 'watch_status',
      host: 'independent',
      description: 'Report watcher and sentinel-compat status for this session, including pending events.',
      parameters: {},
      output: {
        schema: {
          type: 'object',
          additionalProperties: true,
          properties: {
            watcher: { type: 'object', required: true, additionalProperties: true },
            sentinelCompat: { type: 'object', required: true, additionalProperties: true },
            pendingEvents: { type: 'array', required: true, items: { type: 'object', additionalProperties: true } },
          },
        },
        render: (_args, value) => renderJson(value),
      },
      async execute(_args, exec) {
        const sessionId = exec?.agent?.session?.id
        const id = typeof sessionId === 'string' ? sessionId : undefined
        return toLosslessJson({
          watcher: { ...service.status(), watches: service.list(id, { includeInactive: true }).map(w => ({ id: w.id, kind: w.kind, target: w.target, status: w.status, fireCount: w.fireCount, maxFires: w.maxFires, lastState: w.lastState, timeoutAt: w.timeoutAt })) },
          sentinelCompat: compat.status(),
          pendingEvents: service.eventsFor(id, { pendingOnly: true }),
        })
      },
    })))
  } catch (error) {
    logger(`tool registration failed: ${String(error)}`)
  }

  ctx.effect(() => async () => {
    try { stopAgentCreated() } catch { /* contained */ }
    try { stopAgentDisposed() } catch { /* contained */ }
    for (const restore of followupRestorers.values()) {
      try { restore() } catch { /* contained */ }
    }
    followupRestorers.clear()
    for (const dispose of tools.splice(0)) {
      try { dispose() } catch { /* contained */ }
    }
    try { await compat.stop() } catch { /* contained */ }
    try { await service.stop() } catch { /* contained */ }
  }, 'turnWatcher.cleanup()')

  return { service, compat, startPromise }
}
