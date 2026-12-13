# 方案市场网页浏览页

一个静态网页：按行业浏览、搜索、下载 DSH 方案（方案 = 一组插件的清单文件）。

## 分工

- **功能代码**（本页 + 构建脚本）：在本仓库 `dsh-go-plugin-sync` 的 `solution-market` 分支。
- **方案数据**（含同步码/清单的 `solutions/*.json`）：在 [o12354654/dsh-plugin-program-center](https://gitee.com/o12354654/dsh-plugin-program-center) 仓库 `master` 分支。

## 本地预览

直接用浏览器打开 `docs/index.html` 即可，无需起服务、无需联网。页面数据来自同目录的 `data.js`。

## 更新数据

新增或修改方案后（数据改在 program-center 仓库），在本仓库根目录跑一次：

```sh
npm run build:site
# 或显式指定 program-center 仓库路径：
PROGRAM_CENTER_DIR=../dsh-plugin-program-center node scripts/build-site.cjs
```

脚本会读取 program-center 的 `solutions/index.yml` 与 `solutions/*/*.json`，生成两份产物：

- `docs/data.js` — 静态浏览页用的数据，提交后页面数据即更新；
- `lib/solutions.json` — 插件内的离线快照（断网回退用），一并提交。

找不到数据源时脚本会明确报错退出，不会生成半成品。

> `docs/data.js` 与 `lib/solutions.json` 均由脚本生成，请勿手工编辑。页面的「下载方案 JSON」按钮指向 program-center 仓库的 raw 地址；「复制清单内容」用内嵌的原始 JSON，离线可用。

## 设置页「方案市场」tab

桌面 DSH 设置页 →「插件同步」→「方案市场」tab：数据由服务端运行时从 Gitee 实时拉取（Node fetch，跟随跳转，12 秒超时，5 分钟缓存），拉取失败自动回退到 `lib/solutions.json` 快照并显示离线提示。选中行业/搜索后点「一键安装」复用插件自带的「导入清单 → 批量安装」链路（`validManifest` → `diffRows` → `startApplyTask`），安装进度在原「插件同步」页的日志区查看。新增方案只需更新 program-center 的 `solutions/*.json` 与 `index.yml`，无需发版插件；`lib/solutions.json` 仅作为离线兜底，随插件发版时由 `npm run build:site` 刷新。
