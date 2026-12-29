/* RIXALYS - Efek Profil (Profile Card Effects): 16 dekorasi 3D bercahaya di sisi, sudut & tepian KOTAK profil.
   Tingkat: Basic 100-500 | Premium 600-1.500 | Epic 1.600-3.000 | Legendary 3.200-5.000 koin; makin mahal makin detail.
   Canvas 2D ringan: lapisan statis di-cache sekali, hanya bagian bergerak yang digambar tiap frame.
   Mode (atribut data-mode pada <span class="rxdc" data-deco="kunci">):
     still   = satu gambar statis, tanpa loop animasi (Toko, daftar, dan profil nyata / profil orang lain)
     play    = animasi penuh yang mulus (jendela Preview, hanya berjalan setelah tombol Preview ditekan)
     (kosong)= profil nyata -> gambar statis (LIVE_ANIM = false); efek tetap terlihat oleh pengguna lain
   Semua gambar berada di pita sempit di tepi kotak (maks. ~26 px sisi, ~56 px sudut) dan berpointer-events:none,
   sehingga tidak menutupi teks/info profil. Ukuran & tata letak profil tidak berubah (lapisan absolute). */
(function () {
  "use strict";
  var PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, min = Math.min, max = Math.max, abs = Math.abs, floor = Math.floor, sqrt = Math.sqrt, atan2 = Math.atan2;
  /* Gaya inti dipasang dari sini (selain di css/rx-shop-fx.css) supaya tetap tampil walau berkas CSS di cache perangkat masih versi lama */
  (function () { try { if (document.getElementById("rxdc-css")) return; var st = document.createElement("style"); st.id = "rxdc-css"; st.textContent = "/* ===== 7. Efek Profil: dekorasi tepi kotak profil (js/rx-deco.js) ===== */\n.rxdc-host{position:relative}\n.rxdc{position:absolute;inset:0;z-index:6;pointer-events:none;border-radius:inherit;overflow:hidden;contain:strict}\n.rxdc canvas{display:block;width:100%;height:100%}\n.rxfx-host>.rxdc.rxdc,.rxdc-host>.rxdc.rxdc,.pp-sheet>.rxdc.rxdc{position:absolute;z-index:6}\n/* kotak profil mini di Toko (gambar statis) */\n.rxdm{position:relative;display:block;width:136px;height:140px;border-radius:12px;background:linear-gradient(180deg,#171a26,#0d0f17);border:1px solid rgba(255,255,255,.06)}\n.rxdm-av{position:absolute;left:16px;top:14px;width:30px;height:30px;border-radius:50%;overflow:hidden;background:#6b6d86;display:block}\n.rxdm-av img,.rxdm-av span{width:100%!important;height:100%!important;display:block;border-radius:50%}\n.rxdm-n{position:absolute;left:16px;top:49px;right:12px;font-size:.66rem;font-weight:800;color:#f2f3f4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.rxdm-h{position:absolute;left:16px;top:63px;right:12px;font-size:.54rem;color:#8e91a8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.rxdm-d{position:absolute;left:16px;top:76px;right:14px;font-size:.52rem;line-height:1.35;color:#80839a}\n.shp-prev .rxdm{margin-top:2px}\n.shp-prev:has(.rxdm){height:166px}\n.shp-badge.tier{color:#fff;background:color-mix(in srgb,var(--tc) 28%,rgba(0,0,0,.55));border:1px solid color-mix(in srgb,var(--tc) 70%,transparent);text-shadow:0 0 8px var(--tc)}\n/* jendela Preview */\n.rxdp{position:fixed;inset:0;z-index:100001;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(6,7,9,.86)}\n.rxdp-box{position:relative;width:min(340px,100%);text-align:center;color:#f2f3f4}\n.rxdp-x{position:absolute;right:-4px;top:-44px;width:36px;height:36px;border-radius:50%;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.1);color:#fff;cursor:pointer}\n.rxdp-card{position:relative;height:340px;text-align:left;border-radius:26px;background:linear-gradient(180deg,#171a26,#0d0f17);border:1px solid rgba(255,255,255,.06)}\n.rxdp-card .rxdm-av{left:34px;top:44px;width:68px;height:68px}\n.rxdp-card .rxdm-n{left:34px;top:130px;right:34px;font-size:1.1rem}\n.rxdp-card .rxdm-h{left:34px;top:160px;right:34px;font-size:.85rem}\n.rxdp-card .rxdm-d{left:34px;top:190px;right:40px;font-size:.88rem}\n.rxdp-cap{display:flex;align-items:center;justify-content:center;gap:10px;margin-top:14px;font-size:1.05rem}\n.rxdp-t{font-size:.66rem;font-weight:800;letter-spacing:.06em;padding:3px 10px;border-radius:999px;color:#fff;background:color-mix(in srgb,var(--tc) 30%,rgba(0,0,0,.5));border:1px solid color-mix(in srgb,var(--tc) 75%,transparent);text-shadow:0 0 8px var(--tc)}\n.rxdp-box p{margin:6px 0 0;font-size:.82rem;color:#b5b8bd}\n"; (document.head || document.documentElement).appendChild(st); } catch (e) { } })();
  var KEY = /^[a-z0-9-]{2,32}$/;
  var LOW = (function () { try { var n = navigator; return !!((n.hardwareConcurrency && n.hardwareConcurrency <= 4) || (n.deviceMemory && n.deviceMemory <= 3)); } catch (e) { return false; } })();
  var reduced = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var RG = function (s, a) { return "rgba(" + s + "," + a + ")"; };
  var HUE = function (h, s, l, a) { return "hsla(" + (((h % 360) + 360) % 360 | 0) + "," + s + "%," + l + "%," + a + ")"; };
  var H = function (n) { var x = sin(n * 127.1 + 311.7) * 43758.5453; return x - floor(x); };       /* hash tanpa-keadaan 0..1 */
  function RNG(seed) { var s = (seed >>> 0) || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function seedOf(k) { var h = 2166136261; for (var i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  /* ---------- geometri persegi bulat (jari-jari per sudut) ---------- */
  function Geo(w, h, rad) {
    var m = min(w, h) / 2, r = [0, 0, 0, 0].map(function (_, i) { return clamp(rad[i] || 0, 0, m); });
    this.w = w; this.h = h; this.r = r;
    var L = [w - r[0] - r[1], PI / 2 * r[1], h - r[1] - r[2], PI / 2 * r[2], w - r[2] - r[3], PI / 2 * r[3], h - r[3] - r[0], PI / 2 * r[0]];
    var cum = [0]; for (var i = 0; i < 8; i++) cum.push(cum[i] + L[i]);
    this.cum = cum; this.P = cum[8];
    this.sTop = cum[0] + L[0] / 2; this.sRight = cum[2] + L[2] / 2; this.sBottom = cum[4] + L[4] / 2; this.sLeft = cum[6] + L[6] / 2;
  }
  Geo.prototype.pt = function (s, ins, o) {
    var P = this.P, cum = this.cum, w = this.w, h = this.h, r = this.r, i = 0;
    s %= P; if (s < 0) s += P;
    while (i < 7 && s >= cum[i + 1]) i++;
    var u = s - cum[i], x, y, nx, ny, tx, ty, th, q;
    switch (i) {
      case 0: x = r[0] + u; y = 0; nx = 0; ny = -1; tx = 1; ty = 0; break;
      case 1: q = r[1]; th = -PI / 2 + (q ? u / q : 0); nx = cos(th); ny = sin(th); x = w - q + q * nx; y = q + q * ny; tx = -ny; ty = nx; break;
      case 2: x = w; y = r[1] + u; nx = 1; ny = 0; tx = 0; ty = 1; break;
      case 3: q = r[2]; th = (q ? u / q : 0); nx = cos(th); ny = sin(th); x = w - q + q * nx; y = h - q + q * ny; tx = -ny; ty = nx; break;
      case 4: x = w - r[2] - u; y = h; nx = 0; ny = 1; tx = -1; ty = 0; break;
      case 5: q = r[3]; th = PI / 2 + (q ? u / q : 0); nx = cos(th); ny = sin(th); x = q + q * nx; y = h - q + q * ny; tx = -ny; ty = nx; break;
      case 6: x = 0; y = h - r[3] - u; nx = -1; ny = 0; tx = 0; ty = -1; break;
      default: q = r[0]; th = PI + (q ? u / q : 0); nx = cos(th); ny = sin(th); x = q + q * nx; y = q + q * ny; tx = -ny; ty = nx;
    }
    o.x = x - nx * ins; o.y = y - ny * ins; o.nx = nx; o.ny = ny; o.tx = tx; o.ty = ty; return o;
  };
  Geo.prototype.path = function (c, ins) {
    var w = this.w, h = this.h, r = this.r.map(function (v) { return max(0, v - ins); }), x0 = ins, y0 = ins, x1 = w - ins, y1 = h - ins;
    c.beginPath(); c.moveTo(x0 + r[0], y0); c.lineTo(x1 - r[1], y0); c.arc(x1 - r[1], y0 + r[1], r[1], -PI / 2, 0);
    c.lineTo(x1, y1 - r[2]); c.arc(x1 - r[2], y1 - r[2], r[2], 0, PI / 2); c.lineTo(x0 + r[3], y1); c.arc(x0 + r[3], y1 - r[3], r[3], PI / 2, PI);
    c.lineTo(x0, y0 + r[0]); c.arc(x0 + r[0], y0 + r[0], r[0], PI, PI * 1.5); c.closePath();
  };
  /* jangkar sudut: titik di dalam lengkung sudut; kerangka kanonik = sudut kiri-atas, diputar k*90 derajat */
  Geo.prototype.corner = function (k, o) {
    var q = this.r[k] * 0.2929 + 1, w = this.w, h = this.h;
    o.x = k === 0 || k === 3 ? q : w - q; o.y = k === 0 || k === 1 ? q : h - q; o.rot = k * PI / 2; return o;
  };
  var _o = {}, _p = {}, _c = {};

  /* ---------- gambar bantu ---------- */
  var SPR = {};
  function sprite(rgb) {
    var s = SPR[rgb]; if (s) return s;
    s = document.createElement("canvas"); s.width = s.height = 64;
    var c = s.getContext("2d"), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, RG(rgb, 1)); g.addColorStop(.28, RG(rgb, .5)); g.addColorStop(1, RG(rgb, 0)); c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    return (SPR[rgb] = s);
  }
  function glow(c, x, y, r, rgb, a) { var pa = c.globalAlpha; c.globalAlpha = pa * a; c.drawImage(sprite(rgb), x - r, y - r, r * 2, r * 2); c.globalAlpha = pa; }
  function lgrad(c, g, stops) { var gr = c.createLinearGradient(0, 0, g.w, g.h); stops.forEach(function (s) { gr.addColorStop(s[0], s[1]); }); return gr; }
  function line(c, g, ins, w, style, a) { c.save(); c.globalAlpha = a == null ? 1 : a; c.lineWidth = w; c.strokeStyle = style; c.lineJoin = "round"; g.path(c, ins); c.stroke(); c.restore(); }
  function neon(c, g, ins, w, rgb, a) {
    c.save(); c.globalCompositeOperation = "lighter"; c.lineJoin = "round";
    [[5, .05], [3, .09], [1.8, .2]].forEach(function (k) { c.lineWidth = w * k[0]; c.strokeStyle = RG(rgb, k[1] * a); g.path(c, ins); c.stroke(); });
    c.lineWidth = w; c.strokeStyle = RG(rgb, .95 * a); g.path(c, ins); c.stroke(); c.restore();
  }
  /* ekor cahaya sepanjang tepi; kepala di s, ekor ke belakang (rev=true: ekor ke depan) */
  function trail(c, g, s, len, ins, w, rgb, a, rev) {
    var n = max(3, len / 5 | 0), st = len / n, px = 0, py = 0;
    c.save(); c.lineCap = "round"; c.strokeStyle = "rgb(" + rgb + ")";
    for (var i = 0; i <= n; i++) {
      g.pt(rev ? s + i * st : s - i * st, ins, _o);
      if (i) { var f = 1 - i / n; c.globalAlpha = a * f * f; c.lineWidth = w * (.4 + .6 * f); c.beginPath(); c.moveTo(px, py); c.lineTo(_o.x, _o.y); c.stroke(); }
      px = _o.x; py = _o.y;
    }
    c.restore();
  }
  function star4(c, x, y, r, rot, fill) {
    c.beginPath(); for (var i = 0; i < 8; i++) { var a = rot + i * PI / 4, q = i & 1 ? r * .3 : r; c.lineTo(x + cos(a) * q, y + sin(a) * q); }
    c.closePath(); c.fillStyle = fill; c.fill();
  }
  function starN(c, x, y, ro, ri, n, rot) { c.beginPath(); for (var i = 0; i < n * 2; i++) { var a = rot + i * PI / n, q = i & 1 ? ri : ro; c.lineTo(x + cos(a) * q, y + sin(a) * q); } c.closePath(); }
  function flake(c, x, y, r, rot, style, lw) {
    c.save(); c.translate(x, y); c.rotate(rot); c.strokeStyle = style; c.lineWidth = lw || 1; c.lineCap = "round"; c.beginPath();
    for (var i = 0; i < 6; i++) { c.save(); c.rotate(i * PI / 3); c.moveTo(0, 0); c.lineTo(r, 0); c.moveTo(r * .55, 0); c.lineTo(r * .8, r * .22); c.moveTo(r * .55, 0); c.lineTo(r * .8, -r * .22); c.moveTo(r * .3, 0); c.lineTo(r * .45, r * .13); c.moveTo(r * .3, 0); c.lineTo(r * .45, -r * .13); c.restore(); }
    c.stroke(); c.restore();
  }
  function petal(c, x, y, sz, rot, flip, fill) {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(1, flip); c.beginPath(); c.moveTo(0, -sz);
    c.bezierCurveTo(sz * .95, -sz * .6, sz * .7, sz * .6, 0, sz * .8); c.bezierCurveTo(-sz * .7, sz * .6, -sz * .95, -sz * .6, 0, -sz);
    c.fillStyle = fill; c.fill(); c.restore();
  }
  function blossom(c, x, y, sz, rot, a, b) {
    c.save(); c.translate(x, y); c.rotate(rot);
    for (var i = 0; i < 5; i++) { c.save(); c.rotate(i * TAU / 5); c.translate(0, -sz * .55); petal(c, 0, 0, sz * .55, 0, 1, a); c.restore(); }
    c.beginPath(); c.arc(0, 0, sz * .18, 0, TAU); c.fillStyle = b; c.fill(); c.restore();
  }
  function gem(c, x, y, r, rgb) {
    var gr = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); gr.addColorStop(0, "rgba(255,255,255,.95)"); gr.addColorStop(.35, "rgb(" + rgb + ")"); gr.addColorStop(1, "rgba(20,10,10,.85)");
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = gr; c.fill();
  }
  function planet(c, x, y, r, a, b, tilt, t) {
    c.save(); c.translate(x, y);
    var gr = c.createRadialGradient(-r * .4, -r * .4, r * .1, 0, 0, r); gr.addColorStop(0, a); gr.addColorStop(1, b);
    c.rotate(tilt); c.strokeStyle = "rgba(255,255,255,.55)"; c.lineWidth = .9; c.beginPath(); c.ellipse(0, 0, r * 1.9, r * .5, 0, PI, TAU); c.stroke();
    c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = gr; c.fill();
    c.beginPath(); c.ellipse(0, 0, r * 1.9, r * .5, 0, 0, PI); c.stroke(); c.restore();
  }
  function feathers(c, n, len, spread, a, b, a0) {
    for (var i = 0; i < n; i++) {
      var f = n > 1 ? i / (n - 1) : 0, ang = (a0 == null ? 6 : a0) * PI / 180 + f * spread, L = len * (.55 + .45 * sin(PI * (.15 + f * .85)));
      c.save(); c.translate(7, 7); c.rotate(ang);
      var gr = c.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, a); gr.addColorStop(1, b);
      c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(L * .3, -L * .17, L * .8, -L * .12, L, 0); c.bezierCurveTo(L * .8, L * .12, L * .3, L * .17, 0, 0);
      c.fillStyle = gr; c.fill(); c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = .5; c.beginPath(); c.moveTo(2, 0); c.lineTo(L * .92, 0); c.stroke(); c.restore();
    }
  }
  function eachCorner(c, g, fn) { for (var k = 0; k < 4; k++) { g.corner(k, _c); c.save(); c.translate(_c.x, _c.y); c.rotate(_c.rot); fn(k); c.restore(); } }
  /* pasang fungsi pada titik tepi dengan kerangka lokal: +x = arah garis singgung, +y = ke dalam kotak */
  function atEdge(c, g, s, ins, fn) { g.pt(s, ins, _p); c.save(); c.translate(_p.x, _p.y); c.rotate(atan2(_p.ty, _p.tx)); fn(_p); c.restore(); }
  function chamPath(c, g, ins, cut) {
    var x0 = ins, y0 = ins, x1 = g.w - ins, y1 = g.h - ins; c.beginPath(); c.moveTo(x0 + cut, y0); c.lineTo(x1 - cut, y0); c.lineTo(x1, y0 + cut); c.lineTo(x1, y1 - cut);
    c.lineTo(x1 - cut, y1); c.lineTo(x0 + cut, y1); c.lineTo(x0, y1 - cut); c.lineTo(x0, y0 + cut); c.closePath();
  }
  function goldGrad(c, g) { return lgrad(c, g, [[0, "#fff0a6"], [.22, "#e3b53c"], [.5, "#fff1a0"], [.78, "#b47c14"], [1, "#fff0a6"]]); }
  function flame(c, x, y, wd, hh, sway, a, cs) {
    var cols = cs || ["255,60,0", "255,150,0", "255,235,130"];
    for (var i = 0; i < 3; i++) {
      var k = 1 - i * .27, w2 = wd * k, h2 = hh * (1 - i * .24);
      c.beginPath(); c.moveTo(x - w2 / 2, y); c.bezierCurveTo(x - w2 * .6, y - h2 * .5, x + sway * .5 - w2 * .15, y - h2 * .75, x + sway, y - h2);
      c.bezierCurveTo(x + sway * .5 + w2 * .15, y - h2 * .7, x + w2 * .6, y - h2 * .45, x + w2 / 2, y); c.closePath();
      c.fillStyle = RG(cols[i], a * (.55 + i * .2)); c.fill();
    }
  }

  /* ---------- alat bantu desain 3D: rel bercahaya berbevel, bintang bergaris, mahkota ---------- */
  /* rel: bayangan gelap + badan berwarna (gradien) + bayangan dalam + kilau spekular di sisi luar + pendar lighter */
  function rail(c, g, ins, w, stops, rgb, ga) {
    var a = ga == null ? 1 : ga;
    c.save(); c.globalCompositeOperation = "lighter";
    line(c, g, ins, w * 6, RG(rgb, .05 * a)); line(c, g, ins, w * 3.4, RG(rgb, .1 * a)); line(c, g, ins, w * 2, RG(rgb, .2 * a));
    c.globalCompositeOperation = "source-over";
    line(c, g, ins, w * 1.3, "rgba(5,7,18,.88)"); line(c, g, ins, w, lgrad(c, g, stops));
    line(c, g, ins + w * .2, w * .3, "rgba(0,0,20,.38)"); line(c, g, ins - w * .2, w * .28, "rgba(255,255,255,.82)");
    c.restore();
  }
  function spark(c, x, y, r, rgb, a) {
    a = a == null ? 1 : a; c.save(); c.globalCompositeOperation = "lighter"; glow(c, x, y, r * 2.6, rgb, .8 * a); c.restore();
    star4(c, x, y, r, 0, "rgba(255,255,255," + a.toFixed(2) + ")");
  }
  function ostar(c, x, y, r, rot, rgb, lw) {
    c.save(); c.globalCompositeOperation = "lighter"; glow(c, x, y, r * 2.3, rgb, .55); c.globalCompositeOperation = "source-over"; c.lineJoin = "round";
    starN(c, x, y, r, r * .46, 5, rot - PI / 2); c.lineWidth = (lw || 1) * 3.2; c.strokeStyle = RG(rgb, .4); c.stroke();
    c.lineWidth = lw || 1.1; c.strokeStyle = "rgba(255,255,255,.96)"; c.stroke(); c.restore();
  }
  function crown(c, x, y, w, rgbGem) {
    var h = w * .66; c.save(); c.translate(x, y); c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(-w / 2, -h * .55); c.lineTo(-w * .25, -h * .22); c.lineTo(0, -h); c.lineTo(w * .25, -h * .22); c.lineTo(w / 2, -h * .55); c.lineTo(w / 2, 0); c.closePath();
    var gr = c.createLinearGradient(0, -h, 0, 0); gr.addColorStop(0, "#fff4b0"); gr.addColorStop(.55, "#e6b02e"); gr.addColorStop(1, "#9a6a10"); c.fillStyle = gr; c.fill(); c.strokeStyle = "rgba(70,40,5,.9)"; c.lineWidth = .8; c.stroke();
    c.fillStyle = "rgba(255,255,255,.7)"; c.fillRect(-w / 2 + 1, -h * .16, w - 2, .9);
    gem(c, 0, -h * .38, w * .09, rgbGem || "225,30,60"); [-.32, .32].forEach(function (f) { gem(c, w * f, -h * .3, w * .06, "70,150,255"); });
    spark(c, 0, -h - 1, w * .13, "255,225,120", .9); c.restore();
  }
  function shard(c, x, y, w, h, ang, la, lb, ra, rb) {
    c.save(); c.translate(x, y); c.rotate(ang);
    c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(-w * .38, -h * .72); c.lineTo(0, -h); c.lineTo(0, 0); c.closePath(); var g1 = c.createLinearGradient(0, -h, 0, 0); g1.addColorStop(0, la); g1.addColorStop(1, lb); c.fillStyle = g1; c.fill();
    c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w * .38, -h * .72); c.lineTo(0, -h); c.lineTo(0, 0); c.closePath(); var g2 = c.createLinearGradient(0, -h, 0, 0); g2.addColorStop(0, ra); g2.addColorStop(1, rb); c.fillStyle = g2; c.fill();
    c.strokeStyle = "rgba(255,255,255,.7)"; c.lineWidth = .6; c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(-w * .38, -h * .72); c.lineTo(0, -h); c.lineTo(w * .38, -h * .72); c.lineTo(w / 2, 0); c.moveTo(0, -h); c.lineTo(0, 0); c.stroke(); c.restore();
  }
  /* sayap berlapis: tulang depan melengkung + dua baris bulu panjang yang mengipas ke dalam kotak (kerangka sudut kiri-atas) */
  function wing(c, n, len, spread, a, b) {
    c.save(); c.translate(4, 4);
    for (var row = 1; row >= 0; row--) {
      for (var i = 0; i < n; i++) {
        var f = i / (n - 1), x0 = 4 + f * len * (row ? .7 : .58), L = len * (row ? .9 : .66) * (1 - f * .5) + 6, ang = (row ? 22 : 34) * PI / 180 + f * (spread || 1.0) * (row ? .62 : .72);
        c.save(); c.translate(x0, 3 + f * 3); c.rotate(ang);
        var gr = c.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, a); gr.addColorStop(1, b);
        c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(L * .2, -L * .2, L * .7, -L * .17, L, 0); c.bezierCurveTo(L * .7, L * .2, L * .2, L * .22, 0, 0); c.fillStyle = gr; c.fill();
        c.strokeStyle = "rgba(255,255,255,.55)"; c.lineWidth = .5; c.stroke(); c.restore();
      }
    }
    c.beginPath(); c.moveTo(0, 6); c.bezierCurveTo(len * .3, -4, len * .75, -2, len * .95, 6); c.lineWidth = 2; c.lineCap = "round"; c.strokeStyle = b; c.stroke();
    c.lineWidth = .9; c.strokeStyle = "rgba(255,255,255,.85)"; c.stroke(); c.restore();
  }
  var GOLD3 = [[0, "#fff0a6"], [.28, "#e8b53a"], [.55, "#fff3b0"], [.8, "#b9841a"], [1, "#fff0a6"]];

  /* ======================================================================================
     16 EFEK PROFIL — digambar ulang mengikuti gambar "Profile Card Effects".
     Kerangka tiap efek = poligon bersudut potong (PF) agar siluetnya sama dengan gambar; ornamen sudut
     digambar pada kerangka sudut kiri-atas lalu diputar (corners). base = lapisan statis (di-cache),
     dyn = bagian bergerak (hanya berjalan di jendela Preview).
     ====================================================================================== */
  /* kerangka poligon (sudut dipotong sebesar cut) pada inset ins; pt(s,off) = titik di keliling, off>0 ke dalam kotak */
  function PF(g, ins, cut) {
    var x0 = ins, y0 = ins, x1 = g.w - ins, y1 = g.h - ins, v = [[x0 + cut, y0], [x1 - cut, y0], [x1, y0 + cut], [x1, y1 - cut], [x1 - cut, y1], [x0 + cut, y1], [x0, y1 - cut], [x0, y0 + cut]], n = 8, cum = [0], i;
    for (i = 0; i < n; i++) { var a = v[i], b = v[(i + 1) % n]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    var F = { v: v, cum: cum, P: cum[n], w: g.w, h: g.h };
    F.path = function (c) { c.beginPath(); v.forEach(function (p, j) { j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.closePath(); };
    F.pt = function (s, off, o) {
      s %= F.P; if (s < 0) s += F.P; var j = 0; while (j < n - 1 && s >= cum[j + 1]) j++;
      var a = v[j], b = v[(j + 1) % n], L = (cum[j + 1] - cum[j]) || 1, u = (s - cum[j]) / L, dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
      o.tx = dx; o.ty = dy; o.nx = dy; o.ny = -dx; o.x = a[0] + (b[0] - a[0]) * u - dy * (off || 0); o.y = a[1] + (b[1] - a[1]) * u + dx * (off || 0); return o;
    };
    return F;
  }
  /* ornamen sudut: kerangka kanonik = sudut kiri-atas (+x sepanjang sisi atas, +y sepanjang sisi kiri); k = 0 KiAt, 1 KaAt, 2 KaBw, 3 KiBw */
  function corners(c, g, fn, only) {
    for (var k = 0; k < 4; k++) { if (only && only.indexOf(k) < 0) continue; c.save(); c.translate(k === 1 || k === 2 ? g.w : 0, k > 1 ? g.h : 0); c.rotate(k * PI / 2); fn(k); c.restore(); }
  }
  function prail(c, F, w, c1, c2, rgb, ga) {
    ga = ga == null ? 1 : ga; c.save(); c.lineJoin = "round"; c.globalCompositeOperation = "lighter";
    [[w * 14, .03], [w * 8, .055], [w * 4.4, .1], [w * 2.4, .24]].forEach(function (p) { c.lineWidth = p[0]; c.strokeStyle = RG(rgb, p[1] * ga); F.path(c); c.stroke(); });
    c.globalCompositeOperation = "source-over";
    var gr = c.createLinearGradient(0, 0, F.w, F.h); gr.addColorStop(0, c1); gr.addColorStop(.5, c2); gr.addColorStop(1, c1);
    c.lineWidth = w; c.strokeStyle = gr; c.globalAlpha = ga; F.path(c); c.stroke();
    c.lineWidth = w * .35; c.strokeStyle = "rgba(255,255,255,.85)"; F.path(c); c.stroke(); c.restore();
  }
  function ftrail(c, F, s, len, off, w, rgb, a, rev) {
    var n = max(3, len / 5 | 0), st = len / n, px = 0, py = 0; c.save(); c.lineCap = "round"; c.strokeStyle = "rgb(" + rgb + ")";
    for (var i = 0; i <= n; i++) { F.pt(rev ? s + i * st : s - i * st, off, _o); if (i) { var f = 1 - i / n; c.globalAlpha = a * f * f; c.lineWidth = w * (.4 + .6 * f); c.beginPath(); c.moveTo(px, py); c.lineTo(_o.x, _o.y); c.stroke(); } px = _o.x; py = _o.y; }
    c.restore();
  }
  /* untaian cahaya bergelombang yang mengalir sepanjang kerangka (asap/api/nebula) */
  function wisp(c, F, s0, len, off, amp, t, sp, rgb, w, a, fr) {
    var n = max(6, len / 6 | 0), i; c.beginPath();
    for (i = 0; i <= n; i++) { var s = s0 + len * i / n, e = sin(PI * i / n); F.pt(s, off + amp * sin(s * (fr || .06) + t * sp) * e, _o); i ? c.lineTo(_o.x, _o.y) : c.moveTo(_o.x, _o.y); }
    c.lineCap = "round"; c.lineJoin = "round"; c.lineWidth = w * 3.2; c.strokeStyle = RG(rgb, a * .16); c.stroke(); c.lineWidth = w; c.strokeStyle = RG(rgb, a); c.stroke();
  }
  /* sambaran petir menempel di kerangka */
  function arc(c, F, s, len, seed, amp, a, off, rgb) {
    var n = max(3, len / 7 | 0), j, fk = -1; c.beginPath();
    for (j = 0; j <= n; j++) { F.pt(s + j * 7, off + (H(seed + j * 1.7) - .5) * 2 * amp, _o); j ? c.lineTo(_o.x, _o.y) : c.moveTo(_o.x, _o.y); if (j === (n >> 1)) fk = j; }
    c.lineCap = "round"; c.lineJoin = "round"; c.lineWidth = 7; c.strokeStyle = RG(rgb || "60,140,255", a * .28); c.stroke(); c.lineWidth = 1.7; c.strokeStyle = RG("235,245,255", a); c.stroke();
    if (fk > 0) { F.pt(s + fk * 7, off, _o); var x = _o.x, y = _o.y; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (H(seed + 9) - .3) * 26, y + (H(seed + 10) - .3) * 26); c.lineTo(x + (H(seed + 11) - .3) * 34, y + (H(seed + 12) - .3) * 34); c.lineWidth = .9; c.strokeStyle = RG("200,230,255", a * .8); c.stroke(); }
  }
  function sak(c, x, y, r, rot, a) {
    c.save(); c.translate(x, y); c.rotate(rot); c.globalAlpha = a == null ? 1 : a; c.save(); c.globalCompositeOperation = "lighter"; glow(c, 0, 0, r * 2, "255,80,200", .4); c.restore();
    for (var i = 0; i < 5; i++) {
      c.save(); c.rotate(i * TAU / 5); var gr = c.createLinearGradient(0, 0, 0, -r); gr.addColorStop(0, "#ff3fa8"); gr.addColorStop(.55, "#ff93cf"); gr.addColorStop(1, "#ffe3f2");
      c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-r * .6, -r * .2, -r * .66, -r * .95, -r * .15, -r); c.lineTo(0, -r * .86); c.lineTo(r * .15, -r); c.bezierCurveTo(r * .66, -r * .95, r * .6, -r * .2, 0, 0);
      c.fillStyle = gr; c.fill(); c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = .5; c.stroke(); c.restore();
    }
    c.strokeStyle = "rgba(255,230,120,.95)"; c.lineWidth = .7; for (i = 0; i < 6; i++) { var a2 = i * TAU / 6; c.beginPath(); c.moveTo(0, 0); c.lineTo(cos(a2) * r * .38, sin(a2) * r * .38); c.stroke(); c.fillStyle = "#ffe066"; c.beginPath(); c.arc(cos(a2) * r * .4, sin(a2) * r * .4, r * .05, 0, TAU); c.fill(); }
    c.beginPath(); c.arc(0, 0, r * .12, 0, TAU); c.fillStyle = "#ff2f9a"; c.fill(); c.restore();
  }
  function orb(c, x, y, r, hi, mid, lo, rim, ring, tilt) {
    c.save(); c.globalCompositeOperation = "lighter"; glow(c, x, y, r * 2.4, rim, .5); c.restore();
    if (ring) { c.save(); c.translate(x, y); c.rotate(tilt || -.4); c.strokeStyle = RG(rim, .8); c.lineWidth = max(.8, r * .12); c.beginPath(); c.ellipse(0, 0, r * 1.85, r * .5, 0, PI, TAU); c.stroke(); c.restore(); }
    var gr = c.createRadialGradient(x - r * .35, y - r * .4, r * .08, x, y, r); gr.addColorStop(0, hi); gr.addColorStop(.45, mid); gr.addColorStop(1, lo);
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = gr; c.fill(); c.lineWidth = max(.7, r * .08); c.strokeStyle = RG(rim, .8); c.stroke();
    if (ring) { c.save(); c.translate(x, y); c.rotate(tilt || -.4); c.strokeStyle = RG(rim, .9); c.lineWidth = max(.8, r * .12); c.beginPath(); c.ellipse(0, 0, r * 1.85, r * .5, 0, 0, PI); c.stroke(); c.restore(); }
  }
  function wingF(c, L, n, a0, a1, ca, cb, t, sw) {
    for (var row = 0; row < 2; row++) {
      var m = row ? n - 1 : n;
      for (var i = 0; i < m; i++) {
        var f = m > 1 ? i / (m - 1) : 0, ang = a0 + (a1 - a0) * (row ? (i + .5) / n : f * (n - 1) / n + 0) + (sw || 0) * sin((t || 0) * 1.7 + i * .35 + row), len = L * (.7 + .3 * f) * (row ? .66 : 1);
        c.save(); c.rotate(ang); var gr = c.createLinearGradient(0, 0, len, 0); gr.addColorStop(0, row ? cb : ca); gr.addColorStop(1, row ? ca : cb);
        c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(len * .25, -len * .17, len * .75, -len * .14, len, 0); c.bezierCurveTo(len * .75, len * .1, len * .25, len * .13, 0, 0);
        c.fillStyle = gr; c.fill(); c.strokeStyle = "rgba(255,255,255,.55)"; c.lineWidth = .5; c.stroke(); c.beginPath(); c.moveTo(len * .05, 0); c.lineTo(len * .9, 0); c.strokeStyle = "rgba(255,255,255,.5)"; c.stroke(); c.restore();
      }
    }
    c.save(); c.globalCompositeOperation = "lighter"; glow(c, 0, 0, L * .35, "255,230,170", .45); c.restore();
  }
  function cluster(c, x, y, sc, flip, rows) {
    c.save(); c.translate(x, y); c.scale(flip * sc, sc);
    rows.forEach(function (q) { shard(c, q[0], 0, q[1], q[2], q[3], "rgba(240,252,255,.97)", "rgba(140,210,255,.92)", "rgba(80,165,255,.95)", "rgba(25,85,200,.92)"); });
    c.restore();
  }
  function dragon(c, x, y, sc, t, a) {
    c.save(); c.translate(x, y); c.scale(sc, sc); c.globalAlpha = a == null ? 1 : a;
    c.save(); c.globalCompositeOperation = "lighter"; glow(c, -4, 0, 76, "170,80,255", .5 + .15 * sin(t * 2));
    for (var i = 0; i < 6; i++) { var sw = sin(t * 3 + i) * 5; flame(c, 14 + i * 8, -6 + i * 5, 14, 46 - i * 3, sw, .55, ["130,50,255", "190,110,255", "245,215,255"]); } c.restore();
    var gr = c.createLinearGradient(-54, -40, 40, 50); gr.addColorStop(0, "#f6e2ff"); gr.addColorStop(.45, "#b36bff"); gr.addColorStop(1, "#4a1db0");
    var op = 3 + 3 * sin(t * 2), jg = c.createLinearGradient(0, 18, 0, 40); jg.addColorStop(0, "#9b52ff"); jg.addColorStop(1, "#3b179a");
    c.lineJoin = "round"; c.beginPath(); c.moveTo(-3, 22); c.lineTo(-30, 28 + op); c.lineTo(-52, 28 + op * 1.5); c.lineTo(-36, 20 + op * .6); c.lineTo(-8, 16); c.closePath(); c.fillStyle = jg; c.fill(); c.lineWidth = 1; c.strokeStyle = "rgba(255,225,255,.85)"; c.stroke();
    c.beginPath(); c.moveTo(-56, 14); c.quadraticCurveTo(-42, 0, -22, -6); c.lineTo(-16, -16); c.quadraticCurveTo(-2, -34, 24, -56); c.quadraticCurveTo(6, -26, 8, -8); c.quadraticCurveTo(26, -30, 56, -36); c.quadraticCurveTo(28, -14, 24, 4); c.lineTo(48, 2); c.lineTo(30, 16); c.lineTo(46, 30); c.quadraticCurveTo(24, 32, 14, 60); c.lineTo(-2, 26); c.quadraticCurveTo(-30, 20, -42, 18); c.closePath();
    c.fillStyle = gr; c.fill(); c.lineWidth = 1.3; c.strokeStyle = "rgba(255,225,255,.9)"; c.stroke();
    c.fillStyle = "rgba(255,255,255,.95)"; [[-52, 15], [-45, 17], [-38, 18.5], [-31, 19.5], [-24, 20.5]].forEach(function (p) { c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] + 2.4, p[1] + 5.5); c.lineTo(p[0] + 4.8, p[1] + .8); c.fill(); });
    c.save(); c.globalCompositeOperation = "lighter"; glow(c, -17, -4, 11, "190,255,255", .9 + .1 * sin(t * 3)); c.restore();
    c.beginPath(); c.moveTo(-26, -5); c.lineTo(-11, -8); c.lineTo(-15, -1); c.closePath(); c.fillStyle = "#eaffff"; c.fill(); c.restore();
  }
  function chain(c, F, s0, len, off, t) {
    var st = 9, n = len / st | 0; for (var i = 0; i < n; i++) {
      F.pt(s0 + i * st, off + sin(t * 1.4 + i * .5) * 1.2, _o); c.save(); c.translate(_o.x, _o.y); c.rotate(atan2(_o.ty, _o.tx)); var f = i & 1;
      c.beginPath(); c.ellipse(0, 0, f ? 2.6 : 6, f ? 2.6 : 3.4, 0, 0, TAU); c.lineWidth = f ? 1.6 : 2.1; c.strokeStyle = f ? "rgba(190,160,255,.95)" : "rgba(235,225,255,.95)"; c.stroke();
      c.lineWidth = .5; c.strokeStyle = "rgba(120,60,255,.8)"; c.stroke(); c.restore();
    }
  }
  function dust(P, g, F, n, i0, i1, rr) { var r = rr || P.r, a = [], i; for (i = 0; i < n; i++) a.push({ s: r() * F.P, i: i0 + r() * (i1 - i0), z: .8 + r() * 2.2, p: r() * TAU, v: .6 + r() * 1.8 }); return a; }

  var E = {};
  function def(k, tier, price, name, descr, o) { o.name = name; o.tier = tier; o.price = price; o.descr = descr; E[k] = o; }

  /* ===================== BASIC ===================== */
  def("starlight", 0, 100, "Starlight", "Rel biru tipis berpendar, bintang bergaris di sudut, bintang berkelip", {
    init: function (g, P) { P.F = PF(g, 9, 6); P.sp = dust(P, g, P.F, floor(18 * P.q), 10, 70); },
    base: function (c, g, P) { prail(c, P.F, 1.7, "#2f5bff", "#bfe0ff", "50,110,255"); },
    dyn: function (c, g, t, P) {
      var F = P.F, S = [[26, 26, 23, -.3], [g.w - 15, 16, 10, .3], [g.w - 11, g.h * .55, 14, .12], [g.w - 30, g.h - 28, 25, .1], [14, g.h * .8, 6, .3], [g.w * .5, 12, 5, 0]];
      S.forEach(function (q, i) { var z = 1 + .07 * sin(t * 2.2 + i * 1.3); ostar(c, q[0], q[1], q[2] * z, q[3] + .08 * sin(t + i), "70,140,255", 1.7); });
      c.save(); c.globalCompositeOperation = "lighter"; var f = .75 + .25 * sin(t * 3); glow(c, 13, g.h - 13, 20, "80,150,255", f); glow(c, 13, g.h - 13, 8, "255,255,255", f); star4(c, 13, g.h - 13, 9 * f, 0, "rgba(255,255,255,.95)"); c.restore();
      P.sp.forEach(function (o) { var a = .25 + .75 * (.5 + .5 * sin(t * o.v + o.p)); F.pt(o.s, o.i, _o); star4(c, _o.x, _o.y, o.z * (.5 + .5 * a), t * .3 + o.p, "rgba(255,255,255," + a.toFixed(2) + ")"); });
      var u = (t % 4) / 4; if (u < .45) { var s = F.P * (.02 + u * 1.1); c.save(); c.globalCompositeOperation = "lighter"; ftrail(c, F, s, 120, 9, 2.2, "190,220,255", .95); c.restore(); F.pt(s, 9, _o); c.save(); c.globalCompositeOperation = "lighter"; glow(c, _o.x, _o.y, 8, "200,225,255", .95); c.restore(); }
    }
  });
  def("neon-edge", 0, 200, "Neon Edge", "Bingkai bersudut tajam, pelat neon cyan di sudut, cahaya berlari", {
    init: function (g, P) { P.F = PF(g, 8, 20); },
    base: function (c, g, P) { prail(c, P.F, 1.5, "#14b8ff", "#8be9ff", "20,190,255"); },
    dyn: function (c, g, t, P) {
      var F = P.F, fl = sin(t * 37) > .94 ? .45 : 1, pu = .75 + .25 * sin(t * 3);
      c.save(); c.lineCap = "butt"; c.lineJoin = "miter";
      corners(c, g, function (k) {
        c.scale(1.5, 1.5); var big = k === 0 || k === 2, A = (big ? 1 : .6) * fl * pu;
        c.globalCompositeOperation = "lighter"; c.lineWidth = big ? 13 : 8; c.strokeStyle = RG("0,160,255", .18 * A); c.beginPath(); c.moveTo(8, 56); c.lineTo(8, 28); c.lineTo(28, 8); c.lineTo(70, 8); c.stroke();
        c.globalCompositeOperation = "source-over"; var gr = c.createLinearGradient(0, 60, 70, 0); gr.addColorStop(0, "#0a4bff"); gr.addColorStop(.5, "#22c8ff"); gr.addColorStop(1, "#9ff0ff");
        c.globalAlpha = A; c.lineWidth = big ? 6 : 3.4; c.strokeStyle = gr; c.beginPath(); c.moveTo(8, 56); c.lineTo(8, 28); c.lineTo(28, 8); c.lineTo(70, 8); c.stroke();
        c.lineWidth = 1; c.strokeStyle = "rgba(230,255,255,.95)"; c.beginPath(); c.moveTo(8, 54); c.lineTo(8, 28); c.lineTo(28, 8); c.lineTo(68, 8); c.stroke();
        if (big) { c.lineWidth = 2.4; c.strokeStyle = "rgba(60,200,255,.9)"; c.beginPath(); c.moveTo(17, 62); c.lineTo(17, 38); c.lineTo(38, 17); c.lineTo(52, 17); c.stroke();
          for (var i = 0; i < 3; i++) { var x = 82 + i * 22, on = .35 + .65 * (.5 + .5 * sin(t * 4 - i * 1.2)); c.globalAlpha = on * fl; c.beginPath(); c.moveTo(x, 6); c.lineTo(x + 13, 6); c.lineTo(x + 7, 13); c.lineTo(x - 6, 13); c.closePath(); c.fillStyle = "#6be3ff"; c.fill(); } }
      });
      c.restore();
      c.save(); c.globalCompositeOperation = "lighter"; var s = t * F.P / 4; ftrail(c, F, s, 130, 0, 2.6, "0,235,255", fl); F.pt(s, 0, _o); glow(c, _o.x, _o.y, 9, "120,250,255", fl); c.restore();
    }
  });
  def("sakura", 0, 300, "Sakura", "Bunga sakura bergerombol di sudut, kelopak berguguran di tepian", {
    init: function (g, P) { var r = P.r; P.F = PF(g, 9, 10); P.pe = []; for (var i = 0; i < floor(20 * P.q); i++) P.pe.push({ s: r() * P.F.P, p: r() * TAU, v: .6 + r() * .9, z: 2.4 + r() * 2.4, i: 3 + r() * 14 }); },
    base: function (c, g, P) { prail(c, P.F, 1.5, "#ff4fd0", "#d88bff", "255,80,200"); },
    dyn: function (c, g, t, P) {
      var W = g.w, Hh = g.h, B = [[30, 28, 27, .3], [62, 17, 15, 1], [15, 62, 17, 2], [44, 50, 12, 0], [W - 40, Hh - 38, 27, 1.3], [W - 15, Hh - 62, 19, .5], [W - 68, Hh - 15, 17, 2.4], [W - 36, Hh - 14, 12, 0], [W - 14, Hh - 20, 11, 1], [13, Hh * .68, 10, .6], [W - 12, Hh * .46, 9, 1.7]];
      B.forEach(function (q, i) { var z = 1 + .035 * sin(t * 1.6 + i); sak(c, q[0], q[1], q[2] * z, q[3] + .1 * sin(t * .9 + i * 1.7)); });
      P.pe.forEach(function (o) { var s = o.s + t * o.v * 13; P.F.pt(s, o.i + (sin(t * .8 + o.p) + 1) * 5, _o); petal(c, _o.x, _o.y, o.z, t * o.v * .9 + o.p, cos(t * 1.6 + o.p), "rgba(255,150,210," + (.55 + .35 * sin(o.p + t)).toFixed(2) + ")"); });
    }
  });
  def("electric", 0, 500, "Electric", "Petir biru menyambar sepanjang tepian, rel putih-biru menyala", {
    init: function (g, P) { P.F = PF(g, 10, 0); },
    base: function (c, g, P) { prail(c, P.F, 1.5, "#4f8dff", "#e6f2ff", "60,140,255"); },
    dyn: function (c, g, t, P) {
      var F = P.F, b = floor(t / .1), age = (t - b * .1) / .1;
      c.save(); c.globalCompositeOperation = "lighter";
      for (var i = 0; i < 9; i++) { var sd = b * 7.3 + i * 3.1, s = (i / 9) * F.P + H(sd) * 40, len = 70 + H(sd + 1) * 110, a = (1 - age * .6) * (H(sd + 2) > .15 ? 1 : .35); arc(c, F, s, len, sd, 12, a, i & 1 ? 2 : -1); }
      for (var q = 0; q < 4; q++) { var f = .6 + .4 * sin(t * 15 + q * 2); F.pt(F.cum[q * 2 + 1] || 0, 0, _o); glow(c, _o.x, _o.y, 14, "130,200,255", f * .7); }
      c.restore();
    }
  });

  /* ===================== PREMIUM ===================== */
  def("golden-dust", 1, 600, "Golden Dust", "Selubung asap emas mengalir di tepian, serbuk emas beterbangan", {
    init: function (g, P) { P.F = PF(g, 9, 12); P.du = dust(P, g, P.F, floor(50 * P.q), 4, 60); },
    base: function (c, g, P) { prail(c, P.F, 1.7, "#ffb02e", "#fff0a0", "255,170,40"); },
    dyn: function (c, g, t, P) {
      var F = P.F; c.save(); c.globalCompositeOperation = "lighter";
      for (var i = 0; i < 11; i++) { var s0 = i * F.P / 11 + t * 4; wisp(c, F, s0, 140, 4 + (i % 3) * 3, 9 + (i % 4) * 3, t, 1.5 + (i % 3) * .5, i % 2 ? "255,215,100" : "255,150,30", 2.1, 1); }
      P.du.forEach(function (o) { var al = .25 + .75 * (.5 + .5 * sin(t * o.v * 1.6 + o.p)), s = o.s + t * o.v * 4; F.pt(s, o.i + sin(t * .7 + o.p) * 3, _o); glow(c, _o.x, _o.y, o.z * 2.4, "255,205,90", al * .8); if (o.z > 2 && al > .7) star4(c, _o.x, _o.y, o.z * 1.7, t * .3 + o.p, "rgba(255,248,210," + al.toFixed(2) + ")"); });
      c.restore();
      var z = 1 + .08 * sin(t * 2.4), x = 11, y = g.h * .64; c.save(); c.globalCompositeOperation = "lighter"; glow(c, x, y, 22, "255,190,60", .8); c.restore(); starN(c, x, y, 13 * z, 6 * z, 5, -PI / 2); var gr = c.createLinearGradient(x, y - 13, x, y + 13); gr.addColorStop(0, "#fff3b0"); gr.addColorStop(1, "#e49a1c"); c.fillStyle = gr; c.fill(); c.lineWidth = 1; c.strokeStyle = "rgba(255,255,230,.95)"; c.stroke();
    }
  });
  def("galaxy", 1, 1000, "Galaxy", "Nebula ungu mengalir, planet bercincin mengorbit di tepian", {
    init: function (g, P) { P.F = PF(g, 9, 10); P.dots = dust(P, g, P.F, floor(36 * P.q), 4, 40); },
    base: function (c, g, P) {
      c.save(); c.globalCompositeOperation = "lighter"; var r = RNG(77), cl = ["139,92,246", "59,130,246", "236,72,153"]; for (var i = 0; i < 26; i++) { P.F.pt(r() * P.F.P, 7, _o); glow(c, _o.x, _o.y, 16 + r() * 18, cl[i % 3], .14); } c.restore();
      prail(c, P.F, 1.6, "#7b4dff", "#c9a0ff", "140,90,255");
    },
    dyn: function (c, g, t, P) {
      var F = P.F; P.dots.forEach(function (o) { F.pt(o.s, o.i, _o); c.fillStyle = "rgba(255,255,255," + (.3 + .7 * (.5 + .5 * sin(t * 1.8 + o.p))).toFixed(2) + ")"; c.beginPath(); c.arc(_o.x, _o.y, o.z * .6, 0, TAU); c.fill(); });
      c.save(); c.globalCompositeOperation = "lighter"; var cols = ["170,110,255", "90,130,255", "240,110,220"];
      for (var i = 0; i < 10; i++) wisp(c, F, i * F.P / 10 - t * 5, 140, 3 + (i % 3) * 4, 11, t, 1.2 + (i % 3) * .4, cols[i % 3], 1.9, .9);
      c.restore();
      orb(c, 15, g.h * .5 + sin(t * 1.1) * 4, 14, "#e2caff", "#7a3ff0", "#2a0c70", "170,110,255");
      orb(c, g.w - 24, 44 + sin(t * 1.3 + 1) * 3, 16, "#e2caff", "#7a3ff0", "#2a0c70", "170,110,255", true, -.35);
      orb(c, g.w - 17, g.h - 36 + sin(t * 1.5 + 2) * 3, 12, "#e2caff", "#7a3ff0", "#2a0c70", "170,110,255", true, .4);
    }
  });
  def("ice-crystal", 1, 1300, "Ice Crystal", "Gugusan kristal es di sudut, kepingan salju berputar, kilau es", {
    init: function (g, P) { var r = P.r; P.F = PF(g, 9, 8); P.sn = []; for (var i = 0; i < floor(14 * P.q); i++) { var e = r(); P.sn.push({ s: r() * P.F.P, i: 6 + r() * 22, z: 3 + r() * 4, p: r() * TAU, v: (r() - .5) * .8 }); } P.sk = dust(P, g, P.F, floor(26 * P.q), 4, 40); },
    base: function (c, g, P) { prail(c, P.F, 1.6, "#2f7bff", "#a8e6ff", "70,170,255"); },
    dyn: function (c, g, t, P) {
      var F = P.F, W = g.w, Hh = g.h;
      c.save(); c.globalCompositeOperation = "lighter"; glow(c, W - 30, Hh - 24, 60, "90,180,255", .35); glow(c, 28, Hh - 20, 50, "90,180,255", .3); glow(c, 26, 22, 44, "90,180,255", .3); c.restore();
      cluster(c, W - 46, Hh - 7, 1.45, 1, [[-20, 14, 44, -.22], [-8, 18, 62, .05], [6, 15, 50, .3], [18, 12, 34, .55], [-30, 11, 30, -.5]]);
      cluster(c, 44, Hh - 7, 1.1, 1, [[-14, 12, 36, -.3], [-2, 15, 50, .02], [10, 12, 36, .32], [20, 9, 24, .6]]);
      cluster(c, 24, 36, 1, 1, [[0, 12, 46, -.6], [12, 11, 36, -1.05], [-6, 10, 34, -.1], [20, 9, 28, .35]]);
      var sw = ((t * .45) % 1.6) - .3; c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = .5; var gx = sw * (W + 40) - 20, gr = c.createLinearGradient(gx - 24, 0, gx + 24, 0); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(.5, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = gr; c.fillRect(0, Hh - 62, W, 62); c.restore();
      P.sn.forEach(function (o, i) { F.pt(o.s, o.i, _o); flake(c, _o.x, _o.y, o.z * 1.4, t * o.v + o.p, "rgba(235,250,255," + (.7 + .3 * sin(t * 2 + o.p)).toFixed(2) + ")", 1.1); c.save(); c.globalCompositeOperation = "lighter"; glow(c, _o.x, _o.y, o.z * 2.2, "150,215,255", .35); c.restore(); });
      c.save(); c.globalCompositeOperation = "lighter"; P.sk.forEach(function (o) { var al = .3 + .7 * (.5 + .5 * sin(t * o.v * 2 + o.p)); F.pt(o.s + t * 3, o.i, _o); glow(c, _o.x, _o.y, o.z * 1.8, "200,235,255", al * .8); }); var s = t * F.P / 6; ftrail(c, F, s, 120, 9, 2.4, "210,240,255", .8); c.restore();
    }
  });
  def("inferno", 1, 1500, "Inferno", "Lidah api menjilat tepian dan sudut, bara beterbangan", {
    init: function (g, P) {
      var r = P.r, F = PF(g, 9, 10); P.F = F; P.fl = []; for (var s = 0; s < F.P; s += 13) { F.pt(s, 0, _o); var sd = _o.nx, sy = _o.ny, hh = (sy > .5 ? 46 : sy < -.5 ? 26 : sd < -.5 ? 32 : 54) * (.5 + r() * .75); if (_o.y < g.h * .36 && _o.x < g.w * .5) hh *= .4; P.fl.push({ s: s, h: hh, w: 13 + r() * 9, p: r() * TAU, v: 2 + r() * 2 }); }
      P.em = []; for (var i = 0; i < floor(26 * P.q); i++) P.em.push({ s: r() * F.P, o: r(), v: .12 + r() * .25, p: r() * TAU });
    },
    base: function (c, g, P) { prail(c, P.F, 1.7, "#ff3d00", "#ffc040", "255,100,20"); },
    dyn: function (c, g, t, P) {
      var F = P.F; c.save(); c.globalCompositeOperation = "lighter";
      P.fl.forEach(function (o) {
        var k = .65 + .35 * sin(t * o.v + o.p), sw = sin(t * o.v * .8 + o.p) * o.w * .5, h = o.h * k; F.pt(o.s, 3, _o); c.save(); c.translate(_o.x, _o.y); c.rotate(atan2(_o.ty, _o.tx) - PI / 2 * 0);
        [[1, "255,50,0", .85], [.72, "255,150,10", .85], [.42, "255,235,140", .9]].forEach(function (q) { var w = o.w * q[0], hh = h * q[0]; c.beginPath(); c.moveTo(-w / 2, 0); c.bezierCurveTo(-w * .6, hh * .45, sw * .5 - w * .1, hh * .75, sw, hh); c.bezierCurveTo(sw * .5 + w * .15, hh * .7, w * .6, hh * .4, w / 2, 0); c.closePath(); c.fillStyle = RG(q[1], q[2]); c.fill(); });
        c.restore();
      });
      P.em.forEach(function (o) { var u = (t * o.v + o.o) % 1; F.pt(o.s, 6 + u * 40, _o); glow(c, _o.x + sin(t * 2 + o.p) * 5, _o.y, 3 * (1 - u * .6), "255,190,70", 1 - u); });
      c.restore();
    }
  });


  /* ===================== EPIC ===================== */
  def("holographic", 2, 1800, "Holographic", "Pelangi iridesen, serpih prisma di sudut, kilau menyapu", {
    init: function (g, P) { P.F = PF(g, 8, 20); P.gl = dust(P, g, P.F, floor(26 * P.q), 4, 40); },
    base: function (c, g, P) { c.save(); c.lineJoin = "round"; c.lineWidth = 5; c.strokeStyle = "rgba(5,7,18,.7)"; P.F.path(c); c.stroke(); c.restore(); },
    dyn: function (c, g, t, P) {
      var F = P.F, hasC = typeof c.createConicGradient === "function";
      function rg(off) { var gr; if (hasC) { gr = c.createConicGradient(t * .8 + off, g.w / 2, g.h / 2); for (var i = 0; i <= 8; i++) gr.addColorStop(i / 8, HUE(170 + 150 * (.5 + .5 * sin(i * .785 + t * .9)) , 100, 62, 1)); } else { gr = c.createLinearGradient(0, 0, g.w, g.h); for (var j = 0; j <= 6; j++) gr.addColorStop(j / 6, HUE(j * 60 + t * 60 + off * 50, 95, 64, 1)); } return gr; }
      c.save(); c.lineJoin = "round"; c.globalCompositeOperation = "lighter";
      c.lineWidth = 13; c.strokeStyle = rg(0); c.globalAlpha = .1; F.path(c); c.stroke();
      c.lineWidth = 7; c.globalAlpha = .22 + .06 * sin(t * 2.4); F.path(c); c.stroke();
      c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; c.lineWidth = 3; c.strokeStyle = rg(0); F.path(c); c.stroke();
      c.lineWidth = .9; c.strokeStyle = "rgba(255,255,255,.85)"; F.path(c); c.stroke(); c.restore();
      var SC = [.95, 1.3, 1.0, 1.25], HB = [190, 285, 20, 320];
      corners(c, g, function (k) {
        var big = SC[k] * (1 + .05 * sin(t * 1.8 + k * 1.3)), ph = HB[k] + t * 45;
        var fs = [[[6, 60], [22, 14], [46, 8], [30, 26]], [[6, 60], [6, 30], [22, 14], [18, 40]], [[46, 8], [74, 6], [56, 20]], [[6, 60], [10, 84], [22, 62]], [[30, 26], [46, 8], [58, 34]]];
        fs.forEach(function (q, i) {
          var tw = .62 + .38 * sin(t * 2.3 + i * 1.7 + k * 2.1);
          c.beginPath(); q.forEach(function (p, j) { j ? c.lineTo(p[0] * big, p[1] * big) : c.moveTo(p[0] * big, p[1] * big); }); c.closePath();
          var gr = c.createLinearGradient(0, 0, 60 * big, 60 * big); gr.addColorStop(0, HUE(ph + i * 50, 95, 70, .95 * (.6 + .4 * tw))); gr.addColorStop(1, HUE(ph + i * 50 + 120, 95, 56, .92 * (.6 + .4 * tw))); c.fillStyle = gr; c.fill();
          c.strokeStyle = "rgba(255,255,255," + (.35 + .4 * tw).toFixed(2) + ")"; c.lineWidth = .6; c.stroke();
        });
        c.save(); c.globalCompositeOperation = "lighter"; var f = .6 + .4 * sin(t * 3 + k * 1.4); glow(c, 14, 14, 26, "255,160,255", .35 * f); star4(c, 12, 12, 10 * f, t * .5, "rgba(255,255,255,.9)"); c.restore();
      });
      c.save(); c.globalCompositeOperation = "lighter"; var s = t * F.P / 5; ftrail(c, F, s, 120, 0, 3, "255,255,255", .85); ftrail(c, F, -s * .6 + F.P * .5, 90, 0, 2.4, "120,240,255", .7, true);
      P.gl.forEach(function (o) { var a = .5 + .5 * sin(t * 2.2 + o.p); F.pt(o.s, o.i, _o); c.save(); c.translate(_o.x, _o.y); c.rotate(t * .8 + o.p); c.beginPath(); c.moveTo(0, -o.z * 1.6); c.lineTo(o.z, 0); c.lineTo(0, o.z * 1.6); c.lineTo(-o.z, 0); c.closePath(); c.fillStyle = HUE(o.p * 57 + t * 60, 100, 72, a); c.fill(); c.restore(); });
      c.restore();
    }
  });
  def("cyberpunk", 2, 2200, "Cyberpunk", "Bingkai bersudut potong, pelat magenta-cyan, jalur sirkuit berdenyut, glitch", {
    init: function (g, P) { P.F = PF(g, 8, 26); P.F2 = PF(g, 15, 18); },
    base: function (c, g, P) { prail(c, P.F, 1.7, "#ff2bd6", "#a56bff", "255,40,210", .95); c.save(); c.lineJoin = "miter"; c.lineWidth = 1; c.strokeStyle = "rgba(0,235,255,.55)"; P.F2.path(c); c.stroke(); c.restore(); },
    dyn: function (c, g, t, P) {
      var F = P.F, gb = floor(t * 5), gl = H(gb) > .8 ? (H(gb + 1) - .5) * 8 : 0, fl = sin(t * 31) > .93 ? .55 : 1;
      c.save(); c.translate(gl, 0); c.lineCap = "butt"; c.lineJoin = "miter";
      corners(c, g, function (k) {
        var cyan = k % 2 === 0, A = cyan ? "#31e8ff" : "#ff2bd6", B = cyan ? "#ff2bd6" : "#31e8ff", Ar = cyan ? "49,232,255" : "255,43,214", pu = (.72 + .28 * sin(t * 3 + k * 1.6)) * fl;
        c.scale(1.3, 1.3);
        c.globalCompositeOperation = "lighter"; c.lineWidth = 13; c.strokeStyle = RG(Ar, .2 * pu); c.beginPath(); c.moveTo(8, 66); c.lineTo(8, 32); c.lineTo(32, 8); c.lineTo(72, 8); c.stroke();
        c.fillStyle = RG(Ar, .3 * pu); c.beginPath(); c.moveTo(8, 32); c.lineTo(32, 8); c.lineTo(50, 8); c.lineTo(8, 50); c.closePath(); c.fill();
        c.globalCompositeOperation = "source-over"; c.globalAlpha = fl;
        var gr = c.createLinearGradient(0, 70, 70, 0); gr.addColorStop(0, A); gr.addColorStop(.6, A); gr.addColorStop(1, "#ffffff");
        c.lineWidth = 6; c.strokeStyle = gr; c.beginPath(); c.moveTo(8, 66); c.lineTo(8, 32); c.lineTo(32, 8); c.lineTo(72, 8); c.stroke();
        c.lineWidth = 1.8; c.strokeStyle = B; c.beginPath(); c.moveTo(17, 60); c.lineTo(17, 37); c.lineTo(37, 17); c.lineTo(62, 17); c.stroke();
        c.lineWidth = 1; c.strokeStyle = "rgba(255,255,255,.9)"; c.beginPath(); c.moveTo(8, 64); c.lineTo(8, 32); c.lineTo(32, 8); c.lineTo(70, 8); c.stroke();
        c.fillStyle = B; c.fillRect(78, 6, 18, 4); c.fillStyle = A; c.fillRect(100, 6, 8, 4); c.fillRect(6, 72, 4, 12);
        c.fillStyle = "rgba(255,255,255," + (.4 + .6 * pu).toFixed(2) + ")"; c.fillRect(24, 12, 3, 3);
        c.globalAlpha = 1;
      });
      c.fillStyle = "rgba(0,235,255,.85)"; c.beginPath(); c.moveTo(g.w / 2 - 44, 8); c.lineTo(g.w / 2 - 36, 16); c.lineTo(g.w / 2 + 36, 16); c.lineTo(g.w / 2 + 44, 8); c.lineTo(g.w / 2 + 40, 8); c.lineTo(g.w / 2 + 33, 13); c.lineTo(g.w / 2 - 33, 13); c.lineTo(g.w / 2 - 40, 8); c.closePath(); c.fill();
      c.restore();
      c.save(); c.globalCompositeOperation = "lighter";
      var sy = ((t * .35) % 1) * (g.h + 40) - 20; var sg = c.createLinearGradient(0, sy - 14, 0, sy + 14); sg.addColorStop(0, "rgba(49,232,255,0)"); sg.addColorStop(.5, "rgba(49,232,255,.1)"); sg.addColorStop(1, "rgba(49,232,255,0)"); c.fillStyle = sg; c.fillRect(14, sy - 14, g.w - 28, 28);
      for (var i = 0; i < 9; i++) { var u = (t * .3 + i / 9) % 1, a = .35 + .65 * (.5 + .5 * sin(t * 4 + i * 2)); F.pt(u * F.P, 13, _o); c.fillStyle = i & 1 ? "rgba(255,43,214," + a.toFixed(2) + ")" : "rgba(49,232,255," + a.toFixed(2) + ")"; c.fillRect(_o.x - 2, _o.y - 2, 4, 4); }
      var s = t * F.P / 4.5; ftrail(c, F, s, 130, 0, 3, "49,232,255", .95); ftrail(c, F, -s * .7, 100, 0, 2.6, "255,43,214", .85, true); F.pt(s, 0, _o); glow(c, _o.x, _o.y, 10, "120,240,255", .95); F.pt(-s * .7, 0, _o); glow(c, _o.x, _o.y, 9, "255,90,225", .9); c.restore();
    }
  });
  def("dragon-aura", 2, 2600, "Dragon Aura", "Naga ungu di sudut kanan-atas, api violet mengalir di tepian", {
    bleed: [24, 34],
    init: function (g, P) {
      var r = P.r; P.F = PF(g, 9, 8); P.em = []; P.fl = []; var i, n = floor(40 * P.q);
      for (i = 0; i < floor(26 * P.q); i++) P.em.push({ s: r() * P.F.P, o: r(), v: .15 + r() * .25, p: r() * TAU });
      for (i = 0; i < n; i++) P.fl.push({ s: (i + r() * .6) * P.F.P / n, h: 16 + r() * 22, w: 14 + r() * 10, p: r() * TAU, v: 1.6 + r() * 2.2, k: r() < .35 });
    },
    base: function (c, g, P) { prail(c, P.F, 1.6, "#8a3dff", "#d6a8ff", "150,60,255"); },
    dyn: function (c, g, t, P) {
      var F = P.F; c.save(); c.globalCompositeOperation = "lighter"; var cols = ["170,90,255", "120,60,240", "230,130,255"], fc = ["110,40,235", "175,95,255", "240,210,255"];
      for (var i = 0; i < 10; i++) wisp(c, F, i * F.P / 10 - t * 9, 150, 3 + (i % 3) * 3, 9 + (i % 4) * 2, t, 2 + (i % 3) * .5, cols[i % 3], 1.8, .85, .07);
      P.fl.forEach(function (o) {
        var s = o.s + sin(t * .9 + o.p) * 3, hh = o.h * (.72 + .28 * sin(t * o.v + o.p)), sw = sin(t * o.v * .8 + o.p) * 5; F.pt(s, 0, _o);
        c.save(); c.translate(_o.x, _o.y); c.rotate(atan2(_o.nx, -_o.ny)); flame(c, 0, 2, o.w, hh, sw, .8, fc); c.restore();
        if (o.k) { c.save(); c.translate(_o.x, _o.y); c.rotate(atan2(_o.nx, -_o.ny) + PI); flame(c, 0, 0, o.w * .7, hh * .5, sw * .5, .45, fc); c.restore(); }
      });
      P.em.forEach(function (o) { var u = (t * o.v + o.o) % 1; F.pt(o.s, -2 - u * 30, _o); glow(c, _o.x + sin(t * 2 + o.p) * 4, _o.y, 2.8 * (1 - u * .5), "220,150,255", 1 - u); });
      for (var b = 0; b < 6; b++) { var f = .6 + .4 * sin(t * 2.5 + b); c.beginPath(); c.moveTo(g.w - 12 - b * 2, 70 + b * 14); c.bezierCurveTo(g.w - 30 + sin(t * 2 + b) * 6, 80 + b * 14, g.w - 6, 90 + b * 14, g.w - 14, 100 + b * 14); c.lineWidth = 6 - b * .5; c.strokeStyle = RG("190,110,255", .3 * f); c.stroke(); }
      c.restore();
      dragon(c, g.w - 44, 44 + sin(t * 1.6) * 1.8, 1 + .02 * sin(t * 2), t);
    }
  });
  def("celestial", 2, 3000, "Celestial", "Cincin orbit emas melingkari kotak, planet dan bola cahaya mengorbit", {
    bleed: [34, 34],
    init: function (g, P) { P.F = PF(g, 10, 10); P.sk = dust(P, g, P.F, floor(18 * P.q), 0, 16); },
    base: function (c, g, P) { prail(c, P.F, 1.6, "#2f6bff", "#9fd0ff", "60,120,255"); },
    dyn: function (c, g, t, P) {
      var F = P.F, cx = g.w / 2, cy = g.h / 2;
      var R = [[.55, .47, .5, "255,205,100", 2.2, .22], [.53, .45, -.42, "255,228,150", 1.7, -.17], [.5, .49, .05, "255,215,130", 1.1, .12]];
      function ep(i, a) { var q = R[i], rot = q[2] + .1 * sin(t * .5 + i * 2), x = q[0] * g.w * cos(a), y = q[1] * g.h * sin(a); return { x: cx + x * cos(rot) - y * sin(rot), y: cy + x * sin(rot) + y * cos(rot), rot: rot }; }
      c.save(); c.globalCompositeOperation = "lighter";
      R.forEach(function (q, i) {
        var rot = q[2] + .1 * sin(t * .5 + i * 2); c.save(); c.translate(cx, cy); c.rotate(rot);
        c.beginPath(); c.ellipse(0, 0, q[0] * g.w, q[1] * g.h, 0, 0, TAU);
        c.lineWidth = q[4] * 5; c.strokeStyle = RG(q[3], .07); c.stroke(); c.lineWidth = q[4] * 2.4; c.strokeStyle = RG(q[3], .16); c.stroke(); c.lineWidth = q[4]; c.strokeStyle = RG(q[3], i === 2 ? .5 : .9); c.stroke();
        var a0 = t * q[5] * 6; c.beginPath(); c.ellipse(0, 0, q[0] * g.w, q[1] * g.h, 0, a0, a0 + 1.3); c.lineWidth = q[4] * 1.1; c.lineCap = "round"; c.strokeStyle = "rgba(255,246,210,.7)"; c.stroke(); c.restore();
      });
      P.sk.forEach(function (o) { var al = .3 + .7 * (.5 + .5 * sin(t * o.v * 2 + o.p)), a = (o.s / F.P) * TAU + t * (.3 + (o.p % 1) * .2), e = ep(o.p > 3 ? 1 : 0, a); glow(c, e.x, e.y, o.z * 2.2, "255,215,120", al); });
      c.restore();
      [[0, .1, 10, "#fff0b0", "#d08a18", "#6a3a05", "255,200,90", 0, .3], [0, .62, 17, "#d9c4ff", "#6a3ac0", "#1a0f50", "150,110,255", 1, .22], [1, .3, 13, "#d9c4ff", "#6a3ac0", "#1a0f50", "150,110,255", 0, -.26], [1, .82, 15, "#d9c4ff", "#5b2fc0", "#140a48", "140,100,255", 0, -.2], [0, .88, 12, "#d9c4ff", "#6a3ac0", "#1a0f50", "150,110,255", 0, .25]].forEach(function (q) {
        var a = (q[1] + t * q[8] * .6) * TAU, e = ep(q[0], a); if (q[7]) orb(c, e.x, e.y, q[2], q[3], q[4], q[5], q[6], true, -.45); else orb(c, e.x, e.y, q[2], q[3], q[4], q[5], q[6]);
      });
      var s2 = (t * F.P / 5) % F.P; c.save(); c.globalCompositeOperation = "lighter"; ftrail(c, F, s2, 110, 5, 2.4, "255,215,120", .9); F.pt(s2, 5, _o); glow(c, _o.x, _o.y, 10, "255,235,170", .95); star4(c, _o.x, _o.y, 7, t, "rgba(255,255,255,.95)"); star4(c, 16, 16, 6 + 2 * sin(t * 2.5), 0, "rgba(255,245,200,.95)"); c.restore();
    }
  });

  /* ---------- bantu: sayap bulu bersudut (kerangka lokal: asal = pangkal sayap, sudut dalam derajat, 0=kanan, 270=atas) ---------- */
  var WG_TOP = [[268, 44], [250, 62], [236, 72], [222, 80], [208, 84], [194, 82], [180, 76], [166, 66], [152, 54], [138, 40]];
  var WG_BOT = [[262, 70], [250, 82], [238, 90], [226, 94], [214, 92], [202, 86], [190, 76], [178, 62], [166, 48]];
  var WG_MINI = [[196, 30], [210, 27], [224, 22], [182, 24], [168, 17]];
  function fwing(c, set, ca, cb, rim, t, sw, sc) {
    sc = sc || 1; var deg = PI / 180, row, i, n = set.length;
    for (row = 0; row < 2; row++) {
      for (i = 0; i < n; i++) {
        var q = set[i], ang = (q[0] + (row ? 5 : 0)) * deg + (sw || 0) * sin((t || 0) * 1.7 + i * .4 + row), len = q[1] * sc * (row ? .7 : 1), w = len * (row ? .15 : .17);
        c.save(); c.rotate(ang); var gr = c.createLinearGradient(0, 0, len, 0); gr.addColorStop(0, row ? cb : ca); gr.addColorStop(1, row ? ca : cb);
        c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(len * .3, -w, len * .78, -w * .8, len, 0); c.bezierCurveTo(len * .78, w * .6, len * .3, w * .75, 0, 0);
        c.globalAlpha = row ? .8 : 1; c.fillStyle = gr; c.fill(); c.globalAlpha = 1; c.lineWidth = .6; c.strokeStyle = rim; c.stroke();
        c.beginPath(); c.moveTo(len * .08, 0); c.lineTo(len * .92, 0); c.lineWidth = .5; c.strokeStyle = "rgba(255,255,255,.55)"; c.stroke(); c.restore();
      }
    }
  }
  function wingAt(c, x, y, flip, set, ca, cb, rim, t, sw, sc, rgb) {
    c.save(); c.translate(x, y); c.scale(flip, 1);
    c.save(); c.globalCompositeOperation = "lighter"; glow(c, -34 * sc, -30 * sc, 70 * sc, rgb, .32); c.restore();
    fwing(c, set, ca, cb, rim, t, sw, sc); c.restore();
  }
  /* rantai melengkung: titik kendali p0-p1-p2 (kurva kuadrat), mata rantai bergantian datar dan tegak */
  function chainCurve(c, p0, p1, p2, n, sc, t, ph) {
    for (var i = 0; i <= n; i++) {
      var u = i / n, v = 1 - u, x = v * v * p0[0] + 2 * u * v * p1[0] + u * u * p2[0], y = v * v * p0[1] + 2 * u * v * p1[1] + u * u * p2[1];
      var dx = 2 * v * (p1[0] - p0[0]) + 2 * u * (p2[0] - p1[0]), dy = 2 * v * (p1[1] - p0[1]) + 2 * u * (p2[1] - p1[1]), f = i & 1, sw = sin(t * 1.5 + i * .6 + (ph || 0)) * .5;
      c.save(); c.translate(x + sw * .6, y + sw * .6); c.rotate(atan2(dy, dx)); c.beginPath(); c.ellipse(0, 0, (f ? 3.2 : 7.4) * sc, (f ? 3.2 : 4.6) * sc, 0, 0, TAU);
      c.lineWidth = (f ? 2 : 2.6) * sc; c.strokeStyle = f ? "rgba(168,140,235,.98)" : "rgba(222,210,252,.98)"; c.stroke(); c.lineWidth = .7; c.strokeStyle = "rgba(90,40,200,.9)"; c.stroke();
      c.save(); c.globalCompositeOperation = "lighter"; c.lineWidth = 1; c.strokeStyle = "rgba(150,90,255,.35)"; c.stroke(); c.restore(); c.restore();
    }
  }
  /* petir bercabang dari titik (x,y) ke arah ang sepanjang len */
  function bolt(c, x, y, ang, len, seed, a, rgb) {
    var n = 7, px = x, py = y, j; c.save(); c.globalCompositeOperation = "lighter"; c.lineJoin = "round"; c.lineCap = "round";
    var pts = [[x, y]]; for (j = 1; j <= n; j++) { var d = len * j / n, off = (H(seed + j * 3.1) - .5) * 20 * (1 - j / (n + 2)); pts.push([x + cos(ang) * d - sin(ang) * off, y + sin(ang) * d + cos(ang) * off]); }
    c.beginPath(); pts.forEach(function (p, i) { i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); });
    c.lineWidth = 6; c.strokeStyle = RG(rgb, .16 * a); c.stroke(); c.lineWidth = 2.6; c.strokeStyle = RG(rgb, .4 * a); c.stroke(); c.lineWidth = 1; c.strokeStyle = "rgba(246,236,255," + (.95 * a).toFixed(2) + ")"; c.stroke();
    var m = pts[3]; c.beginPath(); c.moveTo(m[0], m[1]); c.lineTo(m[0] + cos(ang + .8) * len * .32 + (H(seed + 5) - .5) * 8, m[1] + sin(ang + .8) * len * .32 + (H(seed + 6) - .5) * 8);
    c.lineTo(m[0] + cos(ang + .6) * len * .5, m[1] + sin(ang + .6) * len * .5); c.lineWidth = .9; c.strokeStyle = RG("220,190,255", .85 * a); c.stroke(); c.restore();
  }
  function smoke(c, x, y, r, rgb, a) {
    var gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, "rgba(20,6,50," + (.7 * a).toFixed(2) + ")"); gr.addColorStop(.55, "rgba(40,12,90," + (.4 * a).toFixed(2) + ")"); gr.addColorStop(1, "rgba(40,12,90,0)");
    c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2); c.save(); c.globalCompositeOperation = "lighter"; glow(c, x, y, r * .9, rgb, .5 * a); c.restore();
  }

  /* ===================== LEGENDARY ===================== */
  /* Royal Gold: bingkai emas ganda, mahkota bersayap di sudut atas, sayap emas besar di sudut bawah yang menonjol keluar */
  def("royal-gold", 3, 3500, "Royal Gold", "Bingkai emas ganda, mahkota di sudut atas, sayap emas di sudut bawah", {
    bleed: [30, 44],
    init: function (g, P) { P.F = PF(g, 9, 10); P.F2 = PF(g, 15, 6); P.F3 = PF(g, 4, 12); P.sp = dust(P, g, P.F, floor(26 * P.q), 4, 50); },
    base: function (c, g, P) {
      var W = g.w, Hh = g.h; prail(c, P.F, 2.2, "#ffb42e", "#fff3b0", "255,180,50");
      c.save(); c.lineWidth = .9; c.strokeStyle = "rgba(255,225,140,.8)"; P.F2.path(c); c.stroke(); c.lineWidth = .6; c.strokeStyle = "rgba(255,210,110,.55)"; P.F3.path(c); c.stroke(); c.restore();
      c.save(); c.lineWidth = .9; c.lineCap = "round"; c.strokeStyle = "rgba(255,215,120,.75)";
      [1, -1].forEach(function (s) { var x = s > 0 ? 0 : W; c.beginPath(); c.moveTo(x + s * 16, 58); c.bezierCurveTo(x + s * 8, 92, x + s * 22, 128, x + s * 12, Hh - 120); c.stroke(); });
      c.restore();
      [[18, 20, -.5, 1], [W - 18, 20, .5, -1]].forEach(function (q) {
        c.save(); c.translate(q[0], q[1]); c.scale(q[3], 1); c.save(); c.translate(-2, 4); fwing(c, WG_MINI.map(function (m) { return [m[0] + 28, m[1] * .8]; }), "#fff0b0", "#e0902a", "rgba(255,240,170,.9)", 0, 0, .9); c.restore();
        c.rotate(q[2] * q[3]); c.save(); c.globalCompositeOperation = "lighter"; glow(c, 0, -10, 30, "255,200,90", .5); c.restore(); crown(c, 0, 6, 42, "225,30,60"); c.restore();
      });
    },
    dyn: function (c, g, t, P) {
      var F = P.F, W = g.w, Hh = g.h, rim = "rgba(255,240,170,.9)";
      c.save(); c.globalCompositeOperation = "lighter"; glow(c, W / 2, Hh - 10, 80, "255,190,70", .3 + .08 * sin(t * 2)); c.restore();
      wingAt(c, 48, Hh - 12, 1, WG_BOT, "#fff4c4", "#d27c14", rim, t, .03, 1.05, "255,190,70");
      wingAt(c, W - 48, Hh - 12, -1, WG_BOT, "#fff4c4", "#d27c14", rim, t + 1, .03, 1.05, "255,190,70");
      wingAt(c, W / 2 - 8, Hh - 4, 1, WG_MINI, "#fff4c8", "#d89a30", rim, t, .03, .9, "255,200,90");
      wingAt(c, W / 2 + 8, Hh - 4, -1, WG_MINI, "#fff4c8", "#d89a30", rim, t, .03, .9, "255,200,90");
      c.save(); c.globalCompositeOperation = "lighter"; glow(c, W / 2, Hh - 6, 22, "255,215,110", .8); star4(c, W / 2, Hh - 6, 15 + 2 * sin(t * 2.5), 0, "rgba(255,240,190,.97)"); c.restore();
      c.save(); c.globalCompositeOperation = "lighter";
      [[18, 14], [W - 18, 14]].forEach(function (q, i) { var f = max(0, sin(t * 2.4 + i * 1.7)); star4(c, q[0], q[1] - 18, 4 + 9 * f, t * .3, "rgba(255,246,200," + (.4 + .6 * f).toFixed(2) + ")"); });
      var s = t * F.P / 6; ftrail(c, F, s, 130, 0, 3, "255,230,150", .9); F.pt(s, 0, _o); glow(c, _o.x, _o.y, 10, "255,240,180", .95);
      P.sp.forEach(function (o) { var al = .5 + .5 * sin(t * 2.6 + o.p); F.pt(o.s, o.i, _o); star4(c, _o.x, _o.y, o.z * al * 1.2, t * .4, "rgba(255,235,170," + al.toFixed(2) + ")"); }); c.restore();
    }
  });
  /* Dark Matter: rantai besar ungu menjuntai di sudut, asap gelap, petir ungu menyambar keluar kotak */
  def("dark-matter", 3, 4000, "Dark Matter", "Rantai energi ungu, asap kegelapan di sudut, petir ungu menyambar", {
    bleed: [30, 30],
    init: function (g, P) { P.F = PF(g, 9, 10); P.F2 = PF(g, 15, 7); var r = P.r; P.pt = []; for (var i = 0; i < floor(30 * P.q); i++) P.pt.push({ k: floor(r() * 4), a: r() * TAU, d: 20 + r() * 50, v: .4 + r() * 1.2, z: .8 + r() * 1.8 }); },
    base: function (c, g, P) {
      var W = g.w, Hh = g.h;
      [[4, 4], [W - 4, 6], [W - 4, Hh - 4], [4, Hh - 6]].forEach(function (q, i) { smoke(c, q[0] + (q[0] < 50 ? 6 : -6), q[1] + (q[1] < 50 ? 6 : -6), 38, i & 1 ? "150,70,255" : "120,50,255", 1); });
      prail(c, P.F, 1.7, "#7a2dff", "#d0a0ff", "140,60,255");
      c.save(); c.lineWidth = .9; c.strokeStyle = "rgba(190,140,255,.75)"; P.F2.path(c); c.stroke(); c.restore();
    },
    dyn: function (c, g, t, P) {
      var F = P.F, W = g.w, Hh = g.h; c.save(); c.globalCompositeOperation = "lighter";
      [[0, 0], [W, 0], [W, Hh], [0, Hh]].forEach(function (q, i) { var f = .8 + .2 * sin(t * 1.6 + i * 1.4); glow(c, q[0], q[1], 40 * f, "120,40,255", .55); glow(c, q[0], q[1], 24 * f, "190,120,255", .45); });
      for (var i = 0; i < 10; i++) wisp(c, F, i * F.P / 10 - t * 8, 120, 3 + (i % 3) * 3, 10, t, 1.8, i & 1 ? "170,100,255" : "110,50,230", 1.7, .7, .07);
      var b = floor(t / .1), j; for (j = 0; j < 6; j++) { if (H(b + j * 5) > .6) continue; var k = j & 3, cx = k === 0 || k === 3 ? 4 : W - 4, cy = k < 2 ? 4 : Hh - 4, base = k === 0 ? 0 : k === 1 ? PI / 2 : k === 2 ? PI : PI * 1.5;
        bolt(c, cx, cy, base + PI * .25 + (H(b + j) - .5) * 1.2 + PI, 56 + H(b + j + 2) * 46, b * 3 + j, .95 - ((t % .1) / .1) * .5, "150,80,255"); }
      var b2 = floor(t / .16); for (j = 0; j < 3; j++) { if (H(b2 + j * 7) > .5) continue; arc(c, F, H(b2 + j) * F.P, 60 + H(b2 + j + 2) * 70, b2 * 3 + j, 7, .9 - ((t % .16) / .16) * .5, 2, "150,80,255"); }
      P.pt.forEach(function (o) { var u = 1 - ((t * o.v * .3 + o.a) % 1), rr = o.d * u, an = o.a + t * o.v * 2 + u * 3, cx = o.k === 0 || o.k === 3 ? 0 : W, cy = o.k < 2 ? 0 : Hh; glow(c, cx + cos(an) * rr * (cx ? -1 : 1), cy + sin(an) * rr * (cy ? -1 : 1), o.z * 2.2, "200,150,255", .3 + .6 * u); });
      c.restore();
      chainCurve(c, [2, 78], [-10, 12], [72, -1], 11, 1.5, t, 0);
      chainCurve(c, [2, 36], [-6, 40], [8, 128], 9, 1.3, t, 1);
      chainCurve(c, [W - 74, -1], [W + 8, 12], [W - 4, 70], 11, 1.5, t, 2);
      chainCurve(c, [W + 2, Hh - 92], [W + 10, Hh + 8], [W - 78, Hh + 1], 12, 1.5, t, 3);
      chainCurve(c, [78, Hh + 1], [-8, Hh + 8], [0, Hh - 74], 11, 1.5, t, 4);
    }
  });
  /* Divine Light: sayap malaikat putih-emas mencuat dari sudut atas, halo dan mahkota suci, sayap lavender di sudut bawah */
  def("divine-light", 3, 4500, "Divine Light", "Sayap malaikat putih-emas, halo dan mahkota suci, bulu cahaya berjatuhan", {
    bleed: [36, 48],
    init: function (g, P) { var r = P.r; P.F = PF(g, 9, 8); P.F2 = PF(g, 15, 5); P.fe = []; for (var i = 0; i < floor(14 * P.q); i++) P.fe.push({ x: r() * g.w, o: r(), v: .05 + r() * .08, p: r() * TAU, z: 3 + r() * 3 }); P.sp = dust(P, g, P.F, floor(22 * P.q), 4, 50); },
    base: function (c, g, P) {
      prail(c, P.F, 2, "#ffe29a", "#ffffff", "255,225,150"); c.save(); c.lineWidth = .8; c.strokeStyle = "rgba(255,240,200,.7)"; P.F2.path(c); c.stroke(); c.restore();
    },
    dyn: function (c, g, t, P) {
      var F = P.F, W = g.w, Hh = g.h, rim = "rgba(255,236,190,.9)";
      c.save(); c.globalCompositeOperation = "lighter"; glow(c, W / 2, 6, 90, "255,235,170", .35 + .1 * sin(t * 2)); c.restore();
      wingAt(c, 58, 26, 1, WG_TOP, "rgba(255,255,255,.98)", "rgba(255,240,196,.9)", rim, t, .025, .9, "255,235,170");
      wingAt(c, W - 58, 26, -1, WG_TOP, "rgba(255,255,255,.98)", "rgba(255,240,196,.9)", rim, t + 1, .025, .9, "255,235,170");
      wingAt(c, 46, Hh - 14, 1, WG_BOT, "rgba(252,248,255,.97)", "rgba(185,165,240,.88)", "rgba(235,225,255,.9)", t + 2, .03, .95, "200,180,255");
      wingAt(c, W - 46, Hh - 14, -1, WG_BOT, "rgba(252,248,255,.97)", "rgba(185,165,240,.88)", "rgba(235,225,255,.9)", t + 3, .03, .95, "200,180,255");
      wingAt(c, W / 2 - 8, Hh - 4, 1, WG_MINI, "rgba(255,255,255,.97)", "rgba(190,170,240,.85)", rim, t, .03, .9, "230,215,255");
      wingAt(c, W / 2 + 8, Hh - 4, -1, WG_MINI, "rgba(255,255,255,.97)", "rgba(190,170,240,.85)", rim, t, .03, .9, "230,215,255");
      c.save(); c.globalCompositeOperation = "lighter"; c.lineWidth = 3.4; c.strokeStyle = "rgba(255,225,150,.28)"; c.beginPath(); c.ellipse(W / 2, 4, 58, 9, 0, 0, TAU); c.stroke(); c.lineWidth = 1.3; c.strokeStyle = "rgba(255,246,214,.97)"; c.stroke(); c.restore();
      c.save(); c.translate(W / 2, -3); crown(c, 0, 0, 36, "70,150,255"); c.restore();
      c.save(); c.globalCompositeOperation = "lighter"; glow(c, W / 2, Hh - 6, 24, "255,225,150", .9); star4(c, W / 2, Hh - 6, 16 + 2 * sin(t * 2.4), 0, "rgba(255,245,210,.98)");
      for (var i = 0; i < 5; i++) wisp(c, F, i * F.P / 5 + t * 14, 110, 5 + (i % 2) * 4, 8, t, 1.5, i & 1 ? "255,236,170" : "255,255,255", 1.4, .55, .06);
      c.restore();
      P.fe.forEach(function (o) { var u = (t * o.v + o.o) % 1, x = o.x + sin(t * .8 + o.p) * 8, y = 20 + u * (Hh - 30); c.save(); c.translate(x, y); c.rotate(sin(t + o.p) * .8); c.globalAlpha = (.7 - Math.abs(u - .5)) * 1.1; c.beginPath(); c.ellipse(0, 0, o.z, o.z * .32, 0, 0, TAU); c.fillStyle = "rgba(255,248,225,.95)"; c.fill(); c.restore(); });
      c.save(); c.globalCompositeOperation = "lighter"; P.sp.forEach(function (o) { var al = .5 + .5 * sin(t * 2.6 + o.p); F.pt(o.s, o.i, _o); star4(c, _o.x, _o.y, o.z * al * 1.2, t * .4, "rgba(255,240,190," + al.toFixed(2) + ")"); }); var s = t * F.P / 6; ftrail(c, F, s, 120, 0, 2.8, "255,240,190", .9); c.restore();
    }
  });

  /* ---------- Ultimate Legend: plat kristal lebar berinti cahaya, pita neon berlapis, mahkota emas ---------- */
  var UL = {
    BL: { a: "#060d6a", b: "#2252ff", c: "#74c8ff", g: "50,120,255", o: "rgba(205,236,255,.98)", k: "120,190,255" },
    VI: { a: "#150a72", b: "#5a30ff", c: "#a98cff", g: "130,80,255", o: "rgba(232,216,255,.98)", k: "225,150,255" },
    MG: { a: "#2a0c78", b: "#9a38ff", c: "#ff8ae6", g: "240,80,235", o: "rgba(255,226,250,.98)", k: "255,130,235" },
    CY: { a: "#0a2fb4", b: "#2a8cff", c: "#d6f6ff", g: "70,215,255", o: "rgba(236,254,255,.99)", k: "215,250,255" }
  };
  /* plat kristal berfaset: pangkal (bx,by) -> ujung (tx,ty), lebar W; inti cahaya memanjang di tengah, garis tepi neon */
  function plate(c, bx, by, tx, ty, W, pal, o) {
    o = o || {}; var dx = tx - bx, dy = ty - by, L = Math.hypot(dx, dy), bend = o.bend || 0, sk = o.skew || 0, core = o.core == null ? .8 : o.core, i;
    var Tt = [0, .18, .45, .78, 1], U = [.5, .95 + sk, 1, .46, 0], D = [.58, .8 - sk, .62, .3, 0], sp = [], up = [], lo = [], md = [];
    for (i = 0; i < 5; i++) { var px = L * Tt[i], py = bend * L * Tt[i] * Tt[i]; sp.push([px, py]); up.push([px, py - W / 2 * U[i]]); lo.push([px, py + W / 2 * D[i]]); md.push([px, py - W / 4 * U[i]]); }
    var low = lo.slice(0, 4).reverse(), out = up.concat(low);
    var pth = function (a) { c.beginPath(); a.forEach(function (p, j) { j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.closePath(); };
    c.save(); c.translate(bx, by); c.rotate(atan2(dy, dx)); c.globalAlpha *= (o.ga == null ? 1 : o.ga); c.lineJoin = "round";
    c.save(); c.globalCompositeOperation = "lighter"; glow(c, L * .5, bend * L * .25, L * .5 + W * .8, pal.g, .22); c.restore();
    var gr = c.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, pal.a); gr.addColorStop(.5, pal.b); gr.addColorStop(1, pal.c);
    pth(out); c.fillStyle = gr; c.fill();
    pth(sp.concat(low)); c.fillStyle = "rgba(5,2,58,.46)"; c.fill();
    pth(up.concat(md.slice(0, 4).reverse())); c.fillStyle = "rgba(255,255,255,.11)"; c.fill();
    c.lineWidth = .5; c.strokeStyle = "rgba(255,255,255,.42)"; c.beginPath(); c.moveTo(sp[0][0] + 2, sp[0][1]); c.lineTo(sp[4][0], sp[4][1]);
    c.moveTo(up[1][0], up[1][1]); c.lineTo(sp[3][0], sp[3][1]); c.moveTo(lo[1][0], lo[1][1]); c.lineTo(sp[2][0], sp[2][1]); c.moveTo(up[2][0], up[2][1]); c.lineTo(lo[3][0], lo[3][1]); c.stroke();
    c.save(); c.globalCompositeOperation = "lighter"; c.translate(L * .42, bend * L * .18);
    c.save(); c.scale(2.7, 1); glow(c, 0, 0, W * .38, pal.k, .55 * core); c.restore(); glow(c, 0, 0, W * .2, "255,255,255", .26 * core); c.restore();
    c.save(); c.globalCompositeOperation = "lighter"; pth(out); c.lineWidth = 3; c.strokeStyle = RG(pal.g, .28); c.stroke(); c.restore();
    pth(out); c.lineWidth = .9; c.strokeStyle = pal.o; c.stroke();
    c.beginPath(); up.forEach(function (p, j) { j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.lineWidth = 1.5; c.strokeStyle = "rgba(255,255,255,.5)"; c.stroke();
    c.save(); c.globalCompositeOperation = "lighter"; glow(c, L * .98, bend * L * .96, W * .5, "255,245,255", .7); c.restore();
    c.restore();
  }
  /* kristal sengaja dibiarkan MENONJOL KELUAR dari kotak (seperti gambar referensi), tidak dipaskan ke sudut kotak.
     kerangka sudut lokal: asal = sudut kotak, +x sepanjang sisi atas/bawah, +y menuju tengah kotak, nilai negatif = di luar kotak */
  function scl(p, f) { p.tx = p.bx + (p.tx - p.bx) * f; p.ty = p.by + (p.ty - p.by) * f; p.W *= f; return p; }
  function mkd(a) { return { bx: a[0], by: a[1], tx: a[2], ty: a[3], W: a[4], pal: a[5], bend: a[6] || 0, skew: a[7] || 0, core: a[8] == null ? .8 : a[8], ga: 1 }; }
  /* [pangkalX,pangkalY, ujungX,ujungY, lebar, palet, lengkung, miring, inti] */
  var UL_TOP = [
    [24, 22, 74, -9, 13, "BL", .03, .08, .6], [14, 30, -2, 78, 11, "BL", 0, 0, .5],
    [24, 24, -10, 4, 19, "VI", .04, .05, .8], [20, 30, -7, 44, 15, "MG", -.03, .06, 1],
    [24, 18, 3, -24, 20, "BL", .04, .05, .9], [30, 17, 33, -21, 17, "VI", -.03, .06, .9],
    [22, 22, -9, -14, 15, "MG", 0, .05, 1], [38, 16, 56, -17, 10, "BL", 0, 0, .5]
  ].map(mkd).map(function (p) { return scl(p, 1.12); });
  var UL_BOT = [
    [44, 40, -8, 98, 22, "BL", .05, .06, .9], [38, 30, -10, 66, 25, "VI", .04, .07, 1], [32, 22, -12, 34, 22, "MG", .03, .05, 1],
    [46, 34, 22, 78, 13, "CY", 0, 0, .5], [26, 18, -12, 8, 14, "CY", 0, .03, .5],
    [30, 18, 2, -19, 21, "BL", -.04, .05, .8], [36, 13, 44, -21, 18, "VI", .04, .05, .7],
    [28, 20, 90, -8, 17, "BL", .03, .06, .7]
  ].map(mkd);
  function ulCluster(c, list) { list.forEach(function (p) { plate(c, p.bx, p.by, p.tx, p.ty, p.W, UL[p.pal], p); }); }
  function ulCorners(c, g, fTop, fBot) {
    [[0, 0, 1, 1, 0], [g.w, 0, -1, 1, 0], [0, g.h, 1, -1, 1], [g.w, g.h, -1, -1, 1]].forEach(function (q) { c.save(); c.translate(q[0], q[1]); c.scale(q[2], q[3]); (q[4] ? fBot : fTop)(); c.restore(); });
  }
  function polyAdd(c, F) { F.v.forEach(function (p, j) { j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.closePath(); }
  /* pita bingkai tebal berlapis: isi indigo, garis tepi luar ungu-pink, garis tepi dalam biru-cyan, garis tengah dan garis tipis */
  function ulRibbon(c, g, P) {
    var W = g.w, Hh = g.h; c.save(); c.lineJoin = "round";
    c.globalCompositeOperation = "lighter"; [[18, .05], [10, .1], [5, .2]].forEach(function (p) { c.lineWidth = p[0]; c.strokeStyle = RG("90,110,255", p[1]); P.A.path(c); c.stroke(); });
    c.globalCompositeOperation = "source-over";
    var gf = c.createLinearGradient(0, 0, W, Hh); gf.addColorStop(0, "#1538e8"); gf.addColorStop(.35, "#2a2fd8"); gf.addColorStop(.62, "#6a26f0"); gf.addColorStop(1, "#1a52f4");
    c.beginPath(); polyAdd(c, P.A); polyAdd(c, P.B); c.fillStyle = gf; c.fill("evenodd");
    c.lineWidth = 3; c.strokeStyle = "rgba(0,0,40,.4)"; P.B.path(c); c.stroke();
    var go = c.createLinearGradient(0, 0, W, Hh); go.addColorStop(0, "#5fa2ff"); go.addColorStop(.4, "#9a70ff"); go.addColorStop(.7, "#ff70ec"); go.addColorStop(1, "#66c4ff");
    c.globalCompositeOperation = "lighter"; c.lineWidth = 5; c.strokeStyle = "rgba(160,110,255,.3)"; P.A.path(c); c.stroke(); c.lineWidth = 4.2; c.strokeStyle = "rgba(90,200,255,.22)"; P.B.path(c); c.stroke(); c.globalCompositeOperation = "source-over";
    c.lineWidth = 1.9; c.strokeStyle = go; P.A.path(c); c.stroke(); c.lineWidth = .7; c.strokeStyle = "rgba(255,255,255,.85)"; P.A.path(c); c.stroke();
    var gi = c.createLinearGradient(0, Hh, W, 0); gi.addColorStop(0, "#7fe6ff"); gi.addColorStop(.5, "#a68cff"); gi.addColorStop(1, "#7fe6ff");
    c.lineWidth = 1.5; c.strokeStyle = gi; P.B.path(c); c.stroke(); c.lineWidth = .5; c.strokeStyle = "rgba(255,255,255,.8)"; P.B.path(c); c.stroke();
    c.lineWidth = .8; c.strokeStyle = "rgba(170,150,255,.55)"; P.C.path(c); c.stroke();
    c.lineWidth = .7; c.strokeStyle = "rgba(110,170,255,.5)"; P.D.path(c); c.stroke(); c.restore();
  }
  function ulTrail(c, F, s, len, w, rgb, a, rev) {
    var n = max(6, len / 4 | 0), st = len / n, px = 0, py = 0, i; c.save(); c.lineCap = "butt"; c.strokeStyle = "rgb(" + rgb + ")";
    for (i = 0; i <= n; i++) { F.pt(rev ? s + i * st : s - i * st, 0, _o); if (i) { var f = 1 - i / n; c.globalAlpha = a * f * f; c.lineWidth = w * (.35 + .65 * f); c.beginPath(); c.moveTo(px, py); c.lineTo(_o.x, _o.y); c.stroke(); } px = _o.x; py = _o.y; }
    c.restore();
  }
  /* mahkota emas runcing dengan pita ungu dan permata biru; alas tengah-bawah di (x,y) */
  function ulCrown(c, x, y, w, h) {
    var v = [[-.5, 0], [-.54, -.6], [-.39, -.38], [-.27, -.82], [-.13, -.46], [0, -1], [.13, -.46], [.27, -.82], [.39, -.38], [.54, -.6], [.5, 0]];
    c.save(); c.translate(x, y);
    c.save(); c.globalCompositeOperation = "lighter"; glow(c, 0, -h * .55, w * .95, "255,160,40", .55); glow(c, 0, -h * .6, w * .45, "255,230,150", .35); c.restore();
    c.beginPath(); v.forEach(function (p, i) { i ? c.lineTo(p[0] * w, p[1] * h) : c.moveTo(p[0] * w, p[1] * h); }); c.closePath();
    var gr = c.createLinearGradient(0, -h, 0, 0); gr.addColorStop(0, "#fff3b8"); gr.addColorStop(.3, "#ffc94a"); gr.addColorStop(.65, "#e88e1c"); gr.addColorStop(1, "#9a560c");
    c.fillStyle = gr; c.fill(); c.lineJoin = "round"; c.lineWidth = .8; c.strokeStyle = "rgba(110,55,5,.95)"; c.stroke();
    c.beginPath(); c.moveTo(0, -h * .98); c.lineTo(-w * .1, -h * .46); c.lineTo(0, -h * .3); c.lineTo(w * .1, -h * .46); c.closePath(); c.fillStyle = "rgba(255,248,205,.5)"; c.fill();
    c.beginPath(); c.moveTo(-w * .27, -h * .8); c.lineTo(-w * .2, -h * .36); c.lineTo(-w * .33, -h * .36); c.closePath(); c.fillStyle = "rgba(255,240,170,.22)"; c.fill();
    c.beginPath(); c.moveTo(w * .27, -h * .8); c.lineTo(w * .2, -h * .36); c.lineTo(w * .33, -h * .36); c.closePath(); c.fillStyle = "rgba(255,240,170,.22)"; c.fill();
    var bg = c.createLinearGradient(0, -h * .24, 0, 0); bg.addColorStop(0, "#7a3cff"); bg.addColorStop(1, "#3a1d9c"); c.fillStyle = bg; c.fillRect(-w * .5, -h * .24, w, h * .24);
    c.lineWidth = .7; c.strokeStyle = "rgba(255,226,140,.95)"; c.beginPath(); c.moveTo(-w * .5, -h * .24); c.lineTo(w * .5, -h * .24); c.moveTo(-w * .5, -.4); c.lineTo(w * .5, -.4); c.stroke();
    [[-.54, -.6], [-.27, -.82], [0, -1], [.27, -.82], [.54, -.6]].forEach(function (p) { var o = p[1] === -1 ? 2.2 : 1.6, gg = c.createRadialGradient(p[0] * w - .5, p[1] * h - .5, .2, p[0] * w, p[1] * h, o); gg.addColorStop(0, "#fffbe6"); gg.addColorStop(1, "#f0b030"); c.beginPath(); c.arc(p[0] * w, p[1] * h, o, 0, TAU); c.fillStyle = gg; c.fill(); });
    c.save(); c.translate(0, -h * .12); c.beginPath(); c.moveTo(0, -h * .13); c.lineTo(w * .05, 0); c.lineTo(0, h * .13); c.lineTo(-w * .05, 0); c.closePath();
    var gm = c.createLinearGradient(-w * .05, -h * .13, w * .05, h * .13); gm.addColorStop(0, "#e2f7ff"); gm.addColorStop(.5, "#3f8cff"); gm.addColorStop(1, "#1636c8"); c.fillStyle = gm; c.fill(); c.lineWidth = .5; c.strokeStyle = "rgba(255,255,255,.95)"; c.stroke();
    c.globalCompositeOperation = "lighter"; glow(c, 0, 0, w * .12, "120,190,255", .8); c.restore();
    [-.3, .3].forEach(function (f) { gem(c, w * f, -h * .12, w * .03, "255,90,170"); });
    c.restore();
  }
  /* hiasan tengah bawah: berlian bintang berinti putih diapit sulur daun melengkung dan garis cahaya di pita */
  function ulGem(c, x, y) {
    c.save(); c.translate(x, y); c.lineJoin = "round";
    c.save(); c.globalCompositeOperation = "lighter"; glow(c, 0, -10, 34, "90,170,255", .75); c.restore();
    c.save(); c.globalCompositeOperation = "lighter"; [-3, 0, 3].forEach(function (yy, i) { var gl = c.createLinearGradient(-64, 0, 64, 0); gl.addColorStop(0, "rgba(120,220,255,0)"); gl.addColorStop(.35, "rgba(150,230,255," + (i === 1 ? .95 : .55) + ")"); gl.addColorStop(.65, "rgba(150,230,255," + (i === 1 ? .95 : .55) + ")"); gl.addColorStop(1, "rgba(120,220,255,0)"); c.fillStyle = gl; c.fillRect(-64, yy - .5, 128, 1); }); c.restore();
    [-1, 1].forEach(function (s) {
      [[7, 1, 38, -15, 40, -6, 17, 0, 1], [5, 3, 26, -4, 30, 3, 14, 5, .7]].forEach(function (q) {
        c.beginPath(); c.moveTo(s * q[0], q[1]); c.bezierCurveTo(s * (q[0] + 10), q[1] - 4, s * (q[2] - 12), q[3] - 4, s * q[2], q[3]); c.bezierCurveTo(s * (q[4] - 4), q[5] - 2, s * q[6], q[7] + 1, s * (q[0] + 3), q[1] + 4); c.closePath();
        var lg = c.createLinearGradient(0, 0, s * q[2], q[3]); lg.addColorStop(0, "#1a3fd8"); lg.addColorStop(.6, "#27a2ff"); lg.addColorStop(1, "#d6fcff"); c.globalAlpha = q[8]; c.fillStyle = lg; c.fill();
        c.save(); c.globalCompositeOperation = "lighter"; c.lineWidth = 2.6; c.strokeStyle = "rgba(60,190,255,.3)"; c.stroke(); c.restore(); c.lineWidth = .8; c.strokeStyle = "rgba(225,250,255,.95)"; c.stroke(); c.globalAlpha = 1;
      });
    });
    c.beginPath(); c.moveTo(0, -31); c.lineTo(10, -12); c.lineTo(0, 3); c.lineTo(-10, -12); c.closePath();
    var kg = c.createLinearGradient(0, -31, 0, 3); kg.addColorStop(0, "#e8fbff"); kg.addColorStop(.45, "#4aa8ff"); kg.addColorStop(1, "#1a2fd0"); c.fillStyle = kg; c.fill();
    c.save(); c.globalCompositeOperation = "lighter"; c.lineWidth = 3; c.strokeStyle = "rgba(100,200,255,.4)"; c.stroke(); c.restore(); c.lineWidth = 1; c.strokeStyle = "rgba(235,252,255,.98)"; c.stroke();
    c.beginPath(); c.moveTo(0, -24); c.lineTo(4.5, -12); c.lineTo(0, -3); c.lineTo(-4.5, -12); c.closePath(); c.fillStyle = "rgba(255,255,255,.92)"; c.fill();
    c.beginPath(); c.moveTo(0, -31); c.lineTo(0, 3); c.moveTo(-10, -12); c.lineTo(10, -12); c.lineWidth = .5; c.strokeStyle = "rgba(255,255,255,.7)"; c.stroke();
    c.restore();
  }
  def("ultimate-legend", 3, 5000, "Ultimate Legend", "Puncak koleksi: pita neon biru-ungu, mahkota emas, plat kristal bercahaya, percikan dan kilat", {
    bleed: [24, 38],  /* kanvas melebar keluar kotak (px desain: kiri-kanan, atas-bawah) supaya kristal & mahkota menonjol keluar */
    init: function (g, P) {
      var r = P.r, W = g.w, Hh = g.h;
      P.A = PF(g, 8, 12); P.B = PF(g, 17, 6); P.C = PF(g, 12.5, 9); P.D = PF(g, 20.5, 5); P.F = P.C;
      P.sp = dust(P, g, P.C, floor(22 * P.q), -5, 5);
      P.tw = []; var tp = [[2, 2], [20, 8], [2, 30], [W - 2, 2], [W - 20, 8], [W - 2, 30], [3, Hh - 80], [W - 3, Hh - 80], [28, Hh - 62], [W - 28, Hh - 62], [W / 2, Hh - 36], [W / 2 + 13, 8], [W / 2 - 14, 6]];
      tp.forEach(function (p) { P.tw.push({ x: p[0], y: p[1], z: 2.4 + r() * 2.4, p: r() * TAU }); });
      P.cr = []; [[0, 0, 1, 1, UL_TOP], [W, 0, -1, 1, UL_TOP], [0, Hh, 1, -1, UL_BOT], [W, Hh, -1, -1, UL_BOT]].forEach(function (q, ci) {
        q[4].forEach(function (p) { if (p.core < .75) return; var f = .42; P.cr.push({ x: q[0] + q[2] * (p.bx + (p.tx - p.bx) * f), y: q[1] + q[3] * (p.by + (p.ty - p.by) * f), z: p.W * 1.5, k: UL[p.pal].k, p: r() * TAU + ci }); });
      });
      P.mt = []; for (var i = 0; i < floor(24 * P.q); i++) { var cn = i % 4, bx = cn & 1 ? W - 8 - r() * 46 : 8 + r() * 46, by = cn < 2 ? 8 + r() * 40 : Hh - 10 - r() * 40; P.mt.push({ x: bx, y: by, rg: 22 + r() * 40, v: .12 + r() * .22, o: r(), p: r() * TAU, z: 1 + r() * 1.6, c: [["255,170,245", "150,225,255", "255,255,255", "190,150,255"][floor(r() * 4)]] }); }
    },
    base: function (c, g, P) {
      var W = g.w, Hh = g.h;
      c.save(); c.globalCompositeOperation = "lighter";
      [[0, 0, "90,120,255"], [W, 0, "180,90,255"], [0, Hh, "255,90,230"], [W, Hh, "90,150,255"]].forEach(function (q) { glow(c, q[0], q[1], 64, q[2], .4); });
      glow(c, W / 2, Hh, 46, "90,160,255", .3); c.restore();
      ulRibbon(c, g, P);
      ulCorners(c, g, function () { }, function () { ulCluster(c, UL_BOT); });
      ulCorners(c, g, function () { ulCluster(c, UL_TOP); }, function () { });
      c.save(); c.translate(W / 2, Hh + 1); c.scale(1.2, 1.2); ulGem(c, 0, 0); c.restore();
      ulCrown(c, W / 2, 7, 62, 30);
    },
    dyn: function (c, g, t, P) {
      var C = P.C, W = g.w, Hh = g.h, i;
      c.save(); c.globalCompositeOperation = "lighter";
      P.cr.forEach(function (o) { var f = .5 + .5 * sin(t * 2 + o.p); glow(c, o.x, o.y, o.z * (1 + .25 * f), o.k, .2 + .22 * f); });
      glow(c, W / 2, 0, 40, "255,190,80", .2 + .1 * sin(t * 2.6)); glow(c, W / 2, Hh - 12, 30, "110,190,255", .25 + .12 * sin(t * 2.2));
      var b = floor(t / .16); for (i = 0; i < 3; i++) { if (H(b + i * 7) > .5) continue; arc(c, C, H(b + i) * C.P, 50 + H(b + i + 3) * 50, b * 2 + i, 4, .85 - ((t % .16) / .16) * .45, 0, "140,130,255"); }
      var s = t * C.P / 5; ulTrail(c, C, s, 150, 3.2, "160,225,255", .95); ulTrail(c, C, -s * .8 + C.P * .5, 120, 2.6, "255,150,255", .85, true); C.pt(s, 0, _o); glow(c, _o.x, _o.y, 10, "210,238,255", .95);
      P.sp.forEach(function (o) { var al = .5 + .5 * sin(t * 2.6 + o.p); C.pt(o.s, o.i, _o); star4(c, _o.x, _o.y, o.z * al * 1.1, t * .4, HUE(o.p * 57 + t * 60, 100, 82, al * .9)); });
      P.mt.forEach(function (o) { var u = (t * o.v + o.o) % 1, al = sin(PI * u), x = o.x + sin(t * 1.3 + o.p) * 5, y = o.y - u * o.rg; glow(c, x, y, o.z * 3.2, o.c[0], .5 * al); star4(c, x, y, o.z * (.6 + .5 * al), t * .8 + o.p, "rgba(255,255,255," + (.85 * al).toFixed(2) + ")"); });
      P.tw.forEach(function (o) { var al = max(0, sin(t * 2.1 + o.p)); al *= al; glow(c, o.x, o.y, o.z * 3.4, "200,210,255", .55 * al); star4(c, o.x, o.y, o.z * (.4 + al), 0, "rgba(255,255,255," + (.3 + .7 * al).toFixed(2) + ")"); });
      c.restore();
      var gx = -30 + ((t * .45) % 1.8) * 60; c.save(); c.translate(W / 2, 7); c.beginPath(); c.rect(-32, -30, 64, 30); c.clip(); c.globalCompositeOperation = "lighter"; c.rotate(.5); c.fillStyle = "rgba(255,255,255,.55)"; c.fillRect(gx - 2, -34, 4, 56); c.restore();
      c.save(); c.globalCompositeOperation = "lighter"; star4(c, W / 2, Hh - 14, 8 + 2.5 * sin(t * 2.4), 0, "rgba(235,250,255,.95)"); c.restore();
    }
  });

  var ORDER = ["starlight", "neon-edge", "sakura", "electric", "golden-dust", "galaxy", "ice-crystal", "inferno", "holographic", "cyberpunk", "dragon-aura", "celestial", "royal-gold", "dark-matter", "divine-light", "ultimate-legend"];
  /* kunci lama yang sudah tidak dijual: pembeli lama tetap melihat efek (dipetakan ke tema terdekat) */
  var LEGACY = { "phoenix-rebirth": "inferno" };
  /* animasi profil nyata dimatikan: gerak HANYA berjalan di jendela Preview (mode play); Toko & profil memakai gambar statis */
  var LIVE_ANIM = false;
  var TIERS = [{ n: "Basic", c: "#9ca3af", r: "100-500" }, { n: "Premium", c: "#38bdf8", r: "600-1.500" }, { n: "Epic", c: "#a855f7", r: "1.600-3.000" }, { n: "Legendary", c: "#fbbf24", r: "3.200-5.000" }];
  /* tingkat detail: makin mahal makin banyak partikel */
  var QT = [.8, 1, 1.15, 1.3];
  var STILL_T = { electric: .05, "cyberpunk": 1.3, "inferno": 1.1, "dark-matter": 2.2, "ultimate-legend": 1.9, "golden-dust": 1.4 };


  /* ---------- 16 efek memakai bingkai dari gambar acuan "Profile Card Effects" (9-slice) + animasi CSS ---------- */
  (function () { try { if (document.getElementById("rxdi-css")) return; var st = document.createElement("style"); st.id = "rxdi-css";
    var K = function (list, pre) { return list.map(function (k) { return pre.replace(/%/g, k); }).join(","); };
    var PU = ["starlight", "sakura", "galaxy", "ice-crystal", "divine-light"], GO = ["golden-dust", "celestial", "royal-gold"], FL = ["neon-edge", "cyberpunk", "electric", "dark-matter"], FM = ["inferno", "dragon-aura"], HO = ["holographic", "ultimate-legend"];
    var P = ".rxdc[data-mode=play][data-deco=%]";
    st.textContent = ".rxdc.rxdc-img{overflow:visible!important;contain:none!important}" +
      ".rxdi{position:absolute;display:block;pointer-events:none;left:calc(-26px*var(--k,1));top:calc(-45px*var(--k,1));right:calc(-26px*var(--k,1));bottom:calc(-30px*var(--k,1));border:solid transparent;border-width:calc(100px*var(--k,1)) calc(86px*var(--k,1)) calc(80px*var(--k,1)) calc(86px*var(--k,1));border-image:url(/img/deco/dragon-aura.png) 200 172 160 172 stretch}" +
      ".rxdi.g{mix-blend-mode:screen;opacity:0}" +
      "@keyframes rxdi-holo{0%,100%{filter:hue-rotate(-28deg) brightness(1)}50%{filter:hue-rotate(38deg) brightness(1.18) saturate(1.2)}}" +
      "@keyframes rxdi-holo-g{0%,100%{opacity:0;transform:translateX(0)}45%{opacity:.55}50%{opacity:.7;transform:translateX(1.5%)}}" +
      "@keyframes rxdi-cy{0%,100%{filter:brightness(1)}8%{filter:brightness(.7)}10%{filter:brightness(1.3)}12%{filter:brightness(.85)}50%{filter:brightness(1.25) saturate(1.2)}}" +
      "@keyframes rxdi-cy-g{0%,86%,100%{opacity:0;transform:none}88%{opacity:.8;transform:translateX(-1.2%) skewX(-2deg);filter:hue-rotate(150deg)}91%{opacity:.7;transform:translateX(1.4%);filter:hue-rotate(-150deg)}94%{opacity:0}50%{opacity:.35;filter:hue-rotate(40deg)}}" +
      "@keyframes rxdi-dr{0%,100%{filter:brightness(.95) saturate(1)}30%{filter:brightness(1.22) saturate(1.2)}60%{filter:brightness(1.02)}80%{filter:brightness(1.3) saturate(1.25)}}" +
      "@keyframes rxdi-dr-g{0%,100%{opacity:.15;transform:translateY(0) scaleY(1)}25%{opacity:.7;transform:translateY(-1.2%) scaleY(1.025)}55%{opacity:.3;transform:translateY(.4%) scaleY(.99)}75%{opacity:.75;transform:translateY(-1.6%) scaleY(1.03)}}" +
      "@keyframes rxdi-ce{0%,100%{filter:brightness(1) drop-shadow(0 0 2px rgba(255,200,90,.3))}50%{filter:brightness(1.22) drop-shadow(0 0 7px rgba(255,210,110,.85))}}" +
      "@keyframes rxdi-ce-g{0%,100%{opacity:.1;transform:rotate(0deg) scale(1)}50%{opacity:.6;transform:rotate(.6deg) scale(1.012)}}" +
      "@keyframes rxdi-pu{0%,100%{filter:brightness(.95)}50%{filter:brightness(1.25) saturate(1.2)}}" +
      "@keyframes rxdi-pu-g{0%,100%{opacity:0;transform:scale(1)}50%{opacity:.5;transform:scale(1.01)}}" +
      K(HO.slice(0, 1), P + " .rxdi:not(.g)") + "{animation:rxdi-holo 5s ease-in-out infinite;will-change:filter}" + K(HO.slice(0, 1), P + " .rxdi.g") + "{animation:rxdi-holo-g 3.2s ease-in-out infinite}" +
      K(HO.slice(1), P + " .rxdi:not(.g)") + "{animation:rxdi-holo 6s ease-in-out infinite;will-change:filter}" + K(HO.slice(1), P + " .rxdi.g") + "{animation:rxdi-pu-g 2.4s ease-in-out infinite}" +
      K(FL, P + " .rxdi:not(.g)") + "{animation:rxdi-cy 3.4s linear infinite;will-change:filter}" + K(FL, P + " .rxdi.g") + "{animation:rxdi-cy-g 3.4s linear infinite}" +
      K(FM, P + " .rxdi:not(.g)") + "{animation:rxdi-dr 2.6s ease-in-out infinite;will-change:filter}" + K(FM, P + " .rxdi.g") + "{transform-origin:50% 100%;animation:rxdi-dr-g 1.7s ease-in-out infinite}" +
      K(GO, P + " .rxdi:not(.g)") + "{animation:rxdi-ce 3.6s ease-in-out infinite;will-change:filter}" + K(GO, P + " .rxdi.g") + "{animation:rxdi-ce-g 4.4s ease-in-out infinite}" +
      K(PU, P + " .rxdi:not(.g)") + "{animation:rxdi-pu 3s ease-in-out infinite;will-change:filter}" + K(PU, P + " .rxdi.g") + "{animation:rxdi-pu-g 3s ease-in-out infinite}" +
      "@media (prefers-reduced-motion:reduce){.rxdi{animation:none!important}}";
    (document.head || document.documentElement).appendChild(st); } catch (e) { } })();
  var IMGK = {}; ["starlight", "neon-edge", "sakura", "electric", "golden-dust", "galaxy", "ice-crystal", "inferno", "holographic", "cyberpunk", "dragon-aura", "celestial", "royal-gold", "dark-matter", "divine-light", "ultimate-legend"].forEach(function (k) { IMGK[k] = 1; });
  function fitImg(el) { var k = clamp(min(el.clientWidth, el.clientHeight) / 200, .45, 1.9); el.style.setProperty("--k", k.toFixed(3)); }
  function mountImg(el, key) {
    var u = "url(/img/deco/" + key + ".png)";
    el.classList.add("rxdc-img"); el.style.overflow = "visible"; el.style.contain = "none";
    el.innerHTML = '<i class="rxdi" style="border-image-source:' + u + '"></i><i class="rxdi g" style="border-image-source:' + u + '"></i>';
    fitImg(el); if (window.ResizeObserver) new ResizeObserver(function () { fitImg(el); }).observe(el);
  }

  /* ---------- pemasangan ---------- */
  var items = [], io = null, ro = null, running = false;
  function radii(el, w, h) {
    var cs = getComputedStyle(el), keys = ["borderTopLeftRadius", "borderTopRightRadius", "borderBottomRightRadius", "borderBottomLeftRadius"];
    return keys.map(function (k) { var v = cs[k] || "0px"; var f = parseFloat(v) || 0; return v.indexOf("%") > -1 ? min(w, h) * f / 100 : f; });
  }
  function layout(it) {
    var el = it.el, w = el.clientWidth, h = el.clientHeight; if (w < 40 || h < 40) return false;
    var k = clamp(min(w, h) / 262, .38, 1.5), dpr = min(window.devicePixelRatio || 1, it.mode === "play" ? 2 : (LOW || it.mode === "live" ? 1.5 : 2));
    if (!it.cv) { it.cv = document.createElement("canvas"); it.cv.setAttribute("aria-hidden", "true"); el.appendChild(it.cv); it.c = it.cv.getContext("2d"); }
    var bz = it.E.bleed, bxp = bz ? bz[0] * k : 0, byp = bz ? bz[1] * k : 0;
    it.ox = bxp * dpr; it.oy = byp * dpr;
    it.cv.width = max(1, round((w + 2 * bxp) * dpr)); it.cv.height = max(1, round((h + 2 * byp) * dpr)); it.sx = dpr * k; it.w = w; it.h = h;
    if (bz) { var cs_ = it.cv.style; cs_.position = "absolute"; cs_.left = -bxp + "px"; cs_.top = -byp + "px"; cs_.width = (w + 2 * bxp) + "px"; cs_.height = (h + 2 * byp) + "px"; }
    var rad = radii(el, w, h).map(function (v) { return v / k; });
    it.g = new Geo(w / k, h / k, rad);
    it.P = { r: RNG(seedOf(it.key)), q: (it.mode === "live" && LOW ? .6 : 1) * QT[it.E.tier] };
    if (it.E.init) it.E.init(it.g, it.P);
    it.st = null;
    if (it.E.base) { it.st = document.createElement("canvas"); it.st.width = it.cv.width; it.st.height = it.cv.height; var sc = it.st.getContext("2d"); sc.setTransform(it.sx, 0, 0, it.sx, it.ox, it.oy); it.E.base(sc, it.g, it.P); }
    it.dirty = false; return true;
  }
  function round(x) { return Math.round(x); }
  /* memudarkan pinggir kanvas yang melebar keluar kotak (30% terluar) agar cahaya tidak terpotong garis tegas */
  function fadeEdges(c, cw, ch, ox, oy) {
    var fx = ox * .3, fy = oy * .3; if (fx < 1 || fy < 1) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "destination-out";
    function g(x0, y0, x1, y1, rx, ry, rw, rh) { var gr = c.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = gr; c.fillRect(rx, ry, rw, rh); }
    g(0, 0, fx, 0, 0, 0, fx, ch); g(cw, 0, cw - fx, 0, cw - fx, 0, fx, ch); g(0, 0, 0, fy, 0, 0, cw, fy); g(0, ch, 0, ch - fy, 0, ch - fy, cw, fy);
    c.restore();
  }
  function frame(it, t) {
    var c = it.c, cv = it.cv; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    if (it.st) c.drawImage(it.st, 0, 0);
    c.setTransform(it.sx, 0, 0, it.sx, it.ox, it.oy); c.save(); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; it.E.dyn(c, it.g, t, it.P); c.restore();
    if (it.E.bleed) fadeEdges(c, cv.width, cv.height, it.ox, it.oy);
  }
  function renderStill(it) { if (layout(it)) { frame(it, STILL_T[it.key] != null ? STILL_T[it.key] : 1.7); it.done = true; } }
  function mount(el) {
    if (!el || el._rxdc) return; var key = el.getAttribute("data-deco"); if (LEGACY[key]) key = LEGACY[key]; var E_ = KEY.test(key || "") && E[key]; if (!E_) return;
    var mode = el.getAttribute("data-mode") || "live";
    if (IMGK[key]) { el._rxdc = { img: true }; mountImg(el, key); return; }
    if (mode === "live" && (reduced.matches || !LIVE_ANIM)) mode = "still";
    var it = { el: el, key: key, E: E_, mode: mode, on: false, ts: 0, t0: 0, dirty: true, done: false };
    el._rxdc = it; items.push(it);
    if (E_.bleed) { el.style.overflow = "visible"; el.style.contain = "none"; }
    if (!io && window.IntersectionObserver) io = new IntersectionObserver(function (es) { es.forEach(function (e) { var i = e.target._rxdc; if (!i) return; i.on = e.isIntersecting; i.ts = 0; if (i.on) { if (i.mode === "still") { if (!i.done) renderStill(i); } else kick(); } }); }, { rootMargin: "80px" });
    if (!ro && window.ResizeObserver) ro = new ResizeObserver(function (es) { es.forEach(function (e) { var i = e.target._rxdc; if (i) { i.dirty = true; if (i.mode === "still" && i.on && i.done) renderStill(i); } }); });
    if (io) io.observe(el); else { it.on = true; if (mode === "still") renderStill(it); else kick(); }
    if (ro) ro.observe(el);
  }
  function scan(root) { (root || document).querySelectorAll(".rxdc:not([data-rxm])").forEach(function (e) { e.setAttribute("data-rxm", "1"); mount(e); }); }
  function kick() { if (!running) { running = true; requestAnimationFrame(tick); } }
  function tick(now) {
    items = items.filter(function (it) { if (it.el.isConnected) return true; if (io) io.unobserve(it.el); if (ro) ro.unobserve(it.el); it.el._rxdc = null; return false; });
    var active = 0;
    if (!document.hidden) items.forEach(function (it) {
      if (it.mode === "still" || !it.on) return; active++;
      var iv = 1000 / (it.mode === "play" ? (LOW ? 40 : 60) : LOW ? 20 : 30); if (it.ts && now - it.ts < iv - 2) return;
      if (it.dirty && !layout(it)) return; if (!it.cv) return; if (!it.t0) it.t0 = now; it.ts = now; frame(it, (now - it.t0) / 1000);
    });
    if (active || document.hidden) requestAnimationFrame(tick); else running = false;
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { items.forEach(function (i) { i.ts = 0; }); kick(); } });
  if (window.MutationObserver) new MutationObserver(function (ms) { var hit = false; ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1 && (n.classList && n.classList.contains("rxdc") || n.querySelector && n.querySelector(".rxdc"))) hit = true; }); }); if (hit) scan(); }).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState !== "loading") scan(); else document.addEventListener("DOMContentLoaded", function () { scan(); });

  /* ---------- Preview (animasi penuh, hanya saat dibuka) ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function mockInner(name, av) { var n = name || "Kamu", h = "@" + String(n).toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 18); return '<span class="rxdm-av">' + (av || "") + '</span><span class="rxdm-n">' + esc(n) + '</span><span class="rxdm-h">' + esc(h) + '</span><span class="rxdm-d">Tools terbaik untuk kebutuhan kamu!</span>'; }
  function preview(key, info) {
    var d = E[key]; if (!d) return; info = info || {}; var T = TIERS[d.tier], old = document.querySelector(".rxdp"); if (old) old.remove();
    var el = document.createElement("div"); el.className = "rxdp"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Preview " + d.name);
    el.innerHTML = '<div class="rxdp-box"><button type="button" class="rxdp-x" aria-label="Tutup"><i class="fas fa-xmark"></i></button>' +
      '<div class="rxdp-card rxdc-host"><span class="rxdc" data-deco="' + key + '" data-mode="play" aria-hidden="true"></span>' + mockInner(info.name, info.avatar) + '</div>' +
      '<div class="rxdp-cap"><b>' + esc(d.name) + '</b><span class="rxdp-t" style="--tc:' + T.c + '">' + T.n.toUpperCase() + '</span></div><p>' + esc(d.descr) + '</p></div>';
    document.body.appendChild(el);
    var close = function () { el.remove(); document.removeEventListener("keydown", kd); }, kd = function (e) { if (e.key === "Escape") close(); };
    el.addEventListener("click", function (e) { if (e.target === el || e.target.closest(".rxdp-x")) close(); }); document.addEventListener("keydown", kd);
    scan(el);
  }

  window.RXDECO = {
    keys: ORDER.slice(), TIERS: TIERS,
    has: function (k) { return KEY.test(k || "") && !!(E[k] || E[LEGACY[k]]); },
    info: function (k) { var d = E[k]; return d ? { key: k, name: d.name, tier: d.tier, tierName: TIERS[d.tier].n, color: TIERS[d.tier].c, price: d.price, descr: d.descr } : null; },
    list: function () { return ORDER.map(function (k) { return window.RXDECO.info(k); }); },
    /* kerangka tiruan kotak profil kecil untuk Toko: gambar statis */
    mock: function (key, name, av) { return RXDECO.has(key) ? '<span class="rxdm rxdc-host"><span class="rxdc" data-deco="' + key + '" data-mode="still" aria-hidden="true"></span>' + mockInner(name, av) + '</span>' : ""; },
    html: function (key, mode) { return RXDECO.has(key) ? '<span class="rxdc" data-deco="' + key + '"' + (mode ? ' data-mode="' + mode + '"' : "") + ' aria-hidden="true"></span>' : ""; },
    apply: function (host, key, mode) {
      if (!host) return; var old = host.querySelector(":scope > .rxdc"); if (old) { if (old.getAttribute("data-deco") === key) return; old.remove(); }
      host.classList.remove("rxdc-host"); var h = this.html(key, mode); if (!h) return; host.classList.add("rxdc-host"); host.insertAdjacentHTML("beforeend", h); scan(host);
    },
    preview: preview, scan: scan
  };
})();
