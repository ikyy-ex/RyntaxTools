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

  /* ---------- 1b. UNDUH FILE DI APK ----------
     WebView Android tidak bisa mengunduh <a download> berisi blob:/data:, jadi tombol "Unduh"
     di banyak tool diam-diam tidak berbuat apa-apa. Di APK, semua klik pada <a download>
     dialihkan ke plugin native WaSticker.saveFile (simpan ke folder Download).
     Tautan https biasa dicoba disimpan juga; bila server menolak (CORS), dibuka di browser sistem. */
  const nat = () => {
    const C = window.Capacitor; if (!C) return false;
    const n = C.isNativePlatform ? C.isNativePlatform() : (C.getPlatform && C.getPlatform() !== 'web');
    return !!n && (!C.isPluginAvailable || C.isPluginAvailable('WaSticker'));
  };
  const plug = () => {
    const C = window.Capacitor;
    return (C.Plugins && C.Plugins.WaSticker) || (plug._p || (plug._p = C.registerPlugin('WaSticker')));
  };
  const b64 = async blob => {
    const u8 = new Uint8Array(await blob.arrayBuffer()); let s = '';
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const toastMsg = m => { try { (window.Util && Util.toast) ? Util.toast(m) : console.log(m); } catch (e) { } };
  const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'video/mp4': 'mp4', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'application/pdf': 'pdf', 'text/plain': 'txt', 'application/json': 'json', 'application/zip': 'zip' };
  const takeable = a => !window.RxSave && a && a.hasAttribute && a.hasAttribute('download') && !a.hasAttribute('data-rt-web') && /^(blob:|data:|https?:)/i.test(a.href || '') && nat();
  async function saveAnchor(a) {
    const href = a.href; let name = a.getAttribute('download') || '';
    try {
      const resp = await fetch(href); if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const blob = await resp.blob();
      if (!name) name = (href.split('?')[0].split('/').pop() || 'file') ;
      if (!/\.[A-Za-z0-9]{2,5}$/.test(name)) name += '.' + (EXT[blob.type] || 'bin');
      const r = await plug().saveFile({ name, mime: blob.type || 'application/octet-stream', data: await b64(blob) });
      toastMsg('Tersimpan di ' + ((r && r.where) || 'folder Download') + ': ' + name);
    } catch (e) {
      if (/^https?:/i.test(href)) { toastMsg('Membuka di browser untuk mengunduh…'); window.open(href, '_blank'); }
      else toastMsg('Gagal menyimpan file: ' + ((e && (e.message || e.errorMessage)) || e));
    }
  }
  const origClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (takeable(this)) { saveAnchor(this); return; }
    return origClick.apply(this, arguments);
  };
  addEventListener('click', function (e) {
    const a = e.target && e.target.closest && e.target.closest('a[download]');
    if (a && takeable(a)) { e.preventDefault(); e.stopPropagation(); saveAnchor(a); }
  }, true);

  /* ---------- 2. TOMBOL KEMBALI (dipanggil APK) ---------- */
  let lastBack = 0;
  const visible = n => !!(n && (n.offsetWidth || n.offsetHeight || n.getClientRects().length) && getComputedStyle(n).visibility !== 'hidden');
  const toast = m => { try { (window.Util && Util.toast) ? Util.toast(m) : null; } catch (e) { } };
  const OVERLAYS = '[role="dialog"], [aria-modal="true"], .modal.open, .modal.active, .modal-bg.open, .modal-overlay.open, .rm-np.open, .rm-sheet.open';

  window.__rtBack = function () {
    try {
      /* 0. Form Masuk/Daftar: langkah mundur di dalam form; di layar Masuk (wajib login) form TIDAK ditutup
            dan halaman tools tidak boleh terlihat — cukup "Tekan sekali lagi untuk keluar".
            (Layar gerbang "Masuk dengan Google" juga memakai kelas rx-gated; tombol "Lewati" melepasnya.) */
      if (D.querySelector('.rx-auth') && typeof window.__rxAuthBack === 'function' && window.__rxAuthBack() === 'handled') return 'handled';
      if (D.body.classList.contains('rx-gated')) {
        const t = Date.now();
        if (t - lastBack < 2000) return 'exit';
        lastBack = t; toast('Tekan sekali lagi untuk keluar'); return 'handled';
      }
      /* a. dialog/lembar yang sedang terbuka -> tutup dulu */
      if (window.rxAiBack && window.rxAiBack()) return 'handled';
      const sheet = D.querySelector('.rm-sheet.open');
      if (sheet) { (sheet.querySelector('[data-x],[data-m="x"]') || sheet).click(); return 'handled'; }
      const ov = Array.from(D.querySelectorAll(OVERLAYS)).filter(visible).pop();
      if (ov) {
        if (ov.id === 'rx-set') { history.back(); return 'handled'; }   /* mundur satu halaman pengaturan */
        const x = ov.querySelector('[data-close-modal],[data-close],.modal-close,.close,[aria-label="Tutup"],[aria-label="Close"]');
        if (x) x.click(); else D.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        return 'handled';
      }
      if (window.RxHub && window.RxHub.back()) return 'handled';   /* Game, Together, Global Chat, Toko */
      /* b. halaman selain Beranda */
      const act = D.querySelector('.page.active'), id = act ? act.id : 'home-page';
      if (D.body.classList.contains('rx-music-view')) { if (window.rxMusicBack && window.rxMusicBack()) return 'handled'; }
      else if (id === 'tool-detail-page') {
        const b = D.querySelector('#tool-detail-page > .back-btn');
        if (b) { b.click(); return 'handled'; }
      }
      if (id !== 'home-page' && !D.body.classList.contains('rx-music-view') && typeof window.showPage === 'function') { window.showPage('home'); return 'handled'; }
      /* c. Beranda: harus ditekan dua kali untuk keluar */
      const now = Date.now();
      if (now - lastBack < 2000) return 'exit';
      lastBack = now; toast('Tekan sekali lagi untuk keluar'); return 'handled';
    } catch (e) { return 'none'; }
  };
})();
