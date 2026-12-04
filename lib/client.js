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
      const [picked, setPicked] = React.useState({})
      const [code, setCode] = React.useState('')
      const [config, setConfig] = React.useState(null)
      const [status, setStatus] = React.useState('')
      const [tone, setTone] = React.useState('')
      const [busy, setBusy] = React.useState(false)
      const [configPath, setConfigPath] = React.useState('')
      const wasRunning = React.useRef(false)

      const note = (text, kind) => { setStatus(text); setTone(kind || '') }

      const load = () => api('state').then((snapshot) => {
        if (snapshot.error) { note(snapshot.error, 'bad'); return }
        setRows(snapshot.rows || [])
        setResults(snapshot.results || [])
        setConfig(snapshot.config || null)
        setConfigPath(snapshot.configPath || '')
        const next = {}
        for (const name of snapshot.selected || []) next[name] = true
        setPicked(next)
      }).catch((error) => note(String(error && error.message || error), 'bad'))

      React.useEffect(() => { load() }, [])
      React.useEffect(() => {
        const timer = setInterval(() => {
          api('status').then((snapshot) => {
            if (snapshot.results) setResults(snapshot.results)
            if (!snapshot.task) return
            if (snapshot.task.running) note(T('正在执行…', 'Running…'))
            else if (snapshot.task.ok === false) note(T(`上次失败 ${snapshot.task.failed} 项`, `Last run failed: ${snapshot.task.failed}`), 'bad')
            else note(T('上次完成', 'Last run finished'), 'good')
            if (wasRunning.current && !snapshot.task.running) load()
            wasRunning.current = snapshot.task.running
          }).catch(() => {})
        }, 3000)
        return () => clearInterval(timer)
      }, [])

      const kindLabel = (kind) => kind === 'native'
        ? T('手机原生', 'Phone native')
        : kind === 'both'
          ? T('两端可用', 'Both')
          : kind === 'bundle'
            ? T('电脑/网页', 'Desktop/web')
            : ''
      const toggle = (name, checked) => setPicked((previous) => ({ ...previous, [name]: checked }))
      const all = (checked) => {
        const next = {}
        for (const row of rows) next[row.name] = checked
        setPicked(next)
      }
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
      const applySelected = () => {
        const names = rows.filter((row) => row.action && picked[row.name]).map((row) => row.name)
        if (names.length === 0) { note(T('先选择要安装的插件', 'Select plugins to install'), 'bad'); return }
        setBusy(true)
        api('apply', { names }).then((result) => {
          setBusy(false)
          if (result.error) { note(result.error, 'bad'); return }
          note(T(`已开始执行 ${result.count} 项`, `Running ${result.count}`), 'good')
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

      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '14px', maxWidth: '760px' } },
        h('div', { style: { fontSize: '13px', opacity: 0.7 } },
          T('从同步码安装缺少的插件；只增不删，冲突只提示。', 'Install missing plugins from a sync code. Add-only: conflicts are warnings.')),

        h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
          h('div', { style: { fontWeight: 600 } }, T('同步码', 'Sync code')),
          h('textarea', {
            value: code,
            rows: 4,
            placeholder: 'DSHSYNC1:…',
            onChange: (event) => setCode(event.target.value),
            style: { ...INPUT, fontFamily: 'ui-monospace, monospace', minHeight: '80px', resize: 'vertical' },
          }),
          h('div', { style: { display: 'flex', gap: '8px' } },
            h('button', { type: 'button', style: PRIMARY, disabled: busy, onClick: importCode }, T('导入同步码', 'Import code')),
            h('button', { type: 'button', style: BUTTON, disabled: busy, onClick: load }, T('刷新', 'Refresh')))),

        rows.length > 0 && h('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } },
          h('div', { style: { fontWeight: 600 } }, T('待处理插件', 'Plugins')),
          ...rows.map((row) => h('label', {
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
            h('span', { style: { marginLeft: 'auto', fontSize: '12px', opacity: 0.65 } }, row.subtitle || row.status))),
          h('div', { style: { display: 'flex', gap: '8px', marginTop: '4px' } },
            h('button', { type: 'button', style: BUTTON, onClick: () => all(true) }, T('全选', 'Select all')),
            h('button', { type: 'button', style: BUTTON, onClick: () => all(false) }, T('清空', 'Clear')),
            h('button', { type: 'button', style: PRIMARY, disabled: busy, onClick: applySelected }, T('执行选中', 'Run selected')))),

        status && h('div', { style: { fontSize: '13px', color: tone === 'bad' ? '#c62828' : tone === 'good' ? '#2e7d32' : 'inherit' } }, status),
        results.length > 0 && h('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px' } },
          ...results.map((item) => h('div', {
            key: `${item.action || ''}:${item.name}`,
            style: { fontSize: '12px', color: item.ok ? '#2e7d32' : '#c62828', wordBreak: 'break-word' },
          }, `${item.ok ? '✓' : '✗'} ${item.name}${item.message ? ` — ${item.message}` : ''}`))),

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
