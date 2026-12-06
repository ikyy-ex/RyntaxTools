/* =====================================================================
   RYNTAX NAV FX — js/rx-navfx.js
   Animasi navigasi seperti video referensi: cincin cahaya di menu aktif
   meregang jadi batang cahaya saat pindah menu (satu pegas per ujung,
   kepala cepat + ekor lembut), mendarat kembali jadi cincin berwarna
   sesuai menu. Cahaya juga bisa diseret di sepanjang bar.
   Hanya MEMBACA kelas aktif (.active / .on) lalu menggambar cincin sendiri.
   Logika navigasi, auth, API, dan data tidak diubah.
   ===================================================================== */
(function () {
  'use strict';
  if (window.__rxNavFx) return; window.__rxNavFx = true;

  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* warna cincin per menu: [Dark, Light] */
  var ACC = [['#6ee7ff', '#0891b2'], ['#7c8cff', '#4f46e5'], ['#a78bfa', '#7c3aed'],
             ['#f472b6', '#db2777'], ['#fbbf24', '#d97706'], ['#5eead4', '#0d9488']];
  var DEFS = [
    { sel: '.rx-bnav', item: 'a', on: 'active', mode: 'icon' },   /* HP / tablet: ring di ikon */
    { sel: '.rx-nav-d', item: 'button', on: 'on', mode: 'full' }  /* desktop: ring di seluruh tombol */
  ];

  function bind(c, def) {
    if (c.__nx) return;
    var ring = document.createElement('span');
    ring.className = 'nx-ring nx-hide'; ring.setAttribute('aria-hidden', 'true');
    c.appendChild(ring); c.classList.add('nx-on');
    var st = { c: c, def: def, ring: ring, L: 0, R: 0, vL: 0, vR: 0, tL: 0, tR: 0, T: 0, H: 0,
               dir: 1, trip: 1, raf: 0, last: 0, placed: false, drag: null, items: [] };
    c.__nx = st;

    function items() {
      st.items = Array.prototype.filter.call(c.querySelectorAll(def.item), function (el) { return el !== ring; });
      st.items.forEach(function (it, i) {
        var a = ACC[i % ACC.length];
        it.style.setProperty('--nx-d', a[0]); it.style.setProperty('--nx-l', a[1]);
      });
    }
    function activeItem() {
      for (var i = 0; i < st.items.length; i++) if (st.items[i].classList.contains(def.on)) return st.items[i];
      return null;
    }
    function rectFor(it) {
      var cr = c.getBoundingClientRect(), ir = it.getBoundingClientRect();
      if (!ir.width || !cr.width) return null;
      var ox = cr.left + c.clientLeft, oy = cr.top + c.clientTop, L, R, T, H;
      if (def.mode === 'icon') {
        var ic = it.querySelector('i,svg'), r = ic ? ic.getBoundingClientRect() : null, cx, cy, w, h;
        if (r && r.width > 4) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; w = Math.max(r.width, 20); h = Math.max(r.height, 20); }
        else { cx = ir.left + ir.width / 2; cy = ir.top + ir.height * 0.36; w = 22; h = 22; }
        L = cx - w / 2 - 17 - ox; R = cx + w / 2 + 17 - ox; T = cy - h / 2 - 7 - oy; H = h + 14;
      } else { L = ir.left - ox; R = ir.right - ox; T = ir.top - oy; H = ir.height; }
      return { L: L, R: R, T: T, H: H };
    }
    function paint() {
      var w = Math.max(st.R - st.L, 20);
      ring.style.transform = 'translate3d(' + st.L.toFixed(2) + 'px,' + st.T.toFixed(2) + 'px,0)';
      ring.style.width = w.toFixed(2) + 'px'; ring.style.height = st.H.toFixed(2) + 'px';
      var sp = Math.min(1, (Math.abs(st.vL) + Math.abs(st.vR)) / 1800);
      ring.style.setProperty('--nx-sp', sp.toFixed(3));
    }
    function snap(tr) {
      st.L = st.tL = tr.L; st.R = st.tR = tr.R; st.T = tr.T; st.H = tr.H; st.vL = st.vR = 0; paint();
    }
    /* Pegas: kepala kaku (k=235) mendahului, ekor lembut lalu mengeras saat kepala mendarat */
    function frame(t) {
      var dt = Math.min(0.034, (t - st.last) / 1000 || 0.016); st.last = t;
      var n = Math.max(1, Math.ceil(dt / 0.0085)), h = dt / n;
      for (var s = 0; s < n; s++) {
        var headR = st.dir > 0;
        var hx = headR ? st.R : st.L, ht = headR ? st.tR : st.tL;
        var home = 1 - Math.min(1, Math.abs(ht - hx) / Math.max(st.trip, 1));
        var kT = 62 + 155 * home, cT = 18 + 8 * home, kH = 235, cH = 22;
        var kL = headR ? kT : kH, cL = headR ? cT : cH, kR = headR ? kH : kT, cR = headR ? cH : cT;
        st.vL += (-kL * (st.L - st.tL) - cL * st.vL) * h; st.L += st.vL * h;
        st.vR += (-kR * (st.R - st.tR) - cR * st.vR) * h; st.R += st.vR * h;
      }
      if (st.R - st.L < 20) { var m = (st.L + st.R) / 2; st.L = m - 10; st.R = m + 10; }
      paint();
      var rest = Math.abs(st.L - st.tL) < 0.15 && Math.abs(st.R - st.tR) < 0.15 && Math.abs(st.vL) < 0.4 && Math.abs(st.vR) < 0.4;
      if (rest && !st.drag) { st.L = st.tL; st.R = st.tR; st.vL = st.vR = 0; paint(); st.raf = 0; return; }
      st.raf = requestAnimationFrame(frame);
    }
    function kick() { if (!st.raf) { st.last = performance.now(); st.raf = requestAnimationFrame(frame); } }
    function setColor(it) {
      var d = it.style.getPropertyValue('--nx-d'), l = it.style.getPropertyValue('--nx-l');
      ring.style.setProperty('--nx-cd', d); ring.style.setProperty('--nx-cl', l);
    }
    function retarget(forceSnap) {
      if (st.drag) return;
      var it = activeItem();
      if (!it) { if (!ring.classList.contains('nx-hide')) ring.classList.add('nx-hide'); return; }
      var tr = rectFor(it);
      if (!tr) return;                       /* menu belum tampil: dicoba lagi saat ukuran berubah */
      setColor(it); if (ring.classList.contains('nx-hide')) ring.classList.remove('nx-hide');
      st.T = tr.T; st.H = tr.H;
      if (forceSnap || reduce || !st.placed) { st.placed = true; snap(tr); return; }
      var cur = (st.L + st.R) / 2, nxt = (tr.L + tr.R) / 2;
      if (Math.abs(nxt - cur) < 0.5 && Math.abs((tr.R - tr.L) - (st.R - st.L)) < 0.5) { st.tL = tr.L; st.tR = tr.R; kick(); return; }
      st.dir = nxt >= cur ? 1 : -1; st.tL = tr.L; st.tR = tr.R;
      st.trip = Math.max(Math.abs((st.dir > 0 ? tr.R - st.R : tr.L - st.L)), 24);
      kick();
    }
    st.retarget = retarget; st.refresh = function () { items(); retarget(false); };

    /* ---- seret cahaya di sepanjang bar ---- */
    var pd = null;
    function nearest(x) {
      var best = null, bd = 1e9, cr = c.getBoundingClientRect();
      st.items.forEach(function (it) { var r = it.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - x); if (d < bd) { bd = d; best = it; } });
      return best;
    }
    c.addEventListener('pointerdown', function (e) {
      if (e.button || reduce) return;
      pd = { x: e.clientX, id: e.pointerId, moved: false };
    });
    window.addEventListener('pointermove', function (e) {
      if (!pd || e.pointerId !== pd.id) return;
      if (!pd.moved) {
        if (Math.abs(e.clientX - pd.x) < 10) return;
        pd.moved = true; st.drag = true; c.classList.add('nx-drag');
        try { c.setPointerCapture(e.pointerId); } catch (x) { }
      }
      var cr = c.getBoundingClientRect(), w = Math.max(st.tR - st.tL, 44), x = e.clientX - cr.left - c.clientLeft;
      var tl = x - w / 2, tr = x + w / 2;
      st.dir = tl >= st.tL ? 1 : -1; st.tL = tl; st.tR = tr; st.trip = 60;
      var nr = nearest(e.clientX); if (nr) { setColor(nr); }
      kick();
    });
    function end(e) {
      if (!pd || (e && e.pointerId !== pd.id)) return;
      var was = pd.moved, x = e ? e.clientX : 0; pd = null;
      if (!was) return;
      st.drag = null; c.classList.remove('nx-drag');
      try { c.releasePointerCapture(e.pointerId); } catch (z) { }
      var nr = nearest(x), cur = activeItem();
      if (nr && nr !== cur) { nr.click(); }             /* pindah ke menu terdekat lebih dulu */
      /* lalu telan klik alami dari lepas-tekan agar tidak terpicu dua kali */
      var supp = function (ev) { ev.stopPropagation(); ev.preventDefault(); c.removeEventListener('click', supp, true); };
      c.addEventListener('click', supp, true); setTimeout(function () { c.removeEventListener('click', supp, true); }, 80);
      setTimeout(function () { retarget(false); }, 30);
    }
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);

    /* ---- pantau perubahan menu aktif, ukuran, dan isi ---- */
    new MutationObserver(function (m) {
      var rebuild = m.some(function (x) { return x.type === 'childList' && !(x.addedNodes.length === 1 && x.addedNodes[0] === ring) && !(x.removedNodes.length === 1 && x.removedNodes[0] === ring); });
      if (rebuild) { if (!c.contains(ring)) c.appendChild(ring); items(); }
      retarget(false);
    }).observe(c, { attributes: true, attributeFilter: ['class'], subtree: true, childList: true });
    if (window.ResizeObserver) new ResizeObserver(function () { items(); retarget(true); }).observe(c);
    window.addEventListener('resize', function () { retarget(true); });
    window.addEventListener('rt:theme', function () { retarget(true); });
    items(); retarget(true);
    /* font/ikon yang terlambat dimuat menggeser posisi: hitung ulang sekali lagi */
    setTimeout(function () { retarget(true); }, 600); setTimeout(function () { retarget(true); }, 2200);
  }

  function scan() {
    DEFS.forEach(function (def) {
      var list = document.querySelectorAll(def.sel);
      for (var i = 0; i < list.length; i++) bind(list[i], def);
    });
  }
  var pend = 0;
  function later() { if (pend) return; pend = requestAnimationFrame(function () { pend = 0; scan(); }); }
  scan();
  new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('rt-loaded', function () { setTimeout(scan, 100); });
})();
