/**
 * dsh-sentinel 0.16/0.17 compatibility layer.
 *
 * Two mutually exclusive delivery modes (F3):
 * - `compat` (default when no patched sentinel is installed): reads the
 *   sentinel sidecar (`$DSH_HOME/sentinel.jsonl`) as a durable event log and is
 *   the SOLE resident delivery party. After a successful delivery it appends a
 *   sentinel-contract `delivered` watermark row to the sidecar so sentinel's
 *   fold does not redeliver the same fires after a restart/idle fold.
 * - `patched` (auto-detected when a sentinel bundle carrying the resident
 *   delivery patch is present, or via `sentinelMode: 'patched'` / env
 *   `DSH_SENTINEL_RESIDENT_DELIVERY=patched`): this layer disables itself
 *   completely; the patched sentinel calls `turnResident.deliverEvent` itself.
 * Both paths share the same stable eventId/batch id:
 *   `sentinel-batch:<watchId>:<fireNumber>+<watchId>:<fireNumber>...`
 * and the same source contract: `{ kind: 'sentinel', watchIds: [...] }`.
 *
 * Delivery intent is persisted before calling deliver: a batch id and its fire
 * membership are frozen on first attempt, retries reuse that id, and newly
 * arriving fires never mutate an already-attempted batch (they form a separate
 * batch). Processed receipts are never truncated while the sidecar can still
 * re-fold those rows.
 */
import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export const SENTINEL_COMPAT_VERSION = 2

