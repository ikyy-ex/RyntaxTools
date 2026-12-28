/* =====================================================================
   RIXALYS MONO — js/rx-mono.js
   Seluruh tampilan web dibuat HITAM-PUTIH, KECUALI game (tetap berwarna).
   Cara kerja: lapisan transparan #rx-mono-veil (backdrop-filter: grayscale)
   menutupi layar. Di area game lapisan diberi "lubang" sehingga warna asli
   tampil; saat game layar penuh / modal game terbuka, lapisan dimatikan.
   Tidak mengubah isi tool/game, auth, database, atau API.
   ===================================================================== */
(function () {
  'use strict';
  if (window.__rxMono) return; window.__rxMono = true;

  const veil = document.createElement('div');
  veil.id = 'rx-mono-veil'; veil.setAttribute('aria-hidden', 'true');
  (document.body || document.documentElement).appendChild(veil);

  /* Lapisan game layar penuh / modal game: web di bawahnya tertutup penuh, jadi lapisan hitam-putih dimatikan */
  const FULL = '.rx-land,.uno-portal,.bl3d.max,.bl3d.rt-billiard-fullscreen,.arc-modal,.sp-modal';
  const shown = el => {
    const cs = getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden';
  };
  const anyFull = () => {
    if (document.fullscreenElement || document.webkitFullscreenElement) return true;
    const list = document.querySelectorAll(FULL);
    for (let i = 0; i < list.length; i++) if (shown(list[i])) return true;
    return false;
  };

  /* Nama game (halaman detail game memakai halaman yang sama dengan tools) */
  const FIXED_NAMES = ['catur online', 'tic-tac-toe', 'ludo', 'monopoli go', 'ular tangga', 'solitaire', '2048 number match', 'sudoku'];
  let nameCache = null, nameCount = -1;
  function gameNames() {
    let extra = [];
    try { if (typeof EXTRA_GAMES !== 'undefined') extra = EXTRA_GAMES; } catch (e) { /* */ }
    let cat = [];
    try { if (window.RT && RT.gameCatalog) cat = RT.gameCatalog(); } catch (e) { /* */ }
    const n = extra.length + cat.length;
    if (!nameCache || n !== nameCount) {
      nameCount = n;
      nameCache = new Set(FIXED_NAMES);
      extra.forEach(g => g && g.name && nameCache.add(String(g.name).trim().toLowerCase()));
      cat.forEach(g => g && g.name && nameCache.add(String(g.name).trim().toLowerCase()));
    }
    return nameCache;
  }
  function gamePage() {
    const pg = document.querySelector('.page.active');
    if (!pg) return null;
    if (pg.id === 'game-page') return pg;
    if (pg.id === 'tool-detail-page') {
      const t = document.getElementById('detail-title');
      const nm = t ? (t.textContent || '').trim().toLowerCase() : '';
      if (nm && gameNames().has(nm)) return pg;
    }
    return null;
  }

  const vis = el => {
    if (!el) return null;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return null;
    const r = el.getBoundingClientRect();
    return (r.width > 0 && r.height > 0) ? r : null;
  };

  let last = '';
  function update() {
    /* Halaman Profil juga tetap berwarna (ungu, biru, hijau, emas) */
    if (anyFull() || document.querySelector('#profile-page.active, .pp-back')) { veil.classList.add('off'); last = ''; return; }
    veil.classList.remove('off');
    const pg = gamePage();
    let clip = 'none';
    if (pg) {
      const vw = innerWidth, vh = innerHeight, r = pg.getBoundingClientRect();
      let L = Math.max(0, r.left), R = Math.min(vw, r.right), T = Math.max(0, r.top), B = Math.min(vh, r.bottom);
      const top = vis(document.querySelector('.rx-top'));
      if (top) T = Math.max(T, top.bottom);
      ['.rx-bnav', '.rx-foot', '.rx-mini', '#rx-mnav'].forEach(sel => {
        const b = vis(document.querySelector(sel));
        if (b && b.top < B && b.top > T) B = b.top;
      });
      const sb = vis(document.getElementById('rt-sidebar'));
      if (sb && sb.right > L && sb.left < R && sb.right < R) L = Math.max(L, sb.right);
      if (R - L > 4 && B - T > 4) {
        clip = 'polygon(evenodd,0 0,' + vw + 'px 0,' + vw + 'px ' + vh + 'px,0 ' + vh + 'px,0 0,' +
          L + 'px ' + T + 'px,' + R + 'px ' + T + 'px,' + R + 'px ' + B + 'px,' + L + 'px ' + B + 'px,' + L + 'px ' + T + 'px)';
      }
    }
    if (clip !== last) { last = clip; veil.style.clipPath = clip; veil.style.webkitClipPath = clip; }
  }

  let raf = 0;
  const sched = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; update(); }); };
  addEventListener('scroll', sched, { passive: true, capture: true });
  addEventListener('resize', sched, { passive: true });
  addEventListener('orientationchange', sched);
  addEventListener('hashchange', sched);
  addEventListener('popstate', sched);
  document.addEventListener('click', () => setTimeout(sched, 30), true);
  document.addEventListener('fullscreenchange', sched);
  document.addEventListener('webkitfullscreenchange', sched);
  /* Pengaman: halaman/game bisa berganti tanpa event, jadi cek ringan berkala */
  setInterval(update, 250);
  update();
})();
