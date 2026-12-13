(function () {
  'use strict';

  var data = window.__SOLUTIONS__ || { industries: [], solutions: [] };
  var solutions = data.solutions || [];
  var industries = data.industries || [];

  var tabsEl = document.getElementById('industry-tabs');
  var searchEl = document.getElementById('search');
  var countEl = document.getElementById('result-count');
  var cardsEl = document.getElementById('cards');
  var emptyEl = document.getElementById('empty');
  var toastEl = document.getElementById('toast');

  var activeIndustry = '__all__';
  var toastTimer = null;

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.hidden = true;
    }, 2200);
  }

  function renderTabs() {
    tabsEl.innerHTML = '';
    var all = makeTab('全部方案', '__all__', solutions.length);
    tabsEl.appendChild(all);
    industries.forEach(function (ind) {
      var n = solutions.filter(function (s) {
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
      return (
        (activeIndustry === '__all__' || s.industry === activeIndustry) &&
        matches(s, keyword)
      );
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

    var actions = document.createElement('div');
    actions.className = 'card-actions';

    var dl = document.createElement('a');
    dl.className = 'btn primary';
    dl.href = s.downloadUrl || '../solutions/' + s.file;
    dl.download = '';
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
  searchEl.addEventListener('input', render);
})();
