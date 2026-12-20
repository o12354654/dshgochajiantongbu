#!/usr/bin/env node
'use strict'

// 发布前自检：确认 package.json 的 engines.dsh 范围在「严格徽章口径」下，
// 对本插件承诺的每个 DSH 版本判定都符合预期矩阵。
// 判定逻辑复用 docs/semver-range.js 的唯一真源，与方案市场网页徽章、面板
// 筛选同一把尺子（含同元组预发布门槛，等价于 node-semver 的
// includePrerelease=false）。注意这与宿主真实安装判定是两套口径——宿主
// 按 includePrerelease=true 判定 engines.dsh（无 engines 才回退 peer），
// 本脚本锁定的是徽章口径的承诺矩阵，改动范围破坏任一承诺即非零退出。

const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '..')

// docs/semver-range.js 是浏览器/Node 通用的 UMD，用带 module 的作用域求值，
// 取它的 module.exports（与 build-site.cjs 直接拷贝该文件互不干扰）。
function loadSemverRange() {
  const src = fs.readFileSync(path.join(root, 'docs', 'semver-range.js'), 'utf8')
  const sandboxModule = { exports: {} }
  new Function('module', 'exports', src)(sandboxModule, sandboxModule.exports)
  if (!sandboxModule.exports || typeof sandboxModule.exports.satisfies !== 'function') {
    throw new Error('无法从 docs/semver-range.js 载入 satisfies')
  }
  return sandboxModule.exports
}

// [版本, 宿主实测是否兼容] —— 覆盖三段范围的下界/上界、两个历史坑和跨元组预发布
const MATRIX = [
  ['0.2.0', false],          // 低于最低门槛
  ['0.2.1-rc.2', true],      // 第一段下界（预发布）
  ['0.2.1-rc.4', true],      // 同元组更高的预发布
  ['0.2.1', true],           // 正式版
  ['0.2.2-rc.1', true],      // 第二段下界（历史坑：旧上限把它整段排除）
  ['0.2.2-rc.5', true],
  ['0.2.2', true],
  ['0.3.0-alpha.1', true],   // 第三段下界
  ['0.3.0-rc.2', true],      // dsh-Go 内置版本（历史坑：旧上限把它排除）
  ['0.3.0', true],
  ['0.3.1-rc.2', false],     // 不同元组的预发布，不随 >=0.3.0-alpha.1 放行
  ['0.3.2-rc.1', false],
  ['0.4.0-alpha.1', false],  // 越过上界
  ['0.4.0', false],
]

function main() {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
  const range = pkg.engines && pkg.engines.dsh
  if (!range) {
    console.error('FAIL package.json 缺少 engines.dsh')
    process.exit(1)
  }
  const { satisfies } = loadSemverRange()

  let failed = 0
  console.log('engines.dsh = ' + range)
  for (const [version, expected] of MATRIX) {
    const actual = satisfies(version, range)
    const ok = actual === expected
    if (!ok) failed++
    console.log(
      (ok ? '  ok  ' : ' FAIL ') + version.padEnd(14) +
      ' 期望=' + String(expected).padEnd(5) + ' 实际=' + String(actual)
    )
  }

  if (failed) {
    console.error('\nFAIL ' + failed + '/' + MATRIX.length + ' 项判定与宿主不符，禁止发布')
    process.exit(1)
  }
  console.log('\nPASS ' + MATRIX.length + '/' + MATRIX.length + ' 项判定一致，engines.dsh 可用')
}

main()
