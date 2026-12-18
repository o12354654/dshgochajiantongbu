/**
 * 极简版本范围比较器：判断一个 DSH 版本是否满足方案声明的 host.dsh 范围。
 * 零依赖，浏览器和 Node 都能用。支持 npm 风格常用写法：
 *   >=0.2.0    1.2.3        ^1.2.0 的脱字符会被当作 >=1.2.0 <2.0.0 处理
 *   >=0.2.0-rc.2   空格=AND   || = OR
 * 预发布按 node-semver 默认（includePrerelease=false）判定：版本带预发布时，
 * 某个 OR 分组内必须含有同 major.minor.patch 且自身带预发布的 comparator，
 * 该分组才允许这个预发布版本参与比较。与宿主 engines.dsh 判定保持一致。
 * 无法解析的范围返回 null（表示"无法判断"，UI 按不限处理）。
 */
(function (root, factory) {
  const api = factory()
  if (typeof module === 'object' && module.exports) module.exports = api
  else root.SemverRange = api
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  // 返回 [major,minor,patch, prerelease数组] 或 null
  function parse(v) {
    if (typeof v !== 'string') return null
    const m = v.trim().match(/^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/)
    if (!m) return null
    return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] ? m[4].split('.') : []]
  }

  // 比较两段基础版本；pre 为空视为正式版（高于任何预发布）
  function cmp(a, b) {
    for (let i = 0; i < 3; i++) {
      if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1
    }
    const pa = a[3], pb = b[3]
    if (pa.length === 0 && pb.length === 0) return 0
    if (pa.length === 0) return 1
    if (pb.length === 0) return -1
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const x = pa[i], y = pb[i]
      if (x === undefined) return -1
      if (y === undefined) return 1
      if (x === y) continue
      const xn = /^\d+$/.test(x), yn = /^\d+$/.test(y)
      if (xn && yn) return Number(x) < Number(y) ? -1 : 1
      if (xn) return -1 // 数字标识符低于非数字
      if (yn) return 1
      return x < y ? -1 : 1
    }
    return 0
  }

  // 单个 comparator，如 ">=1.2.3" / "1.2.3" / "^1.2.0"
  function single(raw, ver) {
    const m = raw.trim().match(/^(>=|<=|>|<|=|\^)?\s*(.+)$/)
    if (!m) return null
    const op = m[1] || '='
    const target = parse(m[2])
    if (!target) return null
    const c = cmp(ver, target)
    if (op === '>=') return c >= 0
    if (op === '<=') return c <= 0
    if (op === '>') return c > 0
    if (op === '<') return c < 0
    if (op === '=') return c === 0
    if (op === '^') {
      // ^1.2.3 := >=1.2.3 <2.0.0；^0.x.y 在此保守按同 minor 处理
      if (c < 0) return false
      const upper = target[0] > 0 ? [target[0] + 1, 0, 0, []] : [0, target[1] + 1, 0, []]
      return cmp(ver, upper) < 0
    }
    return null
  }

  // 取单个 comparator 解析后的目标版本（与 single 用同一套正则）
  function targetOf(raw) {
    const m = raw.trim().match(/^(>=|<=|>|<|=|\^)?\s*(.+)$/)
    if (!m) return null
    return parse(m[2])
  }

  // 返回 true/false 满足，null 表示范围无法解析
  function satisfies(version, range) {
    if (!range || !String(range).trim()) return null
    const v = parse(version)
    if (!v) return null
    const groups = String(range).split('||')
    let anyTrue = false, anyParsed = false
    for (const group of groups) {
      const parts = group.trim().split(/\s+/).filter(Boolean)
      if (!parts.length) continue
      let ok = true
      for (const part of parts) {
        const r = single(part, v)
        if (r === null) { ok = null; break }
        ok = ok && r
      }
      // 宿主 node-semver 在 includePrerelease=false 下的门槛：预发布版本还要
      // 同一 OR 分组里存在「目标带预发布且同 major.minor.patch」的 comparator
      // 才算命中。否则 0.3.1-rc.2 会被 >=0.3.0-alpha.1 <0.4.0-0 误判为兼容。
      if (ok === true && v[3].length > 0) {
        const sameTuplePre = parts.some(function (part) {
          const t = targetOf(part)
          return t && t[3].length > 0 &&
            t[0] === v[0] && t[1] === v[1] && t[2] === v[2]
        })
        if (!sameTuplePre) ok = false
      }
      if (ok === true) anyTrue = true
      if (ok !== null) anyParsed = true
    }
    if (anyTrue) return true
    return anyParsed ? false : null
  }

  return { parse, cmp, satisfies }
})
