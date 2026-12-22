/* Animasi pemutar: bar mini membesar jadi layar penuh, dan menyusut lagi (termasuk digeser ke bawah) */
(function () {
  'use strict';
  var DUR = 1000, state = new WeakMap(), last = {}, src = null, pull = null;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  function rect(key, list) {
    for (var i = 0; i < list.length; i++) {
      var e = document.querySelector(list[i]), r = e && e.getBoundingClientRect();
      if (r && r.width && r.height) return (last[key] = r);
    }
    return last[key];
  }
  function build(np) {
    var box = np.querySelector('.rm-np-in,[data-mbox]'), big = np.querySelector('.rm-big,[data-mcv]');
    var bar = src ? src.bar : rect('bar', ['#rx-dock:not([hidden]) .dk-player', '.rm-mini .rm-mcard']);
    var th = src ? src.cv : rect('cv', ['#rx-dock:not([hidden]) .dk-cv', '.rm-mini .rm-mcv']);
    if (!box || !box.animate || !bar) return null;
    var b = box.getBoundingClientRect(), list = [];
    function add(el, frames) { var a = el.animate(frames, { duration: DUR, fill: 'both' }); a.pause(); list.push(a); }
    add(box, [{ clipPath: 'inset(' + (bar.top - b.top) + 'px ' + (b.right - bar.right) + 'px ' + (b.bottom - bar.bottom) + 'px ' + (bar.left - b.left) + 'px round 32px)' },
      { clipPath: 'inset(0px 0px 0px 0px round 0px)' }]);
    var c = big && big.getBoundingClientRect();
    if (c && c.width && th) add(big, [{ transformOrigin: '0 0', transform: 'translate(' + (th.left - c.left) + 'px,' + (th.top - c.top) + 'px) scale(' + (th.width / c.width) + ',' + (th.height / c.height) + ')' },
      { transformOrigin: '0 0', transform: 'none' }]);
    /* isi lain muncul belakangan supaya tidak menumpuk saat masih kecil */
    np.querySelectorAll('.rm-np-in > *, .rm-np-hero > *, [data-mbox] > *').forEach(function (el) {
      if (el === big || (big && el.contains(big))) return;
      add(el, [{ opacity: 0 }, { opacity: 0, offset: .3 }, { opacity: 1 }]);
    });
    return list;
  }
  function start(np) {
    var s = state.get(np);
    if (s.anims) return s;
    np.style.setProperty('display', 'flex', 'important');
    np.style.setProperty('background', 'transparent', 'important');
    np.style.setProperty('backdrop-filter', 'none', 'important');
    s.anims = build(np);
    return s;
  }
  function seek(s, p) { s.p = p; (s.anims || []).forEach(function (a) { a.currentTime = p * DUR; }); }
  function finish(np) {
    var s = state.get(np);
    cancelAnimationFrame(s.raf);
    (s.anims || []).forEach(function (a) { a.cancel(); });
    s.anims = null; s.p = s.open ? 1 : 0;
    if (!s.open) src = null;
    ['display', 'background', 'backdrop-filter', 'pointer-events'].forEach(function (k) { np.style.removeProperty(k); });
  }
  function run(np, to) {
    var s = start(np), from = s.p, t0 = performance.now(), ms = Math.max(180, 420 * Math.abs(to - from));
    cancelAnimationFrame(s.raf);
    if (!s.anims || (calm && calm.matches)) return finish(np);
    seek(s, from);
    s.raf = requestAnimationFrame(function step(now) {
      var k = Math.min(1, Math.max(0, (now - t0) / ms));
      seek(s, from + (to - from) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) s.raf = requestAnimationFrame(step); else finish(np);
    });
  }
  /* geser ke bawah: layar mengikuti jari */
  function drag(np) {
    var box = np.querySelector('.rm-np-in,[data-mbox]'), y0 = null, x0 = 0, on = false, v = 0, ly = 0, lt = 0;
    box.addEventListener('touchstart', function (e) {
      on = false; y0 = null;
      if (e.touches.length > 1 || box.scrollTop > 0 || e.target.closest('input,[type=range],.rm-lyf,[data-ly]')) return;
      y0 = ly = e.touches[0].clientY; x0 = e.touches[0].clientX; lt = e.timeStamp; v = 0;
    }, { passive: true });
    box.addEventListener('touchmove', function (e) {
      if (y0 === null) return;
      var y = e.touches[0].clientY, dy = y - y0;
      if (!on) {
        if (Math.abs(dy) < 10 && Math.abs(e.touches[0].clientX - x0) < 10) return;
        if (dy <= Math.abs(e.touches[0].clientX - x0)) { y0 = null; return; }
        on = true; cancelAnimationFrame(state.get(np).raf); start(np);
      }
      e.preventDefault();
      v = (y - ly) / Math.max(1, e.timeStamp - lt); ly = y; lt = e.timeStamp;
      seek(state.get(np), 1 - Math.max(0, Math.min(1, dy / (innerHeight * .8))));
    }, { passive: false });
    function end() {
      if (!on) return;
      on = false; y0 = null;
      var close = state.get(np).p < .75 || v > .6, btn = np.querySelector('[data-c=close]');
      if (close && btn) btn.click(); else run(np, 1);
    }
    box.addEventListener('touchend', end); box.addEventListener('touchcancel', end);
  }
  function check(np) {
    var open = np.classList.contains('open'), s = state.get(np);
    if (!s) { s = { open: false, p: 0, anims: null, raf: 0 }; state.set(np, s); drag(np); }
    if (open === s.open) return;
    s.open = open;
    if (open && pull && !pull.np) { pull.np = np; start(np); seek(s, pull.p); if (pull.done) release(); }
    else if (open) { run(np, 1); }
    else { run(np, 0); if (s.anims) np.style.setProperty('pointer-events', 'none', 'important'); }
  }
  /* tarik bar ke atas: layar pemutar mengikuti jari */
  function release() {
    var np = pull.np, go = pull.p > .25 || pull.v > .5, btn = np.querySelector('[data-c=close]');
    pull = null;
    if (go || !btn) run(np, 1); else btn.click();
  }
  document.addEventListener('touchstart', function (e) {
    if (e.touches.length > 1 || pull) return;
    var path = e.composedPath(), bar = null;
    for (var i = 0; i < path.length && !bar; i++) if (path[i].matches && path[i].matches('#rx-dock .dk-player, .rm-mini .rm-mcard, .mini')) bar = path[i];
    /* bar Together: tekan untuk membuka ruang, tidak bisa ditarik */
    if (!bar || bar.classList.contains('mini') || (bar.parentNode && bar.parentNode.classList.contains('together'))) return;
    var t = path[0], y0 = e.touches[0].clientY, x0 = e.touches[0].clientX, ly = y0, lt = e.timeStamp, me = null;
    function move(ev) {
      var y = ev.touches[0].clientY, up = y0 - y;
      if (!me) {
        var dx = Math.abs(ev.touches[0].clientX - x0);
        if (up < 8 || up < dx) return;
        var open = bar.querySelector('[data-d=open], .rm-mnow, .cv');
        if (!open) return;
        var cv = bar.querySelector('.dk-cv, .rm-mcv, .cv');
        src = { bar: bar.getBoundingClientRect(), cv: cv && cv.getBoundingClientRect() };
        me = pull = { np: null, p: 0, v: 0, done: false };
        open.click();
      }
      ev.preventDefault();
      me.v = (ly - y) / Math.max(1, ev.timeStamp - lt); ly = y; lt = ev.timeStamp;
      me.p = Math.max(0, Math.min(1, up / Math.max(200, src.bar.top)));
      if (me.np) seek(state.get(me.np), me.p);
    }
    function end() {
      t.removeEventListener('touchmove', move); t.removeEventListener('touchend', end); t.removeEventListener('touchcancel', end);
      if (!me || pull !== me) return;
      if (me.np) release(); else me.done = true;
    }
    t.addEventListener('touchmove', move, { passive: false }); t.addEventListener('touchend', end); t.addEventListener('touchcancel', end);
  }, { passive: true, capture: true });
  new MutationObserver(function (m) {
    m.forEach(function (x) { if (x.target.classList && x.target.matches('.rm-np,.rx-tnp')) check(x.target); });
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class'] });
})();
