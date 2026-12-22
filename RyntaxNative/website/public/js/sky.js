/* RyntaxTools - mesin langit & bintang.
   Dipakai bersama oleh layar loading dan latar website, sehingga bintangnya
   adalah bintang yang SAMA: kecepatan "warp" mengikuti progres loading,
   lalu tenang dan terus hidup sebagai langit di belakang web. */
(function () {
  'use strict';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function lite() { return document.documentElement.classList.contains('rt-lite'); }

  function makeStar(W, H, fresh) {
    var z = Math.random();
    return {
      a: Math.random() * 6.2832,
      d: fresh ? Math.sqrt(Math.random()) : .02 + Math.random() * .08,
      z: .25 + z * .9,                       // kedalaman (paralaks)
      r: .25 + z * z * 1.5 + Math.random() * .25,
      p: Math.random() * 6.2832,             // fase kedip
      f: .6 + Math.random() * 1.6,           // kecepatan kedip
      c: Math.random() < .18 ? '255,236,200' : (Math.random() < .5 ? '207,232,255' : '150,200,255')
    };
  }

  function Sky(canvas, shared) {
    this.cv = canvas; this.cx = canvas.getContext('2d');
    this.boost = 0;        // 0 = tenang, 1 = warp penuh
    this.shoot = [];
    this.nextShoot = 2500 + Math.random() * 3000;
    this.last = 0; this.lastScroll = window.scrollY || 0;
    this.stars = shared ? shared.stars : [];
    this.stopped = false;
    var self = this;
    this.resize = function () { self.size(); };
    this.size();
    addEventListener('resize', this.resize);
  }
  Sky.prototype.size = function () {
    var dpr = Math.min(devicePixelRatio || 1, lite() ? 1 : 1.5);
    this.W = innerWidth; this.H = innerHeight; this.dpr = dpr;
    this.cv.width = Math.round(this.W * dpr); this.cv.height = Math.round(this.H * dpr);
    this.cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var want = Math.min(lite() ? 110 : 230, Math.max(90, Math.round(this.W * this.H / 4200)));
    while (this.stars.length < want) this.stars.push(makeStar(this.W, this.H, true));
    if (this.stars.length > want) this.stars.length = want;
  };
  Sky.prototype.addShooting = function () {
    var W = this.W, H = this.H, x = Math.random() * W * .8 + W * .1, y = Math.random() * H * .35;
    var ang = .55 + Math.random() * .35, sp = 520 + Math.random() * 380;
    this.shoot.push({ x: x, y: y, vx: Math.cos(ang) * sp * (Math.random() < .5 ? 1 : -1), vy: Math.sin(ang) * sp, life: 0, max: .7 + Math.random() * .5 });
  };
  Sky.prototype.step = function (t) {
    var cx = this.cx, W = this.W, H = this.H, dt = this.last ? Math.min(.05, (t - this.last) / 1000) : .016;
    this.last = t;
    // dorongan kecil saat halaman di-scroll
    var sy = window.scrollY || 0, sv = Math.abs(sy - this.lastScroll); this.lastScroll = sy;
    var scrollBoost = Math.min(.35, sv * .004);
    var b = Math.max(this.boost, scrollBoost);
    cx.clearRect(0, 0, W, H);
    var mx = W / 2, my = H * .46, R = Math.hypot(W, H) * .55;
    var speed = reduce ? 0 : (.004 + b * b * .9);   // fraksi radius per detik
    for (var i = 0; i < this.stars.length; i++) {
      var s = this.stars[i];
      var d0 = s.d; s.d += speed * s.z * dt;
      if (s.d > 1.02) { var n = makeStar(W, H, false); s.a = n.a; s.d = n.d; s.z = n.z; s.r = n.r; s.c = n.c; d0 = s.d; }
      var cs = Math.cos(s.a), sn = Math.sin(s.a);
      var x = mx + cs * s.d * R, y = my + sn * s.d * R;
      if (x < -20 || x > W + 20 || y < -20 || y > H + 20) { if (s.d > .3) { s.d = .02 + Math.random() * .08; } continue; }
      var tw = reduce ? .8 : (.45 + .55 * Math.abs(Math.sin(t / 1000 * s.f + s.p)));
      var grow = .6 + s.d * .8;
      cx.globalAlpha = Math.min(1, tw * (.4 + s.d * .9));
      if (b > .12 && !reduce) {          // garis warp saat loading
        var x0 = mx + cs * d0 * R, y0 = my + sn * d0 * R, len = 1 + b * 16 * s.z;
        var xt = x - cs * len * (.5 + s.d), yt = y - sn * len * (.5 + s.d);
        cx.strokeStyle = 'rgba(' + s.c + ',1)'; cx.lineWidth = s.r * grow; cx.lineCap = 'round';
        cx.beginPath(); cx.moveTo(xt, yt); cx.lineTo(x, y); cx.stroke();
      } else {
        cx.fillStyle = 'rgb(' + s.c + ')'; cx.beginPath(); cx.arc(x, y, s.r * grow, 0, 6.2832); cx.fill();
        if (s.r > 1.35) { cx.globalAlpha *= .22; cx.beginPath(); cx.arc(x, y, s.r * grow * 3.2, 0, 6.2832); cx.fill(); }
      }
    }
    cx.globalAlpha = 1;
    // bintang jatuh (hanya saat tenang)
    if (!reduce && !lite()) {
      this.nextShoot -= dt * 1000;
      if (this.nextShoot < 0 && this.boost < .1) { this.addShooting(); this.nextShoot = 3500 + Math.random() * 6500; }
      for (var k = this.shoot.length - 1; k >= 0; k--) {
        var m = this.shoot[k]; m.life += dt; m.x += m.vx * dt; m.y += m.vy * dt;
        var a = Math.sin(Math.min(1, m.life / m.max) * Math.PI);
        if (m.life > m.max) { this.shoot.splice(k, 1); continue; }
        var tx = m.x - m.vx * .16, ty = m.y - m.vy * .16, g = cx.createLinearGradient(tx, ty, m.x, m.y);
        g.addColorStop(0, 'rgba(201,203,207,0)'); g.addColorStop(1, 'rgba(244,244,245,' + a + ')');
        cx.strokeStyle = g; cx.lineWidth = 1.6; cx.lineCap = 'round';
        cx.beginPath(); cx.moveTo(tx, ty); cx.lineTo(m.x, m.y); cx.stroke();
      }
    }
  };
  Sky.prototype.start = function () {
    var self = this;
    var lastDraw = 0;
    /* saat tenang cukup ~30fps (hemat baterai & CPU); saat warp/scroll tetap penuh */
    function loop(t) { if (self.stopped) return; if (!document.hidden && (self.boost > .12 || t - lastDraw >= 28)) { lastDraw = t; self.step(t); } self.raf = requestAnimationFrame(loop); }
    this.raf = requestAnimationFrame(loop);
  };
  Sky.prototype.stop = function () { this.stopped = true; cancelAnimationFrame(this.raf); removeEventListener('resize', this.resize); };

  window.RtSky = {
    create: function (canvas, shared) { return new Sky(canvas, shared); },
    // Langit permanen di belakang web, melanjutkan bintang dari layar loading
    mountPage: function (from) {
      if (document.getElementById('rt-sky')) return;
      var cv = document.createElement('canvas'); cv.id = 'rt-sky'; cv.setAttribute('aria-hidden', 'true');
      document.body.insertBefore(cv, document.body.firstChild);
      var sky = new Sky(cv, from ? { stars: from.stars } : null);
      if (from) sky.boost = from.boost;
      sky.settle = function () { sky.boost += (0 - sky.boost) * .05; };
      var base = sky.step; sky.step = function (t) { sky.boost = Math.max(0, sky.boost - .012); base.call(sky, t); };
      sky.start(); window.rtSky = sky;
    }
  };
})();
