/* RYNTAX - Efek Profil (Profile Card Effects): 16 dekorasi 3D bercahaya di sisi, sudut & tepian KOTAK profil.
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
  (function () { try { if (document.getElementById("rxdc-css")) return; var st = document.createElement("style"); st.id = "rxdc-css"; st.textContent = "/* ===== 7. Efek Profil: dekorasi tepi kotak profil (js/rx-deco.js) ===== */\n.rxdc-host{position:relative}\n.rxdc{position:absolute;inset:0;z-index:6;pointer-events:none;border-radius:inherit;overflow:hidden;contain:strict}\n.rxdc canvas{display:block;width:100%;height:100%}\n.rxfx-host>.rxdc.rxdc,.rxdc-host>.rxdc.rxdc,.pp-sheet>.rxdc.rxdc{position:absolute;z-index:6}\n/* kotak profil mini di Toko (gambar statis) */\n.shp-prev:has(.rxdm){height:auto;min-height:0;padding:12px 9px 10px;gap:8px;align-items:stretch;justify-content:flex-start;background:radial-gradient(ellipse at 50% 0%,rgba(92,65,180,.18),transparent 62%),linear-gradient(180deg,#101116,#090a0e)}\n.rxdm{position:relative;display:block;width:100%;max-width:210px;aspect-ratio:.66;height:auto;margin:0 auto;border-radius:17px;background:linear-gradient(155deg,#20232b 0%,#111319 58%,#17151f 100%);border:1px solid rgba(255,255,255,.13);box-shadow:inset 0 1px 0 rgba(255,255,255,.06),0 8px 22px rgba(0,0,0,.28);overflow:hidden}\n.rxdm:after{content:'';position:absolute;inset:7px;border:1px solid rgba(255,255,255,.055);border-radius:11px;pointer-events:none}\n.rxdm-av{position:absolute;left:12%;top:12%;width:23%;aspect-ratio:1;height:auto;border-radius:50%;overflow:hidden;background:linear-gradient(145deg,#737987,#343946);display:block;box-shadow:0 0 0 3px rgba(255,255,255,.055)}\n.rxdm-av img,.rxdm-av span{width:100%!important;height:100%!important;display:block;border-radius:50%;object-fit:cover}\n.rxdm-n{position:absolute;left:12%;top:41%;right:10%;font-size:clamp(.64rem,2.2vw,.78rem);font-weight:800;color:#f5f6fa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.rxdm-h{position:absolute;left:12%;top:48%;right:10%;font-size:clamp(.52rem,1.8vw,.64rem);color:#aeb4c2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.rxdm-copy{position:absolute;left:12%;top:59%;right:12%;font-size:clamp(.48rem,1.65vw,.6rem);line-height:1.45;color:#aeb3bf}\n.rxdm-l{position:absolute;left:12%;right:18%;top:77%;height:3px;border-radius:3px;background:rgba(255,255,255,.17)}\n.rxdm-l.s{top:81%;right:35%;background:rgba(255,255,255,.09)}\n.rxdm-b{position:absolute;left:12%;bottom:9%;width:37%;height:4px;border-radius:5px;background:rgba(255,255,255,.14)}\n.shp-prev .rxdm{margin-top:2px}\n.shp-badge.tier{color:#fff;background:color-mix(in srgb,var(--tc) 28%,rgba(0,0,0,.55));border:1px solid color-mix(in srgb,var(--tc) 70%,transparent);text-shadow:0 0 8px var(--tc)}\n/* jendela Preview */\n.rxdp{position:fixed;inset:0;z-index:100001;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(6,7,9,.86)}\n.rxdp-box{position:relative;width:min(340px,100%);text-align:center;color:#f2f3f4}\n.rxdp-x{position:absolute;right:-4px;top:-44px;width:36px;height:36px;border-radius:50%;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.1);color:#fff;cursor:pointer}\n.rxdp-card{position:relative;height:360px;text-align:left;border-radius:26px;background:linear-gradient(180deg,#25282d,#14161a);border:1px solid rgba(255,255,255,.08)}\n.rxdp-card .rxdm-av{left:26px;top:44px;width:68px;height:68px}\n.rxdp-card .rxdm-n{left:26px;top:124px;right:26px;font-size:1.05rem}\n.rxdp-card .rxdm-l{left:26px;right:70px;top:164px;height:9px}\n.rxdp-card .rxdm-l.s{top:186px;right:130px}\n.rxdp-card .rxdm-b{left:26px;bottom:34px;width:110px;height:20px;border-radius:10px}\n.rxdp-cap{display:flex;align-items:center;justify-content:center;gap:10px;margin-top:14px;font-size:1.05rem}\n.rxdp-t{font-size:.66rem;font-weight:800;letter-spacing:.06em;padding:3px 10px;border-radius:999px;color:#fff;background:color-mix(in srgb,var(--tc) 30%,rgba(0,0,0,.5));border:1px solid color-mix(in srgb,var(--tc) 75%,transparent);text-shadow:0 0 8px var(--tc)}\n.rxdp-box p{margin:6px 0 0;font-size:.82rem;color:#b5b8bd}\n"; (document.head || document.documentElement).appendChild(st); } catch (e) { } })();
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

  var E = {};
  /* ===================== BASIC ===================== */
  E.starlight = {
    name: "Starlight", tier: 0, price: 100, descr: "Rel biru berkilau, bintang bergaris di sudut, bintang jatuh",
    init: function (g, P) { var r = P.r, n = floor(g.P / 34 * P.q); P.st = []; for (var i = 0; i < n; i++) P.st.push({ s: r() * g.P, i: 3 + r() * 10, z: 1.8 + r() * 3.2, p: r() * TAU, v: 1 + r() * 2.2 }); },
    base: function (c, g) {
      rail(c, g, 3, 2, [[0, "#8fd0ff"], [.5, "#ffffff"], [1, "#6aa8ff"]], "70,140,255"); line(c, g, 7, .6, "rgba(160,205,255,.5)");
      eachCorner(c, g, function (k) {
        var b = k === 0 || k === 2;
        c.strokeStyle = "rgba(170,210,255,.55)"; c.lineWidth = .8; c.beginPath(); c.moveTo(13, 13); c.lineTo(31, 11); c.lineTo(38, 27); c.moveTo(13, 13); c.lineTo(17, 33); c.stroke();
        ostar(c, 13, 13, b ? 14 : 9, -.25, "110,180,255"); ostar(c, 31, 11, b ? 6 : 4, .3, "110,180,255", .9); ostar(c, 17, 33, b ? 7 : 5, .1, "110,180,255", .9); spark(c, 38, 27, 3, "170,210,255");
      });
    },
    dyn: function (c, g, t, P) {
      P.st.forEach(function (o) { var a = .3 + .7 * (.5 + .5 * sin(t * o.v + o.p)); g.pt(o.s, o.i, _o); star4(c, _o.x, _o.y, o.z * (.55 + .45 * a), t * .25 + o.p, "rgba(255,255,255," + a.toFixed(2) + ")"); });
      var u = (t % 4.5) / 4.5; if (u < .4) { var h = u / .4, s = g.sTop - g.P * .1 + h * g.P * .45; trail(c, g, s, 110, 3.5, 1.8, "255,255,255", .9); g.pt(s, 3.5, _o); c.globalCompositeOperation = "lighter"; glow(c, _o.x, _o.y, 7, "190,215,255", .9); }
    }
  };
  E["neon-edge"] = {
    name: "Neon Edge", tier: 0, price: 200, descr: "Rel neon cyan-magenta, siku bersudut tajam, cahaya berlari",
    init: function () { },
    base: function (c, g) {
      rail(c, g, 3, 2, [[0, "#00f0ff"], [.5, "#9be8ff"], [1, "#00c4ff"]], "0,225,255"); neon(c, g, 7.2, .8, "255,0,200", .7);
      c.save(); c.lineCap = "square"; c.lineJoin = "miter";
      eachCorner(c, g, function () {
        [[8, .12, "0,230,255"], [4.6, .3, "0,230,255"], [2.8, 1, "190,250,255"]].forEach(function (p) { c.lineWidth = p[0]; c.strokeStyle = RG(p[2], p[1]); c.beginPath(); c.moveTo(3, 38); c.lineTo(3, 13); c.lineTo(13, 3); c.lineTo(38, 3); c.stroke(); });
        c.lineWidth = 1.2; c.strokeStyle = "rgba(255,0,200,.95)"; c.beginPath(); c.moveTo(9, 30); c.lineTo(9, 15); c.lineTo(15, 9); c.lineTo(30, 9); c.stroke();
        c.fillStyle = "rgba(255,0,200,.95)"; c.fillRect(7.5, 7.5, 4, 4); c.fillRect(42, 1.5, 3, 3); c.fillRect(1.5, 42, 3, 3);
      });
      c.restore();
    },
    dyn: function (c, g, t) {
      var f = sin(t * 41) > .93 ? .35 : 1; c.save(); c.globalCompositeOperation = "lighter";
      trail(c, g, t * g.P / 4.2, 130, 3, 3, "0,255,240", f); trail(c, g, -t * g.P / 5.6, 110, 7, 2.6, "255,0,200", f, true);
      g.pt(t * g.P / 4.2, 3, _o); glow(c, _o.x, _o.y, 9, "0,255,240", f); g.pt(-t * g.P / 5.6, 7, _o); glow(c, _o.x, _o.y, 8, "255,0,200", f); c.restore();
    }
  };
  E.sakura = {
    name: "Sakura", tier: 0, price: 300, descr: "Ranting sakura berbunga di sudut, kelopak melayang di tepian",
    init: function (g, P) { var r = P.r, n = floor(14 * P.q); P.pe = []; for (var i = 0; i < n; i++) P.pe.push({ s: r() * g.P, p: r() * TAU, v: .6 + r() * .9, z: 2.6 + r() * 2.2, i: 4 + r() * 8 }); },
    base: function (c, g) {
      rail(c, g, 3, 2, [[0, "#ff9ccb"], [.5, "#ffe3ef"], [1, "#ff8fc2"]], "255,120,190"); line(c, g, 7, .6, "rgba(255,190,220,.5)");
      eachCorner(c, g, function (k) {
        if (k === 0 || k === 2) {
          c.strokeStyle = "rgba(125,72,82,.95)"; c.lineWidth = 2; c.lineCap = "round"; c.beginPath(); c.moveTo(3, 44); c.bezierCurveTo(4, 20, 14, 7, 50, 6); c.stroke();
          c.lineWidth = 1.2; c.beginPath(); c.moveTo(12, 14); c.quadraticCurveTo(20, 25, 17, 38); c.moveTo(28, 9); c.quadraticCurveTo(35, 18, 43, 17); c.stroke();
          c.save(); c.globalCompositeOperation = "lighter"; glow(c, 18, 14, 26, "255,130,190", .35); c.restore();
          blossom(c, 14, 13, 14, .3, "rgba(255,190,214,.98)", "rgba(255,95,150,1)"); blossom(c, 32, 9, 10.5, 1, "rgba(255,205,224,.98)", "rgba(255,110,160,1)");
          blossom(c, 47, 7, 7.5, 2, "rgba(255,180,208,.98)", "rgba(255,95,150,1)"); blossom(c, 18, 38, 7.5, 0, "rgba(255,200,220,.98)", "rgba(255,110,160,1)");
        } else { [[10, 10, 5.4], [23, 6, 3.8], [7, 25, 3.8]].forEach(function (q) { c.beginPath(); c.arc(q[0], q[1], q[2], 0, TAU); c.fillStyle = "rgba(255,170,205,.95)"; c.fill(); c.beginPath(); c.arc(q[0] - 1, q[1] - 1, q[2] * .35, 0, TAU); c.fillStyle = "rgba(255,235,244,.9)"; c.fill(); }); }
      });
    },
    dyn: function (c, g, t, P) {
      P.pe.forEach(function (o) { var s = o.s + t * o.v * 14, ins = o.i + (sin(t * .8 + o.p) + 1) * 5; g.pt(s, ins, _o); petal(c, _o.x, _o.y, o.z, t * o.v * .9 + o.p, cos(t * 1.6 + o.p), "rgba(255,196,220," + (.55 + .35 * sin(o.p + t)).toFixed(2) + ")"); });
    }
  };
  E.electric = {
    name: "Electric", tier: 0, price: 500, descr: "Petir biru menyambar tepian, simpul tesla di sudut",
    init: function () { },
    base: function (c, g) {
      rail(c, g, 3, 2, [[0, "#3b82ff"], [.5, "#d4e8ff"], [1, "#2f6bff"]], "70,150,255");
      eachCorner(c, g, function () {
        c.save(); c.globalCompositeOperation = "lighter"; glow(c, 13, 13, 22, "70,150,255", .85); c.restore();
        c.beginPath(); c.arc(13, 13, 7, 0, TAU); c.strokeStyle = "rgba(150,205,255,.9)"; c.lineWidth = 1.4; c.stroke();
        c.beginPath(); c.arc(13, 13, 4.2, 0, TAU); c.fillStyle = "rgba(240,248,255,.98)"; c.fill();
        c.strokeStyle = "rgba(190,225,255,.95)"; c.lineWidth = 1.2; c.lineJoin = "round"; c.beginPath(); c.moveTo(19, 13); c.lineTo(26, 8); c.lineTo(30, 14); c.lineTo(40, 9); c.moveTo(13, 19); c.lineTo(8, 26); c.lineTo(14, 30); c.lineTo(9, 40); c.stroke();
      });
    },
    dyn: function (c, g, t) {
      var b = floor(t / .2), age = (t - b * .2) / .2;
      c.save(); c.globalCompositeOperation = "lighter"; c.lineJoin = "round";
      for (var i = 0; i < 4; i++) {
        var sd = b * 7.3 + i * 3.1, s = H(sd) * g.P, len = 60 + H(sd + 1) * 120, n = len / 9 | 0, a = (1 - age * .7) * (H(sd + 2) > .25 ? 1 : .3);
        for (var pass = 0; pass < 2; pass++) {
          c.beginPath(); for (var j = 0; j <= n; j++) { g.pt(s + j * 9, 4 + (H(sd + j * 1.7) - .5) * 14, _o); j ? c.lineTo(_o.x, _o.y) : c.moveTo(_o.x, _o.y); }
          c.lineWidth = pass ? 1.1 : 3.6; c.strokeStyle = pass ? RG("235,245,255", a) : RG("60,140,255", a * .38); c.stroke();
        }
        g.pt(s, 4, _o); glow(c, _o.x, _o.y, 8, "120,190,255", a);
      }
      eachCorner(c, g, function (k) { var f = .55 + .45 * sin(t * 13 + k * 2); glow(c, 13, 13, 16, "130,200,255", f * .7); }); c.restore();
    }
  };

  /* ===================== PREMIUM ===================== */
  E["golden-dust"] = {
    name: "Golden Dust", tier: 1, price: 600, descr: "Rel emas berkilau, ukiran melengkung di sudut, serbuk emas beterbangan",
    init: function (g, P) { var r = P.r, n = floor(52 * P.q); P.du = []; for (var i = 0; i < n; i++) P.du.push({ s: r() * g.P, i: 2 + r() * 17, z: .8 + r() * 2, p: r() * TAU, v: .6 + r() * 1.8, d: (r() - .3) * 6 }); },
    base: function (c, g) {
      rail(c, g, 3, 2.3, GOLD3, "255,200,80"); line(c, g, 7.4, .6, "rgba(255,225,140,.55)");
      eachCorner(c, g, function () {
        c.save(); c.lineCap = "round"; c.lineJoin = "round";
        [[7, .1], [4.4, .22]].forEach(function (p) { c.lineWidth = p[0]; c.strokeStyle = RG("255,200,80", p[1]); c.beginPath(); c.moveTo(42, 5); c.bezierCurveTo(16, 3, 5, 13, 5, 42); c.stroke(); });
        c.strokeStyle = lgrad(c, { w: 50, h: 50 }, GOLD3); c.lineWidth = 2.4; c.beginPath(); c.moveTo(42, 5); c.bezierCurveTo(16, 3, 5, 13, 5, 42); c.stroke();
        c.lineWidth = 1.4; c.beginPath(); c.moveTo(30, 11); c.bezierCurveTo(18, 10, 11, 17, 11, 30); c.stroke();
        c.lineWidth = 1.5; c.beginPath(); c.arc(17, 17, 4.6, PI * .15, TAU * .86); c.stroke();
        c.restore();
        spark(c, 9, 9, 5, "255,215,110"); spark(c, 42, 5, 2.6, "255,225,140"); spark(c, 5, 42, 2.6, "255,225,140"); spark(c, 24, 20, 2, "255,235,170", .8);
      });
    },
    dyn: function (c, g, t, P) {
      c.save(); c.globalCompositeOperation = "lighter";
      P.du.forEach(function (o) {
        var a = .25 + .75 * (.5 + .5 * sin(t * o.v * 1.6 + o.p)), s = o.s + t * o.v * 5; g.pt(s, o.i + sin(t * .7 + o.p) * 3 + o.d * .2, _o);
        glow(c, _o.x, _o.y, o.z * 2.6, "255,205,90", a * .75); if (o.z > 1.9 && a > .7) star4(c, _o.x, _o.y, o.z * 1.8, t * .3 + o.p, "rgba(255,248,210," + a.toFixed(2) + ")");
      });
      var s2 = t * g.P / 6; trail(c, g, s2, 120, 3, 3, "255,225,140", .85); g.pt(s2, 3, _o); glow(c, _o.x, _o.y, 9, "255,235,170", .9); c.restore();
    }
  };
  E.galaxy = {
    name: "Galaxy", tier: 1, price: 1000, descr: "Nebula ungu, galaksi spiral di sudut, planet bercincin mengorbit",
    init: function (g, P) { var r = P.r; P.dots = []; for (var i = 0; i < floor(40 * P.q); i++) P.dots.push({ s: r() * g.P, i: 2 + r() * 14, z: .6 + r() * 1.4, p: r() * TAU }); },
    base: function (c, g, P) {
      c.save(); c.globalCompositeOperation = "lighter"; var r = RNG(77), cl = ["139,92,246", "59,130,246", "236,72,153"];
      for (var i = 0; i < 30; i++) { g.pt(r() * g.P, 6, _o); glow(c, _o.x, _o.y, 16 + r() * 18, cl[i % 3], .16); } c.restore();
      rail(c, g, 3, 2.2, [[0, "#8b5cf6"], [.5, "#3b82f6"], [1, "#ec4899"]], "150,110,255"); line(c, g, 7, .6, "rgba(220,200,255,.6)");
    },
    dyn: function (c, g, t, P) {
      P.dots.forEach(function (o) { g.pt(o.s, o.i, _o); c.fillStyle = "rgba(255,255,255," + (.35 + .65 * (.5 + .5 * sin(t * 1.8 + o.p))).toFixed(2) + ")"; c.beginPath(); c.arc(_o.x, _o.y, o.z, 0, TAU); c.fill(); });
      eachCorner(c, g, function (k) {
        c.save(); c.translate(18, 18); c.rotate(t * (k & 1 ? -.5 : .5));
        c.globalCompositeOperation = "lighter"; glow(c, 0, 0, 24, "130,90,255", .45);
        for (var a = 0; a < 3; a++) for (var j = 0; j < 22; j++) { var ang = a * TAU / 3 + j * .34, rr = 2 + j * 1.1; c.fillStyle = (j % 3 ? "rgba(200,170,255," : "rgba(255,170,220,") + (1 - j / 26).toFixed(2) + ")"; c.beginPath(); c.arc(cos(ang) * rr, sin(ang) * rr, 1.1 + (22 - j) * .04, 0, TAU); c.fill(); }
        c.restore();
      });
      var s1 = t * g.P / 11, s2 = -t * g.P / 16 + g.P / 2; c.save(); c.globalCompositeOperation = "lighter"; trail(c, g, s1, 70, 8, 3, "150,120,255", .8); trail(c, g, s2, 60, 12, 2.4, "255,150,210", .7, true); c.restore();
      g.pt(s1, 8, _o); planet(c, _o.x, _o.y, 5.4, "#c4b5fd", "#4c1d95", -.4, t);
      g.pt(s2, 12, _o); planet(c, _o.x, _o.y, 3.8, "#fbcfe8", "#9d174d", .5, t);
    }
  };
  E["ice-crystal"] = {
    name: "Ice Crystal", tier: 1, price: 1300, descr: "Gugusan kristal es di sudut, kepingan salju, salju turun",
    init: function (g, P) { var r = P.r, s = 0; P.sh = []; while (s < g.P) { s += 18 + r() * 16; P.sh.push({ s: s, h: 5 + r() * 8, w: 5 + r() * 4 }); } P.sn = []; for (var i = 0; i < floor(18 * P.q); i++) P.sn.push({ x: r() < .5 ? 0 : 1, i: 2 + r() * 12, o: r() * 600, v: 10 + r() * 14, p: r() * TAU }); },
    base: function (c, g, P) {
      rail(c, g, 3, 2.3, [[0, "#ffffff"], [.5, "#7dd3fc"], [1, "#e0f7ff"]], "130,220,255");
      var a = {}, b = {}, m = {}, t = {};
      P.sh.forEach(function (o) {
        g.pt(o.s - o.w / 2, 1.5, a); var ax = a.x, ay = a.y; g.pt(o.s + o.w / 2, 1.5, b); var bx = b.x, by = b.y; g.pt(o.s, 1.5, m); var mx = m.x, my = m.y; g.pt(o.s, 1.5 + o.h, t);
        c.beginPath(); c.moveTo(ax, ay); c.lineTo(t.x, t.y); c.lineTo(mx, my); c.closePath(); c.fillStyle = "rgba(225,247,255,.92)"; c.fill();
        c.beginPath(); c.moveTo(mx, my); c.lineTo(t.x, t.y); c.lineTo(bx, by); c.closePath(); c.fillStyle = "rgba(90,175,235,.8)"; c.fill();
      });
      eachCorner(c, g, function (k) {
        c.save(); c.globalCompositeOperation = "lighter"; glow(c, 16, 16, 30, "110,200,255", .4); c.restore();
        var big = k === 0 || k === 2, s = big ? 1 : .7, la = "rgba(235,250,255,.96)", lb = "rgba(150,215,250,.9)", ra = "rgba(110,190,245,.92)", rb = "rgba(40,110,190,.9)";
        shard(c, 8, 44 * s, 10 * s, 36 * s, -.1, la, lb, ra, rb); shard(c, 18, 40 * s, 9 * s, 26 * s, .5, la, lb, ra, rb); shard(c, 44 * s, 8, 10 * s, 36 * s, PI / 2 + .1, la, lb, ra, rb); shard(c, 40 * s, 18, 9 * s, 26 * s, PI / 2 - .5, la, lb, ra, rb);
        spark(c, 8, 8, 4, "200,240,255");
      });
    },
    dyn: function (c, g, t, P) {
      eachCorner(c, g, function (k) { flake(c, 28, 28, 9, t * .25 * (k & 1 ? -1 : 1), "rgba(235,250,255,.95)", 1); flake(c, 46, 14, 5, -t * .4, "rgba(190,235,255,.85)", .8); flake(c, 14, 46, 5, t * .4, "rgba(190,235,255,.85)", .8); });
      c.save(); c.globalCompositeOperation = "lighter"; var s = t * g.P / 6; trail(c, g, s, 140, 2.4, 3.4, "200,240,255", .8); g.pt(s, 2.4, _o); glow(c, _o.x, _o.y, 9, "220,245,255", .9);
      P.sn.forEach(function (o) { var y = (o.o + t * o.v) % g.h, x = (o.x ? g.w - o.i : o.i) + sin(t + o.p) * 2; glow(c, x, y, 3, "230,248,255", .85); }); c.restore();
    }
  };
  E.inferno = {
    name: "Inferno", tier: 1, price: 1500, descr: "Lidah api menjilat tepian dan sudut, bara beterbangan",
    init: function (g, P) { var r = P.r; P.fl = []; var i, x, y;
      for (x = 26; x < g.w - 20; x += 12) P.fl.push({ x: x, y: g.h - 2, w: 11 + r() * 5, h: 16 + r() * 14, p: r() * TAU, v: 2 + r() * 2 });
      for (y = g.h * .36; y < g.h - 30; y += 22) { P.fl.push({ x: 3, y: y, w: 8, h: 10 + r() * 8, p: r() * TAU, v: 2 + r() * 2 }); P.fl.push({ x: g.w - 3, y: y, w: 8, h: 10 + r() * 8, p: r() * TAU, v: 2 + r() * 2 }); }
      for (x = 34; x < g.w - 30; x += 38) P.fl.push({ x: x, y: 2, w: 8, h: -9, p: r() * TAU, v: 2.6 });
      P.fl.push({ x: 9, y: 40, w: 15, h: 28, p: 1, v: 2.4 }, { x: g.w - 9, y: 40, w: 15, h: 28, p: 2, v: 2.2 }, { x: 12, y: g.h - 2, w: 16, h: 30, p: 3, v: 2.1 }, { x: g.w - 12, y: g.h - 2, w: 16, h: 30, p: 4, v: 2.5 }); P.em = [];
      for (i = 0; i < floor(26 * P.q); i++) { var e = r(); P.em.push({ x: e < .5 ? 20 + r() * (g.w - 40) : (e < .75 ? 4 + r() * 8 : g.w - 4 - r() * 8), y: e < .5 ? g.h : g.h * (.45 + r() * .5), o: r(), v: .25 + r() * .3, p: r() * TAU }); } },
    base: function (c, g) { rail(c, g, 3, 2.4, [[0, "#ff3d00"], [.5, "#ffc040"], [1, "#ff3d00"]], "255,100,20"); line(c, g, 7, .7, "rgba(255,130,40,.6)"); },
    dyn: function (c, g, t, P) {
      P.fl.forEach(function (o) { var k = .65 + .35 * sin(t * o.v + o.p); flame(c, o.x, o.y, o.w, o.h * k, sin(t * o.v * .8 + o.p) * o.w * .35, .95); });
      c.save(); c.globalCompositeOperation = "lighter"; P.em.forEach(function (o) { var u = (t * o.v + o.o) % 1; glow(c, o.x + sin(t * 2 + o.p) * 6, o.y - u * 70, 3.4 * (1 - u * .6), "255,190,70", 1 - u); }); c.restore();
    }
  };

  /* ===================== EPIC ===================== */
  E.holographic = {
    name: "Holographic", tier: 2, price: 1800, descr: "Pelangi iridesen, serpih prisma di sudut, kilau menyapu",
    init: function (g, P) { var r = P.r; P.gl = []; for (var i = 0; i < floor(30 * P.q); i++) P.gl.push({ s: r() * g.P, i: 3 + r() * 12, z: 1.5 + r() * 2.5, p: r() * TAU, h: r() * 360 }); },
    base: function (c, g) { line(c, g, 3, 5.4, "rgba(5,7,18,.88)"); },
    dyn: function (c, g, t, P) {
      var hasC = typeof c.createConicGradient === "function", cx = g.w / 2, cy = g.h / 2;
      function stroke(ins, w, off, a) {
        var gr; if (hasC) { gr = c.createConicGradient(t * .9 + off, cx, cy); for (var i = 0; i <= 8; i++) gr.addColorStop(i / 8, HUE(i * 45 + t * 40, 95, 66, 1)); }
        else { gr = c.createLinearGradient(0, 0, g.w, g.h); for (var j = 0; j <= 6; j++) gr.addColorStop(j / 6, HUE(j * 60 + t * 60 + off * 50, 95, 66, 1)); }
        line(c, g, ins, w, gr, a);
      }
      c.save(); c.globalCompositeOperation = "lighter"; stroke(3, 8, 0, .12); stroke(3, 5, 0, .22); c.restore();
      stroke(3, 3.4, 0, 1); line(c, g, 2.3, .9, "rgba(255,255,255,.85)"); stroke(7.2, 1, 1.5, .55);
      eachCorner(c, g, function (k) {
        var facets = [[4, 48, 10, 6], [4, 36, 22, 4], [4, 24, 34, 3]];
        for (var i = 0; i < 7; i++) { c.beginPath(); c.moveTo(3, 3); c.lineTo(8 + i * 7, 2.5 + i * .6); c.lineTo(2.5 + i * .6, 8 + i * 7); c.closePath(); c.fillStyle = HUE(t * 50 + k * 60 + i * 38, 92, 66, .5 - i * .05); c.fill(); c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = .5; c.stroke(); }
        c.save(); c.globalCompositeOperation = "lighter"; glow(c, 12, 12, 24, HUE(0, 0, 0, 0) && "170,130,255", .35); c.restore();
        c.beginPath(); c.moveTo(34, 3); c.lineTo(46, 3); c.lineTo(40, 13); c.closePath(); c.fillStyle = HUE(t * 60 + k * 90 + 120, 95, 68, .85); c.fill();
        c.beginPath(); c.moveTo(3, 34); c.lineTo(3, 46); c.lineTo(13, 40); c.closePath(); c.fillStyle = HUE(t * 60 + k * 90 + 220, 95, 68, .85); c.fill();
      });
      var s = t * g.P / 5; c.save(); c.globalCompositeOperation = "lighter"; trail(c, g, s, 120, 3, 3.2, "255,255,255", .85);
      P.gl.forEach(function (o) { var a = .5 + .5 * sin(t * 2.2 + o.p); g.pt(o.s, o.i, _o); c.save(); c.translate(_o.x, _o.y); c.rotate(t * .8 + o.p); c.beginPath(); c.moveTo(0, -o.z); c.lineTo(o.z, o.z); c.lineTo(-o.z, o.z); c.closePath(); c.fillStyle = HUE(o.h + t * 70, 95, 70, a); c.fill(); c.restore(); }); c.restore();
    }
  };
  E.cyberpunk = {
    name: "Cyberpunk", tier: 2, price: 2200, descr: "Bingkai bersudut potong, jalur sirkuit berdenyut, glitch RGB",
    init: function (g, P) { var r = P.r; P.tr = []; for (var i = 0; i < 14; i++) { var s0 = r() * g.P, len = 80 + r() * 120, pts = [{ s: s0, i: 9 }], s = s0, ins = 9; while (s - s0 < len) { s += 14 + r() * 20; pts.push({ s: s, i: ins }); ins = ins > 11 ? 9 : 15; pts.push({ s: s + 6, i: ins }); s += 6; } P.tr.push({ s0: s0, len: s - s0, pts: pts, ph: r() }); } },
    base: function (c, g, P) {
      c.lineJoin = "miter";
      [[7, .1, "0,230,255"], [4.2, .25, "0,230,255"]].forEach(function (p) { c.lineWidth = p[0]; c.strokeStyle = RG(p[2], p[1]); chamPath(c, g, 3, 16); c.stroke(); });
      c.lineWidth = 2.4; c.strokeStyle = "rgba(10,14,36,.95)"; chamPath(c, g, 3, 16); c.stroke(); c.lineWidth = 1.7; c.strokeStyle = lgrad(c, g, [[0, "#00f0ff"], [.5, "#6aa8ff"], [1, "#00f0ff"]]); chamPath(c, g, 3, 16); c.stroke();
      c.lineWidth = .8; c.strokeStyle = "rgba(255,0,170,.65)"; chamPath(c, g, 6.8, 14); c.stroke();
      c.lineCap = "butt"; c.lineWidth = 3.4; c.strokeStyle = "rgba(0,240,255,1)";
      eachCorner(c, g, function () { c.beginPath(); c.moveTo(2, 42); c.lineTo(2, 17); c.lineTo(17, 2); c.lineTo(42, 2); c.stroke(); c.lineWidth = 1.4; c.strokeStyle = "rgba(255,0,170,.95)"; c.beginPath(); c.moveTo(8, 34); c.lineTo(8, 19); c.lineTo(19, 8); c.lineTo(34, 8); c.stroke(); c.lineWidth = 3.4; c.strokeStyle = "rgba(0,240,255,1)"; c.fillStyle = "rgba(255,0,170,.95)"; c.fillRect(6, 6, 5, 5); c.fillRect(46, 1, 4, 4); c.fillRect(1, 46, 4, 4); });
      c.strokeStyle = "rgba(0,240,255,.45)"; c.lineWidth = 1; c.beginPath(); for (var x = 56; x < g.w - 56; x += 9) { c.moveTo(x, 10); c.lineTo(x, 13.5); c.moveTo(x, g.h - 10); c.lineTo(x, g.h - 13.5); } c.stroke();
      c.lineWidth = 1; c.strokeStyle = "rgba(0,240,255,.6)"; P.tr.forEach(function (o) { c.beginPath(); o.pts.forEach(function (p, i) { g.pt(p.s, p.i, _o); i ? c.lineTo(_o.x, _o.y) : c.moveTo(_o.x, _o.y); }); c.stroke(); g.pt(o.pts[o.pts.length - 1].s, o.pts[o.pts.length - 1].i, _o); c.fillStyle = "rgba(255,0,170,.9)"; c.fillRect(_o.x - 1.8, _o.y - 1.8, 3.6, 3.6); });
    },
    dyn: function (c, g, t, P) {
      c.save(); c.globalCompositeOperation = "lighter";
      P.tr.forEach(function (o) { var u = (t * .45 + o.ph) % 1, s = o.s0 + u * o.len, i = 9, j; for (j = 1; j < o.pts.length; j++) if (s <= o.pts[j].s) { var a = o.pts[j - 1], b = o.pts[j], f = (s - a.s) / max(.001, b.s - a.s); i = a.i + (b.i - a.i) * f; break; } g.pt(s, i, _o); glow(c, _o.x, _o.y, 6, "0,240,255", .95); });
      var gb = floor(t * 5); if (H(gb) > .78) { var dx = 3 + H(gb + 1) * 3; c.lineWidth = 1.4; c.strokeStyle = "rgba(0,240,255,.8)"; c.save(); c.translate(-dx, 0); chamPath(c, g, 3, 16); c.stroke(); c.restore(); c.strokeStyle = "rgba(255,0,170,.8)"; c.save(); c.translate(dx, 0); chamPath(c, g, 3, 16); c.stroke(); c.restore(); }
      var sc = (t * .35) % 1; g.pt(sc * g.P, 3, _o); glow(c, _o.x, _o.y, 10, "255,0,170", .8); c.restore();
    }
  };
  E["dragon-aura"] = {
    name: "Dragon Aura", tier: 2, price: 2600, descr: "Naga ungu di sudut, sisik berkilau di tepian, aura api violet menyala",
    init: function (g, P) { var r = P.r; P.au = []; for (var i = 0; i < floor(34 * P.q); i++) P.au.push({ s: r() * g.P, o: r(), v: .16 + r() * .18, z: 7 + r() * 9 }); },
    base: function (c, g) {
      rail(c, g, 3, 2.4, [[0, "#c084fc"], [.5, "#7c3aed"], [1, "#e879f9"]], "170,90,255");
      for (var s = 0; s < g.P; s += 8) atEdge(c, g, s, 5.4, function () { c.beginPath(); c.arc(0, 0, 5.2, 0, PI); var gr = c.createLinearGradient(0, 0, 0, 5.2); gr.addColorStop(0, "#7b2ff0"); gr.addColorStop(1, "#1d0a45"); c.fillStyle = gr; c.fill(); c.strokeStyle = "rgba(225,190,255,.75)"; c.lineWidth = .7; c.stroke(); });
      eachCorner(c, g, function (k) {
        c.save(); c.globalCompositeOperation = "lighter"; glow(c, 16, 16, 28, "150,60,255", .5); c.restore();
        for (var h = 0; h < 2; h++) { c.save(); if (h) { c.rotate(PI / 2); c.scale(1, -1); } c.beginPath(); c.moveTo(6, 5); c.bezierCurveTo(22, -2, 42, 3, 56, 16); c.bezierCurveTo(40, 10, 22, 12, 8, 15); c.closePath();
          var gr = c.createLinearGradient(6, 0, 56, 15); gr.addColorStop(0, "#f3e0ff"); gr.addColorStop(.5, "#a855f7"); gr.addColorStop(1, "#3b0f80"); c.fillStyle = gr; c.fill(); c.strokeStyle = "rgba(25,5,60,.9)"; c.lineWidth = .9; c.stroke();
          c.strokeStyle = "rgba(255,240,255,.7)"; c.lineWidth = .7; c.beginPath(); c.moveTo(9, 8); c.bezierCurveTo(24, 3, 40, 7, 52, 15); c.stroke(); c.restore(); }
        gem(c, 14, 14, 5, "255,70,170");
      });
      /* kepala naga di sudut kanan-atas */
      c.save(); c.translate(g.w - 10, 12); c.scale(.92, .92);
      c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-14, -2, -30, 2, -46, 10); c.bezierCurveTo(-52, 16, -56, 24, -50, 30); c.bezierCurveTo(-44, 28, -38, 22, -30, 24); c.bezierCurveTo(-22, 34, -12, 40, 0, 38); c.closePath();
      var hg = c.createLinearGradient(-56, 0, 0, 40); hg.addColorStop(0, "#f0d9ff"); hg.addColorStop(.45, "#9b4dff"); hg.addColorStop(1, "#2a0a63"); c.fillStyle = hg; c.fill(); c.strokeStyle = "rgba(20,4,50,.95)"; c.lineWidth = 1; c.stroke();
      c.beginPath(); c.moveTo(-14, 4); c.bezierCurveTo(-18, -4, -30, -6, -42, -4); c.bezierCurveTo(-32, 0, -26, 4, -22, 12); c.closePath(); c.fillStyle = "#d9b3ff"; c.fill(); c.stroke();
      c.beginPath(); c.moveTo(-30, 9); c.lineTo(-40, 14); c.lineTo(-30, 15); c.closePath(); c.fillStyle = "#ff3fa0"; c.fill();
      c.save(); c.globalCompositeOperation = "lighter"; glow(c, -33, 14, 7, "255,80,190", .9); c.restore(); c.beginPath(); c.arc(-33, 13.5, 1.6, 0, TAU); c.fillStyle = "#fff"; c.fill(); c.restore();
    },
    dyn: function (c, g, t, P) {
      c.save(); c.globalCompositeOperation = "lighter";
      P.au.forEach(function (o) { var u = (t * o.v + o.o) % 1; g.pt(o.s + sin(t + o.o * 9) * 8, 2 + u * 26, _o); glow(c, _o.x, _o.y, o.z * (.6 + u * .6), u < .5 ? "170,70,255" : "255,70,190", (1 - u) * .46); });
      var s = t * 170; trail(c, g, s, 90, 5, 2.4, "235,190,255", .85); g.pt(s, 5, _o); glow(c, _o.x, _o.y, 9, "220,150,255", .9);
      eachCorner(c, g, function (k) { glow(c, 14, 14, 11 + 3 * sin(t * 3 + k), "200,60,255", .6); }); c.restore();
    }
  };
  E.celestial = {
    name: "Celestial", tier: 2, price: 3000, descr: "Bulan sabit & bintang di sudut, cincin orbit emas, planet mengorbit",
    init: function (g, P) { var r = P.r; P.st = []; for (var i = 0; i < floor(32 * P.q); i++) P.st.push({ s: r() * g.P, i: 3 + r() * 11, z: 1.5 + r() * 2.6, p: r() * TAU, v: 1 + r() * 2 }); },
    base: function (c, g) {
      rail(c, g, 3, 1.8, GOLD3, "255,215,120"); line(c, g, 6.4, 1.1, "rgba(120,160,255,.9)", .85); line(c, g, 9.6, .5, "rgba(255,225,150,.6)", .5);
      eachCorner(c, g, function (k) {
        c.save(); c.globalCompositeOperation = "lighter"; glow(c, 21, 21, 30, "120,150,255", .35); c.restore();
        c.strokeStyle = "rgba(255,225,150,.65)"; c.lineWidth = .7; c.beginPath(); c.ellipse(21, 21, 18, 18, 0, 0, TAU); c.stroke(); c.strokeStyle = "rgba(130,170,255,.65)"; c.beginPath(); c.ellipse(21, 21, 26, 9.5, .6, 0, TAU); c.stroke();
        if (k === 0 || k === 2) { c.save(); c.translate(21, 21); c.rotate(-.5); c.beginPath(); c.arc(0, 0, 12, -PI / 2, PI / 2, true); c.bezierCurveTo(11, 6, 11, -6, 0, -12); var gr = c.createLinearGradient(-12, -12, 6, 12); gr.addColorStop(0, "#fff3b8"); gr.addColorStop(1, "#d9a42a"); c.fillStyle = gr; c.fill(); c.strokeStyle = "rgba(255,255,255,.7)"; c.lineWidth = .6; c.stroke(); c.restore(); spark(c, 32, 12, 3, "255,235,170"); }
        else { starN(c, 21, 21, 13, 4.6, 8, 0); var g2 = c.createRadialGradient(21, 21, 1, 21, 21, 13); g2.addColorStop(0, "#fff"); g2.addColorStop(1, "#e8b53a"); c.fillStyle = g2; c.fill(); }
      });
      [g.sTop, g.sBottom].forEach(function (s, i) { atEdge(c, g, s, 9, function () { c.rotate(i ? PI : 0); starN(c, 0, 0, 8, 3.2, 8, 0); c.fillStyle = "#ffd978"; c.fill(); c.beginPath(); c.arc(0, 0, 12, 0, TAU); c.strokeStyle = "rgba(255,225,150,.75)"; c.lineWidth = .8; c.stroke(); }); });
    },
    dyn: function (c, g, t, P) {
      P.st.forEach(function (o) { var a = .3 + .7 * (.5 + .5 * sin(t * o.v + o.p)); g.pt(o.s, o.i, _o); star4(c, _o.x, _o.y, o.z * (.5 + .5 * a), t * .2, (o.p > 3 ? "rgba(255,225,150," : "rgba(170,200,255,") + a.toFixed(2) + ")"); });
      eachCorner(c, g, function (k) { var a = t * 1.1 + k; star4(c, 21 + cos(a) * 18, 21 + sin(a) * 18, 3.4, a, "rgba(255,245,200,.95)"); });
      c.save(); c.globalCompositeOperation = "lighter"; var s = t * g.P / 7; trail(c, g, s, 190, 4, 3.2, "255,215,120", .9); g.pt(s, 4, _o); glow(c, _o.x, _o.y, 11, "255,235,170", .95);
      var s2 = -t * g.P / 11 + g.P / 3; trail(c, g, s2, 90, 9, 2, "150,190,255", .7, true); c.restore();
      g.pt(s2, 9, _o); planet(c, _o.x, _o.y, 3.6, "#bcd2ff", "#2a3f9a", .4, t);
      var s3 = t * g.P / 15 + g.P * .6; g.pt(s3, 5, _o); planet(c, _o.x, _o.y, 3, "#ffe2a0", "#b26b10", -.3, t);
    }
  };

  /* ===================== LEGENDARY ===================== */
  E["royal-gold"] = {
    name: "Royal Gold", tier: 3, price: 3500, descr: "Emas timbul berukir, mutiara, mahkota & sayap emas di sudut",
    init: function (g, P) { var r = P.r; P.dust = []; for (var i = 0; i < floor(22 * P.q); i++) P.dust.push({ s: r() * g.P, o: r(), v: .1 + r() * .2 }); },
    base: function (c, g) {
      var gold = lgrad(c, g, GOLD3); rail(c, g, 3, 3.4, GOLD3, "255,200,80"); line(c, g, 8.4, 1.3, gold, .95); line(c, g, 8.4, .4, "rgba(255,255,235,.8)");
      for (var s = 6; s < g.P; s += 12) { g.pt(s, 13, _o); var gr = c.createRadialGradient(_o.x - .8, _o.y - .8, .2, _o.x, _o.y, 2.8); gr.addColorStop(0, "#fff"); gr.addColorStop(1, "#cdb68a"); c.beginPath(); c.arc(_o.x, _o.y, 2.5, 0, TAU); c.fillStyle = gr; c.fill(); }
      c.strokeStyle = "rgba(240,200,90,.85)"; c.lineWidth = 1.1;
      for (s = 20; s < g.P; s += 30) atEdge(c, g, s, 18, function () { c.beginPath(); c.moveTo(-9, 0); c.bezierCurveTo(-5, -4, -1, 4, 0, 0); c.bezierCurveTo(1, -4, 5, 4, 9, 0); c.stroke(); });
      eachCorner(c, g, function (k) {
        if (k > 1) { wing(c, 7, 46, 82 * PI / 180, "rgba(255,244,200,.97)", "rgba(220,150,40,.85)", 9); }
        c.strokeStyle = gold; c.lineWidth = 2.6; c.lineCap = "round"; c.beginPath(); c.moveTo(3, 46); c.bezierCurveTo(3, 12, 12, 3, 46, 3); c.stroke();
        c.lineWidth = 1.3; c.beginPath(); c.moveTo(8, 38); c.bezierCurveTo(9, 19, 19, 9, 38, 8); c.stroke();
        gem(c, 14, 14, 5.4, k > 1 ? "40,110,235" : "220,25,50"); gem(c, 33, 8, 3.4, "30,185,110"); gem(c, 8, 33, 3.4, "170,60,240");
      });
      crown(c, 30, 40, 26, "225,30,60"); crown(c, g.w - 30, 40, 26, "225,30,60");
      [g.sTop, g.sBottom].forEach(function (s) { g.pt(s, 4, _o); gem(c, _o.x, _o.y, 4, "225,25,55"); });
    },
    dyn: function (c, g, t, P) {
      c.save(); c.globalCompositeOperation = "lighter"; var s = t * g.P / 5.5; trail(c, g, s, 150, 3, 4, "255,240,170", .85); g.pt(s, 3, _o); glow(c, _o.x, _o.y, 10, "255,245,200", .9);
      P.dust.forEach(function (o) { var u = (t * o.v + o.o) % 1; g.pt(o.s, 4 + u * 18, _o); glow(c, _o.x, _o.y, 3, "255,225,140", (1 - u) * .8); });
      eachCorner(c, g, function (k) { var a = .5 + .5 * sin(t * 2.4 + k * 1.7); star4(c, 14, 14, 9 * a, t * .5, "rgba(255,255,255," + (.4 + .5 * a).toFixed(2) + ")"); }); c.restore();
    }
  };
  E["dark-matter"] = {
    name: "Dark Matter", tier: 3, price: 4000, descr: "Lubang hitam di sudut, rantai energi, partikel tersedot spiral",
    init: function (g, P) { var r = P.r; P.pa = []; for (var i = 0; i < floor(12 * P.q); i++) P.pa.push({ o: r(), a: r() * TAU, v: .2 + r() * .15 }); P.wi = []; for (i = 0; i < floor(14 * P.q); i++) P.wi.push({ s: r() * g.P, p: r() * TAU, v: .3 + r() * .5 }); },
    base: function (c, g) {
      for (var i = 0; i < 6; i++) line(c, g, i * 1.8, 3.6, "rgba(8,0,22,.9)", .16 - i * .02);
      rail(c, g, 3, 2.4, [[0, "#7c3aed"], [.5, "#e040fb"], [1, "#7c3aed"]], "170,70,255"); line(c, g, 7, .7, "rgba(0,220,255,.45)");
      /* rantai energi di sisi kiri & kanan bawah */
      c.lineWidth = 1.6; c.strokeStyle = "rgba(170,120,255,.85)";
      [[g.sLeft - 20, -1], [g.sRight + 20, 1]].forEach(function (a) { for (var k = 0; k < 9; k++) atEdge(c, g, a[0] + (a[1] > 0 ? -1 : 1) * k * 9 * a[1] * -1, 9, function () { c.beginPath(); c.ellipse(0, 0, 5.4, 2.7, 0, 0, TAU); c.stroke(); }); });
      eachCorner(c, g, function (k) { var gr = c.createRadialGradient(20, 20, 2, 20, 20, 19); gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(.65, "rgba(15,0,35,.95)"); gr.addColorStop(1, "rgba(80,20,160,0)"); c.beginPath(); c.arc(20, 20, 19, 0, TAU); c.fillStyle = gr; c.fill(); c.beginPath(); c.arc(20, 20, 9.5, 0, TAU); c.fillStyle = "#000"; c.fill(); c.strokeStyle = "rgba(210,130,255,.95)"; c.lineWidth = 1.2; c.stroke(); });
    },
    dyn: function (c, g, t, P) {
      c.save(); c.globalCompositeOperation = "lighter";
      eachCorner(c, g, function (k) {
        c.save(); c.translate(20, 20); c.rotate(.45);
        var gr = c.createLinearGradient(-24, 0, 24, 0); gr.addColorStop(0, "rgba(255,120,40,.2)"); gr.addColorStop(.5, "rgba(255,230,180,.95)"); gr.addColorStop(1, "rgba(160,60,255,.25)"); c.strokeStyle = gr; c.lineWidth = 2.8; c.beginPath(); c.ellipse(0, 0, 22, 7, 0, 0, TAU); c.stroke();
        c.restore();
        P.pa.forEach(function (o) { var u = (t * o.v + o.o + k * .13) % 1, rr = 36 * (1 - u) + 5, an = o.a + u * TAU * 3 * (k & 1 ? -1 : 1); glow(c, 20 + cos(an) * rr, 20 + sin(an) * rr * .85, 2.8, u > .6 ? "255,230,255" : "180,110,255", sin(PI * u)); });
        var ru = ((t + k * 1.2) % 4.8) / 4.8; c.strokeStyle = RG("170,100,255", (1 - ru) * .5); c.lineWidth = 1.2; c.beginPath(); c.arc(20, 20, 9 + ru * 42, 0, TAU); c.stroke();
      });
      P.wi.forEach(function (o) { c.beginPath(); for (var j = 0; j <= 7; j++) { g.pt(o.s + j * 9, 5 + 3.5 * sin(t * o.v * 2 + j * .8 + o.p) + 2, _o); j ? c.lineTo(_o.x, _o.y) : c.moveTo(_o.x, _o.y); } c.strokeStyle = "rgba(150,70,255,.4)"; c.lineWidth = 2; c.stroke(); });
      c.restore();
    }
  };
  E["divine-light"] = {
    name: "Divine Light", tier: 3, price: 4500, descr: "Sayap malaikat di sudut, halo & mahkota suci, sinar dan bulu cahaya jatuh",
    init: function (g, P) { var r = P.r; P.fe = []; for (var i = 0; i < floor(15 * P.q); i++) P.fe.push({ x: r() < .5 ? 0 : 1, i: 3 + r() * 11, o: r() * 700, v: 14 + r() * 16, p: r() * TAU, z: 4 + r() * 3 }); P.gl = []; for (i = 0; i < floor(22 * P.q); i++) P.gl.push({ s: r() * g.P, i: 3 + r() * 12, p: r() * TAU, z: 2 + r() * 3 }); },
    base: function (c, g) {
      rail(c, g, 3, 2.6, [[0, "#ffffff"], [.5, "#ffe9a8"], [1, "#ffffff"]], "255,235,170"); line(c, g, 7.4, .6, "rgba(255,245,210,.9)", .5);
      eachCorner(c, g, function (k) { wing(c, 8, k < 2 ? 54 : 38, 84 * PI / 180, "rgba(255,255,255,.97)", "rgba(255,214,120,.78)", 8); gem(c, 11, 11, 3.8, "255,236,160"); });
      var cx = g.w / 2; c.save(); c.translate(cx, 15);
      c.globalCompositeOperation = "lighter"; glow(c, 0, 0, 40, "255,225,130", .35); c.globalCompositeOperation = "source-over";
      [[4.6, .18], [2.8, .4]].forEach(function (p) { c.lineWidth = p[0]; c.strokeStyle = RG("255,215,110", p[1]); c.beginPath(); c.ellipse(0, 0, 24, 6.4, 0, 0, TAU); c.stroke(); });
      c.lineWidth = 1.6; c.strokeStyle = "rgba(255,247,215,.98)"; c.beginPath(); c.ellipse(0, 0, 24, 6.4, 0, 0, TAU); c.stroke(); c.restore();
      crown(c, cx, 16, 22, "255,70,140");
    },
    dyn: function (c, g, t, P) {
      c.save(); c.globalCompositeOperation = "lighter";
      eachCorner(c, g, function (k) { for (var i = 0; i < 4; i++) { var a = (12 + i * 20 + sin(t * .6 + k + i) * 8) * PI / 180; c.save(); c.translate(7, 7); c.rotate(a); var gr = c.createLinearGradient(0, 0, 96, 0); gr.addColorStop(0, "rgba(255,240,190,.1)"); gr.addColorStop(1, "rgba(255,240,190,0)"); c.beginPath(); c.moveTo(0, 0); c.lineTo(96, -7); c.lineTo(96, 7); c.closePath(); c.fillStyle = gr; c.fill(); c.restore(); } });
      var br = .6 + .4 * sin(t * 1.6); neon(c, g, 3, 1, "255,235,170", br * .6);
      var cx = g.w / 2; for (var i = 0; i < 5; i++) { var an = PI * (.2 + i * .15) + sin(t + i) * .05; c.save(); c.translate(cx, 15); c.rotate(an); var rg = c.createLinearGradient(0, 0, 60, 0); rg.addColorStop(0, "rgba(255,240,190,.22)"); rg.addColorStop(1, "rgba(255,240,190,0)"); c.beginPath(); c.moveTo(0, 0); c.lineTo(60, -4); c.lineTo(60, 4); c.closePath(); c.fillStyle = rg; c.fill(); c.restore(); }
      P.gl.forEach(function (o) { var a = .5 + .5 * sin(t * 2.4 + o.p); g.pt(o.s, o.i, _o); star4(c, _o.x, _o.y, o.z * a, t * .3, "rgba(255,250,220," + a.toFixed(2) + ")"); });
      c.restore();
      P.fe.forEach(function (o) { var y = (o.o + t * o.v) % (g.h + 20) - 10, x = (o.x ? g.w - o.i : o.i) + sin(t * 1.1 + o.p) * 5; petal(c, x, y, o.z, sin(t + o.p) * .7, cos(t * 1.7 + o.p), "rgba(255,252,236,.82)"); });
    }
  };
  E["ultimate-legend"] = {
    name: "Ultimate Legend", tier: 3, price: 5000, descr: "Puncak koleksi: rel pelangi, kristal & sayap emas, mahkota, orb, petir dan ledakan bintang",
    init: function (g, P) { var r = P.r; P.sp = []; for (var i = 0; i < floor(44 * P.q); i++) P.sp.push({ s: r() * g.P, i: 2 + r() * 14, p: r() * TAU, z: 1.6 + r() * 3 }); },
    base: function (c, g) {
      line(c, g, 3, 6, "rgba(5,7,24,.9)");
      eachCorner(c, g, function (k) {
        c.save(); c.globalCompositeOperation = "lighter"; glow(c, 20, 20, 40, k & 1 ? "90,110,255" : "170,90,255", .45); c.restore();
        wing(c, 7, 46, 82 * PI / 180, "rgba(255,248,215,.96)", "rgba(255,170,60,.72)", 9);
        shard(c, 10, 56, 13, 52, -.12, "rgba(190,230,255,.97)", "rgba(80,140,255,.92)", "rgba(110,70,255,.95)", "rgba(30,20,120,.95)");
        shard(c, 56, 10, 13, 52, PI / 2 + .12, "rgba(190,230,255,.97)", "rgba(80,140,255,.92)", "rgba(110,70,255,.95)", "rgba(30,20,120,.95)");
        shard(c, 22, 48, 9, 30, .5, "rgba(230,200,255,.97)", "rgba(150,100,255,.92)", "rgba(110,70,255,.95)", "rgba(30,20,120,.95)");
      });
      var gold = lgrad(c, g, GOLD3);
      [g.w * .3, g.w * .7].forEach(function (x) { c.beginPath(); c.arc(x, 4, 0, 0, TAU); });
      crown(c, g.w / 2, 24, 30, "225,30,60");
      for (var s = 40; s < g.P - 20; s += 38) { g.pt(s, 9, _o); gem(c, _o.x, _o.y, 2.6, ["225,30,60", "40,120,240", "30,190,120", "170,60,240"][(s / 38 | 0) % 4]); }
    },
    dyn: function (c, g, t, P) {
      var hasC = typeof c.createConicGradient === "function", gr;
      if (hasC) { gr = c.createConicGradient(t * .8, g.w / 2, g.h / 2); for (var i = 0; i <= 8; i++) gr.addColorStop(i / 8, HUE(i * 45 + t * 50, 100, 62, 1)); } else gr = lgrad(c, g, [[0, "#ff4d4d"], [.33, "#ffd84d"], [.66, "#4dd2ff"], [1, "#ff4d4d"]]);
      c.save(); c.globalCompositeOperation = "lighter"; line(c, g, 3, 9, gr, .13); line(c, g, 3, 5.4, gr, .25); c.restore();
      line(c, g, 3, 3.4, gr, 1); line(c, g, 2.2, .9, "rgba(255,255,255,.9)", .9); line(c, g, 7.4, 1.2, gr, .8);
      eachCorner(c, g, function (k) { c.save(); c.translate(21, 21); c.rotate(t * .7 * (k & 1 ? -1 : 1)); starN(c, 0, 0, 15, 9, 8, 0); c.strokeStyle = "rgba(255,235,160,.95)"; c.lineWidth = 1.1; c.stroke(); c.rotate(-t * 1.4 * (k & 1 ? -1 : 1)); starN(c, 0, 0, 9.5, 5.8, 6, 0); c.strokeStyle = "rgba(160,235,255,.95)"; c.stroke(); c.restore(); });
      c.save(); c.globalCompositeOperation = "lighter";
      [["255,70,70", 4.2, 2.4], ["255,215,80", -5.4, 5.6], ["80,210,255", 7, 9]].forEach(function (o) { var s = t * g.P / o[1]; trail(c, g, s, 120, o[2] + 2, 3, o[0], .9, o[1] < 0); g.pt(s, o[2] + 2, _o); glow(c, _o.x, _o.y, 10, o[0], 1); });
      var b = floor(t / .22), age = (t - b * .22) / .22; for (var a = 0; a < 2; a++) { var sd = b * 5.7 + a * 2.3, s0 = H(sd) * g.P, n = 12; c.beginPath(); for (var j = 0; j <= n; j++) { g.pt(s0 + j * 9, 5 + (H(sd + j) - .5) * 12, _o); j ? c.lineTo(_o.x, _o.y) : c.moveTo(_o.x, _o.y); } c.lineWidth = 1.3; c.strokeStyle = RG("255,240,170", (1 - age * .7) * .9); c.stroke(); }
      for (var q = 0; q < 2; q++) { var bb = floor(t / 1.7 + q * .5), ag = (t / 1.7 + q * .5) - bb; g.pt(H(bb * 3 + q) * g.P, 7, _o); var rr = 4 + ag * 22; glow(c, _o.x, _o.y, rr, "255,230,150", 1 - ag); star4(c, _o.x, _o.y, rr, 0, RG("255,255,255", 1 - ag)); }
      P.sp.forEach(function (o) { var al = .5 + .5 * sin(t * 2.6 + o.p); g.pt(o.s, o.i, _o); star4(c, _o.x, _o.y, o.z * al, t * .4, HUE(o.p * 57 + t * 60, 100, 75, al)); });
      c.restore();
    }
  };

  /* ===== Skin v2: bingkai tebal bercahaya + ornamen besar (mirip gambar Profile Card Effects) ===== */
  (function () {
    var TH = {
      starlight: ["70,140,255", "#2f6bff", "#9fd0ff"], "neon-edge": ["0,200,255", "#00c8ff", "#d040ff"], sakura: ["255,80,200", "#ff4fc4", "#ffb0e8"], electric: ["60,130,255", "#3a7bff", "#bfe0ff"],
      "golden-dust": ["255,170,40", "#ffb02e", "#fff0a0"], galaxy: ["150,80,255", "#7b4dff", "#c9a0ff"], "ice-crystal": ["60,170,255", "#3aa9ff", "#c8f0ff"], inferno: ["255,80,20", "#ff4a14", "#ffc040"],
      holographic: ["80,200,255", "#59c8ff", "#ff7ad9"], cyberpunk: ["190,70,255", "#b846ff", "#2ee6ff"], "dragon-aura": ["150,60,255", "#8a3dff", "#d6a8ff"], celestial: ["255,190,70", "#ffbe46", "#fff0b0"],
      "royal-gold": ["255,180,50", "#ffb42e", "#fff3b0"], "dark-matter": ["140,60,255", "#7a2dff", "#d0a0ff"], "divine-light": ["255,225,150", "#ffe29a", "#ffffff"], "ultimate-legend": ["110,120,255", "#6f7cff", "#ffd870"]
    };
    function thick(c, g, k) {
      var t = TH[k], w = 4.2;
      c.save(); c.globalCompositeOperation = "lighter";
      line(c, g, 5, w * 6, RG(t[0], .07)); line(c, g, 5, w * 3.4, RG(t[0], .14)); line(c, g, 5, w * 1.9, RG(t[0], .3));
      c.globalCompositeOperation = "source-over";
      var gr = lgrad(c, g, [[0, t[1]], [.5, t[2]], [1, t[1]]]);
      line(c, g, 5, w, gr, .95); line(c, g, 5, w * .3, "rgba(255,255,255,.9)");
      line(c, g, 15, 1.1, RG(t[0], .6)); line(c, g, 20, .6, RG(t[0], .3));
      var ig = c.createRadialGradient(g.w / 2, g.h / 2, g.w * .42, g.w / 2, g.h / 2, g.w * .72); ig.addColorStop(0, RG(t[0], 0)); ig.addColorStop(1, RG(t[0], .12));
      c.globalCompositeOperation = "lighter"; g.path(c, 0); c.fillStyle = ig; c.fill(); c.restore();
    }
    function big(k, fn) { var E0 = E[k], ob = E0.base; E0.base = function (c, g, P) { thick(c, g, k); if (ob) ob(c, g, P); if (fn) fn(c, g, P); }; }
    function cry(c, x, y, w, h, a, A, B) { shard(c, x, y, w, h, a, "rgba(235,250,255,.97)", A, B, "rgba(20,80,200,.9)"); }
    function wingBig(c, x, y, sc, flip, a, b) { c.save(); c.translate(x, y); c.scale(flip * sc, sc); wing(c, 7, 70, 1.15, a, b); c.restore(); }
    Object.keys(TH).forEach(function (k) { big(k); });
    big("electric", function (c, g) { c.save(); c.globalCompositeOperation = "lighter"; c.lineCap = "round"; c.lineJoin = "round"; var r = RNG(7); for (var j = 0; j < 14; j++) { var s = r() * g.P; c.beginPath(); for (var n = 0; n < 7; n++) { g.pt(s + n * 8, 3 + (r() - .3) * 20, _o); n ? c.lineTo(_o.x, _o.y) : c.moveTo(_o.x, _o.y); } c.lineWidth = 3.4; c.strokeStyle = "rgba(60,130,255,.3)"; c.stroke(); c.lineWidth = 1.1; c.strokeStyle = "rgba(225,240,255,.95)"; c.stroke(); } c.restore(); });
    big("inferno", function (c, g) { c.save(); c.globalCompositeOperation = "lighter"; var r = RNG(11); for (var s = 0; s < g.P; s += 11) { g.pt(s, 3, _o); var h = 14 + r() * 26; flame(c, _o.x, _o.y, 13, h, (r() - .5) * 8, .9); c.save(); } c.restore(); c.restore(); });
    big("ice-crystal", function (c, g) { cry(c, g.w - 34, g.h - 6, 18, 56, .12, "rgba(110,200,255,.95)", "rgba(40,120,255,.9)"); cry(c, g.w - 16, g.h - 6, 14, 40, .35, "rgba(150,220,255,.95)", "rgba(60,150,255,.9)"); cry(c, g.w - 54, g.h - 6, 12, 30, -.3, "rgba(150,220,255,.95)", "rgba(60,150,255,.9)"); cry(c, 14, 40, 12, 36, -.5, "rgba(150,220,255,.95)", "rgba(60,150,255,.9)"); cry(c, 30, 26, 11, 30, .7, "rgba(150,220,255,.95)", "rgba(60,150,255,.9)"); });
    big("galaxy", function (c, g) { c.save(); c.globalCompositeOperation = "lighter"; glow(c, g.w - 26, 36, 54, "150,80,255", .45); c.restore(); planet(c, g.w - 26, 36, 14, "#d9b0ff", "#5b2bd0", -.35, 0); planet(c, 12, g.h * .48, 9, "#c9a0ff", "#4a1fb0", .3, 0); planet(c, g.w - 30, g.h - 46, 10, "#b890ff", "#4a1fb0", -.2, 0); });
    big("golden-dust", function (c, g) { c.save(); c.globalCompositeOperation = "lighter"; var r = RNG(5); for (var i = 0; i < 70; i++) { g.pt(r() * g.P, 3 + r() * 12, _o); glow(c, _o.x, _o.y, 2 + r() * 4, "255,200,80", .5 + r() * .5); } c.restore(); ostar(c, 14, g.h * .72, 11, .2, "255,200,80", 1.2); });
    big("sakura", function (c, g) { var r = RNG(3); [[22, 24, 17], [52, 12, 10], [14, 54, 9], [g.w - 40, g.h - 24, 18], [g.w - 16, g.h - 52, 11], [g.w - 60, g.h - 12, 11]].forEach(function (p) { blossom(c, p[0], p[1], p[2] * 1.5, r() * 6, "rgba(255,120,200,.96)", "rgba(255,230,120,.95)"); }); });
    big("dragon-aura", function (c, g) { c.save(); c.globalCompositeOperation = "lighter"; var x = g.w - 40, y = 30; glow(c, x, y, 56, "170,80,255", .6); c.globalCompositeOperation = "source-over"; c.fillStyle = "rgba(170,100,255,.95)"; c.strokeStyle = "rgba(240,210,255,.95)"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x - 30, y + 18); c.bezierCurveTo(x - 24, y - 6, x - 8, y - 18, x + 14, y - 14); c.lineTo(x + 30, y - 24); c.lineTo(x + 24, y - 6); c.lineTo(x + 32, y + 2); c.bezierCurveTo(x + 14, y + 10, x + 4, y + 22, x - 14, y + 26); c.closePath(); c.fill(); c.stroke(); c.fillStyle = "#fff"; c.beginPath(); c.arc(x + 6, y - 3, 2, 0, TAU); c.fill(); [[-6, -16], [4, -22]].forEach(function (h) { c.beginPath(); c.moveTo(x + h[0], y + h[1]); c.lineTo(x + h[0] - 8, y + h[1] - 14); c.lineTo(x + h[0] + 5, y + h[1] - 4); c.fill(); }); c.restore(); });
    big("celestial", function (c, g) { planet(c, g.w - 14, 14, 12, "#fff0b0", "#c07a10", -.3, 0); planet(c, 18, g.h - 40, 12, "#e8d0ff", "#6a3ac0", .3, 0); planet(c, g.w - 24, g.h - 40, 9, "#ffe0a0", "#b06a10", .2, 0); });
    big("royal-gold", function (c, g) { wingBig(c, 4, g.h - 54, 1, 1, "rgba(255,235,160,.96)", "rgba(210,140,30,.85)"); wingBig(c, g.w - 4, g.h - 54, 1, -1, "rgba(255,235,160,.96)", "rgba(210,140,30,.85)"); crown(c, 18, 22, 26); crown(c, g.w - 18, 22, 26); });
    big("divine-light", function (c, g) { wingBig(c, 2, 8, 1.2, 1, "rgba(255,255,255,.97)", "rgba(255,210,120,.8)"); wingBig(c, g.w - 2, 8, 1.2, -1, "rgba(255,255,255,.97)", "rgba(255,210,120,.8)"); wingBig(c, 6, g.h - 52, .9, 1, "rgba(255,255,255,.95)", "rgba(255,200,110,.8)"); wingBig(c, g.w - 6, g.h - 52, .9, -1, "rgba(255,255,255,.95)", "rgba(255,200,110,.8)"); crown(c, g.w / 2, 18, 30, "255,200,80"); });
    big("dark-matter", function (c, g) { [[16, g.h - 16], [g.w - 16, 16]].forEach(function (p) { c.save(); c.globalCompositeOperation = "lighter"; glow(c, p[0], p[1], 40, "140,60,255", .7); c.globalCompositeOperation = "source-over"; c.beginPath(); c.arc(p[0], p[1], 9, 0, TAU); c.fillStyle = "#05010c"; c.fill(); c.lineWidth = 2; c.strokeStyle = "rgba(200,150,255,.95)"; c.stroke(); c.restore(); }); });
    big("holographic", function (c, g) { eachCorner(c, g, function (k) { shard(c, 8, 44, 12, 44, -.1, "rgba(200,255,255,.97)", "rgba(80,200,255,.9)", "rgba(255,120,220,.95)", "rgba(80,40,200,.9)"); shard(c, 44, 8, 12, 44, PI / 2 + .1, "rgba(255,230,255,.97)", "rgba(255,120,220,.9)", "rgba(120,255,200,.95)", "rgba(40,80,200,.9)"); }); });
    big("neon-edge", function (c, g) { eachCorner(c, g, function () { c.save(); c.globalCompositeOperation = "lighter"; c.lineWidth = 3; c.strokeStyle = "rgba(0,220,255,.9)"; c.beginPath(); c.moveTo(8, 52); c.lineTo(8, 22); c.lineTo(22, 8); c.lineTo(52, 8); c.stroke(); c.lineWidth = 1.2; c.strokeStyle = "rgba(255,255,255,.95)"; c.stroke(); c.restore(); }); });
    big("ultimate-legend", function (c, g) { wingBig(c, 4, g.h - 54, .9, 1, "rgba(255,240,170,.96)", "rgba(220,150,40,.85)"); wingBig(c, g.w - 4, g.h - 54, .9, -1, "rgba(255,240,170,.96)", "rgba(220,150,40,.85)"); crown(c, g.w / 2, 18, 30); });
  })();

  var ORDER = ["starlight", "neon-edge", "sakura", "electric", "golden-dust", "galaxy", "ice-crystal", "inferno", "holographic", "cyberpunk", "dragon-aura", "celestial", "royal-gold", "dark-matter", "divine-light", "ultimate-legend"];
  /* kunci lama yang sudah tidak dijual: pembeli lama tetap melihat efek (dipetakan ke tema terdekat) */
  var LEGACY = { "phoenix-rebirth": "inferno" };
  /* animasi profil nyata dimatikan: gerak HANYA berjalan di jendela Preview (mode play); Toko & profil memakai gambar statis */
  var LIVE_ANIM = false;
  var TIERS = [{ n: "Basic", c: "#9ca3af", r: "100-500" }, { n: "Premium", c: "#38bdf8", r: "600-1.500" }, { n: "Epic", c: "#a855f7", r: "1.600-3.000" }, { n: "Legendary", c: "#fbbf24", r: "3.200-5.000" }];
  /* tingkat detail: makin mahal makin banyak partikel */
  var QT = [.8, 1, 1.15, 1.3];
  var STILL_T = { electric: .05, "cyberpunk": 1.3, "inferno": 1.1, "dark-matter": 2.2, "ultimate-legend": 1.9, "golden-dust": 1.4 };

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
    it.cv.width = max(1, round(w * dpr)); it.cv.height = max(1, round(h * dpr)); it.sx = dpr * k; it.w = w; it.h = h;
    var rad = radii(el, w, h).map(function (v) { return v / k; });
    it.g = new Geo(w / k, h / k, rad);
    it.P = { r: RNG(seedOf(it.key)), q: (it.mode === "live" && LOW ? .6 : 1) * QT[it.E.tier] };
    if (it.E.init) it.E.init(it.g, it.P);
    it.st = null;
    if (it.E.base) { it.st = document.createElement("canvas"); it.st.width = it.cv.width; it.st.height = it.cv.height; var sc = it.st.getContext("2d"); sc.setTransform(it.sx, 0, 0, it.sx, 0, 0); it.E.base(sc, it.g, it.P); }
    it.dirty = false; return true;
  }
  function round(x) { return Math.round(x); }
  function frame(it, t) {
    var c = it.c, cv = it.cv; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    if (it.st) c.drawImage(it.st, 0, 0);
    c.setTransform(it.sx, 0, 0, it.sx, 0, 0); c.save(); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; it.E.dyn(c, it.g, t, it.P); c.restore();
  }
  function renderStill(it) { if (layout(it)) { frame(it, STILL_T[it.key] != null ? STILL_T[it.key] : 1.7); it.done = true; } }
  function mount(el) {
    if (!el || el._rxdc) return; var key = el.getAttribute("data-deco"); if (LEGACY[key]) key = LEGACY[key]; var E_ = KEY.test(key || "") && E[key]; if (!E_) return;
    var mode = el.getAttribute("data-mode") || "live";
    if (mode === "live" && (reduced.matches || !LIVE_ANIM)) mode = "still";
    var it = { el: el, key: key, E: E_, mode: mode, on: false, ts: 0, t0: 0, dirty: true, done: false };
    el._rxdc = it; items.push(it);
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
  function mockInner(name, av) { return '<span class="rxdm-av">' + (av || "") + '</span><span class="rxdm-n">' + esc(name || "Kamu") + '</span><span class="rxdm-h">@ryntaxuser</span><span class="rxdm-copy">Profil RyntaxTools yang elegan dengan dekorasi tepi eksklusif.</span><span class="rxdm-l"></span><span class="rxdm-l s"></span><span class="rxdm-b"></span>'; }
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
