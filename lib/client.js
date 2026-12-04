window.__ModuleLoader__.load({
  id: 'dsh-go-plugin-sync',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const PKG = 'dsh-go-plugin-sync'
    const BUTTON = {
      padding: '5px 12px',
      borderRadius: '6px',
      border: '1px solid rgba(128,128,128,.35)',
      background: 'transparent',
      color: 'inherit',
      font: 'inherit',
      fontSize: '13px',
      cursor: 'pointer',
    }

    const isOurs = (subject) => Boolean(
      subject
      && (subject.kind === 'bundle' || subject.kind === 'row')
      && subject.pkg
      && subject.pkg.name === PKG,
    )

    function syncUrl() {
      const url = new URL('/dsh-go-plugin-sync/', window.location.href)
      url.search = window.location.search || ''
      url.hash = window.location.hash || ''
      return url.href
    }

    function OpenSync(props) {
      if (!isOurs(props && props.subject)) return null
      const zh = (navigator.language || '').toLowerCase().indexOf('zh') === 0
      return h('button', {
        type: 'button',
        title: syncUrl(),
        style: BUTTON,
        onClick() {
          window.open(syncUrl(), '_blank', 'noopener')
        },
      }, zh ? '打开插件同步网页' : 'Open plugin sync page')
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('plugins.detail.actions', () => ctx.slots.register({
          name: 'plugins.detail.actions',
          id: 'dsh-go-plugin-sync-open',
          order: 100,
        }, OpenSync))
      },
    }
  },
})
