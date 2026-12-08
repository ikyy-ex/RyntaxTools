/* =====================================================================
   RxLandscape — mode LANDSCAPE untuk game multiplayer (mabar)
   - start(root, judul): game dipindah ke lapisan layar penuh, kunci rotasi
     ke landscape (Android/Chrome lewat Fullscreen API), tombol Keluar + konfirmasi.
   - lock()/unlock()/watchHint(host): dipakai juga oleh UNO (game-uno.js).
   Bila rotasi tidak bisa dikunci (mis. iPhone), muncul petunjuk "Putar HP".
   Semua fitur game tetap jalan: game hanya dipindah posisinya, bukan diubah.
   ===================================================================== */
(function () {
  'use strict';
  if (window.RxLandscape) return;
  const CSS = `
.rx-land{position:fixed;left:0;top:0;right:0;bottom:0;z-index:99990;display:flex;flex-direction:column;font-family:inherit}
.rx-land-top{flex:0 0 auto;display:flex;align-items:center;gap:8px;padding:4px 12px;padding-top:calc(4px + env(safe-area-inset-top,0px));padding-left:calc(12px + env(safe-area-inset-left,0px));background:rgba(0,0,0,.55);color:#fff;font-weight:700;font-size:.85rem;min-height:36px}
.rx-land-top b{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rx-land-top button{border:0;border-radius:10px;padding:6px 12px;font:700 .78rem inherit;font-family:inherit;cursor:pointer;color:#fff;background:rgba(239,68,68,.9)}
.rx-land-body{flex:1;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;padding:6px calc(12px + env(safe-area-inset-right,0px)) calc(10px + env(safe-area-inset-bottom,0px)) calc(12px + env(safe-area-inset-left,0px))}
.rx-land-body>*{max-width:980px;margin-left:auto;margin-right:auto}
/* Ular Tangga: saat sedang bermain, bar merah luar disembunyikan (tombol Keluar sudah ada di dalam game) */
.rx-land.rx-land-nobar:has([data-a=exit]) .rx-land-top{display:none}
.rx-land.rx-land-nobar:has([data-a=exit]) .rx-land-body{padding-top:env(safe-area-inset-top,0px)}
@media (orientation:landscape){
  .rx-land-body .ch-board,.rx-land-body .pg-board{width:min(100%,max(200px,calc(100dvh - 120px)));margin-left:auto;margin-right:auto}
  .rx-land-body .tt-board{max-width:min(340px,max(200px,calc(100dvh - 130px)))}
}
.rx-land-hint{position:absolute;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;text-align:center;color:#fff;background:rgba(5,8,20,.92);font-family:inherit}
.rx-land-hint[hidden]{display:none}
.rx-land-hint .ph{font-size:3.4rem;animation:rxrot 2.2s ease-in-out infinite}
@keyframes rxrot{0%,25%{transform:rotate(0)}60%,100%{transform:rotate(-90deg)}}
.rx-land-hint b{font-size:1.1rem}.rx-land-hint p{margin:0;font-size:.86rem;color:#cbd5e1;max-width:300px;line-height:1.5}
.rx-land-hint button{border:0;border-radius:12px;padding:10px 18px;font:700 .85rem inherit;font-family:inherit;cursor:pointer;color:#fff;background:rgba(255,255,255,.16)}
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
  function fsLock(el) { return requestFs(el).then(() => lock()).catch(() => false); }

  /* petunjuk "putar HP" — tampil hanya saat portrait, bisa ditutup */
  function watchHint(host) {
    injectCss();
    const d = document.createElement('div'); d.className = 'rx-land-hint'; d.hidden = true;
    d.innerHTML = '<div class="ph">\u{1F4F1}</div><b>Putar HP ke mode landscape</b><p>Game mabar lebih lega dimainkan menyamping. Matikan kunci rotasi layar di HP jika layar tidak berputar.</p><button type="button">Tetap portrait</button>';
    host.appendChild(d);
    let dismissed = false;
    const upd = () => { d.hidden = dismissed || !isPortrait(); };
    d.querySelector('button').onclick = () => { dismissed = true; upd(); };
    const mq = matchMedia('(orientation: portrait)'), h = () => upd();
    if (mq.addEventListener) mq.addEventListener('change', h); else if (mq.addListener) mq.addListener(h);
    window.addEventListener('resize', h);
    setTimeout(upd, 700); // beri waktu kunci rotasi bekerja dulu
    return function () { if (mq.removeEventListener) mq.removeEventListener('change', h); else if (mq.removeListener) mq.removeListener(h); window.removeEventListener('resize', h); d.remove(); };
  }

  function bgOf(el) {
    for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (c && !/rgba?\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)|transparent/.test(c)) return c; }
    return '#ffffff';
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
      portal.innerHTML = '<div class="rx-land-top"><b></b><button type="button" data-x>\u2715 Keluar</button></div><div class="rx-land-body"></div>';
      if (/ular\s*tangga/i.test(title || '')) portal.classList.add('rx-land-nobar');
      portal.querySelector('b').textContent = title || 'Game';
      const body = portal.querySelector('.rx-land-body');
      document.body.appendChild(portal); body.appendChild(root);
      const prevOv = document.body.style.overflow; document.body.style.overflow = 'hidden';
      const offHint = watchHint(portal);
      let gone = false, tried = false, poll = 0;
      const t0 = Date.now();
      const tryFs = () => { if (tried || gone) return; tried = true; fsLock(portal); };
      portal.addEventListener('pointerdown', tryFs, { passive: true, once: true });
      tryFs();
      function exit(silent) {
        if (gone) return; gone = true; clearInterval(poll);
        offHint(); unlock(); leaveFs();
        try { if (ph.parentNode) { ph.parentNode.insertBefore(root, ph); ph.remove(); } else root.remove(); } catch (e) { /* */ }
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

  window.RxLandscape = { start, lock, unlock, fsLock, watchHint, isPortrait };
})();
