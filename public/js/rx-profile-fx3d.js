/* RYNTAX Efek Profil 3D - mesin kanvas ringan tanpa pustaka.
   Setiap <span class="rxfx" data-fx="kunci"> otomatis diberi kanvas (Toko, Preview, Profil sendiri, Profil pengguna lain).
   Alur satu siklus: glitch masuk -> objek 3D melompat turun -> lantai heksagon -> tebasan silang -> badai partikel
   -> close-up -> glitch keluar -> tenang. Semua objek & motif dibuat prosedural (asli, bukan aset pihak lain). */
(function () {
  "use strict";
  if (window.RXFX3D) return;
  var TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, min = Math.min, max = Math.max, abs = Math.abs;
  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var seg = function (t, a, b) { return clamp((t - a) / (b - a)); };
  var ease = function (x) { return 1 - Math.pow(1 - x, 3); };
  var rnd = function (n) { var x = sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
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
  function lathe(o, prof, n, c, ox, oy, oz, g, w) {
    for (var i = 0; i < prof.length - 1; i++) for (var j = 0; j < n; j++) {
      var a = j / n * TAU, b = (j + 1) / n * TAU, r = prof[i], s = prof[i + 1];
      var pt = function (q, t) { return [ox + q[0] * cos(t), oy + q[1], oz + q[0] * sin(t)]; };
      F(o, [pt(r, a), pt(s, a), pt(s, b), pt(r, b)], c, g, w);
    }
  }
  function sphere(o, r, x, y, z, c, g, w, n, m) {
    n = n || 12; m = m || 7; var p = [];
    for (var i = 0; i <= m; i++) { var a = -Math.PI / 2 + i / m * Math.PI; p.push([max(.001, cos(a) * r), sin(a) * r]); }
    lathe(o, p, n, c, x, y, z, g, w);
  }
  function gem(o, x, y, z, r, h, c, g, w) { lathe(o, [[.001, -h], [r, -h * .35], [r, h * .45], [.001, h]], 6, c, x, y, z, g, w); }
  /* tabung mengikuti kurva; rad(u) = jari-jari */
  function tube(o, curve, steps, sides, rad, col, g, w) {
    var ring = [], i, j;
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

  var cache = {};
  function mesh(key) { if (!cache[key]) { var o = []; HERO[THEME[key].hero](o, THEME[key]); cache[key] = o; } return cache[key]; }

  /* ---------------- render mesh ---------------- */
  var LX = -.45, LY = .6, LZ = .66, D = 4.2;
  function drawMesh(g, faces, P, cx, cy, S, yaw, pitch, roll, t, alpha) {
    var cyw = cos(yaw), syw = sin(yaw), cp = cos(pitch), sp = sin(pitch), cr = cos(roll), sr = sin(roll);
    var flap = sin(t * 3.4) * .5 + .1, list = [], i, k;
    for (i = 0; i < faces.length; i++) {
      var f = faces[i], w = f.w, q = [], z = 0;
      var a = w === 1 ? t * .9 : w === 2 ? flap : w === 3 ? -flap : w === 4 ? t * 2.2 : w === 6 ? t * 7 : w === 7 ? -t * 7 : 0;
      var ca = a ? cos(a) : 1, sa = a ? sin(a) : 0;
      for (k = 0; k < f.p.length; k++) {
        var x = f.p[k][0], y = f.p[k][1], zz = f.p[k][2], x1, z1;
        if (a) {
          if (w === 6 || w === 7) { var px = w === 6 ? 1.02 : -1.02; x1 = px + (x - px) * ca - zz * sa; zz = (x - px) * sa + zz * ca; x = x1; }
          else { x1 = x * ca + zz * sa; zz = -x * sa + zz * ca; x = x1; }
        }
        if (w === 5) { x += sin(t * 2.6 + y * 4) * .07 * -min(0, y); }
        x1 = x * cyw + zz * syw; z1 = -x * syw + zz * cyw;
        var y1 = y * cp - z1 * sp; z1 = y * sp + z1 * cp;
        var x2 = x1 * cr - y1 * sr, y2 = x1 * sr + y1 * cr;
        q.push(x2, y2, z1); z += z1;
      }
      list.push({ q: q, z: z / f.p.length, f: f });
    }
    list.sort(function (m, n) { return m.z - n.z; });
    g.globalAlpha = alpha; g.lineJoin = "round";
    for (i = 0; i < list.length; i++) {
      var it = list[i], v = it.q, c = it.f.c;
      var ux = v[3] - v[0], uy = v[4] - v[1], uz = v[5] - v[2], wx = v[6] - v[0], wy = v[7] - v[1], wz = v[8] - v[2];
      var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, nl = Math.hypot(nx, ny, nz) || 1;
      if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
      var dif = max(0, (nx * LX + ny * LY + nz * LZ) / nl), rim = Math.pow(1 - nz / nl, 2), em = it.f.g;
      var sh = .3 + .78 * dif + em * .55, spec = Math.pow(dif, 14) * 150;
      var col = "rgb(" + (min(255, c[0] * sh + P.b[0] * rim * .6 + spec) | 0) + "," + (min(255, c[1] * sh + P.b[1] * rim * .6 + spec) | 0) + "," + (min(255, c[2] * sh + P.b[2] * rim * .6 + spec) | 0) + ")";
      g.beginPath();
      for (k = 0; k < v.length; k += 3) { var s = D / (D - v[k + 2]) * S, X = cx + v[k] * s, Y = cy - v[k + 1] * s; if (k) g.lineTo(X, Y); else g.moveTo(X, Y); }
      g.closePath(); g.fillStyle = col; g.fill(); g.strokeStyle = col; g.lineWidth = .7; g.stroke();
    }
    g.globalAlpha = 1;
  }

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
  /* partikel tanpa status: posisi = fungsi waktu */
  function particles(g, P, W, H, t, n, a, rush) {
    var u = min(W, H) / 100;
    for (var i = 0; i < n; i++) {
      var d = rnd(i), sp = .045 + d * .1, p = (rnd(i + 7) + t * sp) % 1; if (p < 0) p += 1;
      var y = (P.dy > 0 ? p : 1 - p) * (H * 1.1) - H * .05;
      var x = rnd(i + 19) * W * 1.1 - W * .05 + sin(t * (.6 + d) + i) * u * 5;
      if (rush > 0) { x = ((x - t * W * (.5 + d * .5) * rush) % (W * 1.2) + W * 1.2) % (W * 1.2) - W * .1; y = (y + t * H * .18 * rush) % H; }
      var s = u * (.55 + d * d * 1.7), c = i % 3 === 0 ? P.k : i % 3 === 1 ? P.a : P.b;
      if (d > .72) blob(g, P.a, x, y, s * 4, a * .55);
      g.save(); g.translate(x, y); g.rotate(P.pt === "code" || P.pt === "heart" ? sin(t + i) * .3 : P.pt === "streak" ? 0 : rush > .1 ? -.6 : i + t * (d - .5) * 3);
      g.globalAlpha = a * (.55 + .45 * sin(t * 3 + i * 2) * .5 + .2);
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

  var CYCLE = 11, LOOP_MINI = 7.6;
  function render(it, t) {
    var g = it.g, W = it.w, H = it.h, P = it.P, mini = it.mini, tier = P.tier;
    var c = mini ? (t < LOOP_MINI ? t : 1.6 + (t - LOOP_MINI) % (LOOP_MINI - 1.6)) : t % CYCLE;
    g.clearRect(0, 0, W, H);
    var u = min(W, H), n = mini ? 14 + tier * 3 : min(90, 30 + tier * 9);
    /* latar: tema penuh saat aksi, tipis saat tenang agar profil tetap terbaca */
    var on = seg(c, .25, 1.1) * (1 - seg(c, 7, 7.8)), base = mini ? .92 : .08 + on * .46;
    var gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, rgb(P.bg, base)); gr.addColorStop(.6, rgb(P.bg, base * .7)); gr.addColorStop(1, rgb(P.bg, mini ? .9 : base * .2));
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    var big = max(W, H);
    g.globalCompositeOperation = "lighter";
    blob(g, P.a, W * (.2 + sin(t * .4) * .08), H * .22, big * .34, .12 + on * .3);
    blob(g, P.b, W * (.82 - sin(t * .33) * .08), H * .55, big * .32, .1 + on * .26);
    g.globalCompositeOperation = "source-over";
    hexFloor(g, P, W, H, t, seg(c, 1, 1.8) * (1 - seg(c, 6.6, 7.4)));
    particles(g, P, W, H, t, Math.round(n * (mini ? .5 : .4)), .5, 0);

    /* objek 3D: lompat turun -> melayang -> close-up */
    var vis = mini ? 1 : seg(c, .45, .75) * (1 - seg(c, 7.05, 7.45));
    if (vis > 0) {
      var land = ease(seg(c, .45, 1.55)), close = ease(seg(c, 5.9, 6.45)) * (1 - ease(seg(c, 6.95, 7.45)));
      var strike = sin(seg(c, 4.2, 4.9) * Math.PI);
      var base_ = min(W * .34, H * (mini ? .33 : .25));
      var S = base_ * (1 + (1 - land) * 1.5 + close * 1.35 + strike * .12);
      var cx = W * (mini ? .5 : .54 + (1 - land) * .28), cy = H * (mini ? .46 : .41) - (1 - land) * H * .5 + sin(t * 1.8) * u * .016 + close * H * .05;
      var yaw = (1 - land) * -3.6 + sin(t * .85) * .62 + close * .3, pitch = .14 + sin(t * .6) * .1 + (1 - land) * .7, roll = (1 - land) * .5 + sin(t * 1.1) * .045 - strike * .18;
      g.globalCompositeOperation = "lighter"; blob(g, P.a, cx, cy, S * 1.9, .5 * vis); g.globalCompositeOperation = "source-over";
      /* cincin kaki */
      var ry = cy + S * 1.35;
      for (var r = 0; r < 3; r++) { var e = (t * .45 + r / 3) % 1; g.beginPath(); g.ellipse(cx, ry, S * (.35 + e), S * (.35 + e) * .24, 0, 0, TAU); g.strokeStyle = rgb(P.k, (1 - e) * .45 * vis); g.lineWidth = 1.2; g.stroke(); }
      /* bayangan gerak saat melompat */
      if (land < .9 && !mini) drawMesh(g, it.mesh, P, cx + W * .09, cy - H * .08, S, yaw - .5, pitch, roll, t, vis * .18);
      drawMesh(g, it.mesh, P, cx, cy, S, yaw, pitch, roll, t, vis * (mini ? 1 : .96));
    }

    g.globalCompositeOperation = "lighter";
    /* tebasan silang */
    var w = u * .018, L = big * .95, sc = c - 4.15;
    slash(g, P, W * .5, H * .42, L, -.62, u * .16, sc / .85, w);
    slash(g, P, W * .52, H * .44, L * .9, .7, -u * .2, (sc - .18) / .85, w * .85);
    if (tier >= 3) slash(g, P, W * .46, H * .48, L * .7, 1.5, u * .25, (sc - .34) / .85, w * .7);
    if (tier >= 5) { slash(g, P, W * .54, H * .38, L, .08, u * .08, (sc - .5) / .85, w * .6); slash(g, P, W * .5, H * .45, L * .8, -1.25, -u * .22, (sc - .62) / .85, w * .6); }
    slash(g, P, W * .5, H * .5, L, -.8, u * .05, (c - 5.75) / .5, w * .7);
    var flash = max(0, 1 - abs(c - 4.45) / .22);
    if (flash > 0) { blob(g, P.k, W * .5, H * .43, u * .65, flash * .8); }
    if (tier >= 5) { var bp = max(max(0, 1 - abs(c - 1.55) / .16), max(0, 1 - abs(c - 4.6) / .2)); bolt(g, P, W, H, (t * 14 | 0) + 3, bp); }
    /* ledakan serpihan sesudah tebasan */
    var ex = seg(c, 4.4, 5.9);
    if (ex > 0 && ex < 1) for (var i = 0; i < (mini ? 16 : 34); i++) {
      var an = rnd(i + 40) * TAU, rr = ease(ex) * u * (.2 + rnd(i + 81) * .65);
      g.save(); g.translate(W * .5 + cos(an) * rr, H * .43 + sin(an) * rr + ex * ex * u * .12); g.rotate(an); g.globalAlpha = 1 - ex;
      shape(g, P.pt, u * .012 * (.6 + rnd(i)), i % 2 ? P.a : P.k, P.k, i, t); g.restore();
    }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    /* badai partikel depan */
    var storm = seg(c, 4.6, 5.2) * (1 - seg(c, 6.4, 7.2));
    particles(g, P, W, H, t + 31, Math.round(n * (.3 + storm * .5)), .65 + storm * .35, storm);
    glitch(g, P, W, H, t, max(seg(c, .1, .35) * (1 - seg(c, .75, 1.35)), seg(c, 6.95, 7.2) * (1 - seg(c, 7.45, 8))) * (.35 + tier * .11));
  }

  /* ---------------- daur hidup: satu loop rAF bersama, 30 fps, jeda di luar layar ---------------- */
  var items = [], raf = 0, last = 0;
  var still = window.matchMedia ? window.matchMedia("(prefers-reduced-motion:reduce)") : { matches: false };
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (es) { es.forEach(function (e) { var it = e.target._rxfx; if (it) it.on = e.isIntersecting; }); kick(); }, { rootMargin: "60px" }) : null;

  function size(it) {
    var w = it.el.clientWidth, h = it.el.clientHeight; if (!w || !h) return false;
    if (w !== it.w || h !== it.h) {
      /* batasi piksel kanvas agar ringan di HP */
      var k = min(window.devicePixelRatio || 1, h < 220 ? 1.5 : 1.35, Math.sqrt(560000 / (w * h)));
      it.cv.width = max(1, w * k | 0); it.cv.height = max(1, h * k | 0); it.g.setTransform(k, 0, 0, k, 0, 0);
      it.w = w; it.h = h; it.mini = h < 220; it.dirty = true;
    }
    return true;
  }
  function tick(now) {
    raf = 0;
    if (now - last >= 31) {
      var dt = min(.1, (now - last) / 1000); last = now; var active = 0;
      for (var i = items.length - 1; i >= 0; i--) {
        var it = items[i];
        if (!it.el.isConnected) { if (io) io.unobserve(it.el); it.el._rxfx = null; items.splice(i, 1); continue; }
        if (!it.on || !size(it)) continue;
        if (still.matches) { if (it.dirty) { render(it, 2.8); it.dirty = false; } continue; }
        it.t += dt; active++; render(it, it.t);
      }
      if (!active) return;
    }
    kick();
  }
  function kick() { if (!raf && items.length && !document.hidden) raf = requestAnimationFrame(tick); }

  function mount(el) {
    var key = el.getAttribute("data-fx");
    if (el._rxfx || !THEME[key]) return;
    var cv = el.querySelector("canvas") || el.appendChild(document.createElement("canvas")), g = cv.getContext("2d");
    if (!g) return;
    var it = el._rxfx = { el: el, cv: cv, g: g, P: THEME[key], mesh: mesh(key), t: 0, w: 0, h: 0, on: !io, mini: false, dirty: true };
    items.push(it); if (io) io.observe(el); kick();
  }
  function scan(n) {
    if (n.nodeType !== 1) return;
    if (n.matches(".rxfx[data-fx]")) mount(n);
    var l = n.querySelectorAll(".rxfx[data-fx]"); for (var i = 0; i < l.length; i++) mount(l[i]);
  }
  function start() {
    new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) for (var j = 0; j < ms[i].addedNodes.length; j++) scan(ms[i].addedNodes[j]); kick(); })
      .observe(document.documentElement, { childList: true, subtree: true });
    scan(document.documentElement);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  document.addEventListener("visibilitychange", function () { last = performance.now(); kick(); });
  window.addEventListener("resize", function () { items.forEach(function (i) { i.dirty = true; }); kick(); });

  /* ---------------- Preview sebelum membeli ---------------- */
  function preview(key, info) {
    if (!THEME[key]) return;
    info = info || {};
    var back = document.createElement("div"); back.className = "rxpv"; back.setAttribute("role", "dialog"); back.setAttribute("aria-modal", "true"); back.setAttribute("aria-label", "Preview efek profil");
    back.innerHTML = '<div class="rxpv-card"><div class="rxpv-cover"></div><div class="rxpv-body"><div class="rxpv-av"></div><h3></h3><p></p><div class="rxpv-line"></div><div class="rxpv-line s"></div></div><span class="rxfx" data-fx="' + key + '" aria-hidden="true"></span><div class="rxpv-acts"><button type="button" data-a="replay">Ulangi</button><button type="button" data-a="close">Tutup</button></div></div>';
    back.querySelector(".rxpv-av").innerHTML = info.avatar || "";
    back.querySelector("h3").textContent = info.name || "Kamu";
    back.querySelector("p").textContent = "Preview: " + (info.item || "Efek Profil");
    var cover = back.querySelector(".rxpv-cover"), P = THEME[key]; cover.style.background = "linear-gradient(135deg," + rgb(P.bg) + "," + rgb(P.a, .7) + ")";
    var close = function () { back.remove(); document.removeEventListener("keydown", esc); };
    var esc = function (e) { if (e.key === "Escape") close(); };
    back.onclick = function (e) {
      var a = e.target.getAttribute("data-a");
      if (e.target === back || a === "close") close();
      else if (a === "replay") { var el = back.querySelector(".rxfx"); if (el._rxfx) { el._rxfx.t = 0; kick(); } }
    };
    document.addEventListener("keydown", esc);
    document.body.appendChild(back);
    back.querySelector('[data-a="close"]').focus();
  }

  window.RXFX3D = { has: function (k) { return !!THEME[k] && Object.prototype.hasOwnProperty.call(THEME, k); }, preview: preview, _render: function (el, t) { var it = el._rxfx; if (it && size(it)) { it.t = t; render(it, t); } } };
})();
