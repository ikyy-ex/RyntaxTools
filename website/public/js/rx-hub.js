/* RIXALYS HUB — menu Together di Beranda dan navigasi satu halaman penuh
   untuk Game, Together, Global Chat, dan Coin Store (tombol kembali). */
(function () {
  'use strict';
  if (window.RxHub) return;
  var HUB = { game: 1, together: 1, community: 1, shop: 1 };
  var I = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; };
  var MENU = [['together', 'Together', I('<path d="M4 15v-3a8 8 0 0 1 16 0v3M4 14h3v6H4zM17 14h3v6h-3z"/>')], ['community', 'Global Chat', I('<path d="M4 5h16v11H9l-5 4z"/>')]];
  var from = {}, prev = '', lastHub = '', backing = false;

  var pageId = function () { var p = document.querySelector('.page.active'); return p ? p.id.replace(/-page$/, '') : ''; };

  /* dua ikon di kanan atas Beranda, sejajar judul */
  function card() {
    return '<div class="rx-hubtop">' + MENU.map(function (m) {
      return '<button type="button" data-hub="' + m[0] + '" aria-label="' + m[1] + '" title="' + m[1] + '">' + m[2] + '</button>';
    }).join('') + '</div>';
  }
  function show(id) {
    if (id === 'home') window.showPage('home');
    else window.RT.nav.go(id);
  }
  function open(id) {
    if (id === 'community' && window.rxSocial) window.rxSocial.view('chat');
    show(id);
  }
  function leave() {
    var target = from[pageId()] || 'home';
    backing = true; setTimeout(function () { backing = false; }, 600);
    show(target);
  }
  /* true bila tombol kembali ditangani di sini */
  function back() {
    var id = pageId(); if (!HUB[id]) return false;
    if (history.state && history.state.rxHub === id) history.back(); else leave();
    return true;
  }

  function track() {
    var id = pageId();
    document.body.classList.toggle('rx-hub-page', !!HUB[id]);
    document.body.classList.toggle('rx-hub-full', !!HUB[id]);
    if (id === prev) return;
    var was = prev; prev = id;
    if (!HUB[id]) return;
    var resumed = was === 'tool-detail' && lastHub === id; /* kembali dari sebuah game */
    lastHub = id;
    if (backing || resumed) return;
    from[id] = was && was !== 'tool-detail' ? was : 'home';
    if (!(history.state && history.state.rxHub === id)) {
      try { history.pushState({ rxHub: id }, ''); } catch (e) { /* abaikan */ }
    }
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-hub-back]'); if (b) { back(); return; }
    b = e.target.closest('[data-hub]'); if (b) open(b.dataset.hub);
  });
  addEventListener('popstate', function (e) {
    var id = pageId();
    /* #ryntax-music = sedang menuju Beranda lewat menu bawah, bukan tombol kembali */
    if (!HUB[id] || location.hash === '#ryntax-music' || (e.state && e.state.rxHub === id)) return;
    leave();
  });
  function start() {
    new MutationObserver(track).observe(document.querySelector('main'), { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    track();
  }
  window.RxHub = { card: card, open: open, back: back };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
