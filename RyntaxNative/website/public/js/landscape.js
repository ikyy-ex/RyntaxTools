/* =====================================================================
   RxLandscape — mode LANDSCAPE layar penuh untuk game
   - start(root, judul): game dipindah ke lapisan layar penuh (tanpa bar atas).
   - attach(portal, opts): dipakai start() dan UNO (game-uno.js) agar semua game
     berperilaku sama:
       * Otomatis landscape: Fullscreen + orientation.lock('landscape'). Bila HP
         menolak (rotasi otomatis mati / WebView), layar game DIPUTAR 90 derajat
         lewat CSS, jadi pemain tidak perlu menyalakan rotasi otomatis.
       * Layar penuh tanpa geser: halaman di belakang dikunci, sentuhan tidak
         menggulir/menarik-refresh; isi game otomatis diperkecil agar muat.
         Menu yang terlalu panjang tetap boleh digulir.
   ===================================================================== */
(function () {
  'use strict';
  if (window.RxLandscape) return;
  const CSS = `
html.rx-land-lock,html.rx-land-lock body{overflow:hidden!important;overscroll-behavior:none!important}
.rx-fs{touch-action:none;overscroll-behavior:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.rx-fs input,.rx-fs textarea{-webkit-user-select:text;user-select:text}
.rx-land{position:fixed;left:0;top:0;right:0;bottom:0;z-index:99990;display:flex;flex-direction:column;font-family:inherit;overflow:hidden}
.rx-land-body{flex:1;min-height:0;overflow:hidden;padding:calc(6px + env(safe-area-inset-top,0px)) calc(12px + env(safe-area-inset-right,0px)) calc(8px + env(safe-area-inset-bottom,0px)) calc(12px + env(safe-area-inset-left,0px))}
.rx-land-body.rx-scroll{overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;touch-action:pan-y;overscroll-behavior:contain}
.rx-land-body>*{max-width:980px;margin-left:auto;margin-right:auto}
.rx-land.rx-eff-land .rx-land-body .ch-board,.rx-land.rx-eff-land .rx-land-body .pg-board{width:min(100%,max(180px,calc(var(--lh,100dvh) - 84px)));margin-left:auto;margin-right:auto}
.rx-land.rx-eff-land .rx-land-body .tt-board{max-width:min(340px,max(180px,calc(var(--lh,100dvh) - 110px)))}
.rx-land-x{position:absolute;z-index:50;left:calc(8px + env(safe-area-inset-left,0px));right:auto;top:calc(6px + env(safe-area-inset-top,0px));width:34px;height:34px;padding:0;border:0;border-radius:50%;display:grid;place-items:center;font-size:.95rem;line-height:1;font-family:inherit;color:#222;background:#f5c542;box-shadow:0 2px 6px rgba(0,0,0,.4);cursor:pointer}
.rx-land:has([data-a=exit],[data-gf-exit]) .rx-land-x{display:none}
.rx-land-cf{position:absolute;inset:0;z-index:70;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(3,6,14,.64);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.rx-land-cf .card{width:100%;max-width:340px;border-radius:22px;padding:24px 20px 18px;text-align:center;color:#fff;background:linear-gradient(180deg,rgba(30,38,62,.98),rgba(15,20,36,.98));border:1px solid rgba(148,163,255,.28);box-shadow:0 24px 60px rgba(0,0,0,.55)}
.rx-land-cf .ico{width:56px;height:56px;margin:0 auto 12px;border-radius:50%;display:grid;place-items:center;font-size:1.5rem;background:rgba(239,68,68,.15);box-shadow:0 0 0 6px rgba(239,68,68,.08)}
.rx-land-cf h4{margin:0 0 6px;font-size:1.08rem;font-weight:700}.rx-land-cf p{margin:0;font-size:.86rem;line-height:1.5;color:#a1a1aa}
.rx-land-cf .row{display:flex;gap:10px;margin-top:18px}
.rx-land-cf .row button{flex:1;border:0;border-radius:14px;padding:12px;font:700 .92rem inherit;font-family:inherit;cursor:pointer;color:#fff}
.rx-land-cf .no{background:rgba(255,255,255,.08)}.rx-land-cf .yes{background:linear-gradient(135deg,#ef4444,#be123c)}
`;
  function injectCss() {
    if (document.getElementById('rx-land-css')) return;
    const s = document.createElement('style'); s.id = 'rx-land-css'; s.textContent = CSS; document.head.appendChild(s);
  }
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  const isPortrait = () => { try { return matchMedia('(orientation: portrait)').matches; } catch (e) { return innerHeight > innerWidth; } };

  async function lock() {
    try { if (screen.orientation && screen.orientation.lock) { await screen.orientation.lock('landscape'); return true; } } catch (e) { /* tidak didukung / ditolak */ }
    return false;
  }
  function unlock() { try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* */ } }
  function requestFs(el) {
    try {
      if (fsEl()) return Promise.resolve();
      const f = el.requestFullscreen || el.webkitRequestFullscreen; if (!f) return Promise.resolve();
      const r = f.call(el, { navigationUI: 'hide' }); return r && r.then ? r : Promise.resolve();
    } catch (e) { return Promise.resolve(); }
  }
  function leaveFs() { try { if (fsEl()) { const f = document.exitFullscreen || document.webkitExitFullscreen; const r = f.call(document); if (r && r.catch) r.catch(() => { /* */ }); } } catch (e) { /* */ } }
  function fsLock(el) { return requestFs(el).then(() => lock()).catch(() => lock()); }

  /* Kompatibilitas: petunjuk "putar HP" tidak diperlukan lagi (landscape otomatis) */
  function watchHint() { return function () { /* */ }; }

  function bgOf(el) {
    for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (c && !/rgba?\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)|transparent/.test(c)) return c; }
    return '#ffffff';
  }

  /* ---------- attach: landscape otomatis + layar penuh tanpa geser ---------- */
  function attach(portal, opts) {
    opts = opts || {};
    injectCss();
    portal.classList.add('rx-fs');
    document.documentElement.classList.add('rx-land-lock');
    let gone = false, rot = false, tries = 0, evalT = 0, fitRaf = 0, lastTry = 0;
    const body = opts.body || null;

    function apply() {
      const W = innerWidth, H = innerHeight;
      portal.style.setProperty('--lh', (rot ? W : H) + 'px');
      portal.style.setProperty('--lw', (rot ? H : W) + 'px');
      portal.classList.toggle('rx-eff-land', rot || W >= H);
      if (rot) {
        const st = portal.style;
        st.right = 'auto'; st.bottom = 'auto'; st.left = '0'; st.top = '0';
        st.width = H + 'px'; st.height = W + 'px';
        st.transformOrigin = '0 0'; st.transform = 'translateX(' + W + 'px) rotate(90deg)';
      } else {
        const st = portal.style;
        st.right = st.bottom = st.left = st.top = st.width = st.height = st.transformOrigin = st.transform = '';
      }
      scheduleFit();
    }
    /* Putar lewat CSS hanya bila layar benar-benar masih portrait setelah kunci rotasi dicoba */
    function evaluate() {
      if (gone) return;
      const want = isPortrait();
      if (want !== rot) { rot = want; apply(); if (rot) adoptModals(); } else apply();
    }
    function scheduleEval(ms) { clearTimeout(evalT); evalT = setTimeout(evaluate, ms == null ? 350 : ms); }

    function tryFs() {
      if (gone || fsEl() || tries >= 4 || Date.now() - lastTry < 1500) return;
      tries++; lastTry = Date.now();
      fsLock(portal).then(() => scheduleEval(450));
    }

    /* Dialog yang ditempel ke <body> (bukan ke elemen layar penuh) ikut dipindah ke lapisan game agar ikut berputar */
    function adoptModals() {
      document.querySelectorAll('body > .arc-modal, body > .sp-modal').forEach(m => { if (!portal.contains(m)) portal.appendChild(m); });
    }
    const mo = new MutationObserver(muts => {
      if (!rot) return;
      for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1 && n.parentNode === document.body && (n.classList.contains('arc-modal') || n.classList.contains('sp-modal'))) portal.appendChild(n);
    });
    mo.observe(document.body, { childList: true });

    /* ---- muat tanpa geser: perkecil isi game bila lebih tinggi dari layar ---- */
    function fit() {
      fitRaf = 0;
      if (gone || !body) return;
      const root = body.firstElementChild; if (!root) return;
      try {
        root.style.zoom = ''; body.classList.remove('rx-scroll');
        if (!('zoom' in document.documentElement.style) || root.querySelector('.g3')) return;
        const board = !!root.querySelector('.ch-board,.pg-board,.tt-board');
        const minZ = board ? 0.5 : 0.8;
        let z = 1;
        for (let i = 0; i < 4; i++) {
          const ch = body.clientHeight, sh = body.scrollHeight;
          if (sh <= ch + 1) break;
          z = Math.max(minZ, z * (ch / sh) * 0.99);
          root.style.zoom = z.toFixed(3);
          if (z <= minZ) break;
        }
        if (body.scrollHeight > body.clientHeight + 1) body.classList.add('rx-scroll'); /* menu panjang: boleh digulir */
      } catch (e) { /* */ }
    }
    function scheduleFit() { if (!body || fitRaf || gone) return; fitRaf = requestAnimationFrame(fit); }
    let mo2 = null;
    if (body) { mo2 = new MutationObserver(scheduleFit); mo2.observe(body, { childList: true, subtree: true, characterData: true }); }

    const onRs = () => { apply(); scheduleEval(); };
    window.addEventListener('resize', onRs);
    window.addEventListener('orientationchange', onRs);
    document.addEventListener('fullscreenchange', onRs);
    document.addEventListener('webkitfullscreenchange', onRs);
    const onDown = () => tryFs();
    portal.addEventListener('pointerdown', onDown, { passive: true });
    /* Cegah halaman menggulir / tarik-untuk-muat-ulang di luar area menu yang memang bisa digulir */
    const onMove = e => { if (!e.target.closest || !e.target.closest('.rx-scroll,.ut-hand,textarea,input,[data-scroll]')) { if (e.cancelable) e.preventDefault(); } };
    portal.addEventListener('touchmove', onMove, { passive: false });

    apply(); tryFs(); scheduleEval(600);

    return function detach() {
      if (gone) return; gone = true;
      clearTimeout(evalT); if (fitRaf) cancelAnimationFrame(fitRaf);
      mo.disconnect(); if (mo2) mo2.disconnect();
      window.removeEventListener('resize', onRs); window.removeEventListener('orientationchange', onRs);
      document.removeEventListener('fullscreenchange', onRs); document.removeEventListener('webkitfullscreenchange', onRs);
      portal.removeEventListener('pointerdown', onDown); portal.removeEventListener('touchmove', onMove);
      /* kembalikan dialog yang sempat dipindah */
      portal.querySelectorAll('.arc-modal,.sp-modal').forEach(m => m.remove());
      document.documentElement.classList.remove('rx-land-lock');
      unlock(); leaveFs();
    };
  }

  let cur = null;
  function start(root, title) {
    try {
      if (!root || !root.parentNode) return;
      if (cur) cur.exit(true);
      injectCss();
      const holderPage = document.getElementById('tool-detail-page');
      const ph = document.createComment('rx-land');
      root.parentNode.insertBefore(ph, root);
      const portal = document.createElement('div'); portal.className = 'rx-land';
      const cs = getComputedStyle(root);
      portal.style.background = bgOf(ph.parentNode); portal.style.color = cs.color;
      portal.innerHTML = '<button type="button" class="rx-land-x" data-x aria-label="Keluar"><i class="fas fa-arrow-left"></i></button><div class="rx-land-body"></div>';
      const body = portal.querySelector('.rx-land-body');
      document.body.appendChild(portal); body.appendChild(root);
      const prevOv = document.body.style.overflow; document.body.style.overflow = 'hidden';
      const detach = attach(portal, { body });
      let gone = false, poll = 0;
      const t0 = Date.now();
      function exit(silent) {
        if (gone) return; gone = true; clearInterval(poll);
        detach();
        try { if (ph.parentNode) { ph.parentNode.insertBefore(root, ph); ph.remove(); } else root.remove(); } catch (e) { /* */ }
        try { root.style.zoom = ''; } catch (e) { /* */ }
        portal.remove(); document.body.style.overflow = prevOv; if (cur && cur.portal === portal) cur = null;
        if (!silent) { const b = document.querySelector('#tool-detail-page .back-btn'); if (b) b.click(); }
      }
      function ask() {
        if (portal.querySelector('.rx-land-cf')) return;
        const d = document.createElement('div'); d.className = 'rx-land-cf'; d.setAttribute('role', 'alertdialog');
        d.innerHTML = '<div class="card"><div class="ico">\u{1F6AA}</div><h4>Keluar dari game?</h4><p>Permainan yang sedang berjalan akan dihentikan.</p><div class="row"><button type="button" class="no">Batal</button><button type="button" class="yes">Keluar</button></div></div>';
        d.addEventListener('click', e => { if (e.target === d) d.remove(); });
        d.querySelector('.no').onclick = () => d.remove();
        d.querySelector('.yes').onclick = () => { d.remove(); exit(false); };
        portal.appendChild(d);
      }
      portal.querySelector('[data-x]').onclick = ask;
      /* game ditutup lewat cara lain (navigasi/tombol kembali) → rapikan otomatis */
      poll = setInterval(() => {
        if (gone) return;
        if (Date.now() - t0 < 1500) return;
        if (!ph.isConnected || (holderPage && !holderPage.classList.contains('active'))) exit(true);
      }, 300);
      cur = { exit, portal };
    } catch (e) { console.warn('[RxLandscape]', e); }
  }

  window.RxLandscape = { start, attach, lock, unlock, fsLock, watchHint, isPortrait };
})();
