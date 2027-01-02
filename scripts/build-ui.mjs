#!/usr/bin/env node
// Rebuild @deepseek-ai/dsh-client-ui-chat (client.js + host index.js) from
// source/ui-chat for DSH 0.4.0-rc.2.
// Requires esbuild (`npm install`) or ESBUILD_MOD pointing at an esbuild module.
// Writes only into payload/ui/ui-chat; never modifies the installed DSH tree.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, copyFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { dirname, join, resolve, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = resolve(HERE, '..')
const SRC_ROOT = join(REPO_ROOT, 'source', 'ui-chat')
const DIST_ROOT = join(REPO_ROOT, 'payload', 'ui', 'ui-chat')
function defaultDshInstall() {
  if (process.env.DSH_INSTALL_DIR) return process.env.DSH_INSTALL_DIR
  try {
    const root = execFileSync('npm', ['root', '-g'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    const candidate = join(root, '@deepseek-ai', 'dsh')
    if (existsSync(join(candidate, 'package.json'))) return candidate
  } catch { /* fall through */ }
  try {
    const bin = execFileSync('sh', ['-c', 'command -v dsh'], { encoding: 'utf8' }).trim()
    if (bin) return resolve(dirname(bin), '..')
  } catch { /* ignore */ }
  return ''
}
const DSH_INSTALL_DIR = defaultDshInstall()
if (!DSH_INSTALL_DIR) throw new Error('DSH install not found; set DSH_INSTALL_DIR')
const DSH = resolve(DSH_INSTALL_DIR)
const esbuild = await import(process.env.ESBUILD_MOD || 'esbuild')

const stylesheets = new Map()
const assetTokens = new Map()
let assetSeq = 0
// 0.4.0-rc.2 installs may be flat (deps beside @deepseek-ai/dsh) or nested.
const DSH_NODE_MODULES = existsSync(join(DSH, 'node_modules'))
  ? join(DSH, 'node_modules')
  : resolve(DSH, '..', '..')
const UPSTREAM_PKG = existsSync(join(DSH_NODE_MODULES, '@deepseek-ai', 'dsh-client-ui-chat'))
  ? join(DSH_NODE_MODULES, '@deepseek-ai', 'dsh-client-ui-chat')
  : join(DSH, 'node_modules', '@deepseek-ai', 'dsh-client-ui-chat')
const UPSTREAM_ASSETS = join(UPSTREAM_PKG, 'lib', 'assets')
function assetUrlFor(sourceName) {
  const existing = [...assetTokens.entries()].find(([, info]) => info.sourceName === sourceName)
  if (existing) return existing[0]
  const base = sourceName.replace(/\.[^.]+$/, '')
  const ext = sourceName.slice(base.length)
  const files = existsSync(UPSTREAM_ASSETS) ? readdirSync(UPSTREAM_ASSETS) : []
  const hashed = files.find(f => f.startsWith(base + '-') && f.endsWith(ext)) || sourceName
  const token = `__DSH_ASSET_${assetSeq++}__`
  const urlPath = `plugins/@deepseek-ai/dsh-client-ui-chat/assets/${encodeURIComponent(hashed)}`
  assetTokens.set(token, { sourceName, hashed, urlPath })
  return token
}
function rewriteCssAssets(css) {
  return css.replace(/url\((['"])\.\.\/assets\/([^'")]+)\1\)/g, (_m, _q, name) => `url(${assetUrlFor(name)})`)
}
function stripGlobal(css) {
  let out = ''
  let i = 0
  while (i < css.length) {
    const idx = css.indexOf(':global(', i)
    if (idx < 0) { out += css.slice(i); break }
    out += css.slice(i, idx)
    let depth = 1
    let j = idx + ':global('.length
    const start = j
    while (j < css.length && depth > 0) {
      if (css[j] === '(') depth++
      else if (css[j] === ')') depth--
      j++
    }
    out += css.slice(start, j - 1)
    i = j
  }
  return out
}
function transformCssModule(source, file) {
  const hash = createHash('sha1').update(relative(SRC_ROOT, file)).digest('hex').slice(0, 8)
  const prefix = `uic_${hash}_`
  const mapping = {}
  let css = rewriteCssAssets(stripGlobal(source))
  css = css.replace(/(^|[^\w-])\.([A-Za-z_][\w-]*)/g, (match, lead, name) => {
    mapping[name] = `${prefix}${name}`
    return `${lead}.${prefix}${name}`
  })
  // Match the official package's stylesheet identity ("src/client/…"), which
  // theme integrations (e.g. dsh-claude-style) use to locate the sheet.
  const key = `src/${relative(SRC_ROOT, file).split('\\').join('/')}`
  stylesheets.set(key, css)
  return mapping
}
const cssPlugin = {
  name: 'dsh-css-modules',
  setup(build) {
    build.onResolve({ filter: /\.module\.css$/ }, args => ({
      path: resolve(args.resolveDir, args.path),
      namespace: 'cssmodule',
    }))
    build.onLoad({ filter: /.*/, namespace: 'cssmodule' }, args => {
      const source = readFileSync(args.path, 'utf8')
      return { contents: `export default ${JSON.stringify(transformCssModule(source, args.path))};\n`, loader: 'js' }
    })
  },
}
const EXTERNALS = new Set([
  '@deepseek-ai/dsh-client-store',
  'react/jsx-runtime',
  'react',
  '@deepseek-ai/dsh-client-ui-primitives/client',
  '@tanstack/react-virtual',
  'react-dom',
])
const externalPlugin = {
  name: 'dsh-client-externals',
  setup(build) {
    build.onResolve({ filter: /^[^./]/ }, args => EXTERNALS.has(args.path)
      ? { path: args.path, external: true }
      : undefined)
  },
}

const result = await esbuild.build({
  entryPoints: [join(SRC_ROOT, 'client', 'index.ts')],
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'browser',
  target: 'es2022',
  jsx: 'automatic',
  sourcemap: false,
  outfile: join(DIST_ROOT, 'lib', 'client.js'),
  plugins: [cssPlugin, externalPlugin],
  nodePaths: [DSH_NODE_MODULES],
  logLevel: 'warning',
})
const outFile = result.outputFiles.find(f => f.path.endsWith('client.js'))
if (!outFile) throw new Error('esbuild produced no client.js')
// Drop build-time file comments so the bundle is environment-independent and
// carries no local absolute paths.
const js = outFile.text.split('\n').filter(line => {
  const t = line.trimStart()
  return !(t.startsWith('//') && (t.includes('cssmodule:') || /\/source\/ui-chat\//.test(t) || /\/(?:mnt|workspace|Users|home)\//.test(t)))
}).join('\n')
function stylesheetExpression(css) {
  const parts = css.split(/(__DSH_ASSET_\d+__)/g).filter(part => part !== '')
  if (parts.length === 1) return JSON.stringify(css)
  return parts.map((part) => {
    const info = assetTokens.get(part)
    if (info === undefined) return JSON.stringify(part)
    return `"url("+context.asset(${JSON.stringify(info.urlPath)})+")"`
  }).join('+')
}
// Minify each stylesheet the way the official package build does, so CSSOM
// selector serialization matches what theme integrations expect.
for (const key of [...stylesheets.keys()].sort()) {
  const minified = await esbuild.transform(stylesheets.get(key), { loader: 'css', minify: true })
  stylesheets.set(key, minified.code.trim())
}
const sheetEntries = [...stylesheets.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([key, css]) =>
  `${JSON.stringify(key)}:{text:context=>${stylesheetExpression(css)}}`).join(',')
const wrapperHead = 'window.__ModuleLoader__.load({id:`@deepseek-ai/dsh-client-ui-chat`,factory:require=>{var module={exports:{}};var exports=module.exports;Object.defineProperty(exports,Symbol.toStringTag,{value:`Module`});'
const wrapperTail = `;return module.exports},meta:()=>({stylesheets:{${sheetEntries}}})});\n`
const buildTag = 'globalThis.__UI_CHAT_BUILD__="turn-resident-ui-patch";'
const output = `${wrapperHead}${buildTag}${js}${wrapperTail}`
mkdirSync(join(DIST_ROOT, 'lib', 'assets'), { recursive: true })
for (const info of assetTokens.values()) {
  const from = join(UPSTREAM_ASSETS, info.hashed)
  if (existsSync(from)) copyFileSync(from, join(DIST_ROOT, 'lib', 'assets', info.hashed))
  else console.warn('missing upstream asset', from)
}
writeFileSync(join(DIST_ROOT, 'lib', 'client.js'), output)

// Host half: rebuild lib/index.js with the added residentProcess setting.
const hostResult = await esbuild.build({
  entryPoints: [join(SRC_ROOT, 'index.ts')],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  target: 'node20',
  outfile: join(DIST_ROOT, 'lib', 'index.js'),
  external: ['@deepseek-ai/schemastery', '@deepseek-ai/cordis'],
  logLevel: 'warning',
})
const hostOut = hostResult.outputFiles.find(f => f.path.endsWith('index.js'))
if (!hostOut) throw new Error('esbuild produced no host index.js')
const hostJs = hostOut.text.split('\n').filter(line => {
  const t = line.trimStart()
  return !(t.startsWith('//') && (/\/source\/ui-chat\//.test(t) || /\/(?:mnt|workspace|Users|home)\//.test(t)))
}).join('\n')
writeFileSync(join(DIST_ROOT, 'lib', 'index.js'), hostJs)
console.log(JSON.stringify({ ok: true, bytes: output.length, hostBytes: hostOut.text.length, stylesheets: stylesheets.size, out: join(DIST_ROOT, 'lib', 'client.js') }))
