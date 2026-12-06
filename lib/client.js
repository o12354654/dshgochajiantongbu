window.__ModuleLoader__.load({
  id: 'dsh-go-plugin-sync',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const API = '/dsh-go-plugin-sync/api'
    const zh = (navigator.language || '').toLowerCase().indexOf('zh') === 0
    const T = (cn, en) => (zh ? cn : en)
    const INPUT = {
      width: '100%',
      boxSizing: 'border-box',
      padding: '6px 8px',
      borderRadius: '6px',
      border: '1px solid rgba(128,128,128,.35)',
      background: 'transparent',
      color: 'inherit',
      font: 'inherit',
      fontSize: '13px',
    }
    const LABEL = { display: 'block', margin: '8px 0 0', fontSize: '12px', opacity: 0.7 }
    const BUTTON = {
      padding: '6px 12px',
      borderRadius: '6px',
      border: '1px solid rgba(128,128,128,.35)',
      background: 'transparent',
      color: 'inherit',
      font: 'inherit',
      fontSize: '13px',
      cursor: 'pointer',
    }
    const PRIMARY = { ...BUTTON, background: '#3D6FD6', borderColor: '#3D6FD6', color: '#fff' }
    const BADGE = {
      fontSize: '11px',
      lineHeight: '16px',
      padding: '0 6px',
      borderRadius: '8px',
      border: '1px solid rgba(128,128,128,.3)',
      opacity: 0.75,
    }

    function api(path, body) {
      const options = body === undefined
        ? {}
        : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
      return fetch(`${API}/${path}`, options).then((response) => response.json())
    }

    function Field({ label, value, onChange, placeholder, type }) {
      return h('label', { style: LABEL }, label,
        h('input', {
          type: type || 'text',
          value: value == null ? '' : String(value),
          placeholder: placeholder || '',
          onChange: (event) => onChange(event.target.value),
          style: { ...INPUT, marginTop: '4px' },
        }))
    }

    function SyncSettings() {
      const [rows, setRows] = React.useState([])
      const [results, setResults] = React.useState([])
      const [log, setLog] = React.useState([])
      const [picked, setPicked] = React.useState({})
      const [code, setCode] = React.useState('')
      const [config, setConfig] = React.useState(null)
      const [status, setStatus] = React.useState('')
      const [tone, setTone] = React.useState('')
      const [busy, setBusy] = React.useState(false)
      const [configPath, setConfigPath] = React.useState('')
      const [task, setTask] = React.useState(null)
      const [current, setCurrent] = React.useState(null)
      const [cleared, setCleared] = React.useState(false)
      const [queue, setQueue] = React.useState(null)
      const [taskTotal, setTaskTotal] = React.useState(0)
      const wasRunning = React.useRef(false)
      const codeRef = React.useRef(null)

      const note = (text, kind) => { setStatus(text); setTone(kind || '') }

      const load = () => api('state').then((snapshot) => {
        if (snapshot.error) { note(snapshot.error, 'bad'); return }
        setRows(snapshot.rows || [])
        setCleared(Boolean(snapshot.cleared))
        setResults(snapshot.results || [])
        setLog(snapshot.log || [])
        setConfig(snapshot.config || null)
        setConfigPath(snapshot.configPath || '')
        const next = {}
        for (const name of snapshot.selected || []) next[name] = true
        setPicked(next)
      }).catch((error) => note(String(error && error.message || error), 'bad'))

      React.useEffect(() => { load() }, [])
      React.useEffect(() => {
        const tick = () => api('status').then((snapshot) => {
          if (snapshot.results) setResults(snapshot.results)
          if (snapshot.log) setLog(snapshot.log)
          if (snapshot.total) setTaskTotal(snapshot.total)
          setTask(snapshot.task || null)
          setCurrent(snapshot.current || null)
          if (!snapshot.task) return
          if (wasRunning.current && !snapshot.task.running) {
            note(snapshot.task.ok === false
              ? T(`上次失败 ${snapshot.task.failed} 项`, `Last run failed: ${snapshot.task.failed}`)
              : T('上次完成', 'Last run finished'), snapshot.task.ok === false ? 'bad' : 'good')
            load()
          }
          wasRunning.current = Boolean(snapshot.task.running)
        }).catch(() => {})
        tick()
        const timer = setInterval(tick, 1000)
        return () => clearInterval(timer)
      }, [])

      const kindLabel = (kind) => kind === 'native'
        ? T('手机端', 'Phone')
        : kind === 'both'
          ? T('双端', 'Both')
          : kind === 'bundle'
            ? T('电脑端', 'Desktop')
            : ''
      const toggle = (name, checked) => setPicked((previous) => ({ ...previous, [name]: checked }))
      const installedRows = rows.filter((row) => row.status === 'same')
      const pendingRows = rows.filter((row) => row.status !== 'same')
        .slice().sort((a, b) => Number(Boolean(b.action)) - Number(Boolean(a.action)))
      const all = (checked) => {
        const next = {}
        for (const row of pendingRows) next[row.name] = checked
        setPicked(next)
      }
      const rowView = (row) => h('label', {
        key: row.name,
        style: { display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 0', opacity: row.action ? 1 : 0.55 },
      },
        h('input', {
          type: 'checkbox',
          checked: Boolean(picked[row.name]),
          disabled: !row.action,
          onChange: (event) => toggle(row.name, event.target.checked),
        }),
        h('span', { style: { fontWeight: 500 } }, row.name),
        row.kind && h('span', { style: BADGE }, kindLabel(row.kind)),
        h('span', { style: { marginLeft: 'auto', fontSize: '12px', opacity: 0.65 } }, row.subtitle || row.status))
      const importCode = () => {
        if (!code.trim()) { note(T('先粘贴同步码', 'Paste a sync code first'), 'bad'); return }
        setBusy(true)
        api('import', { code }).then((result) => {
          setBusy(false)
          if (result.error) { note(result.error, 'bad'); return }
          setCode('')
          note(T(`已导入 ${result.count} 个插件，选中 ${result.selected} 个`, `Imported ${result.count}, selected ${result.selected}`), 'good')
          load()
        }).catch((error) => { setBusy(false); note(String(error && error.message || error), 'bad') })
      }
      const copyCode = () => {
        setBusy(true)
        api('export', {}).then((result) => {
          setBusy(false)
          if (result.error) { note(result.error, 'bad'); return }
          setCode(result.code)
          const summary = T(
            `同步码已生成（${result.count} 个插件${result.withFiles ? '，含文件' : ''}）`,
            `Sync code generated (${result.count} plugins${result.withFiles ? ', with files' : ''})`
          )
          const fallback = () => {
            try { codeRef.current?.focus(); codeRef.current?.select() } catch {}
            note(summary + T('，已填入下方文本框，按 Ctrl+C 复制', ' — filled below, press Ctrl+C to copy'), 'good')
          }
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(result.code).then(
              () => note(summary + T('，已复制到剪贴板', ' — copied to clipboard'), 'good'),
              fallback,
            )
          } else fallback()
        }).catch((error) => { setBusy(false); note(String(error && error.message || error), 'bad') })
      }
      const applySelected = () => {
        const names = rows.filter((row) => row.action && picked[row.name]).map((row) => row.name)
        if (names.length === 0) { note(T('先选择要安装的插件', 'Select plugins to install'), 'bad'); return }
        setBusy(true)
        api('apply', { names }).then((result) => {
          setBusy(false)
          if (result.error) { note(result.error, 'bad'); return }
          setQueue({ names, at: Date.now() })
          setResults([])
          note(T(`已开始执行 ${result.count} 项`, `Running ${result.count}`), 'good')
        }).catch((error) => { setBusy(false); note(String(error && error.message || error), 'bad') })
      }
      const clearList = () => {
        if (!window.confirm(T('重置插件列表？导入新的同步码后会恢复。', 'Reset the plugin list? Import a new sync code to restore it.'))) return
        setBusy(true)
        api('action', { action: 'clear' }).then((result) => {
          setBusy(false)
          if (result.error) { note(result.error, 'bad'); return }
          note(T('已重置插件列表', 'Plugin list reset'), 'good')
          load()
        }).catch((error) => { setBusy(false); note(String(error && error.message || error), 'bad') })
      }
      const stopRun = () => {
        if (!window.confirm(T('取消当前任务？已完成的项不会回滚。', 'Stop the running task? Finished items are not rolled back.'))) return
        setBusy(true)
        api('action', { action: 'stop' }).then((result) => {
          setBusy(false)
          if (result.error) { note(result.error, 'bad'); return }
          note(T('已取消任务', 'Task cancelled'), 'good')
          load()
        }).catch((error) => { setBusy(false); note(String(error && error.message || error), 'bad') })
      }
      const setPath = (path, value) => setConfig((previous) => {
        const next = { ...previous }
        const keys = path.split('.')
        let cursor = next
        for (let index = 0; index < keys.length - 1; index += 1) {
          cursor[keys[index]] = { ...(cursor[keys[index]] || {}) }
          cursor = cursor[keys[index]]
        }
        cursor[keys[keys.length - 1]] = value
        return next
      })
      const runAction = (action, message) => {
        setBusy(true)
        api('action', { action }).then((result) => {
          setBusy(false)
          if (result.error) { note(result.error, 'bad'); return }
          note(message, 'good')
        }).catch((error) => { setBusy(false); note(String(error && error.message || error), 'bad') })
      }
      const saveConfig = () => {
        if (!config) { note(T('配置还没加载完，稍后再试', 'Configuration is not loaded yet'), 'bad'); return }
        setBusy(true)
        api('config', { config }).then((result) => {
          setBusy(false)
          if (result.error) { note(result.error, 'bad'); return }
          setConfig(result.config)
          setConfigPath(result.path || configPath)
          note(T('配置已保存', 'Configuration saved'), 'good')
        }).catch((error) => { setBusy(false); note(String(error && error.message || error), 'bad') })
      }

      const relay = config && config.relay ? config.relay : { repo: '', branch: 'main', dir: 'dsh-go-plugins' }
      const ssh = config && config.ssh ? config.ssh : { host: '', port: 22, user: '', identity: '', remoteHome: '~/.dsh', dshPath: 'dsh', nodePath: 'node', profile: 'web' }

      const running = Boolean(task && task.running)
      const doneCount = results.length
      const total = taskTotal || (queue && Array.isArray(queue.names) ? queue.names.length : 0)
      const elapsed = running && task && task.startedAt ? Math.max(0, Math.round((Date.now() - task.startedAt) / 1000)) : 0
      const actionLabel = (kind) => kind === 'install' ? T('安装', 'install') : kind === 'apply' ? T('同步', 'sync') : T('执行', 'run')
      const progress = task && h('div', {
        style: {
          display: 'flex', flexDirection: 'column', gap: '6px', padding: '10px 12px', borderRadius: '8px',
          border: '1px solid rgba(61,111,214,.35)', background: 'rgba(61,111,214,.06)',
        },
      },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600 } },
          running
            ? T(`${actionLabel(task.kind)}中${current ? `：${current.name}` : '（准备中）'}`, `${actionLabel(task.kind)}${current ? `: ${current.name}` : ' (preparing)'}`)
            : T(`上次${actionLabel(task.kind)}结束`, `Last ${actionLabel(task.kind)} ended`),
          running && h('button', {
            type: 'button',
            style: { ...BUTTON, marginLeft: 'auto', padding: '1px 8px', fontSize: '12px' },
            onClick: stopRun,
          }, T('取消任务', 'Stop')),
          running && h('span', { style: { fontSize: '12px', fontWeight: 400, opacity: 0.7 } }, `${elapsed}s`)),
        running && h('div', { style: { height: '4px', borderRadius: '2px', background: 'rgba(128,128,128,.25)', overflow: 'hidden' } },
          h('div', {
            style: {
              height: '100%',
              width: total > 0 ? `${Math.min(100, Math.round((doneCount / total) * 100))}%` : '15%',
              background: '#3D6FD6',
              transition: 'width .3s',
            },
          })),
        h('div', { style: { fontSize: '12px', opacity: 0.8 } },
          running
            ? T(`已完成 ${doneCount}${total > 0 ? ` / ${total}` : ''} 项${current ? `，正在处理 ${current.name}` : ''}`, `Done ${doneCount}${total > 0 ? ` / ${total}` : ''}${current ? `, processing ${current.name}` : ''}`)
            : T(`成功 ${results.filter((item) => item.ok).length} 项，失败 ${results.filter((item) => !item.ok).length} 项`, `${results.filter((item) => item.ok).length} ok, ${results.filter((item) => !item.ok).length} failed`)),
        running && elapsed >= 30 && h('div', { style: { fontSize: '12px', opacity: 0.65 } },
          T('插件从 npm 下载，网络慢时可能要几分钟，请保持页面打开。', 'Plugins come from npm; slow networks can take minutes. Keep this page open.')))

      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '14px', maxWidth: '760px' } },
        h('div', { style: { fontSize: '13px', opacity: 0.7 } },
          T('从同步码安装缺少的插件；已有版本不动，冲突以本机为准，更新交给 DSH 本体。同端同步码可直接安装；标为来自另一端的插件也能尝试安装，是否生效以实际运行为准。', 'Install missing plugins from a sync code; conflicts keep the local copy and updates are left to DSH. Same-end codes install directly; plugins marked as from the other end can still be tried; whether they work depends on the host.')),

        h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
          h('div', { style: { fontWeight: 600 } }, T('同步码', 'Sync code')),
          h('textarea', {
            ref: codeRef,
            value: code,
            rows: 4,
            placeholder: 'DSHSYNC1:…',
            onChange: (event) => setCode(event.target.value),
            style: { ...INPUT, fontFamily: 'ui-monospace, monospace', minHeight: '80px', resize: 'vertical' },
          }),
          h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
            h('button', { type: 'button', style: BUTTON, disabled: busy, onClick: copyCode }, T('复制同步码', 'Copy sync code')),
            h('button', { type: 'button', style: PRIMARY, disabled: busy, onClick: importCode }, T('导入同步码', 'Import code')),
            h('button', { type: 'button', style: BUTTON, disabled: busy, onClick: load }, T('刷新', 'Refresh')))),

        cleared && h('div', { style: { fontSize: '12px', opacity: 0.6 } },
          T('插件列表已重置，重新导入同步码后会恢复。', 'The plugin list was reset. Import a new sync code to restore it.')),

        pendingRows.length > 0 && h('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } },
          h('div', { style: { fontWeight: 600 } }, T('待处理插件', 'Pending plugins')),
          ...pendingRows.map(rowView),
          h('div', { style: { display: 'flex', gap: '8px', marginTop: '4px', flexWrap: 'wrap' } },
            h('button', { type: 'button', style: BUTTON, onClick: () => all(true) }, T('全选', 'Select all')),
            h('button', { type: 'button', style: BUTTON, onClick: () => all(false) }, T('取消全选', 'Deselect all')),
            h('button', { type: 'button', style: PRIMARY, disabled: busy || running, onClick: applySelected }, T('下载并安装', 'Download & install')),
            h('button', { type: 'button', style: BUTTON, disabled: busy || running, onClick: clearList }, T('重置插件列表', 'Reset plugin list')))),

        installedRows.length > 0 && h('details', { style: { fontSize: '13px' } },
          h('summary', { style: { cursor: 'pointer', opacity: 0.7 } },
            T(`已安装 ${installedRows.length} 个（点击展开）`, `${installedRows.length} installed (expand)`)),
          h('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '6px' } },
            ...installedRows.map(rowView))),

        progress,

        status && h('div', { style: { fontSize: '13px', color: tone === 'bad' ? '#c62828' : tone === 'good' ? '#2e7d32' : 'inherit' } }, status),

        results.length > 0 && h('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px' } },
          ...results.map((item) => h('div', {
            key: `${item.action || ''}:${item.name}`,
            style: { fontSize: '12px', color: item.ok ? '#2e7d32' : '#c62828', wordBreak: 'break-word' },
          }, `${item.ok ? '✓' : '✗'} ${item.name}${item.message ? ` — ${item.message}` : ''}`))),

        task && !task.running && task.ok && results.some((item) => item.ok && item.action === 'install') &&
          h('div', { style: { fontSize: '13px', color: '#1565c0' } },
            T('新插件需重启 DSH 后才会加载（完全退出再启动）', 'New plugins load after a full DSH restart.')),

        log.length > 0 && h('details', { style: { fontSize: '13px' } },
          h('summary', { style: { cursor: 'pointer', opacity: 0.7 } }, T('日志尾部', 'Log tail')),
          h('pre', { style: { fontSize: '11px', opacity: 0.75, whiteSpace: 'pre-wrap', wordBreak: 'break-all', margin: '6px 0 0' } }, log.join('\n'))),

        h('div', { style: { borderTop: '1px solid rgba(128,128,128,.2)', paddingTop: '12px' } },
          h('div', { style: { fontWeight: 600, marginBottom: '4px' } }, T('Git 中转（可选）', 'Git relay (optional)')),
          h(Field, { label: T('仓库地址', 'Repository'), value: relay.repo, onChange: (value) => setPath('relay.repo', value), placeholder: 'https://gitee.com/you/dsh-plugins.git' }),
          h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' } },
            h(Field, { label: T('分支', 'Branch'), value: relay.branch, onChange: (value) => setPath('relay.branch', value) }),
            h(Field, { label: T('目录', 'Directory'), value: relay.dir, onChange: (value) => setPath('relay.dir', value) }))),

        h('div', { style: { borderTop: '1px solid rgba(128,128,128,.2)', paddingTop: '12px' } },
          h('div', { style: { fontWeight: 600, marginBottom: '4px' } }, T('SSH（可选）', 'SSH (optional)')),
          h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' } },
            h(Field, { label: T('主机', 'Host'), value: ssh.host, onChange: (value) => setPath('ssh.host', value), placeholder: '192.168.1.10' }),
            h(Field, { label: T('端口', 'Port'), value: ssh.port, onChange: (value) => setPath('ssh.port', Number(value) || 22), type: 'number' }),
            h(Field, { label: T('用户', 'User'), value: ssh.user, onChange: (value) => setPath('ssh.user', value) }),
            h(Field, { label: T('私钥路径', 'Identity file'), value: ssh.identity, onChange: (value) => setPath('ssh.identity', value), placeholder: '~/.ssh/id_ed25519' }),
            h(Field, { label: T('远端 HOME', 'Remote home'), value: ssh.remoteHome, onChange: (value) => setPath('ssh.remoteHome', value) }),
            h(Field, { label: T('profile', 'Profile'), value: ssh.profile, onChange: (value) => setPath('ssh.profile', value) }))),

        h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' } },
          h('button', { type: 'button', style: PRIMARY, disabled: busy, onClick: saveConfig }, T('保存配置', 'Save configuration')),
          configPath && h('span', { style: { fontSize: '12px', opacity: 0.6, wordBreak: 'break-all' } }, configPath)),

        h('div', { style: { borderTop: '1px solid rgba(128,128,128,.2)', paddingTop: '12px' } },
          h('div', { style: { fontWeight: 600, marginBottom: '6px' } }, T('同步通道', 'Channels')),
          h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
            h('button', { type: 'button', style: BUTTON, disabled: busy, onClick: () => runAction('relay-pull', T('正在拉取中转…', 'Pulling relay…')) }, T('拉取中转', 'Pull relay')),
            h('button', { type: 'button', style: BUTTON, disabled: busy, onClick: () => runAction('relay-push', T('正在推送中转…', 'Pushing relay…')) }, T('推送中转', 'Push relay')),
            h('button', { type: 'button', style: BUTTON, disabled: busy, onClick: () => runAction('ssh-test', T('正在测试 SSH…', 'Testing SSH…')) }, T('测试 SSH', 'Test SSH')),
            h('button', { type: 'button', style: BUTTON, disabled: busy, onClick: () => runAction('ssh-scan', T('正在拉远端清单…', 'Scanning remote…')) }, T('拉远端清单', 'Scan remote'))),
          h('div', { style: { fontSize: '12px', opacity: 0.6, marginTop: '6px' } },
            T('先保存配置再执行；SSH 只支持密钥或 agent，Git 使用系统凭据。', 'Save the configuration first. SSH uses a key or agent; Git uses system credentials.'))))
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'dsh-go-plugin-sync',
          order: 50,
          label: () => T('插件同步', 'Plugin sync'),
        }, SyncSettings))
      },
    }
  },
})
