#!/usr/bin/env node
// Build a disposable shadow DSH runtime for the turn-resident package.
// Copies the installed DSH lib + package.json, symlinks dependency packages
// read-only, and replaces only @deepseek-ai/dsh-client-ui-chat with the built
// package from payload/ui/ui-chat. Never writes to the installed DSH tree.
//
// Usage: node make-shadow.mjs --out <shadow-dir> [--dsh-install <dir>] [--ui-chat <dir>]
import { readdirSync, symlinkSync, mkdirSync, cpSync, rmSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { join, resolve } from 'node:path'

function arg(name, fallback) {
  const i = process.argv.indexOf(name)
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : fallback
}
const HERE = new URL('.', import.meta.url).pathname
const PKG_ROOT = resolve(HERE, '..')
function defaultDshInstall() {
  if (process.env.DSH_INSTALL_DIR) return process.env.DSH_INSTALL_DIR
  try {
    return join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), '@deepseek-ai', 'dsh')
  } catch {
    return ''
  }
}
const DSH_ARG = arg('--dsh-install', defaultDshInstall())
if (!DSH_ARG) {
  console.error('DSH install not found; pass --dsh-install <dir> or set DSH_INSTALL_DIR')
  process.exit(2)
}
const DSH = resolve(DSH_ARG)
const UI_CHAT = resolve(arg('--ui-chat', join(PKG_ROOT, 'payload', 'ui', 'ui-chat')))
const SHADOW = resolve(arg('--out', join(PKG_ROOT, 'shadow')))
if (!arg('--out', null)) {
  console.error('usage: make-shadow.mjs --out <shadow-dir> [--dsh-install <dir>] [--ui-chat <dir>]')
  process.exit(2)
}
if (!existsSync(join(DSH, 'package.json'))) throw new Error('DSH install not found: ' + DSH)
if (!existsSync(join(UI_CHAT, 'lib', 'client.js'))) throw new Error('ui-chat build not found: ' + UI_CHAT)
const DSH_NODE_MODULES = existsSync(join(DSH, 'node_modules', '@deepseek-ai')) ? join(DSH, 'node_modules') : resolve(DSH, '..', '..')
const version = JSON.parse(readFileSync(join(DSH, 'package.json'), 'utf8')).version
if (version !== '0.4.0-rc.1') throw new Error(`DSH version pinned to 0.4.0-rc.1, found ${version}`)
const stamp = version + ':' + createHash('sha1').update(readFileSync(join(UI_CHAT, 'lib', 'client.js'))).digest('hex')
const marker = join(SHADOW, '.turn-resident-shadow')
if (existsSync(marker) && readFileSync(marker, 'utf8').trim() === stamp) {
  console.log(JSON.stringify({ ok: true, shadow: SHADOW, version, cached: true }))
  process.exit(0)
}
rmSync(SHADOW, { recursive: true, force: true })
mkdirSync(join(SHADOW, 'node_modules', '@deepseek-ai'), { recursive: true })
cpSync(join(DSH, 'lib'), join(SHADOW, 'lib'), { recursive: true })
cpSync(join(DSH, 'package.json'), join(SHADOW, 'package.json'))
for (const entry of readdirSync(DSH_NODE_MODULES)) {
  if (entry === '@deepseek-ai') continue
  symlinkSync(join(DSH_NODE_MODULES, entry), join(SHADOW, 'node_modules', entry), 'dir')
}
for (const entry of readdirSync(join(DSH_NODE_MODULES, '@deepseek-ai'))) {
  if (entry === 'dsh-client-ui-chat') continue
  if (entry === 'dsh-web-app') {
    cpSync(join(DSH_NODE_MODULES, '@deepseek-ai', entry), join(SHADOW, 'node_modules', '@deepseek-ai', entry), { recursive: true })
    continue
  }
  symlinkSync(join(DSH_NODE_MODULES, '@deepseek-ai', entry), join(SHADOW, 'node_modules', '@deepseek-ai', entry), 'dir')
}
cpSync(UI_CHAT, join(SHADOW, 'node_modules', '@deepseek-ai', 'dsh-client-ui-chat'), { recursive: true, filter: src => !src.includes('/node_modules') })
writeFileSync(marker, stamp + '\n')
console.log(JSON.stringify({ ok: true, shadow: SHADOW, version }))
