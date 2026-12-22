/* Animasi pemutar: bar mini membesar jadi layar penuh, dan menyusut lagi (termasuk digeser ke bawah) */
(function () {
  'use strict';
  var DUR = 1000, state = new WeakMap(), last = {};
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
    var bar = rect('bar', ['#rx-dock:not([hidden]) .dk-player', '.rm-mini .rm-mcard']);
    var th = rect('cv', ['#rx-dock:not([hidden]) .dk-cv', '.rm-mini .rm-mcv']);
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
      if (e.touches.length > 1 || box.scrollTop > 0 || e.target.closest('input,[type=range],.rm-lyf')) return;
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
    if (open) { run(np, 1); }
    else { run(np, 0); if (s.anims) np.style.setProperty('pointer-events', 'none', 'important'); }
  }
  new MutationObserver(function (m) {
    m.forEach(function (x) { if (x.target.classList && x.target.matches('.rm-np,.rx-tnp')) check(x.target); });
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class'] });
})();