function sha1(text) {
  return createHash('sha1').update(text).digest('hex')
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function fireKey(sessionId, change) {
  return `${sessionId}|${change.id}|${change.at}`
}

function fireEventId(watchId, fireNumber) {
  return `${watchId}:${fireNumber}`
}

export function batchIdForEventIds(eventIds) {
  return `sentinel-batch:${eventIds.join('+')}`
}

/**
 * Detect whether a patched sentinel bundle (one that already routes resident
 * wakeups through turnResident.deliverEvent) is present. Auto mode checks the
 * explicit env override, explicit module path(s), and the current DSH_HOME
 * profiles' node_modules sentinel bundles.
 * @param {object} [options]
 * @returns {{ patched: boolean, source: string, modulePath?: string }}
 */
export function detectPatchedSentinel(options = {}) {
  if (options.sentinelMode === 'patched') return { patched: true, source: 'option' }
  if (options.sentinelMode === 'compat') return { patched: false, source: 'option' }
  const env = options.env ?? process.env
  if (env.DSH_SENTINEL_RESIDENT_DELIVERY === 'patched') return { patched: true, source: 'env' }
  if (env.DSH_SENTINEL_RESIDENT_DELIVERY === 'compat') return { patched: false, source: 'env' }
  const candidates = []
  if (typeof options.sentinelModulePath === 'string' && options.sentinelModulePath.length > 0) candidates.push(options.sentinelModulePath)
  if (Array.isArray(options.sentinelModulePaths)) {
    for (const file of options.sentinelModulePaths) if (typeof file === 'string') candidates.push(file)
  }
  const home = env.DSH_HOME
  if (typeof home === 'string' && home.length > 0) {
    try {
      const profilesDir = join(home, 'profiles')
      if (existsSync(profilesDir)) {
        for (const profile of readdirSync(profilesDir)) {
          candidates.push(join(profilesDir, profile, 'node_modules', '@dsh-external', 'dsh-sentinel', 'lib', 'index.js'))
          candidates.push(join(profilesDir, profile, 'node_modules', 'dsh-sentinel', 'lib', 'index.js'))
        }
      }
    } catch {
      // ignore unreadable profile dirs; fall back to compat mode
    }
  }
  let unpatchedModulePath
  for (const file of candidates) {
    try {
      if (!existsSync(file)) continue
      const text = readFileSync(file, 'utf8')
      if (text.includes('turnResidentService') || (text.includes('turnResident') && text.includes('deliverEvent') && text.includes('sentinel-batch:'))) {
        return { patched: true, source: 'module', modulePath: file, sentinelInstalled: true, unpatched: false }
      }
      if (!unpatchedModulePath) unpatchedModulePath = file
    } catch {
      // ignore unreadable candidate
    }
  }
  if (unpatchedModulePath) {
    // A live sentinel bundle without the resident-delivery patch was found.
    // We keep compat active as the sole resident delivery party and suppress
    // that sentinel's duplicate idle/followup delivery in-process via
    // installSentinelFollowupSuppression (see below).
    return { patched: false, source: 'unpatched-module', modulePath: unpatchedModulePath, sentinelInstalled: true, unpatched: true }
  }
  return { patched: false, source: 'default', sentinelInstalled: false, unpatched: false }
}

/**
 * Fold sentinel sidecar lines into active subscriptions and undelivered fires.
 * Mirrors sentinel's invariants: fired rows append to the pending list, a
 * delivered watermark removes fires at or before `at`, cancellation removes the
 * watch's pending fires and active entry, and a timeout fired row retires the
 * watch without a following cancel row.
 * @param {string} text — raw sentinel.jsonl content
 * @returns {{ sessions: Map<string, {pending: Array<object>, active: Map<string, object>}>, errors: string[] }}
 */
export function foldSentinelSidecar(text) {
  const sessions = new Map()
  const errors = []
  const ensure = (sessionId) => {
    let entry = sessions.get(sessionId)
    if (!entry) {
      entry = { pending: [], active: new Map(), fireCounts: new Map() }
      sessions.set(sessionId, entry)
    }
    return entry
  }
  const lines = text.split('\n')
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    if (line.trim() === '') continue
    let row
    try {
      row = JSON.parse(line)
    } catch (error) {
      // Sentinel store tolerates a truncated final line (partial write).
      if (index >= lines.length - 2) break
      errors.push(`line ${index + 1}: ${String(error)}`)
      continue
    }
    if (!isRecord(row) || typeof row.sessionId !== 'string' || !isRecord(row.change)) continue
    const session = ensure(row.sessionId)
    const change = row.change
    if (change.change === 'created' || change.change === 'compacted') {
      const sub = isRecord(change.subscription) ? change.subscription : undefined
      if (sub && typeof sub.id === 'string') {
        session.active.set(sub.id, sub)
        if (typeof sub.fireCount === 'number') session.fireCounts.set(sub.id, sub.fireCount)
      }
      continue
    }
    if (change.change === 'baseline') {
      continue
    }
    if (change.change === 'fired') {
      const id = change.id
      const at = change.at
      if (typeof id !== 'string' || typeof at !== 'string') continue
      const sub = session.active.get(id)
      const fact = isRecord(change.fact) ? change.fact : {}
      const count = (session.fireCounts.get(id) ?? sub?.fireCount ?? 0) + 1
      session.fireCounts.set(id, count)
      const factFireNumber = fact.fireNumber
      const fireNumber = typeof factFireNumber === 'number' && Number.isInteger(factFireNumber) && factFireNumber > 0
        ? factFireNumber
        : count
      const entry = {
        key: fireKey(row.sessionId, change),
        sessionId: row.sessionId,
        watchId: id,
        fireNumber,
        eventId: fireEventId(id, fireNumber),
        at,
        fact,
        note: typeof sub?.note === 'string' ? sub.note : undefined,
        spec: sub?.spec,
        timeout: isRecord(fact.trigger) && fact.trigger.kind === 'timeout',
      }
      // A fired row without a preceding active subscription (e.g. a compacted
      // sidecar that was truncated) is still a real fire; keep it with best-effort
      // metadata so it is never silently dropped.
      session.pending.push(entry)
      const maxFires = typeof sub?.maxFires === 'number' ? sub.maxFires : 1
      if (entry.timeout || fireNumber >= maxFires) session.active.delete(id)
      continue
    }
    if (change.change === 'delivered') {
      const at = change.at
      if (typeof at !== 'string') continue
      session.pending = session.pending.filter(entry => entry.at > at)
      continue
    }
    if (change.change === 'cancelled') {
      if (typeof change.id === 'string') {
        session.pending = session.pending.filter(entry => entry.watchId !== change.id)
        session.active.delete(change.id)
      }
      continue
    }
  }
  for (const session of sessions.values()) delete session.fireCounts
  return { sessions, errors }
}

export function renderSentinelWake(entry) {
  const fact = entry.fact ?? {}
  const summary = typeof fact.summary === 'string' && fact.summary.length > 0
    ? fact.summary
    : `watch ${entry.watchId} fired`
  const lines = [
    `[sentinel ${entry.watchId}] ${summary}`,
    `watch: ${entry.watchId}${entry.spec?.kind ? ` (${entry.spec.kind}${entry.spec.target ? ` ${entry.spec.target}` : ''})` : ''}`,
  ]
  if (typeof entry.note === 'string' && entry.note.length > 0) lines.push(`note: ${entry.note}`)
  if (typeof fact.state === 'string' && fact.state.length > 0) lines.push(`state: ${fact.state}`)
  if (typeof fact.before === 'string' && fact.before.length > 0) lines.push(`before: ${fact.before.slice(0, 240)}`)
  if (typeof fact.after === 'string' && fact.after.length > 0) lines.push(`after: ${fact.after.slice(0, 240)}`)
  if (typeof fact.fireNumber === 'number') lines.push(`fire: ${fact.fireNumber}`)
  return lines.join('\n')
}

