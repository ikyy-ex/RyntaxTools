/* RYNTAX Toko - helper tampilan item (nama berwarna, bingkai avatar, gelar, efek bubble chat).
   Dipakai oleh index.html (Global Chat, Leaderboard, Profil, Toko). Gaya ada di css/rx-shop-fx.css. */
(function () {
  "use strict";
  var KEY = /^[a-z0-9-]{2,32}$/;                 /* hanya kunci aman yang dipakai sebagai nama kelas */
  var TITLES = {"Beginner": {"g": 1, "c": ["#94a3b8", "#cbd5e1"]}, "Explorer": {"g": 1, "c": ["#4ade80", "#22c55e"]}, "Active Player": {"g": 1, "c": ["#38bdf8", "#0ea5e9"]}, "Night Warrior": {"g": 1, "c": ["#818cf8", "#6366f1"]}, "Speed Runner": {"g": 1, "c": ["#fbbf24", "#f59e0b"]}, "Game Master": {"g": 2, "c": ["#a855f7", "#7c3aed"]}, "Cyber Hunter": {"g": 2, "c": ["#06b6d4", "#3b82f6"]}, "Elite Player": {"g": 2, "c": ["#ef4444", "#f97316"]}, "Shadow King": {"g": 2, "c": ["#6d28d9", "#312e81"]}, "Pro Gamer": {"g": 2, "c": ["#10b981", "#0ea5e9"]}, "Royal Legend": {"g": 3, "c": ["#7c3aed", "#c026d3"]}, "Golden Warrior": {"g": 3, "c": ["#f59e0b", "#b45309"]}, "Ryntax Champion": {"g": 3, "c": ["#0ea5e9", "#6366f1"]}, "Legendary One": {"g": 3, "c": ["#f97316", "#dc2626"]}, "The Destroyer": {"g": 3, "c": ["#dc2626", "#7f1d1d"]}, "Immortal": {"g": 3, "c": ["#14b8a6", "#6366f1"]}, "Supreme Master": {"g": 4, "c": ["#d946ef", "#6366f1"]}, "Galaxy Emperor": {"g": 4, "c": ["#6366f1", "#ec4899"]}, "Eternal Legend": {"g": 4, "c": ["#22d3ee", "#a855f7"]}, "Mythic Warrior": {"g": 4, "c": ["#f43f5e", "#f59e0b"]}, "King of Games": {"g": 4, "c": ["#f59e0b", "#ef4444"]}, "Cosmic Overlord": {"g": 4, "c": ["#8b5cf6", "#06b6d4"]}, "Divine Legend": {"g": 4, "c": ["#eab308", "#f97316"]}, "The Unstoppable": {"g": 4, "c": ["#ef4444", "#8b5cf6"]}, "RYNTAX GOD": {"g": 5, "c": ["#ffe08a", "#ff6ad5"]}};
  var FRAME_EXTRA = { "galaxy-frame": "rxf-star", "celestial-frame": "rxf-star", "diamond-frame": "rxf-glint", "cosmic-portal": "rxf-portal", "divine-crown": "rxf-crown" };
  /* Badge: [nama, warna1, warna2, tingkat 1-5, glyph]. Tingkat menentukan bentuk & bingkai (lihat css/rx-shop-fx.css bagian 6). */
  var BADGES = {
    "rookie":   ["Rookie Badge",   "#8fa3bf", "#51637d", 1, "star"],
    "active":   ["Active Badge",   "#fbbf24", "#d97706", 1, "bolt"],
    "gamer":    ["Gamer Badge",    "#38bdf8", "#4f46e5", 1, "pad"],
    "vip":      ["VIP Badge",      "#fbbf24", "#b45309", 2, "vip"],
    "elite":    ["Elite Badge",    "#34d399", "#0284c7", 2, "shield"],
    "diamond":  ["Diamond Badge",  "#67e8f9", "#2563eb", 2, "gem"],
    "champion": ["Champion Badge", "#fbbf24", "#ea580c", 3, "cup"],
    "royal":    ["Royal Badge",    "#a855f7", "#6d28d9", 3, "crown"],
    "legend":   ["Legend Badge",   "#ffd34d", "#d97706", 3, "star"],
    "cyber":    ["Cyber Badge",    "#00e5ff", "#7a3cff", 3, "hex"],
    "mythic":   ["Mythic Badge",   "#ff2bd6", "#6d28d9", 4, "spark"],
    "phoenix":  ["Phoenix Badge",  "#ff3d00", "#ff9d00", 4, "flame"],
    "galaxy":   ["Galaxy Badge",   "#6d5dfc", "#ec4899", 4, "planet"],
    "divine":   ["Divine Badge",   "#ffe08a", "#f59e0b", 5, "wings"],
    "infinity": ["Infinity Badge", "#ff5f6d", "#5fd0ff", 5, "inf"]
  };
  var RARITY = ["Umum", "Langka", "Epik", "Legendaris", "Mythic"];
  var G = '<svg class="rxg-g" viewBox="0 0 24 24" aria-hidden="true">';
  var GLYPH = {
    star:   G + '<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>',
    bolt:   G + '<path d="M13.5 2L5 13.5h5.5L9.5 22 19 9.8h-5.7z"/></svg>',
    pad:    G + '<path d="M7.5 7.5h9A5.5 5.5 0 0 1 22 13v1.2a3 3 0 0 1-5.3 1.9L15 14H9l-1.7 2.1A3 3 0 0 1 2 14.2V13a5.5 5.5 0 0 1 5.5-5.5z"/><path class="k" d="M7.2 10.4v3.2M5.6 12h3.2"/><circle class="kf" cx="15.6" cy="11.2" r="1"/><circle class="kf" cx="17.9" cy="12.9" r="1"/></svg>',
    vip:    "",
    shield: G + '<path d="M12 2.2l7.8 2.9v6.2c0 4.7-3.2 8.6-7.8 10.5-4.6-1.9-7.8-5.8-7.8-10.5V5.1z"/><path class="k" d="M8.3 12l2.6 2.7 4.8-5.4"/></svg>',
    gem:    G + '<path d="M6.2 3.5h11.6L22 9.4 12 21 2 9.4z"/><path class="k" d="M2 9.4h20M8.6 9.4L12 21l3.4-11.6M6.2 3.5l2.4 5.9M17.8 3.5l-2.4 5.9"/></svg>',
    cup:    G + '<path d="M7 3h10v5.2a5 5 0 0 1-10 0z"/><path d="M7 5H3.8v2.2A3.3 3.3 0 0 0 7 10.5M17 5h3.2v2.2a3.3 3.3 0 0 1-3.2 3.3" fill="none" stroke="#fff" stroke-width="1.7"/><path d="M10.8 13.2h2.4v3.3h3v2.4H7.8v-2.4h3z"/></svg>',
    crown:  G + '<path d="M2.8 8.2l4.7 4.1L12 4.8l4.5 7.5 4.7-4.1-2 11.2H4.8z"/><circle class="kf" cx="12" cy="15.6" r="1.2"/></svg>',
    hex:    G + '<path d="M12 2.8l7.9 4.55v9.3L12 21.2l-7.9-4.55v-9.3z" fill="none" stroke="#fff" stroke-width="2"/><circle cx="12" cy="12" r="2.8"/></svg>',
    spark:  G + '<path d="M12 1.8l2.6 7.6 7.6 2.6-7.6 2.6L12 22.2l-2.6-7.6L1.8 12l7.6-2.6z"/></svg>',
    flame:  G + '<path d="M12.4 2c.9 3.9 5.3 5.6 5.3 11a5.7 5.7 0 0 1-11.4 0c0-2.2 1-3.8 2.2-4.9.1 2 .9 3.1 2.1 3.2-.5-3.2-.6-5.2 1.8-9.3z"/><path class="kf" d="M12 21a2.6 2.6 0 0 1-2.6-2.6c0-1.5 1.5-2.4 2.6-4 1.1 1.6 2.6 2.5 2.6 4A2.6 2.6 0 0 1 12 21z"/></svg>',
    planet: G + '<circle cx="12" cy="12" r="5.6"/><ellipse cx="12" cy="12" rx="10.4" ry="3.3" fill="none" stroke="#fff" stroke-width="1.7" transform="rotate(-24 12 12)"/></svg>',
    wings:  G + '<path d="M10.8 8.6C8.4 5.6 4.6 4.4 1.6 5.2c.3 4.9 2.6 8.6 7.7 10.4l1.5-.8zM13.2 8.6c2.4-3 6.2-4.2 9.2-3.4-.3 4.9-2.6 8.6-7.7 10.4l-1.5-.8z"/><path d="M12 6.2l1.5 3.6-1.5 8.4-1.5-8.4z"/></svg>',
    inf:    G + '<path d="M18.2 7.6c5.1 0 5.1 8.8 0 8.8-5 0-7.2-8.8-12.4-8.8-4.8 0-4.8 8.8 0 8.8 5.2 0 7.4-8.8 12.4-8.8z" fill="none" stroke="#fff" stroke-width="2.3" stroke-linejoin="round"/></svg>'
  };
  var FX = { "profile-glow": 1, "star-particles": 1, "snowfall": 2, "fire-particles": 2, "floating-hearts": 2, "galaxy-background": 3, "neon-background": 3, "matrix-background": 3, "aurora-background": 3, "cyber-background": 4, "royal-background": 4, "space-portal": 4, "cosmic-storm": 5, "mythic-universe": 5, "divine-universe": 5 };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  /* Jeda animasi efek profil yang sedang di luar layar (hemat baterai di Android; Toko menampilkan 15 efek sekaligus). */
  (function () {
    if (!("IntersectionObserver" in window) || !("MutationObserver" in window)) return;
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle("rxfx-off", !e.isIntersecting); }); }, { rootMargin: "60px" });
    var q = [], raf = 0;
    function flush() { raf = 0; var n; while ((n = q.pop())) { try { if (n.classList && n.classList.contains("rxfx")) io.observe(n); if (n.querySelectorAll) { var l = n.querySelectorAll(".rxfx"); for (var i = 0; i < l.length; i++) io.observe(l[i]); } } catch (e) { /* abaikan */ } } }
    function watch() {
      new MutationObserver(function (ms) {
        for (var i = 0; i < ms.length; i++) for (var j = 0; j < ms[i].addedNodes.length; j++) { var n = ms[i].addedNodes[j]; if (n.nodeType === 1) q.push(n); }
        if (q.length && !raf) raf = requestAnimationFrame(flush);
      }).observe(document.documentElement, { childList: true, subtree: true });
      q.push(document.documentElement); if (!raf) raf = requestAnimationFrame(flush);
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watch); else watch();
  })();
  window.RXSHOP = {
    KINDS: ["color", "frame", "title", "bubble", "fx", "badge"],
    LABEL: { color: "Nama", frame: "Bingkai", title: "Gelar", bubble: "Efek Chat", fx: "Efek Profil", badge: "Badge" },
    isKey: function (v) { return KEY.test(v || ""); },
    /* kelas untuk <span> nama; kosong bila nilai lama (hex) */
    nameClass: function (v) { return KEY.test(v || "") ? "rxn rxn-" + v : ""; },
    /* bungkus avatar (HTML) dengan bingkai; nilai lama (hex) dibiarkan apa adanya */
    frame: function (html, v, size, extraStyle) {
      if (!KEY.test(v || "")) return html;
      var t = size < 40 ? 2 : size < 80 ? 3 : 4;
      return '<span class="rxf rxf-' + v + " " + (FRAME_EXTRA[v] || "") + '" style="--s:' + (+size || 40) + "px;--t:" + t + "px;" + (extraStyle || "") + '">' + html + "</span>";
    },
    /* lencana gelar */
    title: function (text) {
      text = String(text || "").trim().slice(0, 40);
      if (!text) return "";
      var d = TITLES[text];
      return d ? '<span class="rxt rxt-g' + d.g + '" style="--c1:' + d.c[0] + ";--c2:" + d.c[1] + '">' + esc(text) + "</span>"
               : '<span class="rxt rxt-plain">' + esc(text) + "</span>";
    },
    /* efek latar/partikel profil (murni CSS, ringan; dipasang di dalam wadah position:relative) */
    fx: function (v) {
      return KEY.test(v || "") && FX[v] ? '<span class="rxfx rxfx-' + v + ' rxfx-t' + FX[v] + '" aria-hidden="true"><i></i><b></b><u></u><s></s><em></em></span>' : "";
    },
    /* pasang efek ke wadah: wadah diberi kelas rxfx-host, efek lama dibuang */
    applyFx: function (host, v) {
      if (!host) return;
      var old = host.querySelector(":scope > .rxfx"); if (old) old.remove();
      host.classList.remove("rxfx-host");
      var h = this.fx(v); if (!h) return;
      host.classList.add("rxfx-host"); host.insertAdjacentHTML("afterbegin", h);
    },
    /* badge identitas kosmetik (bukan verifikasi / admin). size opsional, mis. "64px"; bawaan 1.5em */
    badge: function (v, size) {
      var d = KEY.test(v || "") && BADGES[v]; if (!d) return "";
      var st = "--c1:" + d[1] + ";--c2:" + d[2] + (size ? ";--s:" + size : "");
      var inner = d[4] === "vip" ? '<b class="rxg-t">VIP</b>' : GLYPH[d[4]];
      return '<span class="rxg rxg-t' + d[3] + " rxg-" + v + '" style="' + st + '" title="' + esc(d[0]) + '" role="img" aria-label="' + esc(d[0]) + '"><span class="rxg-b"></span><span class="rxg-i"></span>' + inner + "</span>";
    },
    rarity: function (v) { var d = KEY.test(v || "") && BADGES[v]; return d ? RARITY[d[3] - 1] : ""; },
    /* kelas tambahan untuk .gc-bub */
    bubbleClass: function (v) { return KEY.test(v || "") ? " rxb rxb-" + v : ""; }
  };
})();
