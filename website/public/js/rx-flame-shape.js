/* RIXALYS FLAME PRO v2: api kartu Streak di beranda, mengikuti video referensi.
   Bentuk: tetesan api 4 lapis (luar, tengah, terang, inti) + 2 cincin orbit emas + percikan berkelip.
   Gerak: sepenuhnya CSS (scale, rotate, skew) di compositor, jadi tetap 60 fps dan tidak memakai JS per frame.
   Tiap lapis punya fase dan kecepatan sendiri, jadi gerakannya organik, bukan berdenyut serempak.
   Warna mengikuti variabel --f1/--f2/--f3/--glow dari tingkat streak (RxFlame). */
(function () {
  'use strict';
  if (window.RxFlameAnim) return;

  /* 4 lapis di kotak 100x130. Ujung agak ke kanan, ada takik kecil di sisi kiri atas seperti pada video. */
  var PATH = {
    o: 'M53.5 3.5C54.2 20.5 69.5 32 78.8 52C88.6 73 85.4 102 65 115.6C57.4 120.6 42.6 120.6 35 115.6C14.6 102 9.6 76 19 57.6C24 48 33 42.4 39.4 30.2L43.4 33.8C45.8 22.4 50.4 11.6 53.5 3.5Z',
    m: 'M51.4 37C52 51.4 64.4 60 69.6 76C75.4 93.4 70.6 107.6 58.4 113.4C54 115.4 46.6 115.4 42.2 113.4C30 107.6 25.2 93.4 31 76C34 66.6 40.6 62.6 43.6 52.4L47.4 55.6C48.4 48.2 49.8 42.6 51.4 37Z',
    l: 'M50.8 52C51.2 63 60 69.4 63.4 81C67.4 94.4 63.6 105.6 55.6 110.8C52.6 112.6 48.4 112.6 45.4 110.8C37.4 105.6 33.6 94.4 37.6 81C40.2 72.6 45 69.4 47.2 62.4L49 64.4C49.5 59.6 50 55.6 50.8 52Z',
    c: 'M50.4 72C50.8 80.6 57 85.6 58.8 94.2C60.8 102 57.4 108 52.8 109.8C51.2 110.4 49.6 110.4 48 109.8C43.4 108 40 102 42 94.2C43.8 85.6 50 80.6 50.4 72Z'
  };

  /* percikan: [kiri px, atas px, ukuran px, durasi s, tunda s] di kotak 66x86 */
  var SP = [
    [2, 30, 3.4, 3.6, 0],
    [63, 36, 2.6, 4.4, 1.3],
    [9, 12, 2.2, 3.9, 2.2],
    [55, 12, 2, 4.8, 0.7],
    [66, 58, 2.2, 4.1, 2.9]
  ];

  var uid = 0;
  function stop(o, c) { return '<stop offset="' + o + '" style="stop-color:' + c + '"/>'; }
  function grad(id, x1, y1, x2, y2, stops) {
    return '<linearGradient id="' + id + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '">' + stops + '</linearGradient>';
  }
  function mix(a, p, b) { return 'color-mix(in srgb,' + a + ' ' + p + '%,' + b + ')'; }

  /* satu cincin: setengah belakang (di bawah api) dan setengah depan (di atas api) */
  function ring(id, rx, ry, rot, n) {
    var up = 'M' + (-rx) + ' 0A' + rx + ' ' + ry + ' 0 0 1 ' + rx + ' 0';
    var dn = 'M' + (-rx) + ' 0A' + rx + ' ' + ry + ' 0 0 0 ' + rx + ' 0';
    var g = function (inner) { return '<g transform="translate(66 84) rotate(' + rot + ')">' + inner + '</g>'; };
    return {
      back: '<svg class="rxs-rg rb ro' + n + '" viewBox="0 0 132 132" aria-hidden="true">' + g('<path class="rb2" d="' + up + '"/>') + '</svg>',
      front: '<svg class="rxs-rg rf ro' + n + '" viewBox="0 0 132 132" aria-hidden="true">' + g(
        '<path class="rgl" d="' + dn + '"/><path class="rcr" stroke="url(#' + id + ')" d="' + dn + '"/>') + '</svg>'
    };
  }

  function full() {
    var u = ++uid;
    var gO = 'rxfO' + u, gM = 'rxfM' + u, gL = 'rxfL' + u, gC = 'rxfC' + u, gR = 'rxfR' + u;
    var defs = '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' +
      /* luar: terang di atas, makin pekat dan gelap ke bawah (seperti video) */
      grad(gO, 0.25, 0, 0.8, 1, stop(0, mix('var(--f2)', 80, '#fff')) + stop(0.5, 'var(--f2)') + stop(1, mix('var(--f2)', 62, 'var(--f1)'))) +
      grad(gM, 0.3, 0, 0.7, 1, stop(0, 'var(--fm1)') + stop(1, 'var(--fm2)')) +
      grad(gL, 0, 0, 0, 1, stop(0, 'var(--fk1)') + stop(1, 'var(--fk2)')) +
      grad(gC, 0, 0, 0, 1, stop(0, '#fff') + stop(1, mix('#fff', 80, 'var(--f3)'))) +
      /* cincin: pudar di ujung, terang di tengah */
      '<linearGradient id="' + gR + '" gradientUnits="userSpaceOnUse" x1="-58" y1="0" x2="58" y2="0">' +
      stop(0, mix('var(--f2)', 55, 'transparent')) + stop(0.5, 'var(--f3)') + stop(1, mix('var(--f2)', 55, 'transparent')) + '</linearGradient>' +
      '</defs></svg>';

    var layer = function (k, fill, cls) {
      return '<svg class="rxs-lf ' + cls + '" viewBox="0 0 100 130" overflow="visible" aria-hidden="true"><path d="' + PATH[k] + '" fill="url(#' + fill + ')"/></svg>';
    };
    var r1 = ring(gR, 58, 14, -14, 1), r2 = ring(gR, 50, 11, 10, 2);

    var sp = '';
    SP.forEach(function (p) {
      sp += '<i class="rxs-tw" style="left:' + p[0] + 'px;top:' + p[1] + 'px;--sz:' + p[2] + 'px;--d:' + p[3] + 's;--dl:-' + p[4] + 's"></i>';
    });

    return defs +
      '<span class="rxs-glow"></span>' +
      r1.back + r2.back +
      layer('o', gO, 'l1') + layer('m', gM, 'l2') + layer('l', gL, 'l3') + layer('c', gC, 'l4') +
      r1.front + r2.front +
      '<span class="rxs-sps">' + sp + '</span>';
  }

  /* kompatibel dengan pemanggil lama: gerak dikendalikan CSS (dijeda lewat .rxs-idle), jadi kontrolernya kosong */
  function attach() { return { draw: function () { }, play: function () { }, pause: function () { } }; }

  window.RxFlameAnim = { full: full, attach: attach };
})();
