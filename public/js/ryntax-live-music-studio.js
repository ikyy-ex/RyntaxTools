/* RYNTAX LIVE MUSIC STUDIO — Foto Live Music v2
 * Cari musik (Koleksi Ryntax / Audius / Archive / Jamendo / iTunes), susun beberapa
 * kotak musik kaca (glassmorphism) yang melayang pelan ke atas-bawah dengan efek
 * kilau bintang, edit latar foto, lalu ekspor poster PNG.
 * Kontrak global: registerTool({ id, name, category, badge, description, keywords, icon, mount })
 */
(function () {
  'use strict';

  const CSS = `
.rxl{--rx-bg:#0b1020;--rx-panel:rgba(17,24,43,.82);--rx-panel2:rgba(255,255,255,.05);--rx-line:rgba(148,163,255,.22);--rx-txt:#e8edff;--rx-mut:#9aa6c8;--rx-ac:#7c9cff;--rx-ac2:#a78bfa;--rx-gold:#fcd34d;color:var(--rx-txt);font-family:inherit;min-height:70vh}
.rxl *{box-sizing:border-box}
.rxl-hero{padding:20px 22px;border:1px solid var(--rx-line);border-radius:22px;margin-bottom:16px;background:radial-gradient(circle at 92% 0%,rgba(124,156,255,.28),transparent 46%),radial-gradient(circle at 8% 100%,rgba(167,139,250,.22),transparent 45%),linear-gradient(135deg,#141b36,#0a0d1c)}
.rxl-kicker{font-size:.7rem;letter-spacing:.22em;color:#b8c6ff;font-weight:900;text-transform:uppercase}
.rxl-hero h2{font-size:clamp(1.45rem,4.6vw,2.15rem);margin:8px 0 6px;font-weight:900;letter-spacing:.02em}
.rxl-hero p{color:#c3cbe8;margin:0;line-height:1.55;font-size:.92rem;max-width:60ch}
.rxl-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}
@media(min-width:1080px){.rxl-grid{grid-template-columns:292px minmax(0,1fr) 316px}}
.rxl-panel{border:1px solid var(--rx-line);border-radius:18px;background:var(--rx-panel);padding:15px;min-width:0;backdrop-filter:blur(14px)}
.rxl-panel h3{margin:0 0 12px;font-size:.98rem;font-weight:900;letter-spacing:.02em;display:flex;align-items:center;gap:8px}
.rxl-panel h3 .dot{width:8px;height:8px;border-radius:50%;background:linear-gradient(135deg,var(--rx-ac),var(--rx-ac2));box-shadow:0 0 10px var(--rx-ac)}
.rxl-field{width:100%;min-width:0;padding:11px 13px;border:1px solid var(--rx-line);border-radius:12px;background:#0e1530;color:var(--rx-txt);outline:none;font:inherit}
.rxl-field:focus{border-color:var(--rx-ac)}
.rxl-btn{border:0;border-radius:12px;padding:11px 15px;font-weight:800;background:linear-gradient(135deg,var(--rx-ac),var(--rx-ac2));color:#0b1026;cursor:pointer;font:inherit;display:inline-flex;align-items:center;justify-content:center;gap:7px;transition:transform .12s ease,filter .12s ease}
.rxl-btn:hover{filter:brightness(1.08)}
.rxl-btn:active{transform:scale(.97)}
.rxl-btn.alt{background:var(--rx-panel2);color:var(--rx-txt);border:1px solid var(--rx-line)}
.rxl-btn.sm{padding:7px 10px;font-size:.78rem;border-radius:10px}
.rxl-btn:disabled{opacity:.45;cursor:not-allowed}
.rxl-form{display:grid;gap:8px}
.rxl-row{display:flex;gap:8px}
.rxl-chips{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
.rxl-chip{font-size:.68rem;font-weight:800;padding:4px 9px;border-radius:999px;border:1px solid var(--rx-line);color:var(--rx-mut);background:var(--rx-panel2)}
.rxl-chip.ok{color:#86efac;border-color:rgba(134,239,172,.35)}
.rxl-chip.err{color:#fca5a5;border-color:rgba(252,165,165,.35)}
.rxl-results{display:grid;gap:8px;margin-top:12px;max-height:392px;overflow:auto;padding-right:2px}
.rxl-results::-webkit-scrollbar{width:8px}.rxl-results::-webkit-scrollbar-thumb{background:rgba(148,163,255,.25);border-radius:8px}
.rxl-track{display:flex;gap:10px;align-items:center;padding:9px;border:1px solid rgba(148,163,255,.14);border-radius:13px;background:var(--rx-panel2)}
.rxl-track img{width:46px;height:46px;object-fit:cover;border-radius:10px;background:#1b2444;flex:none}
.rxl-track .ph{width:46px;height:46px;border-radius:10px;background:#1b2444;display:flex;align-items:center;justify-content:center;color:#8fa3e8;flex:none}
.rxl-track .meta{min-width:0;flex:1}
.rxl-track b,.rxl-track small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rxl-track b{font-size:.84rem}
.rxl-track small{color:var(--rx-mut);font-size:.72rem;margin-top:3px}
.rxl-track .src{font-size:.6rem;font-weight:900;letter-spacing:.06em;text-transform:uppercase;color:#b8c6ff;margin-right:5px}
.rxl-track .acts{display:flex;gap:5px;flex:none}
.rxl-status{font-size:.78rem;color:var(--rx-mut);margin-top:10px;line-height:1.5;min-height:1.2em}
.rxl-status.warn{color:#fcd34d}
/* ---- Stage ---- */
.rxl-stage{position:relative;min-height:520px;border-radius:20px;overflow:hidden;border:1px solid var(--rx-line);background:radial-gradient(circle at 50% 0%,rgba(99,102,241,.28),transparent 58%),linear-gradient(150deg,#131a38,#070a16);padding:0}
@media(max-width:640px){.rxl-stage{min-height:430px}}
.rxl-bgimg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 50%;transform:scale(1);filter:blur(0) brightness(1);display:none}
.rxl-tint{position:absolute;inset:0;background:linear-gradient(160deg,rgba(7,10,24,.28),rgba(20,14,48,.55));pointer-events:none}
.rxl-sparks{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:3}
.rxl-spark{position:absolute;width:9px;height:9px;color:#7dd3fc;opacity:0;animation:rxlTw var(--sd,2.6s) ease-in-out var(--sdel,0s) infinite}
.rxl-spark::before,.rxl-spark::after{content:"";position:absolute;inset:0;background:currentColor;clip-path:polygon(50% 0,63% 37%,100% 50%,63% 63%,50% 100%,37% 63%,0 50%,37% 37%);filter:drop-shadow(0 0 4px currentColor)}
.rxl-spark::after{transform:rotate(90deg) scale(.55);opacity:.85}
@keyframes rxlTw{0%,100%{opacity:0;transform:scale(.35) rotate(0deg)}45%{opacity:.95;transform:scale(1) rotate(45deg)}70%{opacity:.35;transform:scale(.7) rotate(70deg)}}
.rxl-empty{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:#aeb9e6;text-align:center;padding:24px;z-index:1}
.rxl-empty .big{width:64px;height:64px;border-radius:18px;border:1px dashed var(--rx-line);display:flex;align-items:center;justify-content:center;color:#8fa3e8}
/* ---- Floating music cards (3D glassmorphism) ---- */
.rxl-stage{perspective:1150px}
.rxl-card{position:absolute;cursor:grab;touch-action:none;user-select:none;transform-style:preserve-3d}
.rxl-card-float{animation:rxlFloat var(--dur,3.6s) ease-in-out var(--del,0s) infinite;transform-style:preserve-3d}
.rxl-card.no-float .rxl-card-float{animation:none}
@keyframes rxlFloat{0%,100%{transform:translateY(0) translateZ(0) scale(1)}50%{transform:translateY(calc(var(--amp,12px) * -1)) translateZ(18px) scale(1.015)}}
.rxl-card-inner{position:relative;border:1px solid rgba(255,255,255,.38);border-radius:20px;background:linear-gradient(155deg,rgba(255,255,255,.26),rgba(160,180,255,.10) 48%,rgba(255,255,255,.08));backdrop-filter:blur(20px) saturate(1.25);-webkit-backdrop-filter:blur(20px) saturate(1.25);box-shadow:0 26px 55px rgba(2,6,23,.55),0 8px 22px rgba(2,6,23,.35),inset 0 1px 0 rgba(255,255,255,.35),inset 0 -14px 28px rgba(120,140,255,.10);padding:12px;display:grid;gap:10px;transform:rotateX(var(--rx,8deg)) rotateY(var(--ry,-10deg)) rotateZ(calc(var(--rot,0deg) + var(--rz,0deg)));transform-style:preserve-3d;transition:box-shadow .2s ease,border-color .2s ease}
.rxl-card-inner::before{content:"";position:absolute;left:10%;right:10%;top:0;height:38%;border-radius:20px 20px 50% 50%;background:linear-gradient(180deg,rgba(255,255,255,.22),transparent);pointer-events:none}
.rxl-card.selected .rxl-card-inner{border-color:rgba(125,211,252,.9);box-shadow:0 26px 60px rgba(2,6,23,.6),0 0 0 2px rgba(125,211,252,.45),inset 0 1px 0 rgba(255,255,255,.4)}
.rxl-card.playing .rxl-card-inner{box-shadow:0 26px 60px rgba(76,29,149,.45),0 0 26px rgba(139,92,246,.28),inset 0 1px 0 rgba(255,255,255,.35)}
.rxl-card-top{display:flex;justify-content:space-between;align-items:center;font-size:.6rem;font-weight:900;letter-spacing:.16em;color:rgba(255,255,255,.72)}
.rxl-card-close{border:0;background:rgba(0,0,0,.25);color:#fff;width:20px;height:20px;border-radius:50%;cursor:pointer;display:flex;align-items:center;justify-content:center;line-height:1}
.rxl-card-body{display:flex;gap:11px;align-items:center}
.rxl-card-cover{width:62px;height:62px;border-radius:13px;object-fit:cover;background:#1b2444;flex:none;box-shadow:0 6px 18px rgba(0,0,0,.4)}
.rxl-card-cover.ph{display:flex;align-items:center;justify-content:center;color:#8fa3e8}
.rxl-card-meta{min-width:0;flex:1}
.rxl-card-meta b{display:block;font-size:.84rem;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rxl-card-meta small{display:block;font-size:.68rem;color:rgba(255,255,255,.7);margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rxl-eq{height:20px;display:flex;align-items:flex-end;gap:3px}
.rxl-eq i{width:4px;border-radius:4px;background:linear-gradient(180deg,#c4b5fd,#7dd3fc);height:7px}
.rxl-card.playing .rxl-eq i{animation:rxleq .72s ease-in-out infinite alternate}
.rxl-card.playing .rxl-eq i:nth-child(2){animation-delay:.18s}.rxl-card.playing .rxl-eq i:nth-child(3){animation-delay:.36s}.rxl-card.playing .rxl-eq i:nth-child(4){animation-delay:.1s}
@keyframes rxleq{from{height:5px}to{height:18px}}
.rxl-card-foot{display:flex;align-items:center;justify-content:space-between;gap:8px}
.rxl-card-foot .ctl{display:flex;align-items:center;gap:5px;flex:none}
.rxl-mini-ctl{border:0;background:rgba(255,255,255,.12);color:#fff;width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer}
.rxl-mini-ctl:hover{background:rgba(255,255,255,.24)}
.rxl-card-play{border:0;width:34px;height:34px;border-radius:50%;background:#fff;color:#0b1026;cursor:pointer;display:flex;align-items:center;justify-content:center;flex:none;box-shadow:0 6px 16px rgba(0,0,0,.35)}
.rxl-card-time{font-size:.66rem;color:rgba(255,255,255,.72);font-variant-numeric:tabular-nums}
/* ---- Player bar ---- */
.rxl-pbar{display:flex;align-items:center;gap:10px;margin-top:12px;padding:11px 13px;border:1px solid var(--rx-line);border-radius:15px;background:var(--rx-panel2)}
.rxl-pbar button{border:0;background:transparent;color:var(--rx-txt);cursor:pointer;padding:6px;display:flex;align-items:center}
.rxl-pbar .main{width:40px;height:40px;border-radius:50%;background:linear-gradient(135deg,var(--rx-ac),var(--rx-ac2));color:#0b1026}
.rxl-pbar input[type=range]{flex:1;min-width:0;accent-color:var(--rx-ac)}
.rxl-pbar .tm{font-size:.7rem;color:var(--rx-mut);font-variant-numeric:tabular-nums}
/* ---- Settings tabs ---- */
.rxl-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
.rxl-tab{border:1px solid var(--rx-line);background:var(--rx-panel2);color:var(--rx-mut);border-radius:10px;padding:7px 11px;font-size:.76rem;font-weight:800;cursor:pointer}
.rxl-tab.on{background:linear-gradient(135deg,var(--rx-ac),var(--rx-ac2));color:#0b1026;border-color:transparent}
.rxl-set{display:none;gap:12px}
.rxl-set.on{display:grid}
.rxl-set label{display:grid;gap:5px;font-size:.76rem;font-weight:700;color:#c7d0ee}
.rxl-set .lab-row{display:flex;justify-content:space-between;font-size:.72rem;color:var(--rx-mut);font-weight:800}
.rxl-set input[type=range]{width:100%;accent-color:var(--rx-ac)}
.rxl-set input[type=text],.rxl-set select{width:100%}
.rxl-actions{display:flex;flex-wrap:wrap;gap:7px}
.rxl-hint{font-size:.72rem;color:var(--rx-mut);line-height:1.55;border:1px dashed var(--rx-line);border-radius:12px;padding:9px 11px}
.rxl-grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
@media(max-width:560px){.rxl-grid2{grid-template-columns:1fr}}
.rxl-swatch{width:26px;height:26px;border-radius:50%;border:2px solid transparent;cursor:pointer}
.rxl-swatch.on{border-color:#fff;box-shadow:0 0 0 2px rgba(255,255,255,.25)}
.rxl-stagewrap{position:relative}
@media(prefers-reduced-motion:reduce){.rxl-card-float,.rxl-spark,.rxl-card.playing .rxl-eq i{animation:none !important}}
`;

  const SVG = {
    play: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
    pause: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/></svg>',
    plus: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    close: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    note: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
    prev: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M19 5.5 10 12l9 6.5zM6 5h2.5v14H6z"/></svg>',
    next: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M5 5.5 14 12l-9 6.5zM15.5 5H18v14h-2.5z"/></svg>',
    image: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="m5 18 5-5 3 3 3-3 3 3"/></svg>',
    dl: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>',
    spark: '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8z"/></svg>',
    up: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
    down: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12l7 7 7-7"/></svg>',
    dup: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="3"/><path d="M4 16V6a2 2 0 0 1 2-2h10"/></svg>'
  };

  const RATIOS = { '9:16': [1080, 1920], '1:1': [1080, 1080], '4:5': [1080, 1350], '16:9': [1920, 1080] };
  const POS = [[20, 12], [57, 9], [9, 44], [55, 46], [27, 71], [66, 68], [13, 26], [72, 28]];
  const LS_KEY = 'rxl-studio-v1';

  function mount(root) {
    if (!document.getElementById('rxl-css')) {
      const st = document.createElement('style'); st.id = 'rxl-css'; st.textContent = CSS; document.head.appendChild(st);
    }

    root.innerHTML = `<div class="rxl">
      <section class="rxl-hero">
        <div class="rxl-kicker">Ryntax • Creative Audio Studio</div>
        <h2>Foto Live Music Studio</h2>
        <p>Cari lagu, pasang beberapa kotak musik kaca yang melayang pelan dengan kilau bintang, edit latar foto, lalu ekspor poster gaya foto live seperti wallpaper musik.</p>
      </section>
      <div class="rxl-grid">
        <!-- Panel kiri: cari musik -->
        <section class="rxl-panel">
          <h3><span class="dot"></span>Cari Musik</h3>
          <form class="rxl-form" id="rxl-form">
            <input class="rxl-field" id="rxl-q" placeholder="Judul lagu, penyanyi, atau band…" autocomplete="off">
            <div class="rxl-row">
              <select class="rxl-field" id="rxl-type">
                <option value="all">Semua sumber</option>
                <option value="track">Judul lagu</option>
                <option value="artist">Penyanyi / Band</option>
                <option value="album">Album</option>
                <option value="genre">Genre</option>
              </select>
              <button class="rxl-btn" type="submit">${SVG.spark} Cari</button>
            </div>
            <div class="rxl-row">
              <button class="rxl-btn alt sm" type="button" id="rxl-trend">Trending</button>
              <button class="rxl-btn alt sm" type="button" id="rxl-manual">${SVG.plus} Kartu manual</button>
            </div>
          </form>
          <div class="rxl-chips" id="rxl-chips"></div>
          <div class="rxl-results" id="rxl-results"><div class="rxl-status">Ketik kata kunci lalu cari. Hasil dari Koleksi Ryntax, Audius, Internet Archive, Jamendo, dan pratinjau Apple.</div></div>
          <div class="rxl-status" id="rxl-status">Menyiapkan studio…</div>
        </section>

        <!-- Panel tengah: panggung -->
        <section class="rxl-panel">
          <h3><span class="dot"></span>Panggung Foto Live</h3>
          <div class="rxl-stagewrap">
            <div class="rxl-stage" id="rxl-stage">
              <img class="rxl-bgimg" id="rxl-bgimg" alt="">
              <div class="rxl-tint" id="rxl-tint"></div>
              <div class="rxl-sparks" id="rxl-sparks"></div>
              <div id="rxl-cards"></div>
              <div class="rxl-empty" id="rxl-empty">${SVG.note}<b>Belum ada kotak lagu</b><span style="font-size:.8rem">Cari lagu lalu tekan tombol + pada hasil, atau geser kotak untuk menata posisinya.</span></div>
            </div>
          </div>
          <div class="rxl-pbar">
            <button id="rxl-prev" aria-label="Sebelumnya">${SVG.prev}</button>
            <button class="main" id="rxl-play" aria-label="Putar / jeda">${SVG.play}</button>
            <button id="rxl-next" aria-label="Berikutnya">${SVG.next}</button>
            <input type="range" id="rxl-progress" min="0" max="1000" value="0" aria-label="Posisi lagu">
            <span class="tm" id="rxl-time">0:00</span><span class="tm" id="rxl-dur">0:00</span>
          </div>
        </section>

        <!-- Panel kanan: pengaturan -->
        <section class="rxl-panel">
          <h3><span class="dot"></span>Pengaturan Studio</h3>
          <div class="rxl-tabs" id="rxl-tabs">
            <button class="rxl-tab on" data-tab="card">Kartu</button>
            <button class="rxl-tab" data-tab="bg">Latar Foto</button>
            <button class="rxl-tab" data-tab="fx">Efek Kilau</button>
            <button class="rxl-tab" data-tab="poster">Poster</button>
          </div>

          <div class="rxl-set on" id="set-card">
            <label>Ukuran kotak <span class="lab-row"><span id="rxl-w-v">220 px</span></span><input type="range" id="rxl-w" min="170" max="320" value="220"></label>
            <label>Transparansi isi <span class="lab-row"><span id="rxl-a-v">92%</span></span><input type="range" id="rxl-a" min="45" max="100" value="92"></label>
            <label>Miring kotak (rotasi) <span class="lab-row"><span id="rxl-r-v">0°</span></span><input type="range" id="rxl-r" min="-12" max="12" value="0"></label>
            <label>Jarak gerak naik-turun <span class="lab-row"><span id="rxl-am-v">12 px</span></span><input type="range" id="rxl-am" min="0" max="30" value="12"></label>
            <label>Kecepatan melayang <span class="lab-row"><span id="rxl-sp-v">3.6 dtk</span></span><input type="range" id="rxl-sp" min="1.6" max="6" step="0.2" value="3.6"></label>
            <label class="lab-row" style="grid-auto-flow:column;justify-content:space-between;align-items:center">Gerak pelan aktif <input type="checkbox" id="rxl-float" checked style="width:18px;height:18px"></label>
            <div class="rxl-actions">
              <button class="rxl-btn alt sm" id="rxl-dup">${SVG.dup} Duplikat</button>
              <button class="rxl-btn alt sm" id="rxl-up">${SVG.up} Ke depan</button>
              <button class="rxl-btn alt sm" id="rxl-down">${SVG.down} Ke belakang</button>
              <button class="rxl-btn alt sm" id="rxl-del">${SVG.close} Hapus</button>
            </div>
            <p class="rxl-hint">Pilih satu kotak di panggung dulu (klik kotak), lalu atur dari sini. Geser langsung di panggung untuk memindahkan posisi.</p>
          </div>

          <div class="rxl-set" id="set-bg">
            <label>Foto latar<input type="file" id="rxl-wall" accept="image/*"></label>
            <label>Zoom foto <span class="lab-row"><span id="rxl-z-v">1.00×</span></span><input type="range" id="rxl-z" min="1" max="1.8" step="0.02" value="1"></label>
            <label>Posisi vertikal <span class="lab-row"><span id="rxl-p-v">50%</span></span><input type="range" id="rxl-p" min="0" max="100" value="50"></label>
            <label>Blur foto <span class="lab-row"><span id="rxl-b-v">0 px</span></span><input type="range" id="rxl-b" min="0" max="14" value="0"></label>
            <label>Kecerahan <span class="lab-row"><span id="rxl-br-v">100%</span></span><input type="range" id="rxl-br" min="60" max="140" value="100"></label>
            <label>Gelap overlay <span class="lab-row"><span id="rxl-sh-v">42%</span></span><input type="range" id="rxl-sh" min="0" max="85" value="42"></label>
            <div class="rxl-actions"><button class="rxl-btn alt sm" id="rxl-bgreset">Reset latar</button></div>
            <p class="rxl-hint">Foto tersimpan di perangkat ini selama studio dibuka. Poster ekspor mengikuti foto, posisi, dan gelap yang diatur.</p>
          </div>

          <div class="rxl-set" id="set-fx">
            <label class="lab-row" style="grid-auto-flow:column;justify-content:space-between;align-items:center">Efek kilau bintang <input type="checkbox" id="rxl-fxon" checked style="width:18px;height:18px"></label>
            <label>Jumlah bintang <span class="lab-row"><span id="rxl-fn-v">18</span></span><input type="range" id="rxl-fn" min="0" max="28" value="18"></label>
            <label>Kecepatan kilau <span class="lab-row"><span id="rxl-fs-v">2.6 dtk</span></span><input type="range" id="rxl-fs" min="1.2" max="6" step="0.2" value="2.6"></label>
            <label>Warna kilau</label>
            <div class="rxl-grid2" style="grid-template-columns:repeat(4,1fr)">
              <button class="rxl-swatch on" data-color="#7dd3fc" style="background:#7dd3fc" aria-label="Cyan"></button>
              <button class="rxl-swatch" data-color="#c4b5fd" style="background:#c4b5fd" aria-label="Violet"></button>
              <button class="rxl-swatch" data-color="#fcd34d" style="background:#fcd34d" aria-label="Emas"></button>
              <button class="rxl-swatch" data-color="#f9a8d4" style="background:#f9a8d4" aria-label="Pink"></button>
            </div>
          </div>

          <div class="rxl-set" id="set-poster">
            <label>Rasio poster
              <select id="rxl-ratio">
                <option value="9:16" selected>9:16 Wallpaper HP (1080×1920)</option>
                <option value="1:1">1:1 Kotak (1080×1080)</option>
                <option value="4:5">4:5 Feed (1080×1350)</option>
                <option value="16:9">16:9 Layar (1920×1080)</option>
              </select>
            </label>
            <label>Caption di poster<input type="text" id="rxl-caption" maxlength="60" placeholder="mis. foto live • favs"></label>
            <button class="rxl-btn" id="rxl-save">${SVG.dl} Simpan Poster PNG</button>
            <div class="rxl-actions">
              <button class="rxl-btn alt sm" id="rxl-shuffle">Acak susunan kotak</button>
              <button class="rxl-btn alt sm" id="rxl-clear">Kosongkan panggung</button>
            </div>
            <p class="rxl-hint">Poster menggambar ulang latar + semua kotak lagu sebagai PNG. Audio tidak ikut terekspor; tombol unduh lagu penuh mengikuti izin hak cipta sumber.</p>
          </div>
        </section>
      </div>
    </div>`;

    const $ = s => root.querySelector(s);
    const audio = new Audio(); audio.preload = 'metadata';
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fmt = n => { n = Math.floor(Number(n) || 0); return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); };
    const streamUrl = t => '/api/ryntax-music?stream=' + encodeURIComponent(t.id);
    const say = (t, warn) => { const el = $('#rxl-status'); el.textContent = t; el.classList.toggle('warn', !!warn); };

    const S = {
      cards: [], results: [], sources: {}, playingUid: null, selectedUid: null,
      settings: {
        card: { w: 220, a: 92, rot: 0, amp: 12, speed: 3.6, float: true },
        bg: { zoom: 1, pos: 50, blur: 0, bright: 1, shade: .42, dataUrl: '' },
        fx: { on: true, n: 18, speed: 2.6, color: '#7dd3fc' },
        ratio: '9:16', caption: ''
      },
      uid: 1
    };

    /* ---------- persistensi ---------- */
    function persist() {
      try {
        const data = { cards: S.cards.map(c => ({ ...c, track: c.track })), settings: S.settings, playingUid: S.playingUid };
        localStorage.setItem(LS_KEY, JSON.stringify(data));
      } catch (e) { /* kuota localStorage penuh: abaikan */ }
    }
    function restore() {
      try {
        const d = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); if (!d) return;
        if (Array.isArray(d.cards)) S.cards = d.cards;
        if (d.settings) S.settings = Object.assign(S.settings, d.settings, { card: Object.assign(S.settings.card, d.settings.card || {}), bg: Object.assign(S.settings.bg, d.settings.bg || {}), fx: Object.assign(S.settings.fx, d.settings.fx || {}) });
        S.playingUid = d.playingUid || null;
        S.uid = S.cards.reduce((m, c) => Math.max(m, +String(c.uid).replace('c', '') || 0), 0) + 1;
      } catch (e) { /* abaikan */ }
    }

    /* ---------- render: kartu ---------- */
    const coverHTML = t => t.cover ? `<img class="rxl-card-cover" src="${esc(t.cover)}" alt="" referrerpolicy="no-referrer">` : `<span class="rxl-card-cover ph">${SVG.note}</span>`;
    function cardHTML(c, idx) {
      const t = c.track, sel = c.uid === S.selectedUid, act = c.uid === S.playingUid;
      const bars = '<span class="rxl-eq">' + '<i></i>'.repeat(4) + '</span>';
      const rxSet = [12, 8, 13, 9, 11, 7, 12, 8], rySet = [-13, 11, -10, 13, -12, 10, -13, 11], rzSet = [-6, 5, -4, 7, -7, 4, -5, 6];
      const rx = rxSet[idx % rxSet.length], ry = rySet[idx % rySet.length], rz = rzSet[idx % rzSet.length];
      return `<div class="rxl-card ${sel ? 'selected' : ''} ${act ? 'playing' : ''} ${S.settings.card.float ? '' : 'no-float'}" data-uid="${c.uid}"
        style="left:${c.x}%;top:${c.y}%;width:${c.w || S.settings.card.w}px;max-width:78%;--rx:${rx}deg;--ry:${ry}deg;--rz:${rz}deg;--rot:${c.rot ?? S.settings.card.rot}deg;--amp:${c.amp ?? S.settings.card.amp}px;--dur:${c.speed ?? S.settings.card.speed}s;--del:${(idx % 5) * .35}s">
        <div class="rxl-card-float"><div class="rxl-card-inner" style="opacity:${(c.alpha ?? S.settings.card.a) / 100}">
          <div class="rxl-card-top"><span>RYNTAX LIVE</span><button class="rxl-card-close" data-c="close" aria-label="Hapus kotak">${SVG.close}</button></div>
          <div class="rxl-card-body">${coverHTML(t)}<div class="rxl-card-meta"><b>${esc(t.title || 'Judul lagu')}</b><small>${esc(t.artist || 'Artis')}${t.src ? ' · ' + esc(String(t.src).toUpperCase()) : ''}</small></div></div>
          <div class="rxl-card-foot">${bars}<span class="rxl-card-time">${t.duration ? fmt(t.duration) : '—:--'}</span><span class="ctl"><button class="rxl-mini-ctl" data-c="prev" aria-label="Sebelumnya">${SVG.prev}</button><button class="rxl-card-play" data-c="play" aria-label="Putar">${act && !audio.paused ? SVG.pause : SVG.play}</button><button class="rxl-mini-ctl" data-c="next" aria-label="Berikutnya">${SVG.next}</button></span></div>
        </div></div></div>`;
    }
    function renderCards() {
      $('#rxl-cards').innerHTML = S.cards.map((c, i) => cardHTML(c, i)).join('');
      $('#rxl-empty').style.display = S.cards.length ? 'none' : 'flex';
      syncCardPanel();
    }

    /* ---------- render: hasil pencarian ---------- */
    function renderChips() {
      const order = [['drive', 'Drive'], ['audius', 'Audius'], ['archive', 'Archive'], ['jamendo', 'Jamendo'], ['itunes', 'Apple']];
      $('#rxl-chips').innerHTML = order.map(([k, label]) => {
        const st = S.sources[k];
        const cls = st === 'ok' ? 'ok' : st === 'error' ? 'err' : '';
        return `<span class="rxl-chip ${cls}">${label} · ${st || 'off'}</span>`;
      }).join('');
    }
    function renderResults() {
      const box = $('#rxl-results');
      if (!S.results.length) { box.innerHTML = '<div class="rxl-status">Belum ada hasil. Coba kata kunci lain atau tekan Trending.</div>'; return; }
      box.innerHTML = S.results.map((t, i) => `<div class="rxl-track">${t.cover ? `<img src="${esc(t.cover)}" alt="" referrerpolicy="no-referrer">` : `<span class="ph">${SVG.note}</span>`}
        <div class="meta"><b><span class="src">${esc(t.src || 'music')}</span>${esc(t.title || '-')}</b><small>${esc(t.artist || 'Tanpa artis')}${t.duration ? ' · ' + fmt(t.duration) : ''}</small></div>
        <div class="acts">
          <button class="rxl-btn alt sm" data-play="${i}" title="Putar langsung">${SVG.play}</button>
          <button class="rxl-btn sm" data-add="${i}" title="Jadikan kotak">${SVG.plus}</button>
          <button class="rxl-btn alt sm" data-dl="${i}" title="Unduh (mengikuti izin hak cipta sumber)" ${(t.dl === false || t.allowed === false) ? 'disabled' : ''}>${SVG.dl}</button>
        </div></div>`).join('');
    }

    /* ---------- render: kilau ---------- */
    function renderSparks() {
      const fx = S.settings.fx, n = fx.on ? fx.n : 0;
      let html = '';
      for (let i = 0; i < n; i++) {
        const x = (i * 37 + 13) % 96 + 1.5, y = (i * 53 + 21) % 92 + 2, sd = (fx.speed * (0.7 + (i % 4) * .18)).toFixed(2), sdel = ((i % 7) * .31).toFixed(2);
        html += `<span class="rxl-spark" style="left:${x}%;top:${y}%;color:${fx.color};--sd:${sd}s;--sdel:${sdel}s;transform:scale(${0.7 + (i % 3) * .22})"></span>`;
      }
      $('#rxl-sparks').innerHTML = html;
    }

    /* ---------- kartu CRUD ---------- */
    function addTrackAsCard(t, autoplay) {
      if (S.cards.length >= 8) { say('Maksimal 8 kotak di panggung. Hapus salah satu dulu.', true); return; }
      const slot = POS[S.cards.length % POS.length];
      const c = { uid: 'c' + (S.uid++), uidNum: S.uid, x: slot[0], y: slot[1], w: S.settings.card.w, alpha: S.settings.card.a, rot: S.settings.card.rot, amp: S.settings.card.amp, speed: S.settings.card.speed, track: Object.assign({}, t) };
      S.cards.push(c); S.selectedUid = c.uid; renderCards(); persist();
      if (autoplay) playCard(c);
      say(`Kotak ditambahkan: ${t.title || 'tanpa judul'}`);
    }
    const byUid = u => S.cards.find(c => c.uid === u);
    function selectCard(u) { S.selectedUid = u; renderCards(); }
    function removeCard(u) { S.cards = S.cards.filter(c => c.uid !== u); if (S.selectedUid === u) S.selectedUid = S.cards[S.cards.length - 1] ? S.cards[S.cards.length - 1].uid : null; if (S.playingUid === u) { audio.pause(); audio.removeAttribute('src'); S.playingUid = null; updatePlayBtn(); } renderCards(); persist(); }

    /* ---------- pemutar ---------- */
    function updatePlayBtn() { $('#rxl-play').innerHTML = (!audio.paused && S.playingUid) ? SVG.pause : SVG.play; }
    function playCard(c) {
      if (!c) return;
      const t = c.track;
      if (t.manual || !t.id || String(t.id).indexOf('manual:') === 0) { say('Kartu manual: tambahkan lagu dari hasil pencarian untuk diputar.', true); return; }
      S.playingUid = c.uid; S.selectedUid = c.uid;
      audio.src = streamUrl(t);
      audio.play().then(() => { updatePlayBtn(); renderCards(); }).catch(() => say('Audio tidak dapat diputar dari sumber ini. Periksa koneksi / fungsi musik server.', true));
      renderCards(); persist();
    }
    function stopActive() { audio.pause(); S.playingUid = null; updatePlayBtn(); renderCards(); }
    $('#rxl-play').onclick = () => {
      if (!S.playingUid) { const c = S.cards[0]; if (c) playCard(c); else say('Belum ada lagu di panggung.'); return; }
      if (audio.paused) audio.play().catch(() => {}); else audio.pause();
    };
    function playPrev() { const i = S.cards.findIndex(c => c.uid === S.playingUid); if (i > 0) playCard(S.cards[i - 1]); else if (S.cards.length) playCard(S.cards[0]); }
    function playNext() { const i = S.cards.findIndex(c => c.uid === S.playingUid); if (i >= 0 && i < S.cards.length - 1) playCard(S.cards[i + 1]); else if (S.cards.length) playCard(S.cards[S.cards.length - 1]); }
    $('#rxl-prev').onclick = playPrev;
    $('#rxl-next').onclick = playNext;
    audio.addEventListener('play', () => { updatePlayBtn(); renderCards(); });
    audio.addEventListener('pause', () => { updatePlayBtn(); renderCards(); });
    audio.addEventListener('timeupdate', () => { if (audio.duration) { $('#rxl-progress').value = Math.round(audio.currentTime / audio.duration * 1000); $('#rxl-time').textContent = fmt(audio.currentTime); $('#rxl-dur').textContent = fmt(audio.duration); } });
    $('#rxl-progress').addEventListener('input', e => { if (audio.duration) audio.currentTime = audio.duration * (+e.target.value / 1000); });
    audio.addEventListener('ended', () => { const i = S.cards.findIndex(c => c.uid === S.playingUid); if (i >= 0 && i < S.cards.length - 1) playCard(S.cards[i + 1]); });

    /* ---------- pencarian ---------- */
    $('#rxl-form').addEventListener('submit', async e => {
      e.preventDefault();
      const q = $('#rxl-q').value.trim(), type = $('#rxl-type').value;
      if (!q) { say('Ketik judul lagu atau penyanyi dulu.', true); return; }
      say('Mencari musik…'); $('#rxl-results').innerHTML = '<div class="rxl-status">Memuat hasil…</div>';
      try {
        const r = await fetch('/api/ryntax-music?q=' + encodeURIComponent(q) + '&type=' + encodeURIComponent(type), { cache: 'no-store' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const d = await r.json();
        S.results = d.results || []; S.sources = d.sources || {};
        renderChips(); renderResults();
        say(S.results.length ? S.results.length + ' lagu ditemukan. Tekan + untuk menjadikannya kotak.' : 'Tidak ada hasil. Coba kata kunci lain.');
      } catch (err) {
        S.results = []; renderResults(); renderChips();
        say('Layanan musik server belum aktif di sini (/api/ryntax-music). Kotak tetap bisa disusun manual; saat situs online hasil koleksi akan muncul otomatis.', true);
      }
    });
    $('#rxl-trend').onclick = async () => {
      say('Memuat trending…');
      try {
        const r = await fetch('/api/ryntax-music?trending=1', { cache: 'no-store' }); const d = await r.json();
        S.results = d.results || []; S.sources = d.sources || {}; renderChips(); renderResults();
        say(S.results.length ? 'Trending dimuat. Tekan + pada lagu favorit.' : 'Trending kosong.');
      } catch (e) { say('Trending tidak dapat dimuat (fungsi musik belum aktif).', true); }
    };
    $('#rxl-manual').onclick = () => {
      const title = prompt('Judul lagu untuk kartu manual:') || 'Lagu Tanpa Judul';
      const artist = prompt('Nama penyanyi (boleh kosong):') || 'Artis';
      addTrackAsCard({ id: 'manual:' + Date.now(), title, artist, manual: true, src: 'manual' });
    };

    /* ---------- delegasi klik hasil & kartu ---------- */
    root.addEventListener('click', e => {
      const dl = e.target.closest('[data-dl]'); if (dl) {
        const t = S.results[+dl.dataset.dl]; if (!t) return;
        if (t.dl === false || t.allowed === false) { say('Unduhan penuh tidak diizinkan pemilik hak untuk lagu ini; tombol dinonaktifkan.', true); return; }
        say('Meminta unduhan melalui server Ryntax…');
        const a = document.createElement('a');
        a.href = '/api/ryntax-music?download=' + encodeURIComponent(t.id);
        a.download = (t.title || 'lagu') + ' - ' + (t.artist || 'ryntax');
        document.body.appendChild(a); a.click(); a.remove();
        return;
      }
      const add = e.target.closest('[data-add]'); if (add) { const t = S.results[+add.dataset.add]; if (t) addTrackAsCard(t, false); return; }
      const play = e.target.closest('[data-play]'); if (play) { const t = S.results[+play.dataset.play]; if (t) addTrackAsCard(t, true); return; }

      const cardEl = e.target.closest('.rxl-card'); if (!cardEl) return;
      const c = byUid(cardEl.dataset.uid); if (!c) return;
      const act = e.target.closest('[data-c]');
      if (act && act.dataset.c === 'close') { removeCard(c.uid); return; }
      if (act && act.dataset.c === 'play') { playCard(c); return; }
      if (act && act.dataset.c === 'prev') { playPrev(); return; }
      if (act && act.dataset.c === 'next') { playNext(); return; }
      selectCard(c.uid);
    });

    /* ---------- drag kartu ---------- */
    let drag = null;
    root.addEventListener('pointerdown', e => {
      const cardEl = e.target.closest('.rxl-card'); if (!cardEl) return;
      if (e.target.closest('button')) return;
      const c = byUid(cardEl.dataset.uid); if (!c) return;
      selectCard(c.uid);
      const stage = $('#rxl-stage').getBoundingClientRect(), r = cardEl.getBoundingClientRect();
      drag = { c, dx: e.clientX - r.left, dy: e.clientY - r.top, w: stage.width };
      cardEl.classList.add('no-float');
      try { cardEl.setPointerCapture(e.pointerId); } catch (_) { /* pointer tidak aktif pada sintetis event */ }
      e.preventDefault();
    });
    root.addEventListener('pointermove', e => {
      if (!drag) return; const stage = $('#rxl-stage').getBoundingClientRect(), cardEl = root.querySelector(`.rxl-card[data-uid="${drag.c.uid}"]`); if (!cardEl) return;
      const w = cardEl.offsetWidth || drag.w;
      const x = Math.max(0, Math.min(100 - (w / stage.width) * 100, (e.clientX - stage.left - drag.dx) / stage.width * 100));
      const y = Math.max(0, Math.min(92, (e.clientY - stage.top - drag.dy) / stage.height * 100));
      drag.c.x = +x.toFixed(2); drag.c.y = +y.toFixed(2);
      cardEl.style.left = drag.c.x + '%'; cardEl.style.top = drag.c.y + '%';
    });
    root.addEventListener('pointerup', () => { if (drag) { if (S.settings.card.float) { const el = root.querySelector(`.rxl-card[data-uid="${drag.c.uid}"]`); if (el) el.classList.remove('no-float'); } persist(); drag = null; } });
    root.addEventListener('pointercancel', () => { drag = null; });

    /* ---------- panel Kartu ---------- */
    function syncCardPanel() {
      const c = byUid(S.selectedUid);
      $('#rxl-w').value = c ? c.w : S.settings.card.w;
      $('#rxl-w-v').textContent = (c ? c.w : S.settings.card.w) + ' px';
      $('#rxl-a').value = c ? c.alpha : S.settings.card.a;
      $('#rxl-a-v').textContent = (c ? c.alpha : S.settings.card.a) + '%';
      $('#rxl-r').value = c ? c.rot : S.settings.card.rot;
      $('#rxl-r-v').textContent = (c ? c.rot : S.settings.card.rot) + '°';
      $('#rxl-am').value = c ? c.amp : S.settings.card.amp;
      $('#rxl-am-v').textContent = (c ? c.amp : S.settings.card.amp) + ' px';
      $('#rxl-sp').value = c ? c.speed : S.settings.card.speed;
      $('#rxl-sp-v').textContent = (c ? c.speed : S.settings.card.speed) + ' dtk';
      $('#rxl-float').checked = S.settings.card.float;
    }
    const bindCard = (id, key, fmt2, apply) => {
      $(id).addEventListener('input', e => {
        const v = +e.target.value; const c = byUid(S.selectedUid);
        if (c) { c[key] = v; } else { S.settings.card[key] = v; }
        if (fmt2) $(id + '-v').textContent = fmt2(v);
        if (apply) apply();
        renderCards(); persist();
      });
    };
    bindCard('#rxl-w', 'w', v => v + ' px');
    bindCard('#rxl-a', 'alpha', v => v + '%');
    bindCard('#rxl-r', 'rot', v => v + '°');
    bindCard('#rxl-am', 'amp', v => v + ' px');
    bindCard('#rxl-sp', 'speed', v => v + ' dtk');
    $('#rxl-float').addEventListener('change', e => { S.settings.card.float = e.target.checked; renderCards(); persist(); });
    $('#rxl-dup').onclick = () => { const c = byUid(S.selectedUid); if (!c) return say('Pilih kotak dulu.', true); addTrackAsCard(Object.assign({}, c.track)); const n = S.cards[S.cards.length - 1]; Object.assign(n, { x: Math.min(85, c.x + 8), y: Math.min(82, c.y + 8), w: c.w, alpha: c.alpha, rot: c.rot, amp: c.amp, speed: c.speed }); renderCards(); persist(); };
    $('#rxl-up').onclick = () => { const i = S.cards.findIndex(c => c.uid === S.selectedUid); if (i < 0) return say('Pilih kotak dulu.', true); const [c] = S.cards.splice(i, 1); S.cards.push(c); renderCards(); persist(); say('Kotak dipindah ke depan.'); };
    $('#rxl-down').onclick = () => { const i = S.cards.findIndex(c => c.uid === S.selectedUid); if (i < 0) return say('Pilih kotak dulu.', true); const [c] = S.cards.splice(i, 1); S.cards.unshift(c); renderCards(); persist(); say('Kotak dipindah ke belakang.'); };
    $('#rxl-del').onclick = () => { if (S.selectedUid) removeCard(S.selectedUid); };

    /* ---------- panel Latar ---------- */
    const bgImg = $('#rxl-bgimg');
    function applyBg() {
      const b = S.settings.bg;
      bgImg.style.display = b.dataUrl ? 'block' : 'none';
      if (b.dataUrl) bgImg.src = b.dataUrl;
      bgImg.style.transform = `scale(${b.zoom})`;
      bgImg.style.objectPosition = `50% ${b.pos}%`;
      bgImg.style.filter = `blur(${b.blur}px) brightness(${b.bright})`;
      $('#rxl-tint').style.background = `linear-gradient(160deg,rgba(7,10,24,${b.shade * .6}),rgba(20,14,48,${b.shade}))`;
    }
    $('#rxl-wall').addEventListener('change', e => {
      const f = e.target.files[0]; if (!f) return;
      if (f.size > 1.4 * 1048576) { say('Foto terlalu besar untuk disimpan otomatis (>1,4 MB). Tetap ditampilkan sesi ini.', true); }
      const rd = new FileReader();
      rd.onload = () => { S.settings.bg.dataUrl = String(rd.result); applyBg(); persist(); say('Foto latar dipasang. Atur zoom / posisi / blur di panel Latar Foto.'); };
      rd.readAsDataURL(f);
    });
    const bindBg = (id, key, label, fmt2) => $(id).addEventListener('input', e => { S.settings.bg[key] = +e.target.value; $(label).textContent = fmt2(+e.target.value); applyBg(); persist(); });
    bindBg('#rxl-z', 'zoom', '#rxl-z-v', v => v.toFixed(2) + '×');
    bindBg('#rxl-p', 'pos', '#rxl-p-v', v => v + '%');
    bindBg('#rxl-b', 'blur', '#rxl-b-v', v => v + ' px');
    bindBg('#rxl-br', 'bright', '#rxl-br-v', v => Math.round(v * 100) + '%');
    bindBg('#rxl-sh', 'shade', '#rxl-sh-v', v => Math.round(v * 100) + '%');
    $('#rxl-bgreset').onclick = () => { S.settings.bg = { zoom: 1, pos: 50, blur: 0, bright: 1, shade: .42, dataUrl: '' }; bgImg.removeAttribute('src'); applyBg(); persist(); say('Latar dikembalikan ke gradien default.'); };

    /* ---------- panel Efek ---------- */
    $('#rxl-fxon').addEventListener('change', e => { S.settings.fx.on = e.target.checked; renderSparks(); persist(); });
    $('#rxl-fn').addEventListener('input', e => { S.settings.fx.n = +e.target.value; $('#rxl-fn-v').textContent = e.target.value; renderSparks(); persist(); });
    $('#rxl-fs').addEventListener('input', e => { S.settings.fx.speed = +e.target.value; $('#rxl-fs-v').textContent = (+e.target.value).toFixed(1) + ' dtk'; renderSparks(); persist(); });
    root.querySelectorAll('.rxl-swatch').forEach(b => b.addEventListener('click', () => {
      root.querySelectorAll('.rxl-swatch').forEach(x => x.classList.remove('on')); b.classList.add('on');
      S.settings.fx.color = b.dataset.color; renderSparks(); persist();
    }));

    /* ---------- tabs ---------- */
    root.querySelectorAll('.rxl-tab').forEach(b => b.addEventListener('click', () => {
      root.querySelectorAll('.rxl-tab').forEach(x => x.classList.remove('on')); b.classList.add('on');
      root.querySelectorAll('.rxl-set').forEach(x => x.classList.remove('on'));
      $('#set-' + b.dataset.tab).classList.add('on');
    }));

    /* ---------- Poster ---------- */
    $('#rxl-ratio').addEventListener('change', e => { S.settings.ratio = e.target.value; persist(); });
    $('#rxl-caption').addEventListener('input', e => { S.settings.caption = e.target.value; persist(); });
    $('#rxl-shuffle').onclick = () => { S.cards.forEach((c, i) => { c.x = POS[i % POS.length][0]; c.y = POS[i % POS.length][1]; c.rot = (i % 2 ? -1 : 1) * (i % 3); }); renderCards(); persist(); say('Susunan kotak diacak.'); };
    $('#rxl-clear').onclick = () => { if (!S.cards.length) return; S.cards = []; S.playingUid = null; audio.pause(); updatePlayBtn(); renderCards(); persist(); say('Panggung dikosongkan.'); };

    function coverDraw(ctx, img, cw, ch, pos, zoom) {
      const ratio = img.width / img.height, target = cw / ch;
      let dw, dh, dx = 0, dy = 0;
      if (ratio > target) { dh = ch * zoom; dw = dh * ratio; dx = (cw - dw) / 2; }
      else { dw = cw * zoom; dh = dw / ratio; dy = (ch - dh) * (pos / 100); }
      ctx.drawImage(img, dx, dy, dw, dh);
    }
    const loadImg = src => new Promise(res => { if (!src) return res(null); const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
    function rr(ctx, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    $('#rxl-save').onclick = async () => {
      const [cw, chh] = RATIOS[S.settings.ratio] || RATIOS['9:16'];
      const canvas = document.createElement('canvas'); canvas.width = cw; canvas.height = chh;
      const ctx = canvas.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, cw, chh); g.addColorStop(0, '#151b3d'); g.addColorStop(1, '#090b18');
      ctx.fillStyle = g; ctx.fillRect(0, 0, cw, chh);
      const b = S.settings.bg;
      const bg = b.dataUrl ? await loadImg(b.dataUrl) : null;
      if (bg) { try { ctx.filter = `blur(${b.blur}px) brightness(${b.bright})`; coverDraw(ctx, bg, cw, chh, b.pos, b.zoom); ctx.filter = 'none'; } catch (e) { coverDraw(ctx, bg, cw, chh, b.pos, b.zoom); } }
      ctx.fillStyle = `rgba(9,10,26,${b.shade})`; ctx.fillRect(0, 0, cw, chh);
      const covers = await Promise.all(S.cards.map(c => loadImg(c.track.cover || '')));
      const stage = $('#rxl-stage'), sx = cw / (stage.clientWidth || 600), sy = chh / (stage.clientHeight || 420);
      S.cards.forEach((c, idx) => {
        const t = c.track;
        const cw2 = (c.w || S.settings.card.w) * sx;
        const ch2 = cw2 * 1.02;
        const cx = c.x / 100 * cw, cy = c.y / 100 * chh;
        ctx.save();
        ctx.translate(cx + cw2 / 2, cy + ch2 / 2); ctx.rotate((((c.rot ?? S.settings.card.rot) || 0) + (idx % 2 ? 3.5 : -3.5)) * Math.PI / 180); ctx.transform(1, 0, idx % 2 ? .075 : -.075, .94, 0, 0); ctx.translate(-cw2 / 2, -ch2 / 2);
        ctx.globalAlpha = (c.alpha ?? S.settings.card.a) / 100;
        ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = cw2 * .14; ctx.shadowOffsetY = cw2 * .05;
        ctx.beginPath(); rr(ctx, 0, 0, cw2, ch2, cw2 * .09);
        ctx.fillStyle = 'rgba(255,255,255,.20)'; ctx.fill();
        ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = Math.max(2, cw2 * .012); ctx.stroke();
        const ih = cw2 * .30, ix = cw2 * .1, iy = cw2 * .13;
        const ci = covers[idx];
        if (ci) { ctx.save(); ctx.beginPath(); rr(ctx, ix, iy, ih, ih, ih * .18); ctx.clip(); ctx.drawImage(ci, ix, iy, ih, ih); ctx.restore(); }
        else { ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.beginPath(); rr(ctx, ix, iy, ih, ih, ih * .18); ctx.fill(); }
        ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
        ctx.font = `800 ${Math.max(15, cw2 * .075)}px system-ui, sans-serif`; ctx.textAlign = 'left';
        ctx.fillText(String(t.title || 'Judul lagu').slice(0, 26), cw2 * .1, cw2 * .58);
        ctx.fillStyle = 'rgba(255,255,255,.72)'; ctx.font = `600 ${Math.max(11, cw2 * .052)}px system-ui, sans-serif`;
        ctx.fillText(String(t.artist || 'Artis').slice(0, 30), cw2 * .1, cw2 * .72);
        ctx.restore();
      });
      ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.font = `700 ${Math.round(cw * .026)}px system-ui, sans-serif`;
      if (S.settings.caption) ctx.fillText(S.settings.caption, cw / 2, chh - chh * .07);
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = `800 ${Math.round(cw * .014)}px system-ui, sans-serif`;
      ctx.textAlign = 'right'; ctx.fillText('RYNTAX LIVE MUSIC', cw - cw * .045, chh * .045);
      canvas.toBlob(blob => { if (!blob) { say('Gagal membuat poster.', true); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ryntax-live-music-' + Date.now() + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1500); say('Poster PNG disimpan.'); }, 'image/png');
    };

    /* ---------- init ---------- */
    restore();
    if (S.settings.bg.dataUrl) { bgImg.src = S.settings.bg.dataUrl; }
    applyBg(); renderSparks(); renderCards(); renderChips(); syncCardPanel();
    if (S.playingUid && byUid(S.playingUid)) { /* posisi tersimpan; pengguna menekan putar */ }
    say(S.cards.length ? `${S.cards.length} kotak lagu dimuat ulang.` : 'Studio siap. Cari musik atau mulai dari Trending.');

    /* Handle untuk QA / integrasi lanjutan */
    window.RXLStudio = { addTrackAsCard, state: S, root };
  }

  registerTool({
    id: 'ryntax-live-music-studio',
    name: 'Foto Live Music',
    category: 'Media',
    badge: 'NEW',
    description: 'Studio foto live: cari musik, kotak musik kaca melayang pelan dengan kilau bintang, edit latar foto, tata letak profesional, dan ekspor poster PNG.',
    keywords: 'foto live music ryntax floating player kaca glassmorphism cari lagu poster musik wallpaper sparkle kilau drag drop editor foto',
    icon: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    mount
  });
})();
