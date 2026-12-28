/* RIXALYS Efek Profil 3D v5 - mesin WebGL ringan tanpa pustaka.
   <span class="rxfx" data-fx="kunci" data-mode="..."> otomatis ditangani mesin ini:
     data-mode="still" -> Toko: HANYA gambar statis (thumbnail), dibuat sekali lalu disimpan. Tanpa animasi, tanpa rAF.
     data-mode="play"  -> Preview: animasi HD 60 fps, loop mulus, bisa dihentikan / diulang.
     (tanpa data-mode) -> Profil sendiri / orang lain: MAIN SEKALI (+/- 4-5 detik) seperti efek Discord:
                          masuk -> puncak -> keluar, lalu berhenti total (tanpa rAF, kanvas & WebGL dikosongkan).
                          Tiap tema punya gaya masuk/keluar berbeda. Main lagi hanya saat profil dibuka ulang.
   Seamless: seluruh gerak adalah fungsi periodik dari fase ph (0..1); frame ph=0 sama persis dengan ph=1.
   Aturan menjaga loop: kecepatan putar/gerak selalu kelipatan bulat, noise waktu memakai lingkaran / lattice periodik.
   Satu konteks WebGL dipakai bersama; hasilnya disalin ke kanvas 2D tiap elemen.
   Semua model, tekstur, dan partikel dibuat prosedural (asli). */
