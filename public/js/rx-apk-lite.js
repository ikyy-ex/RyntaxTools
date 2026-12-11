/* Mode ringan khusus APK: mematikan efek latar yang digambar terus-menerus dan blur kaca pada kartu,
   supaya gulir dan ketukan di HP tidak berat. Di browser biasa tidak berpengaruh.
   Untuk membatalkan: hapus baris <script src="js/rx-apk-lite.js..."> di index.html. */
(function () {
  'use strict';
  var C = window.Capacitor;
  if (!(C && C.isNativePlatform && C.isNativePlatform())) return;
  var root = document.documentElement;
  root.classList.add('rx-apk');

  var st = document.createElement('style');
  st.textContent =
    'html.rx-apk::before,html.rx-apk::after{animation:none!important;will-change:auto!important}' +
    'html.rx-apk #rt-sky,html.rx-apk .rx-lg-orbs{display:none!important}' +
    /* header, bar bawah, dan pemutar mini tetap berefek kaca; blur hanya dimatikan pada kartu beranda & notifikasi */
    'html.rx-apk .rxs-toasts *,html.rx-apk #home-page *{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}' +
    'html.rx-apk.dark .rxs-toast{background:#181c1f!important}' +
    'html.rx-apk .rx-pc::after,html.rx-apk .rx-sb-prem::after,html.rx-apk .rx-coins::after,html.rx-apk .rx-pc .deco{animation:none!important}';
  document.head.appendChild(st);

  /* kanvas bintang tetap menggambar walau disembunyikan, jadi hentikan juga */
  var tries = 0, iv = setInterval(function () {
    if (window.rtSky) { window.rtSky.stop(); clearInterval(iv); } else if (++tries > 60) clearInterval(iv);
  }, 500);
})();
