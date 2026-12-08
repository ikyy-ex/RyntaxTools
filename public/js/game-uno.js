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
  const MAPS = [['red', 'Klasik Merah'], ['island', 'Pulau Hijau'], ['party', 'Pesta Ungu'], ['night', 'Kota Malam'], ['snow', 'Salju Biru']];
  const BOT_EM = ['\u{1F60E}', '\u{1F920}', '\u{1F98A}', '\u{1F431}', '\u{1F43C}', '\u{1F981}'];
  const BOT_NAMES = ['Rani', 'Budi', 'Sari', 'Dimas', 'Tika'];

  /* ---------------- Efek suara (WebAudio, tanpa file) ---------------- */
  const SFX = (function () {
    let ac = null, on = true;
    try { on = localStorage.getItem('uno-snd') !== '0'; } catch (e) { /* */ }
    function ctx() {
      if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
      if (ac.state === 'suspended') { try { ac.resume(); } catch (e) { /* */ } }
      return ac;
    }
    function tone(f, t0, d, type, vol, f2) {
      const a = ctx(); if (!a || !on) return;
      const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + t0;
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || .2, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + .05);
    }
    function noise(t0, d, vol, f0, f1) {
      const a = ctx(); if (!a || !on) return;
      const len = Math.max(1, Math.floor(a.sampleRate * d)), buf = a.createBuffer(1, len, a.sampleRate), ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = a.createBufferSource(); src.buffer = buf;
      const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = .9; const t = a.currentTime + t0;
      bp.frequency.setValueAtTime(f0 || 2500, t); if (f1) bp.frequency.exponentialRampToValueAtTime(f1, t + d);
      const g = a.createGain(); g.gain.value = vol || .25;
      src.connect(bp); bp.connect(g); g.connect(a.destination); src.start(t);
    }
    const api = {
      get on() { return on; },
      set(v) { on = !!v; try { localStorage.setItem('uno-snd', on ? '1' : '0'); } catch (e) { /* */ } if (on) { ctx(); api.click(); } },
      unlock() { ctx(); },
      click() { tone(660, 0, .07, 'triangle', .14); },
      swish() { noise(0, .13, .18, 3200, 1400); },
      deal() { noise(0, .09, .12, 3600, 1800); tone(220, 0, .05, 'square', .03); },
      play() { noise(0, .12, .2, 2800, 1200); tone(150, .07, .1, 'sine', .3, 70); },
      draw() { noise(0, .16, .2, 2200, 3600); },
      skip() { api.play(); tone(520, .08, .12, 'square', .1, 300); tone(300, .2, .18, 'square', .1, 160); },
      reverse() { api.play(); tone(300, .08, .3, 'triangle', .16, 900); tone(900, .38, .2, 'triangle', .12, 400); },
      plus2() { api.play(); tone(180, .08, .16, 'sawtooth', .12); tone(140, .22, .22, 'sawtooth', .13); },
      plus4() { api.play(); [0, .12, .24, .36].forEach((d, i) => tone(240 - i * 25, .08 + d, .2, 'sawtooth', .13)); tone(70, .5, .5, 'sine', .3, 40); },
      wild() { api.play(); [523, 659, 784, 1046].forEach((f, i) => tone(f, .08 + i * .07, .2, 'triangle', .14)); },
      turn() { tone(880, 0, .12, 'sine', .16); tone(1175, .1, .16, 'sine', .14); },
      uno() { [392, 523, 659].forEach((f, i) => tone(f, i * .09, .22, 'square', .1)); tone(784, .3, .35, 'square', .1); say('UNO!'); },
      catch() { tone(900, 0, .1, 'square', .14, 300); tone(300, .12, .22, 'sawtooth', .14, 120); },
      win() { [523, 659, 784, 659, 784, 1046].forEach((f, i) => tone(f, i * .13, .24, 'triangle', .2)); tone(1318, .8, .5, 'triangle', .2); },
      lose() { [392, 349, 311, 262].forEach((f, i) => tone(f, i * .18, .3, 'sine', .2)); },
      card(c) {
        if (!c) return api.play();
        if (c.v === 'S') api.skip(); else if (c.v === 'R') api.reverse(); else if (c.v === 'D') api.plus2();
        else if (c.v === 'F') api.plus4(); else if (c.c === 'W') api.wild(); else api.play();
      }
    };
    function say(t) {
      if (!on) return;
      try { const u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; u.rate = 1.1; u.pitch = 1.5; u.volume = .9; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { /* */ }
    }
    return api;
  })();

  /* ---------------- Profil (nama + foto) ---------------- */
  function getProfile() {
    try {
      const m = window.RT && window.RT.auth && window.RT.auth.me && window.RT.auth.me();
      if (m) return { name: String(m.displayName || m.username || '').trim().slice(0, 14), av: String(m.avatar || '') };
    } catch (e) { /* */ }
    return null;
  }
  const okAv = a => typeof a === 'string' && a.length < 24000 && /^(data:image\/(png|jpe?g|webp|gif);base64,|https:\/\/)/i.test(a);
  function makeThumb(src) {
    return new Promise(res => {
      if (!okAv(src) && !/^https?:|^data:image|^\//.test(src || '')) return res('');
      if (/^data:image/.test(src) && src.length < 12000) return res(src);
      const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => {
        try {
          const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
          const m = Math.min(im.width, im.height), sx = (im.width - m) / 2, sy = (im.height - m) / 2;
          x.drawImage(im, sx, sy, m, m, 0, 0, 96, 96); res(c.toDataURL('image/jpeg', .72));
        } catch (e) { res(/^https:\/\//.test(src) && src.length < 400 ? src : ''); }
      };
      im.onerror = () => res(/^https:\/\//.test(src) && src.length < 400 ? src : '');
      im.src = src;
    });
  }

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
.uno{color:#f4f7f5;font-family:inherit;position:relative}
.uno *{box-sizing:border-box}
.uno [hidden]{display:none!important}
.uno-box{border-radius:18px;padding:16px;background:radial-gradient(ellipse at 50% 20%,#c62828,#6d0b0b 75%);border:1px solid rgba(255,255,255,.15);box-shadow:0 10px 30px rgba(0,0,0,.35)}
.uno h3{margin:0 0 4px;font-size:1.3rem;font-weight:800}
.uno .u-mu{color:#ffd9d0;font-size:.82rem;line-height:1.45}
.uno .u-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px}
.uno .u-in{flex:1;min-width:120px;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.3);color:#fff;font:inherit}
.uno .u-in.code{text-transform:uppercase;letter-spacing:.25em;text-align:center;font-weight:800}
.uno .u-btn{padding:10px 16px;border-radius:12px;border:0;font:700 .9rem inherit;font-family:inherit;cursor:pointer;color:#fff;background:linear-gradient(135deg,#e53935,#f59e0b);box-shadow:0 3px 0 rgba(0,0,0,.35)}
.uno .u-btn:active{transform:translateY(2px);box-shadow:none}
.uno .u-btn.alt{background:linear-gradient(135deg,#1e88e5,#43a047)}
.uno .u-btn.gh{background:rgba(255,255,255,.16);box-shadow:none}
.uno .u-btn:disabled{opacity:.45;cursor:not-allowed}
.uno .u-sec{margin-top:16px;font-size:.72rem;letter-spacing:.14em;text-transform:uppercase;color:#ffcc80;font-weight:700}
.uno .u-status{margin-top:10px;min-height:1.2em;font-size:.85rem;color:#ffd54f}
.uno .u-code{font-size:2.2rem;font-weight:800;letter-spacing:.3em;text-align:center;padding:10px;border-radius:14px;background:rgba(0,0,0,.3);margin:10px 0}
.uno .u-pl{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:6px}
.uno .u-pl li{display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border-radius:10px;background:rgba(255,255,255,.1);font-weight:600}
.uno .u-pl li small{color:#ffcc80;font-weight:500}

/* ===== MEJA 3D ===== */
.ut{--cw:56px;--ch:84px;--ring:#fbc02d;position:relative;height:clamp(540px,88vh,690px);border-radius:18px;overflow:hidden;user-select:none;-webkit-user-select:none;touch-action:manipulation;
  border:4px solid #ffd600;box-shadow:inset 0 0 0 3px #ff8f00,0 12px 34px rgba(0,0,0,.5);
  background:radial-gradient(ellipse at 50% 40%,#ff7a45 0%,#e53935 36%,#a50e0e 70%,#4a0505 100%);perspective:1100px}
@media(min-width:700px){.ut{--cw:70px;--ch:105px}}
.ut::before{content:"";position:absolute;inset:0;background:repeating-conic-gradient(from 0deg at 50% 42%,rgba(255,255,255,.07) 0 6deg,transparent 6deg 18deg);pointer-events:none;animation:usun 60s linear infinite}
@keyframes usun{to{transform:rotate(360deg) scale(1.4)}}
.ut::after{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at 50% 120%,rgba(0,0,0,.55),transparent 55%),radial-gradient(ellipse at 50% -10%,rgba(0,0,0,.35),transparent 50%);pointer-events:none}
.ut-floor{position:absolute;left:50%;top:44%;width:min(80%,440px);aspect-ratio:1;transform:translate(-50%,-50%) rotateX(62deg);pointer-events:none}
.ut-floor .ring{position:absolute;inset:0;border-radius:50%;border:9px solid var(--ring);opacity:.9;box-shadow:0 0 36px var(--ring),inset 0 0 36px var(--ring);transition:border-color .6s,box-shadow .6s;animation:uspin 16s linear infinite}
.ut-floor .ring.rev{animation-direction:reverse}
.ut-floor .ring i{position:absolute;inset:0}
.ut-floor .ring u{position:absolute;left:50%;top:-20px;transform:translateX(-50%);font-size:26px;text-decoration:none;color:var(--ring);text-shadow:0 0 10px #000}
.ut-floor .ring.rev u{transform:translateX(-50%) scaleX(-1)}
.ut-floor .logo{position:absolute;inset:0;display:grid;place-items:center;font-weight:900;font-style:italic;font-size:min(24vw,120px);color:rgba(255,255,255,.14);transform:rotate(-14deg);letter-spacing:.04em}
@keyframes uspin{to{transform:rotate(360deg)}}
.ut-clock{position:absolute;left:10px;top:10px;display:flex;gap:6px;align-items:center;padding:4px 10px;border-radius:99px;background:rgba(0,0,0,.4);font-weight:800;font-size:.8rem;z-index:6}
.ut-leave{position:absolute;right:10px;top:10px;z-index:6;width:34px;height:34px;border-radius:50%;border:2px solid rgba(255,255,255,.7);background:rgba(0,0,0,.4);color:#fff;font-size:1rem;cursor:pointer}
/* kursi lawan */
.seat{position:absolute;display:flex;flex-direction:column;align-items:center;gap:2px;transform:translate(-50%,-50%);z-index:3;width:84px}
.seat.s-top{left:50%;top:15%}.seat.s-tl{left:29%;top:15%}.seat.s-tr{left:71%;top:15%}
.seat.s-left{left:17%;top:42%}.seat.s-right{left:83%;top:42%}
.seat .av,.ut-me .av{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:1.05rem;color:#fff;background:var(--bg,#555);border:3px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,.45);position:relative;transition:box-shadow .3s,border-color .3s,transform .3s}
.seat.turn .av,.ut-me.turn .av{border-color:#ffe600;transform:scale(1.12);animation:uturn 1s ease-in-out infinite}
@keyframes uturn{50%{box-shadow:0 0 0 7px rgba(255,230,0,.3),0 0 26px #ffe600}}
.seat .cnt{position:absolute;right:-8px;bottom:-5px;min-width:21px;height:21px;border-radius:11px;background:#fff;color:#c62828;font:800 .72rem/21px inherit;font-family:inherit;text-align:center;padding:0 4px}
.seat .cnt.pop{animation:upopc .4s}
@keyframes upopc{40%{transform:scale(1.6);background:#ffe600}}
.seat .nm,.ut-me .nm{font-size:.7rem;font-weight:700;background:#1565c0;border:1px solid rgba(255,255,255,.6);border-radius:6px;padding:1px 8px;max-width:88px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.seat .fan{position:relative;width:70px;height:38px;margin-top:1px;transition:opacity .3s}
.ut.dealing .seat .fan{opacity:0}
.mc{position:absolute;left:50%;top:0;width:24px;height:36px;margin-left:-12px;border-radius:4px;background:#111;border:2px solid #fff;transform-origin:50% 150%;transition:transform .4s cubic-bezier(.3,.7,.3,1);overflow:hidden;box-shadow:0 2px 4px rgba(0,0,0,.5)}
.mc i{position:absolute;left:15%;top:28%;width:70%;height:44%;background:#e53935;border-radius:50%;transform:rotate(-24deg)}
.seat .tag{position:absolute;top:-6px;right:2px;padding:1px 7px;border-radius:99px;background:#ffe600;color:#b71c1c;font-size:.66rem;font-weight:900;animation:ubeat .6s infinite;z-index:2}
@keyframes ubeat{50%{transform:scale(1.14)}}
/* kartu 3D */
.cd{position:absolute;left:0;top:0;width:var(--cw);height:var(--ch);transform-style:preserve-3d;will-change:transform}
.cd::before{content:"";position:absolute;inset:0;border-radius:10px;background:#bdbdbd;transform:translateZ(-1px)}
.cd .f,.cd .bk{position:absolute;inset:0;border-radius:10px;background:#fff;padding:4px;backface-visibility:hidden;-webkit-backface-visibility:hidden;box-shadow:0 5px 12px rgba(0,0,0,.45)}
.cd .f{transform:translateZ(1px)}
.cd .bk{transform:rotateY(180deg) translateZ(1px)}
.cd.bkonly .bk{transform:translateZ(1px)}
.cd .f i,.cd .bk i{position:absolute;inset:4px;border-radius:7px;display:flex;align-items:center;justify-content:center;font-style:normal;color:#fff;font-weight:900;overflow:hidden}
.cd .f i::before{content:"";position:absolute;width:78%;height:60%;background:rgba(255,255,255,.93);border-radius:50%;transform:rotate(-24deg)}
.cd .f b{position:relative;font-size:calc(var(--cw)*.46);z-index:1}
.cd .f em{position:absolute;font-style:normal;font-size:calc(var(--cw)*.2);font-weight:800;color:#fff;z-index:2;text-shadow:0 1px 1px rgba(0,0,0,.4)}
.cd .f em.tl{top:5px;left:7px}.cd .f em.br{bottom:5px;right:7px;transform:rotate(180deg)}
.cd .f::after{content:"";position:absolute;inset:0;border-radius:10px;background:linear-gradient(115deg,rgba(255,255,255,.38) 0,rgba(255,255,255,0) 42%);pointer-events:none}
.cd .f.R i{background:#e53935}.cd .f.Y i{background:#fbc02d}.cd .f.G i{background:#43a047}.cd .f.B i{background:#1e88e5}
.cd .f.W i{background:conic-gradient(#e53935 0 25%,#fbc02d 0 50%,#43a047 0 75%,#1e88e5 0)}
.cd .f.R b{color:#e53935}.cd .f.Y b{color:#d89b00}.cd .f.G b{color:#2e7d32}.cd .f.B b{color:#1565c0}.cd .f.W b{color:#111}
.cd .bk i{background:#111}
.cd .bk i::before{content:"";position:absolute;width:74%;height:50%;background:#e53935;border-radius:50%;transform:rotate(-24deg)}
.cd .bk b{position:relative;z-index:1;color:#ffeb3b;font-size:calc(var(--cw)*.27);font-style:italic;transform:rotate(-24deg);text-shadow:0 2px 0 #000}
.cd.fly{transition:none;pointer-events:none}
.uno-fly{position:absolute;inset:0;z-index:9;pointer-events:none;perspective:900px}
/* dek & tumpukan buang */
.deck,.pile{position:absolute;top:44%;width:var(--cw);height:var(--ch);margin-top:calc(var(--ch)/-2);z-index:2}
.deck{left:calc(50% - var(--cw)*1.15);cursor:pointer}
.pile{left:calc(50% + var(--cw)*.15)}
.deck .cd,.pile .cd{left:0;top:0}
.deck .cd:nth-child(1){transform:translate(-4px,4px)}.deck .cd:nth-child(2){transform:translate(-2px,2px)}
.deck.can .cd:last-of-type{animation:ubob 1s ease-in-out infinite}
.deck.can .cd:last-of-type .bk{box-shadow:0 0 0 3px #ffe600,0 0 22px 4px rgba(255,230,0,.8)}
@keyframes ubob{50%{transform:translateY(-8px)}}
.deck small{position:absolute;left:-10px;right:-10px;bottom:-20px;text-align:center;font-size:.68rem;font-weight:700;color:#ffe;text-shadow:0 1px 2px #000}
.pile .colname{position:absolute;top:-24px;left:50%;transform:translateX(-50%);padding:1px 10px;border-radius:99px;background:var(--ring);color:#111;font-size:.66rem;font-weight:800;transition:background .5s;z-index:3;white-space:nowrap}
/* tangan */
.ut-hand{position:absolute;left:0;right:0;bottom:0;height:calc(var(--ch) + 52px);z-index:4}
.ut-hand .cd{left:50%;top:auto;bottom:16px;margin-left:calc(var(--cw)/-2);transform-origin:50% 100%;cursor:pointer;transition:transform .45s cubic-bezier(.3,.8,.3,1),translate .2s,filter .3s}
.ut-hand .cd.dim{filter:brightness(.55) saturate(.8)}
.ut-hand .cd.ok .f{box-shadow:0 0 0 3px #ffe600,0 0 20px 5px rgba(255,230,0,.85);animation:uglow 1.2s ease-in-out infinite}
@keyframes uglow{50%{box-shadow:0 0 0 3px #fff59d,0 0 30px 9px rgba(255,230,0,.95)}}
.ut-hand .cd.ok:hover{translate:0 -18px}
.ut-hand .cd.ok.pend .f{box-shadow:0 0 0 4px #fff,0 0 26px 8px #00e5ff}
.ut-me{position:absolute;left:10px;bottom:calc(var(--ch) + 50px);z-index:5;display:flex;flex-direction:column;align-items:center;gap:2px}
.ut-uno{position:absolute;right:10px;bottom:calc(var(--ch) + 46px);z-index:5;width:66px;height:66px;border-radius:50%;border:3px solid #fff;background:radial-gradient(circle at 35% 30%,#ff8a80,#d50000);color:#fff;font-family:inherit;font-weight:900;line-height:1;box-shadow:0 5px 0 #7f0000,0 9px 14px rgba(0,0,0,.5);opacity:.5;cursor:pointer;transition:opacity .25s,transform .1s}
.ut-uno span{display:block;font-size:.55rem;letter-spacing:.1em}.ut-uno b{font-size:1.2rem;font-style:italic}
.ut-uno.on{opacity:1;animation:ubeat .6s infinite}
.ut-uno.catch{background:radial-gradient(circle at 35% 30%,#fff59d,#f9a825);color:#5d2e00;box-shadow:0 5px 0 #8a5a00,0 9px 14px rgba(0,0,0,.5)}
.ut-uno:active{transform:translateY(3px);box-shadow:none}
.ut-msg{position:absolute;left:50%;top:calc(44% + var(--ch)*.62 + 18px);transform:translateX(-50%);z-index:5;padding:5px 14px;border-radius:99px;background:rgba(0,0,0,.45);font-weight:700;font-size:.82rem;white-space:nowrap;max-width:92%;overflow:hidden;text-overflow:ellipsis}
.ut-msg.mine{background:#ffe600;color:#7a1a00;animation:umine .6s cubic-bezier(.2,1.6,.4,1)}
@keyframes umine{from{transform:translateX(-50%) scale(.3);opacity:0}}
.ut-acts{position:absolute;left:0;right:0;top:calc(44% + var(--ch)*.62 + 56px);z-index:5;display:flex;justify-content:center;gap:8px}
.uno-over,.uno-pick{position:absolute;inset:0;z-index:20;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:rgba(20,0,0,.82);text-align:center;padding:16px;animation:ufade .3s}
@keyframes ufade{from{opacity:0}}
.uno-over h3{font-size:1.8rem;animation:umine .7s cubic-bezier(.2,1.6,.4,1)}
.uno-pick .cols{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.uno-pick .cols button{width:92px;height:62px;border-radius:14px;border:3px solid #fff;font-weight:800;color:#fff;cursor:pointer;font-family:inherit;transition:transform .15s}
.uno-pick .cols button:hover{transform:scale(1.08)}
.ut-snd{position:absolute;right:50px;top:10px;z-index:6;width:34px;height:34px;border-radius:50%;border:2px solid rgba(255,255,255,.7);background:rgba(0,0,0,.4);color:#fff;font-size:.95rem;cursor:pointer}
.seat .av .ini,.ut-me .av .ini{position:relative;z-index:1;text-shadow:0 1px 2px rgba(0,0,0,.5)}
.seat .av.ph .ini,.ut-me .av.ph .ini{display:none}
.ut-deco{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden}
.ut-deco::before,.ut-deco::after{content:"";position:absolute;display:none}
.ut:not([data-map="red"])::before{display:none}
/* --- Map: Pulau Hijau --- */
.ut[data-map="island"]{border-color:#fff59d;box-shadow:inset 0 0 0 3px #29b6f6,0 12px 34px rgba(0,0,0,.45);background:linear-gradient(180deg,#00a8ff 0%,#3fd0ff 45%,#9af0ff 100%)}
.ut[data-map="island"]::after{background:radial-gradient(ellipse at 50% 120%,rgba(0,40,0,.4),transparent 55%)}
.ut[data-map="island"] .ut-deco::before{display:block;left:50%;top:22%;width:150%;aspect-ratio:1;transform:translateX(-50%);border-radius:50%;background:radial-gradient(circle at 50% 22%,#d4f86a 0,#8fd13f 38%,#4aa72c 72%,#2e7d1e 100%);box-shadow:0 -8px 40px rgba(255,255,255,.55)}
.ut[data-map="island"] .ut-deco::after{display:block;left:0;top:0;width:200%;height:30%;background:radial-gradient(ellipse 70px 24px at 15% 40%,rgba(255,255,255,.9),transparent 72%),radial-gradient(ellipse 90px 28px at 45% 70%,rgba(255,255,255,.8),transparent 72%),radial-gradient(ellipse 60px 20px at 80% 30%,rgba(255,255,255,.85),transparent 72%);background-size:50% 100%;background-repeat:repeat-x;animation:ucloud 70s linear infinite}
@keyframes ucloud{to{transform:translateX(-50%)}}
/* --- Map: Pesta Ungu --- */
.ut[data-map="party"]{border-color:#ea80fc;box-shadow:inset 0 0 0 3px #aa00ff,0 12px 34px rgba(0,0,0,.55);background:radial-gradient(ellipse at 50% 38%,#a93cd1 0%,#5e1a9a 42%,#220a47 80%,#10041f 100%)}
.ut[data-map="party"] .ut-deco::before{display:block;left:50%;top:14%;width:150%;height:86%;transform:translateX(-50%) perspective(520px) rotateX(58deg);background:conic-gradient(#d84cf5 25%,#7b1fa2 0 50%,#d84cf5 0 75%,#7b1fa2 0) 0 0/64px 64px;opacity:.5;-webkit-mask-image:radial-gradient(ellipse at 50% 50%,#000 30%,transparent 72%);mask-image:radial-gradient(ellipse at 50% 50%,#000 30%,transparent 72%)}
.ut[data-map="party"] .ut-deco::after{display:block;inset:0;background:linear-gradient(104deg,transparent 18%,rgba(255,255,255,.2) 24%,transparent 30%),linear-gradient(76deg,transparent 68%,rgba(0,229,255,.22) 74%,transparent 80%),radial-gradient(circle at 12% 70%,rgba(255,64,129,.5) 0 3px,transparent 4px),radial-gradient(circle at 88% 25%,rgba(255,235,59,.6) 0 3px,transparent 4px),radial-gradient(circle at 70% 85%,rgba(0,229,255,.6) 0 3px,transparent 4px),radial-gradient(circle at 30% 20%,rgba(255,255,255,.6) 0 2px,transparent 3px);animation:ustrobe 3s ease-in-out infinite alternate}
@keyframes ustrobe{from{opacity:.55}to{opacity:1}}
/* --- Map: Kota Malam --- */
.ut[data-map="night"]{border-color:#90caf9;box-shadow:inset 0 0 0 3px #1565c0,0 12px 34px rgba(0,0,0,.55);background:linear-gradient(180deg,#050a1f 0%,#122456 55%,#26407f 100%)}
.ut[data-map="night"] .ut-deco::before{display:block;inset:0;background:radial-gradient(circle at 82% 14%,#fff8d6 0 18px,rgba(255,248,214,.25) 19px 34px,transparent 36px),radial-gradient(1.5px 1.5px at 12% 12%,#fff,transparent),radial-gradient(1.5px 1.5px at 28% 30%,#fff,transparent),radial-gradient(1px 1px at 45% 10%,#fff,transparent),radial-gradient(1.5px 1.5px at 60% 24%,#fff,transparent),radial-gradient(1px 1px at 72% 8%,#fff,transparent),radial-gradient(1.5px 1.5px at 92% 36%,#fff,transparent),radial-gradient(1px 1px at 20% 48%,#fff,transparent),radial-gradient(1px 1px at 52% 44%,#fff,transparent)}
.ut[data-map="night"] .ut-deco::after{display:block;left:0;right:0;bottom:0;height:42%;background:linear-gradient(#070d26,#070d26) 4% 100%/9% 62% no-repeat,linear-gradient(#0a1233,#0a1233) 15% 100%/8% 85% no-repeat,linear-gradient(#070d26,#070d26) 26% 100%/11% 55% no-repeat,linear-gradient(#0a1233,#0a1233) 40% 100%/9% 95% no-repeat,linear-gradient(#070d26,#070d26) 52% 100%/10% 60% no-repeat,linear-gradient(#0a1233,#0a1233) 64% 100%/8% 78% no-repeat,linear-gradient(#070d26,#070d26) 75% 100%/11% 58% no-repeat,linear-gradient(#0a1233,#0a1233) 88% 100%/9% 88% no-repeat,radial-gradient(2px 2px at 18% 60%,#ffd54f,transparent),radial-gradient(2px 2px at 42% 40%,#ffd54f,transparent),radial-gradient(2px 2px at 66% 55%,#ffd54f,transparent),radial-gradient(2px 2px at 90% 45%,#ffd54f,transparent);opacity:.9}
/* --- Map: Salju Biru --- */
.ut[data-map="snow"]{border-color:#e1f5fe;box-shadow:inset 0 0 0 3px #4fc3f7,0 12px 34px rgba(0,0,0,.45);background:linear-gradient(180deg,#3f8fd8 0%,#7cc4f2 55%,#d4efff 100%)}
.ut[data-map="snow"] .ut-deco::before{display:block;left:50%;top:40%;width:150%;aspect-ratio:1;transform:translateX(-50%);border-radius:50%;background:radial-gradient(circle at 50% 20%,#fff 0,#eaf6ff 50%,#b9dcf5 100%)}
.ut[data-map="snow"] .ut-deco::after{display:block;inset:0;background:radial-gradient(3px 3px at 10% 20%,#fff,transparent),radial-gradient(2px 2px at 30% 60%,#fff,transparent),radial-gradient(4px 4px at 55% 35%,#fff,transparent),radial-gradient(2px 2px at 75% 75%,#fff,transparent),radial-gradient(3px 3px at 90% 15%,#fff,transparent),radial-gradient(2px 2px at 45% 90%,#fff,transparent);background-size:220px 220px;animation:usnow 9s linear infinite}
@keyframes usnow{to{background-position:-40px 220px}}
@media(prefers-reduced-motion:reduce){.ut-deco::before,.ut-deco::after{animation:none!important}}
.uno-portal{position:fixed;left:0;top:0;right:0;bottom:0;z-index:99990;background:#120000;display:flex;color:#f4f7f5;font-family:inherit}
.uno-portal .ut{flex:1;width:100%;height:100%!important;border-radius:0;border:0;box-shadow:none}
.uno-portal .ut-clock,.uno-portal .ut-snd,.uno-portal .ut-leave{margin-top:env(safe-area-inset-top,0px)}
.uno-portal .ut-hand{padding-bottom:env(safe-area-inset-bottom,0px)}
@media (orientation:landscape) and (max-height:520px){
.uno-portal .ut{--cw:46px;--ch:69px}
.uno-portal .ut-floor{top:42%;width:min(50%,320px)}
.uno-portal .deck,.uno-portal .pile{top:42%}
.uno-portal .seat.s-top{top:14%}.uno-portal .seat.s-tl{left:32%;top:14%}.uno-portal .seat.s-tr{left:68%;top:14%}
.uno-portal .seat.s-left{left:11%;top:40%}.uno-portal .seat.s-right{left:89%;top:40%}
.uno-portal .ut-hand{height:calc(var(--ch) + 30px)}.uno-portal .ut-hand .cd{bottom:6px}
.uno-portal .ut-me{bottom:calc(var(--ch) + 30px);left:8px}
.uno-portal .ut-uno{bottom:calc(var(--ch) + 26px);right:8px;width:56px;height:56px}
.uno-portal .ut-msg{top:calc(42% + var(--ch)*.62 + 6px);font-size:.74rem}
.uno-portal .ut-acts{top:calc(42% + var(--ch)*.62 + 34px)}
}
.uno-cf{position:absolute;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(3,6,14,.64);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);animation:ufade .18s}
.uno-cf .card{width:100%;max-width:340px;border-radius:22px;padding:24px 20px 18px;text-align:center;color:#fff;background:linear-gradient(180deg,rgba(30,38,62,.98),rgba(15,20,36,.98));border:1px solid rgba(148,163,255,.28);box-shadow:0 24px 60px rgba(0,0,0,.55);animation:umine .3s cubic-bezier(.2,1.4,.4,1)}
.uno-cf .ico{width:56px;height:56px;margin:0 auto 12px;border-radius:50%;display:grid;place-items:center;font-size:1.5rem;background:rgba(239,68,68,.15);box-shadow:0 0 0 6px rgba(239,68,68,.08)}
.uno-cf h4{margin:0 0 6px;font-size:1.08rem;font-weight:700}
.uno-cf p{margin:0;font-size:.86rem;line-height:1.5;color:#a1a1aa}
.uno-cf .row{display:flex;gap:10px;margin-top:18px}
.uno-cf .row button{flex:1;border:0;border-radius:14px;padding:12px;font:700 .92rem inherit;font-family:inherit;cursor:pointer;color:#fff}
.uno-cf .no{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12)!important}
.uno-cf .yes{background:linear-gradient(135deg,#ef4444,#be123c);box-shadow:0 8px 20px rgba(239,68,68,.35)}
@media(prefers-reduced-motion:reduce){.ut::before,.ut-floor .ring{animation:none}}
`;

  function mount(root) {
    if (!document.getElementById('uno-css')) { const st = document.createElement('style'); st.id = 'uno-css'; st.textContent = CSS; document.head.appendChild(st); }
    else document.getElementById('uno-css').textContent = CSS;
    const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches, SP = REDUCE ? .35 : 1;
    let myName = '', myAv = '', fromProfile = false;
    try { myName = localStorage.getItem('uno-name') || ''; } catch (e) { /* */ }
    if (!myName) myName = 'Pemain' + (100 + Math.floor(Math.random() * 900));

    root.innerHTML = `
<div class="uno"><div class="uno-box">
  <div data-r="menu">
    <h3>UNO</h3>
    <p class="u-mu">Habiskan kartumu duluan! Main lawan bot atau mabar online dengan kode room (2-6 pemain).</p>
    <div class="u-row"><input class="u-in" data-r="name" maxlength="14" placeholder="Namamu"></div>
    <p class="u-mu" data-r="nhint" style="margin-top:4px"></p>
    <div class="u-sec">Map / Arena</div>
    <div class="u-row"><select class="u-in" data-r="map">${MAPS.map(m => `<option value="${m[0]}">${m[1]}</option>`).join('')}<option value="rand">Acak tiap ronde</option></select></div>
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
    <div class="ut" data-r="stage">
      <div class="ut-deco" data-r="deco"></div>
      <div class="ut-floor"><div class="ring" data-r="ring"><i><u>&#9654;</u></i><i style="transform:rotate(90deg)"><u>&#9654;</u></i><i style="transform:rotate(180deg)"><u>&#9654;</u></i><i style="transform:rotate(270deg)"><u>&#9654;</u></i></div><div class="logo">UNO</div></div>
      <div class="ut-clock">&#9201; <b data-r="clock">00:00</b></div>
      <button type="button" class="ut-snd" data-r="snd" title="Suara">&#128266;</button>
      <button type="button" class="ut-leave" data-r="leave2" title="Keluar">&#10005;</button>
      <div data-r="seats"></div>
      <div class="deck" data-r="deck"></div>
      <div class="pile" data-r="pile"><span class="colname" data-r="colname"></span></div>
      <div class="ut-msg" data-r="msg"></div>
      <div class="ut-acts" data-r="acts"></div>
      <div class="ut-me" data-r="me"><div class="av" data-r="meav"><span class="ini"></span></div><div class="nm" data-r="menm"></div></div>
      <button type="button" class="ut-uno" data-r="unobtn"><span>CALL</span><b>UNO</b></button>
      <div class="ut-hand" data-r="hand"></div>
      <div class="uno-fly" data-r="fly"></div>
      <div class="uno-pick" data-r="pick" hidden><b>Pilih warna</b><div class="cols"></div></div>
      <div class="uno-over" data-r="over" hidden><h3 data-r="ovt"></h3><p class="u-mu" data-r="ovp"></p><div class="u-row"><button type="button" class="u-btn" data-r="again">Main Lagi</button><button type="button" class="u-btn gh" data-r="leave3">Menu</button></div></div>
    </div>
  </div>
</div></div>`;
    const E = {};
    root.querySelectorAll('[data-r]').forEach(el => { E[el.dataset.r] = el; });
    E.name.value = myName;
    async function refreshMe() {
      const pr = getProfile();
      if (pr && pr.name) {
        fromProfile = true; myName = pr.name; E.name.value = myName; E.name.disabled = true;
        E.nhint.textContent = 'Nama & foto diambil dari profilmu.';
        myAv = await makeThumb(pr.av);
      } else {
        fromProfile = false; E.name.disabled = false; myAv = '';
        E.nhint.textContent = 'Login agar nama & foto profilmu dipakai di game.';
      }
    }
    refreshMe();
    const onProf = () => { if (alive) refreshMe(); };
    window.addEventListener('rt:supabase-auth', onProf); window.addEventListener('rt:profile-updated', onProf);
    const setSnd = () => { E.snd.innerHTML = SFX.on ? '&#128266;' : '&#128263;'; };
    setSnd();
    E.snd.addEventListener('click', () => { SFX.set(!SFX.on); setSnd(); });
    root.addEventListener('pointerdown', () => SFX.unlock(), { passive: true });
    let mapSel = 'red', lastLog = '';
    const HEXC = { R: '#e53935', Y: '#fbc02d', G: '#43a047', B: '#1e88e5' };
    E.pick.querySelector('.cols').innerHTML = COLORS.map(c => `<button type="button" data-c="${c}" style="background:${HEXC[c]};${c === 'Y' ? 'color:#222' : ''}">${CNAME[c]}</button>`).join('');

    let alive = true, peer = null, isHost = false, roomCode = '', joinTimer = 0, botTimer = 0, unoTimer = 0, viewTimer = 0, clockTimer = 0;
    let P = [];           // pemain (khusus host): {name, bot, conn, score}
    let G = null;         // state permainan (khusus host)
    let started = false, V = null, myConn = null, myPid = 0, pendingWild = null, wasOver = false;
    let seatEls = {}, seatKey = '', pileIds = [], lastMyTurn = false, clockBase = 0, clockAt = 0;

    /* ---- layar penuh: panggung dipindah ke lapisan di atas seluruh halaman ---- */
    const portal = document.createElement('div'); portal.className = 'uno uno-portal';
    let fsTried = false, prevOv = '', hintOff = null, landOff = null;
    const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
    function enterFull() {
      if (portal.isConnected) return;
      document.body.appendChild(portal); portal.appendChild(E.stage);
      prevOv = document.body.style.overflow; document.body.style.overflow = 'hidden'; fsTried = false;
      if (window.RxLandscape && window.RxLandscape.attach) landOff = window.RxLandscape.attach(portal);
      setTimeout(relayout, 60);
    }
    function exitFull() {
      if (landOff) { landOff(); landOff = null; } else if (portal.isConnected && window.RxLandscape) window.RxLandscape.unlock();
      if (hintOff) { hintOff(); hintOff = null; }
      try { if (fsEl()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } } catch (e) { /* */ }
      if (portal.isConnected) { E.game.appendChild(E.stage); portal.remove(); document.body.style.overflow = prevOv; }
    }
    function tryFs() {
      if (landOff) return; /* layar penuh & landscape sudah diurus RxLandscape.attach */
      if (fsTried || fsEl()) return; fsTried = true;
      try { const f = portal.requestFullscreen || portal.webkitRequestFullscreen; if (f) { const r = f.call(portal, { navigationUI: 'hide' }); if (r && r.then) r.then(() => { if (window.RxLandscape) window.RxLandscape.lock(); }).catch(() => { /* tetap layar penuh via CSS */ }); } } catch (e) { /* */ }
    }
    portal.addEventListener('pointerdown', tryFs, { passive: true });
    const show = which => { ['menu', 'lobby', 'game'].forEach(k => { E[k].hidden = k !== which; }); if (which === 'game') { enterFull(); tryFs(); } else exitFull(); };
    const nm = () => { if (!fromProfile) myName = (E.name.value || '').trim().slice(0, 14) || myName; try { localStorage.setItem('uno-name', myName); } catch (e) { /* */ } return myName; };

    /* ================= HOST: mesin permainan ================= */
    const top = () => G.discard[G.discard.length - 1];
    const nPl = () => P.length;
    const nextIdx = () => ((G.turn + G.dir) % nPl() + nPl()) % nPl();
    function drawCards(pid, n) {
      let got = 0;
      for (let i = 0; i < n; i++) {
        if (!G.deck.length) {
          const t = G.discard.pop(); G.deck = shuffle(G.discard); G.discard = [t];
          if (!G.deck.length) break;
        }
        G.hands[pid].push(G.deck.pop()); got++;
      }
      if (got) G.events.push({ k: 'draw', pid, n: got });
    }
    function startRound() {
      clearTimeout(botTimer); clearTimeout(unoTimer);
      const deck = shuffle(buildDeck());
      const mp0 = (E.map && E.map.value) || mapSel; mapSel = mp0;
      const mapId = mp0 === 'rand' ? MAPS[Math.floor(Math.random() * MAPS.length)][0] : mp0;
      G = { map: mapId, deck, discard: [], hands: P.map(() => []), color: 'R', dir: 1, turn: Math.floor(Math.random() * nPl()), pending: null, uno: null, winner: null, log: 'Game dimulai!', events: [{ k: 'deal' }], t0: Date.now() };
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
      h.splice(i, 1); G.discard.push(c); G.events.push({ k: 'play', pid, card: c }); G.color = c.c === 'W' ? col : c.c; G.pending = null; G.uno = null; clearTimeout(unoTimer);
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
        map: G.map, players: P.map((p, i) => ({ name: p.name, bot: p.bot, av: p.av || '', em: p.em || '', n: G.hands[i].length, score: p.score || 0 })),
        hand: G.hands[pid], top: top(), color: G.color, dir: G.dir, turn: G.turn, deckN: G.deck.length,
        pending: G.pending && G.pending.pid === pid ? G.pending.id : null, winner: G.winner, log: G.log,
        ev: G.events, el: Math.floor((Date.now() - G.t0) / 1000),
        uno: G.uno ? { pid: G.uno.pid, called: G.uno.called, ms: Math.max(0, G.uno.until - Date.now()) } : null
      };
    }
    function broadcast() {
      P.forEach((p, i) => { if (p.conn && p.conn.open) { try { p.conn.send(viewFor(i)); } catch (e) { /* */ } } });
      applyView(viewFor(0)); G.events = []; scheduleBot();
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
      resetBoard(); seatKey = ''; seatEls = {}; lastLog = ''; lastMyTurn = false; E.seats.innerHTML = ''; show('menu'); E.status.textContent = msg || '';
    }
    async function hostRoom() {
      await refreshMe(); nm(); SFX.click(); E.status.textContent = 'Menyiapkan room…';
      try { await loadPeer(); } catch (e) { E.status.textContent = 'Gagal memuat modul online. Cek koneksi internet.'; return; }
      if (!alive) return;
      isHost = true; started = false; P = [{ name: myName, bot: false, av: myAv, conn: null, score: 0 }]; let tries = 0;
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
          P.push({ name, bot: false, av: okAv(m.av) ? m.av : '', conn: c, score: 0 }); lobbyBroadcast();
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
      await refreshMe(); nm(); SFX.click();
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
        c.on('open', () => { clearTimeout(joinTimer); c.send({ t: 'join', name: myName, av: myAv }); });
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

    function renderLobby(pl) {
      E.plist.innerHTML = pl.map((p, i) => `<li><span>${esc(p.name)}</span><small>${i === 0 ? 'Host' : p.bot ? 'Bot' : 'Pemain'}</small></li>`).join('');
      if (isHost) { E.start.disabled = pl.length < 2; E.addbot.disabled = pl.length >= MAXP; E.lstatus.textContent = pl.length < 2 ? 'Butuh minimal 2 pemain — tambahkan bot atau tunggu teman.' : pl.length + ' pemain siap.'; }
      else E.lstatus.textContent = pl.length + ' pemain di room.';
    }

    /* ================= Tampilan 3D + animasi ================= */
    const SLOTS = { 1: ['top'], 2: ['tl', 'tr'], 3: ['left', 'top', 'right'], 4: ['left', 'tl', 'tr', 'right'], 5: ['left', 'tl', 'top', 'tr', 'right'] };
    const cardW = () => parseFloat(getComputedStyle(E.stage).getPropertyValue('--cw')) || 56;
    const cardH = () => parseFloat(getComputedStyle(E.stage).getPropertyValue('--ch')) || 84;
    const faceHTML = c => { const s = SYM[c.v] || c.v; return `<div class="f ${c.c}"><i><b>${s}</b></i><em class="tl">${s}</em><em class="br">${s}</em></div>`; };
    const BACK = '<div class="bk"><i><b>UNO</b></i></div>';
    function makeCard(c) { const d = document.createElement('div'); d.className = 'cd'; d.dataset.id = c.id; d.innerHTML = faceHTML(c) + BACK; return d; }
    function ctr(el) { const r = el.getBoundingClientRect(), s = E.stage.getBoundingClientRect(); return { x: r.left - s.left - E.stage.clientLeft + r.width / 2, y: r.top - s.top - E.stage.clientTop + r.height / 2 }; }
    const hue = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; };
    const avBg = (name, bot) => bot ? 'linear-gradient(135deg,#607d8b,#263238)' : `linear-gradient(135deg,hsl(${hue(name)},70%,55%),hsl(${(hue(name) + 50) % 360},70%,35%))`;
    const initial = (name, bot, em) => bot ? (em || '\u{1F916}') : esc((name.trim()[0] || '?').toUpperCase());
    function setAv(el, p) {
      let ini = el.querySelector('.ini'); if (!ini) { ini = document.createElement('span'); ini.className = 'ini'; el.insertBefore(ini, el.firstChild); }
      el.style.setProperty('--bg', avBg(p.name, p.bot));
      if (p.av && okAv(p.av)) { el.style.backgroundImage = 'url("' + p.av.replace(/["\\\n\r]/g, '') + '")'; el.style.backgroundSize = 'cover'; el.style.backgroundPosition = 'center'; el.classList.add('ph'); ini.textContent = ''; }
      else { el.style.backgroundImage = ''; el.style.backgroundSize = ''; el.classList.remove('ph'); ini.innerHTML = initial(p.name, p.bot, p.em); }
    }

    /* kartu terbang: 3D (berputar, terangkat) dari titik A ke titik B */
    function fly(o) {
      const f = document.createElement('div'); f.className = 'cd fly';
      f.innerHTML = (o.card ? faceHTML(o.card) : '') + BACK;
      E.fly.appendChild(f);
      const w = cardW(), h = cardH();
      const T = (p, fl, z) => `translate3d(${p.x - w / 2}px,${p.y - h / 2}px,${z || 0}px) rotate(${p.r || 0}deg) rotateY(${fl}deg) scale(${p.s || 1})`;
      const mid = { x: (o.from.x + o.to.x) / 2, y: Math.min(o.from.y, o.to.y) - (o.lift == null ? 46 : o.lift) + Math.abs(o.from.y - o.to.y) / 2, r: ((o.from.r || 0) + (o.to.r || 0)) / 2, s: Math.max(o.from.s || 1, o.to.s || 1) * 1.18 };
      const dur = (o.dur || 520) * SP, delay = (o.delay || 0) * SP;
      const a = f.animate([
        { transform: T(o.from, o.f0), visibility: 'hidden', offset: 0 },
        { transform: T(o.from, o.f0), visibility: 'visible', offset: .001 },
        { transform: T(mid, (o.f0 + o.f1) / 2, 90), visibility: 'visible', offset: .5 },
        { transform: T(o.to, o.f1), visibility: 'visible', offset: 1 }
      ], { duration: dur, delay, easing: 'cubic-bezier(.35,.7,.25,1)', fill: 'both' });
      let done = false;
      const end = () => { if (done) return; done = true; f.remove(); if (o.onEnd) o.onEnd(); };
      a.onfinish = end;
      setTimeout(end, delay + dur + 120);
    }

    function resetBoard() {
      E.hand.innerHTML = ''; E.fly.innerHTML = ''; E.pile.querySelectorAll('.cd').forEach(x => x.remove()); pileIds = [];
      E.over.hidden = true; E.pick.hidden = true; wasOver = false;
    }

    function syncSeats() {
      const n = V.players.length, me = V.me;
      const key = n + ':' + me + ':' + V.players.map(p => p.name + (p.bot ? '*' : '') + (p.av ? p.av.length : 0) + (p.em || '')).join('|');
      if (key !== seatKey) {
        seatKey = key; E.seats.innerHTML = ''; seatEls = {};
        const slots = SLOTS[n - 1] || [];
        for (let k = 1; k < n; k++) {
          const pid = (me + k) % n, p = V.players[pid];
          const d = document.createElement('div'); d.className = 'seat s-' + (slots[k - 1] || 'top');
          d.innerHTML = `<div class="av"><span class="ini"></span><span class="cnt">0</span></div><div class="nm">${esc(p.name)}</div><div class="fan"></div>`;
          setAv(d.querySelector('.av'), p);
          E.seats.appendChild(d);
          seatEls[pid] = { el: d, av: d.querySelector('.av'), cnt: d.querySelector('.cnt'), fan: d.querySelector('.fan'), n: -1, tag: null };
        }
      }
      V.players.forEach((p, pid) => {
        const s = seatEls[pid]; if (!s) return;
        s.el.classList.toggle('turn', V.turn === pid && V.winner == null);
        if (s.n !== p.n) {
          s.cnt.textContent = p.n; if (s.n >= 0) { s.cnt.classList.remove('pop'); void s.cnt.offsetWidth; s.cnt.classList.add('pop'); }
          const m = Math.min(7, p.n);
          while (s.fan.children.length < m) { const d = document.createElement('div'); d.className = 'mc'; d.innerHTML = '<i></i>'; s.fan.appendChild(d); }
          while (s.fan.children.length > m) s.fan.lastChild.remove();
          [...s.fan.children].forEach((d, i) => { const t = i - (m - 1) / 2; d.style.transform = `translateX(${t * 9}px) rotate(${t * (m > 1 ? Math.min(14, 70 / m) : 0)}deg)`; });
          s.n = p.n;
        }
        if (p.n === 1 && !s.tag) { s.tag = document.createElement('span'); s.tag.className = 'tag'; s.tag.textContent = 'UNO!'; s.el.appendChild(s.tag); }
        else if (p.n !== 1 && s.tag) { s.tag.remove(); s.tag = null; }
      });
    }

    function layoutHand(list) {
      const n = list.length, W = E.hand.clientWidth || 300, cw = cardW();
      const step = Math.min(cw * .68, (W - cw - 46) / Math.max(1, n - 1));
      const ang = Math.min(6, 50 / Math.max(n, 1)), curve = n > 9 ? .6 : 1.1;
      list.forEach((o, i) => {
        const t = i - (n - 1) / 2, x = t * step, y = t * t * curve, r = t * ang;
        o.el.dataset.rot = r; o.el.style.transform = `translate(${x}px,${y + (o.ok ? -28 : 0)}px) rotate(${r}deg)`; o.el.style.zIndex = i + 1;
      });
    }
    function syncHand(myTurn) {
      const order = { R: 0, Y: 1, G: 2, B: 3, W: 4 };
      const hand = V.hand.slice().sort((a, b) => order[a.c] - order[b.c] || String(a.v).localeCompare(String(b.v)));
      const have = new Map(); [...E.hand.children].forEach(el => have.set(+el.dataset.id, el));
      const keep = new Set(hand.map(c => c.id)); have.forEach((el, id) => { if (!keep.has(id)) el.remove(); });
      const fresh = [], list = [];
      hand.forEach(c => {
        let el = have.get(c.id);
        if (!el) { el = makeCard(c); E.hand.appendChild(el); fresh.push(el); }
        const ok = myTurn && (!V.pending || V.pending === c.id) && canPlay(c, V.hand, V.top, V.color);
        el.classList.toggle('ok', ok); el.classList.toggle('dim', myTurn && !ok); el.classList.toggle('pend', ok && V.pending === c.id);
        list.push({ el, ok });
      });
      layoutHand(list);
      return fresh;
    }
    function relayout() {
      if (!V || !alive || !E.hand.children.length) return;
      const order = { R: 0, Y: 1, G: 2, B: 3, W: 4 }, byId = new Map();
      [...E.hand.children].forEach(el => byId.set(+el.dataset.id, el));
      const hand = V.hand.slice().sort((a, b) => order[a.c] - order[b.c] || String(a.v).localeCompare(String(b.v)));
      layoutHand(hand.map(c => byId.get(c.id)).filter(Boolean).map(el => ({ el, ok: el.classList.contains('ok') })));
    }
    let rlT = 0; const onRs = () => { clearTimeout(rlT); rlT = setTimeout(relayout, 120); };
    window.addEventListener('resize', onRs); document.addEventListener('fullscreenchange', onRs); document.addEventListener('webkitfullscreenchange', onRs);
    function setPile(card, hold) {
      if (pileIds[pileIds.length - 1] === card.id) return null;
      const el = makeCard(card), rot = Math.random() * 28 - 14;
      el.style.transform = `rotate(${rot}deg)`; el.dataset.rot = rot; if (hold) el.style.visibility = 'hidden';
      E.pile.appendChild(el); pileIds.push(card.id);
      const all = E.pile.querySelectorAll('.cd'); for (let i = 0; i < all.length - 5; i++) all[i].remove();
      return { el, rot };
    }
    const thud = (el, rot) => { el.style.visibility = ''; try { el.animate([{ transform: `rotate(${rot}deg) scale(1.1)` }, { transform: `rotate(${rot}deg) scale(1)` }], { duration: 180 * SP }); } catch (e) { /* */ } };

    function runAnims(evs, fresh, prevRects, pileNew, deal) {
      const me = V.me, W = E.stage.clientWidth, H = E.stage.clientHeight;
      const deckC = ctr(E.deck), pileC = ctr(E.pile);
      if (deal) {
        const n = V.players.length, ST = 75, D = 480; let t = 0, ni = 0;
        E.stage.classList.add('dealing');
        fresh.forEach(el => { el.style.visibility = 'hidden'; });
        for (let r = 0; r < 7; r++) for (let k = 0; k < n; k++) {
          const pid = (me + k) % n;
          if (pid === me) {
            const el = fresh[ni++]; if (!el) continue; const c = V.hand.find(x => x.id === +el.dataset.id), tc = ctr(el);
            fly({ from: { x: deckC.x, y: deckC.y, s: 1 }, to: { x: tc.x, y: tc.y, r: +el.dataset.rot, s: 1 }, card: c, f0: 180, f1: 0, delay: t, dur: D, lift: 30, onEnd: () => { el.style.visibility = ''; } });
            setTimeout(() => SFX.deal(), t * SP);
          } else {
            const a = seatEls[pid] && ctr(seatEls[pid].av); if (!a) continue;
            fly({ from: { x: deckC.x, y: deckC.y, s: 1 }, to: { x: a.x, y: a.y, s: .45 }, card: null, f0: 180, f1: 180, delay: t, dur: D, lift: 20 });
            setTimeout(() => SFX.deal(), t * SP);
          }
          t += ST;
        }
        setTimeout(() => { E.stage.classList.remove('dealing'); }, (t + D) * SP);
        if (pileNew) fly({ from: { x: deckC.x, y: deckC.y, s: 1 }, to: { x: pileC.x, y: pileC.y, r: pileNew.rot, s: 1 }, card: V.top, f0: 180, f1: 0, delay: t + 120, dur: D, onEnd: () => thud(pileNew.el, pileNew.rot) });
        setTimeout(() => { if (pileNew) pileNew.el.style.visibility = ''; fresh.forEach(el => { el.style.visibility = ''; }); }, (t + D * 2 + 400) * SP);
        return;
      }
      let t = 0, ni = 0;
      evs.forEach(e => {
        if (e.k === 'play') {
          let from, f0;
          if (e.pid === me) { const pr = prevRects[e.card.id] || { x: W / 2, y: H - 60, r: 0 }; from = { x: pr.x, y: pr.y, r: pr.r, s: 1 }; f0 = 0; }
          else { const a = seatEls[e.pid] ? ctr(seatEls[e.pid].av) : { x: W / 2, y: 40 }; from = { x: a.x, y: a.y, r: 0, s: .5 }; f0 = 180; }
          const rot = pileNew ? pileNew.rot : 0;
          fly({ from, to: { x: pileC.x, y: pileC.y, r: rot, s: 1 }, card: e.card, f0, f1: 0, delay: t, dur: 520, onEnd: () => { if (pileNew) thud(pileNew.el, pileNew.rot); } });
          if (pileNew) setTimeout(() => { pileNew.el.style.visibility = ''; }, (t + 700) * SP);
          { const cc = e.card; setTimeout(() => SFX.card(cc), (t + 380) * SP); }
          t += 300;
        } else if (e.k === 'draw') {
          for (let j = 0; j < Math.min(e.n, 5); j++) setTimeout(() => SFX.draw(), (t + j * 130) * SP);
          if (e.pid === me) {
            for (let j = 0; j < e.n; j++) {
              const el = fresh[ni++]; if (!el) break; const c = V.hand.find(x => x.id === +el.dataset.id), tc = ctr(el);
              el.style.visibility = 'hidden';
              fly({ from: { x: deckC.x, y: deckC.y, s: 1 }, to: { x: tc.x, y: tc.y, r: +el.dataset.rot, s: 1 }, card: c, f0: 180, f1: 0, delay: t + j * 140, dur: 520, onEnd: () => { el.style.visibility = ''; } });
              setTimeout(() => { el.style.visibility = ''; }, (t + j * 140 + 700) * SP);
            }
          } else {
            const a = seatEls[e.pid] ? ctr(seatEls[e.pid].av) : null;
            if (a) for (let j = 0; j < Math.min(e.n, 5); j++) fly({ from: { x: deckC.x, y: deckC.y, s: 1 }, to: { x: a.x, y: a.y, s: .45 }, card: null, f0: 180, f1: 180, delay: t + j * 120, dur: 480 });
          }
          t += e.n * 120;
        }
      });
    }

    function unoActive() { return !!(V && V.uno && Date.now() - V._at < V.uno.ms); }
    function render(prev) {
      if (!V || !alive) return;
      const me = V.me, myTurn = V.turn === me && V.winner == null, evs = V.ev || [], deal = evs.some(e => e.k === 'deal');
      const wasMyTurn = lastMyTurn;
      if (V.map && E.stage.dataset.map !== V.map) E.stage.dataset.map = V.map;
      if (V.log !== lastLog) { if (/teriak UNO/.test(V.log || '')) SFX.uno(); else if (/menangkap/.test(V.log || '')) SFX.catch(); lastLog = V.log; }
      if (deal) resetBoard();
      const prevRects = {};
      [...E.hand.children].forEach(el => { const c = ctr(el); prevRects[el.dataset.id] = { x: c.x, y: c.y, r: +el.dataset.rot || 0 }; });
      const playEv = evs.find(e => e.k === 'play');
      syncSeats();
      // pusat meja
      E.stage.style.setProperty('--ring', HEXC[V.color]);
      E.ring.classList.toggle('rev', V.dir !== 1);
      E.colname.textContent = CNAME[V.color];
      E.deck.innerHTML = '<div class="cd bkonly">' + BACK + '</div><div class="cd bkonly">' + BACK + '</div><div class="cd bkonly">' + BACK + `</div><small>${V.deckN} kartu</small>`;
      E.deck.classList.toggle('can', myTurn && !V.pending);
      // diri sendiri
      const mp = V.players[me];
      setAv(E.meav, mp); E.menm.textContent = mp.name;
      E.me.classList.toggle('turn', myTurn);
      // tangan & tumpukan
      const fresh = syncHand(myTurn);
      const pileNew = setPile(V.top, deal || !!(playEv && playEv.card.id === V.top.id));
      // teks
      E.msg.textContent = V.winner != null ? V.log : (myTurn ? (V.pending ? 'Kartu tarikanmu bisa dimainkan' : 'Giliranmu!') : 'Giliran ' + V.players[V.turn].name + '…');
      E.msg.classList.remove('mine'); if (myTurn) { void E.msg.offsetWidth; E.msg.classList.add('mine'); }
      lastMyTurn = myTurn;
      if (myTurn && !wasMyTurn && !deal) setTimeout(() => SFX.turn(), 350);
      E.acts.innerHTML = (myTurn && V.pending) ? '<button type="button" class="u-btn gh" data-a="pass">Lewati</button>' : '';
      // tombol UNO / tangkap
      const act = unoActive() && !V.uno.called;
      E.unobtn.classList.toggle('on', act); E.unobtn.classList.toggle('catch', act && V.uno.pid !== me);
      E.unobtn.dataset.a = act ? (V.uno.pid === me ? 'uno' : 'catch') : '';
      E.unobtn.querySelector('span').textContent = act && V.uno.pid !== me ? 'TANGKAP' : 'CALL';
      // jam
      clockBase = V.el || 0; clockAt = Date.now();
      // animasi
      runAnims(evs, fresh, prevRects, pileNew, deal);
      // game selesai
      if (V.winner != null) {
        const won = V.winner === me, delay = 900;
        E.ovt.textContent = won ? '\u{1F389} Kamu menang!' : V.players[V.winner].name + ' menang';
        E.ovp.innerHTML = V.players.map(p => esc(p.name) + ': ' + p.score + ' menang').join(' · ');
        E.again.textContent = isHost ? 'Main Lagi' : 'Tunggu host…'; E.again.disabled = !isHost;
        if (!wasOver) { SFX[won ? 'win' : 'lose'](); wasOver = true; setTimeout(() => { if (alive && V && V.winner != null) E.over.hidden = false; }, delay); }
      } else if (wasOver) { E.over.hidden = true; wasOver = false; }
    }
    function applyView(v) {
      const prev = V; V = v; V._at = Date.now(); myPid = v.me;
      show('game'); render(prev);
      clearTimeout(viewTimer);
      if (v.uno && v.uno.ms > 0) viewTimer = setTimeout(() => { if (alive && V === v) render(null); }, v.uno.ms + 60);
    }
    clockTimer = setInterval(() => {
      if (!alive || !V || V.winner != null) return;
      const s = clockBase + Math.floor((Date.now() - clockAt) / 1000);
      E.clock.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    }, 500);

    /* ================= Event ================= */
    E.hand.addEventListener('click', e => {
      const el = e.target.closest('.cd.ok'); if (!el || !V) return;
      const id = +el.dataset.id, c = V.hand.find(x => x.id === id); if (!c) return;
      if (c.c === 'W') { pendingWild = id; E.pick.hidden = false; } else send({ a: 'play', card: id });
    });
    E.pick.addEventListener('click', e => {
      const b = e.target.closest('button[data-c]'); if (!b) return;
      SFX.click(); E.pick.hidden = true; if (pendingWild != null) send({ a: 'play', card: pendingWild, color: b.dataset.c }); pendingWild = null;
    });
    E.deck.addEventListener('click', () => { if (V && V.turn === V.me && !V.pending && V.winner == null) send({ a: 'draw' }); });
    E.acts.addEventListener('click', e => { const b = e.target.closest('button[data-a]'); if (b) send({ a: b.dataset.a }); });
    E.unobtn.addEventListener('click', () => { const a = E.unobtn.dataset.a; if (a) { SFX.click(); send({ a }); } });
    E.solo.addEventListener('click', async () => {
      await refreshMe(); nm(); SFX.click(); isHost = true; const n = +E.nbots.value || 3;
      P = [{ name: myName, bot: false, av: myAv, conn: null, score: 0 }];
      for (let i = 0; i < n; i++) P.push({ name: BOT_NAMES[i] || 'Bot' + (i + 1), bot: true, em: BOT_EM[i % BOT_EM.length], conn: null, score: 0 });
      startRound();
    });
    E.host.addEventListener('click', hostRoom);
    E.join.addEventListener('click', joinRoom);
    E.code.addEventListener('keydown', e => { if (e.key === 'Enter') joinRoom(); });
    E.copy.addEventListener('click', () => { try { navigator.clipboard.writeText(roomCode); E.copy.textContent = 'Tersalin!'; setTimeout(() => { E.copy.textContent = 'Salin kode'; }, 1400); } catch (e) { /* */ } });
    E.addbot.addEventListener('click', () => { if (isHost && !started && P.length < MAXP) { const bi = P.filter(p => p.bot).length; P.push({ name: BOT_NAMES[bi % 5], bot: true, em: BOT_EM[bi % BOT_EM.length], conn: null, score: 0 }); SFX.click(); lobbyBroadcast(); } });
    E.start.addEventListener('click', () => { if (isHost && P.length >= 2) startRound(); });
    E.again.addEventListener('click', () => { if (isHost) send({ a: 'again' }); });
    function askLeave() {
      if (E.stage.querySelector('.uno-cf')) return;
      const online = !!roomCode, msg = online ? (isHost ? 'Room akan ditutup dan pemain lain akan terputus.' : 'Kamu akan keluar dari room ini.') : 'Permainan yang sedang berjalan akan dihentikan.';
      const d = document.createElement('div'); d.className = 'uno-cf'; d.setAttribute('role', 'alertdialog');
      d.innerHTML = '<div class="card"><div class="ico">\u{1F6AA}</div><h4>Keluar dari game?</h4><p>' + msg + '</p><div class="row"><button type="button" class="no">Batal</button><button type="button" class="yes">Keluar</button></div></div>';
      const close = () => { d.remove(); document.removeEventListener('keydown', onKey, true); };
      const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
      d.addEventListener('click', e => { if (e.target === d) close(); });
      d.querySelector('.no').onclick = () => { SFX.click(); close(); };
      d.querySelector('.yes').onclick = () => { close(); SFX.click(); toMenu(''); };
      document.addEventListener('keydown', onKey, true);
      E.stage.appendChild(d); d.querySelector('.no').focus();
    }
    E.leave1.addEventListener('click', () => toMenu(''));
    E.leave2.addEventListener('click', () => { if (V && started && V.winner == null) askLeave(); else toMenu(''); });
    E.leave3.addEventListener('click', () => toMenu(''));

    function destroy() {
      if (!alive) return; alive = false;
      clearTimeout(botTimer); clearTimeout(unoTimer); clearTimeout(viewTimer); clearTimeout(joinTimer); clearInterval(clockTimer);
      window.removeEventListener('resize', onRs); document.removeEventListener('fullscreenchange', onRs); document.removeEventListener('webkitfullscreenchange', onRs);
      exitFull(); portal.remove();
      window.removeEventListener('rt:supabase-auth', onProf); window.removeEventListener('rt:profile-updated', onProf);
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
