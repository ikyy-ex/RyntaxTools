/* Animasi masuk RyntaxTools untuk WEB: salinan persis animasi native APK (RxSplash.java).
   titik -> busur memutar -> logo muncul (pantul) -> nama "RyntaxTools" huruf demi huruf -> tagline -> memudar ke aplikasi.
   Di APK skrip ini tidak berjalan (APK sudah punya animasi native yang sama). Ditutup setelah animasi selesai DAN halaman siap (rt-ready). */
(function () {
  'use strict';
  try { var C = window.Capacitor; if (C && (C.isNativePlatform ? C.isNativePlatform() : (C.getPlatform && C.getPlatform() !== 'web'))) return; } catch (e) { /* lanjut */ }
  if (window.__rxSplashWeb) return; window.__rxSplashWeb = 1;

  var BG = '#0F1316', MIN_SHOW = 2000, SPEED = 1.45, END_MS = 2850, MAX_SHOW = 16000, FADE_OUT = 300;
  var N1 = 'Ryntax', N2 = 'Tools', TAG = 'EXPLORE \u2022 CREATE \u2022 PLAY';
  var root = document.documentElement, t0 = Date.now();

  var host = document.createElement('div');
  host.id = 'rx-splash-web';
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483647;background:' + BG + ';touch-action:none;transition:opacity ' + FADE_OUT + 'ms ease;opacity:1';
  var cv = document.createElement('canvas');
  cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block';
  host.appendChild(cv);
  root.appendChild(host);
  var ctx = cv.getContext('2d');

  var logo = new Image(); logo.src = 'img/logo-mark.png';
  var logoOk = false; logo.onload = function () { logoOk = true; };

  var closing = false, done = false;
  function clamp(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function seg(t, a, b) { return clamp((t - a) / (b - a)); }
  function easeOut(x) { var p = 1 - x; return 1 - p * p * p; }
  function easeInOut(x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function backOut(x) { var c1 = 1.4, c3 = c1 + 1, p = x - 1; return 1 + c3 * p * p * p + c1 * p * p; }

  function resize() {
    var d = Math.min(window.devicePixelRatio || 1, 2), w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight;
    cv.width = Math.round(w * d); cv.height = Math.round(h * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }
  addEventListener('resize', function () { resize(); draw(); });
  resize();

  var FONT_B = '700 30px "Space Grotesk",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
  var FONT_L = '300 30px "Space Grotesk",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
  var FONT_T = '500 10.5px "Space Grotesk",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
  var SP_N = 0.6, SP_T = 0.28 * 10.5;

  function charW(ch, font, sp) { ctx.font = font; return ctx.measureText(ch).width + sp; }

  function draw() {
    var w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight;
    var t = (Date.now() - t0) * SPEED;
    ctx.clearRect(0, 0, w, h);
    var cx = w / 2, logoSize = Math.min(w * 0.42, 170), cy = h * 0.42;

    /* 1) titik -> busur memutar */
    var arcIn = seg(t, 80, 1150), arcOut = seg(t, 1050, 1600);
    var rad = logoSize * 0.62 * (1 + 0.18 * easeOut(arcOut));
    var sweep = 12 + 318 * easeInOut(arcIn);
    var start = -90 + 360 * easeInOut(seg(t, 80, 1350));
    var a = seg(t, 0, 160) * (1 - arcOut);
    if (a > 0) {
      ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(cx, cy, rad, start * Math.PI / 180, (start + sweep) * Math.PI / 180, false); ctx.stroke(); ctx.restore();
    }

    /* 2) logo muncul (membesar dengan efek pantul) */
    var lg = seg(t, 950, 1550);
    if (logoOk && lg > 0) {
      var sc = 0.78 + 0.22 * backOut(lg), half = logoSize / 2 * sc;
      ctx.save(); ctx.globalAlpha = easeOut(lg); ctx.drawImage(logo, cx - half, cy - half, half * 2, half * 2); ctx.restore();
    }

    /* 3) nama huruf demi huruf */
    var all = N1 + N2, widths = [], total = 0, i;
    for (i = 0; i < all.length; i++) { var f1 = i < N1.length; widths[i] = charW(all.charAt(i), f1 ? FONT_B : FONT_L, SP_N); total += widths[i]; }
    var x = cx - total / 2, yName = cy + logoSize / 2 + 52, pre = 0;
    for (i = 0; i < all.length; i++) {
      var first = i < N1.length, k = easeOut(seg(t, 1450 + i * 60, 1450 + i * 60 + 420));
      if (k > 0) {
        ctx.save(); ctx.globalAlpha = k; ctx.font = first ? FONT_B : FONT_L; ctx.fillStyle = first ? '#fff' : '#C9CCD1'; ctx.textBaseline = 'alphabetic';
        ctx.fillText(all.charAt(i), x + pre, yName + (1 - k) * 12); ctx.restore();
      }
      pre += widths[i];
    }

    /* 4) tagline */
    var tg = easeOut(seg(t, 2250, 2800));
    if (tg > 0) {
      var tw = 0, tws = [];
      for (i = 0; i < TAG.length; i++) { tws[i] = charW(TAG.charAt(i), FONT_T, SP_T); tw += tws[i]; }
      var tx = cx - tw / 2, ty = yName + 30 + (1 - tg) * 8;
      ctx.save(); ctx.globalAlpha = tg; ctx.font = FONT_T; ctx.fillStyle = '#8F9399';
      for (i = 0; i < TAG.length; i++) { ctx.fillText(TAG.charAt(i), tx, ty); tx += tws[i]; }
      ctx.restore();
    }
  }

  function loop() {
    if (done) return;
    draw();
    if (!closing && (Date.now() - t0) * SPEED < END_MS + 60) requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  function close() {
    if (closing) return; closing = true;
    host.style.opacity = '0';
    setTimeout(function () { done = true; try { host.remove(); } catch (e) { /* abaikan */ } }, FADE_OUT + 60);
  }
  function ready() { return root.classList.contains('rt-ready'); }
  var iv = setInterval(function () {
    if (closing) { clearInterval(iv); return; }
    var el = Date.now() - t0;
    if (el >= MAX_SHOW || (el >= MIN_SHOW && ready())) { clearInterval(iv); close(); }
  }, 120);
})();
