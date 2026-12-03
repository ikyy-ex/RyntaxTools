/* Animasi ikon "tergambar" saat tampil di layar, diputar ulang tiap halaman dibuka. */
(function () {
  'use strict';
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var css = document.createElement('style');
  css.textContent =
    '.rta-draw :is(path,rect,circle,ellipse,line,polyline,polygon){stroke-dasharray:1 1;animation:rta-draw .9s ease both}' +
    '@keyframes rta-draw{from{stroke-dashoffset:1;opacity:0}8%{opacity:1}to{stroke-dashoffset:0}}' +
    '.rta-wipe{animation:rta-wipe .8s ease backwards}' +
    '@keyframes rta-wipe{from{clip-path:inset(0 100% 100% 0);opacity:0}to{clip-path:inset(0 0 0 0)}}';
  document.head.appendChild(css);

  var io = new IntersectionObserver(function (list) {
    list.forEach(function (e) {
      var el = e.target, cls = el.tagName.toLowerCase() === 'svg' ? 'rta-draw' : 'rta-wipe';
      if (e.isIntersecting) el.classList.add(cls); else el.classList.remove(cls);
    });
  });
  var seen = new WeakSet();
  function scan() {
    document.querySelectorAll('svg, i.fas, i.far, i.fab, i.fa-solid').forEach(function (el) {
      if (seen.has(el) || el.closest('#rt-loader, .bg-decor') || el.classList.contains('bg-decor')) return;
      seen.add(el);
      if (el.tagName.toLowerCase() === 'svg') {
        // hanya ikon garis (viewBox kecil, tanpa isian); grafik dan papan game dibiarkan
        var box = el.viewBox && el.viewBox.baseVal;
        if (!box || box.width > 32 || getComputedStyle(el).fill !== 'none') return;
        el.querySelectorAll('path,rect,circle,ellipse,line,polyline,polygon').forEach(function (s) { s.setAttribute('pathLength', '1'); });
      }
      io.observe(el);
    });
  }
  var queued = false;
  new MutationObserver(function () {
    if (queued) return; queued = true;
    requestAnimationFrame(function () { queued = false; scan(); });
  }).observe(document.body, { childList: true, subtree: true });
  // mulai setelah layar loading hilang agar animasinya terlihat
  addEventListener('load', function () { setTimeout(scan, 700); });
})();
