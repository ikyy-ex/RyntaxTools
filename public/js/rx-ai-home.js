/* Beranda Ryntax AI: tombol bulat di kiri dock. Chat dan tools memakai fitur yang sudah ada. */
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
  btn.type = 'button'; btn.dataset.d = 'ai'; btn.setAttribute('aria-label', 'Ryntax AI'); btn.innerHTML = SPARK;
  dock.appendChild(btn);

  var page = document.createElement('div');
  page.id = 'rx-aih'; page.hidden = true; page.setAttribute('role', 'dialog'); page.setAttribute('aria-label', 'Ryntax AI');
  page.innerHTML = '<header><button type="button" data-a="close" aria-label="Kembali">' + svg('<path d="M15 5l-7 7 7 7"/>') + '</button>' +
    '<div><b>Ryntax AI</b><small>Asisten AI Anda</small></div><em></em></header>' +
    '<main><section class="hi">' + SPARK + '<h1></h1><p>Ada yang bisa aku bantu hari ini?</p></section>' +
    '<nav>' + MENU.map(function (m) { return '<button type="button" data-a="' + m[0] + '">' + svg(m[2]) + m[1] + '</button>'; }).join('') + '</nav>' +
    '<div class="list"></div></main>' +
    '<footer><button type="button" data-a="attach" aria-label="Lampirkan gambar">' + svg('<path d="M20 11l-8.5 8.5a5 5 0 0 1-7-7L13 4a3.500 3.500 0 0 1 5 5l-8.500 8.500a2 2 0 0 1-3-3L14 7"/>') + '</button>' +
    '<input type="text" enterkeyhint="send" aria-label="Pesan" placeholder="Ketik pesan di sini…">' +
    '<button type="button" data-a="send" aria-label="Kirim">' + svg('<path d="M4 12l16-8-6 16-3-6z"/>') + '</button></footer>';
  document.body.appendChild(page);
  var $ = function (s) { return page.querySelector(s); }, input = $('input'), list = $('.list');

  function close() { page.hidden = true; document.documentElement.classList.remove('rx-aih-on'); }
  function open() {
    var me = null; try { me = window.RT.auth.me(); } catch (e) { }
    $('h1').textContent = 'Halo, ' + ((me && (me.name || me.username)) || 'Ryntax User') + '!';
    list.innerHTML = ''; page.hidden = false; document.documentElement.classList.add('rx-aih-on');
    var st = $('em'); st.textContent = navigator.onLine ? 'Online' : 'Offline'; st.className = navigator.onLine ? 'on' : '';
  }
  window.rxAiBack = function () { if (page.hidden) return false; close(); return true; };

  function chat(text, attach) {
    close(); window.RT.nav.go('ai');
    var i = document.getElementById('ai-in'); if (!i) return;
    if (attach) { var a = document.getElementById('ai-attach'); if (a) a.click(); }
    if (text) { i.value = text; var s = document.getElementById('ai-send'); if (s) s.click(); }
  }
  function show(title, items) {
    list.innerHTML = '<h2>' + title + '</h2>';
    items.forEach(function (t) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = t.name;
      b.onclick = function () { close(); window.openToolDetail(t); };
      list.appendChild(b);
    });
    list.scrollIntoView({ block: 'nearest' });
  }
  function send() { var v = input.value.trim(); if (!v) { input.focus(); return; } input.value = ''; chat(v); }

  btn.addEventListener('click', open);
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) send(); });
  page.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'); if (!b) return;
    var k = b.dataset.a, all = window.tools || [];
    if (k === 'close') close();
    else if (k === 'send') send();
    else if (k === 'chat' || k === 'history') chat();
    else if (k === 'attach') chat('', true);
    else if (k === 'image') show('AI Image', all.filter(function (t) { return IMG.indexOf(t.id) >= 0; }));
    else if (k === 'tools') show('AI Tools', all.filter(function (t) { return t.category === 'AI'; }));
    else if (k === 'fav') { close(); window.RT.nav.go('favorites'); }
    else if (k === 'set') { close(); var g = document.getElementById('hdr-gear'); if (window.RxSettings) window.RxSettings.open(); else if (g) g.click(); }
  });
})();
