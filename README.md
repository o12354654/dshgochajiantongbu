# dsh-go 插件同步（dsh-go-plugin-sync）

在 dsh-go 手机 App 里，把一台主机的插件清单打包成一串**同步码**，到另一台主机粘贴，就能自动安装缺少的插件。

同步只增不删：不会卸载或覆盖你已经有的插件；版本对不上、缺少文件、本机多出来的插件只做标记提醒，不自动处理。

> **测试阶段**：Git 仓库中转同步、SSH 直连同步目前仍处于测试阶段，接口和行为可能调整；日常快速同步请优先使用复制码。
>
> **产品定位**：本产品最初就是为「用复制码快速同步双端可兼容的插件」而设计的；Git 中转和 SSH 是后来补充的高级通道，不是主线。

## 功能

- **同步码**：面板里复制，另一台主机粘贴导入
- **自动解析安装来源**：优先用同步码里的文件，其次用本机/中转里的文件，最后按 `包名@版本` 从 npm 安装
- **部分选择 / 全选**：导入后默认选中同步码里的插件，可以手动取消或加选
- **逐项结果**：每个插件的成功/失败都会列出来，失败项带报错尾巴，可一键重试
- **状态条**：输入框上方显示「待同步 N 项 / 同步失败 N 项 / 插件已同步」
- **高级通道（测试阶段）**：Git 私有仓中转、SSH 直连（推送 / 拉取 / 拉远端清单）
- **使用引导**：面板里的「使用引导」有完整步骤
- **电脑端设置页**：设置 → 插件同步，导入同步码、勾选安装、配置 Git 中转和 SSH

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
4. 在同一页填写 **Git 中转**（仓库地址 / 分支 / 目录）和 **SSH**（主机 / 端口 / 用户 / 私钥 / profile），点**保存配置**

Windows 上支持同步码导入和安装；安装任务由 Node 直接执行，不依赖 `/bin/sh`。Git 中转和 SSH 推/拉暂不支持 Windows。

注意：电脑上装完插件后同样要重启一次 DSH。

## 同端与异端同步

同步码带来源标记（`from`），接收端据此分档处理：

- **同端**（电脑↔电脑、手机↔手机）：类型天然一致，不做复杂判断，缺少的插件全部预选、可直接安装
- **异端**（电脑↔手机）：才启用判断机制——手机原生插件在电脑端标为不支持；电脑/网页插件在手机端标为「来自另一端」、默认不选中，可手动勾选尝试；两端可用的插件正常预选
- 旧同步码没有来源标记时按异端保守处理

插件的运行环境仍会标出：手机原生（只有 `dshGo`）、两端可用（同时有 `dshGo` 和 `dsh.bundle`）、电脑/网页（只有 Cordis/网页半侧）。

四种组合都能同步：电脑↔电脑、手机↔手机、电脑↔手机（双向）。Git 中转与 SSH 属电脑↔电脑通道。

同步码、文件清单、Git 中转、SSH 都使用同一套类型判断；SSH 拉远端清单会同时看手机原生目录和 profile 里的 Cordis bundle。

## 只增不删

- 只安装本机缺少的插件
- 不卸载、不覆盖已有插件
- 同名但版本或内容不同：标「冲突」并给出提示，不自动替换
- 本机有、清单没有：标「清单里没有」，只提示
- 缺少文件且没有安装来源：标「缺文件」，只提示

## 高级配置

在工作区新建 `plugin-sync-config.json`（电脑端设置页保存 Git 中转 / SSH 配置时会写到这个路径；手机端不提供这两个通道）：

```json
{
  "relay": {
    "repo": "https://gitee.com/you/dsh-plugins.git",
    "branch": "main",
    "dir": "dsh-go-plugins"
  },
  "ssh": {
    "host": "192.168.1.10",
    "port": 22,
    "user": "root",
    "identity": "",
    "remoteHome": "~/.dsh",
    "dshPath": "dsh",
    "nodePath": "node",
    "profile": "web"
  }
}
```

- `relay`：电脑端可读写的 Git 仓库，设置页里可以「推送中转 / 拉取中转」
- `ssh`：本机引擎直连远端 DSH 主机；`identity` 填私钥路径，留空则用 ssh agent
- SSH 只支持密钥或 agent，不保存密码；Git 用系统凭据（HTTPS 令牌或 SSH 密钥）
- 手机端只做同步码：dsh-go 面板不提供 Git 中转 / SSH 的配置与执行入口，这两个通道仅在电脑端使用

## 限制

- **不能复用 DSH Remote 的加密通道**：DSH Remote 下 App 只能开关插件，安装/卸载要到远端那台机器执行；插件同步走同步码、Git 中转或 SSH
- 同步码（v3 紧凑编码）上限约 6000 字符；太长会自动退化成「只带清单」，再按 npm 版本安装
- Cordis 插件可能依赖 DSH 版本或平台，装不上会进失败清单
- 不同步插件的启用状态和插件配置
- 首次两端都要手动安装本插件
- Windows 只支持同步码安装；Git 中转和 SSH 暂不支持

## 安全

- 只粘贴可信来源的同步码：插件代码会在本机运行
- 同步码只包含插件的文本文件，不含密钥
- 写入插件目录时不会覆盖已经存在的目录

## 兼容性

- dsh-go App：1.6.1+（面板输入框使用 v2 视图）
- DSH：0.2.2-rc.1
- dsh-go 桥接：0.4.0

## 开发

```sh
node "$DSH_HOME/skills/dsh-go-plugin/kit/bin/check.mjs" . --load
```

---

## English

`dsh-go-plugin-sync` moves a dsh-go plugin set between hosts with a compact sync
code. Copy the code on one host, paste it into the Plugin sync panel on the
other, and missing plugins install automatically.

Add-only: it never uninstalls or overwrites existing plugins. Conflicts and
missing files are reported as warnings. Advanced transports: a private Git relay
or direct SSH.

**Status note:** the Git relay and SSH sync channels are still in testing and may
change. The product was originally designed for fast sync-code transfer of
plugins that work on both phone and desktop — prefer sync codes for everyday use.
