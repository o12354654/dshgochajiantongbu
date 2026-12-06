// dsh-go-plugin-sync — compare and apply dsh-go plugin manifests between hosts.
//
// Runs inside the DSH engine on hosts with the dsh-go bridge. The app only draws
// what package.json "dshGo" declares and calls these handlers when tapped.
//
// Channels:
//   - file:   export / import a manifest (workspace or system picker)
//   - relay:  a private Git repo both hosts can reach (push / pull + install)
//   - ssh:    direct SSH from this engine to a remote DSH host (scan / push / pull)
//
// Long operations run as detached shell tasks; the panel reads a status file and
// the log tail. Nothing happens without a tap. No secrets are stored by us:
// SSH uses a key file or agent, Git uses the system credential helper.

import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  accessSync, appendFileSync, constants, existsSync, mkdirSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path'
import { deflateRawSync, inflateRawSync } from 'node:zlib'

export const name = 'dsh-go-plugin-sync'

const MAX_FILES = 300
const MAX_FILE_BYTES = 2 * 1024 * 1024
const MAX_TOTAL_BYTES = 8 * 1024 * 1024
const MANIFEST_V = 1
const MANIFEST_FILE = 'plugin-sync-manifest.json'
const CONFIG_FILE = 'plugin-sync-config.json'
const CODE_PREFIX = 'DSHSYNC1:'
const CODE_BUDGET = 5800
const CODE_MAX = 6000
const MAX_SYNC_PLUGINS = 1000
const TEXT_EXT = new Set(['.js', '.mjs', '.cjs', '.json', '.yml', '.yaml', '.md', '.txt', '.css', '.html', '.svg', '.ts'])
const REL_RE = /^[A-Za-z0-9._@-]+(?:\/[A-Za-z0-9._@-]+)*$/
const PKG_NAME = /^(@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/i
const SAFE_DIR = /^[A-Za-z0-9._-]+$/
const SAFE_PROFILE = /^[a-z0-9-]+$/

const STATE = new Map()
let scanCache = { key: '', at: 0, value: [] }

// ---------------------------------------------------------------- paths

const home = () => process.env.DSH_HOME || join(process.env.HOME || homedir(), '.dsh')
const storeDir = () => join(home(), 'dsh-go', 'plugin-sync')
const pluginsRoot = () => join(home(), 'dsh-go', 'plugins')

/** The desktop host passes the profile it owns as an absolute `.../profiles/<name>` argument. */
function launchedProfileDir() {
  for (const arg of process.argv) {
    if (typeof arg !== 'string') continue
    const dir = resolve(arg)
    if (basename(dirname(dir)) !== 'profiles') continue
    try { if (existsSync(join(dir, 'package.json'))) return dir } catch {}
  }
  return undefined
}

const activeProfileDir = () => process.env.DSH_PROFILE_DIR || launchedProfileDir()
const profileName = () => (activeProfileDir() && basename(activeProfileDir())) || process.env.DSH_PROFILE || 'web'
const profileDir = () => activeProfileDir() || join(home(), 'profiles', profileName())

const importFile = () => join(storeDir(), 'imported.json')
const uiStateFile = () => join(storeDir(), 'ui-state.json')
const relayWorkDir = () => join(storeDir(), 'relay-work')
const relayManifestFile = () => join(storeDir(), 'relay-manifest.json')
const sshManifestFile = () => join(storeDir(), 'ssh-manifest.json')
const pushManifestFile = () => join(storeDir(), 'push-manifest.json')
const remoteScannerFile = () => join(storeDir(), 'scan-remote.cjs')
const taskScriptPath = () => join(storeDir(), 'task.sh')
const taskRunnerPath = () => join(storeDir(), 'task-runner.cjs')
const taskSpecPath = () => join(storeDir(), 'task-spec.json')
const taskLogPath = () => join(storeDir(), 'task.log')
const taskStatusPath = () => join(storeDir(), 'task-status.txt')
const taskTotalPath = () => join(storeDir(), 'task-total.txt')

function readJson(path) {
  try { return JSON.parse(readFileSync(path, 'utf8')) } catch { return undefined }
}

function ensureStore() {
  mkdirSync(storeDir(), { recursive: true })
}

/** UI-only flag: the pending list was cleared by hand. Reset when a new manifest arrives. */
function uiCleared() {
  const raw = readJson(uiStateFile())
  return Boolean(raw && typeof raw.clearedAt === 'string')
}

function clearUiState() {
  try {
    ensureStore()
    writeFileSync(uiStateFile(), JSON.stringify({ clearedAt: new Date().toISOString() }) + '\n')
  } catch {}
}

function resetUiState() {
  try { unlinkSync(uiStateFile()) } catch {}
}

function shQuote(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`
}

function safeName(value) {
  return typeof value === 'string' && (PKG_NAME.test(value) || SAFE_DIR.test(value))
}

/** A single directory name directly under the plugins root. */
function safeDirName(value) {
  return typeof value === 'string' && value !== '.' && value !== '..' && SAFE_DIR.test(value)
}

/** Token used in task log markers; keeps `@@ action name start` one line and inert. */
function markerName(value) {
  return String(value).replace(/[^A-Za-z0-9._@/-]/g, '_').slice(0, 80) || '_'
}

function safeRel(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 200) return false
  if (value.includes('\\') || value.includes('\0') || value.startsWith('/') || value.includes('..')) return false
  return REL_RE.test(value) && TEXT_EXT.has(extname(value).toLowerCase())
}

// ---------------------------------------------------------------- sync code

/** Text files of one plugin directory, relative paths -> contents. */
function readPluginTextFiles(dir) {
  const files = {}
  let total = 0
  const walk = (base, rel, depth) => {
    if (depth > 4 || total > 200_000) return
    let entries
    try { entries = readdirSync(base, { withFileTypes: true }) } catch { return }
    for (const entry of entries) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue
      const full = join(base, entry.name)
      const next = rel ? `${rel}/${entry.name}` : entry.name
      if (entry.isDirectory()) { walk(full, next, depth + 1); continue }
      if (!entry.isFile() || !TEXT_EXT.has(extname(entry.name).toLowerCase())) continue
      let text
      try { text = readFileSync(full, 'utf8') } catch { continue }
      if (text.length > 100_000) continue
      total += text.length
      if (total > 200_000) return
      files[next] = text
    }
  }
  walk(dir, '', 0)
  return files
}

function encodeSyncPayload(payload) {
  return CODE_PREFIX + deflateRawSync(Buffer.from(JSON.stringify(payload), 'utf8')).toString('base64url')
}

/** v3 packs each plugin as a fixed-order array so repeated object keys are not stored. */
function packPluginEntry(entry) {
  const packed = [
    entry.name,
    entry.version,
    entry.hash,
    entry.relDir,
    entry.depSpec,
    entry.kind,
    entry.files && Object.keys(entry.files).length ? entry.files : undefined,
  ]
  while (packed.length && (packed[packed.length - 1] === undefined || packed[packed.length - 1] === null)) packed.pop()
  return packed
}

function unpackPluginEntry(raw) {
  if (Array.isArray(raw)) {
    const [name, version, hash, relDir, depSpec, kind, files] = raw
    return { name, version, hash, relDir, depSpec, kind, files: files || {} }
  }
  return raw
}

/** Compact sync code: manifest + (when it fits) text files of local plugins. */
function buildSyncCode(plugins, host = {}) {
  const entries = plugins
    .filter((plugin) => plugin.name !== name)
    .map((plugin) => ({
      name: plugin.name,
      version: plugin.version,
      hash: plugin.hash,
      relDir: plugin.relDir,
      depSpec: plugin.depSpec,
      kind: plugin.kind || null,
      files: safeDirName(plugin.relDir) && existsSync(plugin.dir)
        ? readPluginTextFiles(plugin.dir)
        : {},
    }))
  if (entries.length === 0) return { error: 'empty' }
  const from = host.dshGo === true ? 'dshgo' : 'web'
  const at = new Date().toISOString()
  const payload = (list) => ({ v: 3, t: 'dsh-go-plugin-sync', from, at, plugins: list.map(packPluginEntry) })
  let code = encodeSyncPayload(payload(entries))
  let withFiles = entries.filter((entry) => Object.keys(entry.files || {}).length > 0).length
  if (code.length > CODE_BUDGET) {
    code = encodeSyncPayload(payload(entries.map(({ files, ...rest }) => rest)))
    withFiles = 0
  }
  if (code.length > CODE_MAX) return { error: 'too-large' }
  return { code, plugins: entries.length, withFiles }
}

function decodeSyncCode(text) {
  const trimmed = String(text || '').trim().replace(/\s+/g, '')
  if (!trimmed.startsWith(CODE_PREFIX)) return { error: '不是同步码' }
  const body = trimmed.slice(CODE_PREFIX.length)
  if (body.length > 100_000) return { error: '同步码太大' }
  let doc
  try {
    doc = JSON.parse(inflateRawSync(Buffer.from(body, 'base64url'), { maxOutputLength: 2 * 1024 * 1024 }).toString('utf8'))
  } catch {
    return { error: '同步码损坏或过大' }
  }
  if (!doc || (doc.v !== 2 && doc.v !== 3) || doc.t !== 'dsh-go-plugin-sync' || !Array.isArray(doc.plugins)) return { error: '同步码版本不对' }
  const plugins = []
  for (const packed of doc.plugins.slice(0, MAX_SYNC_PLUGINS)) {
    const raw = unpackPluginEntry(packed)
    if (!raw || typeof raw.name !== 'string' || !safeName(raw.name)) continue
    const relDir = safeDirName(raw.relDir) ? raw.relDir : null
    const files = {}
    if (raw.files && typeof raw.files === 'object') {
      for (const [rel, content] of Object.entries(raw.files)) {
        if (!safeRel(rel) || typeof content !== 'string' || content.length > 100_000) continue
        files[rel] = content
      }
    }
    plugins.push({
      name: raw.name,
      version: typeof raw.version === 'string' ? raw.version : '0.0.0',
      hash: typeof raw.hash === 'string' ? raw.hash : null,
      relDir,
      depSpec: typeof raw.depSpec === 'string' ? raw.depSpec.slice(0, 200) : null,
      kind: raw.kind === 'native' || raw.kind === 'bundle' || raw.kind === 'both' ? raw.kind : null,
      files,
    })
  }
  if (plugins.length === 0) return { error: '同步码里没有可同步插件' }
  const from = doc.from === 'dshgo' || doc.from === 'web' ? doc.from : null
  return {
    from,
    plugins,
    manifest: {
      v: MANIFEST_V,
      generator: 'dsh-go-plugin-sync',
      exportedAt: typeof doc.at === 'string' ? doc.at : null,
      host: { profile: 'sync-code', from },
      plugins: plugins.map(({ files, ...rest }) => rest),
    },
  }
}

/** Materialize text files for plugins this host does not have yet (never overwrites). */
function writeCodeFiles(decoded) {
  let written = 0
  for (const plugin of decoded.plugins) {
    if (!safeDirName(plugin.relDir) || Object.keys(plugin.files).length === 0) continue
    const dir = join(pluginsRoot(), plugin.relDir)
    if (existsSync(dir)) continue
    try {
      mkdirSync(dir, { recursive: true })
      for (const [rel, content] of Object.entries(plugin.files)) {
        const target = join(dir, rel)
        mkdirSync(dirname(target), { recursive: true })
        writeFileSync(target, content)
      }
      written++
    } catch {}
  }
  return written
}

/** Read the pasted code from a v2 form submit (`event.value.values['data.paste.code']`). */
function codeFromSubmit(value) {
  const values = value?.values
  if (values && typeof values === 'object') {
    const direct = values['data.paste.code']
    if (typeof direct === 'string') return direct.trim()
    for (const candidate of Object.values(values)) {
      if (typeof candidate === 'string' && candidate.trim().startsWith(CODE_PREFIX)) return candidate.trim()
    }
  }
  if (typeof value === 'string') return value.trim()
  return ''
}

/** Decode a sync code, materialize files, and preselect double-end plugins missing here. */
function applySyncCode(scope, text, sourceName, host = {}) {
  const decoded = decodeSyncCode(text)
  if (decoded.error) return { error: decoded.error }
  const state = stateFor(scope)
  state.manifest = decoded.manifest
  state.manifestSource = { kind: 'code', from: decoded.from }
  state.importedAt = new Date().toISOString()
  state.sourceName = sourceName
  state.showAll = false
  persistImported(state)
  resetUiState()
  writeCodeFiles(decoded)
  const rows = diffRows(localPlugins(), state.manifest, state.manifestSource, host)
  const selected = preselectRows(state, host)
  return {
    count: decoded.manifest.plugins.length,
    selected,
    installable: rows.filter((row) => row.action === 'install').length,
  }
}

// ---------------------------------------------------------------- config

function expandHome(value) {
  if (typeof value !== 'string' || value === '') return ''
  if (value === '~') return process.env.HOME || '/root'
  if (value.startsWith('~/')) return join(process.env.HOME || '/root', value.slice(2))
  return value
}

function normalizeConfig(raw) {
  const relay = raw?.relay && typeof raw.relay === 'object' ? raw.relay : {}
  const ssh = raw?.ssh && typeof raw.ssh === 'object' ? raw.ssh : {}
  const port = Number(ssh.port)
  const profile = typeof ssh.profile === 'string' && SAFE_PROFILE.test(ssh.profile) ? ssh.profile : profileName()
  return {
    relay: {
      repo: typeof relay.repo === 'string' ? relay.repo.trim() : '',
      branch: typeof relay.branch === 'string' && relay.branch.trim() !== '' ? relay.branch.trim() : 'main',
      dir: typeof relay.dir === 'string' && SAFE_DIR.test(relay.dir) ? relay.dir : 'dsh-go-plugins',
    },
    ssh: {
      host: typeof ssh.host === 'string' ? ssh.host.trim() : '',
      port: Number.isInteger(port) && port > 0 && port < 65536 ? port : 22,
      user: typeof ssh.user === 'string' ? ssh.user.trim() : '',
      identity: typeof ssh.identity === 'string' ? expandHome(ssh.identity.trim()) : '',
      remoteHome: typeof ssh.remoteHome === 'string' && ssh.remoteHome.trim() !== '' ? ssh.remoteHome.trim() : '~/.dsh',
      dshPath: typeof ssh.dshPath === 'string' && ssh.dshPath.trim() !== '' ? ssh.dshPath.trim() : 'dsh',
      nodePath: typeof ssh.nodePath === 'string' && ssh.nodePath.trim() !== '' ? ssh.nodePath.trim() : 'node',
      profile,
    },
  }
}

function loadConfig(ctx, scope) {
  const candidates = []
  const ws = writableDir(ctx, scope)
  if (ws) candidates.push(join(ws, CONFIG_FILE))
  candidates.push(join(storeDir(), CONFIG_FILE))
  for (const path of candidates) {
    const raw = readJson(path)
    if (raw && typeof raw === 'object') return normalizeConfig(raw)
  }
  return normalizeConfig({})
}

function configTemplate() {
  return JSON.stringify({
    relay: { repo: 'https://github.com/you/dsh-plugins.git', branch: 'main', dir: 'dsh-go-plugins' },
    ssh: { host: '192.168.1.10', port: 22, user: 'root', identity: '', remoteHome: '~/.dsh', dshPath: 'dsh', nodePath: 'node', profile: 'web' },
  }, null, 2) + '\n'
}

// ---------------------------------------------------------------- local scan

function collectFiles(root, out, depth = 0) {
  if (depth > 6 || out.length >= MAX_FILES) return
  let entries
  try { entries = readdirSync(root, { withFileTypes: true }) } catch { return }
  for (const entry of entries) {
    if (out.length >= MAX_FILES) return
    const full = join(root, entry.name)
    if (entry.isDirectory()) collectFiles(full, out, depth + 1)
    else if (entry.isFile()) out.push(full)
  }
}

function shortHash(dir) {
  const hash = createHash('sha256')
  try { hash.update(readFileSync(join(dir, 'package.json'))) } catch { return null }
  const files = []
  collectFiles(join(dir, 'lib'), files)
  files.sort()
  let total = 0
  for (const file of files) {
    let bytes
    try { bytes = readFileSync(file) } catch { continue }
    if (bytes.length > MAX_FILE_BYTES) continue
    total += bytes.length
    if (total > MAX_TOTAL_BYTES) break
    hash.update(relative(dir, file).split(sep).join('/'))
    hash.update('\0')
    hash.update(bytes)
    hash.update('\0')
  }
  return hash.digest('hex').slice(0, 16)
}

/** A syncable plugin: a dsh-go native plugin or a Cordis bundle (official bundles excluded). */
function syncablePkg(pkg) {
  if (!pkg || typeof pkg.name !== 'string') return false
  if (pkg.name === name || pkg.name.startsWith('@deepseek-ai/')) return false
  const native = pkg.dshGo && typeof pkg.dshGo === 'object'
  const bundle = pkg.dsh && typeof pkg.dsh === 'object' && pkg.dsh.bundle
  return Boolean(native || bundle)
}

function titleOf(pkg) {
  const title = pkg?.dshGo?.title
  if (typeof title === 'string') return title
  if (title && typeof title === 'object') return title.zh || title.en || ''
  return typeof pkg?.displayName === 'string' ? pkg.displayName : ''
}

function pluginKind(pkg) {
  const native = Boolean(pkg?.dshGo && typeof pkg.dshGo === 'object')
  const bundle = Boolean(pkg?.dsh && typeof pkg.dsh === 'object' && pkg.dsh.bundle)
  if (native && bundle) return 'both'
  if (native) return 'native'
  if (bundle) return 'bundle'
  return null
}

function makeEntry(pkg, dir, relDir, depSpec) {
  return {
    name: pkg.name,
    version: typeof pkg.version === 'string' ? pkg.version : '0.0.0',
    title: titleOf(pkg).slice(0, 40),
    hash: shortHash(dir),
    relDir: relDir || null,
    depSpec: depSpec || null,
    kind: pluginKind(pkg),
    dir,
    installed: false,
  }
}

function scanSourcePlugins() {
  const root = pluginsRoot()
  const out = []
  let entries
  try { entries = readdirSync(root, { withFileTypes: true }) } catch { return out }
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue
    const dir = join(root, entry.name)
    const pkg = readJson(join(dir, 'package.json'))
    if (!syncablePkg(pkg)) continue
    out.push(makeEntry(pkg, dir, entry.name, null))
  }
  return out
}

function scanInstalledPlugins() {
  const profile = readJson(join(profileDir(), 'package.json'))
  const deps = profile?.dependencies
  if (!deps || typeof deps !== 'object') return []
  const out = []
  for (const [dep, spec] of Object.entries(deps)) {
    const dir = join(profileDir(), 'node_modules', dep)
    const pkg = readJson(join(dir, 'package.json'))
    if (!syncablePkg(pkg)) continue
    let relDir = null
    if (typeof spec === 'string' && (spec.startsWith('link:') || spec.startsWith('file:'))) {
      const raw = spec.slice(spec.indexOf(':') + 1)
      const rel = relative(pluginsRoot(), resolve(profileDir(), raw))
      if (rel && !rel.startsWith('..') && !rel.startsWith(sep) && !rel.includes('\0')) relDir = rel
    }
    const entry = makeEntry(pkg, dir, relDir, spec)
    entry.installed = true
    out.push(entry)
  }
  return out
}

function localPlugins() {
  const map = new Map()
  for (const plugin of scanSourcePlugins()) map.set(plugin.name, plugin)
  for (const plugin of scanInstalledPlugins()) {
    const previous = map.get(plugin.name)
    if (previous) {
      previous.installed = true
      previous.depSpec = plugin.depSpec
      if (!previous.relDir) previous.relDir = plugin.relDir
    } else {
      map.set(plugin.name, plugin)
    }
  }
  return [...map.values()]
}

function localPluginsCached() {
  const key = home()
  if (scanCache.key === key && Date.now() - scanCache.at < 2000) return scanCache.value
  const value = localPlugins()
  scanCache = { key, at: Date.now(), value }
  return value
}

// ---------------------------------------------------------------- manifest

function buildManifest(plugins) {
  return {
    v: MANIFEST_V,
    generator: 'dsh-go-plugin-sync',
    exportedAt: new Date().toISOString(),
    host: { profile: profileName() },
    plugins: plugins.map((plugin) => ({
      name: plugin.name,
      version: plugin.version,
      title: plugin.title,
      hash: plugin.hash,
      relDir: plugin.relDir,
      depSpec: plugin.depSpec,
      kind: plugin.kind || null,
      installed: plugin.installed === true,
    })),
  }
}

function validManifest(doc) {
  if (!doc || typeof doc !== 'object' || doc.v !== MANIFEST_V || !Array.isArray(doc.plugins)) return undefined
  const plugins = []
  for (const raw of doc.plugins.slice(0, MAX_SYNC_PLUGINS)) {
    if (!raw || typeof raw !== 'object' || typeof raw.name !== 'string' || raw.name.length > 120) continue
    if (raw.name === name) continue
    plugins.push({
      name: raw.name,
      version: typeof raw.version === 'string' ? raw.version : '0.0.0',
      title: typeof raw.title === 'string' ? raw.title.slice(0, 40) : '',
      hash: typeof raw.hash === 'string' ? raw.hash.slice(0, 64) : null,
      relDir: safeDirName(raw.relDir) ? raw.relDir : null,
      kind: raw.kind === 'native' || raw.kind === 'bundle' || raw.kind === 'both' ? raw.kind : null,
      depSpec: typeof raw.depSpec === 'string' ? raw.depSpec.slice(0, 200) : null,
      installed: raw.installed === true,
    })
  }
  return {
    v: MANIFEST_V,
    generator: 'dsh-go-plugin-sync',
    exportedAt: typeof doc.exportedAt === 'string' ? doc.exportedAt : null,
    host: doc.host && typeof doc.host === 'object' ? { profile: String(doc.host.profile ?? '') } : undefined,
    plugins,
  }
}

/** A plain `name@version` registry spec, when the manifest has no local files. */
function registrySpecOf(remote) {
  const version = String(remote?.version || '')
  if (!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(version)) return null
  const spec = remote?.depSpec
  if (typeof spec === 'string' && spec !== '') {
    if (/^(file:|link:|workspace:|portal:|exec:|git\+|github:|https?:|\.{0,2}\/|~\/)/i.test(spec)) return null
  }
  return `${remote.name}@${version}`
}

/** Same end = the code was exported by this host type. Same-end sync needs no kind judgment. */
function isSameTrack(source, host) {
  const localEnd = host.dshGo === true ? 'dshgo' : 'web'
  const from = source?.from
  if (from === 'dshgo' || from === 'web') return from === localEnd
  // Relay / SSH are computer↔computer channels (no cross-end ambiguity).
  if (source?.kind === 'relay' || source?.kind === 'ssh') return localEnd === 'web'
  // Legacy sync code with no `from`, or a file manifest: stay conservative.
  return false
}

/** A clean install target when the local copy is at a different version: the
 *  registry, an SSH pull, or a relay dir. A code/file `localDir` is NOT used
 *  here — it would point at the stale local copy that writeCodeFiles refused to
 *  overwrite, so an "install" from it would reinstall the old version. */
function remoteUpgradeTarget(source, remote, remoteDir) {
  if (source?.kind === 'ssh') {
    if (safeDirName(remote.relDir)) return { action: 'pull', localDir: null, registrySpec: null }
    const registrySpec = registrySpecOf(remote)
    return registrySpec ? { action: 'install', localDir: null, registrySpec } : { action: null, localDir: null, registrySpec: null }
  }
  if (source?.kind === 'relay') {
    const localDir = join(source.pluginsDir, remoteDir)
    if (existsSync(join(localDir, 'package.json'))) return { action: 'install', localDir, registrySpec: null }
  }
  const registrySpec = registrySpecOf(remote)
  return registrySpec ? { action: 'install', localDir: null, registrySpec } : { action: null, localDir: null, registrySpec: null }
}

function diffRows(local, manifest, source, host = {}) {
  const nativeHost = host.dshGo === true
  const sameTrack = isSameTrack(source, host)
  const localByName = new Map(local.map((plugin) => [plugin.name, plugin]))
  const manifestByName = new Map((manifest?.plugins ?? []).map((plugin) => [plugin.name, plugin]))
  const rows = []
  for (const remote of manifest?.plugins ?? []) {
    const here = localByName.get(remote.name)
    const remoteDir = remote.relDir || remote.name
    const kind = remote.kind || here?.kind || null
    // Same end: types are naturally consistent, so skip cross-end hints entirely.
    // Cross end: keep the neutral hint so the user can try a plugin manually.
    const from = source?.from || null
    const crossEnd = !sameTrack
    if (!nativeHost && kind === 'native') {
      rows.push({ name: remote.name, version: remote.version, remoteVersion: remote.version, status: 'native-only', action: null, kind, from })
      continue
    }
    if (!here) {
      let action = null
      let localDir = null
      let registrySpec = null
      if (source?.kind === 'ssh') {
        if (safeDirName(remote.relDir)) {
          action = 'pull'
        } else {
          registrySpec = registrySpecOf(remote)
          if (registrySpec) action = 'install'
        }
      } else {
        if (source?.kind === 'relay') localDir = join(source.pluginsDir, remoteDir)
        else if (remote.relDir) localDir = join(pluginsRoot(), remote.relDir)
        if (localDir && existsSync(join(localDir, 'package.json'))) {
          action = 'install'
        } else {
          localDir = null
          registrySpec = registrySpecOf(remote)
          if (registrySpec) action = 'install'
        }
      }
      rows.push({
        name: remote.name,
        version: remote.version,
        remoteVersion: remote.version,
        status: action ? 'installable' : 'missing',
        action,
        kind,
        from,
        crossEnd,
        localDir,
        registrySpec,
        dirName: remoteDir,
      })
      continue
    }
    const same = (!remote.hash || !here.hash || remote.hash === here.hash) && remote.version === here.version
    if (!same) {
      const target = remoteUpgradeTarget(source, remote, remoteDir)
      rows.push({ name: here.name, version: here.version, remoteVersion: remote.version, status: 'conflict', action: target.action, kind, from, crossEnd, localDir: target.localDir, registrySpec: target.registrySpec, dirName: remoteDir })
    } else if (!here.installed) {
      rows.push({ name: here.name, version: here.version, status: 'install', action: 'install', kind, from, crossEnd, localDir: here.dir })
    } else {
      rows.push({ name: here.name, version: here.version, status: 'same', action: null, kind, from, crossEnd })
    }
  }
  for (const here of local) {
    if (manifestByName.has(here.name)) continue
    if (source?.kind === 'ssh') {
      if (safeDirName(here.relDir)) {
        rows.push({ name: here.name, version: here.version, status: 'push', action: 'push', kind: here.kind || null, dirName: here.relDir })
      } else {
        const registrySpec = registrySpecOf({ name: here.name, version: here.version })
        rows.push(registrySpec
          ? { name: here.name, version: here.version, status: 'push', action: 'push-npm', kind: here.kind || null, registrySpec }
          : { name: here.name, version: here.version, status: 'extra', action: null, kind: here.kind || null })
      }
    } else {
      rows.push({ name: here.name, version: here.version, status: 'extra', action: null, kind: here.kind || null })
    }
  }
  const order = { conflict: 0, installable: 1, install: 2, push: 3, extra: 4, missing: 5, same: 6, 'native-only': 7, 'web-only': 8 }
  rows.sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9) || a.name.localeCompare(b.name))
  return rows
}

/** Auto-select missing plugins: all on the same track, only dual-end (both) across tracks. */
function preselectRows(state, host = {}) {
  const rows = diffRows(localPlugins(), state.manifest, state.manifestSource, host)
  const names = new Set((state.manifest?.plugins ?? []).map((plugin) => plugin.name))
  const sameTrack = isSameTrack(state.manifestSource, host)
  state.selected.clear()
  for (const row of rows) {
    if (!names.has(row.name)) continue
    if (!sameTrack && row.kind !== 'both') continue
    if (!row.action) continue
    const selectable = sameTrack
      ? (row.status === 'installable' || row.status === 'install')
      : row.status === 'installable'
    if (selectable) state.selected.add(row.name)
  }
  return state.selected.size
}

// ---------------------------------------------------------------- state

function stateKey(scope) {
  return scope?.sessionId || 'global'
}

function loadImported() {
  const raw = readJson(importFile())
  const manifest = raw ? validManifest(raw.manifest) : undefined
  const usable = manifest && manifest.plugins.length > 0 ? manifest : null
  const saved = usable && raw?.manifestSource && typeof raw.manifestSource === 'object' ? raw.manifestSource : null
  const kind = saved && (saved.kind === 'code' || saved.kind === 'relay' || saved.kind === 'ssh' || saved.kind === 'file')
    ? saved.kind
    : 'file'
  const manifestSource = usable
    ? {
        kind,
        ...(saved?.from === 'dshgo' || saved?.from === 'web' ? { from: saved.from } : {}),
        ...(typeof saved?.pluginsDir === 'string' ? { pluginsDir: saved.pluginsDir } : {}),
      }
    : null
  return {
    manifest: usable,
    manifestSource,
    importedAt: typeof raw?.importedAt === 'string' ? raw.importedAt : null,
    sourceName: typeof raw?.sourceName === 'string' ? raw.sourceName.slice(0, 120) : null,
    selected: new Set(),
    showAll: false,
    lastExportPath: null,
    lastPastedCode: null,
    relayLoadedAt: 0,
    sshLoadedAt: 0,
  }
}

function stateFor(scope) {
  const key = stateKey(scope)
  let state = STATE.get(key)
  if (!state) {
    state = loadImported()
    STATE.set(key, state)
  }
  return state
}

function persistImported(state) {
  try {
    ensureStore()
    writeFileSync(importFile(), JSON.stringify({
      importedAt: state.importedAt,
      sourceName: state.sourceName,
      manifest: state.manifest,
      manifestSource: state.manifestSource,
    }, null, 2) + '\n')
  } catch {}
}

function loadManifestFrom(path, kind, pluginsDir) {
  try {
    const stat = statSync(path)
    return { manifest: validManifest(readJson(path)), mtime: stat.mtimeMs, source: { kind, pluginsDir } }
  } catch {
    return null
  }
}

/** Refresh the state manifest from relay / ssh results when those files are newer. */
function refreshManifests(state, cfg, host = {}) {
  const relay = loadManifestFrom(relayManifestFile(), 'relay', join(relayWorkDir(), cfg.relay.dir, 'plugins'))
  if (relay?.manifest && relay.manifest.plugins.length > 0 && relay.mtime > state.relayLoadedAt) {
    state.manifest = relay.manifest
    state.manifestSource = relay.source
    state.importedAt = relay.manifest.exportedAt
    state.sourceName = 'Git 中转'
    state.showAll = false
    state.relayLoadedAt = relay.mtime
    preselectRows(state, host)
  }
  const ssh = loadManifestFrom(sshManifestFile(), 'ssh', null)
  if (ssh?.manifest && ssh.manifest.plugins.length > 0 && ssh.mtime > state.sshLoadedAt) {
    state.manifest = ssh.manifest
    state.manifestSource = ssh.source
    state.importedAt = ssh.manifest.exportedAt
    state.sourceName = 'SSH 远端'
    state.showAll = false
    state.sshLoadedAt = ssh.mtime
    preselectRows(state, host)
  }
}

// ---------------------------------------------------------------- run status

function readTaskStatus() {
  try {
    const parts = readFileSync(taskStatusPath(), 'utf8').trim().split(/\s+/)
    const started = Number(parts[1]) || 0
    if (parts[0] === 'running') return { running: true, startedAt: started * 1000, kind: parts[2] || '', pid: Number(parts[3]) || 0 }
    if (parts[0] === 'done') {
      const failed = Number(parts[2]) || 0
      return { running: false, finishedAt: started * 1000, failed, kind: parts[3] || '', ok: failed === 0 }
    }
  } catch {}
  return null
}

function readLogTail(max = 4) {
  try {
    const lines = readFileSync(taskLogPath(), 'utf8').trim().split('\n').filter(Boolean)
    return lines.slice(-max).map((line) => line.length > 120 ? `${line.slice(0, 120)}…` : line)
  } catch {
    return []
  }
}

/** The item currently running: last `@@ start` without a matching `ok`/`fail`. */
function readTaskCurrent() {
  let text
  try { text = readFileSync(taskLogPath(), 'utf8') } catch { return undefined }
  let current
  for (const raw of text.split('\n')) {
    const marker = /^@@ (\S+) (\S+) (start|ok|fail)$/.exec(raw)
    if (!marker) continue
    const [, action, name, phase] = marker
    if (phase === 'start') current = { action, name }
    else if (current && current.action === action && current.name === name) current = undefined
  }
  return current
}

/** Per-item results of the last task, parsed from `@@ action name start|ok|fail` markers. */
function readTaskResults() {
  let text
  try { text = readFileSync(taskLogPath(), 'utf8') } catch { return [] }
  const results = []
  let current
  for (const raw of text.split('\n')) {
    const marker = /^@@ (\S+) (\S+) (start|ok|fail)$/.exec(raw)
    if (marker) {
      const [, action, name, phase] = marker
      if (phase === 'start') {
        current = { action, name, lines: [] }
        continue
      }
      if (current && current.action === action && current.name === name) {
        const targetLine = current.lines.find((line) => line.startsWith('target '))
        const hintLine = current.lines.find((line) => line.startsWith('原因：'))
        const others = current.lines.filter((line) => line.trim() !== '' && !line.startsWith('target ') && !line.startsWith('原因：') && !line.startsWith('stop '))
        const parts = [targetLine, hintLine]
        if (!hintLine && others.length > 0) parts.push(others[others.length - 1])
        results.push({
          action,
          name,
          ok: phase === 'ok',
          message: phase === 'fail'
            ? (parts.filter(Boolean).join(' ').slice(-200) || current.lines.slice(-3).join(' ').slice(-200))
            : '',
        })
        current = undefined
      }
      continue
    }
    if (current) current.lines.push(raw.trim())
  }
  return results
}

// ---------------------------------------------------------------- task runner

/** How many items the current/last task planned to process (0 when unknown). */
function readTaskTotal() {
  try {
    const count = Number(readFileSync(taskTotalPath(), 'utf8').trim())
    return Number.isFinite(count) && count > 0 ? count : 0
  } catch {
    return 0
  }
}

/** "12 秒" / "2 分 05 秒" — coarse on purpose; progress refreshes on demand. */
function elapsedText(seconds, en) {
  if (seconds < 60) return en ? `${seconds}s` : `${seconds} 秒`
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return en ? `${minutes}m${rest}s` : `${minutes} 分 ${rest} 秒`
}

/** A task with no recorded pid (in-process install loop) is trusted only up to
 *  this ceiling — the worst single item is ~10 min manager timeout + 15 min CLI
 *  fallback, so 30 min covers it; a pid-carrying task is judged by pid liveness. */
const TASK_STALE_MS = 30 * 60 * 1000

function taskRunning() {
  const status = readTaskStatus()
  if (!status?.running) return false
  if (Date.now() - status.startedAt >= TASK_STALE_MS) return false
  if (status.pid > 0) {
    // The status file still says `running` but the process is gone: the task
    // died without writing `done` (spawn failure, hard kill, crash). Treat it
    // as finished so a new task can start instead of being blocked.
    try { process.kill(status.pid, 0); return true } catch { return false }
  }
  return true
}

/** Per-run token: cancelling marks the current run so it can never write into the next task. */
let installRun = 0
let cancelledRun = -1
/** The in-flight `runCliInstall` child, so stopTask can kill the CLI fallback. */
let activeInstallChild = null

/** Kill the running task (its status line carries the pid) and mark it cancelled. */
function stopTask() {
  const status = readTaskStatus()
  if (!status?.running) return { ok: false, error: '没有在运行的任务' }
  const pid = Number(status.pid) || 0
  if (pid > 0) {
    try {
      if (process.platform === 'win32') {
        spawn('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' })
      } else {
        try { process.kill(-pid, 'SIGTERM') } catch { try { process.kill(pid, 'SIGTERM') } catch {} }
      }
    } catch {}
  }
  if (activeInstallChild) {
    try { activeInstallChild.kill() } catch {}
    activeInstallChild = null
  }
  cancelledRun = installRun
  const current = readTaskCurrent()
  try {
    let note = '任务被用户取消\n'
    note += `stop ${Math.floor(Date.now() / 1000)}\n`
    if (current) note += `@@ ${current.action} ${current.name} fail\n`
    appendFileSync(taskLogPath(), note)
  } catch {}
  const failed = readTaskResults().filter((result) => !result.ok).length
  const stoppedFailed = status.kind === 'install' ? Math.max(1, failed) : failed
  try {
    writeFileSync(taskStatusPath(), `done ${Math.floor(Date.now() / 1000)} ${stoppedFailed} ${status.kind || 'apply'}\n`)
  } catch {}
  return { ok: true, pid }
}

/** Start one background task; returns `{ ok }` or an explanation of why it did not start. */
function startTask(kind, lines, win) {
  if (taskRunning()) return { ok: false, error: '已有任务在运行，等它结束再试' }
  ensureStore()
  try { writeFileSync(taskTotalPath(), '0\n') } catch {}
  if (process.platform === 'win32') return startWindowsTask(kind, win)
  const script = [
    '#!/bin/sh',
    `LOG=${shQuote(taskLogPath())}`,
    `STATUS=${shQuote(taskStatusPath())}`,
    `PROFILE=${shQuote(profileName())}`,
    'DSH_BIN="${DSH_BIN:-$(command -v dsh || echo /usr/local/bin/dsh)}"',
    'TIMEOUT=""; if command -v timeout >/dev/null 2>&1; then TIMEOUT="timeout 600"; fi',
    ': > "$LOG"',
    `echo "running $(date +%s) ${kind} $$" > "$STATUS"`,
    'failed=0',
    'say() { echo "$@" >> "$LOG"; }',
    ...lines,
    `echo "done $(date +%s) $failed ${kind}" > "$STATUS"`,
  ].join('\n') + '\n'
  writeFileSync(taskScriptPath(), script, { mode: 0o755 })
  writeFileSync(taskStatusPath(), `running ${Math.floor(Date.now() / 1000)} ${kind}\n`)
  const child = spawn('/bin/sh', [taskScriptPath()], { detached: true, stdio: 'ignore', env: process.env })
  child.on('error', (error) => {
    try {
      appendFileSync(taskLogPath(), `启动任务失败：${String(error?.message || error)}\n`)
      writeFileSync(taskStatusPath(), `done ${Math.floor(Date.now() / 1000)} 1 ${kind}\n`)
    } catch {}
  })
  child.unref()
  return { ok: true }
}

/** `dsh` entry point that also works from a packaged Windows runtime. */
function dshCommand() {
  const entry = typeof process.argv[1] === 'string' ? process.argv[1] : ''
  if (/\.(?:c|m)?js$/i.test(entry)) return { command: process.execPath, args: [entry] }
  const bin = process.env.DSH_BIN || ''
  if (/\.(?:c|m)?js$/i.test(bin)) return { command: process.execPath, args: [bin] }
  if (bin) return { command: bin, args: [] }
  return { command: process.execPath, args: [entry] }
}

/** Windows has no `/bin/sh`; install jobs run through Node instead of the POSIX task script. */
function startWindowsTask(kind, win) {
  const installs = kind === 'apply' && Array.isArray(win?.installs)
    ? win.installs.filter((job) => job && typeof job.name === 'string' && typeof job.target === 'string' && job.target !== '')
    : []
  if (kind === 'apply' && (win?.other || 0) > 0) {
    return { ok: false, error: 'Windows 上暂不支持 SSH 推/拉，请先只选安装项' }
  }
  if (installs.length === 0) return { ok: false, error: 'Windows 上暂不支持 Git 中转 / SSH，请用同步码安装' }
  const dsh = dshCommand()
  const spec = {
    kind,
    log: taskLogPath(),
    status: taskStatusPath(),
    items: installs.map((job) => ({
      action: 'install',
      name: markerName(job.name),
      commands: [{ command: dsh.command, args: [...dsh.args, 'plugin', '--profile', profileName(), 'add', job.target] }],
    })),
  }
  writeFileSync(taskRunnerPath(), windowsTaskRunnerSource())
  writeFileSync(taskSpecPath(), JSON.stringify(spec, null, 2) + '\n')
  writeFileSync(taskLogPath(), '')
  writeFileSync(taskStatusPath(), `running ${Math.floor(Date.now() / 1000)} ${kind}\n`)
  try {
    const child = spawn(process.execPath, [taskRunnerPath(), taskSpecPath()], { detached: true, stdio: 'ignore', env: process.env })
    child.on('error', (error) => {
      try {
        appendFileSync(taskLogPath(), `启动任务失败：${String(error?.message || error)}\n`)
        writeFileSync(taskStatusPath(), `done ${Math.floor(Date.now() / 1000)} ${installs.length} ${kind}\n`)
      } catch {}
    })
    child.unref()
  } catch (error) {
    writeFileSync(taskStatusPath(), `done ${Math.floor(Date.now() / 1000)} ${installs.length} ${kind}\n`)
    return { ok: false, error: `启动安装任务失败：${String(error?.message || error)}` }
  }
  return { ok: true }
}

function windowsTaskRunnerSource() {
  return `'use strict'
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const spec = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
const log = fs.openSync(spec.log, 'w')
const say = (line) => fs.writeSync(log, line + '\\n')
const status = (line) => fs.writeFileSync(spec.status, line + '\\n')
status('running ' + Math.floor(Date.now() / 1000) + ' ' + spec.kind + ' ' + process.pid)
function run(command, args) {
  return new Promise((resolve) => {
    let child
    let timer = null
    const finish = (code) => {
      if (timer) { clearTimeout(timer); timer = null }
      resolve(code)
    }
    try {
      child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'], env: process.env })
    } catch (error) {
      say(String(error && error.message ? error.message : error))
      resolve(1)
      return
    }
    timer = setTimeout(() => {
      say('超过 600 秒没有结束，终止：' + command + ' ' + args.join(' '))
      try { child.kill() } catch {}
      finish(1)
    }, 600000)
    child.stdout.on('data', (chunk) => fs.writeSync(log, chunk))
    child.stderr.on('data', (chunk) => fs.writeSync(log, chunk))
    child.on('error', (error) => { say(String(error && error.message ? error.message : error)); finish(1) })
    child.on('exit', (code) => finish(code === 0 ? 0 : 1))
  })
}
;(async () => {
  let failed = 0
  for (const item of spec.items) {
    say('@@ ' + item.action + ' ' + item.name + ' start')
    let code = 0
    for (const command of item.commands) {
      if (await run(command.command, command.args) !== 0) code = 1
    }
    if (code === 0) say('@@ ' + item.action + ' ' + item.name + ' ok')
    else { failed += 1; say('@@ ' + item.action + ' ' + item.name + ' fail') }
  }
  fs.closeSync(log)
  status('done ' + Math.floor(Date.now() / 1000) + ' ' + failed + ' ' + spec.kind)
})().catch((error) => {
  try { say(String(error && error.stack ? error.stack : error)) } catch {}
  try { fs.closeSync(log) } catch {}
  try { status('done ' + Math.floor(Date.now() / 1000) + ' 1 ' + spec.kind) } catch {}
})
`
}

function localAddCommand(dir) {
  return `\${TIMEOUT} "$DSH_BIN" plugin --profile "$PROFILE" add ${shQuote(dir)}`
}

/** The plugin manager reports a failed operation as `error` + `application:"failed"`, not `ok:false`. */
function installFailure(result) {
  if (!result || typeof result !== 'object') return ''
  if (!result.error && result.application !== 'failed' && result.ok !== false) return ''
  const error = result.error || { message: 'install failed' }
  const detail = error.diagnostic || error.message || error.code || result.application
  return typeof detail === 'string' ? detail : JSON.stringify(detail)
}

function installTimedOut(result) {
  const kind = String(result?.error?.kind || result?.packageResult?.kind || '')
  return kind.toLowerCase().includes('timeout')
}

/** Turn noisy pnpm / installer output into one plain-language cause (empty when nothing matches). */
function explainFailure(text) {
  const raw = String(text || '')
  if (!raw) return ''
  if (/ENOTFOUND|EAI_AGAIN|getaddrinfo/i.test(raw)) return '域名解析失败，检查网络或 registry 地址'
  if (/ERR_PNPM_FETCH_404|E404|404 Not Found|does not exist on the registry/i.test(raw)) return '包或版本在 registry 上不存在（404）'
  if (/ECONNRESET|ECONNREFUSED|socket hang up|ERR_SOCKET|network error/i.test(raw)) return '网络连接被重置或拒绝，多为 registry 不可达'
  if (/ETIMEDOUT|ESOCKETTIMEDOUT|timed out|timeout|600000ms/i.test(raw)) return '安装超时（安装器长时间没有输出，原因为网络或 registry 卡住）'
  if (/EPERM|EACCES|permission denied/i.test(raw)) return '权限不足，无法写入安装目录'
  if (/ENOENT|no such file/i.test(raw)) return '缺文件：同步码里的文件或包内容不完整'
  if (/ERESOLVE|peer dep/i.test(raw)) return '依赖冲突（peer dependency 不匹配）'
  if (/incompatible|版本不兼容|requires .* but (?:got|found)/i.test(raw)) return '版本不兼容（插件与当前 DSH 版本不匹配）'
  if (/unsupported|not supported|does not support/i.test(raw)) return '当前端的安装器不支持这种来源'
  return ''
}

/** The desktop host runs `@deepseek-ai/dsh-desktop-host/lib/index.js`; its CLI is the sibling file. */
function dshCliEntry() {
  const host = typeof process.argv[2] === 'string' ? process.argv[2] : ''
  if (!/[\\/]dsh-desktop-host[\\/]lib[\\/]index\.(?:c|m)?js$/i.test(host)) return undefined
  const cli = join(dirname(host), 'cli.js')
  try { return existsSync(cli) ? cli : undefined } catch { return undefined }
}

/** Fallback when the host manager times out: its own CLI gives pnpm a 15-minute budget. */
function runCliInstall(target) {
  const cli = dshCliEntry()
  if (!cli) return Promise.resolve({ ok: false, output: '找不到 dsh 命令行，无法回退安装' })
  return new Promise((resolvePromise) => {
    let output = ''
    let child
    try {
      child = spawn(process.execPath, ['--expose-internals', cli, 'plugin', '--profile', profileName(), 'add', target], {
        cwd: profileDir(),
        env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      })
    } catch (error) {
      resolvePromise({ ok: false, output: String(error?.message || error) })
      return
    }
    const take = (chunk) => { output = (output + chunk).slice(-4000) }
    activeInstallChild = child
    child.stdout?.on('data', take)
    child.stderr?.on('data', take)
    const timer = setTimeout(() => { try { child.kill() } catch {} }, 15 * 60 * 1000)
    child.on('error', (error) => { if (activeInstallChild === child) activeInstallChild = null; clearTimeout(timer); resolvePromise({ ok: false, output: `${output}\n${String(error?.message || error)}` }) })
    child.on('close', (code) => { if (activeInstallChild === child) activeInstallChild = null; clearTimeout(timer); resolvePromise({ ok: code === 0, output }) })
  })
}

/** Install jobs through the host's own plugin manager (same path as the plugin market). */
function startInstallTask(ctx, jobs) {
  const manager = ctx.get?.('pluginManager')
  if (!manager || typeof manager.installBundle !== 'function') return null
  if (taskRunning()) return { ok: false, error: '已有任务在运行，等它结束再试' }
  ensureStore()
  try { writeFileSync(taskTotalPath(), '0\n') } catch {}
  writeFileSync(taskLogPath(), '')
  writeFileSync(taskStatusPath(), `running ${Math.floor(Date.now() / 1000)} apply\n`)
  const runId = ++installRun
  const installs = jobs.filter((job) => job.action === 'install')
  const say = (line) => {
    if (cancelledRun === runId) return
    try { writeFileSync(taskLogPath(), `${line}\n`, { flag: 'a' }) } catch {}
  }
  try { say(`host dshGo=${ctx.get?.('dshGo') === true} platform=${process.platform} profile=${profileName()}`) } catch {}
  ;(async () => {
    let failed = 0
    for (const job of installs) {
      if (cancelledRun === runId) break
      const name = markerName(job.name)
      const target = job.localDir || job.registrySpec
      say(`@@ install ${name} start`)
      if (!target) {
        failed += 1
        say('原因：这个插件既没有本地文件也没有 registry 地址，无法安装')
        say('no install source')
        say(`@@ install ${name} fail`)
        continue
      }
      try {
        const result = await manager.installBundle(target, { enabled: true })
        const failure = installFailure(result)
        if (failure && installTimedOut(result)) {
          say(`install ${name} timeout, retry via dsh cli`)
          const retry = await runCliInstall(target)
          if (retry.ok) {
            say(`@@ install ${name} ok`)
            say('已通过 dsh CLI 安装')
            say(retry.output.slice(-1000))
            say('重启 DSH 后生效')
          } else {
            failed += 1
            say(`install ${name} cli failed`)
            say(retry.output.slice(-1500))
            const hint = explainFailure(retry.output)
            if (hint) say(`原因：${hint}`)
            say(`@@ install ${name} fail`)
          }
        } else if (failure) {
          failed += 1
          say(`target ${target}`)
          const rawFailure = [failure, result?.packageResult?.output, result?.error?.packageResult?.output]
            .filter((part) => typeof part === 'string' && part !== '')
            .join('\n') || failure
          say(rawFailure.length <= 2000 ? rawFailure : `${rawFailure.slice(0, 1200)}\n…\n${rawFailure.slice(-800)}`)
          const hint = explainFailure(rawFailure)
          if (hint) say(`原因：${hint}`)
          const logPath = result?.packageResult?.logPath || result?.error?.packageResult?.logPath
          if (logPath) say(`log ${logPath}`)
          say(`@@ install ${name} fail`)
        } else {
          say(`@@ install ${name} ok`)
          const value = result && result.value !== undefined ? result.value : result
          try { say(JSON.stringify(value).slice(0, 2000)) } catch {}
        }
      } catch (error) {
        failed += 1
        const text = String(error && (error.stack || error.message) || error).slice(0, 2000)
        say(text)
        const hint = explainFailure(text)
        if (hint) say(`原因：${hint}`)
        say(`@@ install ${name} fail`)
      }
    }
    if (cancelledRun !== runId) {
      try { writeFileSync(taskStatusPath(), `done ${Math.floor(Date.now() / 1000)} ${failed} apply\n`) } catch {}
    }
  })()
  return { ok: true }
}

/** Prefer the plugin manager for pure installs; keep the shell path for SSH push/pull. */
function startApplyTask(ctx, cfg, jobs) {
  const writeTotal = () => { try { writeFileSync(taskTotalPath(), `${jobs.length}\n`) } catch {} }
  if (jobs.every((job) => job.action === 'install')) {
    const started = startInstallTask(ctx, jobs)
    if (started) {
      if (started.ok) writeTotal()
      return started
    }
  }
  const started = startTask('apply', buildApply(cfg, jobs), winTask(jobs))
  if (started.ok) writeTotal()
  return started
}

/** One result-reporting item: start marker, commands, ok/fail marker. */
function itemLines(action, name, commands) {
  const tag = `${action} ${markerName(name)}`
  const lines = [`say "@@ ${tag} start"`, 'itemfailed=0']
  for (const command of commands) {
    lines.push(`${command} >> "$LOG" 2>&1 || itemfailed=$((itemfailed + 1))`)
  }
  lines.push(`if [ "$itemfailed" -eq 0 ]; then say "@@ ${tag} ok"; else failed=$((failed + 1)); say "@@ ${tag} fail"; fi`)
  return lines
}

function sshPrelude(cfg) {
  const target = cfg.ssh.user ? `${cfg.ssh.user}@${cfg.ssh.host}` : cfg.ssh.host
  const keyOpt = cfg.ssh.identity ? `-i ${shQuote(cfg.ssh.identity)}` : ''
  return [
    `SSH_PORT=${shQuote(String(cfg.ssh.port))}`,
    `SSH_TARGET=${shQuote(target)}`,
    `SSH_KEY_OPT=${shQuote(keyOpt)}`,
    'ssh_run() { ssh -p "$SSH_PORT" -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=15 $SSH_KEY_OPT "$@"; }',
  ]
}

function remotePaths(cfg) {
  const home = cfg.ssh.remoteHome
  const plugins = `${home}/dsh-go/plugins`
  return { home, plugins }
}

function buildRelayPush(cfg, plugins, manifestPath) {
  const work = relayWorkDir()
  const lines = [
    `RELAY_REPO=${shQuote(cfg.relay.repo)}`,
    `RELAY_BRANCH=${shQuote(cfg.relay.branch)}`,
    `RELAY_DIR=${shQuote(cfg.relay.dir)}`,
    `WORK=${shQuote(work)}`,
    'if [ -d "$WORK/.git" ]; then',
    '  say "pull relay"',
    '  git -C "$WORK" pull --ff-only >> "$LOG" 2>&1 || failed=$((failed + 1))',
    'else',
    '  rm -rf "$WORK"',
    '  git clone "$RELAY_REPO" "$WORK" >> "$LOG" 2>&1 || failed=$((failed + 1))',
    '  if [ "$failed" -eq 0 ]; then git -C "$WORK" checkout "$RELAY_BRANCH" >> "$LOG" 2>&1 || true; fi',
    'fi',
    'if [ "$failed" -eq 0 ]; then',
    '  rm -rf "$WORK/$RELAY_DIR/plugins"',
    '  mkdir -p "$WORK/$RELAY_DIR/plugins"',
  ]
  for (const plugin of plugins) {
    if (!safeDirName(plugin.relDir)) continue
    lines.push(`  tar -C ${shQuote(pluginsRoot())} -cf - --exclude=node_modules --exclude=.git ${shQuote(plugin.relDir)} | tar -C "$WORK/$RELAY_DIR/plugins" -xf - >> "$LOG" 2>&1 || failed=$((failed + 1))`)
  }
  lines.push(
    `  cp ${shQuote(manifestPath)} "$WORK/$RELAY_DIR/manifest.json" >> "$LOG" 2>&1 || failed=$((failed + 1))`,
    '  git -C "$WORK" add -A >> "$LOG" 2>&1',
    '  git -C "$WORK" -c user.name=dsh-go -c user.email=dsh-go@local commit -m "plugin-sync $(date +%s)" >> "$LOG" 2>&1 || true',
    '  git -C "$WORK" push origin "$RELAY_BRANCH" >> "$LOG" 2>&1 || failed=$((failed + 1))',
    'fi',
  )
  return lines
}

function buildRelayPull(cfg) {
  const work = relayWorkDir()
  const relayManifest = relayManifestFile()
  return [
    `RELAY_REPO=${shQuote(cfg.relay.repo)}`,
    `RELAY_BRANCH=${shQuote(cfg.relay.branch)}`,
    `RELAY_DIR=${shQuote(cfg.relay.dir)}`,
    `WORK=${shQuote(work)}`,
    'if [ -d "$WORK/.git" ]; then',
    '  say "pull relay"',
    '  git -C "$WORK" pull --ff-only >> "$LOG" 2>&1 || failed=$((failed + 1))',
    'else',
    '  rm -rf "$WORK"',
    '  git clone "$RELAY_REPO" "$WORK" >> "$LOG" 2>&1 || failed=$((failed + 1))',
    '  if [ "$failed" -eq 0 ]; then git -C "$WORK" checkout "$RELAY_BRANCH" >> "$LOG" 2>&1 || true; fi',
    'fi',
    'if [ "$failed" -eq 0 ] && [ -f "$WORK/$RELAY_DIR/manifest.json" ]; then',
    `  cp "$WORK/$RELAY_DIR/manifest.json" ${shQuote(relayManifest)} >> "$LOG" 2>&1 || failed=$((failed + 1))`,
    'elif [ "$failed" -eq 0 ]; then',
    '  say "relay has no manifest"',
    '  failed=$((failed + 1))',
    'fi',
  ]
}

function buildSshTest(cfg) {
  return [...sshPrelude(cfg), 'ssh_run "$SSH_TARGET" "true" >> "$LOG" 2>&1 || failed=$((failed + 1))']
}

function buildSshScan(cfg) {
  const { home } = remotePaths(cfg)
  const profileDir = `${home}/profiles/${cfg.ssh.profile}`
  const scanner = remoteScannerFile()
  writeFileSync(scanner, remoteScannerSource())
  return [
    ...sshPrelude(cfg),
    `ssh_run "$SSH_TARGET" "${cfg.ssh.nodePath} - ${home} ${profileDir}" < ${shQuote(scanner)} > ${shQuote(sshManifestFile())} 2>> "$LOG" || failed=$((failed + 1))`,
  ]
}

function buildSshPush(cfg, jobs) {
  const { home, plugins } = remotePaths(cfg)
  const dsh = cfg.ssh.dshPath
  const profile = cfg.ssh.profile
  const lines = [...sshPrelude(cfg)]
  for (const job of jobs.filter((item) => item.action === 'push' && safeName(item.dirName))) {
    lines.push(...itemLines('push', job.name, [
      `tar -C ${shQuote(pluginsRoot())} -czf - --exclude=node_modules --exclude=.git ${shQuote(job.dirName)} | ssh_run "$SSH_TARGET" "mkdir -p ${plugins} && tar -C ${plugins} -xzf -"`,
      `ssh_run "$SSH_TARGET" "cd ${home} && ${dsh} plugin --profile ${profile} add ${plugins}/${job.dirName}"`,
    ]))
  }
  for (const job of jobs.filter((item) => item.action === 'push-npm' && item.registrySpec)) {
    lines.push(...itemLines('push', job.name, [
      `ssh_run "$SSH_TARGET" "cd ${home} && ${dsh} plugin --profile ${profile} add ${shQuote(job.registrySpec)}"`,
    ]))
  }
  return lines
}

function buildSshPull(cfg, jobs) {
  const { plugins } = remotePaths(cfg)
  const lines = [...sshPrelude(cfg)]
  for (const job of jobs.filter((item) => safeName(item.dirName))) {
    lines.push(...itemLines('pull', job.name, [
      `ssh_run "$SSH_TARGET" "tar -C ${plugins} -czf - ${job.dirName}" | tar -C ${shQuote(pluginsRoot())} -xzf -`,
      localAddCommand(join(pluginsRoot(), job.dirName)),
    ]))
  }
  return lines
}

function installTargets(jobs) {
  return jobs
    .filter((job) => job.action === 'install')
    .map((job) => ({ name: job.name, target: job.localDir || job.registrySpec }))
}

/** Windows task payload: install jobs only, plus how many push/pull jobs were left out. */
function winTask(jobs) {
  const installs = installTargets(jobs)
  return { installs, other: jobs.length - installs.length }
}

function buildApply(cfg, jobs) {
  const lines = []
  const installs = jobs.filter((job) => job.action === 'install')
  const pushes = jobs.filter((job) => job.action === 'push' || job.action === 'push-npm')
  const pulls = jobs.filter((job) => job.action === 'pull')
  for (const job of installs) {
    const target = job.localDir || job.registrySpec
    if (target) lines.push(...itemLines('install', job.name, [localAddCommand(target)]))
  }
  if (pushes.length > 0) lines.push(...buildSshPush(cfg, pushes))
  if (pulls.length > 0) lines.push(...buildSshPull(cfg, pulls))
  return lines
}

let SCANNER_CACHE
function remoteScannerSource() {
  if (SCANNER_CACHE) return SCANNER_CACHE
  SCANNER_CACHE = `const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const home = process.argv[2]
const profileDir = process.argv[3] || path.join(home, 'profiles', 'web')
const root = path.join(home, 'dsh-go', 'plugins')
const out = new Map()
function kind(pkg) {
  const native = Boolean(pkg.dshGo && typeof pkg.dshGo === 'object')
  const bundle = Boolean(pkg.dsh && typeof pkg.dsh === 'object' && pkg.dsh.bundle)
  if (native && bundle) return 'both'
  if (native) return 'native'
  if (bundle) return 'bundle'
  return null
}
function usable(pkg) {
  if (!pkg || typeof pkg.name !== 'string') return false
  if (pkg.name.startsWith('@deepseek-ai/') || pkg.name === 'dsh-go-plugin-sync') return false
  return kind(pkg) !== null
}
function walk(dir, acc, depth) {
  if (depth > 6 || acc.length >= 300) return
  let entries
  try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { return }
  for (const e of entries) {
    if (acc.length >= 300) return
    const full = path.join(dir, e.name)
    if (e.isDirectory()) walk(full, acc, depth + 1)
    else if (e.isFile()) acc.push(full)
  }
}
function hash(dir) {
  const h = crypto.createHash('sha256')
  try { h.update(fs.readFileSync(path.join(dir, 'package.json'))) } catch { return null }
  const files = []
  walk(path.join(dir, 'lib'), files, 0)
  files.sort()
  for (const f of files) {
    let b
    try { b = fs.readFileSync(f) } catch { continue }
    if (b.length > 2097152) continue
    h.update(path.relative(dir, f).split(path.sep).join('/'))
    h.update(String.fromCharCode(0))
    h.update(b)
    h.update(String.fromCharCode(0))
  }
  return h.digest('hex').slice(0, 16)
}
try {
  for (const e of fs.readdirSync(root, { withFileTypes: true })) {
    if (!e.isDirectory() || e.name.startsWith('.')) continue
    const dir = path.join(root, e.name)
    let pkg
    try { pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')) } catch { continue }
    if (!usable(pkg)) continue
    out.set(pkg.name, { name: pkg.name, version: String(pkg.version || '0.0.0'), hash: hash(dir), relDir: e.name, depSpec: null, kind: kind(pkg), installed: false })
  }
} catch {}
try {
  const profile = JSON.parse(fs.readFileSync(path.join(profileDir, 'package.json'), 'utf8'))
  const deps = profile.dependencies || {}
  for (const [dep, spec] of Object.entries(deps)) {
    let pkg
    try { pkg = JSON.parse(fs.readFileSync(path.join(profileDir, 'node_modules', dep, 'package.json'), 'utf8')) } catch { continue }
    if (!usable(pkg)) continue
    let relDir = null
    if (typeof spec === 'string' && (spec.startsWith('link:') || spec.startsWith('file:'))) {
      const raw = spec.slice(spec.indexOf(':') + 1)
      const rel = path.relative(root, path.resolve(profileDir, raw))
      if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) relDir = rel.split(path.sep).join('/')
    }
    const entry = { name: pkg.name, version: String(pkg.version || '0.0.0'), hash: hash(path.join(profileDir, 'node_modules', dep)), relDir, depSpec: typeof spec === 'string' ? spec : null, kind: kind(pkg), installed: true }
    const existing = out.get(pkg.name)
    if (existing) {
      existing.installed = true
      existing.depSpec = entry.depSpec
      if (!existing.relDir) existing.relDir = entry.relDir
      if (!existing.hash) existing.hash = entry.hash
      if (!existing.kind) existing.kind = entry.kind
    } else {
      out.set(pkg.name, entry)
    }
  }
} catch {}
process.stdout.write(JSON.stringify({ v: 1, exportedAt: new Date().toISOString(), host: { profile: path.basename(profileDir) }, plugins: [...out.values()] }))
`
  return SCANNER_CACHE
}

// ---------------------------------------------------------------- workspace

function workspaceCandidates(ctx, scope) {
  const out = []
  try {
    const registry = ctx?.get?.('workspaceRegistry')
    if (registry && typeof registry.list === 'function') {
      const list = registry.list() || []
      if (scope?.sessionId) {
        const match = list.find((w) => Array.isArray(w.sessionIds) && w.sessionIds.includes(scope.sessionId))
        if (match?.path) out.push(match.path)
      }
      for (const w of list) if (w?.path) out.push(w.path)
    }
  } catch {}
  if (process.env.DSH_WORKSPACE) out.push(process.env.DSH_WORKSPACE)
  out.push(process.cwd(), join(home(), 'workspace'))
  return [...new Set(out)]
}

function writableDir(ctx, scope) {
  for (const dir of workspaceCandidates(ctx, scope)) {
    try {
      accessSync(dir, constants.W_OK)
      if (statSync(dir).isDirectory()) return dir
    } catch {}
  }
  return null
}

function exportTarget(ctx, scope) {
  const dir = writableDir(ctx, scope)
  return dir ? join(dir, MANIFEST_FILE) : join(storeDir(), MANIFEST_FILE)
}

// ---------------------------------------------------------------- view

function enableText(caps) {
  return String(caps?.locale || '').toLowerCase().startsWith('en')
}

// Neutral hint for plugins declared for one end but appearing on the other.
// Not a hard block: the user may still try to install it.
function crossEndHint(row, en) {
  if (!row.crossEnd) return ''
  if (en) return ' · from other end, may still work'
  return ' · 来自另一端，可尝试安装'
}

function statusLine(row, en) {
  let text = {
    same: en ? 'already here' : '本地已有',
    conflict: en ? 'already here, different version' : '本地已有，版本不同',
    install: en ? 'already here, not enabled' : '本地已有，未启用',
    installable: en ? 'installable' : '可安装',
    missing: en ? 'missing files' : '缺文件',
    extra: en ? 'local only' : '仅本机有',
    push: en ? 'pushable' : '可推送',
    'native-only': en ? 'dsh-go only' : '仅dshgo',
    'web-only': en ? 'desktop/web only' : '仅电脑/网页',
  }[row.status] || row.status
  if (row.status !== 'web-only' && row.status !== 'native-only') {
    if (row.action === 'install' && row.registrySpec) text = en ? 'via npm' : 'npm 安装'
    else if (row.action === 'install' && row.localDir) text = en ? 'via files' : '文件安装'
    else if (row.action === 'pull') text = en ? 'from remote' : '远端拉取'
    else if (row.action === 'push-npm') text = en ? 'remote via npm' : '远端 npm'
  }
  const version = row.status === 'conflict' && row.remoteVersion && row.remoteVersion !== row.version
    ? `${row.version} → ${row.remoteVersion}`
    : row.version
  return `${version} · ${text}${crossEndHint(row, en)}`
}

const STATUS_BRIEF = {
  same: ['本地已有', 'already here'],
  conflict: ['本地已有，版本不同', 'already here, different version'],
  install: ['本地已有，未启用', 'already here, not enabled'],
  installable: ['可安装', 'installable'],
  missing: ['缺文件', 'missing files'],
  extra: ['仅本机有', 'local only'],
  push: ['可推送', 'pushable'],
  'native-only': ['仅dshgo', 'dsh-go only'],
  'web-only': ['仅电脑/网页', 'desktop/web only'],
}

function statusBrief(row, en) {
  const pair = STATUS_BRIEF[row.status]
  const base = pair ? pair[en ? 1 : 0] : row.status
  return base + crossEndHint(row, en)
}

function statusTone(status) {
  if (status === 'conflict' || status === 'extra') return 'warn'
  if (status === 'installable' || status === 'install' || status === 'push') return 'info'
  if (status === 'missing') return 'bad'
  return undefined
}

const TASK_LABELS = {
  apply: ['下载并安装', 'download & install'],
  'relay-push': ['推送中转', 'push to relay'],
  'relay-pull': ['拉取中转', 'pull from relay'],
  'ssh-test': ['测试 SSH', 'test SSH'],
  'ssh-scan': ['拉远端清单', 'scan remote'],
}

function taskLabel(kind, en) {
  return TASK_LABELS[kind]?.[en ? 1 : 0] || kind
}

function buildView(scope, caps, ctx) {
  const en = enableText(caps)
  const cfg = loadConfig(ctx, scope)
  const state = stateFor(scope)
  refreshManifests(state, cfg, { dshGo: true })
  const local = localPluginsCached()
  const rows = diffRows(local, state.manifest, state.manifestSource, { dshGo: true })
  const components = Array.isArray(caps?.components) ? caps.components : []
  const canForm = components.includes('form') && components.includes('textField')
  const children = []

  children.push({ type: 'text', text: en
    ? 'Copy a sync code (all or selected), or paste one below. Sync only installs missing plugins; conflicts keep the local copy, updates are left to DSH. Same-end codes install directly; plugins marked as from the other end can still be tried.'
    : '复制同步码（全部或选中），或在下面粘贴导入。同步只安装缺少的插件，已有版本不动；冲突以本机为准，更新交给 DSH 本体。同端同步码可直接安装；标为来自另一端的插件也能尝试安装，是否生效以实际运行为准。' })

  if (canForm) {
    children.push({ type: 'form', submit: 'import-code', submitLabel: en ? 'Import code' : '导入同步码', children: [
      {
        type: 'textField',
        label: en ? 'Sync code' : '同步码',
        bind: 'data.paste.code',
        multiline: true,
        maxLines: 8,
        maxLength: CODE_MAX,
        placeholder: en ? 'Paste DSHSYNC1:… here' : '在这里粘贴 DSHSYNC1: 开头的同步码',
      },
    ] })
  } else {
    children.push({ type: 'callout', tone: 'info', text: en
      ? 'This app version has no panel input; use the relay or file import.'
      : '当前 App 版本不支持面板输入，请用中转或文件导入。' })
  }

  children.push({ type: 'row', children: [
    { type: 'metric', label: en ? 'Local' : '本机', value: String(local.length) },
    { type: 'metric', label: en ? 'Manifest' : '清单', value: state.manifest ? String(state.manifest.plugins.length) : '—' },
    { type: 'metric', label: en ? 'Selected' : '已选', value: String(state.selected.size) },
  ] })

  children.push({ type: 'keyValue', items: [
    [en ? 'Relay' : '中转', cfg.relay.repo || (en ? 'not configured' : '未配置')],
    [en ? 'SSH' : 'SSH', cfg.ssh.host ? `${cfg.ssh.user ? `${cfg.ssh.user}@` : ''}${cfg.ssh.host}:${cfg.ssh.port}` : (en ? 'not configured' : '未配置')],
  ] })

  children.push({ type: 'actions', items: [
    { label: en ? 'Configure Git relay' : '配置 Git 仓库', action: 'open-relay-config' },
    { label: en ? 'Configure SSH' : '配置 SSH', action: 'open-ssh-config' },
  ] })

  const task = readTaskStatus()
  if (task?.running) {
    const stale = Date.now() - task.startedAt > 15 * 60 * 1000
    const current = readTaskCurrent()
    const done = readTaskResults().length
    const failedSoFar = readTaskResults().filter((result) => !result.ok).length
    const total = readTaskTotal()
    const elapsed = elapsedText(Math.max(0, Math.floor((Date.now() - task.startedAt) / 1000)), en)
    const progressText = [
      current ? (en ? `processing ${current.name}` : `正在处理 ${current.name}`) : '',
      en ? `done ${done}${total ? ` / ${total}` : ''}` : `已处理 ${done}${total ? ` / ${total}` : ''}`,
      failedSoFar > 0 ? (en ? `${failedSoFar} failed` : `失败 ${failedSoFar}`) : '',
      en ? `elapsed ${elapsed}` : `已用 ${elapsed}`,
    ].filter(Boolean).join(' · ')
    children.push({ type: 'callout', tone: stale ? 'warn' : 'info', text: stale
      ? (en ? `${taskLabel(task.kind, true)} running too long (${progressText}); check the log, or tap Stop task.` : `${taskLabel(task.kind, false)}运行太久（${progressText}），看下日志，或点「取消任务」。`)
      : (en ? `${taskLabel(task.kind, true)} running: ${progressText}` : `${taskLabel(task.kind, false)}中：${progressText}`) })
  } else if (task && task.ok === false) {
    children.push({ type: 'callout', tone: 'bad', text: en
      ? `${taskLabel(task.kind, true)} failed (${task.failed}). Check the log.`
      : `${taskLabel(task.kind, false)}失败（${task.failed} 项），看日志。` })
  } else if (task?.ok) {
    children.push({ type: 'callout', tone: 'good', text: en
      ? `${taskLabel(task.kind, true)} finished.`
      : `${taskLabel(task.kind, false)}完成。` })
    if (task.kind === 'apply' || task.kind === 'ssh-push' || task.kind === 'ssh-scan') {
      children.push({ type: 'callout', tone: 'warn', text: en
        ? 'Installed plugins need an engine restart on that host.'
        : '装了插件的主机要重启一次引擎才加载。' })
    }
  }

  const results = readTaskResults()
  if (results.length > 0) {
    const okCount = results.filter((result) => result.ok).length
    const failed = results.filter((result) => !result.ok)
    children.push({ type: 'text', text: en
      ? `Last run: ${okCount} ok · ${failed.length} failed`
      : `上次结果：成功 ${okCount} · 失败 ${failed.length}` })
    if (failed.length > 0) {
      children.push({ type: 'list', items: failed.slice(0, 8).map((result) => ({
        title: result.name,
        subtitle: result.message || (en ? 'failed' : '失败'),
        tone: 'bad',
      })) })
    }
  }

  if (!state.manifest) {
    children.push({ type: 'callout', tone: 'info', text: en
      ? 'Import a sync code or pull the relay/manifest first. This panel only lists plugins that still need action; Copy code uses all local plugins when nothing is selected.'
      : '先导入同步码或拉取中转。这里只列需要处理的插件；复制同步码在没选任何插件时会带上全部本机插件。' })
  } else {
    const when = state.manifest.exportedAt ? state.manifest.exportedAt.slice(0, 16).replace('T', ' ') : ''
    const source = state.sourceName || state.manifest.host?.profile || ''
    children.push({ type: 'text', text: en
      ? `Manifest: ${source || 'imported'}${when ? ` · ${when}` : ''}`
      : `清单来源：${source || '已导入'}${when ? ` · ${when}` : ''}` })

    const pending = rows.filter((row) => row.status !== 'same' && row.status !== 'extra')
    const installed = rows.filter((row) => row.status === 'same')
    const listable = rows.filter((row) => row.status !== 'extra')
    const visible = (state.showAll ? listable : pending).slice()
      .sort((a, b) => Number(Boolean(b.action)) - Number(Boolean(a.action)))
    if (listable.length === 0) {
      children.push({ type: 'callout', tone: 'good', text: en ? 'The two hosts match.' : '两边完全一致。' })
    } else {
      if (pending.length === 0) {
        children.push({ type: 'callout', tone: 'good', text: en ? 'Nothing pending; everything is in sync.' : '没有待处理项，已全部一致。' })
      } else {
        children.push({ type: 'text', text: en ? `Pending plugins (${pending.length})` : `待处理插件（${pending.length}）` })
      }
      const shown = visible.slice(0, 40)
      if (shown.length > 0) {
        children.push({ type: 'list', items: shown.map((row) => {
          const item = {
            title: row.name,
            subtitle: statusBrief(row, en),
            trailing: state.selected.has(row.name) ? '✓' : undefined,
            action: { id: 'toggle', args: { name: row.name } },
          }
          const tone = statusTone(row.status)
          if (tone) item.tone = tone
          return item
        }) })
      }
      if (visible.length > shown.length) {
        children.push({ type: 'text', text: en ? `…and ${visible.length - shown.length} more` : `…还有 ${visible.length - shown.length} 项` })
      }
      if (!state.showAll && installed.length > 0) {
        children.push({ type: 'text', text: en
          ? `${installed.length} already installed (tap "Show all" to view)`
          : `已安装 ${installed.length} 个（点「显示全部」查看）` })
      }
    }

  }

  const selectableNames = state.manifest
    ? rows.filter((row) => row.status !== 'extra').map((row) => row.name)
    : local.map((plugin) => plugin.name)
  const allSelected = selectableNames.length > 0 && selectableNames.every((name) => state.selected.has(name))

  if (state.manifest) {
    children.push({ type: 'actions', items: [
      { label: state.showAll ? (en ? 'Pending only' : '只看待处理') : (en ? 'Show all' : '显示全部'), action: 'toggle-show-all' },
    ] })
  }

  const primary = [
    ...(task?.running ? [{ label: en ? 'Stop task' : '取消任务', action: 'stop-task' }] : []),
    { label: en ? 'Copy code' : '复制同步码', action: 'copy-code' },
    { label: allSelected ? (en ? 'Select none' : '取消全选') : (en ? 'Select all' : '全选'), action: allSelected ? 'clear' : 'select-all' },
    { label: en ? 'Refresh' : '刷新', action: 'refresh' },
  ]
  children.push({ type: 'actions', items: primary })

  const failedCount = results.filter((result) => !result.ok).length
  const secondary = []
  if (failedCount > 0) secondary.push({ label: en ? `Retry failed (${failedCount})` : `重试失败项（${failedCount}）`, action: 'retry-failed' })
  secondary.push({ label: en ? 'Reset plugin list' : '重置插件列表', action: 'clear-all' })
  secondary.push({ label: en ? 'Guide' : '使用引导', action: 'guide' })
  children.push({ type: 'actions', items: secondary })

  if (state.manifest && state.selected.size > 0) {
    children.push({ type: 'confirm', id: 'apply', confirmLabel: en ? 'Download & install' : '下载并安装', cancelLabel: en ? 'Cancel' : '取消' })
  }

  const log = readLogTail(8)
  if (log.length > 0) {
    children.push({ type: 'keyValue', items: log.map((line, index) => [en ? `log ${index + 1}` : `日志 ${index + 1}`, line]) })
  }

  const view = { type: 'stack', title: en ? 'Plugin sync' : '插件同步', children }
  if (canForm) view.v = 2
  return view
}

function buildGuide(scope, caps, ctx) {
  const en = enableText(caps)
  const cfg = loadConfig(ctx, scope)
  const configPath = join(writableDir(ctx, scope) || storeDir(), CONFIG_FILE)
  return {
    type: 'stack',
    title: en ? 'Plugin sync guide' : '插件同步使用引导',
    children: [
      { type: 'text', text: en
        ? 'A copies one string; on B open Sync, paste it into the code field and tap Import.'
        : 'A 主机复制同步码；B 主机打开「插件同步」，把码粘进输入框点「导入同步码」。' },
      { type: 'text', text: en
        ? 'Both hosts need this plugin installed once (manual first time).'
        : '两端都要先装好本插件（第一次手动装）。' },
      { type: 'text', text: en
        ? 'Sync only installs missing plugins. It never uninstalls or overwrites what you already have; version mismatches and failed installs are shown but left for you to decide.'
        : '同步只安装缺少的插件，不会卸载或覆盖你已经有的；版本对不上或者装不上的会标出来，但不会自动处理。' },
      { type: 'steps', items: [
        { label: en ? 'Copy on host A' : '在 A 主机复制', status: 'done', detail: en
          ? 'Panel → Copy code'
          : '插件同步面板 → 复制同步码' },
        { label: en ? 'Paste and import on B' : '在 B 粘贴并导入', status: 'current', detail: en
          ? 'Panel → code field → Import code'
          : '面板「同步码」输入框 → 导入同步码' },
        { label: en ? 'Select and download' : '在 B 选中并下载安装', status: 'todo', detail: en
          ? 'Only double-end plugins missing here are preselected; adjust as needed'
          : '默认只勾选双端兼容且本机没有的插件，可再调整' },
        { label: en ? 'Retry failures' : '失败项点重试', status: 'todo', detail: en
          ? 'Retry failed items in the panel'
          : '面板「重试失败项」' },
        { label: en ? 'Restart the engine' : '重启一次引擎', status: 'todo' },
      ] },
      { type: 'callout', tone: 'info', text: en
        ? 'The code is compressed text: it carries text files. If too large it falls back to manifest only and tries npm versions.'
        : '同步码是压缩文本，带的是文本文件；太大时退化为只带清单，本地插件会尝试按 npm 版本安装。' },
      { type: 'callout', tone: 'warn', text: en
        ? 'Only paste codes from a source you trust: plugin code runs on this host.'
        : '只粘贴可信来源的同步码：插件代码会在本机运行。' },
      { type: 'text', text: en
        ? 'Cordis bundles may depend on the DSH version or platform; failures show in the failed list.'
        : 'Cordis 插件可能依赖 DSH 版本或平台，装不上会进失败清单。' },
      { type: 'callout', tone: 'info', text: en
        ? `Config file: ${configPath}`
        : `配置文件：${configPath}` },
      { type: 'keyValue', items: [
        ['relay.repo', cfg.relay.repo || '—'],
        ['ssh.host', cfg.ssh.host || '—'],
      ] },
      { type: 'text', text: en
        ? 'Advanced: large plugins or two-way file sync use the Git relay / SSH from the Sync panel.'
        : '高级：大插件或双向文件同步，在「插件同步」面板里用 Git 中转 / SSH。' },
    ],
  }
}

function stripValue(scope, en) {
  const task = readTaskStatus()
  if (task?.running) return { text: en ? 'Syncing…' : '同步中…', icon: 'refresh', tone: 'info' }
  if (task && task.ok === false) return { text: en ? `Sync failed: ${task.failed}` : `同步失败 ${task.failed} 项`, icon: 'warning', tone: 'bad' }
  const state = stateFor(scope)
  if (state.manifest) {
    const rows = diffRows(localPluginsCached(), state.manifest, state.manifestSource, { dshGo: true })
    const pending = rows.filter((row) => row.action).length
    if (pending > 0) return { text: en ? `Sync ${pending} left` : `待同步 ${pending} 项`, icon: 'refresh', tone: 'warn' }
    return { text: en ? 'Plugins in sync' : '插件已同步', icon: 'check', tone: 'good' }
  }
  return { text: en ? 'Plugin sync' : '插件同步', icon: 'refresh' }
}

// ---------------------------------------------------------------- web ui

/** The request as `connection.admit` reads it (mirrors dshmarket's admissionFacts). */
function admissionFacts(req) {
  const host = req.headers?.host ?? 'localhost'
  const scheme = req.socket?.encrypted === true ? 'https' : 'http'
  let url
  try { url = new URL(req.url || '/', `${scheme}://${host}`).href } catch { url = `${scheme}://localhost/` }
  return { method: req.method ?? 'GET', headers: req.headers, socket: req.socket, url }
}

function webJson(res, status, value) {
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(body)
}

function webReadBody(req, limit = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0
    const chunks = []
    req.on('data', (chunk) => {
      total += chunk.length
      if (total > limit) { reject(new Error('body too large')); req.destroy(); return }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function webSnapshot(ctx) {
  const scope = { sessionId: 'web-ui' }
  const state = stateFor(scope)
  const cfg = loadConfig(ctx, scope)
  refreshManifests(state, cfg, { dshGo: Boolean(ctx.get?.('dshGo')) })
  const local = localPlugins()
  const cleared = uiCleared()
  const rows = cleared
    ? []
    : diffRows(local, state.manifest, state.manifestSource, { dshGo: Boolean(ctx.get?.('dshGo')) })
  return {
    plugins: local.map((plugin) => ({
      name: plugin.name,
      version: plugin.version,
      title: plugin.title,
      installed: plugin.installed,
      localFiles: Boolean(plugin.relDir),
    })),
    selected: [...state.selected],
    manifest: state.manifest,
    rows: rows.map((row) => ({
      name: row.name,
      version: row.version,
      status: row.status,
      action: row.action || null,
      kind: row.kind || null,
      crossEnd: Boolean(row.crossEnd),
      from: row.from || null,
      subtitle: statusLine(row, false),
    })),
    cleared,
    task: readTaskStatus(),
    results: readTaskResults(),
    log: readLogTail(12),
    config: cfg,
    configPath: configPathFor(ctx, scope),
  }
}

/** Where the next saved config will live: an existing workspace file, else the store. */
function configPathFor(ctx, scope) {
  const ws = writableDir(ctx, scope)
  if (ws) {
    const path = join(ws, CONFIG_FILE)
    if (existsSync(path)) return path
  }
  return join(storeDir(), CONFIG_FILE)
}

function writeConfig(ctx, scope, cfg) {
  const target = configPathFor(ctx, scope)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, JSON.stringify(normalizeConfig(cfg), null, 2) + '\n')
}

// ---------------------------------------------------------------- plugin

export function apply(ctx) {
  ctx.inject(['dshGo'], (ctx) => {
    const copyConfig = (scope) => {
      const target = writableDir(ctx, scope) || storeDir()
      const path = join(target, CONFIG_FILE)
      try {
        ensureStore()
        mkdirSync(target, { recursive: true })
        if (!existsSync(path)) writeFileSync(path, configTemplate())
      } catch {
        return { toast: '写配置模板失败' }
      }
      return [{ toast: '已生成配置模板，改完刷新' }, { copy: path }, { refresh: true }]
    }

    const copyCode = (scope) => {
      const all = localPlugins()
      const state = stateFor(scope)
      const chosen = state.selected.size > 0
        ? all.filter((plugin) => state.selected.has(plugin.name))
        : all
      const result = buildSyncCode(chosen, { dshGo: true })
      if (result.error === 'empty') return { toast: '除本插件外没有其他插件' }
      if (result.error) return { toast: '同步码太大，改用导出清单' }
      const label = state.selected.size > 0 ? '已复制选中' : '已复制全部'
      return [{ copy: result.code }, { toast: `${label} ${result.plugins} 个插件` }, { refresh: true }]
    }

    const relayPush = (scope) => {
      const cfg = loadConfig(ctx, scope)
      if (!cfg.relay.repo) return { toast: '先配置中转仓 relay.repo' }
      const local = localPlugins()
      const pushable = local.filter((plugin) => safeDirName(plugin.relDir))
      if (pushable.length === 0) return { toast: '本机没有可推送的插件' }
      const manifest = buildManifest(local)
      try {
        ensureStore()
        writeFileSync(pushManifestFile(), JSON.stringify(manifest, null, 2) + '\n')
      } catch {
        return { toast: '写清单失败' }
      }
      const started = startTask('relay-push', buildRelayPush(cfg, pushable, pushManifestFile()))
      if (!started.ok) return { toast: started.error }
      return [{ toast: `已开始推送 ${pushable.length} 个插件` }, { refresh: true }]
    }

    const relayPull = (scope) => {
      const cfg = loadConfig(ctx, scope)
      if (!cfg.relay.repo) return { toast: '先配置中转仓 relay.repo' }
      const state = stateFor(scope)
      state.relayLoadedAt = 0
      const started = startTask('relay-pull', buildRelayPull(cfg))
      if (!started.ok) return { toast: started.error }
      return [{ toast: '已开始拉取中转' }, { refresh: true }]
    }

    const sshTest = (scope) => {
      const cfg = loadConfig(ctx, scope)
      if (!cfg.ssh.host) return { toast: '先配置 ssh.host' }
      const started = startTask('ssh-test', buildSshTest(cfg))
      if (!started.ok) return { toast: started.error }
      return [{ toast: '正在测试 SSH' }, { refresh: true }]
    }

    const sshScan = (scope) => {
      const cfg = loadConfig(ctx, scope)
      if (!cfg.ssh.host) return { toast: '先配置 ssh.host' }
      const state = stateFor(scope)
      state.sshLoadedAt = 0
      const started = startTask('ssh-scan', buildSshScan(cfg))
      if (!started.ok) return { toast: started.error }
      return [{ toast: '正在拉远端清单' }, { refresh: true }]
    }

    const retryFailed = (scope) => {
      const cfg = loadConfig(ctx, scope)
      const state = stateFor(scope)
      const failed = readTaskResults().filter((result) => !result.ok)
      if (failed.length === 0) return { toast: '没有失败项' }
      const names = new Set(failed.map((result) => result.name))
      const rows = diffRows(localPlugins(), state.manifest, state.manifestSource, { dshGo: true })
      const jobs = rows.filter((row) => names.has(row.name) && row.action)
      if (jobs.length === 0) return { toast: '失败项已不在列表' }
      if (jobs.some((row) => row.action === 'push' || row.action === 'push-npm' || row.action === 'pull') && !cfg.ssh.host) {
        return { toast: '先配置 ssh.host' }
      }
      const started = startApplyTask(ctx, cfg, jobs)
      if (!started.ok) return { toast: started.error }
      return [{ toast: `重试 ${jobs.length} 项` }, { refresh: true }]
    }

    ctx.dshGo.panel('sync', {
      view(scope, caps) {
        try {
          return buildView(scope, caps, ctx)
        } catch (error) {
          return {
            type: 'stack',
            title: '插件同步',
            children: [{ type: 'text', text: `视图出错：${String(error?.message ?? error).slice(0, 100)}` }],
          }
        }
      },

      data(scope, emit) {
        emit({ paste: { code: '' } })
        return () => {}
      },

      actions: {
        'copy-code': copyCode,

        'stop-task'() {
          const result = stopTask()
          if (!result.ok) return { toast: result.error || '没有在运行的任务' }
          return [{ toast: '已取消任务' }, { refresh: true }]
        },

        'import-code'(scope, event) {
          const text = codeFromSubmit(event?.value)
          if (text === '') return { toast: '先粘贴同步码' }
          const result = applySyncCode(scope, text, '面板粘贴', { dshGo: true })
          if (result.error) return { toast: result.error }
          const toast = result.count === 0
            ? '已导入，没有插件'
            : `已导入 ${result.count} 个插件，选中 ${result.selected} 个`
          return [{ toast }, { patch: { paste: { code: '' } } }, { refresh: true }]
        },

        export(scope) {
          const local = localPlugins()
          const manifest = buildManifest(local)
          const target = exportTarget(ctx, scope)
          try {
            ensureStore()
            mkdirSync(dirname(target), { recursive: true })
            writeFileSync(target, JSON.stringify(manifest, null, 2) + '\n')
          } catch {
            return { toast: '导出失败，检查工作区权限' }
          }
          const state = stateFor(scope)
          state.lastExportPath = target
          return [{ toast: '已导出插件清单' }, { copy: target }, { refresh: true }]
        },

        'import-workspace'(scope) {
          const candidates = []
          const dir = writableDir(ctx, scope)
          if (dir) candidates.push(join(dir, MANIFEST_FILE))
          candidates.push(exportTarget(ctx, scope), join(storeDir(), MANIFEST_FILE))
          for (const candidate of candidates) {
            if (!existsSync(candidate)) continue
            try {
              return importBuffer(scope, readFileSync(candidate), candidate, 'file')
            } catch {}
          }
          return { toast: `工作区没有 ${MANIFEST_FILE}` }
        },

        toggle(scope, event) {
          const target = event?.value
          const name = typeof target === 'string' ? target : target?.name
          if (typeof name !== 'string') return { toast: '没有找到这一项' }
          const state = stateFor(scope)
          if (state.selected.has(name)) state.selected.delete(name)
          else state.selected.add(name)
          return { refresh: true }
        },

        'select-all'(scope) {
          const state = stateFor(scope)
          if (!state.manifest) {
            for (const plugin of localPlugins()) state.selected.add(plugin.name)
            return { refresh: true }
          }
          const rows = diffRows(localPlugins(), state.manifest, state.manifestSource, { dshGo: true })
          for (const row of rows) state.selected.add(row.name)
          return { refresh: true }
        },

        clear(scope) {
          stateFor(scope).selected.clear()
          return { refresh: true }
        },

        refresh() {
          return { refresh: true }
        },

        'copy-config'(scope) {
          return copyConfig(scope)
        },

        'relay-push': relayPush,
        'relay-pull': relayPull,
        'ssh-test': sshTest,
        'ssh-scan': sshScan,
        'retry-failed': retryFailed,

        'toggle-show-all'(scope) {
          const state = stateFor(scope)
          state.showAll = !state.showAll
          return { refresh: true }
        },

        'open-relay-config'() {
          return { open: 'panel:relay-config' }
        },

        'open-ssh-config'() {
          return { open: 'panel:ssh-config' }
        },

        'clear-all'(scope) {
          const state = stateFor(scope)
          state.manifest = null
          state.manifestSource = null
          state.sourceName = null
          state.importedAt = null
          state.selected.clear()
          try { unlinkSync(importFile()) } catch {}
          return [{ toast: '已重置插件列表，可重新导入同步码或拉取中转' }, { refresh: true }]
        },

        guide() {
          return { open: 'panel:guide' }
        },

        apply(scope, event) {
          if (event?.value?.confirmed !== true) return { toast: '已取消' }
          const cfg = loadConfig(ctx, scope)
          const state = stateFor(scope)
          const rows = diffRows(localPlugins(), state.manifest, state.manifestSource, { dshGo: true })
          const jobs = rows.filter((row) => state.selected.has(row.name) && row.action)
          if (jobs.length === 0) {
            return { toast: state.selected.size > 0 ? '选中的都已安装' : '没有可执行的项' }
          }
          if (jobs.some((job) => job.action === 'install' && !job.localDir && !job.registrySpec)) {
            return { toast: '有项找不到安装来源' }
          }
          if (jobs.some((job) => job.action === 'push' || job.action === 'push-npm' || job.action === 'pull') && !cfg.ssh.host) {
            return { toast: '推/拉远端要先配置 ssh.host' }
          }
          const started = startApplyTask(ctx, cfg, jobs)
          if (!started.ok) return { toast: started.error }
          state.selected.clear()
          return [{ toast: `已开始处理 ${jobs.length} 项` }, { refresh: true }]
        },
      },
    })

    ctx.dshGo.panel('guide', {
      view(scope, caps) {
        try {
          return buildGuide(scope, caps, ctx)
        } catch {
          return { type: 'stack', title: '使用引导', children: [{ type: 'text', text: '引导加载失败' }] }
        }
      },
      actions: {
        'copy-config'(scope) {
          return copyConfig(scope)
        },
        'relay-push': relayPush,
        'relay-pull': relayPull,
        'ssh-test': sshTest,
        'ssh-scan': sshScan,
        'retry-failed': retryFailed,
        back() {
          return { open: 'panel:sync' }
        },
      },
    })

    ctx.dshGo.panel('relay-config', {
      view(scope, caps) {
        const en = enableText(caps)
        const cfg = loadConfig(ctx, scope)
        const components = Array.isArray(caps?.components) ? caps.components : []
        const canForm = components.includes('form') && components.includes('textField')
        const children = [{
          type: 'text',
          text: en
            ? (cfg.relay.repo ? `Current: ${cfg.relay.repo} · ${cfg.relay.branch} · ${cfg.relay.dir}` : 'No Git relay configured yet.')
            : (cfg.relay.repo ? `当前：${cfg.relay.repo} · 分支 ${cfg.relay.branch} · 目录 ${cfg.relay.dir}` : '还没有配置 Git 中转仓。'),
        }]
        if (canForm) {
          children.push({ type: 'form', submit: 'save-relay', submitLabel: en ? 'Save' : '保存', children: [
            { type: 'textField', label: en ? 'Repository URL' : '仓库地址', bind: 'data.relay.repo', placeholder: 'https://gitee.com/you/dsh-plugins.git' },
            { type: 'textField', label: en ? 'Branch' : '分支', bind: 'data.relay.branch', placeholder: cfg.relay.branch },
            { type: 'textField', label: en ? 'Directory' : '目录', bind: 'data.relay.dir', placeholder: cfg.relay.dir },
          ] })
        } else {
          children.push({ type: 'callout', tone: 'info', text: en
            ? 'This app version has no panel input; configure it on the desktop settings page.'
            : '当前 App 版本不支持面板输入，请用电脑端设置页配置。' })
        }
        children.push({ type: 'callout', tone: 'info', text: en
          ? 'Git uses system credentials. Fields left empty keep their current value.'
          : 'Git 用系统凭据；留空的字段保持原值。' })
        const view = { type: 'stack', title: en ? 'Configure Git relay' : '配置 Git 仓库', children }
        if (canForm) view.v = 2
        return view
      },
      data(scope, emit) {
        emit({ relay: { repo: '', branch: '', dir: '' } })
        return () => {}
      },
      actions: {
        'save-relay'(scope, event) {
          const values = event?.value?.values && typeof event.value.values === 'object' ? event.value.values : {}
          const pick = (key) => (typeof values[key] === 'string' ? values[key].trim() : '')
          const cfg = loadConfig(ctx, scope)
          const next = {
            relay: {
              repo: pick('data.relay.repo') || cfg.relay.repo,
              branch: pick('data.relay.branch') || cfg.relay.branch,
              dir: pick('data.relay.dir') || cfg.relay.dir,
            },
            ssh: cfg.ssh,
          }
          try { writeConfig(ctx, scope, next) } catch { return { toast: '保存失败，检查工作区权限' } }
          return [{ toast: '已保存 Git 仓库配置' }, { open: 'panel:sync' }]
        },
        back() {
          return { open: 'panel:sync' }
        },
      },
    })

    ctx.dshGo.panel('ssh-config', {
      view(scope, caps) {
        const en = enableText(caps)
        const cfg = loadConfig(ctx, scope)
        const components = Array.isArray(caps?.components) ? caps.components : []
        const canForm = components.includes('form') && components.includes('textField')
        const children = [{
          type: 'text',
          text: en
            ? (cfg.ssh.host ? `Current: ${cfg.ssh.user ? `${cfg.ssh.user}@` : ''}${cfg.ssh.host}:${cfg.ssh.port}` : 'No SSH host configured yet.')
            : (cfg.ssh.host ? `当前：${cfg.ssh.user ? `${cfg.ssh.user}@` : ''}${cfg.ssh.host}:${cfg.ssh.port}` : '还没有配置 SSH 主机。'),
        }]
        if (canForm) {
          children.push({ type: 'form', submit: 'save-ssh', submitLabel: en ? 'Save' : '保存', children: [
            { type: 'textField', label: en ? 'Host' : '主机', bind: 'data.ssh.host', placeholder: '192.168.1.10' },
            { type: 'textField', label: en ? 'Port' : '端口', bind: 'data.ssh.port', placeholder: String(cfg.ssh.port) },
            { type: 'textField', label: en ? 'User' : '用户', bind: 'data.ssh.user', placeholder: 'root' },
            { type: 'textField', label: en ? 'Identity file' : '私钥路径', bind: 'data.ssh.identity', placeholder: '~/.ssh/id_ed25519' },
            { type: 'textField', label: en ? 'Remote home' : '远端 HOME', bind: 'data.ssh.remoteHome', placeholder: cfg.ssh.remoteHome },
          ] })
        } else {
          children.push({ type: 'callout', tone: 'info', text: en
            ? 'This app version has no panel input; configure it on the desktop settings page.'
            : '当前 App 版本不支持面板输入，请用电脑端设置页配置。' })
        }
        children.push({ type: 'callout', tone: 'info', text: en
          ? 'SSH uses a key or agent. Fields left empty keep their current value.'
          : 'SSH 用密钥或 agent；留空的字段保持原值。' })
        const view = { type: 'stack', title: en ? 'Configure SSH' : '配置 SSH', children }
        if (canForm) view.v = 2
        return view
      },
      data(scope, emit) {
        emit({ ssh: { host: '', port: '', user: '', identity: '', remoteHome: '' } })
        return () => {}
      },
      actions: {
        'save-ssh'(scope, event) {
          const values = event?.value?.values && typeof event.value.values === 'object' ? event.value.values : {}
          const pick = (key) => (typeof values[key] === 'string' ? values[key].trim() : '')
          const cfg = loadConfig(ctx, scope)
          const port = Number(pick('data.ssh.port'))
          const next = {
            relay: cfg.relay,
            ssh: {
              host: pick('data.ssh.host') || cfg.ssh.host,
              port: Number.isInteger(port) && port > 0 && port < 65536 ? port : cfg.ssh.port,
              user: pick('data.ssh.user') || cfg.ssh.user,
              identity: pick('data.ssh.identity') || cfg.ssh.identity,
              remoteHome: pick('data.ssh.remoteHome') || cfg.ssh.remoteHome,
            },
          }
          try { writeConfig(ctx, scope, next) } catch { return { toast: '保存失败，检查工作区权限' } }
          return [{ toast: '已保存 SSH 配置' }, { open: 'panel:sync' }]
        },
        back() {
          return { open: 'panel:sync' }
        },
      },
    })

    ctx.dshGo.strip('pending', (scope, emit, caps) => {
      const en = String(caps?.locale || '').toLowerCase().startsWith('en')
      const tick = () => {
        try { emit(stripValue(scope, en)) } catch {}
      }
      tick()
      const timer = setInterval(tick, 60_000)
      timer.unref?.()
      return () => clearInterval(timer)
    })

    function importBuffer(scope, buffer, sourceName, kind) {
      let doc
      try {
        doc = JSON.parse(Buffer.isBuffer(buffer) ? buffer.toString('utf8') : String(buffer))
      } catch {
        return { toast: '文件不是合法 JSON' }
      }
      const manifest = validManifest(doc)
      if (!manifest) return { toast: '清单格式不对' }
      if (manifest.plugins.length === 0) return { toast: '清单里没有可同步插件' }
      const state = stateFor(scope)
      state.manifest = manifest
      state.manifestSource = { kind: kind || 'file' }
      state.importedAt = new Date().toISOString()
      state.sourceName = typeof sourceName === 'string' ? sourceName : null
      state.showAll = false
      state.selected.clear()
      persistImported(state)
      resetUiState()
      preselectRows(state, { dshGo: true })
      return [{ toast: `已导入 ${manifest.plugins.length} 个插件` }, { refresh: true }]
    }
  })

  ctx.inject(['webServer'], (webCtx) => {
    // Browser-login gate (mirrors dshmarket's fence): DSH ≤0.2.2 exposes
    // `connection.requestRejection(req)`; 0.2.3+ exposes `connection.admit(req)`
    // which reads `connection.authentication`, hence the extra declaration.
    // `undefined` = admitted; a number = reject with that status. A missing or
    // throwing gate fails closed (503/403) so the install/export endpoints never
    // open up to an unauthenticated or cross-origin caller.
    let gateCtx
    ctx.inject(['connection', 'connection.authentication'], (loginCtx) => {
      gateCtx = loginCtx
      return () => { if (gateCtx === loginCtx) gateCtx = undefined }
    })
    const reject = (req) => {
      let connection
      try { connection = (gateCtx ?? ctx).get('connection') } catch { connection = undefined }
      if (connection === undefined) return 503
      const gate = connection.requestRejection
      if (typeof gate === 'function') {
        try { return gate.call(connection, req) } catch { return 403 }
      }
      const admit = connection.admit
      if (typeof admit === 'function') {
        let answer
        try { answer = admit.call(connection, admissionFacts(req)) } catch { return 403 }
        if (typeof answer?.rejection === 'number') return answer.rejection
        return answer === undefined ? 403 : undefined
      }
      return undefined
    }
    const handler = async (req, res) => {
      try {
        const rejection = reject(req)
        if (rejection !== undefined) {
          res.writeHead(rejection, { 'content-type': 'text/plain; charset=utf-8' })
          res.end(rejection === 401 ? '需要先登录 DSH' : rejection === 503 ? 'DSH 登录检查尚未就绪' : '请求被拒绝')
          return
        }
        const url = new URL(req.url || '/', 'http://dsh.local')
        const path = url.pathname.replace(/\/+$/, '') || '/'
        if (req.method === 'GET' && path === '/dsh-go-plugin-sync/api/state') {
          webJson(res, 200, webSnapshot(ctx))
          return
        }
        if (req.method === 'GET' && path === '/dsh-go-plugin-sync/api/status') {
          webJson(res, 200, { task: readTaskStatus(), results: readTaskResults(), current: readTaskCurrent(), log: readLogTail(12), total: readTaskTotal() })
          return
        }
        if (req.method === 'POST' && path === '/dsh-go-plugin-sync/api/action') {
          const body = JSON.parse((await webReadBody(req)) || '{}')
          const action = typeof body.action === 'string' ? body.action : ''
          const scope = { sessionId: 'web-ui' }
          const cfg = loadConfig(ctx, scope)
          const state = stateFor(scope)
          if (action === 'clear') {
            clearUiState()
            webJson(res, 200, { ok: true })
            return
          }
          if (action === 'stop') {
            const result = stopTask()
            webJson(res, 200, result.ok ? { ok: true } : { error: result.error || '没有在运行的任务' })
            return
          }
          if (action === 'relay-pull') {
            if (!cfg.relay.repo) { webJson(res, 200, { error: '先配置中转仓' }); return }
            state.relayLoadedAt = 0
            resetUiState()
            const started = startTask('relay-pull', buildRelayPull(cfg))
            webJson(res, 200, started.ok ? { ok: true } : { error: started.error })
            return
          }
          if (action === 'relay-push') {
            if (!cfg.relay.repo) { webJson(res, 200, { error: '先配置中转仓' }); return }
            const local = localPlugins()
            const pushable = local.filter((plugin) => safeDirName(plugin.relDir))
            if (pushable.length === 0) { webJson(res, 200, { error: '本机没有可推送的插件' }); return }
            try {
              ensureStore()
              writeFileSync(pushManifestFile(), JSON.stringify(buildManifest(local), null, 2) + '\n')
            } catch {
              webJson(res, 200, { error: '写清单失败' })
              return
            }
            const started = startTask('relay-push', buildRelayPush(cfg, pushable, pushManifestFile()))
            webJson(res, 200, started.ok ? { ok: true, count: pushable.length } : { error: started.error })
            return
          }
          if (action === 'ssh-test') {
            if (!cfg.ssh.host) { webJson(res, 200, { error: '先配置 ssh.host' }); return }
            const started = startTask('ssh-test', buildSshTest(cfg))
            webJson(res, 200, started.ok ? { ok: true } : { error: started.error })
            return
          }
          if (action === 'ssh-scan') {
            if (!cfg.ssh.host) { webJson(res, 200, { error: '先配置 ssh.host' }); return }
            state.sshLoadedAt = 0
            resetUiState()
            const started = startTask('ssh-scan', buildSshScan(cfg))
            webJson(res, 200, started.ok ? { ok: true } : { error: started.error })
            return
          }
          webJson(res, 200, { error: '未知操作' })
          return
        }
        if (req.method === 'POST' && path === '/dsh-go-plugin-sync/api/config') {
          const body = JSON.parse((await webReadBody(req)) || '{}')
          const next = normalizeConfig(body.config || {})
          const scope = { sessionId: 'web-ui' }
          const target = configPathFor(ctx, scope)
          try {
            ensureStore()
            mkdirSync(dirname(target), { recursive: true })
            writeFileSync(target, JSON.stringify(next, null, 2) + '\n')
          } catch {
            webJson(res, 200, { error: '保存配置失败' })
            return
          }
          webJson(res, 200, { ok: true, config: next, path: target })
          return
        }
        if (req.method === 'POST' && path === '/dsh-go-plugin-sync/api/export') {
          const body = JSON.parse((await webReadBody(req)) || '{}')
          const names = Array.isArray(body.names) ? body.names.filter((n) => typeof n === 'string') : []
          const all = localPlugins()
          const chosen = names.length > 0 ? all.filter((plugin) => names.includes(plugin.name)) : all
          const result = buildSyncCode(chosen, { dshGo: Boolean(ctx.get?.('dshGo')) })
          if (result.error === 'empty') { webJson(res, 200, { error: '没有可同步的插件' }); return }
          if (result.error) { webJson(res, 200, { error: '同步码太大，请减少插件或改用中转' }); return }
          webJson(res, 200, { code: result.code, count: result.plugins, withFiles: result.withFiles })
          return
        }
        if (req.method === 'POST' && path === '/dsh-go-plugin-sync/api/import') {
          const body = JSON.parse((await webReadBody(req)) || '{}')
          const code = typeof body.code === 'string' ? body.code : ''
          const result = applySyncCode({ sessionId: 'web-ui' }, code, '网页版', { dshGo: Boolean(ctx.get?.('dshGo')) })
          if (result.error) { webJson(res, 200, { error: result.error }); return }
          webJson(res, 200, { ok: true, count: result.count, selected: result.selected })
          return
        }
        if (req.method === 'POST' && path === '/dsh-go-plugin-sync/api/apply') {
          const body = JSON.parse((await webReadBody(req)) || '{}')
          const names = Array.isArray(body.names) ? body.names.filter((n) => typeof n === 'string') : []
          const scope = { sessionId: 'web-ui' }
          const cfg = loadConfig(ctx, scope)
          const state = stateFor(scope)
          const rows = diffRows(localPlugins(), state.manifest, state.manifestSource, { dshGo: Boolean(ctx.get?.('dshGo')) })
          const jobs = rows.filter((row) => names.includes(row.name) && row.action)
          if (jobs.length === 0) { webJson(res, 200, { error: '没有可安装的项' }); return }
          if (jobs.some((job) => job.action === 'push' || job.action === 'push-npm' || job.action === 'pull') && !cfg.ssh.host) {
            webJson(res, 200, { error: '先配置 ssh.host' }); return
          }
          const started = startApplyTask(ctx, cfg, jobs)
          if (!started.ok) { webJson(res, 200, { error: started.error }); return }
          state.selected.clear()
          webJson(res, 200, { ok: true, count: jobs.length })
          return
        }
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
        res.end('not found')
      } catch (error) {
        try { webJson(res, 500, { error: String(error?.message || error) }) } catch {}
      }
    }
    ctx.effect(() => webCtx.webServer.register({ kind: 'prefix', path: '/dsh-go-plugin-sync', handler }), 'dsh-go-plugin-sync: web ui')
    try {
      const ws = webCtx.webServer
      const host = String(ws.host || '127.0.0.1')
      const shown = host === '0.0.0.0' || host === '::' ? '127.0.0.1' : host
      const bracketed = shown.includes(':') ? `[${shown}]` : shown
      console.log(`[dsh-go-plugin-sync] 设置页 API：${ws.protocol || 'http:'}//${bracketed}:${ws.port}/dsh-go-plugin-sync/api/`)
    } catch {}
  })
}
