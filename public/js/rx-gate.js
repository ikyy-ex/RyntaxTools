/* =====================================================================
   RYNTAX GATE — js/rx-gate.js
   Setelah animasi pembuka, pengguna yang BELUM masuk melihat layar
   "Masuk dengan Google" (seperti video referensi): logo di tengah,
   tombol putih "Masuk dengan Google" di bawah, dan teks "Lewati".
   - Tombol memanggil RT.auth.googleSignIn() (Supabase OAuth Google;
     di APK dibuka di browser sistem lalu kembali lewat deep link).
   - "Lewati" menutup layar ini untuk sesi berjalan (mode tamu).
   Login email/sandi tetap tersedia lewat RT.authModal() dari menu Profil.
   Pengaman: bila layanan auth tidak siap (RYNTAX_AUTH_READY tidak pernah
   true), web tetap terbuka agar pengguna tidak terkunci.
   ===================================================================== */
(function () {
  'use strict';
  if (window.__rxGate) return; window.__rxGate = true;

  var SKIP_KEY = 'rx-gate-skip';
  var G_SVG = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';

  var css = document.createElement('style');
  css.textContent =
    '#rx-gate{position:fixed;inset:0;z-index:99000;display:flex;flex-direction:column;align-items:center;box-sizing:border-box;text-align:center;' +
    'font-family:Outfit,system-ui,sans-serif;color:#fff;padding:0 20px;background:radial-gradient(ellipse at 50% 18%,#161616 0%,#0A0A0A 60%,#000 100%);' +
    'opacity:0;visibility:hidden;transition:opacity .45s ease,visibility .45s}' +
    '#rx-gate.on{opacity:1;visibility:visible}' +
    '#rx-gate .gt-hero{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding-bottom:12vh}' +
    '#rx-gate .gt-hero img{width:min(26vw,104px);height:auto;display:block;pointer-events:none;-webkit-user-drag:none}' +
    '#rx-gate .gt-name{margin-top:14px;font-weight:800;font-size:1.5rem;letter-spacing:.06em}' +
    '#rx-gate .gt-name i{font-family:Georgia,"Times New Roman",serif;font-weight:400;letter-spacing:0;color:#d2d4d8;margin-left:.15em}' +
    '#rx-gate .gt-sub{margin-top:8px;font:600 .66rem "Space Grotesk",system-ui,sans-serif;letter-spacing:.24em;text-transform:uppercase;color:#8f9399}' +
    '#rx-gate .gt-actions{width:100%;max-width:420px;display:flex;flex-direction:column;align-items:center;gap:18px;padding-bottom:max(26px,calc(env(safe-area-inset-bottom) + 18px))}' +
    '#rx-gate .gt-google{width:100%;height:52px;border:0;border-radius:999px;background:#fff;color:#1f1f1f;display:flex;align-items:center;justify-content:center;gap:10px;' +
    'font:600 .92rem Outfit,system-ui,sans-serif;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .15s,opacity .2s}' +
    '#rx-gate .gt-google:active{transform:scale(.985)}' +
    '#rx-gate .gt-google svg{width:20px;height:20px;flex:none}' +
    '#rx-gate .gt-google[disabled]{cursor:default}' +
    '#rx-gate .gt-spin{width:18px;height:18px;flex:none;border-radius:50%;border:2.5px solid #c9ccd1;border-top-color:#1f1f1f;animation:rxgt .8s linear infinite;display:none}' +
    '#rx-gate.busy .gt-spin{display:block}#rx-gate.busy .gt-google svg{display:none}' +
    '@keyframes rxgt{to{transform:rotate(360deg)}}' +
    '#rx-gate .gt-skip{border:0;background:transparent;color:#fff;font:600 .9rem Outfit,system-ui,sans-serif;padding:8px 22px;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
    '#rx-gate .gt-skip:active{opacity:.6}';
  document.head.appendChild(css);

  var gate = document.createElement('div');
  gate.id = 'rx-gate'; gate.setAttribute('role', 'dialog'); gate.setAttribute('aria-label', 'Masuk');
  gate.innerHTML =
    '<div class="gt-hero"><img src="img/logo-mark.png?v=20261211-lg2" alt="" draggable="false">' +
    '<div class="gt-name">RYNTAX<i>Tools</i></div><div class="gt-sub">Explore • Create • Play</div></div>' +
    '<div class="gt-actions">' +
      '<button type="button" class="gt-google" id="rx-gate-google">' + G_SVG + '<span class="gt-spin" aria-hidden="true"></span><span class="gt-label">Masuk dengan Google</span></button>' +
      '<button type="button" class="gt-skip" id="rx-gate-skip">Lewati</button>' +
    '</div>';
  (document.body || document.documentElement).appendChild(gate);

  var btn = gate.querySelector('#rx-gate-google'), label = gate.querySelector('.gt-label'), skipBtn = gate.querySelector('#rx-gate-skip');
  var t0 = 0, busyTimer = 0;

  function show(on) { gate.classList.toggle('on', !!on); }
  function toast(m) { try { if (window.Util && Util.toast) Util.toast(m); } catch (e) { } }
  function skipped() { try { return sessionStorage.getItem(SKIP_KEY) === '1'; } catch (e) { return false; } }
  function logged() {
    var A = window.RT && RT.auth; if (!A) return false;
    try { return !!((A.me && A.me()) || A.session); } catch (e) { return false; }
  }
  /* Ada sesi tersimpan di perangkat? (token Supabase) -> pengguna kemungkinan besar sudah masuk */
  function hasStoredSession() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i) || '';
        if (/^sb-.+-auth-token$/.test(k) || k === 'rx-oauth-pkce') { var v = localStorage.getItem(k); if (v && v.length > 20) return true; }
      }
    } catch (e) { }
    return false;
  }
  function setBusy(on) {
    gate.classList.toggle('busy', !!on); btn.disabled = !!on;
    label.textContent = on ? 'Menunggu Google...' : 'Masuk dengan Google';
    clearTimeout(busyTimer);
    /* Pengguna kembali dari browser tanpa menyelesaikan login: tombol aktif lagi */
    if (on) busyTimer = setTimeout(function () { if (!logged() && !window.__rxOauthBusy) setBusy(false); }, 90000);
  }

  btn.addEventListener('click', function () {
    if (btn.disabled) return;
    var A = window.RT && RT.auth;
    if (!A || typeof A.googleSignIn !== 'function') {            /* layanan auth belum siap: pakai form lama */
      if (window.RT && typeof RT.authModal === 'function') RT.authModal('login'); else toast('Layanan masuk belum siap, coba lagi sebentar.');
      return;
    }
    setBusy(true);
    Promise.resolve().then(function () { return A.googleSignIn(); }).catch(function (e) {
      setBusy(false); toast((e && e.message) || 'Gagal membuka login Google.');
    });
  });
  skipBtn.addEventListener('click', function () {
    try { sessionStorage.setItem(SKIP_KEY, '1'); } catch (e) { }
    document.body.classList.remove('rx-gated'); show(false); setBusy(false);
  });

  /* Kembali dari browser (APK) tanpa memilih akun: batalkan status "Menunggu" setelah jeda singkat */
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible' || !gate.classList.contains('busy')) return;
    setTimeout(function () { if (!logged() && !window.__rxOauthBusy) setBusy(false); }, 4000);
  });
  addEventListener('rx:oauth-done', function (e) {
    if (!(e && e.detail && e.detail.ok)) setBusy(false);
  });

  /* Izin APK diminta setelah masuk, saat Beranda sudah tampil */
  var wasGated = false, asked = false, homeAt = 0;
  function afterLogin() {
    if (wasGated) {                                             /* baru saja masuk: langsung ke Beranda */
      wasGated = false;
      try { if (location.hash) history.replaceState(history.state, '', location.pathname + location.search); } catch (e) { }
      try { if (typeof window.showPage === 'function') window.showPage('home'); } catch (e) { }
    }
    if (asked || !window.RxNotif || !RxNotif.island || !RxNotif.island.available()) return;
    var home = document.getElementById('home-page');
    if (!home || !home.classList.contains('active') || document.querySelector('.rt-modal-backdrop')) { homeAt = 0; return; }
    if (!homeAt) { homeAt = Date.now(); return; }
    if (Date.now() - homeAt < 900) return;                      /* beri waktu Beranda tampil dulu */
    asked = true;
    RxNotif.island.ask().catch(function () { /* APK lama */ });
  }
  function sync() {
    if (document.getElementById('rt-loader')) return;           /* tunggu animasi pembuka selesai */
    if (!t0) t0 = Date.now();
    if (!window.RYNTAX_AUTH_READY) {                            /* sesi belum diketahui */
      /* Sudah ada sesi tersimpan: jangan tampilkan layar masuk selagi sesi dipulihkan.
         Pengguna baru (tanpa sesi) tetap langsung melihat layar masuk. */
      show(!hasStoredSession() && !skipped() && Date.now() - t0 < 7000); document.body.classList.remove('rx-gated'); return;
    }
    if (logged()) { document.body.classList.remove('rx-gated'); show(false); setBusy(false); afterLogin(); return; }
    if (skipped()) { document.body.classList.remove('rx-gated'); show(false); return; }
    wasGated = true;
    document.body.classList.add('rx-gated'); show(true);
  }
  addEventListener('rt:supabase-auth', function (e) {
    if (e && e.detail && e.detail.type === 'logout') { try { sessionStorage.removeItem(SKIP_KEY); } catch (er) { } }
    setTimeout(sync, 60);
  });
  addEventListener('rt-loaded', function () { setTimeout(sync, 700); });
  setInterval(sync, 400);
  sync();
})();
