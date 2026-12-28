/* Beranda Rixalys AI: tombol bulat di kiri dock. Chat dan tools memakai fitur yang sudah ada. */
(function () {
  'use strict';
  var dock = document.getElementById('rx-dock'); if (!dock) return;
  var svg = function (p) { return '<svg viewBox="0 0 24 24">' + p + '</svg>'; };
  var SPARK = svg('<path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"/>');
  var MENU = [
    ['chat', 'Chat AI', '<path d="M4 5h16v11H9l-5 4z"/>'],
    ['image', 'AI Image', '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 17l5-5 4 4 3-3 6 6"/>'],
    ['tools', 'AI Tools', '<path d="M4 8h16v12H4zM9 8V4h6v4M4 13h16"/>'],
    ['history', 'Riwayat', '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'],
    ['fav', 'Favorit', '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.600l6.2-.9z"/>'],
    ['set', 'Pengaturan', '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>']
  ];
  var IMG = ['ganti-background', 'hapus-objek', 'foto-produk', 'pas-foto'];

  var btn = document.createElement('button');
  btn.type = 'button'; btn.dataset.d = 'ai'; btn.setAttribute('aria-label', 'Rixalys AI'); btn.innerHTML = SPARK;
  dock.appendChild(btn);

  var page = document.createElement('div');
  page.id = 'rx-aih'; page.hidden = true; page.setAttribute('role', 'dialog'); page.setAttribute('aria-label', 'Rixalys AI');
  document.body.appendChild(page);
  var $ = function (s) { return page.querySelector(s); };

  page._welcome = function () {
    var me = null; try { me = window.RT.auth.me(); } catch (e) { }
    var d = document.createElement('div'); d.textContent = 'Halo, ' + ((me && (me.name || me.username)) || 'Rixalys User') + '!';
    return '<section class="hi">' + SPARK + '<h1>' + d.innerHTML + '</h1><p>Ada yang bisa aku bantu hari ini?</p></section>' +
      '<nav>' + MENU.map(function (m) { return '<button type="button" data-a="' + m[0] + '">' + svg(m[2]) + m[1] + '</button>'; }).join('') + '</nav><div class="list"></div>';
  };
  function close() { page.hidden = true; document.documentElement.classList.remove('rx-aih-on'); }
  function open() {
    page.hidden = false; document.documentElement.classList.add('rx-aih-on');
    if (!page._refresh) window.RT.page_ai(page); else page._refresh();
  }
  window.rxAiOpen = open;
  window.rxAiBack = function () { if (page.hidden) return false; close(); return true; };

  /* tool "Rixalys AI" di menu Tools membuka halaman yang sama */
  var buka = window.openToolDetail;
  window.openToolDetail = function (t) {
    if (t && t.id === 'ryntax-ai' && !(window.RT_AUTH_LOCKED && window.RT_AUTH_LOCKED(t))) { open(); return; }
    return buka.apply(this, arguments);
  };

  function show(title, items) {
    var list = $('.list'); list.innerHTML = '<h2>' + title + '</h2>';
    items.forEach(function (t) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = t.name;
      b.onclick = function () { close(); window.openToolDetail(t); };
      list.appendChild(b);
    });
    list.scrollIntoView({ block: 'nearest' });
  }

  btn.addEventListener('click', open);
  page.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'); if (!b) return;
    var k = b.dataset.a, all = window.tools || [];
    if (k === 'close') close();
    else if (k === 'chat') $('#ai-in').focus();
    else if (k === 'history') $('#ai-list').hidden = false;
    else if (k === 'image') show('AI Image', all.filter(function (t) { return IMG.indexOf(t.id) >= 0; }));
    else if (k === 'tools') show('AI Tools', all.filter(function (t) { return t.category === 'AI' && t.id !== 'ryntax-ai'; }));
    else if (k === 'fav') { close(); window.RT.nav.go('favorites'); }
    else if (k === 'set') { close(); var g = document.getElementById('hdr-gear'); if (window.RxSettings) window.RxSettings.open(); else if (g) g.click(); }
  });
})();
