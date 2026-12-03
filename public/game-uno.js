/* =====================================================================
   GAME: UNO  (2-6 pemain)
   - Lawan Bot (1-5 bot)
   - Mabar online dengan KODE ROOM (PeerJS / WebRTC, tanpa server sendiri)
     Host membuat room -> teman memasukkan kode -> host (boleh tambah bot) mulai.
   - Aturan: Skip, Reverse, +2, Wild, Wild +4 (hanya jika tak punya warna aktif),
     tarik 1 kartu lalu boleh dimainkan / lewati, teriak UNO! (bisa ditangkap = +2).
   Host adalah "wasit": hanya host yang mengacak & menyimpan kartu; pemain lain
   hanya menerima tampilan tangannya sendiri.
   ===================================================================== */
(function () {
  'use strict';
  if (typeof registerGame !== 'function') return;

  const PEER_URLS = [
    'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js',
    'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'
  ];
  let peerP = null;
  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.async = true; s.onload = () => res();
      s.onerror = () => { s.remove(); rej(new Error('gagal ' + src)); };
      document.head.appendChild(s);
    });
  }
  function loadPeer() {
    if (window.Peer) return Promise.resolve(window.Peer);
    if (!peerP) peerP = (async () => {
      for (const u of PEER_URLS) { try { await loadScript(u); if (window.Peer) return window.Peer; } catch (e) { /* berikutnya */ } }
      peerP = null; throw new Error('PeerJS gagal dimuat');
    })();
    return peerP;
  }

  const PREFIX = 'unorx-v1-', CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const COLORS = ['R', 'Y', 'G', 'B'];
  const CNAME = { R: 'Merah', Y: 'Kuning', G: 'Hijau', B: 'Biru' };
  const SYM = { S: '⊘', R: '⇄', D: '+2', F: '+4', W: 'W' };
  const MAXP = 6, UNO_MS = 3500;

  /* ---------------- Aturan (dipakai host & tampilan) ---------------- */
  function buildDeck() {
    let id = 0; const d = [];
    COLORS.forEach(c => {
      d.push({ id: id++, c, v: '0' });
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'S', 'R', 'D'].forEach(v => { d.push({ id: id++, c, v }); d.push({ id: id++, c, v }); });
    });
    for (let i = 0; i < 4; i++) { d.push({ id: id++, c: 'W', v: 'W' }); d.push({ id: id++, c: 'W', v: 'F' }); }
    return d;
  }
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function canPlay(c, hand, top, color) {
    if (c.v === 'F') return !hand.some(x => x.c === color);
    if (c.c === 'W') return true;
    return c.c === color || c.v === top.v;
  }
  const CSS = `
.uno{--cw:62px;--ch:92px;color:#f4f7f5;font-family:inherit;position:relative}
.uno *{box-sizing:border-box}
.uno [hidden]{display:none!important}
.uno-card-box{border-radius:18px;padding:16px;background:radial-gradient(ellipse at 50% 30%,#0f5a41,#07301f 70%);border:1px solid rgba(255,255,255,.12);box-shadow:0 10px 30px rgba(0,0,0,.35)}
.uno h3{margin:0 0 4px;font-size:1.3rem;font-weight:800}
.uno .u-mu{color:#b8d6c8;font-size:.82rem;line-height:1.45}
.uno .u-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px}
.uno .u-in{flex:1;min-width:120px;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.3);color:#fff;font:inherit;text-transform:none}
.uno .u-in.code{text-transform:uppercase;letter-spacing:.25em;text-align:center;font-weight:800}
.uno .u-btn{padding:10px 16px;border-radius:12px;border:0;font:700 .9rem inherit;font-family:inherit;cursor:pointer;color:#fff;background:linear-gradient(135deg,#e53935,#f59e0b);box-shadow:0 3px 0 rgba(0,0,0,.35)}
.uno .u-btn:active{transform:translateY(2px);box-shadow:none}
.uno .u-btn.alt{background:linear-gradient(135deg,#1e88e5,#43a047)}
.uno .u-btn.gh{background:rgba(255,255,255,.14);box-shadow:none}
.uno .u-btn:disabled{opacity:.45;cursor:not-allowed}
.uno .u-sec{margin-top:16px;font-size:.72rem;letter-spacing:.14em;text-transform:uppercase;color:#8fe0b5;font-weight:700}
.uno .u-status{margin-top:10px;min-height:1.2em;font-size:.85rem;color:#ffd54f}
.uno .u-code{font-size:2.2rem;font-weight:800;letter-spacing:.3em;text-align:center;padding:10px;border-radius:14px;background:rgba(0,0,0,.3);margin:10px 0}
.uno .u-pl{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:6px}
.uno .u-pl li{display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border-radius:10px;background:rgba(255,255,255,.08);font-weight:600}
.uno .u-pl li small{color:#9dd9b8;font-weight:500}
/* kartu */
.uc{width:var(--cw);height:var(--ch);border-radius:10px;background:#fff;padding:4px;flex:0 0 auto;position:relative;user-select:none;box-shadow:0 3px 8px rgba(0,0,0,.45);transition:transform .15s,opacity .15s}
.uc i{display:flex;position:absolute;inset:4px;border-radius:7px;align-items:center;justify-content:center;font-style:normal;color:#fff;font-weight:900;overflow:hidden}
.uc i::before{content:"";position:absolute;width:78%;height:60%;background:rgba(255,255,255,.92);border-radius:50%;transform:rotate(-24deg)}
.uc b{position:relative;font-size:calc(var(--cw)*.46);text-shadow:0 2px 0 rgba(0,0,0,.35);z-index:1}
.uc em{position:absolute;font-style:normal;font-size:calc(var(--cw)*.2);font-weight:800;color:#fff;z-index:2;text-shadow:0 1px 1px rgba(0,0,0,.4)}
.uc em.tl{top:4px;left:6px}.uc em.br{bottom:4px;right:6px;transform:rotate(180deg)}
.uc.R i{background:#e53935}.uc.Y i{background:#fbc02d}.uc.G i{background:#43a047}.uc.B i{background:#1e88e5}
.uc.W i{background:conic-gradient(#e53935 0 25%,#fbc02d 0 50%,#43a047 0 75%,#1e88e5 0)}
.uc.R b{color:#e53935;text-shadow:none}.uc.Y b{color:#e0a000;text-shadow:none}.uc.G b{color:#2e7d32;text-shadow:none}.uc.B b{color:#1565c0;text-shadow:none}
.uc.W b{color:#111;text-shadow:none}
.uc.back i{background:#111}.uc.back i::before{background:#e53935;width:72%;height:48%}
.uc.back b{color:#ffeb3b;font-size:calc(var(--cw)*.28);text-shadow:0 2px 0 #000;transform:rotate(-24deg)}
.uc.sm{--cw:26px;--ch:38px;border-radius:5px;padding:2px;box-shadow:0 1px 3px rgba(0,0,0,.5)}
.uc.sm i{inset:2px;border-radius:3px}.uc.sm i::before{display:none}.uc.sm b{display:none}.uc.sm em{display:none}
/* meja */
.uno-top{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
.uno-opp{min-width:96px;padding:8px 10px;border-radius:12px;background:rgba(0,0,0,.28);border:2px solid transparent;text-align:center;transition:all .2s}
.uno-opp.turn{border-color:#ffd54f;box-shadow:0 0 18px rgba(255,213,79,.55);background:rgba(255,213,79,.1)}
.uno-opp .n{font-weight:700;font-size:.82rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:110px}
.uno-opp .c{display:flex;justify-content:center;align-items:center;gap:6px;margin-top:4px;font-size:.78rem;color:#b8d6c8}
.uno-opp .c .uc.sm{margin-right:-14px}
.uno-opp .tag{display:inline-block;margin-top:3px;padding:1px 8px;border-radius:99px;background:#e53935;color:#fff;font-size:.68rem;font-weight:800;animation:unopulse .8s infinite}
@keyframes unopulse{50%{transform:scale(1.12)}}
.uno-mid{display:flex;align-items:center;justify-content:center;gap:22px;margin:18px 0 10px;min-height:var(--ch)}
.uno-mid .dk{cursor:pointer;position:relative}
.uno-mid .dk.can{animation:unobob 1s infinite}
@keyframes unobob{50%{transform:translateY(-6px)}}
.uno-mid .dk small{position:absolute;bottom:-18px;left:0;right:0;text-align:center;color:#b8d6c8;font-size:.7rem}
.uno-disc{position:relative;padding:6px;border-radius:16px;border:4px solid var(--ring,#888);box-shadow:0 0 22px var(--ring,#888);transition:border-color .3s,box-shadow .3s}
.uno-dir{font-size:1.6rem;opacity:.8;transition:transform .4s}
.uno-colname{position:absolute;top:-12px;left:50%;transform:translateX(-50%);padding:1px 10px;border-radius:99px;background:var(--ring,#888);color:#111;font-size:.68rem;font-weight:800}
.uno-msg{text-align:center;min-height:1.5em;font-size:.9rem;color:#e8f5e9;margin:14px 0 4px;font-weight:600}
.uno-msg.mine{color:#ffd54f}
.uno-acts{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;min-height:44px;margin-bottom:6px}
.uno-hand{display:flex;overflow-x:auto;padding:16px 6px 8px;scrollbar-width:thin}
.uno-hand .uc{margin-left:-16px;cursor:pointer;opacity:.5;transform:translateY(8px)}
.uno-hand .uc:first-child{margin-left:0}
.uno-hand.mine .uc.ok{opacity:1;transform:translateY(-8px)}
.uno-hand.mine .uc.ok:hover{transform:translateY(-16px)}
.uno-hand .uc.ok.pend{outline:3px solid #ffd54f}
.uno-over,.uno-pick{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:rgba(0,10,6,.82);border-radius:18px;text-align:center;padding:16px}
.uno-pick .cols{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.uno-pick .cols button{width:92px;height:62px;border-radius:14px;border:3px solid #fff;font-weight:800;color:#fff;cursor:pointer;font-family:inherit}
@media(max-width:520px){.uno{--cw:54px;--ch:80px}.uno-mid{gap:14px}}
`;

  function mount(root) {
    if (!document.getElementById('uno-css')) { const st = document.createElement('style'); st.id = 'uno-css'; st.textContent = CSS; document.head.appendChild(st); }
    const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    let myName = '';
    try { myName = localStorage.getItem('uno-name') || ''; } catch (e) { /* */ }
    if (!myName) myName = 'Pemain' + (100 + Math.floor(Math.random() * 900));

    root.innerHTML = `
<div class="uno"><div class="uno-card-box">
  <div data-r="menu">
    <h3>UNO</h3>
    <p class="u-mu">Habiskan kartumu duluan! Main lawan bot atau mabar online dengan kode room (2-6 pemain).</p>
    <div class="u-row"><input class="u-in" data-r="name" maxlength="14" placeholder="Namamu"></div>
    <div class="u-sec">Lawan Bot</div>
    <div class="u-row"><select class="u-in" data-r="nbots"><option value="1">1 bot</option><option value="2">2 bot</option><option value="3" selected>3 bot</option><option value="4">4 bot</option><option value="5">5 bot</option></select><button type="button" class="u-btn" data-r="solo">Mulai</button></div>
    <div class="u-sec">Mabar Online (kode room)</div>
    <div class="u-row"><button type="button" class="u-btn alt" data-r="host">Buat Room</button></div>
    <div class="u-row"><input class="u-in code" data-r="code" maxlength="6" placeholder="KODE"><button type="button" class="u-btn alt" data-r="join">Gabung</button></div>
    <div class="u-status" data-r="status"></div>
  </div>
  <div data-r="lobby" hidden>
    <h3>Ruang Tunggu</h3>
    <p class="u-mu" data-r="lhint">Bagikan kode ini ke temanmu:</p>
    <div class="u-code" data-r="lcode">------</div>
    <div class="u-row" data-r="lcopyrow"><button type="button" class="u-btn gh" data-r="copy">Salin kode</button></div>
    <ul class="u-pl" data-r="plist"></ul>
    <div class="u-row" data-r="hostctl"><button type="button" class="u-btn gh" data-r="addbot">+ Bot</button><button type="button" class="u-btn" data-r="start">Mulai Game</button></div>
    <div class="u-row"><button type="button" class="u-btn gh" data-r="leave1">Keluar</button></div>
    <div class="u-status" data-r="lstatus"></div>
  </div>
  <div data-r="game" hidden>
    <div class="uno-top" data-r="opps"></div>
    <div class="uno-mid">
      <div class="dk" data-r="deck"></div>
      <div class="uno-dir" data-r="dir">↻</div>
      <div class="uno-disc" data-r="disc"><span class="uno-colname" data-r="colname"></span><div data-r="topc"></div></div>
    </div>
    <div class="uno-msg" data-r="msg"></div>
    <div class="uno-acts" data-r="acts"></div>
    <div class="uno-hand" data-r="hand"></div>
    <div class="u-row" style="justify-content:center"><button type="button" class="u-btn gh" data-r="leave2">Keluar</button></div>
    <div class="uno-pick" data-r="pick" hidden><b>Pilih warna</b><div class="cols"></div></div>
    <div class="uno-over" data-r="over" hidden><h3 data-r="ovt"></h3><p class="u-mu" data-r="ovp"></p><div class="u-row"><button type="button" class="u-btn" data-r="again">Main Lagi</button><button type="button" class="u-btn gh" data-r="leave3">Menu</button></div></div>
  </div>
</div></div>`;
    const E = {};
    root.querySelectorAll('[data-r]').forEach(el => { E[el.dataset.r] = el; });
    E.name.value = myName;
    const HEXC = { R: '#e53935', Y: '#fbc02d', G: '#43a047', B: '#1e88e5' };
    E.pick.querySelector('.cols').innerHTML = COLORS.map(c => `<button type="button" data-c="${c}" style="background:${HEXC[c]};${c === 'Y' ? 'color:#222' : ''}">${CNAME[c]}</button>`).join('');

    let alive = true, peer = null, isHost = false, roomCode = '', joinTimer = 0, botTimer = 0, unoTimer = 0, viewTimer = 0;
    let P = [];           // pemain (khusus host): {name, bot, conn, score}
    let G = null;         // state permainan (khusus host)
    let started = false, V = null, myConn = null, myPid = 0, pendingWild = null, wasOver = false;

    const show = which => { ['menu', 'lobby', 'game'].forEach(k => { E[k].hidden = k !== which; }); };
    const nm = () => { myName = (E.name.value || '').trim().slice(0, 14) || myName; try { localStorage.setItem('uno-name', myName); } catch (e) { /* */ } return myName; };

    /* ================= HOST: mesin permainan ================= */
    const top = () => G.discard[G.discard.length - 1];
    const nPl = () => P.length;
    const nextIdx = () => ((G.turn + G.dir) % nPl() + nPl()) % nPl();
    function drawCards(pid, n) {
      for (let i = 0; i < n; i++) {
        if (!G.deck.length) {
          const t = G.discard.pop(); G.deck = shuffle(G.discard); G.discard = [t];
          if (!G.deck.length) return;
        }
        G.hands[pid].push(G.deck.pop());
      }
    }
    function startRound() {
      clearTimeout(botTimer); clearTimeout(unoTimer);
      const deck = shuffle(buildDeck());
      G = { deck, discard: [], hands: P.map(() => []), color: 'R', dir: 1, turn: Math.floor(Math.random() * nPl()), pending: null, uno: null, winner: null, log: 'Game dimulai!' };
      for (let r = 0; r < 7; r++) for (let i = 0; i < nPl(); i++) G.hands[i].push(G.deck.pop());
      let first = G.deck.pop();
      while (!/^[0-9]$/.test(first.v)) { G.deck.unshift(first); first = G.deck.pop(); }
      G.discard.push(first); G.color = first.c;
      started = true; broadcast();
    }
    function advance(skip) { const n = nPl(); G.turn = (((G.turn + G.dir * (1 + skip)) % n) + n) % n; }
    function doPlay(pid, id, col) {
      if (!G || G.winner != null || G.turn !== pid) return;
      const h = G.hands[pid], i = h.findIndex(c => c.id === id); if (i < 0) return;
      if (G.pending && G.pending.id !== id) return;
      const c = h[i]; if (!canPlay(c, h, top(), G.color)) return;
      if (c.c === 'W' && !COLORS.includes(col)) return;
      h.splice(i, 1); G.discard.push(c); G.color = c.c === 'W' ? col : c.c; G.pending = null; G.uno = null; clearTimeout(unoTimer);
      const who = P[pid].name, desc = (c.c === 'W' ? (c.v === 'F' ? 'Wild +4' : 'Wild') + ' → ' + CNAME[col] : CNAME[c.c] + ' ' + (SYM[c.v] && c.v !== 'D' && c.v !== 'F' ? { S: 'Skip', R: 'Reverse' }[c.v] : c.v === 'D' ? '+2' : c.v));
      G.log = who + ' main ' + desc;
      if (!h.length) {
        G.winner = pid; P[pid].score = (P[pid].score || 0) + 1; G.log = who + ' menang!';
        broadcast(); return;
      }
      if (h.length === 1) {
        G.uno = { pid, called: false, until: Date.now() + UNO_MS };
        unoTimer = setTimeout(() => { if (G && G.uno) { G.uno = null; broadcast(); } }, UNO_MS + 100);
        if (P[pid].bot && Math.random() < .8) setTimeout(() => { if (G && G.uno && G.uno.pid === pid) { G.uno.called = true; G.log = who + ' teriak UNO!'; broadcast(); } }, 500 + Math.random() * 700);
      }
      let skip = 0;
      if (c.v === 'S') skip = 1;
      else if (c.v === 'R') { G.dir *= -1; if (nPl() === 2) skip = 1; }
      else if (c.v === 'D') { drawCards(nextIdx(), 2); skip = 1; }
      else if (c.v === 'F') { drawCards(nextIdx(), 4); skip = 1; }
      advance(skip); broadcast();
    }
    function doDraw(pid) {
      if (!G || G.winner != null || G.turn !== pid || G.pending) return;
      G.uno = null; drawCards(pid, 1);
      const h = G.hands[pid], c = h[h.length - 1];
      G.log = P[pid].name + ' menarik kartu';
      if (c && canPlay(c, h, top(), G.color)) G.pending = { pid, id: c.id }; else advance(0);
      broadcast();
    }
    function doPass(pid) {
      if (!G || G.turn !== pid || !G.pending || G.pending.pid !== pid) return;
      G.pending = null; advance(0); G.log = P[pid].name + ' melewati giliran'; broadcast();
    }
    function doUno(pid) { if (G && G.uno && G.uno.pid === pid && !G.uno.called) { G.uno.called = true; G.log = P[pid].name + ' teriak UNO!'; broadcast(); } }
    function doCatch(by) {
      if (!G || !G.uno || G.uno.called || G.uno.pid === by || Date.now() > G.uno.until) return;
      const v = G.uno.pid; drawCards(v, 2); G.uno = null; clearTimeout(unoTimer);
      G.log = P[by].name + ' menangkap ' + P[v].name + ' lupa UNO! (+2 kartu)'; broadcast();
    }
    function onAct(pid, m) {
      if (!m || pid < 0 || !G) return;
      if (m.a === 'play') doPlay(pid, +m.card, m.color);
      else if (m.a === 'draw') doDraw(pid);
      else if (m.a === 'pass') doPass(pid);
      else if (m.a === 'uno') doUno(pid);
      else if (m.a === 'catch') doCatch(pid);
      else if (m.a === 'again' && pid === 0 && G.winner != null) startRound();
    }
    function botMove() {
      if (!alive || !G || G.winner != null || !P[G.turn] || !P[G.turn].bot) return;
      const pid = G.turn, h = G.hands[pid];
      const pickColor = () => { const cnt = { R: 0, Y: 0, G: 0, B: 0 }; h.forEach(c => { if (cnt[c.c] != null) cnt[c.c]++; }); return COLORS.slice().sort((a, b) => cnt[b] - cnt[a] || Math.random() - .5)[0]; };
      let card = null;
      if (G.pending) card = h.find(c => c.id === G.pending.id);
      else {
        const ok = h.filter(c => canPlay(c, h, top(), G.color));
        if (ok.length) {
          const cnt = { R: 0, Y: 0, G: 0, B: 0 }; h.forEach(c => { if (cnt[c.c] != null) cnt[c.c]++; });
          const sc = c => (c.c === 'W' ? -3 : cnt[c.c]) + (/[SRDF]/.test(c.v) ? 2 : 0) + (c.v === 'F' ? -4 : 0) + Math.random();
          card = ok.sort((a, b) => sc(b) - sc(a))[0];
          if (h.length > 2 && card.c === 'W' && ok.some(c => c.c !== 'W')) card = ok.filter(c => c.c !== 'W')[0];
        }
      }
      if (card) doPlay(pid, card.id, card.c === 'W' ? pickColor() : undefined); else doDraw(pid);
    }
    function scheduleBot() {
      clearTimeout(botTimer);
      if (G && G.winner == null && P[G.turn] && P[G.turn].bot) botTimer = setTimeout(botMove, 1000 + Math.random() * 800);
    }

    /* ---- tampilan per pemain + siaran ---- */
    function viewFor(pid) {
      return {
        t: 'view', me: pid,
        players: P.map((p, i) => ({ name: p.name, bot: p.bot, n: G.hands[i].length, score: p.score || 0 })),
        hand: G.hands[pid], top: top(), color: G.color, dir: G.dir, turn: G.turn, deckN: G.deck.length,
        pending: G.pending && G.pending.pid === pid ? G.pending.id : null, winner: G.winner, log: G.log,
        uno: G.uno ? { pid: G.uno.pid, called: G.uno.called, ms: Math.max(0, G.uno.until - Date.now()) } : null
      };
    }
    function broadcast() {
      P.forEach((p, i) => { if (p.conn && p.conn.open) { try { p.conn.send(viewFor(i)); } catch (e) { /* */ } } });
      applyView(viewFor(0)); scheduleBot();
    }
    function lobbyBroadcast() {
      const pl = P.map(p => ({ name: p.name, bot: p.bot }));
      P.forEach((p, i) => { if (p.conn && p.conn.open) { try { p.conn.send({ t: 'lobby', players: pl, you: i }); } catch (e) { /* */ } } });
      renderLobby(pl);
    }

    /* ================= Jaringan ================= */
    function cleanupNet() {
      clearTimeout(joinTimer);
      try { P.forEach(p => { if (p.conn) { try { p.conn.send({ t: 'bye' }); } catch (e) { /* */ } } }); } catch (e) { /* */ }
      try { if (myConn) myConn.close(); } catch (e) { /* */ }
      try { if (peer) peer.destroy(); } catch (e) { /* */ }
      peer = null; myConn = null;
    }
    function genCode() { let s = ''; for (let i = 0; i < 6; i++) s += CODE_CH[Math.floor(Math.random() * CODE_CH.length)]; return s; }
    function toMenu(msg) {
      clearTimeout(botTimer); clearTimeout(unoTimer); clearTimeout(viewTimer);
      cleanupNet(); P = []; G = null; V = null; started = false; isHost = false; roomCode = '';
      E.over.hidden = true; E.pick.hidden = true; show('menu'); E.status.textContent = msg || '';
    }
    async function hostRoom() {
      nm(); E.status.textContent = 'Menyiapkan room…';
      try { await loadPeer(); } catch (e) { E.status.textContent = 'Gagal memuat modul online. Cek koneksi internet.'; return; }
      if (!alive) return;
      isHost = true; started = false; P = [{ name: myName, bot: false, conn: null, score: 0 }]; let tries = 0;
      const open = () => {
        roomCode = genCode();
        const p = new window.Peer(PREFIX + roomCode, { debug: 0 }); peer = p;
        p.on('open', () => {
          if (peer !== p) return;
          window.dispatchEvent(new CustomEvent('ryntax:game-room', { detail: { code: roomCode, game: 'uno' } }));
          show('lobby'); E.lcode.textContent = roomCode; E.hostctl.hidden = false; E.lcopyrow.hidden = false; E.lhint.textContent = 'Bagikan kode ini ke temanmu:'; lobbyBroadcast();
        });
        p.on('connection', c => hostConn(c));
        p.on('error', err => {
          if (peer !== p) return;
          if (err.type === 'unavailable-id' && tries++ < 4) { p.destroy(); open(); } else netError(err);
        });
        p.on('disconnected', () => { try { if (peer === p && !p.destroyed) p.reconnect(); } catch (e) { /* */ } });
      };
      open();
    }
    function hostConn(c) {
      let joined = false;
      c.on('data', m => {
        if (!m || typeof m !== 'object') return;
        if (m.t === 'join' && !joined) {
          if (started) { c.send({ t: 'full', why: 'Game sudah dimulai.' }); setTimeout(() => c.close(), 400); return; }
          if (P.length >= MAXP) { c.send({ t: 'full', why: 'Room penuh.' }); setTimeout(() => c.close(), 400); return; }
          joined = true;
          let name = String(m.name || 'Tamu').slice(0, 14) || 'Tamu';
          if (P.some(p => p.name === name)) name += ' ' + (P.length + 1);
          P.push({ name, bot: false, conn: c, score: 0 }); lobbyBroadcast();
        } else if (m.t === 'act' && joined) onAct(P.findIndex(p => p.conn === c), m);
      });
      c.on('close', () => {
        const i = P.findIndex(p => p.conn === c); if (i < 0) return;
        if (!started) { P.splice(i, 1); lobbyBroadcast(); }
        else { P[i].conn = null; P[i].bot = true; P[i].name += ' (bot)'; if (G) { G.log = P[i].name + ' keluar, digantikan bot'; broadcast(); } }
      });
      c.on('error', () => { /* ditangani close */ });
    }
    async function joinRoom() {
      nm();
      const code = String(E.code.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length < 4) { E.status.textContent = 'Masukkan kode room dari temanmu.'; return; }
      E.status.textContent = 'Menghubungkan…';
      try { await loadPeer(); } catch (e) { E.status.textContent = 'Gagal memuat modul online. Cek koneksi internet.'; return; }
      if (!alive) return;
      isHost = false; roomCode = code; started = false;
      const p = new window.Peer({ debug: 0 }); peer = p;
      p.on('open', () => {
        if (peer !== p) return;
        const c = p.connect(PREFIX + code, { reliable: true }); myConn = c;
        c.on('open', () => { clearTimeout(joinTimer); c.send({ t: 'join', name: myName }); });
        c.on('data', clientMsg);
        c.on('close', () => { if (myConn === c) onHostGone(); });
        c.on('error', () => { /* */ });
        joinTimer = setTimeout(() => { if (!c.open) { toMenu('Room tidak merespons. Cek kodenya.'); } }, 15000);
      });
      p.on('error', err => { if (peer === p) netError(err); });
    }
    function clientMsg(m) {
      if (!m || typeof m !== 'object') return;
      if (m.t === 'lobby') {
        window.dispatchEvent(new CustomEvent('ryntax:game-room', { detail: { code: roomCode, game: 'uno' } }));
        myPid = m.you; if (!started) { show('lobby'); E.lcode.textContent = roomCode; E.hostctl.hidden = true; E.lcopyrow.hidden = true; E.lhint.textContent = 'Terhubung! Menunggu host memulai…'; renderLobby(m.players); }
      } else if (m.t === 'view') { started = true; applyView(m); }
      else if (m.t === 'full') toMenu(m.why || 'Tidak bisa bergabung.');
      else if (m.t === 'bye') onHostGone();
    }
    function onHostGone() {
      if (started) { E.ovt.textContent = 'Terputus'; E.ovp.textContent = 'Koneksi dengan host terputus.'; E.again.hidden = true; E.over.hidden = false; try { if (peer) peer.destroy(); } catch (e) { /* */ } peer = null; myConn = null; }
      else toMenu('Host menutup room.');
    }
    function netError(err) {
      const t = err && err.type;
      toMenu(t === 'peer-unavailable' ? 'Kode room tidak ditemukan.' : (t === 'network' || t === 'server-error' || t === 'socket-error') ? 'Koneksi ke server gagal. Coba lagi.' : 'Koneksi gagal (' + (t || 'error') + ').');
    }
    function send(m) {
      if (isHost) onAct(0, m); else if (myConn && myConn.open) myConn.send(Object.assign({ t: 'act' }, m));
    }

    /* ================= Tampilan ================= */
    function cardHTML(c, extra) {
      const s = SYM[c.v] || c.v;
      return `<div class="uc ${c.c} ${extra || ''}" data-id="${c.id}"><i><b>${s}</b></i><em class="tl">${s}</em><em class="br">${s}</em></div>`;
    }
    const backHTML = '<div class="uc back"><i><b>UNO</b></i></div>';
    function renderLobby(pl) {
      E.plist.innerHTML = pl.map((p, i) => `<li><span>${esc(p.name)}</span><small>${i === 0 ? 'Host' : p.bot ? 'Bot' : 'Pemain'}</small></li>`).join('');
      if (isHost) { E.start.disabled = pl.length < 2; E.addbot.disabled = pl.length >= MAXP; E.lstatus.textContent = pl.length < 2 ? 'Butuh minimal 2 pemain — tambahkan bot atau tunggu teman.' : pl.length + ' pemain siap.'; }
      else E.lstatus.textContent = pl.length + ' pemain di room.';
    }
    function applyView(v) {
      V = v; V._at = Date.now(); myPid = v.me;
      show('game'); render();
      clearTimeout(viewTimer);
      if (v.uno && v.uno.ms > 0) viewTimer = setTimeout(() => { if (alive && V === v) render(); }, v.uno.ms + 60);
    }
    function unoActive() { return !!(V && V.uno && Date.now() - V._at < V.uno.ms); }
    function render() {
      if (!V || !alive) return;
      const me = V.me, myTurn = V.turn === me && V.winner == null;
      E.opps.innerHTML = V.players.map((p, i) => {
        if (i === me) return '';
        const n = Math.min(p.n, 4);
        return `<div class="uno-opp ${V.turn === i && V.winner == null ? 'turn' : ''}"><div class="n">${esc(p.name)}${p.bot ? ' 🤖' : ''}</div><div class="c"><span style="display:inline-flex;padding-right:14px">${'<div class="uc back sm"><i></i></div>'.repeat(n)}</span><b>${p.n}</b></div>${p.n === 1 ? '<span class="tag">UNO!</span>' : ''}</div>`;
      }).join('');
      E.deck.innerHTML = backHTML + `<small>${V.deckN} kartu</small>`;
      E.deck.classList.toggle('can', myTurn && !V.pending);
      E.topc.innerHTML = cardHTML(V.top);
      E.disc.style.setProperty('--ring', HEXC[V.color]);
      E.colname.textContent = CNAME[V.color];
      E.dir.textContent = V.dir === 1 ? '↻' : '↺';
      E.msg.textContent = V.winner != null ? V.log : (myTurn ? (V.pending ? 'Kartu tarikanmu bisa dimainkan — mainkan atau lewati.' : 'Giliranmu!') : 'Giliran ' + V.players[V.turn].name + '…');
      E.msg.classList.toggle('mine', myTurn);
      // tombol aksi
      let acts = '';
      if (myTurn && V.pending) acts += '<button type="button" class="u-btn gh" data-a="pass">Lewati</button>';
      if (unoActive() && !V.uno.called) acts += V.uno.pid === me ? '<button type="button" class="u-btn" data-a="uno">UNO!</button>' : `<button type="button" class="u-btn" data-a="catch">Tangkap ${esc(V.players[V.uno.pid].name)}!</button>`;
      E.acts.innerHTML = acts || '<span class="u-mu">' + esc(V.log || '') + '</span>';
      // tangan
      const order = { R: 0, Y: 1, G: 2, B: 3, W: 4 };
      const hand = V.hand.slice().sort((a, b) => order[a.c] - order[b.c] || String(a.v).localeCompare(String(b.v)));
      E.hand.classList.toggle('mine', myTurn);
      E.hand.innerHTML = hand.map(c => cardHTML(c, (myTurn && (!V.pending || V.pending === c.id) && canPlay(c, V.hand, V.top, V.color)) ? 'ok' + (V.pending === c.id ? ' pend' : '') : '')).join('');
      // game selesai
      if (V.winner != null) {
        const won = V.winner === me;
        E.ovt.textContent = won ? '🎉 Kamu menang!' : V.players[V.winner].name + ' menang';
        E.ovp.innerHTML = V.players.map(p => esc(p.name) + ': ' + p.score + ' menang').join(' · ');
        E.again.hidden = !isHost && false; E.again.textContent = isHost ? 'Main Lagi' : 'Tunggu host…'; E.again.disabled = !isHost && true;
        E.over.hidden = false; wasOver = true;
      } else if (wasOver) { E.over.hidden = true; wasOver = false; }
    }

    /* ================= Event ================= */
    E.hand.addEventListener('click', e => {
      const el = e.target.closest('.uc.ok'); if (!el || !V) return;
      const id = +el.dataset.id, c = V.hand.find(x => x.id === id); if (!c) return;
      if (c.c === 'W') { pendingWild = id; E.pick.hidden = false; } else send({ a: 'play', card: id });
    });
    E.pick.addEventListener('click', e => {
      const b = e.target.closest('button[data-c]'); if (!b) return;
      E.pick.hidden = true; if (pendingWild != null) send({ a: 'play', card: pendingWild, color: b.dataset.c }); pendingWild = null;
    });
    E.deck.addEventListener('click', () => { if (V && V.turn === V.me && !V.pending && V.winner == null) send({ a: 'draw' }); });
    E.acts.addEventListener('click', e => { const b = e.target.closest('button[data-a]'); if (b) send({ a: b.dataset.a }); });
    E.solo.addEventListener('click', () => {
      nm(); isHost = true; const n = +E.nbots.value || 3;
      P = [{ name: myName, bot: false, conn: null, score: 0 }];
      for (let i = 0; i < n; i++) P.push({ name: ['Rani', 'Budi', 'Sari', 'Dimas', 'Tika'][i] || 'Bot' + (i + 1), bot: true, conn: null, score: 0 });
      startRound();
    });
    E.host.addEventListener('click', hostRoom);
    E.join.addEventListener('click', joinRoom);
    E.code.addEventListener('keydown', e => { if (e.key === 'Enter') joinRoom(); });
    E.copy.addEventListener('click', () => { try { navigator.clipboard.writeText(roomCode); E.copy.textContent = 'Tersalin!'; setTimeout(() => { E.copy.textContent = 'Salin kode'; }, 1400); } catch (e) { /* */ } });
    E.addbot.addEventListener('click', () => { if (isHost && !started && P.length < MAXP) { P.push({ name: ['Rani', 'Budi', 'Sari', 'Dimas', 'Tika'][P.filter(p => p.bot).length % 5], bot: true, conn: null, score: 0 }); lobbyBroadcast(); } });
    E.start.addEventListener('click', () => { if (isHost && P.length >= 2) startRound(); });
    E.again.addEventListener('click', () => { if (isHost) send({ a: 'again' }); });
    [E.leave1, E.leave2, E.leave3].forEach(b => b.addEventListener('click', () => toMenu('')));

    function destroy() {
      if (!alive) return; alive = false;
      clearTimeout(botTimer); clearTimeout(unoTimer); clearTimeout(viewTimer); clearTimeout(joinTimer);
      cleanupNet();
    }
    const mo = new MutationObserver(() => { if (!root.isConnected) { destroy(); mo.disconnect(); } });
    mo.observe(document.body, { childList: true, subtree: true });
    show('menu');
  }

  registerGame({
    id: 'uno',
    name: 'UNO',
    desc: 'Kartu UNO klasik 2-6 pemain: lawan bot atau mabar online dengan kode room. Ada Skip, Reverse, +2, Wild +4, dan teriak UNO!',
    mode: 'Multiplayer',
    badge: 'Mabar',
    icon: 'fa-clone',
    bg: 'linear-gradient(135deg,#dc2626,#f59e0b 50%,#2563eb)',
    mount
  });
})();
