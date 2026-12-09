/* RYNTAX Toko - helper tampilan item (nama berwarna, bingkai avatar, gelar, efek bubble chat).
   Dipakai oleh index.html (Global Chat, Leaderboard, Profil, Toko). Gaya ada di css/rx-shop-fx.css. */
(function () {
  "use strict";
  var KEY = /^[a-z0-9-]{2,32}$/;                 /* hanya kunci aman yang dipakai sebagai nama kelas */
  var TITLES = {"Beginner": {"g": 1, "c": ["#94a3b8", "#cbd5e1"]}, "Explorer": {"g": 1, "c": ["#4ade80", "#22c55e"]}, "Active Player": {"g": 1, "c": ["#38bdf8", "#0ea5e9"]}, "Night Warrior": {"g": 1, "c": ["#818cf8", "#6366f1"]}, "Speed Runner": {"g": 1, "c": ["#fbbf24", "#f59e0b"]}, "Game Master": {"g": 2, "c": ["#a855f7", "#7c3aed"]}, "Cyber Hunter": {"g": 2, "c": ["#06b6d4", "#3b82f6"]}, "Elite Player": {"g": 2, "c": ["#ef4444", "#f97316"]}, "Shadow King": {"g": 2, "c": ["#6d28d9", "#312e81"]}, "Pro Gamer": {"g": 2, "c": ["#10b981", "#0ea5e9"]}, "Royal Legend": {"g": 3, "c": ["#7c3aed", "#c026d3"]}, "Golden Warrior": {"g": 3, "c": ["#f59e0b", "#b45309"]}, "Ryntax Champion": {"g": 3, "c": ["#0ea5e9", "#6366f1"]}, "Legendary One": {"g": 3, "c": ["#f97316", "#dc2626"]}, "The Destroyer": {"g": 3, "c": ["#dc2626", "#7f1d1d"]}, "Immortal": {"g": 3, "c": ["#14b8a6", "#6366f1"]}, "Supreme Master": {"g": 4, "c": ["#d946ef", "#6366f1"]}, "Galaxy Emperor": {"g": 4, "c": ["#6366f1", "#ec4899"]}, "Eternal Legend": {"g": 4, "c": ["#22d3ee", "#a855f7"]}, "Mythic Warrior": {"g": 4, "c": ["#f43f5e", "#f59e0b"]}, "King of Games": {"g": 4, "c": ["#f59e0b", "#ef4444"]}, "Cosmic Overlord": {"g": 4, "c": ["#8b5cf6", "#06b6d4"]}, "Divine Legend": {"g": 4, "c": ["#eab308", "#f97316"]}, "The Unstoppable": {"g": 4, "c": ["#ef4444", "#8b5cf6"]}, "RYNTAX GOD": {"g": 5, "c": ["#ffe08a", "#ff6ad5"]}};
  var FRAME_EXTRA = { "galaxy-frame": "rxf-star", "celestial-frame": "rxf-star", "diamond-frame": "rxf-glint", "cosmic-portal": "rxf-portal", "divine-crown": "rxf-crown" };
  /* nama, warna1, warna2, tingkat(1-5), animasi?, ikon */
  var BADGES = {
    "rookie":   ["Rookie Badge",   "#94a3b8", "#cbd5e1", 1, 0, "\u2605"],
    "active":   ["Active Badge",   "#fbbf24", "#f59e0b", 1, 0, "\u26A1"],
    "gamer":    ["Gamer Badge",    "#38bdf8", "#6366f1", 1, 0, "\uD83C\uDFAE"],
    "vip":      ["VIP Badge",      "#f59e0b", "#d97706", 2, 0, "VIP"],
    "elite":    ["Elite Badge",    "#22c55e", "#0ea5e9", 2, 0, "\uD83D\uDEE1"],
    "diamond":  ["Diamond Badge",  "#67e8f9", "#3b82f6", 2, 0, "\uD83D\uDC8E"],
    "champion": ["Champion Badge", "#fbbf24", "#ea580c", 3, 0, "\uD83C\uDFC6"],
    "royal":    ["Royal Badge",    "#a855f7", "#f5c542", 3, 0, "\uD83D\uDC51"],
    "legend":   ["Legend Badge",   "#ffd34d", "#f59e0b", 3, 1, "\u2605"],
    "cyber":    ["Cyber Badge",    "#00f0ff", "#ff2bd6", 3, 0, "\u2B22"],
    "mythic":   ["Mythic Badge",   "#ff2bd6", "#7a3cff", 4, 1, "\u2726"],
    "phoenix":  ["Phoenix Badge",  "#ff3d00", "#ffd000", 4, 1, "\uD83D\uDD25"],
    "galaxy":   ["Galaxy Badge",   "#6d5dfc", "#ec4899", 4, 1, "\uD83E\uDE90"],
    "divine":   ["Divine Badge",   "#ffe08a", "#fff7d6", 5, 1, "\u2728"],
    "infinity": ["Infinity Badge", "#ff5f6d", "#5fd0ff", 5, 1, "\u221E"]
  };
  var FX = { "profile-glow": 1, "star-particles": 1, "snowfall": 1, "fire-particles": 1, "floating-hearts": 1, "galaxy-background": 1, "neon-background": 1, "matrix-background": 1, "aurora-background": 1, "cyber-background": 1, "royal-background": 1, "space-portal": 1, "cosmic-storm": 1, "mythic-universe": 1, "divine-universe": 1 };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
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
      return KEY.test(v || "") && FX[v] ? '<span class="rxfx rxfx-' + v + '" aria-hidden="true"><i></i><b></b></span>' : "";
    },
    /* pasang efek ke wadah: wadah diberi kelas rxfx-host, efek lama dibuang */
    applyFx: function (host, v) {
      if (!host) return;
      var old = host.querySelector(":scope > .rxfx"); if (old) old.remove();
      host.classList.remove("rxfx-host");
      var h = this.fx(v); if (!h) return;
      host.classList.add("rxfx-host"); host.insertAdjacentHTML("afterbegin", h);
    },
    /* badge identitas kosmetik (bukan verifikasi / admin) */
    badge: function (v) {
      var d = KEY.test(v || "") && BADGES[v]; if (!d) return "";
      return '<span class="rxg rxg-t' + d[3] + (d[4] ? " rxg-" + v : "") + '" style="--c1:' + d[1] + ";--c2:" + d[2] + '" title="' + esc(d[0]) + '" role="img" aria-label="' + esc(d[0]) + '">' + d[5] + "</span>";
    },
    /* kelas tambahan untuk .gc-bub */
    bubbleClass: function (v) { return KEY.test(v || "") ? " rxb rxb-" + v : ""; }
  };
})();
