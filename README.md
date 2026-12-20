# dsh-go 插件同步（dsh-go-plugin-sync）

在 dsh-go 手机 App 里，把一台主机的插件清单打包成一串**同步码**，到另一台主机粘贴，就能自动安装缺少的插件。

同步只增不删：不会卸载或覆盖你已经有的插件；版本对不上、缺少文件、本机多出来的插件只做标记提醒，不自动处理。

> **同步方式**：手机↔手机、手机↔电脑、电脑↔电脑都用**同步码**；清单太大装不进同步码时，电脑端设置页可导出/导入**清单文件**（JSON），用微信或网盘搬运。

> **从 0.5.x 升级到 0.6.0（破坏性）**：Git 中转与 SSH 两个通道已移除，`plugin-sync-config.json` 配置一并作废，电脑端设置页不再有这两块界面。原来用中转/SSH 的，请改用同步码；大清单改用「导出/导入清单文件」。

## 功能

- **同步码**：面板里复制，另一台主机粘贴导入
- **自动解析安装来源**：优先用同步码里的文件，其次用本机已有文件，最后按 `包名@版本` 从 npm 安装
- **部分选择 / 全选**：导入后默认选中同步码里的插件，可以手动取消或加选
- **逐项结果**：每个插件的成功/失败都会列出来，失败项带报错尾巴，可一键重试
- **状态条**：输入框上方显示「待同步 N 项 / 同步失败 N 项 / 插件已同步」
- **清单文件（可选）**：电脑端设置页可导出/导入 `plugin-sync-manifest.json`，搬运同步码装不下的大清单
- **使用引导**：面板里的「使用引导」有完整步骤
- **电脑端设置页**：设置 → 插件同步，导入同步码、勾选安装、导出/导入清单文件

## 安装

需要 dsh-go 手机 App（建议 1.6.1+）和本机 DSH 引擎。

```sh
# 方式一：从 npm 安装
dsh plugin --profile web add dsh-go-plugin-sync

# 方式二：直接从 Gitee 安装
dsh plugin --profile web add git+https://gitee.com/o12354654/dshgochajiantongbucha.git

# 方式三：克隆到本地再安装
git clone https://gitee.com/o12354654/dshgochajiantongbucha.git
dsh plugin --profile web add ./dshgochajiantongbucha
```

装完在 App 的「引擎」页重启一次引擎。

## 使用

1. 在 A 主机打开「插件同步」，选中要同步的插件（或全选），点**复制同步码**
2. 到 B 主机打开「插件同步」，把同步码粘进输入框，点**导入同步码**
3. 列表会默认选中同步码里的插件；不需要的可以点掉
4. 点确认框的**下载并安装**，后台开始安装
5. 面板会显示逐项结果；失败项点**重试失败项**
6. 装完后重启一次引擎让新插件加载

两端第一次都要手动装一次本插件，之后就能复制粘贴。

## 电脑端（设置页）

电脑上的 DSH 不需要 dsh-go 桥接，也不需要打开网页。装好插件并重启 DSH 后，打开 **设置 → 插件同步**，直接在里面完成：

1. 粘贴同步码，点**导入同步码**
2. 在插件列表里勾选要安装的项（默认选中同步码里的插件）
3. 点**下载并安装**，下方显示任务状态
4. 清单太大、装不进同步码时：点**导出清单文件**存成 JSON，在另一台电脑点**导入清单文件**

Windows 上同步码和清单文件都能用来安装；安装任务由 Node 直接执行，不依赖 `/bin/sh`。

注意：电脑上装完插件后同样要重启一次 DSH。

## 同端与异端同步

同步码带来源标记（`from`），接收端据此分档处理：

- **同端**（电脑↔电脑、手机↔手机）：类型天然一致，不做复杂判断，缺少的插件全部预选、可直接安装
- **异端**（电脑↔手机）：才启用判断机制——手机原生插件在电脑端标为不支持；电脑/网页插件在手机端标为「来自另一端」、默认不选中，可手动勾选尝试；两端可用的插件正常预选
- 旧同步码没有来源标记时按异端保守处理