export class SentinelCompat {
  /**
   * @param {object} options
   * @param {string} options.sidecarPath — sentinel.jsonl path
   * @param {string} [options.statePath] — compat receipt file
   * @param {(sessionId: string, event: object) => Promise<{delivered: boolean, duplicate?: boolean, reason?: string}>} options.deliver
   * @param {(sessionId: string) => boolean} options.isResident
   * @param {number} [options.tickMs=200]
   * @param {(message: string) => void} [options.logger]
   * @param {() => number} [options.now]
   * @param {boolean} [options.autoTick=true]
   * @param {'auto'|'compat'|'patched'} [options.sentinelMode='auto']
   * @param {string} [options.sentinelModulePath]
   * @param {string[]} [options.sentinelModulePaths]
   * @param {boolean} [options.writeWatermark=true]
   */
  constructor(options) {
    if (!options || typeof options.deliver !== 'function') throw new Error('SentinelCompat requires deliver')
    if (typeof options.isResident !== 'function') throw new Error('SentinelCompat requires isResident')
    this.sidecarPath = options.sidecarPath
    if (typeof this.sidecarPath !== 'string' || this.sidecarPath.length === 0) throw new Error('SentinelCompat requires sidecarPath')
    this.statePath = options.statePath ?? join(dirname(this.sidecarPath), 'turn-watcher', 'sentinel-compat-state.json')
    this.deliver = options.deliver
    this.isResident = options.isResident
    this.tickMs = options.tickMs ?? 200
    this.logger = options.logger ?? (() => {})
    this.now = options.now ?? (() => Date.now())
    this.autoTick = options.autoTick !== false
    this.writeWatermark = options.writeWatermark !== false
    this.detection = detectPatchedSentinel({
      sentinelMode: options.sentinelMode,
      sentinelModulePath: options.sentinelModulePath,
      sentinelModulePaths: options.sentinelModulePaths,
      env: options.env,
    })
    this.disabled = this.detection.patched === true
    this.mode = this.disabled ? 'patched' : 'compat'
    this.processed = new Map()
    this.pendingBatches = []
    this.stats = {
      deliveredBatches: 0,
      deliveredFires: 0,
      lastScanAt: undefined,
      lastError: undefined,
      watermarksWritten: 0,
      suppressedFollowups: 0,
      suppressedProcessedFires: 0,
      delegatedUnprocessedFires: 0,
    }
    this.suppressed = []
    this.timer = null
    this._scanning = null
    this._started = false
    if (this.disabled) {
      this.logger(`sentinel-compat: patched sentinel detected (${this.detection.source}${this.detection.modulePath ? `: ${this.detection.modulePath}` : ''}); compat disabled`)
    } else {
      this.load()
    }
  }

  load() {
    try {
      if (!existsSync(this.statePath)) return
      const data = JSON.parse(readFileSync(this.statePath, 'utf8'))
      if (!isRecord(data)) return
      for (const key of Array.isArray(data.processed) ? data.processed : []) {
        if (typeof key === 'string') this.processed.set(key, data.processedAt?.[key] ?? this.now())
      }
      if (Array.isArray(data.pendingBatches)) {
        for (const batch of data.pendingBatches) {
          if (!isRecord(batch) || typeof batch.sessionId !== 'string' || typeof batch.batchId !== 'string') continue
          if (!Array.isArray(batch.fireKeys) || !Array.isArray(batch.eventIds)) continue
          this.pendingBatches.push({
            sessionId: batch.sessionId,
            batchId: batch.batchId,
            fireKeys: batch.fireKeys.filter(k => typeof k === 'string'),
            fireAts: Array.isArray(batch.fireAts) ? batch.fireAts.filter(a => typeof a === 'string') : [],
            eventIds: batch.eventIds.filter(e => typeof e === 'string'),
            watchIds: Array.isArray(batch.watchIds) ? batch.watchIds.filter(w => typeof w === 'string') : [],
            text: typeof batch.text === 'string' ? batch.text : '',
            attempts: Number.isInteger(batch.attempts) ? batch.attempts : 0,
            createdAt: typeof batch.createdAt === 'number' ? batch.createdAt : this.now(),
            ...(batch.sentinelSuppressed === true ? { sentinelSuppressed: true } : {}),
          })
        }
      }
      if (isRecord(data.stats)) Object.assign(this.stats, data.stats)
    } catch (error) {
      this.logger(`sentinel-compat: failed to load receipts: ${String(error)}`)
    }
  }

