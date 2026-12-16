/**
 * Persistent Host-side watcher service for turn-resident sessions.
 *
 * - Session-scoped durable watches persisted under stateDir/state.json.
 * - Host-side probes (file/directory, process, port, command, HTTP, time/timeout,
 *   webhook) never call a model. Triggered events are queued durably and delivered
 *   through the shared turn-resident Host interface `deliver(sessionId, event)`
 *   (work/shared/CONTRACT.md §5).
 * - Event ids are stable; delivery is at-least-once, deduped by the Host and by
 *   this service's durable receipt. Restart requeues undelivered events and keeps
 *   active watches with their probe baselines.
 */
import { createHash, randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, watch as fsWatch, writeFileSync, openSync, readSync, closeSync } from 'node:fs'
import { connect } from 'node:net'
import { homedir } from 'node:os'
import { join } from 'node:path'

export const WATCHER_VERSION = 1
export const WATCH_KINDS = ['file', 'directory', 'process', 'port', 'command', 'http', 'time', 'timeout', 'webhook']
const PLACEHOLDER_ABSENT = '<absent>'
const PLACEHOLDER_NONE = '<none>'
const PLACEHOLDER_UNREACHABLE = '<unreachable>'
const PLACEHOLDERS = new Set([PLACEHOLDER_ABSENT, PLACEHOLDER_NONE, PLACEHOLDER_UNREACHABLE])
const MAX_NOTE_LENGTH = 2000
const MAX_BODY_BYTES = 64 * 1024
const DEFAULT_WEBHOOK_HOST = '127.0.0.1'

function sha1(text) {
  return createHash('sha1').update(text).digest('hex')
}

function hashShort(text, len = 12) {
  return sha1(text).slice(0, len)
}

function defaultStateDir() {
  const home = process.env.DSH_HOME ?? join(homedir(), '.dsh')
  return join(home, 'turn-watcher')
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const OMIT = Symbol('omit')

function sanitizeJsonValue(value, ancestors) {
  if (value === null) return null
  const type = typeof value
  if (type === 'boolean' || type === 'string') return value
  if (type === 'number') {
    if (!Number.isFinite(value)) return null
    return Object.is(value, -0) ? 0 : value
  }
  if (type === 'bigint') return value.toString()
  if (type !== 'object') return OMIT
  if (ancestors.has(value)) return null
  if (Array.isArray(value)) {
    ancestors.add(value)
    const out = new Array(value.length)
    for (let index = 0; index < value.length; index += 1) {
      const item = sanitizeJsonValue(value[index], ancestors)
      out[index] = item === OMIT ? null : item
    }
    ancestors.delete(value)
    return out
  }
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) return OMIT
  ancestors.add(value)
  const out = {}
  for (const key of Object.keys(value)) {
    const item = sanitizeJsonValue(value[key], ancestors)
    if (item !== OMIT) out[key] = item
  }
  ancestors.delete(value)
  return out
}

/**
 * Detach a lossless-JSON copy of a tool/service value.
 * - Omit object members whose value is undefined (or otherwise not JSON data).
 * - Normalize undefined array slots to null; keep null/false/0/'' intact.
 * - Normalize non-finite numbers and -0 to lossless JSON numbers.
 */
export function toLosslessJson(value) {
  const result = sanitizeJsonValue(value, new Set())
  return result === OMIT ? null : result
}

function parsePortTarget(target) {
  const value = String(target).trim()
  if (value.startsWith('[')) {
    const match = /^\[([^\]]+)\]:(\d+)$/.exec(value)
    if (!match) throw new Error(`invalid port target "${target}" (expected [host]:port)`)
    return { host: match[1], port: Number(match[2]) }
  }
  const index = value.lastIndexOf(':')
  if (index < 0) {
    const port = Number(value)
    if (!Number.isInteger(port) || port <= 0 || port > 65535) throw new Error(`invalid port target "${target}"`)
    return { host: '127.0.0.1', port }
  }
  const host = value.slice(0, index) || '127.0.0.1'
  const port = Number(value.slice(index + 1))
  if (!Number.isInteger(port) || port <= 0 || port > 65535) throw new Error(`invalid port target "${target}"`)
  return { host, port }
}