插件的运行环境仍会标出：手机原生（只有 `dshGo`）、两端可用（同时有 `dshGo` 和 `dsh.bundle`）、电脑/网页（只有 Cordis/网页半侧）。

四种组合都能同步：电脑↔电脑、手机↔手机、电脑↔手机（双向）。

同步码与清单文件都使用同一套类型判断：手机原生插件在电脑端标为不支持；电脑/网页插件在手机端标为「来自另一端」；两端可用的插件正常预选。

## 只增不删

- 只安装本机缺少的插件
- 不卸载、不覆盖已有插件
- 同名但版本或内容不同：标「冲突」并给出提示，不自动替换
- 本机有、清单没有：标「清单里没有」，只提示
- 缺少文件且没有安装来源：标「缺文件」，只提示

## 清单文件（可选）

同步码上限约 6000 字符，装不下的大清单可以用文件搬：

1. 电脑端 设置 → 插件同步，点**导出清单文件**，得到 `plugin-sync-manifest.json`
2. 用微信 / 网盘 / 局域网把文件传到另一台电脑
3. 另一台电脑打开同一页，点**导入清单文件**，勾选后**下载并安装**

清单文件是一份可读的 JSON（`{ "v": 1, "plugins": [...] }`），能直接打开查看和 diff；它只含插件清单（名称/版本/来源），不含插件代码和密钥；没有 npm 来源的插件在接收端会标「缺文件」。手机端不提供文件导入导出，请用同步码。

## 限制

- **不能复用 DSH Remote 的加密通道**：DSH Remote 下 App 只能开关插件，安装/卸载要到远端那台机器执行；插件同步走同步码或清单文件
- 同步码（v3 紧凑编码）上限约 6000 字符；太长会自动退化成「只带清单」，再按 npm 版本安装
- Cordis 插件可能依赖 DSH 版本或平台，装不上会进失败清单
- 不同步插件的启用状态和插件配置
- 首次两端都要手动安装本插件
- Windows 上用同步码/清单文件安装均可；手机端只做同步码

## 安全

- 只粘贴可信来源的同步码：插件代码会在本机运行
- 同步码与清单文件只包含插件清单和文本文件，不含密钥
- 写入插件目录时不会覆盖已经存在的目录

## 兼容性

- dsh-go App：1.6.1+（已在 1.9.2 上按原生插件协议 v1 核对）
- DSH：0.2.1-rc.2 ~ 0.3.x（含 dsh-Go 2.0.0 内置的 0.3.0-rc.2，原生插件协议 v1 不受 0.3 破坏性变更影响）
- dsh-go 桥接：0.4.0

## 开发

```sh
node "$DSH_HOME/skills/dsh-go-plugin/kit/bin/check.mjs" . --load
```

发布前再跑一次版本范围自检，确认 `engines.dsh` 对承诺的每个 DSH 版本在严格徽章口径下判定都符合矩阵：

```sh
npm run check:engines
```

`prepublishOnly` 已挂上这条命令，范围被改坏时 `npm publish` 会直接拦下。自检的判定逻辑与方案市场网页徽章、面板筛选共用 `docs/semver-range.js` 这一份实现，避免两把尺子。注意这与宿主实际安装判定是两套口径：宿主按 `includePrerelease=true` 判定 `engines.dsh`，无 `engines` 时才回退查 `@deepseek-ai/dsh*` peer。

---

## English

`dsh-go-plugin-sync` moves a dsh-go plugin set between hosts with a compact sync
code. Copy the code on one host, paste it into the Plugin sync panel on the
other, and missing plugins install automatically.

Add-only: it never uninstalls or overwrites existing plugins. Conflicts and
missing files are reported as warnings.

For lists too large for a sync code, the desktop settings page can export and
import a `plugin-sync-manifest.json` file; move that file by chat or cloud drive.
Phones use sync codes as usual.