  save() {
    if (this.disabled) return
    try {
      mkdirSync(dirname(this.statePath), { recursive: true })
      // Processed receipts are intentionally never truncated while the
      // sentinel sidecar may still re-fold the same fired rows.
      const processed = [...this.processed.keys()]
      const processedAt = {}
      for (const key of processed) processedAt[key] = this.processed.get(key)
      const payload = {
        v: SENTINEL_COMPAT_VERSION,
        processed,
        processedAt,
        pendingBatches: this.pendingBatches,
        stats: this.stats,
        savedAt: this.now(),
      }
      const tmp = `${this.statePath}.tmp-${process.pid}`
      writeFileSync(tmp, JSON.stringify(payload), 'utf8')
      renameSync(tmp, this.statePath)
    } catch (error) {
      this.logger(`sentinel-compat: failed to save receipts: ${String(error)}`)
    }
  }

  async start() {
    if (this._started) return this
    this._started = true
    if (this.disabled) return this
    if (this.autoTick) {
      this.timer = setInterval(() => {
        this.scan().catch(error => this.logger(`sentinel-compat: scan failed: ${String(error)}`))
      }, Math.max(10, this.tickMs))
      this.timer.unref?.()
    }
    return this
  }

  async stop() {
    this._started = false
    if (this.timer !== null) {
      clearInterval(this.timer)
      this.timer = null
    }
    if (this._scanning !== null) {
      try { await this._scanning } catch { /* ignore */ }
    }
    if (!this.disabled) this.save()
  }

  /**
   * Read-only snapshot of pending sentinel work for one session.
   *
   * Returns one plain descriptor per unprocessed fire currently visible to
   * compat: fired rows in the sidecar that are not processed and not yet in a
   * batch (`batched:false, batchId:null`), plus frozen pending-batch fires that
   * are still unprocessed (including guard-delegated batches whose sidecar row
   * was already watermarked by sentinel). Batched sidecar fires appear once
   * with `batched:true` and their `batchId`.
   *
   * Never delivers, never mutates `processed`/`pendingBatches`/`stats`, never
   * writes the sidecar or state file, and never triggers a scan. Core's
   * `turn-resident` auto-hold probe consumes this as an array (length = pending
   * fire count) and counts `sentinel-N` toward parking the turn. When compat is
   * disabled (patched sentinel mode) it owns no pending work and returns [].
   *
   * @param {string} sessionId
   * @returns {Array<{sessionId:string, key:string, watchId:string|null, at:string|null, eventId:string|null, batchId:string|null, batched:boolean, timeout?:boolean}>}
   */
  pendingFor(sessionId) {
    if (typeof sessionId !== 'string' || sessionId.length === 0) return []
    if (this.disabled) return []
    const pending = new Map()
    try {
      const text = existsSync(this.sidecarPath) ? readFileSync(this.sidecarPath, 'utf8') : ''
      if (text.length > 0) {
        const { sessions } = foldSentinelSidecar(text)
        const session = sessions.get(sessionId)
        for (const entry of session?.pending ?? []) {
          if (this.processed.has(entry.key)) continue
          pending.set(entry.key, {
            sessionId,
            key: entry.key,
            watchId: entry.watchId,
            at: entry.at,
            eventId: entry.eventId,
            batchId: null,
            batched: false,
            ...(entry.timeout === true ? { timeout: true } : {}),
          })
        }
      }
    } catch {
      // An unreadable sidecar does not hide pending batches; keep those below.
    }
    for (const batch of this.pendingBatches) {
      if (!batch || batch.sessionId !== sessionId) continue
      const keys = Array.isArray(batch.fireKeys) ? batch.fireKeys : []
      const ats = Array.isArray(batch.fireAts) ? batch.fireAts : []
      const eventIds = Array.isArray(batch.eventIds) ? batch.eventIds : []
      for (let index = 0; index < keys.length; index += 1) {
        const key = keys[index]
        if (typeof key !== 'string' || this.processed.has(key)) continue
        const existing = pending.get(key)
        if (existing) {
          existing.batchId = batch.batchId
          existing.batched = true
          continue
        }
        // fireKey is `${sessionId}|${watchId}|${at}`; tolerate unexpected keys.
        const rest = key.startsWith(`${sessionId}|`) ? key.slice(sessionId.length + 1) : key
        const separator = rest.lastIndexOf('|')
        const watchId = separator > 0 ? rest.slice(0, separator) : null
        const fallbackAt = separator >= 0 ? rest.slice(separator + 1) : null
        pending.set(key, {
          sessionId,
          key,
          watchId,
          at: typeof ats[index] === 'string' ? ats[index] : fallbackAt,
          eventId: typeof eventIds[index] === 'string' ? eventIds[index] : null,
          batchId: batch.batchId,
          batched: true,
        })
      }
    }
    return [...pending.values()]
  }

