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

    function SyncSettings() {
      const [rows, setRows] = React.useState([])
      const [results, setResults] = React.useState([])
      const [log, setLog] = React.useState([])
      const [picked, setPicked] = React.useState({})
      const [code, setCode] = React.useState('')
      const [status, setStatus] = React.useState('')
      const [tone, setTone] = React.useState('')
      const [busy, setBusy] = React.useState(false)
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
      const exportManifest = () => {
        setBusy(true)
        api('export-manifest', {}).then((result) => {
          setBusy(false)
          if (result.error) { note(result.error, 'bad'); return }
          const manifest = result.manifest || {}
          const blob = new Blob([JSON.stringify(manifest, null, 2) + '\n'], { type: 'application/json' })
          const url = URL.createObjectURL(blob)
          const link = document.createElement('a')
          link.href = url
          link.download = result.filename || 'plugin-sync-manifest.json'
          link.click()
          setTimeout(() => URL.revokeObjectURL(url), 1000)
          note(T(`已导出清单（${(manifest.plugins || []).length} 个插件）`, `Manifest exported (${(manifest.plugins || []).length} plugins)`), 'good')
        }).catch((error) => { setBusy(false); note(String(error && error.message || error), 'bad') })
      }
      const importManifest = (event) => {
        const file = event.target.files && event.target.files[0]
        event.target.value = ''
        if (!file) return
        if (file.size > 1024 * 1024) {
          note(T('清单文件太大（上限 1MB），请精简后再导入', 'Manifest file too large (1 MB limit)'), 'bad')
          return
        }
        const reader = new FileReader()
        reader.onload = () => {
          setBusy(true)
          api('import-manifest', { json: String(reader.result || '') }).then((result) => {
            setBusy(false)
            if (result.error) { note(result.error, 'bad'); return }
            setQueue(null)
            note(T(`已导入清单 ${result.count} 个插件，选中 ${result.selected} 个`, `Imported manifest: ${result.count}, selected ${result.selected}`), 'good')
            load()
          }).catch((error) => { setBusy(false); note(String(error && error.message || error), 'bad') })
        }
        reader.onerror = () => note(T('读取文件失败', 'Failed to read the file'), 'bad')
        reader.readAsText(file)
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
      const fileRef = React.useRef(null)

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
          T('从同步码或清单文件安装缺少的插件；已有版本不动，冲突以本机为准，更新交给 DSH 本体。同端同步码可直接安装；标为来自另一端的插件也能尝试安装，是否生效以实际运行为准。', 'Install missing plugins from a sync code or manifest file; conflicts keep the local copy and updates are left to DSH. Same-end codes install directly; plugins marked as from the other end can still be tried; whether they work depends on the host.')),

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
          h('div', { style: { fontWeight: 600, marginBottom: '4px' } }, T('清单文件（可选）', 'Manifest file (optional)')),
          h('div', { style: { fontSize: '12px', opacity: 0.65, marginBottom: '8px' } },
            T('同步码放不下的大清单：导出成 JSON 文件，用微信/网盘搬到另一台电脑再导入。手机端请用同步码。',
              'Lists too large for a sync code: export a JSON file, move it by chat or cloud drive, and import it on the other desktop. On a phone, use the sync code.')),
          h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
            h('button', { type: 'button', style: BUTTON, disabled: busy, onClick: exportManifest }, T('导出清单文件', 'Export manifest')),
            h('button', { type: 'button', style: BUTTON, disabled: busy, onClick: () => { if (fileRef.current) fileRef.current.click() } }, T('导入清单文件', 'Import manifest')),
            h('input', { ref: fileRef, type: 'file', accept: '.json,application/json', style: { display: 'none' }, onChange: importManifest }))))
    }

    const TAB = { ...BUTTON, borderRadius: 0, borderWidth: '0 0 2px', padding: '6px 14px' }
    const tabStyle = (active) => ({
      ...TAB,
      borderColor: active ? '#3D6FD6' : 'rgba(128,128,128,.25)',
      color: active ? '#3D6FD6' : 'inherit',
      fontWeight: active ? 600 : 400,
    })

    function SolutionMarket() {
      const [data, setData] = React.useState(null)
      const [loading, setLoading] = React.useState(true)
      const [status, setStatus] = React.useState('')
      const [tone, setTone] = React.useState('')
      const [industry, setIndustry] = React.useState('all')
      const [query, setQuery] = React.useState('')
      const [busy, setBusy] = React.useState(false)
      const [task, setTask] = React.useState(null)
      const [results, setResults] = React.useState([])
      const [taskTotal, setTaskTotal] = React.useState(0)
      const [current, setCurrent] = React.useState(null)

      const note = (text, kind) => { setStatus(text); setTone(kind || '') }

      const load = () => {
        setLoading(true)
        api('solutions').then((result) => {
          setLoading(false)
          if (result.error) { note(result.error, 'bad'); return }
          setData(result)
        }).catch((error) => {
          setLoading(false)
          note(String(error && error.message || error), 'bad')
        })
      }
      React.useEffect(() => { load() }, [])
      React.useEffect(() => {
        let alive = true
        const tick = () => api('status').then((snapshot) => {
          if (!alive) return
          setTask(snapshot.task || null)
          if (snapshot.results) setResults(snapshot.results)
          if (snapshot.total) setTaskTotal(snapshot.total)
          setCurrent(snapshot.current || null)
        }).catch(() => {})
        tick()
        const timer = setInterval(tick, 1000)
        return () => { alive = false; clearInterval(timer) }
      }, [])

      const running = Boolean(task && task.running)
      const doneCount = results.length
      const total = taskTotal
      const elapsed = running && task && task.startedAt ? Math.max(0, Math.round((Date.now() - task.startedAt) / 1000)) : 0
      const install = (id) => {
        setBusy(true)
        api('solution-install', { id }).then((result) => {
          setBusy(false)
          if (result.error) { note(result.error, 'bad'); return }
          if (!result.count) { note(result.message || T('无需安装', 'Nothing to install'), 'good'); return }
          note(T(`已开始安装「${result.name}」的 ${result.count} 个插件`, `Installing ${result.count} plugins from ${result.name}`), 'good')
        }).catch((error) => { setBusy(false); note(String(error && error.message || error), 'bad') })
      }

      const industries = (data && data.industries) || []
      const q = query.trim().toLowerCase()
      const solutions = ((data && data.solutions) || []).filter((s) => {
        if (industry !== 'all' && s.industry !== industry) return false
        if (!q) return true
        return `${s.name} ${s.summary || ''} ${(s.tags || []).join(' ')}`.toLowerCase().includes(q)
      })

      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px', maxWidth: '760px' } },
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
          h('div', { style: { fontWeight: 600 } }, T('插件方案市场', 'Solution market')),
          h('div', { style: { fontSize: '12px', opacity: 0.65 } },
            T('按场景打包的一组插件，一键批量安装。数据从 Gitee 实时拉取，断网时自动用内置快照。', 'Curated plugin bundles for common scenarios, installed in one click. Data is fetched live from Gitee with an offline snapshot fallback.')),
          data && data.source === 'snapshot' && h('div', { style: { fontSize: '12px', color: '#b26a00' } },
            T(`离线模式：暂时连不上方案仓库，显示的是内置快照${data.error ? `（${data.error}）` : ''}。`, `Offline: showing the packaged snapshot${data.error ? ` (${data.error})` : ''}.`))),

        h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' } },
          h('input', {
            value: query,
            placeholder: T('搜索方案名 / 简介 / 标签', 'Search name / summary / tags'),
            onChange: (event) => setQuery(event.target.value),
            style: { ...INPUT, flex: '1 1 200px' },
          }),
          h('button', { type: 'button', style: BUTTON, disabled: loading, onClick: load }, T('刷新', 'Refresh'))),

        h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } },
          h('button', { type: 'button', style: tabStyle(industry === 'all'), onClick: () => setIndustry('all') }, T('全部', 'All')),
          ...industries.map((ind) => h('button', {
            key: ind.id,
            type: 'button',
            style: tabStyle(industry === ind.id),
            onClick: () => setIndustry(ind.id),
          }, ind.name))),

        running && h('div', {
          style: {
            display: 'flex', flexDirection: 'column', gap: '6px', padding: '10px 12px', borderRadius: '8px',
            border: '1px solid rgba(61,111,214,.35)', background: 'rgba(61,111,214,.06)',
          },
        },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600 } },
            T(`安装中${current ? `：${current.name}` : '（准备中）'}`, `Installing${current ? `: ${current.name}` : ' (preparing)'}`),
            h('span', { style: { marginLeft: 'auto', fontSize: '12px', fontWeight: 400, opacity: 0.7 } }, `${elapsed}s`)),
          h('div', { style: { height: '4px', borderRadius: '2px', background: 'rgba(128,128,128,.25)', overflow: 'hidden' } },
            h('div', {
              style: {
                height: '100%',
                width: total > 0 ? `${Math.min(100, Math.round((doneCount / total) * 100))}%` : '15%',
                background: '#3D6FD6', transition: 'width .3s',
              },
            })),
          h('div', { style: { fontSize: '12px', opacity: 0.8 } },
            T(`已完成 ${doneCount}${total > 0 ? ` / ${total}` : ''} 项${current ? `，正在处理 ${current.name}` : ''}`, `Done ${doneCount}${total > 0 ? ` / ${total}` : ''}${current ? `, processing ${current.name}` : ''}`)),
          h('div', { style: { fontSize: '11px', opacity: 0.7 } },
            T('插件从 npm 下载，网络慢时可能要几分钟，保持页面打开。', 'Plugins come from npm; slow networks can take minutes. Keep this page open.'))),

        results.length > 0 && !running && h('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px' } },
          ...results.map((item) => h('div', {
            key: `${item.action || ''}:${item.name}`,
            style: { fontSize: '12px', color: item.ok ? '#2e7d32' : '#c62828', wordBreak: 'break-word' },
          }, `${item.ok ? '✓' : '✗'} ${item.name}${item.message ? ` — ${item.message}` : ''}`))),

        task && !task.running && task.ok && results.some((item) => item.ok && item.action === 'install') &&
          h('div', { style: { fontSize: '12px', color: '#1565c0' } },
            T('新插件需重启 DSH 后才会加载（完全退出再启动）。', 'New plugins load after a full DSH restart.')),

        loading && h('div', { style: { fontSize: '13px', opacity: 0.65 } }, T('正在加载方案…', 'Loading solutions…')),
        !loading && solutions.length === 0 && h('div', { style: { fontSize: '13px', opacity: 0.65 } }, T('没有匹配的方案。', 'No matching solutions.')),

        ...solutions.map((s) => h('div', {
          key: s.id,
          style: {
            border: '1px solid rgba(128,128,128,.25)', borderRadius: '8px', padding: '12px',
            display: 'flex', flexDirection: 'column', gap: '8px',
          },
        },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } },
            h('strong', { style: { fontSize: '14px' } }, s.name),
            h('span', { style: BADGE }, s.industryName || s.industry),
            h('span', { style: { marginLeft: 'auto', fontSize: '11px', opacity: 0.6 } }, T(`${s.pluginCount} 个插件`, `${s.pluginCount} plugins`))),
          s.summary && h('div', { style: { fontSize: '12px', opacity: 0.75 } }, s.summary),
          (s.tags || []).length > 0 && h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } },
            ...s.tags.map((tag) => h('span', { key: tag, style: BADGE }, tag))),
          h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } },
            ...(s.plugins || []).map((p) => h('span', { key: p.name, style: BADGE }, `${p.title || p.name} · ${p.version}`))),
          h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', fontSize: '12px' } },
            s.updated && h('span', { style: { opacity: 0.65 } }, `${T('更新', 'Updated')} ${s.updated}`),
            h('a', { href: s.downloadUrl, target: '_blank', rel: 'noreferrer', style: { color: '#3D6FD6' } }, T('下载方案文件', 'Download manifest'))),
          h('div', {}, h('button', {
            type: 'button', style: PRIMARY, disabled: busy || running,
            onClick: () => install(s.id),
          }, T('一键安装', 'Install all'))))),

        status && h('div', { style: { fontSize: '13px', color: tone === 'bad' ? '#c62828' : tone === 'good' ? '#2e7d32' : 'inherit' } }, status)
      )
    }

    function SettingsWithTabs() {
      const [tab, setTab] = React.useState('sync')
      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '14px' } },
        h('div', { style: { display: 'flex', gap: '4px', borderBottom: '1px solid rgba(128,128,128,.2)' } },
          h('button', { type: 'button', style: tabStyle(tab === 'sync'), onClick: () => setTab('sync') }, T('插件同步', 'Plugin sync')),
          h('button', { type: 'button', style: tabStyle(tab === 'market'), onClick: () => setTab('market') }, T('方案市场', 'Solution market'))),
        tab === 'sync' ? h(SyncSettings) : h(SolutionMarket)
      )
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'dsh-go-plugin-sync',
          order: 50,
          label: () => T('插件同步', 'Plugin sync'),
        }, SettingsWithTabs))
      },
    }
  },
})
