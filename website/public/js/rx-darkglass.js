/* RIXALYS NOIR — js/rx-darkglass.js
   Tema Noir datar & ringan: tidak ada partikel. Hanya menghentikan kanvas
   langit (jika sempat jalan) agar tidak memakan CPU/GPU di latar. */
(function () {
  'use strict';
  if (window.__rxDarkGlass) return; window.__rxDarkGlass = true;
  function stop() { try { if (window.rtSky && window.rtSky.stop) window.rtSky.stop(); } catch (e) { /* abaikan */ } }
  stop(); window.addEventListener('load', function () { stop(); setTimeout(stop, 800); });
  var old = document.querySelector('.rx-dg-particles'); if (old) old.remove();
})();
