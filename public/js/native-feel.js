/* =====================================================================
   NATIVE FEEL — bilah loading di atas layar + tombol kembali yang aman
   1) Indikator loading: garis merah dihapus, diganti skeleton (lihat style.css).
   2) window.__rtBack : dipanggil APK saat tombol kembali ditekan.
      - tutup dialog yang terbuka
      - di tool/halaman lain -> kembali ke halaman sebelumnya
      - di Beranda -> "Tekan sekali lagi untuk keluar" (2 detik), baru keluar
   ===================================================================== */
(function () {
  'use strict';
  if (window.__rtNativeFeel) return; window.__rtNativeFeel = true;
  const D = document;

  /* ---------- 1. INDIKATOR LOADING ----------
     Garis merah di atas layar sudah dihapus. Loading kini memakai skeleton
     (lihat .sk / .fx-skel / .ai-skel di style.css). API RtLoadBar dibiarkan
     sebagai no-op supaya kode lain yang memanggilnya tidak error. */
  const noop = function () { };
  window.RtLoadBar = { start: noop, done: noop, flash: noop };
  const old = D.getElementById('rt-loadbar'); if (old) old.remove();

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
