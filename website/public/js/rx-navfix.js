/* =====================================================================
   RYNTAX — PERBAIKAN BERANDA & HEADER (js/rx-navfix.js)  — dimuat paling akhir
   - Menyembunyikan judul katalog di Beranda ("Semua alat, satu tempat",
     kalimat pendampingnya, dan tautan "Lihat semua N fitur").
   - Membuat logo & nama merek di header sama dengan desain: logo putih polos
     + "RYNTAX Tools" + "Explore • Create • Play".
   Hanya mengubah tampilan; tidak menyentuh tool, game, auth, database, API.
   ===================================================================== */
(function () {
  'use strict';
  if (window.__rxNavfix) return; window.__rxNavfix = true;

  var RE_HEAD = /^\s*semua alat,?\s*satu tempat\s*$/i;
  var RE_SUB = /^\s*pilih fitur yang kamu butuhkan/i;
  var RE_ALL = /^\s*lihat semua\s*\d*\s*fitur/i;
  var LOGO = 'img/logo-mark.png?v=20261211-lg2';

  function own(el) {   /* teks milik elemen itu sendiri (tanpa anak elemen yang panjang) */
    return (el.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function hideBlock(el, home) {
    /* naik ke pembungkus terkecil yang isinya hanya blok judul itu, lalu sembunyikan */
    var top = el;
    while (top.parentElement && top.parentElement !== home && own(top.parentElement).length < 140) top = top.parentElement;
    top.classList.add('rx-navfix-hide');
  }
  function cleanHome() {
    var home = document.getElementById('home-page'); if (!home) return;
    var els = home.querySelectorAll('h1,h2,h3,h4,p,div,span,a,button,small');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.classList.contains('rx-navfix-hide') || el.closest('.rx-navfix-hide')) continue;
      if (el.closest('.rx-hero, .rx-quick, #rxs-card, .rxs, .rx-promo, .rx-card, .rx-aside, .rx-feat')) continue;
      var t = own(el); if (!t || t.length > 90) continue;
      if (RE_HEAD.test(t) || RE_SUB.test(t) || RE_ALL.test(t)) hideBlock(el, home);
    }
  }
  function fixBrand() {
    var top = document.querySelector('header.rx-top'); if (!top) return;
    var brand = top.querySelector('.rx-brand');
    if (!brand) {   /* header versi lain: cari elemen yang memuat teks "Ryntax Tools" */
      var c = top.querySelectorAll('button,a,div,span');
      for (var i = 0; i < c.length; i++) { if (/^ryntax\s*tools$/i.test(own(c[i])) && c[i].querySelector('img,svg') == null) { brand = c[i].parentElement; break; } }
    }
    if (!brand || brand.getAttribute('data-nfx') === '1') return;
    var h = brand.innerHTML;
    var ok = brand.querySelector('b') && brand.querySelector('small') && brand.querySelector('img.rx-logo');
    if (!ok) {
      brand.innerHTML = '<img class="rx-logo" src="' + LOGO + '" alt="" draggable="false" decoding="async">' +
        '<span><b>RYNTAX Tools</b><small>Explore \u2022 Create \u2022 Play</small></span>';
    }
    brand.setAttribute('data-nfx', '1');
  }
  function run() { try { cleanHome(); fixBrand(); } catch (e) { /* abaikan */ } }

  var t = 0;
  function sched() { clearTimeout(t); t = setTimeout(run, 60); }
  function start() {
    run();
    new MutationObserver(sched).observe(document.body, { childList: true, subtree: true });
    addEventListener('hashchange', sched);
    setInterval(run, 1500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
