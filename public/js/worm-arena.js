/* =====================================================================
   WORM ZONE — js/worm-arena.js
   Game cacing ala Worms Zone untuk RYNTAX Tools (Android-first, juga jalan di PC).
   - OFFLINE : lawan bot AI (Pemula / Normal / Sulit / Brutal), tanpa internet.
   - ONLINE  : multiplayer real-time lewat Supabase Realtime (Broadcast + Presence),
               auto-matchmaking, bot otomatis diganti pemain / kembali mengisi slot.
   - Nama pemain = profil RYNTAX Tools (RT.auth.me()). Tidak mengubah fitur lama:
     file ini hanya memanggil registerGame() seperti games-baru.js.
   Tuning jaringan ada di objek CFG di bawah.
   ===================================================================== */
(function () {
  'use strict';
  if (typeof registerGame !== 'function') return;

  /* ---------------- Konfigurasi ---------------- */
  const CFG = {
    WORLD_R: 5200,        // radius arena (px dunia) — 2x lebih lebar dari versi lama
    SLOTS: 32,            // total cacing per arena (pemain + bot)
    ROOM_SLOTS: 12,       // total cacing di Private Room bila bot pengisi menyala
    MAX_HUMANS: 12,       // maks pemain asli per lobby
    STATIC_FOOD: 2400,    // makanan tetap per arena
    FOOD_CELL: 260,       // ukuran sel grid makanan (px dunia)
    MAXSEG: 200,          // maks ruas tubuh yang digambar
    MASS_MAX: 500000,     // batas ukuran tubuh (massa ~ skor/10, jadi skor maks ~5 juta)
    R_MIN: 10.5,          // jari-jari tubuh saat baru lahir
    R_MAX: 64,            // batas ketebalan tubuh
    R_K: 60,              // makin besar = makin lambat menebal (kurva logaritmik)
    SPAWN_SHIELD: 3.0,    // detik kebal setelah respawn
    BOOST_COST: 0.9,      // massa/detik saat boost (dasar, kecil)
    BOOST_COST_K: 0.0004, // tambahan biaya massa sebanding ukuran tubuh (per detik)
    BOOST_COST_MAX: 30,   // batas atas biaya massa/detik agar cacing raksasa tidak terkuras
    BOOST_SCORE: 6,       // skor/detik yang terpakai saat boost (dasar, sedikit)
    BOOST_SCORE_K: 0.0012,// tambahan biaya skor sebanding skor (per detik)
    BOOST_SCORE_MAX: 90,  // batas atas skor terpakai per detik
    BOOST_MIN: 12,        // massa minimum agar boleh boost
    NET_HZ_MAX: 10,        // turun otomatis bila pemain banyak (lihat netTick)       // frekuensi kirim posisi (turun otomatis bila pemain banyak)
    PU_COUNT: 48,         // titik power-up per arena (tipe dibagi rata)
    PU_BACK: [14, 24],    // detik sampai power-up muncul lagi
    MAGNET_R: 230,        // jangkauan magnet (px dunia)
    SPEED_MULT: 1.32,     // pengali kecepatan power-up Speed
    GOLD_COUNT: 14,       // jumlah golden food langka per arena
    GOLD_VALUE: 10,       // nilai golden food (makanan biasa 0.5-3) -> skor x10
    GOLD_BACK: [45, 75],  // detik sampai golden food muncul lagi
    EV_FIRST: [18, 30],   // detik sampai Arena Event pertama
    EV_GAP: [42, 75],     // jeda antar Arena Event (detik)
    KF_LIFE: 5500,        // ms baris kill feed tampil
    DIR_CHANNEL: 'rx-worm-dir-v2',
    LOBBY_PREFIX: 'rx-worm-lobby2-',
    SB_URL: 'https://wgmblihbgvxyobxtdvxa.supabase.co',
    SB_KEY: 'sb_publishable_4A8Sk-kNCe2g0AfVzidVUg_8lXwNDnQ'
  };
  const R = CFG.WORLD_R, TAU = Math.PI * 2;

  /* tebal tubuh: cepat terasa di awal, lalu melambat mendekati batas R_MAX */
  const bodyR = m => CFG.R_MIN + (CFG.R_MAX - CFG.R_MIN) * Math.min(1, Math.log(1 + Math.max(0, m - 10) / CFG.R_K) / Math.log(1 + (CFG.MASS_MAX - 10) / CFG.R_K));

  /* ---------------- Mode bot offline ----------------
     skill = ketepatan menghindar & bidikan, hunt/flee = peluang memburu/kabur per keputusan,
     boost = boleh ngebut, coil = melingkari mangsa kecil, player = <1 berarti lebih mengincar pemain,
     big = [jumlah, massa min, massa maks] cacing besar */
  const BOT_MODES = [
    { n: 'Pemula', d: 'Bot santai: hanya cari makan, tidak memburu.', skill: 0.22, count: 14, hunt: 0, flee: 0, boost: false, coil: false, player: 1, big: [3, 10100, 22000], mid: [1010, 2500] },
    { n: 'Normal', d: 'Bot sesekali memburu dan kabur dari yang lebih besar.', skill: 0.55, count: 18, hunt: 0.35, flee: 0.6, boost: false, coil: false, player: 1, big: [4, 10100, 26000], mid: [1010, 3500] },
    { n: 'Sulit', d: 'Bot aktif memotong jalur dan memakai boost.', skill: 0.8, count: 22, hunt: 0.75, flee: 0.9, boost: true, coil: false, player: 0.85, big: [4, 10100, 30000], mid: [1010, 4500] },
    { n: 'Brutal', d: 'Bot agresif, mengincarmu, dan bisa melingkari mangsa.', skill: 1, count: 26, hunt: 1, flee: 1, boost: true, coil: true, player: 0.5, big: [5, 10100, 36000], mid: [1010, 6000] }
  ];
  const BOT_ONLINE = { skill: 0.82, hunt: 0.8, flee: 1, boost: true, coil: false, player: 1, big: [0, 0, 0] };

  /* ---------------- Power-up ----------------
     Indeks tipe = posisi bit pada s.fx (bitmask efek aktif, ikut dikirim lewat jaringan). */
  const FX_MAG = 1, FX_SHD = 2, FX_SPD = 4, FX_DBL = 8;
  const PU = [
    { id: 'magnet', n: 'MAGNET', c: '#f43f5e', dur: 10, d: 'Tarik makanan di sekitar' },
    { id: 'shield', n: 'SHIELD', c: '#38bdf8', dur: 7, d: 'Kebal tabrakan & dinding' },
    { id: 'speed', n: 'SPEED', c: '#22c55e', dur: 7, d: 'Lari lebih cepat gratis' },
    { id: 'double', n: 'SKOR x2', c: '#facc15', dur: 12, d: 'Semua poin dobel' }
  ];
  /* ikon = path SVG 24x24 (dipakai kanvas via Path2D dan HUD via <svg>) */
  const PU_PATH = [
    'M4 4h5v8a3 3 0 0 0 6 0V4h5v8a8 8 0 0 1-16 0z',
    'M12 2l8 3v6c0 5-3.4 9.2-8 11-4.6-1.8-8-6-8-11V5z',
    'M13 2L4 14h6l-1 8 9-12h-6z',
    ''
  ];
  const PU_TIPS = 'M4 4h5v4H4zM15 4h5v4h-5z';
  function puSvg(k, sz) {
    const col = PU[k].c;
    const inner = k === 0 ? '<path d="' + PU_PATH[0] + '" fill="' + col + '"/><path d="' + PU_TIPS + '" fill="#fff"/>'
      : k === 3 ? '<text x="12" y="17.5" text-anchor="middle" font-size="15" font-weight="900" font-family="system-ui,sans-serif" fill="' + col + '">x2</text>'
      : '<path d="' + PU_PATH[k] + '" fill="' + col + '"/>';
    return '<svg viewBox="0 0 24 24" width="' + sz + '" height="' + sz + '" aria-hidden="true">' + inner + '</svg>';
  }

  /* ---------------- Util ---------------- */
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[(Math.random() * a.length) | 0];
  const angDiff = (to, from) => { let d = (to - from) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return d; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function mulberry(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  const rid = n => { let s = ''; const c = 'abcdefghjkmnpqrstuvwxyz23456789'; for (let i = 0; i < n; i++) s += c[(Math.random() * c.length) | 0]; return s; };
  const LS = {
    get(k, d) { try { const v = localStorage.getItem('rx-worm-' + k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('rx-worm-' + k, v); } catch (e) { /* */ } }
  };

  /* ---------------- Achievement & Tantangan Harian ----------------
     Disimpan di perangkat (localStorage). Engine memanggil Ach.ev()/Ach.live()/Ach.life();
     UI (menu & toast di game) berlangganan lewat Ach.listen(). Metrik:
       kumulatif : tk kill, tg golden food, tgf peti hadiah, tp power-up, tm pertandingan, tt detik main,
                   om match online publik, rm match Private Room, mk triple kill, rp rampage
       rekor     : bs skor terbaik, bl panjang terbaik, bt hidup terlama (detik), bk kill terbanyak 1 nyawa, bx skor terbaik lawan bot Brutal */
  const ACH = [
    { id: 'k1', n: 'Gigitan Pertama', d: 'Kalahkan 1 lawan', m: 'tk', g: 1, p: 10, c: '#f87171', i: 'fa-crosshairs' },
    { id: 'k2', n: 'Pemburu', d: 'Kalahkan 25 lawan', m: 'tk', g: 25, p: 25, c: '#fb923c', i: 'fa-skull', t: 'Pemburu' },
    { id: 'k3', n: 'Predator', d: 'Kalahkan 100 lawan', m: 'tk', g: 100, p: 60, c: '#ef4444', i: 'fa-skull-crossbones', t: 'Predator' },
    { id: 'k4', n: 'Malaikat Maut', d: 'Kalahkan 500 lawan', m: 'tk', g: 500, p: 150, c: '#a855f7', i: 'fa-ghost', t: 'Malaikat Maut' },
    { id: 'm1', n: 'Triple Kill', d: 'Raih 3 eliminasi beruntun dalam 4 detik', m: 'mk', g: 1, p: 30, c: '#fb923c', i: 'fa-fire' },
    { id: 'm2', n: 'Rampage!', d: 'Raih 4 eliminasi beruntun', m: 'rp', g: 1, p: 50, c: '#f43f5e', i: 'fa-fire-flame-curved', t: 'Rampage' },
    { id: 'g1', n: 'Pemburu Emas', d: 'Makan 10 Golden Food', m: 'tg', g: 10, p: 20, c: '#facc15', i: 'fa-coins' },
    { id: 'g2', n: 'Raja Emas', d: 'Makan 60 Golden Food', m: 'tg', g: 60, p: 60, c: '#fbbf24', i: 'fa-crown', t: 'Raja Emas' },
    { id: 'f1', n: 'Pemburu Hadiah', d: 'Rebut 3 Peti Hadiah Spesial', m: 'tgf', g: 3, p: 25, c: '#f472b6', i: 'fa-gift' },
    { id: 'p1', n: 'Si Penyerap', d: 'Ambil 25 power-up', m: 'tp', g: 25, p: 25, c: '#22c55e', i: 'fa-bolt' },
    { id: 'l1', n: 'Cacing Besar', d: 'Capai panjang 80 dalam sekali main', m: 'bl', g: 80, p: 20, c: '#34d399', i: 'fa-ruler-horizontal' },
    { id: 'l2', n: 'Naga Raksasa', d: 'Capai panjang 220 dalam sekali main', m: 'bl', g: 220, p: 70, c: '#2dd4bf', i: 'fa-dragon', t: 'Naga Raksasa' },
    { id: 's1', n: 'Seribu Poin', d: 'Capai skor 1.000 dalam sekali main', m: 'bs', g: 1000, p: 20, c: '#38bdf8', i: 'fa-star' },
    { id: 's2', n: 'Skor Legendaris', d: 'Capai skor 6.000 dalam sekali main', m: 'bs', g: 6000, p: 80, c: '#60a5fa', i: 'fa-trophy', t: 'Legenda Arena' },
    { id: 't1', n: 'Penyintas', d: 'Bertahan hidup 2 menit', m: 'bt', g: 120, p: 20, c: '#a3e635', i: 'fa-stopwatch' },
    { id: 't2', n: 'Tak Terkalahkan', d: 'Bertahan hidup 7 menit', m: 'bt', g: 420, p: 70, c: '#84cc16', i: 'fa-shield-halved', t: 'Tak Terkalahkan' },
    { id: 'v1', n: 'Veteran', d: 'Mainkan 30 pertandingan', m: 'tm', g: 30, p: 50, c: '#94a3b8', i: 'fa-medal', t: 'Veteran' },
    { id: 'o1', n: 'Pemain Online', d: 'Selesaikan 5 match online publik', m: 'om', g: 5, p: 40, c: '#60a5fa', i: 'fa-globe' },
    { id: 'r1', n: 'Sobat Mabar', d: 'Selesaikan 3 match di Private Room', m: 'rm', g: 3, p: 40, c: '#c084fc', i: 'fa-user-group', t: 'Sobat Mabar' },
    { id: 'lv', n: 'Master Bot', d: 'Capai skor 2.000 melawan bot Brutal', m: 'bx', g: 2000, p: 100, c: '#fde047', i: 'fa-robot', t: 'Master Bot' }
  ];
  const ACH_RANKS = [[0, 'Rekrut'], [60, 'Prajurit'], [160, 'Pemburu'], [320, 'Elite'], [520, 'Master'], [760, 'Legenda']];
  const CUM = { tk: 1, tg: 1, tgf: 1, tp: 1, tm: 1, tt: 1, om: 1, rm: 1, mk: 1, rp: 1 };
  const DAILY_POOL = [
    { m: 'tk', g: [3, 5, 8], l: 'Kalahkan {g} lawan' },
    { m: 'tg', g: [2, 4, 6], l: 'Makan {g} Golden Food' },
    { m: 'tp', g: [3, 6, 9], l: 'Ambil {g} power-up' },
    { m: 'bs', g: [500, 1000, 1800], l: 'Capai skor {g} dalam sekali main' },
    { m: 'bl', g: [40, 70, 110], l: 'Capai panjang {g} dalam sekali main' },
    { m: 'bt', g: [60, 100, 160], l: 'Bertahan hidup {g} detik' },
    { m: 'tm', g: [2, 3, 5], l: 'Mainkan {g} pertandingan' },
    { m: 'tgf', g: [1, 1, 2], l: 'Rebut {g} Peti Hadiah' }
  ];
  const DAILY_PTS = [15, 25, 40];
  const Ach = (function () {
    let A = null, DONE = null, PTS = 0, TITLE = '', DAY = null, saveT = 0;
    const subs = [];
    const dayKey = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    function load() {
      A = {}; DONE = {}; PTS = 0; TITLE = '';
      try {
        const o = JSON.parse(LS.get('ach', '{}')) || {};
        if (o.a) for (const k in o.a) if (typeof o.a[k] === 'number' && isFinite(o.a[k]) && o.a[k] >= 0) A[k] = o.a[k];
        if (o.done) for (const k in o.done) if (ACH.some(a => a.id === k)) DONE[k] = o.done[k] || 1;
        PTS = Math.max(0, +o.pts || 0); TITLE = typeof o.title === 'string' ? o.title : '';
        const d = JSON.parse(LS.get('daily', 'null'));
        if (d && d.d === dayKey() && d.v && d.k) DAY = d;
      } catch (e) { /* */ }
      daily();
    }
    function ensure() { if (!A) load(); else if (!DAY || DAY.d !== dayKey()) daily(); }
    function daily() {
      const k = dayKey();
      if (DAY && DAY.d === k) return;
      const rg = mulberry(hashStr('worm-daily-' + k)), idx = DAILY_POOL.map((_, i) => i);
      for (let i = idx.length - 1; i > 0; i--) { const j = (rg() * (i + 1)) | 0; const t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
      const pick3 = idx.slice(0, 3).map((pi, lv) => { const P = DAILY_POOL[pi]; return { m: P.m, g: P.g[lv], l: P.l.replace('{g}', String(P.g[lv]).replace(/\B(?=(\d{3})+(?!\d))/g, '.')), p: DAILY_PTS[lv] }; });
      DAY = { d: k, k: pick3, v: {}, done: {} };
      persist(true);
    }
    function persist(now) {
      if (now) { clearTimeout(saveT); saveT = 0; LS.set('ach', JSON.stringify({ a: A, done: DONE, pts: PTS, title: TITLE })); LS.set('daily', JSON.stringify(DAY)); return; }
      if (!saveT) saveT = setTimeout(() => { saveT = 0; persist(true); }, 1500);
    }
    function emit(u) { for (let i = 0; i < subs.length; i++) { try { subs[i](u); } catch (e) { /* */ } } }
    function check() {
      for (let i = 0; i < ACH.length; i++) {
        const a = ACH[i]; if (DONE[a.id]) continue;
        if ((A[a.m] || 0) >= a.g) { DONE[a.id] = Date.now(); PTS += a.p; persist(true); emit({ kind: 'ach', a: a, n: a.n }); }
      }
      for (let i = 0; i < DAY.k.length; i++) {
        const c = DAY.k[i]; if (DAY.done[i]) continue;
        if ((DAY.v[c.m] || 0) >= c.g) { DAY.done[i] = 1; PTS += c.p; persist(true); emit({ kind: 'daily', c: c, n: c.l }); }
      }
    }
    function put(m, n) {
      if (CUM[m]) { A[m] = (A[m] || 0) + n; DAY.v[m] = (DAY.v[m] || 0) + n; }
      else { if (n > (A[m] || 0)) A[m] = n; if (n > (DAY.v[m] || 0)) DAY.v[m] = n; }
    }
    return {
      listen(fn) { subs.push(fn); return () => { const i = subs.indexOf(fn); if (i >= 0) subs.splice(i, 1); }; },
      ev(m, n) { ensure(); put(m, n == null ? 1 : n); check(); persist(false); },
      /* dipanggil tiap ~200 ms selama hidup: rekor 1 nyawa ikut dihitung langsung (achievement terbuka di tengah main) */
      live(st) {
        ensure(); const b = Math.floor(st.best || 0), l = st.maxLen | 0, t = Math.floor(st.dur || 0), k = st.kills | 0;
        if (b <= (A.bs || 0) && l <= (A.bl || 0) && t <= (A.bt || 0) && k <= (A.bk || 0) && b <= (DAY.v.bs || 0) && l <= (DAY.v.bl || 0) && t <= (DAY.v.bt || 0)) return;
        put('bs', b); put('bl', l); put('bt', t); put('bk', k); check(); persist(false);
      },
      /* satu nyawa selesai */
      life(st, ctx) {
        if (!st || (st.dur || 0) < 2) return; ensure();
        put('tm', 1); put('tt', Math.floor(st.dur)); put('bs', Math.floor(st.best || 0)); put('bl', st.maxLen | 0); put('bt', Math.floor(st.dur)); put('bk', st.kills | 0);
        if (ctx && ctx.room) put('rm', 1); else if (ctx && ctx.online) put('om', 1);
        check(); persist(true);
      },
      flush() { if (A) persist(true); },
      state() {
        ensure();
        const rows = ACH.map(a => ({ a: a, v: Math.min(a.g, Math.floor(A[a.m] || 0)), done: !!DONE[a.id] }));
        const drows = DAY.k.map((c, i) => ({ c: c, v: Math.min(c.g, Math.floor(DAY.v[c.m] || 0)), done: !!DAY.done[i] }));
        let rk = ACH_RANKS[0], nx = null; for (let i = 0; i < ACH_RANKS.length; i++) { if (PTS >= ACH_RANKS[i][0]) { rk = ACH_RANKS[i]; nx = ACH_RANKS[i + 1] || null; } }
        return { rows: rows, daily: drows, pts: PTS, done: rows.filter(r => r.done).length, total: ACH.length, rank: rk[1], rankMin: rk[0], next: nx, title: TITLE, tr: Math.max(0, 86400 - ((Date.now() - new Date().setHours(0, 0, 0, 0)) / 1000 | 0)) };
      },
      setTitle(t) { ensure(); TITLE = t || ''; persist(true); },
      title() { ensure(); return TITLE; }
    };
  })();

  /* ---------------- Arena Event & Statistik: data ---------------- */
  const EV_FEAST = 0, EV_GIFT = 1, EV_RUSH = 2;
  const EVT = [
    { id: 'feast', n: 'ZONA MAKANAN MELIMPAH', s: 'Masuk zona hijau & makan sepuasnya!', c: '#34d399', dur: 30, r: 470 },
    { id: 'gift', n: 'HADIAH SPESIAL', s: 'Rebut peti hadiah sebelum yang lain!', c: '#f472b6', dur: 40, r: 0 },
    { id: 'rush', n: 'HUJAN EMAS', s: 'Koin emas bernilai besar di zona kuning!', c: '#facc15', dur: 26, r: 400 }
  ];
  const EV_SVG = [
    '<circle cx="8" cy="9" r="4" fill="#34d399"/><circle cx="16" cy="8" r="3.2" fill="#a7f3d0"/><circle cx="13" cy="16" r="4.4" fill="#10b981"/>',
    '<rect x="4" y="10" width="16" height="10" rx="2" fill="#f472b6"/><rect x="3" y="7" width="18" height="4" rx="1.5" fill="#f9a8d4"/><rect x="10.8" y="7" width="2.4" height="13" fill="#fde047"/><path d="M12 7C9 7 7.5 3.5 10 3.5c1.8 0 2 3.5 2 3.5s.2-3.5 2-3.5c2.5 0 1 3.5-2 3.5z" fill="#fde047"/>',
    '<circle cx="12" cy="12" r="9" fill="#fbbf24" stroke="#92400e" stroke-width="1.6"/><path d="M12 6.5l1.7 3.6 3.9.4-2.9 2.6.8 3.9L12 15l-3.5 2 .8-3.9-2.9-2.6 3.9-.4z" fill="#fff7c2"/>'
  ];
  const evSvg = (k, sz) => '<svg viewBox="0 0 24 24" width="' + sz + '" height="' + sz + '" aria-hidden="true">' + EV_SVG[k] + '</svg>';
  const fmtTime = s => { s = Math.max(0, Math.floor(s) || 0); const m = (s / 60) | 0, r = s % 60; return m + ':' + (r < 10 ? '0' : '') + r; };
  /* Rekor pribadi (disimpan di perangkat). commitRec dipanggil sekali per "nyawa" saat selesai. */
  const REC0 = { score: 0, len: 0, kills: 0, time: 0, games: 0, tkills: 0, ttime: 0, gifts: 0 };
  function loadRec() {
    const r = Object.assign({}, REC0);
    try { const o = JSON.parse(LS.get('rec', '{}')) || {}; for (const k in REC0) if (typeof o[k] === 'number' && isFinite(o[k]) && o[k] >= 0) r[k] = o[k]; } catch (e) { /* */ }
    return r;
  }
  function commitRec(st) {
    const r = loadRec(), nw = { score: false, len: false, kills: false, time: false };
    const sc = Math.floor(st.best || 0), ln = st.maxLen | 0, kl = st.kills | 0, tm = Math.floor(st.dur || 0);
    if (tm < 2) return { rec: r, nw: nw };                      /* nyawa yang terlalu singkat tidak dihitung */
    if (sc > r.score) { r.score = sc; nw.score = true; }
    if (ln > r.len) { r.len = ln; nw.len = true; }
    if (kl > r.kills) { r.kills = kl; nw.kills = true; }
    if (tm > r.time) { r.time = tm; nw.time = true; }
    r.games++; r.tkills += kl; r.ttime += tm; r.gifts += st.gifts | 0;
    LS.set('rec', JSON.stringify(r));
    return { rec: r, nw: nw };
  }
  function recChips(rc, nw) {
    const it = [['SKOR', Math.floor(rc.score), nw.score], ['PANJANG', Math.floor(rc.len), nw.len], ['ELIMINASI', rc.kills, nw.kills], ['DURASI', fmtTime(rc.time), nw.time]];
    return it.map(a => '<div' + (a[2] ? ' class="nw"' : '') + '><small>' + a[0] + '</small><b>' + a[1] + '</b>' + (a[2] ? '<em>BARU!</em>' : '') + '</div>').join('');
  }

  /* ---------------- Skin, warna, nama ---------------- */
  const SKINS = [
    { n: 'Neon', a: '#22d3ee', b: '#0891b2' }, { n: 'Racun', a: '#a3e635', b: '#4d7c0f' },
    { n: 'Plasma', a: '#e879f9', b: '#a21caf' }, { n: 'Magma', a: '#fb923c', b: '#c2410c' },
    { n: 'Emas', a: '#fde047', b: '#ca8a04' }, { n: 'Kobra', a: '#a78bfa', b: '#5b21b6' },
    { n: 'Darah', a: '#f87171', b: '#b91c1c' }, { n: 'Laut', a: '#2dd4bf', b: '#0f766e' },
    { n: 'Permen', a: '#f9a8d4', b: '#db2777' }, { n: 'Perak', a: '#e2e8f0', b: '#64748b' }
  ];
  const FOOD_COLORS = ['#fb7185', '#fbbf24', '#34d399', '#38bdf8', '#a78bfa', '#f472b6', '#fb923c', '#a3e635'];
  const BOT_A = ['Naga', 'Kobra', 'Viper', 'Piton', 'Mamba', 'Cacing', 'Ular', 'Sang', 'Si', 'Bayu', 'Raja', 'Kilat', 'Badai', 'Bara', 'Gesit', 'Garang', 'Sakti', 'Taring'];
  const BOT_B = ['Kilat', 'Hitam', 'Merah', 'Sakti', 'Liar', 'Petir', 'Bayangan', 'Racun', 'Api', 'Malam', 'Baja', 'Gembul', 'Jago', 'Lincah', 'Perkasa', 'Cepat', 'Tangguh', 'Bandel'];
  function botName() {
    const r = Math.random(), a = pick(BOT_A), b = pick(BOT_B);
    let n = r < 0.4 ? a + ' ' + b : r < 0.7 ? a + b + ((Math.random() * 90 + 9) | 0) : a + '_' + b;
    return n.slice(0, 16);
  }
  function hex2rgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function shade(h, f) { const c = hex2rgb(h); const t = f < 0 ? 0 : 255, p = Math.abs(f); return 'rgb(' + Math.round((t - c[0]) * p + c[0]) + ',' + Math.round((t - c[1]) * p + c[1]) + ',' + Math.round((t - c[2]) * p + c[2]) + ')'; }
  function rgba(h, a) { const c = hex2rgb(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

  /* ---------------- Sprite cache (ringan untuk Android) ---------------- */
  const spr = new Map(); const FSPR = [];
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  /* bola tubuh 3D: cahaya kiri-atas, sisi gelap kanan-bawah, rim-light neon, kilap spekular (96px agar tajam di layar HD) */
  function bodySprite(col, alt) {
    const key = 'b' + col + (alt ? 'a' : ''); let c = spr.get(key); if (c) return c;
    const S = 96, M = S / 2; c = mk(S, S); const x = c.getContext('2d');
    const base = alt ? shade(col, 0.18) : col;
    let g = x.createRadialGradient(M * 0.76, M * 0.66, 3, M, M, M * 0.97);
    g.addColorStop(0, shade(base, 0.72)); g.addColorStop(0.2, shade(base, 0.34)); g.addColorStop(0.5, base); g.addColorStop(0.86, shade(base, -0.5)); g.addColorStop(1, shade(base, -0.7));
    x.fillStyle = g; x.beginPath(); x.arc(M, M, 45, 0, TAU); x.fill();
    g = x.createRadialGradient(M * 0.82, M * 0.8, M * 0.3, M, M, 45);
    g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.62, rgba(col, 0)); g.addColorStop(1, rgba(col, 0.62));
    x.fillStyle = g; x.beginPath(); x.arc(M, M, 45, 0, TAU); x.fill();
    g = x.createRadialGradient(M * 0.7, M * 0.6, 0, M * 0.7, M * 0.6, 15);
    g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(0.5, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.ellipse(M * 0.7, M * 0.6, 15, 10, -0.7, 0, TAU); x.fill();
    x.strokeStyle = 'rgba(0,0,0,.42)'; x.lineWidth = 3; x.beginPath(); x.arc(M, M, 45, 0, TAU); x.stroke();
    spr.set(key, c); return c;
  }
  /* cache langsung per warna (tanpa penggabungan string tiap frame -> tidak membebani GC di Android) */
  const GL = new Map(), FD = new Map(), SPK = new Map(), PUSP = [];
  function glowSprite(col) {
    let c = GL.get(col); if (c) return c;
    c = mk(64, 64); const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
    g.addColorStop(0, rgba(col, 0.55)); g.addColorStop(0.5, rgba(col, 0.18)); g.addColorStop(1, rgba(col, 0));
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); GL.set(col, c); return c;
  }
  function foodSprite(col) {
    let c = FD.get(col); if (c) return c;
    c = mk(48, 48); const x = c.getContext('2d');
    let g = x.createRadialGradient(24, 24, 1, 24, 24, 24);
    g.addColorStop(0, rgba(col, 0.7)); g.addColorStop(0.45, rgba(col, 0.22)); g.addColorStop(1, rgba(col, 0));
    x.fillStyle = g; x.fillRect(0, 0, 48, 48);
    g = x.createRadialGradient(21, 21, 1, 24, 24, 9);
    g.addColorStop(0, '#fff'); g.addColorStop(0.35, col); g.addColorStop(1, shade(col, -0.35));
    x.fillStyle = g; x.beginPath(); x.arc(24, 24, 8.5, 0, TAU); x.fill();
    x.fillStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.arc(21.2, 21, 1.9, 0, TAU); x.fill();
    FD.set(col, c); return c;
  }
  /* bayangan lembut di lantai arena (kesan kedalaman 3D) */
  function shadowSprite() {
    let c = spr.get('shd0'); if (c) return c;
    c = mk(48, 48); const x = c.getContext('2d'), g = x.createRadialGradient(24, 24, 2, 24, 24, 24);
    g.addColorStop(0, 'rgba(0,4,12,.30)'); g.addColorStop(0.6, 'rgba(0,4,12,.16)'); g.addColorStop(1, 'rgba(0,4,12,0)');
    x.fillStyle = g; x.fillRect(0, 0, 48, 48); spr.set('shd0', c); return c;
  }
  /* debu cahaya melayang: ~40 titik kecil bertingkat parallax (jauh lebih hemat daripada mengisi seluruh layar tiap frame) */
  function dustSprite() {
    let c = spr.get('dust'); if (c) return c;
    c = mk(64, 64); const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(190,232,255,.95)'); g.addColorStop(0.25, 'rgba(150,215,255,.4)'); g.addColorStop(1, 'rgba(150,215,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); spr.set('dust', c); return c;
  }
  const DUST = (function () {
    const rg = mulberry(77), a = [], ks = [0.55, 1.0, 1.5];
    for (let i = 0; i < 40; i++) { const k = ks[i % 3]; a.push({ u: rg(), v: rg(), k: k, s: (4 + rg() * 7) * (0.7 + k * 0.7), a: 0.22 + rg() * 0.3, vx: (rg() - 0.5) * 14, vy: 4 + rg() * 8 }); }
    return a;
  })();
  function bgTile() {
    let c = spr.get('bg'); if (c) return c;
    c = mk(160, 160); const x = c.getContext('2d');
    x.fillStyle = 'rgba(0,0,0,0)'; x.clearRect(0, 0, 160, 160);
    x.strokeStyle = 'rgba(120,190,255,.085)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(0, 0); x.lineTo(160, 0); x.moveTo(0, 0); x.lineTo(0, 160); x.stroke();
    x.fillStyle = 'rgba(150,210,255,.16)'; x.beginPath(); x.arc(80, 80, 2.4, 0, TAU); x.fill();
    x.fillStyle = 'rgba(150,210,255,.07)'; x.beginPath(); x.arc(0, 0, 3, 0, TAU); x.arc(160, 0, 3, 0, TAU); x.arc(0, 160, 3, 0, TAU); x.arc(160, 160, 3, 0, TAU); x.fill();
    spr.set('bg', c); return c;
  }
  /* sprite power-up (disk gelap + cincin warna + ikon) */
  const PU_P2D = [];
  function puSprite(k) {
    let c = PUSP[k]; if (c) return c;
    const col = PU[k].c; c = mk(96, 96); const x = c.getContext('2d');
    let g = x.createRadialGradient(48, 48, 8, 48, 48, 48);
    g.addColorStop(0, rgba(col, 0.6)); g.addColorStop(0.55, rgba(col, 0.2)); g.addColorStop(1, rgba(col, 0));
    x.fillStyle = g; x.fillRect(0, 0, 96, 96);
    g = x.createRadialGradient(40, 38, 3, 48, 48, 30); g.addColorStop(0, '#2b3b57'); g.addColorStop(1, '#0b1220');
    x.fillStyle = g; x.beginPath(); x.arc(48, 48, 29, 0, TAU); x.fill();
    x.lineWidth = 4; x.strokeStyle = col; x.stroke();
    x.lineWidth = 1.2; x.strokeStyle = 'rgba(255,255,255,.28)'; x.beginPath(); x.arc(48, 48, 24.5, 0, TAU); x.stroke();
    x.save(); x.translate(48 - 16, 48 - 16); x.scale(32 / 24, 32 / 24);
    if (k === 3) { x.fillStyle = col; x.font = '900 15px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('x2', 12, 12.5); }
    else {
      const p = PU_P2D[k] || (PU_P2D[k] = new Path2D(PU_PATH[k])); x.fillStyle = col; x.fill(p);
      if (k === 0) { x.fillStyle = '#fff'; x.fill(new Path2D(PU_TIPS)); }
      if (k === 1) { x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.moveTo(12, 4.6); x.lineTo(12, 19.2); x.lineTo(6.2, 7.4); x.closePath(); x.fill(); }
    }
    x.restore(); PUSP[k] = c; return c;
  }
  /* golden food: koin emas + bintang, glow lebar */
  function goldSprite() {
    let c = spr.get('gold'); if (c) return c;
    c = mk(128, 128); const x = c.getContext('2d');
    let g = x.createRadialGradient(64, 64, 6, 64, 64, 64);
    g.addColorStop(0, 'rgba(253,224,71,.65)'); g.addColorStop(0.5, 'rgba(250,204,21,.2)'); g.addColorStop(1, 'rgba(250,204,21,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    g = x.createRadialGradient(54, 52, 3, 64, 64, 32); g.addColorStop(0, '#fffbd1'); g.addColorStop(0.45, '#fbbf24'); g.addColorStop(1, '#a16207');
    x.fillStyle = g; x.beginPath(); x.arc(64, 64, 31, 0, TAU); x.fill();
    x.lineWidth = 3.5; x.strokeStyle = '#92400e'; x.stroke();
    x.lineWidth = 1.4; x.strokeStyle = 'rgba(255,251,209,.75)'; x.beginPath(); x.arc(64, 64, 25.5, 0, TAU); x.stroke();
    x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? 8.5 : 19; x[i ? 'lineTo' : 'moveTo'](64 + Math.cos(a) * rr2, 65 + Math.sin(a) * rr2); } x.closePath();
    x.fillStyle = '#fff7c2'; x.fill(); x.lineWidth = 1.5; x.strokeStyle = '#b45309'; x.stroke();
    spr.set('gold', c); return c;
  }
  /* kilau 4 sudut */
  function sparkSprite(col) {
    let c = SPK.get(col); if (c) return c;
    c = mk(40, 40); const x = c.getContext('2d');
    const g = x.createRadialGradient(20, 20, 0, 20, 20, 20); g.addColorStop(0, rgba(col, 0.9)); g.addColorStop(1, rgba(col, 0));
    x.fillStyle = g; x.beginPath(); x.arc(20, 20, 20, 0, TAU); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.moveTo(20, 1); x.quadraticCurveTo(20, 20, 39, 20); x.quadraticCurveTo(20, 20, 20, 39); x.quadraticCurveTo(20, 20, 1, 20); x.quadraticCurveTo(20, 20, 20, 1); x.fill();
    SPK.set(col, c); return c;
  }
  /* gelembung shield */
  function shieldSprite() {
    let c = spr.get('shd'); if (c) return c;
    c = mk(128, 128); const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 20, 64, 64, 60);
    g.addColorStop(0, 'rgba(56,189,248,0)'); g.addColorStop(0.7, 'rgba(56,189,248,.16)'); g.addColorStop(0.93, 'rgba(125,211,252,.55)'); g.addColorStop(1, 'rgba(125,211,252,0)');
    x.fillStyle = g; x.beginPath(); x.arc(64, 64, 62, 0, TAU); x.fill();
    x.strokeStyle = 'rgba(186,230,253,.9)'; x.lineWidth = 2.4; x.beginPath(); x.arc(64, 64, 56, 0, TAU); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 4; x.lineCap = 'round'; x.beginPath(); x.arc(64, 64, 47, Math.PI * 1.08, Math.PI * 1.42); x.stroke();
    spr.set('shd', c); return c;
  }
  /* peti hadiah (Arena Event) */
  function giftSprite() {
    let c = spr.get('gift'); if (c) return c;
    c = mk(128, 128); const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 6, 64, 64, 64);
    g.addColorStop(0, 'rgba(244,114,182,.6)'); g.addColorStop(0.55, 'rgba(244,114,182,.18)'); g.addColorStop(1, 'rgba(244,114,182,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const box = (px, py, w, h, r, c1, c2) => {
      const gg = x.createLinearGradient(px, py, px, py + h); gg.addColorStop(0, c1); gg.addColorStop(1, c2); x.fillStyle = gg;
      x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r); x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath();
      x.fill(); x.lineWidth = 2.5; x.strokeStyle = '#831843'; x.stroke();
    };
    box(34, 62, 60, 40, 5, '#f9a8d4', '#be185d'); box(30, 48, 68, 20, 5, '#fbcfe8', '#db2777');
    x.fillStyle = '#fde047'; x.fillRect(58, 48, 12, 54); x.strokeStyle = '#a16207'; x.lineWidth = 1.5; x.strokeRect(58, 48, 12, 54);
    x.fillStyle = '#facc15'; x.lineWidth = 2;
    x.beginPath(); x.ellipse(52, 42, 13, 8, -0.5, 0, TAU); x.fill(); x.stroke();
    x.beginPath(); x.ellipse(76, 42, 13, 8, 0.5, 0, TAU); x.fill(); x.stroke();
    x.fillStyle = '#fde047'; x.beginPath(); x.arc(64, 46, 6, 0, TAU); x.fill(); x.stroke();
    x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(38, 66, 6, 28);
    spr.set('gift', c); return c;
  }
  /* isi zona event (makanan melimpah / hujan emas) */
  function zoneSprite(col) {
    const key = 'z' + col; let c = spr.get(key); if (c) return c;
    c = mk(256, 256); const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 10, 128, 128, 128);
    g.addColorStop(0, rgba(col, 0.05)); g.addColorStop(0.7, rgba(col, 0.12)); g.addColorStop(0.96, rgba(col, 0.3)); g.addColorStop(1, rgba(col, 0));
    x.fillStyle = g; x.fillRect(0, 0, 256, 256); spr.set(key, c); return c;
  }

  /* =====================================================================
     MESIN GAME
     ===================================================================== */
  function Engine(H) {
    /* H: { cv, mini, ui:{...callbacks}, profile:{name,av}, skin, quality } */
    const cv = H.cv, ctx = cv.getContext('2d', { alpha: false, desynchronized: true });
    const mctx = H.mini.getContext('2d');
    const ui = H.ui;
    let alive = true, raf = 0, lastT = performance.now(), W = 300, Hh = 200, dpr = 1;
    const lowEnd = !!((navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4));
    const autoStart = lowEnd ? 1 : 0;                 /* perangkat kelas bawah: mulai di resolusi 1.5x, bukan 2x */
    let qLevel = autoStart, qAuto = true;
    let gfx = null;                                   /* null = Otomatis; selain itu pilihan Mode performa (rx-gfx.js) */
    const FX = { glow: true, shadow: true, dust: true, grid: true, wave: true };
    function syncFx() {
      FX.glow = gfx ? gfx.glow : qLevel === 0; FX.shadow = gfx ? gfx.shadow : qLevel === 0; FX.dust = gfx ? gfx.dust : qLevel === 0;
      FX.grid = gfx ? gfx.grid : qLevel < 2; FX.wave = gfx ? gfx.wave : qLevel < 2;
    }
    let frameEma = 16, autoCap = 0, lowCount = 0, slowCount = 0, fastCount = 0, qFast = 0, qBlock = 0, qUpAt = 0, lastRaf = 0, rafEma = 16.7;

    /* ---------- state ---------- */
    const G = {
      mode: 'offline', online: false, running: false, paused: false,
      snakes: new Map(), list: [], me: null, time: 0,
      botMode: 1, bm: BOT_ONLINE,
      dyn: [], parts: [], floats: [], feed: [], rings: [], pulls: [], kf: [],
      cam: { x: 0, y: 0, z: 0.9, lx: 0, ly: 0, k: 0 }, shake: 0,
      stats: newStats(),
      sid: '', host: false, hostSid: '', roster: new Map(),
      dropN: 0, botN: 0, kfN: 0, mk: { t: 0, n: 0 }, room: '', roomBots: 0, roomMax: 0, seenR: null,
      ev: null, evLast: 0                       /* Arena Event aktif & id event terakhir (cegah event yang sudah selesai muncul lagi) */
    };
    /* statistik satu "nyawa": skor terbaik, panjang maks, eliminasi, durasi main (detik, hanya saat hidup) */
    function newStats() { return { t0: performance.now(), best: 0, kills: 0, deadBy: '', dur: 0, maxLen: 10, gifts: 0, gold: 0, done: false, res: null }; }
    const F = {
      x: new Float32Array(CFG.STATIC_FOOD), y: new Float32Array(CFG.STATIC_FOOD), v: new Float32Array(CFG.STATIC_FOOD),
      c: new Uint8Array(CFG.STATIC_FOOD), on: new Uint8Array(CFG.STATIC_FOOD), back: new Float64Array(CFG.STATIC_FOOD),
      g: new Uint8Array(CFG.STATIC_FOOD)            /* 1 = golden food */
    };
    let GOLDS = [];                                   /* indeks golden food (untuk minimap) */
    const PWN = CFG.PU_COUNT;
    const PW = { x: new Float32Array(PWN), y: new Float32Array(PWN), t: new Uint8Array(PWN), on: new Uint8Array(PWN), back: new Float64Array(PWN) };
    const NEAR_MAX = 1400;
    const near = { x: new Float32Array(NEAR_MAX), y: new Float32Array(NEAR_MAX), r: new Float32Array(NEAR_MAX), n: 0 };
    /* grid makanan tetap: pencarian & render hanya menyentuh sel di sekitar */
    const GC = CFG.FOOD_CELL, GN = Math.ceil(2 * R / GC) + 1; let gridHead = new Int32Array(GN * GN), gridNext = new Int32Array(CFG.STATIC_FOOD);
    const gcell = v => clamp(((v + R) / GC) | 0, 0, GN - 1);
    let sndOn = H.sound !== false, actx = null, lastSfx = 0;

    /* ---------- audio ---------- */
    function audio() {
      if (!sndOn) return null;
      if (!actx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; try { actx = new AC(); } catch (e) { return null; } }
      if (actx.state === 'suspended') actx.resume().catch(() => {});
      return actx;
    }
    function tone(f0, f1, dur, type, vol) {
      const a = audio(); if (!a) return;
      try {
        const o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
        o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
        g.gain.setValueAtTime(vol || 0.08, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
      } catch (e) { /* */ }
    }
    function sfx(k) {
      if (!sndOn) return; const now = performance.now();
      if (k === 'eat') { if (now - lastSfx < 70) return; lastSfx = now; tone(520 + Math.random() * 180, 900, 0.07, 'sine', 0.045); }
      else if (k === 'die') { tone(380, 60, 0.55, 'sawtooth', 0.09); }
      else if (k === 'kill') { tone(440, 880, 0.12, 'square', 0.06); setTimeout(() => tone(660, 1320, 0.14, 'square', 0.06), 90); }
      else if (k === 'level') { tone(520, 780, 0.12, 'triangle', 0.08); setTimeout(() => tone(780, 1170, 0.16, 'triangle', 0.08), 120); setTimeout(() => tone(1040, 1560, 0.2, 'triangle', 0.08), 260); }
      else if (k === 'boost') { if (now - lastSfx < 160) return; lastSfx = now; tone(180, 320, 0.1, 'sawtooth', 0.025); }
      else if (k === 'pow') { tone(500, 1000, 0.1, 'triangle', 0.07); setTimeout(() => tone(760, 1500, 0.13, 'triangle', 0.07), 85); }
      else if (k === 'gold') { tone(880, 1320, 0.1, 'sine', 0.07); setTimeout(() => tone(1175, 1760, 0.1, 'sine', 0.07), 80); setTimeout(() => tone(1568, 2349, 0.18, 'sine', 0.07), 160); }
      else if (k === 'pwend') { tone(520, 220, 0.2, 'sine', 0.04); }
      else if (k === 'event') { tone(392, 523, 0.12, 'triangle', 0.07); setTimeout(() => tone(523, 784, 0.14, 'triangle', 0.07), 110); setTimeout(() => tone(784, 1046, 0.2, 'triangle', 0.07), 230); }
    }
    const vib = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* */ } };

    /* ---------- ukuran kanvas & kualitas ---------- */
    /* HD = resolusi asli layar (maks 2x). Saat berat, turun bertahap 1.75 -> 1.4 -> 1.15 (tetap tajam). */
    function dprFor() { const d = window.devicePixelRatio || 1; return Math.min(d, gfx ? { low: 1, medium: 1.5, high: 2 }[gfx.res] : qLevel === 0 ? 2 : qLevel === 1 ? 1.5 : 1.25); }
    function resize() {
      /* ukuran dari viewport nyata (bukan rect saat transisi rotasi) agar tidak terpotong / ter-zoom */
      const vv = window.visualViewport, r = cv.getBoundingClientRect();
      let w = r.width, h = r.height;
      if (!(w > 50 && h > 50)) { w = (vv && vv.width) || window.innerWidth; h = (vv && vv.height) || window.innerHeight; }
      const nW = Math.max(200, w | 0), nH = Math.max(150, h | 0), nd = dprFor();
      if (nW === W && nH === Hh && nd === dpr && cv.width === Math.round(nW * nd)) return;
      W = nW; Hh = nH; dpr = nd; cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr);
    }

    /* ---------- snake ---------- */
    function newSnake(o) {
      const s = {
        id: o.id, name: o.name || '?', skin: o.skin | 0, isBot: !!o.isBot, isMe: !!o.isMe, local: !!o.local,
        x: new Float32Array(CFG.MAXSEG), y: new Float32Array(CFG.MAXSEG), n: 0,
        mass: 10, score: 0, kills: 0, a: 0, ta: 0, boost: false, alive: true, shield: 0, hidden: false, pu: new Float32Array(4), fx: 0, chomp: 0, wph: Math.random() * 6.28, _tg: null, _twE: 0,
        r: 10, spacing: 7, speed: 170, rc: 0, tx: 0, ty: 0, ta2: 0, tAt: 0, lastMsg: 0, seen: 0, bx0: 0, bx1: 0, by0: 0, by1: 0, ai: null, deadAt: 0, respawnAt: 0, born: 0, skill: 0.5
      };
      return s;
    }
    function dims(s, dt) {
      const tr = bodyR(s.mass);                       /* menebal halus, tidak melompat */
      s.r = dt == null || s.n === 0 ? tr : s.r + (tr - s.r) * (1 - Math.exp(-dt * 3));
      s.spacing = Math.max(4.5, s.r * 0.66);
      s.speed = 176 - Math.min(38, s.mass * 0.09);
      const want = Math.min(CFG.MAXSEG, Math.floor(6 + s.mass * 1.1));
      if (s.n === 0) s.n = want;
      else if (want > s.n) { const lx = s.x[s.n - 1], ly = s.y[s.n - 1]; for (let i = s.n; i < want; i++) { s.x[i] = lx; s.y[i] = ly; } s.n = want; }
      else s.n = want;
    }
    function place(s, x, y, a) {
      s.a = s.ta = s.ta2 = a; s.n = 0; dims(s);
      /* tubuh panjang diletakkan melengkung agar tidak menembus dinding arena */
      const bend = s.n * s.spacing > 500 ? s.spacing / 520 : 0, lim = R * 0.96;
      let px = x, py = y, dir = a;
      for (let i = 0; i < s.n; i++) {
        s.x[i] = px; s.y[i] = py; dir += bend;
        px -= Math.cos(dir) * s.spacing; py -= Math.sin(dir) * s.spacing;
        const d = Math.hypot(px, py); if (d > lim) { px *= lim / d; py *= lim / d; }
      }
      s.tx = x; s.ty = y;
    }
    function bbox(s) {
      let a = 1e9, b = -1e9, c = 1e9, d = -1e9; const x = s.x, y = s.y;
      for (let i = 0; i < s.n; i++) { const px = x[i], py = y[i]; if (px < a) a = px; if (px > b) b = px; if (py < c) c = py; if (py > d) d = py; }
      s.bx0 = a; s.bx1 = b; s.by0 = c; s.by1 = d;
    }
    function follow(s) {
      const sp = s.spacing, x = s.x, y = s.y;
      for (let i = 1; i < s.n; i++) {
        const dx = x[i - 1] - x[i], dy = y[i - 1] - y[i], d = Math.sqrt(dx * dx + dy * dy);
        if (d > sp) { const k = (d - sp) / d; x[i] += dx * k; y[i] += dy * k; }
      }
    }
    const spdMul = s => (s.boost ? 1.75 : 1) * ((s.fx & FX_SPD) ? CFG.SPEED_MULT : 1);
    function stepLocal(s, dt) {
      const maxTurn = (4.7 - Math.min(2.3, s.r * 0.065)) * dt * (s.ai ? (0.72 + 0.28 * s.skill) : 1) * ((s.fx & FX_SPD) ? 1.12 : 1);
      const dA = angDiff(s.ta, s.a);
      s.a += clamp(s.isMe ? dA * (1 - Math.exp(-dt * 22)) : dA, -maxTurn, maxTurn);   /* pemain: putaran melambat halus mendekati arah tujuan */
      if (s.boost && s.mass <= CFG.BOOST_MIN) s.boost = false;
      const sp = s.speed * spdMul(s);
      s.x[0] += Math.cos(s.a) * sp * dt; s.y[0] += Math.sin(s.a) * sp * dt;
      if (s.boost) {                                   /* boost memakan sedikit massa & sedikit skor */
        s.mass = Math.max(8, s.mass - Math.min(CFG.BOOST_COST_MAX, CFG.BOOST_COST + s.mass * CFG.BOOST_COST_K) * dt);
        s.score = Math.max(0, s.score - Math.min(CFG.BOOST_SCORE_MAX, CFG.BOOST_SCORE + s.score * CFG.BOOST_SCORE_K) * dt);
      }
      dims(s, dt); follow(s);
    }
    function stepRemote(s, dt, now) {
      const age = Math.min(0.3, (now - s.tAt) / 1000), sp = s.speed * spdMul(s);
      const px = s.tx + Math.cos(s.ta2) * sp * age, py = s.ty + Math.sin(s.ta2) * sp * age;
      const dx = px - s.x[0], dy = py - s.y[0];
      if (dx * dx + dy * dy > 360000) { s.x[0] = px; s.y[0] = py; } else { const k = 1 - Math.exp(-dt * 13); s.x[0] += dx * k; s.y[0] += dy * k; }
      s.a += angDiff(s.ta2, s.a) * (1 - Math.exp(-dt * 12));
      dims(s, dt); follow(s);
    }

    /* ---------- makanan ---------- */
    function genFood(seed) {
      const rng = mulberry(seed);
      for (let i = 0; i < CFG.STATIC_FOOD; i++) {
        const rr = Math.sqrt(rng()) * R * 0.95, th = rng() * TAU;
        F.x[i] = Math.cos(th) * rr; F.y[i] = Math.sin(th) * rr;
        F.v[i] = rng() < 0.08 ? 3 : 0.5 + rng() * 0.7; F.c[i] = (rng() * FOOD_COLORS.length) | 0; F.on[i] = 1; F.back[i] = 0;
      }
      gridHead.fill(-1);
      for (let i = 0; i < CFG.STATIC_FOOD; i++) { const ci = gcell(F.y[i]) * GN + gcell(F.x[i]); gridNext[i] = gridHead[ci]; gridHead[ci] = i; }
      /* golden food & power-up: rng TERPISAH (seed berbeda) supaya posisi makanan lama tidak berubah,
         dan semua klien di lobby yang sama mendapat peta yang identik. */
      F.g.fill(0); GOLDS = [];
      const rg = mulberry((seed ^ 0x5bd1e995) | 0);
      for (let n = 0, guard = 0; n < CFG.GOLD_COUNT && guard < 400; guard++) {
        const i = (rg() * CFG.STATIC_FOOD) | 0; if (F.g[i]) continue;
        F.g[i] = 1; F.v[i] = CFG.GOLD_VALUE; GOLDS.push(i); n++;
      }
      const rp = mulberry((seed ^ 0x2c1b3c6d) | 0);
      for (let i = 0; i < PWN; i++) {
        const rr = Math.sqrt(rp()) * R * 0.9, th = rp() * TAU;
        PW.x[i] = Math.cos(th) * rr; PW.y[i] = Math.sin(th) * rr; PW.t[i] = i & 3; PW.on[i] = 1; PW.back[i] = 0;
      }
    }
    const foodBack = (i, now) => now + (F.g[i] ? rnd(CFG.GOLD_BACK[0], CFG.GOLD_BACK[1]) * 1000 : 9000 + Math.random() * 5000);
    function dropId() { return G.sid.slice(0, 4) + '.' + (++G.dropN).toString(36); }
    function addDrop(x, y, v, c, id) {
      if (G.dyn.length > 760) G.dyn.shift();
      G.dyn.push({ id: id, x: x, y: y, v: v, c: c | 0, t: performance.now() });
    }
    function removeFood(id) {
      if (typeof id === 'number') {
        if (id >= 0 && id < CFG.STATIC_FOOD && F.on[id]) {
          F.on[id] = 0; F.back[id] = foodBack(id, performance.now());
          if (F.g[id]) { ring(F.x[id], F.y[id], '#fde047', 150); burst(F.x[id], F.y[id], '#fde047', 12, 240); }   /* golden dimakan pemain lain */
        } return;
      }
      for (let i = 0; i < G.dyn.length; i++) if (G.dyn[i].id === id) { G.dyn[i] = G.dyn[G.dyn.length - 1]; G.dyn.pop(); return; }
    }
    function makeDrops(s) {
      const total = Math.max(4, s.mass * 0.6), cnt = Math.min(34, Math.max(6, s.n >> 1)), per = total / cnt, out = [];
      for (let k = 0; k < cnt; k++) {
        const i = Math.floor(k * (s.n - 1) / Math.max(1, cnt - 1));
        let x = s.x[i] + rnd(-0.6, 0.6) * s.r, y = s.y[i] + rnd(-0.6, 0.6) * s.r;
        const d = Math.hypot(x, y); if (d > R * 0.97) { x *= R * 0.97 / d; y *= R * 0.97 / d; }
        out.push([Math.round(x), Math.round(y), +clamp(per * rnd(0.7, 1.3), 0.6, 6).toFixed(2), s.skin, dropId()]);
      }
      return out;
    }

    /* ---------- partikel & teks melayang ---------- */
    const partPool = [];                                   /* daur ulang objek partikel -> hampir tanpa sampah memori (GC) */
    function addPart(x, y, vx, vy, life, max, c, sz) {
      const p = partPool.pop() || {}; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.life = life; p.max = max; p.c = c; p.s = sz; G.parts.push(p);
    }
    const partCap = () => qLevel === 0 ? 170 : qLevel === 1 ? 120 : 70;
    function burst(x, y, col, n, spd) {
      if (qLevel === 2) n = Math.ceil(n / 2);
      const cap = partCap();
      for (let i = 0; i < n && G.parts.length < cap; i++) {
        const a = Math.random() * TAU, v = rnd(0.3, 1) * (spd || 160);
        addPart(x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(0.35, 0.8), 0.8, col, rnd(1.8, 4.4));
      }
    }
    function floatText(x, y, t, col) { if (G.floats.length < 12) G.floats.push({ x: x, y: y, t: t, c: col || '#fff', life: 1 }); }
    function feedMsg(html) { G.feed.push({ h: html, t: performance.now() }); if (G.feed.length > 4) G.feed.shift(); ui.feed && ui.feed(G.feed); }
    /* cincin gelombang (pickup, golden) & partikel "tertarik" magnet */
    function ring(x, y, col, r1) { if (G.rings.length < 14) G.rings.push({ x: x, y: y, c: col, r1: r1 || 120, life: 0.55, max: 0.55 }); }
    function pull(x, y, col, d, s) { if (G.pulls.length < (qLevel === 2 ? 24 : 56)) G.pulls.push({ x: x, y: y, c: col, d: d, s: s, life: 0.22, max: 0.22 }); }
    /* Kill feed: satu entri per kekalahan (pemain / BOT / dinding). Bot yang dibuang diam-diam (quiet) tidak ditampilkan. */
    const kindOf = s => s.isMe ? 'me' : s.isBot ? 'bot' : 'pl';
    function killFeed(killer, victim, streak) {
      G.kf.push({ id: ++G.kfN, t: performance.now(), v: victim.name, vk: kindOf(victim), k: killer ? killer.name : '', kk: killer ? kindOf(killer) : '', st: streak | 0, me: killer && killer.isMe ? 'k' : victim.isMe ? 'v' : '' });
      if (G.kf.length > 6) G.kf.shift(); ui.kf && ui.kf(G.kf);
    }

    /* ---------- daftar & peringkat ---------- */
    function relist() { G.list = Array.from(G.snakes.values()); }
    function ranking() {
      const a = G.list.filter(s => s.alive && !s.hidden);
      a.sort((p, q) => (q.score - p.score) || (q.mass - p.mass));
      return a;
    }
    function addSnake(s) { G.snakes.set(s.id, s); relist(); return s; }
    function delSnake(id) { if (G.snakes.delete(id)) relist(); }

    /* ---------- spawn ---------- */
    function safeSpot() {
      let bx = 0, by = 0, bd = -1;
      for (let k = 0; k < 10; k++) {
        const rr = Math.sqrt(Math.random()) * R * 0.78, th = Math.random() * TAU, x = Math.cos(th) * rr, y = Math.sin(th) * rr;
        let md = 1e9;
        for (const o of G.list) { if (!o.alive || o.hidden) continue; for (let i = 0; i < o.n; i += 8) { const dx = o.x[i] - x, dy = o.y[i] - y, d = dx * dx + dy * dy; if (d < md) md = d; } }
        if (md > bd) { bd = md; bx = x; by = y; }
      }
      return [bx, by];
    }
    function nearMe(s) {                                   /* ada ruas cacing ini yang menempel ke pemain? */
      const me = G.me; if (!me || me === s || !me.alive) return false;
      for (let i = 0; i < s.n; i += 4) { const dx = s.x[i] - me.x[0], dy = s.y[i] - me.y[0]; if (dx * dx + dy * dy < 250000) return true; }
      return false;
    }
    function spawn(s, mass, shield) {
      s.mass = mass; s.boost = false; s.alive = true; s.hidden = false; s.pu.fill(0); s.fx = 0;
      s.shield = shield == null ? CFG.SPAWN_SHIELD : shield; s.rc++; s.born = performance.now();
      for (let k = 0; k < 8; k++) {
        const p = safeSpot();
        place(s, p[0], p[1], Math.atan2(-p[1], -p[0]) + rnd(-0.6, 0.6));
        if (!s.big || !nearMe(s)) break;
      }
    }
    /* massa bot biasa: mayoritas skor 100-1.000, jarang (8%) bot besar skor 2.500-5.000 (skor = massa*10-100) */
    function botMass() { return Math.random() < 0.08 ? rnd(260, 510) : rnd(20, 110); }
    function makeBot(skill, mass, big) {
      const id = 'b' + G.sid.slice(0, 3) + (++G.botN).toString(36);
      const s = newSnake({ id: id, name: botName(), skin: (Math.random() * SKINS.length) | 0, isBot: true, local: true });
      s.skill = skill; s.big = !!big; s.ai = newAi();
      if (big) mass = rnd(G.bm.big[1], G.bm.big[2]);
      spawn(s, mass == null ? rnd(10, 24 + 36 * skill) : mass, 2.2);
      s.score = Math.round(s.mass * 10 - 100);
      return addSnake(s);
    }
    function newAi() { return { nextThink: 0, nextPick: 0, mode: 'food', tx: 0, ty: 0, wob: 0, wobAt: 0, want: Math.random() * TAU, boostUntil: 0, side: Math.random() < 0.5 ? -1 : 1 }; }

    /* ---------- AI bot ---------- */
    const OFFS = [0, 0.22, -0.22, 0.45, -0.45, 0.75, -0.75, 1.05, -1.05, 1.45, -1.45, 2.0, -2.0, Math.PI];
    function gatherNear(s, range) {
      let n = 0; const hx = s.x[0], hy = s.y[0];
      for (let k = 0; k < G.list.length; k++) {
        const o = G.list[k]; if (!o.alive || o.hidden) continue;
        if (o.bx0 - range > hx || o.bx1 + range < hx || o.by0 - range > hy || o.by1 + range < hy) continue;
        const self = o === s, step = o.n > 70 ? 2 : 1;
        const weakHead = !self && o.mass < s.mass * 0.85;
        for (let i = self ? 14 : 0; i < o.n; i += step) {
          if (i < 2 && weakHead) continue;
          const dx = o.x[i] - hx, dy = o.y[i] - hy;
          if (dx > range || dx < -range || dy > range || dy < -range) continue;
          if (near.n >= NEAR_MAX) break;
          near.x[near.n] = o.x[i]; near.y[near.n] = o.y[i]; near.r[near.n] = o.r * (i < 2 && !self ? 1.25 : 1); near.n++;
        }
      }
      return near.n;
    }
    function aiPick(s, now) {
      const ai = s.ai, sk = s.skill, hx = s.x[0], hy = s.y[0], P = G.bm;
      /* 1) kabur dari cacing lebih besar yang mengarah ke saya */
      let threat = null, td = 1e12;
      for (let k = 0; k < G.list.length; k++) {
        const o = G.list[k]; if (o === s || !o.alive || o.hidden) continue;
        if (o.mass > s.mass * 1.2 || o.r > s.r * 1.2) {
          const dx = hx - o.x[0], dy = hy - o.y[0], d2 = dx * dx + dy * dy, lim = 230 + s.r * 4 + sk * 120;
          if (d2 < lim * lim && d2 < td) { const toMe = Math.atan2(dy, dx); if (Math.cos(angDiff(toMe, o.a)) > 0.2) { td = d2; threat = o; } }
        }
      }
      if (threat && Math.random() < P.flee) {
        ai.mode = 'flee'; ai.want = Math.atan2(hy - threat.y[0], hx - threat.x[0]);
        const dd = Math.sqrt(td); ai.boostUntil = (P.boost && dd < 190 && s.mass > 18) ? now + 600 : 0; return;
      }
      /* 2) buru mangsa: intersep (potong jalur kepala) */
      if (P.hunt > 0 && s.mass > 14) {
        let prey = null, pd = 1e12, reach = 380 + sk * 520;
        for (let k = 0; k < G.list.length; k++) {
          const o = G.list[k]; if (o === s || !o.alive || o.hidden || o.shield > 0) continue;
          if (o.mass < s.mass * (0.82 + 0.1 * (1 - sk)) || (sk > 0.85 && o.mass < s.mass * 1.0)) {
            const dx = o.x[0] - hx, dy = o.y[0] - hy, d2 = dx * dx + dy * dy, w = o.isMe ? d2 * P.player : d2;
            if (d2 < reach * reach && w < pd) { pd = w; prey = o; }
          }
        }
        if (prey && Math.random() < P.hunt) {
          const d = Math.hypot(prey.x[0] - hx, prey.y[0] - hy);
          if (P.coil && s.mass > prey.mass * 2 && d < 320) {     /* cacing jauh lebih besar: lingkari mangsa */
            ai.mode = 'coil'; ai.want = Math.atan2(prey.y[0] - hy, prey.x[0] - hx) + ai.side * 1.25; ai.boostUntil = now + 400; return;
          }
          const sp = s.speed * 1.2, tt = clamp(d / sp, 0.1, 1.5);
          const lead = prey.speed * (prey.boost ? 1.75 : 1) * tt * (0.8 + 0.25 * sk) + prey.r * 3.5;
          ai.mode = 'hunt'; ai.tx = prey.x[0] + Math.cos(prey.a) * lead; ai.ty = prey.y[0] + Math.sin(prey.a) * lead;
          ai.want = Math.atan2(ai.ty - hy, ai.tx - hx);
          ai.boostUntil = (P.boost && d < 360 && s.mass > 20) ? now + 500 : 0; return;
        }
      }
      /* 3) cari makanan terbaik (nilai besar & dekat) */
      let bx = 0, by = 0, bs = 0;
      { const c0 = gcell(hx - 800), c1 = gcell(hx + 800), r0 = gcell(hy - 800), r1 = gcell(hy + 800);
        for (let gy = r0; gy <= r1; gy++) for (let gx = c0; gx <= c1; gx++) {
          for (let i = gridHead[gy * GN + gx]; i >= 0; i = gridNext[i]) {
            if (!F.on[i]) continue; const dx = F.x[i] - hx, dy = F.y[i] - hy, d2 = dx * dx + dy * dy; if (d2 > 640000) continue;
            const sc = Math.pow(F.v[i], 1.3) / (Math.sqrt(d2) + 45); if (sc > bs) { bs = sc; bx = F.x[i]; by = F.y[i]; }
          }
        } }
      for (let i = 0; i < G.dyn.length; i++) {
        const f = G.dyn[i], dx = f.x - hx, dy = f.y - hy, d2 = dx * dx + dy * dy; if (d2 > 640000) continue;
        const sc = Math.pow(f.v, 1.3) * 1.25 / (Math.sqrt(d2) + 45); if (sc > bs) { bs = sc; bx = f.x; by = f.y; }
      }
      /* Arena Event: peti hadiah juga diincar bot */
      { const e = G.ev; if (e && e.k === EV_GIFT && !e.claimed) { const dx = e.x - hx, dy = e.y - hy, d2 = dx * dx + dy * dy; if (d2 < 1440000) { const sc = 14 * (0.7 + sk * 0.5) / (Math.sqrt(d2) + 45); if (sc > bs) { bs = sc; bx = e.x; by = e.y; } } } }
      /* bot juga mengincar power-up (nilai setara makanan ~5) */
      for (let i = 0; i < PWN; i++) {
        if (!PW.on[i]) continue; const dx = PW.x[i] - hx, dy = PW.y[i] - hy, d2 = dx * dx + dy * dy; if (d2 > 640000) continue;
        const sc = 8.1 * (0.7 + sk * 0.5) / (Math.sqrt(d2) + 45); if (sc > bs) { bs = sc; bx = PW.x[i]; by = PW.y[i]; }
      }
      if (bs > 0) { ai.mode = 'food'; ai.want = Math.atan2(by - hy, bx - hx); ai.boostUntil = 0; return; }
      ai.mode = 'wander'; ai.want = Math.atan2(-hy, -hx) + Math.sin(now / 1700 + s.skill * 9) * 1.1; ai.boostUntil = 0;
    }
    function aiThink(s, now) {
      const ai = s.ai, sk = s.skill, hx = s.x[0], hy = s.y[0];
      if (now >= ai.nextPick) { aiPick(s, now); ai.nextPick = now + 260 + (1 - sk) * 350 + Math.random() * 120; }
      /* lemah = ceroboh: arah bidik bergoyang */
      if (now >= ai.wobAt) { ai.wob = (Math.random() - 0.5) * (1 - sk) * 1.3; ai.wobAt = now + 500 + Math.random() * 500; }
      const want = ai.want + ai.wob;
      near.n = 0; gatherNear(s, 340 + s.r * 4);
      const nn = near.n, L1 = s.r * 2.6 + 42, L2 = s.r * 4.4 + 115, L3 = s.r * 6 + 210;
      const probes = sk > 0.55 ? 3 : 2;
      let best = -1e9, bestA = s.a;
      for (let k = 0; k < OFFS.length; k++) {
        const th = s.a + OFFS[k], c = Math.cos(th), sn = Math.sin(th);
        let danger = 0;
        for (let p = 0; p < probes; p++) {
          const L = p === 0 ? L1 : p === 1 ? L2 : L3, w = p === 0 ? 3 : p === 1 ? 2 : 1;
          const px = hx + c * L, py = hy + sn * L;
          const dw = Math.sqrt(px * px + py * py) - (R - s.r - 40); if (dw > 0) danger += w * (1.5 + dw / 80);
          for (let j = 0; j < nn; j++) {
            const dx = near.x[j] - px, dy = near.y[j] - py; const lim = near.r[j] + s.r + 12 + (p === 0 ? 4 : 10);
            if (dx > lim || dx < -lim || dy > lim || dy < -lim) continue;
            const d2 = dx * dx + dy * dy; if (d2 < lim * lim) danger += w * (1 - Math.sqrt(d2) / lim) * 1.6;
          }
        }
        const sc = Math.cos(angDiff(th, want)) * 1.0 - danger * 3.6 - Math.abs(OFFS[k]) * 0.12;
        if (sc > best) { best = sc; bestA = th; }
      }
      s.ta = bestA;
      s.boost = now < ai.boostUntil && s.mass > CFG.BOOST_MIN + 3 && best > -1;
    }

    /* ---------- kematian / makan / tabrakan ---------- */
    let outEat = [], outDeath = null, botEat = [], botDeath = [], outPow = [], botPow = [];
    let outGc = [], evNext = 0, evPauseT = 0, evShown = false, evKind = -1;   /* Arena Event: klaim hadiah keluar, jadwal berikut, jeda, status banner */
    let outAch = [];                                                           /* achievement yang baru dibuka -> disiarkan ke teman satu Private Room */
    const unAch = Ach.listen(u => { if (u.kind === 'ach' && G.online && G.room) { outAch.push(String(u.n).slice(0, 28)); if (outAch.length > 4) outAch.shift(); } });
    function endLife() { const st = G.stats; if (!st || st.done) return; st.done = true; st.res = commitRec(st); try { Ach.life(st, { online: G.online, room: !!G.room }); } catch (e) { /* */ } }
    function bounty(v) { return Math.round(40 + v * 0.3); }
    function killSnake(s, killer, quiet) {
      if (!s.alive) return;
      s.alive = false; s.deadAt = performance.now(); s.boost = false;
      const drops = makeDrops(s);
      for (let i = 0; i < drops.length; i++) { const d = drops[i]; addDrop(d[0], d[1], d[2], d[3], d[4]); }
      const step = Math.max(1, (s.n / 12) | 0), col = SKINS[s.skin].a;
      for (let i = 0; i < s.n; i += step) burst(s.x[i], s.y[i], col, 3, 220);
      if (!quiet) ring(s.x[0], s.y[0], col, 150 + s.r * 9);
      /* kredit pembunuh */
      const kid = killer ? killer.id : null;
      s.fx = 0; s.pu.fill(0); if (s.isMe) pushPu(true);
      if (killer && killer.local) {
        const bn = bounty(s.score) * ((killer.fx & FX_DBL) ? 2 : 1);
        killer.kills++; killer.score += bn;
        if (killer.isMe) {
          G.stats.kills++; G.cam.k = Math.max(G.cam.k, 0.9); Ach.ev('tk'); floatText(killer.x[0], killer.y[0] - 30, '+' + bn, '#fde047'); sfx('kill'); vib(35);
          const m = G.mk, nw = performance.now(); m.n = nw - m.t < 4500 ? m.n + 1 : 1; m.t = nw;
          if (m.n === 3) Ach.ev('mk'); else if (m.n === 4) Ach.ev('rp'); if (m.n >= 2) floatText(killer.x[0], killer.y[0] - 58, ['', '', 'DOUBLE KILL', 'TRIPLE KILL', 'RAMPAGE!'][Math.min(m.n, 4)], '#fb923c');
        }
      }
      if (!quiet) killFeed(killer, s, killer && killer.local ? killer.kills : 0);
      const rec = { k: kid, sc: Math.round(s.score), dr: drops, q: quiet ? 1 : 0 };
      if (G.online) {
        if (s.isMe) outDeath = rec; else if (s.isBot && s.local) botDeath.push(Object.assign({ i: s.id }, rec));
      }
      if (s.isMe) { endLife(); sfx('die'); vib(120); G.shake = 0.5; G.cam.k = 1.2; G.stats.deadBy = killer ? killer.name : 'Dinding'; G.stats.deadByBot = killer ? killer.isBot : false; ui.died && ui.died(s, killer); }
      if (s.isBot && s.local) { s.respawnAt = performance.now() + 2200 + Math.random() * 1800; }
    }
    function eatCheck(s) {
      /* magnet = jangkauan makan diperluas; makanan yang tertarik digambar meluncur ke kepala */
      const hx = s.x[0], hy = s.y[0], e0 = s.r + 20, mag = (s.fx & FX_MAG) !== 0, er = mag ? Math.max(e0, CFG.MAGNET_R) : e0, e2 = er * er, e02 = e0 * e0; let got = 0;
      const c0 = gcell(hx - er), c1 = gcell(hx + er), r0 = gcell(hy - er), r1 = gcell(hy + er), now = performance.now();
      for (let gy = r0; gy <= r1; gy++) for (let gx = c0; gx <= c1; gx++) {
        for (let i = gridHead[gy * GN + gx]; i >= 0; i = gridNext[i]) {
          if (!F.on[i]) continue; const dx = F.x[i] - hx, dy = F.y[i] - hy;
          if (dx > er || dx < -er || dy > er || dy < -er) continue;
          const d2 = dx * dx + dy * dy;
          if (d2 < e2) {
            const gd = F.g[i];
            eatFood(s, F.v[i], FOOD_COLORS[F.c[i]], F.x[i], F.y[i]); F.on[i] = 0; F.back[i] = foodBack(i, now); if (G.online) (s.isMe ? outEat : botEat).push(i); got++;
            if (mag && d2 > e02) pull(F.x[i], F.y[i], gd ? '#fde047' : FOOD_COLORS[F.c[i]], gd ? 70 : 30, s);
          }
        }
      }
      for (let i = G.dyn.length - 1; i >= 0; i--) {
        const f = G.dyn[i], dx = f.x - hx, dy = f.y - hy;
        if (dx > er || dx < -er || dy > er || dy < -er) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 < e2) { eatFood(s, f.v, SKINS[f.c].a, f.x, f.y); if (mag && d2 > e02) pull(f.x, f.y, SKINS[f.c].a, 30, s); if (G.online) (s.isMe ? outEat : botEat).push(f.id); G.dyn[i] = G.dyn[G.dyn.length - 1]; G.dyn.pop(); got++; }
      }
      /* power-up */
      const pr = s.r + 30, p2 = pr * pr;
      for (let i = 0; i < PWN; i++) {
        if (!PW.on[i]) continue; const dx = PW.x[i] - hx, dy = PW.y[i] - hy;
        if (dx > pr || dx < -pr || dy > pr || dy < -pr) continue;
        if (dx * dx + dy * dy < p2) givePow(s, i, now);
      }
      { const e = G.ev; if (e && e.k === EV_GIFT && !e.claimed) { const gr = s.r + 48, dx = e.x - hx, dy = e.y - hy; if (dx * dx + dy * dy < gr * gr) claimGift(s, now); } }
      if (got && s.isMe) sfx('eat');
    }
    function grow(s, add) {
      if (s.mass >= CFG.MASS_MAX) return;
      s.mass = Math.min(CFG.MASS_MAX, s.mass + add);
    }
    function eatFood(s, v, col, x, y) {
      const mul = (s.fx & FX_DBL) ? 2 : 1; s.chomp = 1;
      grow(s, v * 0.95); s.score += v * 10 * mul;
      if (v >= CFG.GOLD_VALUE - 0.5) {                       /* golden food */
        ring(x, y, '#fde047', 170); burst(x, y, '#fde047', 14, 260); burst(x, y, '#fff7c2', 6, 150);
        if (s.isMe) { G.cam.k = Math.max(G.cam.k, 0.55); floatText(x, y - 18, '+' + Math.round(v * 10 * mul) + ' GOLD!', '#fde047'); sfx('gold'); vib(45); G.stats.gold = (G.stats.gold | 0) + 1; Ach.ev('tg'); }
        return;
      }
      if (s.isMe) { if (qLevel < 2) burst(x, y, col, 3, 90); if (v >= 2.5) floatText(x, y - 10, '+' + Math.round(v * 10 * mul), col); }
    }
    /* ambil power-up: efek berlaku langsung, durasi di-refresh bila tipe sama */
    function givePow(s, i, now) {
      const k = PW.t[i], p = PU[k];
      PW.on[i] = 0; PW.back[i] = now + rnd(CFG.PU_BACK[0], CFG.PU_BACK[1]) * 1000;
      if (G.online) (s.isMe ? outPow : botPow).push(i);
      s.pu[k] = p.dur; s.fx |= (1 << k);
      ring(PW.x[i], PW.y[i], p.c, 150); burst(PW.x[i], PW.y[i], p.c, 12, 230);
      if (s.isMe) { G.cam.k = Math.max(G.cam.k, 0.4); Ach.ev('tp'); floatText(s.x[0], s.y[0] - 40, p.n + '!', p.c); sfx('pow'); vib(25); pushPu(true); }
    }
    function removePow(i) {                                 /* power-up diambil pemain lain (dari jaringan) */
      if (i >= 0 && i < PWN && PW.on[i]) { PW.on[i] = 0; PW.back[i] = performance.now() + rnd(CFG.PU_BACK[0], CFG.PU_BACK[1]) * 1000; ring(PW.x[i], PW.y[i], PU[PW.t[i]].c, 110); }
    }
    /* hitung mundur efek milik snake lokal; fx = bitmask yang ikut dikirim ke pemain lain */
    function tickFx(s, dt) {
      let m = 0;
      for (let k = 0; k < 4; k++) {
        if (s.pu[k] > 0) {
          s.pu[k] -= dt;
          if (s.pu[k] <= 0) { s.pu[k] = 0; if (s.isMe) { sfx('pwend'); floatText(s.x[0], s.y[0] - 36, PU[k].n + ' habis', '#94a3b8'); } }
          else m |= (1 << k);
        }
      }
      s.fx = m;
    }
    function collide(s, now) {
      const hx = s.x[0], hy = s.y[0];
      if (hx * hx + hy * hy > (R - s.r * 0.4) * (R - s.r * 0.4)) {
        if (s.fx & FX_SHD) {                                  /* Shield: memantul dari dinding, tidak mati */
          const d = Math.sqrt(hx * hx + hy * hy) || 1, nx = hx / d, ny = hy / d, k = (R - s.r * 0.9) / d;
          s.x[0] = hx * k; s.y[0] = hy * k;
          const vx = Math.cos(s.a), vy = Math.sin(s.a), dot = vx * nx + vy * ny;
          if (dot > 0) { s.a = Math.atan2(vy - 2 * dot * ny, vx - 2 * dot * nx); s.ta = s.a; if (s.isMe) { sfx('pwend'); ring(s.x[0], s.y[0], '#38bdf8', 110); G.shake = Math.max(G.shake, 0.12); } }
          return;
        }
        killSnake(s, null); return;
      }
      if (s.shield > 0 || (s.fx & FX_SHD)) return;
      for (let k = 0; k < G.list.length; k++) {
        const o = G.list[k]; if (o === s || !o.alive || o.hidden || o.shield > 0) continue;
        const lim = (s.r + o.r) * 0.78, l2 = lim * lim;
        if (hx < o.bx0 - lim - 8 || hx > o.bx1 + lim + 8 || hy < o.by0 - lim - 8 || hy > o.by1 + lim + 8) continue;
        let dx = o.x[0] - hx, dy = o.y[0] - hy;
        if (dx * dx + dy * dy < l2 * 0.85) { if (o.mass > s.mass * 1.02 || (o.mass >= s.mass * 0.98 && (o.id < s.id))) { killSnake(s, o); return; } continue; }
        for (let i = 1; i < o.n; i++) {
          dx = o.x[i] - hx; if (dx > lim || dx < -lim) continue; dy = o.y[i] - hy; if (dy > lim || dy < -lim) continue;
          if (dx * dx + dy * dy < l2) { killSnake(s, o); return; }
        }
      }
    }

    /* ---------- Arena Event: Zona Makanan Melimpah, Hadiah Spesial, Hujan Emas ----------
       Host (atau mode offline) menjadwalkan event acak dan menyiarkannya (p.ev) di setiap tick, sehingga
       pemain yang baru masuk ikut melihat event yang sedang berjalan & host baru melanjutkan event yang sama.
       Makanan event dibangkitkan dari seed yang sama di semua klien (id 'E…'); hasil makan tersinkron lewat
       jalur removeFood yang sudah ada. Klaim hadiah disiarkan lewat p.gc = [[idEvent, idPengklaim]]. */
    function pushEv() {
      if (!ui.ev) return; const e = G.ev;
      if (!e) { if (evShown) { evShown = false; ui.ev(null); } return; }
      evShown = true; const T = EVT[e.k];
      ui.ev({ n: e.n, k: e.k, name: T.n, sub: T.s, c: T.c, left: Math.max(0, (e.end - performance.now()) / 1000), total: e.dur });
    }
    function beginEvent(o, left, now, fresh) {
      const T = EVT[o.k]; if (!T) return;
      const e = G.ev = { n: o.n, k: o.k, x: o.x, y: o.y, r: T.r, sd: o.sd | 0, gk: o.gk | 0, dur: o.d || T.dur, end: now + left * 1000, claimed: false, by: '' };
      G.evLast = e.n;
      if (fresh) {
        const rg = mulberry(e.sd), pre = 'E' + (e.n % 46656).toString(36) + '.';
        if (e.k === EV_FEAST) {
          for (let i = 0; i < 72; i++) { const rr = Math.sqrt(rg()) * e.r * 0.92, th = rg() * TAU; addDrop(Math.round(e.x + Math.cos(th) * rr), Math.round(e.y + Math.sin(th) * rr), rg() < 0.12 ? 3 : +(0.8 + rg() * 1.3).toFixed(2), (rg() * SKINS.length) | 0, pre + i); }
        } else if (e.k === EV_RUSH) {
          for (let i = 0; i < 12; i++) { const rr = Math.sqrt(rg()) * e.r * 0.85, th = rg() * TAU; addDrop(Math.round(e.x + Math.cos(th) * rr), Math.round(e.y + Math.sin(th) * rr), CFG.GOLD_VALUE, 4, pre + 'g' + i); }
          for (let i = 0; i < 24; i++) { const rr = Math.sqrt(rg()) * e.r * 0.9, th = rg() * TAU; addDrop(Math.round(e.x + Math.cos(th) * rr), Math.round(e.y + Math.sin(th) * rr), +(1.5 + rg()).toFixed(2), (rg() * SKINS.length) | 0, pre + i); }
        }
      }
      ring(e.x, e.y, T.c, e.r || 190); burst(e.x, e.y, T.c, 10, 220);
      feedMsg('<b style="color:' + T.c + '">EVENT</b> — ' + T.n); sfx('event'); vib(30); pushEv();
    }
    function evStartHost(now, force) {
      const cand = []; for (const s of G.list) if (s.alive && !s.hidden && !s.isBot) cand.push(s);
      if (!cand.length) { evNext = now + 3000; return; }
      const a = pick(cand), d = rnd(700, 1900), th = Math.random() * TAU;
      let x = a.x[0] + Math.cos(th) * d, y = a.y[0] + Math.sin(th) * d; const m = Math.hypot(x, y), lim = R * 0.72;
      if (m > lim) { x *= lim / m; y *= lim / m; }
      let k = force != null ? force : 0;
      if (force == null) { do { const r = Math.random(); k = r < 0.4 ? EV_FEAST : r < 0.7 ? EV_GIFT : EV_RUSH; } while (k === evKind && Math.random() < 0.75); }
      evKind = k;
      let n; do { n = 1 + ((Math.random() * 1e9) | 0); } while (n === G.evLast);
      beginEvent({ n: n, k: k, x: Math.round(x), y: Math.round(y), sd: (Math.random() * 1e9) | 0, gk: Math.random() < 0.5 ? 0 : 1 }, EVT[k].dur, now, true);
    }
    function endEvent(now) {
      const e = G.ev; if (!e) return;
      if (!e.claimed) feedMsg(e.k === EV_GIFT ? 'Hadiah spesial menghilang…' : 'Event <b>' + EVT[e.k].n + '</b> selesai');
      G.evLast = e.n; G.ev = null; evShown = false; evNext = now + rnd(CFG.EV_GAP[0], CFG.EV_GAP[1]) * 1000; ui.ev && ui.ev(null);
    }
    function evTick(now) {
      const e = G.ev;
      if (e) { if (now >= e.end) endEvent(now); return; }
      if (G.running && (!G.online || G.host) && now >= evNext && G.me && (G.online || G.me.alive)) evStartHost(now);
    }
    /* klien lain: event dari host (p.ev) — event yang sudah selesai (G.evLast) tidak dimulai lagi */
    function evNet(o, now) {
      if (!o || typeof o.n !== 'number' || !EVT[o.k]) return;
      const e = G.ev, left = clamp(+o.l || 0, 0, 120);
      if (e) { if (e.n === o.n && !e.claimed) e.end = now + left * 1000; return; }
      if (o.n === G.evLast || left <= 0.5) return;
      const dur = +o.d || EVT[o.k].dur;
      beginEvent({ n: o.n, k: o.k, x: +o.x || 0, y: +o.y || 0, sd: o.sd, gk: o.gk, d: dur }, left, now, dur - left < 8);
    }
    function gcNet(pr, now) {
      if (!pr || pr.length < 2) return; const e = G.ev;
      if (e && e.n === pr[0]) {
        if (e.claimed) return;
        e.claimed = true; e.end = now; const w = G.snakes.get(pr[1]); e.by = w ? w.name : '?';
        ring(e.x, e.y, '#f472b6', 200); burst(e.x, e.y, '#f9a8d4', 14, 240);
        feedMsg('<b>' + esc(e.by) + '</b> merebut <b style="color:#f472b6">HADIAH SPESIAL</b>');
      } else G.evLast = pr[0];
    }
    /* pemain / bot lokal merebut peti: hadiah langsung berlaku, klaim disiarkan ke lobby */
    function claimGift(s, now) {
      const e = G.ev; if (!e || e.k !== EV_GIFT || e.claimed) return;
      e.claimed = true; e.by = s.name; e.end = now;
      if (G.online) outGc.push([e.n, s.id]);
      const mul = (s.fx & FX_DBL) ? 2 : 1; let txt;
      if (e.gk === 0) { s.score += 500 * mul; grow(s, 9); txt = '+' + (500 * mul) + ' JACKPOT!'; }
      else {
        const rg = mulberry((e.sd ^ 0x9e3779b9) | 0), a = (rg() * 4) | 0, b = (a + 1 + ((rg() * 3) | 0)) % 4;
        s.pu[a] = PU[a].dur; s.pu[b] = PU[b].dur; s.fx |= (1 << a) | (1 << b); s.score += 150 * mul; txt = PU[a].n + ' + ' + PU[b].n;
      }
      ring(e.x, e.y, '#f472b6', 210); burst(e.x, e.y, '#f9a8d4', 18, 280); burst(e.x, e.y, '#fde047', 10, 200);
      feedMsg('<b>' + esc(s.name) + '</b> merebut <b style="color:#f472b6">HADIAH SPESIAL</b>');
      if (s.isMe) { floatText(s.x[0], s.y[0] - 44, txt, '#f9a8d4'); sfx('gold'); vib(60); G.stats.gifts++; Ach.ev('tgf'); G.shake = Math.max(G.shake, 0.1); pushPu(true); }
    }

    /* ---------- kontrol ---------- */
    const ctl ={ ang: 0, mag: 0, boost: false, kx: 0, ky: 0, kboost: false };
    function applyCtl(me) {
      if (!me || !me.alive) return;
      if (ctl.mag > 0.12) me.ta = ctl.ang;
      else if (ctl.kx || ctl.ky) me.ta = Math.atan2(ctl.ky, ctl.kx);
      const want = (ctl.boost || ctl.kboost) && me.mass > CFG.BOOST_MIN;
      if (want && !me.boost) sfx('boost'); me.boost = want;
    }

    /* ---------- alur permainan ---------- */
    function resetWorld(seed) {
      G.snakes.clear(); relist(); G.dyn.length = 0; G.parts.length = 0; G.floats.length = 0; G.feed.length = 0;
      G.rings.length = 0; G.pulls.length = 0; G.kf.length = 0; G.mk.n = 0; ui.kf && ui.kf(G.kf);
      outEat = []; outDeath = null; botEat = []; botDeath = []; outPow = []; botPow = []; genFood(seed);
      G.ev = null; G.evLast = 0; evShown = false; outGc = []; ui.ev && ui.ev(null);
    }
    function createMe() {
      const me = newSnake({ id: G.sid, name: H.profile.name, skin: H.skin, isMe: true, local: true });
      spawn(me, 10, CFG.SPAWN_SHIELD); addSnake(me); G.me = me; G.cam.x = me.x[0]; G.cam.y = me.y[0];
      return me;
    }
    function startOffline(mode) {
      G.mode = 'offline'; G.online = false; G.sid = rid(6); G.botMode = clamp(mode | 0, 0, BOT_MODES.length - 1); G.bm = BOT_MODES[G.botMode];
      resetWorld((Math.random() * 1e9) | 0); const me = createMe(), P = G.bm, skill = () => clamp(P.skill * rnd(0.9, 1.1), 0.15, 1);
      for (let i = 0; i < P.count; i++) {
        const giant = i < P.big[0], s = makeBot(skill(), giant ? null : botMass(), giant);
      }
      G.stats = newStats(); evNext = performance.now() + rnd(CFG.EV_FIRST[0], CFG.EV_FIRST[1]) * 1000; G.running = true; ui.botMode && ui.botMode(P.n);
    }
    function respawnMe() {
      const me = G.me; me.score = 0; me.kills = 0; spawn(me, 10, CFG.SPAWN_SHIELD); me.respawnAt = 0;
      G.stats = newStats(); G.cam.x = me.x[0]; G.cam.y = me.y[0];
    }
    /* ---------- update ---------- */
    let collFrame = 0, tFood = 0, tDyn = 0, tBots = 0;
    function update(dt, now) {
      G.time += dt; const me = G.me; if (!me) return;
      applyCtl(me);
      for (let k = 0; k < G.list.length; k++) {
        const s = G.list[k]; if (!s.alive) continue;
        if (s.shield > 0) s.shield = Math.max(0, s.shield - dt);
        if (s.chomp > 0) s.chomp = Math.max(0, s.chomp - dt * 5);
        if (s.local) {
          if (s.fx || s.pu[0] + s.pu[1] + s.pu[2] + s.pu[3] > 0) tickFx(s, dt);
          if (s.ai && now >= s.ai.nextThink) { aiThink(s, now); s.ai.nextThink = now + 55 + (1 - s.skill) * 110 + Math.random() * 20; }
          stepLocal(s, dt);
        } else if (!s.hidden) stepRemote(s, dt, now);
      }
      collFrame++;
      for (let k = 0; k < G.list.length; k++) { const s = G.list[k]; if (s.alive && !s.hidden) bbox(s); }
      for (let k = 0; k < G.list.length; k++) {
        const s = G.list[k]; if (!s.alive || !s.local) continue;
        eatCheck(s);
        if (s.isMe || ((collFrame + k) & 1) === 0) collide(s, now);
      }
      if (me.alive && me.score > G.stats.best) { G.stats.best = me.score; if (!G.online && G.botMode === 3) Ach.ev('bx', Math.floor(me.score)); }
      if (me.alive) { const st = G.stats; st.dur += dt; const L = Math.floor(me.mass); if (L > st.maxLen) st.maxLen = L; }
      evTick(now);
      /* makanan tetap kembali, makanan jatuhan kedaluwarsa */
      if (now - tFood > 500) {
        tFood = now; for (let i = 0; i < CFG.STATIC_FOOD; i++) if (!F.on[i] && now > F.back[i]) F.on[i] = 1;
        for (let i = 0; i < PWN; i++) if (!PW.on[i] && now > PW.back[i]) PW.on[i] = 1;
      }
      if (now - tDyn > 1000) { tDyn = now; for (let i = G.dyn.length - 1; i >= 0; i--) if (now - G.dyn[i].t > 55000) { G.dyn[i] = G.dyn[G.dyn.length - 1]; G.dyn.pop(); } }
      /* bot lokal: respawn / penyeimbang slot */
      if (now - tBots > 400) { tBots = now; botManage(now); }
      /* partikel */
      { const drag = Math.exp(-3.72 * dt);                /* = 0.94/frame @60fps, kini sama di semua refresh rate */
        for (let i = G.parts.length - 1; i >= 0; i--) { const p = G.parts[i]; p.life -= dt; if (p.life <= 0) { if (partPool.length < 220) partPool.push(p); G.parts[i] = G.parts[G.parts.length - 1]; G.parts.pop(); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= drag; p.vy *= drag; } }
      for (let i = G.floats.length - 1; i >= 0; i--) { const f = G.floats[i]; f.life -= dt * 0.9; f.y -= 34 * dt; if (f.life <= 0) G.floats.splice(i, 1); }
      for (let i = G.rings.length - 1; i >= 0; i--) { const r = G.rings[i]; r.life -= dt; if (r.life <= 0) { G.rings[i] = G.rings[G.rings.length - 1]; G.rings.pop(); } }
      for (let i = G.pulls.length - 1; i >= 0; i--) { const p = G.pulls[i]; p.life -= dt; if (p.life <= 0) { G.pulls[i] = G.pulls[G.pulls.length - 1]; G.pulls.pop(); } }
      /* jejak partikel untuk Speed (hijau) & Boost (warna skin) - hanya cacing yang terlihat di layar */
      if (qLevel < 2 && G.parts.length < partCap() - 50) {
        const vw = W / 2 / G.cam.z + 80, vh = Hh / 2 / G.cam.z + 80;
        for (let k = 0; k < G.list.length; k++) {
          const s = G.list[k]; if (!((s.fx & FX_SPD) || s.boost) || !s.alive || s.hidden || Math.random() > dt * 26) continue;
          const x = s.x[0], y = s.y[0]; if (Math.abs(x - G.cam.x) > vw || Math.abs(y - G.cam.y) > vh) continue;
          const i = Math.min(s.n - 1, 3), bx = s.x[i], by = s.y[i], a = s.a + Math.PI + rnd(-0.5, 0.5), v = rnd(50, 140), spd = (s.fx & FX_SPD) !== 0;
          addPart(bx + rnd(-s.r, s.r) * 0.6, by + rnd(-s.r, s.r) * 0.6, Math.cos(a) * v, Math.sin(a) * v, rnd(0.3, 0.55), 0.55, spd ? (Math.random() < 0.5 ? '#86efac' : '#22c55e') : (SKINS[s.skin] || SKINS[0]).a, rnd(2.2, 4.4));
        }
      }
      G.shake = Math.max(0, G.shake - dt);
      /* kamera dinamis: sedikit melihat ke depan arah gerak, zoom-out saat ngebut, hentakan zoom saat kill/emas */
      let tg = me; if (!me.alive) { const r = ranking(); tg = r[0] || me; }
      const C = G.cam, live = tg === me && me.alive, base = clamp(Math.min(W, Hh) / 640, 0.62, 1.15);
      const zt = base * (1 - clamp((me.r - 11) * 0.008, 0, 0.4)) * (live && me.boost ? 0.93 : 1) * (live && (me.fx & FX_SPD) ? 0.97 : 1);
      const lk = live ? Math.min(150, me.speed * spdMul(me) * 0.5) : 0, lt = 1 - Math.exp(-dt * 2.4), kc = 1 - Math.exp(-dt * 8);
      C.lx += (Math.cos(tg.a) * lk - C.lx) * lt; C.ly += (Math.sin(tg.a) * lk - C.ly) * lt;
      C.x += (tg.x[0] + C.lx - C.x) * kc; C.y += (tg.y[0] + C.ly - C.y) * kc; C.z += (zt - C.z) * (1 - Math.exp(-dt * 3.2));
      C.k *= Math.exp(-dt * 6); if (C.k < 0.003) C.k = 0;
    }
    function botManage(now) {
      if (G.online && !G.host) return;
      for (const s of G.list.slice()) if (s.isBot && s.local && !s.alive && s.respawnAt && now >= s.respawnAt) delSnake(s.id);
      const want = G.online ? (G.room ? G.roomBots : 0) : G.bm.count;
      const alive = [];
      for (const s of G.list) if (s.isBot && s.local) alive.push(s);
      const cur = alive.length;
      if (cur < want) {
        const mass = G.online ? rnd(10, 40) : botMass();   /* pengganti: acak 100-1.000, jarang 2.500-5.000 */
        makeBot(clamp(G.bm.skill * rnd(0.9, 1.1), 0.15, 1), mass, false);
      } else if (cur > want) {
        /* kurangi bot: buang yang paling lemah secara diam-diam (digantikan pemain / level) */
        alive.sort((a, b) => (a.alive === b.alive ? a.score - b.score : (a.alive ? 1 : -1)));
        const v = alive[0];
        if (v.alive) { killSnake(v, null, true); }
        delSnake(v.id);
      }
    }
    function humanCount() { let n = 0; for (const s of G.list) if (!s.isBot) n++; return Math.max(1, G.online ? Math.max(G.roster.size, n) : n); }

    /* ---------- render ---------- */
    let arenaGrad = null, pat = null, drawArr = [], goldVis = [], tHud = 0, tLb = 0, tMini = 0, leadCache = null;
    function rr(x, y, w, h, r, c) { c = c || ctx; c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.arcTo(x + w, y, x + w, y + r, r); c.lineTo(x + w, y + h - r); c.arcTo(x + w, y + h, x + w - r, y + h, r); c.lineTo(x + r, y + h); c.arcTo(x, y + h, x, y + h - r, r); c.lineTo(x, y + r); c.arcTo(x, y, x + r, y, r); c.closePath(); }
    function drawSnake(s, vx0, vx1, vy0, vy1, t) {
      const sk = SKINS[s.skin] || SKINS[0], A = s._A || (s._A = bodySprite(sk.a, false)), B = s._B || (s._B = bodySprite(sk.b, false)), n = s.n, r = s.r;
      const blink = s.shield > 0; if (blink) ctx.globalAlpha = 0.5 + 0.35 * Math.sin(t * 18);
      const hx = s.x[0], hy = s.y[0], a0 = ctx.globalAlpha;
      /* bayangan lembut di lantai: kesan tubuh "terangkat" (3D) */
      if (FX.shadow) {
        const sh = shadowSprite(), d = r * 2.5, ox = r * 0.3, oy = r * 0.42; ctx.globalAlpha = a0 * 0.9;
        for (let i = n - 1; i >= 0; i -= 2) { const x = s.x[i], y = s.y[i]; if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue; ctx.drawImage(sh, x + ox - d / 2, y + oy - d / 2, d, d); }
        ctx.globalAlpha = a0;
      }
      if (s.boost && qLevel < 2) {
        const gs = glowSprite(sk.a); ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < n; i += 3) { const x = s.x[i], y = s.y[i]; if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue; const d = r * 4.2; ctx.drawImage(gs, x - d / 2, y - d / 2, d, d); }
        ctx.globalCompositeOperation = 'source-over';
      } else if (FX.glow) {                                      /* aura neon tipis di sekeliling tubuh */
        const gs = glowSprite(sk.a), step = n > 90 ? 4 : 3, d = r * 3.5; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a0 * 0.42;
        for (let i = 0; i < n; i += step) { const x = s.x[i], y = s.y[i]; if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue; ctx.drawImage(gs, x - d / 2, y - d / 2, d, d); }
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a0;
      }
      const fx = s.fx;
      if (fx & (FX_SPD | FX_DBL) && qLevel < 2) {            /* glow di bawah badan: Speed = hijau memanjang, Skor x2 = emas di kepala */
        const prevA = ctx.globalAlpha; ctx.globalCompositeOperation = 'lighter';
        if (fx & FX_SPD) {
          const gs = glowSprite('#22c55e'), step = n > 40 ? 4 : 3; ctx.globalAlpha = prevA * 0.8;
          for (let i = 0; i < n; i += step) { const x = s.x[i], y = s.y[i]; if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue; const d = r * (4.6 - 2.2 * i / n); ctx.drawImage(gs, x - d / 2, y - d / 2, d, d); }
        }
        if (fx & FX_DBL) { const gs = glowSprite('#facc15'), d = r * (6.2 + 0.9 * Math.sin(t * 6)); ctx.globalAlpha = prevA * 0.9; ctx.drawImage(gs, s.x[0] - d / 2, s.y[0] - d / 2, d, d); }
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = prevA;
      }
      /* tubuh: gerak meliuk halus (hanya visual, tabrakan memakai posisi asli) */
      const skip = qLevel === 2 && n > 60 ? 2 : 1, wave = FX.wave && n > 8, amp = r * (s.boost ? 0.13 : 0.075), wt = t * (s.boost ? 11 : 7.5) + s.wph;
      for (let i = n - 1; i >= 1; i -= skip) {
        let x = s.x[i], y = s.y[i]; if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
        if (wave) {
          const dx = s.x[i - 1] - s.x[i < n - 1 ? i + 1 : i], dy = s.y[i - 1] - s.y[i < n - 1 ? i + 1 : i], l2 = dx * dx + dy * dy;
          if (l2 > 0.01) { const k = amp * Math.sin(wt - i * 0.5) * Math.min(1, i / 7) * Math.min(1, (n - i) / 6) / Math.sqrt(l2); x -= dy * k; y += dx * k; }
        }
        const ti = i > n - 10 ? 0.55 + 0.45 * (n - 1 - i) / 9 : 1, d = r * 2.13 * ti;
        ctx.drawImage(((i / 4) | 0) & 1 ? B : A, x - d / 2, y - d / 2, d, d);
      }
      if (hx > vx0 - 40 && hx < vx1 + 40 && hy > vy0 - 40 && hy < vy1 + 40) {
        const hd = r * 2.4 * (1 + 0.16 * s.chomp); ctx.drawImage(A, hx - hd / 2, hy - hd / 2, hd, hd);
        const ca = Math.cos(s.a), sa = Math.sin(s.a), ex = hx + ca * r * 0.42, ey = hy + sa * r * 0.42, px = -sa * r * 0.5, py = ca * r * 0.5, er = r * 0.37;
        const qx = ca * er * 0.35, qy = sa * er * 0.35, sq = r * 0.09;
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + px, ey + py, er, 0, TAU); ctx.arc(ex - px, ey - py, er, 0, TAU); ctx.fill();
        ctx.fillStyle = '#0b1220'; ctx.beginPath(); ctx.arc(ex + px + qx, ey + py + qy, er * 0.5, 0, TAU); ctx.arc(ex - px + qx, ey - py + qy, er * 0.5, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.arc(ex + px + qx - er * 0.16, ey + py + qy - er * 0.2, er * 0.17 + sq * 0.2, 0, TAU); ctx.arc(ex - px + qx - er * 0.16, ey - py + qy - er * 0.2, er * 0.17 + sq * 0.2, 0, TAU); ctx.fill();
      }
      if (blink) {
        ctx.globalAlpha = 0.5; ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(hx, hy, r * 1.9, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (fx && hx > vx0 - 260 && hx < vx1 + 260 && hy > vy0 - 260 && hy < vy1 + 260) drawFxOver(s, hx, hy, r, t, fx);
    }
    /* efek di atas badan: Magnet = cincin menyempit + jangkauan, Shield = gelembung, Skor x2 = kilau mengorbit */
    function drawFxOver(s, hx, hy, r, t, fx) {
      if (fx & FX_MAG) {
        const R0 = CFG.MAGNET_R; ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(244,63,94,.16)'; ctx.beginPath(); ctx.arc(hx, hy, R0, 0, TAU); ctx.stroke();
        const rings = qLevel < 2 ? 2 : 1; ctx.lineWidth = 3.2;
        for (let k = 0; k < rings; k++) {
          const ph = (t * 0.95 + k * 0.5) % 1, rad = R0 - (R0 - r * 1.6) * ph;
          ctx.globalAlpha = 0.12 + 0.6 * ph; ctx.strokeStyle = k ? '#fb7185' : '#f43f5e'; ctx.beginPath(); ctx.arc(hx, hy, rad, 0, TAU); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      if (fx & FX_SHD) {
        const left = s.local ? s.pu[1] : 9, sz = r * (4.7 + 0.25 * Math.sin(t * 5));
        ctx.globalAlpha = left < 1.6 ? 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 22)) : 0.95;
        ctx.drawImage(shieldSprite(), hx - sz / 2, hy - sz / 2, sz, sz); ctx.globalAlpha = 1;
      }
      if ((fx & FX_DBL) && qLevel < 2) {
        const sp = sparkSprite('#facc15');
        for (let k = 0; k < 3; k++) {
          const a = t * 2.3 + k * 2.094, tw = 0.5 + 0.5 * Math.sin(t * 8 + k * 2.1), sz = r * (0.9 + 0.9 * tw), rad = r * 2.3;
          ctx.globalAlpha = 0.5 + 0.5 * tw; ctx.drawImage(sp, hx + Math.cos(a) * rad - sz / 2, hy + Math.sin(a) * rad - sz / 2, sz, sz);
        }
        ctx.globalAlpha = 1;
      }
    }
    let fontEpoch = 0;
    try { if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { fontEpoch++; }); } catch (e) { /* */ }
    function tagWidth(s) {
      if (s._twE !== fontEpoch) { s._tw = null; s._twE = fontEpoch; }
      if (s._tw == null) { ctx.font = '700 12px Outfit,system-ui,sans-serif'; s._tw = ctx.measureText(s.name).width; }
      return s._tw;
    }
    /* pil nama digambar SEKALI ke kanvas kecil (2x) lalu hanya di-drawImage tiap frame: jauh lebih ringan di Android */
    function tagSprite(s) {
      const kind = s.isMe ? 0 : s.isBot ? 1 : 2, key = kind + '|' + fontEpoch + '|' + s.name;
      let tg = s._tg; if (tg && tg.k === key) return tg;
      const tw = tagWidth(s), h = 19, P = 3, SC = 2, w = Math.ceil(tw + (kind === 0 ? 44 : kind === 1 ? 36 : 28)), cw = w + P * 2, ch = h + 6 + P * 2;
      const c = mk(cw * SC, ch * SC), x = c.getContext('2d'), x0 = P, y0 = P, sy = y0 + h / 2; x.scale(SC, SC);
      x.textBaseline = 'middle'; x.textAlign = 'left';
      if (kind === 0) {
        rr(x0, y0, w, h, 9.5, x); x.fillStyle = 'rgba(250,204,21,.96)'; x.fill();
        x.fillStyle = '#422006'; x.font = '800 8px Outfit,system-ui,sans-serif'; x.fillText('KAMU', x0 + 7, sy + 0.5);
        x.font = '700 12px Outfit,system-ui,sans-serif'; x.fillText(s.name, x0 + 37, sy + 0.5);
        x.fillStyle = 'rgba(250,204,21,.96)'; x.beginPath(); x.moveTo(x0 + w / 2 - 5, sy + h / 2 - 1); x.lineTo(x0 + w / 2 + 5, sy + h / 2 - 1); x.lineTo(x0 + w / 2, sy + h / 2 + 5); x.fill();
      } else if (kind === 1) {
        rr(x0, y0, w, h, 9.5, x); x.fillStyle = 'rgba(31,41,55,.85)'; x.fill(); x.strokeStyle = 'rgba(251,146,60,.9)'; x.lineWidth = 1; x.stroke();
        rr(x0 + 3, sy - 7, 24, 14, 7, x); x.fillStyle = '#fb923c'; x.fill();
        x.fillStyle = '#1c1917'; x.font = '800 8px Outfit,system-ui,sans-serif'; x.fillText('BOT', x0 + 7, sy + 0.5);
        x.fillStyle = '#d1d5db'; x.font = '600 12px Outfit,system-ui,sans-serif'; x.fillText(s.name, x0 + 31, sy + 0.5);
      } else {
        rr(x0, y0, w, h, 9.5, x); x.fillStyle = 'rgba(37,99,235,.9)'; x.fill(); x.strokeStyle = 'rgba(147,197,253,.9)'; x.lineWidth = 1; x.stroke();
        x.fillStyle = '#fff'; x.beginPath(); x.arc(x0 + 11, sy - 2.5, 2.8, 0, TAU); x.fill(); x.beginPath(); x.arc(x0 + 11, sy + 7, 5, Math.PI, 0); x.fill();
        x.font = '700 12px Outfit,system-ui,sans-serif'; x.fillText(s.name, x0 + 20, sy + 0.5);
      }
      tg = { k: key, c: c, w: w, cw: cw, ch: ch, P: P }; s._tg = tg; return tg;
    }
    function drawTag(s, sx, sy, leader) {
      const tg = tagSprite(s), h = 19;
      ctx.drawImage(tg.c, sx - tg.w / 2 - tg.P, sy - h / 2 - tg.P, tg.cw, tg.ch);
      if (s.fx) {                                           /* lencana power-up aktif di samping nama */
        let bx = sx + tg.w / 2 + 3; ctx.textBaseline = 'middle';
        for (let k = 0; k < 4; k++) {
          if (!(s.fx & (1 << k))) continue;
          ctx.fillStyle = 'rgba(8,16,32,.85)'; ctx.beginPath(); ctx.arc(bx + 8, sy, 8, 0, TAU); ctx.fill(); ctx.strokeStyle = PU[k].c; ctx.lineWidth = 1.5; ctx.stroke();
          if (k === 3) { ctx.fillStyle = PU[k].c; ctx.font = '900 8px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillText('x2', bx + 8, sy + 0.5); ctx.textAlign = 'left'; }
          else { ctx.save(); ctx.translate(bx + 8 - 5, sy - 5); ctx.scale(10 / 24, 10 / 24); ctx.fillStyle = PU[k].c; ctx.fill(PU_P2D[k] || (PU_P2D[k] = new Path2D(PU_PATH[k]))); ctx.restore(); }
          bx += 18;
        }
      }
      if (leader) { const cx = sx, cy = sy - h / 2 - 7; ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.moveTo(cx - 8, cy + 5); ctx.lineTo(cx - 8, cy - 3); ctx.lineTo(cx - 4, cy + 1); ctx.lineTo(cx, cy - 5); ctx.lineTo(cx + 4, cy + 1); ctx.lineTo(cx + 8, cy - 3); ctx.lineTo(cx + 8, cy + 5); ctx.closePath(); ctx.fill(); }
    }
    /* ---- Arena Event: zona di lantai arena, peti hadiah, panah penunjuk arah ---- */
    function evZone(t, vx0, vx1, vy0, vy1) {
      const e = G.ev; if (!e || !e.r || e.x + e.r < vx0 || e.x - e.r > vx1 || e.y + e.r < vy0 || e.y - e.r > vy1) return;
      const T = EVT[e.k], left = (e.end - performance.now()) / 1000, fade = left < 3 ? 0.45 + 0.55 * Math.abs(Math.sin(t * 9)) : 1, pul = 0.5 + 0.5 * Math.sin(t * 3);
      ctx.globalAlpha = fade; ctx.drawImage(zoneSprite(T.c), e.x - e.r, e.y - e.r, e.r * 2, e.r * 2);
      ctx.lineWidth = 7; ctx.strokeStyle = rgba(T.c, 0.45 + 0.3 * pul); ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, TAU); ctx.stroke();
      const ph = (t * 0.5) % 1; ctx.globalAlpha = fade * (1 - ph) * 0.55; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(e.x, e.y, e.r * (0.25 + 0.75 * ph), 0, TAU); ctx.stroke();
      if (qLevel < 2 && e.k === EV_RUSH) {
        const sp = sparkSprite('#fde047');
        for (let k = 0; k < 8; k++) { const a = t * 0.5 + k * 0.785, rr2 = e.r * (0.3 + 0.55 * ((k * 0.37 + t * 0.15) % 1)), tw = 0.5 + 0.5 * Math.sin(t * 6 + k * 1.7), sz = 18 + tw * 22; ctx.globalAlpha = fade * (0.3 + 0.7 * tw); ctx.drawImage(sp, e.x + Math.cos(a) * rr2 - sz / 2, e.y + Math.sin(a) * rr2 - sz / 2, sz, sz); }
      }
      ctx.globalAlpha = 1;
    }
    function evGift(t, vx0, vx1, vy0, vy1) {
      const e = G.ev; if (!e || e.k !== EV_GIFT || e.claimed || e.x < vx0 - 220 || e.x > vx1 + 220 || e.y < vy0 - 220 || e.y > vy1 + 220) return;
      const left = (e.end - performance.now()) / 1000, fade = left < 4 ? 0.5 + 0.5 * Math.abs(Math.sin(t * 9)) : 1, ph = (t * 0.8) % 1;
      ctx.strokeStyle = '#f472b6'; ctx.lineWidth = 1 + 5 * (1 - ph); ctx.globalAlpha = fade * (1 - ph) * 0.8; ctx.beginPath(); ctx.arc(e.x, e.y, 30 + 150 * ph, 0, TAU); ctx.stroke();
      const d = 118 * (1 + 0.05 * Math.sin(t * 4)); ctx.globalAlpha = fade; ctx.drawImage(giftSprite(), e.x - d / 2, e.y - d / 2 + Math.sin(t * 2.6) * 6, d, d);
      if (qLevel < 2) { const sp = sparkSprite('#f9a8d4'); for (let q = 0; q < 3; q++) { const a = t * 1.8 + q * 2.094, tw = 0.5 + 0.5 * Math.sin(t * 6 + q * 2), sz = 14 + tw * 14; ctx.globalAlpha = fade * (0.35 + 0.65 * tw); ctx.drawImage(sp, e.x + Math.cos(a) * 52 - sz / 2, e.y + Math.sin(a) * 52 - sz / 2, sz, sz); } }
      ctx.globalAlpha = 1;
    }
    /* panah di tepi layar menuju event bila pusatnya di luar layar (+ jarak) */
    function evArrow(cx, cy, z, t) {
      const e = G.ev, me = G.me; if (!e || e.claimed || !me) return;
      const sx = (e.x - cx) * z + W / 2, sy = (e.y - cy) * z + Hh / 2;
      if (sx > 0 && sx < W && sy > 0 && sy < Hh) return;
      const dx = sx - W / 2, dy = sy - Hh / 2, hw = W / 2 - 34, hh = dy < 0 ? Hh / 2 - 80 : Hh / 2 - 60;
      const s = Math.min(1, hw / Math.max(1e-6, Math.abs(dx)), hh / Math.max(1e-6, Math.abs(dy))), px = W / 2 + dx * s, py = Hh / 2 + dy * s, a = Math.atan2(dy, dx), col = EVT[e.k].c, pu = 1 + 0.12 * Math.sin(t * 6);
      ctx.save(); ctx.translate(px, py); ctx.globalAlpha = 0.95;
      ctx.rotate(a); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(25, 0); ctx.lineTo(16, -7); ctx.lineTo(16, 7); ctx.closePath(); ctx.fill(); ctx.rotate(-a);
      ctx.fillStyle = 'rgba(8,16,32,.88)'; ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, 0, 14 * pu, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, TAU); ctx.fill();
      ctx.font = '800 9px Outfit,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
      ctx.fillText(Math.round(Math.hypot(e.x - me.x[0], e.y - me.y[0]) / 10) + 'm', 0, 26);
      ctx.restore(); ctx.textAlign = 'left';
    }
    function render(now) {
      const z = G.cam.z * (1 + G.cam.k * 0.06), t = now / 1000;
      /* guncangan: getaran halus berfrekuensi tinggi yang meredam kuadratik (bukan acak patah-patah) */
      const shk = G.shake > 0 ? Math.min(1, G.shake * 2) : 0, sh = shk * shk * 18;
      const cx = G.cam.x + (sh ? (Math.sin(t * 61) + Math.sin(t * 37 + 1.3)) * 0.5 * sh : 0), cy = G.cam.y + (sh ? (Math.sin(t * 53 + 2.1) + Math.sin(t * 43)) * 0.5 * sh : 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = '#02060c'; ctx.fillRect(0, 0, W, Hh);
      ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (W / 2 - cx * z), dpr * (Hh / 2 - cy * z));
      const vx0 = cx - W / 2 / z - 50, vx1 = cx + W / 2 / z + 50, vy0 = cy - Hh / 2 / z - 50, vy1 = cy + Hh / 2 / z + 50;
      if (!arenaGrad) { arenaGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, R); arenaGrad.addColorStop(0, '#0f2a47'); arenaGrad.addColorStop(0.7, '#0a1c31'); arenaGrad.addColorStop(1, '#07111f'); }
      ctx.fillStyle = arenaGrad; ctx.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0);
      if (FX.grid) { if (!pat) pat = ctx.createPattern(bgTile(), 'repeat'); ctx.fillStyle = pat; ctx.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0); }
      /* cahaya dinamis: lantai di sekitar pemain tersorot warna skinnya */
      { const lm = G.me; if (qLevel < 2 && lm && lm.alive) { const d = lm.r * 17, ga = glowSprite((SKINS[lm.skin] || SKINS[0]).a); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 + 0.07 * Math.sin(t * 2); ctx.drawImage(ga, lm.x[0] - d / 2, lm.y[0] - d / 2, d, d); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; } }
      /* dinding arena neon - hanya digambar bila tepi arena terlihat (hemat GPU) */
      if (Math.hypot(cx, cy) + Math.hypot(W / 2, Hh / 2) / z + 80 > R - 320) {
        const bp = 0.5 + 0.5 * Math.sin(t * 2.4);
        ctx.fillStyle = '#02060c'; ctx.beginPath(); ctx.rect(vx0 - 10, vy0 - 10, vx1 - vx0 + 20, vy1 - vy0 + 20); ctx.arc(0, 0, R, 0, TAU, true); ctx.fill('evenodd');
        if (FX.glow) { ctx.strokeStyle = 'rgba(255,40,70,.022)'; ctx.lineWidth = 520; ctx.beginPath(); ctx.arc(0, 0, R - 260, 0, TAU); ctx.stroke(); }
        if (FX.glow) { ctx.strokeStyle = 'rgba(255,40,70,' + (0.03 + 0.02 * bp).toFixed(3) + ')'; ctx.lineWidth = 260; ctx.beginPath(); ctx.arc(0, 0, R - 130, 0, TAU); ctx.stroke();     /* pendar bahaya di sisi dalam */ }
        ctx.strokeStyle = 'rgba(255,50,80,' + (0.09 + 0.04 * bp).toFixed(3) + ')'; ctx.lineWidth = 90; ctx.beginPath(); ctx.arc(0, 0, R - 45, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,50,80,.12)'; ctx.lineWidth = 70; ctx.beginPath(); ctx.arc(0, 0, R + 35, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,80,100,.9)'; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(0, 0, R + 7, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,225,232,' + (0.6 + 0.3 * bp).toFixed(2) + ')'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, 0, R + 1.5, 0, TAU); ctx.stroke();
        if (FX.glow) {                                       /* garis putus-putus berjalan, hanya di sisi yang terlihat */
          const ca = Math.atan2(cy, cx), sp = Math.min(Math.PI, (Math.hypot(W / 2, Hh / 2) / z + 200) / R * 1.2 + 0.1);
          ctx.setLineDash([70, 46]); ctx.lineDashOffset = -t * 60; ctx.strokeStyle = 'rgba(255,120,140,.42)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, R + 30, ca - sp, ca + sp); ctx.stroke(); ctx.setLineDash([]);
        }
      }
      evZone(t, vx0, vx1, vy0, vy1);
      /* makanan */
      goldVis.length = 0;
      { const c0 = gcell(vx0), c1 = gcell(vx1), r0 = gcell(vy0), r1 = gcell(vy1), pulse = qLevel < 2;
        for (let gy = r0; gy <= r1; gy++) for (let gx = c0; gx <= c1; gx++) {
          for (let i = gridHead[gy * GN + gx]; i >= 0; i = gridNext[i]) {
            if (!F.on[i]) continue; const x = F.x[i], y = F.y[i]; if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
            if (F.g[i]) { goldVis.push(i); continue; }
            const v = F.v[i], d = (5 + v * 2.4) * 5.64 * (pulse ? 1 + 0.1 * Math.sin(t * 3.4 + i) : 1);
            ctx.drawImage(FSPR[F.c[i]] || (FSPR[F.c[i]] = foodSprite(FOOD_COLORS[F.c[i]])), x - d / 2, y - d / 2, d, d);
          }
        } }
      for (let i = 0; i < G.dyn.length; i++) {
        const f = G.dyn[i]; if (f.x < vx0 || f.x > vx1 || f.y < vy0 || f.y > vy1) continue;
        if (f.v >= CFG.GOLD_VALUE - 0.5) { const gd = 100 * (1 + 0.07 * Math.sin(t * 4.2 + i)); ctx.drawImage(goldSprite(), f.x - gd / 2, f.y - gd / 2, gd, gd); continue; }   /* koin emas dari Hujan Emas */
        const d = (5 + Math.min(f.v, 4) * 2.4) * 5.64 * (1 + 0.1 * Math.sin(t * 4 + i));
        ctx.drawImage(foodSprite(SKINS[f.c].a), f.x - d / 2, f.y - d / 2, d, d);
      }
      /* golden food: koin emas berdenyut + kilau berputar */
      if (goldVis.length) {
        const gs = goldSprite(), sp = sparkSprite('#fde047');
        for (let k = 0; k < goldVis.length; k++) {
          const i = goldVis[k], x = F.x[i], y = F.y[i], d = 104 * (1 + 0.07 * Math.sin(t * 4.2 + i));
          ctx.drawImage(gs, x - d / 2, y - d / 2, d, d);
          if (qLevel < 2) for (let q = 0; q < 3; q++) {
            const a = t * 1.6 + q * 2.094 + i, tw = 0.5 + 0.5 * Math.sin(t * 6 + q * 2 + i), sz = 16 + tw * 16;
            ctx.globalAlpha = 0.35 + tw * 0.65; ctx.drawImage(sp, x + Math.cos(a) * 40 - sz / 2, y + Math.sin(a) * 40 - sz / 2, sz, sz);
          }
          ctx.globalAlpha = 1;
        }
      }
      /* power-up di arena: melayang pelan + glow */
      for (let i = 0; i < PWN; i++) {
        if (!PW.on[i]) continue; const x = PW.x[i], y = PW.y[i] + Math.sin(t * 2.4 + i) * 4; if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
        const d = 84 * (1 + 0.06 * Math.sin(t * 3 + i * 1.7));
        ctx.drawImage(puSprite(PW.t[i]), x - d / 2, y - d / 2, d, d);
      }
      evGift(t, vx0, vx1, vy0, vy1);
      /* cacing (yang besar di atas) */
      drawArr.length = 0; for (let k = 0; k < G.list.length; k++) { const s = G.list[k]; if (s.alive && !s.hidden) drawArr.push(s); }
      drawArr.sort((a, b) => a.mass - b.mass);
      for (let k = 0; k < drawArr.length; k++) drawSnake(drawArr[k], vx0, vx1, vy0, vy1, t);
      /* makanan yang ditarik magnet meluncur ke kepala */
      for (let i = 0; i < G.pulls.length; i++) {
        const p = G.pulls[i], u = 1 - p.life / p.max, e = u * u * (3 - 2 * u), d = p.d * (1 - 0.55 * u);
        const x = p.x + (p.s.x[0] - p.x) * e, y = p.y + (p.s.y[0] - p.y) * e;
        if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
        ctx.drawImage(foodSprite(p.c), x - d, y - d, d * 2, d * 2);
      }
      /* cincin gelombang (pickup power-up / golden) */
      for (let i = 0; i < G.rings.length; i++) {
        const r = G.rings[i], u = 1 - r.life / r.max, e = 1 - (1 - u) * (1 - u);
        if (r.x < vx0 - r.r1 || r.x > vx1 + r.r1 || r.y < vy0 - r.r1 || r.y > vy1 + r.r1) continue;
        ctx.globalAlpha = clamp(1 - u, 0, 1) * 0.9; ctx.strokeStyle = r.c; ctx.lineWidth = 2 + 6 * (1 - u);
        ctx.beginPath(); ctx.arc(r.x, r.y, 14 + (r.r1 - 14) * e, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      /* partikel */
      if (G.parts.length) {
        if (qLevel < 2) {
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < G.parts.length; i++) { const p = G.parts[i], d = p.s * 6.4; ctx.globalAlpha = clamp(p.life / p.max * 1.6, 0, 1); ctx.drawImage(glowSprite(p.c), p.x - d / 2, p.y - d / 2, d, d); }
          ctx.globalCompositeOperation = 'source-over';
        } else for (let i = 0; i < G.parts.length; i++) { const p = G.parts[i]; ctx.globalAlpha = clamp(p.life / p.max * 1.6, 0, 1); ctx.fillStyle = p.c; ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
      }
      ctx.globalAlpha = 1;
      /* lapisan layar: nama, penanda, teks melayang */
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (FX.dust) {                                         /* debu cahaya melayang (parallax di depan lantai) */
        const ds = dustSprite(), pw = W + 120, ph = Hh + 120; ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < DUST.length; i++) {
          const d = DUST[i], px = (((d.u * pw - cx * z * d.k + t * d.vx) % pw) + pw) % pw - 60, py = (((d.v * ph - cy * z * d.k + t * d.vy) % ph) + ph) % ph - 60, sz = d.s * (0.85 + 0.15 * Math.sin(t * 1.7 + i));
          ctx.globalAlpha = d.a * (0.6 + 0.4 * Math.sin(t * 1.3 + i * 2.1)); ctx.drawImage(ds, px - sz / 2, py - sz / 2, sz, sz);
        }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }
      const lead = leadCache;
      for (let k = 0; k < drawArr.length; k++) {
        const s = drawArr[k], sx = (s.x[0] - cx) * z + W / 2, sy = (s.y[0] - cy) * z + Hh / 2;
        if (sx < -80 || sx > W + 80 || sy < -60 || sy > Hh + 60) continue;
        if (s.isMe) { ctx.strokeStyle = 'rgba(34,211,238,' + (0.55 + 0.3 * Math.sin(t * 5)) + ')'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(sx, sy, s.r * z + 6, 0, TAU); ctx.stroke(); }
        drawTag(s, sx, sy - s.r * z - 17, s === lead && drawArr.length > 1);
      }
      for (let i = 0; i < G.floats.length; i++) { const f = G.floats[i], sx = (f.x - cx) * z + W / 2, sy = (f.y - cy) * z + Hh / 2; ctx.globalAlpha = clamp(f.life, 0, 1); ctx.fillStyle = f.c; ctx.font = '800 15px Outfit,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillText(f.t, sx, sy); }
      ctx.globalAlpha = 1; ctx.textAlign = 'left';
      evArrow(cx, cy, z, t);
    }
    function drawMini() {
      const S = H.mini.width, c = S / 2, k = (S / 2 - 3) / R;
      mctx.clearRect(0, 0, S, S); mctx.fillStyle = 'rgba(6,16,30,.72)'; mctx.beginPath(); mctx.arc(c, c, c - 1, 0, TAU); mctx.fill();
      mctx.strokeStyle = 'rgba(255,80,100,.85)'; mctx.lineWidth = 2; mctx.stroke();
      for (let i = 0; i < G.list.length; i++) {
        const s = G.list[i]; if (!s.alive || s.hidden || s.isMe) continue;
        mctx.fillStyle = s.isBot ? '#fb923c' : '#60a5fa'; mctx.beginPath(); mctx.arc(c + s.x[0] * k, c + s.y[0] * k, 2, 0, TAU); mctx.fill();
      }
      /* golden food: titik emas berkedip di minimap */
      { const tt = performance.now() / 1000; mctx.fillStyle = '#fde047';
        for (let i = 0; i < GOLDS.length; i++) { const g = GOLDS[i]; if (!F.on[g]) continue; mctx.globalAlpha = 0.55 + 0.45 * Math.sin(tt * 5 + i); mctx.beginPath(); mctx.arc(c + F.x[g] * k, c + F.y[g] * k, 2.6, 0, TAU); mctx.fill(); }
        mctx.globalAlpha = 1; }
      /* Arena Event: lingkaran zona / titik hadiah berdenyut di minimap */
      { const e = G.ev; if (e && !e.claimed) {
        const T = EVT[e.k], ex = c + e.x * k, ey = c + e.y * k, pp = 0.5 + 0.5 * Math.sin(performance.now() / 260);
        mctx.strokeStyle = T.c; mctx.lineWidth = 1.6; mctx.globalAlpha = 0.45 + 0.55 * pp;
        mctx.beginPath(); mctx.arc(ex, ey, e.r ? Math.max(4, e.r * k) : 4 + 3 * pp, 0, TAU); mctx.stroke();
        mctx.globalAlpha = 1; mctx.fillStyle = T.c; mctx.beginPath(); mctx.arc(ex, ey, e.r ? 2.4 : 3.6, 0, TAU); mctx.fill();
      } }
      const me = G.me; if (me && me.alive) { mctx.fillStyle = '#fde047'; mctx.beginPath(); mctx.arc(c + me.x[0] * k, c + me.y[0] * k, 3.4, 0, TAU); mctx.fill(); mctx.strokeStyle = '#fff'; mctx.lineWidth = 1; mctx.stroke(); }
    }

    /* =====================================================================
       ONLINE — Supabase Realtime (Broadcast + Presence), tanpa tabel database
       - Direktori lobby : channel presence tunggal untuk auto-matchmaking
       - Lobby           : broadcast posisi (1 pesan / klien / tick) + presence roster
       - Host (pemain tertua) menjalankan bot; bot otomatis berkurang saat
         pemain masuk dan kembali mengisi slot saat pemain keluar.
       ===================================================================== */
    let client = null, ownClient = false, dirCh = null, lobCh = null, lobbyId = '', chDown = 0, netAcc = 0, lastRx = 0, joinedAt = 0, sleeping = false, tNetChk = 0;
    async function getClient() {
      const base = window.RYNTAX_SUPABASE;
      const url = (base && base.supabaseUrl) || CFG.SB_URL, key = (base && base.supabaseKey) || CFG.SB_KEY;
      try {
        const mod = await import('https://esm.sh/@supabase/supabase-js@2');
        ownClient = true;
        return mod.createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'rx-worm-rt' }, realtime: { params: { eventsPerSecond: 30 } } });
      } catch (e) { ownClient = false; if (base) return base; throw new Error('Supabase belum siap'); }
    }
    function subscribeCh(ch, onRuntime) {
      return new Promise((res, rej) => {
        let done = false; const to = setTimeout(() => { if (!done) { done = true; rej(new Error('Koneksi ke server timeout')); } }, 10000);
        ch.subscribe((st, err) => {
          if (st === 'SUBSCRIBED') { if (!done) { done = true; clearTimeout(to); res(); } else if (onRuntime) onRuntime('ok'); }
          else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') {
            if (!done) { done = true; clearTimeout(to); rej(err || new Error('Koneksi Realtime gagal (' + st + ')')); } else if (onRuntime) onRuntime(st);
          }
        });
      });
    }
    function hostFrom(roster) {
      let best = null; roster.forEach((m, sid) => { if (!best || (m.t || 0) < (best.t || 0) || ((m.t || 0) === (best.t || 0) && sid < best.sid)) best = { sid: sid, t: m.t || 0 }; });
      return best ? best.sid : '';
    }
    function becomeHost(on) {
      if (on && !G.ev && evNext < performance.now() + 5000) evNext = performance.now() + rnd(8000, 16000);   /* host baru melanjutkan jadwal event */
      for (const s of G.list) if (s.isBot) {
        s.local = on;
        if (on && !s.ai) { s.skill = BOT_ONLINE.skill; s.ai = newAi(); s.ai.want = s.a; s.shield = Math.max(s.shield, 0.5); }
        if (!on) s.ai = null;
      }
    }
    function onPresence() {
      if (!lobCh) return;
      const st = lobCh.presenceState(); G.roster.clear();
      for (const k in st) { const m = st[k] && st[k][0]; if (m) G.roster.set(m.sid || k, m); }
      for (const [sid, m] of G.roster) {
        if (sid === G.sid) continue; let s = G.snakes.get(sid);
        if (!s) { s = newSnake({ id: sid, name: String(m.name || 'Pemain').slice(0, 16), skin: m.skin | 0 }); s.hidden = true; addSnake(s); }
        else { s.name = String(m.name || s.name).slice(0, 16); s._tw = null; s.skin = m.skin | 0; s._A = s._B = null; }
      }
      for (const s of G.list) if (!s.isBot && !s.isMe && !G.roster.has(s.id)) { s.alive = false; delSnake(s.id); }
      if (G.room) {
        const nm = m => String((m && m.name) || 'Pemain').slice(0, 16), cur = new Map();
        for (const [sid, m] of G.roster) { cur.set(sid, nm(m)); if (m.cr) { G.roomBots = Math.min(20, +m.rb || 0); G.roomMax = +m.mp || 0; } }
        if (G.seenR) {
          for (const [sid, n] of cur) if (!G.seenR.has(sid) && sid !== G.sid) { feedMsg('<b>' + esc(n) + '</b> bergabung ke room'); sfx('pow'); }
          G.seenR.forEach((n, sid) => { if (!cur.has(sid)) feedMsg('<b>' + esc(n) + '</b> keluar dari room'); });
        }
        G.seenR = cur;
      }
      const hs = hostFrom(G.roster), was = G.host; G.hostSid = hs; G.host = hs === G.sid;
      if (G.host !== was) becomeHost(G.host);
      ui.net && ui.net(netInfo());
    }
    function netInfo() { let b = 0; for (const s of G.list) if (s.isBot) b++; return { lobby: lobbyId, room: G.room, humans: G.roster.size || 1, bots: b, host: G.host, ok: !chDown }; }
    function applyState(s, p, now) {
      if (p.al === 0) { s.alive = false; s.fx = 0; return; }
      if (s.hidden || !s.alive || (p.rc | 0) !== s.rc) {
        s.rc = p.rc | 0; s.mass = Math.min(CFG.MASS_MAX, +p.m || 10); s.alive = true; s.hidden = false; place(s, p.x, p.y, p.a); s.score = p.sc | 0; s.shield = 0.3;
      } else {
        s.tx = p.x; s.ty = p.y; s.ta2 = p.a; s.tAt = now; s.mass = Math.min(CFG.MASS_MAX, +p.m || s.mass); s.boost = !!p.b; s.shield = p.sh ? 0.4 : 0;
      }
      s.score = p.sc | 0; s.kills = p.k | 0; s.seen = now; s.fx = p.fx | 0;   /* efek power-up aktif (bitmask) */
    }
    function remoteDeath(s, d) {
      if (s) { s.alive = false; s.boost = false; }
      const dr = d.dr || [];
      for (let i = 0; i < dr.length; i++) { const q = dr[i]; if (q && q.length >= 5) addDrop(q[0], q[1], q[2], q[3], q[4]); }
      if (s && !d.q) {
        const col = SKINS[s.skin] ? SKINS[s.skin].a : '#fff', step = Math.max(1, (s.n / 10) | 0);
        for (let i = 0; i < s.n; i += step) burst(s.x[i], s.y[i], col, 2, 200);
        const k = d.k ? G.snakes.get(d.k) : null;
        killFeed(d.k ? (k || { name: '?' }) : null, s, k && k.local ? k.kills + 1 : 0);
      }
      if (d.k) {
        if (d.k === G.sid && G.me && G.me.alive) {
          const me = G.me, bn = bounty(d.sc | 0) * ((me.fx & FX_DBL) ? 2 : 1);
          me.kills++; me.score += bn; G.stats.kills++; Ach.ev('tk'); floatText(me.x[0], me.y[0] - 30, '+' + bn, '#fde047'); sfx('kill'); vib(35);
          const m = G.mk, nw = performance.now(); m.n = nw - m.t < 4500 ? m.n + 1 : 1; m.t = nw;
          if (m.n === 3) Ach.ev('mk'); else if (m.n === 4) Ach.ev('rp'); if (m.n >= 2) floatText(me.x[0], me.y[0] - 58, ['', '', 'DOUBLE KILL', 'TRIPLE KILL', 'RAMPAGE!'][Math.min(m.n, 4)], '#fb923c');
        }
        else if (G.host) { const b = G.snakes.get(d.k); if (b && b.isBot && b.local && b.alive) { b.kills++; b.score += bounty(d.sc | 0) * ((b.fx & FX_DBL) ? 2 : 1); } }
      }
    }
    function onNet(p) {
      if (!p || !G.me || p.s === G.sid || !G.online) return;
      const now = performance.now(); lastRx = now;
      let s = G.snakes.get(p.s);
      if (!s) { const m = G.roster.get(p.s); s = newSnake({ id: p.s, name: String((m && m.name) || 'Pemain').slice(0, 16), skin: (m && m.skin) | 0 }); s.hidden = true; addSnake(s); }
      if (p.e) for (let i = 0; i < p.e.length; i++) removeFood(p.e[i]);
      if (p.be) for (let i = 0; i < p.be.length; i++) removeFood(p.be[i]);
      if (p.pe) for (let i = 0; i < p.pe.length; i++) removePow(p.pe[i]);
      if (p.bpe) for (let i = 0; i < p.bpe.length; i++) removePow(p.bpe[i]);
      if (p.gc) for (let i = 0; i < p.gc.length; i++) gcNet(p.gc[i], now);
      if (p.ev) evNet(p.ev, now);
      if (p.ac && G.room) for (let i = 0; i < p.ac.length && i < 4; i++) feedMsg('<b>' + esc(s.name) + '</b> membuka <b style="color:#fde047">' + esc(String(p.ac[i]).slice(0, 28)) + '</b>');
      if (p.d) remoteDeath(s, p.d);
      applyState(s, p, now);
      if (p.bots) {
        for (let i = 0; i < p.bots.length; i++) {
          const b = p.bots[i]; let bs = G.snakes.get(b.i);
          if (!bs) { bs = newSnake({ id: b.i, name: String(b.n || 'Bot').slice(0, 16), skin: b.sk | 0, isBot: true }); bs.hidden = true; addSnake(bs); }
          if (bs.local) continue; b.al = 1; applyState(bs, b, now);
        }
      }
      if (p.bd) for (let i = 0; i < p.bd.length; i++) {
        const r = p.bd[i], bs = G.snakes.get(r.i); if (bs && bs.local) continue;
        remoteDeath(bs, r); if (bs && r.q) delSnake(bs.id);
      }
    }
    function netTick(dt, now) {
      if (!G.online || !lobCh) return;
      const hz = G.roster.size <= 2 ? CFG.NET_HZ_MAX : G.roster.size <= 4 ? 8 : G.roster.size <= 8 ? 6 : 5;
      netAcc += dt; if (netAcc >= 1 / hz) { netAcc = 0; sendNet(); }
      if (now - tNetChk > 1000) {
        tNetChk = now;
        for (const s of G.list.slice()) {
          if (s.local || s.isMe) continue;
          if (!s.isBot && !s.hidden && now - s.seen > 7000) s.hidden = true;
          if (s.isBot && now - s.seen > 2200 && s.seen > 0) delSnake(s.id);
          if (s.isBot && s.hidden && s.seen === 0 && now - (s.born || 0) > 4000) { s.seen = 1; }
        }
        const st = lobCh.state; const down = st !== 'joined' && st !== 'joining'; if (down) chDown++; else chDown = 0;
        ui.net && ui.net(netInfo());
        if (chDown > 14) { chDown = -9999; ui.netFail && ui.netFail('Koneksi ke server terputus.'); }
      }
    }
    function sendNet() {
      if (!lobCh || lobCh.state !== 'joined' || sleeping) return;
      const me = G.me, p = { s: G.sid, rc: me.rc };
      if (me.alive) { p.x = Math.round(me.x[0]); p.y = Math.round(me.y[0]); p.a = +me.a.toFixed(2); p.m = +me.mass.toFixed(1); p.sc = Math.round(me.score); p.k = me.kills; p.b = me.boost ? 1 : 0; p.sh = me.shield > 0 ? 1 : 0; p.al = 1; if (me.fx) p.fx = me.fx; } else p.al = 0;
      if (outEat.length) { p.e = outEat; outEat = []; }
      if (outPow.length) { p.pe = outPow; outPow = []; }
      if (outDeath) { p.d = outDeath; outDeath = null; }
      if (outGc.length) { p.gc = outGc; outGc = []; }
      if (outAch.length) { p.ac = outAch; outAch = []; }
      if (G.host) {
        if (G.ev && !G.ev.claimed) { const e = G.ev; p.ev = { n: e.n, k: e.k, x: Math.round(e.x), y: Math.round(e.y), l: +Math.max(0, (e.end - performance.now()) / 1000).toFixed(1), d: e.dur, sd: e.sd, gk: e.gk }; }
        const bl = []; for (const s of G.list) if (s.isBot && s.local && s.alive) bl.push({ i: s.id, n: s.name, sk: s.skin, x: Math.round(s.x[0]), y: Math.round(s.y[0]), a: +s.a.toFixed(2), m: +s.mass.toFixed(1), sc: Math.round(s.score), k: s.kills, b: s.boost ? 1 : 0, sh: s.shield > 0 ? 1 : 0, rc: s.rc, fx: s.fx | 0 });
        p.bots = bl; if (botEat.length) { p.be = botEat; botEat = []; } if (botPow.length) { p.bpe = botPow; botPow = []; } if (botDeath.length) { p.bd = botDeath; botDeath = []; }
      }
      try { const r = lobCh.send({ type: 'broadcast', event: 'u', payload: p }); if (r && r.catch) r.catch(() => {}); } catch (e) { /* */ }
    }
    async function leaveChannels() {
      try { if (lobCh) { try { lobCh.send({ type: 'broadcast', event: 'u', payload: { s: G.sid, rc: 0, al: 0 } }); } catch (e) { /* */ } await lobCh.untrack(); } } catch (e) { /* */ }
      try { if (lobCh && client) client.removeChannel(lobCh); } catch (e) { /* */ }
      try { if (dirCh) { await dirCh.untrack(); if (client) client.removeChannel(dirCh); } } catch (e) { /* */ }
      lobCh = null; dirCh = null;
    }
    async function joinLobby(id, meta) {
      ui.status('Masuk lobby ' + id.toUpperCase() + '…');
      const ch = client.channel(CFG.LOBBY_PREFIX + id, { config: { broadcast: { self: false, ack: false }, presence: { key: G.sid } } });
      lobCh = ch; lobbyId = id;
      ch.on('broadcast', { event: 'u' }, m => { try { onNet(m.payload); } catch (e) { console.warn('[worm] net', e); } });
      ch.on('presence', { event: 'sync' }, () => { try { onPresence(); } catch (e) { console.warn('[worm] presence', e); } });
      await subscribeCh(ch, st => { if (st !== 'ok') chDown = Math.max(chDown, 1); else chDown = 0; });
      resetWorld(hashStr(id)); createMe(); G.stats = newStats(); evNext = performance.now() + rnd(CFG.EV_FIRST[0], CFG.EV_FIRST[1]) * 1000;
      joinedAt = Date.now();
      await ch.track(Object.assign({ sid: G.sid, name: H.profile.name.slice(0, 16), skin: H.skin, t: joinedAt }, meta || {}));
      await sleep(900); onPresence();
      const cap = (G.room && G.roomMax) || CFG.MAX_HUMANS;
      if (G.roster.size > cap) {
        const arr = Array.from(G.roster.entries()).sort((a, b) => (a[1].t - b[1].t) || (a[0] < b[0] ? -1 : 1)), idx = arr.findIndex(x => x[0] === G.sid);
        if (idx >= cap) { try { await ch.untrack(); client.removeChannel(ch); } catch (e) { /* */ } lobCh = null; return false; }
      }
      return true;
    }
    async function startOnline(opts) {
      opts = opts || {}; G.room = opts.room ? String(opts.room).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) : ''; G.roomBots = Math.max(0, Math.min(20, +opts.bots || 0)); G.roomMax = +opts.max || 0; G.seenR = null;
      G.mode = 'online'; G.online = true; G.bm = BOT_ONLINE; G.sid = rid(8); G.running = false; G.host = false; G.roster.clear(); chDown = 0; sleeping = false;
      ui.status('Menghubungkan ke server…');
      client = await getClient(); if (!alive) return;
      if (G.room) {
        /* Private Room: lobby khusus (tidak didaftarkan di direktori matchmaking -> tidak bisa dimasuki pemain acak) */
        const ok = await joinLobby('p' + G.room.toLowerCase(), { cr: !!opts.create, rb: G.roomBots, mp: G.roomMax }); if (!alive) return;
        if (!ok) { await leaveChannels(); throw new Error('Room penuh (maksimal ' + (G.roomMax || CFG.MAX_HUMANS) + ' pemain).'); }
        if (!opts.create && G.roster.size < 2) { ui.status('Mencari room ' + G.room + '…'); await sleep(1400); if (!alive) return; onPresence(); if (G.roster.size < 2) { await leaveChannels(); throw new Error('Room ' + G.room + ' tidak ditemukan atau sudah kosong.'); } }
        G.running = true; lastRx = performance.now(); ui.net && ui.net(netInfo());
        feedMsg(opts.create ? 'Room <b>' + esc(G.room) + '</b> dibuat — undang temanmu!' : 'Masuk ke room <b>' + esc(G.room) + '</b>');
        return;
      }
      dirCh = client.channel(CFG.DIR_CHANNEL, { config: { presence: { key: G.sid } } });
      await subscribeCh(dirCh); if (!alive) return;
      ui.status('Mencari lobby tersedia…'); await sleep(1000);
      const excl = new Set(); let ok = false;
      for (let attempt = 0; attempt < 5 && alive && !ok; attempt++) {
        const counts = {}, st = dirCh.presenceState();
        for (const k in st) { const m = st[k] && st[k][0]; if (m && m.lobby && k !== G.sid) counts[m.lobby] = (counts[m.lobby] || 0) + 1; }
        let pickL = null, best = 0;
        for (const l in counts) if (!excl.has(l) && counts[l] < CFG.MAX_HUMANS && counts[l] > best) { best = counts[l]; pickL = l; }
        if (!pickL) pickL = rid(4);
        await dirCh.track({ sid: G.sid, lobby: pickL, t: Date.now() });
        ok = await joinLobby(pickL); if (!ok) { excl.add(pickL); ui.status('Lobby penuh, mencari lobby lain…'); await sleep(500); }
      }
      if (!ok) throw new Error('Semua lobby penuh. Coba lagi sebentar.');
      if (!alive) return;
      G.running = true; lastRx = performance.now(); ui.net && ui.net(netInfo());
      feedMsg('Terhubung ke lobby <b>' + esc(lobbyId.toUpperCase()) + '</b>');
    }

    /* ---------- kontrol dari UI ---------- */
    function respawn() {
      if (!G.me) return; respawnMe();
      if (G.online) { outDeath = null; sleeping = false; }
    }
    function onVisibility(hidden) {
      if (!G.me || !G.running) return;
      if (G.online) {
        if (hidden && G.me.alive) { endLife(); sleeping = true; G.me.alive = false; outDeath = { k: null, sc: Math.round(G.me.score), dr: [], q: 1 }; try { sendNet2(); } catch (e) { /* */ } }
        else if (!hidden && sleeping) { sleeping = false; respawnMe(); ui.wake && ui.wake(); }
      } else { G.paused = hidden || G.paused; if (hidden) { if (!evPauseT) evPauseT = performance.now(); ui.paused && ui.paused(true); } }
    }
    function sendNet2() { const was = sleeping; sleeping = false; sendNet(); sleeping = was; }
    function pause(on) {
      G.paused = !!on; lastT = performance.now();
      /* waktu jeda tidak menghabiskan durasi Arena Event */
      if (on) { if (!evPauseT) evPauseT = lastT; }
      else if (evPauseT) { const d = lastT - evPauseT; if (G.ev) G.ev.end += d; evNext += d; evPauseT = 0; }
    }
    /* daftar power-up aktif milik pemain -> chip timer di HUD (force = kirim segera, bukan menunggu tick 200 ms) */
    let puSig = '';
    function pushPu(force) {
      const me = G.me; if (!me || !ui.pu) return;
      const out = []; if (me.alive) for (let k = 0; k < 4; k++) if (me.pu[k] > 0) out.push({ k: k, left: me.pu[k], total: PU[k].dur });
      const sig = out.map(o => o.k + ':' + Math.ceil(o.left * 4)).join(',');
      if (force || sig !== puSig) { puSig = sig; ui.pu(out); }
    }

    /* ---------- loop ---------- */
    function loop(t) {
      if (!alive) return; raf = requestAnimationFrame(loop);
      const rd = t - lastRaf; lastRaf = t; if (rd > 0 && rd < 100) rafEma = rafEma * 0.9 + rd * 0.1;
      /* layar 120/144Hz: batasi ~60-72 fps (hemat baterai & suhu); gerak game memakai dt sehingga kecepatannya tetap sama */
      if (rafEma < 9.6 && t - lastT < 16.67 - rafEma * 0.5) return;
      const cap = (gfx ? gfx.fps : 0) || autoCap;
      if (cap && t - lastT < 1000 / cap - Math.min(rafEma, 16.7) * 0.5) return;
      let raw = (t - lastT) / 1000; lastT = t; if (raw > 0.5 || raw <= 0) raw = 0.016;
      const dt = Math.min(raw, 0.05);
      frameEma = frameEma * 0.96 + (raw * 1000 - (cap ? Math.max(0, 1000 / cap - 16.7) : 0)) * 0.04;
      /* FPS adaptif: sudah kualitas terendah tapi masih berat = kunci 30 fps agar stabil */
      if (qAuto && G.running && !G.paused && qLevel === 2 && frameEma > 30 ) { if (++lowCount > 90) autoCap = 30; } else lowCount = 0;
      if (qAuto && G.running && !G.paused) {
        if (frameEma > 27) { slowCount++; qFast = 0; } else { slowCount = Math.max(0, slowCount - 1); qFast = frameEma < 18.5 ? qFast + 1 : 0; }
        if (slowCount > 90 && qLevel < 2) { qLevel++; slowCount = 0; frameEma = 16; qFast = 0; qBlock++; qUpAt = t; syncFx(); resize(); ui.quality && ui.quality(qLevel); }
        else if (qFast > 1500 && qLevel > autoStart && qBlock < 2 && t - qUpAt > 30000) { qLevel--; qFast = 0; qUpAt = t; syncFx(); resize(); }   /* lancar >25 dtk: naikkan lagi kualitas (maks 1x pemulihan) */
      }
      if (G.running && !G.paused) { update(dt, t); netTick(dt, t); }
      if (G.me) {
        render(t);
        if (t - tHud > 200) {
          tHud = t; const me = G.me, rk = ranking(), pos = rk.indexOf(me); leadCache = rk[0] || null;
          ui.hud({ score: Math.floor(me.score), len: Math.floor(me.mass), rank: pos < 0 ? '-' : pos + 1, total: rk.length, alive: me.alive, boost: me.mass > CFG.BOOST_MIN, dur: G.stats.dur, kills: G.stats.kills, maxLen: G.stats.maxLen });
          ui.edge && ui.edge(me.alive ? clamp((Math.sqrt(me.x[0] * me.x[0] + me.y[0] * me.y[0]) - (R - 320)) / 300, 0, 1) : 0);
          if (t - tLb > 420) {
            tLb = t; const rows = rk.slice(0, 7).map((s, i) => ({ n: s.name, sc: Math.floor(s.score), len: Math.floor(s.mass), me: s.isMe, bot: s.isBot, i: i + 1 }));
            if (pos >= 7) rows.push({ n: me.name, sc: Math.floor(me.score), len: Math.floor(me.mass), me: true, bot: false, i: pos + 1, gap: true });
            ui.lb(rows);
          }
          if (G.feed.length && t - G.feed[0].t > 5000) { G.feed.shift(); ui.feed && ui.feed(G.feed); }
          if (G.kf.length && t - G.kf[0].t > CFG.KF_LIFE) { while (G.kf.length && t - G.kf[0].t > CFG.KF_LIFE) G.kf.shift(); ui.kf && ui.kf(G.kf); }
          pushPu(false); pushEv();
          if (me.alive && G.running && !sleeping) Ach.live(G.stats);
        }
        if (t - tMini > 130) { tMini = t; drawMini(); }
      }
    }
    function applyGfx() {
      gfx = window.RxGfx ? RxGfx.opts() : null;
      qAuto = !gfx; qLevel = gfx ? (gfx.parts ? 0 : 2) : autoStart;
      autoCap = 0; lowCount = 0; qBlock = 0; qFast = 0; slowCount = 0; syncFx(); resize();
    }
    window.addEventListener('rx:gfx', applyGfx);
    applyGfx(); raf = requestAnimationFrame(loop);

    return {
      G: G, ctl: ctl, resize: resize, respawn: respawn, pause: pause, onVisibility: onVisibility,
      startOffline: startOffline, startOnline: startOnline,
      setSound(v) { sndOn = !!v; if (v) audio(); },
      applyGfx: applyGfx,
      audio: audio,
      async stop() { alive = false; cancelAnimationFrame(raf); window.removeEventListener('rx:gfx', applyGfx); try { unAch(); Ach.flush(); } catch (e) { /* */ } try { if (G.me && G.me.alive && G.running) endLife(); } catch (e) { /* */ } G.running = false; await leaveChannels(); try { if (ownClient && client && client.realtime) client.realtime.disconnect(); } catch (e) { /* */ } client = null; try { actx && actx.close(); } catch (e) { /* */ } },
      info: () => ({ botMode: G.online ? '' : G.bm.n, stats: G.stats }),
      dbg: () => ({ F: F, PW: PW, GOLDS: GOLDS, killSnake: killSnake, makeBot: makeBot, eatCheck: eatCheck, evForce: k => evStartHost(performance.now(), k), claimGift: claimGift })   /* hanya dipakai bila window.__WA_DEBUG (pengujian) */
    };
  }

  /* =====================================================================
     UI: gaya, menu, overlay layar penuh, kontrol sentuh
     ===================================================================== */
  const CSS = `
.wa{--navy:#050b1a;--navy2:#0a1630;--navy3:#0f1f40;--cy:#22d3ee;--gr:#39ff88;--mut:#8fa6c8;--dim:#5d7399;--ln:rgba(34,211,238,.17);--c1:#22d3ee;--c2:#39ff88;--bg:#050b1a;position:relative;border-radius:22px;overflow:hidden;color:#fff;font-family:Outfit,system-ui,sans-serif;background:linear-gradient(180deg,#0a1630 0%,#050b1a 42%);border:1px solid var(--ln);box-shadow:0 18px 50px rgba(2,8,24,.55)}
.wa *{box-sizing:border-box}
@media(max-width:1023px){.wa{margin-bottom:calc(92px + env(safe-area-inset-bottom,0px))}}
/* ---- banner ---- */
.wa-hero{position:relative;height:200px;overflow:hidden}
.wa-prev{position:absolute;inset:0;width:100%;height:100%}
.wa-hero::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(5,11,26,.35) 0%,rgba(5,11,26,0) 34%,rgba(5,11,26,.78) 78%,#0a1630 100%),radial-gradient(70% 55% at 50% 100%,rgba(57,255,136,.14),transparent 70%)}
.wa-hbar{position:absolute;left:14px;right:14px;top:12px;z-index:2;display:flex;align-items:center;justify-content:space-between}
.wa-live{display:inline-flex;align-items:center;gap:7px;font:700 .6rem 'Space Grotesk',sans-serif;letter-spacing:.16em;padding:6px 11px;border-radius:99px;background:rgba(5,11,26,.62);border:1px solid rgba(57,255,136,.45);color:var(--gr);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.wa-live i{width:6px;height:6px;border-radius:50%;background:var(--gr);box-shadow:0 0 8px var(--gr);animation:waLive 1.6s ease-in-out infinite}
@keyframes waLive{50%{opacity:.35}}
.wa-gear{width:40px;height:40px;border-radius:13px;border:1px solid var(--ln);background:rgba(5,11,26,.62);color:#e6f6ff;font-size:1rem;cursor:pointer;display:grid;place-items:center;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);transition:transform .15s,border-color .15s}
.wa-gear:active{transform:scale(.92);border-color:var(--cy)}
.wa-logo{position:absolute;left:16px;right:16px;bottom:34px;z-index:2;text-align:center;line-height:1}
.wa-logo span{display:block;font:700 .62rem 'Space Grotesk',system-ui,sans-serif;letter-spacing:.38em;color:#7dd3fc;margin-bottom:7px;text-indent:.38em}
.wa-logo b{display:block;font:900 2.05rem Orbitron,Outfit,system-ui,sans-serif;letter-spacing:.05em;background:linear-gradient(90deg,#22d3ee,#39ff88);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;filter:drop-shadow(0 3px 14px rgba(34,211,238,.45))}
/* ---- isi ---- */
.wa-in{position:relative;z-index:3;margin-top:-26px;padding:0 14px 18px}
.wa-me{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:16px;background:rgba(10,22,48,.94);border:1px solid var(--ln);box-shadow:0 10px 26px -10px rgba(0,0,0,.6)}
.wa-av{width:38px;height:38px;border-radius:50%;flex:none;display:grid;place-items:center;font:800 1rem Outfit,sans-serif;color:#04222c;background:linear-gradient(135deg,#22d3ee,#39ff88);overflow:hidden;border:2px solid rgba(255,255,255,.4)}
.wa-av img{width:100%;height:100%;object-fit:cover;display:block}
.wa-who{min-width:0;flex:1}
.wa-me small{display:block;font:700 .58rem 'Space Grotesk',sans-serif;color:var(--mut);letter-spacing:.12em;text-transform:uppercase;line-height:1.2}
.wa-me b{display:block;font-size:.98rem;line-height:1.25;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wa-chip{flex:none;display:inline-flex;align-items:center;gap:5px;font:700 .58rem 'Space Grotesk',sans-serif;letter-spacing:.1em;padding:5px 9px;border-radius:99px;background:rgba(57,255,136,.12);color:var(--gr);border:1px solid rgba(57,255,136,.4);white-space:nowrap}
.wa-sec{display:flex;align-items:center;gap:8px;margin:20px 2px 10px;font:700 .68rem 'Space Grotesk',sans-serif;letter-spacing:.16em;text-transform:uppercase;color:var(--mut)}
.wa-sec::before{content:"";width:3px;height:13px;border-radius:2px;background:linear-gradient(var(--cy),var(--gr))}
.wa-sec em{margin-left:auto;font-style:normal;font-weight:600;letter-spacing:.04em;text-transform:none;color:var(--dim);font-size:.64rem}
/* ---- skin carousel ---- */
.wa-skins{position:relative;display:flex;gap:10px;overflow-x:auto;overflow-y:hidden;margin:0 -14px;padding:4px 14px 10px;scroll-snap-type:x proximity;scroll-padding:0 14px;scrollbar-width:none;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}
.wa-skins::-webkit-scrollbar{display:none}
.wa-sk{flex:none;scroll-snap-align:center;position:relative;width:74px;padding:11px 6px 9px;border-radius:16px;border:1px solid var(--ln);background:rgba(15,31,64,.6);display:flex;flex-direction:column;align-items:center;gap:8px;cursor:pointer;color:var(--mut);font:700 .66rem Outfit,sans-serif;transition:transform .18s,border-color .18s,background .18s,box-shadow .18s}
.wa-sk .sw{width:40px;height:40px;border-radius:50%;border:2px solid rgba(255,255,255,.22);box-shadow:inset 0 -6px 10px rgba(0,0,0,.22)}
.wa-sk .nm{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wa-sk:active{transform:scale(.95)}
.wa-sk.on{color:#fff;border-color:var(--cy);background:linear-gradient(180deg,rgba(34,211,238,.18),rgba(15,31,64,.7));box-shadow:0 0 0 1px var(--cy),0 10px 22px -8px rgba(34,211,238,.55)}
.wa-sk.on .sw{border-color:#fff}
.wa-sk.on::after{content:"";position:absolute;top:6px;right:6px;width:8px;height:8px;border-radius:50%;background:var(--gr);box-shadow:0 0 8px var(--gr)}
/* ---- kartu mode ---- */
.wa-modes{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.wa-card{--a:var(--cy);position:relative;display:flex;flex-direction:column;min-width:0;padding:13px 12px 12px;border-radius:20px;overflow:hidden;background:linear-gradient(165deg,rgba(15,31,64,.92),rgba(7,15,34,.96));border:1px solid var(--ln)}
.wa-card::before{content:"";position:absolute;right:-30px;top:-30px;width:110px;height:110px;border-radius:50%;background:radial-gradient(circle,var(--a),transparent 68%);opacity:.18;pointer-events:none}
.wa-card.off{--a:#39ff88}.wa-card.on{--a:#22d3ee}
.wa-card .ico{position:relative;width:38px;height:38px;border-radius:12px;display:grid;place-items:center;font-size:1rem;color:var(--a);background:rgba(255,255,255,.06);border:1px solid var(--a)}
.wa-card h3{position:relative;margin:11px 0 3px;font:800 .98rem Outfit,sans-serif;letter-spacing:.06em}
.wa-card p{position:relative;margin:0 0 11px;font-size:.72rem;line-height:1.42;color:var(--mut);flex:1}
.wa-chips{position:relative;display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:10px}
.wa-ch{border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);color:#cfe0f7;border-radius:10px;padding:7px 4px;font:700 .68rem Outfit,sans-serif;cursor:pointer;transition:background .15s,color .15s}
.wa-ch.on{background:linear-gradient(135deg,#22d3ee,#39ff88);border-color:transparent;color:#04222c}
.wa-btn{position:relative;display:flex;align-items:center;justify-content:center;gap:6px;width:100%;border:0;border-radius:13px;padding:12px 6px;font:800 .76rem Outfit,sans-serif;letter-spacing:.07em;white-space:nowrap;color:#04222c;cursor:pointer;background:linear-gradient(135deg,#22d3ee,#5eead4);box-shadow:0 8px 20px -6px rgba(34,211,238,.5);transition:transform .12s,filter .12s}
.wa-btn:active{transform:scale(.97);filter:brightness(1.08)}
.wa-btn.gr{background:linear-gradient(135deg,#39ff88,#a3e635);box-shadow:0 8px 20px -6px rgba(57,255,136,.5)}
.wa-btn.blue{background:rgba(34,211,238,.14);color:#67e8f9;border:1px solid rgba(34,211,238,.5);box-shadow:none}
.wa-btn.violet{background:linear-gradient(135deg,#22d3ee,#39ff88);color:#04222c;box-shadow:0 8px 20px -6px rgba(34,211,238,.45)}
.wa-btn.gold{background:linear-gradient(135deg,#39ff88,#22d3ee);color:#04222c}
.wa-btn.ghost{background:rgba(255,255,255,.09);color:#e6f1ff;box-shadow:none}
/* ---- achievement & private room (minimalis) ---- */
.wa-tiles{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}
.wa-tile{display:flex;flex-direction:column;gap:7px;min-width:0;text-align:left;padding:12px;border-radius:16px;background:rgba(15,31,64,.55);border:1px solid var(--ln);color:#fff;font-family:inherit;cursor:pointer;transition:transform .12s,border-color .15s}
.wa-tile:active{transform:scale(.97);border-color:var(--cy)}
.wa-tile .hd{display:flex;align-items:center;gap:8px;font:800 .7rem Outfit,sans-serif;letter-spacing:.04em;white-space:nowrap}
.wa-tile .hd i:first-child{flex:none;width:28px;height:28px;border-radius:9px;display:grid;place-items:center;font-size:.78rem;color:var(--cy);background:rgba(34,211,238,.12)}
.wa-tile.prv .hd i:first-child{color:var(--gr);background:rgba(57,255,136,.12)}
.wa-tile .hd .cv{display:none;margin-left:auto;color:var(--dim);font-size:.66rem}
@media(min-width:480px){.wa-tile .hd .cv{display:block}}
.wa-tile .sub{display:block;font-size:.68rem;line-height:1.4;color:var(--mut)}
.wa-tile .sub b{color:#fff}
.wa-tile .wa-pbar{margin:0}
.wa-ttl{display:inline-block;margin-top:2px;font:800 .56rem 'Space Grotesk',sans-serif;font-style:normal;letter-spacing:.1em;text-transform:uppercase;padding:2px 8px;border-radius:99px;background:rgba(34,211,238,.14);color:#a5f3fc;border:1px solid rgba(34,211,238,.4);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wa-ttl[hidden]{display:none}
/* ---- statistik 3 kolom ---- */
.wa-rec{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.wa-rec div{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:11px 4px 10px;border-radius:14px;background:rgba(15,31,64,.55);border:1px solid var(--ln);text-align:center;min-width:0}
.wa-rec i{font-size:.8rem;color:var(--cy);margin-bottom:6px}
.wa-rec div:nth-child(1) i{color:var(--gr)}
.wa-rec small{display:block;font:700 .52rem 'Space Grotesk',sans-serif;letter-spacing:.08em;line-height:1.25;color:var(--mut);min-height:2.5em;display:flex;align-items:center}
.wa-rec b{display:block;margin-top:2px;font:800 1rem Orbitron,Outfit,sans-serif;color:#fff;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* ---- opsi & toggle (dipakai menu pengaturan & room) ---- */
.wa-opts{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:13px}
.wa-opt{display:flex;align-items:center;gap:8px;font-size:.78rem;color:#b6c8e4}
.wa-opt select{background:#0e1a33;color:#e6f1ff;border:1px solid rgba(255,255,255,.18);border-radius:10px;padding:6px 8px;font:600 .78rem Outfit,sans-serif}
.wa-tg{width:44px;height:26px;border-radius:99px;border:0;background:#26354f;position:relative;cursor:pointer;padding:0;flex:none;transition:background .18s}
.wa-tg::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .18s}
.wa-tg.on{background:#16c768}.wa-tg.on::after{transform:translateX(18px)}
/* ---- panel pengaturan ---- */
.wa-set{position:fixed;inset:0;z-index:99998;display:flex;align-items:flex-end;justify-content:center;background:rgba(2,6,14,.72);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);color:#fff;font-family:Outfit,system-ui,sans-serif;animation:waMdIn .2s ease}
.wa-set[hidden]{display:none}
.wa-set *{box-sizing:border-box}
.wa-sp{width:min(460px,100%);padding:16px 16px calc(20px + env(safe-area-inset-bottom,0px));border-radius:22px 22px 0 0;background:linear-gradient(180deg,#0f1f40,#050b1a);border:1px solid rgba(34,211,238,.22);border-bottom:0;box-shadow:0 -16px 50px rgba(0,0,0,.55);animation:waSheet .28s cubic-bezier(.2,.9,.3,1.05)}
.wa-sp h3{margin:0;flex:1;font:900 .98rem Orbitron,Outfit,sans-serif;letter-spacing:.06em;display:flex;align-items:center;gap:9px}
.wa-sp h3 i{color:#22d3ee}
.wa-sh{display:flex;align-items:center;gap:8px;margin-bottom:6px}
.wa-sr{display:flex;align-items:center;gap:12px;padding:13px 0;border-top:1px solid rgba(34,211,238,.13)}
.wa-sr .ic{flex:none;width:38px;height:38px;border-radius:12px;display:grid;place-items:center;font-size:.95rem;color:#22d3ee;background:rgba(34,211,238,.12)}
.wa-sr .tx{flex:1;min-width:0}
.wa-sr .tx b{display:block;font:800 .86rem Outfit,sans-serif}
.wa-sr .tx small{display:block;font-size:.68rem;color:#8fa6c8;line-height:1.3}
.wa-sr select{background:#0e1a33;color:#e6f1ff;border:1px solid rgba(34,211,238,.3);border-radius:11px;padding:8px 10px;font:700 .76rem Outfit,sans-serif;max-width:46vw}
@keyframes waSheet{from{opacity:0;transform:translateY(40px)}to{opacity:1;transform:none}}
@media(min-width:560px){.wa-set{align-items:center}.wa-sp{border-radius:22px;border-bottom:1px solid rgba(34,211,238,.22);padding-bottom:20px}}
@media(max-width:360px){.wa-hero{height:180px}.wa-logo b{font-size:1.7rem}.wa-sk{width:68px}.wa-btn{font-size:.68rem;letter-spacing:.05em;padding:12px 4px}.wa-card .wa-btn i{display:none}.wa-tile{padding:11px 10px}.wa-tile .hd{gap:6px;font-size:.62rem;letter-spacing:.02em}.wa-tile .hd i:first-child{width:24px;height:24px;font-size:.7rem}.wa-card{padding:12px 10px 10px}}
/* ---- layar penuh ---- */
.wa-g{position:fixed;left:0;top:0;width:100vw;height:100vh;height:100dvh;max-width:100%;z-index:99999;background:#02060c;color:#fff;font-family:Outfit,system-ui,sans-serif;overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;overscroll-behavior:none}
.wa-g *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
.wa-cv{position:absolute;inset:0;width:100%;height:100%;display:block}
.wa-edge{position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center,transparent 55%,rgba(255,30,60,.55) 100%);transition:opacity .15s}
.wa-top{position:absolute;left:calc(8px + env(safe-area-inset-left,0px));top:calc(8px + env(safe-area-inset-top,0px));display:flex;flex-direction:column;gap:7px;align-items:flex-start;pointer-events:none}
.wa-row{display:flex;gap:7px;align-items:stretch}
.wa-x{pointer-events:auto;width:38px;border:0;border-radius:12px;background:rgba(8,16,32,.7);color:#fff;font-size:1rem;cursor:pointer;backdrop-filter:blur(6px);border:1px solid rgba(255,255,255,.14)}
.wa-sc{display:flex;gap:2px;border-radius:12px;background:rgba(8,16,32,.7);border:1px solid rgba(255,255,255,.12);padding:5px 10px;backdrop-filter:blur(6px)}
.wa-sc div{padding:0 8px;text-align:center}.wa-sc div+div{border-left:1px solid rgba(255,255,255,.12)}
.wa-sc small{display:block;font:700 .52rem 'Space Grotesk',sans-serif;letter-spacing:.12em;color:#8fa6c8}
.wa-sc b{font:800 1.05rem Orbitron,Outfit,sans-serif;line-height:1.15}
.wa-mini{width:92px;height:92px;border-radius:50%;opacity:.95}
.wa-net{font:700 .66rem 'Space Grotesk',sans-serif;letter-spacing:.06em;padding:5px 10px;border-radius:99px;background:rgba(8,16,32,.7);border:1px solid rgba(255,255,255,.12);max-width:60vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wa-net:empty{display:none}
.wa-net i{font-size:.55rem;margin-right:5px}.wa-net.ok i{color:#4ade80}.wa-net.bad i{color:#f87171}.wa-net.off i{color:#fb923c}
.wa-lv{position:absolute;left:50%;top:calc(8px + env(safe-area-inset-top,0px));transform:translateX(-50%);font:800 .72rem 'Space Grotesk',sans-serif;letter-spacing:.14em;padding:6px 13px;border-radius:99px;background:linear-gradient(135deg,rgba(249,115,22,.9),rgba(239,68,68,.9));pointer-events:none;white-space:nowrap}
.wa-lv:empty{display:none}
.wa-lb{position:absolute;right:calc(8px + env(safe-area-inset-right,0px));top:calc(8px + env(safe-area-inset-top,0px));width:min(178px,42vw);padding:7px 8px 6px;border-radius:14px;background:rgba(8,16,32,.7);border:1px solid rgba(255,255,255,.12);backdrop-filter:blur(6px);pointer-events:none}
.wa-lb h4{margin:0 0 4px;font:800 .56rem 'Space Grotesk',sans-serif;letter-spacing:.16em;color:#8fa6c8;display:flex;justify-content:space-between}
.wa-lb ol{list-style:none;margin:0;padding:0}
.wa-lb li{display:flex;align-items:center;gap:5px;font-size:.7rem;line-height:1.55;white-space:nowrap}
.wa-lb li .n{width:13px;text-align:right;color:#7f95b8;font-weight:700}
.wa-lb li .ic{width:11px;height:11px;flex:none;display:block;position:relative}
.wa-lb li .ic svg{position:absolute;inset:0;width:100%;height:100%;fill:currentColor;display:none}
.wa-lb li .iu{display:block}.wa-lb li.bot .iu,.wa-lb li.me .iu,.wa-lb li.me .ib{display:none}
.wa-lb li.bot .ib{display:block}.wa-lb li.me .im{display:block}
.wa-lb li.bot .ic{color:#fb923c}.wa-lb li:not(.bot) .ic{color:#60a5fa}
.wa-lb li .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}
.wa-lb li .s{font-weight:800;color:#fde68a}.wa-lb li em{font-style:normal;font-size:.58rem;color:#8fa6c8;margin-left:2px}
.wa-lb li.me{color:#fde047;font-weight:800;background:rgba(250,204,21,.12);border-radius:6px;margin:0 -3px;padding:0 3px}
.wa-lb li.me .ic{color:#fde047}
.wa-lb li.gap{border-top:1px dashed rgba(255,255,255,.2);margin-top:3px;padding-top:2px}
.wa-feed{position:absolute;left:50%;transform:translateX(-50%);top:calc(44px + env(safe-area-inset-top,0px));display:flex;flex-direction:column;align-items:center;gap:3px;pointer-events:none;max-width:56vw}
.wa-feed div{font-size:.7rem;padding:3px 10px;border-radius:99px;background:rgba(8,16,32,.62);color:#d6e4f7;white-space:nowrap;animation:waIn .25s ease}
@keyframes waIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
.wa-ctl{position:absolute;inset:0;pointer-events:none}
.wa-joy{position:absolute;width:118px;height:118px;margin:-59px 0 0 -59px;border-radius:50%;border:2px solid rgba(255,255,255,.28);background:radial-gradient(circle,rgba(255,255,255,.1),rgba(255,255,255,.03));opacity:.38;transition:opacity .15s;left:calc(14% + env(safe-area-inset-left,0px));bottom:auto;top:72%}
.wa-joy.act{opacity:.95}
.wa-knob{position:absolute;left:50%;top:50%;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#7dd3fc 60%,#0ea5e9);box-shadow:0 4px 14px rgba(0,0,0,.45)}
.wa-boost{position:absolute;right:calc(20px + env(safe-area-inset-right,0px));bottom:calc(22px + env(safe-area-inset-bottom,0px));width:92px;height:92px;border-radius:50%;border:3px solid rgba(255,255,255,.4);background:radial-gradient(circle at 35% 30%,#fde68a,#f97316 65%,#c2410c);color:#fff;font:900 .62rem 'Space Grotesk',sans-serif;letter-spacing:.1em;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;pointer-events:auto;touch-action:none;box-shadow:0 8px 24px rgba(249,115,22,.45);opacity:.92}
.wa-boost i{font-size:1.5rem}.wa-boost.dn{transform:scale(.92);filter:brightness(1.25)}.wa-boost.low{filter:grayscale(.85) brightness(.7)}
.wa-over,.wa-load,.wa-pause,.wa-cf{position:absolute;inset:0;z-index:10;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(2,6,14,.74);backdrop-filter:blur(7px)}
.wa-over[hidden],.wa-load[hidden],.wa-pause[hidden],.wa-cf[hidden]{display:none}
.wa-pop{width:min(380px,100%);max-height:100%;overflow:auto;padding:20px 18px 16px;border-radius:22px;text-align:center;background:linear-gradient(180deg,rgba(24,36,64,.98),rgba(10,16,32,.98));border:1px solid rgba(120,200,255,.22);box-shadow:0 20px 60px rgba(0,0,0,.6)}
.wa-pop h2{margin:0 0 4px;font:900 1.35rem Orbitron,Outfit,sans-serif;letter-spacing:.04em}
.wa-pop p{margin:0 0 12px;font-size:.84rem;color:#9db2d1;line-height:1.5}
.wa-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin:12px 0}
.wa-stats div{padding:9px 4px;border-radius:12px;background:rgba(255,255,255,.06)}
.wa-stats small{display:block;font:700 .55rem 'Space Grotesk',sans-serif;letter-spacing:.12em;color:#8fa6c8}
.wa-stats b{font:800 1.1rem Orbitron,Outfit,sans-serif}
.wa-acts{display:flex;gap:9px;margin-top:6px}
.wa-acts .wa-btn{padding:12px 8px;font-size:.82rem}
.wa-spin{width:44px;height:44px;margin:0 auto 12px;border-radius:50%;border:4px solid rgba(255,255,255,.15);border-top-color:#22d3ee;animation:waSp .8s linear infinite}
@keyframes waSp{to{transform:rotate(360deg)}}
/* ---- kolom kanan: papan skor + kill feed ---- */
.wa-rcol{position:absolute;right:calc(8px + env(safe-area-inset-right,0px));top:calc(8px + env(safe-area-inset-top,0px));width:min(178px,42vw);display:flex;flex-direction:column;gap:6px;pointer-events:none}
.wa-rcol .wa-lb{position:static;width:100%}
.wa-kf{display:flex;flex-direction:column;align-items:flex-end;gap:3px;pointer-events:none}
.wa-kr{display:flex;align-items:center;gap:5px;max-width:min(290px,76vw);padding:3px 8px 3px 6px;border-radius:9px;background:rgba(8,16,32,.78);border:1px solid rgba(255,255,255,.1);font-size:.68rem;line-height:1.35;white-space:nowrap;animation:waKin .32s cubic-bezier(.2,.9,.3,1.12) both;will-change:transform,opacity}
.wa-kr.out{animation:waKout .34s ease forwards}
.wa-kr .kn{max-width:92px;overflow:hidden;text-overflow:ellipsis;font-weight:800}
.wa-kr .kn.me,.wa-kr .ki.me{color:#fde047}.wa-kr .kn.bot,.wa-kr .ki.bot{color:#fb923c}.wa-kr .kn.pl,.wa-kr .ki.pl{color:#60a5fa}
.wa-kr .kv{color:#e2e8f0;font-weight:600}.wa-kr .kw{color:#94a3b8;font-weight:600}
.wa-kr .ki{width:11px;height:11px;flex:none;display:block}.wa-kr .ki svg{width:100%;height:100%;fill:currentColor;display:block}
.wa-kr .ki.sk{color:#cbd5e1}
.wa-kr .sw{width:13px;height:13px;flex:none;stroke:#cbd5e1;fill:none;stroke-width:1.8;stroke-linecap:round}
.wa-kr .ks{font-style:normal;font-weight:900;font-size:.58rem;color:#1c1917;background:linear-gradient(135deg,#fde047,#fb923c);border-radius:6px;padding:0 5px;flex:none}
.wa-kr.mk{background:rgba(20,83,45,.84);border-color:rgba(74,222,128,.8);box-shadow:0 0 14px -2px rgba(74,222,128,.55)}
.wa-kr.mv{background:rgba(127,29,29,.8);border-color:rgba(248,113,113,.8);box-shadow:0 0 14px -2px rgba(248,113,113,.5)}
@keyframes waKin{from{opacity:0;transform:translateX(26px) scale(.94)}to{opacity:1;transform:none}}
@keyframes waKout{0%{opacity:1;max-height:30px}55%{opacity:0;transform:translateX(18px) scale(.96);max-height:30px}100%{opacity:0;transform:translateX(18px) scale(.96);max-height:0;padding-top:0;padding-bottom:0;margin-bottom:-3px;border-width:0}}
/* ---- chip power-up aktif (timer) ---- */
.wa-pu{position:absolute;right:calc(122px + env(safe-area-inset-right,0px));bottom:calc(28px + env(safe-area-inset-bottom,0px));display:flex;gap:6px;justify-content:flex-end;max-width:calc(100% - 140px);pointer-events:none}
.wa-puc{--c:#fff;display:none;position:relative;width:46px;height:54px;border-radius:14px;background:rgba(8,16,32,.8);border:1.5px solid var(--c);box-shadow:0 0 14px -3px var(--c);flex-direction:column;align-items:center;justify-content:center;gap:2px;overflow:hidden}
.wa-puc.on{display:flex;animation:waPuIn .3s cubic-bezier(.2,1.4,.4,1)}
.wa-puc svg{display:block}
.wa-puc .t{font:800 .7rem Orbitron,Outfit,sans-serif;line-height:1;color:#fff}
.wa-puc .b{position:absolute;left:0;right:0;bottom:0;height:4px;background:rgba(255,255,255,.12)}
.wa-puc .b u{display:block;height:100%;width:100%;background:var(--c);transform-origin:left center;transition:transform .25s linear;text-decoration:none}
.wa-puc.low.on{animation:waPuLow .5s ease-in-out infinite}
@keyframes waPuIn{from{opacity:0;transform:scale(.4) translateY(14px)}to{opacity:1;transform:none}}
@keyframes waPuLow{50%{opacity:.4}}
/* ---- legenda di menu ---- */
.wa-leg{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-top:6px}
.wa-lg{display:flex;align-items:center;gap:9px;padding:8px 10px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09);min-width:0}
.wa-lg.wide{grid-column:1/-1}
.wa-lg .ico{width:32px;height:32px;flex:none;border-radius:50%;display:grid;place-items:center;background:#0b1220;border:2px solid var(--c,#fde047)}
.wa-lg b{display:block;font:800 .72rem Outfit,sans-serif;letter-spacing:.05em}
.wa-lg small{display:block;font-size:.64rem;color:#9db2d1;line-height:1.25}
@media(max-width:330px){.wa-leg{grid-template-columns:1fr}}
@media(max-height:430px){.wa-puc{width:42px;height:48px}.wa-pu{bottom:calc(20px + env(safe-area-inset-bottom,0px))}}
@media (orientation:portrait) and (max-width:700px){
.wa-rcol{top:calc(54px + env(safe-area-inset-top,0px));width:min(150px,40vw)}
.wa-kr{font-size:.64rem}
.wa-lb{padding:6px 7px 5px}
.wa-lb li{font-size:.64rem;line-height:1.5}
.wa-lv{left:calc(108px + env(safe-area-inset-left,0px));top:calc(54px + env(safe-area-inset-top,0px));transform:none;font-size:.6rem;letter-spacing:.08em;padding:5px 10px;max-width:calc(100vw - 280px);overflow:hidden;text-overflow:ellipsis}
.wa-feed{top:auto;bottom:calc(104px + env(safe-area-inset-bottom,0px));max-width:84vw}
}
/* ---- Statistik langsung (durasi / eliminasi / panjang maks) ---- */
.wa-st{display:flex;gap:10px;align-items:center;padding:4px 11px;border-radius:99px;background:rgba(8,16,32,.7);border:1px solid rgba(255,255,255,.12);backdrop-filter:blur(6px);pointer-events:none;font:800 .68rem Orbitron,Outfit,sans-serif;color:#e6f1ff;font-variant-numeric:tabular-nums}
.wa-st span{display:flex;align-items:center;gap:4px}
.wa-st svg{width:12px;height:12px;flex:none;color:#7dd3fc;display:block}
/* ---- Banner Arena Event ---- */
.wa-ev{--c:#34d399;position:absolute;left:0;right:0;margin:0 auto;top:calc(42px + env(safe-area-inset-top,0px));width:clamp(200px,calc(100vw - 440px),320px);display:flex;align-items:center;gap:9px;padding:7px 11px 11px;border-radius:15px;background:rgba(8,16,32,.84);border:1.5px solid var(--c);box-shadow:0 0 22px -4px var(--c);pointer-events:none;overflow:hidden;z-index:3;animation:waEvIn .45s cubic-bezier(.2,1.3,.4,1) both;will-change:transform,opacity}
.wa-ev[hidden]{display:none}
.wa-ev .ic{width:34px;height:34px;flex:none;border-radius:50%;display:grid;place-items:center;background:#0b1220;border:2px solid var(--c)}
.wa-ev .tx{min-width:0;flex:1}
.wa-ev .tx b{display:block;font:800 .72rem Outfit,sans-serif;letter-spacing:.05em;color:var(--c);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wa-ev .tx small{display:block;font-size:.64rem;color:#b6c8e4;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wa-ev .tm{font:800 1.05rem Orbitron,Outfit,sans-serif;min-width:2ch;text-align:right;font-variant-numeric:tabular-nums}
.wa-ev .bar{position:absolute;left:0;right:0;bottom:0;height:4px;background:rgba(255,255,255,.12)}
.wa-ev .bar u{display:block;height:100%;background:var(--c);transform-origin:left center;transition:transform .25s linear;text-decoration:none}
.wa-ev.low .tm{color:#f87171;animation:waPuLow .5s ease-in-out infinite}
.wa-ev.out{animation:waEvOut .3s ease forwards}
.wa-g.evon .wa-feed{top:calc(104px + env(safe-area-inset-top,0px))}
@keyframes waEvIn{from{opacity:0;transform:translateY(-14px) scale(.9)}to{opacity:1;transform:none}}
@keyframes waEvOut{to{opacity:0;transform:translateY(-10px) scale(.95)}}
/* ---- Statistik di layar kalah & menu ---- */
.wa-recs{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin:2px 0 8px}
.wa-recs div{position:relative;padding:6px 2px 5px;border-radius:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07)}
.wa-recs small{display:block;font:700 .48rem 'Space Grotesk',sans-serif;letter-spacing:.08em;color:#8fa6c8}
.wa-recs b{display:block;font:800 .82rem Orbitron,Outfit,sans-serif}
.wa-recs em{position:absolute;left:50%;top:-7px;transform:translateX(-50%);font:900 .5rem 'Space Grotesk',sans-serif;font-style:normal;letter-spacing:.06em;color:#1c1917;background:linear-gradient(135deg,#fde047,#fb923c);border-radius:6px;padding:1px 5px;white-space:nowrap}
.wa-recs .nw{background:rgba(250,204,21,.14);border-color:rgba(250,204,21,.6)}
.wa-recs .nw b{color:#fde047}
.wa-rh{margin:8px 0 12px;font:700 .56rem 'Space Grotesk',sans-serif;letter-spacing:.16em;color:#7f95b8;text-align:center}
@media(max-height:430px){.wa-pop{padding:12px 14px 12px}.wa-stats{margin:7px 0;gap:5px}.wa-stats div{padding:6px 4px}.wa-pop p{margin-bottom:6px}.wa-rh{margin:5px 0 10px}.wa-ev{padding:5px 10px 9px}.wa-ev .ic{width:28px;height:28px}}
@media (orientation:portrait) and (max-width:700px){
.wa-st{order:2}
.wa-ev{top:auto;bottom:calc(214px + env(safe-area-inset-bottom,0px));width:min(340px,90vw);animation-name:waEvInP}
.wa-ev.out{animation-name:waEvOutP}
.wa-g.evon .wa-feed{top:auto}
.wa-st{font-size:.62rem;gap:8px;padding:3px 9px}
}
@keyframes waEvInP{from{opacity:0;transform:translateY(14px) scale(.9)}to{opacity:1;transform:none}}
@keyframes waEvOutP{to{opacity:0;transform:translateY(10px) scale(.95)}}
/* ---- Achievement & Private Room ---- */
.wa-pbar{height:6px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden;margin:2px 0 10px}
.wa-pbar u{display:block;height:100%;width:100%;background:var(--c,linear-gradient(90deg,#fde047,#fb923c));transform-origin:left center;transition:transform .6s cubic-bezier(.2,.8,.2,1);text-decoration:none;border-radius:99px;will-change:transform}
.wa-tile .wa-pbar u{background:linear-gradient(90deg,#22d3ee,#39ff88)}
.wa-ar .wa-pbar{margin:5px 0 0;height:5px}.wa-ar .wa-pbar u{background:var(--c)}
.wa-card p b{color:#e6f1ff}
.wa-md{position:fixed;inset:0;z-index:99998;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(2,6,14,.74);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);color:#e6f1ff;font-family:Outfit,system-ui,sans-serif;animation:waMdIn .22s ease}
.wa-md.out{animation:waMdOut .22s ease forwards}
.wa-mp{width:min(440px,100%);max-height:min(640px,100%);display:flex;flex-direction:column;border-radius:22px;padding:16px 14px 14px;background:linear-gradient(180deg,#0f1f40,#050b1a);border:1px solid rgba(34,211,238,.22);box-shadow:0 20px 60px rgba(0,0,0,.6);animation:waMpIn .3s cubic-bezier(.2,.9,.3,1.15)}
.wa-mh{display:flex;align-items:center;gap:8px;margin-bottom:10px}
.wa-mh h3{flex:1;margin:0;font:900 1.02rem Orbitron,Outfit,sans-serif;letter-spacing:.05em;display:flex;align-items:center;gap:8px}
.wa-mh h3 i{color:#22d3ee}
.wa-mx{width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.07);color:#e6f1ff;cursor:pointer;font-size:.9rem}
.wa-mx:active{transform:scale(.92)}
.wa-sum{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:10px}
.wa-sum>div{padding:7px 4px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);text-align:center;min-width:0}
.wa-sum>div>small{display:block;font:700 .5rem 'Space Grotesk',sans-serif;letter-spacing:.12em;color:#8fa6c8}
.wa-sum>div>b{display:block;font:800 .88rem Orbitron,Outfit,sans-serif;color:#a5f3fc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wa-sum .nx{grid-column:1/-1;margin:2px 0 0;font-size:.7rem;color:#9db2d1;text-align:center}
.wa-sum .nx .wa-pbar{margin:6px 0 0}.wa-sum .nx b{color:#a5f3fc}
.wa-tabs{display:flex;gap:4px;padding:3px;border-radius:99px;background:rgba(255,255,255,.07);margin-bottom:10px}
.wa-tabs button{flex:1;border:0;border-radius:99px;padding:8px 6px;background:transparent;color:#b6c8e4;font:800 .74rem Outfit,sans-serif;cursor:pointer;transition:background .2s,color .2s}
.wa-tabs button.on{background:linear-gradient(135deg,#22d3ee,#39ff88);color:#04222c}
.wa-ml{display:flex;flex-direction:column;gap:7px;overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;min-height:0;flex:1;padding-bottom:2px;touch-action:pan-y}
.wa-hint{font-size:.68rem;color:#8fa6c8;line-height:1.4;text-align:center;padding:2px 4px}
.wa-ar{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09)}
.wa-ar.done{background:rgba(57,255,136,.07);border-color:rgba(57,255,136,.45)}
.wa-ar .ic{width:38px;height:38px;flex:none;border-radius:50%;display:grid;place-items:center;background:#0b1220;border:2px solid var(--c);color:var(--c);font-size:.92rem}
.wa-ar:not(.done) .ic{opacity:.75}
.wa-ar .bd{flex:1;min-width:0}
.wa-ar b{display:block;font:800 .78rem Outfit,sans-serif;letter-spacing:.03em}
.wa-ar small{display:block;font-size:.64rem;color:#9db2d1;line-height:1.3}
.wa-ar .rt{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:3px;font-size:.62rem;color:#9db2d1;max-width:96px}
.wa-ar .rt em{font:800 .7rem Orbitron,Outfit,sans-serif;font-style:normal;color:#e6f1ff;font-variant-numeric:tabular-nums}
.wa-ar.done .rt em{color:#39ff88}
.wa-ar .rt span{color:#67e8f9;font-weight:700}
.wa-ti{border:1px solid rgba(34,211,238,.5);background:rgba(34,211,238,.12);color:#a5f3fc;border-radius:99px;padding:3px 8px;font:800 .54rem 'Space Grotesk',sans-serif;letter-spacing:.06em;cursor:pointer;white-space:nowrap}
.wa-ti.on{background:linear-gradient(135deg,#22d3ee,#39ff88);color:#04222c;border-color:transparent}
.wa-rs{padding:12px;border-radius:16px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09)}
.wa-rs h4{margin:0 0 4px;font:800 .72rem 'Space Grotesk',sans-serif;letter-spacing:.14em;color:#67e8f9}
.wa-rs p{margin:0 0 10px;font-size:.76rem;color:#9db2d1;line-height:1.45}
.wa-rs .wa-opt{justify-content:space-between;margin-bottom:10px}
.wa-crow{display:flex;gap:8px;margin-bottom:8px}
.wa-crow input{flex:1;min-width:0;border-radius:14px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.07);color:#fff;padding:10px 12px;font:900 1.15rem Orbitron,Outfit,sans-serif;letter-spacing:.3em;text-align:center;text-transform:uppercase;outline:0;-webkit-user-select:text;user-select:text}
.wa-crow input:focus{border-color:#22d3ee;box-shadow:0 0 0 3px rgba(34,211,238,.25)}
.wa-crow .wa-btn{width:auto;padding:0 16px}
.wa-last{width:100%;border:1px dashed rgba(255,255,255,.2);background:transparent;color:#b6c8e4;border-radius:12px;padding:8px;font:700 .74rem Outfit,sans-serif;cursor:pointer}
.wa-err{margin:8px 0 0 !important;color:#fca5a5 !important;font-weight:700}
.wa-err[hidden]{display:none}
.wa-rmc{display:flex;gap:6px;pointer-events:auto}
.wa-rmc[hidden]{display:none}
.wa-rmb{border:1px solid rgba(34,211,238,.5);background:rgba(8,16,32,.78);color:#cffafe;border-radius:99px;padding:5px 10px;font:800 .62rem 'Space Grotesk',sans-serif;letter-spacing:.07em;cursor:pointer;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);white-space:nowrap}
.wa-rmb.inv{background:linear-gradient(135deg,#22d3ee,#39ff88);border-color:transparent;color:#04222c}
.wa-rmb:active{transform:scale(.95)}
.wa-at{position:absolute;left:50%;transform:translateX(-50%);top:calc(150px + env(safe-area-inset-top,0px));width:min(320px,calc(100vw - 32px));display:flex;flex-direction:column;gap:6px;pointer-events:none;z-index:7}
.wa-atc{--c:#fde047;display:flex;align-items:center;gap:10px;padding:8px 12px;border-radius:15px;background:rgba(8,16,32,.9);border:1.5px solid var(--c);box-shadow:0 0 24px -4px var(--c);animation:waAtIn .45s cubic-bezier(.2,.9,.3,1.2)}
.wa-atc.out{animation:waAtOut .38s ease forwards}
.wa-atc .ic{width:34px;height:34px;flex:none;border-radius:50%;display:grid;place-items:center;background:#0b1220;border:2px solid var(--c);color:var(--c);font-size:.85rem}
.wa-atc div{flex:1;min-width:0}
.wa-atc small{display:block;font:700 .5rem 'Space Grotesk',sans-serif;letter-spacing:.14em;color:var(--c)}
.wa-atc b{display:block;font:800 .76rem Outfit,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wa-atc em{font:800 .8rem Orbitron,Outfit,sans-serif;font-style:normal;color:#fde68a}
@keyframes waMdIn{from{opacity:0}to{opacity:1}}
@keyframes waMdOut{to{opacity:0}}
@keyframes waMpIn{from{opacity:0;transform:translateY(18px) scale(.94)}to{opacity:1;transform:none}}
@keyframes waAtIn{from{opacity:0;transform:translateY(-16px) scale(.9)}to{opacity:1;transform:none}}
@keyframes waAtOut{to{opacity:0;transform:translateY(-10px) scale(.95)}}
@media(max-height:430px){.wa-mp{padding:12px 12px 10px}.wa-sum{margin-bottom:6px}.wa-at{top:calc(104px + env(safe-area-inset-top,0px))}}
@media (orientation:portrait) and (max-width:700px){.wa-at{top:calc(204px + env(safe-area-inset-top,0px));width:min(300px,calc(100vw - 32px))}}
@media(prefers-reduced-motion:reduce){.wa-md,.wa-mp,.wa-atc{animation:none}.wa-pbar u{transition:none}}
/* ================= WORM ZONE PRO: polesan UI/UX & performa Android ================= */
/* blur di atas kanvas yang bergerak dihitung ulang tiap frame -> sangat berat di Android. Diganti latar solid (tampilan tetap gelap-kaca) */
.wa-g .wa-x,.wa-g .wa-sc,.wa-g .wa-net,.wa-g .wa-lb,.wa-g .wa-st,.wa-g .wa-rmb,.wa-g .wa-over,.wa-g .wa-load,.wa-g .wa-pause,.wa-g .wa-cf{-webkit-backdrop-filter:none;backdrop-filter:none}
.wa-g .wa-over,.wa-g .wa-load,.wa-g .wa-pause,.wa-g .wa-cf{background:rgba(2,6,14,.84)}
.wa-g .wa-x,.wa-g .wa-sc,.wa-g .wa-st,.wa-g .wa-net,.wa-g .wa-lb{background:linear-gradient(180deg,rgba(14,28,54,.84),rgba(6,14,30,.88));border:1px solid rgba(34,211,238,.22);box-shadow:0 4px 14px -6px rgba(0,0,0,.75),inset 0 1px 0 rgba(255,255,255,.06)}
.wa-g .wa-sc b{text-shadow:0 0 12px rgba(34,211,238,.5);display:inline-block;will-change:transform}
.wa-g .wa-x{transition:transform .12s,border-color .15s}.wa-g .wa-x:active{transform:scale(.9);border-color:#22d3ee}
.wa-g .wa-lb li:first-child .n{color:#fbbf24}.wa-g .wa-lb li:first-child:not(.me) .s{color:#fde047}
.wa-g .wa-lb h4{color:#7dd3fc}
.wa-g .wa-lv{box-shadow:0 0 18px -2px rgba(249,115,22,.65)}
.wa-g .wa-feed div{background:rgba(8,16,32,.78);border:1px solid rgba(34,211,238,.14)}
/* joystick & tombol boost bergaya neon */
.wa-g .wa-joy{border:2px solid rgba(125,211,252,.36);background:radial-gradient(circle,rgba(34,211,238,.14),rgba(34,211,238,.03) 62%,transparent 72%);box-shadow:0 0 22px -4px rgba(34,211,238,.45),inset 0 0 18px rgba(34,211,238,.12);transform:scale(.94);transition:opacity .18s,transform .18s}
.wa-g .wa-joy.act{opacity:1;transform:scale(1)}
.wa-g .wa-knob{will-change:transform;background:radial-gradient(circle at 35% 30%,#fff,#7dd3fc 55%,#0ea5e9);box-shadow:0 0 18px rgba(56,189,248,.7),0 4px 14px rgba(0,0,0,.45)}
.wa-g .wa-boost{border:3px solid rgba(255,255,255,.5);box-shadow:0 0 26px rgba(249,115,22,.55),0 8px 24px rgba(249,115,22,.4),inset 0 -6px 12px rgba(120,30,0,.35),inset 0 4px 8px rgba(255,255,255,.35);transition:transform .1s,filter .12s,box-shadow .15s}
.wa-g .wa-boost::after{content:"";position:absolute;inset:-16px;border-radius:50%}
.wa-g .wa-boost.dn{box-shadow:0 0 46px rgba(251,146,60,.95),0 8px 24px rgba(249,115,22,.5),inset 0 4px 8px rgba(255,255,255,.4)}
.wa-g .wa-boost.dn i{animation:waBolt .28s ease-in-out infinite alternate}
@keyframes waBolt{to{transform:scale(1.2)}}
/* layar kalah / jeda / keluar: masuk halus */
.wa-g .wa-over:not([hidden]),.wa-g .wa-pause:not([hidden]),.wa-g .wa-cf:not([hidden]),.wa-g .wa-load:not([hidden]){animation:waMdIn .25s ease}
.wa-g .wa-pop{animation:waMpIn .34s cubic-bezier(.2,.9,.3,1.12);border:1px solid rgba(34,211,238,.28);box-shadow:0 20px 60px rgba(0,0,0,.6),0 0 30px -10px rgba(34,211,238,.35)}
.wa-g .wa-pop h2{text-shadow:0 0 18px rgba(34,211,238,.35)}
.wa-g .wa-stats div{border:1px solid rgba(255,255,255,.07)}
.wa-g .wa-stats b{font-variant-numeric:tabular-nums}
/* menu: respons sentuh lebih cepat & sorotan saat kursor di atas kartu */
.wa button,.wa-g button,.wa-set button,.wa-md button{touch-action:manipulation}
.wa-card,.wa-tile,.wa-sk{transition:transform .18s,border-color .18s,box-shadow .18s,background .18s}
@media(hover:hover){.wa-card:hover{transform:translateY(-3px);border-color:rgba(34,211,238,.5);box-shadow:0 14px 30px -14px rgba(34,211,238,.45)}.wa-tile:hover{border-color:rgba(34,211,238,.5);transform:translateY(-2px)}.wa-btn:hover{filter:brightness(1.08)}.wa-sk:hover{border-color:rgba(34,211,238,.5)}}
.wa-logo b{filter:drop-shadow(0 3px 14px rgba(34,211,238,.55)) drop-shadow(0 0 22px rgba(57,255,136,.25))}
.wa-sk .sw{box-shadow:inset 0 -6px 10px rgba(0,0,0,.22),0 0 14px -2px currentColor}
.wa-sk.on .sw{box-shadow:inset 0 -6px 10px rgba(0,0,0,.22),0 0 18px rgba(34,211,238,.6)}
.wa-g{-webkit-font-smoothing:antialiased}
.wa-vig{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at center,rgba(0,6,16,0) 52%,rgba(0,6,16,.16) 78%,rgba(0,4,12,.55) 100%)}
`;
  function injectCss() {
    if (document.getElementById('wa-css')) return;
    const st = document.createElement('style'); st.id = 'wa-css'; st.textContent = CSS; document.head.appendChild(st);
  }
  function getProfile() {
    let name = '', av = '';
    try { const m = window.RT && window.RT.auth && window.RT.auth.me && window.RT.auth.me(); if (m) { name = String(m.displayName || m.username || '').trim(); av = String(m.avatar || ''); } } catch (e) { /* */ }
    if (!name) name = 'Pemain' + ((Math.random() * 900 + 100) | 0);
    if (!/^(data:image\/(png|jpe?g|webp|gif);base64,|https:\/\/)/i.test(av) || av.length > 60000) av = '';
    return { name: name.slice(0, 16), av: av };
  }

  function mount(root) {
    injectCss();
    const prof = getProfile();
    let skin = clamp(parseInt(LS.get('skin', '0'), 10) || 0, 0, SKINS.length - 1);
    let sound = LS.get('snd', '1') !== '0', botPick = clamp(parseInt(LS.get('bot', String({ 3: 1, 5: 2, 8: 3 }[LS.get('lv', '1')] || 0)), 10) || 0, 0, BOT_MODES.length - 1);
    let eng = null, g = null, destroyed = false, busy = false, curMode = '', overTimer = 0;

    root.innerHTML = `
<div class="wa">
  <div class="wa-hero"><canvas class="wa-prev"></canvas>
    <div class="wa-hbar"><span class="wa-live"><i></i>ARENA LIVE</span><button type="button" class="wa-gear" data-r="setBtn" aria-label="Pengaturan"><i class="fa-solid fa-gear"></i></button></div>
    <div class="wa-logo"><span>BATTLE ARENA</span><b>WORM ZONE</b></div></div>
  <div class="wa-in">
    <div class="wa-me"><div class="wa-av">${prof.av ? '<img alt="" src="' + esc(prof.av) + '">' : esc(prof.name.charAt(0).toUpperCase())}</div>
      <div class="wa-who"><small>Bermain sebagai</small><b>${esc(prof.name)}</b><em class="wa-ttl" data-r="ttl" hidden></em></div><span class="wa-chip"><i class="fa-solid fa-circle-check"></i> RYNTAX</span></div>
    <div class="wa-sec">Skin cacing<em>geser <i class="fa-solid fa-arrow-right-long"></i></em></div>
    <div class="wa-skins" data-r="skins"></div>
    <div class="wa-sec">Mode permainan</div>
    <div class="wa-modes">
      <div class="wa-card off"><span class="ico"><i class="fa-solid fa-robot"></i></span><h3>OFFLINE</h3>
        <p data-r="botD"></p>
        <div class="wa-chips" data-r="bots"></div>
        <button type="button" class="wa-btn gr" data-r="off"><i class="fa-solid fa-play"></i> MAIN OFFLINE</button></div>
      <div class="wa-card on"><span class="ico"><i class="fa-solid fa-globe"></i></span><h3>ONLINE</h3>
        <p>Multiplayer real-time. Otomatis masuk lobi, bot digantikan pemain asli.</p>
        <button type="button" class="wa-btn" data-r="on"><i class="fa-solid fa-bolt"></i> MAIN ONLINE</button></div>
    </div>
    <div class="wa-tiles">
      <button type="button" class="wa-tile ach" data-r="achBtn"><span class="hd"><i class="fa-solid fa-trophy"></i>ACHIEVEMENT<i class="fa-solid fa-chevron-right cv"></i></span>
        <span class="sub" data-r="achP">Tantangan harian &amp; penghargaan khusus.</span>
        <span class="wa-pbar"><u data-r="achBar"></u></span></button>
      <button type="button" class="wa-tile prv" data-r="rmBtn"><span class="hd"><i class="fa-solid fa-lock"></i>PRIVATE ROOM<i class="fa-solid fa-chevron-right cv"></i></span>
        <span class="sub">Buat room, undang teman RYNTAX Tools &amp; mabar bareng.</span></button>
    </div>
    <div class="wa-sec">Statistik pertandingan</div>
    <div class="wa-rec" data-r="rec"></div>
  </div>
  <div class="wa-set" data-r="setEl" hidden><div class="wa-sp" role="dialog" aria-label="Pengaturan">
    <div class="wa-sh"><h3><i class="fa-solid fa-gear"></i> PENGATURAN</h3><button type="button" class="wa-mx" data-r="setX" aria-label="Tutup"><i class="fa-solid fa-xmark"></i></button></div>
    <div class="wa-sr"><span class="ic"><i class="fa-solid fa-volume-high"></i></span><div class="tx"><b>Suara</b><small>Efek &amp; musik permainan</small></div><button type="button" class="wa-tg" data-r="snd" aria-label="Suara"></button></div>
    <div data-r="gfx"></div>
  </div></div>
</div>`;
    const q = s => root.querySelector('[data-r="' + s + '"]');
    const skinsEl = q('skins'), botsEl = q('bots'), botD = q('botD'), btnOff = q('off'), btnOn = q('on'), tgSnd = q('snd'), recEl = q('rec'), setBtn = q('setBtn'), setEl = q('setEl'), setX = q('setX');
    function openSet() { if (setEl.parentNode !== document.body) document.body.appendChild(setEl); setEl.hidden = false; if (window.RxGfx) RxGfx.mount(gfxEl); }
    const gfxEl = q('gfx');
    function closeSet() { setEl.hidden = true; }
    setBtn.addEventListener('click', openSet); setX.addEventListener('click', closeSet);
    setEl.addEventListener('click', e => { if (e.target === setEl) closeSet(); });
    function renderRec() {
      if (!recEl) return; const r = loadRec();
      const it = [['SKOR TERTINGGI', Math.floor(r.score)], ['PANJANG MAKS', Math.floor(r.len)], ['ELIMINASI', r.kills], ['DURASI TERLAMA', fmtTime(r.time)], ['TOTAL MAIN', r.games], ['TOTAL ELIMINASI', r.tkills]];
      const ic = ['fa-trophy', 'fa-ruler-horizontal', 'fa-crosshairs', 'fa-clock', 'fa-gamepad', 'fa-skull'];
      recEl.innerHTML = it.map((a, i) => '<div><i class="fa-solid ' + ic[i] + '"></i><small>' + a[0] + '</small><b>' + a[1] + '</b></div>').join('');
    }
    renderRec();

    /* ---------- Achievement, Tantangan Harian & Private Room (menu) ---------- */
    let curUi = null, modal = null, roomCode = '';
    const achP = q('achP'), achBar = q('achBar'), ttlEl = q('ttl'), achBtn = q('achBtn'), rmBtn = q('rmBtn');
    const fmtN = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    function renderAchCard() {
      const st = Ach.state();
      achP.innerHTML = '<b>' + st.done + '/' + st.total + '</b> terbuka · <b>' + st.pts + '</b> poin · ' + esc(st.rank);
      achBar.style.transform = 'scaleX(' + (st.total ? st.done / st.total : 0).toFixed(3) + ')';
      if (st.title) { ttlEl.hidden = false; ttlEl.textContent = st.title; } else ttlEl.hidden = true;
    }
    renderAchCard();
    const unlisten = Ach.listen(u => { renderAchCard(); if (curUi && g) { curUi.toast(u); try { if (navigator.vibrate) navigator.vibrate(u.kind === 'daily' ? 30 : [40, 40, 60]); } catch (e) { /* */ } } });
    function closeModal() { if (!modal) return; const m = modal; modal = null; m.classList.add('out'); setTimeout(() => { m.remove(); }, 220); }
    function openModal(html) {
      closeModal();
      const m = document.createElement('div'); m.className = 'wa-md';
      m.innerHTML = '<div class="wa-mp"><div class="wa-mh"><h3>' + html.title + '</h3><button type="button" class="wa-mx" aria-label="Tutup"><i class="fa-solid fa-xmark"></i></button></div>' + html.body + '</div>';
      m.addEventListener('click', e => { if (e.target === m) closeModal(); });
      m.querySelector('.wa-mx').addEventListener('click', closeModal);
      document.body.appendChild(m); modal = m; return m;
    }
    const pbar = (v, gl, c) => '<div class="wa-pbar"' + (c ? ' style="--c:' + c + '"' : '') + '><u style="transform:scaleX(' + clamp(gl ? v / gl : 0, 0, 1).toFixed(3) + ')"></u></div>';
    function achRow(ic, c, name, v, gl, p, done, desc, ti, cur) {
      return '<div class="wa-ar' + (done ? ' done' : '') + '" style="--c:' + c + '"><span class="ic"><i class="fa-solid ' + ic + '"></i></span><div class="bd"><b>' + esc(name) + '</b>' + (desc ? '<small>' + esc(desc) + '</small>' : '') + pbar(v, gl) + '</div>' +
        '<div class="rt"><em>' + (done ? '<i class="fa-solid fa-circle-check"></i>' : fmtN(v) + '/' + fmtN(gl)) + '</em><span>+' + p + ' poin</span>' +
        (done && ti ? '<button type="button" class="wa-ti' + (cur === ti ? ' on' : '') + '" data-ti="' + esc(ti) + '">' + (cur === ti ? 'DIPAKAI' : 'PAKAI GELAR') + '</button>' : '') + '</div></div>';
    }
    function openAch() {
      let tab = 'daily';
      const m = openModal({ title: '<i class="fa-solid fa-trophy"></i> ACHIEVEMENT', body: '<div class="wa-sum" data-m="sum"></div><div class="wa-tabs"><button type="button" class="on" data-t="daily">Tantangan Harian</button><button type="button" data-t="ach">Penghargaan</button></div><div class="wa-ml" data-m="list"></div>' });
      const sum = m.querySelector('[data-m="sum"]'), list = m.querySelector('[data-m="list"]');
      function draw() {
        const st = Ach.state();
        sum.innerHTML = '<div><small>PANGKAT</small><b>' + esc(st.rank) + '</b></div><div><small>POIN</small><b>' + fmtN(st.pts) + '</b></div><div><small>TERBUKA</small><b>' + st.done + '/' + st.total + '</b></div>' +
          '<aside class="nx">' + (st.next ? (st.next[0] - st.pts) + ' poin lagi menuju <b>' + esc(st.next[1]) + '</b>' + pbar(st.pts - st.rankMin, st.next[0] - st.rankMin, '#fde047') : 'Pangkat tertinggi tercapai!') + '</aside>';
        if (tab === 'daily') {
          const h = (st.tr / 3600) | 0, mn = ((st.tr % 3600) / 60) | 0;
          list.innerHTML = '<div class="wa-hint">3 tantangan baru tiap hari · reset tengah malam (sisa ' + h + 'j ' + mn + 'm)</div>' +
            st.daily.map((r, i) => achRow(['fa-bullseye', 'fa-fire', 'fa-crown'][i], ['#38bdf8', '#fb923c', '#f472b6'][i], r.c.l, r.v, r.c.g, r.c.p, r.done, ['Mudah', 'Sedang', 'Sulit'][i], '', '')).join('');
        } else {
          const rows = st.rows.slice().sort((a, b) => (a.done !== b.done ? (a.done ? 1 : -1) : (b.v / b.a.g) - (a.v / a.a.g)));
          list.innerHTML = '<div class="wa-hint">Buka penghargaan untuk poin &amp; gelar khusus yang tampil di profilmu.</div>' + rows.map(r => achRow(r.a.i, r.a.c, r.a.n, r.v, r.a.g, r.a.p, r.done, r.a.d, r.a.t, st.title)).join('');
        }
      }
      m.querySelectorAll('.wa-tabs button').forEach(b => b.addEventListener('click', () => { tab = b.dataset.t; m.querySelectorAll('.wa-tabs button').forEach(x => x.classList.toggle('on', x === b)); list.scrollTop = 0; draw(); }));
      list.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-ti]'); if (!b) return; const t = b.dataset.ti; Ach.setTitle(Ach.title() === t ? '' : t); renderAchCard(); draw(); });
      draw();
    }
    function openRoom() {
      let bots = +LS.get('rbotn', '0') || 0, maxP = +LS.get('rmaxp', '') || CFG.MAX_HUMANS;
      const opsi = (a, b, cur) => Array.from({ length: b - a + 1 }, (_, i) => '<option' + (i + a === cur ? ' selected' : '') + '>' + (i + a) + '</option>').join(''); const last = LS.get('lastroom', '');
      const m = openModal({ title: '<i class="fa-solid fa-lock"></i> PRIVATE ROOM', body:
        '<div class="wa-ml">' +
        '<div class="wa-rs"><h4>BUAT ROOM BARU</h4><p>Dapatkan kode unik, lalu undang teman RYNTAX Tools atau bagikan kodenya.</p>' +
        '<label class="wa-opt">Jumlah bot <select data-m="bots">' + opsi(0, 20, bots) + '</select></label><label class="wa-opt">Maks pemain <select data-m="maxp">' + opsi(2, CFG.MAX_HUMANS, maxP) + '</select></label>' +
        '<button type="button" class="wa-btn violet" data-m="create"><i class="fa-solid fa-plus"></i> BUAT ROOM &amp; MAIN</button></div>' +
        '<div class="wa-rs"><h4>GABUNG DENGAN KODE</h4><div class="wa-crow"><input data-m="code" maxlength="5" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="KODE" aria-label="Kode room"><button type="button" class="wa-btn blue" data-m="join">GABUNG</button></div>' +
        (last ? '<button type="button" class="wa-last" data-m="last"><i class="fa-solid fa-clock-rotate-left"></i> Room terakhir: <b>' + esc(last) + '</b></button>' : '') + '<p class="wa-err" data-m="err" hidden></p></div>' +
        '<div class="wa-hint">Room privat tidak muncul di matchmaking publik · maks ' + CFG.MAX_HUMANS + ' pemain · Achievement &amp; rekor tetap terhitung. Teman yang diundang bisa langsung masuk lewat notifikasi undangan.</div></div>' });
      const $ = k => m.querySelector('[data-m="' + k + '"]'), inp = $('code'), err = $('err');
      const bad = t => { err.hidden = false; err.textContent = t; };
      $('bots').addEventListener('change', e => { bots = +e.target.value; LS.set('rbotn', String(bots)); });
      $('maxp').addEventListener('change', e => { maxP = +e.target.value; LS.set('rmaxp', String(maxP)); });
      inp.addEventListener('input', () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5); err.hidden = true; });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') $('join').click(); });
      $('create').addEventListener('click', () => { const code = rid(5).toUpperCase(); LS.set('lastroom', code); closeModal(); play('on', { room: code, create: true, bots: bots, max: maxP }); });
      $('join').addEventListener('click', () => { const code = inp.value.trim().toUpperCase(); if (!/^[A-Z0-9]{5}$/.test(code)) { bad('Kode room terdiri dari 5 huruf/angka.'); return; } LS.set('lastroom', code); closeModal(); play('on', { room: code, create: false }); });
      if ($('last')) $('last').addEventListener('click', () => { inp.value = last; $('join').click(); });
    }
    achBtn.addEventListener('click', openAch); rmBtn.addEventListener('click', openRoom);
    SKINS.forEach((s, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'wa-sk' + (i === skin ? ' on' : ''); b.title = s.n; b.setAttribute('aria-label', 'Skin ' + s.n);
      b.innerHTML = '<span class="sw"></span><span class="nm">' + esc(s.n) + '</span>';
      b.firstChild.style.background = 'radial-gradient(circle at 35% 30%,' + shade(s.a, 0.5) + ',' + s.a + ' 50%,' + s.b + ')';
      b.addEventListener('click', () => { skin = i; LS.set('skin', i); try { if (window.RxCollection) window.RxCollection.skin('worm', i, s.n, s.a, s.b); } catch (e) { /* abaikan */ } skinsEl.querySelectorAll('.wa-sk').forEach((x, k) => x.classList.toggle('on', k === i)); centerSkin(b, true); });
      skinsEl.appendChild(b);
    });
    function centerSkin(el, smooth) { if (!el || !skinsEl.clientWidth) return; const x = el.offsetLeft - (skinsEl.clientWidth - el.offsetWidth) / 2; if (smooth && skinsEl.scrollTo) skinsEl.scrollTo({ left: x, behavior: 'smooth' }); else skinsEl.scrollLeft = x; }
    requestAnimationFrame(() => centerSkin(skinsEl.querySelector('.wa-sk.on'), false));
    const paintBots = () => { botD.textContent = BOT_MODES[botPick].d; botsEl.querySelectorAll('.wa-ch').forEach((x, k) => x.classList.toggle('on', k === botPick)); };
    BOT_MODES.forEach((m, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'wa-ch'; b.textContent = m.n;
      b.addEventListener('click', () => { botPick = i; LS.set('bot', i); paintBots(); });
      botsEl.appendChild(b);
    });
    paintBots();
    tgSnd.classList.toggle('on', sound);
    tgSnd.addEventListener('click', () => { sound = !sound; LS.set('snd', sound ? '1' : '0'); tgSnd.classList.toggle('on', sound); if (eng) eng.setSound(sound); });

    /* ---------- pratinjau animasi di menu ---------- */
    const pv = root.querySelector('.wa-prev'), pctx = pv.getContext('2d'); let pvRaf = 0, pvLast = 0;
    function pvLoop(t) {
      if (destroyed) return; pvRaf = requestAnimationFrame(pvLoop);
      if (g || document.hidden || t - pvLast < 33 || !pv.isConnected) return; pvLast = t;
      const r = pv.getBoundingClientRect(), w = Math.max(120, r.width | 0), h = Math.max(80, r.height | 0), d = window.RxGfx ? RxGfx.dpr(2) : Math.min(window.devicePixelRatio || 1, 2);
      if (pv.width !== (w * d | 0)) { pv.width = w * d; pv.height = h * d; }
      pctx.setTransform(d, 0, 0, d, 0, 0);
      const gr = pctx.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0d2a4d'); gr.addColorStop(1, '#081426'); pctx.fillStyle = gr; pctx.fillRect(0, 0, w, h);
      pctx.fillStyle = 'rgba(150,210,255,.1)'; for (let x = 12; x < w; x += 34) for (let y = 12; y < h; y += 34) { pctx.beginPath(); pctx.arc(x, y, 1.6, 0, TAU); pctx.fill(); }
      const tt = t / 1000;
      for (let k = 0; k < 6; k++) { const fx = (k * 71 + 20) % w, fy = (k * 37 + 14 + Math.sin(tt + k) * 4) % (h - 40); const d2 = 22 + Math.sin(tt * 3 + k) * 3, sp = foodSprite(FOOD_COLORS[k]); pctx.drawImage(sp, fx - d2 / 2, fy - d2 / 2, d2, d2); }
      [[skin, 0, 1], [(skin + 3) % SKINS.length, 2.2, -1]].forEach(([si, ph, dir], wi) => {
        const sk = SKINS[si], A = bodySprite(sk.a, false), B = bodySprite(sk.b, false);
        const cy = h * (wi ? 0.36 : 0.6), amp = h * 0.13, spd = 0.55 + wi * 0.15;
        for (let i = 34; i >= 0; i--) {
          const u = tt * spd - i * 0.012 + ph, x = (((u * (dir > 0 ? 1 : -1)) % 1.4 + 1.4) % 1.4 - 0.2) * w;
          const y = cy + Math.sin(u * 11 * dir + ph) * amp, rd = i === 0 ? 14 : 11.5 * (i > 28 ? 0.6 + (34 - i) * 0.07 : 1);
          pctx.drawImage(((i / 4) | 0) & 1 ? B : A, x - rd, y - rd, rd * 2, rd * 2);
          if (i === 0) { pctx.fillStyle = '#fff'; pctx.beginPath(); pctx.arc(x + 4 * dir, y - 5, 4, 0, TAU); pctx.arc(x + 4 * dir, y + 5, 4, 0, TAU); pctx.fill(); pctx.fillStyle = '#0b1220'; pctx.beginPath(); pctx.arc(x + 5.5 * dir, y - 5, 2, 0, TAU); pctx.arc(x + 5.5 * dir, y + 5, 2, 0, TAU); pctx.fill(); }
        }
      });
    }
    pvRaf = requestAnimationFrame(pvLoop);

    /* ---------- fullscreen ---------- */
    /* Layar penuh saja. TIDAK mengunci orientasi: kunci landscape di WebView membuat layout
       landscape terpotong/ter-zoom di layar portrait (bug di video). Game jalan di portrait & landscape. */
    function goFull() {
      try { const el = document.documentElement; if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen().catch(() => {}); } catch (e) { /* */ }
    }
    function leaveFull() {
      if (goFull.land) { goFull.land(); goFull.land = null; }
      try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* */ }
    }

    /* ---------- overlay game ---------- */
    function buildGame() {
      g = document.createElement('div'); g.className = 'wa-g';
      g.innerHTML = `
<canvas class="wa-cv"></canvas><div class="wa-vig"></div><div class="wa-edge" data-r="edge"></div>
<div class="wa-top">
  <div class="wa-row"><button type="button" class="wa-x" data-r="exit" aria-label="Keluar"><i class="fa-solid fa-xmark"></i></button>
    <div class="wa-sc"><div><small>SKOR</small><b data-r="sc">0</b></div><div><small>PANJANG</small><b data-r="len">10</b></div><div><small>PERINGKAT</small><b data-r="rk">-</b></div></div></div>
  <div class="wa-st" aria-label="Statistik pertandingan">
    <span title="Durasi main"><svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 4.6V8l2.3 1.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><b data-r="stT">0:00</b></span>
    <span title="Eliminasi"><svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="4.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 1v4M8 11v4M1 8h4M11 8h4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg><b data-r="stK">0</b></span>
    <span title="Panjang maksimal"><svg viewBox="0 0 16 16"><circle cx="3.5" cy="11" r="2.2" fill="currentColor"/><circle cx="7.5" cy="6.5" r="2.4" fill="currentColor"/><circle cx="12.5" cy="4.5" r="2.6" fill="currentColor"/></svg><b data-r="stM">10</b></span>
  </div>
  <canvas class="wa-mini" width="184" height="184"></canvas>
  <div class="wa-net" data-r="net"></div>
  <div class="wa-rmc" data-r="rmc" hidden><button type="button" class="wa-rmb" data-r="rmcopy" aria-label="Salin kode room"></button><button type="button" class="wa-rmb inv" data-r="rminv"><i class="fa-solid fa-user-plus"></i> UNDANG</button></div>
</div>
<div class="wa-at" data-r="at" aria-live="polite"></div>
<div class="wa-lv" data-r="lv"></div>
<div class="wa-rcol"><div class="wa-lb"><h4><span>TOP SKOR</span><span>SKOR·PJG</span></h4><ol data-r="lb"></ol></div>
  <div class="wa-kf" data-r="kf" aria-live="polite"></div></div>
<div class="wa-ev" data-r="ev" hidden></div>
<div class="wa-feed" data-r="feed"></div>
<div class="wa-pu" data-r="pu"></div>
<div class="wa-ctl"><div class="wa-joy" data-r="joy"><div class="wa-knob" data-r="knob"></div></div>
  <button type="button" class="wa-boost" data-r="boost"><i class="fa-solid fa-bolt"></i><span>BOOST</span></button></div>
<div class="wa-over" data-r="over" hidden><div class="wa-pop"><h2 data-r="ovT">Kamu kalah!</h2><p data-r="ovP"></p>
  <div class="wa-stats"><div><small>SKOR</small><b data-r="o1">0</b></div><div><small>PANJANG</small><b data-r="o2">0</b></div><div><small>KILL</small><b data-r="o3">0</b></div></div>
  <div class="wa-stats"><div><small>DURASI</small><b data-r="o4">0:00</b></div><div><small>PJG MAKS</small><b data-r="o5">0</b></div><div><small>BONUS</small><b data-r="o6">0</b></div></div>
  <div class="wa-rh">REKOR TERBAIK</div><div class="wa-recs" data-r="ovRec"></div>
  <div class="wa-acts"><button type="button" class="wa-btn ghost" data-r="ovMenu">MENU</button><button type="button" class="wa-btn" data-r="again">MAIN LAGI</button></div></div></div>
<div class="wa-load" data-r="load"><div class="wa-pop"><div class="wa-spin" data-r="spin"></div><h2 data-r="ldT">Memuat…</h2><p data-r="ldP"></p>
  <div class="wa-acts"><button type="button" class="wa-btn ghost" data-r="ldCancel">BATAL</button><button type="button" class="wa-btn" data-r="ldRetry" hidden>COBA LAGI</button><button type="button" class="wa-btn blue" data-r="ldOff" hidden>MAIN OFFLINE</button></div></div></div>
<div class="wa-pause" data-r="pause" hidden><div class="wa-pop"><h2>Jeda</h2><p>Permainan dijeda saat kamu pergi.</p><div class="wa-acts"><button type="button" class="wa-btn ghost" data-r="pMenu">KELUAR</button><button type="button" class="wa-btn" data-r="pGo">LANJUT</button></div></div></div>
<div class="wa-cf" data-r="cf" hidden><div class="wa-pop"><h2>Keluar?</h2><p data-r="cfP">Permainan akan dihentikan.</p><div class="wa-acts"><button type="button" class="wa-btn ghost" data-r="cfNo">LANJUT MAIN</button><button type="button" class="wa-btn" style="background:linear-gradient(135deg,#ef4444,#be123c);color:#fff" data-r="cfYes">KELUAR</button></div></div></div>`;
      document.body.appendChild(g);
      const e = {}; g.querySelectorAll('[data-r]').forEach(n => { e[n.dataset.r] = n; });
      g._e = e; return e;
    }

    /* ikon papan skor = SVG inline (tidak bergantung webfont -> tidak berkedip) */
    const LB_ROW = '<span class="n"></span><span class="ic"><svg class="iu" viewBox="0 0 16 16"><circle cx="8" cy="5" r="3"/><path d="M2 14c0-3.3 2.7-5 6-5s6 1.7 6 5z"/></svg><svg class="ib" viewBox="0 0 16 16"><rect x="2.5" y="5" width="11" height="8" rx="2.5"/><rect x="7.2" y="1.5" width="1.6" height="3"/><circle cx="8" cy="1.4" r="1.2"/><circle cx="5.7" cy="9" r="1.3" fill="#0b1220"/><circle cx="10.3" cy="9" r="1.3" fill="#0b1220"/></svg><svg class="im" viewBox="0 0 16 16"><path d="M8 1l2.1 4.6 5 .6-3.7 3.4 1 5L8 12.1 3.6 14.6l1-5L.9 6.2l5-.6z"/></svg></span><span class="nm"></span><span class="s"></span><em></em>';
    /* ikon kill feed (SVG inline) */
    const KI = {
      pl: '<svg viewBox="0 0 16 16"><circle cx="8" cy="5" r="3"/><path d="M2 14c0-3.3 2.7-5 6-5s6 1.7 6 5z"/></svg>',
      bot: '<svg viewBox="0 0 16 16"><rect x="2.5" y="5" width="11" height="8" rx="2.5"/><rect x="7.2" y="1.5" width="1.6" height="3"/><circle cx="8" cy="1.4" r="1.2"/><circle cx="5.7" cy="9" r="1.3" fill="#0b1220"/><circle cx="10.3" cy="9" r="1.3" fill="#0b1220"/></svg>',
      me: '<svg viewBox="0 0 16 16"><path d="M8 1l2.1 4.6 5 .6-3.7 3.4 1 5L8 12.1 3.6 14.6l1-5L.9 6.2l5-.6z"/></svg>',
      sk: '<svg viewBox="0 0 16 16"><path d="M8 1.5c-3 0-5 2-5 4.7 0 1.6.8 2.8 2 3.5V13h6V9.7c1.2-.7 2-1.9 2-3.5 0-2.7-2-4.7-5-4.7z"/><circle cx="5.9" cy="6.6" r="1.25" fill="#0b1220"/><circle cx="10.1" cy="6.6" r="1.25" fill="#0b1220"/></svg>'
    };
    const KSW = '<svg class="sw" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 2.5l8 8M13.5 2.5l-8 8M9.4 12.6l3.2-3.2M6.6 12.6L3.4 9.4"/></svg>';
    function kfHtml(e) {
      if (!e.k) return '<span class="ki sk">' + KI.sk + '</span><b class="kn ' + e.vk + '">' + esc(e.v) + '</b><span class="kw">menabrak dinding</span>';
      return '<span class="ki ' + e.kk + '">' + KI[e.kk] + '</span><b class="kn ' + e.kk + '">' + esc(e.k) + '</b>' + (e.st >= 3 ? '<em class="ks">x' + e.st + '</em>' : '') + KSW +
        '<span class="ki ' + e.vk + '">' + KI[e.vk] + '</span><span class="kn kv">' + esc(e.v) + '</span>';
    }
    /* angka statistik layar kalah naik perlahan (lebih "hidup") */
    function countUp(el, to, ms) {
      to = +to || 0; if (to <= 0 || !window.requestAnimationFrame || (window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches)) { el.textContent = to; return; }
      const t0 = performance.now(); (function f(t) { const k = clamp((t - t0) / ms, 0, 1); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1 && el.isConnected) requestAnimationFrame(f); else el.textContent = to; })(t0);
    }
    function makeUi(E) {
      const kfEls = new Map();
      const puEls = PU.map((p, k) => {
        const d = document.createElement('div'); d.className = 'wa-puc'; d.style.setProperty('--c', p.c); d.setAttribute('aria-label', p.n);
        d.innerHTML = puSvg(k, 20) + '<span class="t"></span><i class="b"><u></u></i>'; E.pu.appendChild(d);
        return { d: d, t: d.children[1], u: d.querySelector('u'), on: false, v: '' };
      });
      return {
        kf(list) {
          /* baris dipakai ulang per id: hanya baris baru yang beranimasi masuk, yang lama keluar halus */
          const max = (window.innerHeight || 700) < 430 ? 3 : 5, show = list.slice(-max), ids = new Set(show.map(e => e.id));
          kfEls.forEach((el, id) => { if (!ids.has(id)) { kfEls.delete(id); el.classList.add('out'); setTimeout(() => { el.remove(); }, 360); } });
          for (let i = 0; i < show.length; i++) {
            const e = show[i]; if (kfEls.has(e.id)) continue;
            const el = document.createElement('div'); el.className = 'wa-kr' + (e.me === 'k' ? ' mk' : e.me === 'v' ? ' mv' : '');
            el.innerHTML = kfHtml(e); E.kf.appendChild(el); kfEls.set(e.id, el);
          }
        },
        pu(list) {
          const act = {}; for (let i = 0; i < list.length; i++) act[list[i].k] = list[i];
          for (let k = 0; k < puEls.length; k++) {
            const c = puEls[k], o = act[k];
            if (!o) { if (c.on) { c.on = false; c.d.classList.remove('on', 'low'); } continue; }
            if (!c.on) { c.on = true; c.d.classList.add('on'); }
            const s = String(Math.ceil(o.left)); if (c.v !== s) { c.v = s; c.t.textContent = s; }
            c.u.style.transform = 'scaleX(' + clamp((o.left - 0.25) / o.total, 0, 1).toFixed(3) + ')';
            c.d.classList.toggle('low', o.left < 2.2);
          }
        },
        hud(h) {
          const sc = String(h.score), ln = String(h.len), rkT = h.alive ? '#' + h.rank + '/' + h.total : '—';
          if (E.sc.textContent !== sc) { E.sc.textContent = sc; if (E.sc.animate && h.score > (E.sc._v || 0) && !(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches)) E.sc.animate([{ transform: 'scale(1.22)', color: '#fde047' }, { transform: 'none', color: '#fff' }], { duration: 240, easing: 'ease-out' }); E.sc._v = h.score; }
          if (E.len.textContent !== ln) E.len.textContent = ln; if (E.rk.textContent !== rkT) E.rk.textContent = rkT;
          E.boost.classList.toggle('low', !h.boost);
          const a = fmtTime(h.dur), b = String(h.kills | 0), c = String(h.maxLen | 0);
          if (E.stT.textContent !== a) E.stT.textContent = a; if (E.stK.textContent !== b) E.stK.textContent = b; if (E.stM.textContent !== c) E.stM.textContent = c;
        },
        ev(o) {
          const d = E.ev; clearTimeout(d._tm);
          if (!o) { if (d._on) { d._on = false; d.classList.add('out'); if (g) g.classList.remove('evon'); d._tm = setTimeout(() => { d.hidden = true; d.classList.remove('out'); }, 320); } return; }
          if (!d._on || d._n !== o.n) {
            d._on = true; d._n = o.n; d._v = ''; d.classList.remove('out', 'low'); d.style.setProperty('--c', o.c);
            d.innerHTML = '<span class="ic">' + evSvg(o.k, 20) + '</span><div class="tx"><b>' + o.name + '</b><small>' + o.sub + '</small></div><span class="tm"></span><i class="bar"><u></u></i>';
            d._t = d.querySelector('.tm'); d._u = d.querySelector('u'); d.hidden = false; if (g) g.classList.add('evon');
            d.style.animation = 'none'; void d.offsetWidth; d.style.animation = '';
          }
          const s = String(Math.ceil(o.left)); if (d._v !== s) { d._v = s; d._t.textContent = s; }
          d._u.style.transform = 'scaleX(' + clamp(o.left / o.total, 0, 1).toFixed(3) + ')';
          d.classList.toggle('low', o.left < 5);
        },
        lb(rows) {
          /* baris dipakai ulang (tidak membuat ulang DOM) -> tidak ada kelip */
          const ol = E.lb; while (ol.children.length < rows.length) { const li = document.createElement('li'); li.innerHTML = LB_ROW; li._c = { n: li.children[0], nm: li.children[2], s: li.children[3], em: li.children[4] }; ol.appendChild(li); }
          while (ol.children.length > rows.length) ol.lastChild.remove();
          for (let k = 0; k < rows.length; k++) {
            const r = rows[k], li = ol.children[k], c = li._c, cls = (r.me ? 'me ' : '') + (r.bot ? 'bot ' : '') + (r.gap ? 'gap' : '');
            if (li.className !== cls) li.className = cls;
            const a = String(r.i), b = String(r.n), d = String(r.sc), e = String(r.len);
            if (c.n.textContent !== a) c.n.textContent = a; if (c.nm.textContent !== b) c.nm.textContent = b;
            if (c.s.textContent !== d) c.s.textContent = d; if (c.em.textContent !== e) c.em.textContent = e;
          }
        },
        toast(u) {
          const el = document.createElement('div'), d = u.kind === 'daily', c = d ? '#38bdf8' : u.a.c;
          el.className = 'wa-atc'; el.style.setProperty('--c', c);
          el.innerHTML = '<span class="ic"><i class="fa-solid ' + (d ? 'fa-calendar-check' : u.a.i) + '"></i></span><div><small>' + (d ? 'TANTANGAN HARIAN SELESAI' : 'ACHIEVEMENT TERBUKA') + '</small><b>' + esc(d ? u.c.l : u.a.n) + '</b></div><em>+' + (d ? u.c.p : u.a.p) + '</em>';
          while (E.at.children.length >= 2) E.at.firstChild.remove();
          E.at.appendChild(el);
          setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 380); }, 4200);
        },
        feed(list) { const h = list.map(f => '<div>' + f.h + '</div>').join(''); if (E.feed._h !== h) { E.feed._h = h; E.feed.innerHTML = h; } },
        edge(v) { E.edge.style.opacity = v.toFixed(2); },
        botMode(name) { E.lv.textContent = 'BOT ' + name.toUpperCase(); },
        net(i) {
          E.net.className = 'wa-net ' + (i.ok ? 'ok' : 'bad');
          E.net.innerHTML = '<i class="fa-solid fa-circle"></i>' + (i.ok ? 'ONLINE' : 'MENYAMBUNG ULANG…') + (i.room ? ' • ROOM ' + esc(i.room) : ' • LOBBY ' + esc(String(i.lobby).toUpperCase())) + ' • ' + i.humans + ' pemain • ' + i.bots + ' bot';
        },
        netFail(msg) { showLoad('Koneksi terputus', msg + ' Coba sambungkan ulang atau main offline.', { retry: true, off: true, cancel: true, spin: false }); },
        status(t) { E.ldP.textContent = t; },
        quality() { /* diam-diam menurunkan grafis */ },
        paused(on) { E.pause.hidden = !on; },
        wake() { E.over.hidden = true; },
        died(me, killer) {
          clearTimeout(overTimer);
          overTimer = setTimeout(() => {
            if (!g || !eng) return; const st = eng.G.stats, rk = eng.G.list.filter(s => s.alive && !s.hidden).length;
            E.ovT.textContent = killer ? 'Kamu dikalahkan!' : 'Menabrak dinding!';
            E.ovP.innerHTML = killer ? 'Dikalahkan oleh <b>' + esc(killer.name) + '</b> ' + (killer.isBot ? '<span style="color:#fb923c">(BOT)</span>' : '<span style="color:#60a5fa">(PEMAIN)</span>') : 'Jauhi tepi arena yang merah.';
            countUp(E.o1, Math.floor(st.best), 800); countUp(E.o2, Math.floor(me.mass), 800); countUp(E.o3, st.kills, 600);
            const rs = st.res || { rec: loadRec(), nw: {} };
            E.o4.textContent = fmtTime(st.dur); E.o5.textContent = st.maxLen; E.o6.textContent = (st.gold | 0) + (st.gifts | 0);
            E.ovRec.innerHTML = recChips(rs.rec, rs.nw);
            if (rs.nw.score || rs.nw.len || rs.nw.kills || rs.nw.time) E.ovP.innerHTML += '<br><b style="color:#fde047">REKOR BARU!</b>';
            renderRec(); E.over.hidden = false;
            try { if (performance.now() - st.t0 > 45000 && window.RxStreak && RxStreak.match) RxStreak.match('worm-' + Date.now().toString(36), st.kills >= 3); } catch (er) { /* */ }
          }, 950);
        }
      };
    }
    function showLoad(title, msg, o) {
      const E = g._e; o = o || {}; E.load.hidden = false; E.ldT.textContent = title; E.ldP.textContent = msg || '';
      E.spin.style.display = o.spin === false ? 'none' : ''; E.ldRetry.hidden = !o.retry; E.ldOff.hidden = !o.off; E.ldCancel.hidden = o.cancel === false;
    }

    /* ---------- kontrol sentuh / mouse / keyboard ---------- */
    function bindControls(E, eng) {
      const ctl = eng.ctl; let joyId = null, ox = 0, oy = 0, boostId = null; const MAXR = 54;
      const inUi = t => t.closest && t.closest('button,.wa-over,.wa-load,.wa-pause,.wa-cf,.wa-lb');
      const setJoyPos = (x, y) => { E.joy.style.left = x + 'px'; E.joy.style.top = y + 'px'; };
      const resetJoy = () => { joyId = null; ctl.mag = 0; E.joy.classList.remove('act'); E.knob.style.transform = ''; E.joy.style.left = ''; E.joy.style.top = ''; };
      const onDown = ev => {
        if (ev.target === E.boost || (E.boost.contains && E.boost.contains(ev.target))) { boostId = ev.pointerId; ctl.boost = true; E.boost.classList.add('dn'); try { E.boost.setPointerCapture(ev.pointerId); } catch (e) { /* */ } ev.preventDefault(); return; }
        if (inUi(ev.target)) return;
        eng.audio();
        if (ev.pointerType === 'mouse') { mouseSteer(ev); if (ev.button === 0) ctl.boost = true; return; }
        if (joyId == null) {
          joyId = ev.pointerId; ox = ev.clientX; oy = ev.clientY; setJoyPos(ox, oy); E.joy.classList.add('act');
          try { g.setPointerCapture(ev.pointerId); } catch (e) { /* */ } ev.preventDefault();
        }
      };
      const mouseSteer = ev => { const r = g.getBoundingClientRect(); ctl.ang = Math.atan2(ev.clientY - (r.top + r.height / 2), ev.clientX - (r.left + r.width / 2)); ctl.mag = 1; };
      const onMove = ev => {
        if (ev.pointerType === 'mouse') { if (!inUi(ev.target)) mouseSteer(ev); return; }
        if (ev.pointerId !== joyId) return;
        let dx = ev.clientX - ox, dy = ev.clientY - oy; const d = Math.hypot(dx, dy);
        if (d > MAXR) { dx *= MAXR / d; dy *= MAXR / d; }
        E.knob.style.transform = 'translate3d(' + dx + 'px,' + dy + 'px,0)';
        ctl.mag = clamp(Math.min(d, MAXR) / (MAXR * 0.55), 0, 1); if (d > 6) ctl.ang = Math.atan2(dy, dx); else ctl.mag = 0;
        ev.preventDefault();
      };
      const onUp = ev => {
        if (ev.pointerId === boostId) { boostId = null; ctl.boost = false; E.boost.classList.remove('dn'); return; }
        if (ev.pointerType === 'mouse') { ctl.boost = false; return; }
        if (ev.pointerId === joyId) resetJoy();
      };
      g.addEventListener('pointerdown', onDown); g.addEventListener('pointermove', onMove);
      g.addEventListener('pointerup', onUp); g.addEventListener('pointercancel', onUp);
      g.addEventListener('contextmenu', e => e.preventDefault());
      const keys = {};
      const kUpd = () => { ctl.kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0); ctl.ky = (keys.down ? 1 : 0) - (keys.up ? 1 : 0); ctl.kboost = !!keys.boost; if (ctl.kx || ctl.ky) ctl.mag = 0; };
      const map = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ' ': 'boost', Shift: 'boost' };
      const kd = e => { const k = map[e.key]; if (!k || !g) return; keys[k] = true; kUpd(); e.preventDefault(); };
      const ku = e => { const k = map[e.key]; if (!k) return; keys[k] = false; kUpd(); };
      window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
      /* lepas semua input saat jendela/tab kehilangan fokus agar cacing tidak "nyangkut" ngebut atau berbelok terus */
      const rel = () => { resetJoy(); boostId = null; ctl.boost = false; E.boost.classList.remove('dn'); for (const k in keys) keys[k] = false; kUpd(); };
      const onHid = () => { if (document.hidden) rel(); };
      window.addEventListener('blur', rel); document.addEventListener('visibilitychange', onHid);
      return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', rel); document.removeEventListener('visibilitychange', onHid); };
    }

    /* ---------- siklus permainan ---------- */
    let unbind = null, onResize = null, onFs = null, onVis = null, ro = null, stopSettle = null;
    async function closeGame() {
      clearTimeout(overTimer);
      if (unbind) { unbind(); unbind = null; }
      if (window.visualViewport && onResize) window.visualViewport.removeEventListener('resize', onResize);
      if (ro) { try { ro.disconnect(); } catch (e) { /* */ } ro = null; }
      if (stopSettle) { stopSettle(); stopSettle = null; }
      if (onFs) { document.removeEventListener('fullscreenchange', onFs); onFs = null; }
      if (onVis) { document.removeEventListener('visibilitychange', onVis); onVis = null; }
      if (onResize) { window.removeEventListener('resize', onResize); window.removeEventListener('orientationchange', onResize); onResize = null; }
      const e = eng; eng = null; if (e) { try { await e.stop(); } catch (er) { /* */ } }
      if (g) { g.remove(); g = null; }
      leaveFull(); busy = false; curMode = ''; curUi = null; roomCode = ''; window.RYNTAX_WORM_ROOM = ''; renderRec(); renderAchCard();
    }
    async function play(mode, ropts) {
      if (busy || destroyed) return; busy = true; curMode = mode; goFull(); closeModal(); closeSet();
      const E = buildGame(), ui = makeUi(E);
      if (window.RxLandscape) { if (goFull.land) goFull.land(); goFull.land = window.RxLandscape.attach(g); }
      eng = Engine({ cv: g.querySelector('.wa-cv'), mini: g.querySelector('.wa-mini'), ui: ui, profile: prof, skin: skin, sound: sound });
      const me = eng;
      if (window.__WA_DEBUG) window.__WA_ENG = eng;
      curUi = ui; unbind = bindControls(E, eng);
      if (ropts && ropts.room) {
        /* Private Room: chip kode (ketuk = salin) + tombol Undang Teman (daftar teman RYNTAX Tools) */
        roomCode = ropts.room; window.RYNTAX_WORM_ROOM = roomCode;
        try { window.dispatchEvent(new CustomEvent('ryntax:game-room', { detail: { code: roomCode, game: 'worm' } })); } catch (e) { /* */ }
        E.rmc.hidden = false; E.rmcopy.innerHTML = '<i class="fa-solid fa-lock"></i> ROOM ' + esc(roomCode) + ' <i class="fa-regular fa-copy"></i>';
        const shareTxt = 'Ayo main WORM ZONE bareng di RyntaxTools! Buka Game → WORM ZONE → Private Room → Gabung dengan Kode, lalu masukkan kode: ' + roomCode;
        E.rmcopy.addEventListener('click', async () => {
          let ok = false; try { await navigator.clipboard.writeText(shareTxt); ok = true; } catch (e) { try { const ta = document.createElement('textarea'); ta.value = shareTxt; ta.style.cssText = 'position:fixed;opacity:0'; g.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (er) { /* */ } }
          E.rmcopy.innerHTML = ok ? '<i class="fa-solid fa-check"></i> TERSALIN' : 'KODE: ' + esc(roomCode); setTimeout(() => { if (g && g._e && g._e.rmcopy) E.rmcopy.innerHTML = '<i class="fa-solid fa-lock"></i> ROOM ' + esc(roomCode) + ' <i class="fa-regular fa-copy"></i>'; }, 1600);
        });
        E.rminv.addEventListener('click', () => { if (window.RYNTAX_INVITE && window.RYNTAX_INVITE.open) window.RYNTAX_INVITE.open({ code: roomCode, game: 'worm' }); else E.rmcopy.click(); });
      }
      /* ukur ulang berkali-kali sampai viewport stabil (rotasi / layar penuh butuh ~1 dtk di Android) */
      let rt = 0, settle = 0;
      const fit = () => { if (eng) eng.resize(); };
      onResize = () => { clearTimeout(rt); clearInterval(settle); let n = 0; fit(); rt = setTimeout(fit, 120); settle = setInterval(() => { fit(); if (++n > 8) clearInterval(settle); }, 150); };
      window.addEventListener('resize', onResize); window.addEventListener('orientationchange', onResize);
      if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
      try { ro = new ResizeObserver(fit); ro.observe(g); } catch (e) { ro = null; }
      onFs = () => onResize(); document.addEventListener('fullscreenchange', onFs);
      stopSettle = () => { clearTimeout(rt); clearInterval(settle); };
      onVis = () => { if (eng) eng.onVisibility(document.hidden); }; document.addEventListener('visibilitychange', onVis);
      onResize();
      
      E.boost.addEventListener('contextmenu', e => e.preventDefault());
      E.exit.addEventListener('click', () => { E.cf.hidden = false; E.cfP.textContent = ropts && ropts.room ? 'Kamu akan keluar dari room ' + ropts.room + '. Kode tetap bisa dipakai untuk masuk lagi.' : curMode === 'on' ? 'Kamu akan keluar dari lobby. Bot akan menggantikan posisimu.' : 'Permainan yang sedang berjalan akan dihentikan.'; });
      E.cfNo.addEventListener('click', () => { E.cf.hidden = true; });
      E.cfYes.addEventListener('click', () => { closeGame(); });
      E.ovMenu.addEventListener('click', () => { closeGame(); });
      E.again.addEventListener('click', () => { E.over.hidden = true; if (eng) eng.respawn(); });
      E.pGo.addEventListener('click', () => { E.pause.hidden = true; if (eng) eng.pause(false); });
      E.pMenu.addEventListener('click', () => { closeGame(); });
      E.ldCancel.addEventListener('click', () => { closeGame(); });
      E.ldRetry.addEventListener('click', async () => { await closeGame(); play('on', ropts); });
      E.ldOff.addEventListener('click', async () => { await closeGame(); play('off'); });

      if (LS.get('hint', '0') !== '1') {                  /* petunjuk kontrol, hanya sekali */
        LS.set('hint', '1');
        E.feed.innerHTML = '<div>Geser layar untuk mengarahkan &bull; tahan <b>BOOST</b> untuk ngebut</div>';
        setTimeout(() => { if (g && g._e && g._e.feed && /BOOST/.test(g._e.feed.innerHTML) && !g._e.feed._h) g._e.feed.innerHTML = ''; }, 6000);
      }
      if (mode === 'off') { E.load.hidden = true; eng.startOffline(botPick); }
      else {
        E.lv.textContent = ''; showLoad(ropts && ropts.room ? (ropts.create ? 'Membuat room…' : 'Masuk room…') : 'Mencari lawan…', 'Menghubungkan ke server…', { cancel: true });
        try { await eng.startOnline(ropts); if (g && eng === me) E.load.hidden = true; }
        catch (err) {
          if (!g || eng !== me) return;
          const msg = String(err && err.message || err || 'Gagal terhubung');
          showLoad(ropts && ropts.room ? 'Tidak bisa masuk room' : 'Tidak bisa online', msg + (/ditemukan|penuh/.test(msg) ? '' : ' Pastikan internet aktif dan Realtime Supabase diaktifkan.'), { retry: true, off: true, cancel: true, spin: false });
        }
      }
    }
    btnOff.addEventListener('click', () => play('off'));
    btnOn.addEventListener('click', () => play('on'));
    /* dipakai game-invite.js: teman menekan "Gabung" pada undangan -> langsung masuk room */
    const api = { join(code) { code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5); if (destroyed || busy || code.length !== 5) return false; LS.set('lastroom', code); play('on', { room: code, create: false }); return true; } };
    window.RYNTAX_WORM = api;

    /* bersihkan saat root dilepas dari halaman */
    const mo = new MutationObserver(() => { if (!root.isConnected && !destroyed) { destroyed = true; cancelAnimationFrame(pvRaf); closeGame(); closeModal(); closeSet(); setEl.remove(); unlisten(); if (window.RYNTAX_WORM === api) window.RYNTAX_WORM = null; mo.disconnect(); } });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  registerGame({
    id: 'ryntax-worm-arena',
    name: 'WORM ZONE',
    desc: 'Game cacing ala Worms Zone: makan, tumbuh, potong jalur lawan. Ada power-up, event arena, dan tantangan harian. Main offline lawan bot AI atau online bareng teman di Private Room.',
    mode: 'Multiplayer',
    badge: 'ONLINE',
    icon: 'fa-dragon',
    bg: 'linear-gradient(135deg,#0e7490,#4d7c0f 60%,#0f172a)',
    mount
  });
})();