async function probeFile(target, wantContent) {
  let stat
  try {
    stat = statSync(target)
  } catch {
    return { snapshot: PLACEHOLDER_ABSENT, content: PLACEHOLDER_ABSENT, stateText: 'absent' }
  }
  if (stat.isDirectory()) {
    let entries = []
    try {
      entries = readdirSync(target, { withFileTypes: true })
        .map(entry => `${entry.name}${entry.isDirectory() ? '/' : ''}`)
        .sort()
    } catch {
      return { snapshot: PLACEHOLDER_ABSENT, content: PLACEHOLDER_ABSENT, stateText: 'absent' }
    }
    const content = entries.join('\n')
    const snapshot = `dir:${entries.length}:${hashShort(content)}`
    return { snapshot, content: content.length > 0 ? content : PLACEHOLDER_NONE, stateText: `directory (${entries.length} entries)` }
  }
  let content = ''
  try {
    if (wantContent || stat.size <= 256 * 1024) {
      content = readFileSync(target, 'utf8')
      if (content.length > 256 * 1024) content = content.slice(0, 256 * 1024)
    }
  } catch {
    content = ''
  }
  const snapshot = `file:${stat.size}:${Math.floor(stat.mtimeMs)}:${sha1(content).slice(0, 16)}`
  return { snapshot, content: content.length === 0 ? PLACEHOLDER_NONE : content, stateText: `file (${stat.size} bytes)` }
}

function probeProcess(target) {
  const lines = []
  try {
    const pids = readdirSync('/proc').filter(name => /^\d+$/.test(name))
    for (const pid of pids) {
      try {
        const raw = readFileSync(`/proc/${pid}/cmdline`, 'utf8')
        if (raw.length === 0) continue
        const cmd = raw.split('\0').filter(Boolean).join(' ')
        if (cmd.includes(target)) lines.push(`${pid}:${cmd}`)
      } catch { /* process vanished or not readable */ }
    }
  } catch {
    const result = spawnSync('pgrep', ['-af', target], { encoding: 'utf8', timeout: 2000 })
    if (result.status === 0 && typeof result.stdout === 'string') {
      for (const line of result.stdout.split('\n')) if (line.trim().length > 0) lines.push(line.trim())
    }
  }
  if (lines.length === 0) {
    return { snapshot: PLACEHOLDER_NONE, content: PLACEHOLDER_NONE, stateText: 'no matching process' }
  }
  lines.sort()
  return { snapshot: `pids:${hashShort(lines.join('\n'))}`, content: lines.join('\n'), stateText: `${lines.length} matching process(es)` }
}

function probePort(target) {
  const { host, port } = parsePortTarget(target)
  return new Promise((resolve) => {
    let settled = false
    const finish = (open) => {
      if (settled) return
      settled = true
      try { socket.destroy() } catch { /* ignore */ }
      clearTimeout(timer)
      resolve(open
        ? { snapshot: 'open', content: 'open', stateText: 'open' }
        : { snapshot: PLACEHOLDER_UNREACHABLE, content: PLACEHOLDER_UNREACHABLE, stateText: 'closed' })
    }
    const socket = connect({ host, port })
    const timer = setTimeout(() => finish(false), 400)
    socket.once('connect', () => finish(true))
    socket.once('error', () => finish(false))
  })
}

function probeCommand(target, timeoutMs) {
  return new Promise((resolve) => {
    const child = spawn('bash', ['-c', target], { stdio: ['ignore', 'pipe', 'pipe'] })
    const out = []
    const err = []
    let bytes = 0
    let done = false
    const finish = (result) => {
      if (done) return
      done = true
      clearTimeout(timer)
      resolve(result)
    }
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL') } catch { /* ignore */ }
      finish({ snapshot: PLACEHOLDER_UNREACHABLE, content: PLACEHOLDER_UNREACHABLE, stateText: 'command timeout' })
    }, Math.max(100, timeoutMs ?? 5000))
    const append = (arr) => (chunk) => {
      if (bytes > 256 * 1024) return
      const text = chunk.toString('utf8')
      bytes += text.length
      arr.push(text)
    }
    child.stdout.on('data', append(out))
    child.stderr.on('data', append(err))
    child.on('error', () => finish({ snapshot: PLACEHOLDER_UNREACHABLE, content: PLACEHOLDER_UNREACHABLE, stateText: 'command error' }))
    child.on('close', (code) => {
      const stdout = out.join('')
      const stderr = err.join('')
      const content = `${stdout}${stderr ? `${stdout ? '\n' : ''}${stderr}` : ''}`.slice(0, 256 * 1024)
      const snapshot = `exit:${code}:${hashShort(content)}`
      finish({ snapshot, content: content.length > 0 ? content : PLACEHOLDER_NONE, stateText: `exit code ${code}` })
    })
  })
}

