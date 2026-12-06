/* =====================================================================
   RYNTAX LAYOUT — js/ryntax-layout.js
   Tata letak baru sesuai desain: HP/Android (< 1024px) dan PC (>= 1024px).
   Dimuat PALING AKHIR. Tidak mengubah isi tool/game: hanya kerangka
   (header, sidebar, navigasi bawah), Beranda, dan mini-player musik.
   ===================================================================== */
(function () {
  'use strict';
  if (!window.RT) return;
  const RTX = window.RT;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => (RTX.toast ? RTX.toast(m) : null);
  const MUSIC_HASH = '#ryntax-music';

  // Tema hitam-putih. Pilihan pengguna (gelap/terang) dihormati; bawaan: gelap.
  document.documentElement.classList.add('rx-shell');
  try { if (localStorage.getItem('rtyn-theme') === 'light') document.documentElement.classList.remove('dark'); else document.documentElement.classList.add('dark'); }
  catch (e) { document.documentElement.classList.add('dark'); }

  /* ---------- Logo RYNTAX (img/logo-mark.png: putih, latar transparan) ---------- */
  const LOGO = '<img class="rx-logo" src="img/logo-mark.png?v=20261205-lg1" alt="" draggable="false" decoding="async">';

  /* ---------- Navigasi ---------- */
  function leaveMusic() {
    if (location.hash === MUSIC_HASH) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* abaikan */ }
      dispatchEvent(new Event('hashchange'));
    }
    document.body.classList.remove('rm-on');
  }
  /* Navigasi & mini-player bawaan Music HANYA boleh tampil saat layar Music benar-benar terbuka.
     Dicek dari halaman yang aktif (bukan dari hash), supaya tidak ikut terbawa ke halaman lain. */
  function musicViewOpen() {
    const pg = document.querySelector('.page.active');
    return !!(pg && pg.id === 'tool-detail-page' && pg.querySelector('.rm'));
  }
  /* Navigasi bawah khusus layar Music (tab Music dipindah ke bawah; hanya ada selama layar Music terbuka) */
  function syncMusicNav(on) {
    let nav = document.getElementById('rx-mnav');
    const tabs = on ? document.querySelector('.rm-tabs') : null;
    if (!tabs) { if (nav) nav.remove(); return; }
    const src = Array.from(tabs.querySelectorAll('[data-tab]'));
    if (!nav) {
      nav = document.createElement('nav'); nav.id = 'rx-mnav'; nav.className = 'rx-bnav'; nav.setAttribute('aria-label', 'Navigasi Ryntax Music');
      nav.addEventListener('click', e => {
        const a = e.target.closest('[data-mt]'); if (!a) return;
        const t = document.querySelector('.rm-tabs [data-tab="' + a.dataset.mt + '"]'); if (t) t.click();
        setTimeout(() => syncMusicNav(true), 60); window.scrollTo(0, 0);
      });
      document.body.appendChild(nav);
    }
    const sig = src.map(b => b.dataset.tab).join(',');
    if (nav.dataset.sig !== sig) {
      nav.dataset.sig = sig;
      nav.innerHTML = src.map(b => '<a role="button" tabindex="0" data-mt="' + b.dataset.tab + '">' + b.innerHTML + '</a>').join('');
    }
    src.forEach(b => { const a = nav.querySelector('[data-mt="' + b.dataset.tab + '"]'); if (a) a.classList.toggle('active', b.classList.contains('active') || b.getAttribute('aria-selected') === 'true'); });
  }
  function updateMusicView() {
    const on = musicViewOpen();
    document.body.classList.toggle('rx-music-view', on);
    syncMusicNav(on);
    if (!on && (document.body.classList.contains('rm-on') || location.hash === MUSIC_HASH)) leaveMusic();
  }
  (function watchPages() {
    let t = 0; const run = () => { clearTimeout(t); t = setTimeout(updateMusicView, 30); };
    const start = () => {
      const main = document.querySelector('main') || document.body;
      new MutationObserver(run).observe(main, { attributes: true, attributeFilter: ['class'], subtree: true, childList: true });
      addEventListener('hashchange', run); addEventListener('popstate', run);
      setInterval(updateMusicView, 1000);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  })();
  function openMusic(query) {
    const tool = (RTX.catalog ? RTX.catalog() : []).find(t => t.id === 'ryntax-music') || (window.tools || []).find(t => t.id === 'ryntax-music');
    if (!tool || typeof window.openToolDetail !== 'function') { toast('Ryntax Music sedang disiapkan.'); return; }
    window.openToolDetail(tool.raw || tool._tool || tool);
    if (location.hash !== MUSIC_HASH) location.hash = MUSIC_HASH.slice(1);
    if (query) setTimeout(() => {
      const inp = $('#rm-view input[type="search"], #rm-view input[type="text"], #rm-view input');
      if (inp) { inp.value = query; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true })); }
    }, 450);
  }
  function openShop() {
    const sec = document.getElementById('community-page'), ready = !!(sec && sec.dataset.wired);
    window.__rtOpenShop = !ready;
    RTX.nav.go('community');
    const chip = ready && sec.querySelector('[data-sb-tab="shop"]'); if (chip) chip.click();
  }
  const GO = {
    home: () => RTX.nav.go('home'),
    tools: () => RTX.nav.go('search'),
    ai: () => RTX.nav.go('ai'),
    games: () => RTX.nav.go('game'),
    music: () => openMusic(),
    profile: () => RTX.nav.go('profile'),
    koin: () => RTX.nav.go('rewards'),
    leaderboard: () => RTX.nav.go('rewards'),
    settings: () => RTX.nav.go('profile'),
    help: () => { toast('Butuh bantuan? Tanyakan di Komunitas.'); RTX.nav.go('community'); },
    chat: () => RTX.nav.go('community'),
    cloud: () => RTX.nav.go('cloud'),
    fav: () => RTX.nav.go('favorites'),
    hist: () => RTX.nav.go('history'),
    shop: () => openShop()
  };
  function go(key) {
    if (key !== 'music') { leaveMusic(); if (RTX.closeModal) RTX.closeModal(); }
    else if (typeof showMini === 'function') showMini();   /* menekan Music memunculkan lagi pemutar mini yang sempat ditutup (X) */
    /* Tandai menu tujuan SEGERA: pergantian halaman tertunda ±150 ms (animasi memudar), jadi tanpa ini
       penanda membaca halaman lama dan tertinggal satu langkah (harus klik 2x). */
    want = WANT_KEY[key] || null; clearTimeout(wantT); wantT = setTimeout(() => { want = null; syncActive(); }, 600);
    (GO[key] || GO.home)();
    if (RTX.drawer) RTX.drawer(false);
    closePop();
    syncActive(); setTimeout(syncActive, 30);
  }
  let want = null, wantT = 0;
  const WANT_KEY = { home: 'home', tools: 'tools', ai: 'ai', games: 'games', music: 'music', profile: 'profile', koin: 'koin', leaderboard: 'koin',
    settings: 'profile', help: 'chat', chat: 'chat', cloud: 'more', fav: 'more', hist: 'more', shop: 'chat' };
  const PAGE_KEY = { home: 'home', search: 'tools', game: 'games', ai: 'ai', profile: 'profile', rewards: 'koin', community: 'chat', cloud: 'more', favorites: 'more', history: 'more' };
  function syncActive() {
    const pg = $('.page.active'); let id = pg ? pg.id.replace(/-page$/, '') : 'home';
    let key = PAGE_KEY[id] || (id === 'tool-detail' ? 'tools' : 'home');
    /* Di halaman Ryntax AI pemutar mini disembunyikan agar tidak menutupi kolom ketik; musik tetap berjalan. */
    const miniEl = $('#rx-mini'); if (miniEl) miniEl.classList.toggle('rx-ai-hide', (want || key) === 'ai');
    if (location.hash === MUSIC_HASH && id === 'tool-detail') key = 'music';
    if (want) key = want;
    $$('[data-rx]').forEach(el => {
      const k = el.dataset.rx;
      const on = k === key || (k === 'leaderboard' && key === 'koin' && el.closest('.rx-bnav')) || (k === 'koin' && key === 'koin' && el.closest('#rt-sidebar'));
      el.classList.toggle('active', !!on && !(k === 'koin' && el.closest('.rx-bnav')));
      if (el.classList.contains('rx-q')) el.classList.toggle('on', k === key && k === 'music');
    });
    $$('.rx-nav-d [data-rx]').forEach(el => { const on = el.dataset.rx === key; el.classList.toggle('on', on && el.dataset.rx === 'home'); el.classList.toggle('ul', on && el.dataset.rx !== 'home'); });
  }
  if (typeof window.showPage === 'function') {
    const sp = window.showPage;
    window.showPage = function (id) {
      const r = sp.apply(this, arguments);
      // keluar dari halaman Music (selain tool-detail) -> matikan mode Music agar navigasi/pemutar bawaannya tidak menempel
      if (id !== 'tool-detail' && location.hash === MUSIC_HASH) leaveMusic();
      setTimeout(syncActive, 0); return r;
    };
  }
  addEventListener('hashchange', () => setTimeout(syncActive, 0));
  /* Begitu halaman benar-benar berganti (class .active pindah), sinkronkan lagi */
  (function () {
    const start = () => { const m = document.querySelector('main') || document.body; new MutationObserver(() => syncActive()).observe(m, { attributes: true, attributeFilter: ['class'], subtree: true }); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  })();
  const origSet = RTX.nav.setActive; RTX.nav.setActive = function () { try { origSet.apply(this, arguments); } catch (e) { /* abaikan */ } syncActive(); };

  /* ---------- Popover ---------- */
  let pop = null;
  function closePop() { if (pop) { pop.remove(); pop = null; } }
  function openPop(anchor, items) {
    if (pop) { const same = pop._a === anchor; closePop(); if (same) return; }
    pop = document.createElement('div'); pop.className = 'rx-pop'; pop._a = anchor;
    pop.innerHTML = items.map((it, i) => '<button type="button" data-i="' + i + '"><i class="' + it.icon + '"></i>' + esc(it.label) + '</button>').join('');
    document.body.appendChild(pop);
    const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    let left = Math.min(Math.max(8, r.left), innerWidth - w - 8), top = r.bottom + 8;
    if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 8);
    pop.style.left = left + 'px'; pop.style.top = top + 'px';
    pop.addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (!b) return; const it = items[+b.dataset.i]; closePop(); it.fn(); });
  }
  document.addEventListener('click', e => { if (pop && !e.target.closest('.rx-pop') && e.target !== pop._a && !pop._a.contains(e.target)) closePop(); }, true);
  const MORE = [
    { icon: 'fas fa-cloud-arrow-up', label: 'Ryntax Cloud', fn: () => go('cloud') },
    { icon: 'fas fa-comments', label: 'Komunitas', fn: () => go('chat') },
    { icon: 'fas fa-heart', label: 'Favorit', fn: () => go('fav') },
    { icon: 'fas fa-clock-rotate-left', label: 'Riwayat', fn: () => go('hist') },
    { icon: 'fas fa-store', label: 'Toko Koin', fn: () => go('shop') }
  ];
  const TOOLS_MENU = [
    { icon: 'fas fa-toolbox', label: 'Tools Center', fn: () => go('tools') },
    { icon: 'fas fa-heart', label: 'Tools Favorit', fn: () => go('fav') },
    { icon: 'fas fa-clock-rotate-left', label: 'Terakhir Dipakai', fn: () => go('hist') }
  ];

  /* ---------- Header (HP & PC) ---------- */
  function buildHeader() {
    $$('header.rx-top').forEach(h => h.remove());
    const h = document.createElement('header'); h.className = 'rx-top';
    h.innerHTML =
      '<button class="rx-ibtn rx-burger" id="rx-burger" aria-label="Menu"><i class="fas fa-bars"></i></button>' +
      '<button class="rx-brand" data-rx="home" aria-label="Beranda">' + LOGO + '<span><b>RYNTAX Tools</b><small>Explore • Create • Play</small></span></button>' +
      '<span class="rx-sep"></span>' +
      '<nav class="rx-nav-d" aria-label="Menu utama">' +
        '<button data-rx="home"><i class="fas fa-house"></i>Beranda</button>' +
        '<button data-rx="tools" data-menu="tools"><i class="fas fa-table-cells-large"></i>Tools <i class="fas fa-chevron-down"></i></button>' +
        '<button data-rx="games"><i class="fas fa-gamepad"></i>Games</button>' +
        '<button data-rx="music"><i class="fas fa-music"></i>Music</button>' +
        '<button data-rx="ai"><i class="fas fa-wand-magic-sparkles"></i>AI</button>' +
        '<button data-rx="more" data-menu="more"><i class="fas fa-grip"></i>Lainnya <i class="fas fa-chevron-down"></i></button>' +
      '</nav>' +
      '<span class="rx-grow"></span>' +
      '<label class="rx-search-d"><i class="fas fa-magnifying-glass"></i><input id="rx-gsearch" type="search" placeholder="Cari di RYNTAX Tools..." autocomplete="off"></label>' +
      '<button class="rx-ibtn rx-m-only" id="rx-msearch" aria-label="Cari"><i class="fas fa-magnifying-glass"></i></button>' +
      '<button class="rx-ibtn" id="rx-theme" aria-label="Ganti tema gelap/terang" title="Ganti tema gelap/terang"><i class="fas fa-moon"></i></button>' +
      '<button class="rx-ibtn" id="hdr-bell" aria-label="Notifikasi"><i class="far fa-bell"></i><span class="rx-badge" id="hdr-bell-badge" style="display:none">0</span></button>' +
      '<button class="rx-avatar" data-rx="profile" aria-label="Profil"><i class="fas fa-user"></i></button>';
    document.body.insertBefore(h, document.body.firstChild);
    $('#rx-burger').onclick = () => RTX.drawer && RTX.drawer(true);
    $('#rx-theme').onclick = e => { e.stopPropagation(); if (RTX.theme) RTX.theme.toggle(); };
    if (RTX.theme && RTX.theme.apply) RTX.theme.apply();
    $('#rx-msearch').onclick = () => { go('tools'); setTimeout(() => { const i = $('#search-input'); if (i) i.focus(); }, 250); };
    $('#hdr-bell').onclick = e => { e.stopPropagation(); const p = $('#rt-notif-panel'); if (p) { p.style.display = p.style.display === 'block' ? 'none' : 'block'; RTX.notif.render(); } };
    const gs = $('#rx-gsearch');
    gs.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return; const q = gs.value.trim(); if (!q) return;
      go('tools'); setTimeout(() => { const i = $('#search-input'); if (i) { i.value = q; if (typeof window.filterTools === 'function') window.filterTools(); } }, 250);
    });
    h.addEventListener('click', e => {
      const b = e.target.closest('[data-rx]'); if (!b) return;
      if (b.dataset.menu) { openPop(b, b.dataset.menu === 'more' ? MORE.concat([{ icon: 'fas fa-circle-half-stroke', label: (RTX.theme && RTX.theme.dark) ? 'Mode Terang' : 'Mode Gelap', fn: () => RTX.theme && RTX.theme.toggle() }]) : TOOLS_MENU); return; }
      go(b.dataset.rx);
    });
    RTX.notif.renderBadge();
    try { const me = RTX.auth && RTX.auth.me && RTX.auth.me(); if (me && me.avatar && /^(https:|data:image)/.test(me.avatar)) $('.rx-avatar', h).innerHTML = '<img alt="" src="' + esc(me.avatar) + '">'; } catch (e) { /* abaikan */ }
  }

  /* ---------- Sidebar PC ---------- */
  function buildSidebar() {
    const side = $('#rt-sidebar'); if (!side) return;
    const it = (k, ic, lb) => '<button type="button" class="rx-side" data-rx="' + k + '"><i class="' + ic + '"></i><span>' + lb + '</span></button>';
    side.innerHTML =
      '<div class="rx-sb-brand">' + LOGO + '<b>RYNTAX Tools</b><small>Explore • Create • Play</small></div>' +
      it('home', 'fas fa-house', 'Beranda') + it('ai', 'fas fa-wand-magic-sparkles', 'Tools AI') + it('games', 'fas fa-gamepad', 'Games') +
      it('music', 'fas fa-music', 'RYNTAX Music') + it('profile', 'fas fa-user', 'Profil') + it('koin', 'fas fa-circle-dollar-to-slot', 'Koin') +
      it('settings', 'fas fa-gear', 'Pengaturan') + it('help', 'fas fa-circle-question', 'Bantuan') +
      '<div class="rx-sb-sp"></div>' +
      '<div class="rx-sb-prem"><i class="fas fa-crown"></i><b>RYNTAX Premium</b><p>Dapatkan fitur eksklusif dan pengalaman terbaik!</p><button type="button" class="rx-cta" data-rx="shop">Upgrade Sekarang</button></div>';
    side.onclick = e => { const b = e.target.closest('[data-rx]'); if (b) go(b.dataset.rx); };
  }
  const origBuild = RTX.nav.build;
  RTX.nav.build = function () { try { origBuild.apply(this, arguments); } catch (e) { /* abaikan */ } buildSidebar(); syncActive(); };

  /* ---------- Navigasi bawah (HP) ---------- */
  function buildBottomNav() {
    $$('.rx-bnav, .rx-mini, .rx-foot').forEach(n => n.remove());
    const nav = document.createElement('nav'); nav.className = 'rx-bnav'; nav.setAttribute('aria-label', 'Navigasi bawah');
    const a = (k, ic, lb) => '<a role="button" tabindex="0" data-rx="' + k + '"><i class="' + ic + '"></i><span>' + lb + '</span></a>';
    nav.innerHTML = a('home', 'fas fa-house', 'Beranda') + a('music', 'fas fa-music', 'Music') + a('leaderboard', 'fas fa-trophy', 'Leaderboard') + a('chat', 'far fa-comment-dots', 'Chat') + a('profile', 'fas fa-user', 'Profil');
    nav.addEventListener('click', e => { const b = e.target.closest('[data-rx]'); if (b) go(b.dataset.rx); });
    nav.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { const b = e.target.closest('[data-rx]'); if (b) { e.preventDefault(); go(b.dataset.rx); } } });
    document.body.appendChild(nav);

    const mini = document.createElement('div'); mini.className = 'rx-mini'; mini.id = 'rx-mini';
    mini.innerHTML = '<button type="button" class="cv" id="rx-mcv" aria-label="Buka pemutar">' + LOGO + '</button><div class="nm"><b id="rx-mt">—</b><small id="rx-ma">—</small></div>' +
      '<button class="rx-mc" id="rx-mprev" aria-label="Sebelumnya"><i class="fas fa-backward-step"></i></button>' +
      '<button class="rx-mc big" id="rx-mplay" aria-label="Putar/jeda"><i class="fas fa-pause"></i></button>' +
      '<button class="rx-mc" id="rx-mnext" aria-label="Berikutnya"><i class="fas fa-forward-step"></i></button>' +
      '<button class="rx-mc rx-x" id="rx-mx" aria-label="Tutup"><i class="fas fa-xmark"></i></button><div class="bar"><i id="rx-mbar"></i></div>';
    document.body.appendChild(mini);
    const openNow = () => { if (document.body.classList.contains('rx-music-view')) { const n = document.querySelector('.rm-mnow'); if (n) { n.click(); return; } } go('music'); };
    $('#rx-mcv').onclick = openNow;
    $('#rx-mt').onclick = openNow;

    const foot = document.createElement('footer'); foot.className = 'rx-foot';
    foot.innerHTML = LOGO + '<b>RYNTAX Tools</b><span class="sep"></span><span>Explore • Create • Play</span>' +
      '<span class="soc"><a aria-label="YouTube"><i class="fab fa-youtube"></i></a><a aria-label="Discord"><i class="fab fa-discord"></i></a><a aria-label="Telegram"><i class="fab fa-telegram"></i></a><a aria-label="GitHub"><i class="fab fa-github"></i></a></span>' +
      '<span class="cp">© ' + new Date().getFullYear() + ' RYNTAX Tools. All rights reserved.</span>';
    document.body.appendChild(foot);
  }

  /* ---------- Data tile musik ---------- */
  // sub: 'm' = hanya HP, 'd' = hanya PC, 'b' = keduanya
  const TILES = [
    { t: 'Lagu Indonesia', icon: 'fas fa-landmark', g: 'linear-gradient(160deg,#9aa7b8,#31404f 60%,#10161d)', tags: 'indonesia', q: 'lagu indonesia', type: 'genre', v: 'b' },
    { t: 'Top Hits Internasional', icon: 'fas fa-earth-asia', g: 'linear-gradient(160deg,#3b7be0,#0f2a5c 60%,#050a16)', tags: 'internasional', trending: 1, v: 'b' },
    { t: 'Musik Santai', icon: 'fas fa-headphones', g: 'linear-gradient(160deg,#8d8d99,#2a2a32 60%,#0a0a0d)', tags: 'internasional jazz', trending: 1, genre: 'lo-fi', v: 'b' },
    { t: 'Rock Indonesia', icon: 'fas fa-guitar', g: 'linear-gradient(160deg,#8b3dff,#2a0c63 60%,#0a0418)', tags: 'indonesia rock', q: 'rock indonesia', type: 'genre', v: 'b' },
    { t: 'Pop Indonesia', icon: 'fas fa-microphone-lines', g: 'linear-gradient(160deg,#e45a9b,#561533 60%,#14040c)', tags: 'indonesia pop', q: 'pop indonesia', type: 'genre', v: 'd' },
    { t: 'Dangdut', icon: 'fas fa-drum', g: 'linear-gradient(160deg,#e3a23c,#5a3407 60%,#150c02)', sub: 'Dangdut Hits', tags: 'indonesia dangdut', q: 'dangdut', type: 'genre', v: 'd' },
    { t: 'Indie Indonesia', icon: 'fas fa-compact-disc', g: 'linear-gradient(160deg,#4cb59b,#0e4034 60%,#03130f)', tags: 'indonesia indie', q: 'indie indonesia', type: 'genre', v: 'x' },
    { t: 'Jazz Santai', icon: 'fas fa-music', g: 'linear-gradient(160deg,#c9a46b,#4a3418 60%,#120c05)', tags: 'internasional jazz', trending: 1, genre: 'jazz', v: 'x' }
  ];
  const CHIPS = [
    ['semua', 'Semua', '<i class="fas fa-circle-play"></i>', ''],
    ['indonesia', 'Indonesia', '<span class="rx-flag"></span>', ''],
    ['internasional', 'Internasional', '<span class="rx-globe"></span>', ''],
    ['pop', 'Pop', '', 'd-only'], ['rock', 'Rock', '', 'd-only'], ['dangdut', 'Dangdut', '', 'd-only'], ['indie', 'Indie', '', 'd-only'], ['jazz', 'Jazz', '', 'd-only']
  ];

  async function playTile(tile) {
    toast('Memuat ' + tile.t + '…');
    try {
      const qs = tile.trending ? 'trending=1' + (tile.genre ? '&genre=' + encodeURIComponent(tile.genre) : '') : 'q=' + encodeURIComponent(tile.q) + '&type=' + (tile.type || 'all') + (/indonesia/.test(tile.tags) ? '&lang=id' : '');
      const res = await fetch('/api/ryntax-music?' + qs, { headers: { Accept: 'application/json' } });
      const d = await res.json();
      const list = (d && d.results) || [];
      if (!list.length) throw new Error('kosong');
      if (typeof RM !== 'undefined' && RM.ctl) { RM.ctl.playList(list, 0, 'home'); showMini(); }
      else openMusic(tile.q || tile.t);
    } catch (e) {
      toast('Belum ada lagu yang bisa dimuat, membuka Ryntax Music…');
      openMusic(tile.q || tile.t);
    }
  }

  /* ---------- Beranda ---------- */
  let heroTimer = 0;
  const SLIDES = [
    { h: 'RYNTAX Tools', s: 'Satu Platform, Berbagai Fitur Terbaik', p: 'Tools, Games, AI, dan Musik dalam satu tempat!', k: 'tools' },
    { h: 'Tools AI', s: 'Asisten Cerdas untuk Produktivitas', p: 'Tulis, terjemahkan, dan buat ide lebih cepat.', k: 'ai' },
    { h: 'Games', s: 'Main Game Online Kapan Saja', p: 'Catur, Ludo, UNO, dan banyak lagi bersama teman.', k: 'games' },
    { h: 'RYNTAX Music', s: 'Dengarkan Musik Favoritmu', p: 'Putar lagu, simpan offline, dan buat playlist.', k: 'music' }
  ];
  function homeHTML() {
    const coins = (RTX.xp && RTX.xp.data && RTX.xp.data.coins) || 0;
    const quick = [['home', 'fas fa-house', 'Beranda'], ['ai', 'fas fa-screwdriver-wrench', 'Tools AI'], ['games', 'fas fa-gamepad', 'Games'], ['tools', 'fas fa-toolbox', 'Tools'],
      ['profile', 'fas fa-user', 'Profil'], ['koin', 'fas fa-coins', 'Koin'], ['settings', 'fas fa-gear', 'Pengaturan']];
    const feats = [['ai', 'fas fa-robot', 'Tools AI', 'Asisten cerdas untuk produktivitas'], ['games', 'fas fa-gamepad', 'Games Seru', 'Main game online kapan saja'],
      ['tools', 'fas fa-cube', '3D Learning', 'Belajar dengan visual 3D'], ['tools', 'fas fa-circle-play', 'Multimedia', 'Edit, konversi & nikmati media'], ['tools', 'fas fa-table-cells-large', 'Dan Banyak Lagi!', 'Temukan fitur menarik lainnya']];
    return '<div class="rx-hero" id="rx-hero">' + SLIDES.map((s, i) =>
        '<div class="rx-slide' + (i ? '' : ' on') + '"><span class="rx-mark">' + LOGO + '</span><div><h2>' + esc(s.h) + '</h2><h3>' + esc(s.s) + '</h3><p>' + esc(s.p) + '</p>' +
        '<button type="button" class="rx-cta" data-rx="' + s.k + '">Mulai Sekarang <i class="fas fa-play"></i></button></div></div>').join('') +
      '<div class="rx-dots">' + SLIDES.map((s, i) => '<button type="button" aria-label="Slide ' + (i + 1) + '" data-slide="' + i + '"' + (i ? '' : ' class="on"') + '></button>').join('') + '</div></div>' +
      '<div class="rx-quick">' + quick.map(q => '<button type="button" class="rx-q" data-rx="' + q[0] + '"><i class="' + q[1] + '"></i><span>' + q[2] + '</span></button>').join('') +
        '<button type="button" class="rx-q rx-more" id="rx-more"><i class="fas fa-grip"></i><span>Lainnya <i class="fas fa-chevron-down" style="font-size:.7rem"></i></span></button></div>' +
      '<section class="rx-card rx-music"><div class="rx-mh"><div><h2><i class="fas fa-music"></i>RYNTAX Music</h2><p><b>Dengarkan</b> musik favoritmu, kapan saja!</p></div>' +
        '<button type="button" class="rx-pill" data-rx="music">Lihat Semua <i class="fas fa-arrow-right"></i></button></div>' +
        '<label class="rx-find"><i class="fas fa-magnifying-glass"></i><input id="rx-msearch-in" type="search" placeholder="Cari lagu, artis, atau album..." autocomplete="off"></label>' +
        '<div class="rx-chips" id="rx-chips">' + CHIPS.map((c, i) => '<button type="button" class="rx-chip' + (i ? '' : ' on') + (c[3] ? ' ' + c[3] : '') + '" data-f="' + c[0] + '">' + c[2] + c[1] + '</button>').join('') +
          '<button type="button" class="rx-chip m-only" id="rx-genre">Genre <i class="fas fa-chevron-down"></i></button><button type="button" class="rx-chip d-only push" data-rx="music"><i class="fas fa-sliders"></i>Filter</button></div>' +
        '<div class="rx-tiles" id="rx-tiles">' + TILES.map((t, i) =>
          '<button type="button" class="rx-tile' + (t.v === 'm' ? ' m-only' : t.v === 'd' ? ' d-only' : t.v === 'x' ? ' x-only' : '') + '" data-t="' + i + '" style="--g:' + t.g + '" data-tags="' + t.tags + '"><span class="ic"><i class="' + t.icon + '"></i></span>' +
          '<span class="tt">' + esc(t.t) + (t.sub ? '<small>' + esc(t.sub) + '</small>' : '') + '</span><span class="pl"><i class="fas fa-play"></i></span></button>').join('') + '</div></section>' +
      '<div class="rx-promo"><div class="rx-pc"><h3><i class="fas fa-crown"></i>RYNTAX Premium</h3><p>Nikmati fitur eksklusif dengan lebih banyak manfaat!</p><button type="button" class="rx-cta" data-rx="shop">Upgrade Sekarang <i class="fas fa-play" style="font-size:.7rem"></i></button><i class="fas fa-gem deco"></i></div>' +
        '<div class="rx-pc"><h3><i class="fas fa-coins"></i>RYNTAX Coins</h3><p>Dapatkan koin gratis dan gunakan untuk berbagai fitur!</p><button type="button" class="rx-cta" data-rx="koin">Klaim Sekarang <i class="fas fa-gift"></i></button><i class="fas fa-coins deco"></i></div></div>' +
      '<section class="rx-card rx-feat"><div class="rx-mh"><h2><i class="fas fa-star"></i> Fitur Unggulan RYNTAX Tools</h2><button type="button" class="rx-pill" data-rx="tools">Lihat Semua <i class="fas fa-arrow-right"></i></button></div>' +
        '<div class="rx-fgrid">' + feats.map(f => '<button type="button" class="rx-f" data-rx="' + f[0] + '"><i class="' + f[1] + '"></i><span><b>' + f[2] + '</b><small>' + f[3] + '</small></span></button>').join('') + '</div></section>' +
      '<aside class="rx-aside"><section class="rx-card rx-player"><div class="rx-ph"><span><i class="fas fa-chart-simple"></i>Pemutar Musik</span><button type="button" id="rx-pcollapse" aria-label="Ciutkan"><i class="fas fa-chevron-up"></i></button></div>' +
        '<div id="rx-pbody"><div class="rx-np"><div class="cv" id="rx-pcv">' + LOGO + '</div><div><b id="rx-pt">RYNTAX Music</b><small id="rx-pa">Discover Your Sound</small></div></div>' +
        '<div class="rx-seek"><span id="rx-pc">00:00</span><div class="tr" id="rx-ptr"><i id="rx-pbar"></i></div><span id="rx-pd">00:00</span></div>' +
        '<div class="rx-ctl"><button class="rx-mc" id="rx-psh" aria-label="Acak"><i class="fas fa-shuffle"></i></button><button class="rx-mc" id="rx-pprev" aria-label="Sebelumnya"><i class="fas fa-backward-step"></i></button>' +
          '<button class="rx-mc big" id="rx-pplay" aria-label="Putar/jeda"><i class="fas fa-play"></i></button><button class="rx-mc" id="rx-pnext" aria-label="Berikutnya"><i class="fas fa-forward-step"></i></button><button class="rx-mc" id="rx-prp" aria-label="Ulangi"><i class="fas fa-repeat"></i></button></div>' +
        '<div class="rx-ql" id="rx-ql"></div><button type="button" class="rx-plink" data-rx="music">Lihat Playlist <i class="fas fa-arrow-right"></i></button></div></section>' +
      '<section class="rx-card rx-coins"><div class="rx-ph"><span><i class="fas fa-coins"></i>RYNTAX Coins</span><button type="button" class="rx-pill" style="width:auto;height:auto;padding:6px 12px;font-size:.78rem" data-rx="koin">Lihat Detail <i class="fas fa-arrow-right"></i></button></div>' +
        '<div class="rx-cbody"><div class="rx-coin"><i class="fas fa-coins"></i></div><div><b data-rt-coins>' + coins + '</b><small>Saldo Koin Anda</small></div></div>' +
        '<button type="button" class="rx-cta" data-rx="koin"><i class="fas fa-gift"></i> Dapatkan Koin Gratis</button></section></aside>';
  }

  function applyFilter(f) {
    const box = $('#rx-tiles'); if (!box) return;
    $$('#rx-chips .rx-chip[data-f]').forEach(c => c.classList.toggle('on', c.dataset.f === f));
    box.classList.toggle('flt', f !== 'semua');
    $$('.rx-tile', box).forEach(t => { t.hidden = f !== 'semua' && !(' ' + t.dataset.tags + ' ').includes(' ' + f + ' '); });
  }

  function renderHome() {
    const page = $('#home-page'); if (!page) return;
    clearInterval(heroTimer);
    page.innerHTML = homeHTML();
    // Carousel banner
    const slides = $$('#rx-hero .rx-slide'), dots = $$('#rx-hero .rx-dots button'); let cur = 0;
    const show = i => { cur = (i + slides.length) % slides.length; slides.forEach((s, k) => s.classList.toggle('on', k === cur)); dots.forEach((d, k) => d.classList.toggle('on', k === cur)); };
    dots.forEach(d => d.addEventListener('click', () => { show(+d.dataset.slide); }));
    const reduce = matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduce) heroTimer = setInterval(() => { if (!document.hidden && $('#home-page.active')) show(cur + 1); }, 5500);
    // Tombol navigasi (delegasi)
    page.addEventListener('click', e => {
      const b = e.target.closest('[data-rx]'); if (b) { go(b.dataset.rx); return; }
      const c = e.target.closest('.rx-chip[data-f]'); if (c) { applyFilter(c.dataset.f); return; }
      const t = e.target.closest('.rx-tile'); if (t) { playTile(TILES[+t.dataset.t]); return; }
    });
    $('#rx-more').onclick = e => openPop(e.currentTarget, MORE.concat([{ icon: 'fas fa-circle-half-stroke', label: (RTX.theme && RTX.theme.dark) ? 'Mode Terang' : 'Mode Gelap', fn: () => RTX.theme && RTX.theme.toggle && RTX.theme.toggle() }]));
    $('#rx-genre').onclick = e => openPop(e.currentTarget, [['pop', 'Pop'], ['rock', 'Rock'], ['dangdut', 'Dangdut'], ['indie', 'Indie'], ['jazz', 'Jazz']].map(g => ({ icon: 'fas fa-music', label: g[1], fn: () => applyFilter(g[0]) })));
    const ms = $('#rx-msearch-in');
    ms.addEventListener('keydown', e => { if (e.key === 'Enter' && ms.value.trim()) { go('music'); openMusic(ms.value.trim()); } });
    bindPlayer();
    if (RTX.announcements) { /* no-op: pengumuman tetap ada di halaman Komunitas */ }
  }

  /* ---------- Pemutar (mini HP + panel PC) ---------- */
  const fmt = s => { s = Math.max(0, Math.floor(s || 0)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  const M = () => (typeof RM !== 'undefined' && RM && RM.ctl) ? RM : null;
  let miniClosed = false;
  function showMini() { miniClosed = false; syncPlayer(); }
  function setCover(el, c) {
    if (!el) return;
    if (c && /^https:/.test(c)) { el.style.backgroundImage = 'url("' + c.replace(/"/g, '%22') + '")'; el.innerHTML = ''; }
    else { el.style.backgroundImage = ''; if (!el.firstElementChild) el.innerHTML = LOGO; }
  }
  function syncPlayer() {
    const m = M(); if (!m) return;
    const t = m.ctl.cur(), au = m._audio, playing = !!(au && !au.paused);
    const mini = $('#rx-mini');
    if (mini) { mini.classList.toggle('on', !!t && !miniClosed && !$('body.game-full')); }
    const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
    if (t) { set('rx-mt', t.title); set('rx-ma', t.artist || ''); set('rx-pt', t.title); set('rx-pa', t.artist || ''); }
    setCover($('#rx-mcv'), t && t.cover); setCover($('#rx-pcv'), t && t.cover);
    $$('#rx-mplay i, #rx-pplay i').forEach(i => { i.className = 'fas ' + (playing ? 'fa-pause' : 'fa-play'); });
    const sh = $('#rx-psh'), rp = $('#rx-prp'); if (sh) sh.classList.toggle('on', !!m._S.shuffle); if (rp) rp.classList.toggle('on', m._S.repeat > 0);
    const q = $('#rx-ql');
    if (q) {
      const list = m._S.queue || [], idx = m._S.idx || 0;
      q.innerHTML = list.length ? list.slice(idx, idx + 3).map((x, k) => '<button type="button" class="rx-qi' + (k === 0 ? ' cur' : '') + '" data-qi="' + (idx + k) + '"><i class="th" style="' + (x.cover && /^https:/.test(x.cover) ? 'background-image:url(&quot;' + esc(x.cover) + '&quot;)' : '') + '"></i><span>' + esc(x.title) + (x.artist ? ' - ' + esc(x.artist) : '') + '</span></button>').join('') :
        '<div class="rx-qempty">Belum ada lagu. Pilih kategori di kiri untuk mulai memutar.</div>';
    }
    syncTime();
  }
  function syncTime() {
    const m = M(); if (!m) return; const au = m._audio, d = (au && isFinite(au.duration) && au.duration) || (m.ctl.cur() && m.ctl.cur().duration) || 0, c = au ? au.currentTime : 0, pct = d ? Math.min(100, c / d * 100) : 0;
    const b1 = $('#rx-mbar'), b2 = $('#rx-pbar'); if (b1) b1.style.width = pct + '%'; if (b2) b2.style.width = pct + '%';
    const a = $('#rx-pc'), z = $('#rx-pd'); if (a) a.textContent = fmt(c); if (z) z.textContent = fmt(d || 210);
  }
  function bindPlayer() {
    const m = M();
    const on = (id, fn) => { const e = document.getElementById(id); if (e) e.onclick = fn; };
    const needM = fn => () => { const mm = M(); if (!mm) { toast('Pemutar belum siap.'); return; } if (!mm.ctl.cur()) { toast('Pilih kategori musik dulu untuk mulai memutar.'); return; } fn(mm); };
    on('rx-pplay', needM(mm => mm.ctl.toggle())); on('rx-mplay', needM(mm => mm.ctl.toggle()));
    on('rx-pnext', needM(mm => mm.ctl.next())); on('rx-mnext', needM(mm => mm.ctl.next()));
    on('rx-pprev', needM(mm => mm.ctl.prev())); on('rx-mprev', needM(mm => mm.ctl.prev()));
    on('rx-psh', needM(mm => mm.ctl.setShuffle(!mm._S.shuffle))); on('rx-prp', needM(mm => mm.ctl.cycleRepeat()));
    on('rx-mx', () => { const mm = M(); if (mm && mm._audio && !mm._audio.paused) mm._audio.pause(); miniClosed = true; syncPlayer(); });
    on('rx-pcollapse', () => { const b = $('#rx-pbody'), i = $('#rx-pcollapse i'); if (!b) return; const h = b.style.display === 'none'; b.style.display = h ? '' : 'none'; i.className = 'fas ' + (h ? 'fa-chevron-up' : 'fa-chevron-down'); });
    const tr = $('#rx-ptr'); if (tr) tr.onclick = e => { const mm = M(); if (!mm || !mm.ctl.cur()) return; const r = tr.getBoundingClientRect(), d = mm._audio.duration || mm.ctl.cur().duration || 0; if (d) mm.ctl.seek(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * d); };
    const ql = $('#rx-ql'); if (ql) ql.onclick = e => { const b = e.target.closest('[data-qi]'); const mm = M(); if (b && mm) mm.ctl.playList(mm._S.queue.slice(), +b.dataset.qi, 'home'); };
    if (m && !bindPlayer.done) {
      bindPlayer.done = true;
      ['play', 'pause', 'ended', 'loadstart', 'loadedmetadata'].forEach(ev => m._audio.addEventListener(ev, syncPlayer));
      m._audio.addEventListener('play', () => { if (miniClosed) { miniClosed = false; syncPlayer(); } });   /* lagu diputar lagi -> pemutar mini muncul lagi */
      m._audio.addEventListener('timeupdate', syncTime);
      m.ctl.subs.add(() => syncPlayer());
    }
    syncPlayer();
  }

  /* ---------- Pasang ---------- */
  RTX.home.render = function () { renderHome(); syncActive(); };
  function boot() {
    buildHeader(); buildBottomNav(); buildSidebar(); renderHome(); syncActive();
    // Pengumuman: fitur Koin/XP tetap memperbarui elemen [data-rt-coins] seperti biasa
    if (RTX.notif && RTX.notif.renderBadge) RTX.notif.renderBadge();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 0)); else boot();
  addEventListener('load', () => { bindPlayer(); syncActive(); });
})();
