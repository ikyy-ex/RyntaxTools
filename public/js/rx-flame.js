/* RYNTAX FLAME: warna & animasi api STREAK (dipakai profil sendiri dan profil orang lain).
   Hanya menentukan tampilan dari jumlah hari; data streak tetap dari sistem streak yang sudah ada. */
(function () {
  'use strict';
  if (window.RxFlame) return;
  /* [hari minimal, kunci, nama, warna, cahaya]; urut dari tertinggi. Tiap rentang dimulai tepat sehari setelah rentang sebelumnya berakhir. */
  var T = [
    [365, 'rainbow', 'Rainbow Flame', '#ff3b3b', '#ff5ea8'],
    [241, 'pink',    'Pink Flame',    '#ec4899', '#ec4899'],
    [211, 'purple',  'Purple Flame',  '#a855f7', '#a855f7'],
    [181, 'blue',    'Blue Flame',    '#3b82f6', '#3b82f6'],
    [151, 'cyan',    'Cyan Flame',    '#22d3ee', '#22d3ee'],
    [121, 'green',   'Green Flame',   '#22c55e', '#22c55e'],
    [91,  'lime',    'Lime Flame',    '#84cc16', '#84cc16'],
    [61,  'yellow',  'Yellow Flame',  '#facc15', '#facc15'],
    [31,  'golden',  'Golden Flame',  '#e0a100', '#f5b301'],
    [15,  'orange',  'Orange Flame',  '#f97316', '#f97316'],
    [3,   'red',     'Red Flame',     '#ef4444', '#ef4444'],
    [0,   'gray',    'Gray Flame',    '#9ca3af', 'transparent']
  ];
  function tierIndex(days, loggedIn) {
    var n = Math.max(0, Math.floor(Number(days) || 0));
    if (loggedIn === false) return T.length - 1;   /* belum login: selalu abu-abu */
    for (var i = 0; i < T.length; i++) if (n >= T[i][0]) return i;
    return T.length - 1;
  }
  function tier(days, loggedIn) { return T[tierIndex(days, loggedIn)]; }
  function css() {
    if (document.getElementById('rxfl-css')) return;
    var s = document.createElement('style'); s.id = 'rxfl-css';
    s.textContent =
      /* api: tiga lapis (luar gelap, tengah warna tingkat, tetes terang) */
      '.rxfl{display:inline-flex;line-height:0;flex:none}' +
      '.rxfl>svg{display:block;width:1em;height:1.2em;transform-origin:50% 92%;filter:drop-shadow(0 0 6px var(--fg));animation:rxflF 1.7s ease-in-out infinite;will-change:transform}' +
      '.rxfl .o{fill:color-mix(in srgb,var(--fc) 55%,#000)}.rxfl .m{fill:var(--fc)}.rxfl .d{fill:color-mix(in srgb,var(--fc) 12%,#fff)}' +
      '.rxfl-gray>svg{animation:none;filter:none;will-change:auto}' +
      '.rxfl-rainbow>svg{animation:rxflF 1.7s ease-in-out infinite,rxflH 6s linear infinite}' +
      /* Rainbow tetap berwarna-warni walau animasi dimatikan (mode hemat / kurangi animasi) */
      '.rxfl-rainbow .m{fill:url(#rxflRb)}' +
      '@keyframes rxflF{0%,100%{transform:scale(1,1)}50%{transform:scale(.97,1.07)}}' +
      '@keyframes rxflH{from{filter:drop-shadow(0 0 6px var(--fg)) hue-rotate(0)}to{filter:drop-shadow(0 0 6px var(--fg)) hue-rotate(360deg)}}' +
      /* kartu streak di profil */
      '.pp-sheet .pp-fire{display:flex;align-items:center;gap:16px;padding:16px 18px;margin:14px 0 0;border:1px solid rgba(139,92,246,.22);border-radius:18px;background:rgba(139,92,246,.07);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}' +
      '.pp-sheet .pp-fire{margin:14px 20px 0}' +
      '.pp-fire .rxfl{font-size:3.6rem}' +
      '.rxfl-tx{min-width:0;display:flex;flex-direction:column;gap:2px}' +
      '.rxfl-tx b{font-size:2.2rem;font-weight:800;line-height:1.05;letter-spacing:-.02em;color:#fff}' +
      '.rxfl-tx strong{font-size:1rem;font-weight:700;color:#d6d4e6}' +
      '.rxfl-tx small{font-size:.8rem;line-height:1.4;color:#8d8aa3}' +
      '@media(max-width:360px){.pp-fire .rxfl{font-size:2.8rem}.rxfl-tx b{font-size:1.8rem}}' +
      '@media(prefers-reduced-motion:reduce){.rxfl>svg{animation:none!important}}' +
      'html.rt-lite .rxfl>svg{animation:none!important}';
    document.head.appendChild(s);
  }
  var SVG = '<svg viewBox="0 0 100 120" aria-hidden="true">' +
    '<defs><linearGradient id="rxflRb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a855f7"/><stop offset=".25" stop-color="#3b82f6"/><stop offset=".45" stop-color="#22c55e"/><stop offset=".65" stop-color="#facc15"/><stop offset=".85" stop-color="#f97316"/><stop offset="1" stop-color="#ef4444"/></linearGradient></defs>' +
    '<path class="o" d="M48 3C52 22 74 32 82 58c8 28-8 58-32 58S9 92 16 62c3-13 11-21 19-32 1 9 5 15 9 18-3-14-1-30 4-45z"/>' +
    '<path class="m" transform="translate(50 116) scale(.8) translate(-50 -116)" d="M48 3C52 22 74 32 82 58c8 28-8 58-32 58S9 92 16 62c3-13 11-21 19-32 1 9 5 15 9 18-3-14-1-30 4-45z"/>' +
    '<path class="d" d="M50 62c8 14 17 22 17 33a17 17 0 0 1-34 0c0-11 9-19 17-33z"/></svg>';
  function html(days, loggedIn) {
    css();
    var t = tier(days, loggedIn);
    return '<span class="rxfl rxfl-' + t[1] + '" style="--fc:' + t[3] + ';--fg:' + t[4] + '" role="img" aria-label="' + t[2] + '" title="' + t[2] + '">' + SVG + '</span>';
  }
  /* keterangan di bawah angka: tingkat sekarang dan sisa hari ke tingkat berikutnya */
  function note(days, loggedIn) {
    var n = Math.max(0, Math.floor(Number(days) || 0));
    if (loggedIn === false) return 'Masuk untuk melihat warna api streakmu';
    if (n < 1) return 'Mulai streak untuk menyalakan api pertama';
    var i = tierIndex(n, true), t = T[i];
    return i === 0 ? t[2] + ' · tingkat tertinggi' : t[2] + ' · ' + (T[i - 1][0] - n) + ' hari lagi ke ' + T[i - 1][2];
  }
  /* isi kartu streak: api besar, angka, "hari beruntun", keterangan */
  function row(days, loggedIn) {
    var n = Math.max(0, Math.floor(Number(days) || 0));
    if (loggedIn === false) n = 0;
    var t = tier(n, loggedIn);
    /* api yang sama persis dengan kartu Streak di beranda (RxFlameAnim + warna tingkat); cadangan: api sederhana */
    var fl = (window.RxFlameAnim && window.RxFlameAnim.full)
      ? '<div class="rxs-hero rxs-mini" data-tier="' + t[1] + '" style="--fc:' + t[3] + ';--fg:' + t[4] + '" role="img" aria-label="' + t[2] + '" title="' + t[2] + '"><div class="rxs-fl">' + window.RxFlameAnim.full() + '</div></div>'
      : html(n, loggedIn);
    return fl + '<div class="rxfl-tx"><b>' + n + '</b><strong>hari beruntun</strong><small>' + note(n, loggedIn) + '</small></div>';
  }
  window.RxFlame = { tier: tier, html: html, row: row, note: note, tiers: T };
})();
