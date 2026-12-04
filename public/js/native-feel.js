/* =====================================================================
   NATIVE FEEL — bilah loading di atas layar + tombol kembali yang aman
   1) #rt-loadbar : garis loading (warna aksen, seperti garis merah di atas)
      jalan saat pindah halaman / buka tool / permintaan jaringan hasil aksi pengguna.
   2) window.__rtBack : dipanggil APK saat tombol kembali ditekan.
      - tutup dialog yang terbuka
      - di tool/halaman lain -> kembali ke halaman sebelumnya
      - di Beranda -> "Tekan sekali lagi untuk keluar" (2 detik), baru keluar
   ===================================================================== */
(function () {
  'use strict';
  if (window.__rtNativeFeel) return; window.__rtNativeFeel = true;
  const D = document;

  /* ---------- 1. BILAH LOADING ---------- */
  const st = D.createElement('style');
  st.textContent = '#rt-loadbar{position:fixed;top:0;left:0;right:0;height:3px;z-index:2147483000;pointer-events:none;opacity:0;transform-origin:0 50%;transform:scaleX(0);background:linear-gradient(90deg,var(--accent,#e6324b),var(--accent-2,#ff5c72));box-shadow:0 0 10px var(--accent,#e6324b),0 0 4px var(--accent-2,#ff5c72);transition:transform .25s ease,opacity .25s ease}' +
    '#rt-loadbar.on{opacity:1}';
  D.head.appendChild(st);
  const el = D.createElement('div'); el.id = 'rt-loadbar'; el.setAttribute('aria-hidden', 'true');
  (D.body || D.documentElement).appendChild(el);

  let val = 0, timer = 0, hideT = 0, busy = 0, guard = 0;
  const set = v => { val = v; el.style.transform = 'scaleX(' + v + ')'; };
  function start() {
    clearTimeout(hideT); clearInterval(timer); clearTimeout(guard);
    el.style.transition = 'none'; set(0); void el.offsetWidth; el.style.transition = '';
    el.classList.add('on'); set(.12);
    /* merayap pelan mendekati 90% selama masih menunggu */
    timer = setInterval(() => { set(val + (0.92 - val) * (0.06 + Math.random() * 0.1)); }, 220);
    guard = setTimeout(done, 15000);        /* pengaman: jangan menggantung selamanya */
  }
  function done() {
    clearInterval(timer); clearTimeout(guard); busy = 0;
    if (!el.classList.contains('on')) return;
    set(1); hideT = setTimeout(() => { el.classList.remove('on'); setTimeout(() => { el.style.transition = 'none'; set(0); void el.offsetWidth; el.style.transition = ''; }, 280); }, 220);
  }
  const begin = () => { if (busy++ === 0) start(); };
  const end = () => { if (busy > 0 && --busy === 0) done(); };
  window.RtLoadBar = { start: begin, done: end, flash(ms) { begin(); setTimeout(end, ms || 450); } };

  /* permintaan jaringan: hanya yang dipicu aksi pengguna (bukan polling latar) dan yang lebih lama dari 150 ms */
  let lastInput = 0;
  ['pointerdown', 'touchstart', 'keydown', 'click'].forEach(t => addEventListener(t, () => { lastInput = Date.now(); }, { passive: true, capture: true }));
  if (typeof window.fetch === 'function') {
    const of = window.fetch.bind(window);
    window.fetch = function () {
      const byUser = Date.now() - lastInput < 1500;
      if (!byUser) return of.apply(null, arguments);
      let shown = false; const t = setTimeout(() => { shown = true; begin(); }, 150);
      const fin = () => { clearTimeout(t); if (shown) end(); };
      let p; try { p = of.apply(null, arguments); } catch (e) { fin(); throw e; }
      p.then(fin, fin); return p;
    };
  }

  /* pindah halaman / buka tool */
  function hookShowPage() {
    if (typeof window.showPage !== 'function' || window.showPage.__rtWrapped) return !!(window.showPage && window.showPage.__rtWrapped);
    const o = window.showPage;
    const w = function (id) { const r = o.apply(this, arguments); try { window.RtLoadBar.flash(id === 'tool-detail' ? 700 : 450); } catch (e) { } return r; };
    w.__rtWrapped = true; window.showPage = w; return true;
  }
  if (!hookShowPage()) { addEventListener('DOMContentLoaded', hookShowPage); addEventListener('rt-loaded', hookShowPage); addEventListener('load', hookShowPage); }

  /* ---------- 2. TOMBOL KEMBALI (dipanggil APK) ---------- */
  let lastBack = 0;
  const visible = n => !!(n && (n.offsetWidth || n.offsetHeight || n.getClientRects().length) && getComputedStyle(n).visibility !== 'hidden');
  const toast = m => { try { (window.Util && Util.toast) ? Util.toast(m) : null; } catch (e) { } };
  const OVERLAYS = '[role="dialog"], [aria-modal="true"], .modal.open, .modal.active, .modal-bg.open, .modal-overlay.open, .rm-np.open, .rm-sheet.open';

  window.__rtBack = function () {
    try {
      /* a. dialog/lembar yang sedang terbuka -> tutup dulu */
      const ov = Array.from(D.querySelectorAll(OVERLAYS)).filter(visible).pop();
      if (ov) {
        const x = ov.querySelector('[data-close-modal],[data-close],.modal-close,.close,[aria-label="Tutup"],[aria-label="Close"]');
        if (x) x.click(); else D.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        return 'handled';
      }
      /* b. halaman selain Beranda */
      const act = D.querySelector('.page.active'), id = act ? act.id : 'home-page';
      if (id === 'tool-detail-page') {
        const b = D.querySelector('#tool-detail-page > .back-btn');
        if (b) { b.click(); return 'handled'; }
      }
      if (id !== 'home-page' && typeof window.showPage === 'function') { window.showPage('home'); return 'handled'; }
      /* c. Beranda: harus ditekan dua kali untuk keluar */
      const now = Date.now();
      if (now - lastBack < 2000) return 'exit';
      lastBack = now; toast('Tekan sekali lagi untuk keluar'); return 'handled';
    } catch (e) { return 'none'; }
  };
})();
