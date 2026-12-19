/* =====================================================================
   RYNTAX DARK GLASS — js/rx-darkglass.js
   Pelengkap css/rx-darkglass.css. Murni visual: menambah sedikit partikel
   cyan bercahaya di latar. Tidak membaca/mengubah data, auth, API, atau
   navigasi. Dimatikan otomatis pada mode hemat / hemat gerak.
   ===================================================================== */
(function () {
  'use strict';
  if (window.__rxDarkGlass) return; window.__rxDarkGlass = true;

  var root = document.documentElement;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function build() {
    if (document.querySelector('.rx-dg-particles')) return;
    var small = Math.min(innerWidth, innerHeight) < 600;
    var n = small ? 14 : 24;
    var box = document.createElement('div');
    box.className = 'rx-dg-particles';
    box.setAttribute('aria-hidden', 'true');
    var html = '';
    for (var i = 0; i < n; i++) {
      var s = (1.5 + Math.random() * 2.6).toFixed(1);          /* ukuran px */
      html += '<i style="--x:' + (Math.random() * 100).toFixed(1) + 'vw;--s:' + s + 'px;' +
              '--d:' + (16 + Math.random() * 20).toFixed(1) + 's;--dl:-' + (Math.random() * 30).toFixed(1) + 's;' +
              '--dx:' + ((Math.random() - 0.5) * 80).toFixed(0) + 'px;--o:' + (0.35 + Math.random() * 0.5).toFixed(2) + '"></i>';
    }
    box.innerHTML = html;
    (document.body || root).insertBefore(box, (document.body || root).firstChild);
  }

  function ready(fn) { if (document.body) fn(); else document.addEventListener('DOMContentLoaded', fn, { once: true }); }
  ready(function () {
    if (reduce) return;
    build();
  });
})();
