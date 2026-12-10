/* =====================================================================
   RYNTAX GATE — js/rx-gate.js
   Setelah animasi pembuka, pengguna yang BELUM masuk langsung diarahkan
   ke form Masuk/Daftar (seperti layar "Welcome back" di video referensi).
   Form tidak bisa ditutup; Beranda baru terbuka setelah berhasil masuk.
   Hanya memanggil RT.authModal('login') bawaan: logika Supabase Auth,
   OTP, database, Coins, Rewards, dan API tidak diubah.
   Pengaman: bila layanan auth tidak siap (RYNTAX_AUTH_READY tidak pernah
   true), web tetap terbuka agar pengguna tidak terkunci tanpa jalan masuk.
   ===================================================================== */
(function () {
  'use strict';
  if (window.__rxGate) return; window.__rxGate = true;

  var css = document.createElement('style');
  css.textContent =
    '#rx-gate{position:fixed;inset:0;z-index:99000;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;' +
    'padding:max(7vh,34px) 20px 0;box-sizing:border-box;text-align:center;font-family:Outfit,system-ui,sans-serif;color:#fff;' +
    'background:radial-gradient(ellipse at 50% 18%,#161616 0%,#0A0A0A 60%,#000 100%);opacity:0;visibility:hidden;transition:opacity .45s ease,visibility .45s}' +
    '#rx-gate.on{opacity:1;visibility:visible}' +
    '#rx-gate::before{content:"";position:absolute;inset:0;pointer-events:none;background-image:linear-gradient(rgba(255,255,255,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.045) 1px,transparent 1px);background-size:38px 38px;-webkit-mask-image:radial-gradient(ellipse at 50% 20%,#000 0%,transparent 70%);mask-image:radial-gradient(ellipse at 50% 20%,#000 0%,transparent 70%)}' +
    '#rx-gate img{position:relative;width:min(24vw,92px);height:auto;display:block;pointer-events:none;-webkit-user-drag:none}' +
    '#rx-gate .gt-name{position:relative;margin-top:10px;font-weight:800;font-size:1.35rem;letter-spacing:.06em}' +
    '#rx-gate .gt-name i{font-family:Georgia,"Times New Roman",serif;font-weight:400;letter-spacing:0;color:#d2d4d8;margin-left:.15em}' +
    '#rx-gate .gt-sub{position:relative;margin-top:6px;font:600 .66rem "Space Grotesk",system-ui,sans-serif;letter-spacing:.24em;text-transform:uppercase;color:#8f9399}' +
    /* form masuk selalu di atas lapisan gerbang dan tidak boleh ditutup selama belum login */
    'body.rx-gated .rt-modal-backdrop{z-index:99500!important}' +
    'body.rx-gated .rt-modal-backdrop:has(.rt-supa-auth){z-index:100100!important}' +
    'body.rx-gated .rt-supa-auth .rt-supa-close,body.rx-gated #rt-supa-close{display:none!important}';
  document.head.appendChild(css);

  var gate = document.createElement('div');
  gate.id = 'rx-gate'; gate.setAttribute('aria-hidden', 'true');
  gate.innerHTML = '<img src="img/logo-mark.png?v=20261205-lg1" alt="" draggable="false">' +
    '<div class="gt-name">RYNTAX<i>Tools</i></div><div class="gt-sub">Explore • Create • Play</div>';
  (document.body || document.documentElement).appendChild(gate);

  var t0 = 0;
  function show(on) { gate.classList.toggle('on', !!on); }
  function logged() {
    var A = window.RT && RT.auth; if (!A) return false;
    try { return !!((A.me && A.me()) || A.session); } catch (e) { return false; }
  }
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
    if (!window.RYNTAX_AUTH_READY) {                            /* sesi belum diketahui: tutup sementara */
      show(Date.now() - t0 < 7000); document.body.classList.remove('rx-gated'); return;
    }
    if (logged()) { document.body.classList.remove('rx-gated'); show(false); afterLogin(); return; }
    wasGated = true;
    document.body.classList.add('rx-gated'); show(true);
    /* Satu entri riwayat penjaga: tombol kembali pertama di layar Masuk tidak membawa pengguna ke halaman lain */
    if (!window.__rxGuard) { window.__rxGuard = true; try { history.pushState({ rxGate: 1 }, ''); } catch (e) { } }
    if (!document.querySelector('.rt-modal-backdrop') && window.RT && typeof RT.authModal === 'function') {
      try { RT.authModal('login'); } catch (e) { /* dicoba lagi pada siklus berikutnya */ }
    }
  }
  addEventListener('rt:supabase-auth', function () { setTimeout(sync, 60); });
  addEventListener('rt-loaded', function () { setTimeout(sync, 700); });
  setInterval(sync, 400);
  sync();
})();