(function () {
  "use strict";
  /* DINONAKTIFKAN: seluruh efek animasi profil 3D (pedang, partikel, dll.) dihapus atas permintaan.
     Stub kosong agar kode lain yang memanggil RXFX3D tidak error. Untuk mengaktifkan lagi, hapus blok ini. */
  if (!window.RXFX3D) window.RXFX3D = { has: function () { return false; }, list: function () { return []; }, preview: function () { }, control: function () { }, scan: function () { } };
  return;
  var TAU = Math.PI * 2, PI = Math.PI, sin = Math.sin, cos = Math.cos, min = Math.min, max = Math.max, abs = Math.abs;
  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var rnd = function (n) { var x = sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  /* ================= pembuat mesh (y ke atas, ukuran kira-kira -1..1) =================
     Vertex: posisi3, normal3, warna3, [pancaran, kilap, id-gerak, bobot] */
  function Mesh() { this.s = []; this.t = []; this.glass = false; }
  function V(o, p, n, c, m, w) { (o.glass ? o.t : o.s).push(p[0], p[1], p[2], n[0], n[1], n[2], c[0] / 255, c[1] / 255, c[2] / 255, m[0], m[1], m[2], w == null ? 0 : w); }
  function norm(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function fnorm(a, b, c) { var u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return norm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]); }
  function tri(o, a, b, c, col, m, w) { var n = fnorm(a, b, c), W = w || [0, 0, 0]; V(o, a, n, col, m, W[0]); V(o, b, n, col, m, W[1]); V(o, c, n, col, m, W[2]); }
  function quad(o, a, b, c, d, col, m) { tri(o, a, b, c, col, m); tri(o, a, c, d, col, m); }
  /* permukaan parametrik halus: f(u,v) -> posisi; warna boleh fungsi; bobot = fungsi(u,v) */
  function surf(o, f, nu, nv, col, m, wf, flip) {
    var i, j, e = .002;
    function at(u, v) {
      var p = f(u, v), du = f(min(1, u + e), v), dv = f(u, min(1, max(0, v + (v > .5 ? -e : e)))), du0 = f(max(0, u - e), v), s = v > .5 ? -1 : 1;
      var a = [du[0] - du0[0], du[1] - du0[1], du[2] - du0[2]], b = [(dv[0] - p[0]) * s, (dv[1] - p[1]) * s, (dv[2] - p[2]) * s];
      var n = norm([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]);
      if (flip) n = [-n[0], -n[1], -n[2]];
      return [p, n, typeof col === "function" ? col(u, v) : col, wf ? wf(u, v) : v];
    }
    var g = []; for (i = 0; i <= nu; i++) { g[i] = []; for (j = 0; j <= nv; j++) g[i][j] = at(i / nu, j / nv); }
    var put = function (q) { V(o, q[0], q[1], q[2], m, q[3]); };
    for (i = 0; i < nu; i++) for (j = 0; j < nv; j++) { var a = g[i][j], b = g[i + 1][j], c = g[i + 1][j + 1], d = g[i][j + 1]; put(a); put(b); put(c); put(a); put(c); put(d); }
  }
  /* benda putar dari profil [[radius,y],...] */
  function lathe(o, prof, n, col, x, y, z, m, w) {
    var last = prof.length - 1;
    surf(o, function (u, v) { var t = v * last, i = min(last - 1, t | 0), f = t - i, r = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * f, h = prof[i][1] + (prof[i + 1][1] - prof[i][1]) * f; return [x + r * cos(u * TAU), y + h, z + r * sin(u * TAU)]; }, n, last * 2, col, m, w == null ? null : function () { return w; }, true);
  }
  function sphere(o, r, x, y, z, col, m, w, n) { n = n || 20; surf(o, function (u, v) { var a = (v - .5) * PI; return [x + cos(a) * r * cos(u * TAU), y + sin(a) * r, z + cos(a) * r * sin(u * TAU)]; }, n, n >> 1, col, m, w == null ? null : function () { return w; }, true); }
  function gem(o, x, y, z, r, h, col, m, w, sides) {
    sides = sides || 6;
    for (var i = 0; i < sides; i++) {
      var a = i / sides * TAU, b = (i + 1) / sides * TAU, W = [w || 0, w || 0, w || 0];
      var p = [x + cos(a) * r, y + h * .35, z + sin(a) * r], q = [x + cos(b) * r, y + h * .35, z + sin(b) * r], p2 = [x + cos(a) * r, y - h * .3, z + sin(a) * r], q2 = [x + cos(b) * r, y - h * .3, z + sin(b) * r];
      tri(o, [x, y + h, z], p, q, col, m, W); tri(o, p, p2, q2, col, m, W); tri(o, p, q2, q, col, m, W); tri(o, [x, y - h, z], q2, p2, col, m, W);
    }
  }
  function tube(o, curve, steps, sides, rad, col, m, wf) {
    surf(o, function (u, v) {
      var p = curve(v), q = curve(v + .01), t = norm([q[0] - p[0], q[1] - p[1], q[2] - p[2]]);
      var up = abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
      var a = norm([up[1] * t[2] - up[2] * t[1], up[2] * t[0] - up[0] * t[2], up[0] * t[1] - up[1] * t[0]]);
      var b = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]], r = rad(v), c = cos(u * TAU) * r, s = sin(u * TAU) * r;
      return [p[0] + a[0] * c + b[0] * s, p[1] + a[1] * c + b[1] * s, p[2] + a[2] * c + b[2] * s];
    }, sides, steps, typeof col === "function" ? function (u, v) { return col(v); } : col, m, wf ? function (u, v) { return wf(v); } : null);
  }
  function torus(o, R, r, col, m, y, seg_, w, plane) {
    tube(o, function (u) { var c = cos(u * TAU) * R, s = sin(u * TAU) * R; return plane === "xy" ? [c, s + (y || 0), 0] : [c, y || 0, s]; }, seg_ || 56, 8, function () { return r; }, col, m, w == null ? null : function () { return w; });
  }
  /* bidang 2D berketebalan dengan tepi miring (bevel) */
  function extrude(o, pts, d, col, side, z, m, w) {
    z = z || 0; var n = pts.length, cx = 0, cy = 0, i, W = [w || 0, w || 0, w || 0];
    pts.forEach(function (p) { cx += p[0] / n; cy += p[1] / n; });
    var inn = pts.map(function (p) { return [cx + (p[0] - cx) * .82, cy + (p[1] - cy) * .82]; });
    for (i = 0; i < n; i++) {
      var j = (i + 1) % n, a = pts[i], b = pts[j], c = inn[j], e = inn[i];
      [1, -1].forEach(function (s) {
        var f = z + d * s, A = [a[0], a[1], z + d * s * .25], B = [b[0], b[1], z + d * s * .25], C = [c[0], c[1], f], E = [e[0], e[1], f], M = [cx, cy, z + d * s * 1.15];
        tri(o, A, B, C, side, m, W); tri(o, A, C, E, side, m, W); tri(o, E, C, M, col, m, W);
      });
      tri(o, [a[0], a[1], z + d * .25], [a[0], a[1], z - d * .25], [b[0], b[1], z - d * .25], side, m, W);
      tri(o, [a[0], a[1], z + d * .25], [b[0], b[1], z - d * .25], [b[0], b[1], z + d * .25], side, m, W);
    }
  }
  function star2d(n, R, r) { var p = []; for (var i = 0; i < n * 2; i++) { var a = PI / 2 + i / (n * 2) * TAU, q = i % 2 ? r : R; p.push([cos(a) * q, sin(a) * q]); } return p; }
  /* bulu: bilah melengkung dari pangkal (x0,y0) ke arah ang */
  function feather(o, x0, y0, z, ang, len, wid, col, tip, m, w0, w1) {
    var ca = cos(ang), sa = sin(ang);
    surf(o, function (u, v) {
      var s = (u - .5) * 2, hw = wid * Math.pow(sin(PI * min(.985, v * .93 + .05)), .7), l = v * len, off = s * hw - v * v * len * .1 * (ca < 0 ? -1 : 1);
      return [x0 + ca * l - sa * off, y0 + sa * l + ca * off, z + (1 - s * s) * wid * .35 * (1 - v)];
    }, 4, 9, function (u, v) { return v > .62 ? tip : col; }, m, function (u, v) { return w0 + (w1 - w0) * v; });
  }
  function C(c, k) { return [min(255, c[0] * k), min(255, c[1] * k), min(255, c[2] * k)]; }

  /* ================= 15 tema =================
     T detik per loop | ev [awal, akhir] momen puncak (dalam fase) | pp fase thumbnail | n jumlah partikel
     build(mesh) | pose(ph,ev,ep) -> [yaw,pitch,roll,x,y,skala] | anim (GLSL vertex) | tex (GLSL warna permukaan)
     bg (GLSL latar) | move (GLSL gerak partikel) | shape (GLSL bentuk partikel) | fg (GLSL lapisan depan) */
  var s = function (ph, n, o) { return sin(TAU * (ph * n + (o || 0))); };
  var THEME = {};
  function theme(key, d) { d.key = key; THEME[key] = d; }

  /* 1. NEON RONIN: katana kembar menarik & menyilang, kelopak gugur, tebasan */
  theme("profile-glow", {
    a: [255, 43, 190], b: [40, 238, 232], k: [255, 226, 246], base: [40, 8, 62], T: 6, ev: [.52, .82], pp: .66, n: 70,
    build: function (o, P) {
      [1, -1].forEach(function (d) {
        var id = d > 0 ? 1 : 2, e = d > 0 ? P.a : P.b;
        surf(o, function (u, v) { var a = u * TAU, t = v < .9 ? 1 : (1 - v) * 10; return [cos(a) * .085 * max(.02, t) + v * v * .2 * d, -.3 + v * 1.55, sin(a) * .026 * max(.05, t) + d * .05]; }, 8, 22, function (u) { return u > .3 && u < .7 ? e : [214, 232, 244]; }, [.12, 1, id], null, true);
        tube(o, function (v) { return [v * v * .2 * d - .085, -.3 + v * 1.45, d * .05]; }, 20, 6, function () { return .014; }, e, [1, .3, id]);
        lathe(o, [[.001, -.04], [.2, -.03], [.2, .02], [.001, .03]], 20, [255, 206, 110], 0, -.34, d * .05, [.15, .9, id]);
        lathe(o, [[.001, -.56], [.075, -.54], [.062, -.3], [.066, -.02], [.001, 0]], 12, [34, 28, 48], 0, -.36, d * .05, [0, .4, id]);
        for (var i = 0; i < 4; i++) lathe(o, [[.072, -.025], [.08, 0], [.072, .025]], 12, e, 0, -.45 - i * .11, d * .05, [.5, .5, id]);
        gem(o, 0, -.98, d * .05, .09, .11, e, [.6, 1, id]);
      });
      torus(o, .92, .022, P.a, [.9, .5, 3], 0, 80, null, "xy"); torus(o, 1.04, .008, P.b, [1, .5, 4], 0, 80, null, "xy");
    },
    pose: function (ph, ev) { return [s(ph, 1) * .5, .1, s(ph, 2) * .03, 0, s(ph, 2) * .03, 1 + ev * .12]; },
    anim: "if(id>.5&&id<2.5){float d=id<1.5?1.:-1.;float cut=uEv*sin(uEp*9.42);float a=-d*(.62+.14*sin(TAU*uPh)+cut*.85);p.y+=.15;p.xy=rot(a)*p.xy;n.xy=rot(a)*n.xy;p.y-=.02;}else if(id>2.5){float a=TAU*uPh*(id<3.5?1.:-1.);p.xy=rot(a)*p.xy;n.xy=rot(a)*n.xy;p.xy*=1.+.04*sin(a*4.);}",
    tex: "if(id>.5&&id<2.5&&m.x<.3){c+=uK*.9*pow(max(0.,1.-abs(fract(lp.y*.45-uPh*2.)-.5)*9.),2.)*step(-.25,lp.y);}if(id>2.5)c*=.75+.45*step(.35,fract(atan(lp.y,lp.x)*3.8197));",
    bg: "float h=-.18;if(p.y<h){float z=.22/(h-p.y);vec2 g=vec2(p.x*z*3.,z*2.+uPh*5.196);vec2 r=vec2(1.,1.732),a1=mod(g,r)-r*.5,a2=mod(g-r*.5,r)-r*.5;vec2 q=abs(dot(a1,a1)<dot(a2,a2)?a1:a2);float d=.5-max(q.x,dot(q,vec2(.5,.866)));l+=mix(uA,uB,fract(z*.5))*smoothstep(.07,0.,d)*.7/(1.+z*.5);}vec2 mo=p-vec2(.16,.34);l+=uA*(.22*smoothstep(.2,.19,length(mo))*(.6+.4*fbm(p*9.))+.12*exp(-length(mo)*5.));l+=uB*.14*fbm(vec2(p.x*3.,p.y*5.)+L*.5)*smoothstep(.1,-.3,p.y);",
    move: "float k=1.+floor(s.z*2.),f=fract(s.x+t*k);uv=vec2(fract(s.y+.12*sin(TAU*(t*k+s.w))+f*.25),1.08-f*1.16);sz=2.2+s.z*s.z*4.;rot=TAU*(t*k+s.w)+sin(TAU*(t*3.+s.x));al=.85;sq=.35+.65*abs(sin(TAU*(t*2.+s.w)));",
    shape: "float d=length(vec2(q.x*.8+q.y*q.y*.35,q.y*1.7));c=smoothstep(.85,.6,d)*(1.-.5*smoothstep(.55,.9,q.x))+.2*exp(-d*3.);",
    fg: "float w=uEv;for(int i=0;i<2;i++){float fi=float(i),pr=clamp(uEp*1.9-fi*.45,0.,1.);if(pr>0.&&pr<1.){vec2 q=rot(fi<.5?.66:-.66)*p;float x=q.x/1.1+.5;float y=q.y-.09*sin(3.14159*x);float head=smoothstep(0.,.45,pr)*1.15,tail=smoothstep(.3,1.,pr)*1.15;float seg=smoothstep(tail,tail+.25,x)*smoothstep(head,head-.04,x);float th=.012*seg;l+=(uK*smoothstep(th,0.,abs(y))+mix(uA,uB,fi)*exp(-abs(y)*38.)*.8)*seg*(1.-pr*pr);}}"
  });

  /* 2. ASTRAL STAR: bintang emas berbevel, satelit permata, sinar & supernova */
  theme("star-particles", {
    a: [255, 200, 60], b: [255, 126, 40], k: [255, 248, 206], base: [30, 20, 60], T: 7, ev: [.45, .8], pp: .2, n: 110,
    build: function (o, P) {
      extrude(o, star2d(5, .86, .37), .2, P.a, C(P.b, 1), 0, [.08, 1, 0]);
      extrude(o, star2d(5, .4, .18), .29, P.k, P.a, 0, [.55, 1, 1]);
      for (var i = 0; i < 4; i++) gem(o, 0, 0, 0, .09, .17, i % 2 ? P.b : P.k, [.45, 1, 2 + i], 0, 6);
      torus(o, 1.12, .006, P.k, [1, 0, 6], 0, 96);
    },
    pose: function (ph, ev, ep) { var t = ev > 0 ? ep * ep * (3 - 2 * ep) : 0; return [t * TAU + s(ph, 1) * .45, .12, s(ph, 1, .25) * .12, 0, s(ph, 2) * .035, 1 + ev * .16]; },
    anim: "if(id>1.5&&id<5.5){float a=TAU*(uPh+(id-2.)*.25);float c=cos(TAU*uPh*3.),sn=sin(TAU*uPh*3.);p.xz=mat2(c,sn,-sn,c)*p.xz;p+=vec3(cos(a)*1.12,sin(a)*.34,sin(a)*1.12);}else if(id>5.5){p.y+=p.x*.3;}",
    tex: "c+=uK*pow(max(0.,sin((lp.x+lp.y)*3.-TAU*uPh*2.)),24.)*.55;",
    bg: "float an=atan(p.y,p.x),r=length(p);l+=uA*pow(max(0.,sin(an*12.+TAU*uPh)),6.)*.2*exp(-r*2.2);l+=uB*pow(max(0.,sin(an*7.-TAU*uPh)),10.)*.22*exp(-r*1.8);l+=uB*.16*fbm(p*3.+L*.4)+uA*.1*fbm(p*5.-L*.3);vec2 g=floor(p*22.),f=fract(p*22.)-.5;float h=h21(g);l+=uK*step(.93,h)*smoothstep(.16,0.,length(f))*(.5+.5*sin(TAU*(uPh*3.+h*9.)));float rr=uEp*1.1;l+=uK*uEv*exp(-abs(r-rr)*30.)*.9+uA*uEv*exp(-r*5.)*.5;",
    move: "if(s.w<.07){float f=fract(s.x+t*3.);float g=f*5.;uv=vec2(1.1-g*.55+s.y*.3,.55+s.z*.5-g*.22);sz=6.;al=step(g,1.)*sin(3.14159*min(g,1.));rot=.38;sq=.12;}else{float a=TAU*s.x+TAU*t*(s.z<.5?1.:-1.)*.0;float f=fract(s.y+t*(1.+floor(s.z*2.)));uv=C0+vec2(cos(a),sin(a))*(.08+f*.62)*asp;sz=1.3+s.z*s.z*4.;al=sin(3.14159*f);rot=TAU*(t+s.w);}",
    shape: "float d=length(q);c=max(0.,1.-d)*.35+exp(-abs(q.x*q.y)*38.)*max(0.,1.-d*d)*.9;"
  });

  /* 3. FROST CRYSTAL: gugus kristal es tembus, kepingan raksasa, embun beku menjalar */
  theme("snowfall", {
    a: [130, 210, 255], b: [80, 130, 255], k: [235, 250, 255], base: [8, 30, 66], T: 9, ev: [.45, .85], pp: .65, n: 150,
    build: function (o, P) {
      gem(o, 0, .05, 0, .16, .7, P.k, [.55, 1, 0]);
      o.glass = true; gem(o, 0, .05, 0, .3, 1.02, P.a, [.1, 1, 0]); o.glass = false;
      for (var i = 0; i < 7; i++) {
        var a = i / 7 * TAU, h = .34 + rnd(i) * .28, y = -.5 + rnd(i + 3) * .14;
        o.glass = i % 2 === 0; gem(o, cos(a) * .46, y, sin(a) * .46, .12 + rnd(i + 9) * .05, h, i % 2 ? P.b : P.a, [.12, 1, 1], (rnd(i + 5))); o.glass = false;
      }
      for (i = 0; i < 6; i++) (function (a) {
        var d = [cos(a), sin(a)], at = function (r) { return [d[0] * r, d[1] * r, -.42]; };
        tube(o, function (u) { return at(.3 + u * .92); }, 4, 5, function (u) { return .028 * (1 - u * .6); }, P.k, [.8, .8, 2]);
        [.62, .88].forEach(function (r, j) { [-1, 1].forEach(function (sd) { var b = a + sd * .85; tube(o, function (u) { var p = at(r); return [p[0] + cos(b) * u * (.24 - j * .07), p[1] + sin(b) * u * (.24 - j * .07), -.42]; }, 3, 4, function (u) { return .016 * (1 - u * .7); }, P.a, [.9, .8, 2]); }); });
        gem(o, d[0] * 1.24, d[1] * 1.24, -.42, .05, .08, P.k, [.8, 1, 2]);
      })(i / 6 * TAU + PI / 2);
    },
    pose: function (ph, ev) { return [s(ph, 1) * .65, .14, 0, 0, s(ph, 1, .25) * .045, 1 + ev * .08]; },
    anim: "if(id>1.5){float a=TAU*uPh/6.;p.xy=rot(a)*p.xy;n.xy=rot(a)*n.xy;p*=1.+uEv*.08;}else if(id>.5){p.y+=.035*sin(TAU*(uPh*2.+w));}",
    tex: "float sp=pow(max(0.,sin(lp.x*23.+lp.y*17.+TAU*uPh*2.)*sin(lp.z*29.-lp.y*11.-TAU*uPh)),10.);c+=uK*sp*.9*step(id,1.5);c+=uB*.25*smoothstep(.5,-.8,lp.y)*step(id,1.5);",
    bg: "l+=uB*.2*fbm(p*2.5+L*.35)+uA*.12*exp(-length(p)*3.);vec2 e=abs(uv-.5)*2.;float edge=max(e.x,e.y);float fr=fbm(p*14.)*.6+fbm(p*38.)*.4;float grow=.16+uEv*.34;l+=uK*smoothstep(1.-grow,1.12,edge+(fr-.5)*.55)*(.25+.75*smoothstep(.45,.75,fr))*.75;float r=length(p);l+=uK*uEv*exp(-abs(r-uEp*.9)*22.)*.55;",
    move: "float k=1.+floor(s.z*1.99),f=fract(s.x+t*k);float gust=.05*sin(TAU*(t+s.y*.3))+.03*sin(TAU*(t*3.+s.w));uv=vec2(fract(s.y+gust+f*.12),1.06-f*1.12);sz=.9+s.z*s.z*s.z*6.;rot=TAU*(t*(s.w<.5?1.:-1.)+s.w);al=.4+.55*s.z;",
    shape: "float r=length(q),a=atan(q.y,q.x);float k=abs(mod(a,1.0472)-.5236);vec2 h=vec2(cos(k),sin(k))*r;float arm=smoothstep(.1,.02,abs(h.y-.0)*1.)*step(h.x,.92);arm=smoothstep(.09,.02,r*sin(.5236-k))*step(r,.92);float br=smoothstep(.08,.02,abs(r*sin(.5236-k)-(r*cos(.5236-k)-.5)*.9))*step(.5,r)*step(r,.8);c=vS>6.?max(arm,br)+.18*exp(-r*4.):exp(-r*r*5.);"
  });

  /* 4. PHOENIX FLAME: burung api mengepak, ekor berkibar, lautan api prosedural */
  theme("fire-particles", {
    a: [255, 92, 20], b: [255, 170, 20], k: [255, 235, 150], base: [62, 12, 4], T: 6, ev: [.5, .85], pp: .64, n: 130,
    build: function (o, P) {
      var red = [214, 36, 12];
      lathe(o, [[.001, -.5], [.11, -.36], [.2, -.06], [.18, .16], [.09, .34], [.075, .46]], 18, P.a, 0, 0, 0, [.25, .35, 0]);
      sphere(o, .13, 0, .52, .02, P.b, [.35, .4, 0]);
      tube(o, function (u) { return [0, .52 - u * u * .12, .1 + u * .18]; }, 6, 8, function (u) { return .06 * (1 - u) + .004; }, P.k, [.6, .8, 0]);
      [-1, 1].forEach(function (d) {
        sphere(o, .028, d * .08, .55, .11, [255, 255, 235], [1, 1, 0], 0, 8);
        var id = d > 0 ? 1 : 2, i;
        for (i = 0; i < 11; i++) { var f = i / 10, x = d * (.12 + f * .52), y = .12 + sin(f * 2.4) * .26; var ang = PI / 2 - d * (.35 + f * 1.15 + (i % 2) * .04); feather(o, x, y, -.05 - i * .006, f < .35 ? PI / 2 - d * (2.5 - f * 2) : ang, .46 + sin(f * PI * .8) * .3 + f * .22, .085, i % 2 ? P.a : red, P.b, [.3, .2, id], f * .55, .35 + f * .65); }
        for (i = 0; i < 9; i++) { var g = i / 8; feather(o, d * (.1 + g * .52), .13 + sin(g * 2.4) * .26, .02, PI / 2 - d * (2.45 - g * 1.5), .28 + g * .1, .075, P.b, P.k, [.45, .2, id], g * .5, g * .7 + .2); }
        tube(o, function (u) { return [d * (.12 + u * .54), .12 + sin(u * 2.4) * .27, 0]; }, 16, 6, function (u) { return .06 * (1 - u) + .012; }, P.a, [.4, .4, id], function (u) { return u * .6; });
      });
      for (var i = -3; i <= 3; i++) (function (i) {
        var L = 1.05 - abs(i) * .12;
        tube(o, function (u) { return [i * u * .17, -.4 - u * L * .85, -.05 - u * .1]; }, 14, 6, function (u) { return .045 * sin(PI * min(.95, u * .8 + .12)) + .004; }, function (u) { return u > .7 ? P.k : (i % 2 ? P.b : P.a); }, [.55, .2, 3], function (u) { return u + i * .0; });
        gem(o, i * .17, -.4 - L * .85, -.15, .05, .1, P.k, [.9, .5, 3], 1);
      })(i);
      for (i = -1; i <= 1; i++) (function (i) { tube(o, function (u) { return [i * u * .12, .62 + u * (.3 - abs(i) * .08), -u * u * .2]; }, 8, 5, function (u) { return .028 * (1 - u) + .003; }, P.k, [.8, .3, 0]); })(i);
    },
    pose: function (ph, ev) { return [s(ph, 1) * .32, -.04 + s(ph, 3, .2) * .07, s(ph, 1, .25) * .06, s(ph, 1) * .05, -.02 - s(ph, 3, .1) * .06 + ev * .05, 1 + ev * .14]; },
    anim: "if(id>.5&&id<2.5){float d=id<1.5?1.:-1.;float f=sin(TAU*(uPh*3.)-w*1.7);float a=(f*.55+.1)*(.45+w*.75)*(1.-uEv*.35);float x=p.x-d*.12;float c=cos(a),sn=sin(a)*d;p.x=d*.12+x*c-(p.y-.12)*sn*.35;p.y+=abs(x)*sin(a)*.85;p.z+=abs(x)*(1.-c)*1.2+f*w*.07;}else if(id>2.5){p.x+=sin(TAU*uPh*3.-w*5.)*.1*w;p.z+=cos(TAU*uPh*3.-w*4.)*.12*w;}",
    tex: "float fl=pn(vec2(lp.x*7.,lp.y*6.+uPh*24.),vec2(64.,24.));float fl2=pn(vec2(lp.x*15.+7.,lp.y*12.+uPh*36.),vec2(64.,36.));float fire=fl*.65+fl2*.35;c*=.72+fire*.65;c+=vec3(1.,.55,.08)*smoothstep(.56,.82,fire)*.6;c+=uK*smoothstep(.7,1.,w)*step(.5,id)*.25;",
    bg: "float y=uv.y;vec2 q=vec2(p.x*5.,y*5.-uPh*12.);float n=pn(q,vec2(64.,12.))*.6+pn(q*2.+vec2(3.,0.),vec2(128.,24.))*.28+pn(q*4.,vec2(256.,48.))*.12;float fl=smoothstep(.0,.55,n-y*1.55+.08+uEv*.14);l+=mix(vec3(.75,.09,0.),vec3(1.,.62,.05),smoothstep(.25,.8,fl))*fl*.8+uK*smoothstep(.85,1.,fl)*.15;l+=uA*.3*exp(-length(p)*3.2)*(.85+.15*sin(TAU*uPh*7.));float r=length(p);l+=vec3(1.,.5,.1)*uEv*exp(-abs(r-uEp*.85)*14.)*(.5+pn(vec2(atan(p.y,p.x)*5.09,r*9.),vec2(32.,32.)))*.7;",
    move: "float k=1.+floor(s.z*2.),f=fract(s.x+t*k);uv=vec2(s.y+.06*sin(TAU*(t*2.+s.w)+f*7.)+(s.y-.5)*f*.2,-.04+f*(.75+s.w*.4));sz=.8+s.z*s.z*3.6*(1.-f*.6);al=(1.-f)*min(1.,f*6.)*(.7+.3*sin(TAU*(t*9.+s.w)));rot=0.;",
    shape: "float d=length(q*vec2(1.3,.8));c=exp(-d*d*5.)+.25*max(0.,1.-length(q));"
  });

  /* 5. SAKURA HEART: hati 3D gempal berdetak, bunga sakura mengorbit, bokeh */
  theme("floating-hearts", {
    a: [255, 82, 142], b: [255, 150, 196], k: [255, 232, 240], base: [62, 10, 34], T: 6, ev: [.5, .84], pp: .1, n: 70,
    build: function (o, P) {
      var H = function (t) { return [Math.pow(sin(t), 3) * .82, (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) / 19.5 + .1]; };
      [1, -1].forEach(function (d) { surf(o, function (u, v) { var q = H(u * TAU), r = cos(v * PI / 2); return [q[0] * r, q[1] * r, d * .36 * Math.pow(max(0, sin(v * PI / 2)), .7)]; }, 64, 14, P.a, [.1, .95, 0], null, d > 0); });
      tube(o, function (u) { var q = H(u * TAU); return [q[0] * 1.015, q[1] * 1.015, 0]; }, 72, 6, function () { return .022; }, P.k, [.7, .8, 0]);
      for (var i = 0; i < 5; i++) {
        for (var p = 0; p < 5; p++) (function (a) { surf(o, function (u, v) { var s_ = (u - .5) * 2, r = v * .17, hw = .075 * sin(PI * min(.93, v * .85 + .08)), nt = v > .85 ? (1 - abs(s_)) * -.03 : 0; return [cos(a) * (r + nt) - sin(a) * s_ * hw, sin(a) * (r + nt) + cos(a) * s_ * hw, v * v * .06]; }, 4, 6, P.k, [.35, .3, 1 + i], function (u, v) { return v; }); })(p / 5 * TAU);
        sphere(o, .035, 0, 0, .03, [255, 214, 90], [.8, .5, 1 + i], 0, 8);
      }
    },
    pose: function (ph) { var f = (ph * 4) % 1, b = Math.exp(-Math.pow((f - .14) * 14, 2)) * .13 + Math.exp(-Math.pow((f - .38) * 14, 2)) * .08; return [s(ph, 1) * .55, .05, s(ph, 2) * .04, 0, s(ph, 1, .1) * .035, .93 + b]; },
    anim: "if(id>.5){float i=id-1.,a=TAU*(uPh+i*.2);float sc=1.+.25*sin(TAU*(uPh*2.+i*.2));float r=TAU*uPh*(mod(i,2.)<.5?1.:-1.)+i;p.xy=rot(r)*p.xy;p*=sc;p.xz=rot(.6*sin(a))*p.xz;p+=vec3(cos(a)*(1.12+uEv*.12),sin(a*2.)*.22+sin(a)*.25,sin(a)*.8);}",
    tex: "if(id<.5){float f=fract(uPh*4.);float beat=exp(-pow((f-.16)*9.,2.));c+=uB*beat*.3*(1.-smoothstep(0.,1.,length(lp.xy)));float vein=pn(vec2(lp.x*5.+8.,lp.y*5.+8.),vec2(32.,32.));c*=.9+vein*.22;}else c=mix(c,uA,smoothstep(.55,0.,w)*.75);",
    bg: "for(int i=0;i<12;i++){float fi=float(i);float f=fract(h21(vec2(fi,3.))+uPh);vec2 c0=vec2(h21(vec2(fi,7.))-.5+.04*sin(TAU*(uPh+fi*.13)),f*1.5-.75)*uRes/min(uRes.x,uRes.y);float r=.03+h21(vec2(fi,9.))*.08;float d=length(p-c0);l+=mix(uA,uB,h21(vec2(fi,1.)))*(smoothstep(r,r*.82,d)*.1+smoothstep(.012,0.,abs(d-r*.9))*.07);}vec2 hp=p*vec2(1.,1.);float an=atan(hp.x,hp.y);float hr=length(hp)/(1.+.16*cos(an)-.1*cos(2.*an)*.5);for(int i=0;i<3;i++){float f=fract(uPh*2.+float(i)/3.);l+=uB*exp(-abs(hr-.12-f*.6)*60.)*(1.-f)*(.3+uEv*.55)*smoothstep(0.,.12,f);}l+=uA*.25*exp(-length(p)*3.);",
    move: "float k=1.+floor(s.z*1.99),f=fract(s.x+t*k);uv=vec2(s.y+.05*sin(TAU*(t*k+s.w)),-.08+f*1.16);sz=1.6+s.z*s.z*4.5;al=sin(3.14159*f)*.85;rot=sin(TAU*(t*2.+s.w))*.45;vCol=s.w;",
    shape: "if(vCol<.6){vec2 h=q*1.25;h.y=-h.y+.15;h.y-=sqrt(abs(h.x))*.55-.2;float d=length(h);c=smoothstep(.85,.7,d)+.2*max(0.,1.-length(q));}else{float d=length(vec2(q.x*.8+q.y*q.y*.3,q.y*1.8));c=smoothstep(.8,.55,d)*.8;}"
  });

  /* 6. ORBIT GALAXY: planet berawan dengan cincin & bulan, galaksi spiral, meteor */
  theme("galaxy-background", {
    a: [130, 80, 235], b: [82, 146, 255], k: [238, 220, 255], base: [14, 8, 42], T: 10, ev: [.5, .85], pp: .62, n: 170,
    build: function (o, P) {
      sphere(o, .62, 0, 0, 0, P.a, [0, .15, 0], null, 48);
      o.glass = true;
      surf(o, function (u, v) { var r = .8 + v * .46; return [cos(u * TAU) * r, 0, sin(u * TAU) * r]; }, 80, 10, function (u, v) { return (v * 10 | 0) % 3 === 0 ? P.k : (v > .5 ? P.b : [190, 150, 255]); }, [.3, .5, 1]);
      o.glass = false;
      sphere(o, .11, 0, 0, 0, [205, 200, 215], [0, .2, 2], null, 20);
    },
    pose: function (ph) { return [s(ph, 1) * .25, .42, -.3 + s(ph, 1, .25) * .05, s(ph, 1) * .03, s(ph, 2) * .02, 1]; },
    anim: "if(id>1.5){float a=TAU*uPh*2.;p+=vec3(cos(a)*1.38,sin(a)*.35,sin(a)*1.38);}else if(id<.5){float a=TAU*uPh;p.xz=rot(a)*p.xz;n.xz=rot(a)*n.xz;}",
    tex: "if(id<.5){float lat=lp.y/.62;vec3 d=lp/.62;float nz=fbm(vec2(d.x*3.+d.y*2.,d.z*3.-d.y*4.));float band=sin(lat*13.+nz*4.);c=mix(uA*.55,uB,smoothstep(-.4,.9,band));c=mix(c,uK,smoothstep(.55,.8,nz)*.7);float st=length(vec2(atan(d.z,d.x)-1.,(lat+.28)*2.6));c=mix(c,vec3(1.,.55,.75),smoothstep(.45,.15,st));}else if(id<1.5){float r=length(lp.xz);c*=.55+.6*abs(sin(r*55.))*(.6+.4*sin(r*131.));}else{c*=.7+.5*fbm(lp.xy*40.+lp.z*17.);}",
    bg: "vec2 q=rot(-.4)*p;q.y*=2.1;float r=length(q),a=atan(q.y,q.x);float sw=a*2.+log(r+.04)*5.-TAU*uPh;float arm=pow(.5+.5*cos(sw),2.5);float dust=fbm(p*9.+L*.25);l+=mix(uB,uA,smoothstep(.1,.6,r))*arm*exp(-r*2.)*(.35+dust*.9);l+=uK*.45*exp(-r*11.);l+=uA*.14*fbm(p*3.-L*.3)+uB*.1*fbm(p*5.+L*.4);vec2 g=floor(p*34.),f=fract(p*34.)-.5;float h=h21(g);l+=uK*step(.91,h)*smoothstep(.2,0.,length(f))*(.55+.45*sin(TAU*(uPh*4.+h*11.)));",
    move: "if(s.w<.06){float g=(uEp*1.7-s.x*.7);uv=vec2(1.15-g*1.1+s.y*.35,1.02-g*.75+s.z*.15);sz=9.;al=uEv*step(0.,g)*step(g,1.);rot=.6;sq=.1;}else{float a=TAU*(s.x+t*(1.+floor(s.z*1.99)));float R=.14+s.y*s.y*.7;vec2 o2=vec2(cos(a)*R,sin(a)*R*.34);uv=C0+rot(.35)*o2*asp+vec2(0.,(s.w-.5)*.1);sz=.7+s.z*s.z*2.8;al=.35+.45*(.5+.5*sin(TAU*(t*3.+s.w)));}",
    shape: "float d=length(q);c=exp(-d*d*6.)+.15*max(0.,1.-d);"
  });

  /* 7. NEON TESSERACT: kubus neon bersarang berputar empat dimensi, grid synthwave, laser */
  theme("neon-background", {
    a: [25, 247, 255], b: [255, 43, 214], k: [255, 255, 255], base: [4, 12, 32], T: 6, ev: [.55, .85], pp: .68, n: 60,
    build: function (o, P) {
      var c = .68, i, b;
      for (i = 0; i < 8; i++) {
        var v = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1];
        for (b = 0; b < 3; b++) if (v[b] < 0) {
          var z = v.slice(); z[b] = 1;
          [[c, P.a, .032, 0], [.32, P.b, .026, 1]].forEach(function (L) { tube(o, function (u) { return [(v[0] + (z[0] - v[0]) * u) * L[0], (v[1] + (z[1] - v[1]) * u) * L[0], (v[2] + (z[2] - v[2]) * u) * L[0]]; }, 6, 7, function () { return L[2]; }, L[1], [.85, .9, L[3]]); });
        }
        tube(o, function (u) { var k = .32 + (c - .32) * u; return [v[0] * k, v[1] * k, v[2] * k]; }, 4, 5, function () { return .01; }, P.k, [.9, .5, 2], function (u) { return u; });
        sphere(o, .07, v[0] * c, v[1] * c, v[2] * c, P.k, [1, 1, 0], 0, 10); sphere(o, .048, v[0] * .32, v[1] * .32, v[2] * .32, P.k, [1, 1, 1], 0, 8);
      }
      gem(o, 0, 0, 0, .13, .2, P.k, [.8, 1, 3]);
      o.glass = true;
      for (b = 0; b < 3; b++) [-1, 1].forEach(function (d) { var p = function (x, y) { var q = [0, 0, 0]; q[b] = d * c; q[(b + 1) % 3] = x * c; q[(b + 2) % 3] = y * c; return q; }; quad(o, p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), b % 2 ? P.b : [40, 90, 200], [.05, 1, 0]); });
      o.glass = false;
    },
    pose: function (ph, ev) { return [TAU * ph + .6, .5 + s(ph, 1) * .18, s(ph, 1, .25) * .12, 0, s(ph, 2) * .025, .9 + ev * .1]; },
    anim: "if(id>.5&&id<1.5){float a=-TAU*uPh*.5;p.xz=rot(a)*p.xz;n.xz=rot(a)*n.xz;a=TAU*uPh;p.xy=rot(a)*p.xy;n.xy=rot(a)*n.xy;p*=1.+.55*uEv;}else if(id>1.5&&id<2.5){float a=-TAU*uPh*.5*w*0.;p*=1.+.55*uEv*(1.-w);}else if(id>2.5){float a=TAU*uPh*2.;p.xz=rot(a)*p.xz;n.xz=rot(a)*n.xz;p*=1.+.18*sin(TAU*uPh*6.);}",
    tex: "float run=pow(max(0.,sin((abs(lp.x)+abs(lp.y)+abs(lp.z))*5.-TAU*uPh*4.)),12.);c+=uK*run*.7;",
    bg: "float h=-.16;if(p.y<h){float z=.2/(h-p.y);float gx=abs(fract(p.x*z*5.)-.5),gz=abs(fract(z*3.-uPh*8.)-.5);float line=max(smoothstep(.5-.05*z,.5,gx),smoothstep(.5-.07*z,.5,gz));l+=mix(uA,uB,clamp(z*.4,0.,1.))*line*.75/(1.+z*.35);}else{vec2 sp=p-vec2(0.,.06);float d=length(sp);float cut=step(.35,fract(sp.y*24.-uPh*6.))+step(0.,sp.y);l+=mix(uB,vec3(1.,.75,.3),smoothstep(-.2,.3,sp.y))*smoothstep(.34,.33,d)*clamp(cut,0.,1.)*.32;l+=uB*.18*exp(-d*3.);}l+=uA*exp(-abs(p.y-h)*40.)*.5;for(int i=0;i<4;i++){float fi=float(i);float x=sin(TAU*(uPh+fi*.25))*.55;float bm=abs(p.x-x-(p.y-h)*(fi-1.5)*.45);l+=mix(uA,uB,mod(fi,2.))*exp(-bm*90.)*uEv*.6;}",
    move: "float k=1.+floor(s.z*2.99),f=fract(s.x+t*k);float d=s.w<.5?f:1.-f;uv=vec2(d*1.3-.15,s.y);sz=2.+s.z*5.;al=.3+.5*s.z;rot=0.;sq=.16;vCol=step(.5,s.w)*.34;",
    shape: "c=step(abs(q.x),.9)*step(abs(q.y),.8)*(.4+.6*(q.x*(vCol<.2?1.:-1.)*.5+.5));"
  });

  /* 8. MATRIX SENTINEL: helm penjaga memindai, hujan kode, sinar pindai */
  theme("matrix-background", {
    a: [45, 255, 110], b: [0, 170, 80], k: [205, 255, 220], base: [0, 18, 6], T: 8, ev: [.56, .9], pp: .75, n: 40,
    build: function (o, P) {
      var metal = [22, 62, 42], dark = [8, 26, 18];
      lathe(o, [[.001, -.42], [.34, -.44], [.5, -.18], [.56, .1], [.53, .34], [.4, .57], [.2, .69], [.001, .72]], 40, metal, 0, .02, 0, [.02, 1, 0]);
      surf(o, function (u, v) { var a = PI / 2 + (u - .5) * 1.9, y = .04 + v * .19; return [cos(a) * .575, y + .03 * cos((u - .5) * 6) * 0, sin(a) * .575]; }, 36, 4, P.a, [.95, 1, 1], function (u) { return u; }, true);
      [.03, .25].forEach(function (y) { tube(o, function (u) { var a = PI / 2 + (u - .5) * 2.05; return [cos(a) * .58, y, sin(a) * .58]; }, 30, 6, function () { return .024; }, P.b, [.35, 1, 0]); });
      tube(o, function (u) { var a = u * PI; return [0, sin(a) * .7 + .06 * (1 - u), cos(a) * .56]; }, 28, 8, function (u) { return .02 + .035 * sin(u * PI); }, P.b, [.3, 1, 0]);
      extrude(o, [[-.2, -.06], [.2, -.06], [.11, -.4], [-.11, -.4]], .07, dark, metal, .48, [.05, .8, 0]);
      [-.1, 0, .1].forEach(function (x) { extrude(o, [[x - .022, -.14], [x + .022, -.14], [x + .012, -.32], [x - .012, -.32]], .012, P.a, P.b, .57, [1, .5, 0]); });
      [-1, 1].forEach(function (d) {
        sphere(o, .17, d * .55, .06, 0, metal, [.04, 1, 0], 0, 20);
        tube(o, function (u) { var a = u * TAU; return [d * .71, .06 + sin(a) * .1, cos(a) * .1]; }, 24, 6, function () { return .016; }, P.a, [1, .5, 0]);
        tube(o, function (u) { return [d * (.6 + u * .16), .18 + u * .66, -u * .1]; }, 8, 6, function (u) { return .03 * (1 - u) + .008; }, P.b, [.4, .8, 0]);
        sphere(o, .035, d * .76, .84, -.1, P.k, [1, .5, 0], 0, 8);
      });
      lathe(o, [[.62, -.92], [.66, -.82], [.3, -.6], [.24, -.44]], 32, dark, 0, 0, 0, [.02, .8, 2]);
      torus(o, .66, .018, P.a, [1, .5, 2], -.82, 48);
    },
    pose: function (ph, ev) { var t = sin(TAU * ph), y = (t < 0 ? -1 : 1) * Math.pow(abs(t), .45) * .62; return [y, .06 + s(ph, 2) * .04, 0, 0, s(ph, 2, .25) * .018, 1 + ev * .06]; },
    anim: "",
    tex: "if(id>.5&&id<1.5){float bar=exp(-pow((w-.5-.42*sin(TAU*uPh*3.))*12.,2.));c=c*(.5+.25*step(.5,fract(lp.y*60.)))+uK*bar*1.1;}else{float sc=fract(lp.y*1.2+uPh*2.);float col=floor(atan(lp.x,lp.z)*14.);float on=step(.83,h21(vec2(col,mod(floor((lp.y+h21(vec2(col,1.))+uPh*(1.+floor(h21(vec2(col,2.))*3.)))*13.),13.))));c+=uA*on*.22;c+=uA*smoothstep(.96,1.,sc)*.35;}",
    bg: "float cw=max(uRes.x,uRes.y)/34.;vec2 g=uv*uRes/cw;float col=floor(g.x);float sp=1.+floor(h21(vec2(col,4.))*3.);float rows=uRes.y/cw/1.25;float total=rows+14.;float y=(1.-uv.y)*rows;float head=fract(h21(vec2(col,9.))+uPh*sp)*total;float d=head-floor(y);float trail=step(0.,d)*max(0.,1.-d/13.);vec2 cell=vec2(fract(g.x),fract(y));vec2 px=floor(vec2((cell.x-.15)/.7*3.,(cell.y-.1)/.8*5.));float inb=step(0.,px.x)*step(px.x,2.)*step(0.,px.y)*step(px.y,4.);float ch=floor(h21(vec2(col,floor(y)))*40.+floor(uPh*24.)*step(.8,h21(vec2(floor(y),col))));float bit=step(.48,h21(px+vec2(ch*7.,ch*3.)));l+=mix(uA,uK,step(d,.99))*trail*inb*bit*(.55+.45*h21(vec2(col,2.)));l+=uB*.14*exp(-length(p)*3.);",
    fg: "float y=.5+.55*cos(3.14159*uEp);l+=uK*exp(-abs(p.y-(y-.5))*160.)*uEv*.7+uA*exp(-abs(p.y-(y-.5))*22.)*uEv*.3;",
    move: "float k=1.+floor(s.z*1.99),f=fract(s.x+t*k);uv=vec2(floor(s.y*18.)/18.+.028,1.05-f*1.1);sz=1.2+s.z*2.;al=(.3+.5*s.w)*step(.3,fract(t*12.+s.w*7.));rot=0.;",
    shape: "c=step(max(abs(q.x),abs(q.y)),.6);"
  });

  /* 9. AURORA SPIRIT: roh ubur-ubur berenang berdenyut, tirai aurora */
  theme("aurora-background", {
    a: [60, 240, 180], b: [150, 100, 255], k: [222, 255, 248], base: [4, 28, 40], T: 9, ev: [.45, .85], pp: .65, n: 80,
    build: function (o, P) {
      sphere(o, .21, 0, .27, 0, P.k, [1, .4, 0], 0, 20);
      for (var j = 0; j < 4; j++) (function (a) { tube(o, function (u) { var r = .14 + .09 * sin(u * 9 + a); return [cos(a + u) * r * (1 - u * .4), .12 - u * .72, sin(a + u) * r * (1 - u * .4)]; }, 26, 6, function (u) { return .06 * (1 - u) + .008; }, P.b, [.5, .4, 2], function (u) { return u; }); })(j / 4 * TAU);
      for (j = 0; j < 14; j++) (function (a) { tube(o, function (u) { var r = .68 - u * .24; return [cos(a) * r, .02 - u * (1.02 + (j % 3) * .17), sin(a) * r]; }, 26, 4, function (u) { return .022 * (1 - u) + .004; }, j % 2 ? P.a : P.k, [.75, .2, 2], function (u) { return u; }); })(j / 14 * TAU);
      o.glass = true;
      lathe(o, [[.76, -.03], [.72, .2], [.58, .46], [.34, .66], [.001, .74]], 48, P.a, 0, .06, 0, [.12, 1, 1]);
      lathe(o, [[.55, .08], [.45, .34], [.24, .5], [.001, .55]], 36, P.b, 0, .04, 0, [.25, 1, 1]);
      o.glass = false;
      torus(o, .76, .028, P.k, [.9, .5, 1], .04, 72);
      for (j = 0; j < 14; j++) sphere(o, .032, cos(j / 14 * TAU) * .76, .04, sin(j / 14 * TAU) * .76, P.k, [1, .5, 1], 0, 8);
    },
    pose: function (ph) { var p = Math.pow(.5 + .5 * sin(TAU * ph * 4), 2); return [TAU * ph * .5 * 0 + s(ph, 1) * .6, .22 + s(ph, 1, .25) * .1, s(ph, 1) * .14, s(ph, 1) * .1, .08 + p * .06 - .04 + s(ph, 2) * .03, .96]; },
    anim: "float beat=pow(.5+.5*sin(TAU*uPh*4.-w*2.6),2.);if(id>.5&&id<1.5){float rim=1.-clamp((p.y)/.7,0.,1.);p.xz*=1.-.2*beat*rim+.08*rim;p.y+=beat*.09*rim;p.y+=.025*sin(atan(p.z,p.x)*7.+TAU*uPh*4.)*rim*rim;}else if(id>1.5){p.xz*=1.-.22*beat*(1.-w*.5);p.x+=sin(TAU*uPh*4.-w*6.+p.z*5.)*.13*w;p.z+=cos(TAU*uPh*4.-w*5.+p.x*5.)*.1*w;}else{p*=1.+.1*beat;}",
    tex: "float hu=.5+.5*sin(lp.y*4.+atan(lp.x,lp.z)*2.+TAU*uPh);if(id>.5){c=mix(c,uB,hu*.55);float rib=pow(abs(cos(atan(lp.z,lp.x)*8.)),24.);c+=uK*rib*.45*step(id,1.5);c+=uK*step(1.5,id)*pow(max(0.,sin(w*16.-TAU*uPh*6.)),14.)*.8;}",
    bg: "for(int i=0;i<3;i++){float fi=float(i);float x=p.x*(2.2+fi)+fi*2.3;float base=.16+fi*.09+.11*sin(x*1.3+TAU*uPh+fi)+.1*(vn(vec2(x*1.4,fi*5.)+L*.6)-.5);float d=p.y-base;float cur=smoothstep(-.015,.015,d)*exp(-d*(5.-fi));float ray=.45+.55*vn(vec2(p.x*38.+fi*11.,0.)+L*1.6);l+=mix(uA,uB,clamp(d*3.+fi*.25,0.,1.))*cur*ray*(.55+uEv*.5);}float m=-.36+.11*vn(vec2(p.x*5.,1.))+.05*vn(vec2(p.x*17.,2.));l*=smoothstep(m,m+.01,p.y)*.8+.2;l+=uA*.12*exp(-length(p)*3.);vec2 g=floor(p*30.),f=fract(p*30.)-.5;float h=h21(g);l+=uK*step(.95,h)*smoothstep(.18,0.,length(f))*step(.0,p.y)*(.5+.5*sin(TAU*(uPh*3.+h*7.)));",
    move: "float f=fract(s.x+t);uv=vec2(s.y+.07*sin(TAU*(t*2.+s.w)),fract(s.z+t)+.02*sin(TAU*(t*3.+s.x)));sz=1.+s.w*s.w*5.;al=(.25+.55*(.5+.5*sin(TAU*(t*3.+s.x*5.))))*smoothstep(0.,.08,uv.y)*smoothstep(1.,.92,uv.y);",
    shape: "float d=length(q);c=smoothstep(.45,.2,d)*.7+.4*max(0.,1.-d)*max(0.,1.-d);"
  });

  /* 10. CYBER DRONE: drone patroli dengan rotor berputar, kota siber, kunci target */
  theme("cyber-background", {
    a: [255, 40, 90], b: [190, 60, 255], k: [255, 220, 230], base: [32, 4, 24], T: 7, ev: [.52, .84], pp: .7, n: 55,
    build: function (o, P) {
      var hull = [62, 46, 78], dk = [26, 20, 36];
      lathe(o, [[.001, -.26], [.24, -.2], [.42, -.04], [.44, .06], [.3, .2], [.001, .28]], 40, hull, 0, 0, 0, [.02, 1, 0]);
      torus(o, .445, .022, P.a, [1, .5, 0], .01, 56);
      sphere(o, .17, 0, -.01, .34, dk, [0, 1, 0]); sphere(o, .085, 0, -.01, .47, P.a, [1, 1, 1]);
      tube(o, function (u) { var a = u * TAU; return [cos(a) * .14, -.01 + sin(a) * .14, .46]; }, 32, 6, function () { return .018; }, P.b, [.9, .8, 0]);
      [-1, 1].forEach(function (d) {
        var id = d > 0 ? 2 : 3;
        tube(o, function (u) { return [d * (.36 + u * .6), .04 + u * .12, 0]; }, 10, 8, function (u) { return .06 - u * .02; }, hull, [.03, 1, 0]);
        lathe(o, [[.001, -.11], [.08, -.08], [.085, .07], [.001, .09]], 16, dk, d * .97, .16, 0, [.02, 1, 0]);
        tube(o, function (u) { var a = u * TAU; return [d * .97 + cos(a) * .36, .2, sin(a) * .36]; }, 48, 8, function () { return .025; }, P.b, [.55, 1, 0]);
        for (var k = 0; k < 3; k++) (function (a) {
          var p = function (r, w) { return [cos(a) * r - sin(a) * w, .2, sin(a) * r + cos(a) * w]; };
          var T_ = function (q) { return [q[0] + d * .97, q[1], q[2]]; };
          quad(o, T_(p(.05, -.025)), T_(p(.32, -.055)), T_(p(.33, .01)), T_(p(.05, .025)), P.k, [.35, 1, id]);
        })(k / 3 * TAU);
        extrude(o, [[d * .2, -.18], [d * .52, -.5], [d * .42, -.55], [d * .12, -.24]], .03, P.a, hull, -.08, [.3, .8, 0]);
        lathe(o, [[.04, -.08], [.07, 0], [.05, .05]], 12, P.b, d * .3, -.24, -.1, [1, .3, 0]);
      });
      tube(o, function (u) { return [0, .26 + u * .34, -.08 - u * .06]; }, 4, 6, function () { return .014; }, P.b, [.5, .5, 0]); sphere(o, .04, 0, .62, -.15, P.a, [1, .5, 1], 0, 8);
    },
    pose: function (ph, ev) { return [s(ph, 1) * .7 * (1 - ev), .34 - ev * .2, -cos(TAU * ph) * .22 * (1 - ev), s(ph, 1) * .17, s(ph, 2) * .09 + s(ph, 9) * .006, .9 + ev * .16]; },
    anim: "if(id>1.5){float d=id<2.5?1.:-1.;p.x-=d*.97;float a=TAU*uPh*23.*d;p.xz=rot(a)*p.xz;n.xz=rot(a)*n.xz;p.x+=d*.97;}",
    tex: "if(id<.5&&m.x<.1){float seam=step(.9,fract(lp.x*4.))+step(.93,fract(lp.y*7.+.3));c*=1.-.45*clamp(seam,0.,1.);c+=uA*step(.985,fract(lp.x*2.3+lp.z*1.7-uPh*3.))*.5;}if(id>.5&&id<1.5)c*=.75+.45*step(.5,fract(uPh*14.));",
    bg: "float x=p.x*9.;float i=floor(x);float ht=-.3+h21(vec2(i,1.))*.26;if(p.y<ht){vec2 w=vec2(fract(x*3.),fract(p.y*40.));float on=step(.7,h21(vec2(floor(x*3.),floor(p.y*40.))+floor(uPh*7.)*step(.93,h21(vec2(i,floor(p.y*40.))))));l+=mix(uA,uB,h21(vec2(i,3.)))*on*step(.3,w.x)*step(.4,w.y)*.6;}else{l+=uB*.3*exp(-(p.y-ht)*8.);}vec2 c=p;float r=length(c),a=atan(c.y,c.x);l+=uA*smoothstep(.006,0.,abs(fract(r*7.)-.5)/7.)*.16*step(r,.6);float sweep=fract((a/TAU)-uPh*3.);l+=uA*pow(sweep,9.)*.3*step(r,.58);l+=uB*.14*fbm(p*3.+L*.5);",
    fg: "float a=uEv;vec2 q=p;float sz=.46-.19*smoothstep(0.,.4,uEp);vec2 b=abs(q)-vec2(sz);float corner=step(abs(max(b.x,b.y)),.006)*step(-.09,min(b.x,b.y));l+=uK*corner*a;float beam=step(.45,uEp)*step(uEp,.8);for(int i=0;i<2;i++){float d=i==0?1.:-1.;vec2 s0=vec2(d*.19,-.02),e=vec2(d*.04,-.7);vec2 pa=p-s0,ba=e-s0;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);float ds=length(pa-ba*h);l+=(uK*exp(-ds*260.)+uA*exp(-ds*45.))*beam*(.75+.25*sin(TAU*uPh*40.));}",
    move: "float k=1.+floor(s.z*2.99),f=fract(s.x+t*k);uv=vec2(s.y+f*.1,1.05-f*1.1);sz=1.4+s.z*s.z*5.;al=(.25+.55*s.z)*step(.2,fract(t*(5.+floor(s.w*9.))+s.w));rot=2.0;sq=.22;",
    shape: "c=step(abs(q.y),.8*(1.-abs(q.x)));"
  });

  /* 11. ROYAL CROWN: mahkota emas bertabur permata, tirai beludru, lampu sorot, kembang api */
  theme("royal-background", {
    a: [240, 184, 40], b: [140, 70, 230], k: [255, 238, 170], base: [34, 12, 56], T: 8, ev: [.48, .9], pp: .66, n: 80,
    build: function (o, P) {
      var R = .72, gold = P.a;
      var wall = function (rr, flip) { surf(o, function (u, v) { var a = u * TAU, f = (u * 8) % 1, peak = Math.pow(abs(cos(f * PI)), 2.2), mid = Math.pow(abs(sin(f * PI)), 8) * .14, h = .02 + peak * .56 + mid; return [cos(a) * rr * (1 + v * v * .13), -.34 + v * (.34 + h), sin(a) * rr * (1 + v * v * .13)]; }, 128, 6, gold, [.04, 1, 0], null, flip); };
      wall(R, true); wall(R * .95, false);
      [-.34, -.1].forEach(function (y) { torus(o, R * 1.01, .042, P.k, [.12, 1, 0], y, 72); });
      for (var i = 0; i < 8; i++) {
        var a = i / 8 * TAU, c = cos(a), sn = sin(a);
        sphere(o, .085, c * R * 1.13, .65, sn * R * 1.13, P.k, [.3, 1, 0], 0, 16);
        var b = a + PI / 8; sphere(o, .048, cos(b) * R * 1.07, .24, sin(b) * R * 1.07, [255, 252, 240], [.35, 1, 0], 0, 10);
        gem(o, c * R * 1.04, -.22, sn * R * 1.04, .075, .12, i % 2 ? [235, 40, 90] : [50, 150, 255], [.35, 1, 1], i / 8, 8);
        sphere(o, .018, cos(b) * R * 1.03, -.22, sin(b) * R * 1.03, P.k, [.4, 1, 0], 0, 8);
        if (i % 2 === 0) (function (a) { tube(o, function (u) { var r = R * (1.1 - u * 1.08), y = .5 + sin(u * PI * .72) * .38; return [cos(a) * r, y, sin(a) * r]; }, 20, 8, function (u) { return .034; }, gold, [.06, 1, 0]); })(a);
      }
      lathe(o, [[.66, -.2], [.64, .12], [.48, .4], [.25, .55], [.001, .6]], 40, [116, 22, 110], 0, 0, 0, [.02, .12, 2]);
      sphere(o, .11, 0, .92, 0, P.k, [.25, 1, 0]); extrude(o, [[-.025, 1.02], [.025, 1.02], [.025, 1.22], [-.025, 1.22]], .022, P.k, gold, 0, [.3, 1, 0]); extrude(o, [[-.085, 1.11], [.085, 1.11], [.085, 1.155], [-.085, 1.155]], .022, P.k, gold, 0, [.3, 1, 0]);
    },
    pose: function (ph, ev) { return [TAU * ph, .3 + s(ph, 1) * .07, s(ph, 2) * .025, 0, -.04 + s(ph, 2) * .03, .92 + ev * .07]; },
    anim: "",
    tex: "if(id<.5){float an=atan(lp.z,lp.x);float eng=sin(an*48.)*sin(lp.y*52.);c*=.92+.14*smoothstep(-.2,.6,eng);c+=uK*pow(max(0.,sin(an*2.-TAU*uPh*3.+lp.y*3.)),40.)*.7;}else if(id<1.5){c+=uK*pow(max(0.,sin(TAU*(uPh*4.+w*3.))),18.)*.9;}else{c*=.75+.45*pn(vec2(atan(lp.z,lp.x)*5.093,lp.y*14.+8.),vec2(32.,32.));}",
    bg: "float side=smoothstep(.2,.5,abs(uv.x-.5));float fold=.5+.5*sin(uv.x*52.+sin(uv.y*4.+TAU*uPh)*1.6);l+=uB*side*(.12+.42*pow(fold,3.))*(.55+.45*uv.y);for(int i=0;i<2;i++){float d=i==0?1.:-1.;vec2 q=p-vec2(d*.55,.75);float an=atan(q.x,-q.y)+d*(.62+.2*sin(TAU*uPh));l+=uK*exp(-an*an*55.)*.2*smoothstep(1.3,.1,length(q));}l+=uA*.2*exp(-length(p)*3.2);for(int i=0;i<4;i++){float fi=float(i);float f=clamp((uEp-fi*.17)*2.4,0.,1.);if(f>0.&&f<1.){vec2 c0=vec2(h21(vec2(fi,2.))-.5,h21(vec2(fi,5.))*.4+.16);vec2 q=p-c0+vec2(0.,f*f*.07);float r=length(q),a=atan(q.y,q.x);float R=(1.-pow(1.-f,3.))*.26;float spk=pow(abs(cos(a*9.+fi)),30.);l+=mix(uK,mix(uA,uB,mod(fi,2.)),f)*spk*exp(-abs(r-R)*42.)*(1.-f)*1.6+uK*exp(-r*40.)*(1.-f)*(1.-f);}}",
    move: "if(s.w<.25){float a=TAU*(s.x+t);float ra=.22+s.y*.28;uv=C0+vec2(cos(a)*ra,sin(a)*ra*.55+(s.z-.5)*.5)*asp;sz=1.5+s.z*4.5;al=pow(.5+.5*sin(TAU*(t*3.+s.z*7.)),4.);rot=0.;vCol=.9;}else{float k=1.+floor(s.z*1.99),f=fract(s.x+t*k);uv=vec2(s.y+.03*sin(TAU*(t*2.+s.w)),1.05-f*1.1);sz=.6+s.z*s.z*2.4;al=.55*(.5+.5*sin(TAU*(t*5.+s.w*9.)));rot=0.;}",
    shape: "float d=length(q);c=exp(-d*d*9.)+(vCol>.8?exp(-abs(q.x*q.y)*45.)*max(0.,1.-d*d):0.);"
  });

  /* 12. VOID PORTAL: gerbang cincin berlapis, pusaran hampa, batu melayang */
  theme("space-portal", {
    a: [92, 82, 255], b: [40, 208, 255], k: [220, 230, 255], base: [6, 4, 30], T: 8, ev: [.62, .9], pp: .3, n: 140,
    build: function (o, P) {
      [[1.02, .085, [56, 52, 120], 1], [.8, .045, [44, 70, 140], 2], [.62, .028, P.b, 3]].forEach(function (R) {
        torus(o, R[0], R[1], R[2], [R[3] === 3 ? .8 : .03, 1, R[3]], 0, 80, null, "xy");
        var n = R[3] === 1 ? 12 : R[3] === 2 ? 8 : 6;
        for (var i = 0; i < n; i++) { var a = i / n * TAU; gem(o, cos(a) * R[0], sin(a) * R[0], R[1], R[1] * .7, R[1] * 1.3, i % 2 ? P.b : P.k, [1, 1, R[3]]); }
      });
      for (var i = 0; i < 9; i++) gem(o, 0, 0, 0, .06 + rnd(i) * .07, .1 + rnd(i + 4) * .1, [84, 72, 150], [.08, .5, 4 + i], rnd(i + 2), 5);
    },
    pose: function (ph, ev) { return [s(ph, 1) * .5, s(ph, 1, .25) * .2, 0, 0, s(ph, 2) * .025, 1 + ev * .1]; },
    anim: "if(id<3.5){float a=TAU*uPh*(id<1.5?1.:(id<2.5?-1.:2.));p.xy=rot(a)*p.xy;n.xy=rot(a)*n.xy;if(id>1.5){float b=sin(TAU*uPh+id)*(id<2.5?.7:-.9);if(id<2.5){p.xz=rot(b)*p.xz;n.xz=rot(b)*n.xz;}else{p.yz=rot(b)*p.yz;n.yz=rot(b)*n.yz;}}}else{float i=id-4.;float a=TAU*(uPh+i/9.);float sp=TAU*uPh*(1.+mod(i,3.))+i;p.xy=rot(sp)*p.xy;p.xz=rot(sp)*p.xz;float R=1.3-uEv*.55+.08*sin(i*4.);p+=vec3(cos(a)*R,sin(a)*R*.85+.08*sin(TAU*uPh*2.+i),sin(a*2.+i)*.45);}",
    tex: "if(id<2.5){float an=atan(lp.y,lp.x);float g=floor(an*7.639);float rune=step(.55,h21(vec2(mod(g,8.),floor(length(lp.xy)*38.))))*step(.2,fract(an*7.639))*step(.08,abs(lp.z));float wave=.5+.5*sin(an*6.-TAU*uPh*3.);c+=uB*rune*wave*.9;}",
    bg: "float r=length(p),a=atan(p.y,p.x);float R=.62*uS;float x=r/max(R,.001);float sw=a+2.6*log(x+.08)+TAU*uPh;vec2 q=vec2(cos(sw),sin(sw));float n=fbm(q*2.2+vec2(x*3.,0.)+L*.4);float disk=smoothstep(1.15,.55,x);float arms=pow(.5+.5*cos(sw*3.),2.);l+=mix(uA,uB,n)*disk*(n*1.1+arms*.5)*smoothstep(.02,.45,x);l*=1.-.7*smoothstep(.3,0.,x);l+=uK*exp(-abs(x-1.05)*14.)*.3;float ray=pow(vn(vec2(cos(a),sin(a))*9.+L*.8),4.);l+=uB*ray*smoothstep(.9,1.3,x)*exp(-(x-1.)*2.)*.7;l+=uK*uEv*exp(-r*(14.-uEv*9.))*.9;l+=uA*.12*fbm(p*3.-L*.3);",
    move: "float k=1.+floor(s.z*2.99),f=fract(s.x+t*k);float a=TAU*s.y+f*3.4;float R=pow(1.-f,1.4)*.85+.03;uv=C0+vec2(cos(a),sin(a))*R*asp;sz=1.6+s.z*s.z*6.*(1.-f*.5);al=sin(3.14159*f)*(.45+.5*s.w);rot=a+1.95;sq=.14;",
    shape: "c=exp(-dot(q,q)*3.)*(.5+.5*q.x);"
  });

  /* 13. STORM DRAGON: naga bersisik meliuk, awan badai, petir & lima cakaran */
  theme("cosmic-storm", {
    a: [88, 92, 220], b: [164, 74, 240], k: [150, 232, 255], base: [8, 8, 36], T: 8, ev: [.5, .88], pp: .6, n: 150,
    build: function (o, P) {
      var path = function (u) { var a = -2.2 + u * TAU * 1.32, r = .78 - u * .24; return [cos(a) * r, -.92 + u * 1.42 + sin(u * 9) * .06, sin(a) * .5]; };
      var rad = function (u) { return .012 + .165 * Math.pow(sin(PI * min(.86, u * .8 + .02)), .8) * min(1, u * 2.4 + .08); };
      tube(o, path, 110, 16, rad, P.a, [.04, .75, 1], function (u) { return u; });
      tube(o, function (u) { var p = path(u); return [p[0] * .93, p[1] - rad(u) * .72, p[2] + rad(u) * .45]; }, 80, 8, function (u) { return rad(u) * .5; }, [190, 170, 240], [.08, .6, 1], function (u) { return u; });
      for (var i = 2; i < 34; i++) { var u = i / 35, p = path(u), r = rad(u); (function (p, r, u) { tube(o, function (v) { return [p[0] * (1 + v * .06), p[1] + r * .8 + v * r * 1.15, p[2] - v * v * r * .7]; }, 4, 4, function (v) { return r * .22 * (1 - v) + .002; }, P.k, [.75, .4, 1], function () { return u; }); })(p, r, u); }
      var T_ = path(0); [-1, 0, 1].forEach(function (d) { tube(o, function (v) { return [T_[0] - v * .25 + d * v * v * .15, T_[1] - v * .12 + d * v * .14, T_[2]]; }, 6, 5, function (v) { return .035 * (1 - v) + .002; }, P.b, [.5, .3, 1], function () { return 0; }); });
      [.42, .72].forEach(function (u) { var p = path(u); [-1, 1].forEach(function (d) { var e = [p[0] + d * .25, p[1] - .26, p[2] + .18]; tube(o, function (v) { return [p[0] + (e[0] - p[0]) * v + d * sin(v * PI) * .08, p[1] + (e[1] - p[1]) * v, p[2] + (e[2] - p[2]) * v]; }, 8, 7, function (v) { return .06 * (1 - v) + .022; }, P.a, [.05, .7, 1], function () { return u; }); for (var c = -1; c <= 1; c++) tube(o, function (v) { return [e[0] + c * v * .08, e[1] - v * .06 - v * v * .06, e[2] + v * .08]; }, 4, 4, function (v) { return .022 * (1 - v) + .002; }, P.k, [.8, .8, 1], function () { return u; }); }); });
      var h = path(1), at = function (x, y, z) { return [h[0] + x, h[1] + y, h[2] + z]; };
      var id = [.05, .8, 2];
      tube(o, function (v) { return at(0, .04 + v * .02, -.08 + v * .46); }, 14, 16, function (v) { return .17 * (1 - v * .55) * (v < .08 ? .7 : 1) * (v > .94 ? .5 : 1); }, P.a, id);
      tube(o, function (v) { return at(0, -.09 - v * .1, -.02 + v * .33); }, 10, 10, function (v) { return .085 * (1 - v * .7); }, P.b, [.08, .6, 3]);
      [-1, 1].forEach(function (d) {
        sphere(o, .05, h[0] + d * .11, h[1] + .14, h[2] + .12, [240, 255, 255], [1, .5, 2], 0, 10);
        tube(o, function (v) { return at(d * (.1 + v * .24), .15 + v * .42 - v * v * .1, -.02 - v * .34); }, 12, 7, function (v) { return .055 * (1 - v) + .004; }, P.k, [.55, .9, 2]);
        tube(o, function (v) { return at(d * (.19 + v * .3), .36 + v * .06, -.16 - v * .16); }, 6, 5, function (v) { return .024 * (1 - v) + .003; }, P.k, [.55, .9, 2]);
        tube(o, function (v) { return at(d * (.08 + v * .55), -.02 - v * v * .35 + sin(v * PI) * .14, .34 - v * .3); }, 20, 5, function (v) { return .016 * (1 - v) + .003; }, P.k, [.9, .2, 4], function (v) { return v; });
        for (var m = 0; m < 4; m++) (function (m) { tube(o, function (v) { return at(d * (.12 + v * (.22 - m * .02)), .08 - m * .06 - v * .08, -.08 - v * (.3 - m * .03)); }, 6, 4, function (v) { return .032 * (1 - v) + .002; }, m % 2 ? P.b : P.k, [.5, .3, 2]); })(m);
        for (var f = 0; f < 3; f++) gem(o, h[0] + d * .055, h[1] - .045, h[2] + .18 + f * .07, .012, .035, [255, 255, 255], [.5, 1, 2], 0, 4);
      });
      gem(o, 0, -.06, .12, .15, .23, P.k, [.7, 1, 5]);
    },
    pose: function (ph, ev) { return [s(ph, 1) * .6, .08 + s(ph, 1, .25) * .12, s(ph, 2) * .04, 0, s(ph, 2, .1) * .045, .96 + ev * .1]; },
    anim: "if(id>.5&&id<1.5){float a=TAU*uPh*3.-w*11.;float k=(1.-w*.9);p.x+=sin(a)*.11*k;p.y+=cos(a)*.06*k;}else if(id>4.5){float a=TAU*uPh*2.;p.z-=.12;p.xz=rot(a)*p.xz;n.xz=rot(a)*n.xz;p.z+=.12;}else if(id>3.5){p.y+=sin(TAU*uPh*4.-w*7.)*.09*w;p.x+=cos(TAU*uPh*3.-w*6.)*.05*w;}else if(id>1.5){p.x+=sin(TAU*uPh*3.-11.)*.012;if(id>2.5)p.y-=uEv*.06*(.6+.4*sin(TAU*uPh*9.));}",
    tex: "if(id>.5&&id<1.5&&m.x<.06){float a=atan(lp.z,lp.x);vec2 sc=vec2(a*21.,lp.y*24.+a*4.);sc.x+=step(1.,mod(sc.y,2.))*.5;vec2 f=fract(sc)-.5;float d=length(f*vec2(1.,1.2));c*=.55+.8*smoothstep(.62,.1,d);c+=uK*smoothstep(.42,.52,d)*.22;c=mix(c,uB,.5+.5*sin(w*14.));c+=uK*pow(max(0.,sin(w*19.-TAU*uPh*5.)),22.)*.75;}",
    bg: "float n=fbm(p*3.5+L*.55),n2=fbm(p*7.-L*.8+n*1.6);float cl=smoothstep(.32,.8,n*.65+n2*.45);float st=floor(uPh*48.);float fl=uEv*step(.62,h21(vec2(st,3.)));l+=mix(uA,uB,n2)*cl*(.1+.24*smoothstep(-.15,.45,abs(p.y))+fl*.7);l+=uK*fl*cl*.2;l+=uB*.2*exp(-length(p)*3.);",
    fg: "float st=floor(uPh*32.),f=fract(uPh*32.);float on=uEv*step(.4,h21(vec2(st,8.)));for(int i=0;i<2;i++){float fi=float(i);float x0=(h21(vec2(st,fi+1.))-.5)*.8;float y=p.y;float x=x0+(vn(vec2(y*13.,st+fi*7.))-.5)*.22+(vn(vec2(y*48.,st*3.+fi))-.5)*.05;float d=abs(p.x-x);l+=(uK*exp(-d*300.)+uB*exp(-d*42.)*.6)*on*(1.-f)*smoothstep(-.3,.0,y+fi*.2);}float pr=clamp((uEp-.45)*3.2,0.,1.);if(pr>0.&&pr<1.){vec2 q=rot(-.75)*p;for(int i=0;i<5;i++){float fi=float(i)-2.;float yy=q.y-fi*.085-.07*q.x*q.x;float seg=smoothstep(-.5+pr*1.2,-.2+pr*1.2,q.x)*smoothstep(pr*2.2-.45,pr*2.2-.55,q.x);l+=(uK*exp(-abs(yy)*280.)+uA*exp(-abs(yy)*55.)*.7)*seg*(1.-pr*pr)*smoothstep(.55,.2,abs(q.x));}}",
    move: "if(s.w<.8){float k=4.+floor(s.z*3.99),f=fract(s.x+t*k);uv=vec2(fract(s.y-f*.22),1.08-f*1.16);sz=2.+s.z*s.z*6.;al=.18+.34*s.z;rot=-1.36;sq=.07;}else{float a=TAU*(s.x+t*2.);uv=C0+vec2(cos(a)*(.2+s.y*.25),sin(a)*.12+(s.z-.5)*.6)*asp;sz=1.+s.z*3.;al=step(.5,fract(t*16.+s.w*31.));rot=0.;sq=1.;}",
    shape: "float d=length(q);c=vS<.5?exp(-d*d*3.):exp(-d*d*7.);"
  });

  /* 14. PRISM BUTTERFLY: kupu-kupu sayap warna-warni mengepak, debu peri, kilat prisma */
  theme("mythic-universe", {
    a: [255, 80, 200], b: [80, 220, 255], k: [255, 246, 190], base: [26, 6, 46], T: 8, ev: [.55, .86], pp: .22, n: 140,
    build: function (o, P) {
      var bez = function (p, t) { var n = p.length, x = p.slice(), i, j; for (j = 1; j < n; j++) for (i = 0; i < n - j; i++) x[i] = [x[i][0] + (x[i + 1][0] - x[i][0]) * t, x[i][1] + (x[i + 1][1] - x[i][1]) * t]; return x[0]; };
      var W = [[[0, .08], [.25, 1.15], [1.6, 1.25], [1.45, .35], [.95, .0], [0, .0]], [[0, -.02], [1.0, .08], [1.35, -.5], [.75, -1.2], [.3, -.95], [0, -.08]]];
      [-1, 1].forEach(function (d) {
        var id = d > 0 ? 1 : 2;
        W.forEach(function (poly, j) {
          var pt = function (u, v) { var e = bez(poly, u), sc = 1 + .035 * sin(u * 38) * (v > .9 ? 1 : 0); return [d * (.04 + e[0] * v * sc), .02 + e[1] * v * sc, -j * .012]; };
          surf(o, pt, 46, 12, j ? P.b : P.a, [.3, .5, id], function (u, v) { return v + j * 2; }, d < 0);
          tube(o, function (u) { return pt(u, 1); }, 56, 4, function () { return .014; }, P.k, [.8, .5, id], function () { return 1 + j * 2; });
        });
        tube(o, function (u) { return [d * (.03 + u * .34), .5 + u * .55 - u * u * .2, .06]; }, 14, 5, function () { return .012; }, P.k, [.8, .5, 0]);
        sphere(o, .042, d * .37, .85, .06, P.k, [1, .5, 0], 0, 10);
        sphere(o, .05, d * .065, .46, .09, [90, 240, 255], [.8, 1, 0], 0, 10);
      });
      lathe(o, [[.001, -.64], [.055, -.5], [.085, -.3], [.05, -.1], [.1, .08], [.105, .22], [.055, .32], [.001, .33]], 18, [78, 40, 130], 0, 0, .03, [.12, .9, 0]);
      sphere(o, .11, 0, .42, .03, [88, 52, 140], [.1, .9, 0]);
    },
    pose: function (ph, ev) { return [s(ph, 1) * .42, .28 + s(ph, 2) * .1, cos(TAU * ph) * .18, s(ph, 1) * .16, s(ph, 2) * .09 + s(ph, 8, .25) * .025, .82 + ev * .1]; },
    anim: "if(id>.5){float d=id<1.5?1.:-1.;float low=step(1.5,w);float f=sin(TAU*uPh*8.-low*.6-fract(w*.5)*.9);float a=.35+f*.72*(1.-uEv*.45);float x=abs(p.x);p.x=d*x*cos(a);p.z+=x*sin(a)+.05*sin(x*4.-TAU*uPh*8.)*x;n.xz=rot(a*d)*n.xz;}",
    tex: "if(id>.5&&m.x<.5){float v=w>1.5?w-2.:w;vec2 q=vec2(abs(lp.x),lp.y);float an=atan(q.y,q.x);float hue=v*2.6+an*1.3+TAU*uPh;vec3 rb=.55+.45*cos(hue+vec3(0.,2.1,4.2));c=mix(rb,c,.18);float vein=pow(abs(sin(an*13.+sin(v*7.))),18.);c*=1.-vein*.55*smoothstep(.1,.5,v);c=mix(c,vec3(.08,.02,.16),smoothstep(.82,.93,v));float spot=smoothstep(.055,.03,length(vec2(fract(an*5.5)-.5,(v-.9)*3.)*.35));c+=uK*spot;c+=uK*smoothstep(.45,.0,v)*.35;}",
    bg: "float n=fbm(p*2.6+L*.5),n2=fbm(p*5.+n*2.2-L*.35);vec3 rb=.5+.5*cos(n2*6.+atan(p.y,p.x)+TAU*uPh+vec3(0.,2.1,4.2));l+=rb*smoothstep(.35,.85,n2)*.34;l+=mix(uA,uB,.5+.5*sin(TAU*uPh))*.22*exp(-length(p)*3.);float r=length(p);for(int i=0;i<3;i++){float fi=float(i);l+=(.5+.5*cos(fi*2.1+vec3(0.,2.1,4.2)))*exp(-abs(r-uEp*.9+fi*.06)*40.)*uEv*.6;}",
    fg: "float st=floor(uPh*40.),f=fract(uPh*40.);float on=uEv*step(.55,h21(vec2(st,2.)));float ang=h21(vec2(st,4.))*TAU;vec2 q=rot(ang)*p;float x=(vn(vec2(q.y*22.,st))-.5)*.12;float d=abs(q.x-x);vec3 rb=.6+.4*cos(st+vec3(0.,2.1,4.2));l+=(rb*exp(-d*60.)+vec3(1.)*exp(-d*350.))*on*(1.-f)*step(.12,q.y)*step(q.y,.55);",
    move: "float k=1.+floor(s.z*1.99),f=fract(s.x+t*k);if(s.w<.55){float a=TAU*(t-f*.16);uv=C0+(vec2(.16*sin(a),.09*sin(a*2.))+vec2((s.y-.5)*(.25+f*.6),-.12-f*.4+(s.z-.5)*.2))*asp;sz=1.+s.y*s.y*3.6;al=(1.-f)*min(1.,f*7.);}else{uv=vec2(s.y+.05*sin(TAU*(t*2.+s.z)),fract(s.x+t)*1.1-.05);sz=.8+s.z*2.5;al=.6*pow(.5+.5*sin(TAU*(t*4.+s.w*9.)),3.);}rot=TAU*s.z;",
    shape: "float d=length(q);c=exp(-d*d*8.)+exp(-abs(q.x*q.y)*40.)*max(0.,1.-d*d)*.8;"
  });

  /* 15. DIVINE SERAPH: pedang suci bersayap tiga pasang, halo, sinar surga, bulu cahaya */
  theme("divine-universe", {
    a: [255, 204, 72], b: [255, 170, 40], k: [255, 252, 232], base: [52, 34, 6], T: 10, ev: [.5, .88], pp: .68, n: 60,
    build: function (o, P) {
      surf(o, function (u, v) { var a = u * TAU, t = v < .86 ? 1 : (1 - v) / .14; return [cos(a) * .11 * max(.02, t), .42 - v * 1.6, sin(a) * .034 * max(.04, t) + .08]; }, 4, 24, P.k, [.22, 1, 4], null, false);
      tube(o, function (u) { return [0, .4 - u * 1.36, .12]; }, 10, 6, function () { return .015; }, P.a, [.9, .5, 4]);
      tube(o, function (u) { var x = (u - .5) * .86; return [x, .44 + x * x * .7, .08]; }, 24, 8, function (u) { return .045 + .02 * abs(u - .5); }, P.a, [.2, 1, 4]);
      lathe(o, [[.05, 0], [.04, .14], [.055, .28]], 14, [150, 100, 40], 0, .46, .08, [.05, .6, 4]);
      gem(o, 0, .82, .08, .085, .12, P.k, [.8, 1, 4], 0, 8); gem(o, 0, .43, .16, .08, .1, [110, 200, 255], [.7, 1, 4], 0, 8);
      [-1, 1].forEach(function (d) {
        [[.34, .9, 1.25, 10, 1], [.1, .12, 1.12, 8, 2], [-.14, -.62, .86, 7, 3]].forEach(function (W) {
          var y0 = W[0], base = W[1], len = W[2], n = W[3], id = W[4] + (d > 0 ? 0 : 4);
          var bone = function (u) { return [d * (.13 + u * len * .5), y0 + sin(base) * u * len * .5 + sin(u * PI) * .13, -.12 - W[4] * .02]; };
          for (var i = 0; i < n; i++) { var f = i / (n - 1), p = bone(f), ang = base - (1 - f) * 1.35 + f * .15; ang = d > 0 ? ang : PI - ang; feather(o, p[0], p[1], p[2] - i * .007, ang, len * (.3 + f * .34), .072, P.k, P.a, [.28, .35, id], f * .6, .3 + f * .7); }
          for (i = 0; i < n - 2; i++) { f = i / (n - 2); p = bone(f); ang = base - 1.3 + f * .5; ang = d > 0 ? ang : PI - ang; feather(o, p[0], p[1], p[2] + .045, ang, len * .2, .062, [255, 255, 250], P.k, [.4, .35, id], f * .6, f * .6 + .2); }
          tube(o, bone, 14, 6, function (u) { return .046 * (1 - u) + .014; }, P.a, [.35, .8, id], function (u) { return u * .6; });
        });
      });
      torus(o, .36, .032, P.a, [.95, 1, 9], 0, 56); torus(o, .46, .008, P.k, [1, .5, 10], 0, 56);
    },
    pose: function (ph, ev) { return [s(ph, 1) * .3, .06, 0, 0, s(ph, 2) * .035 + ev * .04 - .02, .92 + ev * .08]; },
    anim: "if(id>8.5){float a=TAU*uPh;p.xz=rot(a)*p.xz;n.xz=rot(a)*n.xz;float tl=.38+(id>9.5?.18*sin(TAU*uPh):0.);p.yz=rot(tl)*p.yz;n.yz=rot(tl)*n.yz;p.y+=1.04;}else if(id>.5&&id!=4.&&!(id>3.5&&id<4.5)){float d=id>4.5?-1.:1.;float k=id>4.5?id-4.:id;float a=(sin(TAU*uPh*2.-k*.7-w*1.5)*.2+uEv*.22*(2.-k))*(.35+w);float x=abs(p.x)-.13;x=max(x,0.);p.x-=d*x*(1.-cos(a));p.y+=x*sin(a);p.z+=sin(TAU*uPh*2.-k-w*2.)*w*.08;}",
    tex: "if(id>.5&&(id<3.5||id>4.5)&&id<8.5){c*=.92+.12*sin((abs(lp.x)*1.3+lp.y)*46.);c+=uA*pow(max(0.,sin(abs(lp.x)*5.+lp.y*2.-TAU*uPh*2.)),14.)*.35;}else if(id>3.5&&id<4.5){c+=uK*pow(max(0.,sin(lp.y*5.+TAU*uPh*3.)),26.)*.8;}",
    bg: "vec2 q=p-vec2(0.,.62);float a=atan(q.x,-q.y);float ray=vn(vec2(a*11.,0.)+L*.9)*.6+vn(vec2(a*27.,5.)-L*1.4)*.4;l+=uA*pow(ray,2.5)*.6*smoothstep(1.6,.1,length(q));l+=uK*.3*exp(-length(q)*4.);float cl=fbm(vec2(p.x*4.,p.y*8.)+L*.6);l+=mix(uB,uK,cl)*smoothstep(-.12,-.55,p.y+(cl-.5)*.3)*.42;l+=uA*.2*exp(-length(p)*2.8);float w=.03+.2*smoothstep(0.,.35,uEp);l+=mix(uK,uA,clamp(abs(p.x)/w,0.,1.))*exp(-pow(p.x/w,2.)*2.)*uEv*.6;for(int i=0;i<3;i++){float f=fract(uEp*1.5+float(i)/3.);vec2 e=(p-vec2(0.,.35-f*.7))*vec2(1.,4.);l+=uK*exp(-abs(length(e)-.22-f*.2)*55.)*uEv*(1.-f)*.55;}",
    move: "float f=fract(s.x+t);uv=vec2(s.y+.09*sin(TAU*(t*2.+s.w))*(.5+s.z),1.1-f*1.2);if(s.w<.4){sz=3.+s.z*4.5;rot=.7*sin(TAU*(t*2.+s.w)+.6)+(s.z-.5);al=.75;}else{uv.y=f*1.1-.05;sz=.8+s.z*2.4;al=.65*pow(.5+.5*sin(TAU*(t*4.+s.w*9.)),2.);rot=0.;vCol=.9;}",
    shape: "float d=length(q);if(vCol<.8){float x=q.x,y=q.y+x*x*.28;float half_=.28*pow(max(0.,1.-x*x),.7)+.001;float body=(1.-smoothstep(half_*.55,half_,abs(y)))*step(abs(x),.96);c=body*(.6+.4*step(.25,fract(x*7.-abs(y)*9.)))+smoothstep(.04,0.,abs(y))*step(abs(x),.98)*.6;}else c=exp(-d*d*8.);"
  });

  /* ================= GLSL bersama ================= */
  var PREC = "precision mediump float;\n#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#endif\n";
  var LIB = "\n#define TAU 6.2831853\nmat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}float h21(vec2 p){p=fract(p*vec2(.1031,.1137));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}float fbm(vec2 p){return vn(p)*.55+vn(p*2.03+17.)*.3+vn(p*4.01+43.)*.15;}float pn(vec2 p,vec2 r){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 a=mod(i,r),b=mod(i+1.,r);return mix(mix(h21(a),h21(vec2(b.x,a.y)),f.x),mix(h21(vec2(a.x,b.y)),h21(b),f.x),f.y);}\n";
  var UNI = "uniform float uPh,uEv,uEp,uS;uniform vec3 uA,uB,uK,uG;\n";
  var QUAD_VS = "attribute vec2 aQ;varying vec2 vUv;void main(){vUv=aQ*.5+.5;gl_Position=vec4(aQ,0.,1.);}";
  function bgFS(P) {
    return PREC + LIB + UNI + "uniform vec2 uRes,uC;uniform float uAl,uLi;varying vec2 vUv;void main(){vec2 uv=vUv;vec2 p=(uv-uC)*uRes/min(uRes.x,uRes.y);vec2 L=vec2(cos(TAU*uPh),sin(TAU*uPh));vec3 l=vec3(0.);" + P.bg +
      "float vg=1.-smoothstep(.45,1.05,length((uv-.5)*vec2(1.1,1.)));l*=uLi*(.55+.45*vg);vec3 base=mix(uG*.6,uG*1.15,uv.y*.6+vg*.4)*uAl;float aOut=clamp(max(uAl,max(l.r,max(l.g,l.b))),0.,1.);vec3 outc=base+l*(1.-base*.5);gl_FragColor=vec4(min(outc,vec3(aOut)),aOut);}";
  }
  function fgFS(P) { return PREC + LIB + UNI + "uniform vec2 uRes,uC;uniform float uLi;varying vec2 vUv;void main(){vec2 uv=vUv;vec2 p=(uv-uC)*uRes/min(uRes.x,uRes.y);vec3 l=vec3(0.);" + P.fg + "l*=uLi;float aOut=clamp(max(l.r,max(l.g,l.b)),0.,1.);gl_FragColor=vec4(min(l,vec3(1.)),aOut*.75);}"; }
  var COPY_FS = PREC + "uniform sampler2D uT;varying vec2 vUv;void main(){gl_FragColor=texture2D(uT,vUv);}";
  function meshVS(P) {
    return "precision highp float;" + LIB + UNI + "attribute vec3 aP,aN,aC;attribute vec4 aM;uniform mat3 uRot;uniform vec2 uCtr,uPx,uOff;uniform float uSc;varying vec3 vN,vC,vL,vW;varying vec4 vM;void main(){vec3 p=aP,n=aN;float id=aM.z,w=aM.w;vL=aP;" + P.anim +
      "vec3 q=uRot*p*uSc+vec3(uOff,0.);vN=uRot*n;vW=q;vC=aC;vM=aM;float k=4.2/(4.2-q.z);gl_Position=vec4(uCtr+q.xy*k*uPx,-q.z*.22,1.);}";
  }
  function meshFS(P) {
    return PREC + LIB + UNI + "uniform float uAlpha;varying vec3 vN,vC,vL,vW;varying vec4 vM;void main(){vec3 c=vC,lp=vL;vec4 m=vM;float id=floor(m.z+.5),w=m.w;" + P.tex +
      "vec3 n=normalize(vN);if(n.z<0.)n=-n;vec3 V=normalize(vec3(-vW.xy,4.2-vW.z));vec3 L1=normalize(vec3(-.5,.75,.65)),L2=normalize(vec3(.85,-.15,.3));float d1=max(dot(n,L1),0.),d2=max(dot(n,L2),0.);float fr=pow(1.-max(dot(n,V),0.),3.);vec3 r=reflect(-V,n);vec3 env=mix(uG*.6,uA,smoothstep(-.5,.3,r.y));env=mix(env,uK,smoothstep(.45,.95,r.y));env+=uB*pow(max(r.x,0.),3.)+uK*pow(max(0.,sin(r.x*5.+r.y*3.+TAU*uPh)),18.)*.6;float g=m.y;vec3 col=c*(.24+.78*d1+.1*n.y)+c*uB*d2*.55;col+=env*c*g*.42;col+=uK*(pow(max(dot(n,normalize(L1+V)),0.),18.+g*60.)*g*.85);col+=mix(uB,uK,.25)*fr*(.35+g*.35);col+=c*m.x*(.7+.3*uEv);col+=c*uEv*.12;col=col/(1.+col*col*.16)*1.08;float aOut=uAlpha<1.?clamp(uAlpha+fr*.45+m.x*.2,0.,1.):1.;gl_FragColor=vec4(min(col,1.)*aOut,aOut);}";
  }
  function ptVS(P) {
    return "precision highp float;" + LIB + UNI + "attribute vec4 aS;uniform vec2 uC,uAsp;uniform float uUnit,uMax;varying float vA,vR,vSq,vC,vS;void main(){vec4 s=aS;float t=uPh;vec2 C0=uC,asp=uAsp;vec2 uv=vec2(0.);float sz=1.,al=1.,rot_=0.,sq=1.;float vCol=fract(s.x*7.+s.z*3.);" + P.move.replace(/\brot=/g, "rot_=") +
      "gl_Position=vec4(uv*2.-1.,0.,1.);gl_PointSize=min(uMax,sz*uUnit*2.);vA=al;vR=rot_;vSq=sq;vC=vCol;vS=sz;}";
  }
  function ptFS(P) {
    return PREC + LIB + UNI + "uniform float uLi;varying float vA,vR,vSq,vC,vS;void main(){vec2 q=gl_PointCoord*2.-1.;q.y=-q.y;q=rot(-vR)*q;q.y/=vSq;float vCol=vC;float c=0.;" + P.shape +
      "float aOut=clamp(c*vA*uLi,0.,1.);vec3 pc=vCol<.34?uK:(vCol<.67?uA:uB);pc=mix(pc,uK,smoothstep(.7,1.,c)*.5);gl_FragColor=vec4(pc*aOut,aOut*.7);}";
  }

  /* ================= WebGL bersama ================= */
  var glc = document.createElement("canvas"), gl = null, dead = false, progs = {}, meshes = {}, meshOrder = [], quadBuf, seedBuf, fbo, fboTex, fboW = 0, fboH = 0, copyProg, maxPt = 64, NP = 180, lost = false;
  function initGL() {
    if (lost) return;
    var opt = { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: "low-power" };
    try { gl = glc.getContext("webgl", opt) || glc.getContext("experimental-webgl", opt); } catch (e) { gl = null; }
    if (!gl) { dead = true; return; }
    progs = {}; meshes = {}; meshOrder = []; fbo = null; fboW = fboH = 0;
    quadBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var sd = new Float32Array(NP * 4); for (var i = 0; i < NP * 4; i++) sd[i] = rnd(i * 1.37 + 5);
    seedBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, seedBuf); gl.bufferData(gl.ARRAY_BUFFER, sd, gl.STATIC_DRAW);
    maxPt = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1];
    copyProg = program(QUAD_VS, COPY_FS, ["aQ"]);
  }
  glc.addEventListener("webglcontextlost", function (e) { e.preventDefault(); lost = true; gl = null; });
  glc.addEventListener("webglcontextrestored", function () { lost = false; initGL(); kick(); });
  function program(vs, fs, attrs) {
    function sh(type, src) { var s_ = gl.createShader(type); gl.shaderSource(s_, src); gl.compileShader(s_); if (!gl.getShaderParameter(s_, gl.COMPILE_STATUS)) { if (!gl.isContextLost()) console.warn("RXFX shader:", gl.getShaderInfoLog(s_)); return null; } return s_; }
    var v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs); if (!v || !f) return null;
    var p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f);
    attrs.forEach(function (a, i) { gl.bindAttribLocation(p, i, a); }); gl.linkProgram(p); gl.deleteShader(v); gl.deleteShader(f);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.warn("RXFX link:", gl.getProgramInfoLog(p)); return null; }
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var nm = gl.getActiveUniform(p, i).name; u[nm] = gl.getUniformLocation(p, nm); }
    return { p: p, u: u };
  }
  function themeProgs(P) {
    var q = progs[P.key];
    if (!q) q = progs[P.key] = { bg: program(QUAD_VS, bgFS(P), ["aQ"]), mesh: program(meshVS(P), meshFS(P), ["aP", "aN", "aC", "aM"]), pt: program(ptVS(P), ptFS(P), ["aS"]), fg: P.fg ? program(QUAD_VS, fgFS(P), ["aQ"]) : null };
    return q;
  }
  function themeMesh(P) {
    var m = meshes[P.key];
    if (m) return m;
    var o = new Mesh(); P.build(o, P);
    var buf = function (a) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW); return { b: b, n: a.length / 13 }; };
    m = meshes[P.key] = { s: buf(o.s), t: o.t.length ? buf(o.t) : null };
    meshOrder.push(P.key);
    if (meshOrder.length > 4) { var k = meshOrder.shift(), d = meshes[k]; delete meshes[k]; gl.deleteBuffer(d.s.b); if (d.t) gl.deleteBuffer(d.t.b); }
    return m;
  }
  function attribs(n) { for (var i = 0; i < 4; i++) { if (i < n) gl.enableVertexAttribArray(i); else gl.disableVertexAttribArray(i); } }
  function common(pr, P, f) {
    var u = pr.u, c = function (n, v) { if (u[n]) gl.uniform3f(u[n], v[0] / 255, v[1] / 255, v[2] / 255); };
    gl.useProgram(pr.p); c("uA", P.a); c("uB", P.b); c("uK", P.k); c("uG", P.base);
    if (u.uPh) gl.uniform1f(u.uPh, f.ph); if (u.uEv) gl.uniform1f(u.uEv, f.ev); if (u.uEp) gl.uniform1f(u.uEp, f.ep); if (u.uS) gl.uniform1f(u.uS, f.us);
    return u;
  }
  function quadDraw() { gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); attribs(1); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function rotation(y, p, r) {
    var cy = cos(y), sy = sin(y), cp = cos(p), sp = sin(p), cr = cos(r), sr = sin(r);
    /* roll * pitch * yaw, column-major */
    return [cr * cy - sr * sp * sy, sr * cy + cr * sp * sy, -cp * sy, -sr * cp, cr * cp, sp, cr * sy + sr * sp * cy, sr * sy - cr * sp * cy, cp * cy];
  }

  /* susunan adegan: profil dan Preview memakai komposisi yang SAMA; hanya thumbnail Toko yang lebih pekat */
  function layout(W, H, view) {
    var mini = H < 220;
    return { cx: W * .5, cy: H * (mini ? .47 : view === "still" ? .41 : .45), S: min(W * .34, H * (mini ? .33 : .25)), al: view === "still" ? .95 : .55, li: 1, n: mini ? .4 : 1 };
  }

  /* gambar satu bingkai fase ph ke kanvas 2D. W,H = ukuran CSS; k = rasio piksel */
  function draw(P, ctx, W, H, k, ph, view, quality) {
    if (!gl && !dead) initGL();
    var w = max(1, W * k | 0), h = max(1, H * k | 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h);
    if (!gl) return fallback(P, ctx, w, h, view);
    var pr = themeProgs(P); if (!pr.bg || !pr.mesh || !pr.pt) return fallback(P, ctx, w, h, view);
    var mh = themeMesh(P);
    if (glc.width < w || glc.height < h) { glc.width = max(glc.width, w); glc.height = max(glc.height, h); }
    var L = layout(W, H, view);
    ph = ph - Math.floor(ph);
    var ep = clamp((ph - P.ev[0]) / (P.ev[1] - P.ev[0])), ev = ep > 0 && ep < 1 ? min(1, sin(PI * ep) * 1.25) : 0; ev = ev * ev * (3 - 2 * ev);
    var f = { ph: ph, ev: ev, ep: ep, us: L.S / min(W, H) };
    var cu = L.cx / W, cv_ = 1 - L.cy / H, u;

    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    /* 1) latar digambar pada resolusi lebih kecil lalu diperbesar (hemat GPU) */
    var bw = max(1, w * (quality.bg) | 0), bh = max(1, h * quality.bg | 0);
    if (!fbo) { fbo = gl.createFramebuffer(); fboTex = gl.createTexture(); }
    if (bw !== fboW || bh !== fboH) {
      gl.bindTexture(gl.TEXTURE_2D, fboTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, bw, bh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (a) { gl.texParameteri(gl.TEXTURE_2D, a[0], a[1]); });
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fboTex, 0); fboW = bw; fboH = bh;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, bw, bh);
    u = common(pr.bg, P, f); gl.uniform2f(u.uRes, W, H); gl.uniform2f(u.uC, cu, cv_); if (u.uAl) gl.uniform1f(u.uAl, L.al); if (u.uLi) gl.uniform1f(u.uLi, L.li); quadDraw();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(copyProg.p); gl.bindTexture(gl.TEXTURE_2D, fboTex); quadDraw();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    /* 2) partikel belakang  3) objek 3D  4) partikel depan */
    var n = min(NP, Math.round(P.n * L.n * quality.pn)), back = n * .5 | 0;
    function points(from, count) {
      var u2 = common(pr.pt, P, f); gl.uniform2f(u2.uC, cu, cv_); if (u2.uAsp) gl.uniform2f(u2.uAsp, min(W, H) / W, min(W, H) / H);
      gl.uniform1f(u2.uUnit, min(W, H, 520) * k / 100); gl.uniform1f(u2.uMax, maxPt); if (u2.uLi) gl.uniform1f(u2.uLi, 1);
      gl.bindBuffer(gl.ARRAY_BUFFER, seedBuf); attribs(1); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.POINTS, from, count);
    }
    points(0, back);
    var po = P.pose(ph, ev, ep);
    u = common(pr.mesh, P, f);
    gl.uniformMatrix3fv(u.uRot, false, rotation(po[0], po[1], po[2]));
    gl.uniform2f(u.uCtr, cu * 2 - 1, cv_ * 2 - 1); gl.uniform2f(u.uPx, L.S * 2 / W, L.S * 2 / H); gl.uniform2f(u.uOff, po[3], po[4]); gl.uniform1f(u.uSc, po[5]);
    function mesh(b, alpha) {
      gl.uniform1f(u.uAlpha, alpha); gl.bindBuffer(gl.ARRAY_BUFFER, b.b); attribs(4);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 52, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 52, 12); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 52, 24); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 52, 36);
      gl.drawArrays(gl.TRIANGLES, 0, b.n);
    }
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); mesh(mh.s, 1);
    if (mh.t) { gl.depthMask(false); mesh(mh.t, .38); gl.depthMask(true); }
    gl.disable(gl.DEPTH_TEST);
    points(back, n - back);
    if (pr.fg && ev > 0) { u = common(pr.fg, P, f); gl.uniform2f(u.uRes, W, H); gl.uniform2f(u.uC, cu, cv_); if (u.uLi) gl.uniform1f(u.uLi, L.li); quadDraw(); }
    gl.disable(gl.SCISSOR_TEST);
    ctx.drawImage(glc, 0, glc.height - h, w, h, 0, 0, w, h);
  }
  /* cadangan bila perangkat tidak mendukung WebGL: gradasi + cahaya statis sesuai warna tema */
  function fallback(P, ctx, w, h, view) {
    var rgba = function (c, a) { return "rgba(" + c.join() + "," + a + ")"; };
    var gr = ctx.createRadialGradient(w / 2, h * .42, 0, w / 2, h * .42, max(w, h) * .7);
    var a = view === "still" ? .95 : .55;
    gr.addColorStop(0, rgba(P.a, a)); gr.addColorStop(.35, rgba(P.b, a * .5)); gr.addColorStop(1, rgba(P.base, a));
    ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
  }

  /* ================= kualitas perangkat ================= */
  var nav = navigator, conn = nav.connection || {};
  var LOW = !!(conn.saveData || (nav.deviceMemory && nav.deviceMemory <= 3) || (nav.hardwareConcurrency && nav.hardwareConcurrency <= 4));
  /* dpr: batas rasio piksel | px: batas total piksel | fps | bg: skala latar | pn: pengali partikel */
  var QUAL = {
    hd:    { dpr: 2.5, px: 1.3e6, fps: 60, bg: .55, pn: 1 },
    std:   { dpr: 1.75, px: 7e5, fps: 60, bg: .5, pn: .85 },
    live:  { dpr: 1.75, px: 6e5, fps: 30, bg: .5, pn: 1 },
    lite:  { dpr: 1.25, px: 3e5, fps: 30, bg: .42, pn: .8 },
    still: { dpr: 2, px: 4e5, fps: 0, bg: .75, pn: 1 }
  };
  /* efek sekali-main (profil): dibuat ringan - 30 fps, resolusi rendah; perangkat lemah lebih rendah lagi */
  QUAL.once = { dpr: 1.5, px: 4.5e5, fps: 30, bg: .45, pn: .75 };
  QUAL.onceLow = { dpr: 1.1, px: 2.5e5, fps: 24, bg: .38, pn: .55 };
  /* gaya masuk/keluar per tema + durasi (detik). Gerak di dalamnya tetap milik tema masing-masing */
  var ENTER = {
    "profile-glow": ["wipeL", 4.2], "star-particles": ["zoom", 4.6], "snowfall": ["drop", 5], "fire-particles": ["rise", 4.4],
    "floating-hearts": ["pop", 4.6], "galaxy-background": ["spin", 5], "neon-background": ["wipeR", 4.2], "matrix-background": ["wipeD", 4.4],
    "aurora-background": ["slow", 5], "cyber-background": ["glitch", 4.2], "royal-background": ["circle", 4.8], "space-portal": ["portal", 4.6],
    "cosmic-storm": ["flash", 4.4], "mythic-universe": ["zoomOut", 4.8], "divine-universe": ["circleTop", 5]
  };
  Object.keys(THEME).forEach(function (k) { var e = ENTER[k] || ["fade", 4.4]; THEME[k].enter = e[0]; THEME[k].D = e[1]; });
  var NAMES = { "profile-glow": "Neon Ronin", "star-particles": "Astral Star", "snowfall": "Frost Crystal", "fire-particles": "Phoenix Flame", "floating-hearts": "Sakura Heart", "galaxy-background": "Orbit Galaxy", "neon-background": "Neon Tesseract", "matrix-background": "Matrix Sentinel", "aurora-background": "Aurora Spirit", "cyber-background": "Cyber Drone", "royal-background": "Royal Crown", "space-portal": "Void Portal", "cosmic-storm": "Storm Dragon", "mythic-universe": "Prism Butterfly", "divine-universe": "Divine Seraph" };
  var sm = function (a, b, x) { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  /* selubung masuk/keluar lewat CSS pada kanvas (dikomposit GPU, hampir tanpa biaya) */
  function envelope(it) {
    var u = it.t / it.D, a = sm(0, .16, u), e = sm(.84, 1, u), o = a * (1 - e), st = it.cv.style, tf = "", cp = "", r;
    switch (it.P.enter) {
      case "wipeL": cp = "inset(0 " + ((1 - a) * 100).toFixed(1) + "% 0 " + (e * 100).toFixed(1) + "%)"; o = 1; tf = "translateX(" + ((1 - a) * -4).toFixed(2) + "%)"; break;
      case "wipeR": cp = "inset(0 " + (e * 100).toFixed(1) + "% 0 " + ((1 - a) * 100).toFixed(1) + "%)"; o = 1; tf = "translateX(" + ((1 - a) * 4).toFixed(2) + "%)"; break;
      case "wipeD": cp = "inset(" + (e * 100).toFixed(1) + "% 0 " + ((1 - a) * 100).toFixed(1) + "% 0)"; o = 1; break;
      case "drop": tf = "translateY(" + ((1 - a) * -9 - e * 3).toFixed(2) + "%)"; break;
      case "rise": tf = "translateY(" + ((1 - a) * 9 - e * 7).toFixed(2) + "%)"; break;
      case "zoom": tf = "scale(" + (.68 + .32 * a + .14 * e).toFixed(3) + ")"; break;
      case "zoomOut": tf = "scale(" + (1.3 - .3 * a - .1 * e).toFixed(3) + ")"; break;
      case "pop": tf = "scale(" + (.8 + .2 * a + .07 * sin(PI * a) - .06 * e).toFixed(3) + ") translateY(" + (-e * 7).toFixed(2) + "%)"; break;
      case "spin": tf = "rotate(" + ((1 - a) * -7 + e * 5).toFixed(2) + "deg) scale(" + (1.1 - .1 * a).toFixed(3) + ")"; break;
      case "slow": o = sm(0, .3, u) * (1 - sm(.7, 1, u)); tf = "translateY(" + ((1 - a) * 3).toFixed(2) + "%)"; break;
      case "circle": r = a * 78; cp = "circle(" + r.toFixed(1) + "% at 50% 45%)"; break;
      case "circleTop": r = a * 110; cp = "circle(" + r.toFixed(1) + "% at 50% 0%)"; break;
      case "portal": r = a * 78; cp = "circle(" + r.toFixed(1) + "% at 50% 45%)"; tf = "scale(" + (.45 + .55 * a - .35 * e).toFixed(3) + ")"; break;
      case "glitch":
        if (u < .15 || u > .87) { o *= Math.random() > .35 ? 1 : .15; tf = "translateX(" + ((Math.random() - .5) * 7).toFixed(2) + "%)"; }
        break;
      case "flash":
        if (u < .16) o *= .45 + .55 * (sin(u * 150) > 0 ? 1 : 0);
        if (u > .5 && u < .85) tf = "translate(" + ((Math.random() - .5) * 1.6).toFixed(2) + "%," + ((Math.random() - .5) * 1.6).toFixed(2) + "%)";
        break;
    }
    st.opacity = o.toFixed(3); st.transform = tf; st.clipPath = cp; st.webkitClipPath = cp;
  }
  function clearEnvelope(it) { var st = it.cv.style; st.opacity = st.transform = st.clipPath = st.webkitClipPath = ""; }
  var reduced = window.matchMedia ? window.matchMedia("(prefers-reduced-motion:reduce)") : { matches: false };

  /* ================= daur hidup: satu loop rAF; berhenti total bila tidak ada yang terlihat ================= */
  var items = [], raf = 0;
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var it = e.target._rxfx; if (!it) return;
      it.on = e.isIntersecting; it.ts = 0;
      /* profil yang keluar layar lalu terlihat lagi: main sekali lagi (jeda minimal 8 detik) */
      if (it.once && it.mode === "live") {
        if (!e.isIntersecting) it.hid = true;
        else if (it.hid && it.fin && Date.now() - it.finAt > 8000) replay(it);
      }
    }); kick();
  }) : null;

  function size(it) {
    var w = it.el.clientWidth, h = it.el.clientHeight; if (!w || !h) return false;
    if (w !== it.w || h !== it.h || it.kd) {
      var k = max(.5, min(window.devicePixelRatio || 1, it.Q.dpr, Math.sqrt(it.Q.px / (w * h))) * it.kq);
      it.cv.width = max(1, w * k | 0); it.cv.height = max(1, h * k | 0); it.w = w; it.h = h; it.k = k; it.kd = false;
    }
    return true;
  }
  function visible(el) { return !el.checkVisibility || el.checkVisibility({ opacityProperty: true, visibilityProperty: true }); }
  function setState(it, st) { it.st = st; if (it.onst) it.onst(st); }
  function view(it) { return it.mode === "play" ? "play" : "live"; }
  function paint(it) { draw(it.P, it.g, it.w, it.h, it.k, it.once ? it.t / it.D : it.t / it.P.T, view(it), it.Q); if (it.once) envelope(it); }
  /* selesai: kosongkan kanvas, hentikan loop, lepaskan memori WebGL bersama bila tak ada yang berjalan */
  function finish(it) {
    it.g.clearRect(0, 0, it.cv.width, it.cv.height); clearEnvelope(it);
    it.cv.width = it.cv.height = 0; it.w = it.h = 0; it.fin = true; it.finAt = Date.now(); it.cv.style.visibility = "hidden";
    setState(it, "off");
    if (!items.some(function (x) { return x.st === "run" && !x.still; })) {
      try {
        glc.width = glc.height = 1;
        if (gl && fboTex) { gl.bindTexture(gl.TEXTURE_2D, fboTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); fboW = fboH = 1; }
      } catch (e) { /* abaikan */ }
    }
  }
  function tick(now) {
    raf = 0; var active = 0, i, it;
    var previewing = items.some(function (x) { return x.mode === "play"; });
    for (i = items.length - 1; i >= 0; i--) {
      it = items[i];
      if (!it.el.isConnected) { unmount(it); continue; }
      if (it.st !== "run" || !it.on || (previewing && it.mode !== "play") || !size(it)) { it.ts = 0; continue; }
      active++;
      var iv = 1000 / it.Q.fps;
      if (it.ts && now - it.ts < iv - 4) continue;
      if (!visible(it.el)) continue;
      var dtm = it.ts ? now - it.ts : iv; it.ts = now;
      if (it.once) { it.t += min(.1, dtm / 1000); if (it.t >= it.D) { finish(it); continue; } } else it.t = (it.t + min(.1, dtm / 1000)) % it.P.T;
      var t0 = performance.now(); paint(it); var cost = performance.now() - t0;
      /* kualitas adaptif: bila perangkat kewalahan, turunkan resolusi sedikit demi sedikit */
      it.fa = it.fa ? it.fa * .92 + min(dtm, 120) * .08 : iv; it.n++;
      if (it.n > 45 && it.kq > .55 && (it.fa > iv * 1.45 || cost > iv * .7)) { it.kq = max(.55, it.kq * .84); it.kd = true; it.n = 0; it.fa = 0; }
    }
    if (active) kick();
  }
  function replay(it) {
    it.t = 0; it.ts = 0; it.fin = false; it.hid = false; it.w = it.h = 0; it.cv.style.visibility = ""; setState(it, "run"); kick();
  }
  function kick() { if (!raf && items.length && !document.hidden) raf = requestAnimationFrame(tick); }
  function unmount(it) {
    var i = items.indexOf(it); if (i >= 0) items.splice(i, 1);
    if (io) io.unobserve(it.el);
    it.st = "off"; it.cv.width = it.cv.height = 0; it.el._rxfx = null; kick();
  }

  /* ================= thumbnail statis (Toko): satu bingkai -> gambar, disimpan ================= */
  var stillCache = {}, stillOrder = [], stillQ = [], stillBusy = false, work = null;
  var ric = window.requestIdleCallback ? function (f) { window.requestIdleCallback(f, { timeout: 400 }); } : function (f) { setTimeout(f, 30); };
  var ioStill = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { ioStill.unobserve(e.target); stillQ.push(e.target); } }); pump();
  }, { rootMargin: "200px" }) : null;
  function setImg(el, url) {
    var old = el.querySelector("img,canvas"); if (old) old.remove();
    var im = new Image(); im.alt = ""; im.decoding = "async"; im.draggable = false;
    im.onload = function () { im.classList.add("on"); };
    im.src = url; el.appendChild(im);
  }
  function pump() { if (stillBusy || !stillQ.length) return; stillBusy = true; ric(function () { var el = stillQ.shift(); try { if (el && el.isConnected) makeStill(el); } catch (e) { console.warn("RXFX still:", e); } stillBusy = false; pump(); }); }
  function makeStill(el) {
    var key = el.getAttribute("data-fx"), P = THEME[key], w = el.clientWidth, h = el.clientHeight;
    if (!P) return;
    if (!w || !h) { if ((el._tries = (el._tries || 0) + 1) < 6) setTimeout(function () { stillQ.push(el); pump(); }, 400); return; }
    var k = min(window.devicePixelRatio || 1, QUAL.still.dpr, Math.sqrt(QUAL.still.px / (w * h))), ck = key + ":" + w + "x" + h + "@" + k;
    if (stillCache[ck]) { setImg(el, stillCache[ck]); return; }
    var cv = work || (work = document.createElement("canvas")); cv.width = max(1, w * k | 0); cv.height = max(1, h * k | 0);
    var g = cv.getContext("2d"); if (!g) return;
    draw(P, g, w, h, k, P.pp, "still", QUAL.still);
    var url = cv.toDataURL("image/webp", .9);
    if (lost) { setImg(el, url); return; }
    stillCache[ck] = url; stillOrder.push(ck);
    if (stillOrder.length > 48) delete stillCache[stillOrder.shift()];
    setImg(el, url);
  }
  function mountStill(el) {
    el._rxfx = { still: true }; el.classList.add("rxfx-still");
    if (ioStill) ioStill.observe(el); else { stillQ.push(el); pump(); }
  }

  /* ================= pasang ke elemen ================= */
  function mount(el) {
    var key = el.getAttribute("data-fx");
    if (el._rxfx || !THEME.hasOwnProperty(key)) return;
    var mode = el.getAttribute("data-mode") || "live";
    if (mode === "still") return mountStill(el);
    if (mode === "live" && reduced.matches) { el._rxfx = { still: true }; return; } /* hemat gerak: tanpa efek */
    var cv = el.querySelector("canvas") || el.appendChild(document.createElement("canvas")), g = cv.getContext("2d");
    if (!g) return;
    var Q = QUAL[mode === "play" ? (LOW ? "std" : "hd") : (LOW ? "onceLow" : "once")];
    var it = el._rxfx = { el: el, cv: cv, g: g, key: key, P: THEME[key], Q: Q, mode: mode, t: 0, ts: 0, w: 0, h: 0, k: 1, on: !io, st: "run", kq: 1, kd: false, fa: 0, n: 0, once: true, D: THEME[key].D, fin: false, hid: false, finAt: 0 };
    items.push(it); if (io) io.observe(el);
    kick();
  }
  function scan(n) {
    if (n.nodeType !== 1) return;
    if (n.matches(".rxfx[data-fx]")) mount(n);
    var l = n.querySelectorAll(".rxfx[data-fx]"); for (var i = 0; i < l.length; i++) mount(l[i]);
  }
  function start() {
    new MutationObserver(function (ms) {
      var removed = false;
      for (var i = 0; i < ms.length; i++) { for (var j = 0; j < ms[i].addedNodes.length; j++) scan(ms[i].addedNodes[j]); if (ms[i].removedNodes.length) removed = true; }
      if (removed && items.length) { items.slice().forEach(function (it) { if (!it.el.isConnected) unmount(it); }); }
      if (items.length) kick();
    }).observe(document.documentElement, { childList: true, subtree: true });
    scan(document.documentElement);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  document.addEventListener("visibilitychange", function () { items.forEach(function (i) { i.ts = 0; }); kick(); });
  window.addEventListener("resize", function () { items.forEach(function (i) { i.kd = true; }); kick(); });
  /* halaman yang tadinya disembunyikan tampil lagi: bangunkan loop setelah sentuhan / navigasi */
  ["click", "hashchange", "scroll"].forEach(function (e) { window.addEventListener(e, function () { if (!raf && items.length) kick(); }, { passive: true, capture: true }); });

  /* kendali: hentikan / putar / ulang (dipakai tombol Preview) */
  function ctl(el) {
    var it = el && el._rxfx; if (!it || it.still) return null;
    return {
      stop: function () { if (it.w) it.g.clearRect(0, 0, it.cv.width, it.cv.height); clearEnvelope(it); setState(it, "off"); },
      play: function () { it.t = 0; it.ts = 0; it.fin = false; it.w = it.h = 0; it.cv.style.visibility = ""; setState(it, "run"); kick(); },
      state: function () { return it.st; }
    };
  }

  /* ================= Preview sebelum membeli ================= */
  function preview(key, info) {
    if (!THEME.hasOwnProperty(key)) return;
    info = info || {};
    var P = THEME[key], rgb = function (c, a) { return "rgba(" + c.join() + "," + (a == null ? 1 : a) + ")"; };
    var back = document.createElement("div"); back.className = "rxpv"; back.setAttribute("role", "dialog"); back.setAttribute("aria-modal", "true"); back.setAttribute("aria-label", "Preview efek profil");
    back.innerHTML = '<div class="rxpv-card"><div class="rxpv-cover"></div><div class="rxpv-body"><div class="rxpv-av"></div><h3></h3><p></p><div class="rxpv-line"></div><div class="rxpv-line s"></div></div><span class="rxfx" data-fx="' + key + '" data-mode="play" aria-hidden="true"></span><div class="rxpv-acts"><button type="button" data-a="toggle">Hentikan</button><button type="button" data-a="replay">Ulangi</button><button type="button" data-a="close">Tutup</button></div></div>';
    back.querySelector(".rxpv-av").innerHTML = info.avatar || "";
    back.querySelector("h3").textContent = info.name || "Kamu";
    back.querySelector("p").textContent = "Preview: " + (info.item || "Efek Profil");
    back.querySelector(".rxpv-cover").style.background = "linear-gradient(135deg," + rgb(P.base) + "," + rgb(P.a, .7) + ")";
    var fxEl = back.querySelector(".rxfx"), tg = back.querySelector('[data-a="toggle"]'), c_;
    var close = function () { var it = fxEl._rxfx; if (it && !it.still) unmount(it); back.remove(); document.removeEventListener("keydown", esc); kick(); };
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
    if (c_) fxEl._rxfx.onst = label;
    back.querySelector('[data-a="close"]').focus();
  }

  window.RXFX3D = {
    has: function (k) { return THEME.hasOwnProperty(k); },
    /* daftar efek gratis untuk Edit Profil: [{key, name}] */
    list: function () { return Object.keys(THEME).map(function (k) { return { key: k, name: NAMES[k] || k }; }); },
    preview: preview, control: ctl,
    _render: function (el, t, poster) { var it = el._rxfx; if (it && !it.still && size(it)) { it.t = poster ? it.P.pp * it.P.T : t; paint(it); } },
    _poster: function (cv, key, w, h, k) { cv.width = w * k | 0; cv.height = h * k | 0; draw(THEME[key], cv.getContext("2d"), w, h, k, THEME[key].pp, "still", QUAL.still); },
    _frame: function (cv, key, w, h, k, ph, v) { cv.width = w * k | 0; cv.height = h * k | 0; draw(THEME[key], cv.getContext("2d"), w, h, k, ph, v || "play", QUAL.hd); },
    _dur: function (k) { return THEME[k].T; }
  };
})();
