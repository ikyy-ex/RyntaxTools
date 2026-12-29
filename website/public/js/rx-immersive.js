/* RIXALYS - kunci geser/zoom halaman + sembunyikan bar status di browser.
   (Di aplikasi Android, bar status disembunyikan oleh MainActivity.) */
(function () {
  'use strict';
  /* 1. Halaman tidak boleh ter-zoom / bergeser ke samping oleh jari */
  document.addEventListener('touchmove', function (e) { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (t) { document.addEventListener(t, function (e) { e.preventDefault(); }, { passive: false }); });
  window.addEventListener('scroll', function () { if (window.scrollX) window.scrollTo(0, window.scrollY); }, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', function () {
      if (window.visualViewport.scale <= 1.01) return;
      var m = document.querySelector('meta[name=viewport]'); if (!m) return;
      var c = m.getAttribute('content'); m.setAttribute('content', c + ', minimum-scale=1');
      setTimeout(function () { m.setAttribute('content', c); }, 80);
    });
  }
  /* 2. Layar penuh (menyembunyikan jam & baterai) saat dibuka di browser Android */
  var native = window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform();
  var ok = false; try { ok = !localStorage.getItem('rt-nofs'); } catch (e) { ok = true; }
  if (!native && ok && /Android/i.test(navigator.userAgent) && 'ontouchstart' in window) {
    document.addEventListener('click', function (e) {
      if (document.fullscreenElement) return;
      var t = e.target; if (t && t.closest && t.closest('input,textarea,select,[contenteditable="true"]')) return;
      try { var p = document.documentElement.requestFullscreen({ navigationUI: 'hide' }); if (p && p.catch) p.catch(function () { }); } catch (_) { }
    }, true);
  }
})();
