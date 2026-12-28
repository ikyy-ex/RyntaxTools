/* =====================================================================
   RIXALYS LIQUID GLASS — js/rx-liquid.js
   Pelengkap css/rx-liquid.css. Murni efek visual:
     • lapisan cahaya latar (orbs) dengan parallax scroll / kursor / kemiringan HP
     • sorot cahaya lembut yang mengikuti jari atau kursor di permukaan kaca
     • tilt 3D sangat halus pada kartu besar (hanya kursor halus)
     • bar atas menebal sedikit saat halaman di-scroll
   Tidak membaca/mengubah data, auth, API, maupun logika navigasi.
   Semua pendengar bersifat pasif dan di-throttle dengan requestAnimationFrame.
   ===================================================================== */
(function () {
  'use strict';
  if (window.__rxLiquid) return; window.__rxLiquid = true;

  var root = document.documentElement;
  root.classList.add('rx-lg');

  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches;
  var isLite = function () { return root.classList.contains('rt-lite'); };

  /* permukaan yang mendapat sorot cahaya */
  var GLASS = '.tool-card,.game-card,.tool-panel,.rt-card,.neo-card,.news-card,.profile-card,.info-card,' +
              '.chat-list-item,.menu-list,.hero,.rx-card,.rx-q,.rx-f,.rx-tile,.rx-pc,.rx-sb-prem';
  var TILT = '.hero,.profile-card';

  function ready(fn) { if (document.body) fn(); else document.addEventListener('DOMContentLoaded', fn, { once: true }); }

  ready(function () {
    /* Orbs, parallax, sorot kursor & tilt 3D dimatikan (tema Noir: datar & ringan) */

    /* ---------- 2. Bar atas menebal saat scroll ---------- */
    var scrolled = false;
    window.addEventListener('scroll', function () {
      var s = (window.scrollY || 0) > 8;
      if (s !== scrolled) { scrolled = s; root.classList.toggle('lg-scrolled', s); }
    }, { passive: true });

  });
})();
