/* RYNTAX — Skeleton Loading (shimmer) terpusat.
   API:
     RxSkel.show(host, 'tool'|'cats'|'detail'|'chat'|'friends'|'shop'|'lb'|'list'|'cards'|'grid'|'text'|'profile'|'stats', n, opt)
        -> isi host dengan kerangka. Saat kode lama mengganti isi host dengan konten asli, kerangka OTOMATIS
           memudar keluar (crossfade) dan konten asli memudar masuk. Tidak perlu mengubah kode pengisi konten.
     RxSkel.html(kind, n, opt)   -> string HTML kerangka saja
     RxSkel.txt(el)              -> teks yang akan diisi skrip (angka dll.) tampil sebagai batang shimmer sampai diisi
     RxSkel.watch(host)          -> pasang keluar-halus pada kerangka buatan sendiri yang sudah ada di host
     RxSkel.clear(host)          -> lepas kerangka yang masih tampil (dipakai di jalur galat)
   Ringan: hanya CSS transform; tidak ada timer/observer yang hidup terus (observer 1x per kerangka lalu lepas). */
(function () {
  'use strict';
  if (window.RxSkel) return;
  var D = document, W = window;
  var reduce = false;
  try { reduce = !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { }

  /* ---------- potongan HTML ---------- */
  function t(w, st) { return '<span class="rx-skel rx-skel-t" style="width:' + w + (st ? ';' + st : '') + '"></span>'; }
  function ln(w, st) { return '<span class="rx-skel-ln">' + t(w, st) + '</span>'; }
  function box(w, h, cls, st) { return '<span class="rx-skel ' + (cls || '') + '" style="width:' + w + ';height:' + h + (st ? ';' + st : '') + '"></span>'; }
  function rep(fn, n) { var s = '', i; for (i = 0; i < n; i++) s += fn(i); return s; }
  var W1 = ['52%', '64%', '46%', '58%', '70%', '40%'], W2 = ['88%', '76%', '92%', '68%', '84%', '72%'], W3 = ['62%', '48%', '70%', '56%', '44%', '66%'];
  function wrap(inner, cls, st) { return '<div class="rx-skel-wrap ' + (cls || '') + '" aria-hidden="true"' + (st ? ' style="' + st + '"' : '') + '>' + inner + '</div>'; }

  var tpl = {
    /* daftar tools (kartu .tool-card asli) */
    tool: function (n) {
      var L = [4, 1, 2, 3, 3, 2, 3, 2]; /* jumlah baris deskripsi: meniru tinggi kartu tumpukan asli */
      return wrap(rep(function (i) {
        var k = L[i % 8], d = '', j;
        for (j = 0; j < k; j++) d += ln(j === k - 1 && k > 1 ? '58%' : '96%');
        return '<div class="tool-card-wrapper is-stack no-anim"><div class="tool-card"><div class="tool-icon rx-skel"></div><div class="tool-info">' +
          '<div class="tool-title">' + t(W1[i % 6], 'max-width:46%') + box('64px', '18px', 'rx-skel-p') + '</div><div class="tool-desc">' + d + '</div><div class="stack-names" style="padding-top:3px">' + ln('72%') + '</div></div>' +
          '<div class="tool-decor"><i class="fas fa-angles-right"></i></div></div></div>';
      }, n || 5));
    },
    /* tab kategori */
    cats: function (n) { return wrap(rep(function () { return '<span class="rx-skel"></span>'; }, n || 5), 'rxk-cats'); },
    /* panel detail tool: judul, kolom input, tombol, hasil */
    detail: function () {
      return wrap(box('42%', '18px') + box('100%', '52px', 'rx-skel-b') + box('34%', '44px', 'rx-skel-b') + box('100%', '140px', 'rx-skel-b') + box('70%', '14px'), 'rxk-detail');
    },
    /* Global Chat: gelembung bergantian, rata bawah seperti pesan asli */
    chat: function (n) {
      var P = [[0, 190, 1], [0, 140, 2], [1, 150, 1], [0, 230, 3], [1, 110, 1], [0, 170, 2], [1, 200, 2], [0, 120, 1]];
      var rows = rep(function (i) {
        var p = P[i % P.length], mine = p[0] === 1, lines = '', k;
        for (k = 0; k < p[2]; k++) lines += '<span style="display:block;line-height:1.35">&nbsp;</span>';
        return '<div class="gc-row' + (mine ? ' mine' : '') + '"><div class="gc-av">' + (mine ? '' : box('30px', '30px', 'rx-skel-c')) + '</div>' +
          '<div class="gc-bub rx-skel" style="width:' + p[1] + 'px;max-width:78%;min-height:30px">' + lines + '</div></div>';
      }, n || 6);
      return wrap(rows, 'rxk-chat', 'display:flex;flex-direction:column;gap:2px;flex:1;justify-content:flex-end');
    },
    /* daftar teman */
    friends: function (n) {
      return wrap(rep(function (i) {
        return '<div class="fr-row">' + box('52px', '52px', 'rx-skel-c') + '<div style="flex:1;min-width:0"><div class="fr-name">' + ln(W1[i % 6]) + '</div><div class="fr-sub">' + t(W3[i % 6], 'height:.7em') + '</div></div>' + box('38px', '38px', 'rx-skel-c') + '</div>';
      }, n || 5));
    },
    /* Toko Koin: judul + saldo, tab, kartu barang */
    shop: function (n) {
      var head = '<div class="shp-bar"><h3>' + t('130px') + '</h3><span class="shp-bal">' + box('74px', '30px', 'rx-skel-p') + '</span></div>' +
        '<div class="shp-tabs" style="overflow:hidden">' + rep(function (i) { return box(i ? '70px' : '58px', '34px', 'rx-skel-p'); }, 5) + '</div>';
      var cards = rep(function (i) {
        return '<div class="shp-card"><div class="shp-prev">' + box('60px', '60px', 'rx-skel-c') + t('46%') + '</div>' +
          '<div class="shp-info"><div class="shp-name">' + ln(W1[i % 6]) + '</div><div class="shp-foot">' + t('34%') + box('58px', '32px', 'rx-skel-p') + '</div></div></div>';
      }, n || 6);
      return wrap(head + '<div class="shp-grid" style="margin-top:12px">' + cards + '</div>');
    },
    /* Leaderboard: podium + baris peringkat */
    lb: function (n) {
      var pod = function (r, s) {
        return '<div class="lbp-pod r' + r + '" style="animation:none"><div class="lbp-av">' + box(s + 'px', s + 'px', 'rx-skel-c') + '</div>' +
          '<b class="lbp-nm">' + t('70%') + '</b><span class="lbp-lv">' + t('48px') + '</span></div>';
      };
      var rows = rep(function (i) {
        return '<div class="lbp-row" style="animation:none"><span class="lbp-rk">' + t('18px') + '</span><span class="lbp-ra">' + box('40px', '40px', 'rx-skel-c') + '</span>' +
          '<span class="lbp-who"><b>' + ln(W1[i % 6]) + '</b><small>' + ln(W3[i % 6]) + '</small></span><span class="lbp-lvl">' + t('34px') + '</span></div>';
      }, n || 5);
      return wrap('<div class="lbp"><div class="lbp-podium">' + pod(2, 62) + pod(1, 76) + pod(3, 62) + '</div><div class="lbp-list">' + rows + '</div></div>');
    },
    /* baris berkas / riwayat (.rt-file-row) */
    list: function (n) {
      return wrap(rep(function (i) {
        return '<div class="rt-file-row" style="margin-bottom:8px">' + box('40px', '40px', 'rx-skel-b') + '<div style="flex:1;min-width:0"><b style="display:block">' + ln(W1[i % 6]) + '</b><small style="display:block">' + ln(W3[i % 6]) + '</small></div>' + box('34px', '34px', 'rx-skel-c') + '</div>';
      }, n || 5));
    },
    /* kartu sampul (musik, video) */
    cards: function (n, o) {
      var h = (o && o.h) || '11rem';
      return wrap('<div class="rm-cards" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(9rem,1fr));gap:.75rem">' + rep(function () { return box('100%', h, 'rx-skel-b'); }, n || 6) + '</div>');
    },
    /* galeri umum (komik, foto) */
    grid: function (n, o) {
      var h = (o && o.h) || [150, 220, 180, 260, 200, 150];
      return wrap('<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">' + rep(function (i) { return box('100%', (h[i % h.length]) + 'px', 'rx-skel-b'); }, n || 6) + '</div>');
    },
    /* blok baris penuh (ruangan, daftar sederhana) */
    rows: function (n, o) { var h = (o && o.h) || 64; return wrap(rep(function () { return '<div style="margin:0 0 10px">' + box('100%', h + 'px', 'rx-skel-b') + '</div>'; }, n || 3)); },
    /* paragraf / hasil teks */
    text: function (n) { return wrap(rep(function (i) { return '<div style="margin:0 0 9px">' + ln(i % 3 === 2 ? '62%' : '100%') + '</div>'; }, n || 4)); },
    /* kepala profil */
    profile: function () {
      return wrap('<div style="display:flex;flex-direction:column;align-items:center;gap:10px;padding:18px 0">' + box('92px', '92px', 'rx-skel-c') + box('150px', '20px') + box('100px', '14px') +
        '<div style="display:flex;gap:10px;width:100%;margin-top:8px">' + rep(function () { return box('100%', '64px', 'rx-skel-b', 'flex:1'); }, 3) + '</div></div>');
    },
    /* strip statistik */
    stats: function (n) {
      return wrap('<div class="rt-grid cols-3">' + rep(function () { return '<div class="rt-stat"><b>' + ln('60%') + '</b><span>' + ln('80%') + '</span></div>'; }, n || 3) + '</div>');
    },
    /* balasan AI */
    ai: function () { return wrap(ln('92%') + ln('78%') + ln('54%'), '', 'display:grid;gap:10px'); }
  };

  function html(kind, n, opt) { var f = tpl[kind] || tpl.text; return f(n, opt); }

  /* ---------- keluar halus: kerangka lama jadi lapisan yang memudar di atas konten baru ---------- */
  function arm(host, sk, to) {
    if (!W.MutationObserver) return;
    var mo = new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var r = list[i].removedNodes;
        for (var j = 0; j < r.length; j++) {
          if (r[j] === sk || (r[j].contains && r[j].contains(sk))) { mo.disconnect(); clearTimeout(to); ghost(host, r[j]); return; }
        }
      }
    });
    mo.observe(host, { childList: true });
  }
  function ghost(host, sk) {
    try {
      host.removeAttribute('aria-busy');
      if (reduce || !host.isConnected || !host.firstChild) return;
      var hh = host.clientHeight; if (!hh) return;
      var moved = false;
      if (W.getComputedStyle(host).position === 'static') { host.style.position = 'relative'; moved = true; }
      sk.classList.add('rx-skel-ghost'); sk.style.maxHeight = hh + 'px';
      host.appendChild(sk); host.classList.add('rx-skel-in');
      setTimeout(function () {
        if (sk.parentNode) sk.parentNode.removeChild(sk);
        host.classList.remove('rx-skel-in'); if (moved) host.style.position = '';
      }, 280);
    } catch (e) { }
  }

  /* pasang pengamat keluar-halus pada kerangka yang SUDAH ada di host (kerangka buatan sendiri, mis. profil publik) */
  function watch(host) {
    if (typeof host === 'string') host = D.querySelector(host);
    if (!host) return null;
    var sk = host.firstElementChild;
    if (!sk) return host;
    host.setAttribute('aria-busy', 'true');
    /* pengaman: bila konten asli tak pernah datang (galat tak tertangani), kerangka dilepas setelah 20 dtk */
    var to = setTimeout(function () { if (sk.parentNode === host) { host.removeChild(sk); host.removeAttribute('aria-busy'); } }, 20000);
    arm(host, sk, to);
    return host;
  }

  function show(host, kind, n, opt) {
    if (typeof host === 'string') host = D.querySelector(host);
    if (!host) return null;
    host.innerHTML = html(kind, n, opt);
    return watch(host);
  }

  /* lepas kerangka yang masih tampil (mis. jalur galat yang hanya mengubah teks status) */
  function clear(host) {
    if (typeof host === 'string') host = D.querySelector(host);
    if (!host) return;
    var sk = host.firstElementChild;
    if (sk && sk.classList && sk.classList.contains('rx-skel-wrap')) host.removeChild(sk); /* pengamat arm() melepas dirinya sendiri */
    host.removeAttribute('aria-busy');
  }

  /* ---------- teks yang diisi belakangan ---------- */
  function txt(el) {
    if (typeof el === 'string') el = D.querySelector(el);
    if (!el || el.classList.contains('rx-skel-txt')) return el;
    el.classList.add('rx-skel-txt');
    if (!W.MutationObserver) return el;
    var mo = new MutationObserver(function () {
      mo.disconnect(); el.classList.remove('rx-skel-txt');
      el.style.animation = 'rxkFade .26s ease both'; setTimeout(function () { el.style.animation = ''; }, 300);
    });
    mo.observe(el, { childList: true, characterData: true, subtree: true });
    return el;
  }

  /* ---------- gambar yang sedang dimuat (dipanggil rx-perf.js untuk <img> yang belum selesai) ---------- */
  var imgBusy = 0, IMG_MAX = 8;
  function img(im) {
    try {
      if (im.complete || im.classList.contains('rx-skel-img') || imgBusy >= IMG_MAX) return;
      if (im.closest && im.closest('.rx-skel,#rt-loader,#rx-splash,[data-eager]')) return;
      imgBusy++; im.classList.add('rx-skel-img');
      var done = function () {
        im.removeEventListener('load', done); im.removeEventListener('error', done);
        imgBusy = Math.max(0, imgBusy - 1);
        im.classList.remove('rx-skel-img');
        if (!reduce && im.naturalWidth) { im.classList.add('rx-skel-img-in'); setTimeout(function () { im.classList.remove('rx-skel-img-in'); }, 300); }
      };
      im.addEventListener('load', done); im.addEventListener('error', done);
    } catch (e) { }
  }

  /* tab tersembunyi: hentikan sapuan */
  try {
    D.addEventListener('visibilitychange', function () { D.documentElement.classList.toggle('rx-skel-paused', D.hidden); });
  } catch (e) { }

  W.RxSkel = { tpl: tpl, html: html, show: show, watch: watch, clear: clear, txt: txt, img: img };
  W.__rxSkelImg = img;
})();
