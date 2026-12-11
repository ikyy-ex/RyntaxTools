/* =====================================================================
   WORM ZONE — js/worm-arena.js
   Game cacing ala Worms Zone untuk RYNTAX Tools (Android-first, juga jalan di PC).
   - OFFLINE : lawan bot AI, level bertahap 1-10, tanpa internet.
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
    MAX_HUMANS: 12,       // maks pemain asli per lobby
    STATIC_FOOD: 2400,    // makanan tetap per arena
    FOOD_CELL: 260,       // ukuran sel grid makanan (px dunia)
    MAXSEG: 200,          // maks ruas tubuh yang digambar
    SPAWN_SHIELD: 3.0,    // detik kebal setelah respawn
    BOOST_COST: 2.6,      // massa/detik saat boost
    BOOST_MIN: 12,        // massa minimum agar boleh boost
    NET_HZ_MAX: 10,        // turun otomatis bila pemain banyak (lihat netTick)       // frekuensi kirim posisi (turun otomatis bila pemain banyak)
    DIR_CHANNEL: 'rx-worm-dir-v2',
    LOBBY_PREFIX: 'rx-worm-lobby2-',
    SB_URL: 'https://wgmblihbgvxyobxtdvxa.supabase.co',
    SB_KEY: 'sb_publishable_4A8Sk-kNCe2g0AfVzidVUg_8lXwNDnQ'
  };
  const R = CFG.WORLD_R, TAU = Math.PI * 2;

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
  function bodySprite(col, alt) {
    const key = 'b' + col + (alt ? 'a' : ''); let c = spr.get(key); if (c) return c;
    c = mk(64, 64); const x = c.getContext('2d');
    const base = alt ? shade(col, 0.18) : col;
    const g = x.createRadialGradient(26, 22, 3, 32, 32, 31);
    g.addColorStop(0, shade(base, 0.55)); g.addColorStop(0.45, base); g.addColorStop(1, shade(base, -0.55));
    x.fillStyle = g; x.beginPath(); x.arc(32, 32, 30, 0, TAU); x.fill();
    x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 2; x.stroke();
    spr.set(key, c); return c;
  }
  function glowSprite(col) {
    const key = 'g' + col; let c = spr.get(key); if (c) return c;
    c = mk(64, 64); const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
    g.addColorStop(0, rgba(col, 0.55)); g.addColorStop(0.5, rgba(col, 0.18)); g.addColorStop(1, rgba(col, 0));
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); spr.set(key, c); return c;
  }
  function foodSprite(col) {
    const key = 'f' + col; let c = spr.get(key); if (c) return c;
    c = mk(48, 48); const x = c.getContext('2d');
    let g = x.createRadialGradient(24, 24, 1, 24, 24, 24);
    g.addColorStop(0, rgba(col, 0.7)); g.addColorStop(0.45, rgba(col, 0.22)); g.addColorStop(1, rgba(col, 0));
    x.fillStyle = g; x.fillRect(0, 0, 48, 48);
    g = x.createRadialGradient(21, 21, 1, 24, 24, 9);
    g.addColorStop(0, '#fff'); g.addColorStop(0.35, col); g.addColorStop(1, shade(col, -0.35));
    x.fillStyle = g; x.beginPath(); x.arc(24, 24, 8.5, 0, TAU); x.fill();
    spr.set(key, c); return c;
  }
  function bgTile() {
    let c = spr.get('bg'); if (c) return c;
    c = mk(160, 160); const x = c.getContext('2d');
    x.fillStyle = 'rgba(0,0,0,0)'; x.clearRect(0, 0, 160, 160);
    x.strokeStyle = 'rgba(120,190,255,.07)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(0, 0); x.lineTo(160, 0); x.moveTo(0, 0); x.lineTo(0, 160); x.stroke();
    x.fillStyle = 'rgba(150,210,255,.16)'; x.beginPath(); x.arc(80, 80, 2.4, 0, TAU); x.fill();
    x.fillStyle = 'rgba(150,210,255,.07)'; x.beginPath(); x.arc(0, 0, 3, 0, TAU); x.arc(160, 0, 3, 0, TAU); x.arc(0, 160, 3, 0, TAU); x.arc(160, 160, 3, 0, TAU); x.fill();
    spr.set('bg', c); return c;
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
    let qLevel = H.quality === 'hd' ? 0 : H.quality === 'save' ? 2 : 0, qAuto = H.quality === 'auto' || !H.quality;
    let frameEma = 16, slowCount = 0, fastCount = 0;

    /* ---------- state ---------- */
    const G = {
      mode: 'offline', online: false, running: false, paused: false,
      snakes: new Map(), list: [], me: null, time: 0,
      level: 1, levelMax: 10, botSkill: 0.3, botWant: 6,
      dyn: [], parts: [], floats: [], feed: [],
      cam: { x: 0, y: 0, z: 0.9 }, shake: 0,
      stats: { t0: 0, best: 0, kills: 0 },
      sid: '', host: false, hostSid: '', roster: new Map(),
      dropN: 0, botN: 0
    };
    const F = {
      x: new Float32Array(CFG.STATIC_FOOD), y: new Float32Array(CFG.STATIC_FOOD), v: new Float32Array(CFG.STATIC_FOOD),
      c: new Uint8Array(CFG.STATIC_FOOD), on: new Uint8Array(CFG.STATIC_FOOD), back: new Float64Array(CFG.STATIC_FOOD)
    };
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
    }
    const vib = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* */ } };

    /* ---------- ukuran kanvas & kualitas ---------- */
    /* HD = resolusi asli layar (maks 2x). Saat berat, turun bertahap 1.75 -> 1.4 -> 1.15 (tetap tajam). */
    function dprFor() { const d = window.devicePixelRatio || 1; return qLevel === 0 ? Math.min(d, 2) : qLevel === 1 ? Math.min(d, 1.5) : Math.min(d, 1.25); }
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
        mass: 10, score: 0, kills: 0, a: 0, ta: 0, boost: false, alive: true, shield: 0, hidden: false,
        r: 10, spacing: 7, speed: 170, rc: 0, tx: 0, ty: 0, ta2: 0, tAt: 0, lastMsg: 0, seen: 0, bx0: 0, bx1: 0, by0: 0, by1: 0, ai: null, deadAt: 0, respawnAt: 0, born: 0, skill: 0.5
      };
      return s;
    }
    function dims(s) {
      s.r = Math.min(26, 7 + Math.sqrt(Math.max(0, s.mass)) * 1.15);
      s.spacing = Math.max(4.5, s.r * 0.66);
      s.speed = 176 - Math.min(38, s.mass * 0.09);
      const want = Math.min(CFG.MAXSEG, Math.floor(6 + s.mass * 1.1));
      if (s.n === 0) s.n = want;
      else if (want > s.n) { const lx = s.x[s.n - 1], ly = s.y[s.n - 1]; for (let i = s.n; i < want; i++) { s.x[i] = lx; s.y[i] = ly; } s.n = want; }
      else s.n = want;
    }
    function place(s, x, y, a) {
      s.a = s.ta = s.ta2 = a; s.n = 0; dims(s);
      for (let i = 0; i < s.n; i++) { s.x[i] = x - Math.cos(a) * i * s.spacing; s.y[i] = y - Math.sin(a) * i * s.spacing; }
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
    function stepLocal(s, dt) {
      const maxTurn = (4.7 - Math.min(2.3, s.r * 0.065)) * dt * (s.ai ? (0.72 + 0.28 * s.skill) : 1);
      s.a += clamp(angDiff(s.ta, s.a), -maxTurn, maxTurn);
      if (s.boost && s.mass <= CFG.BOOST_MIN) s.boost = false;
      const sp = s.speed * (s.boost ? 1.75 : 1);
      s.x[0] += Math.cos(s.a) * sp * dt; s.y[0] += Math.sin(s.a) * sp * dt;
      if (s.boost) s.mass = Math.max(8, s.mass - CFG.BOOST_COST * dt);
      dims(s); follow(s);
    }
    function stepRemote(s, dt, now) {
      const age = Math.min(0.3, (now - s.tAt) / 1000), sp = s.speed * (s.boost ? 1.75 : 1);
      const px = s.tx + Math.cos(s.ta2) * sp * age, py = s.ty + Math.sin(s.ta2) * sp * age;
      const dx = px - s.x[0], dy = py - s.y[0];
      if (dx * dx + dy * dy > 360000) { s.x[0] = px; s.y[0] = py; } else { const k = 1 - Math.exp(-dt * 13); s.x[0] += dx * k; s.y[0] += dy * k; }
      s.a += angDiff(s.ta2, s.a) * (1 - Math.exp(-dt * 12));
      dims(s); follow(s);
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
    }
    function dropId() { return G.sid.slice(0, 4) + '.' + (++G.dropN).toString(36); }
    function addDrop(x, y, v, c, id) {
      if (G.dyn.length > 520) G.dyn.shift();
      G.dyn.push({ id: id, x: x, y: y, v: v, c: c | 0, t: performance.now() });
    }
    function removeFood(id) {
      if (typeof id === 'number') { if (id >= 0 && id < CFG.STATIC_FOOD && F.on[id]) { F.on[id] = 0; F.back[id] = performance.now() + 9000 + Math.random() * 5000; } return; }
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
    function burst(x, y, col, n, spd) {
      if (qLevel === 2) n = Math.ceil(n / 2);
      for (let i = 0; i < n && G.parts.length < 140; i++) {
        const a = Math.random() * TAU, v = rnd(0.3, 1) * (spd || 160);
        G.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.35, 0.8), max: 0.8, c: col, s: rnd(1.5, 3.6) });
      }
    }
    function floatText(x, y, t, col) { if (G.floats.length < 12) G.floats.push({ x: x, y: y, t: t, c: col || '#fff', life: 1 }); }
    function feedMsg(html) { G.feed.push({ h: html, t: performance.now() }); if (G.feed.length > 4) G.feed.shift(); ui.feed && ui.feed(G.feed); }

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
        for (const o of G.list) { if (!o.alive || o.hidden) continue; const dx = o.x[0] - x, dy = o.y[0] - y; const d = dx * dx + dy * dy; if (d < md) md = d; }
        if (md > bd) { bd = md; bx = x; by = y; }
      }
      return [bx, by];
    }
    function spawn(s, mass, shield) {
      const p = safeSpot(); s.mass = mass; s.boost = false; s.alive = true; s.hidden = false;
      s.shield = shield == null ? CFG.SPAWN_SHIELD : shield; s.rc++; s.born = performance.now();
      const toC = Math.atan2(-p[1], -p[0]) + rnd(-0.6, 0.6);
      place(s, p[0], p[1], toC);
    }
    function makeBot(skill, mass) {
      const id = 'b' + G.sid.slice(0, 3) + (++G.botN).toString(36);
      const s = newSnake({ id: id, name: botName(), skin: (Math.random() * SKINS.length) | 0, isBot: true, local: true });
      s.skill = skill; s.ai = { nextThink: 0, nextPick: 0, mode: 'food', tx: 0, ty: 0, wob: 0, wobAt: 0, want: Math.random() * TAU, boostUntil: 0 };
      spawn(s, mass == null ? rnd(10, 12 + 14 * Math.sqrt(G.level)) : mass, 2.2);
      s.score = Math.round(s.mass * 10 - 100);
      return addSnake(s);
    }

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
      const ai = s.ai, sk = s.skill, hx = s.x[0], hy = s.y[0];
      /* 1) kabur dari cacing lebih besar yang mengarah ke saya */
      let threat = null, td = 1e12;
      for (let k = 0; k < G.list.length; k++) {
        const o = G.list[k]; if (o === s || !o.alive || o.hidden) continue;
        if (o.mass > s.mass * 1.2 || o.r > s.r * 1.2) {
          const dx = hx - o.x[0], dy = hy - o.y[0], d2 = dx * dx + dy * dy, lim = 230 + s.r * 4 + sk * 120;
          if (d2 < lim * lim && d2 < td) { const toMe = Math.atan2(dy, dx); if (Math.cos(angDiff(toMe, o.a)) > 0.2) { td = d2; threat = o; } }
        }
      }
      if (threat && sk > 0.35) {
        ai.mode = 'flee'; ai.want = Math.atan2(hy - threat.y[0], hx - threat.x[0]);
        const dd = Math.sqrt(td); ai.boostUntil = (dd < 190 && s.mass > 18 && sk > 0.5) ? now + 600 : 0; return;
      }
      /* 2) buru mangsa: intersep (potong jalur kepala) */
      if (sk > 0.3 && s.mass > 14) {
        let prey = null, pd = 1e12, reach = 380 + sk * 520;
        for (let k = 0; k < G.list.length; k++) {
          const o = G.list[k]; if (o === s || !o.alive || o.hidden || o.shield > 0) continue;
          if (o.mass < s.mass * (0.82 + 0.1 * (1 - sk)) || (sk > 0.85 && o.mass < s.mass * 1.0)) {
            const dx = o.x[0] - hx, dy = o.y[0] - hy, d2 = dx * dx + dy * dy;
            if (d2 < reach * reach && d2 < pd) { pd = d2; prey = o; }
          }
        }
        if (prey && Math.random() < 0.55 + sk * 0.4) {
          const d = Math.sqrt(pd), sp = s.speed * 1.2, tt = clamp(d / sp, 0.1, 1.5);
          const lead = prey.speed * (prey.boost ? 1.75 : 1) * tt * (0.8 + 0.25 * sk) + prey.r * 3.5;
          ai.mode = 'hunt'; ai.tx = prey.x[0] + Math.cos(prey.a) * lead; ai.ty = prey.y[0] + Math.sin(prey.a) * lead;
          ai.want = Math.atan2(ai.ty - hy, ai.tx - hx);
          ai.boostUntil = (d < 360 && s.mass > 20 && sk > 0.45) ? now + 500 : 0; return;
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
    let outEat = [], outDeath = null, botEat = [], botDeath = [];
    function bounty(v) { return Math.round(40 + v * 0.3); }
    function killSnake(s, killer, quiet) {
      if (!s.alive) return;
      s.alive = false; s.deadAt = performance.now(); s.boost = false;
      const drops = makeDrops(s);
      for (let i = 0; i < drops.length; i++) { const d = drops[i]; addDrop(d[0], d[1], d[2], d[3], d[4]); }
      const step = Math.max(1, (s.n / 12) | 0), col = SKINS[s.skin].a;
      for (let i = 0; i < s.n; i += step) burst(s.x[i], s.y[i], col, 3, 220);
      /* kredit pembunuh */
      const kid = killer ? killer.id : null;
      if (killer && killer.local) { killer.kills++; killer.score += bounty(s.score); if (killer.isMe) { G.stats.kills++; floatText(killer.x[0], killer.y[0] - 30, '+' + bounty(s.score), '#fde047'); sfx('kill'); vib(35); } }
      if (!quiet) feedMsg(killer ? '<b>' + esc(killer.name) + '</b> mengalahkan <b>' + esc(s.name) + '</b>' : '<b>' + esc(s.name) + '</b> menabrak dinding');
      const rec = { k: kid, sc: Math.round(s.score), dr: drops, q: quiet ? 1 : 0 };
      if (G.online) {
        if (s.isMe) outDeath = rec; else if (s.isBot && s.local) botDeath.push(Object.assign({ i: s.id }, rec));
      }
      if (s.isMe) { sfx('die'); vib(120); G.shake = 0.5; G.stats.deadBy = killer ? killer.name : 'Dinding'; G.stats.deadByBot = killer ? killer.isBot : false; ui.died && ui.died(s, killer); }
      if (s.isBot && s.local) { s.respawnAt = performance.now() + 2200 + Math.random() * 1800; }
    }
    function eatCheck(s) {
      const hx = s.x[0], hy = s.y[0], er = s.r + 20, e2 = er * er; let got = 0;
      const c0 = gcell(hx - er), c1 = gcell(hx + er), r0 = gcell(hy - er), r1 = gcell(hy + er);
      for (let gy = r0; gy <= r1; gy++) for (let gx = c0; gx <= c1; gx++) {
        for (let i = gridHead[gy * GN + gx]; i >= 0; i = gridNext[i]) {
          if (!F.on[i]) continue; const dx = F.x[i] - hx, dy = F.y[i] - hy;
          if (dx > er || dx < -er || dy > er || dy < -er) continue;
          if (dx * dx + dy * dy < e2) { eatFood(s, F.v[i], FOOD_COLORS[F.c[i]], F.x[i], F.y[i]); F.on[i] = 0; F.back[i] = performance.now() + 9000 + Math.random() * 5000; if (G.online) (s.isMe ? outEat : botEat).push(i); got++; }
        }
      }
      for (let i = G.dyn.length - 1; i >= 0; i--) {
        const f = G.dyn[i], dx = f.x - hx, dy = f.y - hy;
        if (dx > er || dx < -er || dy > er || dy < -er) continue;
        if (dx * dx + dy * dy < e2) { eatFood(s, f.v, SKINS[f.c].a, f.x, f.y); if (G.online) (s.isMe ? outEat : botEat).push(f.id); G.dyn[i] = G.dyn[G.dyn.length - 1]; G.dyn.pop(); got++; }
      }
      if (got && s.isMe) sfx('eat');
    }
    function eatFood(s, v, col, x, y) {
      s.mass += v * 0.95; s.score += v * 10;
      if (s.isMe) { if (qLevel < 2) burst(x, y, col, 3, 90); if (v >= 2.5) floatText(x, y - 10, '+' + Math.round(v * 10), col); }
    }
    function collide(s, now) {
      const hx = s.x[0], hy = s.y[0];
      if (hx * hx + hy * hy > (R - s.r * 0.4) * (R - s.r * 0.4)) { killSnake(s, null); return; }
      if (s.shield > 0) return;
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

    /* ---------- kontrol ---------- */
    const ctl = { ang: 0, mag: 0, boost: false, kx: 0, ky: 0, kboost: false };
    function applyCtl(me) {
      if (!me || !me.alive) return;
      if (ctl.mag > 0.12) me.ta = ctl.ang;
      else if (ctl.kx || ctl.ky) me.ta = Math.atan2(ctl.ky, ctl.kx);
      const want = (ctl.boost || ctl.kboost) && me.mass > CFG.BOOST_MIN;
      if (want && !me.boost) sfx('boost'); me.boost = want;
    }

    /* ---------- alur permainan ---------- */
    const LV_SCORE = [0, 250, 600, 1100, 1800, 2700, 3900, 5400, 7200, 9500];
    const LV_NAME = ['Pemula', 'Mudah', 'Normal', 'Menantang', 'Sulit', 'Sangat Sulit', 'Ahli', 'Master', 'Brutal', 'Legenda'];
    function applyLevel() { G.botSkill = 0.28 + 0.72 * (G.level - 1) / 9; G.botWant = Math.min(CFG.SLOTS - 1, 15 + Math.round(G.level * 1.5)); }
    function resetWorld(seed) {
      G.snakes.clear(); relist(); G.dyn.length = 0; G.parts.length = 0; G.floats.length = 0; G.feed.length = 0;
      outEat = []; outDeath = null; botEat = []; botDeath = []; genFood(seed);
    }
    function createMe() {
      const me = newSnake({ id: G.sid, name: H.profile.name, skin: H.skin, isMe: true, local: true });
      spawn(me, 10, CFG.SPAWN_SHIELD); addSnake(me); G.me = me; G.cam.x = me.x[0]; G.cam.y = me.y[0];
      return me;
    }
    function startOffline(level) {
      G.mode = 'offline'; G.online = false; G.sid = rid(6); G.level = clamp(level | 0, 1, 10); applyLevel();
      resetWorld((Math.random() * 1e9) | 0); createMe();
      for (let i = 0; i < G.botWant; i++) makeBot(clamp(G.botSkill * rnd(0.85, 1.15), 0.2, 1));
      G.stats = { t0: performance.now(), best: 0, kills: 0, deadBy: '' }; G.running = true; ui.level && ui.level(G.level, LV_NAME[G.level - 1]);
    }
    function respawnMe() {
      const me = G.me; me.score = 0; me.kills = 0; spawn(me, 10, CFG.SPAWN_SHIELD); me.respawnAt = 0;
      G.stats = { t0: performance.now(), best: 0, kills: 0, deadBy: '' }; G.cam.x = me.x[0]; G.cam.y = me.y[0];
    }
    function levelCheck() {
      if (G.mode !== 'offline' || G.level >= 10) return;
      while (G.level < 10 && G.stats.best >= LV_SCORE[G.level]) {
        G.level++; applyLevel(); sfx('level');
        for (const s of G.list) if (s.isBot) s.skill = clamp(G.botSkill * rnd(0.85, 1.15), 0.2, 1);
        feedMsg('<b style="color:#fde047">LEVEL ' + G.level + '</b> — bot jadi lebih cerdas!'); floatText(G.me.x[0], G.me.y[0] - 50, 'LEVEL ' + G.level, '#fde047');
        ui.level && ui.level(G.level, LV_NAME[G.level - 1]);
      }
    }

    /* ---------- update ---------- */
    let collFrame = 0, tFood = 0, tDyn = 0, tBots = 0;
    function update(dt, now) {
      G.time += dt; const me = G.me; if (!me) return;
      applyCtl(me);
      for (let k = 0; k < G.list.length; k++) {
        const s = G.list[k]; if (!s.alive) continue;
        if (s.shield > 0) s.shield = Math.max(0, s.shield - dt);
        if (s.local) {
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
      if (me.alive && me.score > G.stats.best) { G.stats.best = me.score; levelCheck(); }
      /* makanan tetap kembali, makanan jatuhan kedaluwarsa */
      if (now - tFood > 500) { tFood = now; for (let i = 0; i < CFG.STATIC_FOOD; i++) if (!F.on[i] && now > F.back[i]) F.on[i] = 1; }
      if (now - tDyn > 1000) { tDyn = now; for (let i = G.dyn.length - 1; i >= 0; i--) if (now - G.dyn[i].t > 55000) { G.dyn[i] = G.dyn[G.dyn.length - 1]; G.dyn.pop(); } }
      /* bot lokal: respawn / penyeimbang slot */
      if (now - tBots > 400) { tBots = now; botManage(now); }
      /* partikel */
      for (let i = G.parts.length - 1; i >= 0; i--) { const p = G.parts[i]; p.life -= dt; if (p.life <= 0) { G.parts[i] = G.parts[G.parts.length - 1]; G.parts.pop(); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; }
      for (let i = G.floats.length - 1; i >= 0; i--) { const f = G.floats[i]; f.life -= dt * 0.9; f.y -= 34 * dt; if (f.life <= 0) G.floats.splice(i, 1); }
      G.shake = Math.max(0, G.shake - dt);
      /* kamera */
      let tg = me; if (!me.alive) { const r = ranking(); tg = r[0] || me; }
      const base = clamp(Math.min(W, Hh) / 640, 0.62, 1.15);
      const zt = base * (1 - clamp((me.r - 10) * 0.017, 0, 0.3)) * (me.alive && me.boost ? 0.96 : 1);
      const kc = 1 - Math.exp(-dt * 7);
      G.cam.x += (tg.x[0] - G.cam.x) * kc; G.cam.y += (tg.y[0] - G.cam.y) * kc; G.cam.z += (zt - G.cam.z) * (1 - Math.exp(-dt * 3));
    }
    function botManage(now) {
      if (G.online && !G.host) return;
      let nb = 0;
      for (let k = 0; k < G.list.length; k++) { const s = G.list[k]; if (s.isBot && s.local) { nb++; if (!s.alive && s.respawnAt && now >= s.respawnAt) { delSnake(s.id); nb--; } } }
      const want = G.online ? Math.max(0, CFG.SLOTS - humanCount()) : G.botWant;
      const alive = [];
      for (const s of G.list) if (s.isBot && s.local) alive.push(s);
      const cur = alive.length;
      if (cur < want) {
        const mass = G.online ? rnd(10, 40) : null;
        makeBot(clamp((G.online ? 0.82 : G.botSkill) * rnd(0.88, 1.12), 0.2, 1), mass);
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
    let arenaGrad = null, pat = null, drawArr = [], tHud = 0, tLb = 0, tMini = 0, leadCache = null;
    function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r); ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r); ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r); ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r); ctx.closePath(); }
    function drawSnake(s, vx0, vx1, vy0, vy1, t) {
      const sk = SKINS[s.skin] || SKINS[0], A = s._A || (s._A = bodySprite(sk.a, false)), B = s._B || (s._B = bodySprite(sk.b, false)), n = s.n, r = s.r;
      const blink = s.shield > 0; if (blink) ctx.globalAlpha = 0.5 + 0.35 * Math.sin(t * 18);
      if (s.boost && qLevel < 2) {
        const gs = glowSprite(sk.a); ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < n; i += 3) { const x = s.x[i], y = s.y[i]; if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue; const d = r * 4.2; ctx.drawImage(gs, x - d / 2, y - d / 2, d, d); }
        ctx.globalCompositeOperation = 'source-over';
      }
      const skip = qLevel === 2 && n > 60 ? 2 : 1;
      for (let i = n - 1; i >= 1; i -= skip) {
        const x = s.x[i], y = s.y[i]; if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
        const ti = i > n - 10 ? 0.55 + 0.45 * (n - 1 - i) / 9 : 1, d = r * 2.13 * ti;
        ctx.drawImage(((i / 4) | 0) & 1 ? B : A, x - d / 2, y - d / 2, d, d);
      }
      const hx = s.x[0], hy = s.y[0];
      if (hx > vx0 - 40 && hx < vx1 + 40 && hy > vy0 - 40 && hy < vy1 + 40) {
        const hd = r * 2.4; ctx.drawImage(A, hx - hd / 2, hy - hd / 2, hd, hd);
        const ca = Math.cos(s.a), sa = Math.sin(s.a), ex = hx + ca * r * 0.42, ey = hy + sa * r * 0.42, px = -sa * r * 0.5, py = ca * r * 0.5, er = r * 0.37;
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + px, ey + py, er, 0, TAU); ctx.arc(ex - px, ey - py, er, 0, TAU); ctx.fill();
        ctx.fillStyle = '#0b1220'; ctx.beginPath(); ctx.arc(ex + px + ca * er * 0.35, ey + py + sa * er * 0.35, er * 0.5, 0, TAU); ctx.arc(ex - px + ca * er * 0.35, ey - py + sa * er * 0.35, er * 0.5, 0, TAU); ctx.fill();
      }
      if (blink) {
        ctx.globalAlpha = 0.5; ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(hx, hy, r * 1.9, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    function tagWidth(s) { if (s._tw == null) { ctx.font = '700 12px Outfit,system-ui,sans-serif'; s._tw = ctx.measureText(s.name).width; } return s._tw; }
    function drawTag(s, sx, sy, leader) {
      const tw = tagWidth(s), h = 19; let x, w;
      ctx.font = '700 12px Outfit,system-ui,sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      if (s.isMe) {
        w = tw + 44; x = sx - w / 2; rr(x, sy - h / 2, w, h, 9.5); ctx.fillStyle = 'rgba(250,204,21,.96)'; ctx.fill();
        ctx.fillStyle = '#422006'; ctx.font = '800 8px Outfit,system-ui,sans-serif'; ctx.fillText('KAMU', x + 7, sy + 0.5);
        ctx.font = '700 12px Outfit,system-ui,sans-serif'; ctx.fillText(s.name, x + 37, sy + 0.5);
        ctx.fillStyle = 'rgba(250,204,21,.96)'; ctx.beginPath(); ctx.moveTo(sx - 5, sy + h / 2 - 1); ctx.lineTo(sx + 5, sy + h / 2 - 1); ctx.lineTo(sx, sy + h / 2 + 5); ctx.fill();
      } else if (s.isBot) {
        w = tw + 36; x = sx - w / 2; rr(x, sy - h / 2, w, h, 9.5); ctx.fillStyle = 'rgba(31,41,55,.85)'; ctx.fill(); ctx.strokeStyle = 'rgba(251,146,60,.9)'; ctx.lineWidth = 1; ctx.stroke();
        rr(x + 3, sy - 7, 24, 14, 7); ctx.fillStyle = '#fb923c'; ctx.fill();
        ctx.fillStyle = '#1c1917'; ctx.font = '800 8px Outfit,system-ui,sans-serif'; ctx.fillText('BOT', x + 7, sy + 0.5);
        ctx.fillStyle = '#d1d5db'; ctx.font = '600 12px Outfit,system-ui,sans-serif'; ctx.fillText(s.name, x + 31, sy + 0.5);
      } else {
        w = tw + 28; x = sx - w / 2; rr(x, sy - h / 2, w, h, 9.5); ctx.fillStyle = 'rgba(37,99,235,.9)'; ctx.fill(); ctx.strokeStyle = 'rgba(147,197,253,.9)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + 11, sy - 2.5, 2.8, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(x + 11, sy + 7, 5, Math.PI, 0); ctx.fill();
        ctx.font = '700 12px Outfit,system-ui,sans-serif'; ctx.fillText(s.name, x + 20, sy + 0.5);
      }
      if (leader) { const cx = sx, cy = sy - h / 2 - 7; ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.moveTo(cx - 8, cy + 5); ctx.lineTo(cx - 8, cy - 3); ctx.lineTo(cx - 4, cy + 1); ctx.lineTo(cx, cy - 5); ctx.lineTo(cx + 4, cy + 1); ctx.lineTo(cx + 8, cy - 3); ctx.lineTo(cx + 8, cy + 5); ctx.closePath(); ctx.fill(); }
    }
    function render(now) {
      const z = G.cam.z, t = now / 1000;
      const sh = G.shake > 0 ? G.shake * 14 : 0, cx = G.cam.x + (sh ? (Math.random() - 0.5) * sh : 0), cy = G.cam.y + (sh ? (Math.random() - 0.5) * sh : 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = '#02060c'; ctx.fillRect(0, 0, W, Hh);
      ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (W / 2 - cx * z), dpr * (Hh / 2 - cy * z));
      const vx0 = cx - W / 2 / z - 50, vx1 = cx + W / 2 / z + 50, vy0 = cy - Hh / 2 / z - 50, vy1 = cy + Hh / 2 / z + 50;
      if (!arenaGrad) { arenaGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, R); arenaGrad.addColorStop(0, '#0f2a47'); arenaGrad.addColorStop(0.7, '#0a1c31'); arenaGrad.addColorStop(1, '#07111f'); }
      ctx.fillStyle = arenaGrad; ctx.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0);
      if (qLevel < 2) { if (!pat) pat = ctx.createPattern(bgTile(), 'repeat'); ctx.fillStyle = pat; ctx.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0); }
      ctx.fillStyle = '#02060c'; ctx.beginPath(); ctx.rect(vx0 - 10, vy0 - 10, vx1 - vx0 + 20, vy1 - vy0 + 20); ctx.arc(0, 0, R, 0, TAU, true); ctx.fill('evenodd');
      ctx.strokeStyle = 'rgba(255,50,80,.12)'; ctx.lineWidth = 70; ctx.beginPath(); ctx.arc(0, 0, R + 35, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,80,100,.9)'; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(0, 0, R + 7, 0, TAU); ctx.stroke();
      /* makanan */
      { const c0 = gcell(vx0), c1 = gcell(vx1), r0 = gcell(vy0), r1 = gcell(vy1), pulse = qLevel < 2;
        for (let gy = r0; gy <= r1; gy++) for (let gx = c0; gx <= c1; gx++) {
          for (let i = gridHead[gy * GN + gx]; i >= 0; i = gridNext[i]) {
            if (!F.on[i]) continue; const x = F.x[i], y = F.y[i]; if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
            const v = F.v[i], d = (5 + v * 2.4) * 5.64 * (pulse ? 1 + 0.1 * Math.sin(t * 3.4 + i) : 1);
            ctx.drawImage(FSPR[F.c[i]] || (FSPR[F.c[i]] = foodSprite(FOOD_COLORS[F.c[i]])), x - d / 2, y - d / 2, d, d);
          }
        } }
      for (let i = 0; i < G.dyn.length; i++) {
        const f = G.dyn[i]; if (f.x < vx0 || f.x > vx1 || f.y < vy0 || f.y > vy1) continue;
        const d = (5 + Math.min(f.v, 4) * 2.4) * 5.64 * (1 + 0.1 * Math.sin(t * 4 + i));
        ctx.drawImage(foodSprite(SKINS[f.c].a), f.x - d / 2, f.y - d / 2, d, d);
      }
      /* cacing (yang besar di atas) */
      drawArr.length = 0; for (let k = 0; k < G.list.length; k++) { const s = G.list[k]; if (s.alive && !s.hidden) drawArr.push(s); }
      drawArr.sort((a, b) => a.mass - b.mass);
      for (let k = 0; k < drawArr.length; k++) drawSnake(drawArr[k], vx0, vx1, vy0, vy1, t);
      /* partikel */
      for (let i = 0; i < G.parts.length; i++) { const p = G.parts[i]; ctx.globalAlpha = clamp(p.life / p.max * 1.6, 0, 1); ctx.fillStyle = p.c; ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
      ctx.globalAlpha = 1;
      /* lapisan layar: nama, penanda, teks melayang */
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const lead = leadCache;
      for (let k = 0; k < drawArr.length; k++) {
        const s = drawArr[k], sx = (s.x[0] - cx) * z + W / 2, sy = (s.y[0] - cy) * z + Hh / 2;
        if (sx < -80 || sx > W + 80 || sy < -60 || sy > Hh + 60) continue;
        if (s.isMe) { ctx.strokeStyle = 'rgba(34,211,238,' + (0.55 + 0.3 * Math.sin(t * 5)) + ')'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(sx, sy, s.r * z + 6, 0, TAU); ctx.stroke(); }
        drawTag(s, sx, sy - s.r * z - 17, s === lead && drawArr.length > 1);
      }
      for (let i = 0; i < G.floats.length; i++) { const f = G.floats[i], sx = (f.x - cx) * z + W / 2, sy = (f.y - cy) * z + Hh / 2; ctx.globalAlpha = clamp(f.life, 0, 1); ctx.fillStyle = f.c; ctx.font = '800 15px Outfit,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillText(f.t, sx, sy); }
      ctx.globalAlpha = 1; ctx.textAlign = 'left';
    }
    function drawMini() {
      const S = H.mini.width, c = S / 2, k = (S / 2 - 3) / R;
      mctx.clearRect(0, 0, S, S); mctx.fillStyle = 'rgba(6,16,30,.72)'; mctx.beginPath(); mctx.arc(c, c, c - 1, 0, TAU); mctx.fill();
      mctx.strokeStyle = 'rgba(255,80,100,.85)'; mctx.lineWidth = 2; mctx.stroke();
      for (let i = 0; i < G.list.length; i++) {
        const s = G.list[i]; if (!s.alive || s.hidden || s.isMe) continue;
        mctx.fillStyle = s.isBot ? '#fb923c' : '#60a5fa'; mctx.beginPath(); mctx.arc(c + s.x[0] * k, c + s.y[0] * k, 2, 0, TAU); mctx.fill();
      }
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
      for (const s of G.list) if (s.isBot) {
        s.local = on;
        if (on && !s.ai) { s.skill = 0.82; s.ai = { nextThink: 0, nextPick: 0, mode: 'food', tx: 0, ty: 0, wob: 0, wobAt: 0, want: s.a, boostUntil: 0 }; s.shield = Math.max(s.shield, 0.5); }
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
      const hs = hostFrom(G.roster), was = G.host; G.hostSid = hs; G.host = hs === G.sid;
      if (G.host !== was) becomeHost(G.host);
      ui.net && ui.net(netInfo());
    }
    function netInfo() { let b = 0; for (const s of G.list) if (s.isBot) b++; return { lobby: lobbyId, humans: G.roster.size || 1, bots: b, host: G.host, ok: !chDown }; }
    function applyState(s, p, now) {
      if (p.al === 0) { s.alive = false; return; }
      if (s.hidden || !s.alive || (p.rc | 0) !== s.rc) {
        s.rc = p.rc | 0; s.mass = +p.m || 10; s.alive = true; s.hidden = false; place(s, p.x, p.y, p.a); s.score = p.sc | 0; s.shield = 0.3;
      } else {
        s.tx = p.x; s.ty = p.y; s.ta2 = p.a; s.tAt = now; s.mass = +p.m || s.mass; s.boost = !!p.b; s.shield = p.sh ? 0.4 : 0;
      }
      s.score = p.sc | 0; s.kills = p.k | 0; s.seen = now;
    }
    function remoteDeath(s, d) {
      if (s) { s.alive = false; s.boost = false; }
      const dr = d.dr || [];
      for (let i = 0; i < dr.length; i++) { const q = dr[i]; if (q && q.length >= 5) addDrop(q[0], q[1], q[2], q[3], q[4]); }
      if (s && !d.q) {
        const col = SKINS[s.skin] ? SKINS[s.skin].a : '#fff', step = Math.max(1, (s.n / 10) | 0);
        for (let i = 0; i < s.n; i += step) burst(s.x[i], s.y[i], col, 2, 200);
        const k = d.k ? G.snakes.get(d.k) : null;
        feedMsg(d.k ? '<b>' + esc(k ? k.name : '?') + '</b> mengalahkan <b>' + esc(s.name) + '</b>' : '<b>' + esc(s.name) + '</b> menabrak dinding');
      }
      if (d.k) {
        if (d.k === G.sid && G.me && G.me.alive) { G.me.kills++; G.me.score += bounty(d.sc | 0); G.stats.kills++; floatText(G.me.x[0], G.me.y[0] - 30, '+' + bounty(d.sc | 0), '#fde047'); sfx('kill'); vib(35); }
        else if (G.host) { const b = G.snakes.get(d.k); if (b && b.isBot && b.local && b.alive) { b.kills++; b.score += bounty(d.sc | 0); } }
      }
    }
    function onNet(p) {
      if (!p || !G.me || p.s === G.sid || !G.online) return;
      const now = performance.now(); lastRx = now;
      let s = G.snakes.get(p.s);
      if (!s) { const m = G.roster.get(p.s); s = newSnake({ id: p.s, name: String((m && m.name) || 'Pemain').slice(0, 16), skin: (m && m.skin) | 0 }); s.hidden = true; addSnake(s); }
      if (p.e) for (let i = 0; i < p.e.length; i++) removeFood(p.e[i]);
      if (p.be) for (let i = 0; i < p.be.length; i++) removeFood(p.be[i]);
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
      if (me.alive) { p.x = Math.round(me.x[0]); p.y = Math.round(me.y[0]); p.a = +me.a.toFixed(2); p.m = +me.mass.toFixed(1); p.sc = Math.round(me.score); p.k = me.kills; p.b = me.boost ? 1 : 0; p.sh = me.shield > 0 ? 1 : 0; p.al = 1; } else p.al = 0;
      if (outEat.length) { p.e = outEat; outEat = []; }
      if (outDeath) { p.d = outDeath; outDeath = null; }
      if (G.host) {
        const bl = []; for (const s of G.list) if (s.isBot && s.local && s.alive) bl.push({ i: s.id, n: s.name, sk: s.skin, x: Math.round(s.x[0]), y: Math.round(s.y[0]), a: +s.a.toFixed(2), m: +s.mass.toFixed(1), sc: Math.round(s.score), k: s.kills, b: s.boost ? 1 : 0, sh: s.shield > 0 ? 1 : 0, rc: s.rc });
        p.bots = bl; if (botEat.length) { p.be = botEat; botEat = []; } if (botDeath.length) { p.bd = botDeath; botDeath = []; }
      }
      try { const r = lobCh.send({ type: 'broadcast', event: 'u', payload: p }); if (r && r.catch) r.catch(() => {}); } catch (e) { /* */ }
    }
    async function leaveChannels() {
      try { if (lobCh) { try { lobCh.send({ type: 'broadcast', event: 'u', payload: { s: G.sid, rc: 0, al: 0 } }); } catch (e) { /* */ } await lobCh.untrack(); } } catch (e) { /* */ }
      try { if (lobCh && client) client.removeChannel(lobCh); } catch (e) { /* */ }
      try { if (dirCh) { await dirCh.untrack(); if (client) client.removeChannel(dirCh); } } catch (e) { /* */ }
      lobCh = null; dirCh = null;
    }
    async function joinLobby(id) {
      ui.status('Masuk lobby ' + id.toUpperCase() + '…');
      const ch = client.channel(CFG.LOBBY_PREFIX + id, { config: { broadcast: { self: false, ack: false }, presence: { key: G.sid } } });
      lobCh = ch; lobbyId = id;
      ch.on('broadcast', { event: 'u' }, m => { try { onNet(m.payload); } catch (e) { console.warn('[worm] net', e); } });
      ch.on('presence', { event: 'sync' }, () => { try { onPresence(); } catch (e) { console.warn('[worm] presence', e); } });
      await subscribeCh(ch, st => { if (st !== 'ok') chDown = Math.max(chDown, 1); else chDown = 0; });
      resetWorld(hashStr(id)); createMe(); G.stats = { t0: performance.now(), best: 0, kills: 0, deadBy: '' };
      joinedAt = Date.now();
      await ch.track({ sid: G.sid, name: H.profile.name.slice(0, 16), skin: H.skin, t: joinedAt });
      await sleep(900); onPresence();
      if (G.roster.size > CFG.MAX_HUMANS) {
        const arr = Array.from(G.roster.entries()).sort((a, b) => (a[1].t - b[1].t) || (a[0] < b[0] ? -1 : 1)), idx = arr.findIndex(x => x[0] === G.sid);
        if (idx >= CFG.MAX_HUMANS) { try { await ch.untrack(); client.removeChannel(ch); } catch (e) { /* */ } lobCh = null; return false; }
      }
      return true;
    }
    async function startOnline() {
      G.mode = 'online'; G.online = true; G.sid = rid(8); G.running = false; G.host = false; G.roster.clear(); chDown = 0; sleeping = false;
      ui.status('Menghubungkan ke server…');
      client = await getClient(); if (!alive) return;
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
        if (hidden && G.me.alive) { sleeping = true; G.me.alive = false; outDeath = { k: null, sc: Math.round(G.me.score), dr: [], q: 1 }; try { sendNet2(); } catch (e) { /* */ } }
        else if (!hidden && sleeping) { sleeping = false; respawnMe(); ui.wake && ui.wake(); }
      } else { G.paused = hidden || G.paused; if (hidden) ui.paused && ui.paused(true); }
    }
    function sendNet2() { const was = sleeping; sleeping = false; sendNet(); sleeping = was; }
    function pause(on) { G.paused = !!on; lastT = performance.now(); }

    /* ---------- loop ---------- */
    function loop(t) {
      if (!alive) return; raf = requestAnimationFrame(loop);
      let raw = (t - lastT) / 1000; lastT = t; if (raw > 0.5 || raw <= 0) raw = 0.016;
      const dt = Math.min(raw, 0.05);
      frameEma = frameEma * 0.96 + raw * 1000 * 0.04;
      if (qAuto && G.running && !G.paused) {
        if (frameEma > 27) slowCount++; else slowCount = Math.max(0, slowCount - 1);
        if (slowCount > 90 && qLevel < 2) { qLevel++; slowCount = 0; frameEma = 16; resize(); ui.quality && ui.quality(qLevel); }
      }
      if (G.running && !G.paused) { update(dt, t); netTick(dt, t); }
      if (G.me) {
        render(t);
        if (t - tHud > 200) {
          tHud = t; const me = G.me, rk = ranking(), pos = rk.indexOf(me); leadCache = rk[0] || null;
          ui.hud({ score: Math.floor(me.score), len: Math.floor(me.mass), rank: pos < 0 ? '-' : pos + 1, total: rk.length, alive: me.alive, boost: me.mass > CFG.BOOST_MIN });
          ui.edge && ui.edge(me.alive ? clamp((Math.sqrt(me.x[0] * me.x[0] + me.y[0] * me.y[0]) - (R - 320)) / 300, 0, 1) : 0);
          if (t - tLb > 420) {
            tLb = t; const rows = rk.slice(0, 7).map((s, i) => ({ n: s.name, sc: Math.floor(s.score), len: Math.floor(s.mass), me: s.isMe, bot: s.isBot, i: i + 1 }));
            if (pos >= 7) rows.push({ n: me.name, sc: Math.floor(me.score), len: Math.floor(me.mass), me: true, bot: false, i: pos + 1, gap: true });
            ui.lb(rows);
          }
          if (G.feed.length && t - G.feed[0].t > 5000) { G.feed.shift(); ui.feed && ui.feed(G.feed); }
        }
        if (t - tMini > 130) { tMini = t; drawMini(); }
      }
    }
    resize(); raf = requestAnimationFrame(loop);

    return {
      G: G, ctl: ctl, resize: resize, respawn: respawn, pause: pause, onVisibility: onVisibility,
      startOffline: startOffline, startOnline: startOnline,
      setSound(v) { sndOn = !!v; if (v) audio(); },
      setQuality(q) { qAuto = q === 'auto'; qLevel = q === 'save' ? 2 : 0; resize(); },
      audio: audio,
      async stop() { alive = false; cancelAnimationFrame(raf); G.running = false; await leaveChannels(); try { if (ownClient && client && client.realtime) client.realtime.disconnect(); } catch (e) { /* */ } client = null; try { actx && actx.close(); } catch (e) { /* */ } },
      info: () => ({ level: G.level, name: LV_NAME[G.level - 1], stats: G.stats })
    };
  }

  /* =====================================================================
     UI: gaya, menu, overlay layar penuh, kontrol sentuh
     ===================================================================== */
  const CSS = `
.wa{--c1:#22d3ee;--c2:#a3e635;--bg:#070d1a;position:relative;border-radius:22px;overflow:hidden;color:#e6f1ff;font-family:Outfit,system-ui,sans-serif;background:radial-gradient(120% 90% at 50% 0%,#12305a 0%,#0a1428 55%,#060a14 100%);border:1px solid rgba(120,200,255,.18);box-shadow:0 18px 50px rgba(2,10,30,.5)}
.wa *{box-sizing:border-box}
.wa-hero{position:relative;height:170px;overflow:hidden;border-bottom:1px solid rgba(120,200,255,.12)}
.wa-prev{position:absolute;inset:0;width:100%;height:100%}
.wa-logo{position:absolute;left:0;right:0;bottom:12px;text-align:center;line-height:1}
.wa-logo span{display:block;font:700 .72rem 'Space Grotesk',system-ui,sans-serif;letter-spacing:.42em;color:#7dd3fc;margin-bottom:5px}
.wa-logo b{font:900 2.1rem Orbitron,Outfit,system-ui,sans-serif;letter-spacing:.04em;background:linear-gradient(90deg,#22d3ee,#a3e635 60%,#fde047);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;transform:translateZ(0);backface-visibility:hidden}
.wa-in{padding:14px 14px 16px}
.wa-me{display:flex;align-items:center;gap:11px;padding:10px 12px;border-radius:16px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09)}
.wa-av{width:42px;height:42px;border-radius:50%;flex:none;display:grid;place-items:center;font:800 1.1rem Outfit,sans-serif;color:#052e3a;background:linear-gradient(135deg,#22d3ee,#a3e635);overflow:hidden;border:2px solid rgba(255,255,255,.35)}
.wa-av img{width:100%;height:100%;object-fit:cover;display:block}
.wa-me small{display:block;font-size:.66rem;color:#93a9c8;letter-spacing:.06em;text-transform:uppercase}
.wa-me b{display:block;font-size:1.02rem;max-width:46vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wa-chip{margin-left:auto;font:700 .6rem 'Space Grotesk',sans-serif;letter-spacing:.1em;padding:5px 9px;border-radius:999px;background:rgba(34,211,238,.14);color:#67e8f9;border:1px solid rgba(34,211,238,.35);white-space:nowrap}
.wa-sec{margin:14px 2px 7px;font:700 .68rem 'Space Grotesk',sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#7f95b8}
.wa-skins{display:flex;gap:9px;overflow-x:auto;padding:6px 8px 8px;scrollbar-width:none}
.wa-skins::-webkit-scrollbar{display:none}
.wa-sk{flex:none;width:44px;height:44px;border-radius:50%;border:2px solid rgba(255,255,255,.14);cursor:pointer;padding:0;position:relative;transition:transform .15s}
.wa-sk.on{border-color:#fff;transform:scale(1.12);box-shadow:0 0 0 3px rgba(34,211,238,.45)}
.wa-modes{display:grid;grid-template-columns:1fr 1fr;gap:11px;margin-top:6px}
@media(max-width:560px){.wa-modes{grid-template-columns:1fr}}
.wa-card{display:flex;flex-direction:column;padding:14px;border-radius:18px;background:linear-gradient(160deg,rgba(255,255,255,.07),rgba(255,255,255,.02));border:1px solid rgba(255,255,255,.1)}
.wa-card h3{margin:0 0 4px;font:800 1.02rem Outfit,sans-serif;letter-spacing:.04em;display:flex;align-items:center;gap:8px}
.wa-card p{margin:0 0 10px;font-size:.8rem;line-height:1.45;color:#9db2d1;flex:1}
.wa-card.on h3 i{color:#60a5fa}.wa-card.off h3 i{color:#fb923c}
.wa-chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
.wa-ch{border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.05);color:#cfe0f7;border-radius:999px;padding:6px 11px;font:700 .72rem Outfit,sans-serif;cursor:pointer}
.wa-ch.on{background:linear-gradient(135deg,#f97316,#ef4444);border-color:transparent;color:#fff}
.wa-btn{border:0;border-radius:14px;padding:13px 14px;font:800 .9rem Outfit,sans-serif;letter-spacing:.08em;color:#04222c;cursor:pointer;background:linear-gradient(135deg,#22d3ee,#a3e635);box-shadow:0 8px 22px rgba(34,211,238,.28);transition:transform .12s,filter .12s;width:100%}
.wa-btn:active{transform:scale(.97);filter:brightness(1.08)}
.wa-btn.blue{background:linear-gradient(135deg,#3b82f6,#8b5cf6);color:#fff;box-shadow:0 8px 22px rgba(99,102,241,.35)}
.wa-btn.ghost{background:rgba(255,255,255,.09);color:#e6f1ff;box-shadow:none}
.wa-opts{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:13px}
.wa-opt{display:flex;align-items:center;gap:8px;font-size:.78rem;color:#b6c8e4}
.wa-opt select{background:#0e1a33;color:#e6f1ff;border:1px solid rgba(255,255,255,.18);border-radius:10px;padding:6px 8px;font:600 .78rem Outfit,sans-serif}
.wa-tg{width:42px;height:24px;border-radius:99px;border:0;background:#334155;position:relative;cursor:pointer;padding:0}
.wa-tg::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .18s}
.wa-tg.on{background:#22c55e}.wa-tg.on::after{transform:translateX(18px)}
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
@media (orientation:portrait) and (max-width:700px){
.wa-lb{top:calc(54px + env(safe-area-inset-top,0px));width:min(150px,40vw);padding:6px 7px 5px}
.wa-lb li{font-size:.64rem;line-height:1.5}
.wa-lv{left:calc(108px + env(safe-area-inset-left,0px));top:calc(54px + env(safe-area-inset-top,0px));transform:none;font-size:.6rem;letter-spacing:.08em;padding:5px 10px;max-width:calc(100vw - 280px);overflow:hidden;text-overflow:ellipsis}
.wa-feed{top:calc(226px + env(safe-area-inset-top,0px));max-width:80vw}
}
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
    let sound = LS.get('snd', '1') !== '0', quality = LS.get('q', 'auto'), lvPick = parseInt(LS.get('lv', '1'), 10) || 1;
    let eng = null, g = null, destroyed = false, busy = false, curMode = '', overTimer = 0;

    root.innerHTML = `
<div class="wa">
  <div class="wa-hero"><canvas class="wa-prev"></canvas>
    <div class="wa-logo"><b>WORM ZONE</b></div></div>
  <div class="wa-in">
    <div class="wa-me"><div class="wa-av">${prof.av ? '<img alt="" src="' + esc(prof.av) + '">' : esc(prof.name.charAt(0).toUpperCase())}</div>
      <div><small>Bermain sebagai</small><b>${esc(prof.name)}</b></div><span class="wa-chip"><i class="fa-solid fa-circle-check"></i> PROFIL RYNTAX</span></div>
    <div class="wa-sec">Skin cacing</div>
    <div class="wa-skins" data-r="skins"></div>
    <div class="wa-modes">
      <div class="wa-card off"><h3><i class="fa-solid fa-robot"></i> OFFLINE</h3>
        <p>Lawan bot AI cerdas tanpa internet. Level naik otomatis 1–10, bot makin sulit.</p>
        <div class="wa-chips" data-r="lvs"></div>
        <button type="button" class="wa-btn" data-r="off"><i class="fa-solid fa-play"></i> MAIN OFFLINE</button></div>
      <div class="wa-card on"><h3><i class="fa-solid fa-globe"></i> ONLINE</h3>
        <p>Multiplayer real-time. Otomatis masuk lobby yang tersedia; bot digantikan pemain asli.</p>
        <button type="button" class="wa-btn blue" data-r="on"><i class="fa-solid fa-bolt"></i> MAIN ONLINE</button></div>
    </div>
    <div class="wa-opts">
      <label class="wa-opt">Suara <button type="button" class="wa-tg" data-r="snd" aria-label="Suara"></button></label>
      <label class="wa-opt">Grafis <select data-r="q"><option value="auto">Otomatis</option><option value="hd">HD</option><option value="save">Hemat baterai</option></select></label>
    </div>
  </div>
</div>`;
    const q = s => root.querySelector('[data-r="' + s + '"]');
    const skinsEl = q('skins'), lvsEl = q('lvs'), btnOff = q('off'), btnOn = q('on'), tgSnd = q('snd'), selQ = q('q');
    SKINS.forEach((s, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'wa-sk' + (i === skin ? ' on' : ''); b.title = s.n; b.setAttribute('aria-label', 'Skin ' + s.n);
      b.style.background = 'radial-gradient(circle at 35% 30%,' + shade(s.a, 0.5) + ',' + s.a + ' 50%,' + s.b + ')';
      b.addEventListener('click', () => { skin = i; LS.set('skin', i); skinsEl.querySelectorAll('.wa-sk').forEach((x, k) => x.classList.toggle('on', k === i)); });
      skinsEl.appendChild(b);
    });
    [['Pemula', 1], ['Normal', 3], ['Sulit', 5], ['Brutal', 8]].forEach(([n, v]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'wa-ch' + (v === lvPick ? ' on' : ''); b.textContent = n; b.dataset.v = v;
      b.addEventListener('click', () => { lvPick = v; LS.set('lv', v); lvsEl.querySelectorAll('.wa-ch').forEach(x => x.classList.toggle('on', +x.dataset.v === v)); });
      lvsEl.appendChild(b);
    });
    if (!lvsEl.querySelector('.on')) { lvPick = 1; lvsEl.firstChild.classList.add('on'); }
    tgSnd.classList.toggle('on', sound); selQ.value = quality;
    tgSnd.addEventListener('click', () => { sound = !sound; LS.set('snd', sound ? '1' : '0'); tgSnd.classList.toggle('on', sound); if (eng) eng.setSound(sound); });
    selQ.addEventListener('change', () => { quality = selQ.value; LS.set('q', quality); if (eng) eng.setQuality(quality); });

    /* ---------- pratinjau animasi di menu ---------- */
    const pv = root.querySelector('.wa-prev'), pctx = pv.getContext('2d'); let pvRaf = 0, pvLast = 0;
    function pvLoop(t) {
      if (destroyed) return; pvRaf = requestAnimationFrame(pvLoop);
      if (g || t - pvLast < 33 || !pv.isConnected) return; pvLast = t;
      const r = pv.getBoundingClientRect(), w = Math.max(120, r.width | 0), h = Math.max(80, r.height | 0), d = Math.min(window.devicePixelRatio || 1, 2);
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
      try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* */ }
    }

    /* ---------- overlay game ---------- */
    function buildGame() {
      g = document.createElement('div'); g.className = 'wa-g';
      g.innerHTML = `
<canvas class="wa-cv"></canvas><div class="wa-edge" data-r="edge"></div>
<div class="wa-top">
  <div class="wa-row"><button type="button" class="wa-x" data-r="exit" aria-label="Keluar"><i class="fa-solid fa-xmark"></i></button>
    <div class="wa-sc"><div><small>SKOR</small><b data-r="sc">0</b></div><div><small>PANJANG</small><b data-r="len">10</b></div><div><small>PERINGKAT</small><b data-r="rk">-</b></div></div></div>
  <canvas class="wa-mini" width="184" height="184"></canvas>
  <div class="wa-net" data-r="net"></div>
</div>
<div class="wa-lv" data-r="lv"></div>
<div class="wa-lb"><h4><span>TOP SKOR</span><span>SKOR·PJG</span></h4><ol data-r="lb"></ol></div>
<div class="wa-feed" data-r="feed"></div>
<div class="wa-ctl"><div class="wa-joy" data-r="joy"><div class="wa-knob" data-r="knob"></div></div>
  <button type="button" class="wa-boost" data-r="boost"><i class="fa-solid fa-bolt"></i><span>BOOST</span></button></div>
<div class="wa-over" data-r="over" hidden><div class="wa-pop"><h2 data-r="ovT">Kamu kalah!</h2><p data-r="ovP"></p>
  <div class="wa-stats"><div><small>SKOR</small><b data-r="o1">0</b></div><div><small>PANJANG</small><b data-r="o2">0</b></div><div><small>KILL</small><b data-r="o3">0</b></div></div>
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
    function makeUi(E) {
      return {
        hud(h) {
          E.sc.textContent = h.score; E.len.textContent = h.len; E.rk.textContent = h.alive ? '#' + h.rank + '/' + h.total : '—';
          E.boost.classList.toggle('low', !h.boost);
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
        feed(list) { const h = list.map(f => '<div>' + f.h + '</div>').join(''); if (E.feed._h !== h) { E.feed._h = h; E.feed.innerHTML = h; } },
        edge(v) { E.edge.style.opacity = v.toFixed(2); },
        level(n, name) { E.lv.textContent = 'LEVEL ' + n + ' • ' + name.toUpperCase(); },
        net(i) {
          E.net.className = 'wa-net ' + (i.ok ? 'ok' : 'bad');
          E.net.innerHTML = '<i class="fa-solid fa-circle"></i>' + (i.ok ? 'ONLINE' : 'MENYAMBUNG ULANG…') + ' • LOBBY ' + esc(String(i.lobby).toUpperCase()) + ' • ' + i.humans + ' pemain • ' + i.bots + ' bot';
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
            E.o1.textContent = Math.floor(st.best); E.o2.textContent = Math.floor(me.mass); E.o3.textContent = st.kills; E.over.hidden = false;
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
        E.knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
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
      return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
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
      leaveFull(); busy = false; curMode = '';
    }
    async function play(mode) {
      if (busy || destroyed) return; busy = true; curMode = mode; goFull();
      const E = buildGame(), ui = makeUi(E);
      eng = Engine({ cv: g.querySelector('.wa-cv'), mini: g.querySelector('.wa-mini'), ui: ui, profile: prof, skin: skin, quality: quality, sound: sound });
      eng.setQuality(quality); const me = eng;
      if (window.__WA_DEBUG) window.__WA_ENG = eng;
      unbind = bindControls(E, eng);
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
      E.exit.addEventListener('click', () => { E.cf.hidden = false; E.cfP.textContent = curMode === 'on' ? 'Kamu akan keluar dari lobby. Bot akan menggantikan posisimu.' : 'Permainan yang sedang berjalan akan dihentikan.'; });
      E.cfNo.addEventListener('click', () => { E.cf.hidden = true; });
      E.cfYes.addEventListener('click', () => { closeGame(); });
      E.ovMenu.addEventListener('click', () => { closeGame(); });
      E.again.addEventListener('click', () => { E.over.hidden = true; if (eng) eng.respawn(); });
      E.pGo.addEventListener('click', () => { E.pause.hidden = true; if (eng) eng.pause(false); });
      E.pMenu.addEventListener('click', () => { closeGame(); });
      E.ldCancel.addEventListener('click', () => { closeGame(); });
      E.ldRetry.addEventListener('click', async () => { await closeGame(); play('on'); });
      E.ldOff.addEventListener('click', async () => { await closeGame(); play('off'); });

      if (mode === 'off') { E.load.hidden = true; eng.startOffline(lvPick); }
      else {
        E.lv.textContent = ''; showLoad('Mencari lawan…', 'Menghubungkan ke server…', { cancel: true });
        try { await eng.startOnline(); if (g && eng === me) E.load.hidden = true; }
        catch (err) {
          if (!g || eng !== me) return;
          const msg = String(err && err.message || err || 'Gagal terhubung');
          showLoad('Tidak bisa online', msg + ' Pastikan internet aktif dan Realtime Supabase diaktifkan.', { retry: true, off: true, cancel: true, spin: false });
        }
      }
    }
    btnOff.addEventListener('click', () => play('off'));
    btnOn.addEventListener('click', () => play('on'));

    /* bersihkan saat root dilepas dari halaman */
    const mo = new MutationObserver(() => { if (!root.isConnected && !destroyed) { destroyed = true; cancelAnimationFrame(pvRaf); closeGame(); mo.disconnect(); } });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  registerGame({
    id: 'ryntax-worm-arena',
    name: 'WORM ZONE',
    desc: 'Game cacing ala Worms Zone: makan, tumbuh, potong jalur lawan. Offline lawan bot AI (level bertahap) atau Online multiplayer real-time dengan auto-matchmaking.',
    mode: 'Multiplayer',
    badge: 'ONLINE',
    icon: 'fa-dragon',
    bg: 'linear-gradient(135deg,#0e7490,#4d7c0f 60%,#0f172a)',
    mount
  });
})();
