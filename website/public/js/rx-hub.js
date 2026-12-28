/* RIXALYS HUB — menu Together di Beranda dan navigasi satu halaman penuh
   untuk Game, Together, Global Chat, dan Coin Store (tombol kembali). */
(function () {
  'use strict';
  if (window.RxHub) return;
  var HUB = { game: 1, together: 1, community: 1, shop: 1 };
  var TILES = [['game', 'fa-gamepad', 'Game'], ['together', 'fa-microphone', 'Together'], ['community', 'fa-comments', 'Global Chat'], ['shop', 'fa-store', 'Toko']];
  var from = {}, prev = '', lastHub = '', backing = false;

  var pageId = function () { var p = document.querySelector('.page.active'); return p ? p.id.replace(/-page$/, '') : ''; };
  var coins = function () {
    var n = Number(window.RT && RT.xp && RT.xp.data.coins) || 0;
    return n >= 1e6 ? (Math.floor(n / 1e5) / 10) + 'M' : n >= 1e3 ? (Math.floor(n / 100) / 10) + 'K' : String(n);
  };

  function card() {
    return '<section class="rx-hubcard" aria-label="Hiburan">' +
      '<div class="rx-hc-head"><i class="fas fa-globe"></i><div><b>Hiburan</b><small>Bergabung dan nikmati keseruan bersama!</small></div><i class="fas fa-headphones deco"></i></div>' +
      '<div class="rx-hc-grid">' + TILES.map(function (t) {
        return '<button type="button" data-hub="' + t[0] + '"><i class="fas ' + t[1] + '"></i><span>' + t[2] + '</span></button>';
      }).join('') + '</div></section>' +
      '<button type="button" class="rx-hubcoin" data-hub="shop" aria-label="Buka RIXALYS Coin Store"><i class="fas fa-coins"></i><b>' + coins() + '</b><i class="fas fa-plus"></i></button>';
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
    setInterval(function () { var el = document.querySelector('.rx-hubcoin b'), n = coins(); if (el && el.textContent !== n) el.textContent = n; }, 1000);
  }
  window.RxHub = { card: card, open: open, back: back };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