async function probeHttp(target) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 3000)
  try {
    const response = await fetch(target, { signal: controller.signal, redirect: 'follow' })
    let text = ''
    try { text = await response.text() } catch { text = '' }
    if (text.length > 256 * 1024) text = text.slice(0, 256 * 1024)
    const snapshot = `http:${response.status}:${hashShort(text)}`
    return { snapshot, content: text.length > 0 ? text : PLACEHOLDER_NONE, stateText: `HTTP ${response.status}` }
  } catch {
    return { snapshot: PLACEHOLDER_UNREACHABLE, content: PLACEHOLDER_UNREACHABLE, stateText: 'unreachable' }
  } finally {
    clearTimeout(timer)
  }
}

async function probeWatch(watch) {
  switch (watch.kind) {
    case 'file':
    case 'directory':
      return probeFile(watch.target, Boolean(watch.pattern))
    case 'process':
      return probeProcess(watch.target)
    case 'port':
      return probePort(watch.target)
    case 'command':
      return probeCommand(watch.target, watch.probeTimeoutMs)
    case 'http':
      return probeHttp(watch.target)
    default:
      return { snapshot: 'push-only', content: 'push-only', stateText: 'awaiting push' }
  }
}

function renderEventText(watch, trigger) {
  const lines = [
    `[turn-watcher ${watch.id}] ${trigger.kind} watch triggered`,
    `kind: ${watch.kind}`,
    `target: ${watch.target}`,
    `summary: ${trigger.summary}`,
    `note: ${watch.note}`,
  ]
  if (trigger.state) lines.push(`state: ${trigger.state}`)
  if (trigger.before !== undefined && trigger.after !== undefined) {
    lines.push(`before: ${String(trigger.before).slice(0, 200)}`)
    lines.push(`after: ${String(trigger.after).slice(0, 200)}`)
  }
  if (trigger.dueAt !== undefined) lines.push(`dueAt: ${trigger.dueAt}`)
  return lines.join('\n')
}

export class WatcherService {
  /**
   * @param {object} options
   * @param {string} [options.stateDir]
   * @param {(sessionId: string, event: object) => Promise<{delivered: boolean, duplicate?: boolean, reason?: string}>} options.deliver
   * @param {number} [options.tickMs=200]
   * @param {(message: string) => void} [options.logger]
   * @param {() => number} [options.now]
   * @param {boolean} [options.autoTick=true]
   * @param {string} [options.webhookHost='127.0.0.1']
   * @param {number} [options.webhookPort=0]
   */
  constructor(options) {
    if (!options || typeof options.deliver !== 'function') throw new Error('WatcherService requires a deliver function')
    this.stateDir = options.stateDir ?? defaultStateDir()
    this.statePath = join(this.stateDir, 'state.json')
    this.deliver = options.deliver
    this.tickMs = options.tickMs ?? 200
    this.logger = options.logger ?? (() => {})
    this.now = options.now ?? (() => Date.now())
    this.autoTick = options.autoTick !== false
    this.webhookHost = options.webhookHost ?? DEFAULT_WEBHOOK_HOST
    this.webhookPort = options.webhookPort ?? 0
    this.watches = new Map()
    this.events = []
    this.fileWatchers = new Map()
    this.timer = null
    this._ticking = null
    this._server = null
    this._serverPort = null
    this._started = false
    this._loading = false
    this.load()
  }

