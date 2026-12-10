/* =====================================================================
   RYNTAX LIQUID GLASS — js/rx-liquid.js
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
    /* ---------- 1. Orbs latar + parallax ---------- */
    var orbs = document.createElement('div');
    orbs.className = 'rx-lg-orbs'; orbs.setAttribute('aria-hidden', 'true');
    orbs.innerHTML = '<i></i><i></i><i></i>';
    document.body.insertBefore(orbs, document.body.firstChild);
    var layers = orbs.children;
    var moon = document.querySelector('.rx-moon');   /* latar bulan: bergeser sangat halus */
    if (!moon) { moon = document.createElement('div'); moon.className = 'rx-moon'; moon.setAttribute('aria-hidden', 'true'); document.body.insertBefore(moon, document.body.firstChild); }
    var depth = [0.018, 0.034, 0.05];           /* lapisan jauh bergerak lebih sedikit */

    var px = 0, py = 0, tx = 0, ty = 0, sy = 0, queued = false;
    function applyParallax() {
      queued = false;
      if (isLite()) return;
      moon.style.setProperty('--mpx', (-(px + tx) * 9).toFixed(1) + 'px');
      moon.style.setProperty('--mpy', (-(py + ty) * 9 - Math.min(sy * 0.02, 18)).toFixed(1) + 'px');
      for (var i = 0; i < layers.length; i++) {
        var d = depth[i];
        /* translate pada properti individual agar tidak bentrok dengan animasi melayang */
        layers[i].style.translate = ((px + tx) * d * 100).toFixed(1) + 'px ' + (((py + ty) * d * 100) - sy * d * 0.6).toFixed(1) + 'px';
      }
    }
    function queue() { if (!queued) { queued = true; requestAnimationFrame(applyParallax); } }

    if (!reduce) {
      window.addEventListener('scroll', function () { sy = window.scrollY || 0; queue(); }, { passive: true });
      if (finePointer) {
        window.addEventListener('pointermove', function (e) {
          px = (e.clientX / innerWidth - 0.5) * 2; py = (e.clientY / innerHeight - 0.5) * 2; queue();
        }, { passive: true });
      }
      /* kemiringan HP (Android / WebView tanpa izin khusus) */
      if ('DeviceOrientationEvent' in window && typeof DeviceOrientationEvent.requestPermission !== 'function') {
        window.addEventListener('deviceorientation', function (e) {
          if (e.gamma == null) return;
          tx = Math.max(-1, Math.min(1, e.gamma / 35)); ty = Math.max(-1, Math.min(1, (e.beta - 45) / 35)); queue();
        }, { passive: true });
      }
    }

    /* ---------- 2. Bar atas menebal saat scroll ---------- */
    var scrolled = false;
    window.addEventListener('scroll', function () {
      var s = (window.scrollY || 0) > 8;
      if (s !== scrolled) { scrolled = s; root.classList.toggle('lg-scrolled', s); }
    }, { passive: true });

    /* ---------- 3. Sorot cahaya mengikuti jari / kursor ---------- */
    var cur = null, raf = 0, last = null;
    function place(el, e) {
      var r = el.getBoundingClientRect();
      el.style.setProperty('--lx', (e.clientX - r.left).toFixed(0) + 'px');
      el.style.setProperty('--ly', (e.clientY - r.top).toFixed(0) + 'px');
    }
    function light(e) {
      if (isLite()) return;
      var el = e.target && e.target.closest ? e.target.closest(GLASS) : null;
      if (el !== cur) {
        if (cur) cur.style.setProperty('--lo', '0');
        cur = el;
      }
      if (!cur) return;
      place(cur, e); cur.style.setProperty('--lo', '1');
    }
    function throttled(e) { last = e; if (raf) return; raf = requestAnimationFrame(function () { raf = 0; light(last); }); }
    function off() { if (cur) { cur.style.setProperty('--lo', '0'); cur = null; } }

    document.addEventListener('pointerdown', light, { passive: true });
    document.addEventListener('pointerup', function () { setTimeout(off, 160); }, { passive: true });
    document.addEventListener('pointercancel', off, { passive: true });
    if (finePointer) {
      document.addEventListener('pointermove', throttled, { passive: true });
      document.addEventListener('pointerleave', off, { passive: true });
    }

    /* ---------- 4. Tilt 3D halus (kursor halus saja) ---------- */
    if (finePointer && !reduce) {
      var tcur = null;
      document.addEventListener('pointermove', function (e) {
        if (isLite()) return;
        var el = e.target && e.target.closest ? e.target.closest(TILT) : null;
        if (el !== tcur) { rest(tcur); tcur = el; }
        if (!el) return;
        var r = el.getBoundingClientRect();
        var nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5;
        el.classList.add('lg-tilt'); el.classList.remove('lg-rest');
        el.style.setProperty('--ry', (nx * 5).toFixed(2) + 'deg');   /* maks ±2.5° */
        el.style.setProperty('--rx', (-ny * 5).toFixed(2) + 'deg');
      }, { passive: true });
      document.addEventListener('pointerleave', function () { rest(tcur); tcur = null; }, { passive: true });
      function rest(el) {
        if (!el) return;
        el.classList.add('lg-rest');
        el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg');
      }
    }
  });
})();
