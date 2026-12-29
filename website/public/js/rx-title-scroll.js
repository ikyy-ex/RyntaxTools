/* Rixalys Title Scroll — judul halaman muncul per kata saat discroll (GSAP + ScrollTrigger).
   Hanya mengubah tampilan judul: .rt-page-head h2 dan .rt-section-title b.
   Aman: bila GSAP gagal dimuat atau pengguna memilih "kurangi gerakan", judul tampil biasa. */
(function () {
  "use strict";
  if (window.__rxTitleScroll) return;
  window.__rxTitleScroll = true;

  var g = window.gsap, ST = window.ScrollTrigger;
  if (!g || !ST) return;                                   /* CDN gagal: judul tetap normal */
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  g.registerPlugin(ST);

  var SELECTOR = ".rt-page-head h2, .rt-section-title > b";
  var SKIP_TAGS = { I: 1, SVG: 1, IMG: 1, CANVAS: 1, BR: 1, SCRIPT: 1, STYLE: 1 };

  var css = document.createElement("style");
  css.textContent =
    ".rx-tn{display:inline}" +
    ".rx-w{display:inline-block;overflow:hidden;vertical-align:top;padding:.08em 0 .16em;margin:-.08em 0 -.16em}" +
    ".rx-wi{display:inline-block;will-change:transform,opacity}";
  document.head.appendChild(css);

  /* pecah teks menjadi kata; ikon (<i>, svg, img) dibiarkan utuh dan ikut dianimasikan */
  function split(node, words) {
    Array.prototype.slice.call(node.childNodes).forEach(function (n) {
      if (n.nodeType === 3) {
        var txt = n.nodeValue;
        if (!txt.trim()) return;
        var wrap = document.createElement("span");
        wrap.className = "rx-tn";
        txt.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { wrap.appendChild(document.createTextNode(" ")); return; }
          var w = document.createElement("span"), i = document.createElement("span");
          w.className = "rx-w"; i.className = "rx-wi"; i.textContent = part;
          w.appendChild(i); wrap.appendChild(w); words.push(i);
        });
        n.parentNode.replaceChild(wrap, n);
      } else if (n.nodeType === 1) {
        if (SKIP_TAGS[n.tagName.toUpperCase()]) { words.push(n); return; }
        split(n, words);
      }
    });
  }

  function setup(h) {
    if (h.__rxSplit || !h.isConnected) return;
    if (h.closest("[data-no-split]") || !h.textContent.trim()) return;
    h.__rxSplit = true;
    var label = h.textContent.replace(/\s+/g, " ").trim();
    var words = [];
    split(h, words);
    if (!words.length) return;
    h.setAttribute("aria-label", label);

    g.set(words, { yPercent: 115, autoAlpha: 0 });
    var tl = g.timeline({ paused: true }).to(words, {
      yPercent: 0, autoAlpha: 1, duration: .75, ease: "power3.out", stagger: .09
    });
    ST.create({
      trigger: h,
      start: "top 90%",
      toggleActions: "play none none reverse",
      animation: tl
    });
  }

  /* hanya judul yang sedang terlihat (halaman aktif) yang dipasang; halaman lain menunggu dibuka */
  function visible(el) { return !!(el.offsetParent || el.getClientRects().length); }

  var pending = new Set(), raf = 0;
  function scan(root) {
    (root || document).querySelectorAll(SELECTOR).forEach(function (h) {
      if (h.__rxSplit) return;
      if (visible(h)) setup(h); else pending.add(h);
    });
  }
  function flush() {
    raf = 0;
    var before = ST.getAll().length;
    pending.forEach(function (h) {
      if (!h.isConnected) { pending.delete(h); return; }
      if (visible(h)) { pending.delete(h); setup(h); }
    });
    scan(document);
    if (ST.getAll().length !== before) ST.refresh();
  }
  function queue() { if (!raf) raf = requestAnimationFrame(function () { setTimeout(flush, 60); }); }

  new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      var m = muts[i];
      if (m.type === "attributes") { queue(); return; }               /* halaman berganti (kelas .active) */
      for (var j = 0; j < m.addedNodes.length; j++) {
        var a = m.addedNodes[j];
        if (a.nodeType === 1 && !(a.classList && (a.classList.contains("rx-tn") || a.classList.contains("rx-w")))) { queue(); return; }
      }
    }
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });

  window.addEventListener("load", queue);
  window.addEventListener("resize", function () { ST.refresh(); });
  queue();
})();
