/* =====================================================================
   GAME BARU — tambahkan game di file ini saja.
   Cukup salin contoh di bawah, hapus tanda komentar, lalu ubah isinya.
   Game otomatis muncul di halaman Game (Semua Game, Single Player /
   Multiplayer), pencarian, dan favorit. Jangan ubah js/app.js atau
   js/fitur.js.

   Field:
     id        : unik, huruf kecil tanpa spasi (contoh 'tebak-angka')
     name      : nama yang tampil
     desc      : keterangan singkat
     mode      : 'Single Player' (default) atau 'Multiplayer'
     badge     : (opsional) teks lencana kartu
     icon      : (opsional) ikon Font Awesome, contoh 'fa-ghost'
     bg        : (opsional) latar kartu, contoh 'linear-gradient(135deg,#f59e0b,#ef4444)'
     mount(root): isi elemen root dengan tampilan & logika game
   ===================================================================== */

/* --- CONTOH (hapus komentar untuk mencoba) ---
registerGame({
  id: 'tebak-angka',
  name: 'Tebak Angka',
  desc: 'Tebak angka 1-100 dengan petunjuk lebih besar / lebih kecil.',
  mode: 'Single Player',
  icon: 'fa-hashtag',
  bg: 'linear-gradient(135deg,#0ea5e9,#6366f1)',
  mount(root) {
    const target = 1 + Math.floor(Math.random() * 100);
    root.innerHTML = `
      <p class="muted text-sm mb-2">Aku memikirkan angka 1-100.</p>
      <input id="tg-in" class="field" type="number" min="1" max="100">
      <button id="tg-go" type="button" class="btn mt-3">Tebak</button>
      <p id="tg-msg" class="mt-3"></p>`;
    Util.$('#tg-go', root).addEventListener('click', () => {
      const v = +Util.$('#tg-in', root).value;
      Util.$('#tg-msg', root).textContent = v === target ? 'Benar!' : (v < target ? 'Terlalu kecil' : 'Terlalu besar');
    });
  }
});
*/

/* =====================================================================
   GAME: BILIAR 3D (8-Ball)
   - Model 3D (Three.js, dimuat otomatis dari CDN)
   - Lawan Bot: Mudah / Sedang / Sulit / Pro
   - Mabar online 2 HP dengan kode room (PeerJS / WebRTC, tanpa server sendiri)
   - 2 pemain bergantian di 1 HP
   ===================================================================== */
