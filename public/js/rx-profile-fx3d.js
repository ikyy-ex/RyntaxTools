/* RYNTAX Efek Profil 3D v4 - mesin kanvas ringan tanpa pustaka.
   <span class="rxfx" data-fx="kunci" data-mode="..."> otomatis ditangani mesin ini:
     data-mode="still" -> Toko: HANYA gambar statis (thumbnail), dibuat sekali lalu kanvas dibuang. Tanpa animasi, tanpa rAF.
     data-mode="play"  -> Preview (tombol Preview): animasi HD penuh, bisa dihentikan, berhenti otomatis setelah beberapa putaran.
     (tanpa data-mode) -> Profil sendiri / profil orang lain: diputar otomatis sekali saat dibuka, lalu istirahat (0% CPU)
                          dan diulang beberapa kali dengan jeda panjang; berhenti saat di luar layar / tab disembunyikan.
   Tiap tema punya karakter sendiri: model 3D, palet, pencahayaan (arah, sorot, kedip), gerak kamera, ritme waktu,
   pola partikel, latar, dan klimaks. Semua dibuat prosedural (asli, bukan aset pihak lain). */
(function () {
  "use strict";
  if (window.RXFX3D) return;
  var TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, min = Math.min, max = Math.max, abs = Math.abs;
  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var seg = function (t, a, b) { return clamp((t - a) / (b - a)); };
  var ease = function (x) { return 1 - Math.pow(1 - x, 3); };
  var rnd = function (n) { var x = sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  var DET = 1; /* kerapatan geometri: dipakai saat membangun mesh (HD lebih halus) */
  var rgb = function (c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + (a == null ? 1 : a) + ")"; };

  /* ---------------- pembuat mesh 3D (y ke atas, ukuran kira-kira -1..1) ---------------- */
  /* face: {p:[[x,y,z],...], c:warna, g:0..1 (pancaran sendiri), w:grup gerak} */
  function F(o, p, c, g, w) { o.push({ p: p, c: c, g: g || 0, w: w || 0 }); }
  /* bidang 2D diberi ketebalan */
  function extrude(o, pts, d, c, side, z, g, w) {
    z = z || 0; var n = pts.length, i, j;
    F(o, pts.map(function (p) { return [p[0], p[1], z + d]; }), c, g, w);
    F(o, pts.map(function (p) { return [p[0], p[1], z - d]; }).reverse(), c, g, w);
    for (i = 0; i < n; i++) { j = (i + 1) % n; F(o, [[pts[i][0], pts[i][1], z + d], [pts[i][0], pts[i][1], z - d], [pts[j][0], pts[j][1], z - d], [pts[j][0], pts[j][1], z + d]], side, g, w); }
  }
  /* benda putar dari profil [[radius,y],...] */
  function lathe(o, prof, n, c, ox, oy, oz, g, w, fixed) {
    if (!fixed) n = max(3, Math.round(n * DET));
    for (var i = 0; i < prof.length - 1; i++) for (var j = 0; j < n; j++) {
      var a = j / n * TAU, b = (j + 1) / n * TAU, r = prof[i], s = prof[i + 1];
      var pt = function (q, t) { return [ox + q[0] * cos(t), oy + q[1], oz + q[0] * sin(t)]; };
      F(o, [pt(r, a), pt(s, a), pt(s, b), pt(r, b)], c, g, w);
    }
  }
  function sphere(o, r, x, y, z, c, g, w, n, m) {
    n = max(5, Math.round((n || 12) * DET)); m = max(3, Math.round((m || 7) * DET)); var p = [];
    for (var i = 0; i <= m; i++) { var a = -Math.PI / 2 + i / m * Math.PI; p.push([max(.001, cos(a) * r), sin(a) * r]); }
    lathe(o, p, n, c, x, y, z, g, w);
  }
  function gem(o, x, y, z, r, h, c, g, w) { lathe(o, [[.001, -h], [r, -h * .35], [r, h * .45], [.001, h]], 6, c, x, y, z, g, w, 1); }
  /* tabung mengikuti kurva; rad(u) = jari-jari */
  function tube(o, curve, steps, sides, rad, col, g, w) {
    var ring = [], i, j; steps = max(2, Math.round(steps * DET)); sides = max(3, Math.round(sides * DET));
    for (i = 0; i <= steps; i++) {
      var u = i / steps, p = curve(u), q = curve(u + .01);
      var tx = q[0] - p[0], ty = q[1] - p[1], tz = q[2] - p[2], l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      var ux = abs(ty) > .9 ? 1 : 0, uy = abs(ty) > .9 ? 0 : 1;
      var ax = uy * tz, ay = -ux * tz, az = ux * ty - uy * tx, al = Math.hypot(ax, ay, az) || 1; ax /= al; ay /= al; az /= al;
      var bx = ty * az - tz * ay, by = tz * ax - tx * az, bz = tx * ay - ty * ax, r = rad(u), R = [];
      for (j = 0; j < sides; j++) { var t = j / sides * TAU, cs = cos(t) * r, sn = sin(t) * r; R.push([p[0] + ax * cs + bx * sn, p[1] + ay * cs + by * sn, p[2] + az * cs + bz * sn]); }
      ring.push(R);
    }
    for (i = 0; i < steps; i++) for (j = 0; j < sides; j++) { var k = (j + 1) % sides; F(o, [ring[i][j], ring[i + 1][j], ring[i + 1][k], ring[i][k]], typeof col === "function" ? col(i) : col, g, w); }
  }
  function torus(o, R, r, c, g, w, tiltX, tiltZ, seg_) {
    var cx = cos(tiltX || 0), sx = sin(tiltX || 0), cz = cos(tiltZ || 0), sz = sin(tiltZ || 0);
    tube(o, function (u) { var x = cos(u * TAU) * R, y = 0, z = sin(u * TAU) * R, y1 = y * cx - z * sx, z1 = y * sx + z * cx; return [x * cz - y1 * sz, x * sz + y1 * cz, z1]; }, seg_ || 28, 4, function () { return r; }, c, g, w);
  }
  function star2d(n, R, r, rot) { var p = []; for (var i = 0; i < n * 2; i++) { var a = (rot || Math.PI / 2) + i / (n * 2) * TAU, q = i % 2 ? r : R; p.push([cos(a) * q, sin(a) * q]); } return p; }
  function blade(o, ang, c, edge, hilt, len, z) {
    var ca = cos(ang), sa = sin(ang), T = function (p) { return [p[0] * ca - p[1] * sa, p[0] * sa + p[1] * ca]; };
    var L = len || 1.15;
    extrude(o, [[-.09, -.35], [.09, -.35], [.13, L * .78], [0, L], [-.07, L * .8]].map(T), .03, c, edge, z, .25);
    extrude(o, [[-.02, -.3], [.02, -.3], [.02, L * .82], [-.02, L * .82]].map(T), .045, edge, edge, z, .95);
    extrude(o, [[-.26, -.44], [.26, -.44], [.2, -.34], [-.2, -.34]].map(T), .08, hilt, hilt, z, .4);
    extrude(o, [[-.055, -.95], [.055, -.95], [.055, -.44], [-.055, -.44]].map(T), .055, [38, 32, 52], hilt, z);
    var e = T([0, -1.02]); gem(o, e[0], e[1], z || 0, .09, .1, edge, .8);
  }
  function wing(o, side, c1, c2, w, n, len, y0) {
    for (var i = 0; i < n; i++) {
      var a = .95 - i * (1.5 / n), l = len * (1 - i * .07), ca = cos(a), sa = sin(a), wd = .12;
      var pts = [[.12, y0], [.12 + ca * l * .55 - sa * wd, y0 + sa * l * .55 + ca * wd], [.12 + ca * l, y0 + sa * l], [.12 + ca * l * .5 + sa * wd, y0 + sa * l * .5 - ca * wd]]
        .map(function (p) { return [p[0] * side, p[1]]; });
      if (side < 0) pts.reverse();
      extrude(o, pts, .02, i % 2 ? c2 : c1, c2, -.08 - i * .025, .35, w);
    }
  }

  var HERO = {
    ronin: function (o, P) {
      blade(o, .62, [214, 232, 240], P.a, P.b, 1.2, .1); blade(o, -.62, [214, 232, 240], P.b, P.a, 1.2, -.1);
      torus(o, .66, .035, P.a, .9, 1, 1.35, 0); sphere(o, .24, 0, .02, 0, [46, 42, 70], 0, 0);
      extrude(o, [[-.17, .06], [.17, .06], [.1, -.03], [-.1, -.03]], .03, P.b, P.b, .24, 1);
    },
    star: function (o, P) {
      extrude(o, star2d(5, .92, .4), .17, P.a, P.b, 0, .3);
      extrude(o, star2d(5, .42, .19), .24, P.k, P.a, 0, .8);
      for (var i = 0; i < 4; i++) { var a = i / 4 * TAU; gem(o, cos(a) * 1.12, sin(a * 2) * .28, sin(a) * 1.12, .09, .18, P.b, .7, 1); }
    },
    frost: function (o, P) {
      gem(o, 0, 0, 0, .3, 1.15, P.a, .35);
      for (var i = 0; i < 6; i++) { var a = i / 6 * TAU; gem(o, cos(a) * .5, -.42 + (i % 2) * .16, sin(a) * .5, .15, .5 + (i % 3) * .1, i % 2 ? P.b : P.a, .25); }
      for (i = 0; i < 6; i++) { var b = i / 6 * TAU, x = cos(b), y = sin(b); tube(o, function (u) { return [x * (.45 + u * .65), y * (.45 + u * .65), -.25]; }, 2, 3, function () { return .028; }, P.k, .9, 1); gem(o, x * 1.13, y * 1.13, -.25, .08, .12, P.k, .8, 1); }
    },
    phoenix: function (o, P) {
      lathe(o, [[.001, -.55], [.17, -.25], [.21, .1], [.11, .34], [.001, .4]], 8, P.a, 0, 0, 0, .3);
      sphere(o, .17, 0, .52, .03, P.b, .4, 0, 8, 5);
      extrude(o, [[-.07, .54], [.07, .54], [0, .36]], .05, P.k, P.k, .21, .8);
      for (var c = -1; c <= 1; c++) extrude(o, [[c * .06, .66], [c * .2 + .05, .98 - abs(c) * .12], [c * .06 + .06, .64]], .02, P.k, P.b, 0, .9);
      wing(o, 1, P.a, P.b, 2, 6, 1.2, .05); wing(o, -1, P.a, P.b, 3, 6, 1.2, .05);
      for (var i = -2; i <= 2; i++) tube(o, function (u) { return [i * u * .28 + sin(u * 5 + i) * .08 * u, -.45 - u * (.85 - abs(i) * .1), -.05]; }, 7, 3, function (u) { return .07 * (1 - u) + .008; }, i % 2 ? P.b : P.k, .7);
    },
    heart: function (o, P) {
      var pts = [], i; for (i = 0; i < 22; i++) { var t = i / 22 * TAU; pts.push([Math.pow(sin(t), 3) * .82, (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) / 19.5]); }
      pts.reverse();
      extrude(o, pts, .12, P.a, P.b, 0, .2);
      extrude(o, pts.map(function (p) { return [p[0] * .66, p[1] * .66 + .02]; }), .24, P.b, P.a, 0, .3);
      extrude(o, pts.map(function (p) { return [p[0] * .3, p[1] * .3 + .04]; }), .34, P.k, P.b, 0, .8);
      torus(o, 1.08, .025, P.k, .9, 1, .35, .3);
    },
    planet: function (o, P) {
      sphere(o, .62, 0, 0, 0, P.a, .08, 0, 16, 10);
      torus(o, .92, .06, P.b, .5, 1, .38, .26, 34); torus(o, 1.08, .025, P.k, .8, 1, .38, .26, 34);
      sphere(o, .13, 1.05, .55, .2, P.k, .35, 4, 8, 5);
    },
    cube: function (o, P) {
      var cube = function (s, c, w, r) {
        var V = []; for (var i = 0; i < 8; i++) V.push([(i & 1 ? 1 : -1) * s, (i & 2 ? 1 : -1) * s, (i & 4 ? 1 : -1) * s]);
        for (i = 0; i < 8; i++) [1, 2, 4].forEach(function (b) { if (!(i & b)) { var a = V[i], z = V[i | b]; tube(o, function (u) { return [a[0] + (z[0] - a[0]) * u, a[1] + (z[1] - a[1]) * u, a[2] + (z[2] - a[2]) * u]; }, 2, 4, function () { return r; }, c, .85, w); } });
        V.forEach(function (v) { gem(o, v[0], v[1], v[2], r * 2, r * 2.4, P.k, .9, w); });
      };
      cube(.68, P.a, 0, .035); cube(.34, P.b, 1, .03); gem(o, 0, 0, 0, .15, .24, P.k, 1, 4);
    },
    sentinel: function (o, P) {
      lathe(o, [[.001, -.55], [.3, -.52], [.55, -.18], [.6, .24], [.42, .56], [.001, .68]], 9, [20, 52, 36], 0, .05, 0, .05);
      extrude(o, [[-.42, .2], [.42, .2], [.34, .02], [-.34, .02]], .07, P.a, P.b, .55, .9);
      extrude(o, [[-.07, -.02], [.07, -.02], [.04, -.34], [-.04, -.34]], .03, P.b, P.b, .52, .7);
      [-1, 1].forEach(function (s) { gem(o, s * .66, .08, 0, .13, .3, P.b, .5); tube(o, function (u) { return [s * (.66 + u * .12), .3 + u * .6, 0]; }, 2, 4, function () { return .022; }, P.a, .9); });
      torus(o, .9, .022, P.a, .9, 1, .22, 0); extrude(o, [[-.7, -1], [.7, -1], [.3, -.68], [-.3, -.68]], .2, [18, 46, 32], P.b, 0, .15);
    },
    spirit: function (o, P) {
      lathe(o, [[.72, -.02], [.7, .2], [.54, .48], [.3, .66], [.001, .72]], 14, P.a, 0, .08, 0, .3);
      torus(o, .72, .04, P.k, .9, 0, 0, 0); sphere(o, .2, 0, .28, 0, P.k, 1, 0, 8, 5);
      for (var i = 0; i < 8; i++) { var a = i / 8 * TAU; tube(o, function (u) { var r = .56 - u * .2 + sin(u * 7 + i) * .09; return [cos(a) * r, .03 - u * (1.1 + (i % 2) * .25), sin(a) * r]; }, 9, 3, function (u) { return .045 * (1 - u) + .008; }, i % 2 ? P.b : P.a, .65, 5); }
    },
    drone: function (o, P) {
      lathe(o, [[.001, -.3], [.34, -.17], [.46, .03], [.28, .24], [.001, .3]], 8, [52, 36, 62], 0, 0, 0, .08);
      sphere(o, .14, 0, .01, .4, P.a, 1, 0, 8, 5); torus(o, .5, .03, P.b, .8, 0, 0, 0);
      [-1, 1].forEach(function (s) {
        extrude(o, [[s * .4, .08], [s * .92, .2], [s * .9, .08], [s * .4, -.08]], .05, [70, 48, 80], P.a, 0, .2);
        extrude(o, [[s * .35, -.18], [s * .66, -.66], [s * .55, -.7], [s * .2, -.26]], .03, P.a, P.b, -.1, .4);
        var r = []; torus(r, .26, .022, P.b, .9, 1, 0, 0, 16);
        for (var k = -1; k <= 1; k += 2) extrude(r, [[-.24, -.015], [.24, -.015], [.24, .015], [-.24, .015]], .012, P.k, P.k, 0, .9, 1);
        r.forEach(function (f) { f.w = s > 0 ? 6 : 7; f.p = f.p.map(function (p) { return [p[0] + s * 1.02, p[1] + .16, p[2]]; }); o.push(f); });
      });
    },
    crown: function (o, P) {
      var n = 16, R = .72;
      for (var i = 0; i < n; i++) {
        var a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2, hi = i % 2 ? .34 : .72;
        var at = function (t, y) { return [cos(t) * R, y, sin(t) * R]; };
        F(o, [at(a, -.4), at(b, -.4), at(b, .02), at(a, .02)], P.a, .2);
        F(o, [at(a, .02), at(b, .02), at(m, hi)], P.a, .25);
        sphere(o, i % 2 ? .05 : .085, cos(m) * R, hi + .05, sin(m) * R, P.k, .8, 0, 6, 4);
        if (!(i % 2)) gem(o, cos(m) * R * 1.04, -.19, sin(m) * R * 1.04, .08, .13, i % 4 ? P.b : [235, 50, 90], .7);
      }
      torus(o, R, .05, P.k, .5, 0, 0, 0); var y = []; torus(y, R, .05, P.k, .5); y.forEach(function (f) { f.p = f.p.map(function (p) { return [p[0], p[1] - .4, p[2]]; }); o.push(f); });
      gem(o, 0, .35, 0, .2, .42, P.b, .5, 4);
    },
    portal: function (o, P) {
      torus(o, 1.02, .075, P.a, .5, 0, 1.5708, 0, 30); torus(o, .78, .045, P.b, .8, 1, 1.25, .3, 26);
      torus(o, .54, .035, P.k, .9, 1, 1.8, -.4, 20); gem(o, 0, 0, 0, .2, .36, P.k, 1, 4);
      for (var i = 0; i < 8; i++) { var a = i / 8 * TAU; gem(o, cos(a) * 1.02, sin(a) * 1.02, 0, .1, .18, i % 2 ? P.b : P.k, .7); }
    },
    dragon: function (o, P) {
      var path = function (u) { var a = u * TAU * 1.55 + .9; return [cos(a) * (.68 - u * .12), -.95 + u * 1.55, sin(a) * .58]; };
      tube(o, path, 30, 6, function (u) { return .035 + .15 * Math.pow(u, .6); }, function (i) { return i % 3 ? P.a : P.b; }, .12);
      for (var i = 2; i < 14; i++) { var p = path(i / 14); gem(o, p[0], p[1] + .19, p[2], .045, .12, P.k, .8); }
      var h = path(1);
      lathe(o, [[.001, -.2], [.23, -.04], [.19, .15], [.001, .26]], 7, P.a, h[0], h[1] + .12, h[2], .2);
      [-1, 1].forEach(function (s) {
        tube(o, function (u) { return [h[0] + s * (.14 + u * .26), h[1] + .28 + u * .42, h[2] - u * .2]; }, 3, 4, function (u) { return .05 * (1 - u) + .006; }, P.k, .7);
        sphere(o, .045, h[0] + s * .11, h[1] + .15, h[2] + .2, [255, 255, 255], 1, 0, 6, 4);
      });
      gem(o, 0, -.05, 0, .14, .24, P.k, 1, 4);
    },
    butterfly: function (o, P) {
      var rain = [[255, 90, 170], [255, 170, 80], [120, 235, 160], [80, 200, 255], [180, 120, 255]];
      [-1, 1].forEach(function (s) {
        var w = s > 0 ? 2 : 3;
        [[[.08, .08], [.5, .82], [1.16, .9], [1.18, .42], [.72, .08]], [[.08, -.04], [.7, -.04], [.98, -.4], [.68, -.86], [.3, -.6]]].forEach(function (poly) {
          [1, .68, .36].forEach(function (k, i) {
            var cx = poly.reduce(function (a, p) { return a + p[0]; }, 0) / poly.length, cy = poly.reduce(function (a, p) { return a + p[1]; }, 0) / poly.length;
            var pts = poly.map(function (p) { return [s * (cx + (p[0] - cx) * k), cy + (p[1] - cy) * k]; });
            if (s > 0) pts.reverse();
            extrude(o, pts, .012 + i * .018, rain[(i * 2 + (poly[0][1] > 0 ? 0 : 1) + (s > 0 ? 0 : 2)) % 5], P.k, 0, .45 + i * .15, w);
          });
        });
        tube(o, function (u) { return [s * (.03 + u * .3), .42 + u * .5 - u * u * .14, 0]; }, 4, 3, function () { return .016; }, P.k, .9);
      });
      lathe(o, [[.001, -.5], [.09, -.2], [.1, .2], [.001, .34]], 8, [60, 40, 100], 0, 0, 0, .2); sphere(o, .11, 0, .4, 0, P.k, .5, 0, 8, 5);
    },
    seraph: function (o, P) {
      blade(o, Math.PI, [255, 250, 232], P.a, P.a, 1.02, .1);
      wing(o, 1, P.k, P.a, 2, 7, 1.3, .25); wing(o, -1, P.k, P.a, 3, 7, 1.3, .25);
      torus(o, .34, .035, P.a, 1, 0, .32, 0); var y = o.length;
      for (var i = o.length - 112; i < y; i++) o[i].p = o[i].p.map(function (p) { return [p[0], p[1] + 1.12, p[2]]; });
    }
  };

  /* tema: hero, warna utama a, kedua b, sorot k, latar bg, bentuk partikel pt, arah dy (+1 jatuh, -1 naik), tingkat */
  function T(hero, a, b, k, bg, pt, dy, tier) { return { hero: hero, a: a, b: b, k: k, bg: bg, pt: pt, dy: dy, tier: tier }; }
  var THEME = {
    "profile-glow": T("ronin", [255, 43, 190], [40, 238, 232], [255, 226, 246], [40, 8, 62], "petal", 1, 1),
    "star-particles": T("star", [255, 200, 60], [255, 126, 40], [255, 248, 206], [30, 20, 60], "star", 1, 1),
    "snowfall": T("frost", [130, 210, 255], [80, 130, 255], [235, 250, 255], [8, 30, 66], "snow", 1, 2),
    "fire-particles": T("phoenix", [255, 92, 20], [255, 170, 20], [255, 235, 150], [62, 12, 4], "ember", -1, 2),
    "floating-hearts": T("heart", [255, 82, 142], [255, 150, 196], [255, 232, 240], [62, 10, 34], "heart", -1, 2),
    "galaxy-background": T("planet", [130, 80, 235], [82, 146, 255], [238, 220, 255], [14, 8, 42], "star", 1, 3),
    "neon-background": T("cube", [25, 247, 255], [255, 43, 214], [255, 255, 255], [4, 12, 32], "bit", -1, 3),
    "matrix-background": T("sentinel", [45, 255, 110], [0, 170, 80], [205, 255, 220], [0, 18, 6], "code", 1, 3),
    "aurora-background": T("spirit", [60, 240, 180], [150, 100, 255], [222, 255, 248], [4, 28, 40], "orb", -1, 3),
    "cyber-background": T("drone", [255, 40, 90], [190, 60, 255], [255, 220, 230], [32, 4, 24], "shard", 1, 4),
    "royal-background": T("crown", [240, 184, 40], [140, 70, 230], [255, 238, 170], [34, 12, 56], "spark", 1, 4),
    "space-portal": T("portal", [92, 82, 255], [40, 208, 255], [220, 230, 255], [6, 4, 30], "streak", -1, 4),
    "cosmic-storm": T("dragon", [88, 92, 220], [164, 74, 240], [150, 232, 255], [8, 8, 36], "shard", 1, 5),
    "mythic-universe": T("butterfly", [255, 80, 200], [80, 220, 255], [255, 246, 190], [26, 6, 46], "spark", -1, 5),
    "divine-universe": T("seraph", [255, 204, 72], [255, 170, 40], [255, 252, 232], [52, 34, 6], "feather", 1, 5)
  };

  /* koreografi: [masuk, gerak diam, latar, klimaks, pola partikel, glitch, close-up] */
  var CHOREO = {
    "profile-glow": ["leap", "stance", "hex", "slash", "fall", 1, 1],
    "star-particles": ["spin", "turn", "constellation", "supernova", "burst", 0, 0],
    "snowfall": ["assemble", "crystal", "ice", "freeze", "snow", 0, 0],
    "fire-particles": ["rise", "soar", "flames", "firewave", "rise", 0, 1],
    "floating-hearts": ["pop", "beat", "ripples", "heartbeat", "rise", 0, 0],
    "galaxy-background": ["far", "revolve", "spiral", "meteor", "orbit", 0, 0],
    "neon-background": ["assemble", "tumble", "synth", "lasers", "side", 1, 0],
    "matrix-background": ["materialize", "scan", "coderain", "dissolve", "rain", 1, 1],
    "aurora-background": ["rise", "swim", "ribbons", "borealis", "float", 0, 0],
    "cyber-background": ["fly", "patrol", "radar", "lockon", "side", 1, 0],
    "royal-background": ["descend", "showcase", "throne", "fireworks", "fall", 0, 1],
    "space-portal": ["far", "gate", "tunnel", "implode", "vortex", 0, 0],
    "cosmic-storm": ["coil", "serpent", "clouds", "thunder", "vortex", 0, 1],
    "mythic-universe": ["fly", "flutter", "rainbow", "prism", "float", 0, 0],
    "divine-universe": ["descend", "solemn", "godrays", "pillar", "float", 0, 1]
  };
  Object.keys(CHOREO).forEach(function (k) { var c = CHOREO[k], P = THEME[k]; P.en = c[0]; P.mv = c[1]; P.sc = c[2]; P.fx = c[3]; P.mo = c[4]; P.gl = c[5]; P.zoom = c[6]; });

  /* karakter visual tiap tema (ritme, cahaya, kamera berbeda-beda)
     spd kecepatan waktu | tl [akhir masuk, awal klimaks, akhir klimaks, awal keluar] | d arah cahaya utama | am ambient | df difus
     sp sorot spekular | pw ketajaman sorot | rm rim | rc warna rim | fg kabut kedalaman | lc warna cahaya | fl pola kedip cahaya
     cam [orbit, dolly, getar, miring] | tr jumlah bayangan gerak | fr kilau lensa | sh bayangan lantai | gs kaca (alfa) | pp titik poster (0-1 di klimaks) */
  var LOOK = {
    "profile-glow":      { spd: 1.12, tl: [1.5, 3.3, 5.1, 6.3], d: [-.55, .6, .6], am: .24, df: .85, sp: 1.0, pw: 18, rm: .8, rc: "b", fg: .12, lc: [1, .94, 1], fl: "neon", cam: [.1, .04, 1, .02], tr: 3, fr: 0, sh: 0, gs: 1, pp: .72 },
    "star-particles":    { spd: 1.0, tl: [1.9, 4.0, 5.9, 7.0], d: [.3, .8, .5], am: .32, df: .75, sp: 1.4, pw: 24, rm: .5, rc: "k", fg: .06, lc: [1, .97, .86], fl: "sparkle", cam: [0, .06, 0, 0], tr: 0, fr: 1, sh: 1, gs: 1, pp: .55 },
    "snowfall":          { spd: .88, tl: [2.4, 4.6, 6.4, 7.6], d: [-.2, .9, .4], am: .38, df: .6, sp: .8, pw: 12, rm: 1.0, rc: "k", fg: .2, lc: [.88, .96, 1], fl: "frost", cam: [0, .08, 0, 0], tr: 0, fr: 0, sh: 1, gs: .9, pp: .6 },
    "fire-particles":    { spd: 1.15, tl: [1.7, 3.8, 5.5, 6.6], d: [0, -.7, .7], am: .2, df: .95, sp: .7, pw: 10, rm: .6, rc: "a", fg: .1, lc: [1, .8, .55], fl: "fire", cam: [.05, .05, .7, .03], tr: 4, fr: 1, sh: 0, gs: 1, pp: .5 },
    "floating-hearts":   { spd: .95, tl: [1.6, 4.2, 6.0, 7.2], d: [-.3, .7, .65], am: .5, df: .5, sp: .55, pw: 8, rm: .45, rc: "k", fg: .04, lc: [1, .92, .95], fl: "beat", cam: [0, .04, 0, 0], tr: 0, fr: 0, sh: 1, gs: 1, pp: .5 },
    "galaxy-background": { spd: .8, tl: [2.6, 4.8, 6.6, 7.8], d: [.85, .25, .45], am: .1, df: 1.15, sp: .35, pw: 8, rm: .9, rc: "b", fg: .25, lc: [1, .95, 1], fl: "none", cam: [.18, .1, 0, .05], tr: 0, fr: 1, sh: 0, gs: 1, pp: .55 },
    "neon-background":   { spd: 1.22, tl: [1.4, 3.2, 5.0, 6.2], d: [0, .5, .8], am: .14, df: .5, sp: .5, pw: 8, rm: 1.1, rc: "b", fg: 0, lc: [1, 1, 1], fl: "neon2", cam: [0, .05, .4, .08], tr: 2, fr: 0, sh: 0, gs: 1, pp: .5 },
    "matrix-background": { spd: 1.0, tl: [1.6, 3.6, 5.5, 6.7], d: [0, .6, .8], am: .2, df: .9, sp: .6, pw: 10, rm: .7, rc: "a", fg: .18, lc: [.6, 1, .7], fl: "scan", cam: [0, .03, .3, 0], tr: 0, fr: 0, sh: 1, gs: 1, pp: .5 },
    "aurora-background": { spd: .74, tl: [2.5, 4.8, 6.7, 7.9], d: [-.2, .8, .5], am: .4, df: .6, sp: .6, pw: 10, rm: .9, rc: "k", fg: .15, lc: [.9, 1, .95], fl: "drift", cam: [0, .07, 0, .04], tr: 0, fr: 1, sh: 0, gs: .94, pp: .55 },
    "cyber-background":  { spd: 1.3, tl: [1.3, 3.0, 4.8, 5.9], d: [.6, .4, .7], am: .16, df: .95, sp: 1.1, pw: 14, rm: .85, rc: "b", fg: .1, lc: [1, .8, .85], fl: "strobe", cam: [.08, .06, 1.2, .05], tr: 3, fr: 0, sh: 0, gs: 1, pp: .5 },
    "royal-background":  { spd: .85, tl: [2.2, 4.4, 6.2, 7.4], d: [.4, .75, .55], am: .3, df: .8, sp: 1.5, pw: 30, rm: .5, rc: "k", fg: .05, lc: [1, .92, .72], fl: "sparkle", cam: [.2, .05, 0, 0], tr: 0, fr: 1, sh: 1, gs: 1, pp: .5 },
    "space-portal":      { spd: 1.0, tl: [1.9, 4.0, 5.8, 7.0], d: [0, 0, 1], am: .18, df: .55, sp: .9, pw: 12, rm: 1.2, rc: "b", fg: 0, lc: [.9, .95, 1], fl: "pulse", cam: [0, .22, 0, 0], tr: 0, fr: 0, sh: 0, gs: 1, pp: .55 },
    "cosmic-storm":      { spd: 1.1, tl: [1.8, 3.9, 5.7, 6.8], d: [-.3, .9, .3], am: .14, df: .9, sp: .9, pw: 14, rm: .8, rc: "k", fg: .22, lc: [.85, .92, 1], fl: "lightning", cam: [0, .06, 1.3, 0], tr: 2, fr: 0, sh: 0, gs: 1, pp: .45 },
    "mythic-universe":   { spd: .9, tl: [2.0, 4.2, 6.0, 7.2], d: [-.4, .6, .7], am: .42, df: .6, sp: .8, pw: 10, rm: .7, rc: "k", fg: .06, lc: [1, 1, 1], fl: "prism", cam: [0, .05, 0, .06], tr: 0, fr: 1, sh: 0, gs: 1, pp: .5 },
    "divine-universe":   { spd: .72, tl: [2.6, 4.8, 6.6, 7.8], d: [0, 1, .35], am: .45, df: .6, sp: 1.2, pw: 22, rm: .7, rc: "k", fg: 0, lc: [1, .97, .88], fl: "halo", cam: [0, .12, 0, 0], tr: 0, fr: 1, sh: 0, gs: 1, pp: .55 }
  };
  Object.keys(LOOK).forEach(function (k) { var L = LOOK[k], P = THEME[k], d = L.d, l = Math.hypot(d[0], d[1], d[2]) || 1; for (var q in L) P[q] = L[q]; P.ld = [d[0] / l, d[1] / l, d[2] / l]; });

  /* kedip & warna cahaya per tema (satu objek dipakai ulang: tanpa alokasi per frame) */
  var LT = { b: 1, r: 1, g: 1, l: 1 };
  function lighting(P, t, pk) {
    var b = 1, r = 1, g = 1, l = 1, x;
    switch (P.fl) {
      case "neon": b = .92 + .08 * sin(t * 11) + (pk > 0 ? .55 * max(0, sin(pk * TAU * 3)) : 0); break;
      case "neon2": b = .8 + .45 * max(0, sin(t * 7.5)); break;
      case "fire": b = .84 + .16 * sin(t * 13) + .1 * sin(t * 29 + 1) + .06 * sin(t * 47); g = .88 + .12 * sin(t * 9); l = .8 + .2 * sin(t * 6); break;
      case "lightning": x = pk > 0 ? Math.pow(1 - (pk * 7) % 1, 3) * 1.7 : 0; b = .72 + x; r = g = l = 1 + x * .2; break;
      case "scan": b = .86 + .14 * sin(t * 6); break;
      case "strobe": x = sin(t * TAU * 1.6) > .55 ? 1 : 0; b = .78 + .4 * x; g = 1 - .3 * x; l = 1 - .2 * x; break;
      case "sparkle": b = .94 + .1 * sin(t * 5) * sin(t * 7.3); break;
      case "frost": b = .95 + .05 * sin(t * 2.3); break;
      case "beat": x = (t * 1.25) % 1; b = .9 + (x < .35 ? .35 * max(0, sin(x * 18)) : 0); break;
      case "drift": x = .5 + .5 * sin(t * .6); r = .6 + .4 * (P.a[0] * (1 - x) + P.b[0] * x) / 255; g = .6 + .4 * (P.a[1] * (1 - x) + P.b[1] * x) / 255; l = .6 + .4 * (P.a[2] * (1 - x) + P.b[2] * x) / 255; break;
      case "prism": r = .72 + .28 * sin(t * 1.3); g = .72 + .28 * sin(t * 1.3 + 2.1); l = .72 + .28 * sin(t * 1.3 + 4.2); break;
      case "pulse": b = .9 + .15 * sin(t * 2.4); break;
      case "halo": b = .95 + .12 * sin(t * 1.6) + (pk > 0 ? .3 * sin(pk * Math.PI) : 0); break;
    }
    LT.b = b; LT.r = r; LT.g = g; LT.l = l; return LT;
  }

  var cache = {}, order = [];
  function mesh(key, det) {
    det = det || 1; var ck = key + "@" + det;
    if (!cache[ck]) {
      DET = det; var o = []; try { HERO[THEME[key].hero](o, THEME[key]); } finally { DET = 1; }
      cache[ck] = o; order.push(ck); if (order.length > 4) delete cache[order.shift()];
    }
    return cache[ck];
  }

  /* ---------------- render mesh ---------------- */
  /* pencahayaan per tema: ambient + difus + sorot spekular + rim + kabut kedalaman, dikalikan warna & kedip cahaya */
  function drawMesh(g, faces, P, cx, cy, S, yaw, pitch, roll, t, alpha, scat, lt) {
    var cyw = cos(yaw), syw = sin(yaw), cp = cos(pitch), sp = sin(pitch), cr = cos(roll), sr = sin(roll);
    var flap = sin(t * 3.4) * .5 + .1, i, k;
    var list = faces._l; if (!list) { list = faces._l = []; for (i = 0; i < faces.length; i++) list.push({ q: [], z: 0, f: faces[i] }); }
    for (i = 0; i < list.length; i++) {
      var it = list[i], f = it.f, w = f.w, q = it.q, z = 0, pts = f.p, np = pts.length;
      var a = w === 1 ? t * .9 : w === 2 ? flap : w === 3 ? -flap : w === 4 ? t * 2.2 : w === 6 ? t * 7 : w === 7 ? -t * 7 : 0;
      var ca = a ? cos(a) : 1, sa = a ? sin(a) : 0;
      if (scat > .01 && f.sx === undefined) { f.sx = rnd(i) - .5; f.sy = rnd(i + 99) - .5; f.sz = rnd(i + 199) - .5; }
      for (k = 0; k < np; k++) {
        var x = pts[k][0], y = pts[k][1], zz = pts[k][2], x1, z1;
        if (a) {
          if (w === 6 || w === 7) { var px = w === 6 ? 1.02 : -1.02; x1 = px + (x - px) * ca - zz * sa; zz = (x - px) * sa + zz * ca; x = x1; }
          else { x1 = x * ca + zz * sa; zz = -x * sa + zz * ca; x = x1; }
        }
        if (w === 5) { x += sin(t * 2.6 + y * 4) * .07 * -min(0, y); }
        if (scat > .01) { x += f.sx * scat; y += f.sy * scat; zz += f.sz * scat; }
        x1 = x * cyw + zz * syw; z1 = -x * syw + zz * cyw;
        var y1 = y * cp - z1 * sp; z1 = y * sp + z1 * cp;
        q[k * 3] = x1 * cr - y1 * sr; q[k * 3 + 1] = x1 * sr + y1 * cr; q[k * 3 + 2] = z1; z += z1;
      }
      it.z = z / np;
    }
    list.sort(function (m, n) { return m.z - n.z; });
    var L = P.ld, lx = L[0], ly = L[1], lz = L[2], amb = P.am, dk = P.df, sk = P.sp, pw = P.pw, rk = P.rm * .6, rc = P[P.rc], bg = P.bg, fg = P.fg, lc = P.lc;
    var br = lt.b, lr = lc[0] * lt.r, lgc = lc[1] * lt.g, lb = lc[2] * lt.l;
    g.globalAlpha = alpha * (P.gs || 1); g.lineJoin = "round"; g.lineWidth = .7;
    for (i = 0; i < list.length; i++) {
      var m = list[i], v = m.q, c = m.f.c;
      var ux = v[3] - v[0], uy = v[4] - v[1], uz = v[5] - v[2], wx = v[6] - v[0], wy = v[7] - v[1], wz = v[8] - v[2];
      var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, nl = Math.hypot(nx, ny, nz) || 1;
      if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
      var dif = max(0, (nx * lx + ny * ly + nz * lz) / nl), rim = Math.pow(1 - nz / nl, 2.2), em = m.f.g;
      var sh = (amb + dk * dif) * br + em * .55, spec = Math.pow(dif, pw) * 150 * sk * br, rr = rim * rk;
      var R = c[0] * sh * lr + rc[0] * rr + spec * lr, G = c[1] * sh * lgc + rc[1] * rr + spec * lgc, B = c[2] * sh * lb + rc[2] * rr + spec * lb;
      if (fg) { var fz = clamp((.7 - m.z) / 1.6) * fg; R += (bg[0] * 1.6 - R) * fz; G += (bg[1] * 1.6 - G) * fz; B += (bg[2] * 1.6 - B) * fz; }
      var col = "rgb(" + (min(255, R) | 0) + "," + (min(255, G) | 0) + "," + (min(255, B) | 0) + ")";
      g.beginPath();
      for (k = 0; k < v.length; k += 3) { var s = D / (D - v[k + 2]) * S, X = cx + v[k] * s, Y = cy - v[k + 1] * s; if (k) g.lineTo(X, Y); else g.moveTo(X, Y); }
      g.closePath(); g.fillStyle = col; g.fill(); g.strokeStyle = col; g.stroke();
    }
    g.globalAlpha = 1;
  }
  var D = 4.2;

  /* ---------------- lapisan 2D ---------------- */
  var sprites = {};
  function glow(c) {
    var k = c.join();
    if (!sprites[k]) { var cv = document.createElement("canvas"); cv.width = cv.height = 64; var g = cv.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, rgb(c, .9)); gr.addColorStop(.35, rgb(c, .35)); gr.addColorStop(1, rgb(c, 0)); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); sprites[k] = cv; }
    return sprites[k];
  }
  function blob(g, c, x, y, r, a) { if (a <= 0) return; g.globalAlpha = a; g.drawImage(glow(c), x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }

  function hexFloor(g, P, W, H, t, a) {
    if (a <= 0) return;
    var hz = H * .46, f = min(W, H) * .95, R = .5, dx = R * Math.sqrt(3), dz = R * 1.5, scroll = (t * .35) % (dz * 2), row, col, i;
    g.lineJoin = "round";
    for (row = 8; row >= 0; row--) {
      var z0 = 1.25 + row * dz - scroll, fade = a * clamp(1 - (z0 - 1) / 6.2) * clamp((z0 - .55) * 1.6);
      if (fade <= .02) continue;
      g.beginPath();
      for (col = -5; col <= 5; col++) {
        var x0 = col * dx + (row & 1 ? dx / 2 : 0), first = true, sx, sy;
        for (i = 0; i <= 6; i++) {
          var an = Math.PI / 6 + i * Math.PI / 3, x = x0 + cos(an) * R * .93, z = max(.55, z0 + sin(an) * R * .93);
          sx = W / 2 + x / z * f * .7; sy = hz + f * .62 / z;
          if (first) g.moveTo(sx, sy); else g.lineTo(sx, sy); first = false;
        }
      }
      g.strokeStyle = rgb(P.a, fade * .28); g.lineWidth = max(2, 7 / z0); g.stroke();
      g.strokeStyle = rgb(P.k, fade * .8); g.lineWidth = max(.6, 1.7 / z0); g.stroke();
    }
  }

  function shape(g, kind, s, c, k, i, t) {
    var j, a;
    g.fillStyle = rgb(c); g.strokeStyle = rgb(c); g.beginPath();
    switch (kind) {
      case "petal": g.moveTo(-s * 2, 0); g.quadraticCurveTo(0, -s, s * 2, -s * .3); g.quadraticCurveTo(0, s * .7, -s * 2, 0); g.fill(); g.beginPath(); g.fillStyle = rgb(k); g.ellipse(s * .3, -s * .15, s * .8, s * .18, -.1, 0, TAU); g.fill(); break;
      case "star": case "spark": var n = kind === "star" ? 5 : 4; for (j = 0; j < n * 2; j++) { a = j / (n * 2) * TAU; var r = j % 2 ? s * (n === 4 ? .28 : .5) : s * 1.5; g.lineTo(cos(a) * r, sin(a) * r); } g.fill(); break;
      case "snow": g.lineWidth = max(.7, s * .25); for (j = 0; j < 3; j++) { a = j * Math.PI / 3; g.moveTo(-cos(a) * s * 1.4, -sin(a) * s * 1.4); g.lineTo(cos(a) * s * 1.4, sin(a) * s * 1.4); } g.stroke(); break;
      case "heart": g.moveTo(0, s); g.bezierCurveTo(-s * 2, -s * .2, -s * .9, -s * 1.7, 0, -s * .55); g.bezierCurveTo(s * .9, -s * 1.7, s * 2, -s * .2, 0, s); g.fill(); break;
      case "code": g.font = "700 " + (s * 3 | 0) + "px monospace"; g.fillText("01<>{}#$7A".charAt((i + (t * 4 | 0)) % 10), 0, 0); break;
      case "bit": g.fillRect(-s * 1.8, -s * .35, s * 3.6, s * .7); break;
      case "shard": g.moveTo(-s * 2, s * .2); g.lineTo(s * .4, -s * .6); g.lineTo(s * 1.8, 0); g.lineTo(0, s * .5); g.fill(); break;
      case "streak": g.fillRect(-s * .25, -s * 4, s * .5, s * 8); break;
      case "feather": g.ellipse(0, 0, s * 2.2, s * .6, 0, 0, TAU); g.fill(); g.beginPath(); g.strokeStyle = rgb(k); g.lineWidth = .8; g.moveTo(-s * 2.6, 0); g.lineTo(s * 2, 0); g.stroke(); break;
      default: g.arc(0, 0, s * (kind === "ember" ? .7 : 1), 0, TAU); g.fill();
    }
  }
  /* partikel tanpa status: posisi = fungsi waktu; pola gerak (mo) berbeda tiap tema.
     Ada kedalaman (zd): partikel jauh lebih kecil, redup, dan lambat (paralaks); partikel cepat berekor. */
  var TAILK = { ember: 1, shard: 1, bit: 1, spark: 1, star: 1 };
  function particles(g, P, W, H, t, n, a, rush) {
    var u = min(W, H) / 100, mo = P.mo, CX = W * .5, CY = H * .42, R = max(W, H) * .62, tail = TAILK[P.pt];
    for (var i = 0; i < n; i++) {
      var d = rnd(i), e = rnd(i + 7), h = rnd(i + 19), zd = rnd(i + 41), ds = .7 + zd * .6, sp = (.045 + d * .1) * ds, p = (e + t * sp * (1 + rush * 2)) % 1, x, y, rot = i + t * (d - .5) * 3, q = a, vx = 0, vy = 0;
      if (mo === "rise") { y = H * 1.05 - p * H * 1.1; x = h * W + sin(t * (1 + d * 2) + i) * u * (4 + p * 9); q *= 1 - p * .6; vy = -1; }
      else if (mo === "snow") { y = p * H * 1.1 - H * .05; x = h * W + sin(t * .7 + i) * u * 12 + rush * sin(y * .02 + t * 5) * u * 22; vx = .15; vy = 1; }
      else if (mo === "rain") { p = (e + t * (.2 + d * .3) * ds) % 1; x = (i % 17 + .5) / 17 * W; y = p * H * 1.15 - H * .08; rot = 0; q *= .4 + p * .8; vy = 1; }
      else if (mo === "vortex") { p = (e + t * (.08 + d * .12) * ds) % 1; var an = h * TAU + p * 7 + t * .4, rr = (1 - p) * R; x = CX + cos(an) * rr; y = CY + sin(an) * rr * .7; rot = an + 1.57; q *= min(1, p * 5); vx = -sin(an) * .7; vy = cos(an) * .5; }
      else if (mo === "burst") { p = (e + t * (.18 + d * .2) * ds) % 1; var bn = h * TAU, br = p * R; x = CX + cos(bn) * br; y = CY + sin(bn) * br; rot = bn; q *= 1 - p; vx = cos(bn); vy = sin(bn); }
      else if (mo === "orbit") { var on = h * TAU + t * (.15 + d * .35) * ds, ox = (.12 + e * .5) * W; x = CX + cos(on) * ox; y = CY + sin(on) * ox * .36 + (rnd(i + 3) - .5) * H * .5; }
      else if (mo === "side") { p = (e + t * sp * 3) % 1; x = (i % 2 ? p : 1 - p) * W * 1.2 - W * .1; y = h * H; rot = 0; vx = i % 2 ? 1 : -1; }
      else if (mo === "float") { x = h * W + sin(t * (.4 + d) + i) * u * 16; y = e * H + cos(t * (.3 + d * .5) + i * 2) * u * 14; }
      else { y = p * H * 1.1 - H * .05; x = h * W * 1.1 - W * .05 + sin(t * (.6 + d) + i) * u * 5 - rush * p * W * .4; if (rush > .1) rot = -.6; vx = -.3 - rush * .4; vy = 1; }
      q *= .5 + .5 * zd;
      var s = u * (.55 + d * d * 1.7) * (.6 + zd * .8), c = i % 3 === 0 ? P.k : i % 3 === 1 ? P.a : P.b;
      if (d > .72) blob(g, P.a, x, y, s * 4, q * .55);
      if (tail && zd > .3 && (vx || vy)) { var tl_ = s * (4 + rush * 6); g.globalAlpha = clamp(q * .32); g.strokeStyle = rgb(c); g.lineWidth = max(.7, s * .45); g.beginPath(); g.moveTo(x, y); g.lineTo(x - vx * tl_, y - vy * tl_); g.stroke(); }
      g.save(); g.translate(x, y); g.rotate(P.pt === "code" || P.pt === "heart" ? sin(t + i) * .3 : rot);
      g.globalAlpha = clamp(q * (.75 + .25 * sin(t * 3 + i * 2)));
      shape(g, P.pt, s, c, P.k, i, t); g.restore();
    }
    g.globalAlpha = 1;
  }
  /* tebasan: sabit meruncing yang digambar maju lalu memudar */
  function slash(g, P, cx, cy, len, ang, bend, p, w) {
    if (p <= 0 || p >= 1) return;
    var head = ease(clamp(p * 2.4)), tail = ease(clamp(p * 1.7 - .55)); if (head <= tail) return;
    g.save(); g.translate(cx, cy); g.rotate(ang);
    var pt = function (u, off) { return [(u - .5) * len, -sin(u * Math.PI) * bend + off * sin((u - tail) / (head - tail) * Math.PI)]; };
    [[w * 2.6, P.a, .45], [w, P.a, .95], [w * .42, P.k, 1]].forEach(function (L) {
      var i, q; g.beginPath();
      for (i = 0; i <= 14; i++) { q = pt(tail + (head - tail) * i / 14, -L[0]); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }
      for (i = 14; i >= 0; i--) { q = pt(tail + (head - tail) * i / 14, L[0] * .35); g.lineTo(q[0], q[1]); }
      g.fillStyle = rgb(L[1], L[2] * (1 - seg(p, .7, 1))); g.fill();
    });
    g.restore();
  }
  function glitch(g, P, W, H, t, a) {
    if (a <= 0) return;
    var f = t * 18 | 0;
    for (var i = 0; i < 26; i++) {
      var r = rnd(f * 31 + i); if (r > a) continue;
      var y = rnd(f * 13 + i * 3) * H, x = rnd(f * 7 + i * 5) * W - W * .1, w = W * (.04 + rnd(f + i * 11) * .32), h = 1 + rnd(i + f * 3) * 6;
      g.fillStyle = rgb(i % 3 ? P.a : P.b, .8); g.fillRect(x, y, w, h);
      g.fillStyle = rgb(P.k, .65); g.fillRect(x + 5, y + h, w * .5, 1.5);
    }
  }
  function bolt(g, P, W, H, seed, a) {
    if (a <= 0) return;
    var x = W * (.1 + rnd(seed) * .8), y = 0, i;
    g.beginPath(); g.moveTo(x, y);
    for (i = 1; i <= 9; i++) g.lineTo(x += (rnd(seed + i) - .5) * W * .2, y += H * .065);
    g.strokeStyle = rgb(P.b, a * .5); g.lineWidth = 7; g.stroke(); g.strokeStyle = rgb(P.k, a); g.lineWidth = 1.8; g.stroke();
  }

  function line(g, pts, c, a, w) { g.beginPath(); for (var i = 0; i < pts.length; i++) { if (i) g.lineTo(pts[i][0], pts[i][1]); else g.moveTo(pts[i][0], pts[i][1]); } g.strokeStyle = rgb(c, clamp(a)); g.lineWidth = w; g.stroke(); }
  function ring(g, x, y, rx, ry, c, a, w) { if (a <= 0 || rx <= 0) return; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.strokeStyle = rgb(c, clamp(a)); g.lineWidth = w; g.stroke(); }
  function poly(g, pts, c, a) { g.beginPath(); for (var i = 0; i < pts.length; i++) { if (i) g.lineTo(pts[i][0], pts[i][1]); else g.moveTo(pts[i][0], pts[i][1]); } g.closePath(); g.fillStyle = rgb(c, clamp(a)); g.fill(); }
  function rays(g, x, y, n, len, width, rot, c, a) { for (var i = 0; i < n; i++) { var q = rot + i / n * TAU; poly(g, [[x, y], [x + cos(q - width) * len, y + sin(q - width) * len], [x + cos(q + width) * len, y + sin(q + width) * len]], c, a); } }

  /* ---------- lantai / latar: satu gaya per tema ---------- */
  var SCENE = {
    hex: hexFloor,
    constellation: function (g, P, W, H, t, a) {
      var pts = [], i; for (i = 0; i < 14; i++) pts.push([rnd(i + 2) * W + sin(t * .3 + i) * 8, rnd(i + 50) * H + cos(t * .25 + i) * 8]);
      for (i = 0; i < 13; i++) line(g, [pts[i], pts[i + 1]], P.a, a * .3, 1);
      pts.forEach(function (p, i) { blob(g, P.k, p[0], p[1], 5 + 4 * sin(t * 3 + i), a); });
    },
    ice: function (g, P, W, H, t, a) {
      for (var i = 0; i < 18; i++) { var x = i / 17 * W, h = H * (.06 + rnd(i) * .17) * a, w = W * .045; poly(g, [[x - w, H], [x, H - h], [x + w, H]], i % 2 ? P.a : P.b, a * .4); line(g, [[x, H - h], [x, H]], P.k, a * .5, 1); }
      for (i = 0; i < 12; i++) { var y = rnd(i + 9) * H * .14, l = H * (.02 + rnd(i + 30) * .08) * a, ix = rnd(i + 4) * W; poly(g, [[ix - 7, 0], [ix, l + y * .3], [ix + 7, 0]], P.k, a * .45); }
    },
    flames: function (g, P, W, H, t, a) {
      [[P.b, .24, 0], [P.a, .18, 1.7], [P.k, .09, 3.1]].forEach(function (L) {
        var pts = [[0, H]], i; for (i = 0; i <= 24; i++) pts.push([i / 24 * W, H - H * L[1] * a * (.45 + .55 * abs(sin(i * 1.9 + t * 5 + L[2]) * sin(i * .7 - t * 3)))]);
        pts.push([W, H]); poly(g, pts, L[0], a * .5);
      });
    },
    ripples: function (g, P, W, H, t, a) {
      for (var i = 0; i < 5; i++) { var p = (t * .35 + i / 5) % 1; g.save(); g.translate(W * .5, H * .43); g.scale(1 + p * 4, 1 + p * 4); var s = min(W, H) * .13; g.beginPath(); g.moveTo(0, s); g.bezierCurveTo(-s * 2, -s * .2, -s * .9, -s * 1.7, 0, -s * .55); g.bezierCurveTo(s * .9, -s * 1.7, s * 2, -s * .2, 0, s); g.strokeStyle = rgb(i % 2 ? P.a : P.k, a * (1 - p)); g.lineWidth = 2.5 / (1 + p * 4); g.stroke(); g.restore(); }
    },
    spiral: function (g, P, W, H, t, a) {
      var R = max(W, H) * .6, arm, i;
      for (arm = 0; arm < 3; arm++) for (i = 0; i < 40; i++) { var r = i / 40 * R, q = arm / 3 * TAU + i * .16 - t * .35; blob(g, arm % 2 ? P.b : P.a, W * .5 + cos(q) * r, H * .44 + sin(q) * r * .46, 4 + i * .35, a * .55 * (1 - i / 44)); }
    },
    synth: function (g, P, W, H, t, a) {
      var hz = H * .6, i; blob(g, P.b, W * .5, hz, W * .55, a * .8);
      for (i = -8; i <= 8; i++) line(g, [[W * .5 + i * W * .045, hz], [W * .5 + i * W * .25, H]], P.a, a * .7, 1.4);
      for (i = 0; i < 9; i++) { var p = (i + t * 1.3 % 1) / 9, y = hz + p * p * (H - hz); line(g, [[0, y], [W, y]], i % 2 ? P.a : P.b, a * (.3 + p * .7), 1 + p * 2); }
    },
    coderain: function (g, P, W, H, t, a) {
      var n = 15, fs = max(8, W / n * .72), i, j; g.font = "700 " + (fs | 0) + "px monospace";
      for (i = 0; i < n; i++) { var head = ((rnd(i) + t * (.18 + rnd(i + 5) * .25)) % 1) * (H * 1.5); for (j = 0; j < 12; j++) { var y = head - j * fs * 1.15; if (y < 0 || y > H) continue; g.fillStyle = rgb(j ? P.a : P.k, a * (1 - j / 12)); g.fillText("01アカサタ7Z<>".charAt((i * 7 + j + (t * 6 | 0)) % 12), i * W / n, y); } }
    },
    ribbons: function (g, P, W, H, t, a) {
      for (var k = 0; k < 4; k++) { var top = [], bot = [], i; for (i = 0; i <= 20; i++) { var x = i / 20 * W, y = H * (.1 + k * .11) + sin(i * .42 + t * (.9 + k * .2) + k * 2) * H * .055; top.push([x, y]); bot.unshift([x, y + H * (.08 + .05 * sin(i * .6 - t + k))]); } poly(g, top.concat(bot), k % 2 ? P.b : P.a, a * .25); line(g, top, P.k, a * .35, 1.2); }
    },
    radar: function (g, P, W, H, t, a) {
      var x = W * .5, y = H * .43, R = min(W * .6, H * .45), i;
      for (i = 1; i <= 4; i++) ring(g, x, y, R * i / 4, R * i / 4, P.a, a * .45, 1);
      line(g, [[x - R, y], [x + R, y]], P.a, a * .35, 1); line(g, [[x, y - R], [x, y + R]], P.a, a * .35, 1);
      for (i = 0; i < 9; i++) { var q = t * 2.2 - i * .09; line(g, [[x, y], [x + cos(q) * R, y + sin(q) * R]], P.a, a * (1 - i / 9) * .8, 3); }
      var sy = (t * .5 % 1) * H; line(g, [[0, sy], [W, sy]], P.k, a * .5, 1.5);
    },
    throne: function (g, P, W, H, t, a) {
      var hz = H * .62, r, c;
      for (r = 0; r < 6; r++) for (c = -6; c < 6; c++) { if ((r + c) & 1) continue; var y0 = hz + Math.pow(r / 6, 1.6) * (H - hz), y1 = hz + Math.pow((r + 1) / 6, 1.6) * (H - hz), k0 = .06 + r / 6 * .2, k1 = .06 + (r + 1) / 6 * .2; poly(g, [[W * .5 + c * W * k0, y0], [W * .5 + (c + 1) * W * k0, y0], [W * .5 + (c + 1) * W * k1, y1], [W * .5 + c * W * k1, y1]], P.a, a * .38); }
      [[0, 1], [W, -1]].forEach(function (s) { var x = s[0], d = s[1], sw = sin(t * 1.3) * 5; poly(g, [[x, 0], [x + d * W * .2, 0], [x + d * (W * .06) + sw, H * .34], [x + d * W * .13 + sw, H * .7], [x, H * .75]], P.b, a * .6); line(g, [[x + d * W * .2, 0], [x + d * (W * .06) + sw, H * .34], [x + d * W * .13 + sw, H * .7]], P.k, a * .7, 2); });
    },
    tunnel: function (g, P, W, H, t, a) {
      for (var i = 0; i < 9; i++) { var p = (i / 9 + t * .3) % 1, r = p * p * max(W, H) * .8 + 8; ring(g, W * .5, H * .43, r, r, i % 2 ? P.a : P.b, a * p, 1 + p * 4); }
    },
    clouds: function (g, P, W, H, t, a) {
      var i; for (i = 0; i < 14; i++) blob(g, i % 2 ? P.a : P.b, ((rnd(i) + t * .02 * (1 + i % 3)) % 1.2 - .1) * W, rnd(i + 8) * H * .2, W * (.14 + rnd(i + 3) * .14), a * .55);
      for (i = 0; i < 40; i++) { var p = (rnd(i + 60) + t * 1.1) % 1, x = rnd(i + 90) * W * 1.3 - p * W * .25, y = p * H; line(g, [[x, y], [x - 4, y + 15]], P.k, a * .28, 1); }
    },
    rainbow: function (g, P, W, H, t, a) {
      var cols = [[255, 90, 130], [255, 180, 70], [120, 235, 150], [80, 190, 255], [180, 120, 255]];
      cols.forEach(function (c, i) { var r = min(W, H) * (.5 + i * .085); g.beginPath(); g.ellipse(W * .5, H * .72, r, r, 0, Math.PI, Math.PI + Math.PI * a); g.strokeStyle = rgb(c, a * .5); g.lineWidth = min(W, H) * .06; g.stroke(); });
      for (var i = 0; i < 6; i++) blob(g, cols[i % 5], W * (.5 + sin(t * .5 + i * 2) * .42), H * (.5 + cos(t * .4 + i) * .34), W * .18, a * .35);
    },
    godrays: function (g, P, W, H, t, a) {
      rays(g, W * .5, -H * .08, 14, max(W, H) * 1.3, .07, t * .08, P.a, a * .16);
      for (var i = 0; i < 4; i++) ring(g, W * .5, H * .4, min(W, H) * (.24 + i * .1), min(W, H) * (.24 + i * .1), P.k, a * (.4 - i * .08) * (.7 + .3 * sin(t * 2 + i)), 1.4);
      for (i = 0; i < 16; i++) blob(g, P.k, rnd(i) * W, H * .88 + rnd(i + 4) * H * .1, W * .12, a * .28);
    }
  };

  /* ---------- klimaks: p = 0..1 ---------- */
  var CLIMAX = {
    slash: function (g, P, W, H, p, t, u, L) {
      var w = u * .02;
      slash(g, P, W * .5, H * .42, L, -.62, u * .16, p / .6, w); slash(g, P, W * .52, H * .44, L * .9, .7, -u * .2, (p - .14) / .6, w * .85);
      slash(g, P, W * .46, H * .48, L * .7, 1.5, u * .25, (p - .3) / .6, w * .7); slash(g, P, W * .5, H * .5, L, -.8, u * .05, (p - .6) / .4, w);
    },
    supernova: function (g, P, W, H, p, t, u) {
      var x = W * .5, y = H * .42, k = sin(p * Math.PI);
      rays(g, x, y, 12, u * 1.5 * ease(p), .045, t * .8, P.k, k * .7); rays(g, x, y, 12, u * ease(p), .09, -t * .5, P.a, k * .5); blob(g, P.k, x, y, u * .7 * k, k);
      for (var i = 0; i < 6; i++) { var q = clamp(p * 1.8 - i * .13), sx = W * (1.1 - q * 1.4) + rnd(i) * W * .3, sy = H * (rnd(i + 5) * .5 + q * .35); if (q > 0 && q < 1) line(g, [[sx, sy], [sx + u * .22, sy - u * .1]], P.k, 1 - q, 3); }
    },
    freeze: function (g, P, W, H, p, t, u) {
      var k = ease(clamp(p * 1.7)) * (1 - seg(p, .75, 1)), i;
      for (i = 0; i < 22; i++) { var an = i / 22 * TAU, ex = W * .5 + cos(an) * W * .72, ey = H * .45 + sin(an) * H * .6, len = (.2 + rnd(i) * .3) * k, tx = ex + (W * .5 - ex) * len, ty = ey + (H * .45 - ey) * len, nx = -sin(an) * u * .045, ny = cos(an) * u * .045; poly(g, [[ex + nx, ey + ny], [tx, ty], [ex - nx, ey - ny]], i % 2 ? P.a : P.k, k * .75); }
    },
    firewave: function (g, P, W, H, p, t, u) {
      var y = H * (1.1 - p * 1.35), a = sin(p * Math.PI);
      for (var i = 0; i < 28; i++) { var x = i / 27 * W, yy = y + sin(i * 1.3 + t * 9) * u * .07; blob(g, P.a, x, yy, u * .17, a); blob(g, P.b, x, yy + u * .09, u * .12, a); blob(g, P.k, x, yy - u * .02, u * .05, a); }
    },
    heartbeat: function (g, P, W, H, p, t, u) {
      for (var i = 0; i < 26; i++) { var an = i / 26 * TAU, q = ease(clamp(p * 1.4 - (i % 2) * .2)), r = q * u * .75; if (q <= 0) continue; var X = Math.pow(sin(an), 3), Y = -(13 * cos(an) - 5 * cos(2 * an) - 2 * cos(3 * an) - cos(4 * an)) / 16; g.save(); g.translate(W * .5 + X * r, H * .42 + Y * r); g.globalAlpha = 1 - seg(p, .6, 1); shape(g, "heart", u * .028, i % 2 ? P.a : P.k, P.k, i, t); g.restore(); }
      g.globalAlpha = 1;
    },
    meteor: function (g, P, W, H, p, t, u) {
      for (var i = 0; i < 9; i++) { var q = p * 1.9 - rnd(i) * .85; if (q <= 0 || q >= 1) continue; var x = W * (rnd(i + 3) * 1.2 + .2) - q * W * .8, y = -H * .1 + q * H * .95; line(g, [[x, y], [x + u * .22, y - u * .26]], P.a, .55, 6); line(g, [[x, y], [x + u * .12, y - u * .14]], P.k, .95, 2.5); blob(g, P.k, x, y, u * .07, 1); }
    },
    lasers: function (g, P, W, H, p, t) {
      var a = sin(p * Math.PI);
      for (var i = 0; i < 6; i++) { var x = ((i / 6 + p * .5 * (i % 2 ? 1 : -1)) % 1 + 1) % 1 * W, y = ((rnd(i) + p * .4) % 1) * H, c = i % 2 ? P.a : P.b; line(g, [[x, 0], [W - x, H]], c, a * .4, 9); line(g, [[x, 0], [W - x, H]], P.k, a, 1.5); line(g, [[0, y], [W, H - y]], c, a * .6, 2); }
    },
    dissolve: function (g, P, W, H, p, t) {
      var a = sin(p * Math.PI), n = 12, cw = W / n;
      for (var i = 0; i < n; i++) for (var j = 0; j < 22; j++) { if (rnd(i * 31 + j + (t * 8 | 0)) > a * .45) continue; g.fillStyle = rgb(j % 4 ? P.a : P.k, .55); g.fillRect(i * cw + 1, j * H / 22, cw - 2, H / 22 - 2); }
      var y = p * H; line(g, [[0, y], [W, y]], P.k, a, 3);
    },
    borealis: function (g, P, W, H, p, t, u) {
      var a = sin(p * Math.PI);
      for (var i = 0; i < 16; i++) { var x = (i + .5) / 16 * W + sin(t * 2 + i) * 9, h = H * (.3 + .55 * abs(sin(i * .9 + p * 5))), top = H * .72 - h * ease(clamp(p * 2)); poly(g, [[x - u * .03, H * .72], [x, top], [x + u * .03, H * .72]], i % 2 ? P.a : P.b, a * .55); }
      ring(g, W * .5, H * .72, W * p, W * p * .25, P.k, 1 - p, 3);
    },
    lockon: function (g, P, W, H, p, t, u) {
      var x = W * .5, y = H * .41, s = u * (.55 - ease(clamp(p * 2)) * .3), a = 1 - seg(p, .8, 1);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) { line(g, [[x + c[0] * s, y + c[1] * s - c[1] * s * .4], [x + c[0] * s, y + c[1] * s], [x + c[0] * s - c[0] * s * .4, y + c[1] * s]], P.a, a, 3); });
      var f = seg(p, .5, .65) * (1 - seg(p, .75, 1));
      if (f > 0) { [-1, 1].forEach(function (d) { line(g, [[x + d * u * .28, y], [x + d * u * .08, H]], P.a, f, 11); line(g, [[x + d * u * .28, y], [x + d * u * .08, H]], P.k, f, 3); }); blob(g, P.a, x, H, u * .5, f); }
    },
    fireworks: function (g, P, W, H, p, t, u) {
      for (var k = 0; k < 4; k++) { var q = clamp(p * 1.8 - k * .25); if (q <= 0 || q >= 1) continue; var x = W * (.15 + rnd(k + 2) * .7), y = H * (.1 + rnd(k + 8) * .35), r = ease(q) * u * .33; for (var i = 0; i < 20; i++) { var an = i / 20 * TAU; line(g, [[x + cos(an) * r * .65, y + sin(an) * r * .65 + q * q * u * .12], [x + cos(an) * r, y + sin(an) * r + q * q * u * .12]], i % 2 ? P.a : k % 2 ? P.b : P.k, 1 - q, 2.5); } blob(g, P.k, x, y, u * .1, 1 - q * 2); }
    },
    implode: function (g, P, W, H, p, t, u) {
      var x = W * .5, y = H * .43, a = sin(p * Math.PI);
      for (var i = 0; i < 40; i++) { var an = i / 40 * TAU + p * 3, q = (rnd(i) + p * 2) % 1, r = (1 - q) * max(W, H) * .7; line(g, [[x + cos(an) * r, y + sin(an) * r], [x + cos(an + .12) * r * 1.25, y + sin(an + .12) * r * 1.25]], i % 2 ? P.a : P.k, a * q, 2); }
      var f = max(0, 1 - abs(p - .75) / .2); blob(g, P.k, x, y, u * .9 * f, f);
    },
    thunder: function (g, P, W, H, p, t, u) {
      var k = Math.floor(p * 7), f = 1 - (p * 7 % 1);
      if (p > 0 && p < 1) { bolt(g, P, W, H * 1.4, k * 13 + 3, f); if (k % 2) bolt(g, P, W, H * 1.1, k * 29 + 11, f); blob(g, P.k, W * .5, H * .15, W * .8, f * .35); }
    },
    prism: function (g, P, W, H, p, t, u) {
      var cols = [[255, 90, 130], [255, 190, 70], [120, 240, 150], [80, 200, 255], [190, 130, 255]], x = W * .5, y = H * .42, a = sin(p * Math.PI);
      cols.forEach(function (c, i) { var q = clamp(p * 1.6 - i * .12); ring(g, x, y, ease(q) * u * .9, ease(q) * u * .9, c, 1 - q, 6); rays(g, x, y, 3, max(W, H) * ease(p), .035, i * TAU / 15 + t * .6, c, a * .4); });
    },
    pillar: function (g, P, W, H, p, t, u) {
      var x = W * .5, a = sin(p * Math.PI), w = u * .34 * ease(clamp(p * 2.5));
      var gr = g.createLinearGradient(x - w, 0, x + w, 0); gr.addColorStop(0, rgb(P.a, 0)); gr.addColorStop(.5, rgb(P.k, a * .85)); gr.addColorStop(1, rgb(P.a, 0)); g.fillStyle = gr; g.fillRect(x - w, 0, w * 2, H);
      for (var i = 0; i < 4; i++) { var q = (p * 1.6 + i / 4) % 1; ring(g, x, H * (.15 + q * .65), u * (.2 + q * .3), u * (.05 + q * .08), P.k, a * (1 - q), 2.5); }
    }
  };

  /* ---------- gerak masuk (l: 0->1) dan gerak diam: mengubah posisi/rotasi/skala objek ---------- */
  var ENTER = {
    leap: function (o, i) { o.y -= i * 1.1; o.x += i * .5; o.s *= 1 + i * 1.5; o.yaw -= i * 3.6; o.pitch += i * .7; o.roll += i * .5; },
    spin: function (o, i) { o.s *= 1 - i * .95; o.yaw += i * 12; o.roll += i * 5; },
    assemble: function (o, i) { o.scatter = i * i * 2.6; o.yaw -= i * 2; },
    rise: function (o, i) { o.y += i * 1.5; o.pitch -= i * .9; o.s *= 1 - i * .35; },
    pop: function (o, i, l) { o.s *= max(.01, 1 - Math.pow(2, -8 * l) * cos(l * 14)); },
    far: function (o, i) { o.s *= 1 / (1 + i * 14); o.x -= i * .55; o.y -= i * .45; o.roll += i * 2; },
    fly: function (o, i) { o.x += i * 1.3; o.y += sin(i * 9) * .18; o.roll -= i * .9; o.yaw += i * 1.6; },
    descend: function (o, i) { o.y -= i * 1.2; o.alpha *= 1 - i; },
    materialize: function (o, i, l, t) { o.x += (rnd(t * 20 | 0) - .5) * i * .5; o.alpha *= rnd((t * 24 | 0) + 5) < l * 1.3 ? 1 : .15; o.s *= 1 + i * .25; },
    coil: function (o, i) { o.yaw -= i * 9; o.y += i * .9; o.s *= 1 - i * .5; }
  };
  var IDLE = {
    stance: function (o, t, u) { o.yaw = sin(t * .85) * .62; o.roll = sin(t * 1.1) * .05; o.y += sin(t * 1.8) * .012; },
    turn: function (o, t) { o.yaw = t * 1.1; o.roll = sin(t * .7) * .16; },
    crystal: function (o, t) { o.yaw = t * .45; o.y += sin(t * .9) * .03; o.pitch = .1; },
    soar: function (o, t) { o.yaw = sin(t * .7) * .35; o.y += sin(t * 3.4) * .035; o.pitch = sin(t * 1.7) * .14; },
    beat: function (o, t) { var p = t * 1.25 % 1; o.s *= 1 + .16 * max(0, sin(p * 18)) * (p < .35 ? 1 : 0); o.yaw = sin(t * .9) * .45; },
    revolve: function (o, t) { o.yaw = t * .5; o.roll = -.18; o.x += sin(t * .6) * .07; o.y += cos(t * .6) * .025; },
    tumble: function (o, t) { o.yaw = t * .75; o.pitch = t * .5; o.roll = t * .2; },
    scan: function (o, t) { var k = sin(t * 1.4); o.yaw = (k > 0 ? 1 : -1) * Math.pow(abs(k), .25) * .65; o.pitch = .08; },
    swim: function (o, t) { var p = sin(t * 2.2); o.y -= p * .05; o.sy = 1 - p * .12; o.sx = 1 + p * .1; o.x += sin(t * .7) * .1; },
    patrol: function (o, t) { o.x += sin(t * 1.3) * .2; o.y += sin(t * 2.6) * .045; o.roll = -cos(t * 1.3) * .3; o.pitch = .34; o.yaw = sin(t * .65) * .5; },
    showcase: function (o, t) { o.yaw = t * .65; o.pitch = .36; o.y += sin(t * 1.2) * .018; },
    gate: function (o, t) { o.yaw = sin(t * .6) * .7; o.roll = t * .5; },
    serpent: function (o, t) { o.yaw = sin(t * .9) * 1.1; o.x += sin(t * 1.8) * .09; o.y += cos(t * .9) * .05; },
    flutter: function (o, t) { o.x += sin(t * 1.1) * .18; o.y += sin(t * 2.2) * .07; o.yaw = sin(t * .8) * .4; o.roll = cos(t * 1.1) * .22; o.pitch = .3; },
    solemn: function (o, t) { o.yaw = sin(t * .4) * .3; o.y += sin(t * .8) * .022; o.pitch = .06; }
  };

  /* ---------------- pose objek 3D (gerak masuk + gerak diam + kamera) pada waktu tema c ---------------- */
  function pose(it, tt, c, poster) {
    var P = it.P, W = it.w, H = it.h, u = min(W, H), tl = P.tl, cam = P.cam, mini = it.mini;
    var lin = poster ? 1 : seg(c, .45, tl[0]), l = ease(lin);
    var o = it.o || (it.o = {});
    o.x = 0; o.y = 0; o.s = 1; o.sx = 1; o.sy = 1; o.yaw = 0; o.pitch = .14; o.roll = 0; o.alpha = 1; o.scatter = 0;
    IDLE[P.mv](o, tt, u); ENTER[P.en](o, 1 - l, lin, tt);
    o.yaw += cam[0] * sin(tt * .45) * 2; o.roll += cam[3] * sin(tt * .8);
    var pk = seg(c, tl[1], tl[2]);
    var close = P.zoom ? ease(seg(c, tl[2], tl[2] + .55)) * (1 - ease(seg(c, tl[3] - .1, tl[3] + .4))) : 0;
    var shk = cam[2] * sin(pk * Math.PI) * u * .012, fr = (tt * 45) | 0;
    var base_ = min(W * .34, H * (mini ? .33 : .25));
    o.S = base_ * o.s * (1 + close * 1.35 + sin(pk * Math.PI) * .12 + cam[1] * seg(c, tl[0], tl[2]));
    o.cx = W * (.5 + o.x) + (shk ? (rnd(fr) - .5) * shk : 0);
    o.cy = H * ((mini ? .47 : .41) + o.y) + close * H * .05 + (shk ? (rnd(fr + 9) - .5) * shk : 0);
    return o;
  }
  function vignette(P) {
    if (P._vig) return P._vig;
    var cv = document.createElement("canvas"); cv.width = cv.height = 96; var g = cv.getContext("2d");
    var gr = g.createRadialGradient(48, 44, 14, 48, 48, 70); gr.addColorStop(0, rgb(P.bg, 0)); gr.addColorStop(1, rgb(P.bg, .75));
    g.fillStyle = gr; g.fillRect(0, 0, 96, 96); return (P._vig = cv);
  }

  /* waktu tema c: 0 .. tl[3]+1. poster=true -> satu bingkai "poster" tetap (untuk thumbnail Toko) */
  function dur(P) { return (P.tl[3] + 1) / P.spd; }
  function render(it, t, poster) {
    var g = it.g, W = it.w, H = it.h, P = it.P, tier = P.tier, mini = it.mini, Q = it.Q;
    var tl = P.tl, E1 = tl[0], K0 = tl[1], K1 = tl[2], O0 = tl[3];
    var c = poster ? K0 + (K1 - K0) * P.pp : t * P.spd, tt = poster ? c + 1.7 : c;
    g.clearRect(0, 0, W, H);
    var u = min(W, H), big = max(W, H), n = ((mini ? 16 + tier * 3 : min(90, 30 + tier * 9)) * Q.pn) | 0;
    /* latar: tema penuh saat aksi, tipis di awal; poster = padat */
    var on = poster ? 1 : seg(c, .25, 1.1) * (1 - seg(c, O0 - .05, O0 + .75)), base = poster ? .93 : .06 + on * .5;
    var gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, rgb(P.bg, base)); gr.addColorStop(.6, rgb(P.bg, base * .7)); gr.addColorStop(1, rgb(P.bg, poster ? .9 : base * .2));
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "lighter";
    blob(g, P.a, W * (.2 + sin(tt * .4) * .08), H * .22, big * .34, .1 + on * .24);
    blob(g, P.b, W * (.82 - sin(tt * .33) * .08), H * .55, big * .32, .08 + on * .2);
    g.globalCompositeOperation = "source-over";
    var sa = poster ? 1 : seg(c, .5, 1.6) * (1 - seg(c, O0 - .25, O0 + .55));
    if (sa > 0) SCENE[P.sc](g, P, W, H, tt, sa);
    particles(g, P, W, H, tt, Math.round(n * (mini ? .55 : .45)), .55, 0);

    var pk = seg(c, K0, K1), pkOn = pk > 0 && pk < 1, lt = lighting(P, tt, pkOn ? pk : -1);
    var vis = poster ? 1 : seg(c, .45, .75) * (1 - seg(c, O0, O0 + .4)), hx = W * .5, hy = H * .42, o, k;
    if (vis > 0) {
      /* bayangan gerak (afterimage) saat masuk & klimaks pada tema yang bergerak cepat */
      if (P.tr && Q.trail && !poster && (c < E1 + .5 || pkOn)) {
        for (k = P.tr; k > 0; k--) {
          o = pose(it, tt - k * .05, c - k * .05, false);
          g.save(); g.translate(o.cx, o.cy); g.scale(o.sx, o.sy);
          drawMesh(g, it.mesh, P, 0, 0, o.S, o.yaw, o.pitch, o.roll, tt - k * .05, clamp(vis * o.alpha) * .3 / k, o.scatter, lt);
          g.restore();
        }
      }
      o = pose(it, tt, c, poster); hx = o.cx; hy = o.cy;
      var S = o.S, va = clamp(vis * o.alpha);
      if (P.sh) { /* bayangan & pantulan lantai */
        g.save(); g.translate(hx, hy + S * 1.04); g.scale(1, .2); blob(g, [0, 0, 0], 0, 0, S * 1.15, .5 * vis);
        g.globalCompositeOperation = "lighter"; blob(g, P.a, 0, 0, S * .95, .3 * vis * lt.b); g.restore();
      }
      g.globalCompositeOperation = "lighter"; blob(g, P.a, hx, hy, S * 1.9, clamp(.42 * va * lt.b)); g.globalCompositeOperation = "source-over";
      g.save(); g.translate(hx, hy); g.scale(o.sx, o.sy);
      drawMesh(g, it.mesh, P, 0, 0, S, o.yaw, o.pitch, o.roll, tt, va, o.scatter, lt);
      g.restore();
    }

    g.globalCompositeOperation = "lighter";
    if (pkOn) CLIMAX[P.fx](g, P, W, H, pk, tt, u, big * .95);
    /* tema tingkat tinggi: klimaks kedua saat close-up */
    var pk2 = seg(c, K1 + .1, K1 + 1);
    if (tier >= 5 && pk2 > 0 && pk2 < 1) CLIMAX[P.fx](g, P, W, H, pk2, tt + 5, u, big);
    if (P.fr && pkOn) { /* kilau lensa */
      var fa = sin(pk * Math.PI) * .8;
      g.save(); g.translate(hx, hy); g.scale(1, .045); blob(g, P.k, 0, 0, big * .75, fa); g.restore();
      g.save(); g.translate(hx, hy); g.rotate(1.5708); g.scale(1, .03); blob(g, P.k, 0, 0, big * .36, fa * .6); g.restore();
    }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    var storm = seg(c, K0 + .5, K0 + 1.1) * (1 - seg(c, K1 + .5, K1 + 1.3));
    particles(g, P, W, H, tt + 31, Math.round(n * (.25 + storm * .45)), .65 + storm * .35, storm);
    if (on > 0) { g.globalAlpha = on * .9; g.drawImage(vignette(P), 0, 0, W, H); g.globalAlpha = 1; }
    var edge = poster ? 0 : max(seg(c, .1, .35) * (1 - seg(c, .75, 1.35)), seg(c, O0 - .1, O0 + .15) * (1 - seg(c, O0 + .4, O0 + .95)));
    if (P.gl) glitch(g, P, W, H, tt, edge * (.45 + tier * .1));
    else if (edge > 0) { g.globalCompositeOperation = "lighter"; for (var r = 0; r < 3; r++) ring(g, W * .5, H * .42, u * (c < K0 ? 1.1 - edge * .8 : .3 + (1 - edge) * .9) * (1 + r * .22), u * (c < K0 ? 1.1 - edge * .8 : .3 + (1 - edge) * .9) * (1 + r * .22), r % 2 ? P.a : P.k, edge * .6, 3 - r * .7); g.globalCompositeOperation = "source-over"; }
  }

  /* ---------------- kualitas perangkat ---------------- */
  var nav = navigator, conn = nav.connection || {};
  var LOW = !!(conn.saveData || (nav.deviceMemory && nav.deviceMemory <= 2) || (nav.hardwareConcurrency && nav.hardwareConcurrency <= 3));
  /* dpr: batas rasio piksel | px: batas total piksel kanvas | fps | det: kerapatan geometri | pn: pengali partikel | trail: bayangan gerak */
  var QUAL = {
    hd:   { dpr: 3, px: 2.2e6, fps: 60, det: 1.5, pn: 1, trail: 1 },
    std:  { dpr: 2, px: 1.15e6, fps: 60, det: 1.2, pn: .85, trail: 1 },
    lite: { dpr: 1.25, px: 4.5e5, fps: 30, det: .8, pn: .55, trail: 0 }
  };
  var reduced = window.matchMedia ? window.matchMedia("(prefers-reduced-motion:reduce)") : { matches: false };

  /* ---------------- daur hidup: satu loop rAF bersama; berhenti total saat tidak ada yang aktif ---------------- */
  var items = [], raf = 0;
  var LIVE_REST = 16000, LIVE_REPEAT = 3, PLAY_REST = 1700, PLAY_LOOPS = 4;
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { var it = e.target._rxfx; if (it) it.on = e.isIntersecting; }); kick();
  }, { rootMargin: "40px" }) : null;

  function size(it) {
    var w = it.el.clientWidth, h = it.el.clientHeight; if (!w || !h) return false;
    if (w !== it.w || h !== it.h || it.kd) {
      var k = max(.5, min(window.devicePixelRatio || 1, it.Q.dpr, Math.sqrt(it.Q.px / (w * h))) * it.kq);
      it.cv.width = max(1, w * k | 0); it.cv.height = max(1, h * k | 0); it.g.setTransform(k, 0, 0, k, 0, 0);
      it.w = w; it.h = h; it.mini = h < 220; it.kd = false;
      if (!it.mesh) it.mesh = mesh(it.key, it.Q.det);
    }
    return true;
  }
  function setState(it, st) { it.st = st; if (it.onst) it.onst(st); }
  function clearCv(it) { if (it.w) it.g.clearRect(0, 0, it.w, it.h); }
  function finish(it) {
    clearCv(it); it.loops++;
    var live = it.mode === "live", max_ = live ? LIVE_REPEAT + 1 : PLAY_LOOPS;
    if (it.loops >= max_) { setState(it, "off"); return; }
    setState(it, "rest");
    it.timer = setTimeout(function () { it.timer = 0; if (!it.el.isConnected || it.st !== "rest") return; it.t = 0; it.ts = performance.now(); setState(it, "run"); kick(); }, live ? LIVE_REST : PLAY_REST);
  }
  function tick(now) {
    raf = 0; var active = 0;
    for (var i = items.length - 1; i >= 0; i--) {
      var it = items[i];
      if (!it.el.isConnected) { unmount(it); continue; }
      if (it.st !== "run" || !it.on || !size(it)) continue;
      active++;
      var iv = 1000 / it.Q.fps; if (now - it.ts < iv - 2) continue;
      var dtm = now - it.ts, dt = min(.05, dtm / 1000); it.ts = now; it.t += dt;
      var w0 = performance.now(); render(it, it.t); var cost = performance.now() - w0;
      /* kualitas adaptif: bila kerja render atau jeda antar-frame terlalu besar, kecilkan resolusi kanvas sedikit demi sedikit (halus, tanpa patah) */
      it.fa = it.fa ? it.fa * .9 + min(dtm, 100) * .1 : iv; it.ca = it.ca ? it.ca * .9 + cost * .1 : cost; it.n++;
      if (it.n > 24 && it.kq > .55 && (it.fa > iv * 1.4 || it.ca > iv * .8)) { it.kq = max(.55, it.kq * .86); it.kd = true; it.n = 0; it.fa = 0; it.ca = 0; if (it.kq < .75) it.Q = { dpr: it.Q.dpr, px: it.Q.px, fps: it.Q.fps, det: it.Q.det, pn: .6, trail: 0 }; }
      if (it.t >= dur(it.P)) finish(it);
    }
    if (active) kick();
  }
  function kick() { if (!raf && items.length && !document.hidden) raf = requestAnimationFrame(tick); }
  function unmount(it) {
    var i = items.indexOf(it); if (i >= 0) items.splice(i, 1);
    if (it.timer) clearTimeout(it.timer); it.timer = 0; if (io) io.unobserve(it.el);
    it.st = "off"; it.cv.width = it.cv.height = 0; it.el._rxfx = null; it.mesh = null;
  }

  /* ---------------- thumbnail statis (Toko): satu bingkai poster -> gambar, kanvas langsung dibuang ---------------- */
  var stillCache = {}, stillOrder = [], stillQ = [], stillBusy = false;
  var ric = window.requestIdleCallback ? function (f) { window.requestIdleCallback(f, { timeout: 400 }); } : function (f) { setTimeout(f, 30); };
  var ioStill = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { ioStill.unobserve(e.target); stillQ.push(e.target); } }); pump();
  }, { rootMargin: "300px" }) : null;
  function setImg(el, url) {
    var old = el.querySelector("img,canvas"); if (old) old.remove();
    var im = new Image(); im.alt = ""; im.decoding = "async"; im.draggable = false;
    im.onload = function () { im.classList.add("on"); };
    im.src = url; el.appendChild(im);
  }
  function pump() { if (stillBusy || !stillQ.length) return; stillBusy = true; ric(function () { var el = stillQ.shift(); try { if (el && el.isConnected) makeStill(el); } catch (e) { } stillBusy = false; pump(); }); }
  function makeStill(el) {
    var key = el.getAttribute("data-fx"), P = THEME[key], w = el.clientWidth, h = el.clientHeight;
    if (!P) return;
    if (!w || !h) { if ((el._tries = (el._tries || 0) + 1) < 6) setTimeout(function () { stillQ.push(el); pump(); }, 400); return; }
    var k = min(window.devicePixelRatio || 1, 2), ck = key + ":" + w + "x" + h + "@" + k;
    if (stillCache[ck]) { setImg(el, stillCache[ck]); return; }
    var cv = document.createElement("canvas"); cv.width = max(1, w * k | 0); cv.height = max(1, h * k | 0);
    var g = cv.getContext("2d"); if (!g) return; g.setTransform(k, 0, 0, k, 0, 0);
    var it = { g: g, w: w, h: h, P: P, key: key, mini: h < 220, Q: QUAL.hd, mesh: mesh(key, 1.5), o: null };
    render(it, 0, true);
    var done = function (url) {
      cv.width = cv.height = 0; stillCache[ck] = url; stillOrder.push(ck);
      if (stillOrder.length > 48) { var d = stillOrder.shift(), u = stillCache[d]; delete stillCache[d]; if (u.indexOf("blob:") === 0) URL.revokeObjectURL(u); }
      if (el.isConnected) setImg(el, url);
    };
    if (cv.toBlob) cv.toBlob(function (b) { if (b) done(URL.createObjectURL(b)); else done(cv.toDataURL()); }, "image/webp", .92); else done(cv.toDataURL());
  }
  function mountStill(el) {
    el._rxfx = { still: true }; el.classList.add("rxfx-still");
    if (ioStill) ioStill.observe(el); else { stillQ.push(el); pump(); }
  }

  /* ---------------- pasang ke elemen ---------------- */
  function mount(el) {
    var key = el.getAttribute("data-fx");
    if (el._rxfx || !THEME[key]) return;
    var mode = el.getAttribute("data-mode") || "live";
    if (mode === "still" || (mode === "live" && reduced.matches)) return mountStill(el);
    var cv = el.querySelector("canvas") || el.appendChild(document.createElement("canvas")), g = cv.getContext("2d");
    if (!g) return;
    var Q = QUAL[mode === "play" ? (LOW ? "std" : "hd") : (LOW ? "lite" : "std")];
    var it = el._rxfx = { el: el, cv: cv, g: g, key: key, P: THEME[key], mesh: null, Q: Q, mode: mode, t: 0, ts: 0, w: 0, h: 0, mini: false, on: !io, st: "rest", loops: 0, kq: 1, kd: false, fa: 0, ca: 0, n: 0, timer: 0, o: null };
    items.push(it); if (io) io.observe(el);
    /* mulai sedikit tertunda supaya animasi buka-sheet selesai dulu */
    it.timer = setTimeout(function () { it.timer = 0; if (it.st === "rest") { it.ts = performance.now(); setState(it, "run"); kick(); } }, mode === "play" ? 120 : 380);
  }
  function scan(n) {
    if (n.nodeType !== 1) return;
    if (n.matches(".rxfx[data-fx]")) mount(n);
    var l = n.querySelectorAll(".rxfx[data-fx]"); for (var i = 0; i < l.length; i++) mount(l[i]);
  }
  function start() {
    new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) for (var j = 0; j < ms[i].addedNodes.length; j++) scan(ms[i].addedNodes[j]); })
      .observe(document.documentElement, { childList: true, subtree: true });
    scan(document.documentElement);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  document.addEventListener("visibilitychange", function () { var now = performance.now(); items.forEach(function (i) { i.ts = now; }); kick(); });
  window.addEventListener("resize", function () { items.forEach(function (i) { i.kd = true; }); kick(); });

  /* kendali: hentikan / putar / ulang (dipakai tombol Preview) */
  function ctl(el) {
    var it = el && el._rxfx; if (!it || it.still) return null;
    return {
      stop: function () { if (it.timer) clearTimeout(it.timer); it.timer = 0; clearCv(it); setState(it, "off"); },
      play: function () { if (it.timer) clearTimeout(it.timer); it.timer = 0; it.t = 0; it.loops = 0; it.ts = performance.now(); setState(it, "run"); kick(); },
      state: function () { return it.st; }
    };
  }

  /* ---------------- Preview sebelum membeli (animasi hanya jalan di sini, atas perintah pengguna) ---------------- */
  function preview(key, info) {
    if (!THEME[key]) return;
    info = info || {};
    var back = document.createElement("div"); back.className = "rxpv"; back.setAttribute("role", "dialog"); back.setAttribute("aria-modal", "true"); back.setAttribute("aria-label", "Preview efek profil");
    back.innerHTML = '<div class="rxpv-card"><div class="rxpv-cover"></div><div class="rxpv-body"><div class="rxpv-av"></div><h3></h3><p></p><div class="rxpv-line"></div><div class="rxpv-line s"></div></div><span class="rxfx" data-fx="' + key + '" data-mode="play" aria-hidden="true"></span><div class="rxpv-acts"><button type="button" data-a="toggle">Hentikan</button><button type="button" data-a="replay">Ulangi</button><button type="button" data-a="close">Tutup</button></div></div>';
    back.querySelector(".rxpv-av").innerHTML = info.avatar || "";
    back.querySelector("h3").textContent = info.name || "Kamu";
    back.querySelector("p").textContent = "Preview: " + (info.item || "Efek Profil");
    var cover = back.querySelector(".rxpv-cover"), P = THEME[key]; cover.style.background = "linear-gradient(135deg," + rgb(P.bg) + "," + rgb(P.a, .7) + ")";
    var fxEl = back.querySelector(".rxfx"), tg = back.querySelector('[data-a="toggle"]'), c_;
    var close = function () { var it = fxEl._rxfx; if (it && !it.still) unmount(it); back.remove(); document.removeEventListener("keydown", esc); };
    var esc = function (e) { if (e.key === "Escape") close(); };
    var label = function () { tg.textContent = c_ && c_.state() === "off" ? "Putar" : "Hentikan"; };
    back.onclick = function (e) {
      var a = e.target.getAttribute("data-a");
      if (e.target === back || a === "close") close();
      else if (a === "replay" && c_) { c_.play(); label(); }
      else if (a === "toggle" && c_) { if (c_.state() === "off") c_.play(); else c_.stop(); label(); }
    };
    document.addEventListener("keydown", esc);
    document.body.appendChild(back);
    mount(fxEl); c_ = ctl(fxEl);
    if (fxEl._rxfx && !fxEl._rxfx.still) fxEl._rxfx.onst = label;
    back.querySelector('[data-a="close"]').focus();
  }

  window.RXFX3D = {
    has: function (k) { return !!THEME[k] && Object.prototype.hasOwnProperty.call(THEME, k); },
    preview: preview, control: ctl,
    _render: function (el, t, poster) { var it = el._rxfx; if (it && !it.still && size(it)) { it.t = t; render(it, t, !!poster); } },
    _poster: function (cv, key, w, h, k) { var g = cv.getContext("2d"); cv.width = w * k; cv.height = h * k; g.setTransform(k, 0, 0, k, 0, 0); var it = { g: g, w: w, h: h, P: THEME[key], key: key, mini: h < 220, Q: QUAL.hd, mesh: mesh(key, 1.5) }; render(it, 0, true); },
    _dur: function (k) { return dur(THEME[k]); }
  };
})();