  load() {
    if (this._loading) return
    try {
      if (!existsSync(this.statePath)) return
      const data = JSON.parse(readFileSync(this.statePath, 'utf8'))
      if (!isRecord(data)) return
      for (const raw of Array.isArray(data.watches) ? data.watches : []) {
        if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.sessionId !== 'string') continue
        const watch = { ...raw }
        if (typeof watch.pattern === 'string' && watch.pattern.length > 0) {
          try { watch.patternRegex = new RegExp(watch.pattern, 'm') } catch { watch.patternRegex = undefined }
        }
        delete watch.patternRegexSafe
        this.watches.set(`${watch.sessionId}\u0000${watch.id}`, watch)
      }
      this.events = Array.isArray(data.events) ? data.events.filter(isRecord) : []
    } catch (error) {
      this.logger(`watcher: failed to load state: ${String(error)}`)
    }
  }

  save() {
    if (this._loading) return
    try {
      mkdirSync(this.stateDir, { recursive: true })
      const serializedWatches = [...this.watches.values()].map((watch) => {
        const { patternRegex: _patternRegex, ...rest } = watch
        return rest
      })
      // Never truncate undelivered events: pending events are durable delivery
      // intents. Only already-delivered history is bounded.
      const pending = this.events.filter(event => !event.delivered)
      const delivered = this.events.filter(event => event.delivered).slice(-200)
      const payload = { v: WATCHER_VERSION, savedAt: this.now(), watches: serializedWatches, events: [...pending, ...delivered] }
      const tmp = `${this.statePath}.tmp-${process.pid}`
      writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8')
      renameSync(tmp, this.statePath)
    } catch (error) {
      this.logger(`watcher: failed to save state: ${String(error)}`)
    }
  }

  key(sessionId, id) {
    return `${sessionId}\u0000${id}`
  }

  async start() {
    if (this._started) return this
    this._started = true
    if (this._serverPort === null && this.webhookRequired()) {
      await this.ensureWebhookServer()
    }
    this.armFileWatchers()
    if (this.autoTick && this.timer === null) {
      this.timer = setInterval(() => {
        this.tick().catch(error => this.logger(`watcher: tick failed: ${String(error)}`))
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
    for (const watcher of this.fileWatchers.values()) {
      try { watcher.close() } catch { /* ignore */ }
    }
    this.fileWatchers.clear()
    if (this._ticking !== null) {
      try { await this._ticking } catch { /* ignore */ }
    }
    if (this._server !== null) {
      const server = this._server
      this._server = null
      this._serverPort = null
      await new Promise((resolve) => server.close(() => resolve()))
    }
    this.save()
  }

  webhookRequired() {
    return [...this.watches.values()].some(watch => watch.kind === 'webhook' && watch.status === 'active')
  }

  watchSnapshot(watch) {
    const { patternRegex: _patternRegex, ...rest } = watch
    return toLosslessJson(rest)
  }

  list(sessionId, options = {}) {
    const includeInactive = options.includeInactive === true
    const result = []
    for (const watch of this.watches.values()) {
      if (sessionId !== undefined && watch.sessionId !== sessionId) continue
      if (!includeInactive && watch.status !== 'active') continue
      result.push(this.watchSnapshot(watch))
    }
    result.sort((a, b) => a.createdAt - b.createdAt)
    return result
  }

  get(sessionId, id) {
    const watch = this.watches.get(this.key(sessionId, id))
    return watch ? this.watchSnapshot(watch) : undefined
  }

  nextId(sessionId) {
    let maxOrdinal = 0
    for (const watch of this.watches.values()) {
      if (watch.sessionId !== sessionId) continue
      const match = /^watch-(\d+)$/.exec(watch.id)
      if (match) maxOrdinal = Math.max(maxOrdinal, Number(match[1]))
    }
    return `watch-${maxOrdinal + 1}`
  }

  validateSpec(spec) {
    if (!isRecord(spec)) throw new Error('watch spec must be an object')
    const kind = spec.kind === 'dir' ? 'directory' : spec.kind
    if (!WATCH_KINDS.includes(kind)) throw new Error(`unsupported watch kind "${String(spec.kind)}"`)
    if (typeof spec.target !== 'string' || spec.target.trim().length === 0) throw new Error('watch target must be a non-empty string')
    if (typeof spec.note !== 'string' || spec.note.trim().length === 0) throw new Error('watch note must not be empty')
    if (spec.note.length > MAX_NOTE_LENGTH) throw new Error(`watch note too long (> ${MAX_NOTE_LENGTH})`)
    const maxFires = spec.maxFires === undefined ? 1 : spec.maxFires
    if (!Number.isInteger(maxFires) || maxFires < 1) throw new Error('maxFires must be a positive integer')
    const intervalMs = spec.intervalMs === undefined ? 1000 : spec.intervalMs
    if (typeof intervalMs !== 'number' || !Number.isFinite(intervalMs) || intervalMs < 10) throw new Error('intervalMs must be a number >= 10')
    const cooldownMs = spec.cooldownMs === undefined ? 0 : spec.cooldownMs
    if (typeof cooldownMs !== 'number' || !Number.isFinite(cooldownMs) || cooldownMs < 0) throw new Error('cooldownMs must be a non-negative number')
    if (spec.pattern !== undefined) {
      if (typeof spec.pattern !== 'string' || spec.pattern.length === 0) throw new Error('pattern must be a non-empty string')
      try { new RegExp(spec.pattern, 'm') } catch (error) { throw new Error(`invalid pattern regex: ${String(error)}`) }
    }
    const timeoutMs = spec.timeoutMs
    if (timeoutMs !== undefined && (typeof timeoutMs !== 'number' || !Number.isFinite(timeoutMs) || timeoutMs <= 0)) throw new Error('timeoutMs must be a positive number')
    const expiresAt = spec.expiresAt
    if (expiresAt !== undefined && (typeof expiresAt !== 'number' || !Number.isFinite(expiresAt))) throw new Error('expiresAt must be a millisecond timestamp')
    if (timeoutMs !== undefined && expiresAt !== undefined && this.now() + timeoutMs >= expiresAt) {
      throw new Error('timeoutMs deadline must be earlier than expiresAt')
    }
    if (kind === 'port') parsePortTarget(spec.target)
    return { kind, intervalMs, cooldownMs }
  }

  async register(sessionId, spec) {
    if (typeof sessionId !== 'string' || sessionId.length === 0) throw new Error('sessionId is required')
    const { kind, intervalMs, cooldownMs } = this.validateSpec(spec)
    const now = this.now()
    const watch = {
      id: this.nextId(sessionId),
      sessionId,
      kind,
      target: spec.target,
      note: spec.note,
      name: typeof spec.name === 'string' && spec.name.length > 0 ? spec.name : undefined,
      pattern: spec.pattern,
      patternRegex: spec.pattern !== undefined ? new RegExp(spec.pattern, 'm') : undefined,
      intervalMs,
      cooldownMs,
      maxFires: spec.maxFires === undefined ? 1 : spec.maxFires,
      timeoutMs: spec.timeoutMs,
      timeoutAt: spec.timeoutMs !== undefined ? now + spec.timeoutMs : undefined,
      expiresAt: spec.expiresAt,
      probeTimeoutMs: spec.probeTimeoutMs,
      createdAt: now,
      fireCount: 0,
      lastFiredAt: undefined,
      lastProbeAt: undefined,
      lastSnapshot: undefined,
      lastMatch: false,
      lastState: undefined,
      initialized: false,
      status: 'active',
      webhookToken: kind === 'webhook' ? randomBytes(12).toString('hex') : undefined,
      webhookUrl: undefined,
    }
    if (kind === 'time' || kind === 'timeout') {
      const parsed = this.parseTimeTarget(spec.target, now)
      watch.dueAt = parsed.dueAt
    }
    if (kind === 'webhook') {
      await this.ensureWebhookServer()
      watch.webhookUrl = this.webhookUrlFor(watch.webhookToken)
    }
    this.watches.set(this.key(sessionId, watch.id), watch)
    this.armFileWatchers()
    this.save()
    return this.watchSnapshot(watch)
  }

  parseTimeTarget(target, createdAt) {
    const text = String(target).trim()
    if (/^\d+(\.\d+)?$/.test(text)) {
      const seconds = Number(text)
      return { dueAt: createdAt + Math.max(0, seconds) * 1000 }
    }
    const parsed = Date.parse(text)
    if (!Number.isFinite(parsed)) throw new Error(`invalid time target "${target}" (use seconds from now or an ISO timestamp)`)
    return { dueAt: parsed }
  }

  cancel(sessionId, id, reason = 'cancelled') {
    const watch = this.watches.get(this.key(sessionId, id))
    if (!watch || watch.status !== 'active') return false
    watch.status = 'cancelled'
    watch.retiredReason = reason
    watch.retiredAt = this.now()
    const watcher = this.fileWatchers.get(this.key(sessionId, id))
    if (watcher) {
      try { watcher.close() } catch { /* ignore */ }
      this.fileWatchers.delete(this.key(sessionId, id))
    }
    this.save()
    return true
  }

  status() {
    let active = 0
    let retired = 0
    let cancelled = 0
    for (const watch of this.watches.values()) {
      if (watch.status === 'active') active += 1
      else if (watch.status === 'retired') retired += 1
      else if (watch.status === 'cancelled') cancelled += 1
    }
    const pendingEvents = this.events.filter(event => !event.delivered).length
    return toLosslessJson({
      active,
      retired,
      cancelled,
      total: this.watches.size,
      pendingEvents,
      eventCount: this.events.length,
      webhookUrlBase: this._serverPort !== null ? `http://${this.webhookHost}:${this._serverPort}` : null,
      stateDir: this.stateDir,
    })
  }

  eventsFor(sessionId, options = {}) {
    const pendingOnly = options.pendingOnly === true
    return this.events
      .filter(event => (sessionId === undefined || event.sessionId === sessionId) && (!pendingOnly || !event.delivered))
      .map(event => toLosslessJson(event))
  }

  // ---- webhook server -------------------------------------------------------

  webhookUrlFor(token) {
    if (this._serverPort === null) return undefined
    return `http://${this.webhookHost}:${this._serverPort}/webhook/${token}`
  }

  async ensureWebhookServer() {
    if (this._server !== null) return this._server
    if (this._serverPromise) return this._serverPromise
    this._serverPromise = new Promise((resolve, reject) => {
      const server = createServer((req, res) => {
        this.handleWebhookHttp(req, res).catch((error) => {
          try {
            res.writeHead(500, { 'content-type': 'application/json' })
            res.end(JSON.stringify({ fired: false, error: String(error) }))
          } catch { /* ignore */ }
        })
      })
      server.once('error', (error) => {
        this._serverPromise = null
        reject(error)
      })
      server.listen(this.webhookPort, this.webhookHost, () => {
        this._server = server
        const address = server.address()
        this._serverPort = typeof address === 'object' && address !== null ? address.port : this.webhookPort
        for (const watch of this.watches.values()) {
          if (watch.kind === 'webhook' && watch.status === 'active') watch.webhookUrl = this.webhookUrlFor(watch.webhookToken)
        }
        this._serverPromise = null
        resolve(server)
      })
    })
    return this._serverPromise
  }

  async handleWebhookHttp(req, res) {
    let url
    try { url = new URL(req.url ?? '/', 'http://dsh.local') } catch { url = null }
    if (!url || !url.pathname.startsWith('/webhook/')) {
      res.writeHead(404, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ fired: false, reason: 'not-found' }))
      return
    }
    if ((req.method ?? 'GET') !== 'POST') {
      res.writeHead(405, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ fired: false, reason: 'POST only' }))
      return
    }
    const token = url.pathname.slice('/webhook/'.length)
    const chunks = []
    let total = 0
    for await (const chunk of req) {
      total += chunk.length
      if (total > MAX_BODY_BYTES) {
        res.writeHead(413, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ fired: false, reason: 'payload too large' }))
        return
      }
      chunks.push(chunk)
    }
    const bodyText = Buffer.concat(chunks).toString('utf8')
    let payload = bodyText
    try { payload = JSON.parse(bodyText) } catch { /* keep raw string */ }
    const result = this.injectWebhook(token, payload, { headers: req.headers })
    res.writeHead(result.watchId ? 200 : 404, { 'content-type': 'application/json' })
    res.end(JSON.stringify(result))
  }

  injectWebhook(tokenOrUrl, payload, options = {}) {
    let token = String(tokenOrUrl)
    if (token.includes('/webhook/')) token = token.slice(token.lastIndexOf('/webhook/') + '/webhook/'.length)
    const watch = [...this.watches.values()].find(item => item.kind === 'webhook' && item.webhookToken === token)
    if (!watch) return { fired: false, reason: 'unknown-webhook' }
    if (watch.status !== 'active') return { fired: false, reason: 'watch-inactive', watchId: watch.id }
    const now = this.now()
    const text = typeof payload === 'string' ? payload : JSON.stringify(payload ?? null)
    if (watch.patternRegex && !watch.patternRegex.test(text)) {
      return { fired: false, reason: 'pattern-mismatch', watchId: watch.id }
    }
    if (watch.expiresAt !== undefined && now >= watch.expiresAt) {
      this.retire(watch, 'expired', now)
      return { fired: false, reason: 'expired', watchId: watch.id }
    }
    if (watch.lastFiredAt !== undefined && now - watch.lastFiredAt < watch.cooldownMs) {
      return { fired: false, reason: 'cooldown', watchId: watch.id }
    }
    const event = this.fire(watch, now, {
      kind: 'webhook',
      summary: `webhook POST received (${text.length} chars)`,
      state: `payload ${hashShort(text)}`,
      after: text.slice(0, 240),
    })
    this.save()
    return toLosslessJson({ fired: event !== null, watchId: watch.id, eventId: event?.id, watchIds: [watch.id] })
  }

  // ---- lifecycle helpers ----------------------------------------------------

  armFileWatchers() {
    for (const watch of this.watches.values()) {
      if (watch.status !== 'active') continue
      if (watch.kind !== 'file' && watch.kind !== 'directory') continue
      const key = this.key(watch.sessionId, watch.id)
      if (this.fileWatchers.has(key)) continue
      try {
        if (!existsSync(watch.target)) continue
        const watcher = fsWatch(watch.target, { persistent: false }, () => {
          this.tick().catch(error => this.logger(`watcher: fs.watch tick failed: ${String(error)}`))
        })
        watcher.on('error', () => {
          try { watcher.close() } catch { /* ignore */ }
          this.fileWatchers.delete(key)
        })
        this.fileWatchers.set(key, watcher)
      } catch {
        // Polling fallback covers missing paths and watch limits.
      }
    }
  }

  retire(watch, reason, now) {
    watch.status = 'retired'
    watch.retiredReason = reason
    watch.retiredAt = now
    const key = this.key(watch.sessionId, watch.id)
    const watcher = this.fileWatchers.get(key)
    if (watcher) {
      try { watcher.close() } catch { /* ignore */ }
      this.fileWatchers.delete(key)
    }
    this.save()
  }

  fire(watch, now, trigger) {
    if (watch.status !== 'active') return null
    if (watch.lastFiredAt !== undefined && now - watch.lastFiredAt < watch.cooldownMs) return null
    const fireNumber = watch.fireCount + 1
    const isTimeout = trigger.kind === 'timeout'
    const eventId = isTimeout ? `${watch.id}:timeout` : `${watch.id}:fire-${fireNumber}`
    if (this.events.some(event => event.id === eventId && event.sessionId === watch.sessionId && event.delivered)) return null
    const text = renderEventText(watch, trigger)
    const event = {
      v: 1,
      id: eventId,
      sessionId: watch.sessionId,
      watchId: watch.id,
      watchName: watch.name ?? watch.kind,
      fireNumber,
      kind: watch.kind,
      target: watch.target,
      note: watch.note,
      trigger,
      summary: trigger.summary,
      text,
      state: trigger.state,
      before: trigger.before,
      after: trigger.after,
      time: now,
      delivered: false,
      deliveryAttempts: 0,
    }
    watch.fireCount = fireNumber
    watch.lastFiredAt = now
    this.events.push(event)
    // Do not prune here: pending (undelivered) events must never be dropped.
    // Delivered history is bounded only inside save().
    if (isTimeout || watch.fireCount >= watch.maxFires) {
      this.retire(watch, isTimeout ? 'timeout' : 'max-fires', now)
    } else {
      this.save()
    }
    return event
  }

  async tick() {
    if (this._ticking !== null) return this._ticking
    this._ticking = this._doTick().finally(() => { this._ticking = null })
    return this._ticking
  }

  async _doTick() {
    const now = this.now()
    const active = [...this.watches.values()].filter(watch => watch.status === 'active')
    for (const watch of active) {
      if (watch.expiresAt !== undefined && now >= watch.expiresAt) {
        this.retire(watch, 'expired', now)
        continue
      }
      if (watch.timeoutAt !== undefined && now >= watch.timeoutAt) {
        if (watch.fireCount === 0) {
          const state = watch.lastState ?? 'awaiting first probe'
          this.fire(watch, now, {
            kind: 'timeout',
            summary: `planned deadline reached with no fire (${Math.round(watch.timeoutMs / 1000)}s)`,
            state,
            before: watch.lastSnapshot ?? '',
            after: watch.lastSnapshot ?? '',
          })
        } else {
          this.retire(watch, 'expired', now)
        }
        continue
      }
      if (watch.kind === 'time' || watch.kind === 'timeout') {
        if (now >= watch.dueAt) {
          this.fire(watch, now, {
            kind: 'time',
            summary: `scheduled time reached (${new Date(watch.dueAt).toISOString()})`,
            dueAt: watch.dueAt,
            state: 'due',
          })
        }
        continue
      }
      if (watch.kind === 'webhook') continue
      if (watch.lastProbeAt !== undefined && now - watch.lastProbeAt < watch.intervalMs) continue
      let probe
      try {
        probe = await probeWatch(watch)
      } catch (error) {
        probe = { snapshot: PLACEHOLDER_UNREACHABLE, content: PLACEHOLDER_UNREACHABLE, stateText: `probe error: ${String(error)}` }
      }
      if (watch.status !== 'active') continue
      watch.lastProbeAt = now
      watch.lastState = probe.stateText
      const placeholder = PLACEHOLDERS.has(probe.content)
      const matched = watch.patternRegex !== undefined ? !placeholder && watch.patternRegex.test(probe.content) : false
      const previousSnapshot = watch.lastSnapshot
      let shouldFire = false
      if (!watch.initialized) {
        watch.initialized = true
        if (watch.patternRegex !== undefined) {
          shouldFire = matched
        } else {
          watch.lastSnapshot = probe.snapshot
        }
      } else if (watch.patternRegex !== undefined) {
        shouldFire = !watch.lastMatch && matched
      } else {
        shouldFire = probe.snapshot !== watch.lastSnapshot
      }
      watch.lastMatch = matched
      watch.lastSnapshot = probe.snapshot
      if (shouldFire) {
        this.fire(watch, now, {
          kind: watch.kind,
          summary: watch.patternRegex !== undefined
            ? `pattern matched for ${watch.kind} target`
            : `${watch.kind} target changed`,
          state: probe.stateText,
          before: previousSnapshot ?? '',
          after: probe.snapshot,
        })
      }
      this.armFileWatchers()
    }
    this.save()
    await this.flushPending()
  }

  batchSource(events, batchId) {
    if (events.length === 1) {
      const event = events[0]
      return {
        kind: 'watcher',
        form: 'notice',
        watchId: event.watchId,
        watchName: event.watchName,
        trigger: event.trigger,
        eventId: event.id,
        summary: event.summary,
      }
    }
    const watchIds = [...new Set(events.map(event => event.watchId))]
    const first = events[0]
    const firstWatch = this.watches.get(this.key(first.sessionId, first.watchId))
    return {
      kind: 'watcher',
      form: 'notice',
      watchId: first.watchId,
      watchIds,
      watchName: firstWatch?.name ?? 'batch',
      trigger: first.trigger,
      triggers: events.map(event => ({ watchId: event.watchId, eventId: event.id, trigger: event.trigger })),
      eventId: batchId,
      eventIds: events.map(event => event.id),
      batch: true,
      summary: `${events.length} watcher events (${watchIds.join(', ')})`,
    }
  }

  async flushPending() {
    // Group pending events by their durable delivery id. A batch's id and
    // membership are frozen and persisted BEFORE deliver(); retries reuse the
    // same id and later-arriving events form a separate batch.
    const pendingBySession = new Map()
    for (const event of this.events) {
      if (event.delivered) continue
      const list = pendingBySession.get(event.sessionId) ?? []
      list.push(event)
      pendingBySession.set(event.sessionId, list)
    }
    let assignedAny = false
    for (const [sessionId, events] of pendingBySession) {
      const unassigned = events.filter(event => typeof event.deliveryId !== 'string' || event.deliveryId.length === 0)
      if (unassigned.length === 0) continue
      unassigned.sort((a, b) => a.time - b.time || a.id.localeCompare(b.id))
      const batchId = unassigned.length === 1
        ? unassigned[0].id
        : `watcher-batch:${sessionId}:${hashShort(unassigned.map(event => event.id).join('|'))}`
      for (const event of unassigned) {
        event.deliveryId = batchId
        event.deliveryIntentAt = this.now()
      }
      assignedAny = true
    }
    if (assignedAny) this.save()

    const batches = new Map()
    for (const event of this.events) {
      if (event.delivered) continue
      const key = `${event.sessionId}\u0000${event.deliveryId}`
      const entry = batches.get(key) ?? { sessionId: event.sessionId, batchId: event.deliveryId, events: [] }
      entry.events.push(event)
      batches.set(key, entry)
    }
    const results = []
    for (const { sessionId, batchId, events: batch } of batches.values()) {
      batch.sort((a, b) => a.time - b.time || a.id.localeCompare(b.id))
      const eventPayload = {
        id: batchId,
        dedupeKey: batchId,
        source: this.batchSource(batch, batchId),
        text: batch.map(item => item.text).join('\n\n---\n\n'),
        content: [{ type: 'text', text: batch.map(item => item.text).join('\n\n---\n\n') }],
        target: 'steer',
        meta: { events: batch.map(item => ({ eventId: item.id, watchId: item.watchId, trigger: item.trigger })) },
      }
      for (const event of batch) event.deliveryAttempts = (event.deliveryAttempts ?? 0) + 1
      let result
      try {
        result = await this.deliver(sessionId, eventPayload)
      } catch (error) {
        result = { delivered: false, reason: `deliver threw: ${String(error)}` }
      }
      const ok = result && (result.delivered === true || result.duplicate === true)
      for (const event of batch) {
        if (ok) {
          event.delivered = true
          event.deliveredAt = this.now()
          event.deliveryMessageId = result.messageId
          event.deliveredDuplicate = result.duplicate === true
        } else {
          event.lastDeliveryError = result?.reason ?? 'not delivered'
        }
      }
      results.push({ sessionId, batchId, eventIds: batch.map(item => item.id), ok, result })
      this.save()
    }
    return results
  }
}

export function createWatcherService(options) {
  return new WatcherService(options)
}