  status() {
    const result = {
      sidecarPath: this.sidecarPath,
      statePath: this.statePath,
      mode: this.mode,
      disabled: this.disabled,
      patchedSentinel: this.detection,
      liveSentinelSuppression: this.disabled !== true,
      processed: this.processed.size,
      pendingBatches: this.pendingBatches.length,
    }
    for (const [key, value] of Object.entries(this.stats)) {
      if (value !== undefined) result[key] = value
    }
    return result
  }

  /**
   * F10: handle one outgoing live-sentinel idle/followup batch at FIRE
   * granularity. Processed fires are suppressed (never redelivered); any
   * unprocessed fires in the same message are delegated to compat exactly
   * once as a durable batch (stable batch id, persisted before delivery);
   * the sentinel followup itself is always suppressed so it cannot emit the
   * processed copy or race compat. Returns `{handled, processedFires,
   * unprocessedFires, batchIds}`.
   * @param {string} sessionId
   * @param {string[]|undefined} watchIds
   */
  handleSentinelFollowup(sessionId, watchIds) {
    if (this.disabled) return { handled: false, processedFires: 0, unprocessedFires: 0, batchIds: [] }
    const text = this.readSidecar()
    if (text === null) return { handled: false, processedFires: 0, unprocessedFires: 0, batchIds: [] }
    const { sessions } = foldSentinelSidecar(text)
    const session = sessions.get(sessionId)
    if (!session) return { handled: false, processedFires: 0, unprocessedFires: 0, batchIds: [] }
    const filter = Array.isArray(watchIds) && watchIds.length > 0 ? new Set(watchIds) : null
    const relevant = session.pending.filter(entry => !filter || filter.has(entry.watchId))
    const unprocessed = relevant.filter(entry => !this.processed.has(entry.key))
    const processedFires = relevant.length - unprocessed.length
    if (unprocessed.length === 0) {
      return { handled: true, processedFires, unprocessedFires: 0, batchIds: [] }
    }
    const unprocessedKeys = new Set(unprocessed.map(entry => entry.key))
    const batchIds = []
    // Reuse any existing pending batch that covers unprocessed fires (stable id).
    const covered = new Set()
    for (const batch of [...this.pendingBatches]) {
      if (batch.sessionId !== sessionId) continue
      const hits = batch.fireKeys.filter(key => unprocessedKeys.has(key))
      if (hits.length === 0) continue
      for (const key of hits) covered.add(key)
      batch.sentinelSuppressed = true
      batchIds.push(batch.batchId)
      if (batch.inFlight !== true) this._startBatchDelivery(batch)
    }
    const remaining = unprocessed.filter(entry => !covered.has(entry.key))
    if (remaining.length > 0) {
      remaining.sort((a, b) => a.at.localeCompare(b.at))
      const eventIds = remaining.map(entry => entry.eventId)
      const batchId = batchIdForEventIds(eventIds)
      const watchIdList = []
      for (const entry of remaining) if (!watchIdList.includes(entry.watchId)) watchIdList.push(entry.watchId)
      const batch = {
        sessionId,
        batchId,
        fireKeys: remaining.map(entry => entry.key),
        fireAts: remaining.map(entry => entry.at),
        eventIds,
        watchIds: watchIdList,
        text: remaining.map(renderSentinelWake).join('\n\n---\n\n'),
        attempts: 0,
        createdAt: this.now(),
        sentinelSuppressed: true,
      }
      this.pendingBatches.push(batch)
      // Persist intent before delivery; stable batch id on retry/crash.
      this.save()
      batchIds.push(batch.batchId)
      this._startBatchDelivery(batch)
    }
    this.save()
    return { handled: true, processedFires, unprocessedFires: unprocessed.length, batchIds }
  }

