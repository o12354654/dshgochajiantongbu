#!/usr/bin/env node
/**
 * 生成方案市场静态浏览页的数据文件 docs/data.js。
 * 零依赖，只用 Node 内置 fs/path。
 *
 * 功能代码在本仓库（dsh-go-plugin-sync 的 solution-market 分支），
 * 方案数据（含同步码/清单）在 o12354654/dsh-plugin-program-center 仓库。
 * 构建时从 program-center 读取方案，生成本地可离线浏览的 docs/data.js，
 * 以及供插件运行时实时拉取失败时回退的 lib/solutions.json 快照。
 *
 * 数据源（按优先级）：
 *   1. 命令行第一个参数 / 环境变量 PROGRAM_CENTER_DIR：program-center 仓库根目录
 *   2. 默认同级目录 ../dsh-plugin-program-center
 * 读取其中 solutions/index.yml（行业）与 solutions/*\/*.json（方案权威数据）。
 *
 * 用法：node scripts/build-site.js [program-center 目录]（或 npm run build -- <目录>）
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PROGRAM_CENTER_DIR = path.resolve(
  process.env.PROGRAM_CENTER_DIR ||
    process.argv[2] ||
    path.join(ROOT, '..', 'dsh-plugin-program-center')
);
const SOLUTIONS_DIR = path.join(PROGRAM_CENTER_DIR, 'solutions');
const DOCS_DIR = path.join(ROOT, 'docs');
const OUT_FILE = path.join(DOCS_DIR, 'data.js');
const LIB_DIR = path.join(ROOT, 'lib');
const SNAPSHOT_FILE = path.join(LIB_DIR, 'solutions.json');
const RAW_BASE = 'https://gitee.com/o12354654/dsh-plugin-program-center/raw/master/solutions/';

const warnings = [];

function warn(msg) {
  warnings.push(msg);
  console.warn('  [warn] ' + msg);
}

/** 轻量解析 index.yml 的 industries 段（当前格式规整：id/name/desc）。 */
function parseIndustries(yamlText) {
  const lines = yamlText.split(/\r?\n/);
  const industries = [];
  let inBlock = false;
  let current = null;

  for (const line of lines) {
    if (/^industries:\s*$/.test(line)) {
      inBlock = true;
      continue;
    }
    // 顶层键（如 solutions:）标志 industries 段结束
    if (inBlock && /^[A-Za-z_][\w-]*:\s*$/.test(line)) break;
    if (!inBlock) continue;
    if (/^\s*#/.test(line)) continue; // 跳过注释

    const idMatch = line.match(/^\s*-\s*id:\s*(\S+)\s*$/);
    if (idMatch) {
      if (current) industries.push(current);
      current = { id: idMatch[1], name: '', desc: '' };
      continue;
    }
    if (!current) continue;
    const nameMatch = line.match(/^\s*name:\s*(.*?)\s*$/);
    if (nameMatch) {
      current.name = stripQuotes(nameMatch[1]);
      continue;
    }
    const descMatch = line.match(/^\s*desc:\s*(.*?)\s*$/);
    if (descMatch) {
      current.desc = stripQuotes(descMatch[1]);
    }
  }
  if (current) industries.push(current);
  return industries;
}

function stripQuotes(s) {
  return s.replace(/^['"]|['"]$/g, '');
}

function main() {
  const indexPath = path.join(SOLUTIONS_DIR, 'index.yml');
  if (!fs.existsSync(indexPath)) {
    throw new Error(
      `找不到方案数据源 ${indexPath}；请用 PROGRAM_CENTER_DIR 或命令行参数指定 dsh-plugin-program-center 仓库路径`
    );
  }
  const industries = parseIndustries(fs.readFileSync(indexPath, 'utf8'));
  if (industries.length === 0) {
    warn('index.yml 未解析出任何行业，页面行业筛选可能为空');
  }
  const industryMap = new Map(industries.map((i) => [i.id, i]));

  const solutions = [];
  const seenIds = new Set();

  const dirs = fs
    .readdirSync(SOLUTIONS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  for (const dir of dirs) {
    const files = fs
      .readdirSync(path.join(SOLUTIONS_DIR, dir))
      .filter((f) => f.toLowerCase().endsWith('.json'))
      .sort();

    for (const file of files) {
      const abs = path.join(SOLUTIONS_DIR, dir, file);
      const raw = fs.readFileSync(abs, 'utf8');
      let doc;
      try {
        doc = JSON.parse(raw);
      } catch (e) {
        warn(`${dir}/${file} JSON 解析失败，已跳过：${e.message}`);
        continue;
      }

      const meta = doc && doc.solution;
      if (!meta || !meta.id || !meta.industry) {
        warn(`${dir}/${file} 缺少 solution.id / solution.industry，已跳过`);
        continue;
      }
      if (seenIds.has(meta.id)) {
        warn(`solution.id 重复：${meta.id}（${dir}/${file}），仍会收录但请注意唯一性`);
      }
      seenIds.add(meta.id);

      if (!industryMap.has(meta.industry)) {
        warn(`${meta.id} 的 industry="${meta.industry}" 未在 index.yml 登记，页面将回退显示该 id`);
      }

      const plugins = Array.isArray(doc.plugins)
        ? doc.plugins.map((p) => ({
            name: p.name || '',
            version: p.version || '',
            title: p.title || p.name || '',
            kind: p.kind || '',
          }))
        : [];

      if (plugins.length === 0) {
        warn(`${meta.id} 没有任何插件`);
      }
      for (const p of plugins) {
        if (p.kind && p.kind !== 'bundle') {
          warn(`${meta.id} 的插件 ${p.name} 的 kind="${p.kind}"（本市场只收 bundle）`);
        }
      }

      const ind = industryMap.get(meta.industry);
      solutions.push({
        id: meta.id,
        name: meta.name || meta.id,
        industry: meta.industry,
        industryName: ind ? ind.name : meta.industry,
        summary: meta.summary || '',
        tags: Array.isArray(meta.tags) ? meta.tags : [],
        author: meta.author || '',
        updated: meta.updated || '',
        file: `${dir}/${file}`, // 相对 solutions/ 的路径
        downloadUrl: RAW_BASE + `${dir}/${file}`, // 下载指向 program-center 仓库
        pluginCount: plugins.length,
        plugins,
        raw, // 原始 JSON 文本，用于"复制清单"离线可用
      });
    }
  }

  // 按行业顺序、再按方案名排序，保证输出稳定
  const order = new Map(industries.map((i, idx) => [i.id, idx]));
  solutions.sort((a, b) => {
    const oa = order.has(a.industry) ? order.get(a.industry) : 999;
    const ob = order.has(b.industry) ? order.get(b.industry) : 999;
    if (oa !== ob) return oa - ob;
    return a.name.localeCompare(b.name, 'zh-Hans-CN');
  });

  const data = {
    generatedAt: new Date().toISOString(),
    industries,
    solutions,
  };

  if (!fs.existsSync(DOCS_DIR)) fs.mkdirSync(DOCS_DIR, { recursive: true });
  const js = 'window.__SOLUTIONS__ = ' + JSON.stringify(data, null, 2) + ';\n';
  fs.writeFileSync(OUT_FILE, js, 'utf8');

  // 供插件运行时作为离线回退快照（实时拉取失败时用）。结构必须与 data.js 一致。
  if (!fs.existsSync(LIB_DIR)) fs.mkdirSync(LIB_DIR, { recursive: true });
  fs.writeFileSync(SNAPSHOT_FILE, JSON.stringify(data, null, 2) + '\n', 'utf8');

  const pluginTotal = solutions.reduce((n, s) => n + s.pluginCount, 0);
  console.log(
    `已生成 ${path.relative(ROOT, OUT_FILE)} 与 ${path.relative(ROOT, SNAPSHOT_FILE)}（数据源：${PROGRAM_CENTER_DIR}）：` +
      `${industries.length} 个行业 / ${solutions.length} 个方案 / ${pluginTotal} 个插件` +
      (warnings.length ? `，${warnings.length} 条告警` : '')
  );
}

try {
  main();
} catch (e) {
  console.error('构建失败：' + e.message);
  process.exit(1);
}
