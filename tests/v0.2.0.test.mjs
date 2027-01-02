/**
 * Unit tests for dsh-longer-turn v0.2.0 contract, P0/P1/P2 fixes, and
 * decoupled hold-probe / wake-source registration APIs.
 *
 * Run inside DSH:
 *   node --test tests/v0.2.0.test.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const HERE = fileURLToPath(new URL('.', import.meta.url))
const REPO = resolve(HERE, '..')

import {
  createHoldRegistry,
  holdKeyOf,
  resolveSources,
} from '../payload/host/turn-resident/lib/holds.js'
import {
  readPositiveEnvNumber,
  readNonEmptyEnvString,
} from '../payload/host/turn-resident/lib/constants.js'
import { MAIN_POLICY_PROMPT, BUILTIN_ASYNC_WAKE_KINDS } from '../payload/host/turn-resident/lib/prompts.js'

test('registerHoldProbe stores alwaysOwned and autoParkOnly metadata and returns working disposer', () => {
  const fakeCtx = { get: () => undefined, agents: { list: () => [] }, sessions: { get: () => undefined } }
  const reg = createHoldRegistry(fakeCtx)

  const disposeAlways = reg.registerHoldProbe('custom-relay', () => 'pending', { alwaysOwned: true })
  const disposeAutoPark = reg.registerHoldProbe('window-gate', () => 'waiting', { autoParkOnly: true })
  const disposePlain = reg.registerHoldProbe('plain-probe', () => 'active')

  assert.equal(reg.isAlwaysOwnedHoldKey('probe:custom-relay'), true)
  assert.equal(reg.isAutoParkOnlyHoldKey('probe:custom-relay'), false)

  assert.equal(reg.isAutoParkOnlyHoldKey('probe:window-gate'), true)
  assert.equal(reg.isAlwaysOwnedHoldKey('probe:window-gate'), false)

  assert.equal(reg.isAlwaysOwnedHoldKey('probe:plain-probe'), false)
  assert.equal(reg.isAutoParkOnlyHoldKey('probe:plain-probe'), false)

  // Unregistered legacy names are no longer hardcoded.
  assert.equal(reg.isAlwaysOwnedHoldKey('probe:dsh-bridge'), false)
  assert.equal(reg.isAutoParkOnlyHoldKey('probe:cost-gate'), false)

  // Disposer removes only its own registration.
  disposeAlways()
  assert.equal(reg.isAlwaysOwnedHoldKey('probe:custom-relay'), false)
  assert.equal(reg.isAutoParkOnlyHoldKey('probe:window-gate'), true)

  // Replacing same id ignores stale disposer.
  const disposeReplacement = reg.registerHoldProbe('window-gate', () => 'other', { autoParkOnly: false })
  disposeAutoPark()
  assert.equal(reg.holdProbes.has('window-gate'), true)
  assert.equal(reg.isAutoParkOnlyHoldKey('probe:window-gate'), false)
  disposeReplacement()
  assert.equal(reg.holdProbes.has('window-gate'), false)
  disposePlain()
})

test('collectOwnedHolds includes alwaysOwned probes even when present in turn baseline', () => {
  let alwaysLive = true
  let plainLive = true
  const fakeCtx = { get: () => undefined, agents: { list: () => [] }, sessions: { get: () => undefined } }
  const reg = createHoldRegistry(fakeCtx)
  reg.registerHoldProbe('bridge-like', () => (alwaysLive ? 'pending' : null), { alwaysOwned: true })
  reg.registerHoldProbe('baseline-only', () => (plainLive ? 'pending' : null))

  const state = { sessionId: 'sess-1', agent: {}, session: {}, turnBaseline: null }
  reg.captureTurnBaseline(state)
  const owned = reg.collectOwnedHolds(state)
  assert.deepEqual(owned, ['probe:bridge-like:pending'])

  alwaysLive = false
  plainLive = false
  assert.deepEqual(reg.collectOwnedHolds(state), [])
})

test('registerWakeSource manages external wake kinds with disposer and no hardcoded dsh-bridge', () => {
  const fakeCtx = { get: () => undefined, agents: { list: () => [] }, sessions: { get: () => undefined } }
  const reg = createHoldRegistry(fakeCtx)

  assert.equal(BUILTIN_ASYNC_WAKE_KINDS.has('dsh-bridge'), false)
  assert.equal(reg.isRegisteredWakeSource('dsh-bridge'), false)

  const dispose = reg.registerWakeSource('dsh-bridge')
  assert.equal(reg.isRegisteredWakeSource('dsh-bridge'), true)

  dispose()
  assert.equal(reg.isRegisteredWakeSource('dsh-bridge'), false)
})

test('MAIN_POLICY_PROMPT avoids hardcoded external plugin probe names', () => {
  assert.equal(MAIN_POLICY_PROMPT.includes('cost-gate'), false)
  assert.equal(MAIN_POLICY_PROMPT.includes('auto-park-only'), true)
})

test('env helpers prefer LT_* and fall back to TR_* with single deprecation warning', () => {
  const warnings = []
  const warn = (m) => warnings.push(m)
  const prevLt = process.env.LT_TEST_NUM_V020
  const prevTr = process.env.TR_TEST_NUM_V020
  try {
    delete process.env.LT_TEST_NUM_V020
    process.env.TR_TEST_NUM_V020 = '1234'
    assert.equal(readPositiveEnvNumber('LT_TEST_NUM_V020', 'TR_TEST_NUM_V020', warn), 1234)
    assert.equal(readPositiveEnvNumber('LT_TEST_NUM_V020', 'TR_TEST_NUM_V020', warn), 1234)
    assert.equal(warnings.length, 1)

    process.env.LT_TEST_NUM_V020 = '5678'
    assert.equal(readPositiveEnvNumber('LT_TEST_NUM_V020', 'TR_TEST_NUM_V020', warn), 5678)

    delete process.env.LT_TEST_STR_V020
    process.env.TR_TEST_STR_V020 = '/tmp/legacy'
    assert.equal(readNonEmptyEnvString('LT_TEST_STR_V020', 'TR_TEST_STR_V020', warn), '/tmp/legacy')
  } finally {
    if (prevLt === undefined) delete process.env.LT_TEST_NUM_V020
    else process.env.LT_TEST_NUM_V020 = prevLt
    if (prevTr === undefined) delete process.env.TR_TEST_NUM_V020
    else process.env.TR_TEST_NUM_V020 = prevTr
    delete process.env.LT_TEST_STR_V020
    delete process.env.TR_TEST_STR_V020
  }
})

test('kernel patches contain parkInboxOff cleanup, cancel guard, bounded timeline backoff, and no patcher leaks', () => {
  const al = readFileSync(join(REPO, 'payload/kernel/agent-loop-0.4.0-rc.2/lib/index.js'), 'utf8')
  const alPatch = readFileSync(join(REPO, 'payload/kernel/agent-loop-0.4.0-rc.2.patch'), 'utf8')
  assert.match(al, /machine\.parkInboxOff\(\)/)
  assert.match(alPatch, /decision === "force" \|\| \(this\.pendingStop !== null && decision !== "native"\)/)

  const tl = readFileSync(join(REPO, 'payload/kernel/timeline-0.4.0-rc.2/lib/index.js'), 'utf8')
  const tlPatch = readFileSync(join(REPO, 'payload/kernel/timeline-0.4.0-rc.2.patch'), 'utf8')
  const bannedPatcher = ['dsh-plugin', 'patcher'].join('-')
  assert.equal(tl.includes(bannedPatcher), false)
  assert.equal(tl.includes('post-upgrade.sh'), false)
  assert.equal(tlPatch.includes(bannedPatcher), false)
  assert.equal(tl.includes('fails >= 3 ? Infinity'), false)
  assert.match(tl, /15 \* MINUTE_MS/)
  assert.match(tl, /agent\/unparked[\s\S]{0,200}retryFails\.clear\(\)/)
})

test('package.json pins exact engines.dsh 0.4.0-rc.2 and engines.node >=22 with no dead row-locale exports', () => {
  const rootPkg = JSON.parse(readFileSync(join(REPO, 'package.json'), 'utf8'))
  const bundlePkg = JSON.parse(readFileSync(join(REPO, 'plugin-package/dsh-longer-turn/package.json'), 'utf8'))
  assert.equal(rootPkg.version, '0.2.0')
  assert.equal(bundlePkg.version, '0.2.0')
  assert.equal(rootPkg.engines.node, '>=22')
  assert.equal(bundlePkg.engines.node, '>=22')
  assert.equal(rootPkg.engines.dsh, '0.4.0-rc.2')
  assert.equal(bundlePkg.engines.dsh, '0.4.0-rc.2')
  assert.equal('./timeline/locale/*.json' in bundlePkg.exports, false)
  assert.equal('./ui-chat/locale/*.json' in bundlePkg.exports, false)
  assert.equal(existsSync(join(REPO, 'docs/templates')), false)
})

test('turn-watcher uses Map for followupRestorers and cleans up on agent/disposed', () => {
  const watcher = readFileSync(join(REPO, 'payload/host/turn-watcher/plugin/index.js'), 'utf8')
  assert.match(watcher, /new Map\(\)/)
  assert.match(watcher, /agent\/disposed/)
  assert.equal(watcher.includes('DSH 0.3.0-rc.2'), false)
})

test('rollback.sh validates shadow marker before mutating profile and preserves watcher-state unless --purge', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'lt-rb-test-'))
  try {
    const profileDir = join(tmp, 'profiles', 'web')
    const root = join(tmp, 'longer-turn')
    const bk = join(root, 'backups', 't1')
    const watcherState = join(root, 'watcher-state')
    const fakeShadow = join(tmp, 'bad-shadow')
    mkdirSync(profileDir, { recursive: true })
    mkdirSync(bk, { recursive: true })
    mkdirSync(watcherState, { recursive: true })
    mkdirSync(fakeShadow, { recursive: true })
    writeFileSync(join(profileDir, 'package.json'), '{"live":true}\n')
    writeFileSync(join(bk, 'package.json'), '{"orig":true}\n')
    writeFileSync(join(watcherState, 'state.json'), '{"keep":true}\n')
    const state = {
      dshHome: tmp,
      profile: 'web',
      profileDir,
      backupDir: bk,
      hadPackageJson: true,
      hadCordisPatch: false,
      createdLinks: [],
      shadow: fakeShadow,
    }
    writeFileSync(join(root, 'install-state.json'), JSON.stringify(state))

    // Without shadow marker, rollback must fail WITHOUT overwriting profile package.json.
    const bad = spawnSync('bash', [join(REPO, 'scripts/rollback.sh'), '--dsh-home', tmp], { encoding: 'utf8' })
    assert.notEqual(bad.status, 0)
    assert.equal(JSON.parse(readFileSync(join(profileDir, 'package.json'), 'utf8')).live, true)

    // With marker, rollback succeeds and preserves watcher-state by default.
    writeFileSync(join(fakeShadow, '.turn-resident-shadow'), 'ok\n')
    const ok = spawnSync('bash', [join(REPO, 'scripts/rollback.sh'), '--dsh-home', tmp], { encoding: 'utf8' })
    assert.equal(ok.status, 0, ok.stderr)
    assert.equal(JSON.parse(readFileSync(join(profileDir, 'package.json'), 'utf8')).orig, true)
    assert.equal(existsSync(join(watcherState, 'state.json')), true)
    assert.equal(existsSync(join(root, 'install-state.json')), false)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('turn-resident drain/state source keeps turnOpen on global OFF and deduplicates forced-stop records', () => {
  const stateSrc = readFileSync(join(REPO, 'payload/host/turn-resident/lib/state.js'), 'utf8')
  const drainSrc = readFileSync(join(REPO, 'payload/host/turn-resident/lib/drain.js'), 'utf8')
  const cmdSrc = readFileSync(join(REPO, 'payload/host/turn-resident/lib/commands.js'), 'utf8')
  // applyConfigChange must not zero state.turnOpen inside global-disabled block.
  const cfgBlock = stateSrc.slice(stateSrc.indexOf('function applyConfigChange'), stateSrc.indexOf('function emitState'))
  assert.equal(cfgBlock.includes('state.turnOpen = false'), false)
  // handleForcedStop must guard duplicates and preserve existing drainFallbackReason.
  assert.match(drainSrc, /lastForcedStopKey/)
  assert.match(drainSrc, /if \(!state\.drainFallbackReason\)/)
  // handleSessionEvent default branch gates hot-path promote scans.
  assert.match(cmdSrc, /delta\|chunk\|title\|usage\|telemetry\|metrics\|heartbeat\|progress/)
})

test('holdKeyOf and resolveSources handle generic probe keys cleanly', () => {
  assert.equal(holdKeyOf('probe:my-plugin:pending'), 'probe:my-plugin')
  const res = resolveSources(['probe:my-plugin:pending', 'job:j1:running'], ['probe:my-plugin', 'missing'])
  assert.deepEqual(res.bound, ['probe:my-plugin'])
  assert.deepEqual(res.unknown, ['missing'])
})