  /** Build the stable deliver event for a pending batch. */
  eventForBatch(batch) {
    return {
      id: batch.batchId,
      dedupeKey: batch.batchId,
      source: { kind: 'sentinel', watchIds: batch.watchIds },
      text: batch.text,
      content: [{ type: 'text', text: batch.text }],
      target: 'steer',
      meta: { fires: batch.fireKeys.map((key, index) => ({ key, eventId: batch.eventIds[index] })) },
    }
  }

  /** Mark a batch delivered/failed and update durable receipts. */
  finishBatchDelivery(batch, result) {
    batch.inFlight = false
    const ok = result && (result.delivered === true || result.duplicate === true)
    if (ok) {
      const at = this.now()
      for (const key of batch.fireKeys) this.processed.set(key, at)
      this.pendingBatches = this.pendingBatches.filter(item => item !== batch)
      this.stats.deliveredBatches += 1
      this.stats.deliveredFires += batch.fireKeys.length
      this.stats.lastError = undefined
      this.save()
      try { this.appendWatermark(batch.sessionId, batch.fireAts ?? []) } catch (error) {
        this.logger(`sentinel-compat: watermark failed: ${String(error)}`)
      }
    } else {
      this.stats.lastError = result?.reason ?? 'not delivered'
      this.save()
    }
    return ok
  }

  /**
   * Start delivery of one pending batch without blocking the synchronous
   * followup guard. Supports both synchronous deliver callbacks (real Host
   * turnResident.deliverEvent) and promise-returning callbacks (unit tests).
   */
  _startBatchDelivery(batch) {
    if (batch.inFlight === true) return
    batch.inFlight = true
    batch.attempts = (batch.attempts ?? 0) + 1
    const event = this.eventForBatch(batch)
    let result
    try {
      result = this.deliver(batch.sessionId, event)
    } catch (error) {
      result = { delivered: false, reason: `deliver threw: ${String(error)}` }
    }
    if (result && typeof result.then === 'function') {
      Promise.resolve(result).then(
        value => this.finishBatchDelivery(batch, value),
        error => this.finishBatchDelivery(batch, { delivered: false, reason: `deliver threw: ${String(error)}` }),
      )
    } else {
      this.finishBatchDelivery(batch, result)
    }
  }

  /**
   * Whether an outgoing sentinel idle/followup batch is already fully handled by
   * compat (or by a persisted sentinel delivered watermark). Used by the
   * in-process followup suppression wrapper so a live unpatched sentinel never
   * delivers a second copy after compat delivered into the resident turn.
   * @param {string} sessionId
   * @param {string[]|undefined} watchIds
   * @returns {boolean}
   */
  isSentinelBatchHandled(sessionId, watchIds) {
    if (this.disabled) return false
    const text = this.readSidecar()
    if (text === null) return false
    const { sessions } = foldSentinelSidecar(text)
    const session = sessions.get(sessionId)
    if (!session) return false
    const filter = Array.isArray(watchIds) && watchIds.length > 0 ? new Set(watchIds) : null
    const relevant = session.pending.filter(entry => !filter || filter.has(entry.watchId))
    if (relevant.length === 0) {
      // No refoldable unhandled fire remains for the watches named by the
      // sentinel wakeup (either compat delivered and wrote a watermark, or
      // sentinel itself already handled them). Suppressing is safe.
      return true
    }
    return relevant.every(entry => this.processed.has(entry.key))
  }

  readSidecar() {
    try {
      return existsSync(this.sidecarPath) ? readFileSync(this.sidecarPath, 'utf8') : ''
    } catch (error) {
      this.stats.lastError = `read failed: ${String(error)}`
      return null
    }
  }

  checkResident(sessionId) {
    try {
      return this.isResident(sessionId) === true
    } catch (error) {
      this.logger(`sentinel-compat: resident check failed: ${String(error)}`)
      return false
    }
  }

