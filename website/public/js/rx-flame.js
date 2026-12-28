/* RIXALYS FLAME: warna & animasi api STREAK (dipakai profil sendiri dan profil orang lain).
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
      /* kartu streak di profil: api di kiri, teks tersusun rapi di kanan */
      '.pp-sheet .pp-fire,.pp-fire{display:flex;align-items:center;gap:20px;margin:14px 20px 0;padding:16px 18px 16px 12px;border:1px solid rgba(139,92,246,.24);border-radius:20px;background:linear-gradient(135deg,rgba(139,92,246,.12),rgba(34,211,238,.04));backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);overflow:hidden;box-sizing:border-box}' +
      'div.pp-fire .rxfl{font-size:3.6rem}' +
      '.rxfl-tx{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:6px}' +
      '.rxfl-top{display:flex;align-items:baseline;flex-wrap:wrap;column-gap:8px;row-gap:0;max-width:100%}' +
      '.rxfl-tx b{font-size:2rem;font-weight:800;line-height:1.1;letter-spacing:-.02em;color:#fff;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}' +
      '.rxfl-tx strong{font-size:.95rem;font-weight:700;color:#d6d4e6;white-space:nowrap}' +
      '.rxfl-chip{display:inline-flex;align-items:center;max-width:100%;padding:4px 11px;border-radius:999px;font-size:.74rem;font-weight:700;line-height:1.2;color:#fff;background:color-mix(in srgb,var(--fc,#9ca3af) 22%,transparent);border:1px solid color-mix(in srgb,var(--fc,#9ca3af) 55%,transparent);white-space:nowrap}' +
      '.rxfl-tx small{font-size:.78rem;line-height:1.4;color:#8d8aa3}' +
      'div.pp-fire .rxs-hero.rxs-mini{margin:0 8px 0 14px}' +
      '@media(max-width:380px){.pp-fire{gap:14px;padding:14px 14px 14px 8px}.pp-fire .rxfl{font-size:2.8rem}.rxfl-tx b{font-size:1.7rem}div.pp-fire .rxs-hero.rxs-mini{margin:0 4px 0 10px}}' +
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
  /* isi kartu streak: api besar, angka, "hari beruntun", chip tingkat, keterangan */
  function fmt(n) { try { return n.toLocaleString('id-ID'); } catch (e) { return String(n); } }
  function row(days, loggedIn) {
    css(); /* gaya kartu harus selalu terpasang, juga saat memakai api animasi beranda */
    var n = Math.max(0, Math.floor(Number(days) || 0));
    if (loggedIn === false) n = 0;
    var t = tier(n, loggedIn);
    /* api yang sama persis dengan kartu Streak di beranda (RxFlameAnim + warna tingkat); cadangan: api sederhana */
    var fl = (window.RxFlameAnim && window.RxFlameAnim.full)
      ? '<div class="rxs-hero rxs-mini" data-tier="' + t[1] + '" style="--fc:' + t[3] + ';--fg:' + t[4] + '" role="img" aria-label="' + t[2] + '" title="' + t[2] + '"><div class="rxs-fl">' + window.RxFlameAnim.full() + '</div></div>'
      : html(n, loggedIn);
    var full = note(n, loggedIn), parts = full.split(' · '), chip = parts[0], rest = parts.slice(1).join(' · ');
    if (parts.length < 2) { chip = loggedIn === false || n < 1 ? '' : t[2]; rest = full; }
    return fl + '<div class="rxfl-tx" style="--fc:' + t[3] + '"><div class="rxfl-top"><b>' + fmt(n) + '</b><strong>hari beruntun</strong></div>' +
      (chip ? '<span class="rxfl-chip">' + chip + '</span>' : '') + (rest ? '<small>' + rest + '</small>' : '') + '</div>';
  }
  window.RxFlame = { tier: tier, html: html, row: row, note: note, tiers: T };
})();
