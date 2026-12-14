// 方案市场数据源：运行时从 Gitee 实时拉取，失败回退到打包快照。
//
// 只负责「拿到方案数据」，不碰安装链路。服务端 GET /api/solutions 调用
// getSolutions()，返回结构与打包快照 lib/solutions.json 完全一致，外加
// source='live' | 'snapshot' 与可选 error，供前端提示离线状态。
//
// Gitee raw 会 302 跳到带 signature 的 raw.giteeusercontent.com，Node fetch
// 自动跟随；但该跳转无 CORS 头，浏览器直连会被拦，所以必须在服务端拉取。
// 不硬编码签名 URL（会过期），downloadUrl 始终拼 gitee.com 的 raw 永久地址。

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const SNAPSHOT_FILE = fileURLToPath(new URL('./solutions.json', import.meta.url))

const RAW_BASE = 'https://gitee.com/o12354654/dsh-plugin-program-center/raw/main/solutions/'
const INDEX_URL = RAW_BASE + 'index.yml'
const FETCH_TIMEOUT_MS = 12000
const TTL_LIVE_MS = 5 * 60 * 1000
const TTL_FALLBACK_MS = 30 * 1000
const MAX_SOLUTIONS = 100

let cache = null     // { at, value } —— value.source 决定用哪个 TTL
let inflight = null  // 并发合并，避免瞬时多次刷新打爆 Gitee

function stripQuotes(s) {
  return String(s).replace(/^['"]|['"]$/g, '')
}

/** 解析 index.yml 的 industries 段与 solutions 段（当前格式规整，每行一个键）。 */
export function parseIndex(text) {
  const lines = String(text || '').split(/\r?\n/)
  const industries = []
  const entries = []
  let section = ''
  let current = null

  const flush = () => {
    if (!current) return
    if (section === 'industries') industries.push(current)
    else if (section === 'solutions') entries.push(current)
    current = null
  }

  for (const line of lines) {
    if (/^\s*#/.test(line) || line.trim() === '') continue
    const top = line.match(/^([A-Za-z_][\w-]*):\s*$/)
    if (top) {
      flush()
      section = top[1]
      continue
    }
    if (section !== 'industries' && section !== 'solutions') continue
    const item = line.match(/^\s*-\s*id:\s*(\S+)\s*$/)
    if (item) {
      flush()
      current = { id: item[1] }
      continue
    }
    if (!current) continue
    const kv = line.match(/^\s*([A-Za-z_][\w-]*):\s*(.*?)\s*$/)
    if (!kv) continue
    const val = kv[2]
    if (val.startsWith('[') && val.endsWith(']')) {
      current[kv[1]] = val.slice(1, -1).split(',').map((x) => stripQuotes(x.trim())).filter(Boolean)
    } else {
      current[kv[1]] = stripQuotes(val)
    }
  }
  flush()
  return { industries, entries }
}

/** 只接受 index.yml 声明的相对 file，拒绝 .. 越界与非法字符。 */
function validFile(file) {
  if (typeof file !== 'string' || !file.endsWith('.json')) return false
  if (!/^[A-Za-z0-9._\/-]+$/.test(file)) return false
  return !file.split('/').some((seg) => seg === '' || seg === '.' || seg === '..')
}

async function fetchText(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
  if (!res.ok) throw new Error(`HTTP ${res.status} @ ${url}`)
  return await res.text()
}

/** 实时拉取：index.yml → 逐方案 JSON → 与打包快照同结构的数据对象。 */
async function loadLive() {
  const indexText = await fetchText(INDEX_URL)
  const { industries, entries } = parseIndex(indexText)
  if (!Array.isArray(industries) || industries.length === 0) throw new Error('index.yml 未解析出行业')
  if (!Array.isArray(entries) || entries.length === 0) throw new Error('index.yml 未解析出方案')

  const indMap = new Map(industries.map((i) => [i.id, i]))
  const order = new Map(industries.map((i, idx) => [i.id, idx]))

  const solutions = []
  for (const entry of entries.slice(0, MAX_SOLUTIONS)) {
    const file = entry.file
    if (!validFile(file)) continue
    // 单个方案拉取失败（404/超时）只跳过它，不拖垮整批已成功拉取的方案。
    let text
    try { text = await fetchText(RAW_BASE + file) } catch { continue }
    let doc
    try { doc = JSON.parse(text) } catch { continue }
    const meta = doc && doc.solution
    if (!meta || !meta.id || !meta.industry) continue

    const plugins = Array.isArray(doc.plugins)
      ? doc.plugins.map((p) => ({
          name: p.name || '',
          version: p.version || '',
          title: p.title || p.name || '',
          kind: p.kind || '',
        }))
      : []
    const ind = indMap.get(meta.industry)
    solutions.push({
      id: meta.id,
      name: meta.name || meta.id,
      industry: meta.industry,
      industryName: ind ? ind.name : meta.industry,
      summary: meta.summary || '',
      tags: Array.isArray(meta.tags) ? meta.tags : [],
      author: meta.author || '',
      updated: meta.updated || '',
      file,
      downloadUrl: RAW_BASE + file,
      dsh: (doc.host && doc.host.dsh) || '',
      pluginCount: plugins.length,
      plugins,
      raw: text,
    })
  }
  if (solutions.length === 0) throw new Error('实时拉取未获得任何有效方案')

  solutions.sort((a, b) => {
    const oa = order.has(a.industry) ? order.get(a.industry) : 999
    const ob = order.has(b.industry) ? order.get(b.industry) : 999
    if (oa !== ob) return oa - ob
    return a.name.localeCompare(b.name, 'zh-Hans-CN')
  })

  return { generatedAt: new Date().toISOString(), industries, solutions }
}

function readSnapshot() {
  const data = JSON.parse(readFileSync(SNAPSHOT_FILE, 'utf8'))
  if (!data || !Array.isArray(data.solutions) || data.solutions.length === 0) {
    throw new Error('打包快照内容无效')
  }
  return data
}

/**
 * 取方案数据。TTL 内复用缓存；并发请求合并；实时失败回退快照。
 * 快照缺失会向外抛错，由 endpoint 转成明确错误响应，不崩溃。
 */
export async function getSolutions() {
  const now = Date.now()
  const ttl = cache ? (cache.value.source === 'live' ? TTL_LIVE_MS : TTL_FALLBACK_MS) : 0
  if (cache && now - cache.at < ttl) return cache.value
  if (inflight) return inflight

  inflight = (async () => {
    let value
    try {
      const data = await loadLive()
      value = { ...data, source: 'live' }
    } catch (error) {
      const snapshot = readSnapshot()
      value = { ...snapshot, source: 'snapshot', error: String(error?.message || error) }
    }
    cache = { at: Date.now(), value }
    return value
  })().finally(() => { inflight = null })

  return inflight
}