  appendWatermark(sessionId, fireAts) {
    if (!this.writeWatermark) return false
    if (fireAts.length === 0) return false
    // Re-read the sidecar right before writing the watermark: if any fire for
    // this session is still pending and unprocessed, do not cover it.
    const text = this.readSidecar()
    if (text === null) return false
    const { sessions } = foldSentinelSidecar(text)
    const session = sessions.get(sessionId)
    const unresolved = session ? session.pending.filter(entry => !this.processed.has(entry.key)) : []
    if (unresolved.length > 0) return false
    let maxAt = 0
    for (const at of fireAts) {
      const ms = Date.parse(at)
      if (Number.isFinite(ms) && ms > maxAt) maxAt = ms
    }
    if (maxAt <= 0) return false
    const watermarkAt = new Date(maxAt).toISOString()
    const row = { v: 1, sessionId, change: { version: 1, change: 'delivered', at: watermarkAt } }
    try {
      appendFileSync(this.sidecarPath, `${JSON.stringify(row)}\n`, 'utf8')
      this.stats.watermarksWritten = (this.stats.watermarksWritten ?? 0) + 1
      return true
    } catch (error) {
      this.logger(`sentinel-compat: watermark write failed for "${sessionId}": ${String(error)}`)
      return false
    }
  }

  async scan() {
    if (this.disabled) return []
    if (this._scanning !== null) return this._scanning
    this._scanning = this._doScan().finally(() => { this._scanning = null })
    return this._scanning
  }

  async _doScan() {
    const results = []
    if (this.disabled) return results
    const text = this.readSidecar()
    if (text === null) return results
    this.stats.lastScanAt = this.now()
    const { sessions, errors } = foldSentinelSidecar(text)
    if (errors.length > 0) this.logger(`sentinel-compat: sidecar parse warnings: ${errors.join('; ')}`)

    // All fired rows currently refoldable (post watermark/cancellation) and not yet processed.
    const pendingEntries = new Map()
    for (const [sessionId, session] of sessions) {
      for (const entry of session.pending) {
        if (this.processed.has(entry.key)) continue
        pendingEntries.set(entry.key, { sessionId, entry })
      }
    }

    // Keep frozen pending batches whose fire keys are still pending. Their id,
    // membership and text never change even when new fires arrive later.
    const kept = []
    const assignedKeys = new Set()
    for (const batch of this.pendingBatches) {
      if (batch.sentinelSuppressed === true) {
        // F10: a fire delegated by the live-sentinel followup guard may have
        // been covered by sentinel's own delivered watermark right after the
        // suppressed followup; keep retrying it until compat itself delivers.
        const remaining = batch.fireKeys.filter(key => !this.processed.has(key))
        if (remaining.length === 0) continue
        kept.push(batch)
        for (const key of batch.fireKeys) assignedKeys.add(key)
        continue
      }
      const remaining = batch.fireKeys.filter(key => pendingEntries.has(key) && !this.processed.has(key))
      if (remaining.length === 0) continue
      kept.push(batch)
      for (const key of batch.fireKeys) if (pendingEntries.has(key)) assignedKeys.add(key)
    }

    // Assign new delivery intents to newly arrived unassigned fires (resident
    // sessions only; non-resident sessions stay for sentinel's native path).
    const newBySession = new Map()
    for (const [key, { sessionId, entry }] of pendingEntries) {
      if (assignedKeys.has(key)) continue
      const list = newBySession.get(sessionId) ?? []
      list.push(entry)
      newBySession.set(sessionId, list)
    }
    const createdBatches = []
    for (const [sessionId, entries] of newBySession) {
      if (!this.checkResident(sessionId)) continue
      entries.sort((a, b) => a.at.localeCompare(b.at))
      const eventIds = entries.map(entry => entry.eventId)
      const batchId = batchIdForEventIds(eventIds)
      const watchIds = []
      for (const entry of entries) if (!watchIds.includes(entry.watchId)) watchIds.push(entry.watchId)
      const batch = {
        sessionId,
        batchId,
        fireKeys: entries.map(entry => entry.key),
        fireAts: entries.map(entry => entry.at),
        eventIds,
        watchIds,
        text: entries.map(renderSentinelWake).join('\n\n---\n\n'),
        attempts: 0,
        createdAt: this.now(),
      }
      createdBatches.push(batch)
    }
    this.pendingBatches = [...kept, ...createdBatches]
    // Persist delivery intent BEFORE any deliver() call: crash window after
    // delivery retries the same stable batch id.
    this.save()

    // Attempt delivery of every pending batch for resident sessions (and of
    // guard-delegated batches regardless of the resident flag).
    for (const batch of [...this.pendingBatches]) {
      if (batch.inFlight === true) continue
      if (batch.sentinelSuppressed !== true && !this.checkResident(batch.sessionId)) continue
      const event = this.eventForBatch(batch)
      batch.attempts = (batch.attempts ?? 0) + 1
      batch.inFlight = true
      let result
      try {
        result = await this.deliver(batch.sessionId, event)
      } catch (error) {
        result = { delivered: false, reason: `deliver threw: ${String(error)}` }
      }
      const ok = this.finishBatchDelivery(batch, result)
      results.push({
        sessionId: batch.sessionId,
        batchId: batch.batchId,
        watchIds: batch.watchIds,
        fireCount: batch.fireKeys.length,
        fireKeys: batch.fireKeys,
        attempts: batch.attempts,
        ok,
        result,
      })
    }
    this.save()
    return results
  }
}

