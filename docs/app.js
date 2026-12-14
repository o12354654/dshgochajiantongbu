(function () {
  'use strict';

  var data = window.__SOLUTIONS__ || { industries: [], solutions: [] };
  var solutions = data.solutions || [];
  var industries = data.industries || [];

  var tabsEl = document.getElementById('industry-tabs');
  var searchEl = document.getElementById('search');
  var versionEl = document.getElementById('dsh-version');
  var onlyCompatibleEl = document.getElementById('only-compatible');
  var countEl = document.getElementById('result-count');
  var cardsEl = document.getElementById('cards');
  var emptyEl = document.getElementById('empty');
  var toastEl = document.getElementById('toast');
  var SR = window.SemverRange || { satisfies: function () { return null; } };

  var activeIndustry = '__all__';
  var toastTimer = null;

  // 版本号与"只看适配"存本地，下次打开自动带上
  try {
    versionEl.value = localStorage.getItem('dsh-market-version') || '';
    onlyCompatibleEl.checked = localStorage.getItem('dsh-market-only') !== '0';
  } catch (e) {}

  function compat(s) {
    return SR.satisfies((versionEl.value || '').trim(), s.dsh);
  }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.hidden = true;
    }, 2200);
  }

  // 先按搜索词 + 兼容过滤，再按行业分组；tab 计数与卡片列表保持同口径
  function baseFiltered() {
    var keyword = (searchEl.value || '').trim().toLowerCase();
    return solutions.filter(function (s) {
      if (onlyCompatibleEl.checked && compat(s) === false) return false;
      return matches(s, keyword);
    });
  }

  function renderTabs() {
    tabsEl.innerHTML = '';
    var base = baseFiltered();
    tabsEl.appendChild(makeTab('全部方案', '__all__', base.length));
    industries.forEach(function (ind) {
      var n = base.filter(function (s) {
        return s.industry === ind.id;
      }).length;
      tabsEl.appendChild(makeTab(ind.name || ind.id, ind.id, n));
    });
  }

  function makeTab(label, id, count) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tab' + (activeIndustry === id ? ' active' : '');
    btn.textContent = label + ' · ' + count;
    btn.addEventListener('click', function () {
      activeIndustry = id;
      renderTabs();
      render();
    });
    return btn;
  }

  function matches(s, keyword) {
    if (!keyword) return true;
    var hay = [s.name, s.summary, s.industryName, (s.tags || []).join(' ')]
      .concat((s.plugins || []).map(function (p) {
        return p.name + ' ' + (p.title || '');
      }))
      .join(' ')
      .toLowerCase();
    return hay.indexOf(keyword) !== -1;
  }

  function render() {
    var keyword = (searchEl.value || '').trim().toLowerCase();
    var list = solutions.filter(function (s) {
      if (activeIndustry !== '__all__' && s.industry !== activeIndustry) return false;
      if (onlyCompatibleEl.checked && compat(s) === false) return false;
      return matches(s, keyword);
    });

    countEl.textContent = '共 ' + list.length + ' 个方案';
    cardsEl.innerHTML = '';
    emptyEl.hidden = list.length !== 0;

    list.forEach(function (s) {
      cardsEl.appendChild(makeCard(s));
    });
  }

  function makeCard(s) {
    var card = document.createElement('article');
    card.className = 'card';

    var head = document.createElement('div');
    head.className = 'card-head';
    var h2 = document.createElement('h2');
    h2.textContent = s.name;
    var badge = document.createElement('span');
    badge.className = 'industry-badge';
    badge.textContent = s.industryName;
    head.appendChild(h2);
    head.appendChild(badge);
    if (s.dsh) {
      var c = compat(s);
      var vb = document.createElement('span');
      vb.className = 'ver-badge ' + (c === true ? 'ok' : c === false ? 'bad' : 'unknown');
      vb.textContent = c === true ? '适配 DSH ' + s.dsh : c === false ? '需 DSH ' + s.dsh + '（当前不适配）' : 'DSH ' + s.dsh;
      head.appendChild(vb);
    } else {
      var vb2 = document.createElement('span');
      vb2.className = 'ver-badge unknown';
      vb2.textContent = '不限版本';
      head.appendChild(vb2);
    }
    card.appendChild(head);

    var summary = document.createElement('p');
    summary.className = 'summary';
    summary.textContent = s.summary;
    card.appendChild(summary);

    if (s.tags && s.tags.length) {
      var tags = document.createElement('div');
      tags.className = 'tags';
      s.tags.forEach(function (t) {
        var tag = document.createElement('span');
        tag.className = 'tag';
        tag.textContent = t;
        tags.appendChild(tag);
      });
      card.appendChild(tags);
    }

    var ul = document.createElement('ul');
    ul.className = 'plugins';
    (s.plugins || []).forEach(function (p) {
      var li = document.createElement('li');
      var left = document.createElement('span');
      var title = document.createElement('span');
      title.className = 'p-title';
      title.textContent = p.title || p.name;
      var name = document.createElement('span');
      name.className = 'p-name';
      name.textContent = '  ' + p.name;
      left.appendChild(title);
      left.appendChild(name);
      var ver = document.createElement('span');
      ver.className = 'p-ver';
      ver.textContent = '@' + p.version;
      li.appendChild(left);
      li.appendChild(ver);
      ul.appendChild(li);
    });
    card.appendChild(ul);

    var meta = document.createElement('div');
    meta.className = 'card-meta';
    if (s.pluginCount != null) {
      var pc = document.createElement('span');
      pc.textContent = s.pluginCount + ' 个插件';
      meta.appendChild(pc);
    }
    if (s.updated) {
      var up = document.createElement('span');
      up.textContent = '更新 ' + s.updated;
      meta.appendChild(up);
    }
    if (meta.childNodes.length) card.appendChild(meta);

    var actions = document.createElement('div');
    actions.className = 'card-actions';

    var dl = document.createElement('a');
    dl.className = 'btn primary';
    dl.href = s.downloadUrl || '../solutions/' + s.file;
    dl.target = '_blank';
    dl.rel = 'noreferrer';
    dl.textContent = '下载方案 JSON';
    actions.appendChild(dl);

    var copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'btn';
    copy.textContent = '复制清单内容';
    copy.addEventListener('click', function () {
      copyText(s.raw != null ? s.raw : JSON.stringify(s, null, 2));
    });
    actions.appendChild(copy);

    card.appendChild(actions);
    return card;
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(function () {
          toast('已复制清单内容');
        })
        .catch(function () {
          toast('复制失败，请用「下载方案 JSON」');
        });
      return;
    }
    toast('当前环境不支持复制，请用「下载方案 JSON」');
  }

  renderTabs();
  render();
  searchEl.addEventListener('input', function () {
    renderTabs();
    render();
  });
  versionEl.addEventListener('input', function () {
    try { localStorage.setItem('dsh-market-version', versionEl.value.trim()); } catch (e) {}
    renderTabs();
    render();
  });
  onlyCompatibleEl.addEventListener('change', function () {
    try { localStorage.setItem('dsh-market-only', onlyCompatibleEl.checked ? '1' : '0'); } catch (e) {}
    renderTabs();
    render();
  });
})();