(function () {
  'use strict';
  if (typeof registerGame !== 'function') return;

  /* ---------------- Loader library (CDN) ---------------- */
  const THREE_URLS = [
    'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js',
    'https://unpkg.com/three@0.160.0/build/three.module.js'
  ];
  const PEER_URLS = [
    'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js',
    'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'
  ];
  let threeP = null, peerP = null;
  function loadThree() {
    if (window.THREE && window.THREE.WebGLRenderer) return Promise.resolve(window.THREE);
    if (!threeP) threeP = (async () => {
      let err;
      for (const u of THREE_URLS) { try { return await import(u); } catch (e) { err = e; } }
      threeP = null; throw err || new Error('three gagal dimuat');
    })();
    return threeP;
  }
  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = () => res();
      s.onerror = () => { s.remove(); rej(new Error('Gagal memuat ' + src)); };
      document.head.appendChild(s);
    });
  }
  function loadPeer() {
    if (window.Peer) return Promise.resolve(window.Peer);
    if (!peerP) peerP = (async () => {
      for (const u of PEER_URLS) { try { await loadScript(u); if (window.Peer) return window.Peer; } catch (e) { /* coba berikutnya */ } }
      peerP = null; throw new Error('PeerJS gagal dimuat');
    })();
    return peerP;
  }

  /* ---------------- Ukuran meja & fisika ---------------- */
  const TL = 2.24, TW = 1.12, R = 0.02855, HX = TL / 2, HY = TW / 2;
  const CM = 0.085, SM = 0.058, CUSH = 0.05;
  const POCKETS = [
    { x: -HX - 0.012, y: -HY - 0.012, r: 0.062, vr: 0.066, c: 1 },
    { x: 0,            y: -HY - 0.026, r: 0.05,  vr: 0.058, c: 0 },
    { x:  HX + 0.012, y: -HY - 0.012, r: 0.062, vr: 0.066, c: 1 },
    { x: -HX - 0.012, y:  HY + 0.012, r: 0.062, vr: 0.066, c: 1 },
    { x: 0,            y:  HY + 0.026, r: 0.05,  vr: 0.058, c: 0 },
    { x:  HX + 0.012, y:  HY + 0.012, r: 0.062, vr: 0.066, c: 1 }
  ];
  const SEGS = [], JAWS = [];
  function addSeg(ax, ay, bx, by, nx, ny, ea, eb) {
    const len = Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay));
    SEGS.push({ ax, ay, bx, by, nx, ny, ux: (bx - ax) / len, uy: (by - ay) / len, len, ea, eb });
    JAWS.push({ x: ax, y: ay }, { x: bx, y: by });
  }
  addSeg(-HX + CM, -HY, -SM, -HY, 0, 1, 0.035, 0);
  addSeg(SM, -HY, HX - CM, -HY, 0, 1, 0, 0.035);
  addSeg(-HX + CM, HY, -SM, HY, 0, -1, 0.035, 0);
  addSeg(SM, HY, HX - CM, HY, 0, -1, 0, 0.035);
  addSeg(-HX, -HY + CM, -HX, HY - CM, 1, 0, 0.035, 0.035);
  addSeg(HX, -HY + CM, HX, HY - CM, -1, 0, 0.035, 0.035);

  const FA = 0.17, FK = 0.16, E_BALL = 0.94, E_RAIL = 0.76, STOP_V = 0.008, STEP = 1 / 360;
  const MIN_SPEED = 0.25, SPEED_RANGE = 5.4;
  const HEAD_X = -TL / 4, FOOT_X = TL / 4;

  const newEv = () => ({ firstHit: null, potted: [], pocketEv: [], sBall: 0, sRail: 0 });
  const groupOf = n => n === 0 ? 'cue' : n === 8 ? 'eight' : n < 8 ? 'solid' : 'stripe';

  function potBall(o, k, ev) {
    o.on = false;
    if (ev) { ev.potted.push(o.n); ev.pocketEv.push({ n: o.n, k, x: o.x, y: o.y }); }
    o.vx = 0; o.vy = 0;
  }

  function stepPhysics(S, dt, ev) {
    const B = S.balls;
    for (let i = 0; i < 16; i++) {
      const o = B[i]; if (!o.on) continue;
      const vx = o.vx, vy = o.vy; if (vx === 0 && vy === 0) continue;
      const sp = Math.sqrt(vx * vx + vy * vy);
      const ns = sp - (FA + FK * sp) * dt;
      if (ns < STOP_V) { o.vx = 0; o.vy = 0; continue; }
      const f = ns / sp; o.vx = vx * f; o.vy = vy * f;
      o.x += o.vx * dt; o.y += o.vy * dt;
    }
    const D2 = 4 * R * R;
    for (let i = 0; i < 15; i++) {
      const a = B[i]; if (!a.on) continue;
      for (let j = i + 1; j < 16; j++) {
        const c = B[j]; if (!c.on) continue;
        const dx = c.x - a.x, dy = c.y - a.y, d2 = dx * dx + dy * dy;
        if (d2 >= D2) continue;
        let d = Math.sqrt(d2), nx, ny;
        if (d < 1e-9) { nx = 1; ny = 0; d = 0; } else { nx = dx / d; ny = dy / d; }
        const ov = (2 * R - d) * 0.5;
        a.x -= nx * ov; a.y -= ny * ov; c.x += nx * ov; c.y += ny * ov;
        const rv = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
        if (rv > 0) {
          const imp = rv * (1 + E_BALL) * 0.5;
          a.vx -= imp * nx; a.vy -= imp * ny; c.vx += imp * nx; c.vy += imp * ny;
          if (i === 0) {
            if (ev && ev.firstHit === null) ev.firstHit = j;
            if (S.spin && !S.spinUsed) {
              S.spinUsed = true;
              const k = S.spin * 0.62 * rv;
              a.vx += S.spinDx * k; a.vy += S.spinDy * k;
            }
          }
          if (ev && rv > ev.sBall) ev.sBall = rv;
        }
      }
    }
    for (let i = 0; i < 16; i++) {
      const o = B[i]; if (!o.on) continue;
      for (let s = 0; s < 6; s++) {
        const g = SEGS[s];
        const rx = o.x - g.ax, ry = o.y - g.ay;
        const t = rx * g.ux + ry * g.uy;
        if (t < 0 || t > g.len) continue;
        const d = rx * g.nx + ry * g.ny;
        if (d < R && d > -2 * R) {
          o.x += g.nx * (R - d); o.y += g.ny * (R - d);
          const vn = o.vx * g.nx + o.vy * g.ny;
          if (vn < 0) {
            o.vx -= (1 + E_RAIL) * vn * g.nx; o.vy -= (1 + E_RAIL) * vn * g.ny;
            const vt = o.vx * g.ux + o.vy * g.uy;
            o.vx -= vt * 0.05 * g.ux; o.vy -= vt * 0.05 * g.uy;
            if (ev && -vn > ev.sRail) ev.sRail = -vn;
          }
        }
      }
      for (let q = 0; q < JAWS.length; q++) {
        const p = JAWS[q];
        const dx = o.x - p.x, dy = o.y - p.y, d2 = dx * dx + dy * dy;
        if (d2 < R * R && d2 > 1e-12) {
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
          o.x = p.x + nx * R; o.y = p.y + ny * R;
          const vn = o.vx * nx + o.vy * ny;
          if (vn < 0) {
            o.vx -= (1 + E_RAIL * 0.85) * vn * nx; o.vy -= (1 + E_RAIL * 0.85) * vn * ny;
            if (ev && -vn > ev.sRail) ev.sRail = -vn;
          }
        }
      }
      for (let k = 0; k < 6; k++) {
        const p = POCKETS[k], dx = o.x - p.x, dy = o.y - p.y;
        if (dx * dx + dy * dy < p.r * p.r) { potBall(o, k, ev); break; }
      }
      if (o.on && (o.x > HX + R * 0.75 || o.x < -HX - R * 0.75 || o.y > HY + R * 0.75 || o.y < -HY - R * 0.75)) {
        let bk = 0, bd = 1e9;
        for (let k = 0; k < 6; k++) {
          const p = POCKETS[k], dd = (o.x - p.x) * (o.x - p.x) + (o.y - p.y) * (o.y - p.y);
          if (dd < bd) { bd = dd; bk = k; }
        }
        if (bd < 0.17 * 0.17) potBall(o, bk, ev);
        else {
          if (o.x > HX - R) { o.x = HX - R; o.vx = -Math.abs(o.vx) * E_RAIL; }
          if (o.x < -HX + R) { o.x = -HX + R; o.vx = Math.abs(o.vx) * E_RAIL; }
          if (o.y > HY - R) { o.y = HY - R; o.vy = -Math.abs(o.vy) * E_RAIL; }
          if (o.y < -HY + R) { o.y = -HY + R; o.vy = Math.abs(o.vy) * E_RAIL; }
        }
      }
    }
  }
  function anyMoving(S) {
    for (let i = 0; i < 16; i++) { const o = S.balls[i]; if (o.on && (o.vx !== 0 || o.vy !== 0)) return true; }
    return false;
  }
  function makeShot(a, p, sp, cx, cy) {
    const v = MIN_SPEED + Math.max(0, Math.min(1, p)) * SPEED_RANGE;
    return { a, p, sp: sp || 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, cx, cy };
  }
  function applyShot(S, shot) {
    const c = S.balls[0];
    if (shot.cx != null) { c.x = shot.cx; c.y = shot.cy; }
    c.on = true; c.vx = shot.vx; c.vy = shot.vy;
    const sp = Math.sqrt(shot.vx * shot.vx + shot.vy * shot.vy) || 1;
    S.spin = shot.sp || 0; S.spinDx = shot.vx / sp; S.spinDy = shot.vy / sp; S.spinUsed = false;
  }
  /* Bola yang tidak boleh dipukul pemain yang sedang giliran (kelompok lawan; bola 8 sebelum kelompoknya habis) */
  function banFor(S) {
    const g = S.groups && S.groups[S.turn];
    if (!g) return [];
    const target = remaining(S, g) > 0 ? g : 'eight';
    const out = [];
    for (let n = 1; n < 16; n++) { if (S.balls[n].on && groupOf(n) !== target) out.push(n); }
    return out;
  }
  /* Bola putih berhenti menumpuk bola yang tadi ditembus: geser keluar */
  function fixCueOverlap(S) {
    const c = S.balls[0]; if (!c.on) return;
    for (let k = 0; k < 6; k++) {
      let moved = false;
      for (let j = 1; j < 16; j++) {
        const b = S.balls[j]; if (!b.on) continue;
        const dx = c.x - b.x, dy = c.y - b.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d < 2 * R - 1e-6) {
          const nx = d > 1e-9 ? dx / d : 1, ny = d > 1e-9 ? dy / d : 0, push = 2 * R - d + 0.01;
          c.x += nx * push; c.y += ny * push; moved = true;
        }
      }
      if (!moved) break;
    }
    c.x = Math.max(-HX + R, Math.min(HX - R, c.x)); c.y = Math.max(-HY + R, Math.min(HY - R, c.y));
  }
  function cloneState(S) {
    return { balls: S.balls.map(o => ({ n: o.n, x: o.x, y: o.y, vx: 0, vy: 0, on: o.on })), spin: 0, spinUsed: true, groups: S.groups.slice() };
  }
  function runSim(S, shot) {
    const ev = newEv(); applyShot(S, shot);
    let t = 0;
    while (t < 30 && anyMoving(S)) { stepPhysics(S, STEP, ev); t += STEP; }
    return ev;
  }

  /* ---------------- Aturan 8-ball ---------------- */
  function newGameState(breaker) {
    const balls = [];
    for (let n = 0; n < 16; n++) balls.push({ n, x: 0, y: 0, vx: 0, vy: 0, on: true });
    balls[0].x = HEAD_X; balls[0].y = 0;
    const order = [1, 9, 2, 10, 8, 3, 11, 7, 14, 4, 5, 13, 15, 6, 12];
    const g = R + 0.0002; let idx = 0;
    for (let row = 0; row < 5; row++) for (let j = 0; j <= row; j++) {
      const b = balls[order[idx++]];
      b.x = FOOT_X + row * Math.sqrt(3) * g; b.y = (j - row / 2) * 2 * g;
    }
    return { balls, turn: breaker, breaker, groups: [null, null], isBreak: true, ballInHand: true, kitchen: true,
      winner: null, winWhy: '', note: null, spin: 0, spinUsed: true, aimAngle: 0, shotTarget: 'open' };
  }
  const remaining = (S, g) => S.balls.filter(o => o.on && groupOf(o.n) === g).length;
  function targetFor(S, p) { const g = S.groups[p]; if (!g) return 'open'; return remaining(S, g) > 0 ? g : 'eight'; }
  function legalFor(target, n) {
    if (n === 0) return false;
    if (target === 'open') return n !== 8;
    if (target === 'eight') return n === 8;
    return groupOf(n) === target;
  }
  function spotFree(S, x, y, skip) {
    for (const o of S.balls) if (o.on && o.n !== skip && (o.x - x) * (o.x - x) + (o.y - y) * (o.y - y) < 4 * R * R + 1e-6) return false;
    return true;
  }
  function placeFree(S, n, x, y, dir) {
    const b = S.balls[n];
    for (let i = 0; i < 60; i++) {
      const px = x + dir * i * (R * 0.5);
      if (Math.abs(px) < HX - R && spotFree(S, px, y, n)) { b.x = px; b.y = y; b.on = true; b.vx = b.vy = 0; return; }
    }
    b.x = x; b.y = y; b.on = true;
  }
  function resolveShot(S, ev) {
    const p = S.turn, o = 1 - p, wasBreak = S.isBreak, target = S.shotTarget;
    const potted = ev.potted, scratch = potted.includes(0), eightIn = potted.includes(8);
    let foul = false, reason = '';
    if (scratch) { foul = true; reason = 'scratch'; }
    else if (ev.firstHit == null) { foul = true; reason = 'nohit'; }
    else {
      const fg = groupOf(ev.firstHit);
      if (target === 'open') { if (fg === 'eight' && !wasBreak) { foul = true; reason = 'eightfirst'; } }
      else if (fg !== target) { foul = true; reason = 'wrong'; }
    }
    S.isBreak = false; S.kitchen = false; S.note = null;
    if (eightIn) {
      if (wasBreak) { placeFree(S, 8, FOOT_X, 0, 1); S.note = { t: 'eightspot' }; }
      else {
        const pe = ev.pocketEv.find(e => e.n === 8), wrongPocket = target === 'eight' && !foul && S.callPocket != null && pe && pe.k !== S.callPocket;
        const win = target === 'eight' && !foul && !wrongPocket;
        S.winner = win ? p : o;
        S.winWhy = win ? 'eight' : (wrongPocket ? 'wrongpocket' : (target === 'eight' ? 'foul8' : 'early8'));
        S.ballInHand = false;
        return;
      }
    }
    const nonCue = potted.filter(n => n !== 0 && n !== 8);
    if (target === 'open' && !wasBreak && !foul && nonCue.length) {
      const g = groupOf(nonCue[0]);
      S.groups[p] = g; S.groups[o] = g === 'solid' ? 'stripe' : 'solid';
      S.note = { t: 'group', p, g };
    }
    let cont = false;
    if (!foul) {
      if (wasBreak || S.groups[p] == null) cont = nonCue.length > 0;
      else cont = nonCue.some(n => groupOf(n) === S.groups[p]);
    }
    if (scratch) placeFree(S, 0, HEAD_X, 0, -1);
    if (foul) { S.turn = o; S.ballInHand = true; S.note = { t: 'foul', p, r: reason }; }
    else if (cont) { S.ballInHand = false; if (!S.note) S.note = { t: 'cont', p }; }
    else { S.turn = o; S.ballInHand = false; }
  }
  function validCuePos(S, x, y, kitchen) {
    if (Math.abs(x) > HX - R || Math.abs(y) > HY - R) return false;
    if (kitchen && x > HEAD_X) return false;
    for (let i = 1; i < 16; i++) {
      const o = S.balls[i];
      if (o.on && (o.x - x) * (o.x - x) + (o.y - y) * (o.y - y) < (2 * R + 0.001) * (2 * R + 0.001)) return false;
    }
    return true;
  }
  function ser(S) {
    return { b: S.balls.map(o => [o.x, o.y, o.on ? 1 : 0]), turn: S.turn, breaker: S.breaker, groups: S.groups.slice(),
      isBreak: S.isBreak, ballInHand: S.ballInHand, kitchen: S.kitchen, winner: S.winner, winWhy: S.winWhy, note: S.note, aimAngle: S.aimAngle || 0 };
  }
  function deser(s) {
    return { balls: s.b.map((v, n) => ({ n, x: v[0], y: v[1], vx: 0, vy: 0, on: !!v[2] })), turn: s.turn, breaker: s.breaker,
      groups: s.groups.slice(), isBreak: s.isBreak, ballInHand: s.ballInHand, kitchen: s.kitchen, winner: s.winner,
      winWhy: s.winWhy, note: s.note, spin: 0, spinUsed: true, aimAngle: s.aimAngle || 0, shotTarget: 'open' };
  }

  /* ---------------- Bot ---------------- */
  const LEVELS = {
    mudah:  { label: 'Mudah',  sigma: 0.03,   pSig: 0.22, sims: 0,  variants: [[1, 0]], pick: 4, place: 'spot' },
    sedang: { label: 'Sedang', sigma: 0.011,  pSig: 0.1,  sims: 0,  variants: [[1, 0]], pick: 1, place: 'grid' },
    sulit:  { label: 'Sulit',  sigma: 0.0045, pSig: 0.05, sims: 6,  variants: [[1, 0], [1.25, 0]], pick: 1, place: 'line', kick: true },
    pro:    { label: 'Pro',    sigma: 0.0013, pSig: 0.02, sims: 10, variants: [[1, 0], [0.85, 0], [1.25, 0], [1, -0.6], [1, 0.5]], pick: 1, place: 'line', kick: true, positional: true }
  };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function distFor(v) { return v / FK - (FA / (FK * FK)) * Math.log((FA + FK * v) / FA); }
  function speedFor(d) { let lo = 0, hi = 9; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (distFor(m) < d) lo = m; else hi = m; } return hi; }
  const powerForSpeed = v => clamp((v - MIN_SPEED) / SPEED_RANGE, 0.04, 1);
  function pathClear(S, ax, ay, bx, by, ex1, ex2, rad) {
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    for (const o of S.balls) {
      if (!o.on || o.n === ex1 || o.n === ex2) continue;
      let t = L2 ? ((o.x - ax) * dx + (o.y - ay) * dy) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = ax + dx * t - o.x, py = ay + dy * t - o.y;
      if (px * px + py * py < rad * rad) return false;
    }
    return true;
  }
  function jawClear(ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    for (const p of JAWS) {
      let t = L2 ? ((p.x - ax) * dx + (p.y - ay) * dy) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = ax + dx * t - p.x, py = ay + dy * t - p.y;
      if (px * px + py * py < R * R * 1.05) return false;
    }
    return true;
  }
  function pocketAim(k) {
    const p = POCKETS[k];
    if (p.c) return { x: Math.sign(p.x) * (HX - 0.004), y: Math.sign(p.y) * (HY - 0.004) };
    return { x: 0, y: Math.sign(p.y) * (HY + 0.004) };
  }
  function genCands(S, cx, cy, target) {
    const out = [];
    for (const b of S.balls) {
      if (!b.on || !legalFor(target, b.n)) continue;
      for (let k = 0; k < 6; k++) {
        const P = pocketAim(k), pk = POCKETS[k];
        let ux = P.x - b.x, uy = P.y - b.y; const d2 = Math.hypot(ux, uy);
        if (d2 < 1e-4) continue; ux /= d2; uy /= d2;
        if (pk.c) { if (ux * Math.sign(pk.x) * Math.SQRT1_2 + uy * Math.sign(pk.y) * Math.SQRT1_2 < 0.5) continue; }
        else if (Math.abs(uy) < 0.55 || Math.sign(uy) !== Math.sign(pk.y)) continue;
        const gx = b.x - ux * 2 * R, gy = b.y - uy * 2 * R;
        if (Math.abs(gx) > HX - R + 0.002 || Math.abs(gy) > HY - R + 0.002) continue;
        let wx = gx - cx, wy = gy - cy; const d1 = Math.hypot(wx, wy);
        if (d1 < 1e-4) continue; wx /= d1; wy /= d1;
        const cos = wx * ux + wy * uy; if (cos < 0.2) continue;
        if (!pathClear(S, cx, cy, gx, gy, 0, b.n, 2 * R - 1e-4)) continue;
        if (!pathClear(S, b.x, b.y, P.x, P.y, 0, b.n, 2 * R - 1e-4)) continue;
        if (!jawClear(b.x, b.y, P.x, P.y)) continue;
        const vObj = speedFor(d2 + 0.22), vC = vObj / (cos * (1 + E_BALL) / 2), v0 = speedFor(d1 + distFor(vC));
        const score = cos * cos / (0.35 + 0.5 * d1 + d2) * (pk.c ? 1 : 0.8);
        out.push({ b: b.n, k, a: Math.atan2(wy, wx), p: powerForSpeed(v0 * 1.05), score });
      }
    }
    out.sort((a, b) => b.score - a.score);
    return out;
  }
  function fallbackShot(S, cx, cy, target, lvl) {
    let best = null;
    for (const b of S.balls) {
      if (!b.on || !legalFor(target, b.n)) continue;
      if (!pathClear(S, cx, cy, b.x, b.y, 0, b.n, 2 * R - 1e-4)) continue;
      const d = Math.hypot(b.x - cx, b.y - cy);
      if (!best || d < best.d) best = { a: Math.atan2(b.y - cy, b.x - cx), p: powerForSpeed(speedFor(d + 0.7)), d };
    }
    if (best) return best;
    if (lvl.kick) {
      const lx = HX - R, ly = HY - R;
      for (const b of S.balls) {
        if (!b.on || !legalFor(target, b.n)) continue;
        const mirrors = [[2 * lx - b.x, b.y], [-2 * lx - b.x, b.y], [b.x, 2 * ly - b.y], [b.x, -2 * ly - b.y]];
        for (const [mx, my] of mirrors) {
          const dx = mx - cx, dy = my - cy; let t = 1;
          if (Math.abs(mx) > lx) t = (Math.sign(mx) * lx - cx) / dx; else t = (Math.sign(my) * ly - cy) / dy;
          if (!(t > 0 && t < 1)) continue;
          const hx = cx + dx * t, hy = cy + dy * t;
          if (!pathClear(S, cx, cy, hx, hy, 0, -1, 2 * R - 1e-4) || !pathClear(S, hx, hy, b.x, b.y, 0, b.n, 2 * R - 1e-4)) continue;
          const d = Math.hypot(dx, dy);
          if (!best || d < best.d) best = { a: Math.atan2(dy, dx), p: powerForSpeed(speedFor(d + 0.6)), d };
        }
      }
      if (best) return best;
    }
    let nb = null, nd = 1e9;
    for (const b of S.balls) if (b.on && legalFor(target, b.n)) { const d = Math.hypot(b.x - cx, b.y - cy); if (d < nd) { nd = d; nb = b; } }
    if (nb) return { a: Math.atan2(nb.y - cy, nb.x - cx), p: 0.45 };
    return { a: Math.random() * Math.PI * 2, p: 0.4 };
  }
  function chooseCuePos(S, target, lvl) {
    const kitchen = S.kitchen;
    const ok = (x, y) => validCuePos(S, x, y, kitchen);
    if (lvl.place === 'spot') {
      if (ok(HEAD_X, 0)) return { x: HEAD_X, y: 0 };
      for (let i = 0; i < 200; i++) {
        const x = kitchen ? -HX + R + Math.random() * (HEAD_X + HX - R) : (Math.random() * 2 - 1) * (HX - R);
        const y = (Math.random() * 2 - 1) * (HY - R);
        if (ok(x, y)) return { x, y };
      }
    }
    let best = null, bs = -1;
    const test = (x, y) => {
      if (!ok(x, y)) return;
      const c = genCands(S, x, y, target);
      const s = c.length ? c[0].score + Math.min(c.length, 5) * 0.01 : 0;
      if (s > bs) { bs = s; best = { x, y }; }
    };
    const x0 = -HX + R + 0.01, x1 = kitchen ? HEAD_X : HX - R - 0.01;
    for (let i = 0; i < 12; i++) for (let j = 0; j < 6; j++)
      test(x0 + (i + 0.5) / 12 * (x1 - x0), -HY + R + 0.01 + (j + 0.5) / 6 * (TW - 2 * R - 0.02));
    if (lvl.place === 'line') {
      for (const b of S.balls) {
        if (!b.on || !legalFor(target, b.n)) continue;
        for (let k = 0; k < 6; k++) {
          const P = pocketAim(k); let ux = P.x - b.x, uy = P.y - b.y; const d = Math.hypot(ux, uy); ux /= d; uy /= d;
          const gx = b.x - ux * 2 * R, gy = b.y - uy * 2 * R;
          for (const dd of [0.12, 0.22, 0.35, 0.5]) test(gx - ux * dd, gy - uy * dd);
        }
      }
    }
    if (best) return best;
    for (let i = 0; i < 300; i++) {
      const x = kitchen ? -HX + R + Math.random() * (HEAD_X + HX - R) : (Math.random() * 2 - 1) * (HX - R);
      const y = (Math.random() * 2 - 1) * (HY - R);
      if (ok(x, y)) return { x, y };
    }
    return { x: HEAD_X, y: 0 };
  }
  function evalShot(S, target, cx, cy, a, p, sp, positional) {
    const C = cloneState(S);
    const ev = runSim(C, makeShot(a, p, sp, cx, cy));
    const scratch = ev.potted.includes(0), eight = ev.potted.includes(8), fh = ev.firstHit;
    const legalFirst = fh != null && (target === 'open' ? fh !== 8 : legalFor(target, fh));
    if (eight) return target === 'eight' && !scratch && legalFirst ? 100 : -100;
    if (scratch) return -5;
    if (!legalFirst) return -4;
    const mine = ev.potted.filter(n => n !== 0 && n !== 8 && (target === 'open' || groupOf(n) === target));
    if (!mine.length) return -1;
    let v = 10 + mine.length;
    if (positional) {
      let nt = target === 'open' ? groupOf(mine[0]) : target;
      if (nt !== 'eight' && remaining(C, nt) === 0) nt = 'eight';
      const nc = genCands(C, C.balls[0].x, C.balls[0].y, nt);
      v += nc.length ? Math.min(4, nc[0].score * 6) + Math.min(nc.length, 4) * 0.15 : -2;
    }
    return v;
  }
  const tick = () => new Promise(r => setTimeout(r, 0));
  async function botPlan(S, lvlKey, isStale) {
    const lvl = LEVELS[lvlKey] || LEVELS.sedang;
    const target = targetFor(S, S.turn);
    let cx = S.balls[0].x, cy = S.balls[0].y;
    if (S.isBreak) {
      cx = HEAD_X; cy = (Math.random() - 0.5) * 0.3;
      const ap = S.balls[1];
      const a = Math.atan2(ap.y - cy, ap.x - cx) + gauss() * lvl.sigma * 0.5;
      return { a, p: 0.88 + Math.random() * 0.12, sp: 0, cx, cy };
    }
    if (S.ballInHand) { const pos = chooseCuePos(S, target, lvl); cx = pos.x; cy = pos.y; }
    const cands = genCands(S, cx, cy, target);
    let choice = null;
    if (lvl.sims && cands.length) {
      let bestV = -1e9;
      const top = cands.slice(0, lvl.sims);
      for (const c of top) {
        for (const [pm, sp] of lvl.variants) {
          const p = clamp(c.p * pm, 0.04, 1);
          const v = evalShot(S, target, cx, cy, c.a, p, sp, lvl.positional);
          if (v > bestV) { bestV = v; choice = { a: c.a, p, sp }; }
          await tick(); if (isStale()) return null;
        }
      }
      if (bestV < 0) {
        const fb = fallbackShot(S, cx, cy, target, lvl);
        const fv = evalShot(S, target, cx, cy, fb.a, fb.p, 0, false);
        if (fv > bestV) choice = fb;
      }
    } else if (cands.length) {
      choice = cands[lvl.pick > 1 ? Math.floor(Math.random() * Math.min(lvl.pick, cands.length)) : 0];
    }
    if (!choice) choice = fallbackShot(S, cx, cy, target, lvl);
    return { a: choice.a + gauss() * lvl.sigma, p: clamp(choice.p * (1 + gauss() * lvl.pSig), 0.04, 1), sp: choice.sp || 0, cx, cy };
  }

  /* ---------------- Tampilan (CSS & HTML) ---------------- */
  const CSS = `
.bl3d{--pan:#0f172a;--pan2:#111c33;--ln:rgba(255,255,255,.09);--tx:#e6edf7;--mu:#93a3b8;--ac:#10b981;--ac2:#f59e0b;color:var(--tx);user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
.bl3d *{box-sizing:border-box}
.bl3d button{font:inherit;cursor:pointer;border:0;color:inherit;background:none}
.bl3d [hidden]{display:none!important}
.bl3d-menu{background:radial-gradient(120% 90% at 50% 0%,#14532d 0%,#0b1220 70%);border:1px solid var(--ln);border-radius:18px;padding:18px 16px;display:flex;flex-direction:column;gap:10px}
.bl3d-title{display:flex;align-items:center;gap:10px;font-weight:800;font-size:1.35rem}
.bl3d-8{width:34px;height:34px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#555,#000 60%);display:grid;place-items:center;box-shadow:0 3px 10px rgba(0,0,0,.5)}
.bl3d-8 b{width:16px;height:16px;border-radius:50%;background:#fff;color:#000;font-size:11px;display:grid;place-items:center}
.bl3d-sec{font-size:.75rem;letter-spacing:.08em;text-transform:uppercase;color:var(--mu);margin-top:6px}
.bl3d-lv{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.bl3d-lv button{padding:10px 4px;border-radius:12px;background:rgba(255,255,255,.06);border:1px solid var(--ln);font-weight:700;font-size:.85rem;transition:transform .12s,background .2s}
.bl3d-lv button:active{transform:scale(.96)}
.bl3d-lv button[data-lv="mudah"]{color:#86efac}.bl3d-lv button[data-lv="sedang"]{color:#7dd3fc}.bl3d-lv button[data-lv="sulit"]{color:#fdba74}.bl3d-lv button[data-lv="pro"]{color:#f87171}
.bl3d-btn{padding:11px 14px;border-radius:12px;background:var(--ac);color:#03251a!important;font-weight:800;transition:transform .12s,filter .2s}
.bl3d-btn:active{transform:scale(.97)}.bl3d-btn.alt{background:rgba(255,255,255,.08);color:var(--tx)!important;border:1px solid var(--ln)}
.bl3d-join{display:flex;gap:8px}
.bl3d-join input{flex:1;min-width:0;padding:11px 12px;border-radius:12px;border:1px solid var(--ln);background:rgba(0,0,0,.35);color:var(--tx);font-weight:800;letter-spacing:.25em;text-transform:uppercase;font-size:1rem;outline:none}
.bl3d-lobby{text-align:center;padding:12px;border-radius:14px;background:rgba(0,0,0,.3);border:1px dashed rgba(255,255,255,.2)}
.bl3d-code{font-size:2rem;font-weight:900;letter-spacing:.3em;color:var(--ac2);margin:6px 0}
.bl3d-note{font-size:.82rem;color:var(--mu);min-height:1.1em;margin:0}
.bl3d-game{display:flex;flex-direction:column;gap:8px}
.bl3d-hud{display:grid;grid-template-columns:1fr auto 1fr;gap:6px;align-items:stretch}
.bl3d-pl{background:var(--pan);border:1px solid var(--ln);border-radius:12px;padding:6px 8px;min-width:0;transition:box-shadow .3s,border-color .3s}
.bl3d-pl.on{border-color:var(--ac);box-shadow:0 0 0 1px var(--ac),0 0 18px rgba(16,185,129,.25)}
.bl3d-pl .nm{font-weight:800;font-size:.85rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bl3d-pl .gp{font-size:.68rem;color:var(--mu)}
.bl3d-tray{display:flex;flex-wrap:wrap;gap:2px;margin-top:3px;min-height:14px}
.bl3d-mb{width:13px;height:13px;border-radius:50%;box-shadow:inset -2px -2px 3px rgba(0,0,0,.35);transition:opacity .3s}
.bl3d-mb.gone{opacity:.18}
.bl3d-mid{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0 4px;text-align:center}
.bl3d-turn{font-size:.72rem;font-weight:800;color:var(--ac2);white-space:nowrap}
.bl3d-room{font-size:.65rem;color:var(--mu)}
.bl3d-stage{position:relative;width:100%;height:clamp(300px,60vh,640px);border-radius:14px;overflow:hidden;background:#070b14;touch-action:none}
.bl3d-stage canvas{width:100%!important;height:100%!important;display:block;touch-action:none;outline:none}
.bl3d-tools{position:absolute;top:8px;right:8px;display:flex;gap:6px}
.bl3d-tools button{width:36px;height:36px;border-radius:10px;background:rgba(10,15,28,.6);backdrop-filter:blur(6px);border:1px solid var(--ln);font-size:.85rem;display:grid;place-items:center}
.bl3d-back{position:absolute;top:8px;left:8px}
.bl3d-cf{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(3,6,14,.64);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.bl3d-cf .card{width:100%;max-width:340px;border-radius:22px;padding:24px 20px 18px;text-align:center;color:#fff;background:linear-gradient(180deg,rgba(30,38,62,.98),rgba(15,20,36,.98));border:1px solid rgba(148,163,255,.28);box-shadow:0 24px 60px rgba(0,0,0,.55)}
.bl3d-cf .ico{width:56px;height:56px;margin:0 auto 12px;border-radius:50%;display:grid;place-items:center;font-size:1.5rem;background:rgba(239,68,68,.15);box-shadow:0 0 0 6px rgba(239,68,68,.08)}
.bl3d-cf h4{margin:0 0 6px;font-size:1.08rem;font-weight:700}.bl3d-cf p{margin:0;font-size:.86rem;line-height:1.5;color:#a1a1aa}
.bl3d-cf .row{display:flex;gap:10px;margin-top:18px}
.bl3d-cf .row button{flex:1;border:0;border-radius:14px;padding:12px;font:700 .92rem inherit;font-family:inherit;cursor:pointer;color:#fff}
.bl3d-cf .no{background:rgba(255,255,255,.08)}.bl3d-cf .yes{background:linear-gradient(135deg,#ef4444,#be123c)}
.bl3d-back button{height:36px;padding:0 12px;border-radius:10px;background:rgba(10,15,28,.6);backdrop-filter:blur(6px);border:1px solid var(--ln);font-size:.8rem;font-weight:700}
.bl3d-hint{position:absolute;left:50%;bottom:8px;transform:translateX(-50%);font-size:.72rem;color:#cbd5e1;background:rgba(10,15,28,.55);padding:4px 10px;border-radius:999px;white-space:nowrap;pointer-events:none;max-width:94%;overflow:hidden;text-overflow:ellipsis}
.bl3d-toast{position:absolute;left:50%;top:54px;transform:translate(-50%,-8px);background:rgba(10,15,28,.82);border:1px solid var(--ln);padding:8px 14px;border-radius:12px;font-weight:700;font-size:.85rem;opacity:0;transition:opacity .3s,transform .3s;pointer-events:none;text-align:center;max-width:90%}
.bl3d-toast.show{opacity:1;transform:translate(-50%,0)}
.bl3d-load,.bl3d-over{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:rgba(5,8,15,.72);backdrop-filter:blur(3px);text-align:center;padding:16px}
.bl3d-over h3{margin:0;font-size:1.5rem;font-weight:900}
.bl3d-over p{margin:0;color:var(--mu);font-size:.9rem}
.bl3d-over .row{display:flex;gap:8px}
.bl3d-ctrl{display:grid;grid-template-columns:auto 1fr auto;gap:8px;align-items:center;background:var(--pan);border:1px solid var(--ln);border-radius:14px;padding:8px}
.bl3d-fine{display:flex;gap:4px}
.bl3d-fine button{width:40px;height:44px;border-radius:10px;background:rgba(255,255,255,.07);border:1px solid var(--ln);font-weight:900}
.bl3d-sl{display:flex;flex-direction:column;gap:2px;min-width:0}
.bl3d-sl label{display:flex;justify-content:space-between;font-size:.68rem;color:var(--mu)}
.bl3d-sl input{width:100%;accent-color:var(--ac);height:22px}
.bl3d-sl input.sp{accent-color:#60a5fa}
.bl3d-shoot{height:52px;padding:0 18px;border-radius:12px;background:linear-gradient(180deg,#f59e0b,#d97706);color:#1c1003!important;font-weight:900;letter-spacing:.04em;box-shadow:0 4px 14px rgba(217,119,6,.35);transition:transform .1s,filter .2s}
.bl3d-shoot:active{transform:scale(.95)}
.bl3d-ctrl.off .bl3d-shoot,.bl3d-ctrl.off .bl3d-fine button{filter:grayscale(1) brightness(.6)}
.bl3d.max{position:fixed;inset:0;z-index:99999;width:100vw;height:100dvh;margin:0;padding:0;border-radius:0;background:radial-gradient(ellipse at center,#12214a,#050a1c 80%);overflow:hidden;display:flex;flex-direction:column}
.bl3d.max .bl3d-game{flex:1;min-height:0;height:100%;gap:4px;padding:4px 6px calc(4px + env(safe-area-inset-bottom,0px))}
.bl3d.max .bl3d-hud{flex:0 0 auto;width:min(100%,820px);margin:0 auto;gap:6px}
.bl3d.max .bl3d-pl{padding:3px 8px;border-radius:10px;background:rgba(8,14,34,.85)}
.bl3d.max .bl3d-pl .nm{font-size:.78rem}.bl3d.max .bl3d-pl .gp{font-size:.62rem}
.bl3d.max .bl3d-tray{margin-top:1px;min-height:12px}.bl3d.max .bl3d-mb{width:11px;height:11px}
.bl3d.max .bl3d-stage{flex:1;height:auto!important;min-height:0;border-radius:10px;background:transparent}
.bl3d.max .bl3d-full,.bl3d.max [data-r="full"]{display:none!important}
.bl3d.max .bl3d-ctrl{flex:0 0 auto;width:min(100%,820px);margin:0 auto;padding:4px 8px 4px 70px;gap:8px;background:rgba(8,14,34,.85)}
.bl3d.max .bl3d-sl{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:auto auto;grid-auto-flow:column;gap:0 14px}
.bl3d.max .bl3d-sl input{height:18px}
.bl3d.max .bl3d-fine button{width:38px;height:38px}
.bl3d.max .bl3d-shoot{height:40px;padding:0 16px}
.bl3d.max .bl3d-hint{display:none}
@media (orientation:portrait){.bl3d.max .bl3d-stage::after{content:"Putar HP ke mode landscape untuk tampilan terbaik";position:absolute;left:50%;bottom:6px;transform:translateX(-50%);font-size:.68rem;color:#cbd5e1;background:rgba(10,15,28,.7);padding:3px 10px;border-radius:999px;white-space:nowrap;pointer-events:none}}
`;

  const CSS2 = `
.bl3d{--pan:#1a1233;--pan2:#241848;--ln:rgba(255,255,255,.11);--ac:#f5b301;--ac2:#ffd24a}
/* Panel bawah (panah, slider Kekuatan/Efek, tombol PUKUL) dihapus: pemain memakai bar kekuatan vertikal (tarik lalu lepas = pukul) dan seret di meja untuk membidik */
.bl3d .bl3d-ctrl,.bl3d.max .bl3d-ctrl{display:none!important}
.bl3d-menu{background:radial-gradient(120% 90% at 50% 0%,#3b1f78 0%,#0d0820 72%)}
.bl3d-btn{color:#1d1300!important;background:linear-gradient(180deg,#ffd24a,#f5a301);box-shadow:0 4px 14px rgba(245,163,1,.3)}
.bl3d-btn.alt{background:rgba(255,255,255,.08);color:var(--tx)!important;box-shadow:none}
.bl3d-hud{grid-template-columns:1fr 78px 1fr;align-items:center}
.bl3d-pl{display:flex;align-items:center;gap:9px;padding:6px 10px;border-radius:999px;background:linear-gradient(180deg,rgba(36,24,72,.94),rgba(20,13,42,.94))}
.bl3d-pl:last-child{flex-direction:row-reverse;text-align:right}
.bl3d-pl:last-child .bl3d-tray{justify-content:flex-end}
.bl3d-pl.on{border-color:var(--ac);box-shadow:0 0 0 1px var(--ac),0 0 20px rgba(245,179,1,.28)}
.bl3d-pl .inf{min-width:0;flex:1}
.bl3d-pl .av{--tm:100;--rc:#ffc933;flex:none;width:42px;height:42px;border-radius:50%;padding:3px;display:grid;place-items:center;background:conic-gradient(var(--rc) calc(var(--tm)*1%),rgba(255,255,255,.14) 0)}
.bl3d-pl .av.low{--rc:#ef4444;animation:blPulse .6s infinite alternate}
.bl3d-pl .av b{width:100%;height:100%;border-radius:50%;display:grid;place-items:center;font-size:1.05rem;background:linear-gradient(135deg,#6366f1,#a855f7);box-shadow:inset 0 -3px 6px rgba(0,0,0,.3)}
.bl3d-pl:last-child .av b{background:linear-gradient(135deg,#0ea5e9,#22d3ee)}
.bl3d-tray{background:rgba(0,0,0,.38);border-radius:999px;padding:3px 6px;width:fit-content;max-width:100%;gap:3px}
.bl3d-mb{width:14px;height:14px;box-shadow:inset -2px -2px 3px rgba(0,0,0,.4),0 1px 2px rgba(0,0,0,.4)}
.bl3d-mid{gap:1px}
.bl3d-clk{font-size:1.15rem;font-weight:900;line-height:1;color:#ffd24a;font-variant-numeric:tabular-nums}
.bl3d-clk.low{color:#f87171}
@keyframes blPulse{from{transform:scale(1)}to{transform:scale(1.07)}}
.bl3d-stage{background:#0d0820}
.bl3d-pwr{position:absolute;left:10px;top:50%;transform:translateY(-50%);width:38px;height:min(64%,270px);border-radius:20px;padding:5px;background:rgba(13,8,32,.72);border:1px solid var(--ln);backdrop-filter:blur(6px);touch-action:none;--p:.55}
.bl3d-pwr .trk{position:relative;width:100%;height:100%;border-radius:14px;overflow:hidden;background:linear-gradient(to top,#22c55e,#eab308 55%,#ef4444)}
.bl3d-pwr .msk{position:absolute;left:0;right:0;top:0;bottom:calc(var(--p)*100%);background:rgba(13,8,32,.84)}
.bl3d-pwr .knb{position:absolute;left:-3px;right:-3px;bottom:calc(var(--p)*(100% - 26px));height:26px;border-radius:9px;background:linear-gradient(180deg,#fff,#d7dcea);color:#1b1233;font-size:.62rem;font-weight:900;display:grid;place-items:center;box-shadow:0 3px 8px rgba(0,0,0,.5)}
.bl3d-pwr.off,.bl3d-spad.off{opacity:.38;pointer-events:none}
.bl3d-spad{position:absolute;right:12px;bottom:12px;width:68px;height:68px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#d9dee9 60%,#aab2c4);border:3px solid rgba(13,8,32,.75);box-shadow:0 4px 14px rgba(0,0,0,.55);touch-action:none;--sy:0}
.bl3d-spad::before,.bl3d-spad::after{content:"";position:absolute;background:rgba(0,0,0,.18)}
.bl3d-spad::before{left:50%;top:6px;bottom:6px;width:1px}.bl3d-spad::after{top:50%;left:6px;right:6px;height:1px}
.bl3d-spad .dot{position:absolute;left:50%;top:calc(50% - var(--sy)*24px);width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:#dc2626;box-shadow:0 0 0 2px #fff,0 2px 5px rgba(0,0,0,.5)}
.bl3d-spad small{position:absolute;left:0;right:0;bottom:-15px;text-align:center;font-size:.55rem;color:#cbd5e1;text-shadow:0 1px 2px #000}
.bl3d-ctrl{display:flex;justify-content:space-between;align-items:center;background:transparent;border:0;padding:0 4px}
.bl3d-ctrl .bl3d-sl{display:none}
.bl3d-ctrl .bl3d-fine button{background:rgba(36,24,72,.9)}
.bl3d.max{background:radial-gradient(ellipse at center,#2a1b4d,#0b0716 80%)}
.bl3d.max .bl3d-ctrl{padding:0 8px;background:transparent}
.bl3d.max .bl3d-pl{background:linear-gradient(180deg,rgba(36,24,72,.94),rgba(20,13,42,.94))}
.bl3d-hint b{color:#ffd24a}
.bl3d .bl3d-btn{background:linear-gradient(180deg,#ffd24a,#f5a301)}
.bl3d .bl3d-btn.alt{background:rgba(255,255,255,.08)}
.bl3d .bl3d-shoot{background:linear-gradient(180deg,#ffd24a,#f59e0b);color:#1d1300!important;min-width:104px}
.bl3d .bl3d-ctrl.off .bl3d-shoot{filter:grayscale(1) brightness(.55)}
`;
  const HTML = `
<div class="bl3d">
  <div class="bl3d-menu" data-r="menu">
    <div class="bl3d-title"><span class="bl3d-8"><b>8</b></span> Biliar 3D</div>
    <div class="bl3d-sec">Lawan Bot</div>
    <div class="bl3d-lv">
      <button type="button" data-lv="mudah">Mudah</button><button type="button" data-lv="sedang">Sedang</button>
      <button type="button" data-lv="sulit">Sulit</button><button type="button" data-lv="pro">Pro</button>
    </div>
    <div class="bl3d-sec">Mabar Online (2 HP)</div>
    <div data-r="netbox" style="display:flex;flex-direction:column;gap:8px">
      <button type="button" class="bl3d-btn" data-r="host">Buat Room</button>
      <div class="bl3d-join"><input data-r="code" maxlength="6" placeholder="KODE" autocomplete="off" inputmode="text"><button type="button" class="bl3d-btn alt" data-r="join">Gabung</button></div>
    </div>
    <div class="bl3d-lobby" data-r="lobby" hidden>
      <div class="bl3d-note">Bagikan kode ini ke temanmu</div>
      <div class="bl3d-code" data-r="lcode">------</div>
      <div style="display:flex;gap:8px;justify-content:center">
        <button type="button" class="bl3d-btn alt" data-r="copy">Salin</button>
        <button type="button" class="bl3d-btn alt" data-r="cancel">Batal</button>
      </div>
    </div>
    <div class="bl3d-sec">Satu HP</div>
    <button type="button" class="bl3d-btn alt" data-r="local">2 Pemain Bergantian</button>
    <p class="bl3d-note" data-r="status"></p>
  </div>
  <div class="bl3d-game" data-r="game" hidden>
    <div class="bl3d-hud">
      <div class="bl3d-pl" data-r="p0"><div class="av"><b></b></div><div class="inf"><div class="nm"></div><div class="gp"></div><div class="bl3d-tray"></div></div></div>
      <div class="bl3d-mid"><div class="bl3d-clk" data-r="clk">40</div><div class="bl3d-turn" data-r="turn"></div><div class="bl3d-room" data-r="room"></div></div>
      <div class="bl3d-pl" data-r="p1"><div class="av"><b></b></div><div class="inf"><div class="nm"></div><div class="gp"></div><div class="bl3d-tray"></div></div></div>
    </div>
    <div class="bl3d-stage" data-r="stage">
      <canvas data-r="cv" tabindex="0"></canvas>
      <div class="bl3d-back"><button type="button" data-r="menuBtn">&#8592; Menu</button></div>
      <div class="bl3d-tools">
        <button type="button" data-r="cam" title="Ganti kamera">Atas</button>
        <button type="button" data-r="snd" title="Suara"><i class="fas fa-solid fa-volume-high"></i></button>
      </div>
      <div class="bl3d-pwr off" data-r="pbar"><div class="trk"><div class="msk"></div><div class="knb" data-r="pknob">55</div></div></div>
      <div class="bl3d-spad off" data-r="spad"><div class="dot"></div><small>EFEK</small></div>
      <div class="bl3d-toast" data-r="toast"></div>
      <div class="bl3d-hint" data-r="hint"></div>
      <div class="bl3d-over" data-r="over" hidden><h3 data-r="ovT"></h3><p data-r="ovP"></p>
        <div class="row"><button type="button" class="bl3d-btn" data-r="again">Main Lagi</button><button type="button" class="bl3d-btn alt" data-r="ovMenu">Menu</button></div></div>
      <div class="bl3d-load" data-r="load"><div>Memuat meja 3D…</div></div>
    </div>
    <div class="bl3d-ctrl" data-r="ctrl">
      <div class="bl3d-fine"><button type="button" data-r="fl">&#9664;</button><button type="button" data-r="fr">&#9654;</button></div>
      <div class="bl3d-sl">
        <label><span>Kekuatan</span><span data-r="pwv">55%</span></label>
        <input type="range" data-r="pw" min="2" max="100" value="55">
        <label><span>Efek: tarik</span><span data-r="spv">normal</span><span>dorong</span></label>
        <input type="range" class="sp" data-r="sp" min="-100" max="100" step="5" value="0">
      </div>
      <button type="button" class="bl3d-shoot" data-r="shoot">PUKUL</button>
    </div>
  </div>
</div>`;

  const COLORS = { 1: '#f2c200', 2: '#1d4ed8', 3: '#dc2626', 4: '#6d28d9', 5: '#f97316', 6: '#15803d', 7: '#8b1c1c', 8: '#111111' };
  const ballColor = n => COLORS[n > 8 ? n - 8 : n] || '#fff';
  const REASONS = { time: 'waktu habis', scratch: 'bola putih masuk', nohit: 'tidak mengenai bola', eightfirst: 'mengenai bola 8 duluan', wrong: 'mengenai bola lawan duluan' };
  const PREFIX = 'biliar3d-v1-';
  const CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  /* ---------------- Mount ---------------- */
  function mount(root) {
    if (!document.getElementById('bl3d-style')) {
      const st = document.createElement('style'); st.id = 'bl3d-style'; st.textContent = CSS + CSS2; document.head.appendChild(st);
    }
    root.innerHTML = HTML;
    const wrap = root.querySelector('.bl3d');
    const q = r => root.querySelector('[data-r="' + r + '"]');
    const E = {};
    ['menu', 'netbox', 'host', 'code', 'join', 'lobby', 'lcode', 'copy', 'cancel', 'local', 'status', 'game', 'p0', 'p1', 'turn', 'room', 'stage', 'cv',
      'menuBtn', 'cam', 'snd', 'full', 'toast', 'hint', 'over', 'ovT', 'ovP', 'again', 'ovMenu', 'load', 'ctrl', 'fl', 'fr', 'pwv', 'pw', 'spv', 'sp', 'shoot', 'pbar', 'pknob', 'spad', 'clk']
      .forEach(k => { E[k] = q(k); });

    let T = null, V = null, alive = true, raf = 0, last = performance.now();
    let mode = null, botLevel = 'sedang', me = 0;
    let S = null, ev = null, phase = 'menu', curShot = null, strikeT = 0, cueFade = 1, acc = 0;
    let aimVis = 0, powerVis = 0.55, pullVis = 0, power = 0.55, spin = 0, remotePower = 0.55, botPower = 0.55;
    const CLOCK_MAX = 40; let clock = CLOCK_MAX, lastClockInt = CLOCK_MAX;
    let gameToken = 0, botBusy = false, pendingState = null, waitT = 0;
    let camMode = 'top', soundOn = true, drag = null, toastTimer = 0, lastTurnShown = -1;
    let peer = null, conn = null, isHost = false, roomCode = '', joinTimer = 0, lastAimSend = 0, aimSendTimer = 0;
    const prevX = new Float64Array(16), prevY = new Float64Array(16), rendX = new Float64Array(16), rendZ = new Float64Array(16);
    let falls = [], pocketIdx = 0, frameAvg = 1 / 60, frameCount = 0, pixelRatio = (window.RxGfx ? RxGfx.dpr : m => Math.min(window.devicePixelRatio || 1, m))(2);

    const threeReady = loadThree().then(m => { T = m; return m; }).catch(e => { E.status.textContent = 'Gagal memuat mesin 3D. Pastikan ada koneksi internet.'; throw e; });
    threeReady.catch(() => {});

    /* ---------- Nama & teks ---------- */
    function nm(p) {
      if (mode === 'bot') return p === 0 ? 'Kamu' : 'Bot ' + LEVELS[botLevel].label;
      if (mode === 'online') return p === me ? 'Kamu' : 'Lawan';
      return 'Pemain ' + (p + 1);
    }
    function isLocalTurn() {
      if (!S) return false;
      if (mode === 'bot') return S.turn === 0;
      if (mode === 'online') return S.turn === me;
      return true;
    }
    const canInput = () => phase === 'aim' && S && S.winner == null && isLocalTurn() && !botBusy;
    function noteText(n) {
      if (!n) return '';
      if (n.t === 'foul') return 'Pelanggaran: ' + REASONS[n.r] + '. Bola di tangan untuk ' + nm(1 - n.p) + '.';
      if (n.t === 'group') return nm(n.p) + ' dapat bola ' + (n.g === 'solid' ? 'polos (1–7)' : 'belang (9–15)');
      if (n.t === 'cont') return 'Masuk! ' + nm(n.p) + ' lanjut.';
      if (n.t === 'eightspot') return 'Bola 8 masuk saat break — dikembalikan.';
      return '';
    }
    function toast(msg, ms) {
      if (!msg) return;
      E.toast.textContent = msg; E.toast.classList.add('show');
      clearTimeout(toastTimer); toastTimer = setTimeout(() => E.toast.classList.remove('show'), ms || 2300);
    }

    /* ---------- Audio (sintesis: klik bola, bantalan, kantong, pukulan stik) ---------- */
    let actx = null, master = null, noiseBuf = null; const lastSnd = {};
    function audio() {
      if (!soundOn) return null;
      if (!actx) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
        try { actx = new AC(); } catch (e) { return null; }
        master = actx.createGain(); master.gain.value = 0.9;
        const comp = actx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5;
        master.connect(comp); comp.connect(actx.destination);
        const len = Math.floor(actx.sampleRate * 0.6); noiseBuf = actx.createBuffer(1, len, actx.sampleRate);
        const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      if (actx.state === 'suspended') actx.resume();
      return actx;
    }
    function ping(f, dur, vol, type, fEnd, delay) {
      const a = audio(); if (!a || vol <= 0.002) return;
      const t = a.currentTime + (delay || 0), g = a.createGain(), o = a.createOscillator();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.min(vol, 0.9), t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (fEnd) o.frequency.exponentialRampToValueAtTime(fEnd, t + dur);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.03);
    }
    function hiss(ftype, f, q, dur, vol, delay) {
      const a = audio(); if (!a || vol <= 0.002) return;
      const t = a.currentTime + (delay || 0), s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain();
      s.buffer = noiseBuf; s.playbackRate.value = 0.8 + Math.random() * 0.4;
      fl.type = ftype; fl.frequency.value = f; fl.Q.value = q || 1;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.min(vol, 0.9), t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(fl); fl.connect(g); g.connect(master); s.start(t, Math.random() * 0.3, dur + 0.05);
    }
    function sfx(kind, v) {
      const now = performance.now(), gap = (kind === 'tick' || kind === 'ui') ? 0 : 35;
      if (now - (lastSnd[kind] || 0) < gap) return; lastSnd[kind] = now;
      v = v == null ? 1 : v; const j = 0.94 + Math.random() * 0.12;
      switch (kind) {
        case 'ball': hiss('highpass', 3200, 0.7, 0.02, 0.5 * v); ping(2900 * j, 0.07, 0.34 * v, 'sine', 2300 * j); ping(5600 * j, 0.035, 0.14 * v, 'sine'); ping(1100 * j, 0.05, 0.12 * v, 'triangle'); break;
        case 'rail': hiss('lowpass', 700, 0.8, 0.09, 0.55 * v); ping(150 * j, 0.14, 0.45 * v, 'sine', 70); break;
        case 'pocket': ping(120, 0.22, 0.5, 'sine', 48); hiss('bandpass', 1500, 3, 0.06, 0.3, 0.02); hiss('bandpass', 1100, 3, 0.05, 0.22, 0.1); hiss('bandpass', 900, 3, 0.05, 0.16, 0.18); hiss('lowpass', 380, 0.7, 0.55, 0.18, 0.05); break;
        case 'cue': { const k = 0.4 + 0.6 * v; hiss('bandpass', 2000, 2, 0.03, 0.5 * k); ping(950 * j, 0.06, 0.32 * k, 'triangle', 380); ping(180, 0.1, 0.3 * v, 'sine', 90); break; }
        case 'tick': ping(1500, 0.03, 0.18, 'square'); break;
        case 'ui': ping(900, 0.04, 0.12, 'sine', 1200); break;
        case 'chime': ping(660, 0.35, 0.2, 'sine'); ping(880, 0.45, 0.2, 'sine', null, 0.12); break;
        case 'foul': ping(160, 0.3, 0.28, 'sawtooth', 90); ping(120, 0.3, 0.28, 'sawtooth', 70, 0.16); break;
        case 'win': [523, 659, 784, 1047].forEach((f, i) => ping(f, 0.5, 0.22, 'triangle', null, i * 0.13)); break;
        case 'lose': [392, 330, 262].forEach((f, i) => ping(f, 0.5, 0.2, 'triangle', null, i * 0.18)); break;
      }
    }

    /* ---------- Scene ---------- */
    function canvasTex(w, h, draw) {
      const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
    }
    function ballTex(n) {
      return canvasTex(512, 256, (g, w, h) => {
        const ivory = '#f7f4ea';
        if (n === 0) { g.fillStyle = ivory; g.fillRect(0, 0, w, h); g.fillStyle = '#c62828'; [128, 384].forEach(u => { g.beginPath(); g.arc(u, 128, 9, 0, 7); g.fill(); }); return; }
        const col = ballColor(n);
        if (n > 8) { g.fillStyle = ivory; g.fillRect(0, 0, w, h); g.fillStyle = col; g.fillRect(0, h * 0.27, w, h * 0.46); }
        else { g.fillStyle = col; g.fillRect(0, 0, w, h); }
        [128, 384].forEach(u => {
          g.fillStyle = ivory; g.beginPath(); g.arc(u, 128, 30, 0, 7); g.fill();
          g.fillStyle = '#111'; g.font = 'bold 34px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(String(n), u, 130);
          if (n === 6 || n === 9) g.fillRect(u - 9, 148, 18, 3);
        });
      });
    }
    function contour(ex, ey, circles, steps) {
      const pts = [];
      for (let i = 0; i < steps; i++) {
        const th = (i / steps) * Math.PI * 2, dx = Math.cos(th), dy = Math.sin(th);
        const tr = Math.min(Math.abs(dx) > 1e-9 ? ex / Math.abs(dx) : 1e9, Math.abs(dy) > 1e-9 ? ey / Math.abs(dy) : 1e9);
        let t = tr;
        for (const c of circles) {
          const b = dx * c.x + dy * c.y, disc = b * b - (c.x * c.x + c.y * c.y - c.r * c.r);
          if (disc < 0) continue;
          const s = Math.sqrt(disc), t1 = b - s, t2 = b + s;
          if (t1 <= tr + 1e-6 && t2 > t) t = t2;
        }
        pts.push(new T.Vector2(dx * t, dy * t));
      }
      return pts;
    }
    function buildView() {
      const renderer = new T.WebGLRenderer({ canvas: E.cv, antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(pixelRatio);
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
      renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
      const scene = new T.Scene();
      scene.background = new T.Color(0x140a2a); scene.fog = new T.Fog(0x140a2a, 4.5, 10);
      const camera = new T.PerspectiveCamera(45, 1.6, 0.02, 30);

      scene.add(new T.HemisphereLight(0xdde6ff, 0x1a120a, 0.55));
      const spot = new T.SpotLight(0xfff4e0, 16, 0, 0.78, 0.65, 2);
      spot.position.set(0, 2.2, 0); spot.target.position.set(0, 0, 0);
      spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0004; spot.shadow.normalBias = 0.002;
      spot.shadow.camera.near = 1; spot.shadow.camera.far = 4;
      scene.add(spot, spot.target);
      [-0.75, 0.75].forEach(x => { const pl = new T.PointLight(0xffffff, 1.3, 0, 2); pl.position.set(x, 1.25, 0.25); scene.add(pl); });

      // lantai
      const floor = new T.Mesh(new T.PlaneGeometry(14, 14), new T.MeshStandardMaterial({ color: 0x140a2a, roughness: 1 }));
      floor.rotation.x = -Math.PI / 2; floor.position.y = -0.76; floor.receiveShadow = true; scene.add(floor);

      // kain meja
      const feltTex = canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#1f78b4'; g.fillRect(0, 0, w, h);
        const im = g.getImageData(0, 0, w, h);
        for (let i = 0; i < im.data.length; i += 4) { const n = (Math.random() - 0.5) * 16; im.data[i] += n; im.data[i + 1] += n; im.data[i + 2] += n; }
        g.putImageData(im, 0, 0);
      });
      feltTex.wrapS = feltTex.wrapT = T.RepeatWrapping; feltTex.repeat.set(6, 3);
      const EX = HX + CUSH, EY = HY + CUSH;
      const cloth = new T.Mesh(new T.PlaneGeometry(2 * EX, 2 * EY), new T.MeshStandardMaterial({ map: feltTex, roughness: 0.92, metalness: 0 }));
      cloth.rotation.x = -Math.PI / 2; cloth.receiveShadow = true; scene.add(cloth);
      // garis head string
      const hs = new T.Mesh(new T.PlaneGeometry(0.003, TW), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18 }));
      hs.rotation.x = -Math.PI / 2; hs.position.set(HEAD_X, 0.0006, 0); scene.add(hs);
      const fs = new T.Mesh(new T.CircleGeometry(0.006, 16), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }));
      fs.rotation.x = -Math.PI / 2; fs.position.set(FOOT_X, 0.0006, 0); scene.add(fs);

      // lubang
      const holeMat = new T.MeshBasicMaterial({ color: 0x020202 });
      POCKETS.forEach(p => {
        const m = new T.Mesh(new T.CircleGeometry(p.vr, 40), holeMat);
        m.rotation.x = -Math.PI / 2; m.position.set(p.x, 0.0008, p.y); scene.add(m);
      });

      // bantalan (cushion)
      const cushMat = new T.MeshStandardMaterial({ color: 0x14598c, roughness: 0.85 });
      SEGS.forEach(g => {
        const ox = -g.nx, oy = -g.ny;
        const pts = [
          [g.ax, g.ay], [g.bx, g.by],
          [g.bx + ox * CUSH + g.ux * g.eb, g.by + oy * CUSH + g.uy * g.eb],
          [g.ax + ox * CUSH - g.ux * g.ea, g.ay + oy * CUSH - g.uy * g.ea]
        ].map(([x, y]) => new T.Vector2(x, -y));
        const geo = new T.ExtrudeGeometry(new T.Shape(pts), { depth: 0.04, bevelEnabled: false });
        const m = new T.Mesh(geo, cushMat); m.rotation.x = -Math.PI / 2; m.castShadow = true; m.receiveShadow = true; scene.add(m);
      });

      // bingkai kayu
      const woodTex = canvasTex(512, 64, (g, w, h) => {
        g.fillStyle = '#5b3418'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${150 + Math.random() * 60},${95 + Math.random() * 45},${50 + Math.random() * 30},${0.06 + Math.random() * 0.12})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + Math.random() * 8 - 4, w * 0.7, y + Math.random() * 8 - 4, w, y + Math.random() * 6 - 3); g.stroke(); }
      });
      woodTex.wrapS = woodTex.wrapT = T.RepeatWrapping; woodTex.repeat.set(3, 3);
      const woodMat = new T.MeshPhysicalMaterial({ map: woodTex, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.25 });
      const woodSide = new T.MeshStandardMaterial({ color: 0x2b170a, roughness: 0.6 });
      const FO = 0.14;
      const outer = new T.Shape([new T.Vector2(-EX - FO, -EY - FO), new T.Vector2(EX + FO, -EY - FO), new T.Vector2(EX + FO, EY + FO), new T.Vector2(-EX - FO, EY + FO)]);
      outer.holes.push(new T.Path(contour(EX, EY, POCKETS.map(p => ({ x: p.x, y: p.y, r: p.vr })), 900)));
      const frame = new T.Mesh(new T.ExtrudeGeometry(outer, { depth: 0.17, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 8 }), [woodMat, woodSide]);
      frame.rotation.x = -Math.PI / 2; frame.position.y = -0.12; frame.castShadow = true; frame.receiveShadow = true; scene.add(frame);
      // diamond
      const dMat = new T.MeshStandardMaterial({ color: 0xf2e3b8, roughness: 0.3, metalness: 0.5 });
      const dGeo = new T.CircleGeometry(0.0065, 4);
      const addD = (x, z) => { const m = new T.Mesh(dGeo, dMat); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.0585, z); scene.add(m); };
      for (const k of [-3, -2, -1, 1, 2, 3]) { addD(k * TL / 8, EY + FO / 2); addD(k * TL / 8, -EY - FO / 2); }
      for (const k of [-1, 0, 1]) { addD(EX + FO / 2, k * TW / 4); addD(-EX - FO / 2, k * TW / 4); }
      // badan & kaki
      const body = new T.Mesh(new T.BoxGeometry(2 * (EX + FO) - 0.04, 0.14, 2 * (EY + FO) - 0.04), woodSide);
      body.position.y = -0.2; scene.add(body);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
        const leg = new T.Mesh(new T.BoxGeometry(0.12, 0.5, 0.12), woodSide);
        leg.position.set(sx * (EX - 0.05), -0.51, sz * (EY - 0.05)); leg.castShadow = true; scene.add(leg);
      });

      // bola
      const sphere = new T.SphereGeometry(R, 40, 28);
      const balls = [];
      for (let n = 0; n < 16; n++) {
        const m = new T.Mesh(sphere, new T.MeshPhysicalMaterial({ map: ballTex(n), roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06 }));
        m.castShadow = true;
        m.quaternion.setFromEuler(new T.Euler(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28));
        scene.add(m); balls.push(m);
      }

      // stik
      const cueRoot = new T.Group(), cueTilt = new T.Group(), cueSlide = new T.Group();
      cueTilt.rotation.z = -0.075; cueRoot.add(cueTilt); cueTilt.add(cueSlide); scene.add(cueRoot);
      const LEN = 1.45, rT = 0.0062, rB = 0.0148, rAt = s => rT + (rB - rT) * s / LEN;
      const cueMats = [];
      [[0, 0.009, 0x2563eb], [0.009, 0.022, 0xf3f1ea], [0.031, 0.86, 0xe9d3a1], [0.891, 0.012, 0xd4d4d8], [0.903, 0.497, 0x3b1a0a], [1.4, 0.05, 0x111111]].forEach(([s, len, col]) => {
        const mat = new T.MeshStandardMaterial({ color: col, roughness: 0.4, metalness: col === 0xd4d4d8 ? 0.8 : 0.05, transparent: true });
        cueMats.push(mat);
        const mesh = new T.Mesh(new T.CylinderGeometry(rAt(s + len), rAt(s), len, 20), mat);
        mesh.rotation.z = Math.PI / 2; mesh.position.x = -(s + len / 2); mesh.castShadow = true; cueSlide.add(mesh);
      });

      // garis bidik
      const lineMat = new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
      const mkLine = () => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(6), 3)); const l = new T.Line(g, lineMat); l.frustumCulled = false; scene.add(l); return l; };
      const lines = [mkLine(), mkLine(), mkLine()];
      const ghost = new T.Mesh(sphere, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false }));
      const ring = new T.Mesh(new T.RingGeometry(R * 0.9, R * 1.04, 36), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, side: T.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; scene.add(ghost, ring);
      // penanda bola di tangan
      const handRing = new T.Mesh(new T.RingGeometry(R * 1.35, R * 1.6, 40), new T.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.8, side: T.DoubleSide, depthWrite: false }));
      handRing.rotation.x = -Math.PI / 2; scene.add(handRing);

      // tanda X (bidikan mengarah ke bola lawan)
      const xc = document.createElement('canvas'); xc.width = xc.height = 128; { const g = xc.getContext('2d'); g.lineCap = 'round'; g.strokeStyle = '#000'; g.lineWidth = 26; g.beginPath(); g.moveTo(22, 22); g.lineTo(106, 106); g.moveTo(106, 22); g.lineTo(22, 106); g.stroke(); g.strokeStyle = '#ef4444'; g.lineWidth = 16; g.stroke(); }
      const xTex = new T.CanvasTexture(xc);
      const xMark = new T.Mesh(new T.PlaneGeometry(R * 2.6, R * 2.6), new T.MeshBasicMaterial({ map: xTex, transparent: true, depthWrite: false, depthTest: false }));
      xMark.rotation.x = -Math.PI / 2; xMark.renderOrder = 20; xMark.visible = false; scene.add(xMark);
      const callRing = new T.Mesh(new T.RingGeometry(0.052, 0.074, 40), new T.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false }));
      callRing.rotation.x = -Math.PI / 2; callRing.visible = false; scene.add(callRing);
      return { renderer, scene, camera, balls, cueRoot, cueSlide, cueMats, lines, lineMat, ghost, ring, xMark, handRing, callRing,
        ray: new T.Raycaster(), plane: new T.Plane(new T.Vector3(0, 1, 0), -R),
        camPos: new T.Vector3(-2, 1.2, 0), camTgt: new T.Vector3(0, 0, 0) };
    }
    function resize() {
      if (!V) return;
      const w = E.stage.clientWidth, h = E.stage.clientHeight;
      if (!w || !h) return;
      V.renderer.setSize(w, h, false); V.camera.aspect = w / h; V.camera.updateProjectionMatrix();
    }
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(E.stage); else window.addEventListener('resize', resize);

    /* ---------- Alur game ---------- */
    function snapVisuals() {
      for (let i = 0; i < 16; i++) { const o = S.balls[i]; prevX[i] = rendX[i] = o.x; prevY[i] = rendZ[i] = o.y; if (V) { V.balls[i].visible = o.on; V.balls[i].position.set(o.x, R, o.y); V.balls[i].scale.setScalar(1); } }
      falls = [];
    }
    async function enterGame() {
      E.menu.hidden = true; E.game.hidden = false; E.over.hidden = true;
      E.load.hidden = !!V;
      try { await threeReady; } catch (e) { E.load.innerHTML = '<div>Gagal memuat mesin 3D.<br>Periksa koneksi internet lalu coba lagi.</div>'; return false; }
      if (!alive) return false;
      if (!V) { try { V = buildView(); } catch (e) { E.load.innerHTML = '<div>Perangkat ini tidak mendukung WebGL.</div>'; return false; } }
      E.load.hidden = true;
      goFull();
      resize();
      E.room.textContent = mode === 'online' ? 'Room ' + roomCode : (mode === 'bot' ? 'vs Bot ' + LEVELS[botLevel].label : '1 HP');
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
      return true;
    }
    function startNew(breaker) {
      gameToken++; botBusy = false; pendingState = null;
      S = newGameState(breaker); ev = null; phase = 'aim'; lastTurnShown = -1;
      if (V) snapVisuals();
      aimVis = S.aimAngle; E.over.hidden = true;
      turnStart();
    }
    function autoCall() {
      const e = S.balls[8]; if (!e.on) return null;
      let bk = 0, bd = 1e9; POCKETS.forEach((pk, k) => { const d = Math.hypot(pk.x - e.x, pk.y - e.y); if (d < bd) { bd = d; bk = k; } });
      return bk;
    }
    function pocketAt(pt) {
      if (!pt) return -1; let bk = -1, bd = 0.16;
      POCKETS.forEach((pk, k) => { const d = Math.hypot(pk.x - pt.x, pk.y - pt.y); if (d < bd) { bd = d; bk = k; } });
      return bk;
    }
    function turnStart() {
      S.callPocket = null; clock = CLOCK_MAX; lastClockInt = CLOCK_MAX;
      if (S.winner == null && isLocalTurn() && targetFor(S, S.turn) === 'eight') S.callPocket = autoCall();
      /* phase harus 'aim' SEBELUM updateHUD(): kalau tidak, bar kekuatan & panel efek tetap terkunci (class .off) di giliran berikutnya */
      if (S.winner != null) { updateHUD(); phase = 'over'; showOver(); return; }
      phase = 'aim';
      updateHUD();
      if (isLocalTurn()) {
        if (!S.isBreak) aimNearest();
        aimVis = S.aimAngle;
        if (mode === 'local' && lastTurnShown !== S.turn) toast('Giliran ' + nm(S.turn));
        else if (lastTurnShown !== S.turn && lastTurnShown !== -1) sfx('chime');
      } else if (mode === 'bot') runBot();
      lastTurnShown = S.turn;
    }
    function timeoutFoul() {
      if (!canInput()) return;
      const p = S.turn; S.isBreak = false; S.kitchen = false; S.turn = 1 - p; S.ballInHand = true; S.note = { t: 'foul', p, r: 'time' };
      if (mode === 'online') netSend({ t: 'state', s: ser(S) });
      afterResolve();
    }
    function aimNearest() {
      const c = S.balls[0], tg = targetFor(S, S.turn); let best = null, bd = 1e9;
      for (const b of S.balls) {
        if (!b.on || !legalFor(tg, b.n)) continue;
        const d = Math.hypot(b.x - c.x, b.y - c.y);
        const clear = pathClear(S, c.x, c.y, b.x, b.y, 0, b.n, 2 * R - 1e-4);
        const sc = d + (clear ? 0 : 5);
        if (sc < bd) { bd = sc; best = b; }
      }
      if (best) S.aimAngle = Math.atan2(best.y - c.y, best.x - c.x);
    }
    function doShot() {
      if (!canInput()) return;
      { const h0 = castAim(S.aimAngle); if (h0.ball && banFor(S).indexOf(h0.ball.n) >= 0) { toast('Tidak boleh memukul bola lawan', 1800); return; } }
      const c = S.balls[0];
      const shot = makeShot(S.aimAngle, power, spin, c.x, c.y);
      shot.cp = targetFor(S, S.turn) === 'eight' ? S.callPocket : null;
      if (mode === 'online') netSend({ t: 'shot', shot });
      startStrike(shot);
    }
    function startStrike(shot) {
      S.shotTarget = targetFor(S, S.turn);
      S.callPocket = shot.cp != null ? shot.cp : null;
      S.aimAngle = shot.a; aimVis = shot.a; powerVis = shot.p;
      S.balls[0].x = shot.cx; S.balls[0].y = shot.cy;
      curShot = shot; strikeT = 0; phase = 'strike'; cueFade = 1;
      ev = newEv(); pocketIdx = 0;
      updateHUD();
    }
    function onRest() {
      const shooterLocal = mode !== 'online' || S.turn === me;
      if (shooterLocal) {
        resolveShot(S, ev);
        if (mode === 'online') netSend({ t: 'state', s: ser(S) });
        afterResolve();
      } else if (pendingState) applyRemote(pendingState);
      else { phase = 'wait'; waitT = 0; updateHUD(); }
    }
    function applyRemote(s) {
      S = deser(s); pendingState = null;
      if (V) snapVisuals();
      afterResolve();
    }
    function afterResolve() {
      if (V) for (let i = 0; i < 16; i++) { const o = S.balls[i]; if (o.on && !V.balls[i].visible) { rendX[i] = o.x; rendZ[i] = o.y; V.balls[i].visible = true; V.balls[i].scale.setScalar(1); } }
      const t = noteText(S.note); if (t) toast(t, 2600);
      if (S.note && S.note.t === 'foul') sfx('foul');
      turnStart();
    }
    function showOver() {
      const w = S.winner;
      let title;
      if (mode === 'bot') title = w === 0 ? 'Kamu Menang! 🎉' : 'Bot Menang';
      else if (mode === 'online') title = w === me ? 'Kamu Menang! 🎉' : 'Lawan Menang';
      else title = nm(w) + ' Menang! 🎉';
      const why = S.winWhy === 'eight' ? nm(w) + ' memasukkan bola 8.' : S.winWhy === 'wrongpocket' ? nm(1 - w) + ' memasukkan bola 8 ke lubang yang tidak dipilih.' : S.winWhy === 'foul8' ? nm(1 - w) + ' memasukkan bola 8 dengan pelanggaran.' : nm(1 - w) + ' memasukkan bola 8 terlalu cepat.';
      E.ovT.textContent = title; E.ovP.textContent = why;
      E.again.hidden = false;
      E.again.textContent = (mode === 'online' && !isHost) ? 'Minta Main Lagi' : 'Main Lagi';
      setTimeout(() => { if (phase === 'over') E.over.hidden = false; }, 700);
      if (w === me || mode === 'local' || (mode === 'bot' && w === 0)) sfx('win'); else sfx('lose');
      try { window.RxStreak && RxStreak.match('biliar-' + Date.now().toString(36), mode === 'bot' ? w === 0 : mode === 'online' ? w === me : false); } catch (e) { }
    }

    /* ---------- Bot ---------- */
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    async function runBot() {
      if (botBusy) return;
      const tok = gameToken; botBusy = true; updateHUD();
      const stale = () => tok !== gameToken || !alive;
      await sleep(550 + Math.random() * 450); if (stale()) return;
      const plan = await botPlan(S, botLevel, stale);
      if (stale() || !plan) return;
      if (S.ballInHand) { S.balls[0].x = plan.cx; S.balls[0].y = plan.cy; await sleep(450); if (stale()) return; }
      S.aimAngle = plan.a; botPower = plan.p;
      await sleep(500);
      for (let i = 0; i < 40 && Math.abs(angDiff(aimVis, plan.a)) > 0.002; i++) { await sleep(50); if (stale()) return; }
      await sleep(350); if (stale()) return;
      botBusy = false;
      startStrike(makeShot(plan.a, plan.p, plan.sp, plan.cx, plan.cy));
    }
    const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

    /* ---------- HUD ---------- */
    function trayHTML(g) {
      if (!g) return '<span class="gp">meja terbuka</span>';
      const ns = g === 'solid' ? [1, 2, 3, 4, 5, 6, 7] : [9, 10, 11, 12, 13, 14, 15];
      let h = ns.map(n => {
        const c = ballColor(n), bg = n > 8 ? `linear-gradient(#f7f4ea 0 28%,${c} 28% 72%,#f7f4ea 72%)` : c;
        return `<span class="bl3d-mb${S.balls[n].on ? '' : ' gone'}" style="background:${bg}"></span>`;
      }).join('');
      if (ns.every(n => !S.balls[n].on)) h += `<span class="bl3d-mb" style="background:#111;outline:1px solid #f59e0b"></span>`;
      return h;
    }
    function updateHUD() {
      if (!S) return;
      [E.p0, E.p1].forEach((el, p) => {
        el.querySelector('.nm').textContent = nm(p);
        el.querySelector('.av b').textContent = (mode === 'bot' && p === 1) ? '\u{1F916}' : nm(p).replace(/^Pemain /, 'P').charAt(0).toUpperCase();
        const g = S.groups[p];
        el.querySelector('.gp').textContent = g ? (g === 'solid' ? 'Polos 1–7' : 'Belang 9–15') : (S.isBreak && S.turn === p ? 'Break' : '—');
        el.querySelector('.bl3d-tray').innerHTML = trayHTML(g);
        el.classList.toggle('on', S.turn === p && S.winner == null);
      });
      let t;
      if (S.winner != null) t = 'Selesai';
      else if (phase === 'wait') t = 'Sinkron…';
      else if (mode === 'bot' && S.turn === 1) t = botBusy ? 'Bot berpikir…' : 'Giliran Bot';
      else if (mode === 'online') t = S.turn === me ? 'Giliranmu' : 'Giliran Lawan';
      else if (mode === 'local') t = 'Giliran P' + (S.turn + 1);
      else t = 'Giliranmu';
      E.turn.textContent = t;
      E.ctrl.classList.toggle('off', !canInput());
      E.pbar.classList.toggle('off', !canInput()); E.spad.classList.toggle('off', !canInput());
      let h = '';
      if (canInput()) {
        if (S.ballInHand) h = S.kitchen ? 'Bola di tangan: seret bola putih (di belakang garis)' : 'Bola di tangan: seret bola putih ke mana saja';
        else if (targetFor(S, S.turn) === 'eight') h = 'Bola 8: <b>ketuk lubang</b> untuk memilih target, lalu tarik bar kekuatan';
        else h = camMode === 'top' ? 'Ketuk / seret di meja untuk membidik • tarik bar kiri lalu lepas untuk memukul' : 'Geser kiri-kanan untuk membidik • ketuk meja = bidik cepat';
      } else if (phase === 'aim' && mode === 'online') h = 'Menunggu lawan memukul…';
      E.hint.innerHTML = h; E.hint.style.display = h ? '' : 'none';
    }

    /* ---------- Bidikan & prediksi ---------- */
    function castAim(a) {
      const c = S.balls[0], dx = Math.cos(a), dy = Math.sin(a);
      let best = 1e9, hit = null;
      for (let i = 1; i < 16; i++) {
        const b = S.balls[i]; if (!b.on) continue;
        const fx = c.x - b.x, fy = c.y - b.y, B = fx * dx + fy * dy, C = fx * fx + fy * fy - 4 * R * R, disc = B * B - C;
        if (disc < 0) continue;
        const t = -B - Math.sqrt(disc);
        if (t > 1e-6 && t < best) { best = t; hit = b; }
      }
      const tx = dx > 0 ? (HX - R - c.x) / dx : dx < 0 ? (-HX + R - c.x) / dx : 1e9;
      const ty = dy > 0 ? (HY - R - c.y) / dy : dy < 0 ? (-HY + R - c.y) / dy : 1e9;
      const tw = Math.max(0, Math.min(tx, ty));
      if (tw < best) return { t: tw, ball: null, dx, dy };
      return { t: best, ball: hit, dx, dy };
    }
    function setLine(l, x1, z1, x2, z2, y, vis) {
      l.visible = vis; if (!vis) return;
      const a = l.geometry.attributes.position.array;
      a[0] = x1; a[1] = y; a[2] = z1; a[3] = x2; a[4] = y; a[5] = z2;
      l.geometry.attributes.position.needsUpdate = true;
    }

    /* ---------- Input ---------- */
    function tablePoint(e) {
      const r = E.cv.getBoundingClientRect();
      const nx = ((e.clientX - r.left) / r.width) * 2 - 1, ny = -((e.clientY - r.top) / r.height) * 2 + 1;
      V.ray.setFromCamera(new T.Vector2(nx, ny), V.camera);
      const p = new T.Vector3();
      return V.ray.ray.intersectPlane(V.plane, p) ? { x: p.x, y: p.z } : null;
    }
    function cueScreenDist(e) {
      const c = S.balls[0], r = E.cv.getBoundingClientRect();
      const v = new T.Vector3(rendX[0], R, rendZ[0]).project(V.camera);
      const sx = r.left + (v.x + 1) / 2 * r.width, sy = r.top + (1 - v.y) / 2 * r.height;
      return Math.hypot(e.clientX - sx, e.clientY - sy) + (c.on ? 0 : 1e9);
    }
    function aimAt(p) { if (!p) return; const c = S.balls[0]; if (Math.hypot(p.x - c.x, p.y - c.y) < 0.01) return; S.aimAngle = Math.atan2(p.y - c.y, p.x - c.x); aimVis = S.aimAngle; sendAim(); }
    function tryPlaceCue(x, y) {
      const xmax = S.kitchen ? HEAD_X : HX - R;
      x = clamp(x, -HX + R, xmax); y = clamp(y, -HY + R, HY - R);
      if (!validCuePos(S, x, y, S.kitchen)) {
        for (let i = 1; i < 16; i++) {
          const o = S.balls[i]; if (!o.on) continue;
          const dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy);
          if (d < 2 * R + 0.001) { const k = (2 * R + 0.0015) / (d || 1e-6); x = o.x + dx * k; y = o.y + dy * k; }
        }
        if (!validCuePos(S, x, y, S.kitchen)) return;
      }
      S.balls[0].x = x; S.balls[0].y = y; sendAim();
    }
    function onDown(e) {
      audio();
      if (!V || !S || !canInput()) return;
      try { E.cv.setPointerCapture(e.pointerId); } catch (er) { /* abaikan */ }
      if (!S.ballInHand && targetFor(S, S.turn) === 'eight') {
        const k = pocketAt(tablePoint(e));
        if (k >= 0) { S.callPocket = k; sfx('ui'); e.preventDefault(); return; }
      }
      const d = { id: e.pointerId, x0: e.clientX, y0: e.clientY, lx: e.clientX, t0: performance.now(), moved: 0, mode: 'rotate' };
      if (S.ballInHand && cueScreenDist(e) < 46) d.mode = 'place';
      else if (camMode === 'top') { d.mode = 'point'; aimAt(tablePoint(e)); }
      drag = d; e.preventDefault();
    }
    function onMove(e) {
      if (!drag || e.pointerId !== drag.id || !canInput()) return;
      drag.moved += Math.abs(e.clientX - drag.lx);
      if (drag.mode === 'place') { const p = tablePoint(e); if (p) tryPlaceCue(p.x, p.y); }
      else if (drag.mode === 'point') aimAt(tablePoint(e));
      else {
        const dx = e.clientX - drag.lx;
        S.aimAngle += dx * 0.0032 * (e.shiftKey ? 0.2 : 1); aimVis = S.aimAngle; sendAim();
      }
      drag.lx = e.clientX; e.preventDefault();
    }
    function onUp(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const tap = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 7 && performance.now() - drag.t0 < 350;
      if (drag.mode === 'rotate' && tap && canInput()) aimAt(tablePoint(e));
      drag = null;
    }
    E.cv.addEventListener('pointerdown', onDown);
    E.cv.addEventListener('pointermove', onMove);
    E.cv.addEventListener('pointerup', onUp);
    E.cv.addEventListener('pointercancel', () => { drag = null; });

    let holdTimer = 0;
    function holdFine(dir) {
      let n = 0;
      const stepF = () => { if (!canInput()) return; const s = n < 6 ? 0.0015 : n < 20 ? 0.004 : 0.01; S.aimAngle += dir * s; aimVis = S.aimAngle; sendAim(); n++; holdTimer = setTimeout(stepF, n === 1 ? 260 : 45); };
      stepF();
    }
    const stopHold = () => clearTimeout(holdTimer);
    [[E.fl, -1], [E.fr, 1]].forEach(([b, d]) => {
      b.addEventListener('pointerdown', e => { e.preventDefault(); audio(); holdFine(d); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => b.addEventListener(t, stopHold));
    });
    E.pw.addEventListener('input', () => { power = E.pw.value / 100; E.pwv.textContent = E.pw.value + '%'; sendAim(); paintCtl(); });
    E.sp.addEventListener('input', () => { spin = E.sp.value / 100; paintCtl(); E.spv.textContent = spin === 0 ? 'normal' : (spin < 0 ? 'tarik ' : 'dorong ') + Math.abs(E.sp.value) + '%'; });
    E.shoot.addEventListener('click', () => { audio(); doShot(); });
    /* ---- Bar kekuatan (geser dari bawah ke atas, lepas = pukul) & panel efek bola ---- */
    let shownP = -1;
    function paintCtl(pv) {
      const p = pv == null ? power : pv;
      if (Math.abs(p - shownP) > 0.004) { shownP = p; E.pbar.style.setProperty('--p', p.toFixed(3)); E.pknob.textContent = Math.round(p * 100); }
      E.spad.style.setProperty('--sy', String(spin));
    }
    let pDrag = null;
    const setPowerFrom = e => {
      const r = E.pbar.querySelector('.trk').getBoundingClientRect();
      const p = clamp((r.bottom - e.clientY) / r.height, 0.02, 1);
      const old = power; E.pw.value = Math.round(p * 100); E.pw.dispatchEvent(new Event('input'));
      if (Math.floor(old * 12) !== Math.floor(p * 12)) sfx('tick');
    };
    E.pbar.addEventListener('pointerdown', e => {
      audio(); if (!canInput()) return;
      try { E.pbar.setPointerCapture(e.pointerId); } catch (er) { /* abaikan */ }
      pDrag = { id: e.pointerId, y0: e.clientY, moved: 0 }; setPowerFrom(e); e.preventDefault();
    });
    E.pbar.addEventListener('pointermove', e => { if (!pDrag || e.pointerId !== pDrag.id) return; pDrag.moved = Math.max(pDrag.moved, Math.abs(e.clientY - pDrag.y0)); setPowerFrom(e); e.preventDefault(); });
    const endP = e => {
      if (!pDrag || e.pointerId !== pDrag.id) return;
      const go = pDrag.moved > 10 && power > 0.06 && e.type === 'pointerup'; pDrag = null;
      if (go && canInput()) doShot();
    };
    E.pbar.addEventListener('pointerup', endP); E.pbar.addEventListener('pointercancel', endP);
    let sDrag = null;
    const setSpinFrom = e => {
      const r = E.spad.getBoundingClientRect();
      const v = clamp(-((e.clientY - (r.top + r.height / 2)) / (r.height / 2)), -1, 1);
      E.sp.value = Math.round(v * 20) * 5; E.sp.dispatchEvent(new Event('input'));
    };
    E.spad.addEventListener('pointerdown', e => { audio(); if (!canInput()) return; try { E.spad.setPointerCapture(e.pointerId); } catch (er) { /* abaikan */ } sDrag = e.pointerId; setSpinFrom(e); sfx('ui'); e.preventDefault(); });
    E.spad.addEventListener('pointermove', e => { if (sDrag === e.pointerId) { setSpinFrom(e); e.preventDefault(); } });
    ['pointerup', 'pointercancel'].forEach(t => E.spad.addEventListener(t, () => { sDrag = null; }));
    E.spad.addEventListener('dblclick', () => { E.sp.value = 0; E.sp.dispatchEvent(new Event('input')); });
    E.cam.addEventListener('click', () => { camMode = camMode === '3d' ? 'top' : '3d'; E.cam.textContent = camMode === '3d' ? '3D' : 'Atas'; updateHUD(); });
    E.snd.addEventListener('click', () => { soundOn = !soundOn; E.snd.innerHTML = soundOn ? '<i class="fas fa-solid fa-volume-high"></i>' : '<i class="fas fa-solid fa-volume-xmark"></i>'; });
    /* Layar penuh + landscape otomatis saat game dimulai (tombol layar penuh dihapus) */
    /* wrap dipindah ke <body> saat layar penuh agar position:fixed tidak terjebak induk yang punya transform */
    const holder = document.createComment('bl3d');
    function goFull() {
      if (wrap.parentNode !== document.body && wrap.parentNode) { wrap.parentNode.insertBefore(holder, wrap); document.body.appendChild(wrap); }
      wrap.classList.add('max');
      try {
        const el = document.documentElement;
        if (!document.fullscreenElement && el.requestFullscreen) {
          el.requestFullscreen().then(() => { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* abaikan */ } }).catch(() => {});
        } else if (document.fullscreenElement) { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* abaikan */ } }
      } catch (e) { /* abaikan */ }
      setTimeout(resize, 60); setTimeout(resize, 400);
    }
    function leaveFull() {
      wrap.classList.remove('max');
      if (wrap.parentNode === document.body && holder.parentNode) holder.parentNode.replaceChild(wrap, holder);
      try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* abaikan */ }
      try { screen.orientation && screen.orientation.unlock && screen.orientation.unlock(); } catch (e) { /* abaikan */ }
      setTimeout(resize, 60);
    }
    /* minta fullscreen langsung dari gestur klik (syarat browser) sebelum mesin 3D selesai dimuat */
    wrap.addEventListener('click', e => {
      if (e.target.closest && e.target.closest('[data-lv],[data-r="host"],[data-r="local"],[data-r="join"]')) {
        try { const el = document.documentElement; if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen().catch(() => {}); } catch (err) { /* abaikan */ }
      }
    }, true);
    const onWinResize = () => setTimeout(resize, 80);
    window.addEventListener('resize', onWinResize);
    const onFsChange = () => { setTimeout(resize, 80); };
    document.addEventListener('fullscreenchange', onFsChange);
    const onKey = e => {
      if (!alive || !root.isConnected || E.game.hidden) return;
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      if (tag === 'INPUT' && document.activeElement.type !== 'range') return;
      if (!canInput()) return;
      const f = e.shiftKey ? 0.2 : 1;
      if (e.key === 'ArrowLeft') { S.aimAngle -= 0.006 * f; aimVis = S.aimAngle; sendAim(); }
      else if (e.key === 'ArrowRight') { S.aimAngle += 0.006 * f; aimVis = S.aimAngle; sendAim(); }
      else if (e.key === 'ArrowUp') { E.pw.value = Math.min(100, +E.pw.value + 2); E.pw.dispatchEvent(new Event('input')); }
      else if (e.key === 'ArrowDown') { E.pw.value = Math.max(2, +E.pw.value - 2); E.pw.dispatchEvent(new Event('input')); }
      else if (e.key === ' ' || e.key === 'Enter') doShot();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);

    /* ---------- Menu ---------- */
    root.querySelectorAll('[data-lv]').forEach(b => b.addEventListener('click', async () => {
      cleanupNet(); mode = 'bot'; botLevel = b.dataset.lv; me = 0;
      if (await enterGame()) startNew(0);
    }));
    E.local.addEventListener('click', async () => { cleanupNet(); mode = 'local'; me = 0; if (await enterGame()) startNew(0); });
    E.host.addEventListener('click', hostRoom);
    E.join.addEventListener('click', () => joinRoom(E.code.value));
    E.code.addEventListener('keydown', e => { if (e.key === 'Enter') joinRoom(E.code.value); });
    E.copy.addEventListener('click', () => { try { navigator.clipboard.writeText(roomCode); E.copy.textContent = 'Tersalin!'; setTimeout(() => { E.copy.textContent = 'Salin'; }, 1400); } catch (e) { /* abaikan */ } });
    E.cancel.addEventListener('click', () => { cleanupNet(); showMenu(''); });
    function showMenu(msg) {
      gameToken++; botBusy = false; phase = 'menu'; mode = null;
      E.game.hidden = true; E.menu.hidden = false; E.lobby.hidden = true; E.netbox.hidden = false;
      E.status.textContent = msg || '';
      leaveFull();
    }
    const leaveGame = () => { if (mode === 'online') netSend({ t: 'bye' }); cleanupNet(); showMenu(''); };
    /* peringatan sebelum keluar (sama seperti game lain); tanpa peringatan bila permainan sudah selesai */
    E.menuBtn.addEventListener('click', () => {
      if (phase === 'over' || phase === 'menu') return leaveGame();
      if (document.querySelector('.bl3d-cf')) return;
      const d = document.createElement('div'); d.className = 'bl3d-cf'; d.setAttribute('role', 'alertdialog');
      d.innerHTML = '<div class="card"><div class="ico">\u{1F6AA}</div><h4>Keluar dari game?</h4><p>' + (mode === 'online' ? 'Permainan akan berakhir dan lawanmu akan diberi tahu.' : 'Permainan yang sedang berjalan akan dihentikan.') + '</p><div class="row"><button type="button" class="no">Batal</button><button type="button" class="yes">Keluar</button></div></div>';
      d.addEventListener('click', e => { if (e.target === d) d.remove(); });
      d.querySelector('.no').onclick = () => d.remove();
      d.querySelector('.yes').onclick = () => { d.remove(); leaveGame(); };
      (document.fullscreenElement || document.body).appendChild(d);
    });
    E.ovMenu.addEventListener('click', () => { if (mode === 'online') netSend({ t: 'bye' }); cleanupNet(); showMenu(''); });
    E.again.addEventListener('click', () => {
      if (mode === 'online') {
        if (isHost) { startNew(1 - S.breaker); netSend({ t: 'start', s: ser(S), code: roomCode }); }
        else { netSend({ t: 'again' }); E.ovP.textContent = 'Menunggu host…'; }
      } else startNew(1 - S.breaker);
    });

    /* ---------- Online (PeerJS) ---------- */
    function netSend(m) { if (conn && conn.open) { try { conn.send(m); } catch (e) { /* abaikan */ } } }
    function sendAim() {
      if (mode !== 'online' || !S || S.turn !== me) return;
      const now = performance.now();
      const go = () => { lastAimSend = performance.now(); const c = S.balls[0]; netSend({ t: 'aim', a: S.aimAngle, p: power, cx: c.x, cy: c.y }); };
      clearTimeout(aimSendTimer);
      if (now - lastAimSend > 60) go(); else aimSendTimer = setTimeout(go, 60);
    }
    function cleanupNet() {
      clearTimeout(joinTimer); clearTimeout(aimSendTimer);
      try { if (conn) conn.close(); } catch (e) { /* */ }
      try { if (peer) peer.destroy(); } catch (e) { /* */ }
      conn = null; peer = null;
    }
    function genCode() { let s = ''; for (let i = 0; i < 6; i++) s += CODE_CH[Math.floor(Math.random() * CODE_CH.length)]; return s; }
    async function hostRoom() {
      cleanupNet(); E.status.textContent = 'Menyiapkan room…';
      try { await loadPeer(); } catch (e) { E.status.textContent = 'Gagal memuat modul online. Cek koneksi internet.'; return; }
      if (!alive) return;
      isHost = true; me = 0; let tries = 0;
      const open = () => {
        roomCode = genCode();
        const p = new window.Peer(PREFIX + roomCode, { debug: 0 }); peer = p;
        p.on('open', () => { if (peer !== p) return; E.lcode.textContent = roomCode; window.dispatchEvent(new CustomEvent('ryntax:game-room', { detail: { code: roomCode, game: 'billiard' } })); E.lobby.hidden = false; E.netbox.hidden = true; E.status.textContent = 'Menunggu teman bergabung…'; });
        p.on('connection', c => {
          if (conn && conn.open) { c.on('open', () => { c.send({ t: 'full' }); setTimeout(() => c.close(), 400); }); return; }
          attachConn(c);
        });
        p.on('error', err => {
          if (peer !== p) return;
          if (err.type === 'unavailable-id' && tries++ < 4) { p.destroy(); open(); }
          else netError(err);
        });
        p.on('disconnected', () => { try { if (peer === p && !p.destroyed) p.reconnect(); } catch (e) { /* */ } });
      };
      open();
    }
    async function joinRoom(raw) {
      const code = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length < 4) { E.status.textContent = 'Masukkan kode room dari temanmu.'; return; }
      cleanupNet(); E.status.textContent = 'Menghubungkan…';
      try { await loadPeer(); } catch (e) { E.status.textContent = 'Gagal memuat modul online. Cek koneksi internet.'; return; }
      if (!alive) return;
      isHost = false; me = 1; roomCode = code; window.dispatchEvent(new CustomEvent('ryntax:game-room', { detail: { code: roomCode, game: 'billiard' } }));
      const p = new window.Peer({ debug: 0 }); peer = p;
      p.on('open', () => {
        if (peer !== p) return;
        attachConn(p.connect(PREFIX + code, { reliable: true }));
        joinTimer = setTimeout(() => { if (!conn || !conn.open) { cleanupNet(); E.status.textContent = 'Room tidak merespons. Cek kodenya.'; } }, 15000);
      });
      p.on('error', err => { if (peer === p) netError(err); });
    }
    function netError(err) {
      const t = err && err.type;
      const msg = t === 'peer-unavailable' ? 'Kode room tidak ditemukan.' : t === 'network' || t === 'server-error' || t === 'socket-error' ? 'Koneksi ke server gagal. Coba lagi.' : 'Koneksi gagal (' + (t || 'error') + ').';
      if (phase !== 'menu' && mode === 'online') { toast(msg, 4000); }
      else { cleanupNet(); E.status.textContent = msg; E.lobby.hidden = true; E.netbox.hidden = false; }
    }
    function attachConn(c) {
      conn = c;
      c.on('open', async () => {
        if (conn !== c) return;
        clearTimeout(joinTimer);
        if (isHost) {
          mode = 'online';
          if (await enterGame()) { startNew(0); netSend({ t: 'start', s: ser(S), code: roomCode }); }
        } else { E.status.textContent = 'Terhubung! Menunggu host…'; netSend({ t: 'hello' }); }
      });
      c.on('data', m => { if (conn === c) onNet(m); });
      c.on('close', () => { if (conn === c) onNetClose(); });
      c.on('error', () => { /* ditangani oleh close */ });
    }
    async function onNet(m) {
      if (!m || typeof m !== 'object') return;
      if (m.t === 'start') {
        mode = 'online';
        if (!(await enterGame())) return;
        gameToken++; pendingState = null;
        S = deser(m.s); phase = 'aim'; lastTurnShown = -1; E.over.hidden = true;
        if (V) snapVisuals();
        aimVis = S.aimAngle; turnStart();
      } else if (!S) return;
      else if (m.t === 'aim') {
        if (phase === 'aim' && S.turn !== me) {
          S.aimAngle = +m.a || 0; remotePower = clamp(+m.p || 0, 0, 1);
          if (S.ballInHand && m.cx != null && validCuePos(S, m.cx, m.cy, S.kitchen)) { S.balls[0].x = m.cx; S.balls[0].y = m.cy; }
        }
      } else if (m.t === 'shot') {
        if (phase === 'aim' && S.turn !== me && m.shot) startStrike(m.shot);
      } else if (m.t === 'state') {
        if (phase === 'strike' || phase === 'roll') pendingState = m.s;
        else applyRemote(m.s);
      } else if (m.t === 'again') {
        if (isHost && S.winner != null) { startNew(1 - S.breaker); netSend({ t: 'start', s: ser(S), code: roomCode }); }
      } else if (m.t === 'full') { cleanupNet(); E.status.textContent = 'Room sudah penuh.'; }
      else if (m.t === 'bye') onNetClose();
    }
    function onNetClose() {
      const inGame = mode === 'online' && phase !== 'menu';
      cleanupNet();
      if (inGame) {
        gameToken++; phase = 'over';
        E.ovT.textContent = 'Lawan keluar'; E.ovP.textContent = 'Koneksi dengan lawan terputus.';
        E.again.hidden = true; E.over.hidden = false;
      } else { E.status.textContent = 'Koneksi terputus.'; E.lobby.hidden = true; E.netbox.hidden = false; }
    }

    /* ---------- Loop animasi ---------- */
    function frame(now) {
      raf = 0;
      if (!alive) return;
      if (!root.isConnected) { destroy(); return; }
      raf = requestAnimationFrame(frame);
      let dt = (now - last) / 1000; last = now;
      if (!(dt > 0)) dt = 1 / 60; if (dt > 0.05) dt = 0.05;
      if (phase === 'menu' || !V || !S || E.game.hidden) return;

      // kualitas adaptif agar tetap mulus
      frameAvg = frameAvg * 0.95 + dt * 0.05;
      if (++frameCount > 120 && frameAvg > 1 / 42 && pixelRatio > 1) { pixelRatio = Math.max(1, pixelRatio - 0.5); V.renderer.setPixelRatio(pixelRatio); resize(); frameCount = 0; }

      let alpha = 1;
      if (phase === 'strike') {
        strikeT += dt;
        if (strikeT >= 0.24) {
          applyShot(S, curShot);
          for (let i = 0; i < 16; i++) { prevX[i] = rendX[i] = S.balls[i].x; prevY[i] = rendZ[i] = S.balls[i].y; }
          acc = 0; phase = 'roll'; sfx('cue', curShot.p);
        }
      }
      if (phase === 'roll') {
        acc += dt; let n = 0;
        while (acc >= STEP && n < 60) {
          for (let i = 0; i < 16; i++) { prevX[i] = S.balls[i].x; prevY[i] = S.balls[i].y; }
          stepPhysics(S, STEP, ev); acc -= STEP; n++;
        }
        alpha = clamp(acc / STEP, 0, 1);
        if (ev.sBall > 0.04) sfx('ball', Math.min(1, ev.sBall / 3)); ev.sBall = 0;
        if (ev.sRail > 0.08) sfx('rail', Math.min(1, ev.sRail / 3)); ev.sRail = 0;
        while (pocketIdx < ev.pocketEv.length) {
          const pe = ev.pocketEv[pocketIdx++];
          falls.push({ n: pe.n, k: pe.k, sx: rendX[pe.n], sz: rendZ[pe.n], t: 0 }); sfx('pocket');
        }
      }
      if (phase === 'wait') { waitT += dt; if (waitT > 1 && E.turn.textContent !== 'Sinkron…') updateHUD(); }

      // bidikan (lerp halus untuk lawan/bot)
      const local = isLocalTurn();
      if (phase === 'aim') {
        if (local) aimVis = S.aimAngle;
        else aimVis += angDiff(aimVis, S.aimAngle) * (1 - Math.exp(-dt * (mode === 'bot' ? 4.5 : 14)));
      }
      const tgtPow = phase === 'aim' ? (local ? power : mode === 'bot' ? botPower : remotePower) : powerVis;
      if (phase === 'aim') powerVis += (tgtPow - powerVis) * (1 - Math.exp(-dt * 10));

      paintCtl(local ? power : powerVis);
      if (phase === 'aim' && S.winner == null && !(mode === 'bot' && S.turn === 1)) {
        clock = Math.max(0, clock - dt);
        const ci = Math.ceil(clock);
        if (ci !== lastClockInt) { lastClockInt = ci; E.clk.textContent = ci; if (ci <= 8 && ci > 0 && local) sfx('tick'); }
        const act = S.turn === 0 ? E.p0 : E.p1;
        [E.p0, E.p1].forEach(el => { const av = el.querySelector('.av'); if (el === act) { av.style.setProperty('--tm', (clock / CLOCK_MAX * 100).toFixed(1)); av.classList.toggle('low', clock <= 8); } else { av.style.setProperty('--tm', 100); av.classList.remove('low'); } });
        E.clk.classList.toggle('low', clock <= 8);
        if (clock <= 0 && canInput()) timeoutFoul();
      }
      updateBalls(dt, alpha);
      updateFalls(dt);
      updateCue(dt);
      updateGuide();
      updateCamera(dt);
      V.renderer.render(V.scene, V.camera);

      if (phase === 'roll' && !anyMoving(S) && falls.length === 0) onRest();
    }
    let _q = null, _ax = null;
    function rollMesh(m, dx, dz) {
      const d = Math.sqrt(dx * dx + dz * dz); if (d < 1e-7) return;
      if (!_q) { _q = new T.Quaternion(); _ax = new T.Vector3(); }
      _ax.set(dz / d, 0, -dx / d); _q.setFromAxisAngle(_ax, d / R); m.quaternion.premultiply(_q);
    }
    function updateBalls(dt, alpha) {
      const k = 1 - Math.exp(-dt * 20);
      for (let i = 0; i < 16; i++) {
        const o = S.balls[i], m = V.balls[i];
        if (falls.some(f => f.n === i)) continue;
        if (!o.on) { m.visible = false; continue; }
        if (!m.visible) { rendX[i] = o.x; rendZ[i] = o.y; m.visible = true; m.scale.setScalar(1); }
        let x, z;
        if (phase === 'roll') { x = prevX[i] + (o.x - prevX[i]) * alpha; z = prevY[i] + (o.y - prevY[i]) * alpha; }
        else { x = rendX[i] + (o.x - rendX[i]) * k; z = rendZ[i] + (o.y - rendZ[i]) * k; if (Math.abs(o.x - x) + Math.abs(o.y - z) < 2e-5) { x = o.x; z = o.y; } }
        rollMesh(m, x - rendX[i], z - rendZ[i]);
        rendX[i] = x; rendZ[i] = z; m.position.set(x, R, z);
      }
    }
    function updateFalls(dt) {
      for (let j = falls.length - 1; j >= 0; j--) {
        const f = falls[j], m = V.balls[f.n], p = POCKETS[f.k];
        f.t = Math.min(1, f.t + dt / 0.34);
        const e = 1 - Math.pow(1 - f.t, 3);
        const x = f.sx + (p.x - f.sx) * e, z = f.sz + (p.y - f.sz) * e;
        rollMesh(m, x - rendX[f.n], z - rendZ[f.n]); rendX[f.n] = x; rendZ[f.n] = z;
        m.position.set(x, R - R * 2.3 * f.t * f.t, z);
        if (f.t >= 1) { m.visible = false; falls.splice(j, 1); updateHUD(); }
      }
    }
    function updateCue(dt) {
      const c = S.balls[0];
      const showAim = (phase === 'aim' || phase === 'strike') && c.on && S.winner == null;
      if (phase === 'roll' || phase === 'wait') cueFade = Math.max(0, cueFade - dt / 0.35);
      else if (showAim) cueFade = Math.min(1, cueFade + dt / 0.25);
      else cueFade = Math.max(0, cueFade - dt / 0.25);
      V.cueRoot.visible = cueFade > 0.01;
      if (!V.cueRoot.visible) return;
      V.cueMats.forEach(m => { m.opacity = cueFade; m.depthWrite = cueFade > 0.98; });
      let pull;
      if (phase === 'strike') {
        const back = powerVis * 0.24 + 0.012;
        if (strikeT < 0.11) { const t = strikeT / 0.11; pull = back + 0.035 * Math.sin(t * Math.PI / 2); }
        else { const t = Math.min(1, (strikeT - 0.11) / 0.13); pull = (back + 0.035) * (1 - t * t * t) - 0.006 * t; }
        pullVis = pull;
      } else if (phase === 'roll' || phase === 'wait') { pullVis += (-0.03 - pullVis) * (1 - Math.exp(-dt * 12)); pull = pullVis; }
      else { pullVis += (powerVis * 0.24 + 0.012 - pullVis) * (1 - Math.exp(-dt * 14)); pull = pullVis; }
      if (phase !== 'roll' && phase !== 'wait') V.cueRoot.position.set(rendX[0], R, rendZ[0]);
      V.cueRoot.rotation.y = -aimVis;
      V.cueSlide.position.x = -(R + 0.004 + pull);
    }
    function updateGuide() {
      const c = S.balls[0];
      const show = phase === 'aim' && c.on && S.winner == null;
      V.lineMat.color.setHex(isLocalTurn() ? 0xffffff : 0xfbbf24); V.xMark.visible = false; V.ring.material.color.setHex(0xffffff); V.ghost.material.color.setHex(0xffffff);
      const y = R * 0.3;
      if (!show) { V.lines.forEach(l => { l.visible = false; }); V.ghost.visible = V.ring.visible = false; }
      else {
        const sx = rendX[0], sz = rendZ[0];
        const hit = castAim(aimVis);
        const ex = c.x + hit.dx * hit.t, ez = c.y + hit.dy * hit.t;
        const ox = ex - c.x + sx, oz = ez - c.y + sz;
        setLine(V.lines[0], sx, sz, ox, oz, y, true);
        V.ghost.visible = V.ring.visible = true;
        V.ghost.position.set(ox, R, oz); V.ring.position.set(ox, 0.001, oz);
        if (hit.ball && banFor(S).indexOf(hit.ball.n) >= 0) {
          /* mengarah ke bola lawan: garis merah + tanda X di ujung bidikan, tembakan diblokir */
          V.lineMat.color.setHex(0xef4444); V.ring.material.color.setHex(0xef4444); V.ghost.material.color.setHex(0xef4444);
          V.xMark.position.set(ox, 0.004, oz); V.xMark.visible = true;
        }
        if (hit.ball) {
          const b = hit.ball; let nx = b.x - ex, nz = b.y - ez; const d = Math.hypot(nx, nz) || 1; nx /= d; nz /= d;
          const cosv = hit.dx * nx + hit.dy * nz, L1 = 0.08 + 0.32 * Math.max(0, cosv);
          setLine(V.lines[1], rendX[b.n], rendZ[b.n], rendX[b.n] + nx * L1, rendZ[b.n] + nz * L1, y, true);
          let tx = hit.dx - cosv * nx, tz = hit.dy - cosv * nz; const tl = Math.hypot(tx, tz);
          if (tl > 1e-3) { tx /= tl; tz /= tl; const L2 = 0.05 + 0.2 * tl; setLine(V.lines[2], ox, oz, ox + tx * L2, oz + tz * L2, y, true); }
          else V.lines[2].visible = false;
        } else { V.lines[1].visible = false; V.lines[2].visible = false; }
      }
      const cr = S.callPocket != null && S.winner == null && (phase === 'aim' || phase === 'strike' || phase === 'roll');
      V.callRing.visible = cr;
      if (cr) { const pk = POCKETS[S.callPocket]; V.callRing.position.set(pk.x, 0.002, pk.y); V.callRing.scale.setScalar(1 + 0.08 * Math.sin(performance.now() / 180)); }
      const hr = phase === 'aim' && S.ballInHand && c.on && S.winner == null;
      V.handRing.visible = hr;
      if (hr) { V.handRing.position.set(rendX[0], 0.0012, rendZ[0]); V.handRing.material.opacity = 0.55 + 0.3 * Math.sin(performance.now() / 220); }
    }
    function topDist(aspect, portrait) {
      const t = Math.tan(V.camera.fov * Math.PI / 360);
      const mg = portrait ? 0.17 : 0.115; /* landscape: meja dibuat memenuhi layar */
      const hl = HX + CUSH + mg, hs = HY + CUSH + mg;
      const vh = portrait ? hl : hs, vw = portrait ? hs : hl;
      return Math.max(vh / t, vw / (t * aspect));
    }
    function updateCamera(dt) {
      const cam = V.camera, aspect = cam.aspect, portrait = aspect < 0.95;
      const cx = rendX[0], cz = rendZ[0], dx = Math.cos(aimVis), dz = Math.sin(aimVis);
      let px, py, pz, tx = 0, ty = 0, tz = 0, k;
      const overview = phase === 'roll' || phase === 'wait' || phase === 'over' || !S.balls[0].on;
      if (camMode === 'top') {
        /* Portrait: meja tegak (sisi pemukul di bawah). Landscape: meja mendatar memenuhi layar (sisi pemukul di kiri, segitiga bola di kanan) */
        const d = topDist(aspect, portrait);
        if (portrait) { px = -d * 0.02; py = d; pz = 0; }
        else { px = 0; py = d; pz = d * 0.02; }
        k = 1 - Math.exp(-dt * 5);
      } else if (overview) {
        const back = portrait ? 2.2 : 1.6, h = portrait ? 2.0 : 1.35;
        const ad = Math.atan2(V.camPos.z, V.camPos.x);
        px = Math.cos(ad) * back; pz = Math.sin(ad) * back; py = h; ty = -0.05;
        if (phase === 'over') { const a2 = ad + dt * 0.12; px = Math.cos(a2) * back; pz = Math.sin(a2) * back; }
        k = 1 - Math.exp(-dt * 2.2);
      } else if (phase === 'aim' && S.ballInHand && isLocalTurn()) {
        const back = portrait ? 1.5 : 1.05, h = portrait ? 1.35 : 0.95;
        px = cx - dx * back; pz = cz - dz * back; py = h; tx = cx + dx * 0.45; tz = cz + dz * 0.45;
        k = 1 - Math.exp(-dt * 5);
      } else {
        const back = portrait ? 0.82 : 0.62, h = portrait ? 0.38 : 0.27;
        px = cx - dx * back; pz = cz - dz * back; py = h; tx = cx + dx * 0.5; tz = cz + dz * 0.5;
        k = 1 - Math.exp(-dt * (drag ? 16 : 7));
      }
      V.camPos.x += (px - V.camPos.x) * k; V.camPos.y += (py - V.camPos.y) * k; V.camPos.z += (pz - V.camPos.z) * k;
      V.camTgt.x += (tx - V.camTgt.x) * k; V.camTgt.y += (ty - V.camTgt.y) * k; V.camTgt.z += (tz - V.camTgt.z) * k;
      cam.position.copy(V.camPos); cam.lookAt(V.camTgt);
    }

    function destroy() {
      if (!alive) return;
      alive = false; gameToken++;
      if (raf) cancelAnimationFrame(raf); raf = 0;
      cleanupNet();
      clearTimeout(toastTimer); clearTimeout(holdTimer);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('resize', onWinResize);
      leaveFull();
      if (wrap.parentNode === document.body) wrap.remove();
      if (ro) ro.disconnect(); else window.removeEventListener('resize', resize);
      if (V) {
        V.scene.traverse(o => {
          if (o.geometry) o.geometry.dispose();
          const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
          mats.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
        });
        try { V.renderer.dispose(); V.renderer.forceContextLoss(); } catch (e) { /* */ }
        V = null;
      }
      if (actx) { try { actx.close(); } catch (e) { /* */ } }
    }
    // hentikan saat root dilepas dari halaman (walau tab tidak sedang render)
    const mo = new MutationObserver(() => { if (!root.isConnected) { destroy(); mo.disconnect(); } });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  registerGame({
    id: 'biliar-3d',
    name: 'Biliar 3D',
    desc: 'Biliar 8-ball 3D bergaya arcade: bar kekuatan, efek bola, pilih lubang bola 8, timer giliran. Lawan bot, online, atau 2 pemain.',
    mode: 'Multiplayer',
    badge: '3D',
    icon: 'fa-bowling-ball',
    bg: 'linear-gradient(135deg,#065f46,#0f766e 55%,#1e293b)',
    mount
  });

})();