export function createSentinelCompat(options) {
  return new SentinelCompat(options)
}


/**
 * Install an in-process guard on one live agent's `followup` method. A live
 * unpatched dsh-sentinel (0.16/0.17) flushes its own memory queue on the idle
 * edge via `agent.followup(...)` even after compat already delivered the same
 * fires into the resident turn. When such a sentinel-source wakeup is already
 * handled by compat (or covered by a persisted delivered watermark), the guard
 * skips the actual followup. Sentinel's own deliver() still splices its
 * pendingWakeups queue and then commits its `delivered` watermark to the
 * sidecar, so the queue is cleared and the suppression is durable rather than
 * relying on the sidecar watermark alone.
 *
 * Non-sentinel followups and sentinel batches containing unhandled fires pass
 * through unchanged; errors in the check fail open to the original followup.
 * @param {object} agent
 * @param {SentinelCompat} compat
 * @param {(message: string) => void} [logger]
 * @returns {() => void} restore function
 */
export function installSentinelFollowupSuppression(agent, compat, logger) {
  if (!agent || typeof agent.followup !== 'function') return () => {}
  if (agent.__trSentinelFollowupWrapped === true && typeof agent.__trSentinelFollowupRestore === 'function') {
    return agent.__trSentinelFollowupRestore
  }
  const original = agent.followup
  const wrapped = function (message, ...rest) {
    try {
      if (message && message.source && message.source.kind === 'sentinel') {
        const sessionId = agent.session?.id ?? agent.id
        const watchIds = Array.isArray(message.source.watchIds) ? message.source.watchIds : undefined
        const decision = compat && typeof compat.handleSentinelFollowup === 'function'
          ? compat.handleSentinelFollowup(sessionId, watchIds)
          : (compat && typeof compat.isSentinelBatchHandled === 'function' && compat.isSentinelBatchHandled(sessionId, watchIds)
            ? { handled: true, processedFires: 0, unprocessedFires: 0, batchIds: [] }
            : { handled: false })
        if (decision && decision.handled === true) {
          compat.stats.suppressedFollowups = (compat.stats.suppressedFollowups ?? 0) + 1
          compat.stats.suppressedProcessedFires = (compat.stats.suppressedProcessedFires ?? 0) + (decision.processedFires ?? 0)
          compat.stats.delegatedUnprocessedFires = (compat.stats.delegatedUnprocessedFires ?? 0) + (decision.unprocessedFires ?? 0)
          compat.suppressed.push({
            at: Date.now(), sessionId, watchIds,
            processedFires: decision.processedFires ?? 0,
            unprocessedFires: decision.unprocessedFires ?? 0,
            batchIds: decision.batchIds ?? [],
          })
          if (compat.suppressed.length > 200) compat.suppressed.splice(0, compat.suppressed.length - 200)
          try { compat.save() } catch { /* best effort */ }
          if (typeof logger === 'function') {
            logger(`suppressed live-sentinel idle/followup batch for session "${sessionId}" (processed=${decision.processedFires ?? 0} suppressed, unprocessed=${decision.unprocessedFires ?? 0} delegated to compat; sentinel pendingWakeups cleared + watermark persisted)`)
          }
          return undefined
        }
      }
    } catch (error) {
      if (typeof logger === 'function') logger(`sentinel followup suppression check failed: ${String(error)}`)
    }
    return original.call(this, message, ...rest)
  }
  agent.followup = wrapped
  agent.__trSentinelFollowupWrapped = true
  const restore = () => {
    if (agent.followup === wrapped) agent.followup = original
    agent.__trSentinelFollowupWrapped = false
    agent.__trSentinelFollowupRestore = undefined
  }
  agent.__trSentinelFollowupRestore = restore
  return restore
}
