/* =====================================================================
   RYNTAXTOOLS — js/fitur.js
   Isi: penggabung tool, arcade/game lama, hub game, akun, XP, favorit,
   pencarian, admin, tema, dll (dipindahkan apa adanya).
   Dimuat SETELAH js/tools-baru.js & js/games-baru.js.
   ===================================================================== */
const App = { goBack() { showPage(detailReturnPage); } };

const Fx = {
  bar() { const b = document.getElementById('fx-bar'); if (!b) return; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); }
};
document.addEventListener('pointerdown', e => {
  const t = e.target.closest('#tool-dynamic-content .btn, #tool-dynamic-content .chip, #tool-dynamic-content .icon-btn');
  if (!t || t.disabled) return;
  const r = t.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2, p = document.createElement('span');
  p.className = 'fx-ripple';
  p.style.cssText = 'width:' + s + 'px;height:' + s + 'px;left:' + (e.clientX - r.left - s / 2) + 'px;top:' + (e.clientY - r.top - s / 2) + 'px';
  t.appendChild(p);
  setTimeout(() => p.remove(), 600);
}, true);

function fxMatch(tool, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  const hay = (tool.name + ' ' + tool.desc + ' ' + tool.catLabel + ' ' + (tool.keywords || '')).toLowerCase();
  return q.split(/\s+/).every(w => hay.includes(w));
}

function mountRealTool(tool, holder) {
  holder.innerHTML = '';
  holder.setAttribute('data-real', '1');
  const root = document.createElement('div');
  holder.appendChild(root);
  root.dataset.toolId = tool.id || '';
  Fx.bar();
  try {
    tool._tool.mount(root);
  } catch (err) {
    console.error('Gagal membuka tool ' + tool.id, err);
    root.innerHTML = '<div class="tool-error">Tool ini gagal dimuat. Muat ulang halaman lalu coba lagi.</div>';
  } finally {
    root.classList.add('tool-enter');
  }
  document.body.classList.add('ft-wide');
  if (window.speechSynthesis) speechSynthesis.cancel();
}

(function registerRealTools() {
  const CAT_ALIAS = { Downloader: 'downloader', Utilities: 'utility' };
  const CAT_ICON = {
    AI: 'fas fa-robot', Games: 'fas fa-gamepad', Creative: 'fas fa-palette', Info: 'fas fa-circle-info',
    Media: 'fas fa-music', Kesehatan: 'fas fa-heart-pulse', Generators: 'fas fa-wand-magic-sparkles',
    Sains: 'fas fa-flask', Text: 'fas fa-font', Calculators: 'fas fa-calculator', Pendidikan: 'fas fa-graduation-cap',
    Keuangan: 'fas fa-wallet', Finance: 'fas fa-coins', Harian: 'fas fa-calendar-day', Produktif: 'fas fa-list-check',
    Referensi: 'fas fa-book', Peta: 'fas fa-map-location-dot', Ibadah: 'fas fa-mosque', Fun: 'fas fa-face-smile', Design: 'fas fa-pen-ruler'
  };
  const slug = c => c.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const catIdOf = c => CAT_ALIAS[c] || slug(c);

  // Tab kategori: kategori file 1 ditambahkan setelah tab lama (tab lama tidak diubah)
  TOOLS.forEach(t => {
    const id = catIdOf(t.category);
    if (!toolCategories.some(c => c.id === id)) {
      toolCategories.push({ id: id, name: t.category.toUpperCase(), icon: CAT_ICON[t.category] || 'fas fa-folder' });
    }
  });

  // Urutan seperti file 1: Ryntax Nokos & tool DISEMATKAN di depan
  const rank = t => (t.id === 'ryntax-nokos' ? -3 : 0) + ([].concat(t.badge || []).includes('DISEMATKAN') ? -2 : 0);
  TOOLS.map((t, i) => ({ t: t, i: i })).sort((x, y) => (rank(x.t) - rank(y.t)) || (x.i - y.i)).forEach(o => {
    const t = o.t;
    tools.push({
      id: t.id,
      name: t.name,
      desc: (t.description !== undefined ? t.description : (t.desc || '')),
      category: catIdOf(t.category),
      catLabel: t.category,
      icon: 'fas fa-cube',
      svg: Util.icon(t.icon),
      badges: [].concat(t.badge || []),
      keywords: t.keywords || '',
      _tool: t
    });
  });
  window.tools = tools;
  window.TOOLS = TOOLS;
})();

// Saat halaman detail ditutup: bersihkan tool (hentikan timer/animasi/suara) & kembalikan lebar halaman
(function watchDetailPage() {
  const page = document.getElementById('tool-detail-page');
  const holder = document.getElementById('tool-dynamic-content');
  new MutationObserver(() => {
    if (page.classList.contains('active')) return;
    mountToken++; Stack.leave();
    holder.classList.remove('swap-out', 'swap-in');
    if (holder.hasAttribute('data-real')) { holder.removeAttribute('data-real'); holder.innerHTML = ''; }
    document.body.classList.remove('ft-wide');
    if (window.speechSynthesis) speechSynthesis.cancel();
  }).observe(page, { attributes: true, attributeFilter: ['class'] });
})();

/* =====================================================================
   TUMPUKAN TOOLS — mengelompokkan tool sejenis ke dalam satu kartu
   ===================================================================== */
function buildStacks() {
  const CAT_NAME = {
    Info: 'Info & Cek', Media: 'Media & Hiburan', Creative: 'Kreatif', Utilities: 'Utilitas', Text: 'Teks',
    Generators: 'Generator', Calculators: 'Kalkulator', Games: 'Game & Kuis', AI: 'AI', Kesehatan: 'Kesehatan',
    Pendidikan: 'Pendidikan', Sains: 'Sains', Keuangan: 'Keuangan', Finance: 'Keuangan', Harian: 'Harian & Produktif',
    Produktif: 'Harian & Produktif', Referensi: 'Referensi', Peta: 'Peta', Fun: 'Fun', Design: 'Desain',
    Downloader: 'Downloader', Ibadah: 'Ibadah'
  };
  const CAT_ICON = {
    'Info & Cek': 'fas fa-circle-info', 'Media & Hiburan': 'fas fa-photo-film', Kreatif: 'fas fa-palette', Utilitas: 'fas fa-screwdriver-wrench',
    Teks: 'fas fa-font', Generator: 'fas fa-wand-magic-sparkles', Kalkulator: 'fas fa-calculator', 'Game & Kuis': 'fas fa-gamepad',
    AI: 'fas fa-robot', Kesehatan: 'fas fa-heart-pulse', Pendidikan: 'fas fa-graduation-cap', Sains: 'fas fa-flask',
    Keuangan: 'fas fa-wallet', 'Harian & Produktif': 'fas fa-list-check', Referensi: 'fas fa-book', Peta: 'fas fa-map-location-dot',
    Fun: 'fas fa-face-smile', Desain: 'fas fa-pen-ruler', Downloader: 'fas fa-download', Ibadah: 'fas fa-mosque',
    'Gambar & Desain': 'fas fa-image', 'Kreatif & Meme': 'fas fa-palette', 'PDF & Dokumen': 'fas fa-file-pdf', Developer: 'fas fa-code',
    'Edukasi & Sains': 'fas fa-graduation-cap', 'Cek & Info': 'fas fa-circle-info'
  };
  const LEGACY_LABEL = { downloader: 'Downloader', image: 'Creative', utility: 'Utilities', tools: 'Utilities' };

  // Placeholder lama yang sudah punya versi asli yang berfungsi → disembunyikan agar tidak dobel di tumpukan
  const ALIAS = { 'ig-dl': 'instagram-dl', 'yt-dl': 'youtube-dl', 'brat-gen': 'brat-generator', 'cek-ip': 'ip-check', 'pass-gen': 'password-generator' };
  const realIds = new Set(tools.filter(t => t._tool).map(t => t.id));
  tools.forEach(t => {
    if (!t._tool && (realIds.has(t.id) || (ALIAS[t.id] && realIds.has(ALIAS[t.id])))) t.hidden = true;
  });
  const live = tools.filter(t => !t.hidden);
  const byId = {}; live.forEach(t => { byId[t.id] = t; });
  const idx = new Map(); tools.forEach((t, i) => idx.set(t, i));
  const short = t => t.name.replace(/\s*\(.*?\)\s*/g, ' ').trim();

  // Kelompok yang ditentukan manual (tool sejenis dari berbagai aplikasi)
  const FAMILIES = [
    { id: 'downloader', name: 'Downloader', icon: 'fas fa-download', first: true,
      desc: 'Unduh video, audio & file dari berbagai aplikasi: Apple Music, Facebook, Instagram, MediaFire, Sfile, Snackvideo, Spotify, TikTok, X, YouTube.',
      ids: ['applemusic-dl', 'fb-video-dl', 'instagram-dl', 'mediafire-dl', 'sfile-dl', 'snackvideo-dl', 'spotify-dl', 'tiktok-dl', 'twitter-x-dl', 'youtube-dl', 'yt-thumbnail', 'audio-downloader', 'universal-url-dl'] },
    { id: 'upload-link', name: 'Upload ke Link', icon: 'fas fa-cloud-arrow-up',
      desc: 'Ubah foto, file, atau video jadi tautan yang bisa dibagikan.',
      ids: ['foto-ke-link', 'file-ke-link', 'video-ke-url'] },
    { id: 'musik', name: 'Musik', icon: 'fas fa-music',
      desc: 'Putar dan cari lagu dari berbagai sumber.',
      ids: ['ryntax-music', 'pencari-lagu'] },
    { id: 'brat', name: 'Brat', icon: 'fas fa-font',
      desc: 'Buat teks dan gambar bergaya brat.',
      ids: ['brat-generator', 'brat-anime'] },
    { id: 'fake-lobby', name: 'Fake Lobby', icon: 'fas fa-gamepad',
      desc: 'Mockup kartu lobi game: Free Fire & Mobile Legends.',
      ids: ['fake-lobby-ff', 'fake-lobby-ml'] },
    { id: 'alight', name: 'Alight Motion', icon: 'fas fa-clapperboard',
      desc: 'ASSET EDITING & cari preset.',
      ids: ['am-premium', 'alight-preset'] },
    { id: 'ibadah', name: 'Ibadah', icon: 'fas fa-mosque',
      desc: 'Al-Qur\u2019an, jadwal sholat, dan target tilawah.',
      ids: ['al-quran', 'jadwal-sholat', 'satu-juz-sehari'] }
  ];

  const stacks = [], used = new Set();
  FAMILIES.forEach(f => {
    const ms = f.ids.map(id => byId[id]).filter(Boolean);
    if (ms.length < 2) return;
    ms.forEach(t => used.add(t));
    stacks.push({ id: f.id, name: f.name, icon: f.icon, desc: f.desc, members: ms, first: !!f.first });
  });

  // Tool mandiri: tampil sebagai kartu sendiri, tidak ikut ditumpuk otomatis
  const STANDALONE = new Set(['ryntax-resep', 'ryntax-pinterest', 'ryntax-manga', 'ryntax-drama']);

  // Sisanya dikelompokkan otomatis per kategori
  const auto = {};
  live.filter(t => !used.has(t) && !STANDALONE.has(t.id)).forEach(t => {
    const label = t.catLabel || LEGACY_LABEL[t.category] || 'Lainnya';
    const name = CAT_NAME[label] || label;
    (auto[name] = auto[name] || []).push(t);
  });
  Object.keys(auto).forEach(name => {
    const ms = auto[name];
    if (ms.length < 2) return;
    ms.forEach(t => used.add(t));
    stacks.push({
      id: 'auto-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name: name, icon: CAT_ICON[name] || 'fas fa-layer-group',
      desc: ms.slice(0, 4).map(short).join(' · ') + (ms.length > 4 ? ' …' : ''), members: ms, first: false
    });
  });

  // Susun kartu: tool DISEMATKAN → tumpukan Downloader → sisanya sesuai urutan asli
  const entries = [];
  stacks.forEach(s => entries.push({ stack: s, key: s.first ? -500 : Math.min.apply(null, s.members.map(m => idx.get(m))) }));
  live.filter(t => !used.has(t)).forEach(t => {
    entries.push({ tool: t, key: (t.badges || []).includes('DISEMATKAN') ? -1000 + idx.get(t) : idx.get(t) });
  });
  entries.sort((a, b) => a.key - b.key);
  CARDS = entries.map(e => e.stack ? { stack: e.stack } : { tool: e.tool });
}
buildStacks();

/* =====================================================================
   GAME — CATUR ONLINE (sistem kode room) & TIC TAC TOE (sendiri / berdua)
   Dibuka dari kartu di halaman Game: Arcade.open('chess') / Arcade.open('ttt')
   ===================================================================== */
const Arcade = (function () {
  'use strict';

  const CSS = `
.arc{font-family:var(--font-body);color:#111;max-width:520px;margin:0 auto;position:relative}
html.dark .arc{color:#f1f5f9}
.arc *{box-sizing:border-box}
.arc-view{animation:arcIn .42s cubic-bezier(.22,1,.36,1) both}
@keyframes arcIn{from{opacity:0;transform:translateY(14px) scale(.985)}to{opacity:1;transform:none}}
@keyframes arcFade{from{opacity:0}}
@keyframes arcPopIn{from{opacity:0;transform:scale(.82) translateY(24px)}}
@keyframes arcPop{from{opacity:0;transform:scale(.4) rotate(-14deg)}to{opacity:1;transform:none}}
@keyframes arcSpin{to{transform:rotate(360deg)}}
@keyframes arcBounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
@keyframes arcPulse{0%,100%{box-shadow:var(--shadow-solid-sm)}50%{box-shadow:0 0 0 5px rgba(204,248,105,.75),var(--shadow-solid-sm)}}
.arc-h{font-family:var(--font-head);font-weight:800;font-size:1.15rem;margin:0 0 10px}
.arc-stack>*+*{margin-top:12px}
.arc-row{display:flex;gap:8px;flex-wrap:wrap}
.arc-row>*{flex:1 1 0}
.arc-card{border:var(--border-thick);border-radius:var(--radius-lg);background:#fff;color:#111;box-shadow:var(--shadow-solid);padding:16px}
.arc-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;border:var(--border-thin);border-radius:var(--radius-md);background:#fff;color:#111;font-weight:800;font-family:var(--font-head);font-size:.9rem;padding:10px 14px;box-shadow:var(--shadow-solid-sm);cursor:pointer;white-space:nowrap;transition:transform .18s cubic-bezier(.34,1.56,.64,1),box-shadow .15s,background .2s,opacity .2s}
.arc-btn:hover{transform:translateY(-2px)}
.arc-btn:active{transform:translate(2px,2px);box-shadow:none}
.arc-btn:disabled{opacity:.5;pointer-events:none}
.arc-btn.lime{background:var(--lime)}.arc-btn.cyan{background:var(--cyan)}.arc-btn.pink{background:var(--pink)}.arc-btn.yellow{background:var(--yellow)}
.arc-btn.dark{background:#111;color:#fff}
.arc-btn.sm{padding:7px 11px;font-size:.8rem}
.arc-btn.pulse{animation:arcPulse 1.3s ease-in-out infinite}
.arc-big{width:100%;padding:14px;text-align:left;justify-content:flex-start;font-size:1rem;white-space:normal}
.arc-big .lead{width:44px;height:44px;border-radius:12px;border:var(--border-thin);display:grid;place-items:center;font-size:1.1rem;flex:none;background:#fff}
.arc-big small{display:block;font-family:var(--font-body);font-weight:600;font-size:.76rem;opacity:.72;margin-top:2px}
.arc-big .go{margin-left:auto;opacity:.6;transition:transform .25s}
.arc-big:hover .go{transform:translateX(4px)}
.arc-seg{display:flex;gap:4px;background:#f1f5f9;border:var(--border-thin);border-radius:var(--radius-pill);padding:4px;position:relative}
.arc-seg button{flex:1;border:0;background:transparent;border-radius:var(--radius-pill);padding:8px 6px;font-weight:800;font-family:var(--font-head);font-size:.85rem;cursor:pointer;position:relative;z-index:1;color:#111;transition:color .3s}
.arc-seg button.on{color:#fff}
.arc-seg .arc-pill{position:absolute;top:4px;bottom:4px;left:4px;width:0;border-radius:var(--radius-pill);background:#111;z-index:0;transition:left .38s cubic-bezier(.34,1.3,.64,1),width .38s cubic-bezier(.34,1.3,.64,1)}
.arc-lbl{font-size:.72rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;margin:14px 0 6px;opacity:.7}
.arc-spin{width:16px;height:16px;border:3px solid currentColor;border-right-color:transparent;border-radius:50%;animation:arcSpin .8s linear infinite;display:inline-block;vertical-align:-3px}
.arc-input{width:100%;border:var(--border-thick);border-radius:var(--radius-md);padding:14px;font-family:var(--font-head);font-weight:800;font-size:1.6rem;letter-spacing:.32em;text-align:center;text-transform:uppercase;background:#fff;color:#111;outline:none;transition:box-shadow .2s,transform .2s}
.arc-input:focus{box-shadow:var(--shadow-solid);transform:translateY(-2px)}
.arc-code{display:flex;justify-content:center;gap:6px;margin:6px 0 4px}
.arc-code span{width:42px;height:54px;border:var(--border-thick);border-radius:12px;display:grid;place-items:center;font-family:var(--font-head);font-weight:800;font-size:1.65rem;background:var(--yellow);box-shadow:var(--shadow-solid-sm);color:#111}
.arc-code.ready span{animation:arcPop .5s cubic-bezier(.34,1.56,.64,1) both}
.arc-note{font-size:.8rem;opacity:.72;text-align:center;line-height:1.4}
.arc-err{color:#dc2626;font-weight:700;font-size:.85rem;text-align:center;min-height:1.2em}
.arc-err:not(:empty){animation:arcIn .3s both}
.arc-modal{position:fixed;inset:0;z-index:99999;background:rgba(10,10,20,.5);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:20px;animation:arcFade .25s both}
.arc-modal>.arc-card{width:100%;max-width:340px;text-align:center;animation:arcPopIn .45s cubic-bezier(.34,1.56,.64,1) both}
.arc-modal.closing{animation:arcFade .2s reverse both}
.arc-modal.closing>.arc-card{animation:arcPopIn .2s reverse both}
.arc-modal .big{font-size:3.2rem;line-height:1;display:inline-block;animation:arcBounce 1.4s ease-in-out infinite}
.arc-modal .ttl{font-family:var(--font-head);font-weight:800;font-size:1.5rem;margin:8px 0 2px}
.arc-modal .sub{font-size:.88rem;opacity:.75;margin-bottom:14px}
.arc-modal .arc-row{margin-top:8px}

/* ---------- CATUR ---------- */
.ch-g{font-family:"Segoe UI Symbol","Noto Sans Symbols 2","Noto Sans Symbols","DejaVu Sans","Apple Symbols",serif;line-height:1}
.ch-top{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px}
.ch-net{display:inline-flex;align-items:center;gap:6px;font-size:.72rem;font-weight:800;padding:4px 10px;border-radius:99px;border:2px solid #111;background:#fff;color:#111;transition:background .3s}
.ch-net .dot{width:8px;height:8px;border-radius:50%;background:#22c55e;animation:chPing 1.6s infinite}
.ch-net.off{background:#fee2e2}.ch-net.off .dot{background:#ef4444;animation:none}
@keyframes chPing{0%{box-shadow:0 0 0 0 rgba(34,197,94,.6)}70%{box-shadow:0 0 0 7px rgba(34,197,94,0)}100%{box-shadow:0 0 0 0 rgba(34,197,94,0)}}
.ch-bar{position:relative;display:flex;align-items:center;gap:10px;padding:8px 10px;border:var(--border-thin);border-radius:var(--radius-md);background:#fff;color:#111;transition:background .35s,box-shadow .35s,transform .35s cubic-bezier(.34,1.56,.64,1)}
.ch-bar.turn{background:var(--lime);box-shadow:var(--shadow-solid-sm);transform:translateY(-2px)}
.ch-av{width:34px;height:34px;border-radius:10px;border:var(--border-thin);display:grid;place-items:center;font-size:1.3rem;flex:none}
.ch-av.w{background:#fff;color:#fff;-webkit-text-stroke:1.2px #111}.ch-av.b{background:#2b2b2b;color:#111;-webkit-text-stroke:.6px #fff}
.ch-name{font-weight:800;font-family:var(--font-head);font-size:.95rem;line-height:1.15}
.ch-capt{font-size:.95rem;min-height:1.1em;display:flex;align-items:center;flex-wrap:wrap}
.ch-capt .ch-g{margin-right:-2px;animation:arcPop .35s cubic-bezier(.34,1.56,.64,1) both}
.ch-capt .ch-g.w{color:#fff;-webkit-text-stroke:.8px #111}.ch-capt .ch-g.b{color:#111}
.ch-capt b{font-size:.72rem;margin-left:6px;opacity:.7}
.ch-clock{margin-left:auto;font-family:var(--font-head);font-weight:800;font-variant-numeric:tabular-nums;background:#111;color:#fff;border-radius:8px;padding:6px 10px;min-width:72px;text-align:center;transition:background .3s,transform .3s}
.ch-clock.run{transform:scale(1.06)}
.ch-clock.low{background:#dc2626;animation:chBlink 1s infinite}
.ch-clock[hidden]{display:none}
@keyframes chBlink{50%{opacity:.65}}
.ch-board{position:relative;width:100%;aspect-ratio:1/1;border:var(--border-thick);border-radius:14px;overflow:hidden;box-shadow:var(--shadow-solid);margin:10px 0;touch-action:none;user-select:none;-webkit-user-select:none;--sq:40px}
.ch-sqs{position:absolute;inset:0;display:grid;grid-template-columns:repeat(8,1fr);grid-template-rows:repeat(8,1fr)}
.ch-sq{position:relative}
.ch-sq.l{background:#ebecd0}.ch-sq.d{background:#779556}
.ch-sq::before{content:"";position:absolute;inset:0;background:transparent;transition:background .25s}
.ch-sq.last::before{background:rgba(255,232,60,.48)}
.ch-sq.sel::before{background:rgba(255,206,0,.7)}
.ch-sq.check::before{background:radial-gradient(circle,rgba(255,0,0,.95) 0%,rgba(255,0,0,.5) 40%,transparent 72%);animation:chBlink 1s ease-in-out infinite}
.ch-sq.mv::after{content:"";position:absolute;left:35%;top:35%;width:30%;height:30%;border-radius:50%;background:rgba(0,0,0,.22);animation:chDot .28s cubic-bezier(.34,1.56,.64,1) both}
.ch-sq.cap::after{content:"";position:absolute;inset:4%;border-radius:50%;border:calc(var(--sq)*.09) solid rgba(0,0,0,.24);animation:chDot .28s cubic-bezier(.34,1.56,.64,1) both}
.ch-sq.hov{box-shadow:inset 0 0 0 calc(var(--sq)*.07) rgba(255,255,255,.8)}
@keyframes chDot{from{transform:scale(0)}}
.ch-co{position:absolute;font-size:calc(var(--sq)*.2);font-weight:800;pointer-events:none;z-index:1;font-family:var(--font-head)}
.ch-co.f{right:4%;bottom:1%}.ch-co.r{left:4%;top:2%}
.ch-sq.l .ch-co{color:#779556}.ch-sq.d .ch-co{color:#ebecd0}
.ch-pcs{position:absolute;inset:0;pointer-events:none}
.ch-pc{position:absolute;left:0;top:0;width:12.5%;height:12.5%;display:grid;place-items:center;z-index:2;will-change:transform;transition:transform .3s cubic-bezier(.22,1,.36,1),opacity .28s}
.ch-pc span{display:block;font-size:calc(var(--sq)*.86);transition:transform .22s cubic-bezier(.34,1.56,.64,1)}
.ch-pc.w span{color:#fff;-webkit-text-stroke:calc(var(--sq)*.028) #1b1b1b;text-shadow:0 calc(var(--sq)*.04) 0 rgba(0,0,0,.35)}
.ch-pc.b span{color:#1b1b1b;-webkit-text-stroke:calc(var(--sq)*.01) #000;text-shadow:0 calc(var(--sq)*.04) 0 rgba(0,0,0,.28)}
.ch-pc.top{z-index:4}
.ch-pc.lift span{transform:scale(1.1) translateY(-5%)}
.ch-pc.drag{transition:none;z-index:6}
.ch-pc.drag span{transform:scale(1.22) translateY(-8%)}
.ch-pc.noanim{transition:none!important}
.ch-pc.out{opacity:0;z-index:1}
.ch-pc.out span{transform:scale(.25) rotate(25deg)}
.ch-pc.in span{animation:chIn .4s cubic-bezier(.34,1.56,.64,1)}
@keyframes chIn{from{transform:scale(0) rotate(-30deg)}}
.ch-status{text-align:center;font-weight:800;font-family:var(--font-head);min-height:1.5em;margin:4px 0 10px;font-size:1rem}
.ch-status.pop{animation:arcIn .35s both}
.ch-status .chk{color:#dc2626}
.ch-reacts{display:flex;justify-content:center;gap:6px;margin-top:10px}
.ch-reacts button{width:42px;height:42px;border-radius:50%;border:var(--border-thin);background:#fff;font-size:1.25rem;cursor:pointer;box-shadow:var(--shadow-solid-sm);transition:transform .2s cubic-bezier(.34,1.56,.64,1)}
.ch-reacts button:hover{transform:translateY(-3px) rotate(-8deg)}
.ch-reacts button:active{transform:scale(.85)}
.ch-float{position:absolute;right:56px;top:-6px;font-size:2.1rem;pointer-events:none;z-index:10;animation:chFloat 1.9s ease-out forwards}
@keyframes chFloat{0%{opacity:0;transform:translateY(12px) scale(.4)}15%{opacity:1;transform:translateY(0) scale(1.25)}30%{transform:scale(1)}100%{opacity:0;transform:translateY(-70px)}}
.ch-moves{display:flex;flex-wrap:wrap;gap:2px 4px;max-height:92px;overflow:auto;font-size:.8rem;margin-top:12px;padding:8px;border:var(--border-thin);border-radius:var(--radius-md);background:#f8fafc;color:#111;min-height:38px;align-content:flex-start}
.ch-moves:empty::before{content:"Riwayat langkah akan muncul di sini";opacity:.5}
.ch-moves span{padding:2px 6px;border-radius:6px;font-weight:700;animation:arcIn .3s both}
.ch-moves span.cur{background:var(--lime)}
.ch-moves i{font-style:normal;opacity:.45;padding:2px 0 2px 4px}
.ch-promo{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px}
.ch-promo button{font-size:2.3rem;aspect-ratio:1/1;border:var(--border-thin);border-radius:12px;background:#f1f5f9;cursor:pointer;display:grid;place-items:center;transition:transform .2s cubic-bezier(.34,1.56,.64,1),background .2s;animation:arcPop .4s cubic-bezier(.34,1.56,.64,1) both}
.ch-promo button:nth-child(2){animation-delay:.05s}.ch-promo button:nth-child(3){animation-delay:.1s}.ch-promo button:nth-child(4){animation-delay:.15s}
.ch-promo button:hover{transform:translateY(-4px);background:var(--lime)}
.ch-promo .w{color:#fff;-webkit-text-stroke:1.3px #111}.ch-promo .b{color:#111}
.ch-hero{background:linear-gradient(135deg,#4f46e5,#7c3aed);color:#fff;overflow:hidden;position:relative}
.ch-hero .ch-g{position:absolute;right:-6px;bottom:-18px;font-size:6.5rem;opacity:.22;transform:rotate(-12deg)}

/* ---------- TIC TAC TOE ---------- */
.tt-collapse{display:grid;grid-template-rows:1fr;transition:grid-template-rows .4s cubic-bezier(.22,1,.36,1),opacity .3s}
.tt-collapse>div{overflow:hidden}
.tt-collapse.hide{grid-template-rows:0fr;opacity:0}
.tt-score{display:grid;grid-template-columns:1fr auto 1fr;gap:8px;margin:14px 0 4px}
.tt-pl,.tt-draw{border:var(--border-thin);border-radius:var(--radius-md);padding:8px 10px;background:#fff;color:#111;display:flex;align-items:center;gap:8px;transition:background .35s,box-shadow .35s,transform .35s cubic-bezier(.34,1.56,.64,1)}
.tt-draw{flex-direction:column;justify-content:center;gap:0;background:#f1f5f9;padding:8px 12px}
.tt-pl.o{flex-direction:row-reverse;text-align:right}
.tt-pl.on{background:var(--lime);box-shadow:var(--shadow-solid-sm);transform:translateY(-3px)}
.tt-pl.o.on{background:var(--pink)}
.tt-pl .mk{width:30px;height:30px;flex:none}
.tt-nm{font-size:.7rem;font-weight:800;opacity:.72;line-height:1.15}
.tt-sc{font-family:var(--font-head);font-weight:800;font-size:1.45rem;line-height:1;display:inline-block}
.tt-sc.bump{animation:ttBump .55s cubic-bezier(.34,1.56,.64,1)}
.tt-status{text-align:center;font-family:var(--font-head);font-weight:800;font-size:1.08rem;margin:14px 0 12px;min-height:1.5em}
.tt-status.pop{animation:arcIn .35s both}
.tt-dots i{display:inline-block;font-style:normal;animation:ttDots 1.1s infinite}
.tt-dots i:nth-child(2){animation-delay:.15s}.tt-dots i:nth-child(3){animation-delay:.3s}
.tt-board{position:relative;display:grid;grid-template-columns:repeat(3,1fr);gap:10px;aspect-ratio:1/1;max-width:340px;margin:0 auto;padding:10px;border:var(--border-thick);border-radius:22px;background:#111;box-shadow:var(--shadow-solid)}
.tt-board.shake{animation:ttShake .45s}
.tt-cell{border:0;border-radius:14px;background:#fff;cursor:pointer;position:relative;padding:14%;transition:transform .22s cubic-bezier(.34,1.56,.64,1),background .25s,opacity .35s}
.tt-cell:hover:not(:disabled){background:#f7fee7}
.tt-cell:active:not(:disabled){transform:scale(.9)}
.tt-cell:disabled{cursor:default}
.tt-cell svg{width:100%;height:100%;display:block;overflow:visible;transition:transform .25s,opacity .25s}
.tt-cell.clear svg{transform:scale(0) rotate(90deg);opacity:0}
.tt-board.lock .tt-cell{cursor:wait}
.tt-cell .ghost{opacity:0;transition:opacity .2s;position:absolute;inset:14%;width:72%;height:72%}
.tt-cell:hover:not(:disabled) .ghost{opacity:.16}
.tt .x line{stroke:#4f46e5}.tt .o circle{stroke:#e11d48}
.tt .x line,.tt .o circle{fill:none;stroke-width:13;stroke-linecap:round}
.tt-cell .mark line,.tt-cell .mark circle{stroke-dasharray:100;stroke-dashoffset:100;animation:ttDraw .3s cubic-bezier(.65,0,.35,1) forwards}
.tt-cell .mark line+line{animation-delay:.14s}
.tt-cell .mark circle{animation-duration:.45s}
.tt-cell.win,.tt-cell.win:hover:not(:disabled){background:var(--yellow)}
.tt-cell.win{animation:ttWin .6s cubic-bezier(.34,1.56,.64,1) both}
.tt-cell.win:nth-child(2){animation-delay:.08s}
.tt-board.done .tt-cell:not(.win){opacity:.4}
.tt-line{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;overflow:visible}
.tt-line line{stroke:#111;stroke-width:9;stroke-linecap:round;stroke-dasharray:100;stroke-dashoffset:100;animation:ttDraw .45s .12s cubic-bezier(.65,0,.35,1) forwards}
@keyframes ttDraw{to{stroke-dashoffset:0}}
@keyframes ttWin{0%{transform:scale(1)}45%{transform:scale(1.12)}100%{transform:scale(1)}}
@keyframes ttBump{45%{transform:scale(1.6)}}
@keyframes ttDots{0%,60%,100%{transform:none;opacity:.35}30%{transform:translateY(-4px);opacity:1}}
@keyframes ttShake{20%,60%{transform:translateX(-7px)}40%,80%{transform:translateX(7px)}}
@media (prefers-reduced-motion: reduce){.arc *,.arc-modal *{animation-duration:.01ms!important;transition-duration:.01ms!important}}
`;

  /* ---------- Utilitas umum ---------- */
  const ensureCss = () => {
    SFX.ui();
    if (document.getElementById('arc-css')) return;
    const s = document.createElement('style'); s.id = 'arc-css'; s.textContent = CSS; document.head.appendChild(s);
  };
  const h = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const vib = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { } };
  const toast = m => { if (window.Util && Util.toast) Util.toast(m); };
  const is3d = () => document.documentElement.classList.contains('rt-3d');

  /* ---------- Mesin efek suara (sintesis WebAudio, tanpa file) ---------- */
  const SFX = (() => {
    let ctx = null, master = null, noiseBuf = null, on = true, vol = .7; const last = {};
    try { on = localStorage.getItem('rtyn-sfx') !== '0'; const v = parseFloat(localStorage.getItem('rtyn-sfx-vol')); if (v >= 0 && v <= 1) vol = v; } catch (e) { }
    const init = () => {
      if (ctx) return ctx;
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ctx = new AC(); master = ctx.createGain(); master.gain.value = vol;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
      master.connect(comp); comp.connect(ctx.destination);
      const n = (ctx.sampleRate * .5) | 0; noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      return ctx;
    };
    // nada: f Hz (meluncur ke o.to), durasi dur detik, jeda o.d, tipe o.t, volume o.v
    const tone = (f, dur, o) => {
      o = o || {}; const t = ctx.currentTime + (o.d || 0), os = ctx.createOscillator(), g = ctx.createGain(), v = o.v == null ? .2 : o.v;
      os.type = o.t || 'sine'; os.frequency.setValueAtTime(f, t); if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, t + dur);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      os.connect(g); g.connect(master); os.start(t); os.stop(t + dur + .03);
    };
    // desis/gesekan: noise lewat filter (o.f Hz meluncur ke o.to)
    const noise = (dur, o) => {
      o = o || {}; const t = ctx.currentTime + (o.d || 0), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), v = o.v == null ? .2 : o.v;
      s.buffer = noiseBuf; f.type = o.ft || 'bandpass'; f.frequency.setValueAtTime(o.f || 1800, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur); f.Q.value = o.q || 1;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * .2); s.stop(t + dur + .03);
    };
    // teriakan karakter: sawtooth + dua filter formant (bunyi "HAAA!"), f = nada dasar Hz
    const shout = (f, o) => {
      o = o || {}; const t = ctx.currentTime + (o.d || 0), dur = o.dur || .42, v = o.v == null ? .3 : o.v, f1v = o.f1 || 750, f2v = o.f2 || 1250;
      const os = ctx.createOscillator(), g = ctx.createGain(), a = ctx.createBiquadFilter(), b = ctx.createBiquadFilter();
      os.type = 'sawtooth'; os.frequency.setValueAtTime(f * .85, t); os.frequency.linearRampToValueAtTime(f * (o.up || 1.25), t + dur * .35); os.frequency.linearRampToValueAtTime(f * .88, t + dur);
      a.type = b.type = 'bandpass'; a.Q.value = 4; b.Q.value = 5;
      a.frequency.setValueAtTime(f1v * .8, t); a.frequency.linearRampToValueAtTime(f1v * 1.2, t + dur * .4);
      b.frequency.setValueAtTime(f2v * .85, t); b.frequency.linearRampToValueAtTime(f2v * 1.15, t + dur * .4);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .05); g.gain.setValueAtTime(v, t + dur * .55); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      os.connect(a); os.connect(b); a.connect(g); b.connect(g); g.connect(master); os.start(t); os.stop(t + dur + .03);
      noise(dur * .7, { f: 1800, q: .7, v: v * .3, d: o.d || 0 });
    };
    const R = {
      tap: () => tone(660, .06, { t: 'triangle', v: .14 }),
      move: () => { tone(300, .07, { t: 'triangle', v: .2, to: 220 }); noise(.04, { f: 2400, v: .12 }); },
      cap: () => { tone(150, .16, { t: 'triangle', v: .28, to: 70 }); noise(.12, { f: 900, v: .22 }); },
      check: () => { tone(880, .12, { t: 'square', v: .08 }); tone(1175, .16, { t: 'square', v: .08, d: .12 }); },
      end: () => { tone(440, .3, { v: .18, to: 660 }); tone(554, .3, { v: .16, d: .12 }); tone(660, .4, { v: .16, d: .24 }); },
      x: () => tone(600, .09, { t: 'triangle', v: .18, to: 720 }),
      o: () => tone(480, .1, { v: .2, to: 400 }),
      draw: () => { tone(330, .18, { t: 'triangle', v: .16 }); tone(262, .26, { t: 'triangle', v: .16, d: .16 }); },
      win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i === 3 ? .45 : .14, { t: 'triangle', v: .2, d: i * .11 })),
      lose: () => [392, 349, 311, 262].forEach((f, i) => tone(f, .22, { t: 'sawtooth', v: .09, d: i * .16 })),
      dice: () => { for (let i = 0; i < 7; i++) { noise(.035, { f: 1500 + Math.random() * 1500, q: 2, v: .16, d: i * .075 }); tone(180 + Math.random() * 120, .04, { t: 'square', v: .04, d: i * .075 }); } noise(.1, { f: 700, v: .2, d: .54 }); },
      home: () => [660, 880, 1320].forEach((f, i) => tone(f, .12, { v: .16, d: i * .07 })),
      ladder: () => [392, 523, 659, 784].forEach((f, i) => tone(f, .1, { t: 'triangle', v: .15, d: i * .08 })),
      snake: () => { tone(500, .5, { t: 'sawtooth', v: .1, to: 110 }); noise(.4, { ft: 'highpass', f: 3000, to: 600, v: .08 }); },
      coin: () => { tone(988, .08, { t: 'square', v: .08 }); tone(1319, .22, { t: 'square', v: .08, d: .08 }); },
      pay: () => { tone(400, .12, { t: 'triangle', v: .15, to: 260 }); tone(300, .18, { t: 'triangle', v: .15, to: 180, d: .1 }); },
      buy: () => { tone(784, .08, { t: 'triangle', v: .16 }); tone(988, .08, { t: 'triangle', v: .16, d: .07 }); tone(1319, .2, { t: 'triangle', v: .16, d: .14 }); },
      card: () => { noise(.18, { f: 800, to: 4000, q: .8, v: .18 }); tone(700, .12, { v: .1, to: 1000, d: .1 }); },
      whoosh: () => noise(.3, { f: 500, to: 3000, q: .7, v: .2 }),
      /* suara karakter Ludo Ninja: nrv = teriakan saat menyerang, nrh = dentuman jurus saat mengenai lawan */
      nrv0: () => { shout(330, { dur: .45, up: 1.35, f1: 850, f2: 1400, v: .34 }); shout(440, { dur: .3, d: .34, f1: 900, f2: 1500, v: .22 }); },
      nrv1: () => shout(180, { dur: .42, up: 1.1, f1: 600, f2: 1000, v: .32 }),
      nrv2: () => { shout(260, { dur: .22, up: 1.3, f1: 800, f2: 1300, v: .3 }); shout(300, { dur: .3, d: .2, up: 1.3, f1: 800, f2: 1300, v: .28 }); },
      nrv3: () => shout(140, { dur: .55, up: 1.15, f1: 550, f2: 900, v: .34 }),
      nrh0: () => { noise(.5, { f: 400, to: 3500, q: .7, v: .3 }); tone(120, .4, { v: .38, to: 55 }); tone(900, .3, { t: 'triangle', v: .1, to: 1800 }); },
      nrh1: () => { for (let i = 0; i < 10; i++) noise(.03, { ft: 'highpass', f: 4000, v: .24, d: i * .04 }); tone(1800, .4, { t: 'sawtooth', v: .09, to: 300 }); tone(110, .3, { v: .3, to: 55 }); },
      nrh2: () => { tone(2200, .18, { t: 'square', v: .09, to: 300 }); noise(.15, { ft: 'highpass', f: 5000, v: .2 }); noise(.12, { f: 3500, to: 800, v: .26, d: .12 }); tone(130, .3, { v: .3, to: 60, d: .12 }); },
      nrh3: () => { tone(80, .9, { t: 'sawtooth', v: .2, to: 45 }); noise(.8, { f: 300, to: 1200, q: .5, v: .3 }); for (let i = 0; i < 8; i++) noise(.05, { f: 1500 + Math.random() * 1500, v: .12, d: .05 + i * .08 }); },
      jail: () => { tone(110, .35, { t: 'square', v: .1 }); tone(98, .35, { t: 'square', v: .1, d: .2 }); noise(.1, { f: 600, v: .2 }); }
    };
    const play = type => {
      if (!on || document.hidden) return;
      try {
        if (!init()) return;
        if (ctx.state === 'suspended') ctx.resume();
        const now = performance.now(); if (last[type] && now - last[type] < 45) return; last[type] = now;
        (R[type] || R.tap)();
      } catch (e) { }
    };
    const setOn = v => { on = !!v; try { localStorage.setItem('rtyn-sfx', on ? '1' : '0'); } catch (e) { } if (on) play('tap'); };
    const isLite = () => document.documentElement.classList.contains('rt-lite');
    const setLite = v => { document.documentElement.classList.toggle('rt-lite', !!v); try { localStorage.setItem('rtyn-lite', v ? '1' : '0'); } catch (e) { } };
    // Buka kunci audio pada sentuhan pertama di dalam game (aturan autoplay browser)
    const unlock = () => {
      try {
        if (!on || !document.body.classList.contains('arc-on')) return;
        init(); if (ctx && ctx.state === 'suspended') ctx.resume();
        if (ctx && ctx.state === 'running') ['pointerdown', 'keydown', 'touchend'].forEach(e => removeEventListener(e, unlock, true));
      } catch (e) { }
    };
    ['pointerdown', 'keydown', 'touchend'].forEach(e => addEventListener(e, unlock, { capture: true, passive: true }));
    // Tab disembunyikan: hentikan audio & animasi supaya hemat baterai
    document.addEventListener('visibilitychange', () => {
      document.documentElement.classList.toggle('rt-hidden', document.hidden);
      try { if (ctx) { if (document.hidden) ctx.suspend(); else if (on) ctx.resume(); } } catch (e) { }
    });
    const ui = () => {
      if (document.getElementById('rt-sfx-ui')) return;
      const w = document.createElement('div'); w.id = 'rt-sfx-ui';
      w.innerHTML = '<button type="button" data-s></button><button type="button" data-l></button><button type="button" data-d></button>';
      const bs = w.querySelector('[data-s]'), bl = w.querySelector('[data-l]'), bd3 = w.querySelector('[data-d]');
      const is3 = () => document.documentElement.classList.contains('rt-3d');
      const paint = () => {
        bs.className = on ? '' : 'off'; bs.innerHTML = '<i class="fas fa-volume-' + (on ? 'high' : 'xmark') + '"></i>';
        bs.title = bs.ariaLabel = on ? 'Suara: nyala' : 'Suara: mati';
        bl.className = isLite() ? '' : 'off'; bl.innerHTML = '<i class="fas fa-bolt"></i>';
        bl.title = bl.ariaLabel = isLite() ? 'Mode ringan: nyala' : 'Mode ringan: mati';
        bd3.className = is3() ? '' : 'off'; bd3.innerHTML = '<i class="fas fa-cube"></i>'; bd3.title = bd3.ariaLabel = is3() ? 'Tampilan 3D: nyala' : 'Tampilan 3D: mati';
      };
      bd3.onclick = () => { const v = !is3(); document.documentElement.classList.toggle('rt-3d', v); try { localStorage.setItem('rtyn-3d', v ? '1' : '0'); } catch (e) { } paint(); toast(v ? 'Tampilan 3D nyala 🧊' : 'Tampilan 3D mati (2D)'); };
      bs.onclick = () => { setOn(!on); paint(); toast(on ? 'Suara nyala 🔊' : 'Suara mati 🔇'); };
      bl.onclick = () => { setLite(!isLite()); paint(); toast(isLite() ? 'Mode ringan nyala ⚡ (penuh saat game dimulai ulang)' : 'Mode ringan mati'); };
      paint(); document.body.appendChild(w);
    };
    return { play, ui, set: setOn, isOn: () => on };
  })();
  window.RyntaxSfx = SFX;
  function snd(type) { SFX.play(type); }

  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  function modal(inner, onMount, onBackdrop) {
    const m = h('<div class="arc-modal"><div class="arc-card">' + inner + '</div></div>');
    (fsEl() || document.body).appendChild(m); /* saat layar penuh, dialog harus berada di dalam elemen layar penuh */
    const close = () => { if (!m.isConnected || m.classList.contains('closing')) return; m.classList.add('closing'); setTimeout(() => m.remove(), 210); };
    m.close = close;
    const t0 = Date.now(); // abaikan klik latar dalam 0,45 dtk pertama (sentuhan yang memicu dialog bisa 'tembus' ke latar)
    m.addEventListener('click', e => { if (e.target === m && Date.now() - t0 > 450) { if (onBackdrop) onBackdrop(); close(); } });
    if (onMount) onMount(m, close);
    return m;
  }
  const closeModals = () => document.querySelectorAll('.arc-modal').forEach(m => m.close ? m.close() : m.remove());
  function confirmBox(icon, title, sub, yes, onYes) {
    modal('<div class="big">' + icon + '</div><div class="ttl">' + title + '</div><div class="sub">' + sub + '</div><div class="arc-row"><button class="arc-btn" data-n>Batal</button><button class="arc-btn pink" data-y>' + yes + '</button></div>',
      (m, close) => { m.querySelector('[data-n]').onclick = close; m.querySelector('[data-y]').onclick = () => { close(); onYes(); }; });
  }

  // Segmented control dengan "pil" yang bergeser halus
  function seg(el, value, onChange) {
    const pill = document.createElement('i'); pill.className = 'arc-pill'; el.prepend(pill);
    const btns = Array.from(el.querySelectorAll('button'));
    btns.forEach(b => b.type = 'button');
    const place = (v, anim) => {
      const b = btns.find(x => x.dataset.v === v) || btns[0];
      btns.forEach(x => x.classList.toggle('on', x === b));
      if (!anim) pill.style.transition = 'none';
      pill.style.left = b.offsetLeft + 'px'; pill.style.width = b.offsetWidth + 'px';
      if (!anim) { void pill.offsetWidth; pill.style.transition = ''; }
      el.dataset.val = b.dataset.v;
    };
    btns.forEach(b => b.addEventListener('click', () => {
      if (el.dataset.val === b.dataset.v) return;
      place(b.dataset.v, true); snd('tap'); if (onChange) onChange(b.dataset.v);
    }));
    el.dataset.val = value;
    place(value, false);
    if (window.ResizeObserver) new ResizeObserver(() => place(el.dataset.val, false)).observe(el);
    return { get: () => el.dataset.val };
  }

  /* =====================================================================
     MESIN CATUR (aturan lengkap: rokade, en passant, promosi, skak, skakmat,
     stalemate, pengulangan 3x, aturan 50 langkah, bidak tidak cukup)
     ===================================================================== */
  const FILES = 'abcdefgh';
  const GLYPH = { K: '♚︎', Q: '♛︎', R: '♜︎', B: '♝︎', N: '♞︎', P: '♟︎' };
  const VAL = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };
  const opp = c => c === 'w' ? 'b' : 'w';
  const sqName = i => FILES[i & 7] + (8 - (i >> 3));
  const inB = (r, f) => r >= 0 && r < 8 && f >= 0 && f < 8;
  const D = {
    N: [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]],
    B: [[-1, -1], [-1, 1], [1, -1], [1, 1]],
    R: [[-1, 0], [1, 0], [0, -1], [0, 1]]
  };
  D.Q = D.B.concat(D.R); D.K = D.Q;

  function initState() {
    const back = 'RNBQKBNR', b = Array(64).fill(null); let id = 0;
    for (let f = 0; f < 8; f++) {
      b[f] = { p: back[f], c: 'b', id: id++ }; b[8 + f] = { p: 'P', c: 'b', id: id++ };
      b[48 + f] = { p: 'P', c: 'w', id: id++ }; b[56 + f] = { p: back[f], c: 'w', id: id++ };
    }
    return { b: b, turn: 'w', cs: { wK: 1, wQ: 1, bK: 1, bQ: 1 }, ep: -1, half: 0, full: 1 };
  }
  function attacked(b, sq, by) {
    const r = sq >> 3, f = sq & 7, pr = by === 'w' ? r + 1 : r - 1;
    for (const df of [-1, 1]) if (inB(pr, f + df)) { const q = b[pr * 8 + f + df]; if (q && q.c === by && q.p === 'P') return true; }
    for (const [dr, df] of D.N) if (inB(r + dr, f + df)) { const q = b[(r + dr) * 8 + f + df]; if (q && q.c === by && q.p === 'N') return true; }
    for (const [dr, df] of D.K) if (inB(r + dr, f + df)) { const q = b[(r + dr) * 8 + f + df]; if (q && q.c === by && q.p === 'K') return true; }
    for (const [dr, df] of D.Q) {
      const diag = dr !== 0 && df !== 0; let rr = r + dr, ff = f + df;
      while (inB(rr, ff)) {
        const q = b[rr * 8 + ff];
        if (q) { if (q.c === by && (q.p === 'Q' || (diag ? q.p === 'B' : q.p === 'R'))) return true; break; }
        rr += dr; ff += df;
      }
    }
    return false;
  }
  const kingSq = (b, c) => b.findIndex(q => q && q.c === c && q.p === 'K');
  function pseudo(s, from) {
    const b = s.b, q = b[from]; if (!q) return [];
    const c = q.c, r = from >> 3, f = from & 7, out = [];
    const add = (to, x) => out.push(Object.assign({ from: from, to: to }, x || {}));
    if (q.p === 'P') {
      const d = c === 'w' ? -1 : 1, start = c === 'w' ? 6 : 1, last = c === 'w' ? 0 : 7;
      const pushP = (to, x) => { if ((to >> 3) === last) 'QRBN'.split('').forEach(p => add(to, Object.assign({ promo: p }, x))); else add(to, x); };
      if (inB(r + d, f) && !b[(r + d) * 8 + f]) {
        pushP((r + d) * 8 + f);
        if (r === start && !b[(r + 2 * d) * 8 + f]) add((r + 2 * d) * 8 + f, { dbl: 1 });
      }
      for (const df of [-1, 1]) {
        if (!inB(r + d, f + df)) continue;
        const to = (r + d) * 8 + f + df, t = b[to];
        if (t && t.c !== c) pushP(to, { cap: 1 }); else if (to === s.ep) add(to, { ep: 1, cap: 1 });
      }
    } else if (q.p === 'N' || q.p === 'K') {
      for (const [dr, df] of D[q.p]) {
        if (!inB(r + dr, f + df)) continue;
        const to = (r + dr) * 8 + f + df, t = b[to];
        if (!t) add(to); else if (t.c !== c) add(to, { cap: 1 });
      }
      if (q.p === 'K') {
        const o = opp(c), home = c === 'w' ? 60 : 4;
        if (from === home && !attacked(b, home, o)) {
          const rk = i => b[i] && b[i].p === 'R' && b[i].c === c;
          if (s.cs[c + 'K'] && !b[home + 1] && !b[home + 2] && rk(home + 3) && !attacked(b, home + 1, o) && !attacked(b, home + 2, o)) add(home + 2, { castle: 'K' });
          if (s.cs[c + 'Q'] && !b[home - 1] && !b[home - 2] && !b[home - 3] && rk(home - 4) && !attacked(b, home - 1, o) && !attacked(b, home - 2, o)) add(home - 2, { castle: 'Q' });
        }
      }
    } else {
      for (const [dr, df] of D[q.p]) {
        let rr = r + dr, ff = f + df;
        while (inB(rr, ff)) {
          const to = rr * 8 + ff, t = b[to];
          if (!t) add(to); else { if (t.c !== c) add(to, { cap: 1 }); break; }
          rr += dr; ff += df;
        }
      }
    }
    return out;
  }
  function apply(s, m) {
    const b = s.b.slice(), q = b[m.from], c = q.c, cs = Object.assign({}, s.cs);
    const capSq = m.ep ? m.to + (c === 'w' ? 8 : -8) : m.to;
    const captured = b[capSq];
    if (m.ep) b[capSq] = null;
    b[m.to] = m.promo ? { p: m.promo, c: c, id: q.id } : q; b[m.from] = null;
    if (m.castle) {
      const home = c === 'w' ? 60 : 4;
      if (m.castle === 'K') { b[home + 1] = b[home + 3]; b[home + 3] = null; } else { b[home - 1] = b[home - 4]; b[home - 4] = null; }
    }
    if (q.p === 'K') { cs[c + 'K'] = 0; cs[c + 'Q'] = 0; }
    const RK = { 56: 'wQ', 63: 'wK', 0: 'bQ', 7: 'bK' };
    if (RK[m.from]) cs[RK[m.from]] = 0;
    if (RK[m.to]) cs[RK[m.to]] = 0;
    return { b: b, turn: opp(c), cs: cs, ep: m.dbl ? (m.from + m.to) / 2 : -1, half: (q.p === 'P' || captured) ? 0 : s.half + 1, full: s.full + (c === 'b' ? 1 : 0), captured: captured };
  }
  function legal(s, from) {
    const q = s.b[from]; if (!q || q.c !== s.turn) return [];
    return pseudo(s, from).filter(m => { const n = apply(s, m); return !attacked(n.b, kingSq(n.b, s.turn), n.turn); });
  }
  function allLegal(s) { let out = []; for (let i = 0; i < 64; i++) if (s.b[i] && s.b[i].c === s.turn) out = out.concat(legal(s, i)); return out; }
  const inCheck = s => attacked(s.b, kingSq(s.b, s.turn), opp(s.turn));
  const posKey = s => s.b.map(q => q ? (q.c === 'w' ? q.p : q.p.toLowerCase()) : '.').join('') + s.turn + (s.cs.wK ? 'K' : '') + (s.cs.wQ ? 'Q' : '') + (s.cs.bK ? 'k' : '') + (s.cs.bQ ? 'q' : '') + s.ep;
  function insufficient(b) {
    const rest = b.filter(q => q && q.p !== 'K');
    return !rest.length || (rest.length === 1 && (rest[0].p === 'N' || rest[0].p === 'B'));
  }
  function san(s, m) {
    const q = s.b[m.from]; let t;
    if (m.castle) t = m.castle === 'K' ? 'O-O' : 'O-O-O';
    else if (q.p === 'P') t = (m.cap ? FILES[m.from & 7] + 'x' : '') + sqName(m.to) + (m.promo ? '=' + m.promo : '');
    else {
      const others = allLegal(s).filter(x => x.to === m.to && x.from !== m.from && s.b[x.from].p === q.p);
      let dis = '';
      if (others.length) {
        if (!others.some(x => (x.from & 7) === (m.from & 7))) dis = FILES[m.from & 7];
        else if (!others.some(x => (x.from >> 3) === (m.from >> 3))) dis = String(8 - (m.from >> 3));
        else dis = sqName(m.from);
      }
      t = q.p + dis + (m.cap ? 'x' : '') + sqName(m.to);
    }
    const n = apply(s, m);
    if (inCheck(n)) t += allLegal(n).length ? '+' : '#';
    return t;
  }

  /* ---------- Jaringan (PeerJS / WebRTC — tanpa server sendiri) ---------- */
  const PREFIX = 'ryntaxtools-catur-v1-';
  let peerLoading = null;
  function loadPeer() {
    if (window.Peer) return Promise.resolve();
    if (peerLoading) return peerLoading;
    const srcs = [
      'https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.4/peerjs.min.js',
      'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js',
      'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'
    ];
    peerLoading = new Promise((res, rej) => {
      let i = 0;
      const next = () => {
        if (i >= srcs.length) { peerLoading = null; rej(new Error('load')); return; }
        const sc = document.createElement('script'); sc.src = srcs[i++]; sc.async = true;
        sc.onload = () => window.Peer ? res() : next();
        sc.onerror = () => { sc.remove(); next(); };
        document.head.appendChild(sc);
      };
      next();
    });
    return peerLoading;
  }
  function genCode() {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = '';
    const r = (window.crypto && crypto.getRandomValues) ? crypto.getRandomValues(new Uint8Array(6)) : Array.from({ length: 6 }, () => Math.random() * 256 | 0);
    for (let i = 0; i < 6; i++) s += A[r[i] % A.length];
    return s;
  }
  function netErr(e) {
    const t = e && e.type;
    if (t === 'peer-unavailable') return 'Kode room tidak ditemukan. Cek lagi kodenya, atau minta temanmu membuat room baru.';
    if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') return 'Gagal terhubung ke server. Periksa koneksi internet lalu coba lagi.';
    if (t === 'browser-incompatible') return 'Browser ini tidak mendukung main online. Coba Chrome atau Safari terbaru.';
    return 'Terjadi kesalahan koneksi' + (t ? ' (' + t + ')' : '') + '. Coba lagi.';
  }

  /* =====================================================================
     CATUR — antarmuka & alur game
     ===================================================================== */
  function mountChess(root) {
    root.innerHTML = '<div class="arc ch"></div>';
    const app = root.firstChild;
    const net = { gen: 0, peer: null, conn: null, code: '', host: false, last: 0, hb: null, settings: null, reqMe: false, reqThem: false, joinTimer: null };
    let G = null, clockTimer = null, lastEmo = 0;
    let destroyed = false;

    const life = setInterval(() => { if (!root.isConnected) { clearInterval(life); destroy(); } }, 700);
    function destroy() { destroyed = true; resetNet(); stopClock(); closeModals(); }

    function send(o) { try { if (net.conn && net.conn.open) net.conn.send(o); } catch (e) { } }
    function resetNet() {
      net.gen++;
      clearInterval(net.hb); clearTimeout(net.joinTimer);
      const c = net.conn, p = net.peer;
      if (c) { try { if (c.open) c.send({ t: 'bye' }); } catch (e) { } }
      setTimeout(() => { try { c && c.close(); } catch (e) { } try { p && p.destroy(); } catch (e) { } }, 150);
      net.conn = net.peer = null; net.code = ''; net.host = false; net.reqMe = net.reqThem = false;
    }
    function view(html) {
      closeModals();
      app.innerHTML = '';
      const v = h('<div class="arc-view">' + html + '</div>');
      app.appendChild(v);
      return v;
    }
    const BACK = '<button class="arc-btn sm" data-a="back" type="button"><i class="fas fa-arrow-left"></i> Menu Catur</button>';

    /* ---------- Menu utama ---------- */
    function lobby() {
      resetNet(); stopClock(); G = null;
      const v = view(`
        <div class="arc-stack">
          <div class="arc-card ch-hero">
            <div class="arc-h" style="margin:0 0 4px;color:#fff">Catur Online</div>
            <div style="font-size:.82rem;opacity:.92;max-width:78%">Buat room, bagikan kodenya, lalu main bareng teman dari HP masing-masing.</div>
            <span class="ch-g">${GLYPH.N}</span>
          </div>
          <button class="arc-btn arc-big lime" data-a="create" type="button"><span class="lead"><i class="fas fa-plus"></i></span><span>Buat Room<small>Dapatkan kode untuk dibagikan ke teman</small></span><i class="fas fa-chevron-right go"></i></button>
          <button class="arc-btn arc-big cyan" data-a="join" type="button"><span class="lead"><i class="fas fa-right-to-bracket"></i></span><span>Gabung dengan Kode<small>Masukkan kode room dari temanmu</small></span><i class="fas fa-chevron-right go"></i></button>
          <button class="arc-btn arc-big yellow" data-a="local" type="button"><span class="lead"><i class="fas fa-user-group"></i></span><span>Main Berdua di 1 HP<small>Gantian di perangkat yang sama, tanpa internet</small></span><i class="fas fa-chevron-right go"></i></button>
        </div>`);
      v.querySelector('[data-a=create]').onclick = () => setupView('create');
      v.querySelector('[data-a=join]').onclick = () => joinView();
      v.querySelector('[data-a=local]').onclick = () => setupView('local');
    }

    /* ---------- Pengaturan room / main lokal ---------- */
    function setupView(kind) {
      const online = kind === 'create';
      const v = view(`
        <div class="arc-stack">
          <div>${BACK}</div>
          <div class="arc-card">
            <div class="arc-h">${online ? 'Buat Room Online' : 'Main Berdua di 1 HP'}</div>
            ${online ? `<div class="arc-lbl">Warna bidakmu</div>
            <div class="arc-seg" data-s="color"><button data-v="w">Putih</button><button data-v="r">Acak</button><button data-v="b">Hitam</button></div>` : ''}
            <div class="arc-lbl">Waktu per pemain</div>
            <div class="arc-seg" data-s="time"><button data-v="0">Bebas</button><button data-v="3">3 mnt</button><button data-v="5">5 mnt</button><button data-v="10">10 mnt</button></div>
            <button class="arc-btn lime" data-a="go" type="button" style="width:100%;margin-top:18px">${online ? '<i class="fas fa-wand-magic-sparkles"></i> Buat Kode Room' : '<i class="fas fa-play"></i> Mulai Main'}</button>
          </div>
        </div>`);
      v.querySelector('[data-a=back]').onclick = lobby;
      const sc = online ? seg(v.querySelector('[data-s=color]'), 'w') : null;
      const st = seg(v.querySelector('[data-s=time]'), '0');
      v.querySelector('[data-a=go]').onclick = () => {
        const time = +st.get();
        if (online) createRoom(sc.get(), time);
        else startGame({ my: null, time: time, online: false });
      };
    }

    /* ---------- Host: buat room & tunggu lawan ---------- */
    async function createRoom(color, time) {
      resetNet();
      const gen = net.gen;
      net.settings = { color: color, time: time };
      const v = view(`
        <div class="arc-stack">
          <div>${BACK}</div>
          <div class="arc-card" style="text-align:center">
            <div class="arc-lbl" style="margin-top:0">Kode Room</div>
            <div class="arc-code" data-code>${'<span>·</span>'.repeat(6)}</div>
            <div class="arc-row" style="margin:14px 0 12px">
              <button class="arc-btn" data-a="copy" type="button" disabled><i class="fas fa-copy"></i> Salin</button>
              <button class="arc-btn cyan" data-a="share" type="button" disabled><i class="fas fa-share-nodes"></i> Bagikan</button>
            </div>
            <button class="arc-btn pink" data-a="invite" type="button" disabled style="width:100%;margin:-2px 0 12px"><i class="fas fa-user-plus"></i> Undang Teman</button>
            <div style="font-weight:800"><span class="arc-spin"></span> <span data-st>Menyiapkan room…</span></div>
            <div class="arc-note" style="margin-top:10px">Kirim kode ini ke temanmu. Dia pilih <b>Gabung dengan Kode</b>, dan game langsung mulai saat dia masuk.</div>
            <div class="arc-err" data-err style="margin-top:8px"></div>
          </div>
        </div>`);
      v.querySelector('[data-a=back]').onclick = lobby;
      const $ = s => v.querySelector(s);
      const fail = msg => { if (gen !== net.gen) return; $('[data-err]').textContent = msg; $('[data-st]').textContent = 'Gagal membuat room'; $('.arc-spin').style.display = 'none'; };
      const shareText = code => 'Ayo main catur online bareng di RyntaxTools! Buka menu Game → Catur → Gabung dengan Kode, lalu masukkan kode: ' + code;
      $('[data-a=copy]').onclick = async () => { if (await Util.copy(net.code)) toast('Kode ' + net.code + ' disalin'); };
      $('[data-a=share]').onclick = async () => {
        const text = shareText(net.code);
        if (navigator.share) { try { await navigator.share({ title: 'Main Catur Online', text: text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
        if (await Util.copy(text)) toast('Pesan undangan disalin');
      };
      try { await loadPeer(); } catch (e) { fail('Gagal memuat modul online. Periksa koneksi internet lalu coba lagi.'); return; }
      if (gen !== net.gen) return;
      let tries = 0;
      const open = () => {
        const code = genCode();
        const peer = new Peer(PREFIX + code, { debug: 0 });
        net.peer = peer; net.host = true;
        peer.on('open', () => {
          if (gen !== net.gen) return;
          net.code = code;
          const box = $('[data-code]');
          box.innerHTML = code.split('').map((ch, i) => '<span style="animation-delay:' + (i * 0.06) + 's">' + ch + '</span>').join('');
          box.classList.add('ready');
          $('[data-st]').textContent = 'Menunggu lawan bergabung…';
          $('[data-a=copy]').disabled = false; $('[data-a=share]').disabled = false; $('[data-a=invite]').disabled = false;
          $('[data-a=invite]').onclick = () => { if (window.RYNTAX_INVITE) window.RYNTAX_INVITE.open({ code: code, game: 'chess' }); else toast('Fitur undang teman belum siap, pakai kode room dulu.'); };
          try { window.dispatchEvent(new CustomEvent('ryntax:invite-room', { detail: { code: code, game: 'chess', host: true } })); } catch (e) { }
          snd('tap');
        });
        peer.on('connection', conn => {
          if (gen !== net.gen) return;
          if (net.conn) { conn.on('open', () => { try { conn.send({ t: 'full' }); } catch (e) { } setTimeout(() => { try { conn.close(); } catch (e) { } }, 500); }); return; }
          bindConn(conn, gen);
        });
        peer.on('error', e => {
          if (gen !== net.gen) return;
          if (e.type === 'unavailable-id' && tries++ < 4) { try { peer.destroy(); } catch (x) { } open(); return; }
          if (!G) fail(netErr(e)); else if (e.type !== 'peer-unavailable') setNet(false);
        });
        peer.on('disconnected', () => { if (gen === net.gen && !peer.destroyed) setTimeout(() => { try { if (gen === net.gen && !peer.destroyed) peer.reconnect(); } catch (x) { } }, 1200); });
      };
      open();
    }

    /* ---------- Tamu: gabung pakai kode ---------- */
    function joinView() {
      resetNet();
      const v = view(`
        <div class="arc-stack">
          <div>${BACK}</div>
          <div class="arc-card">
            <div class="arc-h">Gabung Room</div>
            <div class="arc-lbl">Masukkan kode 6 karakter</div>
            <input class="arc-input" data-in maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC123" inputmode="text">
            <button class="arc-btn lime" data-a="go" type="button" style="width:100%;margin-top:12px"><i class="fas fa-right-to-bracket"></i> Gabung</button>
            <div class="arc-err" data-err style="margin-top:10px"></div>
          </div>
        </div>`);
      v.querySelector('[data-a=back]').onclick = lobby;
      const inp = v.querySelector('[data-in]'), btn = v.querySelector('[data-a=go]'), err = v.querySelector('[data-err]');
      const idle = '<i class="fas fa-right-to-bracket"></i> Gabung';
      inp.addEventListener('input', () => { const p = inp.selectionStart; inp.value = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); try { inp.setSelectionRange(p, p); } catch (e) { } err.textContent = ''; });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') btn.click(); });
      setTimeout(() => { try { inp.focus({ preventScroll: true }); } catch (e) { } }, 350);
      const fail = msg => { resetNet(); err.textContent = msg; btn.disabled = false; btn.innerHTML = idle; inp.disabled = false; };
      btn.onclick = async () => {
        const code = inp.value.trim();
        if (code.length !== 6) { err.textContent = 'Kode harus 6 karakter.'; inp.focus(); return; }
        err.textContent = ''; btn.disabled = true; inp.disabled = true;
        btn.innerHTML = '<span class="arc-spin"></span> Menghubungkan…';
        resetNet();
        const gen = net.gen;
        try { await loadPeer(); } catch (e) { fail('Gagal memuat modul online. Periksa koneksi internet lalu coba lagi.'); return; }
        if (gen !== net.gen) return;
        const peer = new Peer({ debug: 0 });
        net.peer = peer; net.host = false; net.code = code;
        peer.on('open', () => {
          if (gen !== net.gen) return;
          const conn = peer.connect(PREFIX + code, { reliable: true });
          bindConn(conn, gen);
        });
        peer.on('error', e => {
          if (gen !== net.gen) return;
          if (!G) fail(netErr(e)); else setNet(false);
        });
        peer.on('disconnected', () => { if (gen === net.gen && G && !peer.destroyed) setTimeout(() => { try { if (gen === net.gen && !peer.destroyed) peer.reconnect(); } catch (x) { } }, 1200); });
        net.joinTimer = setTimeout(() => { if (gen === net.gen && !G) fail('Tidak bisa terhubung. Pastikan kodenya benar dan temanmu masih membuka halaman room.'); }, 20000);
      };
    }

    function bindConn(conn, gen) {
      net.conn = conn;
      conn.on('open', () => {
        if (gen !== net.gen) return;
        net.last = Date.now();
        if (!net.host) {
          send({ t: 'hello', v: 1 });
          const hi = setInterval(() => { if (gen !== net.gen || G) { clearInterval(hi); return; } send({ t: 'hello', v: 1 }); }, 1500);
          const b = app.querySelector('[data-a=go]'); if (b) b.innerHTML = '<span class="arc-spin"></span> Terhubung! Menunggu host…';
        }
        clearInterval(net.hb);
        net.hb = setInterval(() => {
          if (gen !== net.gen) return;
          send({ t: 'ping' });
          const idle = Date.now() - net.last;
          if (idle > 8000) setNet(false);
          if (idle > 25000) lost('Koneksi dengan lawan terputus.');
        }, 2500);
      });
      conn.on('data', d => { if (gen !== net.gen || !d || typeof d !== 'object') return; net.last = Date.now(); setNet(true); onData(d); });
      conn.on('close', () => { if (gen === net.gen && net.conn === conn) lost('Lawan meninggalkan room.'); });
      conn.on('error', () => { });
    }

    function onData(d) {
      switch (d.t) {
        case 'ping': return;
        case 'full': {
          const e = app.querySelector('[data-err]'); resetNet();
          if (e) { e.textContent = 'Room sudah penuh (sudah ada 2 pemain).'; const b = app.querySelector('[data-a=go]'); if (b) { b.disabled = false; b.innerHTML = '<i class="fas fa-right-to-bracket"></i> Gabung'; } const i = app.querySelector('[data-in]'); if (i) i.disabled = false; }
          return;
        }
        case 'hello':
          if (net.host && !G) {
            const s = net.settings, mine = s.color === 'r' ? (Math.random() < .5 ? 'w' : 'b') : s.color;
            send({ t: 'start', you: opp(mine), time: s.time });
            startGame({ my: mine, time: s.time, online: true });
            toast('Lawan bergabung! Game dimulai');
          } else if (net.host && G && G.online && !G.hist.length) send({ t: 'start', you: opp(G.my), time: G.time });
          return;
        case 'start':
          if (!net.host) { clearTimeout(net.joinTimer); startGame({ my: d.you === 'b' ? 'b' : 'w', time: +d.time || 0, online: true }); }
          return;
        case 'move':
          if (!G || G.over) return;
          if (d.n !== G.hist.length + 1) return;
          {
            const ms = legal(G.s, d.from).filter(m => m.to === d.to && (m.promo || null) === (d.promo || null));
            if (ms.length) commit(ms[0], { remote: true, clk: d.clk });
          }
          return;
        case 'resign': if (G && !G.over) end({ winner: G.my, reason: 'Lawan menyerah' }); return;
        case 'flag': if (G && !G.over) end({ winner: opp(d.c), reason: 'Waktu ' + (d.c === G.my ? 'kamu' : 'lawan') + ' habis' }); return;
        case 'draw-offer':
          if (!G || G.over) return;
          modal('<div class="big">🤝</div><div class="ttl">Tawaran Seri</div><div class="sub">Lawan menawarkan hasil seri. Terima?</div><div class="arc-row"><button class="arc-btn" data-n>Tolak</button><button class="arc-btn lime" data-y>Terima</button></div>',
            (m, close) => {
              m.querySelector('[data-n]').onclick = () => { send({ t: 'draw-decline' }); close(); };
              m.querySelector('[data-y]').onclick = () => { close(); if (G && !G.over) { send({ t: 'draw-accept' }); end({ winner: null, reason: 'Seri disepakati' }); } };
            }, () => send({ t: 'draw-decline' }));
          return;
        case 'draw-accept': if (G && !G.over) end({ winner: null, reason: 'Seri disepakati' }); return;
        case 'draw-decline': toast('Lawan menolak tawaran seri'); return;
        case 'emo': floatEmo(String(d.e || '').slice(0, 4), 'top'); return;
        case 'rematch':
          net.reqThem = true;
          if (net.reqMe) { if (net.host) doRematch(); }
          else { toast('Lawan ingin main lagi!'); app.querySelectorAll('[data-a=again]').forEach(b => { b.innerHTML = '<i class="fas fa-check"></i> Terima Main Lagi'; b.classList.add('pulse'); }); document.querySelectorAll('.arc-modal [data-a=again]').forEach(b => { b.innerHTML = '<i class="fas fa-check"></i> Terima Main Lagi'; b.classList.add('pulse'); }); }
          return;
        case 'bye': lost('Lawan keluar dari room.'); return;
      }
    }
    function requestRematch() {
      if (!net.conn || !net.conn.open) { toast('Lawan sudah tidak terhubung'); return; }
      net.reqMe = true; send({ t: 'rematch' });
      if (net.reqThem && net.host) { doRematch(); return; }
      const label = '<span class="arc-spin"></span> Menunggu lawan…';
      document.querySelectorAll('[data-a=again]').forEach(b => { b.innerHTML = label; b.disabled = true; b.classList.remove('pulse'); });
    }
    function doRematch() {
      const mine = opp(G.my);
      send({ t: 'start', you: opp(mine), time: G.time });
      startGame({ my: mine, time: G.time, online: true });
    }
    function lost(msg) {
      if (destroyed) return;
      const wasGame = G && !G.over;
      clearInterval(net.hb);
      const c = net.conn; net.conn = null;
      try { c && c.close(); } catch (e) { }
      setNet(false, 'Terputus');
      if (!G) return;
      if (wasGame) { G.over = { winner: null, reason: msg, lost: true }; stopClock(); renderStatus(); renderActions(); }
      else renderActions();
      closeModals();
      modal('<div class="big">📡</div><div class="ttl">Koneksi Terputus</div><div class="sub">' + esc(msg) + '</div><div class="arc-row"><button class="arc-btn" data-v>Lihat Papan</button><button class="arc-btn lime" data-m>Menu Catur</button></div>',
        (m, close) => { m.querySelector('[data-v]').onclick = close; m.querySelector('[data-m]').onclick = () => { close(); lobby(); }; });
    }

    /* ---------- Papan & permainan ---------- */
    let boardEl, pcsEl, sqEls = [], pcsMap = new Map(), drag = null;

    function startGame(opt) {
      closeModals(); stopClock();
      G = {
        s: initState(), hist: [], keys: {}, over: null, my: opt.my, online: opt.online, time: opt.time,
        clk: { w: opt.time * 60000, b: opt.time * 60000 }, tickAt: 0, sel: -1, targets: [], last: null,
        flip: opt.my === 'b', drawAt: 0
      };
      G.keys[posKey(G.s)] = 1;
      net.reqMe = net.reqThem = false;
      buildGameView();
      if (G.time) clockTimer = setInterval(clockTick, 200);
      snd('end');
    }

    function buildGameView() {
      const v = view(`
        <div class="ch-top">
          <button class="arc-btn sm" data-a="menu" type="button"><i class="fas fa-arrow-left"></i> Menu</button>
          ${G.online ? '<span class="ch-net" data-net><i class="dot"></i><span>Online · ' + esc(net.code) + '</span></span>' : '<button class="arc-btn sm" data-a="flip" type="button"><i class="fas fa-rotate"></i> Putar Papan</button>'}
        </div>
        <div class="ch-bar" data-bar="top"></div>
        <div class="d3p"><div class="ch-board"><div class="ch-sqs"></div><div class="ch-pcs"></div></div></div>
        <div class="ch-bar" data-bar="bot"></div>
        <div class="ch-status" data-status></div>
        <div class="arc-row" data-actions></div>
        ${G.online ? '<div class="ch-reacts">' + ['👍', '😂', '😮', '😡', '🔥', '👋'].map(e => '<button type="button" data-e="' + e + '">' + e + '</button>').join('') + '</div>' : ''}
        <div class="ch-moves" data-moves></div>`);
      boardEl = v.querySelector('.ch-board'); pcsEl = v.querySelector('.ch-pcs'); pcsMap = new Map();
      v.querySelector('[data-a=menu]').onclick = () => {
        if (G.online && !G.over) confirmBox('🚪', 'Keluar dari room?', 'Game akan berakhir dan lawanmu akan diberi tahu.', 'Keluar', lobby);
        else if (!G.online && G.hist.length && !G.over) confirmBox('🚪', 'Kembali ke menu?', 'Permainan yang sedang berjalan akan hilang.', 'Keluar', lobby);
        else lobby();
      };
      const fb = v.querySelector('[data-a=flip]');
      if (fb) fb.onclick = () => { G.flip = !G.flip; buildSquares(); paint(); renderBars(); };
      v.querySelectorAll('[data-e]').forEach(b => b.onclick = () => {
        if (Date.now() - lastEmo < 900) return; lastEmo = Date.now();
        send({ t: 'emo', e: b.dataset.e }); floatEmo(b.dataset.e, 'bot');
      });
      if (window.ResizeObserver) new ResizeObserver(() => boardEl.style.setProperty('--sq', (boardEl.clientWidth / 8) + 'px')).observe(boardEl);
      boardEl.style.setProperty('--sq', (boardEl.clientWidth / 8 || 40) + 'px');
      bindBoard();
      buildSquares(); paint(); renderBars(); renderStatus(); renderActions(); renderMoves();
    }

    function buildSquares() {
      const wrap = boardEl.querySelector('.ch-sqs'); wrap.innerHTML = ''; sqEls = [];
      for (let d = 0; d < 64; d++) {
        const sq = G.flip ? 63 - d : d, r = sq >> 3, f = sq & 7;
        const el = document.createElement('div');
        el.className = 'ch-sq ' + ((r + f) % 2 === 0 ? 'l' : 'd');
        el.dataset.sq = sq;
        if ((d >> 3) === 7) el.insertAdjacentHTML('beforeend', '<span class="ch-co f">' + FILES[f] + '</span>');
        if ((d & 7) === 0) el.insertAdjacentHTML('beforeend', '<span class="ch-co r">' + (8 - r) + '</span>');
        wrap.appendChild(el); sqEls[sq] = el;
      }
    }
    const pos = sq => { const d = G.flip ? 63 - sq : sq; return 'translate(' + ((d & 7) * 100) + '%,' + ((d >> 3) * 100) + '%)'; };

    function paint(noAnimId) {
      const s = G.s, seen = new Set();
      s.b.forEach((q, sq) => {
        if (!q) return;
        seen.add(q.id);
        let el = pcsMap.get(q.id);
        if (!el) {
          el = document.createElement('div'); el.innerHTML = '<span class="ch-g"></span>';
          el.className = 'ch-pc ' + q.c + ' in noanim'; el.dataset.p = q.p + q.c; el.firstChild.textContent = GLYPH[q.p];
          el.style.transform = pos(sq); pcsEl.appendChild(el); pcsMap.set(q.id, el);
          void el.offsetWidth; el.classList.remove('noanim');
          setTimeout(() => el.classList.remove('in'), 450);
        } else if (el.dataset.p !== q.p + q.c) {
          el.dataset.p = q.p + q.c; el.firstChild.textContent = GLYPH[q.p];
          el.firstChild.style.animation = 'none'; void el.offsetWidth; el.firstChild.style.animation = 'chIn .4s cubic-bezier(.34,1.56,.64,1)';
        }
        const tf = pos(sq); el.dataset.at = sq;
        if (noAnimId === q.id) { el.classList.add('noanim'); el.style.transform = tf; void el.offsetWidth; el.classList.remove('noanim'); }
        else if (el.style.transform !== tf) {
          el.style.transform = tf;
          el.classList.add('top'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('top'), 320);
        }
      });
      pcsMap.forEach((el, id) => { if (!seen.has(id)) { pcsMap.delete(id); el.classList.add('out'); setTimeout(() => el.remove(), 320); } });
      const chk = !G.over || G.over.reason === 'Skakmat' ? (inCheck(s) ? kingSq(s.b, s.turn) : -1) : -1;
      const tg = new Map(G.targets.map(m => [m.to, m]));
      for (let sq = 0; sq < 64; sq++) {
        const e = sqEls[sq]; if (!e) continue;
        e.classList.toggle('last', !!G.last && (G.last.from === sq || G.last.to === sq));
        e.classList.toggle('sel', sq === G.sel);
        const m = tg.get(sq);
        e.classList.toggle('mv', !!m && !m.cap);
        e.classList.toggle('cap', !!m && !!m.cap);
        e.classList.toggle('check', sq === chk);
      }
    }

    function canControl(c) {
      if (!G || G.over || G.promoOpen) return false;
      if (c !== G.s.turn) return false;
      return G.my === null || G.my === c;
    }
    function select(sq) { G.sel = sq; G.targets = sq >= 0 ? legal(G.s, sq) : []; paint(); }
    function sqAt(e) {
      if (is3d()) { // papan miring: cari petak lewat hit-test 3D, bukan hitungan persegi
        const t = document.elementFromPoint(e.clientX, e.clientY), p = t && t.closest && t.closest('.ch-pc');
        if (p && p.dataset.at !== undefined) return +p.dataset.at;
        const q = t && t.closest && t.closest('.ch-sq'); return q ? +q.dataset.sq : -1;
      }
      const r = boardEl.getBoundingClientRect();
      const x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8);
      if (x < 0 || x > 7 || y < 0 || y > 7) return -1;
      const d = y * 8 + x; return G.flip ? 63 - d : d;
    }
    let hovEl = null;
    const setHov = sq => { const e = sq >= 0 && G.targets.some(m => m.to === sq) ? sqEls[sq] : null; if (hovEl === e) return; if (hovEl) hovEl.classList.remove('hov'); hovEl = e; if (e) e.classList.add('hov'); };

    function bindBoard() {
      boardEl.addEventListener('pointerdown', e => {
        if (e.button > 0 || !G) return;
        const sq = sqAt(e); if (sq < 0) return;
        if (G.sel >= 0 && G.targets.some(m => m.to === sq)) { attempt(G.sel, sq, false); return; }
        const q = G.s.b[sq];
        if (q && canControl(q.c)) {
          const wasSel = G.sel === sq;
          if (!wasSel) select(sq);
          const el = pcsMap.get(q.id);
          drag = { sq: sq, el: el, x: e.clientX, y: e.clientY, moved: false, wasSel: wasSel };
          if (el) el.classList.add('lift');
          try { boardEl.setPointerCapture(e.pointerId); } catch (x) { }
          snd('tap');
        } else if (G.sel >= 0) select(-1);
        else if (q && G && !G.over && G.online && q.c === G.my && G.s.turn !== G.my) toast('Tunggu giliranmu');
      });
      boardEl.addEventListener('pointermove', e => {
        if (!drag || !drag.el) return;
        if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
        drag.moved = true; drag.el.classList.add('drag');
        if (is3d()) { setHov(sqAt(e)); return; }
        const r = boardEl.getBoundingClientRect(), s = r.width / 8;
        drag.el.style.transform = 'translate(' + (e.clientX - r.left - s / 2) + 'px,' + (e.clientY - r.top - s / 2) + 'px)';
        setHov(sqAt(e));
      });
      const up = (e, cancel) => {
        if (!drag) return;
        const d = drag; drag = null; setHov(-1);
        if (d.el) d.el.classList.remove('lift', 'drag');
        if (d.moved) {
          const sq = cancel ? -1 : sqAt(e);
          if (sq >= 0 && sq !== d.sq && G.targets.some(m => m.to === sq)) attempt(d.sq, sq, true);
          else { if (d.el) { d.el.style.transform = pos(d.sq); } }
        } else if (d.wasSel) select(-1);
      };
      boardEl.addEventListener('pointerup', e => up(e, false));
      boardEl.addEventListener('pointercancel', e => up(e, true));
    }

    function attempt(from, to, dropped) {
      const ms = G.targets.filter(m => m.to === to); if (!ms.length) return;
      if (ms[0].promo) {
        const c = G.s.b[from].c; G.promoOpen = true;
        if (dropped) { const el = pcsMap.get(G.s.b[from].id); if (el) { el.classList.add('noanim'); el.style.transform = pos(to); } }
        else { const el = pcsMap.get(G.s.b[from].id); if (el) el.style.transform = pos(to); }
        let picked = false;
        modal('<div class="ttl" style="margin-top:0">Promosi Pion</div><div class="sub">Pilih bidak pengganti</div><div class="ch-promo">' +
          'QRBN'.split('').map(p => '<button type="button" class="ch-g ' + c + '" data-p="' + p + '">' + GLYPH[p] + '</button>').join('') + '</div>',
          (m, close) => m.querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
            picked = true; close(); G.promoOpen = false;
            const mv = ms.find(x => x.promo === b.dataset.p);
            const el = pcsMap.get(G.s.b[from].id); if (el) el.classList.remove('noanim');
            commit(mv, { noAnimId: G.s.b[from].id });
          }),
          () => { if (picked) return; G.promoOpen = false; const el = pcsMap.get(G.s.b[from].id); if (el) el.classList.remove('noanim'); select(-1); });
        return;
      }
      commit(ms[0], { noAnimId: dropped ? G.s.b[from].id : null });
    }

    function commit(m, o) {
      o = o || {};
      const s = G.s, mover = s.turn, text = san(s, m);
      if (G.time) {
        const now = Date.now();
        if (G.hist.length >= 1) G.clk[mover] = Math.max(0, G.clk[mover] - (now - G.tickAt));
        if (o.remote && o.clk && isFinite(o.clk.w) && isFinite(o.clk.b)) G.clk = { w: +o.clk.w, b: +o.clk.b };
        G.tickAt = now;
      }
      const n = apply(s, m);
      G.hist.push({ s: s, m: m, san: text, last: G.last });
      G.s = n; G.last = m; G.sel = -1; G.targets = [];
      const k = posKey(n); G.keys[k] = (G.keys[k] || 0) + 1;
      if (G.online && !o.remote) send({ t: 'move', from: m.from, to: m.to, promo: m.promo || null, n: G.hist.length, clk: G.clk });
      paint(o.noAnimId);
      const chk = inCheck(n);
      snd(chk ? 'check' : (n.captured ? 'cap' : 'move')); vib(n.captured ? 25 : 12);
      renderMoves(); renderBars(); checkEnd(); renderStatus(); renderActions();
    }

    function checkEnd() {
      const s = G.s;
      if (!allLegal(s).length) {
        if (inCheck(s)) end({ winner: opp(s.turn), reason: 'Skakmat' }); else end({ winner: null, reason: 'Stalemate — tidak ada langkah sah' });
      } else if (insufficient(s.b)) end({ winner: null, reason: 'Bidak tidak cukup untuk skakmat' });
      else if (G.keys[posKey(s)] >= 3) end({ winner: null, reason: 'Posisi yang sama terulang 3 kali' });
      else if (s.half >= 100) end({ winner: null, reason: 'Aturan 50 langkah' });
    }

    function end(res) {
      if (!G || G.over) return;
      G.over = res; G.sel = -1; G.targets = []; stopClock();
      paint(); renderStatus(); renderActions(); renderBars();
      setTimeout(() => { snd('end'); vib([30, 60, 30]); }, 250);
      const g = G;
      setTimeout(() => { if (G === g && !g.over.lost) endModal(res); }, 900);
    }
    function resultText(res) {
      if (res.winner === null) return { icon: '🤝', title: 'Seri' };
      if (G.my === null) return { icon: '🏆', title: (res.winner === 'w' ? 'Putih' : 'Hitam') + ' Menang!' };
      return res.winner === G.my ? { icon: '🏆', title: 'Kamu Menang!' } : { icon: '😵', title: 'Kamu Kalah' };
    }
    function endModal(res) {
      closeModals();
      const t = resultText(res);
      const canAgain = !G.online || (net.conn && net.conn.open);
      modal('<div class="big">' + t.icon + '</div><div class="ttl">' + t.title + '</div><div class="sub">' + esc(res.reason) + ' · ' + Math.ceil(G.hist.length / 2) + ' langkah</div>' +
        '<div class="arc-row"><button class="arc-btn" data-v>Lihat Papan</button>' + (canAgain ? '<button class="arc-btn lime" data-a="again">' + (G.online && net.reqThem ? '<i class="fas fa-check"></i> Terima Main Lagi' : '<i class="fas fa-rotate-right"></i> Main Lagi') + '</button>' : '') + '</div>' +
        '<div class="arc-row"><button class="arc-btn sm" data-m style="flex:none;margin:6px auto 0;box-shadow:none;border-color:transparent;background:transparent">Kembali ke Menu Catur</button></div>',
        (m, close) => {
          m.querySelector('[data-v]').onclick = close;
          m.querySelector('[data-m]').onclick = () => { close(); lobby(); };
          const ag = m.querySelector('[data-a=again]');
          if (ag) { if (G.online && net.reqThem) ag.classList.add('pulse'); ag.onclick = () => { if (G.online) requestRematch(); else { close(); startGame({ my: null, time: G.time, online: false }); } }; }
        });
    }

    function renderStatus() {
      const el = app.querySelector('[data-status]'); if (!el) return;
      let t;
      if (G.over) { const r = resultText(G.over); t = r.icon + ' ' + r.title + ' — ' + esc(G.over.reason); }
      else {
        const chk = inCheck(G.s), who = G.s.turn;
        if (G.my === null) t = 'Giliran ' + (who === 'w' ? 'Putih' : 'Hitam');
        else t = who === G.my ? 'Giliranmu' : 'Menunggu langkah lawan…';
        if (chk) t += ' · <span class="chk">Skak!</span>';
      }
      if (el.innerHTML !== t) { el.innerHTML = t; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
    }

    function renderActions() {
      const el = app.querySelector('[data-actions]'); if (!el) return;
      let html;
      if (G.over) {
        const canAgain = !G.online || (net.conn && net.conn.open);
        html = (canAgain ? '<button class="arc-btn lime" data-a="again" type="button"><i class="fas fa-rotate-right"></i> Main Lagi</button>' : '') +
          '<button class="arc-btn" data-a="lobby" type="button"><i class="fas fa-house"></i> Menu Catur</button>';
      } else if (G.online) {
        html = '<button class="arc-btn" data-a="draw" type="button"><i class="fas fa-handshake"></i> Tawarkan Seri</button><button class="arc-btn pink" data-a="resign" type="button"><i class="fas fa-flag"></i> Menyerah</button>';
      } else {
        html = '<button class="arc-btn" data-a="undo" type="button"' + (G.hist.length ? '' : ' disabled') + '><i class="fas fa-rotate-left"></i> Undo</button>' +
          '<button class="arc-btn" data-a="restart" type="button"><i class="fas fa-arrows-rotate"></i> Ulang</button>' +
          '<button class="arc-btn pink" data-a="resign" type="button"><i class="fas fa-flag"></i> Menyerah</button>';
      }
      el.innerHTML = html;
      const on = (a, fn) => { const b = el.querySelector('[data-a=' + a + ']'); if (b) b.onclick = fn; };
      on('again', () => { if (G.online) requestRematch(); else startGame({ my: null, time: G.time, online: false }); });
      on('lobby', lobby);
      on('draw', () => {
        if (Date.now() - G.drawAt < 15000) { toast('Tunggu sebentar sebelum menawarkan seri lagi'); return; }
        G.drawAt = Date.now(); send({ t: 'draw-offer' }); toast('Tawaran seri dikirim');
      });
      on('resign', () => {
        const who = G.my === null ? (G.s.turn === 'w' ? 'Putih' : 'Hitam') : 'Kamu';
        confirmBox('🏳️', 'Menyerah?', who + ' akan dinyatakan kalah.', 'Menyerah', () => {
          if (!G || G.over) return;
          if (G.online) { send({ t: 'resign' }); end({ winner: opp(G.my), reason: 'Kamu menyerah' }); }
          else end({ winner: opp(G.s.turn), reason: (G.s.turn === 'w' ? 'Putih' : 'Hitam') + ' menyerah' });
        });
      });
      on('undo', () => {
        const hst = G.hist.pop(); if (!hst) return;
        const k = posKey(G.s); G.keys[k] = Math.max(0, (G.keys[k] || 1) - 1);
        G.s = hst.s; G.last = hst.last; G.sel = -1; G.targets = []; G.tickAt = Date.now();
        snd('tap'); paint(); renderMoves(); renderBars(); renderStatus(); renderActions();
      });
      on('restart', () => {
        if (!G.hist.length) return;
        confirmBox('🔄', 'Ulang permainan?', 'Papan akan kembali ke posisi awal.', 'Ulang', () => startGame({ my: null, time: G.time, online: false }));
      });
    }

    function renderMoves() {
      const el = app.querySelector('[data-moves]'); if (!el) return;
      el.innerHTML = G.hist.map((x, i) => (i % 2 === 0 ? '<i>' + (i / 2 + 1) + '.</i>' : '') + '<span' + (i === G.hist.length - 1 ? ' class="cur"' : '') + '>' + esc(x.san) + '</span>').join('');
      el.scrollTop = el.scrollHeight;
    }

    function renderBars() {
      const bottom = G.flip ? 'b' : 'w';
      const START = { P: 8, N: 2, B: 2, R: 2, Q: 1 };
      const cnt = { w: {}, b: {} };
      G.s.b.forEach(q => { if (q) cnt[q.c][q.p] = (cnt[q.c][q.p] || 0) + 1; });
      const mat = c => G.s.b.reduce((a, q) => a + (q && q.c === c ? VAL[q.p] : 0), 0);
      ['top', 'bot'].forEach(pos => {
        const c = pos === 'bot' ? bottom : opp(bottom);
        const el = app.querySelector('[data-bar=' + pos + ']'); if (!el) return;
        const o = opp(c);
        let capt = '';
        'QRBNP'.split('').forEach(p => { const miss = Math.max(0, START[p] - (cnt[o][p] || 0)); for (let i = 0; i < miss; i++) capt += '<span class="ch-g ' + o + '">' + GLYPH[p] + '</span>'; });
        const diff = mat(c) - mat(o);
        if (diff > 0) capt += '<b>+' + diff + '</b>';
        const name = G.my === null ? (c === 'w' ? 'Putih' : 'Hitam') : (c === G.my ? 'Kamu' : 'Lawan');
        const html = '<div class="ch-av ch-g ' + c + '">' + GLYPH.K + '</div><div style="min-width:0"><div class="ch-name">' + name + '</div><div class="ch-capt">' + capt + '</div></div><div class="ch-clock" data-clk="' + c + '"' + (G.time ? '' : ' hidden') + '></div>';
        if (el._html !== html) { el.innerHTML = html; el._html = html; }
        el.classList.toggle('turn', !G.over && G.s.turn === c);
      });
      drawClocks();
    }

    function floatEmo(e, where) {
      const bar = app.querySelector('[data-bar=' + where + ']'); if (!bar) return;
      const f = document.createElement('div'); f.className = 'ch-float'; f.textContent = e; bar.appendChild(f);
      setTimeout(() => f.remove(), 2000); vib(10);
    }
    function setNet(ok, txt) {
      const el = app.querySelector('[data-net]'); if (!el) return;
      el.classList.toggle('off', !ok);
      el.lastElementChild.textContent = ok ? 'Online · ' + net.code : (txt || 'Menghubungkan ulang…');
    }

    /* ---------- Jam catur ---------- */
    const fmt = ms => { ms = Math.max(0, ms); if (ms < 10000) return (ms / 1000).toFixed(1); const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
    function left(c) { return G.clk[c] - ((!G.over && G.time && G.hist.length >= 1 && G.s.turn === c) ? Date.now() - G.tickAt : 0); }
    function drawClocks() {
      if (!G || !G.time) return;
      app.querySelectorAll('[data-clk]').forEach(el => {
        const c = el.dataset.clk, l = left(c);
        el.textContent = fmt(l);
        el.classList.toggle('low', l < 20000 && !G.over);
        el.classList.toggle('run', !G.over && G.hist.length >= 1 && G.s.turn === c);
      });
    }
    function clockTick() {
      if (!G || G.over || !G.time) return;
      drawClocks();
      if (G.hist.length < 1) return;
      const c = G.s.turn, l = left(c);
      if (G.online) {
        if (c === G.my && l <= 0) { G.clk[c] = 0; send({ t: 'flag', c: c }); end({ winner: opp(c), reason: 'Waktu kamu habis' }); }
        else if (c !== G.my && l <= -2500) end({ winner: G.my, reason: 'Waktu lawan habis' });
      } else if (l <= 0) { G.clk[c] = 0; end({ winner: opp(c), reason: 'Waktu ' + (c === 'w' ? 'Putih' : 'Hitam') + ' habis' }); }
    }
    function stopClock() { clearInterval(clockTimer); clockTimer = null; }

    lobby();
  }

  /* =====================================================================
     TIC TAC TOE — mode Sendiri (lawan bot 3 level) & Berdua (1 perangkat)
     ===================================================================== */
  const SVG_X = '<svg class="x mark" viewBox="0 0 100 100"><line x1="24" y1="24" x2="76" y2="76" pathLength="100"/><line x1="76" y1="24" x2="24" y2="76" pathLength="100"/></svg>';
  const SVG_O = '<svg class="o mark" viewBox="0 0 100 100"><circle cx="50" cy="50" r="28" pathLength="100" transform="rotate(-90 50 50)"/></svg>';
  const ICON_X = SVG_X.replace(' mark', ' mk'), ICON_O = SVG_O.replace(' mark', ' mk');
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  function tttWinner(b) {
    for (const l of LINES) if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[0]] === b[l[2]]) return { w: b[l[0]], line: l };
    return b.every(Boolean) ? { w: 'D' } : null;
  }
  function minimax(b, turn, me, depth) {
    const r = tttWinner(b);
    if (r) return r.w === 'D' ? 0 : (r.w === me ? 10 - depth : depth - 10);
    let best = turn === me ? -99 : 99;
    for (let i = 0; i < 9; i++) if (!b[i]) {
      b[i] = turn; const sc = minimax(b, turn === 'X' ? 'O' : 'X', me, depth + 1); b[i] = '';
      best = turn === me ? Math.max(best, sc) : Math.min(best, sc);
    }
    return best;
  }
  function bestMove(b, me) {
    const free = b.map((v, i) => v ? -1 : i).filter(i => i >= 0);
    let bs = -99, cand = [];
    free.forEach(i => { b[i] = me; const sc = minimax(b, me === 'X' ? 'O' : 'X', me, 1); b[i] = ''; if (sc > bs) { bs = sc; cand = [i]; } else if (sc === bs) cand.push(i); });
    return cand[Math.floor(Math.random() * cand.length)];
  }
  function finishing(b, who) {
    for (const l of LINES) { const v = l.map(i => b[i]); if (v.filter(x => x === who).length === 2 && v.includes('')) return l[v.indexOf('')]; }
    return -1;
  }
  function botMove(b, diff) {
    const free = b.map((v, i) => v ? -1 : i).filter(i => i >= 0);
    const rnd = () => free[Math.floor(Math.random() * free.length)];
    if (diff === 'hard') return bestMove(b, 'O');
    const win = finishing(b, 'O'), block = finishing(b, 'X');
    if (diff === 'easy') { if (Math.random() < .35) { if (win >= 0) return win; if (block >= 0) return block; } return rnd(); }
    if (win >= 0) return win;
    if (block >= 0 && Math.random() < .9) return block;
    return Math.random() < .55 ? bestMove(b, 'O') : rnd();
  }

  function mountTTT(root) {
    root.innerHTML = `
      <div class="arc tt arc-view">
        <div class="arc-row" style="margin-bottom:10px"><button class="arc-btn sm" data-gf-exit type="button"><i class="fas fa-arrow-left"></i> Keluar</button></div>
        <div class="arc-seg" data-s="mode"><button data-v="solo"><i class="fas fa-robot"></i> Sendiri</button><button data-v="duo"><i class="fas fa-user-group"></i> Berdua</button></div>
        <div class="tt-collapse" data-diffwrap><div>
          <div class="arc-lbl">Tingkat kesulitan bot</div>
          <div class="arc-seg" data-s="diff"><button data-v="easy">Mudah</button><button data-v="mid">Sedang</button><button data-v="hard">Sulit</button></div>
        </div></div>
        <div class="tt-score">
          <div class="tt-pl x" data-pl="X">${ICON_X}<div><div class="tt-nm" data-n="X">Kamu</div><span class="tt-sc" data-sc="X">0</span></div></div>
          <div class="tt-draw"><div class="tt-nm">Seri</div><span class="tt-sc" data-sc="D">0</span></div>
          <div class="tt-pl o" data-pl="O">${ICON_O}<div><div class="tt-nm" data-n="O">Bot</div><span class="tt-sc" data-sc="O">0</span></div></div>
        </div>
        <div class="tt-status" data-st></div>
        <div class="d3p"><div class="tt-board" data-b>
          ${Array.from({ length: 9 }, (_, i) => '<button type="button" class="tt-cell" data-i="' + i + '" aria-label="Kotak ' + (i + 1) + '"></button>').join('')}
        </div></div>
        <div class="arc-row" style="margin-top:18px">
          <button class="arc-btn lime" data-a="next" type="button"><i class="fas fa-rotate-right"></i> Ronde Baru</button>
          <button class="arc-btn" data-a="reset" type="button"><i class="fas fa-eraser"></i> Reset Skor</button>
        </div>
      </div>`;
    const $ = s => root.querySelector(s);
    const boardEl = $('[data-b]'), cells = Array.from(root.querySelectorAll('.tt-cell')), stEl = $('[data-st]');
    const S = { mode: 'solo', diff: 'mid', b: Array(9).fill(''), turn: 'X', starter: 'X', over: false, busy: false, score: { X: 0, O: 0, D: 0 }, token: 0 };

    const name = p => S.mode === 'solo' ? (p === 'X' ? 'Kamu' : 'Bot') : 'Pemain ' + p;
    function status(html) { if (stEl.innerHTML === html) return; stEl.innerHTML = html; stEl.classList.remove('pop'); void stEl.offsetWidth; stEl.classList.add('pop'); }
    function ui() {
      $('[data-n=X]').textContent = name('X'); $('[data-n=O]').textContent = name('O');
      ['X', 'O'].forEach(p => root.querySelector('[data-pl=' + p + ']').classList.toggle('on', !S.over && S.turn === p));
      cells.forEach((c, i) => {
        c.disabled = S.over ? false : (!!S.b[i] || S.busy);
        c.querySelectorAll('.ghost').forEach(g => g.remove());
        if (!S.b[i] && !S.over && !S.busy) c.insertAdjacentHTML('beforeend', (S.turn === 'X' ? SVG_X : SVG_O).replace(' mark', ' ghost'));
      });
      boardEl.classList.toggle('lock', S.busy);
      if (!S.over) {
        if (S.busy) status('Bot berpikir<span class="tt-dots"><i>.</i><i>.</i><i>.</i></span>');
        else status(S.mode === 'solo' ? 'Giliranmu — kamu <b style="color:#4f46e5">X</b>' : 'Giliran <b style="color:' + (S.turn === 'X' ? '#4f46e5' : '#e11d48') + '">' + name(S.turn) + '</b>');
      }
    }
    function score(p) { S.score[p]++; const el = $('[data-sc=' + p + ']'); el.textContent = S.score[p]; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }

    function newRound(resetStarter) {
      S.token++;
      if (resetStarter) S.starter = 'X'; else S.starter = S.starter === 'X' ? 'O' : 'X';
      const had = S.b.some(Boolean);
      const go = () => {
        S.b = Array(9).fill(''); S.turn = S.starter; S.over = false; S.busy = false;
        cells.forEach(c => { c.innerHTML = ''; c.classList.remove('win', 'clear'); });
        boardEl.classList.remove('done', 'shake');
        const ln = boardEl.querySelector('.tt-line'); if (ln) ln.remove();
        $('[data-a=next]').classList.remove('pulse');
        ui(); maybeBot();
      };
      if (had) { cells.forEach(c => c.classList.add('clear')); boardEl.classList.remove('done'); const ln = boardEl.querySelector('.tt-line'); if (ln) ln.style.opacity = '0'; setTimeout(go, 230); }
      else go();
    }
    function play(i) {
      if (S.over || S.b[i]) return;
      const p = S.turn; S.b[i] = p;
      const c = cells[i]; c.querySelectorAll('.ghost').forEach(g => g.remove());
      c.insertAdjacentHTML('beforeend', p === 'X' ? SVG_X : SVG_O);
      snd(p === 'X' ? 'x' : 'o'); vib(10);
      const r = tttWinner(S.b);
      if (r) return finish(r);
      S.turn = p === 'X' ? 'O' : 'X';
      ui(); maybeBot();
    }
    function maybeBot() {
      if (S.mode !== 'solo' || S.turn !== 'O' || S.over) return;
      S.busy = true; ui();
      const tk = S.token;
      setTimeout(() => {
        if (tk !== S.token || !root.isConnected) return;
        S.busy = false;
        play(botMove(S.b.slice(), S.diff));
      }, 420 + Math.random() * 380);
    }
    function finish(r) {
      S.over = true; S.busy = false;
      if (r.w === 'D') {
        score('D'); boardEl.classList.add('shake'); snd('draw'); vib([20, 40, 20]);
        status('Seri! 🤝 Tidak ada yang menang');
      } else {
        score(r.w);
        r.line.forEach(i => cells[i].classList.add('win'));
        boardEl.classList.add('done');
        drawLine(r.line);
        snd(S.mode === 'solo' && r.w === 'O' ? 'lose' : 'win'); vib([25, 50, 25]);
        status(S.mode === 'solo' ? (r.w === 'X' ? 'Kamu menang! 🎉' : 'Bot menang! 🤖 Coba lagi') : name(r.w) + ' menang! 🎉');
      }
      $('[data-a=next]').classList.add('pulse');
      ui();
    }
    function drawLine(line) {
      const br = { width: boardEl.offsetWidth, height: boardEl.offsetHeight };
      const c = i => [cells[i].offsetLeft + cells[i].offsetWidth / 2, cells[i].offsetTop + cells[i].offsetHeight / 2];
      let [x1, y1] = c(line[0]), [x2, y2] = c(line[2]);
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ext = cells[0].offsetWidth * .38;
      x1 -= dx / len * ext; y1 -= dy / len * ext; x2 += dx / len * ext; y2 += dy / len * ext;
      boardEl.insertAdjacentHTML('beforeend', '<svg class="tt-line" viewBox="0 0 ' + br.width + ' ' + br.height + '"><line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" pathLength="100"/></svg>');
    }

    cells.forEach((c, i) => c.addEventListener('click', () => {
      if (S.over) { newRound(false); return; }
      if (S.busy || (S.mode === 'solo' && S.turn !== 'X')) return;
      play(i);
    }));
    $('[data-a=next]').onclick = () => newRound(false);
    $('[data-a=reset]').onclick = () => {
      S.score = { X: 0, O: 0, D: 0 }; ['X', 'O', 'D'].forEach(p => $('[data-sc=' + p + ']').textContent = '0');
      toast('Skor direset'); newRound(true);
    };
    const resetAll = () => { S.score = { X: 0, O: 0, D: 0 }; ['X', 'O', 'D'].forEach(p => $('[data-sc=' + p + ']').textContent = '0'); newRound(true); };
    seg($('[data-s=mode]'), 'solo', v => { S.mode = v; $('[data-diffwrap]').classList.toggle('hide', v !== 'solo'); resetAll(); });
    seg($('[data-s=diff]'), 'mid', v => { S.diff = v; resetAll(); });
    newRound(true);
  }

  /* =====================================================================
     LUDO & ULAR TANGGA — 2-4 pemain, 1 HP gantian atau online lewat kode room
     (host sebagai wasit; tamu mengirim aksi, host menyiarkan state lewat PeerJS)
     ===================================================================== */
  const PG_CSS = `
.pg-board{position:relative;width:100%;aspect-ratio:1/1;border:var(--border-thick);border-radius:16px;overflow:hidden;background:#fff;box-shadow:var(--shadow-solid);touch-action:manipulation}
.lc{position:absolute;width:6.667%;height:6.667%;border:1px solid #11111866;box-sizing:border-box;display:grid;place-items:center;font-style:normal;font-size:clamp(8px,2.6vw,14px);color:#0007}
.lq{position:absolute;width:40%;height:40%;display:grid;place-items:center;border:1px solid #111;box-sizing:border-box}
.lq b{width:66.7%;height:66.7%;background:#fff;border-radius:18%;border:2px solid #111;box-sizing:border-box}
.lm{position:absolute;left:40%;top:40%;width:20%;height:20%;border:1px solid #111;box-sizing:border-box}
.tk,.pw{position:absolute;width:5.4%;aspect-ratio:1;border-radius:50%;border:2px solid #111;box-sizing:border-box;transform:translate(-50%,-50%);transition:left .17s linear,top .17s linear;z-index:3;box-shadow:inset -2px -3px 0 #0003,0 2px 3px #0005;padding:0}
.tk.can{cursor:pointer;animation:pgHop .6s ease-in-out infinite;z-index:5}
@keyframes pgHop{0%,100%{transform:translate(-50%,-50%) scale(1)}50%{transform:translate(-50%,-70%) scale(1.2)}}
.pw.slide{transition:left .7s ease-in-out,top .7s ease-in-out}
.sn{display:grid;grid-template-columns:repeat(10,1fr)}
.sn i{font-style:normal;font-size:clamp(7px,2.4vw,12px);font-weight:800;padding:2px 3px;color:#0008}
.sn svg{position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none}
.pg-pls{display:flex;gap:6px;margin:12px 0}
.pg-pl{flex:1;display:flex;align-items:center;gap:6px;padding:6px 8px;border:var(--border-thin);border-radius:var(--radius-md);background:#fff;color:#111;font-weight:800;font-size:.76rem;transition:transform .3s cubic-bezier(.34,1.56,.64,1),background .3s,box-shadow .3s;min-width:0}
.pg-pl i{width:16px;height:16px;border-radius:50%;background:var(--c);border:2px solid #111;flex:none}
.pg-pl span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pg-pl.on{background:var(--yellow);transform:translateY(-3px);box-shadow:var(--shadow-solid-sm)}
.pg-pl.gone{opacity:.45}
.pg-ctl{display:flex;align-items:center;gap:12px}
.pg-dice{width:64px;height:64px;flex:none;border:var(--border-thick);border-radius:14px;background:#fff;display:grid;grid-template:repeat(3,1fr)/repeat(3,1fr);padding:8px;box-shadow:var(--shadow-solid-sm);cursor:pointer}
.pg-dice span{border-radius:50%;margin:auto;width:10px;height:10px}
.pg-dice span.p{background:#111}
.pg-dice.roll{animation:pgRoll .5s ease-in-out}
.pg-dice.two{width:auto;min-width:64px;display:flex;align-items:center;gap:5px;padding:6px 8px}
.pg-dice .dd{display:grid;grid:repeat(3,1fr)/repeat(3,1fr);width:32px;height:32px;border:2px solid #111;border-radius:8px;padding:3px;background:#fff;flex:none}
.pg-dice .dd span{width:6px;height:6px}
.pg-dice .dt{font-family:var(--font-head);font-weight:800;font-size:1rem;color:#111;margin-left:2px}
@keyframes pgRoll{0%{transform:rotate(0) scale(1)}30%{transform:rotate(140deg) scale(1.15)}60%{transform:rotate(250deg) scale(.95)}100%{transform:rotate(360deg) scale(1)}}
.pg-st{flex:1;font-weight:800;font-size:.88rem;line-height:1.25;color:#111}
html.dark .pg-st{color:#f1f5f9}
.pg-st small{display:block;font-weight:600;opacity:.7;font-size:.74rem}
.pg-wl{display:flex;flex-direction:column;gap:6px;margin:12px 0}
.pg-wl div{display:flex;align-items:center;gap:8px;padding:8px 10px;border:var(--border-thin);border-radius:var(--radius-md);font-weight:800;font-size:.85rem;background:#fff;color:#111;animation:arcIn .4s both}
.pg-wl div.e{opacity:.45;font-weight:600;animation:none}

/* ===== Ular Tangga mode landscape (3D): papan di tengah, panel pemain + dadu di empat sudut ===== */
.sn-corners{display:none}
.rx-land.rx-eff-land:has(.pg-board.sn){background:radial-gradient(120% 100% at 50% 35%,#21466f 0%,#0e1d33 55%,#060b16 100%)!important;color:#fff}
.rx-land.rx-eff-land .rx-land-body .arc.pg:has(.pg-board.sn){max-width:none!important;width:100%;margin:0;background:transparent}
.rx-land.rx-eff-land .arc-stack:has(.sn-corners){position:relative;display:grid!important;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);grid-template-rows:1fr 1fr;gap:0 8px;align-items:stretch;height:calc(var(--lh,100dvh) - 14px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px))}
.rx-land.rx-eff-land .arc-stack:has(.sn-corners)>*+*{margin-top:0}
.rx-land.rx-eff-land .arc-stack:has(.sn-corners)>.arc-row{position:absolute;left:0;top:0;z-index:30;width:auto;margin:0;display:block}
.rx-land.rx-eff-land .arc-stack:has(.sn-corners) .ch-net{display:none}
.rx-land.rx-eff-land .arc-stack:has(.sn-corners)>.arc-row .arc-btn{width:34px;height:34px;padding:0;font-size:0;gap:0;border-radius:50%;background:#f5c542;color:#222}
.rx-land.rx-eff-land .arc-stack:has(.sn-corners)>.arc-row .arc-btn i{font-size:.95rem}
.rx-land.rx-eff-land .arc-stack:has(.sn-corners)>[data-host]{grid-column:2;grid-row:1/3;display:flex;align-items:center;justify-content:center;min-height:0;height:100%;width:calc(var(--lh,100dvh) - 22px)}
.rx-land.rx-eff-land .arc-stack:has(.sn-corners)>.pg-pls,.rx-land.rx-eff-land .arc-stack:has(.sn-corners)>.pg-ctl{display:none!important}
.rx-land.rx-eff-land .arc-stack:has(.sn-corners) .d3p{width:100%;padding:0;perspective:1100px;perspective-origin:50% 0}
.rx-land.rx-eff-land .arc-stack:has(.sn-corners) .d3p>*{rotate:1 0 0 20deg!important;scale:.93!important;transform-origin:50% 58%!important;transform-style:preserve-3d;border:4px solid #f5c542;box-shadow:0 2px 0 #9a6a22,0 4px 0 #8a5a1c,0 6px 0 #7a4c16,0 8px 0 #6a4012,0 10px 0 #5a340e,0 28px 36px rgba(0,0,0,.6)}
.rx-land.rx-eff-land .rx-land-body .arc-stack .pg-board.sn{width:100%;margin:0}
.rx-land.rx-eff-land .sn-corners{display:contents}
.sn-stat{position:absolute;left:50%;top:0;transform:translateX(-50%);z-index:20;max-width:46%;padding:3px 14px;border-radius:999px;background:rgba(0,0,0,.55);color:#fff;font-weight:800;font-size:.74rem;line-height:1.25;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
.sn-stat small{display:inline;margin-left:6px;font-weight:600;opacity:.85;font-size:.68rem}
.sn-pn,.sn-pn *{box-sizing:border-box}
.sn-pn{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:16px;background:rgba(8,16,34,.74);border:2px solid rgba(255,255,255,.16);color:#fff;transition:border-color .25s,box-shadow .25s,transform .25s;z-index:5}
.sn-pn.s-tl{grid-column:1;grid-row:1;justify-self:end;align-self:start;margin-left:40px}
.sn-pn.s-bl{grid-column:1;grid-row:2;justify-self:end;align-self:end}
.sn-pn.s-tr{grid-column:3;grid-row:1;justify-self:start;align-self:start}
.sn-pn.s-br{grid-column:3;grid-row:2;justify-self:start;align-self:end}
.sn-pn.s-tr,.sn-pn.s-br{flex-direction:row-reverse}
.sn-pn.flip{transform:rotate(180deg)}
.sn-pn .sn-in{display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0}
.sn-pn .pin{flex:none;margin:4px 0 2px;width:20px;height:20px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:var(--c);border:2px solid #fff;box-shadow:0 2px 4px rgba(0,0,0,.4)}
.sn-pn .nm{font-size:.7rem;font-weight:800;max-width:70px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sn-pn.gone{opacity:.45}
.sn-pn.on{border-color:#f5c542;box-shadow:0 0 0 2px rgba(245,197,66,.35),0 0 18px rgba(245,197,66,.55)}
.sn-dice{box-sizing:border-box;width:clamp(40px,calc(var(--lh,100dvh) * .15),60px);height:clamp(40px,calc(var(--lh,100dvh) * .15),60px);flex:none;border-radius:12px;background:#fbeeee;border:2px solid rgba(255,255,255,.7);display:grid;grid:repeat(3,1fr)/repeat(3,1fr);padding:14%;box-shadow:inset 0 -3px 0 rgba(0,0,0,.12),0 3px 8px rgba(0,0,0,.35);opacity:.55}
.sn-dice span{margin:auto;width:78%;height:78%;border-radius:50%}
.sn-dice span.p{background:#1b1b1b}
.sn-pn.on .sn-dice,.sn-pn.last .sn-dice{opacity:1}
.sn-pn.ready .sn-dice{cursor:pointer;animation:snReady 1s ease-in-out infinite}
.sn-dice.roll{animation:pgRoll .5s ease-in-out!important}
/* ===== Ludo: langkah pion halus (geser + lompat kecil) & kocok dadu ===== */
html.nr-ready .pg-board.lu .tk.nr{transition:left .23s linear,top .23s linear}
html.nr-ready .pg-board.lu .tk.nr.stp{animation:luStep .23s ease-in-out!important}
html.nr-ready .pg-board.lu .tk.nr.lau{transition:left .5s cubic-bezier(.3,.7,.3,1),top .5s cubic-bezier(.3,.7,.3,1);animation:luLaunch .5s ease-out!important}
.pg-board.lu .tk:not(.nr).stp{animation:luStep .23s ease-in-out}
@keyframes luStep{0%,100%{translate:0 0;scale:1 1}18%{scale:1.05 .93}50%{translate:0 -24%;scale:.97 1.06}82%{scale:1.05 .93}}
@keyframes luLaunch{0%{translate:0 0;scale:1 1}20%{scale:1.08 .9}55%{translate:0 -70%;scale:.95 1.1}100%{translate:0 0;scale:1 1}}
.sn-pn.lu-pn .sn-dice{position:relative;transition:opacity .25s}
.sn-pn.lu-pn .sn-dice.roll{z-index:9;will-change:translate,rotate,scale;animation:luDiceRot .95s cubic-bezier(.22,.7,.28,1),luDiceHop .95s ease-in-out!important}
.sn-pn.lu-pn.ready .sn-dice:active{transform:scale(.9)}
@keyframes luDiceRot{from{rotate:0deg}to{rotate:720deg}}
@keyframes luDiceHop{0%{translate:0 0;scale:1}38%{translate:0 -16px;scale:1.28}72%{translate:0 -4px;scale:1.12}100%{translate:0 0;scale:1}}
/* ===== Ular Tangga: pion plastik berbentuk kerucut (merah, biru, hijau, kuning) ===== */
.pg-board.sn .pw{width:5.9%;aspect-ratio:1/1.62;height:auto;border:0;border-radius:0;background:none!important;background-image:none!important;box-shadow:none;transform:translate(-50%,-80%);transition:left .23s linear,top .23s linear,width .35s ease,filter .35s ease;filter:saturate(1.25) brightness(1.05) drop-shadow(0 1.5px 1.2px rgba(0,0,0,.5))}
.pg-board.sn .pw::before{content:"";position:absolute;inset:0;background:radial-gradient(ellipse 26% 14% at 40% 16%,rgba(255,255,255,.8),rgba(255,255,255,0)),linear-gradient(to top,rgba(0,0,0,.32) 0 8%,rgba(0,0,0,0) 8%),linear-gradient(90deg,rgba(0,0,0,.4) 0%,rgba(0,0,0,0) 30%,rgba(255,255,255,.28) 44%,rgba(0,0,0,0) 62%,rgba(0,0,0,.42) 100%),var(--c,#999);clip-path:polygon(38% 5%,50% 0,62% 5%,67% 15%,68% 30%,71% 48%,78% 66%,90% 82%,98% 92%,100% 100%,0 100%,2% 92%,10% 82%,22% 66%,29% 48%,32% 30%,33% 15%)}
.pg-board.sn .pw.slide{transition:left .7s ease-in-out,top .7s ease-in-out}
.pg-board.sn .pw.wait{width:4.2%;filter:saturate(.45) brightness(.5) drop-shadow(0 1px 1px rgba(0,0,0,.5))}
.pg-board.sn .pw.stp{animation:luStep .23s ease-in-out}
@keyframes snReady{0%,100%{box-shadow:0 0 0 0 rgba(245,197,66,.8),0 3px 8px rgba(0,0,0,.35)}50%{box-shadow:0 0 0 9px rgba(245,197,66,0),0 3px 8px rgba(0,0,0,.35)}}
/* ===== Ludo mode landscape: papan pas satu layar, panel pemain + dadu di sudut ===== */
.rx-land.rx-eff-land:has(.pg-board.lu){background:radial-gradient(120% 100% at 50% 35%,#24408f 0%,#13224f 55%,#080e24 100%)!important;color:#fff}
.rx-land.rx-eff-land .rx-land-body .arc.pg:has(.pg-board.lu){max-width:none!important;width:100%;margin:0;background:transparent}
.rx-land.rx-eff-land .rx-land-body .arc-stack .pg-board.lu{width:100%;margin:0}
.rx-land.rx-eff-land .arc-stack:has(.pg-board.lu) .d3p>*{rotate:1 0 0 14deg!important;scale:.97!important;transform-origin:50% 55%!important;border:3px solid #f1d27a;box-shadow:0 14px 28px rgba(0,0,0,.55)}
.rx-land.rx-eff-land .arc-stack:has(.pg-board.lu) .tk{rotate:1 0 0 -14deg!important}
.lu-av{flex:none;box-sizing:border-box;width:clamp(30px,calc(var(--lh,100dvh) * .11),46px);height:clamp(30px,calc(var(--lh,100dvh) * .11),46px);border-radius:50%;border:3px solid var(--c);background:#fff center/cover no-repeat;color:var(--c);display:grid;place-items:center;font-weight:900;font-size:1rem;box-shadow:0 2px 6px rgba(0,0,0,.45)}
.sn-pn.lu-pn .nm{max-width:84px}
`;
  const ensurePg = () => { ensureCss(); if (document.getElementById('pg-css')) return; const s = document.createElement('style'); s.id = 'pg-css'; s.textContent = PG_CSS; document.head.appendChild(s); };

  const PAWN = ['#dc2626', '#16a34a', '#facc15', '#2563eb']; // warna pion plastik Ular Tangga: merah, hijau, kuning, biru
  const PCOL = ['#ef4444', '#22c55e', '#eab308', '#3b82f6'], PNAME = ['Merah', 'Hijau', 'Kuning', 'Biru'], LNAME = ['Naruto', 'Kakashi', 'Minato', 'Sasuke'], LSKILL = ['Rasengan', 'Raikiri', 'Hiraishin', 'Amaterasu'];
  /* Foto profil (thumbnail 96px) dipakai sebagai pion 3D di Monopoli GO */
  let PAV = '';
  function thumbOf(src) {
    return new Promise(res => {
      if (!src) return res('');
      if (/^data:image\/(jpeg|png|webp);base64,/.test(src) && src.length < 12000) return res(src);
      const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 96; const m = Math.min(im.width, im.height); c.getContext('2d').drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, 96, 96); res(c.toDataURL('image/jpeg', .72)); } catch (e) { res(''); } };
      im.onerror = () => res(''); im.src = src;
    });
  }
  function refreshPav() { try { const m = window.RT && RT.auth && RT.auth.me && RT.auth.me(); thumbOf(m && m.avatar || '').then(v => { PAV = v || ''; }); } catch (e) { } }
  const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  const seatsFor = n => n === 2 ? [0, 2] : n === 3 ? [0, 1, 2] : [0, 1, 2, 3];
  const rnd = n => Math.random() * n | 0;

  /* ---------- Mesin Ludo ---------- */
  const LSTART = [0, 13, 26, 39], SAFE = [0, 8, 13, 21, 26, 34, 39, 47];
  const LPATH = [[6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],[8,14],[8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],[14,6],[13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[6,0]];
  const LHOME = [[[7,1],[7,2],[7,3],[7,4],[7,5]], [[1,7],[2,7],[3,7],[4,7],[5,7]], [[7,13],[7,12],[7,11],[7,10],[7,9]], [[13,7],[12,7],[11,7],[10,7],[9,7]]];
  const LQ = [[0,0],[0,9],[9,9],[9,0]], LDX = [-1,0,1,0], LDY = [0,-1,0,1];
  const LUDO = {
    init(n) { const seats = seatsFor(n); return { seats, turn: 0, pos: seats.map(() => [0,0,0,0]), dice: 1, ph: 'roll', six: 0, rid: 0, win: -1, gone: {}, msg: '' }; },
    legal(S) { const o = [], d = S.dice; S.pos[S.turn].forEach((v, i) => { if ((v === 0 && d === 6) || (v > 0 && v + d <= 57)) o.push(i); }); return o; },
    key(ci, p) { return p >= 1 && p <= 51 ? (LSTART[ci] + p - 1) % 52 : -1; },
    next(S) { S.turn = (S.turn + 1) % S.seats.length; S.ph = 'roll'; S.six = 0; },
    act(S, a) {
      if (S.ph === 'roll' && a.k === 'roll') {
        S.rid++; S.dice = 1 + rnd(6); S.msg = '';
        S.six = S.dice === 6 ? S.six + 1 : 0;
        if (S.six === 3) { S.msg = 'Tiga angka 6 berturut-turut, giliran hangus'; LUDO.next(S); return; }
        S.ph = LUDO.legal(S).length ? 'move' : 'pass';
      } else if (S.ph === 'move' && a.k === 'mv' && LUDO.legal(S).includes(a.i)) {
        const ci = S.seats[S.turn], p = S.pos[S.turn]; let bonus = S.dice === 6;
        p[a.i] = p[a.i] === 0 ? 1 : p[a.i] + S.dice;
        const k = LUDO.key(ci, p[a.i]);
        if (k >= 0 && !SAFE.includes(k)) S.seats.forEach((cj, j) => { if (j !== S.turn) S.pos[j].forEach((q, t) => { if (LUDO.key(cj, q) === k) { S.pos[j][t] = 0; bonus = true; S.msg = LNAME[ci] + ' memakai ' + LSKILL[ci] + '! ' + LNAME[cj] + ' termakan!'; } }); });
        if (p[a.i] === 57) bonus = true;
        if (p.every(v => v === 57)) { S.win = S.turn; S.ph = 'over'; return; }
        if (bonus) S.ph = 'roll'; else LUDO.next(S);
      } else if (S.ph === 'pass' && a.k === 'next') LUDO.next(S);
    },
    post(S) {
      if (S.ph === 'pass') return { ms: 1000, a: { k: 'next' } };
      const bot = S.gone[S.turn];
      if (S.ph === 'move') { const lg = LUDO.legal(S), pp = S.pos[S.turn]; if (bot) return { ms: 800, a: { k: 'mv', i: lg[rnd(lg.length)] } }; if (lg.length === 1 || lg.every(i => pp[i] === pp[lg[0]])) return { ms: 700, a: { k: 'mv', i: lg[0] } }; }
      if (S.ph === 'roll' && bot) return { ms: 900, a: { k: 'roll' } };
      return null;
    }
  };

  /* ---------- Mesin Ular Tangga ---------- */
  const SL = { 4:14, 9:31, 20:38, 28:84, 40:59, 51:67, 63:81, 71:91, 17:7, 54:34, 62:19, 64:60, 87:24, 93:73, 95:75, 98:79 };
  // Peta acak: tangga naik 10-45 kotak, ular turun 10-50 kotak, semua ujung berbeda
  function genSL() {
    const used = new Set([1, 100]), map = {}, R = (a, b) => a + rnd(b - a + 1);
    const pick = (lo, hi) => { for (let k = 0; k < 80; k++) { const v = R(lo, hi); if (!used.has(v)) return v; } return 0; };
    const nL = R(6, 8), nS = R(7, 9);
    for (let i = 0; i < nL; i++) { const a = pick(2, 80); if (!a) continue; const lo = a + 10, hi = Math.min(99, a + 45); if (lo > hi) continue; used.add(a); const b = pick(lo, hi); if (!b) { used.delete(a); continue; } used.add(b); map[a] = b; }
    for (let i = 0; i < nS; i++) { const hd = pick(20, 99); if (!hd) continue; used.add(hd); const t = pick(Math.max(2, hd - 50), hd - 10); if (!t) { used.delete(hd); continue; } used.add(t); map[hd] = t; }
    return map;
  }
  const SNAKE = {
    init(n) { const seats = seatsFor(n); return { seats, turn: 0, pos: seats.map(() => 0), dice: 1, ph: 'roll', rid: 0, win: -1, gone: {}, msg: '', mv: null, map: genSL() }; },
    act(S, a) {
      if (S.ph !== 'roll' || a.k !== 'roll') return;
      S.rid++; S.dice = 1 + rnd(6);
      const from = S.pos[S.turn]; let to = from + S.dice; S.msg = '';
      if (from === 0) { to = S.dice === 1 ? 1 : 0; }
      else if (to > 100) { to = from; S.msg = 'Butuh angka pas untuk sampai 100'; }
      const jump = (S.map || SL)[to] || 0; if (jump) S.msg = jump > to ? 'Naik tangga! 🪜' : 'Digigit ular! 🐍';
      S.mv = { pl: S.turn, from, to, jump, rid: S.rid }; S.pos[S.turn] = jump || to;
      if (S.pos[S.turn] === 100) { S.win = S.turn; S.ph = 'over'; return; }
      if (S.dice === 6 && to !== from) S.msg = (S.msg ? S.msg + ' · ' : '') + 'Angka 6, lempar lagi!'; else S.turn = (S.turn + 1) % S.seats.length;
    },
    post(S) { return S.ph === 'roll' && S.gone[S.turn] ? { ms: 900, a: { k: 'roll' } } : null; }
  };

  /* ---------- Pion Ninja 3D (Naruto, Kakashi, Minato, Sasuke) ----------
     Model 3D dibangun dari bola/ellipsoid, dirender dengan ray-tracing toon (cel-shading + outline)
     ke sprite-sheet 8 sudut putar. Tanpa library & tanpa file gambar. Efek skill digambar di canvas. */
  const NR = (() => {
    // urutan mengikuti warna kursi: 0 Merah, 1 Hijau, 2 Kuning, 3 Biru
    const CH = [
      { name: 'Naruto', skill: 'RASENGAN!', jp: '螺旋丸', col: '#7dd3fc' },
      { name: 'Kakashi', skill: 'RAIKIRI!', jp: '雷切', col: '#e0f2fe' },
      { name: 'Minato', skill: 'HIRAISHIN!', jp: '飛雷神', col: '#fde047' },
      { name: 'Sasuke', skill: 'AMATERASU!', jp: '天照', col: '#f87171' }
    ];
    const hx = s => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
    const SK = '#f7c9a0', WH = '#ffffff', DK = '#1b1426', OL = 0.034;

    /* ----- model: kumpulan ellipsoid [x,y,z, rx,ry,rz, warna, rotasiZ, outline] ----- */
    function model(ci) {
      const P = [];
      const E = (x, y, z, rx, ry, rz, c, rot, ol) => P.push({ x, y, z, rx, ry, rz, c: hx(c), rot: rot || 0, cs: Math.cos(rot || 0), sn: Math.sin(rot || 0), ol: ol === undefined ? 1 : ol });
      const M = (x, y, z, rx, ry, rz, c, rot, ol) => { E(x, y, z, rx, ry, rz, c, rot, ol); E(-x, y, z, rx, ry, rz, c, -(rot || 0), ol); };
      const SPK = (x, y, z, len, w, lean, c) => M(x, y, z, w, len, w, c, -lean);
      const C = [
        { shirt: '#f97316', sleeve: '#f97316', pants: '#f97316', shoe: '#1e3a8a' },
        { shirt: '#5f7f3d', sleeve: '#2c3550', pants: '#2c3550', shoe: '#232b42' },
        { shirt: '#f8fafc', sleeve: '#f8fafc', pants: '#27324f', shoe: '#27324f' },
        { shirt: '#3b5bb5', sleeve: '#3b5bb5', pants: '#eef1f6', shoe: '#1f2a44' }
      ][ci];
      // badan
      M(.2, .09, .1, .17, .1, .26, C.shoe);
      M(.2, .42, 0, .16, .32, .17, C.pants);
      E(0, .97, 0, .37, .42, .26, C.shirt);
      M(.47, .95, 0, .12, .34, .13, C.sleeve, .22);
      M(.54, .62, .04, .1, .1, .1, SK);
      E(0, 1.55, 0, .52, .5, .48, SK);
      const eyes = (iris, both) => {
        const one = (s) => { E(s * .19, 1.52, .43, .1, .125, .06, WH, 0, 0); E(s * .19, 1.5, .47, .062, .088, .05, iris, 0, 0); E(s * .19, 1.5, .5, .032, .05, .03, DK, 0, 0); E(s * .165, 1.54, .515, .016, .02, .014, WH, 0, 0); };
        one(1); if (both) one(-1);
      };
      const band = (c, tilt) => { E(0, 1.68, 0, .548, .1, .5, c, tilt || 0, 1); E(0, 1.68, .46, .2, .085, .05, '#d3dbe4', tilt || 0, 0); E(0, 1.68, .505, .06, .045, .018, '#566070', 0, 0); };
      const mouth = () => E(0, 1.31, .42, .085, .028, .05, '#8a2f2f', 0, 0);

      if (ci === 0) { // NARUTO
        const H = '#ffd23f';
        E(0, .97, .255, .025, .34, .02, '#1e3a8a', 0, 0);
        M(.45, 1.2, 0, .14, .1, .14, '#1d4ed8', .22, 0);
        E(0, 1.7, -.06, .55, .46, .5, H);
        SPK(0, 2.12, .08, .3, .12, 0, H); E(0, 2.12, .08, .12, .3, .12, H);
        SPK(.27, 2.04, .05, .3, .12, .5, H); SPK(.45, 1.9, 0, .3, .12, 1.0, H); SPK(.5, 1.7, -.08, .26, .11, 1.35, H);
        SPK(.14, 1.98, .3, .24, .1, .25, H); E(-.14, 1.98, .3, .1, .24, .1, H, .25);
        M(.16, 1.9, -.44, .14, .22, .14, H);
        band('#1d3f9a'); eyes('#2f9bff', 1); mouth();
        for (const s of [1, -1]) for (let k = -1; k <= 1; k++) E(s * .36, 1.4 + k * .055, .31, .11, .012, .04, '#5a3a22', s * k * .28, 0);
      } else if (ci === 1) { // KAKASHI
        const H = '#d7dce3';
        M(.15, .85, .24, .1, .08, .04, '#46612f', 0, 0);
        E(0, .97, .255, .025, .34, .02, '#46612f', 0, 0);
        E(0, 1.7, -.06, .55, .46, .5, H);
        SPK(0, 2.1, .06, .3, .12, .5, H); SPK(.25, 2.05, .02, .3, .12, .9, H); SPK(-.25, 2.05, .02, .28, .12, .25, H);
        SPK(.45, 1.9, -.02, .3, .12, 1.15, H); E(-.46, 1.88, -.02, .12, .3, .12, H, -.9);
        E(0, 1.92, -.45, .22, .22, .16, H);
        band('#1f2a4a', .16);
        E(-.21, 1.52, .43, .175, .2, .07, '#1f2a4a', 0, 1);
        E(.19, 1.52, .43, .1, .125, .06, WH, 0, 0); E(.19, 1.5, .47, .062, .088, .05, '#202533', 0, 0); E(.19, 1.5, .5, .032, .05, .03, DK, 0, 0); E(.19, 1.595, .47, .12, .055, .07, SK, 0, 0);
        E(0, 1.28, .07, .535, .2, .47, '#252f4a');
      } else if (ci === 2) { // MINATO
        const H = '#ffe45c';
        E(0, .88, 0, .5, .58, .34, '#f8fafc');
        E(0, .5, 0, .4, .075, .27, '#ef4444', 0, 0);
        M(.14, .46, .27, .08, .05, .03, '#ef4444', .3, 0);
        E(0, 1.7, -.06, .55, .46, .5, H);
        SPK(0, 2.1, .06, .27, .12, 0, H); SPK(.27, 2.02, .03, .27, .12, .5, H); SPK(.45, 1.88, 0, .27, .12, .95, H);
        SPK(.5, 1.7, -.06, .24, .11, 1.3, H);
        E(.4, 1.4, .27, .075, .3, .075, H, -.06); E(-.4, 1.4, .27, .075, .3, .075, H, .06);
        E(.12, 1.85, .38, .1, .22, .08, H, -.3); E(-.12, 1.85, .38, .1, .22, .08, H, .3);
        band('#1d3f9a'); eyes('#3aa8ff', 1); mouth();
      } else { // SASUKE
        const H = '#1d2438';
        E(0, .7, 0, .4, .07, .28, '#7c5ab8', 0, 0);
        M(.28, 1.2, -.12, .11, .2, .14, '#2d4590', 0, 0);
        E(0, 1.7, -.06, .55, .46, .5, H);
        SPK(0, 2.08, -.06, .3, .13, -.1, H); SPK(.22, 2.02, -.12, .3, .13, .35, H); SPK(-.22, 2.02, -.12, .3, .13, -.4, H);
        SPK(.44, 1.86, -.1, .26, .12, .9, H);
        E(.3, 1.82, .3, .1, .26, .1, H, -.12); E(-.3, 1.82, .3, .1, .26, .1, H, .12);
        E(.08, 1.86, .4, .09, .2, .08, H, -.2); E(-.08, 1.86, .4, .09, .2, .08, H, .2);
        band('#2b4a9a');
        for (const s of [1, -1]) {
          E(s * .19, 1.52, .43, .1, .125, .06, WH, 0, 0); E(s * .19, 1.5, .47, .062, .088, .05, '#e11d2e', 0, 0); E(s * .19, 1.5, .5, .028, .04, .03, DK, 0, 0);
          E(s * .19 + .035, 1.5 + .03, .505, .014, .018, .014, DK, 0, 0); E(s * .19 - .035, 1.5 + .03, .505, .014, .018, .014, DK, 0, 0); E(s * .19, 1.5 - .045, .505, .014, .018, .014, DK, 0, 0);
          E(s * .165, 1.55, .525, .014, .018, .012, WH, 0, 0);
        }
        mouth();
      }
      return P;
    }

    /* ----- renderer toon (ray-ellipsoid analitik) ----- */
    const SW = 112, SH = 148, NF = 8, CAMT = .22, YC = 1.2, VH = 2.5, SCL = 1.9 / SW;
    const LV = (() => { const v = [-.45, .75, .55], l = Math.hypot(v[0], v[1], v[2]); return v.map(x => x / l); })();
    function renderFrame(P, yaw, out) {
      const cA = Math.cos(-yaw), sA = Math.sin(-yaw), cy = Math.cos(yaw), sy = Math.sin(yaw), cT = Math.cos(CAMT), sT = Math.sin(CAMT);
      const n = P.length, pu = new Float32Array(n), pv = new Float32Array(n), pr = new Float32Array(n);
      for (let k = 0; k < n; k++) { const p = P[k], wx = p.x * cy + p.z * sy, wz = -p.x * sy + p.z * cy; pu[k] = wx; pv[k] = (p.y - YC) * cT - wz * sT; const R = Math.max(p.rx, p.ry, p.rz) + OL; pr[k] = R * R; }
      const dy = -sT, dzw = -cT, dxm = dzw * sA, dzm = dzw * cA;
      for (let py = 0; py < SH; py++) for (let px = 0; px < SW; px++) {
        const u = (px + .5 - SW / 2) * SCL, v = VH / 2 - (py + .5) * VH / SH;
        const ox = u, oy = YC + v * cT + 8 * sT, oz = -v * sT + 8 * cT;
        const mx = ox * cA + oz * sA, mz = -ox * sA + oz * cA;
        let tB = 1e9, kB = -1, tO = 1e9;
        for (let k = 0; k < n; k++) {
          const du = u - pu[k], dv = v - pv[k]; if (du * du + dv * dv > pr[k]) continue;
          const p = P[k], c = p.cs, s = p.sn, rx = mx - p.x, ry = oy - p.y, rz = mz - p.z;
          const lox = rx * c + ry * s, loy = -rx * s + ry * c, ldx = dxm * c + dy * s, ldy = -dxm * s + dy * c;
          let ix = 1 / p.rx, iy = 1 / p.ry, iz = 1 / p.rz;
          let a = (ldx * ix) * (ldx * ix) + (ldy * iy) * (ldy * iy) + (dzm * iz) * (dzm * iz);
          let b = (lox * ix) * (ldx * ix) + (loy * iy) * (ldy * iy) + (rz * iz) * (dzm * iz);
          let cc = (lox * ix) * (lox * ix) + (loy * iy) * (loy * iy) + (rz * iz) * (rz * iz) - 1;
          let disc = b * b - a * cc;
          if (disc >= 0) { const t = (-b - Math.sqrt(disc)) / a; if (t < tB) { tB = t; kB = k; } continue; }
          if (p.ol) {
            ix = 1 / (p.rx + OL); iy = 1 / (p.ry + OL); iz = 1 / (p.rz + OL);
            a = (ldx * ix) * (ldx * ix) + (ldy * iy) * (ldy * iy) + (dzm * iz) * (dzm * iz);
            b = (lox * ix) * (ldx * ix) + (loy * iy) * (ldy * iy) + (rz * iz) * (dzm * iz);
            cc = (lox * ix) * (lox * ix) + (loy * iy) * (loy * iy) + (rz * iz) * (rz * iz) - 1;
            disc = b * b - a * cc;
            if (disc >= 0) { const t = (-b - Math.sqrt(disc)) / a; if (t < tO) tO = t; }
          }
        }
        const o = (py * SW + px) * 4;
        if (kB < 0 && tO > 1e8) { out[o + 3] = 0; continue; }
        if (tO < tB) { out[o] = 24; out[o + 1] = 16; out[o + 2] = 32; out[o + 3] = 255; continue; }
        const p = P[kB], lox = mx - p.x + tB * dxm, loyr = oy - p.y + tB * dy, lzr = mz - p.z + tB * dzm;
        const lx = lox * p.cs + loyr * p.sn, ly = -lox * p.sn + loyr * p.cs, lz = lzr;
        let nlx = lx / (p.rx * p.rx), nly = ly / (p.ry * p.ry), nlz = lz / (p.rz * p.rz);
        let nx = nlx * p.cs - nly * p.sn, ny = nlx * p.sn + nly * p.cs, nz = nlz; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
        const wx = nx * cy + nz * sy, wz = -nx * sy + nz * cy, wy = ny;
        const ndl = wx * LV[0] + wy * LV[1] + wz * LV[2], ndv = wy * sT + wz * cT;
        const sh = ndl > .5 ? 1.07 : ndl > .05 ? .88 : .66, rim = ndv < .3 ? 26 : 0, cool = sh < .7 ? 1 : 0;
        out[o] = Math.min(255, p.c[0] * sh * (cool ? .92 : 1) + rim);
        out[o + 1] = Math.min(255, p.c[1] * sh + rim);
        out[o + 2] = Math.min(255, p.c[2] * sh * (cool ? 1.06 : 1) + rim);
        out[o + 3] = 255;
      }
    }
    function renderSheet(ci, cb) {
      const P = model(ci), cv = document.createElement('canvas'); cv.width = SW * NF; cv.height = SH;
      const c2 = cv.getContext('2d'); let f = 0;
      const step = () => {
        const id = c2.createImageData(SW, SH); renderFrame(P, .3 + f * Math.PI * 2 / NF, id.data); c2.putImageData(id, f * SW, 0);
        if (++f < NF) setTimeout(step, 0); else cb(cv);
      };
      step();
    }
    let loading = false;
    function load() {
      if (loading) return; loading = true;
      const st = document.createElement('style'); st.id = 'nr-sprites'; document.head.appendChild(st);
      let css = '', ci = 0;
      const next = () => {
        renderSheet(ci, cv => {
          css += 'html.nr-ready .tk.nr.s' + ci + ' .sp{background-image:url(' + cv.toDataURL('image/png') + ')!important}\n';
          if (++ci < 4) setTimeout(next, 0); else { st.textContent = css; document.documentElement.classList.add('nr-ready'); }
        });
      };
      setTimeout(next, 30);
    }

    /* ----- CSS pion ----- */
    const CSS = `
.tk.nr{background:var(--c)}
.tk.nr .sp{display:none}
html.nr-ready .tk.nr{width:9.8%;background:none!important;border:0!important;border-radius:0!important;box-shadow:none!important;aspect-ratio:112/148;transform:translate(-50%,-93%);transition:left .17s linear,top .17s linear;overflow:visible;pointer-events:auto}
html.nr-ready .tk.nr::before{content:"";position:absolute;left:4%;right:4%;bottom:-3%;height:15%;border-radius:50%;background:var(--c);border:2px solid #111;box-shadow:0 3px 0 rgba(0,0,0,.35);z-index:-1}
html.nr-ready .tk.nr .sp{display:block;position:absolute;inset:0;pointer-events:none;background-repeat:no-repeat!important;background-size:800% 100%!important;background-position:0 0;transform-origin:50% 100%;filter:drop-shadow(0 1px 0 rgba(0,0,0,.25))}
html.nr-ready .tk.nr.can{animation:nrHop .75s ease-in-out infinite}
html.nr-ready .tk.nr.can .sp{animation:nrSpin 1.1s steps(8) infinite;filter:drop-shadow(0 0 5px #fff) drop-shadow(0 0 9px var(--c))}
html.nr-ready .tk.nr.fly{transition:left .65s cubic-bezier(.2,.85,.3,1),top .65s cubic-bezier(.2,.85,.3,1)}
html.nr-ready .tk.nr .sp.atk{animation:nrAtk .9s ease-in-out;filter:drop-shadow(0 0 10px var(--c)) drop-shadow(0 0 16px #fff)}
html.nr-ready .tk.nr .sp.hit{animation:nrHit .5s linear forwards}
html.nr-ready .tk.nr .sp.ko{animation:nrKo .7s ease-in}
html.nr-ready .tk.nr:not(.can) .sp:not(.atk):not(.hit):not(.ko){animation:nrIdle 2.6s ease-in-out infinite}
@keyframes nrHop{0%,100%{transform:translate(-50%,-93%)}50%{transform:translate(-50%,-112%)}}
@keyframes nrSpin{from{background-position:0 0}to{background-position:114.2857% 0}}
@keyframes nrIdle{0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.035)}}
@keyframes nrAtk{0%{transform:scale(1)}25%{transform:scale(1.28) translateY(-6%)}70%{transform:scale(1.28) translateY(-6%)}100%{transform:scale(1)}}
@keyframes nrHit{0%{filter:brightness(5) saturate(0);transform:translateX(0)}15%{transform:translateX(-9%)}30%{transform:translateX(9%) rotate(6deg)}45%{filter:brightness(2.2);transform:translateX(-7%) rotate(-8deg)}70%{filter:brightness(1.4) hue-rotate(-30deg);transform:translateX(4%) rotate(10deg)}100%{filter:brightness(1);transform:rotate(0)}}
@keyframes nrKo{0%{transform:rotate(0) scale(1)}100%{transform:rotate(720deg) scale(.7)}}
.pg-board.nr-shake{animation:nrShake .38s linear}
@keyframes nrShake{0%,100%{translate:0 0}15%{translate:-7px 3px}35%{translate:6px -4px}55%{translate:-5px -2px}75%{translate:4px 3px}}
html.rt-lite .pg-board.nr-shake{animation:none}
html.rt-lite .tk.nr .sp{animation:none!important}
html.rt-lite .tk.nr.can .sp{animation:nrSpin 1.1s steps(8) infinite!important}
`;

    /* ----- efek skill (canvas layar penuh) ----- */
    let cv = null, cx = null, raf = 0, act = [], dpr = 1;
    const lite = () => document.documentElement.classList.contains('rt-lite');
    const rnd = (a, b) => a + Math.random() * (b - a);
    const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
    const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
    let cvW = innerWidth, cvH = innerHeight, hostEl = null;
    /* Kanvas jurus harus berada DI DALAM elemen layar penuh / lapisan landscape game (.rx-land),
       kalau ditempel di <body> ia tertutup dan jurus terlihat menghilang. */
    function pickHost() {
      const fe = document.fullscreenElement || document.webkitFullscreenElement, de = document.documentElement;
      if (fe && fe !== de && fe !== document.body) return fe;
      return document.querySelector('.rx-land') || document.body;
    }
    function ensure() {
      if (!cv) { cv = document.createElement('canvas'); cv.id = 'nr-fx'; cx = cv.getContext('2d'); }
      const h = pickHost();
      if (cv.parentNode !== h) h.appendChild(cv);
      hostEl = h;
      cv.style.cssText = (h === document.body ? 'position:fixed;' : 'position:absolute;') + 'left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:100002;display:' + (act.length ? 'block' : 'none');
    }
    /* koordinat layar -> koordinat lokal kanvas (memperhitungkan layar yang diputar 90° lewat CSS) */
    function toLocal(pt) {
      if (!hostEl || hostEl === document.body) return pt;
      const st = hostEl.style && hostEl.style.transform || '';
      if (/rotate\(90deg\)/.test(st)) return [pt[1], innerWidth - pt[0]];
      const r = hostEl.getBoundingClientRect(); return [pt[0] - r.left, pt[1] - r.top];
    }
    const fit = () => {
      dpr = Math.min(window.devicePixelRatio || 1, lite() ? 1 : 1.5);
      if (hostEl && hostEl !== document.body && hostEl.clientWidth) { cvW = hostEl.clientWidth; cvH = hostEl.clientHeight; } else { cvW = innerWidth; cvH = innerHeight; }
      const w = cvW * dpr | 0, h = cvH * dpr | 0; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    };
    function glow(x, y, r, c, a) { const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(' + c + ',' + a + ')'); g.addColorStop(1, 'rgba(' + c + ',0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); }
    function bolt(x1, y1, x2, y2, jit, w, c1, c2) {
      const L = Math.hypot(x2 - x1, y2 - y1) || 1, n = Math.max(3, L / 13 | 0), nx = -(y2 - y1) / L, ny = (x2 - x1) / L, pts = [[x1, y1]];
      for (let i = 1; i < n; i++) { const t = i / n, o = rnd(-jit, jit) * Math.sin(t * Math.PI); pts.push([x1 + (x2 - x1) * t + nx * o, y1 + (y2 - y1) * t + ny * o]); }
      pts.push([x2, y2]);
      [[c1, w * 3.2, .35], [c1, w * 1.6, .8], [c2, w * .8, 1]].forEach(([c, lw, a]) => { cx.strokeStyle = c; cx.globalAlpha = a; cx.lineWidth = lw; cx.beginPath(); pts.forEach((p, i) => i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])); cx.stroke(); });
      cx.globalAlpha = 1;
    }
    function ring(x, y, r, c, w, a) { cx.strokeStyle = c; cx.globalAlpha = a; cx.lineWidth = w; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.stroke(); cx.globalAlpha = 1; }
    function streaks(x, y, r0, r1, n, c, w, a, seed) {
      cx.strokeStyle = c; cx.lineWidth = w; cx.globalAlpha = a; cx.beginPath();
      for (let i = 0; i < n; i++) { const an = i / n * 6.283 + seed + Math.sin(i * 7.3) * .2, l0 = r0 + (r1 - r0) * (.3 + .7 * Math.abs(Math.sin(i * 12.9))); cx.moveTo(x + Math.cos(an) * r0, y + Math.sin(an) * r0); cx.lineTo(x + Math.cos(an) * l0, y + Math.sin(an) * l0); }
      cx.stroke(); cx.globalAlpha = 1;
    }
    function flash(e, t, c, a0) { const d = t - e.hitAt; if (d < 0 || d > 320) return; cx.fillStyle = 'rgba(' + c + ',' + a0 * (1 - d / 320) + ')'; cx.fillRect(0, 0, cvW, cvH); }
    function kunai(x, y, ang, s) {
      cx.save(); cx.translate(x, y); cx.rotate(ang); cx.scale(s, s); cx.fillStyle = '#e5e7eb'; cx.strokeStyle = '#111'; cx.lineWidth = 1.6; cx.lineJoin = 'round';
      cx.beginPath(); cx.moveTo(19, 0); cx.lineTo(5, -5); cx.lineTo(-7, -3); cx.lineTo(-7, 3); cx.lineTo(5, 5); cx.closePath(); cx.fill(); cx.stroke();
      cx.beginPath(); cx.moveTo(3, -3); cx.lineTo(-5, -12); cx.lineTo(-7, -3); cx.closePath(); cx.fill(); cx.stroke();
      cx.beginPath(); cx.moveTo(3, 3); cx.lineTo(-5, 12); cx.lineTo(-7, 3); cx.closePath(); cx.fill(); cx.stroke();
      cx.beginPath(); cx.arc(-12, 0, 4.5, 0, 7); cx.stroke(); cx.restore();
    }
    function banner(e, t) {
      const C = CH[e.k], a = t < 110 ? t / 110 : t > e.dur - 330 ? Math.max(0, (e.dur - t) / 330) : 1; if (a <= 0) return;
      const W = cvW, H = cvH, sz = Math.min(66, W * .13 | 0), s = t < 170 ? 1.7 - .7 * ease(t / 170) : 1;
      cx.save(); cx.globalAlpha = a; cx.translate(W / 2, Math.min(H * .2, 160)); cx.scale(s, s); cx.rotate(-.045);
      cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineJoin = 'round';
      cx.font = '900 ' + sz + 'px Bangers,Impact,"Arial Black",sans-serif'; cx.lineWidth = 11; cx.strokeStyle = '#111'; cx.strokeText(C.skill, 0, 0); cx.fillStyle = C.col; cx.fillText(C.skill, 0, 0);
      cx.font = '800 ' + (sz * .46 | 0) + 'px "Noto Sans JP","Yu Gothic","Hiragino Sans","Microsoft YaHei",sans-serif'; cx.lineWidth = 7; cx.strokeText(C.jp, 0, sz * .72); cx.fillStyle = '#fff'; cx.fillText(C.jp, 0, sz * .72);
      cx.restore();
    }
    function ballRasengan(x, y, r, t) {
      cx.globalCompositeOperation = 'lighter'; glow(x, y, r * 2.4, '90,190,255', .55);
      const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.45, 'rgba(160,225,255,.95)'); g.addColorStop(1, 'rgba(40,150,255,.55)');
      cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill();
      cx.strokeStyle = 'rgba(255,255,255,.9)'; cx.lineCap = 'round';
      for (let j = 0; j < 4; j++) { cx.lineWidth = Math.max(1.5, r * .09); cx.beginPath(); const a0 = t * .014 * (j % 2 ? -1 : 1) + j * 1.7; cx.arc(x, y, r * (.3 + .18 * j), a0, a0 + 2.1); cx.stroke(); }
      cx.globalCompositeOperation = 'source-over';
    }
    function draw(e, t) {
      const [ax, ay] = e.A, [vx, vy] = e.V, q = lite() ? .5 : 1, S = e.S;
      if (e.k === 0) { // RASENGAN
        if (t < 520) for (const p of e.p) { const a = clamp((t - p.d) / 420, 0, 1); if (a <= 0 || a >= 1) continue; const rr = (14 + a * 34) * S; cx.globalAlpha = (1 - a) * .85; cx.fillStyle = p.c; cx.beginPath(); cx.arc(ax + Math.cos(p.a) * (10 + a * 46) * S, ay - 10 * S + Math.sin(p.a) * (10 + a * 30) * S, rr, 0, 7); cx.fill(); cx.globalAlpha = 1; }
        if (t < e.hitAt) {
          const m = ease((t - 440) / (e.hitAt - 440)), r = (t < 440 ? 5 + 22 * ease(t / 440) : 27 + 4 * m) * S;
          const bx = ax + (vx - ax) * m, by = ay - 14 * S + (vy - 14 * S - (ay - 14 * S)) * m;
          if (m > 0) { cx.globalCompositeOperation = 'lighter'; for (let i = 1; i <= 5; i++) { const mm = Math.max(0, m - i * .06); glow(ax + (vx - ax) * mm, ay - 14 * S + (vy - 14 * S - (ay - 14 * S)) * mm, r * (1.5 - i * .15), '90,190,255', .25 - i * .035); } cx.globalCompositeOperation = 'source-over'; }
          ballRasengan(bx, by, r, t);
        } else {
          const d = t - e.hitAt, a = clamp(d / 520, 0, 1), px = vx, py = vy - 14 * S;
          cx.globalCompositeOperation = 'lighter'; glow(px, py, (40 + 120 * a) * S, '120,210,255', .8 * (1 - a));
          ring(px, py, (14 + a * 120) * S, 'rgba(200,240,255,1)', 6 * (1 - a) + 1, 1 - a); ring(px, py, (6 + a * 80) * S, 'rgba(255,255,255,1)', 3, 1 - a);
          streaks(px, py, 16 * S, (40 + 120 * a) * S, 16 * q | 0 || 8, 'rgba(255,255,255,1)', 2.5, 1 - a, e.sd);
          cx.globalCompositeOperation = 'source-over';
        }
        flash(e, t, '170,225,255', .55);
      } else if (e.k === 1) { // RAIKIRI
        cx.globalCompositeOperation = 'lighter';
        if (t < 480) {
          const g = ease(t / 480);
          glow(ax, ay - 14 * S, (18 + 30 * g) * S, '150,210,255', .7);
          for (let i = 0; i < 5 * q + 1; i++) { const an = rnd(0, 6.283), L = rnd(22, 56) * S * (.5 + g); bolt(ax, ay - 14 * S, ax + Math.cos(an) * L, ay - 14 * S + Math.sin(an) * L, 9 * S, 1.6, 'rgb(120,190,255)', 'rgb(255,255,255)'); }
        } else if (t < e.hitAt) {
          const m = ease((t - 480) / (e.hitAt - 480)), px = ax + (vx - ax) * m, py = ay - 14 * S + (vy - 14 * S - (ay - 14 * S)) * m;
          glow(px, py, 40 * S, '150,210,255', .75);
          bolt(ax, ay - 14 * S, px, py, 16 * S, 2.6, 'rgb(110,185,255)', 'rgb(255,255,255)');
          for (let i = 0; i < 3 * q + 1; i++) { const an = rnd(0, 6.283); bolt(px, py, px + Math.cos(an) * 34 * S, py + Math.sin(an) * 34 * S, 8 * S, 1.6, 'rgb(110,185,255)', 'rgb(255,255,255)'); }
        } else {
          const d = t - e.hitAt, a = clamp(d / 560, 0, 1), px = vx, py = vy - 14 * S;
          glow(px, py, (50 + 90 * a) * S, '160,215,255', .85 * (1 - a));
          for (let i = 0; i < 9 * q + 2; i++) { const an = i / 9 * 6.283 + rnd(-.3, .3), L = (40 + 90 * a) * S * rnd(.6, 1); if (Math.random() < 1 - a * .6) bolt(px, py, px + Math.cos(an) * L, py + Math.sin(an) * L, 14 * S, 2.2, 'rgb(110,185,255)', 'rgb(255,255,255)'); }
          ring(px, py, (10 + a * 100) * S, 'rgba(190,230,255,1)', 4 * (1 - a) + 1, 1 - a);
        }
        cx.globalCompositeOperation = 'source-over';
        flash(e, t, '190,225,255', .6);
      } else if (e.k === 2) { // HIRAISHIN
        cx.globalCompositeOperation = 'lighter';
        if (t < 200) glow(ax, ay - 14 * S, (30 + 60 * (t / 200)) * S, '255,225,70', .9 * (1 - t / 260));
        if (t < 400) {
          const m = ease(t / 380), px = ax + (vx - ax) * m, py = ay - 14 * S + (vy - 14 * S - (ay - 14 * S)) * m;
          bolt(ax, ay - 14 * S, px, py, 10 * S, 2.2, 'rgb(255,210,40)', 'rgb(255,255,230)');
          glow(px, py, 34 * S, '255,225,70', .7);
          cx.globalCompositeOperation = 'source-over'; kunai(px, py, Math.atan2(vy - ay, vx - ax), 1.25 * S); cx.globalCompositeOperation = 'lighter';
        } else if (t < e.hitAt) {
          const a = ease((t - 400) / (e.hitAt - 400));
          cx.globalCompositeOperation = 'source-over'; kunai(vx, vy - 14 * S, Math.atan2(vy - ay, vx - ax), 1.25 * S); cx.globalCompositeOperation = 'lighter';
          ring(vx, vy - 14 * S, (10 + 52 * a) * S, 'rgba(255,225,70,1)', 3, .9); ring(vx, vy - 14 * S, (6 + 30 * a) * S, 'rgba(255,255,255,1)', 2, .9);
          streaks(vx, vy - 14 * S, 12 * S, (30 + 50 * a) * S, 12, 'rgba(255,230,90,1)', 2, .9, t * .01);
          glow(vx, vy - 14 * S, (30 + 40 * a) * S, '255,225,70', .6 * a);
        } else {
          const d = t - e.hitAt, a = clamp(d / 520, 0, 1), px = vx, py = vy - 14 * S;
          glow(px, py, (60 + 130 * a) * S, '255,235,110', .9 * (1 - a)); glow(ax, ay - 14 * S, (30 + 50 * a) * S, '255,225,70', .6 * (1 - a));
          streaks(px, py, 12 * S, (50 + 160 * a) * S, 24 * q | 0 || 10, 'rgba(255,245,170,1)', 2.4, 1 - a, e.sd);
          cx.globalCompositeOperation = 'source-over'; cx.lineCap = 'round';
          const sl = ease(d / 160), L = 62 * S;
          cx.strokeStyle = 'rgba(255,255,255,' + (1 - a) + ')'; cx.lineWidth = 5 * (1 - a) + 1;
          cx.beginPath(); cx.moveTo(px - L, py - L); cx.lineTo(px - L + 2 * L * sl, py - L + 2 * L * sl); cx.moveTo(px + L, py - L); cx.lineTo(px + L - 2 * L * sl, py - L + 2 * L * sl); cx.stroke();
          cx.globalCompositeOperation = 'lighter';
        }
        cx.globalCompositeOperation = 'source-over';
        flash(e, t, '255,240,150', .65);
      } else { // AMATERASU
        const ey = ay - 62 * S;
        if (t < e.hitAt) {
          const g = t < 120 ? t / 120 : t > e.hitAt - 140 ? (e.hitAt - t) / 140 : 1, r = 25 * S;
          cx.globalAlpha = clamp(g, 0, 1);
          cx.globalCompositeOperation = 'lighter'; glow(ax, ey, r * 2.6, '255,30,40', .7); cx.globalCompositeOperation = 'source-over';
          cx.fillStyle = '#e11d2e'; cx.strokeStyle = '#111'; cx.lineWidth = 3; cx.beginPath(); cx.arc(ax, ey, r, 0, 7); cx.fill(); cx.stroke();
          cx.beginPath(); cx.arc(ax, ey, r * .62, 0, 7); cx.strokeStyle = '#111'; cx.lineWidth = 1.6; cx.stroke();
          cx.fillStyle = '#111'; cx.beginPath(); cx.arc(ax, ey, r * .2, 0, 7); cx.fill();
          for (let j = 0; j < 3; j++) { const an = t * .006 + j * 2.094, tx = ax + Math.cos(an) * r * .62, ty = ey + Math.sin(an) * r * .62; cx.beginPath(); cx.arc(tx, ty, r * .17, 0, 7); cx.fill(); cx.beginPath(); cx.moveTo(tx, ty); cx.quadraticCurveTo(tx + Math.cos(an + 1.6) * r * .3, ty + Math.sin(an + 1.6) * r * .3, tx + Math.cos(an + 2.4) * r * .26, ty + Math.sin(an + 2.4) * r * .26); cx.lineWidth = r * .12; cx.stroke(); }
          cx.globalAlpha = 1;
          if (t > 300) { const m = ease((t - 300) / (e.hitAt - 300)); cx.globalCompositeOperation = 'lighter'; cx.strokeStyle = 'rgba(255,60,60,.9)'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(ax, ey); cx.lineTo(ax + (vx - ax) * m, ey + (vy - 14 * S - ey) * m); cx.stroke(); glow(ax + (vx - ax) * m, ey + (vy - 14 * S - ey) * m, 16 * S, '255,40,50', .9); cx.globalCompositeOperation = 'source-over'; }
        } else {
          const d = t - e.hitAt, fade = d > 560 ? clamp(1 - (d - 560) / 240, 0, 1) : 1;
          cx.fillStyle = 'rgba(10,0,16,' + .32 * fade * clamp(d / 160, 0, 1) + ')'; cx.fillRect(0, 0, cvW, cvH);
          cx.globalCompositeOperation = 'lighter'; glow(vx, vy - 20 * S, 90 * S, '170,20,70', .5 * fade); cx.globalCompositeOperation = 'source-over';
          for (const f of e.f) {
            const a = (d - f.d) / f.l; if (a < 0 || a > 1) continue;
            const x = vx + f.x * S + Math.sin(d * .01 + f.d) * 6 * S, y = vy + 6 * S - a * f.h * S, r = f.r * S * (1 - a * .6);
            cx.globalCompositeOperation = 'lighter'; glow(x, y, r * 2.2, '190,30,70', .5 * (1 - a) * fade);
            cx.globalCompositeOperation = 'source-over'; cx.fillStyle = 'rgba(8,2,14,' + (.92 * (1 - a * .5) * fade) + ')'; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill();
          }
        }
      }
      banner(e, t);
    }
    function tick(now) {
      raf = 0;
      if (!act.length) { cv.style.display = 'none'; return; }
      if (cv.parentNode !== pickHost()) ensure();
      fit(); cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, cvW, cvH);
      act = act.filter(e => {
        const t = now - e.t0; if (t >= e.hitAt) e.fireHit(); if (t >= e.dur) { e.fireEnd(); return false; }
        try { draw(e, Math.max(0, t)); } catch (err) { } return true;
      });
      if (act.length) raf = requestAnimationFrame(tick); else { cx.clearRect(0, 0, cvW, cvH); cv.style.display = 'none'; }
    }
    // k: indeks karakter; A,V: [x,y] layar (kaki) penyerang & korban; S: skala; cb.hit / cb.end dipanggil sekali
    const HIT = [820, 820, 640, 780];
    /* suara karakter: teriakan sintesis + pengucapan nama jurus (Web Speech, bahasa Jepang) */
    const SAY = ['Rasengan!', 'Raikiri!', 'Hiraishin!', 'Amaterasu!'], PITCH = [1.55, .8, 1.2, .55], RATE = [1.2, .9, 1.05, .8];
    const sfxp = t => { try { window.RyntaxSfx && window.RyntaxSfx.play(t); } catch (x) { } };
    function speak(k) {
      try {
        if (!window.speechSynthesis || !window.SpeechSynthesisUtterance || !(window.RyntaxSfx && window.RyntaxSfx.isOn())) return;
        const u = new SpeechSynthesisUtterance(SAY[k]); u.lang = 'ja-JP'; u.pitch = PITCH[k]; u.rate = RATE[k]; u.volume = 1;
        const vs = speechSynthesis.getVoices && speechSynthesis.getVoices(); const jv = vs && vs.find(v => /^ja/i.test(v.lang)); if (jv) u.voice = jv;
        speechSynthesis.cancel(); setTimeout(() => { try { speechSynthesis.speak(u); } catch (x) { } }, 60);
      } catch (x) { }
    }
    function play(k, A, V, S, cb) {
      ensure(); fit(); A = toLocal(A); V = toLocal(V);
      const e = { k, A, V, S, t0: performance.now(), hitAt: HIT[k], dur: 1550, hit: false, ended: false, sd: Math.random() * 6 };
      e.fireHit = () => { if (!e.hit) { e.hit = true; sfxp('nrh' + k); try { cb && cb.hit && cb.hit(); } catch (x) { } } };
      e.fireEnd = () => { if (!e.ended) { e.ended = true; try { cb && cb.end && cb.end(); } catch (x) { } } };
      e.p = Array.from({ length: lite() ? 5 : 11 }, () => ({ a: rnd(0, 6.283), d: rnd(0, 140), c: Math.random() < .5 ? '#f1f5f9' : '#cbd5e1' }));
      e.f = Array.from({ length: lite() ? 14 : 30 }, () => ({ x: rnd(-26, 26), d: rnd(0, 420), l: rnd(520, 900), h: rnd(60, 120), r: rnd(9, 20) }));
      act.push(e); cv.style.display = 'block';
      sfxp('nrv' + k); speak(k);
      setTimeout(e.fireHit, e.hitAt + 60); setTimeout(e.fireEnd, e.dur + 80);
      if (!raf) raf = requestAnimationFrame(tick);
      return e;
    }
    return { CH, CSS, load, play, HIT };
  })();

  /* ---------- Papan Ludo ---------- */
  function buildLudo(host, X) {
    NR.load(); if (!document.getElementById('nr-css')) { const s = document.createElement('style'); s.id = 'nr-css'; s.textContent = NR.CSS; document.head.appendChild(s); }
    host.innerHTML = '<div class="d3p"><div class="pg-board lu" data-bd></div></div>';
    const bd = host.querySelector('.pg-board'), u = 100 / 15, hom = {}, stc = {}, star = {}; let h = '';
    LHOME.forEach((a, ci) => a.forEach(rc => hom[rc] = ci));
    LSTART.forEach((s, ci) => stc[LPATH[s]] = ci);
    SAFE.forEach(k => star[LPATH[k]] = 1);
    for (let r = 0; r < 15; r++) for (let c = 0; c < 15; c++) {
      if (((r < 6 || r > 8) && (c < 6 || c > 8)) || (r >= 6 && r <= 8 && c >= 6 && c <= 8)) continue;
      const k = r + ',' + c, col = hom[k] != null ? PCOL[hom[k]] : stc[k] != null ? PCOL[stc[k]] : '#fff';
      h += '<i class="lc" style="left:' + c * u + '%;top:' + r * u + '%;background:' + col + '">' + (star[k] && stc[k] == null ? '★' : '') + '</i>';
    }
    LQ.forEach(([r0, c0], ci) => h += '<i class="lq" style="left:' + c0 * u + '%;top:' + r0 * u + '%;background:' + PCOL[ci] + '"><b></b></i>');
    h += '<i class="lm" style="background:conic-gradient(from -45deg,' + PCOL[1] + ' 0 25%,' + PCOL[2] + ' 25% 50%,' + PCOL[3] + ' 50% 75%,' + PCOL[0] + ' 75% 100%)"></i>';
    bd.innerHTML = h;
    let tk = null, shown = null, tm = {}, capUntil = 0;
    const STEP = 230; /* durasi satu langkah (ms): geser mulus + lompat kecil seperti berjalan */
    const hop = (j, i, cls, ms) => { const e = tk && tk[j] && tk[j][i]; if (!e) return; cls = cls || 'stp'; e.classList.remove('stp', 'lau'); void e.offsetWidth; e.classList.add(cls); clearTimeout(e._hp); e._hp = setTimeout(() => e.classList.remove(cls), ms || STEP); };
    const xy = (ci, p, i) => {
      if (p === 0) return [LQ[ci][1] + 2 + (i % 2) * 2, LQ[ci][0] + 2 + (i >> 1) * 2];
      if (p <= 51) { const q = LPATH[(LSTART[ci] + p - 1) % 52]; return [q[1] + .5, q[0] + .5]; }
      if (p <= 56) { const q = LHOME[ci][p - 52]; return [q[1] + .5, q[0] + .5]; }
      return [7.5 + LDX[ci] * .8 + (LDX[ci] ? 0 : ((i % 2) - .5) * .5), 7.5 + LDY[ci] * .8 + (LDY[ci] ? 0 : ((i % 2) - .5) * .5)];
    };
    function place() {
      if (!tk || !shown) return;
      const S = X.S(), g = {};
      S.seats.forEach((ci, j) => shown[j].forEach((p, i) => { const q = xy(ci, p, i), k = q.join(); (g[k] = g[k] || []).push([j, i, q]); }));
      Object.values(g).forEach(a => a.forEach(([j, i, q], n) => { const o = a.length > 1 ? (n - (a.length - 1) / 2) * .3 : 0, e = tk[j][i]; e.style.left = (q[0] + o) / 15 * 100 + '%'; e.style.top = (q[1] + o * .3) / 15 * 100 + '%'; e.style.zIndex = 3 + Math.round(q[1] * 3) + n; }));
    }
    function mark() {
      if (!tk) return;
      const S = X.S(), lg = S.ph === 'move' && X.pickOk() ? LUDO.legal(S) : [];
      tk.forEach((a, j) => a.forEach((e, i) => e.classList.toggle('can', j === S.turn && lg.includes(i))));
    }
    function build(S) {
      bd.querySelectorAll('.tk').forEach(e => e.remove());
      tk = S.seats.map((ci, j) => [0,1,2,3].map(i => { const e = document.createElement('b'); e.className = 'tk nr s' + ci; e.style.setProperty('--c', PCOL[ci]); e.innerHTML = '<i class="sp"></i>'; e.onclick = () => { if (e.classList.contains('can')) X.pick(i); }; bd.appendChild(e); return e; }));
      shown = S.pos.map(a => a.slice()); place();
    }
    function walk(j, i, t) {
      const stp = () => { shown[j][i]++; place(); hop(j, i); X.snd('move'); if (shown[j][i] < t) tm[j + '-' + i] = setTimeout(stp, STEP); else mark(); };
      stp();
    }
    // Pion makan lawan: penyerang memakai jurusnya dari petak asal, korban terkena lalu terlempar ke kandang, baru penyerang melangkah
    function capture(S, vic, atk) {
      const [aj, ai, f, t] = atk, ci = S.seats[aj], ref = tk, ea = tk[aj][ai], ev = tk[vic[0][0]][vic[0][1]];
      const br = bd.getBoundingClientRect(), sc = Math.max(.55, Math.min(1.7, br.width / 15 / 34));
      const pt = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * .94]; };
      const sp = e => e.querySelector('.sp'), hit = NR.HIT[ci];
      const sa = sp(ea); if (sa) { sa.classList.add('atk'); setTimeout(() => sa.classList.remove('atk'), 950); }
      try { NR.play(ci, pt(ea), pt(ev), sc, null); } catch (err) { }
      setTimeout(() => {
        vic.forEach(([j, i]) => { const s = sp(ref[j][i]); if (s) s.classList.add('hit'); });
        X.snd('cap'); bd.classList.add('nr-shake'); setTimeout(() => bd.classList.remove('nr-shake'), 420);
      }, hit);
      setTimeout(() => {
        vic.forEach(([j, i]) => { const e = ref[j][i], s = sp(e); if (s) { s.classList.remove('hit'); s.classList.add('ko'); setTimeout(() => s.classList.remove('ko'), 760); } e.classList.add('fly'); setTimeout(() => e.classList.remove('fly'), 760); });
        if (tk !== ref) return;
        vic.forEach(([j, i]) => { shown[j][i] = 0; }); place();
        walk(aj, ai, t);
      }, hit + 380);
      return hit + 380 + (t - f) * STEP + 140;
    }
    return {
      render(S) {
        if (!tk || tk.length !== S.seats.length || S.rid === 0) { build(S); capUntil = 0; }
        const nowT = Date.now(); if (nowT < capUntil) return capUntil - nowT;
        const vic = []; let atk = null;
        S.seats.forEach((ci, j) => S.pos[j].forEach((t, i) => { const f = shown[j][i]; if (t === 0 && f > 0) vic.push([j, i]); else if (j === S.turn && t > f && f > 0 && t - f <= 6) atk = [j, i, f, t]; }));
        if (vic.length && atk) { const cms = capture(S, vic, atk); capUntil = Date.now() + cms; mark(); setTimeout(mark, cms + 40); return cms; }
        let ms = 0;
        S.seats.forEach((ci, j) => S.pos[j].forEach((t, i) => {
          const f = shown[j][i]; if (f === t) return;
          clearTimeout(tm[j + '-' + i]);
          if (t > f && f > 0 && t - f <= 6) {
            ms = Math.max(ms, (t - f) * STEP);
            const stp = () => { shown[j][i]++; place(); hop(j, i); X.snd('move'); if (shown[j][i] < t) tm[j + '-' + i] = setTimeout(stp, STEP); else mark(); };
            stp();
          } else { shown[j][i] = t; place(); if (f === 0 && t === 1) { hop(j, i, 'lau', 520); ms = Math.max(ms, 540); } else ms = Math.max(ms, 300); X.snd(t === 0 ? 'cap' : t === 57 ? 'home' : 'tap'); }
        }));
        mark(); setTimeout(mark, ms + 40); return ms;
      },
      mark
    };
  }

  /* ---------- Papan Ular Tangga ---------- */
  function buildSnake(host, X) {
    host.innerHTML = '<div class="d3p"><div class="pg-board sn" data-bd></div></div>';
    const bd = host.querySelector('.pg-board'), P = n => { n = Math.max(1, n); const r = (n - 1) / 10 | 0, c = r % 2 ? 9 - (n - 1) % 10 : (n - 1) % 10; return [c * 10 + 5, (9 - r) * 10 + 5]; };
    const drawMap = map => {
    let h = '';
    for (let r = 9; r >= 0; r--) for (let c = 0; c < 10; c++) { const n = r * 10 + (r % 2 ? 10 - c : c + 1); h += '<i style="background:' + ((r + c) % 2 ? '#fef3c7' : '#dcfce7') + '">' + n + '</i>'; }
    let svg = '<svg viewBox="0 0 100 100">', si = 0; const SC = ['#16a34a', '#9333ea', '#dc2626', '#0891b2', '#ea580c'];
    Object.entries(map).forEach(([a, b]) => {
      a = +a; const A = P(a), B = P(b), dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
      if (b > a) {
        [-1.4, 1.4].forEach(s => svg += '<line x1="' + (A[0] + nx * s) + '" y1="' + (A[1] + ny * s) + '" x2="' + (B[0] + nx * s) + '" y2="' + (B[1] + ny * s) + '" stroke="#92400e" stroke-width="1" stroke-linecap="round"/>');
        for (let t = 4; t < L; t += 4.5) { const x = A[0] + dx * t / L, y = A[1] + dy * t / L; svg += '<line x1="' + (x - nx * 1.4) + '" y1="' + (y - ny * 1.4) + '" x2="' + (x + nx * 1.4) + '" y2="' + (y + ny * 1.4) + '" stroke="#b45309" stroke-width=".8"/>'; }
      } else {
        const col = SC[si++ % SC.length], c1 = [A[0] + dx * .33 + nx * 7, A[1] + dy * .33 + ny * 7], c2 = [A[0] + dx * .66 - nx * 7, A[1] + dy * .66 - ny * 7];
        svg += '<path d="M' + A + ' C' + c1 + ' ' + c2 + ' ' + B + '" fill="none" stroke="' + col + '" stroke-width="2.3" stroke-linecap="round" opacity=".92"/><path d="M' + A + ' C' + c1 + ' ' + c2 + ' ' + B + '" fill="none" stroke="#fff" stroke-width=".5" stroke-dasharray="1.2 2.4" opacity=".7"/><circle cx="' + A[0] + '" cy="' + A[1] + '" r="2" fill="' + col + '"/><circle cx="' + (A[0] - .7) + '" cy="' + (A[1] - .5) + '" r=".5" fill="#fff"/><circle cx="' + (A[0] + .7) + '" cy="' + (A[1] - .5) + '" r=".5" fill="#fff"/>';
      }
    });
    bd.innerHTML = h + svg + '</svg>';
    };
    let pw = null, shown = null, anim = 0, tm = [], drawn = '';
    const hopPw = j => { const e = pw && pw[j]; if (!e) return; e.classList.remove('stp'); void e.offsetWidth; e.classList.add('stp'); clearTimeout(e._hp); e._hp = setTimeout(() => e.classList.remove('stp'), 240); };
    const ensureMap = S => { const mp = S.map || SL, k = JSON.stringify(mp); if (k !== drawn) { drawn = k; drawMap(mp); pw = null; } };
    const place = (j, n) => { const q = P(n), s = X.S().seats.length; pw[j].style.left = q[0] + ((j % 2) - .5) * 3.2 + '%'; pw[j].style.top = q[1] + ((j >> 1) - .5) * 3.2 + '%'; pw[j].style.zIndex = 3 + Math.round(q[1] / 10) + (j >> 1); pw[j].classList.toggle('wait', n === 0); shown[j] = n; };
    function build(S) {
      bd.querySelectorAll('.pw').forEach(e => e.remove());
      pw = S.seats.map(ci => { const e = document.createElement('b'); e.className = 'pw'; e.style.setProperty('--c', PAWN[ci]); bd.appendChild(e); return e; });
      shown = S.pos.map(() => 0); S.pos.forEach((n, j) => place(j, n)); anim = S.rid;
    }
    return {
      render(S) {
        ensureMap(S);
        if (!pw || pw.length !== S.seats.length || S.rid === 0) build(S);
        tm.forEach(clearTimeout); tm = [];
        const m = S.mv; let ms = 0;
        S.pos.forEach((n, j) => { if (!m || m.pl !== j) { if (shown[j] !== n) place(j, n); } });
        if (m && S.rid !== anim) {
          anim = S.rid; const j = m.pl; let t = 0;
          for (let n = m.from + 1; n <= m.to; n++, t += 230) tm.push(setTimeout(() => { place(j, n); hopPw(j); X.snd('move'); }, t));
          ms = t + 100;
          if (m.jump) { tm.push(setTimeout(() => { pw[j].classList.add('slide'); place(j, m.jump); X.snd(m.jump > m.to ? 'ladder' : 'snake'); setTimeout(() => pw[j].classList.remove('slide'), 750); }, ms)); ms += 900; }
          ms = Math.max(ms, 300);
        } else if (m && shown[m.pl] !== S.pos[m.pl]) place(m.pl, S.pos[m.pl]);
        return ms;
      },
      mark() { }
    };
  }

  /* ---------- Tampilan landscape Ular Tangga: panel pemain + dadu di empat sudut (hanya tampil di landscape lewat CSS) ---------- */
  const pipsHtml = n => Array.from({ length: 9 }, (_, i) => '<span' + ((PIPS[n] || []).includes(i) ? ' class="p"' : '') + '></span>').join('');
  const snakeSkin = {
    sync(V, S, X) {
      const stack = V.querySelector('.arc-stack'); if (!stack) return;
      const n = S.seats.length, SLOT = n === 2 ? ['bl', 'tr'] : n === 3 ? ['bl', 'tl', 'tr'] : ['bl', 'tl', 'tr', 'br'];
      let ov = stack.querySelector('.sn-corners');
      const key = n + '|' + S.seats.join() + '|' + X.my + '|' + X.local;
      if (!ov) { ov = document.createElement('div'); ov.className = 'sn-corners'; stack.appendChild(ov); }
      ov._S = S; ov._X = X;
      if (ov.dataset.k !== key) {
        ov.dataset.k = key;
        ov.innerHTML = '<div class="sn-stat"></div>' + S.seats.map((ci, j) => {
          const rel = X.local ? j : (j - X.my + n) % n, slot = SLOT[rel] || 'bl';
          return '<div class="sn-pn s-' + slot + (X.local && (slot === 'tl' || slot === 'tr') ? ' flip' : '') + '" data-j="' + j + '" style="--c:' + PCOL[ci] + '"><div class="sn-in"><i class="pin"></i><b class="nm"></b></div><div class="sn-dice" data-sd></div></div>';
        }).join('');
        ov.querySelectorAll('.sn-pn').forEach(pn => { pn.querySelector('.sn-dice').onclick = () => { const o = ov._S; if (o && o.turn === +pn.dataset.j && o.ph !== 'over') ov._X.roll(); }; });
      }
      ov.querySelectorAll('.sn-pn').forEach(pn => {
        const j = +pn.dataset.j, on = S.turn === j && S.ph !== 'over';
        pn.classList.toggle('on', on); pn.classList.toggle('gone', !!S.gone[j]); pn.classList.toggle('ready', on && !!X.canRoll());
        pn.querySelector('.nm').textContent = (S.gone[j] ? '🤖 ' : '') + X.nm(j);
        const last = !!S.mv && S.rid > 0 && S.mv.pl === j; pn.classList.toggle('last', last);
        pn.querySelector('.sn-dice').innerHTML = last ? pipsHtml(S.dice) : '';
      });
      const st = V.querySelector('[data-st]'), sb = ov.querySelector('.sn-stat');
      if (st && sb) sb.innerHTML = st.innerHTML;
    },
    dice(V, n) { const d = V && V.querySelector('.sn-pn.last .sn-dice'); if (d) d.innerHTML = pipsHtml(n); },
    roll(V) { const d = V && V.querySelector('.sn-pn.last .sn-dice'); if (d) { d.classList.remove('roll'); void d.offsetWidth; d.classList.add('roll'); } }
  };

  /* ---------- Tampilan landscape Ludo: panel pemain (avatar + nama) di empat sudut sesuai warna kandang, dadu di samping avatar pemain yang sedang giliran ---------- */
  const LSLOT = ['tl', 'tr', 'br', 'bl'];
  const ludoSkin = {
    slow: true, rd: 1000,
    sync(V, S, X) {
      const stack = V.querySelector('.arc-stack'); if (!stack) return;
      V._ls = S;
      const n = S.seats.length;
      let ov = stack.querySelector('.sn-corners');
      const key = n + '|' + S.seats.join() + '|' + X.my + '|' + X.local;
      if (!ov) { ov = document.createElement('div'); ov.className = 'sn-corners'; stack.appendChild(ov); }
      ov._S = S; ov._X = X;
      if (ov.dataset.k !== key) {
        ov.dataset.k = key;
        ov.innerHTML = '<div class="sn-stat"></div>' + S.seats.map((ci, j) => {
          const slot = LSLOT[ci] || 'bl';
          return '<div class="sn-pn lu-pn s-' + slot + (X.local && (slot === 'tl' || slot === 'tr') ? ' flip' : '') + '" data-j="' + j + '" style="--c:' + PCOL[ci] + '"><div class="sn-in"><div class="lu-av"></div><b class="nm"></b></div><div class="sn-dice" data-sd></div></div>';
        }).join('');
        ov.querySelectorAll('.sn-pn').forEach(pn => { pn.querySelector('.sn-dice').onclick = () => { const o = ov._S; if (o && o.turn === +pn.dataset.j && o.ph !== 'over') ov._X.roll(); }; });
      }
      ov.querySelectorAll('.sn-pn').forEach(pn => {
        const j = +pn.dataset.j, on = S.turn === j && S.ph !== 'over';
        pn.classList.toggle('on', on); pn.classList.toggle('last', on); pn.classList.toggle('gone', !!S.gone[j]); pn.classList.toggle('ready', on && !!X.canRoll());
        const name = X.nm(j); pn.querySelector('.nm').textContent = (S.gone[j] ? '🤖 ' : '') + name;
        const av = pn.querySelector('.lu-av'), src = X.av ? X.av(j) : '';
        if (av.dataset.s !== src + '|' + name) {
          av.dataset.s = src + '|' + name;
          if (src) { av.style.backgroundImage = 'url("' + String(src).replace(/["\\\n\r]/g, '') + '")'; av.textContent = ''; }
          else { av.style.backgroundImage = ''; av.textContent = (String(name).trim().charAt(0) || '?').toUpperCase(); }
        }
        { const d = pn.querySelector('.sn-dice'), h = on && S.ph !== 'roll' && S.rid > 0 ? pipsHtml(S.dice) : ''; if (d._h !== h) { d.innerHTML = h; d._h = h; } }
      });
      const st = V.querySelector('[data-st]'), sb = ov.querySelector('.sn-stat');
      if (st && sb) sb.innerHTML = st.innerHTML;
    },
    dice(V, n) { const o = V && V._ls; if (o && o.ph === 'roll') return; const d = V && V.querySelector('.sn-pn.on .sn-dice'); if (d) { const h = pipsHtml(n); if (d._h !== h) { d.innerHTML = h; d._h = h; } } },
    roll(V) { const d = V && V.querySelector('.sn-pn.on .sn-dice'); if (d) { d.classList.remove('roll'); void d.offsetWidth; d.classList.add('roll'); } }
  };

  /* ---------- Kerangka bersama (menu, room kode, giliran) ---------- */
  function mountParty(root, E, C) {
    ensurePg();
    root.innerHTML = '<div class="arc pg"></div>';
    const app = root.firstChild;
    const net = { gen: 0, peer: null, conns: [], host: false, code: '', joinT: null, max: 4, av: {} };
    const AVOK = v => typeof v === 'string' && v.length < 30000 && /^data:image\/(jpeg|png|webp);base64,/.test(v);
    const avm = () => { const o = { 0: PAV }; net.conns.forEach(r => { if (r.av) o[r.seat] = r.av; }); return o; };
    refreshPav();
    let S = null, my = 0, local = true, localN = 2, api = null, destroyed = false, timer = null, renderT = null, lastRid = 0, busyUntil = 0, over = false, wait = false, V = null, ownPrev = 0;
    const gameCoins = (a, pts, label, c) => { try { window.RT && RT.xp && RT.xp.award(a, pts, label, 20, c); } catch (e) { } };
    const life = setInterval(() => { if (!root.isConnected) { clearInterval(life); destroy(); } }, 700);
    function destroy() { destroyed = true; resetNet(); clearTimeout(timer); clearTimeout(renderT); closeModals(); }
    const sendAll = o => net.conns.forEach(r => { try { r.conn.open && r.conn.send(o); } catch (e) { } });
    function resetNet() {
      net.gen++; clearTimeout(net.joinT);
      const cs = net.conns.slice(), p = net.peer;
      cs.forEach(r => { try { r.conn.open && r.conn.send({ t: 'bye' }); } catch (e) { } });
      setTimeout(() => { cs.forEach(r => { try { r.conn.close(); } catch (e) { } }); try { p && p.destroy(); } catch (e) { } }, 150);
      net.conns = []; net.peer = null; net.code = ''; net.host = false; net.av = {};
    }
    function view(html) { closeModals(); app.innerHTML = ''; const v = h('<div class="arc-view">' + html + '</div>'); app.appendChild(v); return v; }
    const BACK = '<button class="arc-btn sm" data-a="back" type="button"><i class="fas fa-arrow-left"></i> Menu ' + C.name + '</button>';

    function lobby() {
      resetNet(); clearTimeout(timer); clearTimeout(renderT); S = null; api = null; local = true;
      const v = view(`
        <div class="arc-stack">
          <div class="arc-card" style="background:${C.bg};color:#fff;position:relative;overflow:hidden">
            <div class="arc-h" style="margin:0 0 4px;color:#fff">${C.name}</div>
            <div style="font-size:.82rem;opacity:.95;max-width:75%">${C.tag}</div>
            <i class="fas ${C.icon}" style="position:absolute;right:14px;bottom:-6px;font-size:4.2rem;opacity:.35;animation:arcBounce 2.4s ease-in-out infinite"></i>
          </div>
          <button class="arc-btn arc-big lime" data-a="create" type="button"><span class="lead"><i class="fas fa-plus"></i></span><span>Buat Room<small>Dapatkan kode, bagikan ke 1-3 teman</small></span><i class="fas fa-chevron-right go"></i></button>
          <button class="arc-btn arc-big cyan" data-a="join" type="button"><span class="lead"><i class="fas fa-right-to-bracket"></i></span><span>Gabung dengan Kode<small>Masukkan kode room dari temanmu</small></span><i class="fas fa-chevron-right go"></i></button>
          <button class="arc-btn arc-big yellow" data-a="local" type="button"><span class="lead"><i class="fas fa-user-group"></i></span><span>Main di 1 HP<small>2-4 pemain gantian, tanpa internet</small></span><i class="fas fa-chevron-right go"></i></button>
        </div>`);
      v.querySelector('[data-a=create]').onclick = () => setup(true);
      v.querySelector('[data-a=join]').onclick = joinView;
      v.querySelector('[data-a=local]').onclick = () => setup(false);
    }
    function setup(online) {
      const v = view(`
        <div class="arc-stack"><div>${BACK}</div>
          <div class="arc-card"><div class="arc-h">${online ? 'Buat Room Online' : 'Main di 1 HP'}</div>
            <div class="arc-lbl">${online ? 'Maksimal pemain' : 'Jumlah pemain'}</div>
            <div class="arc-seg" data-s="n"><button data-v="2">2 Pemain</button><button data-v="3">3 Pemain</button><button data-v="4">4 Pemain</button></div>
            <button class="arc-btn lime" data-a="go" type="button" style="width:100%;margin-top:18px">${online ? '<i class="fas fa-wand-magic-sparkles"></i> Buat Kode Room' : '<i class="fas fa-play"></i> Mulai Main'}</button>
          </div></div>`);
      v.querySelector('[data-a=back]').onclick = lobby;
      const sn = seg(v.querySelector('[data-s=n]'), online ? '4' : '2');
      v.querySelector('[data-a=go]').onclick = () => { const n = +sn.get(); if (online) createRoom(n); else { local = true; localN = n; begin(); } };
    }

    async function createRoom(max) {
      resetNet(); const gen = net.gen; net.host = true; net.max = max; local = false;
      const v = view(`
        <div class="arc-stack"><div>${BACK}</div>
          <div class="arc-card" style="text-align:center">
            <div class="arc-lbl" style="margin-top:0">Kode Room</div>
            <div class="arc-code" data-code>${'<span>·</span>'.repeat(6)}</div>
            <div class="arc-row" style="margin:14px 0 4px"><button class="arc-btn" data-a="copy" type="button" disabled><i class="fas fa-copy"></i> Salin</button><button class="arc-btn cyan" data-a="share" type="button" disabled><i class="fas fa-share-nodes"></i> Bagikan</button></div>
            <button class="arc-btn pink" data-a="invite" type="button" disabled style="width:100%;margin:2px 0 4px"><i class="fas fa-user-plus"></i> Undang Teman</button>
            <div class="pg-wl" data-wl></div>
            <div style="font-weight:800"><span class="arc-spin"></span> <span data-st>Menyiapkan room…</span></div>
            <button class="arc-btn lime" data-a="start" type="button" disabled style="width:100%;margin-top:12px"><i class="fas fa-play"></i> Mulai Game</button>
            <div class="arc-err" data-err style="margin-top:8px"></div>
          </div></div>`);
      V = v; v.querySelector('[data-a=back]').onclick = lobby;
      const $ = s => v.querySelector(s);
      const fail = m => { if (gen !== net.gen) return; $('[data-err]').textContent = m; $('[data-st]').textContent = 'Gagal membuat room'; $('.arc-spin').style.display = 'none'; };
      $('[data-a=copy]').onclick = async () => { if (await Util.copy(net.code)) toast('Kode ' + net.code + ' disalin'); };
      $('[data-a=share]').onclick = async () => {
        const t = 'Ayo main ' + C.name + ' online bareng di RyntaxTools! Buka menu Game → ' + C.name + ' → Gabung dengan Kode, lalu masukkan kode: ' + net.code;
        if (navigator.share) { try { await navigator.share({ title: C.name, text: t }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
        if (await Util.copy(t)) toast('Teks ajakan disalin');
      };
      $('[data-a=start]').onclick = () => { if (net.conns.length) begin(); };
      renderWait();
      try { await loadPeer(); } catch (e) { fail('Gagal memuat modul online. Periksa koneksi internet lalu coba lagi.'); return; }
      if (gen !== net.gen) return;
      let tries = 0;
      const open = () => {
        const code = genCode(); net.code = code;
        const peer = new Peer(C.prefix + code, { debug: 0 }); net.peer = peer;
        peer.on('open', () => {
          if (gen !== net.gen) return;
          const box = $('[data-code]'); box.innerHTML = code.split('').map((c, i) => '<span style="animation-delay:' + i * .06 + 's">' + c + '</span>').join(''); box.classList.add('ready');
          $('[data-st]').textContent = 'Menunggu teman bergabung…'; $('[data-a=copy]').disabled = false; $('[data-a=share]').disabled = false; $('[data-a=invite]').disabled = false; snd('tap');
          const gk = /ludo/.test(C.prefix) ? 'ludo' : /ulartangga/.test(C.prefix) ? 'snake' : /monopoli/.test(C.prefix) ? 'mono' : C.prefix;
          $('[data-a=invite]').onclick = () => { if (window.RYNTAX_INVITE) window.RYNTAX_INVITE.open({ code: code, game: gk }); else toast('Fitur undang teman belum siap, pakai kode room dulu.'); };
          try { window.dispatchEvent(new CustomEvent('ryntax:invite-room', { detail: { code: code, game: gk, host: true } })); } catch (e) { }
        });
        peer.on('connection', conn => {
          if (gen !== net.gen) return;
          conn.on('open', () => {
            if (S || net.conns.length >= net.max - 1) { try { conn.send({ t: 'full' }); } catch (e) { } setTimeout(() => { try { conn.close(); } catch (e) { } }, 400); return; }
            const rec = { conn, seat: net.conns.length + 1 }; net.conns.push(rec);
            sendAll({ t: 'lobby', n: net.conns.length + 1, max: net.max }); renderWait(); snd('tap'); toast('Pemain ' + (rec.seat + 1) + ' bergabung');
          });
          conn.on('data', d => {
            if (gen === net.gen && d && d.t === 'av') { const rc = net.conns.find(r => r.conn === conn); if (rc && AVOK(d.a)) { rc.av = d.a; sendAll({ t: 'avs', av: avm() }); } return; }
            if (gen !== net.gen || !S || !d || d.t !== 'act' || !d.a || (d.a.k !== 'roll' && d.a.k !== 'mv' && d.a.k !== 'mg')) return;
            const rec = net.conns.find(r => r.conn === conn);
            if (rec && rec.seat === actorOf() && !S.gone[actorOf()] && Date.now() >= busyUntil) doAct({ k: d.a.k, i: d.a.i | 0 });
          });
          conn.on('close', () => {
            if (gen !== net.gen) return;
            const i = net.conns.findIndex(r => r.conn === conn); if (i < 0) return;
            if (!S) { net.conns.splice(i, 1); net.conns.forEach((r, k) => r.seat = k + 1); sendAll({ t: 'lobby', n: net.conns.length + 1, max: net.max }); renderWait(); return; }
            S.gone[net.conns[i].seat] = true; toast('Pemain ' + (net.conns[i].seat + 1) + ' keluar, digantikan bot'); afterApply();
          });
        });
        peer.on('error', e => {
          if (gen !== net.gen) return;
          if (e.type === 'unavailable-id' && tries++ < 4) { try { peer.destroy(); } catch (x) { } open(); return; }
          if (!S) fail(netErr(e));
        });
        peer.on('disconnected', () => { if (gen === net.gen && !peer.destroyed) setTimeout(() => { try { if (gen === net.gen && !peer.destroyed) peer.reconnect(); } catch (x) { } }, 1200); });
      };
      open();
    }
    function renderWait() {
      if (!V || !V.isConnected) return; const wl = V.querySelector('[data-wl]'); if (!wl) return;
      let s = ''; for (let i = 0; i < net.max; i++) s += i <= net.conns.length ? '<div><i class="fas fa-circle-user"></i> ' + (i ? 'Pemain ' + (i + 1) + ' siap' : 'Kamu (host)') + '</div>' : '<div class="e"><i class="fas fa-hourglass-half"></i> Menunggu pemain…</div>';
      wl.innerHTML = s; V.querySelector('[data-a=start]').disabled = !net.conns.length;
    }

    function joinView() {
      resetNet(); local = false;
      const v = view(`
        <div class="arc-stack"><div>${BACK}</div>
          <div class="arc-card"><div class="arc-h">Gabung Room</div>
            <div class="arc-lbl">Masukkan kode 6 karakter</div>
            <input class="arc-input" data-in maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC123">
            <button class="arc-btn lime" data-a="go" type="button" style="width:100%;margin-top:12px"><i class="fas fa-right-to-bracket"></i> Gabung</button>
            <div class="arc-err" data-err style="margin-top:10px"></div></div></div>`);
      V = v; v.querySelector('[data-a=back]').onclick = lobby;
      const inp = v.querySelector('[data-in]'), btn = v.querySelector('[data-a=go]'), err = v.querySelector('[data-err]'), idle = '<i class="fas fa-right-to-bracket"></i> Gabung';
      inp.addEventListener('input', () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); err.textContent = ''; });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') btn.click(); });
      const fail = m => { resetNet(); err.textContent = m; btn.disabled = false; btn.innerHTML = idle; inp.disabled = false; };
      btn.onclick = async () => {
        const code = inp.value.trim(); if (code.length !== 6) { err.textContent = 'Kode harus 6 karakter.'; return; }
        err.textContent = ''; btn.disabled = true; inp.disabled = true; btn.innerHTML = '<span class="arc-spin"></span> Menghubungkan…';
        resetNet(); const gen = net.gen;
        try { await loadPeer(); } catch (e) { fail('Gagal memuat modul online. Periksa koneksi internet lalu coba lagi.'); return; }
        if (gen !== net.gen) return;
        const peer = new Peer({ debug: 0 }); net.peer = peer;
        peer.on('open', () => {
          if (gen !== net.gen) return;
          const conn = peer.connect(C.prefix + code, { reliable: true });
          conn.on('open', () => { if (gen !== net.gen) return; net.conns = [{ conn, seat: 0 }]; if (PAV) { try { conn.send({ t: 'av', a: PAV }); } catch (e) { } } btn.innerHTML = '<span class="arc-spin"></span> Terhubung! Menunggu host…'; });
          conn.on('data', d => { if (gen === net.gen && d && typeof d === 'object') onGuest(d); });
          conn.on('close', () => { if (gen === net.gen) lost('Host menutup room.'); });
          conn.on('error', () => { });
        });
        peer.on('error', e => { if (gen === net.gen && !S) fail(netErr(e)); });
        net.joinT = setTimeout(() => { if (gen === net.gen && !S && !net.conns.length) fail('Tidak bisa terhubung. Pastikan kodenya benar dan host masih membuka halaman room.'); }, 20000);
      };
    }
    function onGuest(d) {
      if (d.t === 'full') { const e = app.querySelector('[data-err]'); resetNet(); if (e) e.textContent = 'Room penuh atau game sudah dimulai.'; const b = app.querySelector('[data-a=go]'); if (b) { b.disabled = false; b.innerHTML = '<i class="fas fa-right-to-bracket"></i> Gabung'; } const i = app.querySelector('[data-in]'); if (i) i.disabled = false; }
      else if (d.t === 'lobby') { const b = app.querySelector('[data-a=go]'); if (b && !S) b.innerHTML = '<span class="arc-spin"></span> Di room: ' + d.n + '/' + d.max + ' pemain. Menunggu host…'; }
      else if (d.t === 'state') { const first = !S || d.you != null; S = d.s; wait = false; if (d.you != null) { my = d.you; local = false; game(); } update(); }
      else if (d.t === 'avs') { const o = {}; if (d.av && typeof d.av === 'object') Object.keys(d.av).forEach(k => { if (/^[0-3]$/.test(k) && AVOK(d.av[k])) o[k] = d.av[k]; }); net.av = o; if (S) update(); }
      else if (d.t === 'bye') lost('Host keluar dari room.');
    }
    function lost(msg) {
      if (destroyed) return; const was = S && S.ph !== 'over'; resetNet(); clearTimeout(renderT);
      modal('<div class="big">📡</div><div class="ttl">Koneksi Terputus</div><div class="sub">' + esc(msg) + '</div><div class="arc-row"><button class="arc-btn lime" data-m>Menu ' + C.name + '</button></div>', (m, close) => { m.querySelector('[data-m]').onclick = () => { close(); lobby(); }; }, lobby);
    }

    /* ---------- Permainan ---------- */
    function begin() {
      const n = local ? localN : net.conns.length + 1;
      S = E.init(n); over = false; lastRid = 0; my = 0; wait = false; ownPrev = 0;
      if (!local) { sendAll({ t: 'avs', av: avm() }); net.conns.forEach(r => { try { r.conn.send({ t: 'state', s: S, you: r.seat }); } catch (e) { } }); }
      game(); update();
    }
    function game() {
      lastRid = 0; over = false;
      const v = view(`
        <div class="arc-stack">
          <div class="arc-row" style="align-items:center"><button class="arc-btn sm" data-a="exit" type="button" style="flex:none"><i class="fas fa-arrow-left"></i> Keluar</button><span class="ch-net" style="flex:none;margin-left:auto"><span class="dot"></span>${local ? 'Main di 1 HP' : (net.host ? 'Host · ' + net.code : 'Online')}</span></div>
          <div data-host></div>
          <div class="pg-pls" data-pls></div>
          <div class="pg-ctl"><div class="pg-dice" data-dice></div><div class="pg-st" data-st></div><button class="arc-btn lime" data-roll type="button"><i class="fas fa-dice"></i> Lempar</button></div>
        </div>`);
      V = v;
      v.querySelector('[data-a=exit]').onclick = () => confirmBox('🚪', 'Keluar dari game?', local ? 'Permainan akan dihentikan.' : 'Room akan ditutup untuk kamu.', 'Keluar', lobby);
      if (!C.throw) v.querySelector('[data-roll]').onclick = v.querySelector('[data-dice]').onclick = () => { if (canRoll()) doAct({ k: 'roll' }); };
      api = C.build(v.querySelector('[data-host]'), { S: () => S, snd, pickOk, pick: i => { if (pickOk()) doAct({ k: 'mv', i }); }, act: a => { if (canRoll()) doAct(a); }, can: () => canRoll(), me: () => local ? S.turn : my, av: j => (local ? (j === 0 ? PAV : '') : ((net.host ? avm() : net.av)[j] || '')) });
      if (C.throw) setupThrow(v);
      diceFace(S.dice, S.d2);
    }
    /* Monopoli: dadu 3D di papan dilempar dengan gestur (lihat DICE di buildMono). Panel dadu & tombol disembunyikan. */
    function setupThrow(v) { v.classList.add('pg-throw'); }
    const actorOf = () => E.actor ? E.actor(S) : S.turn;
    const canAct = () => S && S.ph !== 'over' && (local || actorOf() === my) && !wait && Date.now() >= busyUntil;
    const canRoll = () => canAct() && S.ph === 'roll';
    const pickOk = () => canAct() && S.ph === 'move';
    function diceFace(n, m) {
      const d = V && V.querySelector('[data-dice]'); if (!d) return;
      const f = k => Array.from({ length: 9 }, (_, i) => '<span' + (PIPS[k].includes(i) ? ' class="p"' : '') + '></span>').join('');
      if (m) { d.classList.add('two'); d.innerHTML = '<i class="dd">' + f(n) + '</i><i class="dd">' + f(m) + '</i><b class="dt">=' + (n + m) + '</b>'; }
      else { d.classList.remove('two'); d.innerHTML = f(n); if (C.skin) C.skin.dice(V, n); }
    }
    function diceAnim(n) {
      const d = V && V.querySelector('[data-dice]'); if (!d) return;
      d.classList.remove('roll'); void d.offsetWidth; d.classList.add('roll'); snd('dice'); if (C.skin) C.skin.roll(V);
      if (C.skin && C.skin.slow) { let k = 0, last = 0; const tick = () => { if (destroyed) return; if (k++ >= 9) { diceFace(n, S.d2); return; } let f = 1 + rnd(6); if (f === last) f = f % 6 + 1; last = f; diceFace(f, S.d2 ? 1 + rnd(6) : 0); setTimeout(tick, 55 + k * 11); }; tick(); return; }
      let k = 0; const iv = setInterval(() => { diceFace(1 + rnd(6), S.d2 ? 1 + rnd(6) : 0); if (++k > 6) { clearInterval(iv); diceFace(n, S.d2); } }, 75);
    }
    const NMS = C.names || PNAME, nm = j => local ? NMS[S.seats[j]] : (j === my ? 'Kamu' : NMS[S.seats[j]]);
    function skin() { if (C.skin && V && S) { try { C.skin.sync(V, S, { nm, my, local, canRoll, av: j => local ? (j === 0 ? PAV : '') : ((net.host ? avm() : net.av)[j] || ''), roll: () => { if (canRoll()) doAct({ k: 'roll' }); } }); } catch (e) { } } }
    function chips() {
      const p = V && V.querySelector('[data-pls]'); if (!p) return;
      p.innerHTML = S.seats.map((ci, j) => '<div class="pg-pl' + (S.turn === j && S.ph !== 'over' ? ' on' : '') + (S.gone[j] ? ' gone' : '') + '" style="--c:' + PCOL[ci] + '"><i></i><span>' + (S.gone[j] ? '🤖 ' : '') + esc(nm(j)) + '</span></div>').join('');
      skin();
    }
    function ctl() {
      if (!V || !V.isConnected || !S) return;
      const st = V.querySelector('[data-st]'), b = V.querySelector('[data-roll]'); if (!st) return;
      b.disabled = !canRoll(); { const dd = V.querySelector('[data-dice]'); if (dd && C.throw && !dd.classList.contains('grab')) dd.classList.toggle('ready', canRoll()); }
      let a = '', s = '';
      if (S.ph === 'over') a = 'Permainan selesai';
      else {
        const who = local ? 'Giliran ' + NMS[S.seats[S.turn]] : (S.turn === my ? 'Giliranmu' : 'Giliran ' + NMS[S.seats[S.turn]]);
        a = who; s = S.ph === 'move' ? (canAct() ? 'Ketuk pion yang berkilau' : 'Memilih pion…') : S.ph === 'pass' ? 'Tidak ada langkah, lanjut…' : (canAct() ? (C.throw ? 'Geser & lepaskan dadu untuk melempar' : 'Ketuk dadu untuk melempar') : 'Menunggu giliran…');
      }
      st.innerHTML = a + '<small>' + esc(S.msg || s) + '</small>';
      skin();
      api && api.mark && api.mark();
    }
    function update() {
      if (!S || !api) return;
      if (S.rid < lastRid) { over = false; closeModals(); }
      const rolled = S.rid > lastRid; lastRid = S.rid;
      const RD = (C.skin && C.skin.rd) || 560; busyUntil = Date.now() + (rolled ? RD : 0) + 450;
      chips(); ctl();
      /* Monopoli: tiap berhasil punya properti baru = +1 koin (pemain perangkat ini) */
      if (S.own) { const oc = Object.keys(S.own).filter(k => S.own[k] === my).length; if (oc > ownPrev) gameCoins('mono-buy', 3, 'Membeli properti Monopoli', 1); ownPrev = oc; }
      if (rolled) diceAnim(S.dice); else diceFace(S.dice, S.d2);
      clearTimeout(renderT);
      renderT = setTimeout(() => {
        if (destroyed || !api) return;
        const ms = api.render(S) || 0; busyUntil = Date.now() + ms + 80;
        ctl(); setTimeout(ctl, ms + 100);
        if (S.ph === 'over' && !over) { over = true; try { window.RxStreak && RxStreak.match('party-' + C.name + '-' + Date.now().toString(36), S.win === my); } catch (e) { } gameCoins('party-done', 10, 'Menyelesaikan ' + C.name, (local || S.win === my) ? 5 : 2); setTimeout(() => { if (!destroyed && S && S.ph === 'over') winModal(); }, ms + 500); }
        if (local || net.host) { const p = E.post(S); clearTimeout(timer); if (p) timer = setTimeout(() => { if (!destroyed) doAct(p.a); }, ms + p.ms); }
      }, rolled ? RD : 0);
    }
    function doAct(a) {
      if (destroyed || !S) return;
      if (local || net.host) { E.act(S, { k: a.k, i: a.i | 0 }); afterApply(); }
      else { wait = true; ctl(); try { net.conns[0].conn.send({ t: 'act', a: { k: a.k, i: a.i | 0 } }); } catch (e) { wait = false; } }
    }
    function afterApply() { if (!local) sendAll({ t: 'state', s: S }); update(); }
    function winModal() {
      snd('win');
      const host = local || net.host;
      modal('<div class="big">🏆</div><div class="ttl">' + esc(nm(S.win)) + ' menang!</div><div class="sub">' + (local ? 'Selamat! Mau main lagi?' : (S.win === my ? 'Kamu juara! 🎉' : 'Lawan lebih beruntung kali ini.')) + '</div><div class="arc-row">' + (host ? '<button class="arc-btn lime" data-y><i class="fas fa-rotate-right"></i> Main Lagi</button>' : '<button class="arc-btn" disabled>Menunggu host…</button>') + '<button class="arc-btn" data-m>Menu</button></div>',
        (m, close) => { const y = m.querySelector('[data-y]'); if (y) y.onclick = () => { close(); begin(); }; m.querySelector('[data-m]').onclick = () => { close(); lobby(); }; });
    }
    lobby();
  }

  const CLUDO = { name: 'Ludo', names: LNAME, prefix: 'ryntaxtools-ludo-v1-', icon: 'fa-dice', bg: 'linear-gradient(135deg,#ef4444,#f97316)', tag: 'Ludo Ninja! Pion Naruto, Kakashi, Minato & Sasuke 3D. Angka 6 untuk keluar kandang, makan pion lawan dengan jurus anime!', build: buildLudo, skin: ludoSkin };
  const CSNAKE = { name: 'Ular Tangga', prefix: 'ryntaxtools-ulartangga-v1-', icon: 'fa-dragon', bg: 'linear-gradient(135deg,#16a34a,#0d9488)', tag: 'Naik tangga, hindari ular, dan jadilah yang pertama sampai kotak 100', build: buildSnake, skin: snakeSkin };
  const mountLudo = r => mountParty(r, LUDO, CLUDO), mountSnake = r => mountParty(r, SNAKE, CSNAKE);


  /* ---------- Mesin Monopoli GO ---------- */
  const MT = [['START','go'],['Kebun','p',60,'#a16207'],['Kejutan','c'],['Gang','p',60,'#a16207'],['Pajak','t',100],['Stasiun A','s',200],['Taman','p',100,'#38bdf8'],['Kejutan','c'],['Pasar','p',100,'#38bdf8'],['Roti','p',120,'#38bdf8'],
    ['Penjara','j'],['Kafe','p',140,'#ec4899'],['Listrik','u',150],['Bioskop','p',140,'#ec4899'],['Galeri','p',160,'#ec4899'],['Stasiun B','s',200],['Sekolah','p',180,'#f97316'],['Kejutan','c'],['Kampus','p',180,'#f97316'],['Museum','p',200,'#f97316'],
    ['Parkir','f'],['Mal','p',220,'#ef4444'],['Kejutan','c'],['Stadion','p',220,'#ef4444'],['Arena','p',240,'#ef4444'],['Stasiun C','s',200],['Hotel','p',260,'#eab308'],['Resort','p',260,'#eab308'],['Air','u',150],['Villa','p',280,'#eab308'],
    ['Ke Penjara','gj'],['Pelabuhan','p',300,'#22c55e'],['Bandara','p',300,'#22c55e'],['Kejutan','c'],['Menara','p',320,'#22c55e'],['Stasiun D','s',200],['Kejutan','c'],['Istana','p',350,'#3b82f6'],['Pajak Mewah','t',150],['Kerajaan','p',400,'#3b82f6']];
  MT.forEach(t => { if (t[2]) t[2] = Math.round(t[2] / 10) * 5; });
  MT.forEach(t => { if (t[1] === 't') t[2] = Math.round(t[2] / 2); }); // pajak ikut diperkecil
  [2, 17, 33].forEach(i => { MT[i][0] = 'Dana Umum'; MT[i][4] = 'cc'; }); [7, 22, 36].forEach(i => { MT[i][0] = 'Kesempatan'; MT[i][4] = 'ch'; });
  const MICON = { go: '🏁', c: '🎲', t: '💸', j: '🔒', gj: '👮', f: '🚗', s: '🚂', u: '💡' }, MTI = { 4: '🧾', 38: '💍', 28: '🚰', 7: '<b class="qm">?</b>', 22: '<b class="qm">?</b>', 36: '<b class="qm">?</b>', 2: '🧰', 17: '🧰', 33: '🧰' }, MAVA = ['🎩', '🚗', '🐕', '👑'], MRENT = [1, 2, 4, 7], MAXR = 20;
  const CHN = [['Hadiah kejutan 🎁', 100], ['Bonus event 🎉', 150], ['Biaya servis 🔧', -60], ['Menang kuis 🧠', 80], ['Denda parkir 🅿️', -40], ['Jackpot sticker ⭐', 250]];
  const mm = (S, t) => { S.msg = (S.msg ? S.msg + ' · ' : '') + t; };
  const MSTART = 100; // uang awal tiap pemain
  const lapOk = (S, j) => ((S.lap || [])[j] | 0) >= 1; // harus keliling papan 1 kali (lewat START) sebelum boleh membeli
  const JF = 100; // denda dasar keluar penjara
  const JFS = 50; // tambahan denda tiap giliran pemain tetap di penjara
  const jailFee = (S, j) => JF + JFS * (S.jt[j] | 0); // giliran 1: $100, giliran 2: $150, giliran 3: $200
  const canJail = (S, j) => lapOk(S, j); // baru bisa dipenjara setelah melewati START minimal 1 kali
  const GOB = 20; // bonus dasar lewat START (kecil)
  /* Gaji properti: tiap lewat START, tiap properti milikmu (tidak digadai) memberi sedikit uang, naik sesuai level rumah */
  const houseIncome = (S, j) => { let g = 0; Object.keys(S.own).forEach(i => { if (S.own[i] === j && !S.mort[i] && MT[i][1] === 'p') g += Math.max(1, Math.round(MT[i][2] * .04 * (1 + (S.lvl[i] || 0)))); }); return g; };
  const MONO = {
    init(n) { const seats = seatsFor(n); return { seats, turn: 0, pos: seats.map(() => 0), lap: seats.map(() => 0), cash: seats.map(() => MSTART), pot: 0, jail: seats.map(() => 0), jt: seats.map(() => 0), fj: seats.map(() => 0), out: seats.map(() => false), own: {}, lvl: {}, mort: {}, dice: 1, d2: 1, isd: false, ph: 'roll', rid: 0, win: -1, gone: {}, msg: '', mv: null, round: 1, dbl: 0, opt: null, optk: null, auc: null, mp: ['beach', 'temple', 'city'][Math.floor(Math.random() * 3)] }; },
    actor(S) { return S.ph === 'move' && S.auc ? S.auc.cur : S.turn; },
    worth(S, j) { let w = S.cash[j]; Object.keys(S.own).forEach(i => { if (S.own[i] === j) w += S.mort[i] ? MT[i][2] / 2 : MT[i][2] * (1 + .5 * (S.lvl[i] || 0)); }); return w; },
    pay(S, j, amt, to) {
      const sell = () => { const o = Object.keys(S.own).filter(i => S.own[i] === j).sort((a, b) => MT[a][2] - MT[b][2]); if (!o.length) return false; const i = o[0]; S.cash[j] += S.mort[i] ? 0 : Math.round(MT[i][2] * (1 + .5 * (S.lvl[i] || 0)) / 2); mm(S, PNAME[S.seats[j]] + ' terpaksa menjual ' + MT[i][0] + ' 🏷️'); delete S.own[i]; delete S.lvl[i]; delete S.mort[i]; return true; };
      while (S.cash[j] < amt && sell());
      const p = Math.min(S.cash[j], amt); S.cash[j] -= p; if (to != null) S.cash[to] += p; else S.pot += p;
      if (p < amt) { S.out[j] = true; Object.keys(S.own).forEach(i => { if (S.own[i] === j) { delete S.own[i]; delete S.lvl[i]; delete S.mort[i]; } }); mm(S, PNAME[S.seats[j]] + ' bangkrut! 💥'); }
    },
    rent(S, i, sum) {
      const t = MT[i], o = S.own[i], c = MT.filter((x, k) => x[1] === t[1] && S.own[k] === o).length;
      if (t[1] === 's') return 10 * Math.pow(2, c - 1);
      if (t[1] === 'u') return sum * (c > 1 ? 4 : 2);
      const l = S.lvl[i] || 0, full = MT.every((x, k) => x[3] !== t[3] || S.own[k] === o);
      return Math.max(1, Math.round(t[2] * .1 * MRENT[l])) * (l === 0 && full ? 2 : 1);
    },
    grp(i) { const r = []; MT.forEach((x, k) => { if (x[1] === 'p' && x[3] === MT[i][3]) r.push(k); }); return r; },
    canBuild(S, j, i) {
      const t = MT[i]; if (t[1] !== 'p' || S.own[i] !== j || !lapOk(S, j) || S.mort[i] || (S.lvl[i] || 0) >= 3 || S.cash[j] < Math.round(t[2] / 2)) return false;
      const g = MONO.grp(i); if (!g.every(k => S.own[k] === j && !S.mort[k])) return false;
      return (S.lvl[i] || 0) <= Math.min.apply(null, g.map(k => S.lvl[k] || 0));
    },
    canMort(S, i) { const t = MT[i]; if (S.mort[i] || (S.lvl[i] || 0) > 0) return false; return t[1] !== 'p' || MONO.grp(i).every(k => !(S.lvl[k] || 0)); },
    redeem(i) { return Math.ceil(MT[i][2] / 2 * 1.1); },
    jailOpts(S) {
      const j = S.turn; if (!S.jail[j]) return; const o = [], k = [];
      const fee = jailFee(S, j); if (S.cash[j] >= fee) { o.push('🔓 Bayar $' + fee); k.push('pay'); }
      if (S.fj[j] > 0) { o.push('🃏 Kartu Bebas'); k.push('card'); }
      o.push('🎲 Coba kembar (' + (3 - S.jt[j]) + 'x)'); k.push('try');
      S.ph = 'move'; S.opt = o; S.optk = k; S.msg = PNAME[S.seats[j]] + ' di penjara 🔒 — denda naik tiap giliran, pilih cara keluar';
    },
    next(S) {
      S.dbl = 0; S.isd = false; S.opt = null; S.auc = null; const n = S.seats.length, alive = S.out.map((o, j) => o ? -1 : j).filter(j => j >= 0);
      if (alive.length === 1) { S.win = alive[0]; S.ph = 'over'; return; }
      do { S.turn = (S.turn + 1) % n; if (S.turn === 0) S.round++; } while (S.out[S.turn]);
      if (S.round > MAXR) { S.win = alive.reduce((b, j) => MONO.worth(S, j) > MONO.worth(S, b) ? j : b, alive[0]); S.ph = 'over'; S.msg = 'Ronde habis! Terkaya menang 💰'; return; }
      S.ph = 'roll'; MONO.jailOpts(S);
    },
    sold(S) { let a = 0, n = 0; MT.forEach((t, i) => { if (/[psu]/.test(t[1])) { n++; if (S.own[i] != null) a++; } }); return [a, n]; },
    end(S) {
      const j = S.turn; S.opt = null;
      const sd = MONO.sold(S);
      if (sd[0] === sd[1]) { const al = S.out.map((o, k) => o ? -1 : k).filter(k => k >= 0); S.win = al.reduce((b, k) => MONO.worth(S, k) > MONO.worth(S, b) ? k : b, al[0]); S.ph = 'over'; S.msg = 'Semua properti sudah terbeli! Terkaya menang 💰'; return; }
      if (!S.out[j] && S.isd && !S.jail[j] && S.dbl < 3) { mm(S, 'Kembar! Lempar lagi 🎲'); S.ph = 'roll'; return; }
      MONO.next(S);
    },
    toJail(S, j) { S.pos[j] = 10; S.jail[j] = 1; S.jt[j] = 0; },
    resolve(S) {
      const j = S.turn, i = S.pos[j], t = MT[i], ty = t[1];
      if (ty === 'gj') { if (!canJail(S, j)) { mm(S, 'Polisi membiarkanmu lewat — belum melewati START, belum bisa dipenjara 😇'); return MONO.end(S); } MONO.toJail(S, j); S.mv.jump = 10; mm(S, 'Masuk penjara! 🚔'); return MONO.end(S); }
      if (ty === 'c') { const ids = MCARDS.map((x, k) => k).filter(k => MCARDS[k].t !== 'jail' || canJail(S, j)).sort(() => Math.random() - .5).slice(0, 3); S.cards = ids; S.ph = 'move'; mm(S, 'Pilih satu kartu! 🃏'); return; }
      if (ty === 't') { MONO.pay(S, j, t[2]); mm(S, 'Bayar pajak $' + t[2]); return MONO.end(S); }
      if (ty === 'f') { const g = Math.max(10, S.pot); S.cash[j] += g; S.pot = 0; mm(S, '🎰 JACKPOT Parkir +$' + g + '!'); return MONO.end(S); }
      if (ty === 'p' || ty === 's' || ty === 'u') {
        const o = S.own[i];
        if (o == null) {
          const lp = lapOk(S, j);
          if (lp && S.cash[j] >= t[2]) { S.ph = 'move'; S.opt = ['🏠 Beli $' + t[2], '🔨 Lelang', '⏭️ Lewati']; S.optk = ['buy', 'auc', 'skip']; mm(S, t[0] + ' dijual $' + t[2]); return; }
          if (S.seats.some((x, k) => !S.out[k] && lapOk(S, k))) { S.ph = 'move'; S.opt = ['🔨 Lelang', '⏭️ Lewati']; S.optk = ['auc', 'skip']; return; }
          return MONO.end(S);
        }
        if (o !== j && !S.mort[i]) { const r = MONO.rent(S, i, S.dice + S.d2); MONO.pay(S, j, r, o); mm(S, 'Sewa $' + r + ' ke ' + PNAME[S.seats[o]]); }
      }
      MONO.end(S);
    },
    startAuc(S, i) {
      const n = S.seats.length, order = []; for (let k = 1; k <= n; k++) { const p = (S.turn + k) % n; if (!S.out[p] && lapOk(S, p)) order.push(p); }
      if (!order.length) { S.opt = null; S.mv = null; return MONO.end(S); }
      S.auc = { i, bid: 0, top: -1, order, passed: {}, cur: order[0] }; S.ph = 'move'; MONO.aucOpts(S);
    },
    aucOpts(S) {
      const a = S.auc, j = a.cur, nb = a.bid + 5, o = [], k = [];
      if (S.cash[j] >= nb) { o.push('💰 Tawar $' + nb); k.push('bid'); }
      o.push('Lewati'); k.push('pass'); S.opt = o; S.optk = k;
      S.msg = '🔨 Lelang ' + MT[a.i][0] + ' · tertinggi: ' + (a.top >= 0 ? PNAME[S.seats[a.top]] + ' $' + a.bid : 'belum ada') + ' · giliran tawar: ' + PNAME[S.seats[j]];
    },
    bid(S, key) {
      const a = S.auc, j = a.cur; if (key === 'bid' && S.cash[j] >= a.bid + 5) { a.bid += 5; a.top = j; } else a.passed[j] = 1;
      const live = a.order.filter(p => !a.passed[p] && !S.out[p]);
      if (!live.length || (live.length === 1 && a.top === live[0])) {
        S.msg = '';
        if (a.top >= 0) { S.cash[a.top] -= a.bid; S.own[a.i] = a.top; mm(S, PNAME[S.seats[a.top]] + ' menang lelang ' + MT[a.i][0] + ' $' + a.bid + ' 🔨'); }
        else mm(S, 'Tidak ada yang menawar, ' + MT[a.i][0] + ' tetap kosong');
        S.auc = null; S.opt = null; S.mv = null; return MONO.end(S);
      }
      const at = a.order.indexOf(j); let c = j; for (let k = 1; k <= a.order.length; k++) { const q = a.order[(at + k) % a.order.length]; if (live.indexOf(q) >= 0) { c = q; break; } }
      a.cur = c; MONO.aucOpts(S);
    },
    choose(S, key) {
      const j = S.turn, i = S.pos[j], t = MT[i];
      if (S.auc) return MONO.bid(S, key);
      S.msg = '';
      if (key === 'buy') { S.cash[j] -= t[2]; S.own[i] = j; mm(S, 'Membeli ' + t[0] + ' 🏠'); S.opt = null; S.mv = null; return MONO.end(S); }
      if (key === 'auc') { S.opt = null; return MONO.startAuc(S, i); }
      if (key === 'skip') { S.opt = null; S.mv = null; return MONO.end(S); }
      if (key === 'pay') { const fee = jailFee(S, j); MONO.pay(S, j, fee); S.jail[j] = 0; S.jt[j] = 0; mm(S, 'Bayar denda $' + fee + ' 🔓'); S.ph = 'roll'; S.opt = null; return; }
      if (key === 'card') { S.fj[j]--; S.jail[j] = 0; S.jt[j] = 0; mm(S, 'Pakai kartu Bebas Penjara 🔓'); S.ph = 'roll'; S.opt = null; return; }
      if (key === 'try') { S.ph = 'roll'; S.opt = null; mm(S, 'Lempar dadu — butuh angka kembar 🎲'); }
    },
    mg(S, a) {
      const j = S.turn, i = a.i >> 1, ty = a.i & 1; if (S.own[i] !== j || !MT[i]) return;
      if (ty === 0) { if (!MONO.canBuild(S, j, i)) return; S.cash[j] -= Math.round(MT[i][2] / 2); S.lvl[i] = (S.lvl[i] || 0) + 1; mm(S, MT[i][0] + ' naik ke Lv' + S.lvl[i] + ' ⬆️'); }
      else if (S.mort[i]) { const c = MONO.redeem(i); if (S.cash[j] < c) return; S.cash[j] -= c; delete S.mort[i]; mm(S, MT[i][0] + ' ditebus 💵'); }
      else { if (!MONO.canMort(S, i)) return; S.cash[j] += Math.round(MT[i][2] / 2); S.mort[i] = 1; mm(S, MT[i][0] + ' digadaikan 🏦'); }
    },
    act(S, a) {
      const j = S.turn;
      if (S.ph === 'roll' && a.k === 'mg') { S.msg = ''; return MONO.mg(S, a); }
      if (S.ph === 'roll' && a.k === 'roll') {
        S.rid++; const d1 = 1 + rnd(6), d2 = 1 + rnd(6), sum = d1 + d2; S.dice = d1; S.d2 = d2; S.msg = ''; S.mv = null; S.opt = null;
        let dbl = d1 === d2;
        if (S.jail[j]) {
          if (dbl) { S.jail[j] = 0; S.jt[j] = 0; mm(S, 'Kembar! Bebas dari penjara 🎉'); dbl = false; }
          else {
            const fee = jailFee(S, j); S.jt[j]++;
            if (S.jt[j] >= 3) { MONO.pay(S, j, fee); S.jail[j] = 0; S.jt[j] = 0; mm(S, '3x gagal, bayar denda $' + fee + ' lalu jalan 🔓'); if (S.out[j]) return MONO.next(S); }
            else { mm(S, 'Gagal kembar (' + S.jt[j] + '/3) 🔒'); return MONO.next(S); }
          }
        } else if (dbl) {
          S.dbl++;
          if (S.dbl >= 3) { if (canJail(S, j)) { S.mv = { pl: j, from: S.pos[j], to: S.pos[j], rid: S.rid, jump: 10 }; MONO.toJail(S, j); mm(S, 'Kembar 3x berturut-turut → penjara! 🚔'); return MONO.next(S); } mm(S, 'Kembar 3x, tapi belum melewati START — aman dari penjara 😇'); }
        }
        S.isd = dbl;
        const from = S.pos[j], to = (from + sum) % 40;
        if (to < from) { const hi = houseIncome(S, j), gb = GOB + hi; S.cash[j] += gb; S.lap = S.lap || S.seats.map(() => 0); S.lap[j] = (S.lap[j] | 0) + 1; mm(S, 'Lewat START +$' + gb + (hi ? ' (gaji rumah $' + hi + ')' : '') + ' 💰'); }
        S.pos[j] = to; S.mv = { pl: j, from, to, rid: S.rid }; MONO.resolve(S);
      } else if (S.ph === 'move' && a.k === 'mv' && S.cards) {
        const sel = Math.max(0, Math.min(2, a.i | 0)), c = MCARDS[S.cards[sel]]; S.msg = ''; S.crn = (S.crn || 0) + 1; S.cr = { n: S.crn, all: S.cards.slice(), sel, pl: j };
        if (c.t === '$') { if (c.v > 0) S.cash[j] += c.v; else MONO.pay(S, j, -c.v); mm(S, c.n + ' ' + MCV(c)); }
        else if (c.t === 'jail') { if (canJail(S, j)) { MONO.toJail(S, j); S.cr.jail = 1; mm(S, 'Razia polisi! Masuk penjara 🚔'); } else mm(S, 'Razia polisi, tapi kamu belum melewati START — aman 😇'); }
        else if (c.t === 'fj') { S.fj[j]++; mm(S, 'Dapat kartu Bebas Penjara 🔓'); }
        else if (c.t === 'steal') { S.seats.forEach((x, k) => { if (k !== j && !S.out[k]) MONO.pay(S, k, 8, j); }); mm(S, 'Pesta ulang tahun! Tiap lawan memberi $8 🎂'); }
        else { const o = Object.keys(S.own).filter(i => S.own[i] === j && MT[i][1] === 'p' && !S.mort[i] && (S.lvl[i] || 0) < 3); if (o.length) { const i = o[rnd(o.length)]; S.lvl[i] = (S.lvl[i] || 0) + 1; mm(S, MT[i][0] + ' direnovasi gratis ke Lv' + S.lvl[i] + ' 🏗️'); } else mm(S, 'Renovasi gratis (belum ada properti yang bisa dibangun)'); }
        S.cards = null; S.mv = null; MONO.end(S);
      } else if (S.ph === 'move' && a.k === 'mv' && S.opt) {
        MONO.choose(S, S.optk[Math.max(0, Math.min(S.optk.length - 1, a.i | 0))]);
      }
    },
    post(S) {
      const w = MONO.actor(S); if (!S.gone[w]) return null;
      if (S.ph === 'roll') {
        const j = S.turn, i = Object.keys(S.own).find(k => S.own[k] === j && MONO.canBuild(S, j, +k) && S.cash[j] - Math.round(MT[k][2] / 2) >= 40);
        if (i != null) return { ms: 600, a: { k: 'mg', i: (+i) * 2 } };
        return { ms: 900, a: { k: 'roll' } };
      }
      if (S.ph === 'move' && S.cards) return { ms: 1000, a: { k: 'mv', i: rnd(3) } };
      if (S.ph === 'move' && S.opt) {
        const K = S.optk, ix = k => Math.max(0, K.indexOf(k)), j = S.turn;
        if (S.auc) { const a = S.auc; return { ms: 700, a: { k: 'mv', i: K.indexOf('bid') >= 0 && a.bid + 5 <= Math.round(MT[a.i][2] * .85) && S.cash[w] - (a.bid + 5) >= 10 ? ix('bid') : ix('pass') } }; }
        if (S.jail[j]) return { ms: 800, a: { k: 'mv', i: K.indexOf('pay') >= 0 && S.cash[j] >= jailFee(S, j) + 40 ? ix('pay') : K.indexOf('card') >= 0 ? ix('card') : ix('try') } };
        return { ms: 800, a: { k: 'mv', i: K.indexOf('buy') >= 0 && S.cash[j] - MT[S.pos[j]][2] >= 15 ? ix('buy') : K.indexOf('auc') >= 0 ? ix('auc') : ix('skip') } };
      }
      return null;
    }
  };
  const MCARDS = [
    { i: '🎁', n: 'Hadiah Kejutan', t: '$', v: 15 }, { i: '🎉', n: 'Bonus Event', t: '$', v: 20 }, { i: '⭐', n: 'Jackpot Sticker', t: '$', v: 35 }, { i: '🧠', n: 'Menang Kuis', t: '$', v: 12 },
    { i: '🔧', n: 'Biaya Servis', t: '$', v: -15 }, { i: '🅿️', n: 'Denda Parkir', t: '$', v: -10 }, { i: '🚔', n: 'Razia Polisi', t: 'jail' },
    { i: '🎂', n: 'Pesta Ulang Tahun', t: 'steal' }, { i: '🏗️', n: 'Renovasi Gratis', t: 'up' }, { i: '🔓', n: 'Bebas Penjara', t: 'fj' }];
  const MCV = c => c.t === '$' ? (c.v > 0 ? '+$' + c.v : '−$' + -c.v) : c.t === 'steal' ? '+$8 / lawan' : c.t === 'up' ? 'Upgrade gratis' : c.t === 'fj' ? 'Simpan kartu' : 'Masuk penjara';
  const MG_CSS = `
@property --rx{syntax:'<angle>';inherits:true;initial-value:54deg}
@property --rz{syntax:'<angle>';inherits:true;initial-value:0deg}
@property --tx{syntax:'<percentage>';inherits:true;initial-value:0%}
@property --ty{syntax:'<percentage>';inherits:true;initial-value:0%}
@property --sc{syntax:'<number>';inherits:true;initial-value:1}
.mg-cash{display:flex;gap:6px;margin:10px 0}
.mg-c{flex:1;min-width:0;display:flex;align-items:center;gap:4px;padding:6px 7px;border:var(--border-thin);border-bottom:4px solid var(--c);border-radius:var(--radius-md);background:#fff;color:#111;font-weight:800;font-size:.74rem;transition:transform .35s cubic-bezier(.34,1.56,.64,1),background .3s,opacity .3s}
.mg-c.on{background:var(--yellow);transform:translateY(-3px)}.mg-c.out{opacity:.4;text-decoration:line-through}.mg-c b{margin-left:auto;font-family:var(--font-head)}
.mg-dec{position:absolute;left:8px;right:8px;bottom:8px;z-index:15;display:flex;gap:8px;opacity:0;pointer-events:none;transform:translateY(10px);transition:opacity .25s,transform .25s}.mg-dec.show{opacity:1;pointer-events:auto;transform:none}.mg-dec>*{flex:1}.mg-dec .arc-btn{padding:9px 6px;font-size:.82rem}
.g3{position:relative;width:100%;aspect-ratio:1/1.04;border:var(--border-thick);border-radius:16px;overflow:hidden;background:linear-gradient(#5db8ff 0%,#aee3ff 36%,#ffe6b0 60%,#6fcf97 100%);box-shadow:var(--shadow-solid);perspective:1100px;perspective-origin:50% 25%;touch-action:manipulation;user-select:none;--rx:54deg;--rz:0deg;--tx:0%;--ty:0%;--sc:1;transition:--rx 1.2s cubic-bezier(.22,1,.36,1),--rz 1.2s cubic-bezier(.22,1,.36,1),--tx 1.2s cubic-bezier(.22,1,.36,1),--ty 1.2s cubic-bezier(.22,1,.36,1),--sc 1.2s cubic-bezier(.22,1,.36,1)}
.g3-sky{position:absolute;inset:0;pointer-events:none}.g3-sky .sun{position:absolute;right:8%;top:5%;width:16%;aspect-ratio:1;border-radius:50%;background:radial-gradient(#fff9c4,#ffd54f 55%,#ffd54f00 72%);animation:g3Sun 4s ease-in-out infinite}
.g3-sky .cl{position:absolute;height:5%;background:#fff;border-radius:99px;opacity:.85;box-shadow:12px -6px 0 -2px #fff;animation:g3Cl 40s linear infinite}
.cl.c1{top:7%;width:18%;left:-20%}.cl.c2{top:15%;width:12%;left:-20%;animation-duration:55s;animation-delay:-20s}.cl.c3{top:3%;width:14%;left:-20%;animation-duration:70s;animation-delay:-45s}
@keyframes g3Cl{to{left:110%}}@keyframes g3Sun{50%{transform:scale(1.12)}}
.g3-cam{position:absolute;left:4%;top:17%;width:92%;aspect-ratio:1;transform-style:preserve-3d;transform:translate(var(--tx),var(--ty)) rotateX(var(--rx)) rotateZ(var(--rz)) scale(var(--sc))}
.g3-bd{position:absolute;inset:0;transform-style:preserve-3d}
.bx{position:absolute;left:calc(var(--x)*var(--u));top:calc(var(--y)*var(--u));width:calc(var(--w)*var(--u));height:calc(var(--d)*var(--u));transform:translateZ(calc(var(--z)*var(--u)));transform-style:preserve-3d}
.bx>i{position:absolute;display:block;background:var(--c)}
.bx>.tp{inset:0;transform:translateZ(calc(var(--h)*var(--u)))}
.bx>.fr{left:0;top:100%;width:100%;height:calc(var(--h)*var(--u));transform-origin:0 0;transform:rotateX(90deg)}
.bx>.rt{left:100%;top:0;width:calc(var(--h)*var(--u));height:100%;transform-origin:0 0;transform:rotateY(-90deg)}
.bx>.lf{left:calc(var(--h)*var(--u)*-1);top:0;width:calc(var(--h)*var(--u));height:100%;transform-origin:100% 0;transform:rotateY(90deg)}
.bx>.bk{left:0;top:calc(var(--h)*var(--u)*-1);width:100%;height:calc(var(--h)*var(--u));transform-origin:0 100%;transform:rotateX(-90deg)}
.bx>i:not(.tp)::after{content:'';position:absolute;inset:0;background:#000;opacity:.22}.bx>.rt::after{opacity:.42!important}.bx>.lf::after{opacity:.5!important}.bx>.bk::after{opacity:.35!important}
.bx.win>i:not(.tp){background:repeating-linear-gradient(0deg,var(--c) 0 3px,#0000 3px 7px),repeating-linear-gradient(90deg,#fde68a 0 5px,var(--c) 5px 9px)}
.bx.gr>.tp{background:radial-gradient(circle at 30% 25%,#9af0b8,#2fb37a 55%,#1d8f60)}
.bx.pl>.tp{background:radial-gradient(circle,#fffdf0,#ffeeb8);display:grid;place-items:center}
.tl>.tp{background:linear-gradient(135deg,#fffdf2,#f6e8bd);display:flex;flex-direction:column;align-items:center;overflow:hidden;font-size:calc(var(--u)*1.5);font-weight:800;color:#111;line-height:1.05;text-align:center;box-shadow:inset 0 0 0 calc(var(--u)*.12) #0003}
.tl .bd{display:block;width:100%;height:20%;flex:none}.tl .ic{font-size:calc(var(--u)*4);margin:auto}.tl .pr{opacity:.7}
.tl .ow{position:absolute;left:0;right:0;bottom:0;height:12%;background:transparent;transition:background .5s}
.tl.land>.tp{animation:g3Pop .65s cubic-bezier(.34,1.56,.64,1)}
@keyframes g3Pop{40%{transform:translateZ(calc((var(--h) + 2.6)*var(--u)))}}
.bl{position:absolute;width:calc(var(--u)*9.09);height:calc(var(--u)*9.09);transform-style:preserve-3d;animation:g3Drop .7s cubic-bezier(.34,1.3,.64,1)}
@keyframes g3Drop{from{transform:translateZ(calc(var(--u)*16))}}
.mtk{position:absolute;left:0;top:0;width:0;height:0;transform-style:preserve-3d;transform:translateZ(calc(var(--u)*1.6));transition:transform .19s cubic-bezier(.3,.7,.4,1)}
.mtk.slide{transition:transform .8s cubic-bezier(.45,0,.25,1)}
.mtk .sh{position:absolute;left:calc(var(--u)*-2);top:calc(var(--u)*-1);width:calc(var(--u)*4);height:calc(var(--u)*2);border-radius:50%;background:radial-gradient(#0008,#0000 70%)}
.mtk .rg{position:absolute;left:calc(var(--u)*-2.6);top:calc(var(--u)*-2.6);width:calc(var(--u)*5.2);height:calc(var(--u)*5.2);border-radius:50%;border:calc(var(--u)*.4) solid var(--c);opacity:0;transition:opacity .4s}
.mtk.on .rg{opacity:1;animation:g3Ring 1.2s ease-in-out infinite}@keyframes g3Ring{50%{transform:scale(1.25);opacity:.4}}
.mtk .bb{position:absolute;left:0;top:0;transform-style:flat;transform:rotateZ(calc(var(--rz)*-1)) rotateX(calc(var(--rx)*-1))}
.mtk .bi{position:absolute;left:0;top:0;width:calc(var(--u)*3.6);height:calc(var(--u)*5.2);transform:translate(-50%,-100%)}
.mtk.hop .bi{animation:g3Hop .19s ease-out}@keyframes g3Hop{50%{transform:translate(-50%,-165%) scale(1.1,.92)}}
.mtk .ba{position:absolute;left:0;bottom:0;width:100%;height:16%;border-radius:50%;background:var(--c);border:2px solid #111}
.mtk .bo{position:absolute;left:20%;top:52%;width:60%;height:38%;clip-path:polygon(25% 0,75% 0,100% 100%,0 100%);background:linear-gradient(90deg,var(--c),#fffa 45%,var(--c))}
.mtk .hd{position:absolute;left:12%;top:0;width:76%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,var(--c) 75%);border:2px solid #111;display:grid;place-items:center;font-style:normal;font-size:calc(var(--u)*2)}
.mtk .ft{position:absolute;left:50%;top:-30%;transform:translateX(-50%);font-style:normal;font-weight:800;font-family:var(--font-head);font-size:calc(var(--u)*3);white-space:nowrap;text-shadow:0 2px 0 #000,0 0 6px #000;animation:g3Ft 1.5s ease-out forwards;z-index:9}
.ft.up{color:#86efac}.ft.dn{color:#fca5a5}@keyframes g3Ft{from{transform:translate(-50%,0) scale(.5);opacity:0}15%{opacity:1;transform:translate(-50%,-30%) scale(1.15)}to{transform:translate(-50%,-220%);opacity:0}}
.dc{position:absolute;transform-style:preserve-3d}.dj{position:absolute;transform-style:preserve-3d;transform:translateZ(calc(var(--u)*4.2))}
.dj.th{animation:g3Th 1s cubic-bezier(.3,.2,.4,1)}@keyframes g3Th{0%{transform:translateZ(calc(var(--u)*22))}60%{transform:translateZ(calc(var(--u)*4.2))}75%{transform:translateZ(calc(var(--u)*7))}100%{transform:translateZ(calc(var(--u)*4.2))}}
.cb{position:absolute;left:calc(var(--u)*-3.2);top:calc(var(--u)*-3.2);width:calc(var(--u)*6.4);height:calc(var(--u)*6.4);transform-style:preserve-3d;transition:transform 1s cubic-bezier(.2,.8,.2,1)}
.cf{position:absolute;inset:0;background:linear-gradient(135deg,#fff,#e5e7eb);border:2px solid #111;border-radius:calc(var(--u)*.8);display:grid;grid:repeat(3,1fr)/repeat(3,1fr);padding:calc(var(--u)*.7);backface-visibility:hidden}
.cf span{margin:auto;width:60%;aspect-ratio:1;border-radius:50%}.cf span.p{background:radial-gradient(circle at 35% 30%,#555,#000)}.cf.f1 span.p{background:radial-gradient(circle at 35% 30%,#f87171,#b91c1c)}
.f1{transform:translateZ(calc(var(--u)*3.2))}.f6{transform:rotateY(180deg) translateZ(calc(var(--u)*3.2))}.f2{transform:rotateY(90deg) translateZ(calc(var(--u)*3.2))}.f5{transform:rotateY(-90deg) translateZ(calc(var(--u)*3.2))}.f3{transform:rotateX(90deg) translateZ(calc(var(--u)*3.2))}.f4{transform:rotateX(-90deg) translateZ(calc(var(--u)*3.2))}
.mg-logo{font-family:var(--font-head);font-weight:800;font-size:calc(var(--u)*6);color:#111;text-align:center;line-height:1}.mg-logo b{display:inline-block;background:#ef4444;color:#fff;border:3px solid #111;border-radius:12px;padding:0 calc(var(--u)*1.5);transform:rotate(-4deg)}
.mg-rd{font-weight:800;font-size:calc(var(--u)*2.2);color:#fff;background:#0007;border-radius:99px;padding:2px 10px;margin-top:calc(var(--u)*1)}
.g3-cb{position:absolute;right:8px;top:8px;z-index:10;border:var(--border-thin);border-radius:99px;background:#fff;font-size:.85rem;padding:3px 9px;cursor:pointer;font-weight:800;box-shadow:var(--shadow-solid-sm)}
.g3-cards{position:absolute;left:0;right:0;bottom:0;z-index:20;display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 0 10px;background:linear-gradient(#0000,#000b 45%);opacity:0;pointer-events:none;transition:opacity .3s}
.g3-cards.on{opacity:1}.g3-cards.can{pointer-events:auto}
.kt{font-family:var(--font-head);font-weight:800;color:#fde047;font-size:clamp(12px,3.6vw,16px);text-shadow:0 2px 0 #000}
.kr{display:flex;gap:3%;width:78%;justify-content:center;perspective:900px}
.kd{width:24%;aspect-ratio:2/3;animation:kDeal .5s cubic-bezier(.34,1.4,.64,1) backwards;animation-delay:var(--d)}
@keyframes kDeal{from{transform:translateY(160%) rotate(25deg) scale(.5)}}
.ki{position:relative;width:100%;height:100%;transform-style:preserve-3d;transition:transform .85s cubic-bezier(.3,1.35,.5,1)}
.kd.flip .ki{transform:rotateY(180deg)}
.g3-cards.can .kd:not(.flip){cursor:pointer;animation:kDeal .7s cubic-bezier(.34,1.4,.64,1) backwards,kFl 2.2s ease-in-out .8s infinite;animation-delay:var(--d),calc(var(--d) + .8s)}
.g3-cards.can .kd:not(.flip):hover .ki{transform:translateY(-8%) scale(1.06)}
@keyframes kFl{50%{transform:translateY(-4%)}}
.kf,.kb{position:absolute;inset:0;border:3px solid #fff;border-radius:14px;backface-visibility:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center;padding:6px;box-shadow:0 8px 20px #000a}
.kf{background:repeating-linear-gradient(45deg,#7c3aed 0 8px,#6d28d9 8px 16px);}.kf b{font-size:clamp(28px,10vw,50px);color:#fde047;text-shadow:0 3px 0 #000;font-family:var(--font-head)}
.kb{transform:rotateY(180deg);color:#111}.kb.pos{background:linear-gradient(160deg,#fef9c3,#86efac)}.kb.neg{background:linear-gradient(160deg,#fecaca,#fda4af)}
.kb .e{font-size:clamp(26px,9vw,44px)}.kb b{font-size:clamp(9px,2.8vw,13px);font-family:var(--font-head);line-height:1.1}.kb em{font-style:normal;font-weight:800;font-size:clamp(11px,3.4vw,16px)}
.kd.sel .kb{box-shadow:0 0 0 4px #fde047,0 0 28px 8px #fde047aa}.kd.dim .kf,.kd.dim .kb{filter:brightness(.55) saturate(.6)}
.fx{position:absolute;z-index:30;pointer-events:none;font-size:clamp(14px,4.5vw,24px);animation:fxo 1.2s cubic-bezier(.2,.8,.3,1) forwards}
@keyframes fxo{from{transform:translate(0,0) scale(.3);opacity:1}to{transform:translate(var(--dx),var(--dy)) scale(1.2) rotate(var(--r));opacity:0}}
.g3.walk,.mtk.walk{transition:none}
.bx.lat>i:not(.tp){background:repeating-linear-gradient(45deg,var(--c) 0 calc(var(--u)*.3),#0000 calc(var(--u)*.3) calc(var(--u)*1.5)),repeating-linear-gradient(-45deg,var(--c) 0 calc(var(--u)*.3),#0000 calc(var(--u)*.3) calc(var(--u)*1.5)),rgba(30,18,6,.3)}
.bx.lat>i:not(.tp)::after{display:none}
.bx.lat>.rt{filter:brightness(.72)}.bx.lat>.lf{filter:brightness(.6)}.bx.lat>.bk{filter:brightness(.78)}
.mtk .bi{will-change:transform}
.mtk .cn{position:absolute;left:50%;top:-38%;transform:translateX(-50%);z-index:9;background:#fde047;border:2px solid #111;border-radius:99px;padding:0 calc(var(--u)*.9);font-style:normal;font-weight:800;font-family:var(--font-head);font-size:calc(var(--u)*2.6);line-height:1.25;color:#111;white-space:nowrap;animation:g3Cn .22s cubic-bezier(.34,1.56,.64,1)}
@keyframes g3Cn{from{transform:translateX(-50%) scale(.4)}}
@media (prefers-reduced-motion:reduce){.g3 *{animation-duration:.01s!important;transition-duration:.01s!important}}
.mg-bar{display:flex;gap:6px;margin:0 0 6px;overflow-x:auto;scrollbar-width:none}.mg-bar::-webkit-scrollbar{display:none}
.mg-bar .g3-cb,.mg-bar .rt-mono-view-btn{position:static!important;flex:none;top:auto!important;left:auto!important;right:auto!important;font-size:.72rem!important;padding:4px 10px!important;box-shadow:none;margin:0}
.mg-bar .rt-mono-view-btn{background:#101827;color:#fff;border:1px solid #ffffff55;border-radius:999px;font-weight:800;cursor:pointer}
.dj.th{animation:none!important}
.arc.pg:has(.g3) .pg-dice.roll{animation:none!important}
.tl.mort>.tp{filter:grayscale(1) brightness(.78)}
.mg-pn{position:absolute;left:6px;right:6px;bottom:6px;max-height:50%;overflow:auto;z-index:25;background:#fffdf2;color:#111;border:var(--border-thin);border-radius:12px;padding:8px;box-shadow:var(--shadow-solid-sm);display:none}.mg-pn.on{display:block}
.pn-h{display:flex;align-items:center;gap:8px;font-size:.78rem;margin-bottom:6px}.pn-h span{flex:1;opacity:.65;font-size:.7rem;line-height:1.1}.pn-h button{border:var(--border-thin);border-radius:99px;background:#fff;font-weight:800;padding:1px 8px}
.pn-r{display:flex;align-items:center;gap:6px;padding:4px 0;border-top:1px dashed #0002;font-size:.76rem;font-weight:800}.pn-r i{width:12px;height:12px;border-radius:3px;border:2px solid #111;flex:none}.pn-r span{flex:1;min-width:0}
.pn-r button{border:var(--border-thin);border-radius:8px;background:#fde047;font-weight:800;font-size:.7rem;padding:3px 7px;color:#111}.pn-r button:disabled{opacity:.35}
.pn-e{font-size:.76rem;opacity:.7;padding:6px 0}
/* ===== Tampilan isometrik ala Monopoly GO: map Pantai / Kuil / Kota, pion foto profil ===== */
.g3{--rz:45deg;--sc:.74}
.g3[data-map=beach]{background:linear-gradient(#78dcef 0%,#c4f0f4 38%,#ffdbe3 100%)}
.g3[data-map=temple]{background:linear-gradient(#63bff7 0%,#c8ebff 50%,#e4f9c8 100%)}
.g3[data-map=city]{background:linear-gradient(#8fa8c0 0%,#cfdae6 55%,#e6ebf1 100%)}
.scn{position:absolute;left:0;top:0;width:0;height:0;transform-style:preserve-3d}
.q-low .scn .sx{display:none}
.bx.sea>.tp{background:linear-gradient(135deg,#3ccbdc,#1fa7c4)}
.bx.dk>.tp{display:grid;place-items:center;color:#fff;font:800 calc(var(--u)*7)/1 var(--font-head);text-shadow:0 calc(var(--u)*.3) 0 #9a3412}
.tl>.tp{display:block;background:linear-gradient(135deg,#f4efd9,#e2dabb);box-shadow:inset 0 0 0 calc(var(--u)*.14) #0003}
.ti{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;line-height:1.05}
.ti .nm{margin-top:auto;padding:0 2%;font-size:calc(var(--u)*1.35)}
.ti .pr{margin-bottom:auto;font-size:calc(var(--u)*1.5);color:#14532d;opacity:1}
.ti .ic{font-size:calc(var(--u)*3.6);margin:auto 0 0}
.ti .lb{margin:0 0 auto;padding:0 2%;font-size:calc(var(--u)*1.2);opacity:.85}
.qm{font:800 calc(var(--u)*5)/1 var(--font-head);color:#f97316;text-shadow:0 calc(var(--u)*.25) 0 #7c2d12}
.tl.k-go>.tp{background:linear-gradient(135deg,#fff,#cdeed3)}.tl.k-j>.tp{background:linear-gradient(135deg,#ffe0b8,#ffb066)}
.tl.k-f>.tp{background:linear-gradient(135deg,#ffe1e1,#ff9b9b)}.tl.k-gj>.tp{background:linear-gradient(135deg,#dbeafe,#93c5fd)}
.tl.k-ch>.tp{background:linear-gradient(135deg,#fff3dd,#ffd49a)}.tl.k-cc>.tp{background:linear-gradient(135deg,#e1f1ff,#a9d4ff)}
.tl.k-t>.tp{background:linear-gradient(135deg,#f3e8ff,#e2c9fb)}
.bx.pl>.tp{background:radial-gradient(circle at 50% 50%,#0000 0 22%,#fffc 22.4% 23.6%,#0000 24%),linear-gradient(90deg,#0000 0 6%,#ffffffb3 6% 7%,#0000 7% 93%,#ffffffb3 93% 94%,#0000 94%),linear-gradient(0deg,#3e9b55,#58b86d);display:grid;place-items:center}
.mg-ban{background:#e11d2e;color:#fff;font-family:var(--font-head);font-weight:800;letter-spacing:.04em;font-size:calc(var(--u)*5.4);line-height:1;padding:calc(var(--u)*.8) calc(var(--u)*2.4);border:calc(var(--u)*.35) solid #fff;box-shadow:0 calc(var(--u)*.7) 0 #7f1d1d;text-align:center}
.mtk .bb{transform-style:preserve-3d}
.mtk .bi{width:calc(var(--u)*6.4);height:calc(var(--u)*9.6)}
.mtk .rg{left:calc(var(--u)*-3.6);top:calc(var(--u)*-3.6);width:calc(var(--u)*7.2);height:calc(var(--u)*7.2)}
.mtk .sh{left:calc(var(--u)*-3);top:calc(var(--u)*-1.4);width:calc(var(--u)*6);height:calc(var(--u)*3)}
.mtk .ba{height:11%;box-shadow:0 calc(var(--u)*.5) calc(var(--u)*.6) #0006}
.mtk .bo{left:22%;top:50%;width:56%;height:42%;clip-path:polygon(16% 0,84% 0,100% 100%,0 100%);background:linear-gradient(90deg,#0005,var(--c) 30%,#fffa 47%,var(--c) 68%,#0006)}
.mtk .hd{left:5%;top:0;width:90%;border-radius:50%;border:calc(var(--u)*.35) solid #fff;box-shadow:0 0 0 calc(var(--u)*.3) var(--c),0 calc(var(--u)*.6) calc(var(--u)*.8) #0006;overflow:hidden;background:radial-gradient(circle at 35% 30%,#fff,var(--c) 75%);display:block}
.mtk .hd .ph{position:absolute;inset:0;background-size:cover;background-position:center;display:none}.mtk .hd.pic .ph{display:block}
.mtk .hd .em{position:absolute;inset:0;display:grid;place-items:center;font-style:normal;font-size:calc(var(--u)*2.4)}.mtk .hd.pic .em{display:none}
.mtk .hd .gl{position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 32% 26%,#fff9 0,#fff0 34%),radial-gradient(circle at 72% 82%,#0005 0,#0000 55%)}
.mtk.on .hd{animation:tkBob 1.1s ease-in-out infinite}@keyframes tkBob{50%{transform:translateY(-8%)}}
.mg-c .mav{display:inline-block;flex:none;width:24px;height:24px;border-radius:50%;background:#e5e7eb center/cover no-repeat;text-align:center;font-style:normal;font-size:14px;line-height:20px;border:2px solid var(--c)}
.mg-c .mav.pic{font-size:0}.mg-c .crn{font-style:normal;margin-left:1px}
.arc.pg:has(.g3){max-width:none!important;width:100%;margin:0;padding:0;background:#0b1220;overflow:hidden;display:flex;flex-direction:column;flex:1 1 auto;min-height:0;height:100%;overscroll-behavior:none;touch-action:none}
#tool-detail-page .arc.pg:has(.g3){position:fixed;inset:0;z-index:3001;height:auto;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)}
.rx-land-body:has(.arc.pg .g3){display:flex!important;flex-direction:column;overflow:hidden!important;padding:0!important;touch-action:none}
.rx-land-body:has(.arc.pg .g3)>*{max-width:none!important;width:100%;margin:0!important;flex:1 1 auto;min-height:0;display:flex;flex-direction:column}
.arc.pg:has(.g3)>.arc-view{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.arc.pg:has(.g3) .arc-stack{flex:1;min-height:0;display:flex;flex-direction:column;gap:0;padding:0;overflow:hidden;position:relative}
.arc.pg:has(.g3) .arc-stack>*+*{margin-top:0}
.arc.pg:has(.g3) .arc-stack>.arc-row{position:absolute;left:6px;bottom:40px;z-index:25;width:auto;margin:0}
.arc.pg:has(.g3) .arc-stack>.arc-row .arc-btn{padding:4px 10px;font-size:.72rem;opacity:.9}
.arc.pg:has(.g3) .ch-net{display:none}
.arc.pg:has(.g3) .pg-pls{display:none}
.arc.pg:has(.g3) [data-host]{flex:1;min-height:0;display:flex;flex-direction:column;position:relative}
.arc.pg:has(.g3) .mg-cash{position:absolute;left:6px;right:6px;top:5px;z-index:14;margin:0;gap:5px;pointer-events:none}
.arc.pg:has(.g3) .mg-c{padding:1px 6px;font-size:.64rem;border-bottom-width:3px;opacity:.95;line-height:1.1}
.arc.pg:has(.g3) .mg-c .mav{width:18px;height:18px;line-height:14px;font-size:11px}
.arc.pg:has(.g3) .g3{flex:1;min-height:0;width:100%;aspect-ratio:auto;margin:0;border:0;border-radius:0;box-shadow:none;perspective-origin:50% 42%;touch-action:none}
.arc.pg:has(.g3) .pg-ctl{position:absolute;left:0;right:0;bottom:4px;z-index:14;justify-content:center;padding:0 8px;gap:8px;pointer-events:none}
.arc.pg:has(.g3) .pg-st{flex:none;text-align:center;font-size:.8rem;line-height:1.2;color:#fff;background:#000a;border-radius:12px;padding:3px 16px;text-shadow:0 1px 2px #000}
.arc.pg:has(.g3) .pg-st small{display:block;font-size:.68rem;font-weight:700;opacity:.9}
html.dark .arc.pg:has(.g3) .pg-st{color:#fff}
.mg-dec{bottom:44px!important}
body:has(.arc.pg .g3){overflow:hidden!important;overscroll-behavior:none}
.pg-throw [data-roll],.pg-throw .pg-dice{display:none!important}
.dc{display:none!important}
.thr{position:absolute;inset:0;z-index:12;pointer-events:none;overflow:hidden}
.td{position:absolute;left:0;top:0;width:var(--ds,44px);height:var(--ds,44px);margin:calc(var(--ds,44px)/-2) 0 0 calc(var(--ds,44px)/-2);opacity:0;perspective:560px;will-change:transform}
.td.on{opacity:1}
.td .sd{position:absolute;left:2%;top:58%;width:96%;height:52%;border-radius:50%;background:radial-gradient(#0009,#0000 68%)}
.td .lf{position:absolute;inset:0;transform-style:preserve-3d}
.td .tcb{position:absolute;inset:0;transform-style:preserve-3d;will-change:transform}
.tf,.tc{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden}
.tf{border-radius:calc(var(--ds,44px)*.22);background:linear-gradient(145deg,#fffefb 0%,#f3f1ea 55%,#e2e0d8 100%);display:grid;grid:repeat(3,1fr)/repeat(3,1fr);padding:calc(var(--ds,44px)*.14);box-shadow:inset 0 0 0 calc(var(--ds,44px)*.012) rgba(120,108,90,.28),inset 0 calc(var(--ds,44px)*-.04) calc(var(--ds,44px)*.08) rgba(120,105,80,.22),inset 0 calc(var(--ds,44px)*.03) calc(var(--ds,44px)*.05) rgba(255,255,255,.9)}
.tc{inset:4.5%;background:#e6e3db}
.tf::after,.tc::after{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:linear-gradient(135deg,rgba(255,255,255,var(--hl,0)) 0%,rgba(255,255,255,0) 50%),rgba(38,48,92,var(--sh,.12))}
.tf span{margin:auto;width:80%;aspect-ratio:1;border-radius:50%}
.tf span.p{background:radial-gradient(circle at 38% 32%,#4b4b4b 0,#141414 45%,#000 100%);box-shadow:inset 0 calc(var(--ds,44px)*.012) calc(var(--ds,44px)*.02) rgba(255,255,255,.16),0 0 0 calc(var(--ds,44px)*.01) rgba(0,0,0,.14)}
.tf.a1 span.p{width:108%;background:radial-gradient(circle at 38% 32%,#ff9a8f 0,#e82a2a 45%,#a40d0d 100%)}
.td.fin .tf:not(.rtop),.td.fin .tc{filter:brightness(.74) saturate(.85)}.td.fin .tf.rtop{filter:brightness(1.04)}
.tf.a1{transform:translateZ(calc(var(--ds,44px)/2))}.tf.a6{transform:rotateY(180deg) translateZ(calc(var(--ds,44px)/2))}.tf.a2{transform:rotateY(90deg) translateZ(calc(var(--ds,44px)/2))}.tf.a5{transform:rotateY(-90deg) translateZ(calc(var(--ds,44px)/2))}.tf.a3{transform:rotateX(90deg) translateZ(calc(var(--ds,44px)/2))}.tf.a4{transform:rotateX(-90deg) translateZ(calc(var(--ds,44px)/2))}
.tc.a1{transform:translateZ(calc(var(--ds,44px)*.455))}.tc.a6{transform:rotateY(180deg) translateZ(calc(var(--ds,44px)*.455))}.tc.a2{transform:rotateY(90deg) translateZ(calc(var(--ds,44px)*.455))}.tc.a5{transform:rotateY(-90deg) translateZ(calc(var(--ds,44px)*.455))}.tc.a3{transform:rotateX(90deg) translateZ(calc(var(--ds,44px)*.455))}.tc.a4{transform:rotateX(-90deg) translateZ(calc(var(--ds,44px)*.455))}
.thr-h{position:absolute;left:50%;bottom:50px;transform:translateX(-50%);z-index:13;background:#000a;color:#fde047;font:800 .78rem var(--font-head);padding:3px 12px;border-radius:99px;white-space:nowrap;opacity:0;transition:opacity .25s;pointer-events:none}
.thr-h.on{opacity:1;animation:thrH 1.4s ease-in-out infinite}
@keyframes thrH{50%{transform:translateX(-50%) translateY(-4px)}}
/* ===== Halus: kamera digerakkan JS (satu transform), awan pakai transform, dadu diam di layar ===== */
.g3{transition:none!important}
.g3-cam{backface-visibility:hidden}
.g3-sky .cl{animation-name:g3Cl2}
.cl.c1{--e:722%}.cl.c2{--e:1083%}.cl.c3{--e:929%}
@keyframes g3Cl2{to{transform:translate3d(var(--e),0,0)}}
.td.rdy .sd{animation:tdRdy 1.4s ease-in-out infinite}
@keyframes tdRdy{50%{opacity:.35;transform:scale(1.15)}}
.mtk.walk,.mtk.walk .bi{transition:none}
`;
  function buildMono(host, X) {
    if (!document.getElementById('mg-css')) { const s = document.createElement('style'); s.id = 'mg-css'; s.textContent = MG_CSS; document.head.appendChild(s); }
    const H = 1.6, W = '#fff1d0', P = i => { let c, r; if (i <= 10) { c = 10 - i; r = 10; } else if (i <= 20) { c = 0; r = 20 - i; } else if (i <= 30) { c = i - 20; r = 0; } else { c = 10; r = i - 30; } return [c * 9.0909 + 4.545, r * 9.0909 + 4.545]; };
    const OF = [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]], DF = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };
    const bx = (x, y, z, w, d, h, c, cls, tp) => '<div class="bx ' + (cls || '') + '" style="--x:' + x + ';--y:' + y + ';--z:' + z + ';--w:' + w + ';--d:' + d + ';--h:' + h + ';--c:' + c + '"><i class="tp">' + (tp || '') + '</i><i class="fr"></i><i class="rt"></i><i class="lf"></i><i class="bk"></i></div>';
    const tree = (x, y) => bx(x, y, 0, .9, .9, 2, '#92400e') + bx(x - 1, y - 1, 2, 2.9, 2.9, 2.4, '#16a34a') + bx(x - .4, y - .4, 4.4, 1.7, 1.7, 1.4, '#4ade80');
    const hs = (x, y) => bx(x, y, H, 2.2, 2.2, 1.6, '#22c55e', 'win') + bx(x - .25, y - .25, H + 1.6, 2.7, 2.7, .5, '#15803d');
    const bld = (ty, o, l) => ty !== 'p' ? bx(6.9, 1, H, .35, .35, 3.4, '#475569') + bx(7.2, 1.05, H + 2, 2.1, .15, 1.3, o) + bx(1.4, 4, H, 5, 3.6, 1.6, '#e2e8f0', 'win') + bx(1.2, 3.8, H + 1.6, 5.4, 4, .6, o)
      : l === 0 ? bx(4.3, 4.3, H, .35, .35, 3.4, '#475569') + bx(4.65, 4.35, H + 1.9, 2.3, .15, 1.4, o)
      : bx(.9, .9, H, .3, .3, 2.6, '#475569') + bx(1.2, .95, H + 1.5, 1.7, .12, 1.1, o) + (l === 1 ? hs(3.4, 5.4) : l === 2 ? hs(1.8, 5.4) + hs(5, 5.4) : bx(2.3, 4.5, H, 4.8, 3.6, 3.4, '#ef4444', 'win') + bx(2, 4.2, H + 3.4, 5.4, 4.2, .7, '#b91c1c') + bx(3.6, 5.2, H + 4.1, 1.6, 1.6, 1.2, '#fde047'));
    /* ---- Map isometrik ala Monopoly GO ---- */
    const MAPS3 = [['beach', 'Pantai', '🏖️'], ['temple', 'Kuil', '🏛️'], ['city', 'Kota', '🏙️']];
    const palm = (x, y) => bx(x, y, 0, 1, 1, 6, '#a16207') + bx(x - 3.2, y - .5, 6, 7.4, 2, .5, '#16a34a', 'sx') + bx(x - .5, y - 3.2, 6, 2, 7.4, .5, '#22c55e', 'sx') + bx(x - 2, y - 2, 6.5, 5, 5, .5, '#4ade80', 'sx') + bx(x - .2, y - .2, 5.2, 1.4, 1.4, .8, '#7c2d12', 'sx');
    const umb = (x, y, c) => bx(x, y, 0, .4, .4, 4, '#e5e7eb', 'sx') + bx(x - 2.4, y - 2.4, 4, 5.2, 5.2, .7, c, 'sx') + bx(x + 3.2, y, 0, 3, 1.4, 1, '#f8fafc', 'sx');
    const boat = (x, y) => bx(x, y, .3, 7, 3, 1.3, '#fbcfe8', 'sx') + bx(x + 1, y + .6, 1.6, 4, 1.8, .9, '#f9a8d4', 'sx') + bx(x + 3.3, y + 1.3, 2.5, .35, .35, 4, '#e2e8f0', 'sx');
    const car = (x, y, c) => bx(x, y, .3, 6, 3, 1.6, c, 'sx') + bx(x + 1.4, y + .3, 1.9, 3, 2.4, 1.2, '#fde68a', 'win sx');
    const tower = (x, y, w, d, hh, c) => bx(x, y, 0, w, d, hh, c, 'win') + bx(x - .4, y - .4, hh, w + .8, d + .8, .8, '#e2e8f0');
    const tree2 = (x, y, c) => bx(x, y, 0, .9, .9, 2, '#92400e', 'sx') + bx(x - 1.2, y - 1.2, 2, 3.3, 3.3, 2.6, c, 'sx') + bx(x - .5, y - .5, 4.6, 1.9, 1.9, 1.2, c, 'sx');
    const stairs = (x, y, c) => [0, 1, 2, 3].map(k => bx(x + k * 1.6, y + k * 1.6, 0, 20 - k * 3.2, 20 - k * 3.2, (k + 1) * 1.5, c, 'sx')).join('');
    const turret = (x, y) => bx(x, y, 0, 10, 10, 10, '#e2b57a', 'win') + bx(x - 1, y - 1, 10, 12, 12, 1.5, '#14b8a6') + bx(x + 3, y + 3, 11.5, 4, 4, 3, '#0d9488');
    function scene(k) {
      const Pm = { beach: ['#f6d9bd', '#f3bccb', '#f5b0c2'], temple: ['#6cc84a', '#d6aa66', '#e8cd96'], city: ['#5f6874', '#c6cdd7', '#b9c2ce'] }[k];
      let t = bx(-70, -70, -3, 240, 240, 3, Pm[0], 'g0') + bx(-16, -16, 0, 132, 132, .3, Pm[2], 'g0') + bx(-3.5, -3.5, 0, 107, 107, .6, Pm[1], 'g0');
      if (k === 'beach') {
        t += bx(-70, -40, 0, 50, 170, .35, '#25b7cc', 'sea') + bx(-21, -40, 0, 3, 170, .38, '#c4f3f6', 'g0') + boat(-52, 14) + boat(-44, 78) + boat(-58, 46);
        [[-9, 14], [-9, 62], [109, 20], [110, 74], [40, -9], [76, 109]].forEach(q => t += palm(q[0], q[1]));
        t += car(-11, 38, '#facc15') + car(112, 52, '#fb7185');
        [[124, 96, '#f97316'], [133, 80, '#ef4444'], [128, 112, '#3b82f6'], [118, 124, '#f97316'], [140, 100, '#3b82f6']].forEach(q => t += umb(q[0], q[1], q[2]));
        t += tower(118, -34, 16, 16, 22, '#2fc26b') + tower(136, -20, 14, 14, 15, '#f9a8d4') + tower(112, -48, 12, 12, 12, '#84cc16') + tower(-40, 120, 14, 14, 12, '#fdba74');
      } else if (k === 'temple') {
        t += stairs(-34, -34, '#c98f4a') + stairs(114, -34, '#c98f4a') + stairs(-34, 114, '#c98f4a') + turret(-30, 108) + turret(118, 108) + turret(-30, -34) + turret(118, -34);
        [[-9, 30], [-9, 70], [108, 30], [108, 70], [30, -9], [70, 108]].forEach(q => t += tree2(q[0], q[1], '#16a34a'));
        t += bx(-14, 40, 0, 6, 20, 2.2, '#c98f4a', 'sx') + bx(108, 40, 0, 6, 20, 2.2, '#c98f4a', 'sx') + bx(40, -14, 0, 20, 6, 2.2, '#c98f4a', 'sx') + bx(40, 108, 0, 20, 6, 2.2, '#c98f4a', 'sx');
        t += bx(-60, 20, 0, 30, 30, 1, '#8fdc5b', 'sx') + bx(130, 40, 0, 30, 30, 1, '#8fdc5b', 'sx');
      } else {
        t += bx(-70, 44, 0, 240, 18, .2, '#4b5563', 'g0') + bx(44, -70, 0, 18, 240, .2, '#4b5563', 'g0');
        for (let q = -60; q < 170; q += 14) t += bx(q, 52.6, .2, 7, 1.2, .08, '#e5e7eb', 'sx') + bx(52.6, q, .2, 1.2, 7, .08, '#e5e7eb', 'sx');
        t += tower(-46, -46, 18, 18, 26, '#a8553a') + tower(-22, -48, 14, 14, 18, '#2a8a8a') + tower(118, -44, 18, 18, 22, '#3b6fb0') + tower(140, -26, 14, 14, 14, '#c2703a');
        t += tower(-46, 118, 18, 18, 20, '#3b6fb0') + tower(-22, 130, 14, 14, 15, '#a8553a') + tower(122, 120, 18, 18, 24, '#2a8a8a');
        t += bx(-34, -34, 0, 10, 10, 6, '#d4a017') + bx(-32, -32, 6, 6, 6, 8, '#f5c542') + bx(-30.5, -30.5, 14, 3, 3, 6, '#f5c542') + bx(-29.5, -29.5, 20, .8, .8, 5, '#ef4444');
        [[-9, 20], [-9, 76], [108, 22], [108, 78], [20, -9], [78, 108]].forEach(q => t += tree2(q[0], q[1], '#f97316'));
        t += car(-12, 56, '#facc15') + car(30, 112, '#facc15') + car(112, 30, '#e5e7eb');
      }
      return t;
    }
    const SIDE = i => i % 10 === 0 ? 0 : i < 10 ? 0 : i < 20 ? 90 : i < 30 ? 180 : 270;
    const tileHtml = (t, i) => {
      const ty = t[1], ic = MTI[i] || MICON[ty], band = t[3] ? '<b class="bd" style="background:' + t[3] + '"></b>' : '';
      const body = ty === 'p' ? '<span class="nm">' + t[0] + '</span><span class="pr">$' + t[2] + '</span>' : '<span class="ic">' + ic + '</span><span class="lb">' + t[0] + (t[2] && ty !== 't' ? ' $' + t[2] : t[2] ? ' $' + t[2] : '') + '</span>';
      return '<div class="ti" style="transform:rotate(' + SIDE(i) + 'deg)">' + band + body + '<em class="ow"></em></div>';
    };
    const MAPK = 'rtyn-mono-map3'; let mapK = 'beach'; try { const q = localStorage.getItem(MAPK); if (MAPS3.some(m => m[0] === q)) mapK = q; } catch (e) { }
    let h = '<div class="g3-sky"><i class="sun"></i><i class="cl c1"></i><i class="cl c2"></i><i class="cl c3"></i></div><div class="g3-cam"><div class="g3-bd" data-bd>';
    h += '<div class="scn" data-scn></div>';
    MT.forEach((t, i) => { const p = P(i);
      h += bx((p[0] - 4.545).toFixed(2), (p[1] - 4.545).toFixed(2), 0, 9.09, 9.09, H, '#e8e0bf', 'tl k-' + (t[4] || t[1]) + '" data-i="' + i + '', tileHtml(t, i)) + '<div class="bl" data-b="' + i + '" style="left:' + (p[0] - 4.545) + '%;top:' + (p[1] - 4.545) + '%"></div>'; });
    h += bx(21, 21, 0, 58, 58, .8, '#4aa35c', 'pl', '<div style="text-align:center"><div class="mg-ban">MONOPOLI GO</div><div class="mg-rd" data-rd style="display:none"></div></div>');
    h += bx(44, 22, .8, 12, 10, 4, '#f1f5f9', 'win') + bx(43, 21, 4.8, 14, 12, .8, '#38bdf8') + bx(48, 25, 5.6, 4, 4, 2, '#e0f2fe', 'win');
    h += bx(41, 70, .8, 17, 12, .7, '#f1f5f9') + bx(42, 71, 1.5, 15, 10, .9, '#f97316', 'dk', '?');
    h += [[43, 60], [58, 60]].map((q, k) => '<div class="dc" style="left:' + q[0] + '%;top:' + q[1] + '%"><div class="dj" data-dj><div class="cb" data-cb="' + k + '">' + [1, 2, 3, 4, 5, 6].map(n => '<div class="cf f' + n + '">' + Array.from({ length: 9 }, (_, i) => '<span' + (PIPS[n].includes(i) ? ' class="p"' : '') + '></span>').join('') + '</div>').join('') + '</div></div></div>').join('');
    h += '</div></div><div class="g3-cards" data-kc><div class="kt" data-kt></div><div class="kr" data-kr></div></div><div class="mg-pn" data-pn></div><div class="mg-dec" data-dec></div><div class="thr" data-thr>' + [0, 1].map(k => '<div class="td" data-td="' + k + '"><i class="sd"></i><div class="lf"><div class="tcb">' + [1, 2, 3, 4, 5, 6].map(n => '<div class="tc a' + n + '"></div><div class="tf a' + n + '">' + Array.from({ length: 9 }, (_, i) => '<span' + (PIPS[n].includes(i) ? ' class="p"' : '') + '></span>').join('') + '</div>').join('') + '</div></div></div>').join('') + '</div><div class="thr-h" data-th>🎲 Geser lalu lepas dadu untuk melempar</div>';
    host.innerHTML = '<div class="mg-cash" data-cs></div><div class="g3" data-sc>' + h + '</div>';
    const $q = s => host.querySelector(s), sc = $q('[data-sc]'), bd = $q('[data-bd]'), cs = $q('[data-cs]'), dec = $q('[data-dec]'), pn = $q('[data-pn]'), rd = $q('[data-rd]'), kc = $q('[data-kc]'), kt = $q('[data-kt]'), kr = $q('[data-kr]'), cbs = host.querySelectorAll('[data-cb]'), djs = host.querySelectorAll('[data-dj]');
    dec.onclick = e => { const b = e.target.closest('[data-o]'); if (b) X.pick(+b.dataset.o); };
    const scn = $q('[data-scn]');
    { const S0 = X.S && X.S(); mapK = (S0 && MAPS3.some(m => m[0] === S0.mp)) ? S0.mp : MAPS3[Math.floor(Math.random() * MAPS3.length)][0]; }
    const applyMap = () => { sc.dataset.map = mapK; scn.innerHTML = scene(mapK); };
    applyMap();
    const cam3 = $q('.g3-cam'), thr = $q('[data-thr]'), thH = $q('[data-th]'), TD = Array.from(thr.querySelectorAll('.td'));
    /* Dadu 3D yang dilempar dengan gestur: tahan, geser, lepas. Dadu terbang, memantul, berguling lalu berhenti sesuai hasil. */
    /* Kamera ala "lihat seluruh papan": papan diproyeksikan (sama seperti CSS: translate > rotateX > rotateZ > scale + perspective) lalu skala & geser
       dicari agar SELURUH papan (termasuk petak Start di bawah) muat di antara bar atas (saldo) dan banner giliran di bawah. */
    let fitC = null, Sb = 0, tk = null, tp = [], cw = null, home = { tx: 0, ty: 0, s: .74 };
    /* Kamera: satu transform pada .g3-cam yang ditulis JS tiap frame dengan pegas teredam kritis (smooth-damp).
       Tidak ada transisi CSS / custom property yang diwariskan, jadi tidak ada recalc style ribuan elemen -> gerak halus tanpa patah. */
    const CM = { x: 0, y: 0, s: .74, vx: 0, vy: 0, vs: 0, tx: 0, ty: 0, ts: .74, stp: .5, sts: .7, raf: 0, last: 0, on: false, rx: 54 };
    let diceCam = null; /* diisi DICE: dipanggil tiap kamera bergerak supaya dadu tetap menempel di titik papannya */
    const camPaint = () => { cam3.style.transform = 'translate3d(' + (CM.x / 100 * Sb).toFixed(2) + 'px,' + (CM.y / 100 * Sb).toFixed(2) + 'px,0) rotateX(' + CM.rx + 'deg) rotateZ(45deg) scale(' + CM.s.toFixed(4) + ')'; if (diceCam) diceCam(); };
    const smD = (c, t, v, st, dt) => { const om = 2 / st, x = om * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), ch = c - t, tm = (v + om * ch) * dt; return [t + (ch + tm) * e, (v - om * tm) * e]; };
    function camLoop(now) {
      CM.raf = 0; const dt = Math.min(.05, Math.max(.001, (now - (CM.last || now - 16)) / 1000)); CM.last = now;
      let r = smD(CM.x, CM.tx, CM.vx, CM.stp, dt); CM.x = r[0]; CM.vx = r[1];
      r = smD(CM.y, CM.ty, CM.vy, CM.stp, dt); CM.y = r[0]; CM.vy = r[1];
      r = smD(CM.s, CM.ts, CM.vs, CM.sts, dt); CM.s = r[0]; CM.vs = r[1];
      if (Math.abs(CM.x - CM.tx) < .01 && Math.abs(CM.y - CM.ty) < .01 && Math.abs(CM.s - CM.ts) < .0002 && Math.abs(CM.vx) + Math.abs(CM.vy) < .02 && Math.abs(CM.vs) < .0005) { CM.x = CM.tx; CM.y = CM.ty; CM.s = CM.ts; CM.vx = CM.vy = CM.vs = 0; camPaint(); CM.last = 0; return; }
      camPaint(); CM.raf = requestAnimationFrame(camLoop);
    }
    /* t = { tx, ty, s } target kamera; imm = langsung tanpa animasi; stp/sts = waktu haluskan geser/zoom (detik) */
    function camGo(t, imm, stp, sts) {
      CM.tx = t.tx; CM.ty = t.ty; CM.ts = t.s; CM.stp = stp || .55; CM.sts = sts || stp || .7;
      if (imm || !CM.on) { CM.on = true; CM.x = CM.tx; CM.y = CM.ty; CM.s = CM.ts; CM.vx = CM.vy = CM.vs = 0; camPaint(); return; }
      if (!CM.raf) { CM.last = 0; CM.raf = requestAnimationFrame(camLoop); }
    }
    function fitCam() {
      const Wc = sc.clientWidth, Hc = sc.clientHeight; if (!Wc || !Hc) return;
      const cs0 = getComputedStyle(sc), S = Math.min(Wc * .96, Hc * 1.42), RX = (parseFloat(cs0.getPropertyValue('--rx')) || 54) * Math.PI / 180, RZ = Math.PI / 4;
      const pp = parseFloat(cs0.perspective) || 1100, po = (cs0.perspectiveOrigin || '').split(' ').map(parseFloat), ox = isNaN(po[0]) ? Wc / 2 : po[0], oy = isNaN(po[1]) ? Hc * .42 : po[1];
      const r = sc.getBoundingClientRect(), ky = r.height / Hc || 1; let top = Hc * .08, lo = Hc * .93;
      try { const b1 = cs.getBoundingClientRect(); if (b1.height) top = Math.max(top, (b1.bottom - r.top) / ky + 6); } catch (e) { }
      try { const ar = sc.closest('.arc'), ct = ar && ar.querySelector('.pg-ctl'); if (ct) { const b2 = ct.getBoundingClientRect(); if (b2.height) lo = Math.min(lo, (b2.top - r.top) / ky - 8); } } catch (e) { }
      if (lo - top < Hc * .4) { top = Hc * .08; lo = Hc * .93; }
      const proj = (u, v, scl, ty) => { const a = u * scl, b = v * scl, x1 = a * Math.cos(RZ) - b * Math.sin(RZ), y1 = a * Math.sin(RZ) + b * Math.cos(RZ), y2 = y1 * Math.cos(RX), z2 = y1 * Math.sin(RX), X = Wc / 2 + x1, Y = Hc / 2 + y2 + ty * S, k = pp / Math.max(60, pp - z2); return [ox + (X - ox) * k, oy + (Y - oy) * k]; };
      const h = S * .49, cor = [[-h, -h], [h, -h], [h, h], [-h, h]];
      let best = null;
      for (let scl = .95; scl >= .3; scl -= .01) {
        let ty = 0, bb;
        for (let it = 0; it < 4; it++) { const pts = cor.map(c => proj(c[0], c[1], scl, ty)), ys = pts.map(q => q[1]), xs = pts.map(q => q[0]); bb = { t: Math.min.apply(0, ys), b: Math.max.apply(0, ys), l: Math.min.apply(0, xs), r: Math.max.apply(0, xs) }; ty += ((top + lo) / 2 - (bb.t + bb.b) / 2) / S; }
        if (bb.b - bb.t <= lo - top + 1 && bb.r - bb.l <= Wc - 10) { best = { scl, ty, bh: bb.b - bb.t }; break; }
      }
      if (!best) best = { scl: .5, ty: 0, bh: lo - top };
      const c = proj(0, 0, best.scl, best.ty);
      const pj = (u, v, scl, txp, typ) => { const a = u * scl, b = v * scl, x1 = a * Math.cos(RZ) - b * Math.sin(RZ), y1 = a * Math.sin(RZ) + b * Math.cos(RZ), y2 = y1 * Math.cos(RX), z2 = y1 * Math.sin(RX), X = Wc / 2 + x1 + txp / 100 * S, Y = Hc / 2 + y2 + typ / 100 * S, k = pp / Math.max(60, pp - z2); return [ox + (X - ox) * k, oy + (Y - oy) * k, k]; };
      /* titik tanah tempat dadu berada (u=v mengarah ke Start): dadu "menempel" di papan sehingga ikut bergerak bersama papan saat kamera bergeser */
      const wantY = c[1] + best.bh * .16; let l0 = 0, h0 = S * .5;
      for (let it = 0; it < 24; it++) { const mid = (l0 + h0) / 2; if (pj(mid, mid, best.scl, 0, best.ty * 100)[1] < wantY) l0 = mid; else h0 = mid; }
      const anc = (l0 + h0) / 2;
      /* titik dadu: di tengah papan, agak turun ke arah Start (sekitar 16% tinggi papan di bawah pusat), seperti gambar referensi */
      fitC = { sc: +best.scl.toFixed(3), ty: +(best.ty * 100).toFixed(2), cx: c[0], cy: c[1] + best.bh * .16, pj, anc, k0: pj(anc, anc, best.scl, 0, best.ty * 100)[2], g: { S, RX, RZ, pp, ox, oy, Wc, Hc, tgy: (top + lo) / 2, top, lo } };
      CM.rx = (parseFloat(cs0.getPropertyValue('--rx')) || 54); home = { tx: 0, ty: fitC.ty, s: fitC.sc }; Sb = S;
      if (!cw) camGo(home, !CM.on, .5, .6);
    }
    const DICE = (() => {
      let AH = null, W = 0, H = 0, ds = 44, raf = 0, drag = null, sT = 0, minT = 0, hT = 0, HX = 0, HY = 0;
      /* ---- Rotasi benda tegar (quaternion [x,y,z,w]): putaran halus tanpa gimbal/patah, lalu mendarat tepat di angka hasil ---- */
      const RAD = Math.PI / 180, NL = [null, [0, 0, 1], [1, 0, 0], [0, -1, 0], [0, 1, 0], [-1, 0, 0], [0, 0, -1]], LT = [-.42, -.72, .55];
      const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
      const qn = q => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
      const qa = (x, y, z, r) => { const s = Math.sin(r / 2); return [x * s, y * s, z * s, Math.cos(r / 2)]; };
      const qx = a => qa(1, 0, 0, a * RAD), qy = a => qa(0, 1, 0, a * RAD), qz = a => qa(0, 0, 1, a * RAD);
      const qd = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
      const qs = (a, b, t) => { let d = qd(a, b); if (d < 0) { b = [-b[0], -b[1], -b[2], -b[3]]; d = -d; } if (d > .9995) return qn([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t]); const th = Math.acos(d), s = Math.sin(th), k0 = Math.sin((1 - t) * th) / s, k1 = Math.sin(t * th) / s; return [a[0] * k0 + b[0] * k1, a[1] * k0 + b[1] * k1, a[2] * k0 + b[2] * k1, a[3] * k0 + b[3] * k1]; };
      const qM = q => { const x = q[0], y = q[1], z = q[2], w = q[3]; return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]; };
      const QR = qm(qx(-28), qy(-32));
      const QT = qm(qx(-64), qy(-26));            /* pose dadu diam di papan: dilihat dari atas, sisi ATAS dominan -> hanya angka di atas yang dihitung */
      const clrFin = d => { d.e.classList.remove('fin'); d.fc.forEach(a => a.forEach(el => el.classList.remove('rtop'))); };            /* pose siap lempar / pose lihat: sisi depan, atas & samping terlihat (seperti di GIF) */
      const RS0 = .6;                                  /* ukuran dadu di papan pada zoom awal; selanjutnya ikut skala papan (RS0 x zoom kamera) */
      /* Titik dadu = satu titik TETAP di permukaan papan (dunia), bukan titik layar. Posisi layar dihitung dari kamera saat ini
         (geser + zoom + perspektif yang sama dengan CSS .g3-cam), jadi saat kamera mengikuti pion dadu tetap diam di papan:
         ikut bergeser, mengecil/membesar bersama papan, dan tidak pernah "mengikuti" kamera. Pada kamera awal hasilnya persis (HX,HY). */
      const anchor = () => {
        const g = fitC; if (!g || !AH) return { x: HX, y: HY, f: 1 };
        const a = g.pj(g.anc, g.anc, CM.s, CM.x, CM.y), f = Math.max(.4, Math.min(2, (a[2] * CM.s) / (AH[2] * g.sc)));
        return { x: a[0] + (HX - AH[0]) * f, y: a[1] + (HY - AH[1]) * f, f };
      };
      const RSf = () => RS0 * anchor().f;
      const D = TD.map((e, k) => ({ e, k, lf: e.querySelector('.lf'), cb: e.querySelector('.tcb'), sd: e.querySelector('.sd'), fc: [1, 2, 3, 4, 5, 6].map(n => e.querySelectorAll('.a' + n)), fs: [], x: 0, y: 0, z: 0, q: QR, w: [0, 0, 0], bl: 0, bs: '', st: 'hide', last: 0, s: RSf(), tx: 0, ty: 0, tz: 0, qrest: QR }));
      /* Dadu DIAM di satu titik tetap pada PAPAN (lihat anchor): kamera yang bergeser/zoom mengikuti pion membawa dadu bersama papan. */
      const rest = k => { const A = anchor(); return [A.x + (k ? 1 : -1) * ds * .4 * A.f, A.y + (k ? .08 : -.08) * ds * A.f]; };
      const busy = () => D.some(d => d.st !== 'still' && d.st !== 'hide');
      const randW = () => { let x, y, z, l; do { x = Math.random() * 2 - 1; y = Math.random() * 2 - 1; z = Math.random() * 2 - 1; l = x * x + y * y + z * z; } while (l > 1 || l < .06); l = Math.sqrt(l); const m = .011 + Math.random() * .006; return [x / l * m, y / l * m, z / l * m]; };
      const wlen = d => Math.hypot(d.w[0], d.w[1], d.w[2]);
      const spin = (d, dt, k) => { const m = wlen(d); if (m < 1e-6) return; d.q = qn(qm(qa(d.w[0] / m, d.w[1] / m, d.w[2] / m, m * dt * (k == null ? 1 : k)), d.q)); };
      /* batas atas/bawah area scene yang benar-benar terlihat di layar (koordinat scene); di-cache supaya tidak memaksa layout tiap frame */
      let vC = { t: 0, b: 0 }, vT = -1e9;
      const vis = force => {
        const now = performance.now(); if (!force && now - vT < 600) return vC; vT = now; vC = { t: 0, b: H || sc.clientHeight || 0 };
        try { const r = sc.getBoundingClientRect(), cw = sc.clientWidth || 1, ch = sc.clientHeight || 1, kx = r.width / cw, ky = r.height / ch;
          if (ky > 0 && Math.abs(kx - ky) < .06) { vC.t = Math.max(0, Math.min(ch * .4, -r.top / ky)); vC.b = Math.min(ch, Math.max(ch * .6, (innerHeight - r.top) / ky)); } } catch (e) { }
        return vC;
      };
      const visTop = () => vis().t;
      const paint = d => {
        if (d.z > 0 && (d.st === 'fly' || d.st === 'settle' || d.st === 'move' || d.st === 'drag')) { const lim = visTop() + ds * .85; if (d.y - d.z < lim) d.z = Math.max(0, d.y - lim); }
        d.e.style.transform = 'translate3d(' + d.x.toFixed(1) + 'px,' + d.y.toFixed(1) + 'px,0) scale(' + (d.s == null ? RSf() : d.s).toFixed(3) + ')';
        d.lf.style.transform = 'translate3d(0,' + (-d.z).toFixed(1) + 'px,0)';
        { const sk = Math.round(d.z / ds * 8); if (d.sk !== sk) { d.sk = sk; d.sd.style.transform = 'scale(' + Math.max(.55, 1 - d.z / (ds * 5)).toFixed(2) + ')'; d.sd.style.opacity = Math.max(.3, .9 - d.z / (ds * 4)).toFixed(2); } }
        const R = qM(d.q);
        d.cb.style.transform = 'matrix3d(' + R[0].toFixed(4) + ',' + R[3].toFixed(4) + ',' + R[6].toFixed(4) + ',0,' + R[1].toFixed(4) + ',' + R[4].toFixed(4) + ',' + R[7].toFixed(4) + ',0,' + R[2].toFixed(4) + ',' + R[5].toFixed(4) + ',' + R[8].toFixed(4) + ',0,0,0,0,1)';
        /* cahaya per sisi ikut berputar -> sisi menghadap cahaya terang, sisi membelakangi lebih gelap */
        const lowQ = sc.classList.contains('q-low'), mv = d.st === 'fly' || d.st === 'tumble' || d.st === 'drag' || d.st === 'move';
        if (!(lowQ && d.fs.length) && (!mv || (d.fn = (d.fn || 0) + 1) % 3 === 1)) for (let n = 1; n <= 6; n++) {
          const v = NL[n], wz = R[6] * v[0] + R[7] * v[1] + R[8] * v[2]; if (wz < -.08) continue;
          const wx = R[0] * v[0] + R[1] * v[1] + R[2] * v[2], wy = R[3] * v[0] + R[4] * v[1] + R[5] * v[2], dp = wx * LT[0] + wy * LT[1] + wz * LT[2];
          const sh = (Math.round(Math.max(0, Math.min(.42, (.8 - dp) * .4)) * 30) / 30).toFixed(2), hl = (Math.round(Math.max(0, Math.min(.5, (dp - .5) * 1.2)) * 16) / 16).toFixed(2), key = sh + '|' + hl;
          if (d.fs[n] !== key) { d.fs[n] = key; d.fc[n - 1].forEach(el => { el.style.setProperty('--sh', sh); el.style.setProperty('--hl', hl); }); }
        }
      };
      const dims = () => {
        W = sc.clientWidth; H = sc.clientHeight; if (!W || !H) return false;
        ds = Math.max(30, Math.min(68, Math.round(Math.min(W, H) * .105))); sc.style.setProperty('--ds', ds + 'px');
        const S = Math.min(W * .96, H * 1.42), g = fitC && fitC.g;
        cam3.style.left = '50%'; cam3.style.top = '50%'; cam3.style.width = S + 'px'; cam3.style.height = S + 'px'; cam3.style.margin = (-S / 2) + 'px 0 0 ' + (-S / 2) + 'px';
        sc.style.setProperty('--u', (S / 100) + 'px');
        HX = W / 2; HY = g ? g.top + (g.lo - g.top) * .56 : H * .56;
        AH = fitC ? fitC.pj(fitC.anc, fitC.anc, fitC.sc, 0, fitC.ty) : null;
        D.forEach(d => { if (d.st === 'still') { const q = rest(d.k); d.x = q[0]; d.y = q[1]; paint(d); } });
        return true;
      };
      const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
      function loop(now) {
        raf = 0; let live = false;
        D.forEach(d => {
          const dt = Math.min(40, now - (d.last || now)); d.last = now;
          if (d.st === 'fly') {
            live = true; const t = now - d.t0; if (t < 0) return;
            /* satu lintasan kontinu: loncat tinggi lalu memantul 4x (tinggi pantulan mengecil), putaran melambat halus */
            { const q = rest(d.k); d.x1 = q[0]; d.y1 = q[1]; }
            const p = Math.min(1, t / d.T), e = 1 - Math.pow(1 - p, 2.2);
            d.x = d.x0 + (d.x1 - d.x0) * e; d.y = d.y0 + (d.y1 - d.y0) * e; d.s = d.s0 + (RSf() - d.s0) * e;
            let z = 0, a0 = 0;
            for (let i = 0; i < d.sg.length; i++) { const sgm = d.sg[i]; if (p <= sgm[0]) { const u = (p - a0) / (sgm[0] - a0); z = 4 * sgm[1] * u * (1 - u); if (i === 0) z += d.z0 * (1 - u); break; } a0 = sgm[0]; }
            d.z = z;
            while (d.bi < d.sg.length && p >= d.sg[d.bi][0]) { if (d.bi < 3) X.snd('dice'); d.bi++; }
            const rk = 1 - .7 * p; spin(d, dt, rk); d.bl = wlen(d) * rk * ds * 2.4;
            if (p >= 1) { d.st = 'tumble'; d.s = RSf(); d.tu = now; d.z = 0; d.x = d.x1; d.y = d.y1; d.w = d.w.map(v => v * .3); }
            paint(d);
          } else if (d.st === 'tumble') {
            live = true; { const q = rest(d.k); d.x = q[0]; d.y = q[1]; d.s = RSf(); } const m = wlen(d); if (m > .0035) { const f = Math.max(Math.exp(-dt / 650), .0035 / m); d.w = d.w.map(v => v * f); }
            spin(d, dt); d.bl = wlen(d) * ds * 2.4; paint(d);
            if (now - d.tu > 7000) { d.st = 'still'; d.at = 'rest'; d.s = RSf(); d.bl = 0; d.qrest = d.q; paint(d); }
          } else if (d.st === 'settle') {
            /* berguling pelan lalu berhenti tepat di angka hasil: kecepatan putar menyambung dari tumble, melambat halus (ease-out) */
            live = true; { const q0 = rest(d.k); d.x1 = q0[0]; d.y1 = q0[1]; } const p = Math.min(1, (now - d.t0) / d.D), p2 = p * p, p3 = p2 * p, q = (p3 - 2 * p2 + p) * d.m0 + (3 * p2 - 2 * p3); /* Hermite: kecepatan awal = kecepatan tumble, kecepatan akhir 0 */
            d.q = qs(d.qa, d.qb, q); d.s = RSf();
            d.x = d.x0 + (d.x1 - d.x0) * q; d.y = d.y0 + (d.y1 - d.y0) * q; d.z = 4 * ds * .26 * p * (1 - p);
            d.bl = Math.max(0, d.m0 * (3 * p2 - 4 * p + 1) + 6 * p * (1 - p)) * d.ang / d.D * ds * 2.4; paint(d);
            if (p >= 1) { d.st = 'still'; d.at = 'rest'; d.s = RSf(); d.z = 0; d.bl = 0; d.w = [0, 0, 0]; d.qrest = d.q; paint(d); markFin(d); }
          } else if (d.st === 'move') {
            /* dadu yang sempat dipegang tapi tidak jadi dilempar: meluncur halus kembali ke titik diamnya */
            live = true; { const q1 = rest(d.k); d.x1 = q1[0]; d.y1 = q1[1]; } const p = Math.min(1, (now - d.t0) / 340), q = 1 - Math.pow(1 - p, 3);
            d.x = d.x0 + (d.x1 - d.x0) * q; d.y = d.y0 + (d.y1 - d.y0) * q; d.z = d.z0 * (1 - q); d.q = qs(d.qa, d.qrest, q); d.s = d.s0 + (RSf() - d.s0) * q; d.bl = 0; paint(d);
            if (p >= 1) { d.st = 'still'; d.at = 'rest'; d.s = RSf(); d.w = [0, 0, 0]; d.q = d.qrest; paint(d); markFin(d); }
          } else if (d.st === 'drag') {
            /* dadu mengikuti jari dengan redaman (bukan loncat langsung), jadi gerak seret halus */
            live = true; const kk = 1 - Math.exp(-dt / 48), ks = 1 - Math.exp(-dt / 85);
            d.x += (d.tx - d.x) * kk; d.y += (d.ty - d.y) * kk; d.z += (d.tz - d.z) * kk; d.s += (1 - d.s) * ks; d.bl = 0; paint(d);
          }
        });
        if (live) kick();
      }
      /* kamera bergerak -> pasang ulang dadu yang sedang diam pada titik papannya */
      diceCam = () => { for (let i = 0; i < D.length; i++) { const d = D[i]; if (d.st !== 'still') continue; const q = rest(d.k); d.x = q[0]; d.y = q[1]; d.s = RSf(); paint(d); } };
      const show = () => D.forEach(d => d.e.classList.add('on'));
      function fly(sx, sy, vx, vy, auto) {
        const now = performance.now(), sp = Math.min(3, Math.hypot(vx, vy)); show(); clearTimeout(hT); thH.classList.remove('on');
        const V = vis(1), vt = V.t, cx = v => Math.max(ds * .9, Math.min(W - ds * .9, v)), cy = v => Math.max(ds * 1.1 + vt, Math.min(V.b - ds * .9, v));
        D.forEach((d, k) => {
          const q = rest(k), b = q, hid = d.st === 'hide';
          /* lemparan otomatis (lawan/bot): dadu loncat dari tempatnya sekarang, seperti di GIF; lemparan gestur: dari titik lepas jari */
          const x0 = auto ? (hid ? b[0] : d.x) : cx(sx + (k ? 1 : -1) * ds * .7), y0 = auto ? (hid ? b[1] : d.y) : cy(sy);
          clrFin(d); d.s0 = d.s == null ? RSf() : d.s; d.st = 'fly'; d.t0 = now + k * 55; d.x0 = x0; d.y0 = y0; d.z0 = auto ? 0 : Math.min(d.z || 0, ds * .6); d.x = x0; d.y = y0; d.bi = 0;
          d.x1 = q[0]; d.y1 = q[1];
          d.T = auto ? 1250 : 1250; const h0 = ds * (auto ? 1.15 : .8 + Math.min(1, sp) * .35);
          d.sg = [[.34, h0], [.62, h0 * .42], [.82, h0 * .16], [1, h0 * .05]];
          d.w = randW(); d.bl = 0; minT = Math.max(minT, d.t0 + d.T + 60);
        });
        kick();
      }
      const SETTLE_MS = 900; /* lama dadu berguling pelan sampai berhenti (tetap, agar waktu berhenti bisa diketahui sebelumnya) */
      let restAt = 0;
      const markFin = d => { d.e.classList.add('fin'); if (d.rn) d.fc[d.rn - 1].forEach(el => el.classList.add('rtop')); };
      /* orientasi akhir untuk angka n: sisi angka menghadap atas/depan + sedikit miring (terlihat 3 sisi); jit = putaran acak kecil agar tiap lemparan natural */
      const poseFor = (n, jit) => { const b = DF[n] || [0, 0]; return qm(QT, qm(qy(jit ? (Math.random() * 2 - 1) * 14 : 0), qm(qx(90), qm(qx(b[0]), qy(b[1]))))); };
      /* pertama kali: dadu langsung tampil DIAM di titik tetapnya dengan angka terakhir (tidak ada animasi naik/turun/pindah tiap giliran) */
      function initRest() {
        const S0 = X.S && X.S(); if (!S0 || (!W && !dims())) return;
        D.forEach(d => { if (d.st !== 'hide') return; const q = rest(d.k), n = Math.max(1, Math.min(6, (d.k ? S0.d2 : S0.dice) | 0 || 1)); d.x = q[0]; d.y = q[1]; d.z = 0; d.s = RSf(); d.rn = n; d.q = d.qrest = poseFor(n, false); d.w = [0, 0, 0]; d.st = 'still'; d.at = 'rest'; clrFin(d); paint(d); markFin(d); d.e.classList.add('on'); });
      }
      function toRest() {
        const now = performance.now();
        D.forEach(d => { clrFin(d); d.s0 = d.s == null ? RSf() : d.s; d.st = 'move'; d.t0 = now; d.x0 = d.x; d.y0 = d.y; d.z0 = d.z; d.qa = d.q; });
        kick();
      }
      function beginSettle(d, n) {
        const b = DF[n] || [0, 0], now = performance.now(), q = rest(d.k);
        /* orientasi akhir: sisi angka menghadap depan + sedikit miring (terlihat 3 sisi) + putaran acak kecil agar tiap lemparan natural */
        const qb = poseFor(n, true); d.rn = n;
        const ang = 2 * Math.acos(Math.min(1, Math.abs(qd(d.q, qb))));
        d.st = 'settle'; d.t0 = now; d.qa = d.q; d.qb = qb; d.ang = ang; d.D = SETTLE_MS; d.m0 = ang > .05 ? Math.min(3, wlen(d) * d.D / ang) : 0;
        d.x0 = d.x; d.y0 = d.y; d.x1 = q[0]; d.y1 = q[1];
      }
      const onDown = e => {
        if ((e.button != null && e.button > 0) || !X.can() || busy()) return;
        if (e.target.closest('.kd,[data-o],.mg-dec.show,.g3-cards.on')) return;
        if (!W && !dims()) return; initRest();
        e.preventDefault(); try { sc.setPointerCapture(e.pointerId); } catch (x) { }
        drag = { id: e.pointerId, r: sc.getBoundingClientRect(), pts: [{ x: e.clientX, y: e.clientY, t: performance.now() }], x0: e.clientX, y0: e.clientY, px: e.clientX };
        show(); thH.classList.remove('on');
        D.forEach(d => { clrFin(d); d.qrest = d.q; d.st = 'drag'; d.at = ''; d.tx = d.x; d.ty = d.y; d.tz = 0; }); follow(e);
      };
      function follow(e) {
        const px = e.clientX - drag.r.left, py = e.clientY - drag.r.top, dx = e.clientX - drag.px; drag.px = e.clientX;
        D.forEach((d, k) => { d.tx = px + (k ? 1 : -1) * ds * .7; d.ty = py; d.tz = ds * .55; d.q = qn(qm(qm(qy(dx * .9 * (k ? 1 : -1)), qx(dx * .4)), d.q)); });
        kick();
      }
      const onMove = e => {
        if (!drag || e.pointerId !== drag.id) return; const t = performance.now(); drag.pts.push({ x: e.clientX, y: e.clientY, t }); while (drag.pts.length > 2 && t - drag.pts[0].t > 130) drag.pts.shift(); follow(e);
      };
      const onUp = e => {
        if (!drag || e.pointerId !== drag.id) return; const a = drag.pts[0], b = drag.pts[drag.pts.length - 1], dt = Math.max(16, b.t - a.t);
        const vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt, sp = Math.hypot(vx, vy), dist = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0), r = drag.r, sx = e.clientX - r.left, sy = e.clientY - r.top; drag = null;
        if (e.type !== 'pointercancel' && ((sp > .6 && dist > 30) || dist > 130) && X.can()) { X.act({ k: 'roll' }); fly(sx, sy, vx, vy, false); }
        else { toRest(); if (e.type !== 'pointercancel') { thH.textContent = '💪 Lempar lebih kuat!'; thH.classList.add('on'); clearTimeout(hT); hT = setTimeout(() => { thH.classList.remove('on'); }, 1500); } }
      };
      sc.addEventListener('pointerdown', onDown); sc.addEventListener('pointermove', onMove); sc.addEventListener('pointerup', onUp); sc.addEventListener('pointercancel', onUp);
      return {
        dims,
        track() { },
        settle(a, b) {
          if (!D.some(d => d.st === 'fly' || d.st === 'tumble')) fly(0, 0, 0, -1.2, true);
          const w0 = Math.max(0, minT - performance.now()); restAt = performance.now() + w0 + SETTLE_MS + 40;
          clearTimeout(sT); sT = setTimeout(() => { D.forEach((d, k) => beginSettle(d, k ? b : a)); kick(); }, w0);
        },
        eta() { return Math.max(0, restAt - performance.now()); }, /* ms sampai kedua dadu berhenti total */
        sync() {
          initRest(); const idle = !busy() && !drag, can = X.can() && idle;
          D.forEach(d => d.e.classList.toggle('rdy', can));
        }
      };
    })();
    const setU = () => { fitCam(); DICE.dims(); repos(); }; setU(); setTimeout(setU, 350); setTimeout(setU, 1400);
    if (window.ResizeObserver) new ResizeObserver(setU).observe(sc); else addEventListener('resize', setU);
    let shown = null, anim = 0, dRid = 0, dk = 1, lastCr = 0, kcUntil = 0, tm = [], kT = [], cv = [], pO = {}, pL = {}, pM = {};
    const cam = () => { if (!fitC) fitCam(); camGo(home, false, .7, .9); };
    /* Kamera ikut pion: hitung geser (tx,ty dalam % kamera) agar titik papan (px,py dalam %) tampil di titik fokus (agak di atas tengah, supaya dadu di tengah layar tidak menutupi pion) dengan zoom lebih dekat */
    const camFor = (px, py, zm) => {
      const g = fitC.g, scl = zm || Math.min(1.1, fitC.sc * 1.42), u = (px - 50) / 100 * g.S * scl, v = (py - 50) / 100 * g.S * scl;
      const x1 = u * Math.cos(g.RZ) - v * Math.sin(g.RZ), y1 = u * Math.sin(g.RZ) + v * Math.cos(g.RZ), y2 = y1 * Math.cos(g.RX), z2 = y1 * Math.sin(g.RX), k = g.pp / Math.max(60, g.pp - z2);
      /* titik fokus = TENGAH BADAN pion (setengah tinggi pion di atas tanah), bukan titik tanahnya, supaya pion benar-benar berada di titik fokus layar */
      const sx = g.ox + (g.Wc / 2 + x1 - g.ox) * k, sy = g.oy + (g.Hc / 2 + y2 - g.oy) * k, fy = g.top + (g.lo - g.top) * .38 + 9.6 * (g.S / 100) * scl * k * .5;
      return { tx: (g.Wc / 2 - sx) / k / g.S * 100, ty: (fy - sy) / k / g.S * 100, s: scl };
    };
    const FOLLOW_ZOOM = () => Math.min(1.1, fitC.sc * 1.42);
    /* Set kamera langsung (tanpa pegas) -> dipakai saat mengikuti pion supaya tidak ada keterlambatan (lag) */
    function camSet(t) {
      if (CM.raf) { cancelAnimationFrame(CM.raf); CM.raf = 0; }
      CM.tx = CM.x = t.tx; CM.ty = CM.y = t.ty; CM.ts = CM.s = t.s; CM.vx = CM.vy = CM.vs = 0; CM.on = true; CM.last = 0; camPaint();
    }
    const eio = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10); /* smootherstep: kecepatan & percepatan nol di ujung */
    const GQ = ['high', 'mid', 'low'], GN = { high: 'Tinggi', mid: 'Sedang', low: 'Rendah' };
    let gq = 'high'; try { gq = localStorage.getItem('rtyn-mono-gfx'); } catch (e) { }
    if (GQ.indexOf(gq) < 0) gq = document.documentElement.classList.contains('rt-lite') ? 'mid' : 'high';
    const applyGq = () => { GQ.forEach(k => sc.classList.toggle('q-' + k, k === gq)); };
    applyGq();
    function tkSet(j, x, y) { tp[j] = [x, y]; if (Sb && tk && tk[j]) tk[j].style.transform = 'translate3d(' + (x / 100 * Sb).toFixed(2) + 'px,' + (y / 100 * Sb).toFixed(2) + 'px,' + (Sb * .016).toFixed(2) + 'px)'; }
    function repos() { if (tk) tp.forEach((q, j) => { if (q) tkSet(j, q[0], q[1]); }); }
    const place = (j, i) => { const q = P(i); tkSet(j, q[0] + OF[j][0], q[1] + OF[j][1]); shown[j] = i; };
    /* Jalan mulus: bidak bergerak kontinu (rAF) tepat sebanyak angka dadu, 1 petak = 1 langkah */
    function endWalk(fin) {
      if (!cw) return; const w = cw; cw = null; cancelAnimationFrame(w.raf); const e = tk && tk[w.j];
      if (e) { if (fin) place(w.j, w.to); e.classList.remove('walk'); const bi = e.querySelector('.bi'); if (bi) bi.style.transform = ''; }
      if (w.cn) { const c = w.cn; c.style.transition = 'opacity .35s'; c.style.opacity = 0; setTimeout(() => c.remove(), 400); }
      if (w.cf) cam();
    }
    const CAM_BEAT = 140, CAM_LEAD = 700; /* jeda setelah dadu berhenti, lalu lama kamera zoom ke pion sebelum pion mulai maju */
    function walk(j, from, steps, delay, stepMs) {
      endWalk(true);
      const el = tk[j], bi = el.querySelector('.bi'), to = (from + steps) % 40, t0 = performance.now() + delay;
      const cn = document.createElement('i'); cn.className = 'cn'; cn.style.opacity = 0; bi.appendChild(cn);
      const cf = !!fitC, w = cw = { j, to, cn, raf: 0, cf }; let sn = 0;
      el.classList.add('walk');
      /* Posisi pion (tanah) pada waktu tm: persis sama dengan yang digambar tiap frame */
      const at = tm => { const pos = Math.max(0, Math.min(steps, (tm - t0) / stepMs)), s = Math.min(steps - 1, Math.floor(pos)), f = pos - s, a = P((from + s) % 40), b = P((from + s + 1) % 40); return [a[0] + (b[0] - a[0]) * f + OF[j][0], a[1] + (b[1] - a[1]) * f + OF[j][1], pos]; };
      /* Jalur pion sudah diketahui di muka, jadi kamera memakai rata-rata berbobot (jendela Hann, simetris) jalur itu:
         halus di tikungan petak, tanpa keterlambatan seperti pegas yang mengejar target bergerak. */
      const KW = [.05, .15, .3, .5, .7, .85, 1, .85, .7, .5, .3, .15, .05], KS = KW.map((x, i) => (i - 6) / 6), WIN = .34, KSUM = KW.reduce((x, y) => x + y, 0);
      const smooth = tm => { let x = 0, y = 0; for (let i = 0; i < KW.length; i++) { const q = at(tm + KS[i] * WIN * 1000); x += q[0] * KW[i]; y += q[1] * KW[i]; } return [x / KSUM, y / KSUM]; };
      const LEAD = Math.min(CAM_LEAD, delay); let from0 = null; /* durasi zoom-in menuju pion sebelum mulai jalan (ms) */
      const fr = now => {
        if (cw !== w) return;
        if (cf && fitC) {
          const z = FOLLOW_ZOOM();
          if (now < t0) {
            if (now > t0 - LEAD) { if (!from0) from0 = { tx: CM.x, ty: CM.y, s: CM.s }; const a = eio((now - (t0 - LEAD)) / LEAD), F = camFor(at(t0)[0], at(t0)[1], z); camSet({ tx: from0.tx + (F.tx - from0.tx) * a, ty: from0.ty + (F.ty - from0.ty) * a, s: from0.s + (F.s - from0.s) * a }); }
            w.raf = requestAnimationFrame(fr); return;
          }
          const c = smooth(now); camSet(camFor(c[0], c[1], z));
        } else if (now < t0) { w.raf = requestAnimationFrame(fr); return; }
        const q = at(now), pos = q[2], s = Math.min(steps - 1, Math.floor(pos)), f = pos - s, h = Math.sin(Math.PI * f);
        tkSet(j, q[0], q[1]);
        bi.style.transform = 'translate(-50%,' + (-100 - 62 * h).toFixed(1) + '%) scale(' + (1 + .08 * h).toFixed(3) + ',' + (1 - .07 * h).toFixed(3) + ')';
        const c = Math.floor(pos + 1e-6); if (c > sn) { sn = c; cn.textContent = c; cn.style.opacity = 1; cn.style.animation = 'none'; void cn.offsetWidth; cn.style.animation = ''; X.snd('move'); }
        if (pos >= steps && !w.fin) { w.fin = 1; setTimeout(() => { if (cw === w) endWalk(true); }, 300); } /* kamera tetap mengendap (kecepatan -> 0) selama jeda ini */
        w.raf = requestAnimationFrame(fr);
      };
      w.raf = requestAnimationFrame(fr);
    }
    const burst = (e, n, x, y) => { { const g = (typeof sc !== 'undefined' && sc) ? sc.className : ''; if (/q-low/.test(g)) n = Math.min(n, 2); else if (/q-mid/.test(g) || document.documentElement.classList.contains('rt-lite')) n = Math.ceil(n / 2); } for (let k = 0; k < n; k++) { const s = document.createElement('i'), a = Math.random() * 6.283, d = 40 + Math.random() * 90; s.className = 'fx'; s.textContent = e; s.style.cssText = 'left:' + x + '%;top:' + y + '%;--dx:' + Math.cos(a) * d + 'px;--dy:' + (Math.sin(a) * d - 30) + 'px;--r:' + (Math.random() * 360 - 180) + 'deg;animation-delay:' + k * .03 + 's'; sc.appendChild(s); setTimeout(() => s.remove(), 1500); } };
    function tween(el, a, b) { const t0 = performance.now(); (function f(t) { const k = Math.min(1, (t - t0) / 650); el.textContent = '$' + Math.round(a + (b - a) * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); })(t0); }
    function roll(a, b) {
      DICE.settle(a, b || a);
      X.snd('dice');
      return DICE.eta();
    }
    function build(S) {
      bd.querySelectorAll('.mtk').forEach(e => e.remove());
      tk = S.seats.map((ci, j) => { const e = document.createElement('b'); e.className = 'mtk'; e.style.setProperty('--c', PCOL[ci]); e.innerHTML = '<i class="rg"></i><i class="sh"></i><i class="bb"><i class="bi"><i class="ba"></i><i class="bo"></i><i class="hd"><u class="ph"></u><b class="em">' + MAVA[ci] + '</b><u class="gl"></u></i></i></i>'; bd.appendChild(e); return e; });
      shown = S.pos.map(() => 0); S.pos.forEach((n, j) => place(j, n)); anim = S.rid; dRid = S.rid; cv = S.seats.map(() => MSTART); pO = {}; pL = {}; pM = {}; lastCr = 0;
      bd.querySelectorAll('.bl').forEach(e => e.innerHTML = ''); bd.querySelectorAll('.ow').forEach(e => e.style.background = 'transparent');
      cs.innerHTML = S.seats.map((ci, j) => '<div class="mg-c" data-c="' + j + '" style="--c:' + PCOL[ci] + '"><span><i class="mav">' + MAVA[ci] + '</i><em class="crn"></em></span><b>$' + MSTART + '</b></div>').join(''); paintAv(); cam(0);
    }
    function paintAv() {
      if (!tk) return;
      tk.forEach((e, j) => {
        const a = X.av ? X.av(j) : '', u = /^data:image\/|^https:\/\//.test(a || '') ? a : '', hd = e.querySelector('.hd'); if (hd.dataset.u === u) return; hd.dataset.u = u;
        const bg = u ? 'url("' + u.replace(/["\\\n\r]/g, '') + '")' : ''; hd.querySelector('.ph').style.backgroundImage = bg; hd.classList.toggle('pic', !!u);
        const m = cs.querySelector('[data-c="' + j + '"] .mav'); if (m) { m.style.backgroundImage = bg; m.classList.toggle('pic', !!u); }
      });
    }
    let tl0 = null;
    function sync(S) {
      MT.forEach((t, i) => { if (!/[psu]/.test(t[1])) return; const o = S.own[i], l = S.lvl[i] || 0;
        const mo = !!S.mort[i]; if (pO[i] === o && pL[i] === l && pM[i] === mo) return; pM[i] = mo; tl0 = bd.querySelector('.tl[data-i="' + i + '"]'); if (tl0) tl0.classList.toggle('mort', mo); const col = o == null ? null : PCOL[S.seats[o]], tl = bd.querySelector('.tl[data-i="' + i + '"]');
        tl.querySelector('.ow').style.background = col || 'transparent'; const b = bd.querySelector('.bl[data-b="' + i + '"]'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; b.innerHTML = col ? bld(t[1], col, l) : '';
        if (col) { burst(l > (pL[i] || 0) && pO[i] === o ? '⭐' : '✨', 10, 50, 55); X.snd('buy'); } pO[i] = o; pL[i] = l; });
      S.seats.forEach((ci, j) => { const c = cs.querySelector('[data-c="' + j + '"]'); if (!c) return; c.classList.toggle('on', S.turn === j && S.ph !== 'over'); c.classList.toggle('out', !!S.out[j]); tk[j].classList.toggle('on', S.turn === j && S.ph !== 'over');
        const d = S.cash[j] - cv[j]; if (d) { tween(c.querySelector('b'), cv[j], S.cash[j]); cv[j] = S.cash[j];
          const f = document.createElement('b'); f.className = 'ft ' + (d > 0 ? 'up' : 'dn'); f.textContent = (d > 0 ? '+' : '−') + '$' + Math.abs(d); const bi = tk[j].querySelector('.bi'); bi.appendChild(f); setTimeout(() => f.remove(), 1600);
          if (d >= 100) { burst('💰', 8, 50, 50); X.snd('coin'); } else if (d <= -100) { burst('💸', 6, 50, 50); X.snd('pay'); } } });
      rd.textContent = 'Ronde ' + Math.min(S.round, MAXR) + '/' + MAXR + ' · Terjual ' + MONO.sold(S)[0] + '/' + MONO.sold(S)[1];
      const al = S.seats.map((x, j) => j).filter(j => !S.out[j]), lead = al.reduce((b, j) => MONO.worth(S, j) > MONO.worth(S, b) ? j : b, al[0]);
      S.seats.forEach((ci, j) => { const c = cs.querySelector('[data-c="' + j + '"] .crn'); if (c) c.textContent = j === lead && S.round > 1 && al.length > 1 ? '👑' : ''; });
    }
    const cardHtml = (id, k) => { const c = MCARDS[id], neg = (c.t === '$' && c.v < 0) || c.t === 'jail'; return '<div class="kd" data-k="' + k + '" style="--d:' + k * .1 + 's"><div class="ki"><div class="kf"><b>?</b></div><div class="kb ' + (neg ? 'neg' : 'pos') + '"><span class="e">' + c.i + '</span><b>' + c.n + '</b><em>' + MCV(c) + '</em></div></div></div>'; };
    function cardsUI(ids) { const key = ids.join(); if (kr.dataset.ids !== key) { kr.dataset.ids = key; kr.innerHTML = ids.map(cardHtml).join(''); kr.querySelectorAll('.kd').forEach(e => e.onclick = () => { if (kc.classList.contains('can')) X.pick(+e.dataset.k); }); } }
    function showCards(S) { kT.forEach(clearTimeout); kT = []; cardsUI(S.cards); kt.textContent = 'Pilih satu kartu! 🃏'; kc.classList.add('on'); kcUntil = Date.now() + 99999; X.snd('card'); }
    function reveal(S) {
      kT.forEach(clearTimeout); kT = []; const r = S.cr; cardsUI(r.all); kc.classList.add('on'); kc.classList.remove('can'); kcUntil = Date.now() + 1700; const ks = kr.querySelectorAll('.kd'); kt.textContent = PNAME[S.seats[r.pl]] + ' memilih…';
      kT.push(setTimeout(() => { ks[r.sel].classList.add('flip', 'sel'); kt.textContent = MCARDS[r.all[r.sel]].n + '!'; X.snd('card'); burst(MCARDS[r.all[r.sel]].i, 12, 50, 50); }, 250));
      kT.push(setTimeout(() => ks.forEach((e, k) => { if (k !== r.sel) e.classList.add('flip', 'dim'); }), 800));
      kT.push(setTimeout(() => kc.classList.remove('on'), 1500));
    }
    return {
      render(S) {
        if (!tk || tk.length !== S.seats.length || S.rid === 0) build(S);
        paintAv();
        endWalk(true); tm.forEach(clearTimeout); tm = [];
        const m = S.mv, newCr = S.cr && S.cr.n !== lastCr; let ms = 0, d0 = 0;
        S.pos.forEach((n, j) => { if ((!m || m.pl !== j) && !(newCr && S.cr.jail && S.cr.pl === j) && shown[j] !== n) place(j, n); });
        if (S.rid !== dRid) { dRid = S.rid; const E = roll(S.dice, S.d2); d0 = E + CAM_BEAT + CAM_LEAD; ms = E + 160; } /* urutan: dadu berhenti -> jeda singkat -> kamera zoom ke pion -> pion jalan */
        if (m && S.rid !== anim) {
          anim = S.rid; const j = m.pl, n = (m.to - m.from + 40) % 40, sm = 320; if (d0 < 450) d0 = 450; const t = d0 + n * sm; if (n > 0) walk(j, m.from, n, d0, sm);
          ms = t + 180; const tl = bd.querySelector('.tl[data-i="' + m.to + '"]');
          tm.push(setTimeout(() => { tl.classList.remove('land'); void tl.offsetWidth; tl.classList.add('land'); }, t));
          if (m.jump != null) { tm.push(setTimeout(() => { tk[j].classList.add('slide'); place(j, m.jump); cam(m.jump); X.snd('whoosh'); setTimeout(() => tk[j].classList.remove('slide'), 900); }, ms)); ms += 1000; }
        } else if (m && shown[m.pl] !== S.pos[m.pl]) place(m.pl, S.pos[m.pl]);
        if (S.cards && S.ph === 'move') { tm.push(setTimeout(() => showCards(S), ms)); ms += 600; }
        else if (newCr) { lastCr = S.cr.n; reveal(S); ms = Math.max(ms, 1700);
          if (S.cr.jail) tm.push(setTimeout(() => { const j = S.cr.pl; tk[j].classList.add('slide'); place(j, 10); cam(10); X.snd('jail'); setTimeout(() => tk[j].classList.remove('slide'), 900); }, 1500));
          if (S.cr.jail) ms += 1000; }
        else if (Date.now() > kcUntil) kc.classList.remove('on');
        if (S.ph === 'over') burst('🏆', 18, 50, 45);
        tm.push(setTimeout(() => sync(S), ms)); return ms;
      },
      mark() {
        DICE.sync(); const S = X.S(); if (!S) return; const ok = S.ph === 'move' && X.pickOk(), so = ok && !S.cards && !!S.opt;
        dec.classList.toggle('show', so); kc.classList.toggle('can', ok && !!S.cards);
        if (so) { const key = S.opt.join('|'); if (dec.dataset.k !== key) { dec.dataset.k = key; dec.innerHTML = S.opt.map((o, k) => '<button class="arc-btn' + (k === 0 ? ' lime' : '') + '" data-o="' + k + '" type="button">' + o + '</button>').join(''); } } else dec.dataset.k = '';
        if (S.cards && !ok && kc.classList.contains('on')) kt.textContent = PNAME[S.seats[S.turn]] + ' sedang memilih kartu…';
      }
    };
  }
  const CMONO = { name: 'Monopoli GO', prefix: 'ryntaxtools-monopoligo-v1-', icon: 'fa-sack-dollar', bg: 'linear-gradient(135deg,#f59e0b,#16a34a)', throw: true, tag: 'Papan 2D luas! Lempar dadu dengan gerakan geser, pilih kartu acak, beli & upgrade properti, bangkrutkan lawan. Online dengan kode room.', build: buildMono };
  const mountMono = r => mountParty(r, MONO, CMONO);

  /* ---------- Pendaftaran & pembuka ---------- */
  const GAMES = {
    chess: { id: 'catur-online', name: 'Catur Online', desc: 'Main catur bareng teman lewat kode room, atau berdua di 1 HP.', badges: [], _tool: { mount: mountChess } },
    ttt: { id: 'tic-tac-toe-arcade', name: 'Tic-Tac-Toe', desc: 'Main sendiri melawan bot (3 level) atau berdua di 1 HP.', badges: [], _tool: { mount: mountTTT } },
    ludo: { id: 'ludo-arcade', name: 'Ludo', desc: 'Ludo 2-4 pemain: main online dengan kode room atau gantian di 1 HP.', badges: [], _tool: { mount: mountLudo } },
    mono: { id: 'monopoli-go-arcade', name: 'Monopoli GO', desc: 'Monopoli GO 2-4 pemain: beli properti, upgrade, dan main online dengan kode room.', badges: [], _tool: { mount: mountMono } },
    snake: { id: 'ular-tangga-arcade', name: 'Ular Tangga', desc: 'Ular Tangga 2-4 pemain: main online dengan kode room atau gantian di 1 HP.', badges: [], _tool: { mount: mountSnake } },
    solitaire: { id: 'solitaire-solo', name: 'Solitaire', desc: 'Solitaire Klondike klasik: susun kartu As sampai King. Single player.', badges: [], _tool: { mount: r => SoloGames.solitaire(r) } },
    merge: { id: '2048-number-match', name: '2048 Number Match', desc: 'Sambungkan angka yang sama untuk menggabungkannya. Single player.', badges: [], _tool: { mount: r => SoloGames.merge(r) } },
    sudoku: { id: 'sudoku-solo', name: 'Sudoku', desc: 'Isi angka 1-9 di setiap baris, kolom & kotak 3x3. Single player.', badges: [], _tool: { mount: r => SoloGames.sudoku(r) } },
  };
  /* [RTX] Game baru dari js/games-baru.js (registerGame) ikut terdaftar di pembuka game */
  EXTRA_GAMES.forEach(function (g) {
    if (!GAMES[g.id]) GAMES[g.id] = { id: g.id + '-baru', name: g.name, desc: g.desc || '', badges: [], _tool: { mount: g.mount } };
  });
  /* Game mabar dimainkan dalam mode LANDSCAPE layar penuh (js/landscape.js). UNO & Biliar punya layar penuh sendiri. */
  /* Semua game kecuali solo (single player) & Biliar/UNO yang mengurus layar penuhnya sendiri */
  const SOLO_KEYS = ['solitaire', 'merge', 'sudoku'];
  Object.keys(GAMES).forEach(function (k) {
    if (SOLO_KEYS.indexOf(k) >= 0 || /biliar/.test(GAMES[k].id) || /uno/.test(GAMES[k].id) || /worm/.test(GAMES[k].id)) return;
    const g = GAMES[k]; if (!g || !g._tool || g._tool._land) return;
    const m0 = g._tool.mount; g._tool._land = true;
    g._tool.mount = function (root) {
      try { if (window.RxLandscape) window.RxLandscape.start(root, g.name); } catch (e) { /* */ }
      return m0.apply(this, arguments);
    };
  });
  function open(key) {
    const g = GAMES[key]; if (!g) return;
    ensureCss();
    openToolDetail(g);
  }
  window.RTX_openGame = open; /* dipakai js/game-invite.js untuk membuka game dari undangan teman */
  return { open: open };
})();

/* =====================================================================
   EFEK KLIK (RIPPLE) & INDIKATOR LOADING
   ===================================================================== */
(function clickAndLoadingFx() {
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Riak halus di semua kartu, tab, tombol, dan menu
  const SEL = '.tool-card, .cat-btn, .neo-btn, .game-card, .menu-item, .back-btn, .grp-chip, .grp-card, .logo-btn, .nav-item, .chat-list-item';
  document.addEventListener('pointerdown', e => {
    if (e.button > 0 || reduce()) return;
    const t = e.target.closest && e.target.closest(SEL);
    if (!t) return;
    if (getComputedStyle(t).position === 'static') t.style.position = 'relative';
    let w = t.querySelector(':scope > .fx-rip-wrap');
    if (!w) { w = document.createElement('span'); w.className = 'fx-rip-wrap'; t.appendChild(w); }
    const r = t.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2.2, p = document.createElement('span');
    p.className = 'fx-rip';
    p.style.cssText = 'width:' + s + 'px;height:' + s + 'px;left:' + (e.clientX - r.left - s / 2) + 'px;top:' + (e.clientY - r.top - s / 2) + 'px';
    w.appendChild(p);
    setTimeout(() => p.remove(), 650);
  }, { passive: true });

  // Bilah loading di atas layar: mengalir saat permintaan jaringan dari klik pengguna berjalan
  const bar = document.getElementById('fx-bar');
  const Bar = {
    start() {
      if (!bar) return;
      bar.classList.remove('go');
      bar.style.transition = 'none'; bar.style.opacity = '1'; bar.style.width = '0';
      void bar.offsetWidth;
      bar.style.transition = 'width 6s cubic-bezier(.1,.7,.2,1)'; bar.style.width = '85%';
    },
    done() {
      if (!bar) return;
      bar.style.transition = 'width .25s ease-out, opacity .35s ease .2s';
      bar.style.width = '100%'; bar.style.opacity = '0';
    }
  };

  let userAt = 0, lastBtn = null, pending = 0;
  const mark = e => {
    userAt = Date.now();
    const b = e.target && e.target.closest ? e.target.closest('#tool-dynamic-content button, #tool-dynamic-content .btn') : null;
    if (b) lastBtn = b;
  };
  document.addEventListener('pointerdown', mark, true);
  document.addEventListener('keydown', e => { if (e.key === 'Enter') mark(e); }, true);

  // Hanya permintaan yang dipicu pengguna (≤1,5 dtk setelah klik/Enter) yang menampilkan loading,
  // jadi polling latar belakang tidak memunculkan bilah berulang-ulang.
  const nativeFetch = window.fetch ? window.fetch.bind(window) : null;
  if (nativeFetch) {
    window.fetch = function () {
      const args = arguments;
      if (Date.now() - userAt > 1500) return nativeFetch.apply(null, args);
      pending++; if (pending === 1) Bar.start();
      const btn = (lastBtn && Date.now() - userAt < 800 && document.contains(lastBtn) && !lastBtn.classList.contains('is-busy')) ? lastBtn : null;
      if (btn) btn.classList.add('is-busy');
      const end = () => { pending = Math.max(0, pending - 1); if (btn) btn.classList.remove('is-busy'); if (!pending) Bar.done(); };
      let p;
      try { p = nativeFetch.apply(null, args); } catch (err) { end(); throw err; }
      p.then(end, end);
      return p;
    };
  }
})();

;try {
/* ---------- blok 1 ---------- */
/* =====================================================================
   RYNTAX UPGRADE — CHUNK B1: core, store, nav, search, XP, favorites,
   history, notifications. Berjalan setelah seluruh skrip lama dimuat.
   ===================================================================== */
(function () {
'use strict';
const $  = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* kuota penuh */ } }
};
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast = m => { if (window.Util && Util.toast) Util.toast(m); else if (window.RyntaxNotice) window.RyntaxNotice.show(m); else alert(m); };
/* Dialog bergaya aplikasi (bukan prompt/confirm bawaan browser) */
const askText = o => window.RyntaxPrompt ? RyntaxPrompt(o) : Promise.resolve(prompt(o.title, o.value || ''));
const askYes = o => window.RyntaxConfirm ? RyntaxConfirm(o) : Promise.resolve(confirm(o.title));

/* Perluas ENDPOINTS untuk layanan baru: kosong = belum terhubung backend. */
try {
  Object.assign(ENDPOINTS, { auth: '', ai: '', chat: '', cloud: '', admin: '', leaderboard: '', fbDl: '', twDl: '', audioDl: '', aiImage: '', aiTranslator: '' });
} catch (e) {}

const RT = { $, $$, store, esc, toast, ver: '2.0.0' };
window.RT = RT;
RT.askText = askText; RT.askYes = askYes;

/* ---------------- Tema: Dark Charcoal Monochrome (tetap, tanpa pilihan terang/gelap) ---------------- */
RT.theme = {
  dark: true,
  /* Pastikan kelas html.dark, color-scheme, dan warna bilah browser sesuai palet charcoal */
  apply() {
    const root = document.documentElement;
    root.classList.add('dark');
    root.style.colorScheme = 'dark';
    try { const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', '#181C1F'); } catch (e) {}
  }
};
try { localStorage.removeItem('rtyn-theme'); } catch (e) {}

/* ---------------- Katalog terpadu (tools + games) ---------------- */
RT.catalog = function () {
  const out = [];
  (window.tools || []).forEach(t => {
    if (t.hidden) return;
    out.push({ id: t.id, name: t.name, desc: t.desc || '', kind: 'tool', category: t.catLabel || t.category || '',
      iconHtml: t.svg || '<i class="' + (t.icon || 'fas fa-cube') + '"></i>', keywords: t.keywords || '', badge: (t.badges || [])[0] || '' });
  });
  return out;
};
RT.gameCatalog = function () {
  const out = [];
  (window.tools || []).forEach(t => { if (!t.hidden && t._tool && (t.catLabel === 'Games')) out.push({ id: t.id, name: t.name, desc: t.desc || '', kind: 'game', category: '2D', iconHtml: t.svg || '<i class="fas fa-gamepad"></i>', source: 'tool', tool: t }); });
  return out;
};

/* ---------------- XP, level, coins, misi, badge ---------------- */
const XP_KEY = 'rtyn-xp-v1';
RT.xp = {
  /* XP/level/koin disimpan PER AKUN (kunci: rtyn-xp-v1:<uid>, tamu: rtyn-xp-v1:guest) */
  _blank() { return { xp: 0, coins: 0, streak: 0, lastDay: '', missions: {}, badges: [], history: [], played: [], usedTools: [] }; },
  _key() {
    /* uid akun aktif: dari sesi Supabase (memori) dulu, baru sesi lokal lama. Tanpa akun -> tamu */
    let uid = null;
    try { const a = window.RT && RT.auth; uid = (a && a.session && a.session.uid) || (a && a.me && a.me() && a.me().id) || null; } catch (e) { }
    if (!uid) { try { const s = store.get('rtyn-session-v1', null); uid = s && s.uid; } catch (e) { } }
    return XP_KEY + ':' + (uid || 'guest');
  },
  _load() {
    /* Setiap akun mulai dari nol. Data lama (global) TIDAK lagi diwariskan ke akun baru. */
    const k = this._key();
    let d = store.get(k, null);
    if (!d) d = this._blank();
    this._k = k; this.data = d; this._pushed = undefined;
    this._pull();
  },
  /* Pulihkan XP akun dari server (bila lebih besar) supaya level akun lama tetap benar di perangkat baru */
  async _pull() {
    try {
      const k = this._k; if (!k || k.endsWith(':guest')) return;
      const sb = window.RYNTAX_SUPABASE; if (!sb) return;
      const { data: s } = await sb.auth.getSession(); const uid = s && s.session && s.session.user && s.session.user.id;
      if (!uid || k !== XP_KEY + ':' + uid) return;
      const { data, error } = await sb.from('profiles').select('xp').eq('id', uid).maybeSingle();
      if (error || !data) return;
      const sx = Number(data.xp) || 0;
      if (this._k === k && sx > (this.data.xp || 0)) { this.data.xp = sx; store.set(k, this.data); this.syncUI(); try { RT.profile && RT.profile.render && RT.profile.render(); } catch (e) { } }
    } catch (e) { }
  },
  /* Samakan angka koin di Beranda (kartu statistik) dengan data akun yang sedang aktif */
  syncUI() { try { if (!this.data) return; document.querySelectorAll('#st-coins,[data-rt-coins]').forEach(e => { e.textContent = this.data.coins; }); } catch (x) { } },
  reload() {
    if (this._k !== this._key()) {
      this._load();
      try { RT.profile && RT.profile.render && RT.profile.render(); } catch (e) { }
    }
    this.syncUI();
  },
  save() { store.set(this._k || this._key(), this.data); this.syncUI(); RT.xp.render && RT.xp.render(); this._push(); },
  /* Kirim XP ke server (debounce) agar Leaderboard menampilkan level yang sama dengan Profil. Butuh SQL-XP-LEADERBOARD.sql */
  _push() {
    clearTimeout(this._pt);
    this._pt = setTimeout(async () => {
      try {
        const xp = Math.floor(this.data && this.data.xp || 0);
        if (xp === this._pushed) return;
        const sb = window.RYNTAX_SUPABASE; if (!sb) return;
        const { data: s } = await sb.auth.getSession();
        if (!s || !s.session) return;
        const { error } = await sb.rpc('xp_sync', { p_xp: xp });
        if (!error) this._pushed = xp; else console.warn('[XP] Sinkron XP gagal. Jalankan SQL-XP-LEADERBOARD.sql di Supabase.', error.message);
      } catch (e) { }
    }, 1500);
  },
  levelOf(xp) { let l = 1, need = 80, acc = 0; while (xp >= acc + need) { acc += need; l++; need = Math.round(need * 1.25); } return { level: l, into: xp - acc, need, acc }; },
  stampDay() { const d = new Date().toISOString().slice(0, 10); if (this.data.lastDay !== d) { this.data.lastDay = d; this.data.streak = (this.data.yesterday === d ? this.data.streak : 0); } return d; },
  /* Koin TIDAK pernah bertambah otomatis: hanya bila parameter `coins` diberikan (aksi bermain game). */
  award(action, pts, label, capPerDay, coins) {
    const d = this.data, day = this.stampDay();
    const dayKey = action + ':' + day;
    const used = d.missions[dayKey] || 0;
    if (capPerDay && used >= capPerDay) return 0;
    d.missions[dayKey] = used + 1;
    d.xp += pts;
    d.history.unshift({ action, label, pts, at: Date.now() });
    d.history = d.history.slice(0, 80);
    this.save();
    RT.notif && RT.notif.push('xp', '+' + pts + ' XP', label || action);
    if (coins > 0) RT.coins.gain(coins);
    return pts;
  },
  markUsedTool(id) {
    const d = this.data, day = new Date().toISOString().slice(0, 10);
    const list = d.usedTools[day] = d.usedTools[day] || [];
    if (!list.includes(id)) list.push(id);
    this.save();
  },
  markPlayed(id) {
    const d = this.data, day = new Date().toISOString().slice(0, 10);
    const list = d.played[day] = d.played[day] || [];
    if (!list.includes(id)) list.push(id);
    this.save();
  },
  missionProgress() {
    const day = new Date().toISOString().slice(0, 10);
    const used = (this.data.usedTools[day] || []).length;
    const played = (this.data.played[day] || []).length;
    const login = this.data.lastDay === day;
    return [
      { id: 'tools5', title: 'Gunakan 5 tools hari ini', cur: Math.min(used, 5), max: 5, reward: 60 },
      { id: 'games3', title: 'Mainkan 3 game hari ini', cur: Math.min(played, 3), max: 3, reward: 60 },
      { id: 'login', title: 'Login / buka aplikasi hari ini', cur: login ? 1 : 0, max: 1, reward: 30 },
      { id: 'finish5', title: 'Selesaikan 5 sesi tool bermain-main', cur: Math.min(used + played, 5), max: 5, reward: 50 }
    ];
  }
};
RT.xp._load();

/* ---------------- Koin: SATU sumber untuk Beranda, Profil, Rewards, dan Toko ----------------
   Akun Supabase  -> saldo = tabel coin_wallets (sama dengan Toko Koin).
   Tanpa akun     -> saldo lokal. RT.xp.data.coins hanya menjadi cache tampilan.
   Koin bertambah hanya lewat RT.coins.gain() yang dipanggil saat bermain game. */
RT.coins = {
  _t: 0, _busy: null,
  _sb() { return window.RYNTAX_SUPABASE || null; },
  async _uid() { const sb = this._sb(); if (!sb) return null; try { const { data } = await sb.auth.getSession(); return (data && data.session && data.session.user && data.session.user.id) || null; } catch (e) { return null; } },
  /* Pasang saldo resmi ke cache + semua tampilan */
  set(n) { n = Math.max(0, Number(n) || 0); if (RT.xp.data.coins !== n) { RT.xp.data.coins = n; RT.xp.save(); } else RT.xp.syncUI(); return n; },
  async refresh(force) {
    if (this._busy) return this._busy;
    if (!force && Date.now() - this._t < 3000) return RT.xp.data.coins;
    this._busy = (async () => {
      try {
        const uid = await this._uid(), sb = this._sb();
        if (!uid) return RT.xp.data.coins;
        const { data, error } = await sb.from('coin_wallets').select('coins').eq('user_id', uid).maybeSingle();
        if (error) return RT.xp.data.coins;
        this._t = Date.now();
        const pend = this._pend(uid);
        if (pend > 0) this._flush(uid);
        return this.set((data ? data.coins : 0) + pend);
      } catch (e) { return RT.xp.data.coins; } finally { this._busy = null; }
    })();
    return this._busy;
  },
  /* Koin yang belum terkirim ke server disimpan per akun, dikirim ulang otomatis */
  _pk(uid) { return 'rtyn-coin-pending-v1:' + uid; },
  _pend(uid) { try { return Math.max(0, parseInt(localStorage.getItem(this._pk(uid)) || '0', 10) || 0); } catch (e) { return 0; } },
  _setPend(uid, v) { try { v > 0 ? localStorage.setItem(this._pk(uid), String(v)) : localStorage.removeItem(this._pk(uid)); } catch (e) { } },
  async _flush(uid) {
    const sb = this._sb(); if (!sb || !uid || this._fl) return; this._fl = true;
    try {
      let left;
      while ((left = this._pend(uid)) > 0) {
        const step = Math.min(5, left); /* SQL membatasi 1-5 koin per panggilan */
        const { data, error } = await sb.rpc('coin_game_reward', { p_amount: step });
        if (error) { console.warn('[Koin] Gagal menambah koin online. Jalankan SQL-KOIN-GAME.sql di Supabase.', error.message); break; }
        left -= step; this._setPend(uid, left); this._t = Date.now();
        if (left <= 0) this.set(data);
      }
    } catch (e) { } finally { this._fl = false; }
  },
  async gain(n) {
    n = Math.floor(Number(n) || 0); if (n <= 0) return;
    /* Tampil langsung di layar, tanpa menunggu server */
    RT.xp.data.coins = (RT.xp.data.coins || 0) + n; RT.xp.save();
    const uid = await this._uid();
    if (!uid) return;
    this._setPend(uid, this._pend(uid) + n);
    await this._flush(uid);
  }
};
window.addEventListener('rt:supabase-auth', () => { try { RT.coins.refresh(true); } catch (e) { } });
/* Login/logout lewat Supabase terjadi belakangan setelah Beranda digambar: muat ulang XP/koin akun lalu segarkan angkanya */
window.addEventListener('rt:supabase-auth', () => { try { RT.xp.reload(); } catch (e) { } });
window.addEventListener('rt:profile-updated', () => { try { RT.xp.syncUI(); if (RT.profile) RT.profile.banner = null; if (document.querySelector('#profile-page.active')) setTimeout(() => RT.profile.render(), 300); } catch (e) { } });

/* ---------------- Favorites & history ---------------- */
RT.fav = {
  tools: store.get('rtyn-fav-tools', []),
  games: store.get('rtyn-fav-games', []),
  _save() { store.set('rtyn-fav-tools', this.tools); store.set('rtyn-fav-games', this.games); },
  toggle(kind, id) {
    const arr = kind === 'game' ? this.games : this.tools;
    const i = arr.indexOf(id);
    if (i >= 0) arr.splice(i, 1); else arr.push(id);
    this._save();
    return i < 0;
  },
  has(kind, id) { return (kind === 'game' ? this.games : this.tools).includes(id); }
};
RT.history = {
  tools: store.get('rtyn-hist-tools', []),
  games: store.get('rtyn-hist-games', []),
  searches: store.get('rtyn-hist-searches', []),
  push(arr, item) {
    arr = arr.filter(x => x.id !== item.id);
    arr.unshift(item); arr.length = Math.min(arr.length, 30);
    store.set(arr === this.tools ? 'rtyn-hist-tools' : arr === this.games ? 'rtyn-hist-games' : 'rtyn-hist-searches', arr);
  },
  clear(kind) {
    if (kind === 'tools') { this.tools = []; store.set('rtyn-hist-tools', []); }
    if (kind === 'games') { this.games = []; store.set('rtyn-hist-games', []); }
    if (kind === 'searches') { this.searches = []; store.set('rtyn-hist-searches', []); }
  }
};

/* ---------------- Notifikasi ---------------- */
RT.notif = {
  items: store.get('rtyn-notif', [
    { id: 'n-welcome', kind: 'info', title: 'Selamat datang di RyntaxTools 2.0', body: 'Platform super: tools, game, AI, rewards, dan komunitas dalam satu tempat.', at: Date.now(), read: false }
  ]),
  push(kind, title, body) {
    this.items.unshift({ id: 'n' + Date.now() + Math.random().toString(36).slice(2, 6), kind, title, body, at: Date.now(), read: false });
    this.items = this.items.slice(0, 40); this.save(); this.renderBadge();
  },
  save() { store.set('rtyn-notif', this.items); },
  unread() { return this.items.filter(n => !n.read).length; },
  markAllRead() { this.items.forEach(n => n.read = true); this.save(); this.renderBadge(); this.render(); },
  renderBadge() {
    const b = $('#hdr-bell-badge'); if (!b) return;
    const c = this.unread(); b.textContent = c > 9 ? '9+' : c; b.style.display = c ? 'inline-block' : 'none';
  },
  render() {
    const panel = $('#rt-notif-panel'); if (!panel) return;
    if (!this.items.length) { panel.innerHTML = '<div style="padding:22px;text-align:center;color:var(--rt-muted)">Belum ada notifikasi.</div>'; return; }
    panel.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;padding:13px 15px;border-bottom:1px solid var(--rt-line)"><b>Notifikasi</b><button class="rt-btn ghost" style="min-height:34px;padding:6px 12px;font-size:.78rem" id="rt-nf-read">Tandai dibaca</button></div>' +
      this.items.map(n => '<div class="rt-notif-item' + (n.read ? '' : ' unread') + '"><i class="fas ' + ({ xp: 'fa-star', reward: 'fa-coins', system: 'fa-bullhorn', social: 'fa-user-plus', info: 'fa-circle-info' }[n.kind] || 'fa-bell') + '"></i><div><b>' + esc(n.title) + '</b><p>' + esc(n.body) + '</p><small style="color:var(--rt-faint);font-size:.7rem">' + new Date(n.at).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' }) + '</small></div></div>').join('');
    const b = $('#rt-nf-read'); if (b) b.onclick = () => this.markAllRead();
  }
};

/* ---------------- Navigasi & kerangka UI ---------------- */
const NAV = [
  { group: 'Utama' },
  { id: 'home', icon: 'fa-house', label: 'Beranda' },
  { id: 'search', icon: 'fa-toolbox', label: 'Tools Center' },
  { id: 'game', icon: 'fa-gamepad', label: 'Game' },
  { id: 'community', icon: 'fa-comments', label: 'Komunitas' },
  { group: 'Layanan' },
  { id: 'ai', icon: 'fa-robot', label: 'Ryntax AI' },
  { id: 'cloud', icon: 'fa-cloud-arrow-up', label: 'Ryntax Cloud' },
  { id: 'rewards', icon: 'fa-trophy', label: 'Leaderboard' },
  { group: 'Pribadi' },
  { id: 'favorites', icon: 'fa-heart', label: 'Favorit' },
  { id: 'history', icon: 'fa-clock-rotate-left', label: 'Riwayat' },
  { id: 'profile', icon: 'fa-user', label: 'Akun Saya' }
];
RT.nav = {
  current: 'home',
  go(id) {
    if (id === 'arcade') id = 'game';
    if (id === 'game') { showPage('game'); this.setActive('game'); return; }
    if (id === 'search') { showPage('search'); this.setActive('search'); return; }
    if (id === 'profile') { showPage('profile'); this.setActive('profile'); return; }
    let page = document.getElementById(id + '-page');
    if (!page && RT.buildPage) { RT.buildPage(id); page = document.getElementById(id + '-page'); }
    if (!page) { toast('Halaman sedang disiapkan.'); return; }
    showPage(id);
    this.setActive(id);
  },
  setActive(id) {
    this.current = id;
    $$('.rt-side-item,.rt-drawer-item').forEach(a => a.classList.toggle('active', a.dataset.page === id));
    $$('.nav-item').forEach(n => n.classList.remove('active'));
    const map = { home: 'nav-home', search: 'nav-search', game: 'nav-game', community: 'nav-chat', profile: 'nav-profile' };
    const el = document.getElementById(map[id]); if (el) el.classList.add('active');
  },
  build() {
    const side = $('#rt-sidebar'), drawer = $('#rt-drawer-list');
    const html = NAV.map(n => n.group ? '<div class="rt-side-label">' + n.group + '</div>' :
      '<a class="rt-side-item" data-page="' + n.id + '"><i class="fas ' + n.icon + '"></i><span>' + n.label + '</span></a>').join('');
    if (side) side.innerHTML = html;
    if (drawer) drawer.innerHTML = html;
    $$('#rt-sidebar .rt-side-item, #rt-drawer-list .rt-side-item').forEach(a => a.addEventListener('click', () => {
      RT.nav.go(a.dataset.page); RT.drawer(false);
    }));
  }
};
RT.drawer = function (open) { const d = $('#rt-drawer'); if (d) d.classList.toggle('open', !!open); };

/* ---------------- Pencarian global ---------------- */
RT.globalSearch = {
  open: null,
  bind(inputId) {
    const inp = document.getElementById(inputId); if (!inp) return;
    let box = inp.parentElement.querySelector('.rt-hero-results');
    if (!box) { return; }
    inp.addEventListener('input', () => this.render(inp, box));
    inp.addEventListener('focus', () => this.render(inp, box));
    document.addEventListener('click', e => { if (!inp.parentElement.contains(e.target)) box.style.display = 'none'; });
  },
  render(inp, box) {
    const q = inp.value.trim().toLowerCase();
    if (q.length < 2) { box.style.display = 'none'; return; }
    const tools = RT.catalog().filter(t => (t.name + ' ' + t.desc + ' ' + t.keywords + ' ' + t.category).toLowerCase().includes(q)).slice(0, 8);
    const games = RT.gameCatalog().filter(g => (g.name + ' ' + g.desc).toLowerCase().includes(q)).slice(0, 5);
    if (!tools.length && !games.length) { box.innerHTML = '<div style="padding:16px;color:var(--rt-muted);font-size:.85rem">Tidak ada hasil untuk “' + esc(inp.value) + '”.</div>'; box.style.display = 'block'; return; }
    box.innerHTML =
      (games.length ? '<div class="rt-res-group">Game</div>' + games.map(g => '<div class="rt-res-item" data-kind="game" data-id="' + g.id + '"><i class="fas fa-gamepad"></i><div><b>' + esc(g.name) + '</b><small>' + esc(g.category) + '</small></div></div>').join('') : '') +
      (tools.length ? '<div class="rt-res-group">Tools</div>' + tools.map(t => '<div class="rt-res-item" data-kind="tool" data-id="' + t.id + '">' + t.iconHtml + '<div><b>' + esc(t.name) + '</b><small>' + esc(t.category) + '</small></div></div>').join('') : '');
    box.style.display = 'block';
    box.querySelectorAll('.rt-res-item').forEach(it => it.addEventListener('click', () => {
      const kind = it.dataset.kind, id = it.dataset.id;
      RT.history.push(RT.history.searches, { id, title: inp.value, at: Date.now() });
      if (kind === 'tool') { const t = (window.tools || []).find(x => x.id === id); if (t) openToolDetail(t); }
      else { const g = RT.gameCatalog().find(x => x.id === id); if (g && g.source === 'tool') openToolDetail(g.tool); }
      box.style.display = 'none'; inp.value = '';
    }));
  }
};

/* ---------------- Hook aksi nyata (anti XP palsu) ---------------- */
RT.hook = function () {
  if (window.openToolDetail) {
    const orig = openToolDetail;
    window.openToolDetail = function (tool) {
      orig.apply(this, arguments);
      if (tool && tool.id && !(window.RT_AUTH_LOCKED && window.RT_AUTH_LOCKED(tool))) {
        RT.xp.markUsedTool(tool.id);
        RT.history.push(RT.history.tools, { id: tool.id, title: tool.name, desc: tool.desc || '', at: Date.now() });
        RT.xp.award('tool-open', 4, 'Membuka tool: ' + tool.name, 40);
      }
    };
  }
  /* Arcade dideklarasikan dengan `const` (bukan properti window), jadi cek lewat typeof, bukan window.Arcade */
  if (typeof Arcade !== 'undefined' && Arcade && Arcade.open && !Arcade.open._rtHook) {
    const orig = Arcade.open;
    Arcade.open = function (key) {
      orig.apply(this, arguments);
      RT.xp.markPlayed(key);
      RT.history.push(RT.history.games, { id: key, title: 'Game ' + key, at: Date.now() });
      RT.xp.award('game-open', 5, 'Memainkan game: ' + key, 25, 1);
    };
    Arcade.open._rtHook = true;
  }
};

/* ---------------- Inisialisasi ---------------- */
document.addEventListener('DOMContentLoaded', () => {
  RT.hook();
  RT.nav.build();
  RT.notif.renderBadge();
  // Remap tombol header lama
  const bell = $('#hdr-bell, .header-actions .fa-bell');
  document.querySelectorAll('.header-actions .icon-btn').forEach((b, i) => {
    if (b.querySelector('.fa-bell')) { b.id = 'hdr-bell'; b.onclick = (e) => { e.stopPropagation(); const p = $('#rt-notif-panel'); if (p) { p.style.display = p.style.display === 'block' ? 'none' : 'block'; RT.notif.render(); } }; }
    else if (b.querySelector('.fa-user')) { b.onclick = () => RT.nav.go('profile'); }
  });
  // Remap bottom nav
  const bind = (id, page) => { const el = document.getElementById(id); if (el) { el.onclick = (e) => { e.preventDefault(); RT.nav.go(page); }; } };
  bind('nav-home', 'home'); bind('nav-search', 'search'); bind('nav-game', 'game'); bind('nav-chat', 'community'); bind('nav-profile', 'profile');
  const labelMap = { 'nav-home': 'BERANDA', 'nav-search': 'TOOLS', 'nav-game': 'GAME', 'nav-chat': 'KOMUNITAS', 'nav-profile': 'AKUN' };
  Object.keys(labelMap).forEach(id => { const el = document.getElementById(id); const s = el && el.querySelector('span'); if (s) s.textContent = labelMap[id]; });
});
})();
} catch (e) { console.error('[fitur blok 1]', e); }

;try {
/* ---------- blok 2 ---------- */
/* =====================================================================
   RYNTAX UPGRADE — CHUNK B2: scaffold DOM, auth lokal, profil, beranda,
   rewards, favorites, history, dan shell halaman baru.
   ===================================================================== */
(function () {
'use strict';
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = RT.esc, store = RT.store, toast = RT.toast;

/* ---------- Scaffold global ---------- */
function scaffold() {
  document.body.insertAdjacentHTML('beforeend',
    '<aside id="rt-sidebar" class="rt-sidebar"></aside>' +
    '<div id="rt-drawer" class="rt-drawer"><div class="rt-scrim" data-close="1"></div><div class="rt-panel"><div id="rt-drawer-list"></div></div></div>' +
    '<div id="rt-notif-panel" class="rt-notif-panel" style="display:none"></div>' +
    '<div id="rt-modal-root"></div>');
  // Tombol burger di header (mobile)
  const header = $('header');
  if (header && !$('#rt-burger')) {
    header.insertAdjacentHTML('afterbegin', '<button id="rt-burger" class="rt-burger rt-btn ghost" style="min-height:40px;padding:8px 12px" aria-label="Menu"><i class="fas fa-bars"></i></button>');
    $('#rt-burger').onclick = () => RT.drawer(true);
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-close]')) RT.drawer(false); });
  document.addEventListener('click', e => {
    const p = $('#rt-notif-panel');
    if (p && p.style.display === 'block' && !e.target.closest('#rt-notif-panel') && !e.target.closest('.fa-bell')) p.style.display = 'none';
  });
}

/* ---------- Pembuat halaman dinamis ---------- */
RT.pages = {};
RT.buildPage = function (id) {
  let sec = document.getElementById(id + '-page');
  if (sec) return sec;
  sec = document.createElement('section');
  sec.id = id + '-page'; sec.className = 'page';
  const main = $('main.container') || document.querySelector('main');
  main.appendChild(sec);
  const fn = RT.pages[id]; if (fn) fn(sec);
  return sec;
};

/* ---------- Modal ---------- */
RT.modal = function (html) {
  const root = $('#rt-modal-root');
  root.innerHTML = '<div class="rt-modal-backdrop"><div class="rt-modal" role="dialog" aria-modal="true">' + html + '</div></div>';
  const bd = root.querySelector('.rt-modal-backdrop');
  bd.addEventListener('click', e => { if (e.target === bd) RT.closeModal(); });
  return root;
};
RT.closeModal = function () { const r = $('#rt-modal-root'); if (r) r.innerHTML = ''; };

/* =====================================================================
   AKUN LOKAL (mode demo; siap dihubungkan ENDPOINTS.auth)
   ===================================================================== */
const USERS_KEY = 'rtyn-users-v1', SESSION_KEY = 'rtyn-session-v1';
async function hash(pw, salt) {
  if (window.RT_SEC && RT_SEC.isModern(salt) && window.crypto && crypto.subtle) return RT_SEC.pbkdf2(pw, salt); // PBKDF2 untuk akun baru/migrasi
  const data = salt + '::' + pw;
  if (window.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 5381; for (let i = 0; i < data.length; i++) h = ((h << 5) + h + data.charCodeAt(i)) >>> 0;
  return 'f' + h.toString(36) + salt.length;
}
RT.auth = {
  users: store.get(USERS_KEY, []),
  session: store.get(SESSION_KEY, null),
  _save() { store.set(USERS_KEY, this.users); },
  _session() { store.set(SESSION_KEY, this.session); try { RT.xp && RT.xp.reload(); } catch (e) { } },
  me() { return this.session ? this.users.find(u => u.id === this.session.uid) || null : null; },
  async register(username, display, pw, pw2) {
    username = String(username || '').trim().toLowerCase().replace(/^@/, '');
    if (username.length < 3) throw new Error('Username minimal 3 karakter.');
    if (!display.trim()) display = username;
    if (pw.length < 6) throw new Error('Kata sandi minimal 6 karakter.');
    if (pw !== pw2) throw new Error('Konfirmasi kata sandi tidak sama.');
    if (this.users.some(u => u.username === username)) throw new Error('Username sudah dipakai.');
    const salt = Math.random().toString(36).slice(2, 10);
    const u = { id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), username, displayName: display.trim(), bio: '', avatar: '', role: 'user', salt, passHash: await hash(pw, salt), createdAt: Date.now() };
    this.users.push(u); this._save();
    this.session = { uid: u.id, at: Date.now() }; this._session();
    RT.notif.push('social', 'Akun dibuat', 'Selamat datang, @' + username + '! Mode lokal: data tersimpan di perangkat ini.');
    return u;
  },
  async login(username, pw) {
    username = String(username || '').trim().toLowerCase().replace(/^@/, '');
    const u = this.users.find(x => x.username === username);
    if (!u) throw new Error('Akun tidak ditemukan. Daftar dulu, atau gunakan akun demo.');
    const h = await hash(pw, u.salt);
    if (h !== u.passHash) throw new Error('Kata sandi salah.');
    this.session = { uid: u.id, at: Date.now() }; this._session();
    RT.xp.award('login', 15, 'Login harian', 1);
    RT.notif.push('social', 'Berhasil masuk', 'Selamat datang kembali, @' + u.username + '.');
    return u;
  },
  async confirmLogout() {
    const me = this.me();
    const ok = await (window.RyntaxConfirm ? window.RyntaxConfirm({
      title: 'Keluar dari akun?', danger: true, okText: 'Ya, keluar', cancelText: 'Batal',
      message: (me ? 'Kamu akan keluar dari @' + me.username + '.' : 'Kamu akan keluar dari akun ini.') + '\nLevel, XP, dan koin tetap tersimpan untuk akun ini.'
    }) : Promise.resolve(confirm('Keluar dari akun?')));
    if (ok) this.logout();
    return ok;
  },
  logout() { this.session = null; this._session(); toast('Anda keluar dari akun.'); RT.profile && RT.profile.render(); },
  async resetPassword(username, newPw) {
    const u = this.users.find(x => x.username === String(username || '').trim().toLowerCase().replace(/^@/, ''));
    if (!u) throw new Error('Username tidak ditemukan di perangkat ini.');
    if (newPw.length < 6) throw new Error('Kata sandi baru minimal 6 karakter.');
    u.salt = Math.random().toString(36).slice(2, 10); u.passHash = await hash(newPw, u.salt); this._save();
    throw new Error('Mode lokal: sandi diperbarui di perangkat ini. Di situs sungguhan, reset wajib lewat email/backend (ENDPOINTS.auth).');
  },
  updateProfile(patch) { const u = this.me(); if (!u) return; Object.assign(u, patch); this._save(); try { window.dispatchEvent(new CustomEvent('rt:profile-updated')); } catch (e) { } },
  isAdmin() { const u = this.me(); return !!(u && u.role === 'admin'); }
};
// (Akun admin demo admin/admin123 DIHAPUS demi keamanan. Admin ditentukan lewat RT_SECURITY_CONFIG.adminEmails di index.html.)

/* ---------- Modal login / register ---------- */
RT.authModal = function (mode) {
  const m = RT.modal(
    '<h3 id="rt-am-title">Masuk Akun RyntaxTools</h3>' +
    '<div class="rt-chip-row" style="margin-bottom:14px"><button class="rt-chip ' + (mode !== 'forgot' ? 'active' : '') + '" data-m="login">Masuk</button><button class="rt-chip" data-m="register" data-m2="1">Daftar</button><button class="rt-chip" data-m="forgot">Lupa sandi</button></div>' +
    '<div id="rt-am-body"></div>');
  const body = $('#rt-am-body', m);
  const show = m2 => {
    $('#rt-am-title', m).textContent = { login: 'Masuk Akun', register: 'Buat Akun Baru', forgot: 'Atur Ulang Sandi' }[m2];
    $$('.rt-chip', m).forEach(c => c.classList.toggle('active', c.dataset.m === m2));
    if (m2 === 'login') body.innerHTML = fields('login') + submit('Masuk');
    if (m2 === 'register') body.innerHTML = fields('register') + submit('Daftar');
    if (m2 === 'forgot') body.innerHTML = fields('forgot') + submit('Reset');
    wire(m2);
  };
  const fields = k => (k === 'register'
    ? '<div class="rt-field"><label class="rt-label">Username</label><input class="rt-input" id="am-user" placeholder="mis. ryntax_warrior"></div><div class="rt-field"><label class="rt-label">Nama tampil</label><input class="rt-input" id="am-name" placeholder="Nama yang ditampilkan"></div><div class="rt-field"><label class="rt-label">Kata sandi</label><input class="rt-input" id="am-pw" type="password" placeholder="Min. 6 karakter"></div><div class="rt-field"><label class="rt-label">Ulangi sandi</label><input class="rt-input" id="am-pw2" type="password"></div>'
    : k === 'forgot'
    ? '<div class="rt-field"><label class="rt-label">Username</label><input class="rt-input" id="am-user" placeholder="username"></div><div class="rt-field"><label class="rt-label">Sandi baru</label><input class="rt-input" id="am-pw" type="password" placeholder="Min. 6 karakter"></div>'
    : '<div class="rt-field"><label class="rt-label">Username</label><input class="rt-input" id="am-user" placeholder="username"></div><div class="rt-field"><label class="rt-label">Kata sandi</label><input class="rt-input" id="am-pw" type="password" placeholder="••••••••"></div>');
  const submit = t => '<button class="rt-btn primary" id="am-go" style="width:100%">' + t + '</button><p id="am-err" style="color:var(--rt-red);font-size:.82rem;margin-top:10px;min-height:1em"></p>';
  const wire = k => {
    $$('.rt-chip', m).forEach(c => c.onclick = () => show(c.dataset.m));
    $('#am-go', m).onclick = async () => {
      const err = $('#am-err', m); err.textContent = '';
      try {
        if (k === 'login') await RT.auth.login($('#am-user', m).value, $('#am-pw', m).value);
        if (k === 'register') await RT.auth.register($('#am-user', m).value, $('#am-name', m).value, $('#am-pw', m).value, $('#am-pw2', m).value);
        if (k === 'forgot') await RT.auth.resetPassword($('#am-user', m).value, $('#am-pw', m).value);
        RT.closeModal(); RT.profile.render(); RT.nav.go('profile');
      } catch (e) { err.textContent = e.message; }
    };
  };
  show(mode || 'login');
};

/* =====================================================================
   HALAMAN PROFIL
   ===================================================================== */
RT.profile = {
  render() {
    const page = $('#profile-page'); if (!page) return;
    const me = RT.auth.me();
    const lvl = RT.xp.levelOf(RT.xp.data.xp);
    RT.coins.refresh();
    const favT = RT.fav.tools.length, favG = RT.fav.games.length;
    const histT = RT.history.tools.length, histG = RT.history.games.length;
    const pct = Math.max(0, Math.min(100, lvl.into / lvl.need * 100));
    const nf = n => Number(n || 0).toLocaleString('id-ID');
    const online = navigator.onLine !== false;
    const card = (go, icon, value, label) =>
      '<button type="button" class="pfx-stat" data-pfgo="' + go + '">' + icon + '<span class="pfx-stat-tx"><b>' + value + '</b><small>' + label + '</small></span><i class="fas fa-chevron-right pfx-go"></i></button>';
    /* streak resmi dari server bila sudah dimuat; belum login = api abu-abu */
    const rs = window.RxStreak && window.RxStreak.state && window.RxStreak.state();
    const sDays = me ? ((rs && rs.streak_day != null) ? rs.streak_day : RT.xp.data.streak) | 0 : 0;
    const tab = this.tab || 'main';
    const tabBtn = (k, label) => '<button type="button" role="tab" data-pftab="' + k + '" aria-selected="' + (k === tab) + '">' + label + '</button>';
    const pane = (k, inner) => '<div class="pfx-pane" data-pfpane="' + k + '"' + (k === tab ? '' : ' hidden') + '>' + inner + '</div>';
    const since = me && me.createdAt ? new Date(me.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    const act = (key, icon, label) => '<button type="button" class="pfx-act" data-pfact="' + key + '"><i class="fas ' + icon + '"></i><span>' + label + '</span></button>';
    page.innerHTML =
      '<div class="rt-card pfx">' +
        '<div class="pfx-banner" data-pfx-banner>' + (me ? '<div class="pfx-tools"><button type="button" data-pfact="privacy" aria-label="Privasi"><i class="fas fa-lock"></i></button><button type="button" data-pfact="share" aria-label="Bagikan profil"><i class="fas fa-share-nodes"></i></button><button type="button" data-pfact="banner" aria-label="Ganti banner"><i class="fas fa-image"></i></button></div>' : '') + '</div>' +
        '<div class="pfx-avwrap">' +
          '<div class="pfx-ring" data-rx-av="1"><div class="pfx-av">' +
            (me && me.avatar ? '<img src="' + me.avatar + '" alt="avatar">' : '<i class="fas fa-user-astronaut"></i>') + '</div></div>' +
          (online ? '<span class="pfx-dot" title="Online"></span>' : '') +
        '</div>' +
        '<h2 class="pfx-name"><span data-rx-name="1">' + (me ? esc(me.displayName) : 'Guest User') + '</span>' +
          (me && me.role === 'admin' ? '<i class="fas fa-circle-check pfx-verified" title="Admin" aria-label="Admin"></i>' : '') + '</h2>' +
        '<p class="pfx-user">@' + (me ? esc(me.username) : 'guest_ryntax') + '</p>' +
        '<div class="pfx-tags" data-rx-tags></div>' +
        '<div class="pfx-meta"><span class="pfx-pill' + (online ? ' on' : '') + '"><i class="pfx-led"></i>' + (online ? 'Online' : 'Offline') + '</span></div>' +
        (me ? '<div class="pfx-btns"><button type="button" class="pfx-edit" id="pf-edit"><i class="fas fa-pen"></i> Edit Profil</button><button type="button" class="pfx-edit ghost" data-pfact="privacy"><i class="fas fa-lock"></i> Privasi</button></div>'
            : '<button type="button" class="pfx-edit" id="pf-login"><i class="fas fa-right-to-bracket"></i> Masuk / Daftar</button>') +
        '<div class="pfx-stats pfx-q3">' +
          card('shop', '<span class="pfx-coin">$</span>', '<span data-rt-coins>' + RT.xp.data.coins + '</span>', 'Koin') +
          card('favorites', '<i class="fas fa-star pfx-ic violet"></i>', favT + favG, 'Favorit') +
          card('history', '<i class="far fa-clock pfx-ic blue"></i>', histT + histG, 'Riwayat') +
        '</div>' +
        '<div class="pfx-tabs" role="tablist">' + tabBtn('main', 'Main') + tabBtn('activity', 'Activity') + tabBtn('achievements', 'Achievements') + '</div>' +
        pane('main',
          '<h4>About Me</h4><div class="pfx-about">' + (me && me.bio ? esc(me.bio) : '<span class="pfx-muted">Belum ada bio.</span>') + '</div>' +
          '<div class="pfx-duo"><div class="pfx-info"><small>Member Since</small><b>' + (since || '<span class="pfx-muted">-</span>') + '</b></div>' +
            '<button type="button" class="pfx-info" data-pfgo="rewards"><small>Level Pengguna</small><b>Lv ' + lvl.level + '</b><div class="pfx-bar" role="progressbar" aria-label="XP Progress" aria-valuemin="0" aria-valuemax="' + lvl.need + '" aria-valuenow="' + lvl.into + '"><i style="width:' + pct + '%"></i></div><small>' + nf(lvl.into) + ' / ' + nf(lvl.need) + ' XP</small></button></div>' +
          '<div class="pfx-fire" data-pffire>' + (window.RxFlame ? window.RxFlame.row(sDays, !!me) : '<b>' + sDays + ' hari beruntun</b>') + '</div>' +
          '<h4>Statistik</h4><div class="pfx-sgrid">' +
            [['friends', 'Teman', '-'], ['wins', 'Kemenangan', '-'], ['games', 'Game Dimainkan', histG], ['tools', 'Tools Dibuka', histT]].map(x => '<div class="pfx-sc"><b data-pfs="' + x[0] + '">' + x[2] + '</b><span>' + x[1] + '</span></div>').join('') +
          '</div><button type="button" class="pfx-link" data-pfact="statistik">Lihat Semua</button>' +
          '<h4>Private Note</h4><textarea class="pfx-box" id="pf-note" rows="2" maxlength="500" placeholder="Hanya kamu, tersimpan di perangkat ini"></textarea>' +
          '<div class="pfx-acts">' +
            act('badge', 'fa-award', 'Badge') + act('koleksi', 'fa-gift', 'Koleksi') + act('statistik', 'fa-chart-column', 'Statistik') + act('sosial', 'fa-link', 'Sosial') +
          '</div>') +
        pane('activity', this.activityHtml()) +
        pane('achievements', this.achievementHtml()) +
      '</div>' +
      '<div class="rt-grid" style="margin-top:14px">' +
        this.item('fa-trophy', 'Leaderboard', 'Peringkat pemain berdasarkan level', 'rewards') +
        this.item('fa-heart', 'Favorit Saya', favT + ' tools · ' + favG + ' game', 'favorites') +
        this.item('fa-clock-rotate-left', 'Riwayat Penggunaan', histT + ' tools · ' + histG + ' game', 'history') +
        this.item('fa-cloud-arrow-up', 'Ryntax Cloud', 'Penyimpanan file pribadi', 'cloud') +
        this.item('fa-robot', 'Ryntax AI', 'Asisten pintar & template', 'ai') +
        this.item('fa-comments', 'Komunitas', 'Obrolan & teman', 'community') +
        (RT.auth.isAdmin() ? this.item('fa-shield-halved', 'Admin Control Center', 'Kelola platform', 'admin') : '') +
        (me ? this.item('fa-right-from-bracket', 'Keluar', 'Keluar dari akun ini', 'pf-out') : '') +
      '</div>';
    try { if (me && window.rxApplyProfileStyle) window.rxApplyProfileStyle(page); } catch (e) { }
    const lg = $('#pf-login', page); if (lg) lg.onclick = () => RT.authModal('login');
    $$('.rt-menu-item-x', page).forEach(it => it.onclick = () => {
      const p = it.dataset.page;
      if (p === 'pf-out') RT.auth.confirmLogout(); else RT.nav.go(p);
    });
    $$('[data-pfgo]', page).forEach(b => b.onclick = () => { if (b.dataset.pfgo === 'shop') this.community('shop'); else RT.nav.go(b.dataset.pfgo); });
    $$('[data-pfact]', page).forEach(b => b.onclick = () => this.open(b.dataset.pfact));
    const ed = $('#pf-edit', page); if (ed) ed.onclick = () => this.editModal();
    $$('[data-pftab]', page).forEach(b => b.onclick = () => {
      this.tab = b.dataset.pftab;
      $$('[data-pftab]', page).forEach(x => x.setAttribute('aria-selected', String(x === b)));
      $$('[data-pfpane]', page).forEach(p => { p.hidden = p.dataset.pfpane !== this.tab; });
    });
    const note = $('#pf-note', page), noteKey = 'rx-pnote:self:' + (me ? me.id : 'guest');
    try { note.value = localStorage.getItem(noteKey) || ''; } catch (e) { }
    note.oninput = () => { try { localStorage.setItem(noteKey, note.value); } catch (e) { } };
    if (me) { this.paintBanner(); this.paintStats(); }
  },
  /* Angka komunitas (teman, kemenangan, dst.) dari server yang sama dengan yang dilihat pengunjung */
  /* Ganti ikon api & jumlah hari; login diperiksa ke sesi Supabase, bukan hanya data lokal */
  paintFlame(days, loggedIn) {
    const el = document.querySelector('#profile-page [data-pffire]'); if (!el || !window.RxFlame) return;
    el.innerHTML = window.RxFlame.row(days, loggedIn);
  },
  async paintStats() {
    try {
      const rp = window.RxPublicProfile;
      if (rp && rp.signedIn && !(await rp.signedIn())) return this.paintFlame(0, false);
      const d = window.RxPublicProfile && await window.RxPublicProfile.mineData(); if (!d) return;
      const set = (k, v) => { const el = document.querySelector('#profile-page [data-pfs="' + k + '"]'); if (el && v != null) el.textContent = v; };
      this.paintFlame(d.streak, true);
      set('friends', d.friends_count); set('wins', d.wins); set('games', d.games); set('tools', d.tools);
    } catch (e) { }
  },
  /* Banner sama dengan yang dilihat orang lain (rx_profile_ext); tanpa login/SQL dipakai warna bawaan */
  async paintBanner() {
    try {
      if (!this.banner || Date.now() - this.banner.t > 15000) {
        const v = window.RxPublicProfile && await window.RxPublicProfile.mine();
        if (!v) return;
        this.banner = { v, t: Date.now() };
      }
      const el = document.querySelector('#profile-page [data-pfx-banner]'); if (!el) return;
      const v = this.banner.v;
      el.style.background = v.cover ? 'url("' + v.cover + '") center/cover' : v.background;
    } catch (e) { }
  },
  activityHtml() {
    const list = RT.history.tools.map(x => Object.assign({ icon: 'fa-toolbox' }, x)).concat(RT.history.games.map(x => Object.assign({ icon: 'fa-gamepad' }, x)))
      .sort((a, b) => b.at - a.at).slice(0, 10);
    return '<h4>Aktivitas Terbaru</h4>' + (list.length ? '<div class="pfx-box">' + list.map(x => '<div class="pfx-row"><i class="fas ' + x.icon + '"></i><div><b>' + esc(x.title) + '</b><small>' + new Date(x.at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) + '</small></div></div>').join('') + '</div>' : '<div class="pfx-box pfx-muted">Belum ada aktivitas.</div>');
  },
  achievementHtml() {
    const d = RT.xp.data;
    const row = (icon, title, sub, right, dim) => '<div class="pfx-row' + (dim ? ' dim' : '') + '"><i class="fas ' + icon + '"></i><div><b>' + title + '</b><small>' + sub + '</small></div><span>' + right + '</span></div>';
    return '<h4>Misi Harian</h4><div class="pfx-box">' + RT.xp.missionProgress().map(m => row(m.cur >= m.max ? 'fa-circle-check' : 'fa-trophy', m.title, '+' + m.reward + ' XP', m.cur + '/' + m.max)).join('') + '</div>' +
      '<h4>Lencana</h4><div class="pfx-box">' + RT.badges.map(b => { const got = d.badges.includes(b.id) || b.test(d); return row(b.icon, b.name, b.desc, got ? 'Didapat' : 'Terkunci', !got); }).join('') + '</div>';
  },
  /* Buka tab tertentu di Komunitas (Toko / Teman). Tab baru ada setelah halaman selesai dipasang, jadi ditunggu sebentar. */
  community(tab) {
    if (tab === 'shop') { const s = document.getElementById('community-page'); window.__rtOpenShop = !(s && s.dataset.wired); }
    RT.nav.go('community');
    let n = 0;
    const tick = () => {
      const chip = document.querySelector('#community-page [data-sb-tab="' + tab + '"]');
      if (chip && chip.onclick) chip.click(); else if (++n < 30) setTimeout(tick, 150);
    };
    setTimeout(tick, 200);
  },
  open(key) {
    if (key === 'privacy' || key === 'banner') {
      const rp = window.RxPublicProfile;
      const fail = () => RT.modal('<p style="margin:0">Masuk ke akun komunitas dulu untuk mengatur ' + (key === 'banner' ? 'banner' : 'privasi') + '.</p>');
      return rp ? rp.settings(key === 'banner' ? 'edit' : 'privacy').then(ok => { if (!ok) fail(); }) : fail();
    }
    if (key === 'share') {
      const url = location.origin + '/?profile=' + encodeURIComponent((RT.auth.me() || {}).username || '');
      if (navigator.share) return navigator.share({ title: 'Profil RyntaxTools', url }).catch(() => { });
      return navigator.clipboard.writeText(url).then(() => toast('Tautan profil disalin.'), () => toast(url));
    }
    if (key === 'koleksi') return this.community('shop');
    if (key === 'sosial') return this.community('friends');
    const d = RT.xp.data;
    const row = (icon, title, sub, right, dim) =>
      '<div class="pfx-row' + (dim ? ' dim' : '') + '"><i class="fas ' + icon + '"></i><div><b>' + title + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div><span>' + right + '</span></div>';
    let title, body;
    if (key === 'badge') {
      title = 'Badge';
      body = RT.badges.map(b => { const got = d.badges.includes(b.id) || b.test(d); return row(b.icon, b.name, b.desc, got ? 'Didapat' : 'Terkunci', !got); }).join('');
    } else {
      title = 'Statistik';
      body = row('fa-arrow-trend-up', 'Level', '', RT.xp.levelOf(d.xp).level) + row('fa-star', 'Total XP', '', d.xp) +
        row('fa-fire', 'Hari beruntun', '', d.streak) + row('fa-toolbox', 'Riwayat tools', '', RT.history.tools.length) +
        row('fa-gamepad', 'Riwayat game', '', RT.history.games.length);
    }
    const m = RT.modal('<h3 style="margin:0 0 12px">' + title + '</h3>' + body + '<button type="button" class="rt-btn" data-pfx-x style="width:100%;margin-top:12px">Tutup</button>');
    $('[data-pfx-x]', m).onclick = () => RT.closeModal();
  },
  stat(v, label) { return '<div class="rt-stat"><b>' + v + '</b><span>' + label + '</span></div>'; },
  item(icon, title, sub, page) {
    return '<div class="rt-tile rt-menu-item-x" data-page="' + page + '" style="flex-direction:row;align-items:center;gap:14px;cursor:pointer"><div class="rt-tile-icon" style="width:42px;height:42px;flex:none"><i class="fas ' + icon + '"></i></div><div style="min-width:0"><h4 style="margin:0">' + title + '</h4><p style="margin:2px 0 0">' + sub + '</p></div><i class="fas fa-chevron-right" style="margin-left:auto;color:var(--rt-faint)"></i></div>';
  },
  editModal() {
    const me = RT.auth.me(); if (!me) return;
    const NMAX = 30, BMAX = 160;
    const av0 = me.avatar ? '<img src="' + me.avatar + '" alt="avatar">' : '<i class="fas fa-user-astronaut"></i>';
    const m = RT.modal(
      '<div class="ep">' +
        '<button type="button" class="ep-x" id="ep-x" aria-label="Tutup"><i class="fas fa-xmark"></i></button>' +
        '<div class="ep-head"><h3>Edit Profil</h3><p>Perbarui nama, bio, dan foto profilmu.</p></div>' +
        '<div class="ep-av-wrap">' +
          '<label class="ep-av" for="ep-av" title="Ganti foto profil"><span class="ep-av-img" id="ep-prev">' + av0 + '</span><span class="ep-cam"><i class="fas fa-camera"></i></span></label>' +
          '<input type="file" id="ep-av" accept="image/*" hidden>' +
          '<div class="ep-av-txt"><b>Foto profil</b><span id="ep-fn">JPG, PNG atau WEBP · opsional</span></div>' +
        '</div>' +
        '<div class="ep-field"><div class="ep-lbl"><label for="ep-name">Nama tampil</label><em id="ep-nc">0/' + NMAX + '</em></div>' +
          '<div class="ep-in"><i class="fas fa-user"></i><input id="ep-name" maxlength="' + NMAX + '" autocomplete="off" placeholder="Nama kamu" value="' + esc(me.displayName) + '"></div></div>' +
        '<div class="ep-field"><div class="ep-lbl"><label for="ep-bio">Bio</label><em id="ep-bc">0/' + BMAX + '</em></div>' +
          '<div class="ep-in ep-ta"><i class="fas fa-pen-nib"></i><textarea id="ep-bio" rows="3" maxlength="' + BMAX + '" placeholder="Ceritakan sedikit tentang dirimu…">' + esc(me.bio) + '</textarea></div></div>' +
        '<div class="ep-field" id="ep-fxw" hidden><div class="ep-lbl"><label>Efek Profil <small style="font-weight:500;opacity:.7">· gratis</small></label></div>' +
          '<div class="ep-fxg" id="ep-fxg"></div><p class="ep-fxh">Efek tampil sekali saat profilmu dibuka. Ketuk <i class="fas fa-eye"></i> untuk melihat contohnya.</p></div>' +
        '<p id="ep-err" class="ep-err" role="alert"></p>' +
        '<div class="ep-act"><button type="button" class="ep-btn ghost" id="ep-cancel">Batal</button><button type="button" class="ep-btn pri" id="ep-go"><i class="fas fa-check"></i><span>Simpan</span></button></div>' +
      '</div>');
    const nm = $('#ep-name', m), bi = $('#ep-bio', m), av = $('#ep-av', m), err = $('#ep-err', m), go = $('#ep-go', m);
    const cnt = () => { $('#ep-nc', m).textContent = nm.value.length + '/' + NMAX; $('#ep-bc', m).textContent = bi.value.length + '/' + BMAX; };
    nm.oninput = bi.oninput = cnt; cnt();
    $('#ep-x', m).onclick = $('#ep-cancel', m).onclick = () => RT.closeModal();
    let pend = null;   /* foto baru (crop persegi 160px), dibuat saat file dipilih */
    const toSquare = (file, cb, bad) => {
      const rd = new FileReader();
      rd.onerror = bad;
      rd.onload = () => { const img = new Image(); img.onerror = bad; img.onload = () => {
        const c = document.createElement('canvas'), s = 160; c.width = c.height = s; const ctx = c.getContext('2d');
        const k = Math.min(img.width, img.height), sx = (img.width - k) / 2, sy = (img.height - k) / 2;
        ctx.drawImage(img, sx, sy, k, k, 0, 0, s, s); cb(c.toDataURL('image/jpeg', .85)); }; img.src = rd.result; };
      rd.readAsDataURL(file);
    };
    av.onchange = () => {
      const f = av.files[0]; err.textContent = ''; if (!f) return;
      if (!/^image\//.test(f.type)) { err.textContent = 'File harus berupa gambar.'; av.value = ''; return; }
      $('#ep-fn', m).textContent = f.name;
      toSquare(f, d => { pend = d; $('#ep-prev', m).innerHTML = '<img src="' + d + '" alt="preview">'; }, () => { err.textContent = 'Gambar tidak bisa dibaca, coba file lain.'; pend = null; });
    };
    /* Efek Profil gratis: pilih satu (atau tanpa efek), disimpan saat menekan Simpan */
    let fxSel = null, fxOrig = null;   /* null = belum dimuat */
    const fxList = (window.RXFX3D && RXFX3D.list) ? RXFX3D.list() : [];
    if (false && fxList.length && window.rxFxFree) {
      const wrap = $('#ep-fxw', m), grid = $('#ep-fxg', m);
      const paint = () => grid.querySelectorAll('.ep-fxt').forEach(t => t.classList.toggle('on', t.dataset.k === (fxSel || '')));
      grid.innerHTML = [{ key: '', name: 'Tanpa efek' }].concat(fxList).map(f =>
        '<div class="ep-fxt" data-k="' + f.key + '" role="button" tabindex="0" aria-label="' + esc(f.name) + '">' +
          (f.key ? '<span class="rxfx" data-fx="' + f.key + '" data-mode="still" aria-hidden="true"></span>' : '<span class="ep-fxn"><i class="fas fa-ban"></i></span>') +
          '<b>' + esc(f.name) + '</b>' +
          (f.key ? '<button type="button" class="ep-fxe" data-p="' + f.key + '" aria-label="Lihat contoh ' + esc(f.name) + '"><i class="fas fa-eye"></i></button>' : '') +
        '</div>').join('');
      grid.onclick = e => {
        const pv = e.target.closest('.ep-fxe');
        if (pv) { e.stopPropagation(); RXFX3D.preview(pv.dataset.p, { name: me.displayName || me.username, item: (fxList.filter(x => x.key === pv.dataset.p)[0] || {}).name, avatar: me.avatar ? '<img src="' + me.avatar + '" alt="">' : '' }); return; }
        const t = e.target.closest('.ep-fxt'); if (!t || fxSel === null) return;
        fxSel = t.dataset.k || ''; paint();
      };
      window.rxFxFree.get().then(v => { fxSel = fxOrig = v || ''; wrap.hidden = false; paint(); }).catch(() => { /* belum login / SQL belum dijalankan: bagian efek disembunyikan */ });
    }
    go.onclick = async () => {
      if (go.disabled) return; err.textContent = '';
      RT.auth.updateProfile({ displayName: nm.value.trim() || me.username, bio: bi.value.trim(), avatar: pend || me.avatar });
      let fxMsg = '';
      if (fxSel !== null && fxSel !== fxOrig) {
        go.disabled = true;
        try { await window.rxFxFree.set(fxSel); } catch (e) { fxMsg = ' Efek profil belum tersimpan (jalankan SQL-EFEK-PROFIL-GRATIS.sql di Supabase).'; }
        go.disabled = false;
      }
      RT.closeModal(); RT.profile.render(); toast('Profil disimpan.' + fxMsg);
    };
  }
};

/* =====================================================================
   BERANDA BARU
   ===================================================================== */
RT.home = {
  featured: ['ryntax-ai', 'youtube-dl', 'tiktok-dl', 'password-generator', 'qr-generator', 'remove-bg'],
  render() {
    const page = $('#home-page'); if (!page) return;
    const tools = RT.catalog(), games = RT.gameCatalog();
    const totalTools = tools.length, totalGames = games.filter(g => g.source !== 'soon').length;
    const recent = tools.slice(-8).reverse();
    const aiTools = tools.filter(t => /ai|penerjemah|makalah|caption|cerita|prompt/i.test(t.name + ' ' + t.category));
    const feat = (id, icon, title, sub, cls) => '<button class="rt-feat ' + cls + '" id="' + id + '" type="button"><span class="rt-feat-ic"><i class="fas ' + icon + '"></i></span><span class="rt-feat-tx"><b>' + title + '</b><small>' + sub + '</small></span><i class="fas fa-arrow-right rt-feat-go"></i></button>';
    page.innerHTML =
      '<div class="hero">' +
        '<div class="rt-hero-badge">RYNTAXTOOLS · PLATFORM SUPER</div>' +
        '<h1>Semua yang Kamu Butuhkan<br>dalam Satu Tempat</h1>' +
        '<p class="hero-sub">Tools produktivitas, studio AI, game, hadiah, dan komunitas — terpadu dalam satu dasbor futuristik.</p>' +
        '<div class="rt-hero-search"><i class="fas fa-magnifying-glass"></i><input class="rt-input" id="home-search" placeholder="Cari tools, kategori, atau game…" autocomplete="off"><div class="rt-hero-results" style="display:none"></div></div>' +
      '</div>' +
      '<div class="rt-stat-strip">' + this.stat('<span id="st-tools">' + totalTools + '</span>', 'Tools') + this.stat('<span id="st-games">' + totalGames + '</span>', 'Game') + this.stat('<span id="st-users">…</span>', 'Pengguna Terdaftar') + this.stat('<span id="st-coins" data-rt-coins>' + RT.xp.data.coins + '</span>', 'Koin') + '</div>' +
      '<div class="rt-section-title"><b><i class="fas fa-compass"></i> Mau Ngapain Hari Ini?</b></div>' +
      '<div class="rt-feat-list">' +
        feat('hm-tools', 'fa-toolbox', 'Jelajahi Tools', 'Ratusan alat siap pakai', 'f-blue') +
        feat('hm-ai', 'fa-robot', 'Ryntax AI', 'Asisten pintar untuk semua tugas', 'f-violet') +
        feat('hm-game', 'fa-gamepad', 'Main Game', 'Catur, Tic-Tac-Toe, dan lainnya', 'f-green') +
        feat('hm-shop', 'fa-store', 'Toko Koin', 'Tukar koinmu dengan hadiah', 'f-amber') +
      '</div>' +
      this.section('Akses Cepat', 'quick', this.tiles(tools.slice(0, 8), true)) +
      '<div class="rt-section-title"><b><i class="fas fa-wand-magic-sparkles"></i> Sorotan Ryntax</b><span class="rt-more" data-go="ai">Buka AI</span></div>' +
      '<div class="rt-grid cols-2">' + this.aiCard() + this.gameCard() + '</div>' +
      this.section('Tools Pilihan', 'feat', this.tiles(this.featured.map(id => tools.find(t => t.id === id)).filter(Boolean))) +
      this.section('Tools Terpopuler', 'pop', this.tiles(tools.filter(t => /hot|premium|terpopuler/i.test(t.badge)).slice(0, 8))) +
      this.section('Baru Ditambahkan', 'new', this.tiles(recent)) +
      this.section('Game Pilihan', 'games', this.gameTiles(games.slice(0, 6))) +
      '<div class="rt-section-title"><b><i class="fas fa-users"></i> Komunitas Ryntax</b><span class="rt-more" data-go="community">Kunjungi</span></div>' +
      '<div class="rt-card" style="display:flex;align-items:center;gap:16px;flex-wrap:wrap"><div class="rt-tile-icon" style="width:54px;height:54px"><i class="fa-solid fa-comments"></i></div><div style="flex:1;min-width:180px"><h4 style="font-weight:800">Gabung diskusi, tantang teman, dan naik papan peringkat.</h4><p style="color:var(--rt-muted);font-size:.84rem;margin-top:4px">Obrolan global, teman, lencana, dan misi mingguan. Mode realtime menyusul saat endpoint komunitas terhubung.</p></div><button class="rt-btn primary" data-go="community">Masuk Komunitas</button></div>' +
      '<div class="rt-section-title"><b><i class="fas fa-chart-line"></i> Statistik Saya</b></div>' +
      '<div class="rt-grid cols-4">' + this.stat(RT.xp.levelOf(RT.xp.data.xp).level, 'Level') + this.stat(RT.xp.data.xp, 'Total XP') + this.stat(RT.xp.data.streak, 'Hari Beruntun') + this.stat((RT.history.tools.length + RT.history.games.length), 'Aktivitas') + '</div>' +
      '<div class="rt-section-title"><b><i class="fa-solid fa-bullhorn"></i> Pengumuman</b></div><div id="rt-home-ann"></div>' +
      '<footer style="margin:30px 4px 10px;padding:22px;border-top:1px solid var(--rt-line);color:var(--rt-faint);font-size:.78rem;text-align:center"><b style="color:var(--rt-text)">RYNTAXTOOLS</b> — Semua yang kamu butuhkan dalam satu tempat.<br>Tools · AI · Game · Komunitas · Hadiah. © ' + new Date().getFullYear() + ' RyntaxTools. Mode demo lokal; fitur backend ditandai status konfigurasinya.</footer>';
    Array.from(page.children).forEach((el, i) => el.style.setProperty('--i', Math.min(i, 14)));
    $('#hm-tools').onclick = () => RT.nav.go('search');
    $('#hm-game').onclick = () => RT.nav.go('game');
    $('#hm-ai').onclick = () => RT.nav.go('ai');
    $('#hm-shop').onclick = () => {
      const sec = document.getElementById('community-page'), ready = !!(sec && sec.dataset.wired);
      window.__rtOpenShop = !ready;
      RT.nav.go('community');
      const chip = ready && sec.querySelector('[data-sb-tab="shop"]'); if (chip) chip.click();
    };
    $$('[data-go]', page).forEach(b => b.onclick = () => RT.nav.go(b.dataset.go));
    RT.globalSearch.bind('home-search');
    this.announcements();
    window.rtHomeStats && window.rtHomeStats();
  },
  stat(v, label) { return '<div class="rt-stat"><b>' + v + '</b><span>' + label + '</span></div>'; },
  section(title, key, inner) { return '<div class="rt-section-title"><b><i class="fas fa-layer-group"></i> ' + title + '</b></div><div class="rt-grid cols-4">' + inner + '</div>'; },
  tiles(list, quick) {
    return list.map(t => '<div class="rt-tile" data-tool="' + t.id + '"><div class="rt-tile-icon">' + t.iconHtml + '</div><div><h4>' + esc(t.name) + '</h4><p>' + esc(t.desc || t.category) + '</p></div><div class="rt-tile-foot"><span class="rt-chip" style="padding:4px 10px;font-size:.72rem">' + esc(t.category) + '</span></div></div>').join('');
  },
  gameTiles(list) {
    return list.map(g => '<div class="rt-tile" data-game="' + g.id + '"><div class="rt-tile-icon"><i class="fas fa-gamepad"></i></div><div><h4>' + esc(g.name) + '</h4><p>' + esc(g.desc) + '</p></div><div class="rt-tile-foot"><span class="rt-rate">★ 4.7</span><span class="rt-chip" style="padding:4px 10px;font-size:.72rem">' + esc(g.category) + '</span></div></div>').join('') || '<div class="rt-card" style="grid-column:1/-1;color:var(--rt-muted)">Catur dan Tic-Tac-Toe tersedia di halaman Game.</div>';
  },
  aiCard() { return '<div class="rt-card" style="background:linear-gradient(150deg,rgba(158,162,167,.12),rgba(122,126,132,.16))"><div class="rt-tile-icon" style="margin-bottom:12px"><i class="fas fa-robot"></i></div><h4 style="font-weight:800;font-size:1.05rem">Asisten Ryntax AI</h4><p style="color:var(--rt-muted);font-size:.84rem;margin:8px 0 14px">Chat, ringkasan, caption, dan template coding. Sambungkan endpoint AI Anda; tombol tetap bekerja dengan mode template lokal bila backend kosong.</p><button class="rt-btn primary" data-go="ai">Buka Ryntax AI</button></div>'; },
  gameCard() { return '<div class="rt-card"><div class="rt-tile-icon" style="margin-bottom:12px"><i class="fas fa-gamepad"></i></div><h4 style="font-weight:800;font-size:1.05rem">Catur &amp; Tic-Tac-Toe</h4><p style="color:var(--rt-muted);font-size:.84rem;margin:8px 0 14px">Main catur online dengan kode room, atau Tic-Tac-Toe melawan bot dan berdua di satu HP.</p><button class="rt-btn primary" data-go="game">Mulai Main</button></div>'; },
  announcements() {
    const host = $('#rt-home-ann'); if (!host) return;
    const list = store.get('rtyn-announcements', [
      { id: 'a1', title: 'Upgrade RyntaxTools 2.0', body: 'Tema futuristik, Rewards, Game baru, dan Ryntax Cloud tersedia.', at: Date.now() }
    ]);
    host.innerHTML = list.slice(0, 4).map(a => '<div class="rt-card" style="margin-bottom:10px;display:flex;gap:12px;align-items:center"><i class="fa-solid fa-bullhorn" style="color:var(--rt-amber)"></i><div><b style="font-size:.9rem">' + esc(a.title) + '</b><p style="color:var(--rt-muted);font-size:.8rem;margin-top:2px">' + esc(a.body) + '</p></div></div>').join('');
  }
};

/* Klik kartu tool / game di beranda */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-tool]');
  if (t) { const tool = (window.tools || []).find(x => x.id === t.dataset.tool); if (tool) openToolDetail(tool); return; }
  const g = e.target.closest('[data-game]');
  if (g) RT.nav.go('game');
});

/* =====================================================================
   REWARDS
   ===================================================================== */
RT.badges = [
  { id: 'b-first', icon: 'fa-seedling', name: 'Langkah Awal', desc: 'Buka 1 tool', test: d => d.history.some(h => h.action === 'tool-open') },
  { id: 'b-tools', icon: 'fa-wrench', name: 'Tukang Tools', desc: 'Buka 15 sesi tool', test: d => d.history.filter(h => h.action === 'tool-open').length >= 15 },
  { id: 'b-gamer', icon: 'fa-gamepad', name: 'Petarung Game', desc: 'Mainkan 3 game', test: d => Object.values(d.played).flat().length >= 3 },
  { id: 'b-streak', icon: 'fa-fire', name: 'Konsisten', desc: 'Login 3 hari beruntun', test: d => d.streak >= 3 },
  { id: 'b-explorer', icon: 'fa-compass', name: 'Penjelajah', desc: 'Gunakan 5 kategori berbeda', test: d => new Set(d.history.filter(h => h.action === 'tool-open').map(h => h.label)).size >= 5 },
  { id: 'b-rich', icon: 'fa-coins', name: 'Kolektor Koin', desc: 'Kumpulkan 50 koin', test: d => d.coins >= 50 }
];
RT.pages['rewards'] = function (sec) {
  sec.innerHTML = '<div class="rt-page-head lbp-head"><div><h2><i class="fa-solid fa-ranking-star"></i> Leaderboard</h2><p>Peringkat pemain berdasarkan level tertinggi.</p></div></div><div id="rw-board"></div>';
  const board = $('#rw-board', sec);
  if (window.rtLeaderboard) window.rtLeaderboard(board);
  else { board.innerHTML = '<div class="lbp-empty"><b>Memuat leaderboard…</b></div>'; addEventListener('rt:board-ready', () => window.rtLeaderboard(board), { once: true }); }
};
RT.rewardsRender = function (host) {
  RT.coins.refresh();
  const d = RT.xp.data, lvl = RT.xp.levelOf(d.xp);
  const missions = RT.xp.missionProgress();
  const claimed = store.get('rtyn-missions-claimed', {});
  const day = new Date().toISOString().slice(0, 10);
  const checkDone = d.lastDay === day;
  host.innerHTML =
    '<div class="rt-grid cols-3">' +
      '<div class="rt-card"><div style="display:flex;align-items:center;gap:14px"><div class="rt-tile-icon" style="width:58px;height:58px"><i class="fa-solid fa-star"></i></div><div><div style="font-size:.8rem;color:var(--rt-muted)">LEVEL</div><b style="font-size:1.7rem;font-weight:800">' + lvl.level + '</b></div></div><div class="rt-xp-wrap" style="margin-top:12px"><i style="width:' + Math.min(100, lvl.into / lvl.need * 100) + '%"></i></div><small style="color:var(--rt-muted);font-size:.76rem">' + lvl.into + ' / ' + lvl.need + ' XP ke level ' + (lvl.level + 1) + '</small></div></div>' +
      '<div class="rt-card"><div class="rt-tile-icon" style="margin-bottom:10px"><i class="fa-solid fa-coins"></i></div><b style="font-size:1.7rem" data-rt-coins>' + d.coins + '</b><div style="color:var(--rt-muted);font-size:.8rem">Koin · sama dengan Toko Koin. Bertambah saat bermain game.</div><button class="rt-btn primary" id="rw-checkin" style="margin-top:12px;width:100%" ' + (checkDone ? 'disabled' : '') + '><i class="fa-solid fa-calendar-check"></i> ' + (checkDone ? 'Check-in hari ini selesai' : 'Check-in Harian (+30 XP)') + '</button></div>' +
      '<div class="rt-card"><div class="rt-tile-icon" style="margin-bottom:10px"><i class="fa-solid fa-fire"></i></div><b style="font-size:1.7rem">' + d.streak + ' hari</b><div style="color:var(--rt-muted);font-size:.8rem">Login beruntun</div><div style="color:var(--rt-faint);font-size:.72rem;margin-top:8px">Buka setiap hari untuk menaikkan streak.</div></div>' +
    '</div>' +
    '<div class="rt-section-title"><b><i class="fa-solid fa-list-check"></i> Misi Harian</b></div><div class="rt-grid cols-2">' + missions.map(m => {
      const done = m.cur >= m.max, key = m.id + ':' + day, claimedIt = claimed[key];
      return '<div class="rt-card"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><b style="font-size:.9rem">' + m.title + '</b><span class="rt-chip" style="font-size:.72rem">' + m.cur + '/' + m.max + '</span></div><div class="rt-xp-wrap" style="margin:10px 0"><i style="width:' + (m.cur / m.max * 100) + '%"></i></div><button class="rt-btn ' + (done && !claimedIt ? 'primary' : 'ghost') + '" data-claim="' + m.id + '" ' + (done && !claimedIt ? '' : 'disabled') + '>Klaim +' + m.reward + ' XP' + (claimedIt ? ' · diklaim' : '') + '</button></div>';
    }).join('') + '</div>' +
    '<div class="rt-section-title"><b><i class="fa-solid fa-medal"></i> Lencana</b></div><div class="rt-grid cols-3">' + RT.badges.map(b => {
      const got = d.badges.includes(b.id);
      return '<div class="rt-badge-chip ' + (got ? '' : 'locked') + '" style="flex-direction:column;align-items:flex-start;gap:8px;padding:14px"><i class="fas ' + b.icon + '" style="color:' + (got ? 'var(--rt-amber)' : 'var(--rt-faint)') + '"></i><b style="font-size:.86rem">' + b.name + '</b><small style="color:var(--rt-muted)">' + b.desc + '</small></div>';
    }).join('') + '</div>' +
    '<div class="rt-section-title"><b><i class="fa-solid fa-ranking-star"></i> Leaderboard</b></div><div id="rw-board"></div>' +
    '<div class="rt-section-title"><b><i class="fa-solid fa-clock-rotate-left"></i> Riwayat Reward</b></div><div class="rt-card" style="max-height:220px;overflow:auto">' + (d.history.length ? d.history.slice(0, 20).map(h => '<div class="rt-row-line"><i class="fa-solid fa-star" style="color:var(--rt-amber);width:18px"></i><span style="flex:1;font-size:.82rem">' + esc(h.label) + '</span><b>+' + h.pts + ' XP</b><small style="color:var(--rt-faint)">' + new Date(h.at).toLocaleString('id-ID', { timeStyle: 'short' }) + '</small></div>').join('') : '<p style="color:var(--rt-muted);font-size:.85rem">Belum ada aktivitas reward.</p>') + '</div>';
  const board = $('#rw-board', host);
  if (window.rtLeaderboard) window.rtLeaderboard(board);
  else { board.innerHTML = '<div class="rt-card">Memuat leaderboard…</div>'; addEventListener('rt:board-ready', () => window.rtLeaderboard(board), { once: true }); }
  const ck = $('#rw-checkin', host);
  if (ck) ck.onclick = () => { RT.xp.data.streak = (RT.xp.data.lastDay === new Date(Date.now() - 864e5).toISOString().slice(0, 10) ? RT.xp.data.streak : 0) + 1; RT.xp.award('checkin', 30, 'Check-in harian', 1); RT.rewardsRender(host); };
  $$('[data-claim]', host).forEach(b => b.onclick = () => {
    const m = missions.find(x => x.id === b.dataset.claim); if (!m || m.cur < m.max) return;
    const key = m.id + ':' + day; claimed[key] = true; store.set('rtyn-missions-claimed', claimed);
    RT.xp.award('mission-' + m.id, m.reward, 'Misi: ' + m.title, 999); RT.rewardsRender(host);
  });
  // Unlock badge otomatis
  RT.badges.forEach(b => { if (!d.badges.includes(b.id) && b.test(d)) { d.badges.push(b.id); RT.notif.push('reward', 'Badge baru: ' + b.name, b.desc); } });
  RT.xp.save();
};

/* =====================================================================
   FAVORIT & RIWAYAT
   ===================================================================== */
RT.pages['favorites'] = function (sec) {
  sec.innerHTML = '<div class="rt-page-head"><div><h2>Favorit Saya</h2><p>Tool dan game yang Anda simpan.</p></div><button class="rt-btn ghost" id="fv-clear"><i class="fa-regular fa-trash-can"></i> Bersihkan</button></div><div class="rt-chip-row" style="margin-bottom:14px"><button class="rt-chip active" data-fv="tools">Tools (' + RT.fav.tools.length + ')</button><button class="rt-chip" data-fv="games">Game (' + RT.fav.games.length + ')</button></div><div id="rt-fav-body"></div>';
  const body = $('#rt-fav-body', sec);
  const render = kind => {
    const list = kind === 'tools' ? RT.fav.tools.map(id => (window.tools || []).find(t => t.id === id)).filter(Boolean) : RT.fav.games.map(id => RT.gameCatalog().find(g => g.id === id)).filter(Boolean);
    body.innerHTML = list.length ? '<div class="rt-grid cols-2">' + list.map(t => '<div class="rt-tile" data-fvopen="' + t.id + '" data-kind="' + kind + '"><div class="rt-tile-icon">' + (t.iconHtml || '<i class="fas fa-gamepad"></i>') + '</div><div><h4>' + esc(t.name) + '</h4><p>' + esc(t.desc || t.category) + '</p></div><div class="rt-tile-foot"><button class="rt-chip" data-fvrm="' + t.id + '" data-kind="' + kind + '">Hapus</button></div></div>').join('') + '</div>' : '<div class="rt-card" style="text-align:center;color:var(--rt-muted);padding:34px">Belum ada favorit. Tekan ikon hati pada tool atau game.</div>';
    $$('[data-fvopen]', body).forEach(c => c.onclick = () => { const kind = c.dataset.kind; if (kind === 'tools') { const t = (window.tools || []).find(x => x.id === c.dataset.fvopen); t && openToolDetail(t); } else RT.nav.go('game'); });
    $$('[data-fvrm]', body).forEach(c => c.onclick = e => { e.stopPropagation(); RT.fav.toggle(c.dataset.kind, c.dataset.fvrm); render(kind); });
  };
  $$('[data-fv]', sec).forEach(c => c.onclick = () => { $$('[data-fv]', sec).forEach(x => x.classList.remove('active')); c.classList.add('active'); render(c.dataset.fv); });
  $('#fv-clear', sec).onclick = () => { RT.fav.tools = []; RT.fav.games = []; RT.fav._save(); render('tools'); toast('Favorit dibersihkan.'); };
  render('tools');
};
RT.pages['history'] = function (sec) {
  sec.innerHTML = '<div class="rt-page-head"><div><h2>Riwayat</h2><p>Tool yang dipakai, game yang dimainkan, dan pencarian.</p></div><button class="rt-btn ghost" id="hy-clear"><i class="fa-regular fa-trash-can"></i> Bersihkan riwayat</button></div><div class="rt-section-title"><b><i class="fa-solid fa-wrench"></i> Tool Terakhir Dipakai</b></div><div id="rt-hist-tools"></div><div class="rt-section-title"><b><i class="fa-solid fa-gamepad"></i> Game Terakhir Dimainkan</b></div><div id="rt-hist-games"></div><div class="rt-section-title"><b><i class="fa-solid fa-magnifying-glass"></i> Riwayat Pencarian</b></div><div id="rt-hist-searches"></div>';
  const list = (elId, arr, icon, open) => {
    const el = $('#' + elId, sec);
    el.innerHTML = arr.length ? arr.map(h => '<div class="rt-file-row" style="margin-bottom:8px"><i class="fas ' + icon + ' rt-fi"></i><div style="flex:1;min-width:0"><b>' + esc(h.title) + '</b><small>' + new Date(h.at).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' }) + '</small></div><button class="rt-btn ghost" style="min-height:36px;padding:6px 12px;font-size:.78rem" data-open="' + h.id + '">Buka</button></div>').join('') : '<div class="rt-card" style="color:var(--rt-muted);font-size:.85rem">Belum ada catatan.</div>';
    $$('[data-open]', el).forEach(b => b.onclick = () => open(b.dataset.open));
  };
  list('rt-hist-tools', RT.history.tools, 'fa-wrench', id => { const t = (window.tools || []).find(x => x.id === id); t && openToolDetail(t); });
  list('rt-hist-games', RT.history.games, 'fa-gamepad', () => RT.nav.go('game'));
  list('rt-hist-searches', RT.history.searches, 'fa-magnifying-glass', () => RT.nav.go('search'));
  $('#hy-clear', sec).onclick = () => { RT.history.clear('tools'); RT.history.clear('games'); RT.history.clear('searches'); RT.pages['history'](sec); toast('Riwayat dibersihkan.'); };
};

/* Shell kosong untuk halaman yang diisi chunk berikutnya */
['ai', 'cloud', 'community', 'admin'].forEach(id => { RT.pages[id] = sec => { if (!sec.dataset.wired) { sec.dataset.wired = '1'; const fn = RT['page_' + id]; if (fn) fn(sec); } }; });

document.addEventListener('DOMContentLoaded', () => {
  scaffold();
  RT.nav.build();
  RT.home.render();
  // Sebagian tools didaftarkan belakangan: hitung ulang setelah semua skrip selesai.
  addEventListener('load', () => {
    const t = document.getElementById('st-tools'), g = document.getElementById('st-games');
    if (t) t.textContent = RT.catalog().length;
    if (g) g.textContent = RT.gameCatalog().filter(x => x.source !== 'soon').length;
    window.rtHomeStats && window.rtHomeStats();
  });
  RT.profile.render();
  document.getElementById('home-page').addEventListener('click', () => {});
});
})();
} catch (e) { console.error('[fitur blok 2]', e); }

;try {
/* ---------- blok 3 ---------- */
/* =====================================================================
   RYNTAX UPGRADE — CHUNK C1: Tools Developer, Text, Image (nyata, lokal)
   Memakai kelas workspace lama (.field/.btn/.stat) agar serasi.
   ===================================================================== */
(function () {
'use strict';
const Q = (s, r) => Util.$(s, r);
const out = (root, id, extra) => { root.insertAdjacentHTML('beforeend', '<div id="' + id + '" class="stat mt-3" style="white-space:pre-wrap;min-height:44px;overflow:auto">' + (extra || 'Hasil muncul di sini…') + '</div>'); return Q('#' + id, root); };
const copyBtn = (root, id, get) => { const b = Q('#' + id, root); if (b) b.onclick = () => Util.copy(typeof get === 'function' ? get() : get); };
const svg = p => '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
const fileToImage = (input, cb) => { const f = input.files[0]; if (!f) return; const img = new Image(); img.onload = () => { cb(img, f); URL.revokeObjectURL(img.src); }; img.src = URL.createObjectURL(f); };
const saveCanvas = (c, name, type) => { const a = document.createElement('a'); a.download = name; a.href = c.toDataURL(type || 'image/png'); a.click(); };
const downloadBlob = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };

/* ---------- DEVELOPER TOOLS ---------- */
function fmtTool(id, name, lib, desc) {
  registerTool({ id, name, category: 'Developer', description: desc, keywords: id + ' format beautify code json html css js rapikan', icon: '<path d="M8 6l-6 6 6 6M16 6l6 6-6 6"/>',
    mount(root) {
      root.innerHTML = '<label class="block text-sm font-semibold mb-2">Masukkan kode</label><textarea id="src" class="field" rows="12" spellcheck="false" placeholder="Tempel kode di sini…"></textarea>' +
        '<div class="flex flex-wrap gap-2 mt-3"><button id="go" class="btn btn-primary" type="button">Rapikan</button><button id="cp" class="btn" type="button">Salin hasil</button><button id="dl" class="btn" type="button">Unduh .txt</button></div>' +
        '<div class="stat mt-3" style="min-height:60px"><b class="block text-xs mb-1 text-muted">Hasil</b><pre id="res" style="margin:0;white-space:pre-wrap;word-break:break-word"></pre></div>';
      Q('#go', root).onclick = () => {
        const src = Q('#src', root).value; let res = '';
        try { res = window[lib](src, { indent_size: 2, space_in_empty_paren: true }); } catch (e) { res = 'Gagal memformat: ' + e.message; }
        Q('#res', root).textContent = res;
      };
      copyBtn(root, 'cp', () => Q('#res', root).textContent);
      Q('#dl', root).onclick = () => downloadBlob(new Blob([Q('#res', root).textContent], { type: 'text/plain' }), id + '.txt');
    } });
}
fmtTool('html-formatter', 'HTML Formatter', 'html_beautify', 'Rapikan dan ratakan struktur HTML.');
fmtTool('css-formatter', 'CSS Formatter', 'css_beautify', 'Rapikan properti dan aturan CSS.');
fmtTool('js-formatter', 'JavaScript Formatter', 'js_beautify', 'Rapikan kode JavaScript sesuai indentasi.');

registerTool({ id: 'url-codec', name: 'URL Encoder / Decoder', category: 'Developer', description: 'Encode dan decode komponen URL (query, path, fragment).', keywords: 'url encode decode percent encoding link parameter', icon: '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  mount(root) {
    root.innerHTML = '<div class="grid sm:grid-cols-2 gap-3"><div><label class="text-sm font-semibold block mb-2">Input</label><textarea id="u-in" class="field" rows="6" placeholder="https://contoh.com/q=halo dunia"></textarea></div>' +
      '<div><label class="text-sm font-semibold block mb-2">Output</label><textarea id="u-out" class="field" rows="6" readonly></textarea></div></div>' +
      '<div class="flex flex-wrap gap-2 mt-3"><button id="u-en" class="btn btn-primary" type="button">Encode</button><button id="u-de" class="btn" type="button">Decode</button><button id="u-cp" class="btn" type="button">Salin</button></div>';
    Q('#u-en', root).onclick = () => { try { Q('#u-out', root).value = encodeURIComponent(Q('#u-in', root).value); } catch (e) { Q('#u-out', root).value = e.message; } };
    Q('#u-de', root).onclick = () => { try { Q('#u-out', root).value = decodeURIComponent(Q('#u-in', root).value); } catch (e) { Q('#u-out', root).value = 'Decode gagal: ' + e.message; } };
    Q('#u-cp', root).onclick = () => Util.copy(Q('#u-out', root).value);
  } });

registerTool({ id: 'uuid-gen', name: 'UUID Generator', category: 'Developer', description: 'Buat UUID v4 acak (RFC 4122) satu atau banyak.', keywords: 'uuid guid unique id generator identitas', icon: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8M12 8v8"/>',
  mount(root) {
    root.innerHTML = '<div class="grid sm:grid-cols-2 gap-3"><label class="text-sm font-semibold">Jumlah<select id="n" class="field mt-1"><option>1</option><option>5</option><option selected>10</option><option>25</option></select></label>' +
      '<label class="text-sm font-semibold">Format<select id="f" class="field mt-1"><option value="dash">8-4-4-4-12 (standar)</option><option value="nodash">Tanpa tanda hubung</option><option value="braces">Dengan { }</option></select></label></div>' +
      '<div class="flex flex-wrap gap-2 mt-3"><button id="g" class="btn btn-primary" type="button">Generate</button><button id="c" class="btn" type="button">Salin semua</button></div><div id="list" class="stat mt-3" style="font-family:ui-monospace,monospace;font-size:.85rem"></div>';
    const gen = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 0x3 | 8)).toString(16); }));
    let last = [];
    Q('#g', root).onclick = () => {
      const n = +Q('#n', root).value, f = Q('#f', root).value; last = [];
      for (let i = 0; i < n; i++) { let v = gen(); if (f === 'nodash') v = v.replace(/-/g, ''); if (f === 'braces') v = '{' + v + '}'; last.push(v); }
      Q('#list', root).innerHTML = last.map((v, i) => '<div style="padding:6px 0;border-bottom:1px dashed var(--line)"><button class="chip" data-v="' + i + '">Salin</button> ' + v + '</div>').join('');
      Q('#list', root).querySelectorAll('[data-v]').forEach(b => b.onclick = () => Util.copy(last[+b.dataset.v]));
    };
    Q('#c', root).onclick = () => Util.copy(last.join('\n'));
    Q('#g', root).click();
  } });

registerTool({ id: 'hash-gen', name: 'Hash Generator', category: 'Developer', description: 'Hitung hash SHA-1, SHA-256, SHA-512 di browser.', keywords: 'sha hash checksum digest crypto sha256 sha512', icon: '<path d="M4 8h16M4 16h16M8 4v4M16 16v4"/>',
  mount(root) {
    root.innerHTML = '<label class="text-sm font-semibold block mb-2">Teks</label><textarea id="h-in" class="field" rows="4"></textarea><div class="flex flex-wrap gap-2 mt-3"><button id="h-go" class="btn btn-primary" type="button">Hitung Hash</button></div><div id="h-out" class="mt-3 grid gap-2"></div>';
    const row = (name, val) => '<div class="stat"><b class="text-xs">' + name + '</b><div style="word-break:break-all;font-family:ui-monospace,monospace;font-size:.78rem;margin:6px 0">' + val + '</div><button class="btn" data-c="' + name + '">Salin</button></div>';
    Q('#h-go', root).onclick = async () => {
      const txt = Q('#h-in', root).value, outEl = Q('#h-out', root); outEl.innerHTML = 'Menghitung…';
      const rows = [];
      for (const algo of ['SHA-1', 'SHA-256', 'SHA-512']) {
        let hex;
        try { const buf = await crypto.subtle.digest(algo, new TextEncoder().encode(txt)); hex = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join(''); }
        catch (e) { hex = 'Tidak didukung browser ini.'; }
        rows.push({ name: algo, val: hex });
      }
      outEl.innerHTML = rows.map(r => row(r.name, r.val)).join('');
      outEl.querySelectorAll('[data-c]').forEach(b => b.onclick = () => Util.copy(rows.find(r => r.name === b.dataset.c).val));
    };
  } });

registerTool({ id: 'markdown-editor', name: 'Markdown Editor', category: 'Developer', description: 'Tulis Markdown dengan pratinjau langsung.', keywords: 'markdown editor preview md tulis catatan', icon: '<path d="M4 20V6l4 4 4-4v14M16 8h4M18 8v12"/>',
  mount(root) {
    root.innerHTML = '<div class="grid md:grid-cols-2 gap-3"><div><label class="text-sm font-semibold block mb-2">Markdown</label><textarea id="md-in" class="field" rows="14" spellcheck="false"># Judul\n\nTeks **tebal**, *miring*, dan `-` daftar.</textarea></div>' +
      '<div><label class="text-sm font-semibold block mb-2">Pratinjau</label><div id="md-out" class="field" style="min-height:320px;overflow:auto;background:var(--surface)"></div></div></div>' +
      '<div class="flex flex-wrap gap-2 mt-3"><button id="md-cp" class="btn" type="button">Salin Markdown</button><button id="md-html" class="btn" type="button">Salin HTML</button></div>';
    const render = () => { try { Q('#md-out', root).innerHTML = (window.RT_SEC ? RT_SEC.sanitize : (x => x))(marked.parse(Q('#md-in', root).value || '')); } catch (e) { Q('#md-out', root).textContent = e.message; } };
    Q('#md-in', root).addEventListener('input', render); render();
    Q('#md-cp', root).onclick = () => Util.copy(Q('#md-in', root).value);
    Q('#md-html', root).onclick = () => Util.copy(Q('#md-out', root).innerHTML);
  } });

registerTool({ id: 'base64-codec', name: 'Base64 Encoder / Decoder', category: 'Developer', description: 'Encode dan decode teks ke Base64 dengan dukungan UTF-8.', keywords: 'base64 encode decode enkode dekode', icon: '<path d="M4 7V5h16v2M4 17v2h16v-2M9 9l-3 3 3 3M15 9l3 3-3 3"/>',
  mount(root) {
    root.innerHTML = '<textarea id="b-in" class="field" rows="6" placeholder="Teks atau string Base64…"></textarea><div class="flex flex-wrap gap-2 mt-3"><button id="b-en" class="btn btn-primary" type="button">Encode</button><button id="b-de" class="btn" type="button">Decode</button><button id="b-cp" class="btn" type="button">Salin hasil</button></div><div id="b-out" class="stat mt-3" style="white-space:pre-wrap;word-break:break-all"></div>';
    const enc = t => btoa(unescape(encodeURIComponent(t)));
    const dec = t => decodeURIComponent(escape(atob(t.trim())));
    Q('#b-en', root).onclick = () => { try { Q('#b-out', root).textContent = enc(Q('#b-in', root).value); } catch (e) { Q('#b-out', root).textContent = 'Encode gagal.'; } };
    Q('#b-de', root).onclick = () => { try { Q('#b-out', root).textContent = dec(Q('#b-in', root).value); } catch (e) { Q('#b-out', root).textContent = 'Decode gagal: pastikan string valid.'; } };
    Q('#b-cp', root).onclick = () => Util.copy(Q('#b-out', root).textContent);
  } });

/* ---------- TEXT TOOLS ---------- */
registerTool({ id: 'text-reverser', name: 'Pembalik Teks', category: 'Text', description: 'Balik urutan karakter atau kata.', keywords: 'balik teks reverse kata karakter terbalik', icon: '<path d="M8 7h13l-3-3M16 17H3l3 3"/>',
  mount(root) {
    root.innerHTML = '<textarea id="r-in" class="field" rows="6" placeholder="Ketik teks…"></textarea><div class="flex flex-wrap gap-2 mt-3"><button class="btn btn-primary" data-m="char">Balik Per Karakter</button><button class="btn" data-m="word">Balik Per Kata</button><button class="btn" id="r-cp">Salin</button></div><div id="r-out" class="stat mt-3" style="white-space:pre-wrap"></div>';
    root.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
      const v = Q('#r-in', root).value;
      Q('#r-out', root).textContent = b.dataset.m === 'char' ? [...v].reverse().join('') : v.split(/\s+/).reverse().join(' ');
    });
    Q('#r-cp', root).onclick = () => Util.copy(Q('#r-out', root).textContent);
  } });

registerTool({ id: 'text-cleaner', name: 'Pembersih Teks', category: 'Text', description: 'Rapikan spasi ganda, baris kosong, dan karakter berlebih.', keywords: 'bersih teks spasi ganda normalize whitespace rapikan', icon: '<path d="M3 6h18M7 12h10M10 18h4"/>',
  mount(root) {
    root.innerHTML = '<textarea id="c-in" class="field" rows="7" placeholder="Tempel teks berantakan…"></textarea>' +
      '<div class="flex flex-wrap gap-2 mt-2"><label class="chip"><input type="checkbox" id="c-blank" checked> Buang baris kosong</label><label class="chip"><input type="checkbox" id="c-space" checked> Normalkan spasi</label><label class="chip"><input type="checkbox" id="c-trim" checked> Trim tiap baris</label></div>' +
      '<div class="flex flex-wrap gap-2 mt-3"><button id="c-go" class="btn btn-primary" type="button">Bersihkan</button><button id="c-cp" class="btn" type="button">Salin</button></div><div id="c-out" class="stat mt-3" style="white-space:pre-wrap"></div>';
    Q('#c-go', root).onclick = () => {
      let lines = Q('#c-in', root).value.split('\n');
      if (Q('#c-trim', root).checked) lines = lines.map(x => x.trim());
      if (Q('#c-blank', root).checked) lines = lines.filter(x => x.length);
      let out = lines.join('\n');
      if (Q('#c-space', root).checked) out = out.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n');
      Q('#c-out', root).textContent = out;
    };
    Q('#c-cp', root).onclick = () => Util.copy(Q('#c-out', root).textContent);
  } });

registerTool({ id: 'dedupe-lines', name: 'Hapus Baris Duplikat', category: 'Text', description: 'Hilangkan baris yang sama berulang.', keywords: 'duplikat baris dedupe unique list daftar unik', icon: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  mount(root) {
    root.innerHTML = '<textarea id="d-in" class="field" rows="8" placeholder="Satu item per baris…"></textarea><label class="chip mt-2"><input type="checkbox" id="d-ci"> Tidak peka huruf besar/kecil</label>' +
      '<div class="flex flex-wrap gap-2 mt-3"><button id="d-go" class="btn btn-primary" type="button">Hapus Duplikat</button><button id="d-cp" class="btn" type="button">Salin</button></div><div id="d-out" class="stat mt-3" style="white-space:pre-wrap"></div>';
    Q('#d-go', root).onclick = () => {
      const lines = Q('#d-in', root).value.split('\n'), seen = new Set(), out = [];
      lines.forEach(l => { const k = Q('#d-ci', root).checked ? l.trim().toLowerCase() : l.trim(); if (k && !seen.has(k)) { seen.add(k); out.push(l); } });
      Q('#d-out', root).textContent = out.join('\n') + '\n\n' + lines.length + ' baris masuk → ' + out.length + ' baris unik.';
    };
    Q('#d-cp', root).onclick = () => Util.copy(Q('#d-out', root).textContent.split('\n\n')[0]);
  } });

registerTool({ id: 'text-diff', name: 'Pembanding Teks (Diff)', category: 'Text', description: 'Bandingkan dua teks per baris: tambahan dan penghapusan.', keywords: 'diff banding teks perbedaan baris compare', icon: '<path d="M12 3v18M3 12h18"/>',
  mount(root) {
    root.innerHTML = '<div class="grid md:grid-cols-2 gap-3"><div><label class="text-sm font-semibold block mb-2">Teks A (lama)</label><textarea id="a-in" class="field" rows="8"></textarea></div><div><label class="text-sm font-semibold block mb-2">Teks B (baru)</label><textarea id="b-in" class="field" rows="8"></textarea></div></div>' +
      '<div class="mt-3"><button id="df-go" class="btn btn-primary" type="button">Bandingkan</button></div><div id="df-out" class="mt-3" style="font-family:ui-monospace,monospace;font-size:.82rem"></div>';
    Q('#df-go', root).onclick = () => {
      const A = Q('#a-in', root).value.split('\n'), B = Q('#b-in', root).value.split('\n');
      const setB = new Set(B);
      let html = '<div class="stat" style="padding:10px">';
      A.forEach(l => { if (!setB.has(l)) html += '<div style="background:#fde2e2;color:#7f1d1d;padding:4px 8px;border-radius:6px;margin:2px 0">− ' + l.replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])) + '</div>'; });
      const setA = new Set(A);
      B.forEach(l => { if (!setA.has(l)) html += '<div style="background:#dcfce7;color:#14532d;padding:4px 8px;border-radius:6px;margin:2px 0">+ ' + l.replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])) + '</div>'; });
      html += '</div>';
      Q('#df-out', root).innerHTML = html;
    };
  } });

/* ---------- IMAGE TOOLS ---------- */
const imgFileRow = (root, label, extra) => '<div class="rt-field" style="margin-bottom:12px"><label class="text-sm font-semibold block mb-2">' + label + '</label><input type="file" accept="image/*" class="field" id="im-f">' + (extra || '') + '</div>';

registerTool({ id: 'image-compressor', name: 'Kompres Gambar', category: 'Image', description: 'Kecilkan ukuran file JPEG/WebP tanpa unduhan server.', keywords: 'kompres gambar compress jpg png ukuran kecil', icon: '<path d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4"/><path d="M9 12h6"/>',
  mount(root) {
    root.innerHTML = imgFileRow(root, 'Pilih gambar', '<label class="text-sm font-semibold block mt-2 mb-1">Kualitas: <span id="q-v">0.72</span></label><input type="range" id="im-q" min="0.2" max="1" step="0.05" value="0.72" style="width:100%"><div class="flex flex-wrap gap-2 mt-3"><button id="im-go" class="btn btn-primary" type="button">Kompres</button><button id="im-dl" class="btn" type="button" disabled>Unduh hasil</button></div><div id="im-st" class="text-sm mt-2 font-semibold"></div><canvas id="im-cv" style="max-width:100%;margin-top:12px;border:2px solid var(--line);border-radius:10px;display:none"></canvas>');
    let lastBlob = null;
    Q('#im-q', root).oninput = () => Q('#q-v', root).textContent = Q('#im-q', root).value;
    Q('#im-go', root).onclick = () => fileToImage(Q('#im-f', root), (img, f) => {
      const c = Q('#im-cv', root); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); c.style.display = 'block';
      c.toBlob(b => { lastBlob = b; Q('#im-dl', root).disabled = false; Q('#im-st', root).textContent = 'Asli ' + (f.size / 1024).toFixed(1) + ' KB → Hasil ' + (b.size / 1024).toFixed(1) + ' KB (' + Math.max(0, Math.round((1 - b.size / f.size) * 100)) + '% lebih kecil)'; }, 'image/jpeg', +Q('#im-q', root).value);
    });
    Q('#im-dl', root).onclick = () => lastBlob && downloadBlob(lastBlob, 'compressed.jpg');
  } });

registerTool({ id: 'image-resizer', name: 'Pengubah Ukuran Gambar', category: 'Image', description: 'Ubah lebar/tinggi dengan kunci proporsi.', keywords: 'resize ukuran gambar dimensi lebar tinggi pixel', icon: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
  mount(root) {
    root.innerHTML = imgFileRow(root, 'Pilih gambar') +
      '<div class="grid sm:grid-cols-2 gap-3"><label class="text-sm font-semibold">Lebar (px)<input type="number" id="rz-w" class="field mt-1" min="1"></label><label class="text-sm font-semibold">Tinggi (px)<input type="number" id="rz-h" class="field mt-1" min="1"></label></div>' +
      '<label class="chip mt-2"><input type="checkbox" id="rz-lock" checked> Jaga proporsi</label><div class="flex flex-wrap gap-2 mt-3"><button id="rz-go" class="btn btn-primary" type="button">Proses</button><button id="rz-dl" class="btn" disabled>Unduh PNG</button></div><canvas id="rz-cv" style="max-width:100%;margin-top:12px;border:2px solid var(--line);border-radius:10px;display:none"></canvas>';
    let img = null;
    Q('#im-f', root).onchange = () => fileToImage(Q('#im-f', root), i => { img = i; Q('#rz-w', root).value = i.naturalWidth; Q('#rz-h', root).value = i.naturalHeight; });
    Q('#rz-w', root).oninput = () => { if (Q('#rz-lock', root).checked && img) Q('#rz-h', root).value = Math.round(img.naturalHeight * Q('#rz-w', root).value / img.naturalWidth); };
    Q('#rz-h', root).oninput = () => { if (Q('#rz-lock', root).checked && img) Q('#rz-w', root).value = Math.round(img.naturalWidth * Q('#rz-h', root).value / img.naturalHeight); };
    Q('#rz-go', root).onclick = () => { if (!img) return; const c = Q('#rz-cv', root); c.width = +Q('#rz-w', root).value || img.naturalWidth; c.height = +Q('#rz-h', root).value || img.naturalHeight; const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, 0, 0, c.width, c.height); c.style.display = 'block'; Q('#rz-dl', root).disabled = false; };
    Q('#rz-dl', root).onclick = () => saveCanvas(Q('#rz-cv', root), 'resized.png');
  } });

registerTool({ id: 'image-converter', name: 'Konverter Format Gambar', category: 'Image', description: 'Ubah PNG/JPEG/WebP satu sama lain di browser.', keywords: 'convert format png jpg jpeg webp gambar', icon: '<path d="M4 5h16v14H4z"/><circle cx="9" cy="10" r="2"/><path d="M4 17l5-4 4 3 3-2 4 3"/>',
  mount(root) {
    root.innerHTML = imgFileRow(root, 'Pilih gambar') + '<label class="text-sm font-semibold block mb-2">Format tujuan<select id="cv-f" class="field"><option value="image/png">PNG</option><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option></select></label>' +
      '<div class="flex flex-wrap gap-2 mt-3"><button id="cv-go" class="btn btn-primary" type="button">Konversi</button><button id="cv-dl" class="btn" disabled>Unduh</button></div><canvas id="cv-cv" style="max-width:100%;margin-top:12px;border:2px solid var(--line);border-radius:10px;display:none"></canvas>';
    Q('#cv-go', root).onclick = () => fileToImage(Q('#im-f', root), img => {
      const c = Q('#cv-cv', root); c.width = img.naturalWidth; c.height = img.naturalHeight;
      const ctx = c.getContext('2d'); const t = Q('#cv-f', root).value;
      if (t === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
      ctx.drawImage(img, 0, 0); c.style.display = 'block'; Q('#cv-dl', root).disabled = false;
      Q('#cv-dl', root).onclick = () => c.toBlob(b => downloadBlob(b, 'converted.' + (t === 'image/png' ? 'png' : t === 'image/jpeg' ? 'jpg' : 'webp')), t, 0.92);
    });
  } });

registerTool({ id: 'image-cropper', name: 'Pemotong Gambar (Crop)', category: 'Image', description: 'Geser kotak pada gambar untuk memotong bagian tertentu.', keywords: 'crop potong gambar seleksi frame foto', icon: '<path d="M6 2v14a2 2 0 0 0 2 2h14M6 16V2M2 6h14a2 2 0 0 1 2 2v14"/>',
  mount(root) {
    root.innerHTML = imgFileRow(root, 'Pilih gambar', '<div class="flex flex-wrap gap-2 mt-2"><button class="chip" data-ratio="0">Bebas</button><button class="chip" data-ratio="1">1:1</button><button class="chip" data-ratio="1.777">16:9</button><button class="chip" data-ratio="0.75">3:4</button></div>') +
      '<div class="flex flex-wrap gap-2 mt-3"><button id="cr-go" class="btn btn-primary" type="button">Potong</button><button id="cr-dl" class="btn" disabled>Unduh PNG</button></div><div style="position:relative;margin-top:12px"><canvas id="cr-cv" style="max-width:100%;border:2px solid var(--line);border-radius:10px;touch-action:none"></canvas><div id="cr-box" style="position:absolute;border:2px dashed #38bdf8;display:none;pointer-events:none"></div></div>';
    let img = null, rect = null, ratio = 0;
    Q('#im-f', root).onchange = () => fileToImage(Q('#im-f', root), i => { img = i; const c = Q('#cr-cv', root); c.width = Math.min(i.naturalWidth, 640); c.height = i.naturalHeight * c.width / i.naturalWidth; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); });
    root.querySelectorAll('[data-ratio]').forEach(b => b.onclick = () => { ratio = +b.dataset.ratio; root.querySelectorAll('[data-ratio]').forEach(x => x.classList.remove('active')); b.classList.add('active'); });
    const cv = Q('#cr-cv', root), box = Q('#cr-box', root);
    const pos = e => { const r = cv.getBoundingClientRect(); const t = e.touches ? e.touches[0] : e; return { x: t.clientX - r.left, y: t.clientY - r.top }; };
    let start = null;
    const down = e => { if (!img) return; start = pos(e); };
    const move = e => { if (!start) return; e.preventDefault(); const p = pos(e); let w = p.x - start.x, h = p.y - start.y; if (ratio) w = Math.abs(w); h = w / ratio; if (p.y < start.y) h = -h; const x = Math.min(start.x, p.x), y = Math.min(start.y, p.y); rect = { x, y, w: Math.abs(w), h: Math.abs(h) }; box.style.display = 'block'; Object.assign(box.style, { left: x + 'px', top: y + 'px', width: rect.w + 'px', height: rect.h + 'px' }); };
    const up = () => start = null;
    cv.addEventListener('mousedown', down); cv.addEventListener('mousemove', move); cv.addEventListener('mouseup', up);
    cv.addEventListener('touchstart', down, { passive: true }); cv.addEventListener('touchmove', move, { passive: false }); cv.addEventListener('touchend', up);
    Q('#cr-go', root).onclick = () => { if (!img || !rect) return; const scale = img.naturalWidth / cv.width; const out = document.createElement('canvas'); out.width = rect.w * scale; out.height = rect.h * scale; out.getContext('2d').drawImage(img, rect.x * scale, rect.y * scale, rect.w * scale, rect.h * scale, 0, 0, out.width, out.height); Q('#cr-dl', root).onclick = () => saveCanvas(out, 'cropped.png'); Q('#cr-dl', root).disabled = false; };
  } });

registerTool({ id: 'image-editor', name: 'Editor Filter Gambar', category: 'Image', description: 'Atur kecerahan, kontras, saturasi, dan blur lalu unduh.', keywords: 'edit gambar filter brightness contrast saturasi blur foto', icon: '<path d="M4 21V8l8-5 8 5v13M9 21v-6h6v6"/>',
  mount(root) {
    const sl = (id, label, min, max, v) => '<label class="text-sm font-semibold block mb-1">' + label + '</label><input type="range" id="' + id + '" min="' + min + '" max="' + max + '" step="1" value="' + v + '" style="width:100%">';
    root.innerHTML = imgFileRow(root, 'Pilih gambar') + '<div class="grid sm:grid-cols-2 gap-3">' + sl('ed-b', 'Kecerahan', 20, 180, 100) + sl('ed-c', 'Kontras', 20, 180, 100) + sl('ed-s', 'Saturasi', 0, 200, 100) + sl('ed-g', 'Abu-abu', 0, 100, 0) + sl('ed-bl', 'Blur (px)', 0, 8, 0) + '</div><div class="flex flex-wrap gap-2 mt-3"><button id="ed-dl" class="btn btn-primary" disabled>Unduh Hasil</button></div><canvas id="ed-cv" style="max-width:100%;margin-top:12px;border:2px solid var(--line);border-radius:10px;display:none"></canvas>';
    let img = null;
    const draw = () => { if (!img) return; const c = Q('#ed-cv', root); c.width = img.naturalWidth; c.height = img.naturalHeight; const ctx = c.getContext('2d'); ctx.filter = 'brightness(' + Q('#ed-b', root).value + '%) contrast(' + Q('#ed-c', root).value + '%) saturate(' + Q('#ed-s', root).value + '%) grayscale(' + Q('#ed-g', root).value + '%) blur(' + Q('#ed-bl', root).value + 'px)'; ctx.drawImage(img, 0, 0); c.style.display = 'block'; Q('#ed-dl', root).disabled = false; };
    Q('#im-f', root).onchange = () => fileToImage(Q('#im-f', root), i => { img = i; draw(); });
    ['ed-b', 'ed-c', 'ed-s', 'ed-g', 'ed-bl'].forEach(id => Q('#' + id, root).oninput = draw);
    Q('#ed-dl', root).onclick = () => saveCanvas(Q('#ed-cv', root), 'edited.png');
  } });

registerTool({ id: 'color-picker', name: 'Penentu Warna', category: 'Image', description: 'Pilih warna, lihat nilai HEX/RGB/HSL, salin cepat.', keywords: 'color picker hex rgb hsl palet eyedropper warna', icon: '<path d="M12 2a10 10 0 1 0 10 10 8 8 0 0 1-10-10zM12 8a4 4 0 1 1-4 4"/>',
  mount(root) {
    root.innerHTML = '<div class="flex flex-wrap items-center gap-3"><input type="color" id="cp-c" value="#38bdf8" style="width:64px;height:44px;border:2px solid var(--line);border-radius:10px;cursor:pointer"><button class="btn" id="cp-eye" type="button"><i class="fa-solid fa-eye-dropper"></i> EyeDropper</button></div>' +
      '<div class="grid sm:grid-cols-3 gap-3 mt-3" id="cp-rows"></div><div id="cp-swatches" class="flex flex-wrap gap-2 mt-3"></div>';
    const rows = [['HEX', v => v], ['RGB', v => { const n = parseInt(v.slice(1), 16); return 'rgb(' + (n >> 16 & 255) + ', ' + (n >> 8 & 255) + ', ' + (n & 255) + ')'; }], ['HSL', v => { const n = parseInt(v.slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0, l = (mx + mn) / 2; if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); if (mx === r) h = (g - b) / d + (g < b ? 6 : 0); else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; } return 'hsl(' + Math.round(h) + ', ' + Math.round(s * 100) + '%, ' + Math.round(l * 100) + '%)'; }]];
    const render = () => { const v = Q('#cp-c', root).value; Q('#cp-rows', root).innerHTML = rows.map(r => '<div class="stat"><b class="text-xs">' + r[0] + '</b><div style="font-family:ui-monospace,monospace;font-size:.82rem;margin:6px 0">' + r[1](v) + '</div><button class="btn" data-k="' + r[0] + '">Salin</button></div>').join(''); Q('#cp-rows', root).querySelectorAll('[data-k]').forEach(b => b.onclick = () => Util.copy(rows.find(r => r[0] === b.dataset.k)[1](v))); };
    Q('#cp-c', root).oninput = render; render();
    if (window.EyeDropper) Q('#cp-eye', root).onclick = async () => { try { const ed = new EyeDropper(); const r = await ed.open(); Q('#cp-c', root).value = r.sRGBHex; render(); } catch (e) {} };
    else Q('#cp-eye', root).disabled = true;
    const presets = ['#38bdf8', '#8b5cf6', '#22d3ee', '#34d399', '#fbbf24', '#f472b6', '#fb7185', '#a3e635'];
    Q('#cp-swatches', root).innerHTML = presets.map(c => '<button style="width:34px;height:34px;border-radius:10px;border:2px solid var(--line);background:' + c + '" data-c="' + c + '"></button>').join('');
    Q('#cp-swatches', root).querySelectorAll('[data-c]').forEach(b => b.onclick = () => { Q('#cp-c', root).value = b.dataset.c; render(); });
  } });

registerTool({ id: 'palette-generator', name: 'Generator Palet Warna', category: 'Image', description: 'Buat skema warna harmonis dari satu warna dasar.', keywords: 'palette warna skema complementary analogous triadic monochrome desain', icon: '<circle cx="7" cy="7" r="3"/><circle cx="17" cy="7" r="3"/><circle cx="7" cy="17" r="3"/><circle cx="17" cy="17" r="3"/>',
  mount(root) {
    root.innerHTML = '<label class="text-sm font-semibold block mb-2">Warna dasar</label><input type="color" id="pl-c" value="#8b5cf6" style="width:80px;height:44px;border:2px solid var(--line);border-radius:10px"><div id="pl-out" class="mt-4 grid gap-3"></div>';
    const hsl = hex => { const n = parseInt(hex.slice(1), 16); const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0; const l = (mx + mn) / 2, s = mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1)); if (mx === r) h = ((g - b) / (mx - mn) + (g < b ? 6 : 0)); else if (mx === g) h = (b - r) / (mx - mn) + 2; else h = (r - g) / (mx - mn) + 4; return [h * 60, s * 100, l * 100]; };
    const toHex = (h, s, l) => { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l); const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return '#' + [f(0), f(8), f(4)].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join(''); };
    const schemes = { 'Komplementer': h => [h[0], (h[0] + 180) % 360], 'Analog': h => [(h[0] - 30 + 360) % 360, h[0], (h[0] + 30) % 360], 'Triadik': h => [h[0], (h[0] + 120) % 360, (h[0] + 240) % 360] };
    const render = () => {
      const h = hsl(Q('#pl-c', root).value);
      Q('#pl-out', root).innerHTML = Object.keys(schemes).map(name => {
        const cols = schemes[name](h).map(deg => toHex(deg, h[1], Math.max(22, Math.min(72, h[2]))));
        return '<div class="stat"><b class="text-xs">' + name + '</b><div class="flex gap-2 mt-2 flex-wrap">' + cols.map(c => '<button class="chip" data-c="' + c + '"><span style="width:14px;height:14px;border-radius:5px;background:' + c + ';display:inline-block"></span> ' + c + '</button>').join('') + '</div></div>';
      }).join('') + '<div class="stat"><b class="text-xs">Monokrom</b><div class="flex gap-2 mt-2 flex-wrap">' + [20, 35, 50, 65, 80].map(l => { const c = toHex(h[0], h[1], l); return '<button class="chip" data-c="' + c + '"><span style="width:14px;height:14px;border-radius:5px;background:' + c + ';display:inline-block"></span> ' + c + '</button>'; }).join('') + '</div></div>';
      Q('#pl-out', root).querySelectorAll('[data-c]').forEach(b => b.onclick = () => Util.copy(b.dataset.c));
    };
    Q('#pl-c', root).oninput = render; render();
  } });
})();
} catch (e) { console.error('[fitur blok 3]', e); }

;try {
/* ---------- blok 4 ---------- */
/* =====================================================================
   RYNTAX UPGRADE — CHUNK C2a: PDF Tools + Utility Tools (nyata, lokal)
   ===================================================================== */
(function () {
'use strict';
const Q = (s, r) => Util.$(s, r);
const downloadBlob = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
const loadScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
const fileBytes = input => new Promise((res, rej) => { const f = input.files[0]; if (!f) return rej(new Error('Pilih file dulu.')); const r = new FileReader(); r.onload = () => res({ f, buf: r.result }); r.onerror = rej; r.readAsArrayBuffer(f); });

/* ---------- PDF ---------- */
registerTool({ id: 'image-to-pdf', name: 'Gambar ke PDF', category: 'PDF', description: 'Gabung beberapa gambar menjadi satu halaman PDF.', keywords: 'jpg png ke pdf convert image to pdf gambar', icon: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  mount(root) {
    root.innerHTML = '<input type="file" id="ip-f" accept="image/*" multiple class="field"><p class="muted text-xs mt-1">Boleh pilih lebih dari satu gambar.</p><div class="flex flex-wrap gap-2 mt-3"><button id="ip-go" class="btn btn-primary" type="button">Buat PDF</button></div><p id="ip-st" class="text-sm mt-2 font-semibold" aria-live="polite"></p>';
    Q('#ip-go', root).onclick = async () => {
      const files = Array.from(Q('#ip-f', root).files); if (!files.length) return Q('#ip-st', root).textContent = 'Pilih minimal satu gambar.';
      Q('#ip-st', root).textContent = 'Memproses…';
      try {
        const { jsPDF } = window.jspdf; const doc = new jsPDF({ unit: 'pt' });
        for (let i = 0; i < files.length; i++) {
          const data = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(files[i]); });
          const img = await new Promise(r => { const im = new Image(); im.onload = () => r(im); im.src = data; });
          if (i > 0) doc.addPage();
          const pw = doc.internal.pageSize.getWidth(), ph = doc.internal.pageSize.getHeight();
          const sc = Math.min((pw - 40) / img.width, (ph - 40) / img.height);
          doc.addImage(data, files[i].type === 'image/png' ? 'PNG' : 'JPEG', 20, 20, img.width * sc, img.height * sc);
        }
        doc.save('gambar-ke.pdf'); Q('#ip-st', root).textContent = 'PDF berhasil dibuat (' + files.length + ' gambar).';
      } catch (e) { Q('#ip-st', root).textContent = 'Gagal: ' + e.message; }
    };
  } });

registerTool({ id: 'pdf-merge', name: 'Gabung PDF', category: 'PDF', description: 'Gabungkan dua atau lebih file PDF tanpa server.', keywords: 'merge gabung pdf combine several documents', icon: '<path d="M8 3v18l8-9z"/><path d="M16 3v18"/>',
  mount(root) {
    root.innerHTML = '<label class="text-sm font-semibold block mb-2">File PDF (urutkan sesuai keinginan)</label><input type="file" id="mg-f" accept="application/pdf" multiple class="field"><div class="flex flex-wrap gap-2 mt-3"><button id="mg-go" class="btn btn-primary" type="button">Gabung & Unduh</button></div><p id="mg-st" class="text-sm mt-2 font-semibold" aria-live="polite"></p>';
    Q('#mg-go', root).onclick = async () => {
      const files = Array.from(Q('#mg-f', root).files); if (files.length < 2) return Q('#mg-st', root).textContent = 'Pilih minimal 2 file PDF.';
      Q('#mg-st', root).textContent = 'Memproses…';
      try {
        const { PDFDocument } = PDFLib; const out = await PDFDocument.create();
        for (const f of files) { const buf = await f.arrayBuffer(); const d = await PDFDocument.load(buf); const pages = await out.copyPages(d.getPages()); pages.forEach(p => out.addPage(p)); }
        downloadBlob(new Blob([await out.save()], { type: 'application/pdf' }), 'gabung.pdf');
        Q('#mg-st', root).textContent = files.length + ' PDF digabung.';
      } catch (e) { Q('#mg-st', root).textContent = 'Gagal: ' + e.message; }
    };
  } });

registerTool({ id: 'pdf-split', name: 'Pecah PDF', category: 'PDF', description: 'Ambil rentang halaman tertentu dari PDF.', keywords: 'split pecah pdf halaman range pages ekspor', icon: '<path d="M12 3v18M5 8l-3 4 3 4M19 8l3 4-3 4"/>',
  mount(root) {
    root.innerHTML = '<input type="file" id="sp-f" accept="application/pdf" class="field mt-2"><label class="text-sm font-semibold block mb-2 mt-3">Rentang halaman</label><input id="sp-r" class="field" placeholder="mis. 1-3 atau 1,3,5" value="1-3"><div class="flex flex-wrap gap-2 mt-3"><button id="sp-go" class="btn btn-primary" type="button">Pecah & Unduh</button></div><p id="sp-st" class="text-sm mt-2 font-semibold" aria-live="polite"></p>';
    Q('#sp-go', root).onclick = async () => {
      try {
        const { buf } = await fileBytes(Q('#sp-f', root)); const { PDFDocument } = PDFLib;
        const src = await PDFDocument.load(buf); const total = src.getPageCount();
        const nums = []; Q('#sp-r', root).value.split(',').forEach(part => { part = part.trim(); if (part.includes('-')) { const [a, b] = part.split('-').map(Number); for (let i = a; i <= b; i++) nums.push(i); } else if (part) nums.push(+part); });
        const out = await PDFDocument.create(); const pages = await out.copyPages(src.getPages().filter((_, i) => nums.includes(i + 1))); pages.forEach(p => out.addPage(p));
        if (!pages.length) return Q('#sp-st', root).textContent = 'Tidak ada halaman yang cocok (total ' + total + ' halaman).';
        downloadBlob(new Blob([await out.save()], { type: 'application/pdf' }), 'pdf-pecahan.pdf');
        Q('#sp-st', root).textContent = pages.length + ' halaman diekspor dari ' + total + ' halaman.';
      } catch (e) { Q('#sp-st', root).textContent = 'Gagal: ' + e.message; }
    };
  } });

registerTool({ id: 'pdf-rotate', name: 'Putar PDF', category: 'PDF', description: 'Putar semua halaman 90° searah atau berlawanan.', keywords: 'rotate putar pdf halaman landscape portrait orientasi', icon: '<path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5"/>',
  mount(root) {
    root.innerHTML = '<input type="file" id="rt-f" accept="application/pdf" class="field"><label class="text-sm font-semibold block mb-2 mt-3">Arah<select id="rt-d" class="field"><option value="90">90° searah jarum jam</option><option value="-90">90° berlawanan</option><option value="180">180°</option></select></label><div class="flex flex-wrap gap-2 mt-3"><button id="rt-go" class="btn btn-primary" type="button">Putar & Unduh</button></div><p id="rt-st" class="text-sm mt-2 font-semibold"></p>';
    Q('#rt-go', root).onclick = async () => {
      try {
        const { buf } = await fileBytes(Q('#rt-f', root)); const { PDFDocument } = PDFLib; const d = await PDFDocument.load(buf);
        const deg = +Q('#rt-d', root).value; d.getPages().forEach(p => p.setRotation((p.getRotation().angle + deg + 360) % 360));
        downloadBlob(new Blob([await d.save()], { type: 'application/pdf' }), 'pdf-diputar.pdf');
        Q('#rt-st', root).textContent = 'Semua halaman diputar ' + deg + '°.';
      } catch (e) { Q('#rt-st', root).textContent = 'Gagal: ' + e.message; }
    };
  } });

registerTool({ id: 'pdf-to-image', name: 'PDF ke Gambar', category: 'PDF', description: 'Render halaman PDF menjadi PNG (maks. 5 halaman pertama).', keywords: 'pdf to image png render halaman gambar', icon: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="M4 17l4-4 3 3 3-2 6 5"/>',
  mount(root) {
    root.innerHTML = '<input type="file" id="pi-f" accept="application/pdf" class="field"><div class="flex flex-wrap gap-2 mt-3"><button id="pi-go" class="btn btn-primary" type="button">Render ke PNG</button></div><p id="pi-st" class="text-sm mt-2 font-semibold"></p><div id="pi-out" class="grid gap-3 mt-3"></div>';
    Q('#pi-go', root).onclick = async () => {
      Q('#pi-st', root).textContent = 'Memuat mesin PDF.js…';
      try {
        if (!window.pdfjsLib) await loadScript('https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js');
        pdfjsLib.GlobalWorkerOptions.workerSrc = '';
        const { buf } = await fileBytes(Q('#pi-f', root)); const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
        const out = Q('#pi-out', root); out.innerHTML = ''; const n = Math.min(5, pdf.numPages);
        for (let i = 1; i <= n; i++) {
          const page = await pdf.getPage(i); const vp = page.getViewport({ scale: 1.4 }); const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
          await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
          const wrap = document.createElement('div'); wrap.className = 'stat';
          wrap.innerHTML = '<b class="text-xs">Halaman ' + i + '</b><img src="' + c.toDataURL('image/png') + '" style="width:100%;border-radius:8px;margin-top:8px"><button class="btn mt-2" data-p="' + i + '">Unduh PNG</button>';
          wrap.querySelector('[data-p]').onclick = () => { const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = 'pdf-hal-' + i + '.png'; a.click(); };
          out.appendChild(wrap);
        }
        Q('#pi-st', root).textContent = n + ' halaman dirender.';
      } catch (e) { Q('#pi-st', root).textContent = 'Gagal render: ' + e.message; }
    };
  } });

registerTool({ id: 'docx-to-pdf', name: 'Word (.docx) ke PDF', category: 'PDF', description: 'Ekstrak teks dokumen Word dan susun menjadi PDF.', keywords: 'word docx ke pdf konversi dokumen teks', icon: '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/>',
  mount(root) {
    root.innerHTML = '<input type="file" id="dw-f" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" class="field"><div class="flex flex-wrap gap-2 mt-3"><button id="dw-go" class="btn btn-primary" type="button">Konversi ke PDF</button></div><p id="dw-st" class="text-sm mt-2 font-semibold"></p><p class="muted text-xs mt-2">Catatan: gaya tabel dan gambar kompleks tidak ikut; teks utama yang diekstrak.</p>';
    Q('#dw-go', root).onclick = async () => {
      try {
        if (!window.mammoth) await loadScript('https://cdn.jsdelivr.net/npm/mammoth@1.6.0/mammoth.browser.min.js');
        const { f } = await fileBytes(Q('#dw-f', root)); const arr = await f.arrayBuffer();
        const res = await mammoth.extractRawText({ arrayBuffer: arr });
        const { jsPDF } = window.jspdf; const doc = new jsPDF(); const lines = res.value.split('\n');
        let y = 20; lines.forEach(line => { if (y > 280) { doc.addPage(); y = 20; } doc.text(line.slice(0, 95), 20, y); y += 7; });
        doc.save(f.name.replace(/\.docx?$/i, '') + '.pdf'); Q('#dw-st', root).textContent = lines.length + ' baris teks diekspor ke PDF.';
      } catch (e) { Q('#dw-st', root).textContent = 'Gagal: ' + e.message; }
    };
  } });

/* Status-jujur: butuh backend / pemrosesan sisi server */
/* ---------- UTILITY ---------- */
registerTool({ id: 'scientific-calc', name: 'Kalkulator Ilmiah', category: 'Utilities', description: 'Trigonometri, logaritma, pangkat, dan akar.', keywords: 'kalkulator ilmiah scientific sin cos tan log sqrt pangkat eksponen', icon: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h2M14 12h2M8 16h2M14 16h2"/>',
  mount(root) {
    root.innerHTML = '<input id="sc-expr" class="field" style="font-size:1.15rem;font-family:ui-monospace,monospace" placeholder="contoh: sin(30)+sqrt(16)^2"><div class="grid grid-cols-5 gap-2 mt-3" id="sc-k"></div><div class="flex gap-2 mt-3"><button id="sc-go" class="btn btn-primary" style="flex:1" type="button">Hitung</button><button id="sc-cp" class="btn" type="button">Salin</button></div><div id="sc-out" class="stat mt-3" style="font-size:1.2rem;font-weight:800">0</div>';
    const keys = ['sin','cos','tan','log','ln','( ',')','^','√','π','7','8','9','/','%','4','5','6','*','!','1','2','3','-','e','0','.','C','+','='];
    Q('#sc-k', root).innerHTML = keys.map(k => '<button type="button" class="btn" data-k="' + k + '" style="padding:.6rem 0;font-size:.85rem">' + (k === '√' ? 'sqrt' : k) + '</button>').join('');
    Q('#sc-k', root).querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k, el = Q('#sc-expr', root); if (k === 'C') el.value = ''; else if (k === '=') Q('#sc-go', root).click(); else if (k === '√') el.value += 'sqrt('; else if (k === 'π') el.value += 'Math.PI'; else if (k === 'e') el.value += 'Math.E'; else el.value += k === '^' ? '**' : k; });
    const evalExpr = expr => {
      if (!/^[0-9+\-*/%.()\sA-Za-z!^sqrtlgnπeE]+$/.test(expr)) throw new Error('Karakter tidak diizinkan.');
      const sanitized = expr.replace(/π/g, 'Math.PI').replace(/sqrt\(/g, 'Math.sqrt(').replace(/log\(/g, 'Math.log10(').replace(/ln\(/g, 'Math.log(').replace(/sin\(/g, 'Math.sin(').replace(/cos\(/g, 'Math.cos(').replace(/tan\(/g, 'Math.tan(').replace(/(\d+)!/g, 'fact($1)');
      const fact = n => { n = +n; if (n < 0 || n > 170) throw new Error('faktorial di luar jangkauan'); let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
      // eslint-disable-next-line no-new-func
      const val = Function('fact', '"use strict"; return (' + sanitized + ');')(fact);
      if (!isFinite(val)) throw new Error('Himpunan tidak terhingga / domain salah.');
      return val;
    };
    Q('#sc-go', root).onclick = () => { try { const v = evalExpr(Q('#sc-expr', root).value); Q('#sc-out', root).textContent = (Math.round(v * 1e10) / 1e10).toString(); } catch (e) { Q('#sc-out', root).textContent = 'Error: ' + e.message; } };
    Q('#sc-cp', root).onclick = () => Util.copy(Q('#sc-out', root).textContent);
  } });

registerTool({ id: 'countdown-timer', name: 'Timer Mundur', category: 'Utilities', description: 'Hitung mundur dengan suara saat selesai.', keywords: 'timer countdown hitung mundur alarm stopwatch pengingat', icon: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  mount(root) {
    root.innerHTML = '<div class="grid grid-cols-3 gap-3"><label class="text-sm font-semibold">Jam<input id="tm-h" type="number" min="0" max="99" value="0" class="field mt-1"></label><label class="text-sm font-semibold">Menit<input id="tm-m" type="number" min="0" max="59" value="5" class="field mt-1"></label><label class="text-sm font-semibold">Detik<input id="tm-s" type="number" min="0" max="59" value="0" class="field mt-1"></label></div><div id="tm-d" class="stat mt-4" style="text-align:center;font-size:2.4rem;font-weight:800;font-family:ui-monospace,monospace">00:05:00</div><div class="flex flex-wrap gap-2 mt-3"><button id="tm-go" class="btn btn-primary">Mulai</button><button id="tm-ps" class="btn" disabled>Jeda</button><button id="tm-rz" class="btn">Reset</button></div>';
    let left = 0, tick = null;
    const fmt = s => [Math.floor(s / 3600), Math.floor(s % 3600 / 60), s % 60].map(n => String(n).padStart(2, '0')).join(':');
    const draw = () => Q('#tm-d', root).textContent = fmt(left);
    const beep = () => { try { const c = new (window.AudioContext || window.webkitAudioContext)(); for (let i = 0; i < 3; i++) { const o = c.createOscillator(), g = c.createGain(); o.connect(g); g.connect(c.destination); o.frequency.value = 880; g.gain.setValueAtTime(.25, c.currentTime + i * .25); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + i * .25 + .22); o.start(c.currentTime + i * .25); o.stop(c.currentTime + i * .25 + .25); } } catch (e) {} };
    Q('#tm-go', root).onclick = () => { if (tick) return; left = left || (+Q('#tm-h', root).value * 3600 + +Q('#tm-m', root).value * 60 + +Q('#tm-s', root).value); tick = setInterval(() => { left--; draw(); if (left <= 0) { clearInterval(tick); tick = null; beep(); Q('#tm-go', root).disabled = false; Q('#tm-ps', root).disabled = true; } }, 1000); Q('#tm-go', root).disabled = true; Q('#tm-ps', root).disabled = false; };
    Q('#tm-ps', root).onclick = () => { clearInterval(tick); tick = null; Q('#tm-go', root).disabled = false; Q('#tm-ps', root).disabled = true; };
    Q('#tm-rz', root).onclick = () => { clearInterval(tick); tick = null; left = 0; draw(); Q('#tm-go', root).disabled = false; Q('#tm-ps', root).disabled = true; };
    draw();
  } });

const UNITS = {
  'Panjang': { m: 1, km: 1000, cm: .01, mm: .001, mil: 1609.344, kaki: .3048, inci: .0254, yard: .9144 },
  'Berat': { kg: 1, g: .001, mg: .000001, ton: 1000, pon: .453592, ons: .0283495 },
  'Suhu': { '__special': 1 },
  'Volume': { l: 1, ml: .001, galon: 3.78541, liter: 1, 'kus gallon': 0 },
  'Data': { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 },
  'Kecepatan': { 'm/s': 1, 'km/jam': .277778, 'mil/jam': .44704, knot: .514444 }
};
registerTool({ id: 'unit-converter', name: 'Konverter Satuan', category: 'Utilities', description: 'Panjang, berat, suhu, volume, data, dan kecepatan.', keywords: 'konversi satuan meter kilogram suhu celsius fahrenheit data byte', icon: '<path d="M3 6h18M5 12h14M7 18h10"/>',
  mount(root) {
    root.innerHTML = '<label class="text-sm font-semibold block mb-2">Jenis<select id="uc-cat" class="field"></select></label><div class="grid sm:grid-cols-2 gap-3"><label class="text-sm font-semibold">Dari<select id="uc-a" class="field mt-1"></select></label><label class="text-sm font-semibold">Ke<select id="uc-b" class="field mt-1"></select></label></div><label class="text-sm font-semibold block mb-2 mt-3">Nilai<input id="uc-v" type="number" class="field" value="1"></label><div id="uc-out" class="stat mt-3" style="font-size:1.2rem;font-weight:800"></div>';
    const catSel = Q('#uc-cat', root); catSel.innerHTML = Object.keys(UNITS).map(c => '<option>' + c + '</option>').join('');
    const fill = () => { const u = UNITS[catSel.value]; Q('#uc-a', root).innerHTML = Q('#uc-b', root).innerHTML = Object.keys(u).filter(k => k !== '__special' && u[k] > 0).map(k => '<option>' + k + '</option>').join(''); Q('#uc-b', root).selectedIndex = 1; };
    const conv = () => {
      const cat = catSel.value, a = Q('#uc-a', root).value, b = Q('#uc-b', root).value, v = +Q('#uc-v', root).value || 0;
      let out;
      if (cat === 'Suhu') {
        const c = v; const map = { 'Celsius→Fahrenheit': c * 9 / 5 + 32, 'Fahrenheit→Celsius': (c - 32) * 5 / 9, 'Celsius→Kelvin': c + 273.15, 'Kelvin→Celsius': c - 273.15 };
        Q('#uc-a', root).innerHTML = Q('#uc-b', root).innerHTML = ['Celsius', 'Fahrenheit', 'Kelvin'].map(k => '<option>' + k + '</option>').join('');
        out = map[Q('#uc-a', root).value + '→' + Q('#uc-b', root).value];
      } else { const u = UNITS[cat]; out = v * u[a] / u[b]; }
      Q('#uc-out', root).textContent = v + ' ' + a + ' = ' + (Math.round(out * 1e6) / 1e6) + ' ' + b;
    };
    catSel.onchange = fill; fill(); conv();
    ['#uc-a', '#uc-b', '#uc-v'].forEach(s => Q(s, root).oninput = conv);
  } });

registerTool({ id: 'date-calc', name: 'Kalkulator Tanggal', category: 'Utilities', description: 'Selisih hari, tambah/kurangi hari, dan nama hari.', keywords: 'tanggal selisih hari jumlah hari kalendar weekday mundur maju', icon: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 9h18M8 3v4M16 3v4"/>',
  mount(root) {
    root.innerHTML = '<div class="grid sm:grid-cols-2 gap-3"><label class="text-sm font-semibold">Dari<input type="date" id="dc-a" class="field mt-1"></label><label class="text-sm font-semibold">Sampai<input type="date" id="dc-b" class="field mt-1"></label></div><div id="dc-diff" class="stat mt-3">Selisih: –</div><label class="text-sm font-semibold block mb-2 mt-3">Tambah/kurangi hari dari tanggal pertama<input type="number" id="dc-n" class="field" value="30"></label><button id="dc-go" class="btn btn-primary mt-2" type="button">Hitung Tanggal Baru</button><div id="dc-add" class="stat mt-3">–</div>';
    const today = new Date().toISOString().slice(0, 10); Q('#dc-a', root).value = today; Q('#dc-b', root).value = today;
    const diff = () => { const ms = new Date(Q('#dc-b', root).value) - new Date(Q('#dc-a', root).value); const d = Math.round(ms / 864e5); Q('#dc-diff', root).textContent = 'Selisih: ' + Math.abs(d) + ' hari' + (d < 0 ? ' (tanggal B lebih awal)' : ''); };
    Q('#dc-a', root).onchange = diff; Q('#dc-b', root).onchange = diff; diff();
    Q('#dc-go', root).onclick = () => { const base = new Date(Q('#dc-a', root).value); base.setDate(base.getDate() + (+Q('#dc-n', root).value || 0)); Q('#dc-add', root).textContent = base.toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }); };
  } });

registerTool({ id: 'timezone-converter', name: 'Konverter Zona Waktu', category: 'Utilities', description: 'Waktu saat ini di berbagai kota dunia.', keywords: 'zona waktu timezone konverter kota jam dunia utc gmt', icon: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/>',
  mount(root) {
    const zones = [['Jakarta', 'Asia/Jakarta'], ['Tokyo', 'Asia/Tokyo'], ['Singapore', 'Asia/Singapore'], ['Dubai', 'Asia/Dubai'], ['London', 'Europe/London'], ['Berlin', 'Europe/Berlin'], ['New York', 'America/New_York'], ['Los Angeles', 'America/Los_Angeles'], ['Sydney', 'Australia/Sydney']];
    root.innerHTML = '<div id="tz-list" class="grid gap-2"></div><p class="muted text-xs mt-2">Diperbarui otomatis tiap 30 detik dari jam perangkat.</p>';
    const draw = () => { Q('#tz-list', root).innerHTML = zones.map(([name, z]) => { let t; try { t = new Intl.DateTimeFormat('id-ID', { timeZone: z, hour: '2-digit', minute: '2-digit', weekday: 'short' }).format(new Date()); } catch (e) { t = z; } return '<div class="rt-file-row" style="background:var(--surface)"><i class="fa-solid fa-globe rt-fi"></i><div style="flex:1"><b>' + name + '</b><small>' + z + '</small></div><b class="tabular">' + t + '</b></div>'; }).join(''); };
    draw(); const i = setInterval(() => { if (!root.isConnected) return clearInterval(i); draw(); }, 30000);
  } });

registerTool({ id: 'random-number', name: 'Generator Angka Acak', category: 'Utilities', description: 'Angka acak rentang tertentu, bisa unik dan desimal.', keywords: 'random angka acak nomor undian lotere generator range', icon: '<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="10" r="1.2"/><circle cx="15" cy="14" r="1.2"/>',
  mount(root) {
    root.innerHTML = '<div class="grid sm:grid-cols-3 gap-3"><label class="text-sm font-semibold">Min<input type="number" id="rn-a" class="field mt-1" value="1"></label><label class="text-sm font-semibold">Maks<input type="number" id="rn-b" class="field mt-1" value="100"></label><label class="text-sm font-semibold">Jumlah<input type="number" id="rn-n" class="field mt-1" value="5"></label></div><label class="chip mt-2"><input type="checkbox" id="rn-u"> Unik</label><div class="flex flex-wrap gap-2 mt-3"><button id="rn-go" class="btn btn-primary">Acak</button><button id="rn-cp" class="btn">Salin</button></div><div id="rn-out" class="stat mt-3" style="font-family:ui-monospace,monospace"></div>';
    let last = [];
    Q('#rn-go', root).onclick = () => {
      const a = +Q('#rn-a', root).value, b = +Q('#rn-b', root).value, n = Math.max(1, +Q('#rn-n', root).value || 1), uniq = Q('#rn-u', root).checked;
      last = []; const used = new Set();
      while (last.length < n) { const v = Math.floor(Math.random() * (b - a + 1)) + a; if (uniq) { if (used.has(v)) continue; used.add(v); } last.push(v); }
      Q('#rn-out', root).textContent = last.join(', ');
    };
    Q('#rn-cp', root).onclick = () => Util.copy(last.join(', '));
    Q('#rn-go', root).click();
  } });

registerTool({ id: 'currency-converter', name: 'Konverter Mata Uang', category: 'Utilities', description: 'Konversi cepat dengan kurs referensi lokal.', keywords: 'currency kurs rupiah dolar euro mata uang convert money', icon: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M18 10h.01M2 10h20"/>',
  mount(root) {
    const rates = { 'IDR': 1, 'USD': 16250, 'EUR': 17580, 'SGD': 12180, 'MYR': 3480, 'JPY': 108.5, 'SAR': 4330, 'AUD': 10580 };
    root.innerHTML = '<div class="grid sm:grid-cols-3 gap-3"><label class="text-sm font-semibold">Dari<select id="cu-a" class="field mt-1">' + Object.keys(rates).map(c => '<option>' + c + '</option>').join('') + '</select></label><label class="text-sm font-semibold">Ke<select id="cu-b" class="field mt-1"><option>USD</option><option selected>IDR</option><option>EUR</option><option>SGD</option></select></label><label class="text-sm font-semibold">Jumlah<input id="cu-v" type="number" class="field mt-1" value="1"></label></div><div id="cu-out" class="stat mt-3" style="font-size:1.2rem;font-weight:800"></div><p class="muted text-xs mt-2">Kurs snapshot referensi perkiraan, bukan kurs real-time bank. Untuk transaksi nyata, sambungkan endpoint nilai tukar (ENDPOINTS.currency).</p>';
    const conv = () => { const a = Q('#cu-a', root).value, b = Q('#cu-b', root).value, v = +Q('#cu-v', root).value || 0; const out = v * rates[a] / rates[b]; Q('#cu-out', root).textContent = v + ' ' + a + ' ≈ ' + new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(out) + ' ' + b; };
    ['#cu-a', '#cu-b', '#cu-v'].forEach(s => Q(s, root).oninput = conv); conv();
  } });
})();
} catch (e) { console.error('[fitur blok 4]', e); }

;try {
/* ---------- blok 5 ---------- */
/* =====================================================================
   RYNTAX UPGRADE — CHUNK C2b: Downloader (jujur) + AI Tools lokal/configured
   ===================================================================== */
(function () {
'use strict';
const Q = (s, r) => Util.$(s, r);
const downloadBlob = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };

/* ---------- Downloader ---------- */
registerTool({ id: 'yt-thumbnail', name: 'YouTube Thumbnail Downloader', category: 'Downloader', badge: 'BERFUNGSI', description: 'Ambil gambar thumbnail video YouTube dalam beberapa ukuran.', keywords: 'youtube thumbnail sampul cover gambar video download yt', icon: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>',
  mount(root) {
    root.innerHTML = '<label class="text-sm font-semibold block mb-2">URL Video YouTube</label><input id="yt-u" class="field" placeholder="https://youtu.be/xxxxxxxxxxx"><div class="flex flex-wrap gap-2 mt-3"><button id="yt-go" class="btn btn-primary" type="button">Ambil Thumbnail</button></div><p id="yt-st" class="text-sm mt-2 font-semibold"></p><div id="yt-grid" class="grid sm:grid-cols-2 gap-3 mt-3"></div>';
    Q('#yt-go', root).onclick = () => {
      const m = Q('#yt-u', root).value.match(/(?:youtu\.be\/|watch\?v=|shorts\/|embed\/)([\w-]{6,15})/);
      if (!m) { Q('#yt-st', root).style.color = '#b91c1c'; Q('#yt-st', root).textContent = 'URL YouTube tidak dikenali.'; return; }
      const id = m[1]; Q('#yt-st', root).style.color = '#15803d'; Q('#yt-st', root).textContent = 'ID: ' + id;
      const sizes = [['maxresdefault', 'HD (1280×720)'], ['hqdefault', '480×360'], ['mqdefault', '320×180'], ['default', '120×90']];
      Q('#yt-grid', root).innerHTML = sizes.map(([s, label]) => '<div class="stat"><b class="text-xs">' + label + '</b><img src="https://i.ytimg.com/vi/' + id + '/' + s + '.jpg" style="width:100%;border-radius:8px;margin:8px 0;background:#eee" crossorigin="anonymous"><button class="btn" data-s="' + s + '">Unduh</button></div>').join('');
      Q('#yt-grid', root).querySelectorAll('[data-s]').forEach(b => b.onclick = () => {
        const img = b.previousElementSibling; const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
        c.getContext('2d').drawImage(img, 0, 0);
        c.toBlob(bl => { if (bl) downloadBlob(bl, 'yt-' + id + '-' + b.dataset.s + '.jpg'); else Util.toast('Gagal mengunduh (CORS gambar). Buka gambar langsung lalu simpan manual.'); }, 'image/jpeg', .92);
      });
    };
  } });

const dlStatus = (cfg) => registerTool({
  id: cfg.id, name: cfg.name, category: 'Downloader', description: cfg.description, keywords: cfg.keywords, icon: cfg.icon, badge: 'BERFUNGSI',
  mount(root) {
    root.innerHTML = '<label class="text-sm font-semibold block mb-2">URL</label><input id="dl-u" class="field" placeholder="https://…"><div class="flex flex-wrap gap-2 mt-3"><button id="dl-go" class="btn btn-primary" type="button">Proses</button></div><p id="dl-st" class="text-sm mt-3 font-semibold" aria-live="polite"></p><div id="dl-res" class="stat mt-3" hidden></div><div class="warn mt-3" style="background:#fff7ed;color:#7c2d12;border:2px solid var(--line);padding:.7rem .9rem;border-radius:10px;font-size:.82rem">' + cfg.note + '</div>';
    Q('#dl-go', root).onclick = async () => {
      const url = Q('#dl-u', root).value.trim(); const st = Q('#dl-st', root), res = Q('#dl-res', root);
      if (!url) { st.style.color = '#b91c1c'; st.textContent = 'Masukkan URL terlebih dahulu.'; return; }
      if (!/^https?:\/\//i.test(url)) { st.style.color = '#b91c1c'; st.textContent = 'Masukkan URL lengkap diawali https://'; return; }
      res.hidden = true; res.innerHTML = ''; st.style.color = 'inherit';
      if (cfg.key === 'universalDl') {
        const k = RxDL.kindOf(url, '', {}); let nm = 'file'; try { nm = decodeURIComponent(url.split(/[?#]/)[0].split('/').pop()) || 'file'; } catch (e) { /* abaikan */ }
        if (k !== 'file') nm = nm.replace(/\.[a-z0-9]{2,5}$/i, '');
        RxDL.mount(res, { title: '', author: '', duration: '', cover: '', options: [{ url: url, kind: k, label: 'File', rank: 0, wm: 0, size: '', ext: '' }] }, { name: nm });
        res.hidden = false; st.style.color = '#15803d'; st.textContent = 'Siap. Tekan Download untuk menyimpan berkas.'; return;
      }
      st.textContent = 'Memproses…';
      try {
        const info = await RxDL.fetchInfo(url, { ep: ENDPOINTS[cfg.key], body: { url: url } });
        RxDL.mount(res, info, { kind: 'audio', name: info.title }); res.hidden = false;
        st.style.color = '#15803d'; st.textContent = 'Selesai. ' + info.options.length + ' pilihan ditemukan.';
      } catch (e) { st.style.color = '#b91c1c'; st.textContent = 'Gagal: ' + (e && e.message ? e.message : 'periksa koneksi') + '.'; }
    };
  }
});
dlStatus({ id: 'fb-video-dl', name: 'Facebook Video Downloader', keywords: 'facebook fb video unduh reels', key: 'fbDl', icon: '<path d="M14 9h3l-.5 3H14v9h-3v-9H8V9h3V7.5C11 5 12.5 4 14.5 4H17v3h-2c-1 0-1 .5-1 1.5V9z"/>',
  description: 'Unduh video Facebook (butuh backend resmi/kewenangan).', note: 'Pelanggaran ketentuan Facebook dan hak cipta dapat terjadi jika mengunduh konten orang lain tanpa izin. Backend harus mematuhi robots/ToS platform.' });
dlStatus({ id: 'twitter-x-dl', name: 'Twitter / X Downloader', keywords: 'twitter x tweet video image unduh', key: 'twDl', icon: '<path d="M4 4l16 16M20 4L4 20"/><path d="M4 4h4l12 16h-4z"/>',
  description: 'Unduh media dari postingan X/Twitter (butuh backend).', note: 'Media X dilindungi ketentuan layanan. Gunakan hanya untuk konten milik Anda atau yang diizinkan pemiliknya.' });
dlStatus({ id: 'audio-downloader', name: 'Audio Downloader (MP3)', keywords: 'mp3 audio musik unduh sound', key: 'audioDl', icon: '<path d="M9 18V6l10-2v12"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="16" r="2"/>',
  description: 'Ambil audio (MP3) dari tautan video, pilih kualitas lalu unduh.', note: 'Gunakan hanya untuk konten milik Anda atau yang diizinkan pemiliknya.' });
dlStatus({ id: 'universal-url-dl', name: 'Universal URL Downloader', keywords: 'universal link unduh file media proxy cors', key: 'universalDl', icon: '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  description: 'Unduh berkas dari URL langsung, dengan cadangan proxy bila diblokir CORS.', note: 'Jika server berkas memblokir CORS, unduhan memakai ENDPOINTS.proxy (bila ada) atau dibuka di tab baru.' });

/* ---------- AI Tools (lokal nyata; mode AI siap dikonfigurasi) ---------- */
registerTool({ id: 'ai-summarizer', name: 'AI Ringkasan Teks', category: 'AI', badge: 'BERFUNGSI', description: 'Ringkas panjang langsung di browser (ekstraktif) + mode AI bila endpoint ada.', keywords: 'ringkas summary rangkum abstrak inti kalimat ai', icon: '<path d="M4 6h16M4 10h16M4 14h10M4 18h7"/>',
  mount(root) {
    root.innerHTML = '<label class="text-sm font-semibold block mb-2">Teks panjang</label><textarea id="sm-in" class="field" rows="9" placeholder="Tempel artikel atau catatan panjang di sini…"></textarea><div class="flex flex-wrap items-center gap-3 mt-2"><label class="text-sm font-semibold">Jumlah kalimat <select id="sm-n" class="field" style="width:auto"><option>3</option><option selected>5</option><option>8</option></select></label><button id="sm-go" class="btn btn-primary">Ringkas (Lokal)</button><button id="sm-ai" class="btn" title="Memakai RyntaxAI">Mode AI</button><button id="sm-cp" class="btn">Salin</button></div><div id="sm-out" class="stat mt-3" style="white-space:pre-wrap"></div>';
    const stop = new Set('yang untuk dengan pada dalam adalah yaitu yaitu bahwa ini itu dari ke atau dan juga saya kamu dia mereka kita pada dengan akan sudah bisa akan tidak ada ini itu atau oleh seperti lebih yaitu yaitu'.split(' '));
    Q('#sm-go', root).onclick = () => {
      const text = Q('#sm-in', root).value.trim(); if (!text) return;
      const sents = text.match(/[^.!?\n]+[.!?]?/g) || []; const freq = {};
      text.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).forEach(w => { if (w.length > 2 && !stop.has(w)) freq[w] = (freq[w] || 0) + 1; });
      const scored = sents.map((s, i) => ({ i, s: s.trim(), score: s.toLowerCase().split(/\s+/).reduce((a, w) => a + (freq[w] || 0), 0) / Math.sqrt(s.split(/\s+/).length || 1) }));
      const top = scored.slice().sort((a, b) => b.score - a.score).slice(0, +Q('#sm-n', root).value).sort((a, b) => a.i - b.i);
      Q('#sm-out', root).textContent = top.map(t => t.s).join(' ') + '\n\n(' + top.length + ' dari ' + sents.length + ' kalimat, peringkat frekuensi kata lokal.)';
    };
    Q('#sm-ai', root).onclick = async () => {
      const txt = Q('#sm-in', root).value.trim(), out = Q('#sm-out', root); if (!txt) return;
      out.textContent = 'RyntaxAI sedang meringkas…';
      try { out.textContent = (await window.RyntaxAI.ask('Ringkas teks ini dalam ' + Q('#sm-n', root).value + ' kalimat padat:\n' + txt.slice(0, 2500))) + (txt.length > 2500 ? '\n\n(Catatan: hanya 2.500 karakter pertama yang diringkas.)' : ''); }
      catch (e) { out.textContent = 'Gagal menghubungi RyntaxAI: ' + e.message; }
    };
    Q('#sm-cp', root).onclick = () => Util.copy(Q('#sm-out', root).textContent);
  } });

registerTool({ id: 'caption-generator', name: 'Generator Caption', category: 'AI', badge: 'BERFUNGSI', description: 'Caption Instagram, TikTok, dan YouTube Shorts dengan hashtag.', keywords: 'caption instagram tiktok sosial media hashtag konten', icon: '<path d="M21 12a9 9 0 1 1-9-9M21 4l-9 9"/>',
  mount(root) {
    root.innerHTML = '<div class="grid sm:grid-cols-3 gap-3"><label class="text-sm font-semibold">Platform<select id="cp-p" class="field mt-1"><option>Instagram</option><option>TikTok</option><option>YouTube Shorts</option></select></label><label class="text-sm font-semibold">Gaya<select id="cp-t" class="field mt-1"><option>Santai</option><option>Lucu</option><option>Inspiratif</option><option>Promosi</option></select></label><label class="text-sm font-semibold">Topik<select id="cp-k" class="field mt-1"><option>Kuliner</option><option>Traveling</option><option>Olahraga</option><option>Produk</option><option>Keseharian</option></select></label></div><label class="text-sm font-semibold block mb-2 mt-3">Detail tambahan (opsional)</label><input id="cp-d" class="field" placeholder="mis. menu baru, lokasi, acara…"><button id="cp-go" class="btn btn-primary mt-3">Buat 3 Caption</button><div id="cp-out" class="grid gap-3 mt-3"></div>';
    const openers = { Santai: ['Lagi nih yang lagi viral ✨', 'Cerita dikit yuk.', 'Hari ini mood-nya lagi…'], Lucu: ['Jangan ditiru ya, tapi…', 'Drama hari ini versi hemat kuota.', 'Kalau bosan, baca dulu.'], Inspiratif: ['Setiap langkah kecil berarti.', 'Konsisten lebih kuat dari sesekali hebat.', 'Hari baru, peluang baru.'], Promosi: ['Spesial untuk kamu yang sedang cari.', 'Jangan ketinggalan, stok terbatas.', 'Update terbaru sudah menunggu.'] };
    const tags = { Kuliner: ['#kulineran','#makanan','#foodies','#resep'], Traveling: ['#travel','#jelajah','#liburan','#explore'], Olahraga: ['#sport','#fitness','#gym','#sehat'], Produk: ['#produk','#rekomendasi','#jualan','#promo'], Keseharian: ['#harian','#viral','#fyp','#story'] };
    Q('#cp-go', root).onclick = () => {
      const p = Q('#cp-p', root).value, t = Q('#cp-t', root).value, k = Q('#cp-k', root).value, d = Q('#cp-d', root).value.trim();
      const ops = openers[t], tag = tags[k].join(' ');
      Q('#cp-out', root).innerHTML = ops.map((o, i) => '<div class="stat"><b class="text-xs">Caption ' + (i + 1) + ' · ' + p + '</b><p style="margin:8px 0;white-space:pre-wrap">' + o + ' ' + k.toLowerCase() + (d ? ' tentang ' + d : '') + ' — yuk cek sekarang! ' + tag + '</p><button class="btn" data-i="' + i + '">Salin</button></div>').join('');
      Q('#cp-out', root).querySelectorAll('[data-i]').forEach(b => b.onclick = () => Util.copy(b.parentElement.querySelector('p').textContent));
    };
  } });

registerTool({ id: 'story-generator', name: 'Generator Cerita Pendek', category: 'AI', badge: 'BERFUNGSI', description: 'Bangun kerangka cerita dari genre, tokoh, dan latar.', keywords: 'cerita fiksi pendek cerita dongeng narrative karangan tokoh', icon: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19a2 2 0 0 1 2-2h13"/>',
  mount(root) {
    root.innerHTML = '<div class="grid sm:grid-cols-2 gap-3"><label class="text-sm font-semibold">Genre<select id="st-g" class="field mt-1"><option>Petualangan</option><option>Komedi</option><option>Misteri</option><option>Fiksi Ilmiah</option><option>Fantasi</option></select></label><label class="text-sm font-semibold">Tokoh utama<input id="st-p" class="field mt-1" value="Kumi si kucing oranye"></label><label class="text-sm font-semibold">Latar<input id="st-l" class="field mt-1" value="Kota pelabuhan tua"></label><label class="text-sm font-semibold">Konflik<input id="st-c" class="field mt-1" value="Peta misterius ditemukan di buku bekas"></label></div><button id="st-go" class="btn btn-primary mt-3">Susun Cerita</button><button id="st-cp" class="btn mt-3">Salin</button><div id="st-out" class="stat mt-3" style="white-space:pre-wrap;line-height:1.7"></div>';
    const beats = {
      'Petualangan': ['Awal yang tenang', 'Pemicu petualangan', 'Rintangan pertama', 'Puncak kejutan', 'Penutup yang membekas'],
      'Komedi': ['Situasi konyol awal', 'Salah paham membesar', 'Kelucuan beruntun', 'Kekacauan puncak', 'Penyesalan ringan'],
      'Misteri': ['Kejadian aneh', 'Petunjuk pertama', 'Sang tersangka keliru', 'Kebenaran terungkap', 'Penutup menyeramkan'],
      'Fiksi Ilmiah': ['Dunia teknologi', 'Temuan tak terduga', 'Batas etika diuji', 'Krisis sistem', 'Masa depan baru'],
      'Fantasi': ['Dunia magis', 'Panggilan takdir', 'Ujian makhluk gaib', 'Kekuatan terbangun', 'Damai yang diraih']
    };
    Q('#st-go', root).onclick = () => {
      const g = Q('#st-g', root).value, p = Q('#st-p', root).value, l = Q('#st-l', root).value, c = Q('#st-c', root).value;
      Q('#st-out', root).textContent = beats[g].map((b, i) => (i + 1) + '. ' + b + ' — ' + (i === 0 ? 'Di ' + l + ', hidup ' + p + ' dengan rutinitas yang terasa biasa saja hingga suatu hari.' : i === 1 ? 'Muncul persoalan: ' + c + '. ' + p + ' memutuskan untuk tidak diam.' : i === 2 ? 'Jalan menuju penyelesaian penuh hambatan: rekan yang sulit diajak, waktu mepet, dan keputusan kecil yang berisiko.' : i === 3 ? 'Saat semua tampak buntu, ' + p + ' menemukan kunci dari detail yang sebelumnya diabaikan.' : 'Pelajaran: keberanian kecil ' + p + ' mengubah cerita ' + l + ' selamanya.') ).join('\n\n');
    };
    Q('#st-cp', root).onclick = () => Util.copy(Q('#st-out', root).textContent);
    Q('#st-go', root).click();
  } });

registerTool({ id: 'prompt-generator', name: 'Generator Prompt AI', category: 'AI', badge: 'BERFUNGSI', description: 'Susun prompt terstruktur untuk gambar, teks, atau kode.', keywords: 'prompt ai chatgpt gambar midjourney struktur instruksi', icon: '<path d="M12 2l2.4 7.6H22l-6.2 4.5 2.4 7.4-6.2-4.6-6.2 4.6 2.4-7.4L2 9.6h7.6z"/>',
  mount(root) {
    root.innerHTML = '<div class="grid sm:grid-cols-3 gap-3"><label class="text-sm font-semibold">Tujuan<select id="pr-goal" class="field mt-1"><option value="image">Gambar / Ilustrasi</option><option value="text">Teks / Artikel</option><option value="code">Kode Program</option><option value="video">Skenario Video</option></select></label><label class="text-sm font-semibold">Topik<input id="pr-topic" class="field mt-1" placeholder="mis. kota futuristik malam hari"></label><label class="text-sm font-semibold">Gaya<select id="pr-style" class="field mt-1"><option>Realistis detail</option><option>Ilustrasi flat</option><option>Fiksi ilmiah</option><option>Humoris ringan</option></select></label></div><label class="text-sm font-semibold block mb-2 mt-3">Kata kunci pendukung (pisahkan koma)</label><input id="pr-words" class="field" placeholder="neon, hujan, kamera 35mm, cinematic"><button id="pr-go" class="btn btn-primary mt-3">Buat Prompt</button><button id="pr-cp" class="btn mt-3">Salin Prompt</button><div id="pr-out" class="stat mt-3" style="white-space:pre-wrap"></div>';
    Q('#pr-go', root).onclick = () => {
      const goal = Q('#pr-goal', root).value, topic = Q('#pr-topic', root).value || '[topik Anda]', style = Q('#pr-style', root).value, words = Q('#pr-words', root).value;
      const map = {
        image: 'Buatkan gambar tentang "' + topic + '". Gaya visual: ' + style + '. Detail pendukung: ' + (words || 'komposisi seimbang, pencahayaan natural') + '. Resolusi tinggi, tanpa teks berlebih.',
        text: 'Tuliskan teks bertema "' + topic + '" dengan nada ' + style.toLowerCase() + '. Struktur: pembuka yang menarik, 3–4 paragraf poin utama, dan penutup yang ajakan. Sertakan kata kunci: ' + (words || 'ringkas dan mudah dibaca') + '.',
        code: 'Buatkan kode untuk kebutuhan "' + topic + '". Gunakan pendekatan praktis, beri komentar singkat, dan jelaskan cara menjalankannya. Gaya kode: ' + style.toLowerCase() + '. Syarat tambahan: ' + (words || 'fungsi murni dan aman') + '.',
        video: 'Susun skenario video singkat tentang "' + topic + '". Gaya: ' + style.toLowerCase() + '. Tentukan 3 adegan, durasi masing-masing, dan narasi singkat. Elemen visual: ' + (words || 'transisi halus dan teks pendek') + '.'
      };
      Q('#pr-out', root).textContent = map[goal];
    };
    Q('#pr-cp', root).onclick = () => Util.copy(Q('#pr-out', root).textContent);
    Q('#pr-go', root).click();
  } });

registerTool({ id: 'grammar-checker-id', name: 'Pemeriksa Tata Bahasa', category: 'AI', badge: 'BERFUNGSI', description: 'Cek spasi ganda, pengulangan kata, dan kapitalisasi dasar (Bahasa Indonesia).', keywords: 'grammar tata bahasa eyd typo perbaiki kalimat baku typo', icon: '<path d="M4 20L10 6l6 14M6.5 15h7"/>',
  mount(root) {
    root.innerHTML = '<label class="text-sm font-semibold block mb-2">Teks</label><textarea id="gm-in" class="field" rows="8" placeholder="Masukkan kalimat yang ingin dicek…"></textarea><div class="flex flex-wrap gap-2 mt-3"><button id="gm-go" class="btn btn-primary">Periksa</button><button id="gm-fix" class="btn">Perbaiki Otomatis</button><button id="gm-cp" class="btn">Salin Hasil</button></div><div id="gm-out" class="mt-3"></div>';
    const check = text => {
      const issues = [];
      text.split('\n').forEach((line, li) => {
        if (/ {2,}/.test(line)) issues.push({ li, type: 'Spasi ganda', msg: 'Baris ' + (li + 1) + ': ada spasi berulang.' });
        const words = line.split(/\s+/);
        words.forEach((w, i) => { if (i && w.toLowerCase() === words[i - 1].toLowerCase() && w.length > 2) issues.push({ li, type: 'Pengulangan', msg: 'Kata “' + w + '” berulang di baris ' + (li + 1) + '.' }); });
        if (/[a-z]\s+[.!?]/.test(line)) issues.push({ li, type: 'Tanda baca', msg: 'Baris ' + (li + 1) + ': ada spasi sebelum tanda baca.' });
      });
      return issues;
    };
    const fix = text => text.replace(/ {2,}/g, ' ').replace(/\s+([.,!?])/g, '$1').replace(/\b(\w+)( \1\b)/gi, '$1');
    Q('#gm-go', root).onclick = () => {
      const issues = check(Q('#gm-in', root).value);
      Q('#gm-out', root).innerHTML = issues.length ? issues.map(i => '<div class="stat" style="margin-bottom:8px"><b class="text-xs" style="color:#b45309">' + i.type + '</b><p style="font-size:.84rem;margin-top:4px">' + i.msg + '</p></div>').join('') : '<div class="stat" style="color:#15803d">Tidak ditemukan pola masalah dasar. Catatan: ini pemeriksaan heuristik ringan, bukan pengganti editor profesional.</div>';
    };
    Q('#gm-fix', root).onclick = () => { Q('#gm-in', root).value = fix(Q('#gm-in', root).value); Q('#gm-go', root).click(); };
    Q('#gm-cp', root).onclick = () => Util.copy(Q('#gm-in', root).value);
  } });

})();
} catch (e) { console.error('[fitur blok 5]', e); }

;try {
/* ---------- blok 6 ---------- */
/* =====================================================================
   GAME SINGLE PLAYER — SOLITAIRE (Klondike), 2048 NUMBER MATCH, SUDOKU
   Dibuka lewat Arcade.open('solitaire' | 'merge' | 'sudoku')
   ===================================================================== */
window.SoloGames = (function () {
  'use strict';

  /* ---------------- Utilitas bersama ---------------- */
  const sfx = t => { try { window.RyntaxSfx && window.RyntaxSfx.play(t); } catch (e) { } };
  const vib = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } };
  const toast = m => { try { (window.RT && RT.toast) ? RT.toast(m) : (window.Util && Util.toast && Util.toast(m)); } catch (e) { } };
  const load = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const del = k => { try { localStorage.removeItem(k); } catch (e) { } };
  const award = (a, p, l) => { try { window.RT && RT.xp && RT.xp.award(a, p, l, 10, Math.max(1, Math.round(p / 25))); } catch (e) { } };
  const fmt = s => { s = Math.max(0, s | 0); const m = (s / 60) | 0; return (m < 10 ? '0' : '') + m + ':' + ('0' + (s % 60)).slice(-2); };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const CSS = `
.sp{max-width:520px;margin:0 auto;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
.sp-head{display:flex;align-items:center;gap:8px;margin-bottom:10px}
.sp-head .sp-tt{flex:1;font-family:var(--font-head);font-weight:800;font-size:1.1rem;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sp-stats{display:flex;gap:6px;margin-bottom:10px}
.sp-stat{flex:1;border:var(--border-thin);border-radius:12px;background:#fff;color:#111;text-align:center;padding:5px 4px;box-shadow:var(--shadow-solid-sm);font-size:.66rem;font-weight:800;letter-spacing:.04em;text-transform:uppercase}
.sp-stat b{display:block;font-family:var(--font-head);font-size:1.05rem;letter-spacing:0;font-variant-numeric:tabular-nums}
.sp-tools{display:flex;gap:6px;margin-top:10px}
.sp-tools .arc-btn{flex:1;padding:9px 6px;font-size:.78rem;flex-direction:column;gap:3px}
.sp-tools .arc-btn i{font-size:1rem}
.sp-tools .arc-btn.on{background:var(--lime)}
.sp-tools .arc-btn .cnt{position:absolute;top:-7px;right:-5px;background:#ef4444;color:#fff;border:2px solid #111;border-radius:20px;font-size:.62rem;padding:0 5px;line-height:15px}
.sp-tools .arc-btn{position:relative}
.sp-modal{position:fixed;inset:0;z-index:99990;display:grid;place-items:center;background:rgba(10,4,20,.62);padding:20px;animation:arcFade .25s both}
.sp-modal>div{width:min(340px,100%);background:#fff;color:#111;border:var(--border-thick);border-radius:var(--radius-lg);box-shadow:var(--shadow-solid);padding:22px 18px;text-align:center;animation:arcPopIn .4s cubic-bezier(.22,1,.36,1) both}
.sp-modal .ic{font-size:3rem;line-height:1;margin-bottom:8px;animation:arcBounce 1.4s ease-in-out infinite}
.sp-modal h3{font-family:var(--font-head);font-weight:800;font-size:1.35rem;margin:0 0 6px}
.sp-modal p{margin:0 0 16px;font-size:.88rem;opacity:.8}
.sp-modal .arc-btn{width:100%;margin-top:8px}
.sp-seg{display:flex;gap:4px;margin-bottom:10px;background:#f1f5f9;border:var(--border-thin);border-radius:var(--radius-pill);padding:4px}
.sp-seg button{flex:1;border:0;border-radius:var(--radius-pill);background:transparent;color:#111;font-weight:800;font-family:var(--font-head);font-size:.8rem;padding:7px 4px;cursor:pointer}
.sp-seg button.on{background:#111;color:#fff}
html.dark .sp-stat,html.dark .sp-modal>div{background:#16161c;color:#f1f5f9;border-color:#3a3a48}
html.dark .sp-seg{background:#16161c;border-color:#3a3a48}html.dark .sp-seg button{color:#f1f5f9}html.dark .sp-seg button.on{background:var(--lime);color:#111}

/* ---------- Solitaire ---------- */
.sol-felt{position:relative;border-radius:22px;padding:10px;background:radial-gradient(120% 90% at 50% 0%,#4a1f63 0%,#2c1140 55%,#1e0a2d 100%);border:3px solid #b9b2f0;box-shadow:0 0 0 3px #111,var(--shadow-solid);touch-action:none;overflow:hidden}
.sol-board{position:relative}
.sol-slot{position:absolute;border:2px dashed rgba(255,255,255,.28);border-radius:8px;display:grid;place-items:center;color:rgba(255,255,255,.3);font-weight:800;font-family:var(--font-head)}
.sol-slot.stock{cursor:pointer;border-style:solid}
.sol-card{position:absolute;border-radius:7px;background:#fff;box-shadow:0 1px 0 rgba(0,0,0,.25),0 3px 6px rgba(0,0,0,.28);transition:left .2s cubic-bezier(.22,1,.36,1),top .2s cubic-bezier(.22,1,.36,1),transform .2s;will-change:left,top;cursor:pointer;overflow:hidden;font-family:var(--font-head)}
.sol-card.drag{transition:none;box-shadow:0 10px 22px rgba(0,0,0,.45);z-index:2000!important}
.sol-card.down{background:#fff;padding:3px}
.sol-card.down::before{content:'';position:absolute;inset:3px;border-radius:5px;background:repeating-linear-gradient(45deg,#e0343f 0 4px,#c4222d 4px 8px),#d92b36;background-blend-mode:normal;box-shadow:inset 0 0 0 2px #fff,inset 0 0 0 3px #e0343f}
.sol-card.down::after{content:'';position:absolute;inset:7px;border-radius:3px;background:repeating-linear-gradient(-45deg,transparent 0 4px,rgba(255,255,255,.22) 4px 5px)}
.sol-card .r{position:absolute;left:5%;top:2%;font-weight:800;line-height:1;letter-spacing:-.04em}
.sol-card .s1{position:absolute;right:6%;top:3%;line-height:1}
.sol-card .s2{position:absolute;left:50%;top:58%;transform:translate(-50%,-50%);line-height:1}
.sol-card.red{color:#e8242f}.sol-card.blk{color:#16161a}
.sol-card.hint{animation:solHint .5s ease-in-out 3}
.sol-card.mv{z-index:1500!important}
@keyframes solHint{50%{transform:translateY(-6px);box-shadow:0 0 0 3px #fde047,0 8px 16px rgba(0,0,0,.4)}}
.sol-win{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.sol-win i{position:absolute;font-style:normal;animation:solFall 2.2s linear forwards}
@keyframes solFall{from{transform:translateY(-40px) rotate(0)}to{transform:translateY(700px) rotate(540deg);opacity:.2}}

/* ---------- 2048 Number Match ---------- */
.mg-wrap{position:relative;border-radius:22px;padding:10px;background:linear-gradient(180deg,#5b2a86 0%,#3c1a63 60%,#2a1050 100%);border:3px solid #b9b2f0;box-shadow:0 0 0 3px #111,var(--shadow-solid)}
.mg-board{position:relative;touch-action:none;clip-path:inset(0 -12px -12px -12px)}
.mg-cell{position:absolute;border-radius:12px;background:rgba(255,255,255,.07)}
.mg-tile{position:absolute;border-radius:12px;display:grid;place-items:center;color:#fff;font-family:var(--font-head);font-weight:800;text-shadow:0 2px 0 rgba(0,0,0,.25);box-shadow:inset 0 -6px 0 rgba(0,0,0,.2),inset 0 3px 0 rgba(255,255,255,.28),0 3px 6px rgba(0,0,0,.25);transition:top .28s cubic-bezier(.34,1.3,.64,1),left .2s,transform .15s;will-change:top}
.mg-tile.sel{transform:scale(.88);filter:brightness(1.15)}
.mg-tile.pop{animation:mgPop .35s cubic-bezier(.34,1.56,.64,1)}
.mg-tile.gone{transform:scale(0);opacity:0;transition:transform .16s,opacity .16s}
.mg-tile.king{box-shadow:inset 0 -6px 0 rgba(0,0,0,.2),inset 0 3px 0 rgba(255,255,255,.28),0 0 0 3px #fcd34d,0 0 14px rgba(252,211,77,.8)}
.mg-tile .cr{position:absolute;top:-2px;left:50%;transform:translateX(-50%);font-size:.55em;filter:drop-shadow(0 1px 0 rgba(0,0,0,.4))}
@keyframes mgPop{0%{transform:scale(.4)}100%{transform:scale(1)}}
.mg-svg{position:absolute;inset:0;pointer-events:none;overflow:visible}
.mg-prev{position:absolute;left:50%;top:0;transform:translate(-50%,-55%);background:#111;color:#fff;border:2px solid #fff;border-radius:30px;padding:3px 14px;font-family:var(--font-head);font-weight:800;font-size:.9rem;pointer-events:none;opacity:0;transition:opacity .15s;white-space:nowrap;z-index:5}
.mg-prev.on{opacity:1}
.mg-wrap.shake{animation:mgShake .4s}
@keyframes mgShake{20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}
.mg-help{font-size:.75rem;text-align:center;opacity:.75;margin-top:8px;font-weight:600}

/* ---------- Sudoku ---------- */
.sd-grid{display:grid;grid-template-columns:repeat(9,1fr);grid-template-rows:repeat(9,1fr);border:3px solid #111;border-radius:12px;overflow:hidden;background:#fff;box-shadow:var(--shadow-solid);aspect-ratio:1}
.sd-c{position:relative;background:#fff;border:0;padding:0;font-family:var(--font-head);font-weight:700;color:#1d4ed8;font-size:clamp(1rem,5.4vw,1.6rem);display:grid;place-items:center;cursor:pointer;min-width:0;min-height:0;box-sizing:border-box;border-right:1px solid #cbd5e1;border-bottom:1px solid #cbd5e1}
.sd-c.g{color:#111;font-weight:800}
.sd-c.c3{border-right:2.5px solid #111}.sd-c.r3{border-bottom:2.5px solid #111}.sd-c.c9{border-right:0}.sd-c.r9{border-bottom:0}
.sd-c.peer{background:#eef2ff}
.sd-c.same{background:#c7d2fe}
.sd-c.sel{background:#a5b4fc}
.sd-c.bad{color:#dc2626;background:#fee2e2}
.sd-c.sel.bad{background:#fca5a5}
.sd-c.ok{animation:sdOk .5s}
@keyframes sdOk{50%{transform:scale(1.18)}}
.sd-c.flash{animation:sdFlash .6s}
@keyframes sdFlash{50%{background:#bbf7d0}}
.sd-n{position:absolute;inset:2px;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);font-size:clamp(.42rem,2.1vw,.62rem);color:#475569;font-weight:700;line-height:1}
.sd-n span{display:grid;place-items:center}
.sd-pad{display:grid;grid-template-columns:repeat(9,1fr);gap:5px;margin-top:10px}
.sd-pad button{border:var(--border-thin);border-radius:10px;background:#fff;color:#111;font-family:var(--font-head);font-weight:800;font-size:1.3rem;padding:8px 0 4px;box-shadow:var(--shadow-solid-sm);cursor:pointer;display:flex;flex-direction:column;align-items:center;line-height:1}
.sd-pad button small{font-size:.55rem;opacity:.55;margin-top:3px}
.sd-pad button:active{transform:translate(2px,2px);box-shadow:none}
.sd-pad button:disabled{opacity:.25;pointer-events:none}
html.dark .sd-grid{background:#18181f;border-color:#6b6b80}html.dark .sd-c{border-color:#33333f}html.dark .sd-c.c3{border-right-color:#8a8aa0}html.dark .sd-c.r3{border-bottom-color:#8a8aa0}
html.dark .sd-c{background:#18181f;color:#7aa2ff}html.dark .sd-c.g{color:#f1f5f9}
html.dark .sd-c.peer{background:#22243a}html.dark .sd-c.same{background:#2f3566}html.dark .sd-c.sel{background:#3f47a0}
html.dark .sd-c.bad{color:#ff6b6b;background:#3a1a1f}
html.dark .sd-n{color:#94a3b8}
html.dark .sd-pad button{background:#16161c;color:#f1f5f9;border-color:#3a3a48}
`;
  function ensureCss() {
    if (document.getElementById('sp-css')) return;
    const s = document.createElement('style'); s.id = 'sp-css'; s.textContent = CSS; document.head.appendChild(s);
  }
  function modal(o) {
    const m = document.createElement('div'); m.className = 'sp-modal';
    m.innerHTML = '<div><div class="ic">' + o.icon + '</div><h3>' + o.title + '</h3><p>' + (o.sub || '') + '</p></div>';
    const box = m.firstChild;
    (o.btns || []).forEach(b => {
      const el = document.createElement('button'); el.type = 'button'; el.className = 'arc-btn ' + (b.cls || ''); el.innerHTML = b.label;
      el.onclick = () => { m.remove(); b.fn && b.fn(); };
      box.appendChild(el);
    });
    document.body.appendChild(m);
    return m;
  }
  const clearModals = () => document.querySelectorAll('.sp-modal').forEach(m => m.remove());
  function header(title) {
    return '<div class="sp-head"><button class="arc-btn sm" data-gf-exit type="button"><i class="fas fa-arrow-left"></i> Keluar</button>' +
      '<div class="sp-tt">' + title + '</div><button class="arc-btn sm lime" data-a="new" type="button"><i class="fas fa-plus"></i> Baru</button></div>';
  }
  // Gambar ulang saat lebar papan berubah (mis. masuk layar penuh / rotasi)
  function observe(el, fn) {
    let w = el.clientWidth, t = 0;
    const cb = () => { const nw = el.clientWidth; if (nw && nw !== w) { w = nw; clearTimeout(t); t = setTimeout(fn, 60); } };
    if (window.ResizeObserver) { const ro = new ResizeObserver(cb); ro.observe(el); return () => ro.disconnect(); }
    window.addEventListener('resize', cb); return () => window.removeEventListener('resize', cb);
  }
  // Pemantau: hentikan timer & listener ketika game ditutup
  function watchGone(root, fn) {
    const iv = setInterval(() => { if (!root.isConnected || !root.querySelector('.sp')) { clearInterval(iv); clearModals(); fn(); } }, 700);
  }

  /* =====================================================================
     SOLITAIRE (KLONDIKE)
     ===================================================================== */
  const SUITS = ['♠', '♥', '♦', '♣'];
  const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const red = c => c.s === 1 || c.s === 2;
  const SOL_KEY = 'rtyn-sp-solitaire';

  function solitaire(root) {
    ensureCss();
    root.innerHTML = '<div class="arc sp sp-sol arc-view">' + header('🃏 Solitaire') +
      '<div class="sp-seg" data-s="draw"><button data-v="1">Ambil 1 kartu</button><button data-v="3">Ambil 3 kartu</button></div>' +
      '<div class="sp-stats"><div class="sp-stat">Skor<b data-v="score">0</b></div><div class="sp-stat">Langkah<b data-v="moves">0</b></div><div class="sp-stat">Waktu<b data-v="time">00:00</b></div></div>' +
      '<div class="sol-felt"><div class="sol-board" data-b></div><div class="sol-win" data-w></div></div>' +
      '<div class="sp-tools">' +
      '<button class="arc-btn" data-a="undo" type="button"><i class="fas fa-rotate-left"></i>Undo</button>' +
      '<button class="arc-btn" data-a="hint" type="button"><i class="fas fa-lightbulb"></i>Petunjuk</button>' +
      '<button class="arc-btn" data-a="auto" type="button"><i class="fas fa-wand-magic-sparkles"></i>Selesaikan</button>' +
      '</div></div>';
    const $ = s => root.querySelector(s);
    const board = $('[data-b]'), felt = $('.sol-felt');
    let S, hist = [], els = {}, geo = null, drag = null, timer = 0, autoRun = false;

    function deal(draw) {
      const deck = [];
      for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) deck.push({ s, r, up: false });
      shuffle(deck);
      const tab = [];
      for (let i = 0; i < 7; i++) { tab.push([]); for (let j = 0; j <= i; j++) { const c = deck.pop(); c.up = j === i; tab[i].push(c); } }
      S = { stock: deck, waste: [], found: [[], [], [], []], tab, score: 0, moves: 0, time: 0, started: false, won: false, draw: draw || (S && S.draw) || 1 };
      hist = []; autoRun = false;
      $('[data-w]').innerHTML = '';
      persist(); paintSeg(); render(true);
    }
    function persist() { if (S.won) del(SOL_KEY); else save(SOL_KEY, S); }
    function snap() { hist.push(JSON.stringify(S)); if (hist.length > 300) hist.shift(); }
    function paintSeg() { root.querySelectorAll('[data-s=draw] button').forEach(b => b.classList.toggle('on', +b.dataset.v === S.draw)); }
    function stats() {
      $('[data-v=score]').textContent = S.score; $('[data-v=moves]').textContent = S.moves; $('[data-v=time]').textContent = fmt(S.time);
    }
    const id = c => c.s * 13 + c.r;

    /* ----- Tata letak ----- */
    function layout() {
      const W = board.clientWidth || 340, gap = Math.max(4, Math.round(W * 0.016));
      const cw = Math.floor((W - gap * 6) / 7), ch = Math.round(cw * 1.42);
      const x = i => i * (cw + gap);
      const rowY = ch + gap * 2.5;
      return { W, gap, cw, ch, x, rowY, dn: Math.max(6, Math.round(ch * 0.13)), upOff: Math.round(ch * 0.27) };
    }
    function slotRect(kind, i) {
      const g = geo;
      if (kind === 's') return { x: g.x(0), y: 0 };
      if (kind === 'w') return { x: g.x(1), y: 0 };
      if (kind === 'f') return { x: g.x(3 + i), y: 0 };
      return { x: g.x(i), y: g.rowY };
    }
    function render(full) {
      geo = layout();
      const g = geo;
      if (full || !board.dataset.built || board.dataset.cw != g.cw) {
        board.innerHTML = ''; els = {};
        const mk = (cls, x, y, txt) => { const d = document.createElement('div'); d.className = 'sol-slot ' + cls; d.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + g.cw + 'px;height:' + g.ch + 'px;font-size:' + (g.cw * 0.42) + 'px'; d.innerHTML = txt || ''; board.appendChild(d); return d; };
        const st = mk('stock', g.x(0), 0, '<i class="fas fa-rotate-right"></i>'); st.dataset.stock = '1';
        for (let i = 0; i < 4; i++) mk('', g.x(3 + i), 0, 'A');
        for (let i = 0; i < 7; i++) mk('', g.x(i), g.rowY, 'K');
        board.dataset.built = '1'; board.dataset.cw = g.cw;
      }
      const place = [];
      // stok
      S.stock.forEach((c, i) => place.push([c, g.x(0) + Math.min(i, 3) * 0, 0, i, 's', 0]));
      // waste
      const wn = S.waste.length, fan = S.draw === 3 ? Math.min(3, wn) : 1;
      S.waste.forEach((c, i) => { const k = i - (wn - fan); place.push([c, g.x(1) + (k > 0 ? k * Math.round(g.cw * 0.3) : 0), 0, 100 + i, 'w', i]); });
      S.found.forEach((f, fi) => f.forEach((c, i) => place.push([c, g.x(3 + fi), 0, 200 + i, 'f' + fi, i])));
      let maxY = g.rowY + g.ch;
      S.tab.forEach((col, ti) => {
        let y = g.rowY;
        col.forEach((c, i) => { place.push([c, g.x(ti), y, 300 + i, 't' + ti, i]); maxY = Math.max(maxY, y + g.ch); y += c.up ? g.upOff : g.dn; });
      });
      board.style.height = (maxY + 4) + 'px';
      const seen = {};
      place.forEach(([c, x, y, z, pile, idx]) => {
        const k = id(c); seen[k] = 1;
        let e = els[k];
        if (!e) { e = document.createElement('div'); els[k] = e; board.appendChild(e); e.style.left = x + 'px'; e.style.top = y + 'px'; }
        const cls = 'sol-card ' + (c.up ? (red(c) ? 'red' : 'blk') : 'down');
        if (e.dataset.cls !== cls) {
          e.dataset.cls = cls; e.className = cls;
          e.innerHTML = c.up ? '<span class="r" style="font-size:' + (g.cw * 0.34) + 'px">' + RANKS[c.r] + '</span><span class="s1" style="font-size:' + (g.cw * 0.28) + 'px">' + SUITS[c.s] + '</span><span class="s2" style="font-size:' + (g.cw * 0.62) + 'px">' + SUITS[c.s] + '</span>' : '';
        }
        e.style.width = g.cw + 'px'; e.style.height = g.ch + 'px';
        const moved = e.style.left !== x + 'px' || e.style.top !== y + 'px';
        if (moved) { e.classList.add('mv'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('mv'), 230); }
        e.style.left = x + 'px'; e.style.top = y + 'px'; e.style.zIndex = z;
        e.dataset.pile = pile; e.dataset.idx = idx;
      });
      Object.keys(els).forEach(k => { if (!seen[k]) { els[k].remove(); delete els[k]; } });
      stats();
      const canAuto = !S.won && S.stock.length === 0 && S.waste.length === 0 && S.tab.every(c => c.every(x => x.up));
      $('[data-a=auto]').disabled = !canAuto;
      $('[data-a=auto]').classList.toggle('pulse', canAuto && !autoRun);
      $('[data-a=undo]').disabled = !hist.length || autoRun;
    }

    /* ----- Aturan ----- */
    const pileArr = p => p === 'w' ? S.waste : p === 's' ? S.stock : p[0] === 'f' ? S.found[+p[1]] : S.tab[+p[1]];
    function canFound(cards, fi) {
      if (cards.length !== 1) return false;
      const c = cards[0], f = S.found[fi], t = f[f.length - 1];
      return t ? (t.s === c.s && c.r === t.r + 1) : c.r === 1;
    }
    function canTab(cards, ti) {
      const col = S.tab[ti], t = col[col.length - 1], c = cards[0];
      return t ? (t.up && red(t) !== red(c) && c.r === t.r - 1) : c.r === 13;
    }
    function startClock() {
      if (S.started) return; S.started = true;
      clearInterval(timer);
      timer = setInterval(() => { if (S.won || !root.isConnected) return; S.time++; $('[data-v=time]') && ($('[data-v=time]').textContent = fmt(S.time)); if (S.time % 10 === 0) persist(); }, 1000);
    }
    function move(from, idx, to) {
      const src = pileArr(from), cards = src.slice(idx);
      const ok = to[0] === 'f' ? canFound(cards, +to[1]) : canTab(cards, +to[1]);
      if (!ok || from === to) return false;
      snap(); startClock();
      src.splice(idx, cards.length);
      pileArr(to).push(...cards);
      if (to[0] === 'f') S.score += 10;
      else if (from === 'w') S.score += 5;
      else if (from[0] === 'f') S.score = Math.max(0, S.score - 15);
      if (from[0] === 't' && src.length && !src[src.length - 1].up) { src[src.length - 1].up = true; S.score += 5; }
      S.moves++;
      sfx(to[0] === 'f' ? 'coin' : 'move'); vib(8);
      afterMove();
      return true;
    }
    function afterMove() {
      if (S.found.every(f => f.length === 13)) {
        S.won = true; clearInterval(timer);
        const bonus = S.time > 30 ? Math.round(700000 / S.time) : 0; S.score += bonus;
        render(); persist(); celebrate(bonus);
        return;
      }
      persist(); render();
    }
    function drawStock() {
      if (autoRun) return;
      if (!S.stock.length && !S.waste.length) return;
      snap(); startClock();
      if (S.stock.length) {
        for (let i = 0; i < S.draw && S.stock.length; i++) { const c = S.stock.pop(); c.up = true; S.waste.push(c); }
        sfx('card');
      } else {
        S.stock = S.waste.reverse().map(c => (c.up = false, c)); S.waste = [];
        if (S.draw === 1) S.score = Math.max(0, S.score - 100);
        sfx('whoosh');
      }
      S.moves++; persist(); render();
    }
    // Ketuk kartu: pindah otomatis ke tempat terbaik
    function autoPlace(pile, idx) {
      const cards = pileArr(pile).slice(idx);
      if (cards.length === 1 && pile[0] !== 'f') for (let f = 0; f < 4; f++) if (canFound(cards, f)) return move(pile, idx, 'f' + f);
      const order = [];
      for (let t = 0; t < 7; t++) if ('t' + t !== pile && S.tab[t].length) order.push(t);
      for (let t = 0; t < 7; t++) if ('t' + t !== pile && !S.tab[t].length) order.push(t);
      for (const t of order) {
        if (!S.tab[t].length && pile[0] === 't' && idx === 0) continue; // raja yg sudah di kolom kosong
        if (canTab(cards, t)) return move(pile, idx, 't' + t);
      }
      return false;
    }
    function findHint() {
      const srcs = [];
      if (S.waste.length) srcs.push(['w', S.waste.length - 1]);
      S.tab.forEach((col, t) => { const i = col.findIndex(c => c.up); if (i >= 0) for (let k = i; k < col.length; k++) srcs.push(['t' + t, k]); });
      for (const [p, i] of srcs) {
        const cards = pileArr(p).slice(i);
        if (cards.length === 1) for (let f = 0; f < 4; f++) if (canFound(cards, f)) return [p, i];
      }
      for (const [p, i] of srcs) {
        const cards = pileArr(p).slice(i);
        for (let t = 0; t < 7; t++) {
          if ('t' + t === p) continue;
          if (!S.tab[t].length && p[0] === 't' && i === 0) continue;
          if (!S.tab[t].length && cards[0].r !== 13) continue;
          if (p[0] === 't' && i > 0 && pileArr(p)[i - 1].up && !S.tab[t].length) continue;
          if (canTab(cards, t)) {
            // hindari memindah tumpukan yang tidak membuka kartu baru (bolak-balik)
            if (p[0] === 't' && i > 0 && pileArr(p)[i - 1].up) { const pr = pileArr(p)[i - 1]; if (pr.r === cards[0].r + 1 && red(pr) !== red(cards[0])) continue; }
            return [p, i];
          }
        }
      }
      if (S.stock.length || S.waste.length) return ['s', -1];
      return null;
    }
    function hint() {
      const h = findHint();
      if (!h) { toast('Tidak ada langkah tersisa. Coba Undo atau game baru.'); return; }
      if (h[0] === 's') {
        const top = S.stock.length ? els[id(S.stock[S.stock.length - 1])] : board.querySelector('[data-stock]');
        if (top) { top.classList.remove('hint'); void top.offsetWidth; top.classList.add('hint'); }
        toast('Ambil kartu dari tumpukan'); return;
      }
      pileArr(h[0]).slice(h[1]).forEach(c => { const e = els[id(c)]; if (e) { e.classList.remove('hint'); void e.offsetWidth; e.classList.add('hint'); } });
      sfx('tap');
    }
    function autoFinish() {
      if (autoRun) return; autoRun = true; render();
      const step = () => {
        if (!root.isConnected || S.won) { autoRun = false; return; }
        let best = null;
        S.tab.forEach((col, t) => { if (!col.length) return; const c = col[col.length - 1]; for (let f = 0; f < 4; f++) if (canFound([c], f) && (!best || c.r < best[2])) best = ['t' + t, col.length - 1, c.r, f]; });
        if (!best) { autoRun = false; render(); return; }
        move(best[0], best[1], 'f' + best[3]);
        setTimeout(step, 90);
      };
      step();
    }
    function celebrate(bonus) {
      sfx('win'); vib([30, 50, 30]);
      award('solitaire-win', 40, 'Menang Solitaire');
      const w = $('[data-w]'); w.innerHTML = '';
      for (let i = 0; i < 26; i++) { const e = document.createElement('i'); e.textContent = SUITS[i % 4]; e.style.cssText = 'left:' + Math.random() * 95 + '%;color:' + (i % 4 === 1 || i % 4 === 2 ? '#ff5a64' : '#fff') + ';font-size:' + (18 + Math.random() * 22) + 'px;animation-delay:' + Math.random() * 1.2 + 's'; w.appendChild(e); }
      const best = load(SOL_KEY + '-best', 0);
      if (S.score > best) save(SOL_KEY + '-best', S.score);
      setTimeout(() => modal({ icon: '🏆', title: 'Kamu Menang!', sub: 'Skor <b>' + S.score + '</b>' + (bonus ? ' (bonus waktu +' + bonus + ')' : '') + ' · ' + S.moves + ' langkah · ' + fmt(S.time) + '<br>Skor terbaik: <b>' + Math.max(best, S.score) + '</b>', btns: [{ label: '<i class="fas fa-play"></i> Main Lagi', cls: 'lime', fn: () => deal() }, { label: 'Tutup' }] }), 900);
    }

    /* ----- Input (ketuk & seret) ----- */
    board.addEventListener('pointerdown', e => {
      if (autoRun || S.won) return;
      if (e.target.closest('[data-stock]')) { drawStock(); return; }
      const ce = e.target.closest('.sol-card'); if (!ce) return;
      const pile = ce.dataset.pile, idx = +ce.dataset.idx;
      if (pile === 's') { drawStock(); return; }
      const arr = pileArr(pile);
      if (!arr[idx] || !arr[idx].up) return;
      if (pile === 'w' && idx !== arr.length - 1) return;
      if (pile[0] === 'f' && idx !== arr.length - 1) return;
      const cards = arr.slice(idx), list = cards.map(c => els[id(c)]);
      drag = { pile, idx, list, x0: e.clientX, y0: e.clientY, moved: false, pid: e.pointerId, base: list.map(el => [parseFloat(el.style.left), parseFloat(el.style.top)]) };
      try { board.setPointerCapture(e.pointerId); } catch (er) { }
      e.preventDefault();
    });
    board.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.pid) return;
      const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
      if (!drag.moved && Math.hypot(dx, dy) < 7) return;
      if (!drag.moved) { drag.moved = true; drag.list.forEach((el, i) => { el.classList.add('drag'); el.style.zIndex = 2000 + i; }); }
      drag.list.forEach((el, i) => { el.style.left = (drag.base[i][0] + dx) + 'px'; el.style.top = (drag.base[i][1] + dy) + 'px'; });
    });
    const end = e => {
      if (!drag || (e && e.pointerId !== drag.pid)) return;
      const d = drag; drag = null;
      d.list.forEach(el => el.classList.remove('drag'));
      if (!d.moved) { if (!autoPlace(d.pile, d.idx)) { const el = d.list[0]; el.classList.remove('hint'); void el.offsetWidth; el.classList.add('hint'); render(); } return; }
      // cari tujuan dengan tumpang-tindih terbesar
      const g = geo, L = parseFloat(d.list[0].style.left), T = parseFloat(d.list[0].style.top);
      const ov = (x, y, h) => Math.max(0, Math.min(L + g.cw, x + g.cw) - Math.max(L, x)) * Math.max(0, Math.min(T + g.ch, y + h) - Math.max(T, y));
      let best = null;
      for (let f = 0; f < 4; f++) { const r = slotRect('f', f), a = ov(r.x, r.y, g.ch); if (a > 0 && (!best || a > best[1])) best = ['f' + f, a]; }
      for (let t = 0; t < 7; t++) {
        const col = S.tab[t]; let y = g.rowY; col.forEach((c, i) => { if (i < col.length - 1) y += c.up ? g.upOff : g.dn; });
        const r = slotRect('t', t), top = col.length ? y : r.y, a = ov(r.x, top, g.ch + (col.length ? 0 : g.ch));
        if (a > 0 && (!best || a > best[1])) best = ['t' + t, a];
      }
      const cands = [];
      if (best) cands.push(best[0]);
      if (!(cands.length && move(d.pile, d.idx, cands[0]))) render();
    };
    board.addEventListener('pointerup', end);
    board.addEventListener('pointercancel', () => { if (drag) { drag.list.forEach(el => el.classList.remove('drag')); drag = null; render(); } });

    root.querySelector('.sp').addEventListener('click', e => {
      const b = e.target.closest('[data-a],[data-s] button'); if (!b) return;
      if (b.dataset.v && b.parentNode.dataset.s === 'draw') {
        const v = +b.dataset.v; if (v === S.draw) return;
        if (S.moves) modal({ icon: '🃏', title: 'Ganti mode?', sub: 'Mode ambil ' + v + ' kartu akan memulai game baru.', btns: [{ label: 'Mulai Baru', cls: 'lime', fn: () => { S.draw = v; deal(v); } }, { label: 'Batal' }] });
        else { S.draw = v; deal(v); }
        return;
      }
      const a = b.dataset.a;
      if (a === 'new') { if (S.moves && !S.won) modal({ icon: '🔄', title: 'Game baru?', sub: 'Permainan saat ini akan hilang.', btns: [{ label: 'Bagikan Ulang', cls: 'lime', fn: () => deal() }, { label: 'Batal' }] }); else deal(); }
      else if (a === 'undo') { if (hist.length && !autoRun) { const t = S.time; S = JSON.parse(hist.pop()); S.time = t; S.score = Math.max(0, S.score - 2); persist(); render(); sfx('tap'); } }
      else if (a === 'hint') hint();
      else if (a === 'auto') autoFinish();
    });
    const ro = observe(board, () => S && render(true));
    watchGone(root, () => { clearInterval(timer); ro(); });

    const old = load(SOL_KEY, null);
    if (old && old.tab && !old.won) { S = old; S.started = false; paintSeg(); requestAnimationFrame(() => { render(true); if (S.moves) startClock(); }); }
    else requestAnimationFrame(() => deal(1));
  }

  /* =====================================================================
     2048 NUMBER MATCH — sambungkan angka sama (bisa diagonal)
     ===================================================================== */
  const MG_KEY = 'rtyn-sp-2048match';
  const COLS = 5, ROWS = 8;
  const MG_COL = { 2: '#f472b6', 4: '#22c55e', 8: '#38bdf8', 16: '#fb923c', 32: '#d946ef', 64: '#8b5cf6', 128: '#ef4444', 256: '#14b8a6', 512: '#65c728', 1024: '#f59e0b', 2048: '#eab308' };
  const MG_EXTRA = ['#0ea5e9', '#e11d48', '#7c3aed', '#059669', '#ea580c', '#db2777', '#4f46e5', '#ca8a04'];
  const mgColor = v => MG_COL[v] || MG_EXTRA[Math.round(Math.log2(v)) % MG_EXTRA.length];
  const mgLabel = v => v >= 1e9 ? (v / 1073741824) + 'B' : v >= 1e6 ? Math.round(v / 1048576) + 'M' : v >= 1e4 ? Math.round(v / 1024) + 'K' : String(v);
  const pow2ceil = n => { let p = 2; while (p < n) p *= 2; return p; };

  function merge(root) {
    ensureCss();
    root.innerHTML = '<div class="arc sp sp-mg arc-view">' + header('🔢 2048 Number Match') +
      '<div class="sp-stats"><div class="sp-stat">Skor<b data-v="score">0</b></div><div class="sp-stat">Terbaik<b data-v="best">0</b></div><div class="sp-stat">Tertinggi<b data-v="max">2</b></div></div>' +
      '<div class="mg-wrap" style="margin-top:22px"><div class="mg-prev" data-prev></div><div class="mg-board" data-b><svg class="mg-svg" data-svg></svg></div></div>' +
      '<div class="mg-help">Geser jari menyambung angka <b>sama</b> yang bersebelahan (termasuk diagonal). Setelah 2 angka sama, boleh lanjut ke angka <b>2× lipat</b>.</div>' +
      '<div class="sp-tools">' +
      '<button class="arc-btn" data-a="undo" type="button"><i class="fas fa-rotate-left"></i>Undo<span class="cnt" data-c="undo"></span></button>' +
      '<button class="arc-btn" data-a="shuffle" type="button"><i class="fas fa-shuffle"></i>Acak<span class="cnt" data-c="shuffle"></span></button>' +
      '<button class="arc-btn" data-a="hammer" type="button"><i class="fas fa-hammer"></i>Palu<span class="cnt" data-c="hammer"></span></button>' +
      '</div></div>';
    const $ = s => root.querySelector(s);
    const board = $('[data-b]'), svg = $('[data-svg]'), prev = $('[data-prev]'), wrap = $('.mg-wrap');
    let S, uid = 1, els = {}, g = null, chain = null, hammer = false, last = null;

    const lo = mx => Math.max(2, mx / 256);
    function rnd(mx) { const l = lo(mx), pool = [l, l, l, l * 2, l * 2, l * 4, l * 4, l * 8]; return pool[(Math.random() * pool.length) | 0]; }
    const mk = v => ({ id: uid++, v });
    function maxOf() { let m = 2; S.grid.forEach(col => col.forEach(t => { if (t && t.v > m) m = t.v; })); return m; }
    function fresh() {
      S = { grid: [], score: 0, over: false, pw: { undo: 2, shuffle: 2, hammer: 1 }, best: load(MG_KEY + '-best', 0), maxSeen: 8 };
      for (let c = 0; c < COLS; c++) { S.grid.push([]); for (let r = 0; r < ROWS; r++) S.grid[c].push(mk([2, 4, 8, 2, 4, 16, 2, 8][(Math.random() * 8) | 0])); }
      if (!hasMove()) return fresh();
      last = null; board.querySelectorAll('.mg-tile').forEach(e => e.remove()); els = {};
      persist(); render();
    }
    function persist() { if (S.over) del(MG_KEY); else save(MG_KEY, { grid: S.grid, score: S.score, pw: S.pw, maxSeen: S.maxSeen }); }
    function geom() {
      const W = board.clientWidth || 320, gap = Math.max(5, Math.round(W * 0.02));
      const cs = (W - gap * (COLS - 1)) / COLS, ch = cs * 0.86;
      return { W, gap, cs, ch, H: ROWS * ch + (ROWS - 1) * gap, x: c => c * (cs + gap), y: r => r * (ch + gap) };
    }
    function render(cells) {
      g = geom();
      board.style.height = g.H + 'px';
      if (cells || !board.querySelector('.mg-cell') || board.dataset.cs != Math.round(g.cs)) {
        board.querySelectorAll('.mg-cell').forEach(e => e.remove());
        for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) { const d = document.createElement('div'); d.className = 'mg-cell'; d.style.cssText = 'left:' + g.x(c) + 'px;top:' + g.y(r) + 'px;width:' + g.cs + 'px;height:' + g.ch + 'px'; board.insertBefore(d, svg); }
        board.dataset.cs = Math.round(g.cs);
      }
      const mx = maxOf(), seen = {};
      for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
        const t = S.grid[c][r]; if (!t) continue; seen[t.id] = 1;
        let e = els[t.id];
        if (!e) { e = document.createElement('div'); e.className = 'mg-tile'; els[t.id] = e; e.style.left = g.x(c) + 'px'; e.style.top = (t.from != null ? g.y(t.from) : g.y(r)) + 'px'; board.insertBefore(e, svg); void e.offsetWidth; if (t.pop) e.classList.add('pop'); }
        delete t.from; delete t.pop;
        const fs = g.cs * (t.v >= 1000 ? 0.32 : t.v >= 100 ? 0.36 : 0.42);
        e.style.width = g.cs + 'px'; e.style.height = g.ch + 'px'; e.style.fontSize = fs + 'px'; e.style.background = mgColor(t.v);
        e.style.left = g.x(c) + 'px'; e.style.top = g.y(r) + 'px';
        const king = t.v === mx && mx >= 64;
        e.classList.toggle('king', king);
        e.innerHTML = (king ? '<span class="cr">👑</span>' : '') + mgLabel(t.v);
        e.dataset.c = c; e.dataset.r = r;
      }
      Object.keys(els).forEach(k => { if (!seen[k]) { const e = els[k]; e.classList.add('gone'); setTimeout(() => e.remove(), 180); delete els[k]; } });
      svg.setAttribute('viewBox', '0 0 ' + g.W + ' ' + g.H); svg.style.height = g.H + 'px';
      if (S.score > S.best) { S.best = S.score; save(MG_KEY + '-best', S.best); }
      $('[data-v=score]').textContent = S.score.toLocaleString('id-ID'); $('[data-v=best]').textContent = S.best.toLocaleString('id-ID'); $('[data-v=max]').textContent = mgLabel(mx);
      ['undo', 'shuffle', 'hammer'].forEach(k => { const n = S.pw[k]; $('[data-c=' + k + ']').textContent = n; $('[data-a=' + k + ']').disabled = !n || (k === 'undo' && !last); });
      $('[data-a=hammer]').classList.toggle('on', hammer);
    }
    function hasMove() {
      for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
        const t = S.grid[c][r]; if (!t) continue;
        for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) {
          if (!dc && !dr) continue; const n = S.grid[c + dc] && S.grid[c + dc][r + dr];
          if (n && n.v === t.v) return true;
        }
      }
      return false;
    }
    function settle() {
      const mx = maxOf();
      for (let c = 0; c < COLS; c++) {
        const col = S.grid[c], keep = [];
        for (let r = ROWS - 1; r >= 0; r--) if (col[r]) keep.push([col[r], r]);
        const nc = Array(ROWS).fill(null);
        keep.forEach(([t, r0], i) => { const nr = ROWS - 1 - i; if (nr !== r0) t.from = r0; nc[nr] = t; });
        const empty = ROWS - keep.length;
        for (let i = 0; i < empty; i++) { const t = mk(rnd(mx)); t.from = i - empty - 0.3; nc[i] = t; }
        S.grid[c] = nc;
      }
    }
    function cellAt(e) {
      const b = board.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
      const c = Math.floor(x / (g.cs + g.gap)), r = Math.floor(y / (g.ch + g.gap));
      if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return null;
      const cx = g.x(c) + g.cs / 2, cy = g.y(r) + g.ch / 2;
      const strict = chain && chain.length > 0;
      if (strict && Math.abs(x - cx) > g.cs * 0.42 && Math.abs(y - cy) > g.ch * 0.42) return null;
      if (strict && Math.hypot((x - cx) / g.cs, (y - cy) / g.ch) > 0.5) return null;
      return [c, r];
    }
    const valAt = p => S.grid[p[0]][p[1]].v;
    function chainSum() { return chain.reduce((s, p) => s + valAt(p), 0); }
    function drawChain() {
      root.querySelectorAll('.mg-tile.sel').forEach(e => e.classList.remove('sel'));
      if (!chain || !chain.length) { svg.innerHTML = ''; prev.classList.remove('on'); return; }
      chain.forEach(p => { const t = S.grid[p[0]][p[1]]; els[t.id] && els[t.id].classList.add('sel'); });
      const pts = chain.map(p => (g.x(p[0]) + g.cs / 2) + ',' + (g.y(p[1]) + g.ch / 2)).join(' ');
      const col = mgColor(valAt(chain[0]));
      svg.innerHTML = '<polyline points="' + pts + '" fill="none" stroke="#fff" stroke-width="' + (g.cs * 0.2) + '" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/><polyline points="' + pts + '" fill="none" stroke="' + col + '" stroke-width="' + (g.cs * 0.12) + '" stroke-linecap="round" stroke-linejoin="round"/>';
      if (chain.length >= 2) { const v = pow2ceil(chainSum()); prev.innerHTML = '= ' + mgLabel(v); prev.style.background = mgColor(v); prev.classList.add('on'); }
      else prev.classList.remove('on');
    }
    function extend(p) {
      const n = chain.length, lastP = chain[n - 1];
      if (p[0] === lastP[0] && p[1] === lastP[1]) return;
      if (n >= 2 && p[0] === chain[n - 2][0] && p[1] === chain[n - 2][1]) { chain.pop(); sfx('tap'); drawChain(); return; }
      if (Math.abs(p[0] - lastP[0]) > 1 || Math.abs(p[1] - lastP[1]) > 1) return;
      if (chain.some(q => q[0] === p[0] && q[1] === p[1])) return;
      const lv = valAt(lastP), v = valAt(p);
      if (v === lv || (n >= 2 && v === lv * 2)) { chain.push(p); vib(6); try { window.RyntaxSfx && RyntaxSfx.play('tap'); } catch (e) { } drawChain(); }
    }
    function commit() {
      const ch = chain; chain = null;
      if (!ch || ch.length < 2) { drawChain(); return; }
      last = JSON.stringify({ grid: S.grid, score: S.score, maxSeen: S.maxSeen });
      const v = pow2ceil(ch.reduce((s, p) => s + valAt(p), 0)), end = ch[ch.length - 1];
      ch.forEach(p => { S.grid[p[0]][p[1]] = null; });
      const nt = mk(v); nt.pop = true; S.grid[end[0]][end[1]] = nt;
      S.score += v;
      drawChain();
      settle();
      sfx(v >= 256 ? 'buy' : 'coin'); vib(14);
      if (v > S.maxSeen) {
        S.maxSeen = v;
        if (v >= 256) { toast('Angka baru: ' + mgLabel(v) + '! 🎉'); if (v >= 512) { S.pw.shuffle++; S.pw.undo++; } }
        if (v >= 1024) award('merge-' + v, 20, '2048 Number Match: ' + mgLabel(v));
      }
      render(); checkOver(); persist();
    }
    function checkOver() {
      if (hasMove()) return;
      if (S.pw.shuffle || S.pw.hammer) { toast('Tidak ada pasangan! Pakai Acak atau Palu.'); wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake'); return; }
      S.over = true; sfx('lose'); persist();
      award('merge-play', 10, 'Main 2048 Number Match');
      modal({ icon: '😵', title: 'Game Over', sub: 'Tidak ada angka yang bisa disambung.<br>Skor: <b>' + S.score.toLocaleString('id-ID') + '</b> · Tertinggi: <b>' + mgLabel(maxOf()) + '</b>', btns: [{ label: '<i class="fas fa-play"></i> Main Lagi', cls: 'lime', fn: fresh }] });
    }

    board.addEventListener('pointerdown', e => {
      if (S.over) return;
      const p = cellAt(e); if (!p || !S.grid[p[0]][p[1]]) return;
      e.preventDefault();
      if (hammer) {
        hammer = false; S.pw.hammer--; last = null;
        const t = S.grid[p[0]][p[1]]; S.grid[p[0]][p[1]] = null; sfx('cap'); vib(20);
        if (els[t.id]) { els[t.id].classList.add('gone'); }
        settle(); render(); checkOver(); persist(); return;
      }
      chain = [p];
      try { board.setPointerCapture(e.pointerId); } catch (er) { }
      drawChain();
    });
    board.addEventListener('pointermove', e => { if (!chain) return; const p = cellAt(e); if (p) extend(p); });
    board.addEventListener('pointerup', commit);
    board.addEventListener('pointercancel', () => { chain = null; drawChain(); });

    root.querySelector('.sp').addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const a = b.dataset.a;
      if (a === 'new') { if (S.score && !S.over) modal({ icon: '🔄', title: 'Main dari awal?', sub: 'Skor saat ini akan hilang.', btns: [{ label: 'Mulai Baru', cls: 'lime', fn: fresh }, { label: 'Batal' }] }); else fresh(); }
      else if (a === 'undo' && S.pw.undo && last) { const o = JSON.parse(last); S.grid = o.grid; S.score = o.score; S.maxSeen = o.maxSeen; S.pw.undo--; last = null; S.over = false; board.querySelectorAll('.mg-tile').forEach(x => x.remove()); els = {}; render(); persist(); sfx('tap'); }
      else if (a === 'shuffle' && S.pw.shuffle) {
        S.pw.shuffle--; last = null;
        let tries = 0;
        do { const all = shuffle(S.grid.flat().map(t => t.v)); let i = 0; for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) S.grid[c][r].v = all[i++]; } while (!hasMove() && ++tries < 30);
        if (!hasMove()) { S.grid[0][ROWS - 1].v = S.grid[1][ROWS - 1].v; }
        Object.values(els).forEach(x => { x.classList.remove('pop'); void x.offsetWidth; x.classList.add('pop'); });
        sfx('whoosh'); render(); persist();
      }
      else if (a === 'hammer' && S.pw.hammer) { hammer = !hammer; render(); if (hammer) toast('Ketuk 1 angka untuk dihancurkan'); }
    });
    const ro = observe(board, () => S && !chain && render(true));
    watchGone(root, ro);

    const old = load(MG_KEY, null);
    requestAnimationFrame(() => {
      if (old && old.grid && old.grid.length === COLS) {
        S = { grid: old.grid, score: old.score || 0, over: false, pw: old.pw || { undo: 2, shuffle: 2, hammer: 1 }, best: load(MG_KEY + '-best', 0), maxSeen: old.maxSeen || 8 };
        S.grid.forEach(col => col.forEach(t => { if (t) { t.id = uid++; delete t.from; } }));
        render(); checkOver();
      } else fresh();
    });
  }

  /* =====================================================================
     SUDOKU
     ===================================================================== */
  const SD_KEY = 'rtyn-sp-sudoku';
  const SD_LV = { easy: ['Mudah', 40], mid: ['Sedang', 32], hard: ['Sulit', 27], pro: ['Ahli', 24] };
  const ROW = i => (i / 9) | 0, COL = i => i % 9, BOX = i => ((ROW(i) / 3) | 0) * 3 + ((COL(i) / 3) | 0);
  const PEERS = Array.from({ length: 81 }, (_, i) => { const s = []; for (let j = 0; j < 81; j++) if (j !== i && (ROW(j) === ROW(i) || COL(j) === COL(i) || BOX(j) === BOX(i))) s.push(j); return s; });

  // Penyelesai bitmask; menghitung solusi sampai `limit`
  function solveCount(b, limit, out) {
    const g = b.slice(), rows = Array(9).fill(0), cols = Array(9).fill(0), boxes = Array(9).fill(0);
    for (let i = 0; i < 81; i++) if (g[i]) { const m = 1 << g[i]; if ((rows[ROW(i)] | cols[COL(i)] | boxes[BOX(i)]) & m) return 0; rows[ROW(i)] |= m; cols[COL(i)] |= m; boxes[BOX(i)] |= m; }
    let count = 0;
    const rand = !!out && out.rand;
    (function rec() {
      if (count >= limit) return;
      let best = -1, bm = 0, bc = 10;
      for (let i = 0; i < 81; i++) if (!g[i]) {
        const m = ~(rows[ROW(i)] | cols[COL(i)] | boxes[BOX(i)]) & 0x3FE;
        let c = 0, x = m; while (x) { x &= x - 1; c++; }
        if (c < bc) { bc = c; best = i; bm = m; if (c <= 1) break; }
      }
      if (best < 0) { count++; if (out && !out.sol) out.sol = g.slice(); return; }
      if (!bc) return;
      let ds = []; for (let d = 1; d <= 9; d++) if (bm & (1 << d)) ds.push(d);
      if (rand) shuffle(ds);
      const r = ROW(best), c = COL(best), bx = BOX(best);
      for (const d of ds) {
        const m = 1 << d; g[best] = d; rows[r] |= m; cols[c] |= m; boxes[bx] |= m;
        rec();
        g[best] = 0; rows[r] &= ~m; cols[c] &= ~m; boxes[bx] &= ~m;
        if (count >= limit) return;
      }
    })();
    return count;
  }
  function generate(lv) {
    let best = null;
    for (let k = 0; k < 6; k++) { const r = generate1(lv); const n = r.puz.filter(Boolean).length; if (!best || n < best.n) best = Object.assign(r, { n }); if (n <= SD_LV[lv][1]) break; }
    return best;
  }
  function generate1(lv) {
    const o = { rand: true }; solveCount(Array(81).fill(0), 1, o);
    const sol = o.sol, puz = sol.slice(), target = SD_LV[lv][1];
    let clues = 81;
    // hapus berpasangan simetris agar papan terlihat rapi
    for (const i of shuffle(Array.from({ length: 41 }, (_, k) => k))) {
      if (clues <= target) break;
      const j = 80 - i, a = puz[i], b = puz[j];
      puz[i] = 0; puz[j] = 0;
      if (solveCount(puz, 2) !== 1) { puz[i] = a; puz[j] = b; }
      else clues -= (i === j ? 1 : 2);
    }
    return { puz, sol };
  }

  function sudoku(root) {
    ensureCss();
    root.innerHTML = '<div class="arc sp sp-sd arc-view">' + header('🔲 Sudoku') +
      '<div class="sp-seg" data-s="lv">' + Object.keys(SD_LV).map(k => '<button data-v="' + k + '">' + SD_LV[k][0] + '</button>').join('') + '</div>' +
      '<div class="sp-stats"><div class="sp-stat">Kesalahan<b data-v="err">0/3</b></div><div class="sp-stat">Waktu<b data-v="time">00:00</b></div><div class="sp-stat">Terbaik<b data-v="best">--:--</b></div></div>' +
      '<div class="sd-grid" data-g></div>' +
      '<div class="sp-tools">' +
      '<button class="arc-btn" data-a="undo" type="button"><i class="fas fa-rotate-left"></i>Undo</button>' +
      '<button class="arc-btn" data-a="erase" type="button"><i class="fas fa-eraser"></i>Hapus</button>' +
      '<button class="arc-btn" data-a="note" type="button"><i class="fas fa-pencil"></i>Catatan</button>' +
      '<button class="arc-btn" data-a="hint" type="button"><i class="fas fa-lightbulb"></i>Petunjuk<span class="cnt" data-c="hint"></span></button>' +
      '</div><div class="sd-pad" data-p>' + Array.from({ length: 9 }, (_, i) => '<button type="button" data-n="' + (i + 1) + '">' + (i + 1) + '<small></small></button>').join('') + '</div></div>';
    const $ = s => root.querySelector(s);
    const grid = $('[data-g]');
    grid.innerHTML = Array.from({ length: 81 }, (_, i) => '<button type="button" class="sd-c' + (COL(i) === 2 || COL(i) === 5 ? ' c3' : COL(i) === 8 ? ' c9' : '') + (ROW(i) === 2 || ROW(i) === 5 ? ' r3' : ROW(i) === 8 ? ' r9' : '') + '" data-i="' + i + '"></button>').join('');
    const cells = Array.from(grid.children);
    let S, hist = [], timer = 0, noteMode = false;

    function persist() { if (S.done) del(SD_KEY); else save(SD_KEY, S); }
    function newGame(lv) {
      lv = lv || (S && S.lv) || 'easy';
      grid.style.opacity = '.4';
      setTimeout(() => {
        const { puz, sol } = generate(lv);
        S = { lv, puz, sol, val: puz.slice(), notes: Array.from({ length: 81 }, () => []), sel: -1, err: 0, time: 0, hints: 3, done: false };
        hist = []; noteMode = false; grid.style.opacity = '';
        persist(); render(); startClock();
        cells.forEach((c, i) => { c.style.animation = 'none'; void c.offsetWidth; c.style.animation = 'arcPop .35s ' + ((ROW(i) + COL(i)) * 0.018) + 's both'; });
      }, 30);
    }
    function startClock() {
      clearInterval(timer);
      timer = setInterval(() => { if (!root.isConnected || S.done || document.hidden || document.querySelector('.sp-modal')) return; S.time++; $('[data-v=time]').textContent = fmt(S.time); if (S.time % 10 === 0) persist(); }, 1000);
    }
    function render() {
      const sel = S.sel, sv = sel >= 0 ? S.val[sel] : 0;
      cells.forEach((c, i) => {
        const v = S.val[i], given = !!S.puz[i];
        let cls = 'sd-c' + (COL(i) === 2 || COL(i) === 5 ? ' c3' : COL(i) === 8 ? ' c9' : '') + (ROW(i) === 2 || ROW(i) === 5 ? ' r3' : ROW(i) === 8 ? ' r9' : '');
        if (given) cls += ' g';
        if (sel >= 0 && i !== sel && (ROW(i) === ROW(sel) || COL(i) === COL(sel) || BOX(i) === BOX(sel))) cls += ' peer';
        if (sv && v === sv && i !== sel) cls += ' same';
        if (i === sel) cls += ' sel';
        if (v && !given && v !== S.sol[i]) cls += ' bad';
        const keep = c.className.match(/ (ok|flash)/);
        c.className = cls + (keep ? keep[0] : '');
        const html = v ? String(v) : (S.notes[i].length ? '<div class="sd-n">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => '<span>' + (S.notes[i].includes(n) ? n : '') + '</span>').join('') + '</div>' : '');
        if (c._h !== html) { c.innerHTML = html; c._h = html; }
      });
      const cnt = Array(10).fill(0); S.val.forEach((v, i) => { if (v && v === S.sol[i]) cnt[v]++; });
      root.querySelectorAll('[data-n]').forEach(b => { const n = +b.dataset.n; b.disabled = cnt[n] >= 9 || S.done; b.querySelector('small').textContent = 9 - cnt[n]; });
      $('[data-v=err]').textContent = S.err + '/3'; $('[data-v=time]').textContent = fmt(S.time);
      const best = load(SD_KEY + '-best', {})[S.lv]; $('[data-v=best]').textContent = best ? fmt(best) : '--:--';
      $('[data-c=hint]').textContent = S.hints; $('[data-a=hint]').disabled = !S.hints || S.done;
      $('[data-a=note]').classList.toggle('on', noteMode);
      $('[data-a=undo]').disabled = !hist.length;
      root.querySelectorAll('[data-s=lv] button').forEach(b => b.classList.toggle('on', b.dataset.v === S.lv));
    }
    const snap = () => { hist.push(JSON.stringify({ val: S.val, notes: S.notes })); if (hist.length > 200) hist.shift(); };
    function input(n) {
      const i = S.sel; if (i < 0 || S.done || S.puz[i]) return;
      if (S.val[i] && S.val[i] === S.sol[i]) return;
      if (noteMode) {
        if (S.val[i]) return;
        snap(); const a = S.notes[i], k = a.indexOf(n); if (k >= 0) a.splice(k, 1); else { a.push(n); a.sort(); }
        sfx('tap'); render(); persist(); return;
      }
      if (S.val[i] === n) return;
      snap(); S.val[i] = n; S.notes[i] = [];
      if (n === S.sol[i]) {
        PEERS[i].forEach(j => { const k = S.notes[j].indexOf(n); if (k >= 0) S.notes[j].splice(k, 1); });
        sfx('move'); vib(8);
        pulse(i, 'ok'); checkUnits(i);
      } else {
        S.err++; sfx('cap'); vib([30, 30, 30]);
        if (S.err >= 3) { render(); persist(); return lose(); }
      }
      render(); persist(); checkWin();
    }
    function pulse(i, k) { const c = cells[i]; c.classList.remove(k); void c.offsetWidth; c.classList.add(k); setTimeout(() => c.classList.remove(k), 650); }
    function checkUnits(i) {
      const ok = f => { const idx = []; for (let j = 0; j < 81; j++) if (f(j)) idx.push(j); return idx.every(j => S.val[j] === S.sol[j]) ? idx : null; };
      [ok(j => ROW(j) === ROW(i)), ok(j => COL(j) === COL(i)), ok(j => BOX(j) === BOX(i))].forEach(u => { if (u) u.forEach((j, k) => setTimeout(() => pulse(j, 'flash'), k * 30)); });
    }
    function checkWin() {
      if (!S.val.every((v, i) => v === S.sol[i])) return;
      S.done = true; clearInterval(timer); persist();
      const bests = load(SD_KEY + '-best', {}), prevB = bests[S.lv], rec = !prevB || S.time < prevB;
      if (rec) { bests[S.lv] = S.time; save(SD_KEY + '-best', bests); }
      sfx('win'); vib([30, 50, 30]); award('sudoku-' + S.lv, S.lv === 'easy' ? 25 : S.lv === 'mid' ? 40 : 60, 'Menang Sudoku ' + SD_LV[S.lv][0]);
      render();
      setTimeout(() => modal({ icon: '🎉', title: 'Sudoku Selesai!', sub: 'Level ' + SD_LV[S.lv][0] + ' · Waktu <b>' + fmt(S.time) + '</b>' + (rec ? '<br>🏅 Rekor baru!' : '<br>Terbaik: ' + fmt(prevB)) + ' · Kesalahan ' + S.err, btns: [{ label: '<i class="fas fa-play"></i> Main Lagi', cls: 'lime', fn: () => newGame() }, { label: 'Tutup' }] }), 600);
    }
    function lose() {
      sfx('lose');
      modal({ icon: '💔', title: 'Kesempatan Habis', sub: 'Kamu membuat 3 kesalahan.', btns: [
        { label: '<i class="fas fa-heart"></i> Lanjutkan (kesempatan kedua)', cls: 'lime', fn: () => { S.err = 2; const i = S.sel; if (i >= 0 && S.val[i] !== S.sol[i] && !S.puz[i]) S.val[i] = 0; render(); persist(); } },
        { label: '<i class="fas fa-plus"></i> Game Baru', fn: () => newGame() }] });
    }
    function hint() {
      if (!S.hints || S.done) return;
      let i = S.sel;
      if (i < 0 || S.val[i] === S.sol[i]) { const empt = []; for (let j = 0; j < 81; j++) if (S.val[j] !== S.sol[j]) empt.push(j); if (!empt.length) return; i = empt[(Math.random() * empt.length) | 0]; }
      snap(); S.hints--; S.sel = i; S.val[i] = S.sol[i]; S.notes[i] = [];
      PEERS[i].forEach(j => { const k = S.notes[j].indexOf(S.sol[i]); if (k >= 0) S.notes[j].splice(k, 1); });
      sfx('buy'); pulse(i, 'ok'); checkUnits(i); render(); persist(); checkWin();
    }
    grid.addEventListener('click', e => { const c = e.target.closest('[data-i]'); if (!c) return; S.sel = +c.dataset.i; sfx('tap'); render(); });
    root.querySelector('.sp').addEventListener('click', e => {
      const n = e.target.closest('[data-n]'); if (n) { input(+n.dataset.n); return; }
      const lvB = e.target.closest('[data-s=lv] button');
      if (lvB) {
        const v = lvB.dataset.v; if (v === S.lv && !S.done) return;
        const filled = S.val.some((x, i) => x && !S.puz[i]);
        if (filled && !S.done) modal({ icon: '🔲', title: 'Ganti level?', sub: 'Permainan ' + SD_LV[S.lv][0] + ' saat ini akan hilang.', btns: [{ label: 'Main ' + SD_LV[v][0], cls: 'lime', fn: () => newGame(v) }, { label: 'Batal' }] });
        else newGame(v);
        return;
      }
      const b = e.target.closest('[data-a]'); if (!b) return;
      const a = b.dataset.a;
      if (a === 'new') { const filled = S.val.some((x, i) => x && !S.puz[i]); if (filled && !S.done) modal({ icon: '🔄', title: 'Game baru?', sub: 'Permainan saat ini akan hilang.', btns: [{ label: 'Mulai Baru', cls: 'lime', fn: () => newGame() }, { label: 'Batal' }] }); else newGame(); }
      else if (a === 'note') { noteMode = !noteMode; sfx('tap'); render(); }
      else if (a === 'erase') { const i = S.sel; if (i < 0 || S.puz[i] || S.done || S.val[i] === S.sol[i]) return; if (!S.val[i] && !S.notes[i].length) return; snap(); S.val[i] = 0; S.notes[i] = []; sfx('tap'); render(); persist(); }
      else if (a === 'undo') { if (!hist.length || S.done) return; const o = JSON.parse(hist.pop()); S.val = o.val; S.notes = o.notes; sfx('tap'); render(); persist(); }
      else if (a === 'hint') hint();
    });
    const onKey = e => {
      if (!root.isConnected || !S || document.querySelector('.sp-modal')) return;
      if (/^[1-9]$/.test(e.key)) { input(+e.key); e.preventDefault(); }
      else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') { root.querySelector('[data-a=erase]').click(); e.preventDefault(); }
      else if (e.key === 'n' || e.key === 'N') root.querySelector('[data-a=note]').click();
      else if (e.key.startsWith('Arrow')) {
        let i = S.sel < 0 ? 40 : S.sel;
        if (e.key === 'ArrowUp') i = i >= 9 ? i - 9 : i + 72; if (e.key === 'ArrowDown') i = i < 72 ? i + 9 : i - 72;
        if (e.key === 'ArrowLeft') i = COL(i) ? i - 1 : i + 8; if (e.key === 'ArrowRight') i = COL(i) < 8 ? i + 1 : i - 8;
        S.sel = i; render(); e.preventDefault();
      }
    };
    document.addEventListener('keydown', onKey);
    watchGone(root, () => { clearInterval(timer); document.removeEventListener('keydown', onKey); });

    const old = load(SD_KEY, null);
    if (old && old.puz && old.sol && !old.done) { S = old; S.sel = -1; render(); startClock(); }
    else newGame('easy');
  }

  return { solitaire, merge, sudoku, _test: { generate, solveCount } };
})();
} catch (e) { console.error('[fitur blok 6]', e); }

;try {
/* ---------- blok 7 ---------- */
/* =====================================================================
   RYNTAX UPGRADE — CHUNK D2b: halaman Game (Catur & Tic-Tac-Toe)
   Tata letak mengikuti halaman Game "index (7).html": label, penghitung,
   tab hub, dan kartu game bergaya neo-brutalist.
   ===================================================================== */
(function () {
'use strict';
const $ = (s, r) => (r || document).querySelector(s);
const esc = RT.esc, toast = RT.toast;

/* ---------------- Data game (hanya Catur & Tic-Tac-Toe) ---------------- */
const GAMES = [
  { id: 'mono', name: 'Monopoli GO', desc: 'Lempar dadu, beli & upgrade properti, bangkrutkan lawan! 2-4 pemain, online kode room atau 1 HP.', category: 'Multiplayer', badge: 'ONLINE', icon: 'fa-sack-dollar', bg: 'linear-gradient(135deg, #f59e0b, #16a34a)' },
  { id: 'ludo', name: 'Ludo', desc: 'Ludo klasik 2-4 pemain. Main online dengan kode room atau gantian di 1 HP.', category: 'Multiplayer', badge: 'ONLINE', icon: 'fa-dice', bg: 'linear-gradient(135deg, #ef4444, #f59e0b)' },
  { id: 'snake', name: 'Ular Tangga', desc: 'Naik tangga, hindari ular! 2-4 pemain, online kode room atau 1 HP.', category: 'Multiplayer', badge: 'ONLINE', icon: 'fa-dragon', bg: 'linear-gradient(135deg, #16a34a, #0d9488)' },
  { id: 'chess', name: 'Catur', desc: 'Duel catur real-time lawan pemain lain. Atur waktu & warna bidak.', category: 'Multiplayer', badge: 'ONLINE', icon: 'fa-chess-knight', bg: 'linear-gradient(135deg, #4f46e5, #7c3aed)' },
  { id: 'ttt', name: 'Tic-Tac-Toe', desc: 'Susun 3 tanda sejajar. Lawan komputer atau main berdua.', category: 'Multiplayer', badge: 'VS KOMPUTER', icon: 'fa-times', bg: 'linear-gradient(135deg, #db2777, #e11d48)' },
  { id: 'solitaire', name: 'Solitaire', desc: 'Solitaire Klondike klasik. Seret & ketuk kartu, susun As sampai King!', category: 'Single Player', badge: 'SINGLE PLAYER', icon: 'fa-heart', bg: 'radial-gradient(120% 120% at 70% 0%, #5b2a86, #2c1140 60%, #1e0a2d)', art: '<div class="rxs-art rxs-sol"><span class="c b">10<i>♠</i></span><span class="c r">9<i>♦</i></span><span class="c back"></span></div>' },
  { id: 'merge', name: '2048 Number Match', desc: 'Sambungkan angka sama, gabungkan jadi lebih besar. Kejar 2048 & seterusnya!', category: 'Single Player', badge: 'SINGLE PLAYER', icon: 'fa-hashtag', bg: 'linear-gradient(160deg, #7c3aed, #4c1d95 60%, #2a1050)', art: '<div class="rxs-art rxs-mg"><span style="background:#fb923c">16</span><span style="background:#38bdf8">8</span><span class="k" style="background:#65c728">512</span><span style="background:#8b5cf6">64</span></div>' },
  { id: 'sudoku', name: 'Sudoku', desc: 'Teka-teki angka 9x9 dengan 4 level, catatan pensil & petunjuk.', category: 'Single Player', badge: 'SINGLE PLAYER', icon: 'fa-table-cells', bg: 'linear-gradient(135deg, #0ea5e9, #2563eb 60%, #1e3a8a)', art: '<div class="rxs-art rxs-sd"><span>5</span><span>3</span><span></span><span>6</span><span></span><span>9</span><span></span><span>9</span><span>8</span></div>' }
];
/* [RTX] Game baru dari js/games-baru.js (registerGame) ikut tampil di halaman Game */
EXTRA_GAMES.forEach(function (g) {
  if (GAMES.some(function (x) { return x.id === g.id; })) return;
  const mp = g.mode === 'Multiplayer';
  GAMES.push({ id: g.id, name: g.name, desc: g.desc || '', category: mp ? 'Multiplayer' : 'Single Player',
    badge: g.badge || (mp ? 'MULTIPLAYER' : 'SINGLE PLAYER'), icon: g.icon || 'fa-gamepad',
    bg: g.bg || 'linear-gradient(135deg, #3978ff, #875bff)', art: g.art || '' });
});
const TABS = ['Game Home', 'Semua Game', 'Single Player', 'Multiplayer', 'Game Favorit'];
let tab = 1;
const HUB_KEY = 'rtyn-game-hub-v1';
const stat = () => { const d = RT.store.get(HUB_KEY, {}); return { last: d.last || '', plays: d.plays || {} }; };

/* ---------------- Katalog game untuk pencarian, favorit & admin ---------------- */
RT.gameCatalog = function () {
  return GAMES.map(g => ({ id: g.id, key: g.id, name: g.name, desc: g.desc, kind: 'game', category: g.category, iconHtml: '<i class="fas ' + g.icon + '"></i>', source: 'arcade' }));
};
RT.findGame = function (id) { return RT.gameCatalog().find(g => g.id === id); };
RT.playGame = function (g) {
  if (!g) return;
  try { Arcade.open(g.key || g.id); } catch (err) { toast('Game belum dapat dibuka.'); }
};
document.addEventListener('click', e => {
  const it = e.target.closest('.rt-res-item[data-kind="game"]');
  if (!it) return;
  const g = RT.findGame(it.dataset.id);
  if (g) { RT.nav.go('game'); RT.playGame(g); }
});

/* ---------------- Tampilan halaman Game ---------------- */
const visible = () => GAMES.filter(g => RT.gameCatalog().some(c => c.id === g.id));
function card(g, badge) {
  const fav = RT.fav.has('game', g.id);
  return '<div class="game-card" data-g="' + g.id + '" style="background:' + g.bg + '">' +
    '<div class="badge">' + esc(badge || g.badge) + '</div><div class="badge" style="background:' + (g.art ? '#16a34a' : '#ef4444') + ';border-color:#fff;margin-left:6px;font-weight:800">' + (g.art ? '✨ BARU' : '🔥 HOT') + '</div>' +
    '<div class="game-title">' + esc(g.name) + '</div>' +
    '<div class="game-desc">' + esc(g.desc) + '</div>' +
    '<button class="game-play-btn" type="button">MAIN <i class="fas fa-arrow-right"></i></button>' +
    (g.art || '<i class="fas ' + g.icon + ' game-illustration"></i>') +
    '<button type="button" data-f="' + g.id + '" aria-label="Favorit" style="position:absolute;top:10px;right:10px;background:#0006;color:#fde047;border:0;border-radius:50%;width:34px;height:34px;font-size:1.1rem;cursor:pointer;z-index:2">' + (fav ? '★' : '☆') + '</button></div>';
}
function body() {
  const L = visible();
  if (tab === 0) {
    const ids = L.map(g => g.id);
    const st = stat();
    const played = ids.reduce((n, id) => n + (st.plays[id] || 0), 0);
    const last = L.find(g => g.id === st.last) || null;
    const favN = RT.fav.games.filter(id => ids.includes(id)).length;
    const rec = L.filter(g => !last || g.id !== last.id);
    return '<div class="rxa-top">' +
      '<div class="rxa-st"><b>' + RT.xp.levelOf(RT.xp.data.xp).level + '</b>LEVEL</div>' +
      '<div class="rxa-st"><b data-rt-coins>' + RT.xp.data.coins + '</b>KOIN 🪙</div>' +
      '<div class="rxa-st"><b>' + played + '</b>MAIN</div>' +
      '<div class="rxa-st"><b>' + favN + '</b>FAVORIT</div></div>' +
      (last ? '<h3>Lanjutkan</h3>' + card(last) : '') +
      (rec.length ? '<h3>Rekomendasi</h3>' + rec.map(g => card(g)).join('') : '');
  }
  if (tab === 2) {
    return '<div class="rxa-row">Main sendiri, kapan saja — progres tersimpan otomatis:</div>' + L.filter(g => g.category === 'Single Player').map(g => card(g)).join('');
  }
  if (tab === 3) {
    return '<div class="rxa-row">Mode 2 pemain (1 HP atau online dengan kode room):</div>' + L.filter(g => g.category === 'Multiplayer').map(g => card(g, 'MULTIPLAYER')).join('');
  }
  let list = L;
  if (tab === 4) list = L.filter(g => RT.fav.has('game', g.id));
  return list.map(g => card(g)).join('') || '<div class="rxa-row">Belum ada game di sini. Tekan ☆ pada kartu game untuk favorit.</div>';
}
function hub() {
  const M = $('#rx-games'); if (!M) return;
  M.innerHTML = '<div class="rxa"><div class="rxa-tabs">' + TABS.map((t, i) => '<button type="button" data-t="' + i + '" class="' + (i === tab ? 'on' : '') + '">' + t + '</button>').join('') + '</div><div class="rxa-body">' + body() + '</div></div>';
  const cnt = $('#game-count'); if (cnt) cnt.textContent = visible().length + ' GAME';
  /* chip aktif selalu terlihat di tengah (innerHTML dibangun ulang tiap ganti tab, jadi scroll tadinya kembali ke awal) */
  try { const bar = M.querySelector('.rxa-tabs'), on = bar && bar.querySelector('.on'); if (on) bar.scrollLeft = on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2; } catch (e) { /* abaikan */ }
}
function launch(id) {
  const g = GAMES.find(x => x.id === id); if (!g) return;
  const st = stat(); st.last = g.id; st.plays[g.id] = (st.plays[g.id] || 0) + 1;
  RT.store.set(HUB_KEY, st);
  RT.playGame(RT.findGame(g.id));
}
function init() {
  const M = $('#rx-games'); if (!M || M.dataset.wired) return;
  M.dataset.wired = '1';
  if (!document.getElementById('rx-hub-fx')) {
    const fx = document.createElement('style'); fx.id = 'rx-hub-fx';
    fx.textContent = '@keyframes rxCardIn{from{opacity:0;transform:translateY(26px) scale(.95)}to{opacity:1;transform:none}}.rxa-body .game-card{animation:rxCardIn .6s cubic-bezier(.22,1,.36,1) backwards}.rxa-body .game-card:nth-child(2){animation-delay:.06s}.rxa-body .game-card:nth-child(3){animation-delay:.12s}.rxa-body .game-card:nth-child(4){animation-delay:.18s}.rxa-body .game-card:nth-child(5){animation-delay:.24s}.rxa-body .game-card:nth-child(6){animation-delay:.3s}.rxa-body .game-card .game-illustration{transition:transform .5s cubic-bezier(.34,1.56,.64,1)}.rxa-body .game-card:hover .game-illustration{transform:rotate(-8deg) scale(1.12)}@media (prefers-reduced-motion:reduce){.rxa-body .game-card{animation:none}}';
    document.head.appendChild(fx);
  }
  M.addEventListener('click', e => {
    const t = e.target.closest('[data-t],[data-f],[data-g]'); if (!t || !M.contains(t)) return;
    if (t.dataset.t != null) { tab = +t.dataset.t; hub(); return; }
    if (t.dataset.f) { const on = RT.fav.toggle('game', t.dataset.f); toast(on ? 'Ditambahkan ke favorit.' : 'Dihapus dari favorit.'); hub(); return; }
    launch(t.dataset.g);
  });
  const page = $('#game-page');
  if (page) new MutationObserver(() => { if (page.classList.contains('active')) hub(); }).observe(page, { attributes: true, attributeFilter: ['class'] });
  hub();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
} catch (e) { console.error('[fitur blok 7]', e); }

;try {
/* ---------- blok 8 ---------- */
/* =====================================================================
   RYNTAX UPGRADE — CHUNK E1: Ryntax AI (chat) + Ryntax Cloud (IndexedDB)
   ===================================================================== */
(function () {
'use strict';
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = RT.esc, store = RT.store, toast = RT.toast;

/* ================= RYNTAX AI ================= */
/* ---- Klien RyntaxAI: memanggil /api/snifox (kunci API hanya ada di server) ---- */
window.RyntaxAI = window.RyntaxAI || {
  endpoint: '/api/snifox',
  async ask(q, history, opts) {
    opts = opts || {};
    const msgs = (history || []).filter(m => m && m.content).slice(-12).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content) }));
    msgs.push({ role: 'user', content: String(q) });
    let r, d;
    try { r = await fetch(this.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: msgs, mode: opts.mode }), signal: AbortSignal.timeout(opts.mode === 'code' ? 58000 : 45000) }); d = await r.json(); }
    catch (e) { throw new Error('server RyntaxAI tidak terjangkau. Jalankan lewat Vercel atau "npm start".'); }
    if (!r.ok) throw new Error(d && d.error ? d.error : 'permintaan gagal (' + r.status + ')');
    return d.reply || '';
  },
  /* Markdown -> HTML aman (semua teks di-escape dulu): judul, tebal/miring/coret, daftar (bersarang),
     kutipan, tabel, garis, tautan http(s), kode inline, dan blok kode dengan tombol Salin. */
  format(t) {
    const esc1 = x => x.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    let s = String(t == null ? '' : t).replace(/\u0000/g, '').replace(/\r\n?/g, '\n');
    const keep = [];
    const hold = h => { keep.push(h); return '\u0000' + (keep.length - 1) + '\u0000'; };
    const codeBlock = (lang, code) => '<div class="sx-code"><div class="sx-code-h"><span>' + esc1(lang || 'kode') + '</span><button type="button" data-code-copy>Salin</button></div><pre><code>' + esc1(code.replace(/\n$/, '')) + '</code></pre></div>';
    s = s.replace(/```([\w+#.-]*)[^\S\n]*\n?([\s\S]*?)```/g, (m, lang, code) => hold(codeBlock(lang, code)));
    s = s.replace(/```([\w+#.-]*)[^\S\n]*\n([\s\S]*)$/, (m, lang, code) => hold(codeBlock(lang, code))); /* blok kode yang terpotong */
    s = esc1(s);
    s = s.replace(/`([^`\n]+)`/g, (m, c) => hold('<code class="sx-ic">' + c + '</code>'));
    const inline = x => x
      .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
      .replace(/\*\*([^*\n]+?)\*\*/g, '<b>$1</b>')
      .replace(/__([^_\n]+?)__/g, '<b>$1</b>')
      .replace(/(^|[\s(])\*([^*\s][^*\n]*?)\*(?=$|[\s).,!?:;])/g, '$1<i>$2</i>')
      .replace(/(^|[\s(])_([^_\s][^_\n]*?)_(?=$|[\s).,!?:;])/g, '$1<i>$2</i>')
      .replace(/~~([^~\n]+?)~~/g, '<s>$1</s>');
    const isCode = l => { const m = l.trim().match(/^\u0000(\d+)\u0000$/); return m && keep[+m[1]].indexOf('<div class="sx-code"') === 0; };
    const isHr = l => /^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(l);
    const isQuote = l => /^\s*&gt;/.test(l);
    const isUl = l => /^\s*[-*•+]\s+\S/.test(l);
    const isOl = l => /^\s*\d{1,3}[.)]\s+\S/.test(l);
    const isHead = l => /^\s{0,3}#{1,6}\s+\S/.test(l);
    const isTbl = (l, n) => n != null && /^\s*\|.*\|\s*$/.test(l) && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(n) && n.indexOf('|') >= 0;
    const cells = l => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
    const depth = l => l.match(/^[ \t]*/)[0].replace(/\t/g, '    ').length;
    const listHtml = items => {
      let h = '', st = [];
      items.forEach(it => {
        while (st.length && it.d < st[st.length - 1].d) h += '</li></' + st.pop().tag + '>';
        if (!st.length || it.d > st[st.length - 1].d) { h += '<' + it.tag + (it.tag === 'ol' && it.n > 1 && !st.length ? ' start="' + it.n + '"' : '') + '>'; st.push({ d: it.d, tag: it.tag }); }
        else h += '</li>';
        h += '<li>' + inline(it.t).replace(/\n/g, '<br>');
      });
      while (st.length) h += '</li></' + st.pop().tag + '>';
      return h;
    };
    const lines = s.split('\n'), out = [];
    let i = 0;
    const blockStart = (l, n) => isHead(l) || isHr(l) || isQuote(l) || isUl(l) || isOl(l) || isCode(l) || isTbl(l, n);
    while (i < lines.length) {
      const l = lines[i];
      if (!l.trim()) { i++; continue; }
      if (isCode(l)) { out.push(keep[+l.trim().match(/\d+/)[0]]); i++; continue; }
      let m;
      if ((m = l.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/))) { out.push('<div class="rx-h l' + Math.min(m[1].length, 4) + '">' + inline(m[2]) + '</div>'); i++; continue; }
      if (isHr(l)) { out.push('<hr>'); i++; continue; }
      if (isQuote(l)) { const q = []; while (i < lines.length && isQuote(lines[i])) { q.push(lines[i].replace(/^\s*&gt;\s?/, '')); i++; } out.push('<blockquote>' + inline(q.join('\n')).replace(/\n/g, '<br>') + '</blockquote>'); continue; }
      if (isTbl(l, lines[i + 1])) {
        const head = cells(l); i += 2; const rows = [];
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) { rows.push(cells(lines[i])); i++; }
        out.push('<div class="rx-tbl"><table><thead><tr>' + head.map(c => '<th>' + inline(c) + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr>' + head.map((_, k) => '<td>' + inline(r[k] || '') + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>');
        continue;
      }
      if (isUl(l) || isOl(l)) {
        const items = [];
        const kindOk = x => !items.length || depth(x) > items[0].d || isOl(x) === (items[0].tag === 'ol');
        while (i < lines.length) {
          const x = lines[i];
          if ((isUl(x) || isOl(x)) && !kindOk(x)) break;
          if (isUl(x) || isOl(x)) {
            const ord = isOl(x), mm = x.match(/^\s*(?:[-*•+]|(\d{1,3})[.)])\s+(.*)$/);
            items.push({ d: depth(x), tag: ord ? 'ol' : 'ul', n: ord ? +mm[1] : 0, t: mm[2] }); i++;
          } else if (!x.trim()) {
            let j = i; while (j < lines.length && !lines[j].trim()) j++;
            if (j < lines.length && (isUl(lines[j]) || isOl(lines[j])) && kindOk(lines[j])) i = j; else break;
          } else if (/^\s{2,}\S/.test(x) && items.length && !blockStart(x, lines[i + 1])) { items[items.length - 1].t += '\n' + x.trim(); i++; }
          else break;
        }
        out.push(listHtml(items));
        continue;
      }
      const p = [];
      while (i < lines.length && lines[i].trim() && (!p.length || !blockStart(lines[i], lines[i + 1]))) { p.push(lines[i]); i++; }
      out.push('<p>' + inline(p.join('\n')).replace(/\n/g, '<br>') + '</p>');
    }
    return out.join('').replace(/\u0000(\d+)\u0000/g, (m, n) => keep[+n]);
  }
};
window.SnifoxAI = window.RyntaxAI; /* alias lama agar kode lain yang masih memanggil nama lama tidak rusak */
window.GeminiAI = window.RyntaxAI;
const AI_KEY = 'rtyn-ai-convos-v1';
RT.ai = {
  convos: store.get(AI_KEY, []),
  save() { store.set(AI_KEY, this.convos.map(c => ({ ...c, msgs: c.msgs.map(m => { if (!m.img) return m; const { img, ...r } = m; r.hadImg = true; return r; }) }))); }, /* gambar hanya di memori: base64 terlalu besar untuk localStorage */
  activeId: null,
  current() { return this.convos.find(c => c.id === this.activeId) || null; },
  newConvo(mode) { const kosong = this.convos.find(x => !x.msgs.length); if (kosong) { this.activeId = kosong.id; return kosong; } const c = { id: 'c' + Date.now().toString(36), title: 'Percakapan Baru', mode: mode || 'text', msgs: [], at: Date.now() }; this.convos.unshift(c); this.activeId = c.id; this.save(); return c; },
  remove(id) { this.convos = this.convos.filter(c => c.id !== id); if (this.activeId === id) this.activeId = this.convos[0] ? this.convos[0].id : null; this.save(); }
};
const LOCAL_TEMPLATES = [
  [/siapa kamu|kamu apa|introduce|perkenalkan/i, 'Saya RyntaxAI, asisten di dalam RyntaxTools. Saya terhubung dengan pusat tool lokal: downloader, developer tools, image tools, PDF, utilitas, dan game. Untuk jawaban generatif penuh, sambungkan endpoint AI pada server (ENDPOINTS.ai) — kunci API tidak pernah disimpan di sisi browser.'],
  [/tool|fitur|apa saja|daftar/i, 'Kategori tools yang tersedia: Downloader, AI Tools, PDF & Dokumen, Image & Desain, Developer, Text, dan Utility. Buka halaman Tools Center untuk kartu lengkap; pencarian global di beranda mencari tools dan game sekaligus.'],
  [/kode|code|javascript|python|html|bug/i, 'Saya bisa membantu kerangka kode dasar, tetapi mode lokal belum menjalankan model besar. Contoh struktur aman: 1) jelaskan tujuan, 2) tuliskan sketsa fungsi, 3) uji di konsol. Gunakan tool Developer (JSON formatter, base64, UUID, hash) untuk operasi langsung. Sambungkan ENDPOINTS.ai untuk asistensi kode penuh.'],
  [/caption|media sosial|instagram|tiktok/i, 'Gunakan tool AI Caption Generator di Tools Center: pilih platform, gaya, dan topik; hasil 3 caption + hashtag secara lokal.'],
  [/ringkas|summary|rangkum/i, 'Buka AI Ringkasan Teks (Tools Center > AI): tempel teks panjang, pilih jumlah kalimat, ringkasan ekstraktif dibuat langsung di browser.']
];
function localReply(q) {
  for (const [re, ans] of LOCAL_TEMPLATES) if (re.test(q)) return ans;
  return 'Mode templat lokal aktif (ENDPOINTS.ai kosong). Saya belum bisa menjawab bebas seperti model besar, tetapi saya bisa mengarahkan Anda:\n• Tools Center untuk ratusan utilitas nyata.\n• Game untuk Catur dan Tic-Tac-Toe.\n• Tools AI Ringkasan / Caption / Cerita / Prompt yang bekerja tanpa server.\nUntuk jawaban AI generatif, hubungkan endpoint OpenAI-compatible di ENDPOINTS.ai (kunci wajib di environment server, bukan di frontend).';
}

RT.page_ai = function (sec) {
  const SX = window.RyntaxAI;
  const SPARK = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11 3.2c.6 4.6 2.6 7.6 6.3 8.8-3.7 1.2-5.7 4.2-6.3 8.8-.6-4.6-2.6-7.6-6.3-8.8C8.4 10.8 10.4 7.8 11 3.2z"/><path opacity=".7" d="M19.2 2.6l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/></svg>';
  if (!document.getElementById('rxai-css')) {
    const st = document.createElement('style'); st.id = 'rxai-css';
    st.textContent = `
.rxai{--a-line:rgba(255,255,255,.08);--a-line2:rgba(255,255,255,.17);--a-tx:#f4f4f5;--a-mu:#9b9ba4;--a-fa:#6b6b75;position:relative;max-width:1120px;margin:0 auto;padding:14px;border-radius:26px;overflow:hidden;isolation:isolate;color:var(--a-tx);background:radial-gradient(120% 70% at 50% -12%,#1b1b20 0%,#0d0d0f 52%,#070708 100%);border:1px solid var(--a-line);box-shadow:0 30px 80px rgba(0,0,0,.55)}
.rxai *{box-sizing:border-box}
.rxai button,.rxai textarea{font-family:inherit}
.rxai::before,.rxai::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:0}
.rxai::before{background-image:radial-gradient(1px 1px at 12% 16%,rgba(255,255,255,.95),transparent 60%),radial-gradient(1px 1px at 34% 62%,rgba(255,255,255,.75),transparent 60%),radial-gradient(1.3px 1.3px at 58% 22%,rgba(255,255,255,.9),transparent 60%),radial-gradient(1px 1px at 81% 46%,rgba(255,255,255,.65),transparent 60%),radial-gradient(1px 1px at 93% 11%,rgba(255,255,255,.85),transparent 60%),radial-gradient(1px 1px at 21% 90%,rgba(255,255,255,.6),transparent 60%),radial-gradient(1.3px 1.3px at 71% 86%,rgba(255,255,255,.8),transparent 60%);opacity:.5;animation:rxTw 7s ease-in-out infinite alternate}
.rxai::after{background-image:radial-gradient(1px 1px at 20px 30px,rgba(255,255,255,.6),transparent 60%),radial-gradient(1px 1px at 90px 140px,rgba(255,255,255,.45),transparent 60%),radial-gradient(1px 1px at 170px 60px,rgba(255,255,255,.55),transparent 60%),radial-gradient(1px 1px at 230px 200px,rgba(255,255,255,.4),transparent 60%),radial-gradient(1px 1px at 130px 230px,rgba(255,255,255,.5),transparent 60%);background-size:260px 260px;opacity:.3;animation:rxTw 11s ease-in-out -4s infinite alternate}
.rxai>*{position:relative;z-index:1}
@keyframes rxTw{from{opacity:.22}to{opacity:.62}}
@keyframes rxIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes rxFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes rxPulse{0%{box-shadow:0 0 0 0 rgba(255,255,255,.5)}70%{box-shadow:0 0 0 8px rgba(255,255,255,0)}100%{box-shadow:0 0 0 0 rgba(255,255,255,0)}}
@keyframes rxBlink{0%,100%{opacity:1}50%{opacity:.25}}
@keyframes rxDot{0%,60%,100%{transform:translateY(0);opacity:.3}30%{transform:translateY(-5px);opacity:1}}
.rxai-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:2px 2px 14px}
.rxai-brand{display:flex;align-items:center;gap:12px;min-width:0}
.rxai-logo{width:46px;height:46px;border-radius:15px;display:grid;place-items:center;flex:none;color:#fff;background:linear-gradient(145deg,#2a2a31,#111114);border:1px solid var(--a-line2);box-shadow:0 10px 26px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.14)}
.rxai-logo svg{width:23px;height:23px}
.rxai-brand h2{margin:0;font-size:1.28rem;font-weight:800;letter-spacing:-.02em;line-height:1.1;color:#fff;display:block}
.rxai-brand p{margin:4px 0 0;font-size:.68rem;letter-spacing:.16em;text-transform:uppercase;color:var(--a-mu)}
.rxai-status{flex:none;display:inline-flex;align-items:center;gap:8px;padding:7px 14px;border-radius:999px;background:rgba(255,255,255,.05);border:1px solid var(--a-line2);font-size:.78rem;font-weight:600;color:#ececef;white-space:nowrap;backdrop-filter:blur(8px)}
.rxai-status i{width:8px;height:8px;border-radius:50%;background:#fff;animation:rxPulse 2s infinite}
.rxai-status[data-s=off] i{background:#6b6b75;animation:none}
.rxai-status[data-s=cfg] i{background:#c4c4ca;opacity:.6;animation:none}
.rxai-status[data-s=check] i{background:#8d8d96;animation:rxBlink 1s infinite}
.rxai-status[data-s=busy] i{animation:rxBlink .7s infinite}
.rxai-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px}
.rxai-seg{display:inline-flex;gap:4px;padding:4px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid var(--a-line)}
.rxai-seg button{border:0;background:transparent;color:var(--a-mu);padding:0 16px;min-height:38px;border-radius:10px;font-size:.84rem;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:8px;transition:background .25s,color .25s,box-shadow .25s}
.rxai-seg button:hover{color:#fff}
.rxai-seg button.active{background:#fff;color:#0a0a0b;box-shadow:0 4px 16px rgba(255,255,255,.14)}
.rxai-acts{display:flex;gap:8px}
.rxai-btn{min-height:40px;padding:0 14px;border-radius:12px;border:1px solid var(--a-line2);background:rgba(255,255,255,.05);color:var(--a-tx);font-size:.82rem;font-weight:600;display:inline-flex;align-items:center;gap:8px;cursor:pointer;transition:background .2s,transform .2s}
.rxai-btn:hover{background:rgba(255,255,255,.11)}
.rxai-btn:active{transform:scale(.97)}
.rxai-btn.pri{background:#fff;color:#0a0a0b;border-color:#fff}
.rxai-btn.pri:hover{background:#e6e6ea}
.rxai-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
.rxai-hist-h{font-size:.68rem;letter-spacing:.16em;text-transform:uppercase;color:var(--a-fa);margin:0 2px 8px;font-weight:700}
.rxai #ai-list{display:flex;gap:10px;overflow-x:auto;padding-bottom:4px;scrollbar-width:none;scroll-snap-type:x proximity}
.rxai #ai-list::-webkit-scrollbar{display:none}
.rxai-hc{flex:0 0 76%;max-width:270px;scroll-snap-align:start;display:flex;align-items:center;gap:10px;padding:10px 8px 10px 12px;border-radius:16px;background:rgba(255,255,255,.04);border:1px solid var(--a-line);cursor:pointer;min-width:0;transition:background .25s,border-color .25s,transform .25s}
.rxai-hc:hover{background:rgba(255,255,255,.07);border-color:var(--a-line2);transform:translateY(-1px)}
.rxai-hc.on{background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.36);box-shadow:0 10px 26px rgba(0,0,0,.4)}
.rxai-hc-ic{width:34px;height:34px;border-radius:11px;display:grid;place-items:center;background:rgba(255,255,255,.07);color:#fff;font-size:.82rem;flex:none}
.rxai-hc-t{min-width:0;flex:1}
.rxai-hc-t b{display:block;font-size:.84rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#f4f4f5}
.rxai-hc-t small{display:block;font-size:.7rem;color:var(--a-mu);margin-top:2px}
.rxai-hc-x{border:0;background:transparent;color:var(--a-fa);width:32px;height:32px;border-radius:10px;cursor:pointer;flex:none}
.rxai-hc-x:hover{background:rgba(255,255,255,.09);color:#fff}
.rxai-hist-empty{width:100%;font-size:.78rem;color:var(--a-mu);padding:13px 14px;border:1px dashed var(--a-line2);border-radius:14px}
.rxai-chat{position:relative;display:flex;flex-direction:column;min-height:0;height:clamp(360px,calc(100vh - 400px),760px);height:clamp(360px,calc(100dvh - 400px),760px);border-radius:22px;overflow:hidden;background:linear-gradient(180deg,rgba(20,20,24,.82),rgba(11,11,13,.92));border:1px solid var(--a-line);box-shadow:inset 0 1px 0 rgba(255,255,255,.05)}
.rxai #ai-msgs{flex:1;min-height:0;overflow-y:auto;padding:16px 14px 6px;display:flex;flex-direction:column;gap:14px;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.18) transparent}
.rx-row{display:flex;gap:10px;align-items:flex-end;max-width:100%}
.rx-row.a{align-items:flex-start}
.rx-row.u{justify-content:flex-end}
.rx-row.in{animation:rxIn .38s cubic-bezier(.2,.8,.2,1) both}
.rx-av{width:30px;height:30px;border-radius:10px;flex:none;display:grid;place-items:center;color:#fff;background:linear-gradient(145deg,#2c2c33,#141417);border:1px solid var(--a-line2)}
.rx-av svg{width:15px;height:15px}
.rx-col{display:flex;flex-direction:column;min-width:0;max-width:min(90%,740px)}
.rx-row.u .rx-col{align-items:flex-end;max-width:min(84%,620px)}
.rx-bub{padding:11px 15px;font-size:.92rem;line-height:1.62;overflow-wrap:anywhere;min-width:0}
.rx-bub.u{background:linear-gradient(160deg,#fff,#dedee2);color:#0b0b0d;border-radius:20px 20px 6px 20px;white-space:pre-wrap;box-shadow:0 8px 22px rgba(0,0,0,.35)}
.rx-bub.a{background:rgba(255,255,255,.055);border:1px solid var(--a-line);color:#ececef;border-radius:20px 20px 20px 6px}
.rx-meta{font-size:.68rem;color:var(--a-fa);margin:4px 6px 0}
.rx-act{display:flex;gap:6px;align-items:center;margin:6px 0 0 2px;flex-wrap:wrap}
.rx-act button,.rxai .sx-code-h button{background:transparent;border:1px solid var(--a-line2);color:var(--a-mu);border-radius:9px;padding:4px 10px;font-size:.72rem;cursor:pointer;display:inline-flex;gap:6px;align-items:center;min-height:28px;transition:background .2s,color .2s}
.rx-act button:hover,.rxai .sx-code-h button:hover{background:rgba(255,255,255,.1);color:#fff}
.rx-typing{display:inline-flex;gap:5px;align-items:center;padding:15px 17px}
.rx-typing span{width:7px;height:7px;border-radius:50%;background:#fff;opacity:.3;animation:rxDot 1.2s infinite ease-in-out}
.rx-typing span:nth-child(2){animation-delay:.15s}
.rx-typing span:nth-child(3){animation-delay:.3s}
.rx-md{white-space:normal}
.rx-md>*:first-child{margin-top:0!important}
.rx-md p{margin:0 0 .65em}
.rx-md>*:last-child{margin-bottom:0!important}
.rx-md .rx-h{font-weight:700;color:#fff;margin:.9em 0 .4em;line-height:1.3}
.rx-md .rx-h.l1{font-size:1.18rem}.rx-md .rx-h.l2{font-size:1.08rem}.rx-md .rx-h.l3{font-size:1rem}.rx-md .rx-h.l4{font-size:.94rem}
.rx-md ul,.rx-md ol{margin:.2em 0 .7em;padding-left:1.35em}
.rx-md ul{list-style:disc}.rx-md ol{list-style:decimal}
.rx-md li{margin:.22em 0}
.rx-md li::marker{color:var(--a-mu)}
.rx-md blockquote{margin:.6em 0;padding:.5em .9em;border-left:3px solid rgba(255,255,255,.4);background:rgba(255,255,255,.04);border-radius:0 10px 10px 0;color:#cfcfd4}
.rx-md hr{border:0;border-top:1px solid var(--a-line2);margin:.9em 0}
.rx-md a{color:#fff;text-decoration:underline;text-underline-offset:3px;text-decoration-color:rgba(255,255,255,.4)}
.rx-md b{color:#fff;font-weight:700}
.rx-tbl{overflow-x:auto;margin:.6em 0;border:1px solid var(--a-line);border-radius:12px}
.rx-tbl table{border-collapse:collapse;width:100%;font-size:.84rem}
.rx-tbl th,.rx-tbl td{padding:8px 12px;text-align:left;border-bottom:1px solid var(--a-line);white-space:nowrap}
.rx-tbl th{background:rgba(255,255,255,.06);font-weight:700;color:#fff}
.rx-tbl tr:last-child td{border-bottom:0}
.rxai .sx-code{border:1px solid var(--a-line2);border-radius:14px;overflow:hidden;margin:.7em 0;background:#050506;text-align:left;white-space:normal}
.rxai .sx-code-h{display:flex;justify-content:space-between;align-items:center;padding:6px 8px 6px 12px;font-size:.68rem;letter-spacing:.1em;text-transform:uppercase;color:var(--a-mu);background:rgba(255,255,255,.04);border-bottom:1px solid var(--a-line)}
.rxai .sx-code pre{margin:0;padding:12px 14px;overflow:auto;font:.8rem/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#e8e8ec;white-space:pre;max-height:440px;tab-size:2}
.rxai .sx-code code{font:inherit;background:none;padding:0;color:inherit}
.rxai .sx-ic{background:rgba(255,255,255,.1);padding:1px 6px;border-radius:6px;font:.86em ui-monospace,Menlo,Consolas,monospace;color:#fff}
.rxai-empty-box{margin:auto;width:100%;max-width:560px;text-align:center;padding:8px 2px;animation:rxIn .5s both}
.rxai-orb{width:70px;height:70px;margin:0 auto 14px;border-radius:23px;display:grid;place-items:center;color:#fff;background:radial-gradient(circle at 30% 20%,#35353c,#0f0f12 70%);border:1px solid var(--a-line2);box-shadow:0 0 44px rgba(255,255,255,.12),inset 0 1px 0 rgba(255,255,255,.18);animation:rxFloat 4.5s ease-in-out infinite}
.rxai-orb svg{width:32px;height:32px}
.rxai-empty-box h3{margin:0 0 6px;font-size:1.3rem;font-weight:800;letter-spacing:-.02em;color:#fff}
.rxai-empty-box p{margin:0 auto 18px;max-width:390px;font-size:.88rem;color:var(--a-mu);line-height:1.55}
.rxai-sugg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;text-align:left}
.rxai-sg{display:flex;flex-direction:column;gap:4px;padding:12px 13px;border-radius:16px;background:rgba(255,255,255,.04);border:1px solid var(--a-line);color:var(--a-tx);cursor:pointer;min-width:0;text-align:left;transition:background .25s,border-color .25s,transform .25s}
.rxai-sg:hover{background:rgba(255,255,255,.085);border-color:var(--a-line2);transform:translateY(-2px)}
.rxai-sg:last-child:nth-child(odd){grid-column:1/-1}
.rxai-sg i{font-size:.9rem;color:#fff;margin-bottom:2px}
.rxai-sg b{font-size:.84rem;font-weight:600}
.rxai-sg small{font-size:.72rem;color:var(--a-mu);line-height:1.35}
.rxai-dock{position:relative;z-index:2;padding:6px 12px 12px;background:linear-gradient(180deg,transparent,rgba(9,9,11,.88) 40%)}
.rxai-chips{display:flex;gap:8px;overflow-x:auto;padding:0 2px 8px;scrollbar-width:none}
.rxai-chips::-webkit-scrollbar{display:none}
.rxai-chip{flex:0 0 auto;border:1px solid var(--a-line2);background:rgba(255,255,255,.04);color:#dcdce0;border-radius:999px;padding:0 14px;min-height:34px;font-size:.76rem;font-weight:600;cursor:pointer;white-space:nowrap;transition:background .2s,color .2s}
.rxai-chip:hover{background:#fff;color:#0a0a0b}
.rxai-empty .rxai-chips{display:none}
.rxai-input{display:flex;align-items:flex-end;gap:8px;padding:7px 7px 7px 17px;border-radius:26px;background:rgba(22,22,26,.94);border:1px solid var(--a-line2);box-shadow:0 18px 40px rgba(0,0,0,.55);backdrop-filter:blur(14px);transition:border-color .25s,box-shadow .25s}
.rxai-input:focus-within{border-color:rgba(255,255,255,.45);box-shadow:0 18px 44px rgba(0,0,0,.6),0 0 0 4px rgba(255,255,255,.06)}
.rxai-input textarea{flex:1;min-width:0;height:40px;max-height:140px;resize:none;border:0;outline:0;background:transparent;color:#f4f4f5;font-size:1rem;line-height:1.45;padding:9px 0;box-shadow:none}
.rxai-input textarea::placeholder{color:var(--a-fa)}
.rxai-send{width:42px;height:42px;border-radius:50%;border:0;background:#fff;color:#0a0a0b;display:grid;place-items:center;cursor:pointer;flex:none;font-size:.95rem;transition:transform .2s,opacity .25s}
.rxai-send:hover{transform:scale(1.07)}
.rxai-send:disabled{opacity:.45;cursor:progress;transform:none}
.rxai-hint{text-align:center;font-size:.66rem;color:var(--a-fa);margin-top:7px}
@media(min-width:900px){
  .rxai{padding:18px}
  .rxai-grid{grid-template-columns:280px minmax(0,1fr)}
  .rxai #ai-list{flex-direction:column;overflow-x:hidden;overflow-y:auto;max-height:min(72vh,720px);padding-right:2px;scroll-snap-type:none}
  .rxai-hc{flex:0 0 auto;width:100%;max-width:none}
  .rxai-chat{height:min(72vh,720px)}
}
@media(max-width:480px){
  .rxai{padding:10px;border-radius:20px}
  .rxai-head{flex-wrap:nowrap;gap:8px;padding-bottom:10px}
  .rxai-brand{flex:1 1 auto;gap:10px}
  .rxai-logo{width:42px;height:42px;border-radius:14px}
  .rxai-brand p{font-size:.58rem;letter-spacing:.1em;white-space:nowrap}
  .rxai-status{padding:6px 11px;font-size:.72rem}
  .rxai-hist-h,.rxai-hint{display:none}
  .rxai-chat{height:clamp(380px,calc(100vh - 340px),760px);height:clamp(380px,calc(100dvh - 340px),760px)}
  .rxai-orb{width:56px;height:56px;border-radius:19px;margin-bottom:10px}
  .rxai-orb svg{width:26px;height:26px}
  .rxai-empty-box h3{font-size:1.15rem}
  .rxai-empty-box p{font-size:.82rem;margin-bottom:12px}
  .rxai-sg{padding:10px 12px}
  .rxai-sg small{display:none}
  .rxai-dock{padding:4px 10px 10px}
  .rxai-btn .lbl{display:none}
  .rxai-btn{padding:0 13px}
  .rxai-seg button{padding:0 14px}
  .rxai-brand h2{font-size:1.15rem}
  .rxai-bar{flex-wrap:nowrap}
  .rxai-col{max-width:92%}
}
@media(max-width:360px){.rxai-sugg{grid-template-columns:minmax(0,1fr)}.rxai-brand p{letter-spacing:.1em}}
@media(max-height:520px) and (orientation:landscape){.rxai-chat{height:max(300px,calc(100vh - 120px))}.rxai-brand p{display:none}}
@media(prefers-reduced-motion:reduce){.rxai::before,.rxai::after,.rxai-orb,.rxai-status i,.rx-typing span,.rx-row.in,.rxai-empty-box{animation:none!important}}`;
    document.head.appendChild(st);
  }
  const MODES = {
    chat: { label: 'Chat', icon: 'fa-comments', ph: 'Tulis pesan untuk RyntaxAI…', sub: 'Tanya apa saja — dari ide konten sampai penjelasan yang rumit.', tpl: [['Ringkas teks', 'Bantu saya merangkum teks berikut secara padat:\n', 'fa-align-left', 'Rangkum teks panjang jadi poin inti'], ['Jelaskan sederhana', 'Jelaskan konsep ini dengan bahasa sederhana: ', 'fa-lightbulb', 'Konsep rumit dengan bahasa mudah'], ['Caption', 'Buatkan caption media menarik untuk konten berikut: ', 'fa-hashtag', 'Caption menarik untuk media sosial'], ['Ide konten', 'Beri 5 ide konten tentang: ', 'fa-wand-magic-sparkles', 'Ide segar untuk kontenmu'], ['Prompt generator', 'Bantu saya menyusun prompt yang jelas untuk: ', 'fa-pen-nib', 'Susun prompt yang tajam dan jelas']] },
    code: { label: 'Coding', icon: 'fa-code', ph: 'Minta kode atau tempel kode…', sub: 'Minta kode, perbaiki bug, atau jelaskan kode baris demi baris.', tpl: [['Buat kode', 'Buatkan kode lengkap untuk: ', 'fa-code', 'Kode lengkap siap jalan'], ['Perbaiki bug', 'Temukan dan perbaiki bug pada kode ini:\n', 'fa-bug', 'Temukan akar masalah dan solusinya'], ['Jelaskan kode', 'Jelaskan kode ini baris demi baris:\n', 'fa-book-open', 'Pahami kode langkah demi langkah'], ['Optimalkan', 'Optimalkan kode ini dan jelaskan perubahannya:\n', 'fa-bolt', 'Lebih cepat dan lebih rapi'], ['Buat web 1 file', 'Buatkan satu file HTML lengkap (CSS dan JS di dalamnya), responsif untuk HP, untuk: ', 'fa-globe', 'Satu file HTML responsif untuk HP']] },
  };
  let mode = (RT.ai.current() && MODES[RT.ai.current().mode]) ? RT.ai.current().mode : 'chat';

  sec.innerHTML =
    '<div class="rxai">' +
      '<div class="rxai-head">' +
        '<div class="rxai-brand"><div class="rxai-logo">' + SPARK + '</div><div><h2>RyntaxAI</h2><p>Premium AI Workspace</p></div></div>' +
        '<div class="rxai-status" id="ai-status" data-s="check" role="status" aria-live="polite"><i></i><span>Memeriksa…</span></div>' +
      '</div>' +
      '<div class="rxai-bar">' +
        '<div class="rxai-seg" id="ai-modes" role="tablist">' + Object.keys(MODES).map(k => '<button type="button" role="tab" data-mode="' + k + '"><i class="fas ' + MODES[k].icon + '"></i> ' + MODES[k].label + '</button>').join('') + '</div>' +
        '<div class="rxai-acts"><button type="button" class="rxai-btn pri" id="ai-new" aria-label="Percakapan Baru"><i class="fas fa-plus"></i><span class="lbl">Percakapan Baru</span></button><button type="button" class="rxai-btn" id="ai-clear" aria-label="Bersihkan semua"><i class="fas fa-eraser"></i><span class="lbl">Bersihkan</span></button></div>' +
      '</div>' +
      '<div class="rxai-grid ai-wrap">' +
        '<aside class="rxai-hist"><div class="rxai-hist-h">Riwayat</div><div id="ai-list"></div></aside>' +
        '<section class="rxai-chat" id="ai-chat">' +
          '<div id="ai-msgs"></div>' +
          '<div class="rxai-dock"><div class="rxai-chips" id="ai-tpl"></div>' +
            '<div class="rxai-input"><textarea id="ai-in" rows="1" aria-label="Pesan"></textarea><button type="button" class="rxai-send" id="ai-send" aria-label="Kirim"><i class="fas fa-arrow-up"></i></button></div>' +
            '<div class="rxai-hint">RyntaxAI dapat keliru — periksa kembali info penting. Riwayat tersimpan di perangkat ini.</div></div>' +
        '</section>' +
      '</div>' +
    '</div>';

  const listEl = $('#ai-list', sec), msgsEl = $('#ai-msgs', sec), inEl = $('#ai-in', sec), chatEl = $('#ai-chat', sec), stEl = $('#ai-status', sec);
  const ICON = { chat: 'fa-comments', text: 'fa-comments', code: 'fa-code' };

  /* ---- status AI ---- */
  let baseStatus = 'check';
  function setStatus(s) { stEl.dataset.s = s; $('span', stEl).textContent = ({ on: 'AI Online', off: 'AI Offline', cfg: 'Belum dikonfigurasi', busy: 'Menjawab…', check: 'Memeriksa…' })[s] || ''; }
  function setBase(s) { baseStatus = s; if (!sec._aiBusy) setStatus(s); }
  async function checkHealth() {
    try {
      const r = await fetch('/api/health', { cache: 'no-store', signal: AbortSignal.timeout(7000) });
      const d = await r.json();
      setBase(r.ok && d && d.services && d.services.snifox && d.services.snifox.configured ? 'on' : (r.ok ? 'cfg' : 'off'));
    } catch (e) { setBase('off'); }
  }

  function fit() { inEl.style.height = 'auto'; inEl.style.height = Math.min(inEl.scrollHeight, 140) + 'px'; }
  function toBottom(smooth) { msgsEl.style.scrollBehavior = smooth ? 'smooth' : 'auto'; msgsEl.scrollTop = msgsEl.scrollHeight; }
  function flash(btn, txt) { const o = btn.innerHTML; btn.innerHTML = '<i class="fas fa-check"></i> ' + txt; clearTimeout(btn._t); btn._t = setTimeout(() => { btn.innerHTML = o; }, 1400); }

  function applyMode() {
    $$('#ai-modes [data-mode]', sec).forEach(b => { const on = b.dataset.mode === mode; b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });
    inEl.placeholder = MODES[mode].ph;
    $('#ai-tpl', sec).innerHTML = MODES[mode].tpl.map(([t, p]) => '<button type="button" class="rxai-chip" data-tpl="' + esc(p) + '">' + t + '</button>').join('');
    $$('#ai-tpl [data-tpl]', sec).forEach(b => b.onclick = () => { inEl.value = b.dataset.tpl; fit(); inEl.focus(); });
  }
  $$('#ai-modes [data-mode]', sec).forEach(b => b.onclick = () => { mode = b.dataset.mode; applyMode(); const c = RT.ai.current(); if (!c || !c.msgs.length) render(); });

  const lastAt = c => (c.msgs.length && c.msgs[c.msgs.length - 1].at) || c.at;
  const ago = t => { const s = Math.max(0, (Date.now() - (t || Date.now())) / 1000); if (s < 60) return 'baru saja'; if (s < 3600) return Math.floor(s / 60) + ' mnt lalu'; if (s < 86400) return Math.floor(s / 3600) + ' j lalu'; return Math.floor(s / 86400) + ' hr lalu'; };
  function renderList() {
    const riwayat = RT.ai.convos.filter(c => c.msgs.length).sort((a, b) => lastAt(b) - lastAt(a));
    listEl.innerHTML = riwayat.length ? riwayat.map(c => '<div class="rxai-hc' + (c.id === RT.ai.activeId ? ' on' : '') + '" data-c="' + c.id + '" role="button" tabindex="0"><span class="rxai-hc-ic"><i class="fas ' + (ICON[c.mode] || ICON.chat) + '"></i></span><div class="rxai-hc-t"><b>' + esc(c.title) + '</b><small>' + c.msgs.length + ' pesan · ' + ago(lastAt(c)) + '</small></div><button type="button" class="rxai-hc-x" data-del="' + c.id + '" aria-label="Hapus percakapan"><i class="fas fa-trash"></i></button></div>').join('') : '<div class="rxai-hist-empty">Belum ada riwayat.</div>';
    const open = row => { RT.ai.activeId = row.dataset.c; const cc = RT.ai.current(); if (cc && MODES[cc.mode]) { mode = cc.mode; applyMode(); } render(); };
    $$('[data-c]', listEl).forEach(row => { row.onclick = e => { if (e.target.closest('[data-del]')) return; open(row); }; row.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('[data-del]')) { e.preventDefault(); open(row); } }; });
    $$('[data-del]', listEl).forEach(b => b.onclick = e => { e.stopPropagation(); RT.ai.remove(b.dataset.del); render(); });
  }
  function msgHtml(m, i, isLast, anim) {
    const t = m.at ? new Date(m.at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '';
    const cls = anim ? ' in' : '';
    if (m.role === 'user') return '<div class="rx-row u' + cls + '" data-i="' + i + '"><div class="rx-col"><div class="rx-bub u">' + esc(m.content) + '</div><div class="rx-meta">' + t + '</div></div></div>';
    return '<div class="rx-row a' + cls + '" data-i="' + i + '"><div class="rx-av">' + SPARK + '</div><div class="rx-col"><div class="rx-bub a rx-md">' + SX.format(m.content) + '</div>' +
      '<div class="rx-act"><button type="button" data-copy><i class="fas fa-copy"></i> Salin</button>' + (isLast ? '<button type="button" data-regen><i class="fas fa-rotate"></i> Ulangi</button>' : '') + '<span class="rx-meta" style="margin:0 0 0 4px">' + t + '</span></div></div></div>';
  }
  function emptyHtml(noConvo) {
    const m = MODES[mode];
    return '<div class="rxai-empty-box"><div class="rxai-orb">' + SPARK + '</div><h3>' + (noConvo ? 'Mulai percakapan baru' : 'Halo, saya RyntaxAI') + '</h3><p>' + (noConvo ? 'Buat percakapan baru untuk mulai bertanya dan melihat riwayat di sini.' : m.sub) + '</p>' +
      (noConvo ? '<button type="button" class="rxai-btn pri" data-newc style="margin:0 auto"><i class="fas fa-plus"></i> Percakapan Baru</button>'
        : '<div class="rxai-sugg">' + m.tpl.map(([t, p, ic, d]) => '<button type="button" class="rxai-sg" data-tpl="' + esc(p) + '"><i class="fas ' + ic + '"></i><b>' + t + '</b><small>' + d + '</small></button>').join('') + '</div>') + '</div>';
  }
  let renderedId = null, renderedCount = 0;
  function render() {
    renderList();
    const c = RT.ai.current();
    chatEl.classList.toggle('rxai-empty', !c || !c.msgs.length);
    if (!c || !c.msgs.length) { msgsEl.innerHTML = emptyHtml(!c); renderedId = c ? c.id : null; renderedCount = 0; msgsEl.style.scrollBehavior = 'auto'; msgsEl.scrollTop = 0; return; }
    const lastA = c.msgs.map(m => m.role).lastIndexOf('assistant');
    const from = (renderedId === c.id && c.msgs.length > renderedCount) ? renderedCount : c.msgs.length;
    msgsEl.innerHTML = c.msgs.map((m, i) => msgHtml(m, i, i === lastA && i === c.msgs.length - 1, i >= from)).join('');
    toBottom(from < c.msgs.length);
    renderedId = c.id; renderedCount = c.msgs.length;
  }
  msgsEl.addEventListener('click', e => {
    const tp = e.target.closest('[data-tpl]');
    if (tp) { inEl.value = tp.dataset.tpl; fit(); inEl.focus(); return; }
    if (e.target.closest('[data-newc]')) { RT.ai.newConvo(mode); render(); return; }
    const cc = e.target.closest('[data-code-copy]');
    if (cc) { const code = cc.closest('.sx-code').querySelector('code'); Util.copy(code.textContent); flash(cc, 'Disalin'); return; }
    const cp = e.target.closest('[data-copy]');
    if (cp) {
      const row = cp.closest('[data-i]'), c = RT.ai.current(), m = (c && row) ? c.msgs[+row.dataset.i] : null;
      let txt = m ? m.content : '';
      if (!txt && row) { const clone = row.cloneNode(true); clone.querySelectorAll('.rx-act,.sx-code-h').forEach(x => x.remove()); txt = clone.innerText.trim(); }
      Util.copy(txt); flash(cp, 'Disalin'); return;
    }
    if (e.target.closest('[data-regen]')) regen();
  });

  function showTyping() {
    $('#ai-typing', msgsEl)?.remove();
    msgsEl.insertAdjacentHTML('beforeend', '<div class="rx-row a in" id="ai-typing" role="status" aria-live="polite" aria-label="RyntaxAI sedang mengetik"><div class="rx-av">' + SPARK + '</div><div class="rx-bub a rx-typing"><span></span><span></span><span></span></div></div>');
    const sb = $('#ai-send', sec); if (sb) { sb.disabled = true; sb.classList.add('ai-busy'); }
    setStatus('busy'); toBottom(true);
  }
  function hideTyping() {
    $('#ai-typing', msgsEl)?.remove();
    const sb = $('#ai-send', sec); if (sb) { sb.disabled = false; sb.classList.remove('ai-busy'); }
  }
  /* Satu putaran tanya-jawab. userMsg sudah ada di c.msgs sebagai pesan terakhir. */
  async function answer(c, userMsg, m) {
    sec._aiBusy = true; showTyping();
    let out;
    try {
      const reply = await SX.ask(userMsg.content, c.msgs.slice(0, -1), { mode: m });
      out = { role: 'assistant', content: reply, at: Date.now() };
      baseStatus = 'on';
    } catch (e) {
      out = { role: 'assistant', content: 'Maaf, RyntaxAI belum bisa menjawab: ' + e.message + '\nCoba tombol Ulangi beberapa saat lagi.', at: Date.now() };
      if (/tidak terjangkau|timeout/i.test(e.message)) baseStatus = 'off'; else if (/dikonfigurasi/i.test(e.message)) baseStatus = 'cfg';
    }
    sec._aiBusy = false; hideTyping(); setStatus(baseStatus);
    c.msgs.push(out); RT.ai.save(); render();
  }
  async function send() {
    if (sec._aiBusy) return;
    const q = inEl.value.trim();
    if (!q) return;
    let c = RT.ai.current(); if (!c) c = RT.ai.newConvo();
    c.mode = mode;
    const um = { role: 'user', content: q, at: Date.now(), mode };
    c.msgs.push(um);
    if (c.msgs.length === 1) c.title = q.slice(0, 34) + (q.length > 34 ? '…' : '');
    inEl.value = ''; fit(); RT.ai.save(); render();
    await answer(c, um, mode);
  }
  async function regen() {
    if (sec._aiBusy) return;
    const c = RT.ai.current(); if (!c || !c.msgs.length) return;
    while (c.msgs.length && c.msgs[c.msgs.length - 1].role === 'assistant') c.msgs.pop();
    const um = c.msgs[c.msgs.length - 1]; if (!um || um.role !== 'user') { RT.ai.save(); render(); return; }
    RT.ai.save(); render();
    await answer(c, um, MODES[um.mode] ? um.mode : mode);
  }
  $('#ai-send', sec).onclick = send;
  inEl.addEventListener('input', fit);
  inEl.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
  $('#ai-new', sec).onclick = () => { RT.ai.newConvo(mode); render(); inEl.focus(); };
  $('#ai-clear', sec).onclick = () => { RT.ai.convos = []; RT.ai.activeId = null; RT.ai.save(); render(); toast('Semua percakapan dihapus dari perangkat ini.'); };
  // buang percakapan kosong sisa kunjungan sebelumnya
  RT.ai.convos = RT.ai.convos.filter(c => c.msgs.length || c.id === RT.ai.activeId); RT.ai.save();
  if (!RT.ai.current()) RT.ai.newConvo(mode);
  applyMode(); render(); checkHealth();
};

/* ================= RYNTAX CLOUD (IndexedDB lokal) ================= */
const MAX_FILE = 8 * 1024 * 1024, QUOTA = 50 * 1024 * 1024;
function openDB() {
  return new Promise((res, rej) => {
    const rq = indexedDB.open('rtyn-cloud-v1', 1);
    rq.onupgradeneeded = e => { const db = e.target.result; if (!db.objectStoreNames.contains('files')) db.createObjectStore('files', { keyPath: 'id' }); if (!db.objectStoreNames.contains('folders')) db.createObjectStore('folders', { keyPath: 'id' }); };
    rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
  });
}
const dbAll = async name => { const db = await openDB(); return new Promise((res, rej) => { const q = db.transaction(name).objectStore(name).getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => rej(q.error); }); };
const dbPut = async (name, obj) => { const db = await openDB(); return new Promise((res, rej) => { const q = db.transaction(name, 'readwrite').objectStore(name).put(obj); q.onsuccess = () => res(); q.onerror = () => rej(q.error); }); };
const dbDel = async (name, id) => { const db = await openDB(); return new Promise((res, rej) => { const q = db.transaction(name, 'readwrite').objectStore(name).delete(id); q.onsuccess = () => res(); q.onerror = () => rej(q.error); }); };

const CL_BUCKET = 'cloud', CL_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const clId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const clErr = e => String((e && (e.message || e.error_description || e.error)) || e || 'error').slice(0, 140);

RT.page_cloud = function (sec) {
  const me = RT.auth.me(); const owner = me ? me.username : 'guest';
  const sb = window.RYNTAX_SUPABASE, uid = (me && CL_UUID.test(me.id || '')) ? me.id : '';
  sec.innerHTML =
    '<div class="rt-page-head" style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:14px"><div><h2 style="display:flex;gap:10px;align-items:center"><i class="fas fa-cloud-arrow-up" style="color:#bfc2c6"></i> Ryntax Cloud</h2><p style="color:var(--rt-muted);font-size:.82rem;margin-top:4px">Penyimpanan privat per pengguna. Masuk ke akun agar file tersimpan di server.</p></div>' +
    '<div class="flex gap-2 flex-wrap"><button class="rt-btn primary" id="cl-up"><i class="fas fa-upload"></i> Unggah File</button><button class="rt-btn" id="cl-folder"><i class="fas fa-folder-plus"></i> Folder Baru</button><button class="rt-btn" id="cl-mig" hidden><i class="fas fa-cloud-arrow-up"></i> Pindahkan file lokal</button><input type="file" id="cl-file" multiple hidden></div></div>' +
    '<div class="rt-card" id="cl-note" style="font-size:.82rem;margin-bottom:14px;padding:12px 14px;border-left:3px solid #a9adb1"><i class="fas fa-spinner fa-spin"></i> Memeriksa penyimpanan…</div>' +
    '<div class="rt-stat" style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;font-size:.78rem;color:var(--rt-muted);margin-bottom:6px"><span>Pemakaian ' + esc(owner) + '</span><span id="cl-quota-txt">0 MB / 50 MB</span></div><div class="rt-xp-wrap"><i id="cl-bar" style="width:0%"></i></div></div>' +
    '<input class="rt-input" id="cl-q" placeholder="Cari nama file atau folder…" style="margin-bottom:12px">' +
    '<div id="cl-path" class="rt-chip-row" style="margin-bottom:12px"></div><div id="cl-body"><div class="rt-card" style="color:var(--rt-muted);text-align:center;padding:30px">Memuat…</div></div>';

  const note = (kind, html) => { const el = $('#cl-note', sec); if (!el) return; el.style.display = html ? '' : 'none'; el.style.borderLeft = '3px solid ' + (kind === 'ok' ? '#888c92' : '#a9adb1'); el.innerHTML = html; };

  /* ---------- Penyimpanan lokal (IndexedDB) ---------- */
  const local = {
    name: 'local',
    async folders() { return (await dbAll('folders')).filter(f => f.owner === owner); },
    async files() { return (await dbAll('files')).filter(f => f.owner === owner); },
    async addFile(file, folderId) { const buf = await file.arrayBuffer(); await dbPut('files', { id: clId('f'), owner, name: file.name, type: file.type, size: file.size, data: buf, folderId, at: Date.now() }); },
    async blob(f) { return new Blob([f.data], { type: f.type || 'application/octet-stream' }); },
    async renFile(f, name) { await dbPut('files', Object.assign({}, f, { name })); },
    async delFile(f) { await dbDel('files', f.id); },
    async addFolder(name, parentId) { await dbPut('folders', { id: clId('fd'), owner, name, parentId, at: Date.now() }); },
    async renFolder(f, name) { await dbPut('folders', Object.assign({}, f, { name })); },
    async delFolder(f) { await dbDel('folders', f.id); }
  };

  /* ---------- Penyimpanan server (Supabase Storage + tabel) ---------- */
  const cloud = {
    name: 'cloud',
    async folders() {
      const { data, error } = await sb.from('cloud_folders').select('*').eq('owner', uid); if (error) throw error;
      return (data || []).map(r => ({ id: r.id, name: r.name, parentId: r.parent_id || 'root', at: Number(r.at) }));
    },
    async files() {
      const { data, error } = await sb.from('cloud_files').select('*').eq('owner', uid); if (error) throw error;
      return (data || []).map(r => ({ id: r.id, name: r.name, type: r.type || '', size: Number(r.size), folderId: r.folder_id || 'root', path: r.path, at: Number(r.at) }));
    },
    async addFile(file, folderId, keepId) {
      const id = keepId || clId('f'), path = uid + '/' + id;
      const up = await sb.storage.from(CL_BUCKET).upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false });
      if (up.error) throw up.error;
      const ins = await sb.from('cloud_files').insert({ id, owner: uid, name: file.name, type: file.type || '', size: file.size, folder_id: folderId === 'root' ? null : folderId, path, at: Date.now() });
      if (ins.error) { await sb.storage.from(CL_BUCKET).remove([path]); throw ins.error; }
    },
    async blob(f) { const { data, error } = await sb.storage.from(CL_BUCKET).download(f.path); if (error) throw error; return data; },
    async renFile(f, name) { const { error } = await sb.from('cloud_files').update({ name }).eq('id', f.id).eq('owner', uid); if (error) throw error; },
    async delFile(f) {
      const r = await sb.storage.from(CL_BUCKET).remove([f.path]); if (r.error) throw r.error;
      const { error } = await sb.from('cloud_files').delete().eq('id', f.id).eq('owner', uid); if (error) throw error;
    },
    async addFolder(name, parentId, keepId) { const { error } = await sb.from('cloud_folders').insert({ id: keepId || clId('fd'), owner: uid, name, parent_id: parentId === 'root' ? null : parentId, at: Date.now() }); if (error) throw error; },
    async renFolder(f, name) { const { error } = await sb.from('cloud_folders').update({ name }).eq('id', f.id).eq('owner', uid); if (error) throw error; },
    async delFolder(f) { const { error } = await sb.from('cloud_folders').delete().eq('id', f.id).eq('owner', uid); if (error) throw error; }
  };

  let store = local, folderId = 'root', folders = [], files = [], busy = false;

  async function pick() {
    const LIM = ' Batas 8 MB per file, total 50 MB.';
    if (!sb) { note('warn', '<i class="fas fa-triangle-exclamation" style="color:#c0c3c7"></i> <b>Mode lokal:</b> layanan akun belum termuat, file disimpan di perangkat ini saja.' + LIM); return local; }
    if (!uid) { note('warn', '<i class="fas fa-triangle-exclamation" style="color:#c0c3c7"></i> <b>Mode lokal:</b> masuk ke akun agar file tersimpan di server dan bisa dibuka dari perangkat lain. Sekarang file hanya di perangkat ini.' + LIM); return local; }
    try {
      const s = await sb.auth.getSession(); if (!s.data || !s.data.session) throw new Error('sesi belum aktif, coba muat ulang');
      const r = await sb.from('cloud_folders').select('id').eq('owner', uid).limit(1); if (r.error) throw r.error;
      note('ok', '');
      return cloud;
    } catch (e) {
      note('warn', '<i class="fas fa-triangle-exclamation" style="color:#c0c3c7"></i> <b>Mode lokal:</b> server Cloud belum siap (' + esc(clErr(e)) + '). File sementara hanya di perangkat ini.' + LIM);
      return local;
    }
  }

  const refresh = async () => {
    try { const r = await Promise.all([store.folders(), store.files()]); folders = r[0]; files = r[1]; }
    catch (e) { toast('Gagal memuat Cloud: ' + clErr(e)); }
    render();
  };
  const fmt = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  const allowed = f => /^(image\/|text\/|audio\/|application\/pdf|video\/mp4|application\/zip|application\/json|application\/x-zip-compressed)/.test(f.type) || /\.(png|jpe?g|webp|gif|svg|pdf|txt|md|json|mp3|wav|mp4|zip)$/i.test(f.name);
  const guard = async fn => { if (busy) { toast('Tunggu proses sebelumnya selesai.'); return; } busy = true; try { await fn(); } catch (e) { toast('Gagal: ' + clErr(e)); } busy = false; };

  function render() {
    const q = ($('#cl-q', sec).value || '').toLowerCase();
    const fs = folders.filter(f => (f.parentId || 'root') === folderId && (!q || f.name.toLowerCase().includes(q)));
    const fl = files.filter(f => (f.folderId || 'root') === folderId && (!q || f.name.toLowerCase().includes(q)));
    $('#cl-path', sec).innerHTML = '<button class="rt-chip' + (folderId === 'root' ? ' active' : '') + '" data-f="root">Beranda</button>' + (folderId !== 'root' ? '<button class="rt-chip" data-up="1">↑ Naik</button><span class="rt-chip active" style="pointer-events:none"><i class="fas fa-folder-open"></i> ' + esc((folders.find(x => x.id === folderId) || {}).name || 'Folder') + '</span>' : '');
    $('#cl-body', sec).innerHTML = '<div class="rt-grid cols-2 cl-grid">' +
      fs.map(f => '<div class="rt-tile" data-folder="' + f.id + '"><div class="rt-tile-icon"><i class="fas fa-folder" style="color:#c0c3c7"></i></div><div><h4>' + esc(f.name) + '</h4><small>' + new Date(f.at).toLocaleDateString('id-ID') + '</small></div><div class="rt-tile-foot"><button class="rt-chip" data-ren-f="' + f.id + '">Ganti nama</button><button class="rt-chip" data-del-f="' + f.id + '">Hapus</button></div></div>').join('') +
      fl.map(f => '<div class="rt-tile"><div class="rt-tile-icon"><i class="fas ' + (/^image/.test(f.type) ? 'fa-file-image' : /audio/.test(f.type) ? 'fa-file-audio' : /pdf/.test(f.type) ? 'fa-file-pdf' : /video/.test(f.type) ? 'fa-file-video' : 'fa-file-lines') + '"></i></div><div style="min-width:0"><h4 style="word-break:break-all">' + esc(f.name) + '</h4><small>' + fmt(f.size) + ' · ' + new Date(f.at).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' }) + '</small></div><div class="rt-tile-foot"><button class="rt-chip" data-prev="' + f.id + '">Pratinjau</button><button class="rt-chip" data-dl="' + f.id + '">Unduh</button><button class="rt-chip" data-ren="' + f.id + '">Nama</button><button class="rt-chip" data-del="' + f.id + '">Hapus</button></div></div>').join('') +
      (!fs.length && !fl.length ? '<div class="rt-card" style="grid-column:1/-1;color:var(--rt-muted);text-align:center;padding:30px">Folder kosong. Unggah file atau buat folder baru.</div>' : '') + '</div>';
    const used = files.reduce((a, f) => a + f.size, 0);
    $('#cl-quota-txt', sec).textContent = (used / 1048576).toFixed(1) + ' MB / 50 MB';
    $('#cl-bar', sec).style.width = Math.min(100, used / QUOTA * 100) + '%';
    $$('#cl-path [data-f]', sec).forEach(b => b.onclick = () => { folderId = b.dataset.f; render(); });
    $$('#cl-path [data-up]', sec).forEach(b => b.onclick = () => { const f = folders.find(x => x.id === folderId); folderId = (f && f.parentId) || 'root'; render(); });
    $$('[data-folder]', sec).forEach(t => t.onclick = e => { if (e.target.closest('button')) return; folderId = t.dataset.folder; render(); });
    $$('[data-prev]', sec).forEach(b => b.onclick = () => guard(() => preview(files.find(f => f.id === b.dataset.prev))));
    $$('[data-dl]', sec).forEach(b => b.onclick = () => guard(() => download(files.find(f => f.id === b.dataset.dl))));
    $$('[data-del]', sec).forEach(b => b.onclick = () => guard(async () => {
      const f = files.find(x => x.id === b.dataset.del); if (!f) return; if (!await RT.askYes({ title: 'Hapus file?', message: f.name, danger: true, icon: 'fa-trash', okText: 'Hapus' })) return;
      await store.delFile(f); toast('File dihapus.'); await refresh();
    }));
    $$('[data-ren]', sec).forEach(b => b.onclick = () => guard(async () => {
      const f = files.find(x => x.id === b.dataset.ren); if (!f) return;
      const n = (await RT.askText({ title: 'Ganti nama file', value: f.name, placeholder: 'Nama file', icon: 'fa-file-pen' }) || '').trim(); if (n) { await store.renFile(f, n); await refresh(); }
    }));
    $$('[data-del-f]', sec).forEach(b => b.onclick = () => guard(async () => {
      const root = folders.find(x => x.id === b.dataset.delF); if (!root) return;
      const ids = [root.id]; for (let i = 0; i < ids.length; i++) folders.forEach(x => { if (x.parentId === ids[i] && ids.indexOf(x.id) < 0) ids.push(x.id); });
      const inside = files.filter(x => ids.indexOf(x.folderId) >= 0);
      if (!await RT.askYes({ title: 'Hapus folder?', message: '"' + root.name + '"' + (inside.length ? ' beserta ' + inside.length + ' file di dalamnya' : ''), danger: true, icon: 'fa-trash', okText: 'Hapus' })) return;
      for (const f of inside) await store.delFile(f);
      for (const id of ids.slice().reverse()) { const fo = folders.find(x => x.id === id); if (fo) await store.delFolder(fo); }
      if (ids.indexOf(folderId) >= 0) folderId = root.parentId || 'root';
      toast('Folder dihapus.'); await refresh();
    }));
    $$('[data-ren-f]', sec).forEach(b => b.onclick = () => guard(async () => {
      const f = folders.find(x => x.id === b.dataset.renF); if (!f) return;
      const n = (await RT.askText({ title: 'Ganti nama folder', value: f.name, placeholder: 'Nama folder', icon: 'fa-folder-open' }) || '').trim(); if (n) { await store.renFolder(f, n); await refresh(); }
    }));
  }

  async function preview(f) {
    if (!f) return;
    const typed = new Blob([await store.blob(f)], { type: f.type || 'application/octet-stream' });
    if (/^image/.test(f.type)) { const url = URL.createObjectURL(typed); RT.modal('<h3>' + esc(f.name) + '</h3><img src="' + url + '" style="max-width:100%;border-radius:12px"><p style="margin-top:10px"><button class="rt-btn primary" onclick="RT.closeModal()">Tutup</button></p>'); return; }
    if (/^text|json/.test(f.type)) { const txt = await typed.text(); RT.modal('<h3>' + esc(f.name) + '</h3><pre style="max-height:60vh;overflow:auto;white-space:pre-wrap;font-size:.82rem">' + esc(txt.slice(0, 8000)) + '</pre><button class="rt-btn primary" onclick="RT.closeModal()">Tutup</button>'); return; }
    if (/pdf/.test(f.type)) { const url = URL.createObjectURL(new Blob([typed], { type: 'application/pdf' })); RT.modal('<h3>' + esc(f.name) + '</h3><iframe src="' + url + '" style="width:100%;height:60vh;border:0;border-radius:10px"></iframe><button class="rt-btn primary" onclick="RT.closeModal()">Tutup</button>'); return; }
    toast('Pratinjau belum tersedia untuk tipe ini; gunakan Unduh.');
  }
  async function download(f) {
    if (!f) return;
    const typed = new Blob([await store.blob(f)], { type: f.type || 'application/octet-stream' });
    const url = URL.createObjectURL(typed); const a = document.createElement('a'); a.href = url; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  $('#cl-up', sec).onclick = () => $('#cl-file', sec).click();
  $('#cl-file', sec).addEventListener('change', e => {
    const picked = Array.from(e.target.files || []); e.target.value = '';
    guard(async () => {
      let ok = 0, used = files.reduce((a, f) => a + f.size, 0); const btn = $('#cl-up', sec); btn.disabled = true;
      for (let i = 0; i < picked.length; i++) {
        const f = picked[i];
        if (!allowed(f)) { toast('Tipe tidak diizinkan: ' + f.name); continue; }
        if (f.size > MAX_FILE) { toast('Maksimal 8 MB per file: ' + f.name); continue; }
        if (used + f.size > QUOTA) { toast('Kuota 50 MB penuh. Hapus file lama dulu.'); break; }
        if (picked.length > 1) toast('Mengunggah ' + (i + 1) + '/' + picked.length + '…');
        try { await store.addFile(f, folderId); used += f.size; ok++; }
        catch (err) { toast('Gagal menyimpan ' + f.name + ': ' + clErr(err)); break; }
      }
      btn.disabled = false; if (ok) toast(ok + ' file diunggah.'); await refresh();
    });
  });
  $('#cl-folder', sec).onclick = () => guard(async () => {
    const name = (await RT.askText({ title: 'Folder Baru', message: 'Beri nama folder baru.', placeholder: 'Nama folder', icon: 'fa-folder-plus', okText: 'Buat' }) || '').trim(); if (!name) return;
    await store.addFolder(name, folderId); await refresh();
  });
  $('#cl-q', sec).addEventListener('input', render);

  /* Pindahkan file/folder lokal (IndexedDB) milik akun ini ke server */
  async function migCheck() {
    const b = $('#cl-mig', sec); if (!b) return;
    if (store !== cloud) { b.hidden = true; return; }
    let lf = [], lfo = []; try { lf = await local.files(); lfo = await local.folders(); } catch (e) { }
    if (!lf.length && !lfo.length) { b.hidden = true; return; }
    b.hidden = false; b.innerHTML = '<i class="fas fa-cloud-arrow-up"></i> Pindahkan ' + lf.length + ' file lokal';
    b.onclick = () => guard(async () => {
      if (!await RT.askYes({ title: 'Pindahkan file lokal?', message: lf.length + ' file lokal akan dipindahkan ke server. Salinan lokal dihapus setelah berhasil.', icon: 'fa-cloud-arrow-up', okText: 'Pindahkan' })) return;
      const have = new Set(folders.map(x => x.id)); let ok = 0, fail = 0, used = files.reduce((a, f) => a + f.size, 0);
      for (const fo of lfo.slice().sort((a, c) => a.at - c.at)) { if (have.has(fo.id)) continue; try { await cloud.addFolder(fo.name, fo.parentId || 'root', fo.id); have.add(fo.id); await local.delFolder(fo); } catch (e) { fail++; } }
      for (const f of lf) {
        if (used + f.size > QUOTA) { fail++; continue; }
        try { await cloud.addFile(new File([f.data], f.name, { type: f.type }), have.has(f.folderId) ? f.folderId : 'root'); await local.delFile(f); used += f.size; ok++; }
        catch (e) { fail++; }
      }
      toast(ok + ' file dipindahkan' + (fail ? ', ' + fail + ' gagal (kuota/jaringan).' : '.')); await refresh(); migCheck();
    });
  }

  const initP = (async () => { store = await pick(); await refresh(); migCheck(); })();
  /* API untuk dialog "Simpan ke…" (js/rx-save.js): simpan hasil unduhan langsung ke folder Ryntax Cloud */
  RT.cloudApi = {
    ready: () => initP,
    mode: () => store.name,
    folders: () => folders.map(f => ({ id: f.id, name: f.name, parentId: f.parentId || 'root' })),
    async put(file, fid) {
      await initP;
      if (file.size > MAX_FILE) throw new Error('Maksimal 8 MB per file untuk Cloud');
      if (!allowed(file)) throw new Error('Tipe file ini tidak diizinkan di Cloud');
      const used = files.reduce((t, f) => t + f.size, 0);
      if (used + file.size > QUOTA) throw new Error('Kuota Cloud 50 MB penuh');
      await store.addFile(file, fid || 'root'); await refresh();
    }
  };
};
})();
} catch (e) { console.error('[fitur blok 8]', e); }

;try {
/* ---------- blok 9 ---------- */
/* =====================================================================
   RYNTAX UPGRADE — CHUNK E2: Community lokal + Admin Control Center demo
   ===================================================================== */
(function () {
'use strict';
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = RT.esc, store = RT.store, toast = RT.toast;

/* ================= COMMUNITY ================= */
const BAD_WORDS = ['kontol', 'memek', 'anjing', 'babi', 'pela*', 'bangsat', 'jancuk'];
RT.community = {
  posts: store.get('rtyn-posts-v1', []),
  chat: store.get('rtyn-chat-v1', []),
  friends: store.get('rtyn-friends-v1', []),
  pending: store.get('rtyn-friend-req-v1', []),
  blocked: store.get('rtyn-blocked-v1', []),
  reports: store.get('rtyn-reports-v1', []),
  lastChat: 0,
  save(key) { const map = { posts: 'rtyn-posts-v1', chat: 'rtyn-chat-v1', friends: 'rtyn-friends-v1', pending: 'rtyn-friend-req-v1', blocked: 'rtyn-blocked-v1', reports: 'rtyn-reports-v1' }; store.set(map[key], this[key]); }
};
if (!RT.community.chat.length) RT.community.chat.push({ user: 'RyntaxBot', text: 'Selamat datang di Global Chat RyntaxTools. Mode lokal: pesan tersimpan di browser ini; sambungkan ENDPOINTS.chat untuk obrolan realtime antar pengguna.', at: Date.now() });

/* ===== Global Chat realtime (Firebase Realtime Database via REST + EventSource) ===== */
Object.assign(RT.community, {
  _map: {}, _started: false, onRemote: null,
  remoteList() { return Object.keys(this._map).sort().map(k => this._map[k]).filter(m => m && typeof m.text === 'string'); },
  stream() {
    const base = String(ENDPOINTS.chat || '').replace(/\/+$/, '');
    if (!base || this._started || !window.EventSource) return;
    this._started = true;
    const self = this; let wait = 3000;
    const notify = () => { if (self.onRemote) self.onRemote(); };
    const open = () => {
      const es = new EventSource(base + '/globalchat.json?orderBy=%22%24key%22&limitToLast=60');
      es.onopen = () => { wait = 3000; };
      es.addEventListener('put', e => {
        try {
          const d = JSON.parse(e.data); if (!d) return;
          if (d.path === '/') self._map = (d.data && typeof d.data === 'object') ? d.data : {};
          else { const k = d.path.split('/')[1]; if (d.data === null) delete self._map[k]; else self._map[k] = d.data; }
          notify();
        } catch (x) { }
      });
      es.addEventListener('patch', e => {
        try {
          const d = JSON.parse(e.data); if (!d || !d.data) return;
          if (d.path === '/') Object.assign(self._map, d.data);
          else { const k = d.path.split('/')[1]; self._map[k] = Object.assign(self._map[k] || {}, d.data); }
          notify();
        } catch (x) { }
      });
      es.onerror = () => { es.close(); setTimeout(open, wait); wait = Math.min(wait * 2, 30000); };
    };
    open();
  },
  send(user, text) {
    const base = String(ENDPOINTS.chat || '').replace(/\/+$/, '');
    return fetch(base + '/globalchat.json', { method: 'POST', body: JSON.stringify({ user: user, text: text, at: { '.sv': 'timestamp' } }) })
      .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); });
  }
});

RT.page_community = function (sec) {
  const me = RT.auth.me(); const meName = me ? '@' + me.username : '@guest';
  sec.innerHTML =
    '<div class="rt-page-head" style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:14px"><div><h2 style="display:flex;gap:10px;align-items:center"><i class="fas fa-comments" style="color:#bfc2c6"></i> Community Center</h2><p style="color:var(--rt-muted);font-size:.82rem;margin-top:4px">Diskusi, teman, dan reputasi komunitas. Moderasi dasar: filter kata kasar & batas kirim.</p></div>' +
    '<button class="rt-btn primary" id="cm-profile-open"><i class="fas fa-user"></i> ' + (me ? esc(me.displayName) : 'Masuk untuk identitas') + '</button></div>' +
    '<div class="rt-card" style="font-size:.82rem;padding:12px 14px;margin-bottom:14px;border-left:3px solid ' + (ENDPOINTS.chat ? '#888c92' : '#a9adb1') + '">' +
    (ENDPOINTS.chat ? '<i class="fas fa-plug-circle-check" style="color:#a9acb1"></i> Channel realtime terdeteksi.' : '<i class="fas fa-triangle-exclamation" style="color:#c0c3c7"></i> <b>Mode lokal:</b> ENDPOINTS.chat kosong — pesan dan postingan tidak terlihat pengguna lain. Laporkan pelanggaran; pengguna yang diblokir disembunyikan di perangkat ini.') + '</div>' +
    '<div class="rt-chip-row" style="margin-bottom:14px"><button class="rt-chip active" data-tab="chat">Global Chat</button><button class="rt-chip" data-tab="friends">Teman</button></div><div id="cm-body"></div>';
  const body = $('#cm-body', sec); let tab = 'chat';
  const blockedSet = new Set(RT.community.blocked);
  function render() {
    $$('[data-tab]', sec).forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    if (tab === 'chat') renderChat();
    if (tab === 'posts') renderPosts();
    if (tab === 'friends') renderFriends();
    if (tab === 'board') renderBoard();
  }
  const rowHtml = m => '<div class="rt-msg" style="max-width:78%;' + (m.user === meName ? 'margin-left:auto;background:linear-gradient(135deg,#7f8388,#73777d);color:#fff' : 'background:var(--rt-surface2,rgba(255,255,255,.06))') + ';padding:9px 13px;border-radius:14px"><small style="display:block;opacity:.8;font-size:.68rem">' + esc(m.user) + ' · ' + new Date(m.at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + '</small><span style="font-size:.86rem;white-space:pre-wrap">' + esc(m.text) + '</span></div>';
  function renderChat(onlyMsgs) {
    const rows = (ENDPOINTS.chat ? RT.community.remoteList() : RT.community.chat).filter(m => !blockedSet.has(m.user)).slice(-60);
    if (onlyMsgs) { const bx = $('#cm-msgs', body); if (bx) { const atEnd = bx.scrollHeight - bx.scrollTop - bx.clientHeight < 80; bx.innerHTML = rows.map(rowHtml).join(''); if (atEnd) bx.scrollTop = bx.scrollHeight; return; } }
    body.innerHTML = '<div class="rt-card" style="padding:0;overflow:hidden"><div id="cm-msgs" style="height:340px;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:10px">' +
      rows.map(rowHtml).join('') + '</div>' +
      '<div style="display:flex;gap:10px;padding:12px;border-top:1px solid var(--rt-line)"><input class="rt-input" id="cm-in" placeholder="Tulis pesan…" style="flex:1"><button class="rt-btn primary" id="cm-send" style="min-height:42px"><i class="fas fa-paper-plane"></i></button></div></div>';
    const box = $('#cm-msgs', body); box.scrollTop = box.scrollHeight;
    const send = () => {
      const inp = $('#cm-in', body); const txt = inp.value.trim(); if (!txt) return;
      if (Date.now() - RT.community.lastChat < 3000) { toast('Pelan-pelan! Maksimal satu pesan tiap 3 detik.'); return; }
      if (BAD_WORDS.some(w => txt.toLowerCase().includes(w))) { toast('Pesan mengandung kata yang diblokir moderasi lokal.'); return; }
      if (txt.length > 500) { toast('Pesan maksimal 500 karakter.'); return; }
      if (ENDPOINTS.chat) {
        if (!me) { toast('Masuk dulu untuk ikut Global Chat.'); return; }
        RT.community.lastChat = Date.now(); inp.value = '';
        RT.community.send(meName, txt).catch(() => toast('Gagal mengirim pesan. Cek koneksi atau aturan database.'));
        return;
      }
      RT.community.lastChat = Date.now(); RT.community.chat.push({ user: meName, text: txt, at: Date.now() }); RT.community.save('chat'); inp.value = ''; render();
    };
    $('#cm-send', body).onclick = send;
    $('#cm-in', body).addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
  }
  function renderPosts() {
    body.innerHTML = '<div class="rt-card" style="margin-bottom:14px"><textarea id="cm-post" class="rt-input" rows="3" placeholder="Bagikan sesuatu ke komunitas…" maxlength="800"></textarea><div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px"><small style="color:var(--rt-faint);font-size:.72rem">Tetap sopan. Konten berbahaya dapat dilaporkan.</small><button class="rt-btn primary" id="cm-post-go">Publikasikan</button></div></div><div id="cm-posts"></div>';
    const host = $('#cm-posts', body);
    host.innerHTML = RT.community.posts.filter(p => !blockedSet.has(p.user)).slice().reverse().map(p =>
      '<div class="rt-card" style="margin-bottom:12px"><div style="display:flex;gap:12px;align-items:center"><div class="rt-tile-icon" style="width:38px;height:38px"><i class="fas fa-user"></i></div><div style="flex:1"><b style="font-size:.88rem">' + esc(p.user) + '</b><small style="color:var(--rt-muted);font-size:.72rem;margin-left:8px">' + new Date(p.at).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' }) + '</small></div><button class="rt-chip" data-like="' + p.id + '"><i class="fa-heart ' + (p.likes.includes(meName) ? 'fas' : 'far') + '"></i> ' + p.likes.length + '</button></div><p style="font-size:.86rem;margin:10px 0;white-space:pre-wrap">' + esc(p.text) + '</p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="rt-chip" data-cmt="' + p.id + '">Komentar (' + p.comments.length + ')</button><button class="rt-chip" data-report="' + p.id + '">Laporkan</button><button class="rt-chip" data-block="' + esc(p.user) + '">Blokir</button></div>' +
      '<div class="cm-comments" data-cmts="' + p.id + '">' + p.comments.map(c => '<div style="font-size:.8rem;margin-top:8px;padding:8px 10px;background:var(--rt-surface2,rgba(255,255,255,.05));border-radius:10px"><b>' + esc(c.user) + '</b> · ' + esc(c.text) + '</div>').join('') + '</div></div>').join('') || '<div class="rt-card" style="color:var(--rt-muted);text-align:center;padding:26px">Belum ada postingan. Jadilah yang pertama berbagi.</div>';
    $('#cm-post-go', body).onclick = () => {
      const txt = $('#cm-post', body).value.trim(); if (!txt) return;
      if (BAD_WORDS.some(w => txt.toLowerCase().includes(w))) { toast('Konten diblokir filter moderasi.'); return; }
      RT.community.posts.push({ id: 'p' + Date.now().toString(36), user: meName, text: txt, at: Date.now(), likes: [], comments: [] }); RT.community.save('posts'); RT.notif.push('social', 'Postingan terbit', 'Post Anda tersimpan di mode lokal.'); render();
    };
    $$('[data-like]', host).forEach(b => b.onclick = () => { const p = RT.community.posts.find(x => x.id === b.dataset.like); const i = p.likes.indexOf(meName); i >= 0 ? p.likes.splice(i, 1) : p.likes.push(meName); RT.community.save('posts'); render(); });
    $$('[data-cmt]', host).forEach(b => b.onclick = async () => { const p = RT.community.posts.find(x => x.id === b.dataset.cmt); const txt = await RT.askText({ title: 'Komentar', placeholder: 'Tulis komentar Anda', icon: 'fa-comment-dots', okText: 'Kirim', maxLength: 300 }); if (txt && txt.trim()) { p.comments.push({ user: meName, text: txt.slice(0, 300), at: Date.now() }); RT.community.save('posts'); render(); } });
    $$('[data-report]', host).forEach(b => b.onclick = async () => { const p = RT.community.posts.find(x => x.id === b.dataset.report); const reason = await RT.askText({ title: 'Laporkan postingan', message: 'Alasan: spam / ujaran / konten melanggar / lainnya', value: 'spam', icon: 'fa-flag', okText: 'Laporkan' }); if (reason === null) return; RT.community.reports.push({ id: 'r' + Date.now().toString(36), target: p.user, reason, at: Date.now() }); RT.community.save('reports'); toast('Laporan tersimpan untuk ditinjau admin lokal.'); });
    $$('[data-block]', host).forEach(b => b.onclick = () => { const u = b.dataset.block; if (!blockedSet.has(u)) { blockedSet.add(u); RT.community.blocked.push(u); RT.community.save('blocked'); toast(u + ' diblokir di perangkat ini.'); render(); } });
  }
  function renderFriends() {
    const localUsers = RT.auth.users.filter(u => u.username !== (me && me.username));
    body.innerHTML = '<div class="rt-grid cols-2">' + RT.community.friends.map(f => '<div class="rt-tile"><div class="rt-tile-icon"><i class="fas fa-user-check" style="color:#a9acb1"></i></div><div><h4>' + esc(f.name) + '</h4><small><span style="color:#a9acb1">●</span> Teman di perangkat ini</small></div><div class="rt-tile-foot"><button class="rt-chip" data-unfriend="' + esc(f.username) + '">Hapus teman</button></div></div>').join('') +
      localUsers.map(u => { const pending = RT.community.pending.includes(u.username); const friend = RT.community.friends.some(f => f.username === u.username); return '<div class="rt-tile"><div class="rt-tile-icon"><i class="fas fa-user"></i></div><div><h4>' + esc(u.displayName) + '</h4><small>@' + esc(u.username) + '</small></div><div class="rt-tile-foot">' + (friend ? '<span class="rt-chip">Teman</span>' : pending ? '<button class="rt-chip" data-accept="' + u.username + '">Terima permintaan</button><button class="rt-chip" data-cancel="' + u.username + '">Batalkan</button>' : '<button class="rt-chip" data-add="' + u.username + '">Kirim Permintaan</button>') + '</div></div>'; }).join('') +
      '</div><p class="muted text-xs" style="margin-top:12px">Daftar teman hanya berisi akun lokal di browser ini. Permintaan nyata lintas pengguna memerlukan ENDPOINTS.chat/backend pengguna.</p>';
    $$('[data-add]', body).forEach(b => b.onclick = () => { RT.community.pending.push(b.dataset.add); RT.community.save('pending'); RT.notif.push('social', 'Permintaan teman dikirim', '@' + b.dataset.add); render(); });
    $$('[data-cancel]', body).forEach(b => b.onclick = () => { RT.community.pending = RT.community.pending.filter(x => x !== b.dataset.cancel); RT.community.save('pending'); render(); });
    $$('[data-accept]', body).forEach(b => b.onclick = () => { const u = RT.auth.users.find(x => x.username === b.dataset.accept); RT.community.pending = RT.community.pending.filter(x => x !== u.username); RT.community.friends.push({ username: u.username, name: u.displayName, at: Date.now() }); RT.community.save('pending'); RT.community.save('friends'); render(); });
    $$('[data-unfriend]', body).forEach(b => b.onclick = () => { RT.community.friends = RT.community.friends.filter(f => f.username !== b.dataset.unfriend); RT.community.save('friends'); render(); });
  }
  function renderBoard() {
    const rows = [{ name: meName || '@guest', xp: RT.xp.data.xp, me: true }].concat([{ name: 'Contoh: Nara', xp: 1820 }, { name: 'Contoh: Kirana', xp: 1240 }, { name: 'Contoh: Bima', xp: 760 }]).sort((a, b) => b.xp - a.xp);
    body.innerHTML = '<div class="rt-card">' + rows.map((r, i) => '<div class="rt-row-line"><b style="width:30px;color:' + (i === 0 ? 'var(--rt-amber)' : 'var(--rt-muted)') + '">' + (i + 1) + '</b><i class="fas fa-user" style="color:var(--rt-blue);width:18px"></i><span style="flex:1">' + esc(r.name) + (r.me ? ' <small style="color:var(--rt-amber)">(Anda)</small>' : ' <small style="color:var(--rt-faint)">(contoh lokal)</small>') + '</span><b>' + r.xp + ' XP</b></div>').join('') + '</div><p class="muted text-xs" style="margin-top:10px">Leaderboard global sesungguhnya didorong oleh endpoint leaderboard (ENDPOINTS.leaderboard masih kosong); peringkat di atas lokal.</p>';
  }
  $$('[data-tab]', sec).forEach(b => b.onclick = () => { tab = b.dataset.tab; render(); });
  $('#cm-profile-open', sec).onclick = () => (me ? RT.nav.go('profile') : RT.authModal('login'));
  RT.community.onRemote = () => { if (tab === 'chat' && $('#cm-msgs', body)) renderChat(true); };
  if (ENDPOINTS.chat) RT.community.stream();
  render();
};

/* ================= ADMIN CONTROL CENTER (gerbang klien + demo) ================= */
RT.admin = {
  disabledTools: new Set(store.get('rtyn-tools-disabled', [])),
  disabledGames: new Set(store.get('rtyn-games-disabled', [])),
  saveTools() { store.set('rtyn-tools-disabled', [...this.disabledTools]); },
  saveGames() { store.set('rtyn-games-disabled', [...this.disabledGames]); }
};
/* Sembunyikan item nonaktif dari katalog RT.catalog / gameCatalog */
const _cat0 = RT.catalog; RT.catalog = function () { return _cat0().filter(t => !RT.admin.disabledTools.has(t.id)); };
const _gc0 = RT.gameCatalog; RT.gameCatalog = function () { return _gc0().filter(g => !RT.admin.disabledGames.has(g.id)); };

RT.page_admin = function (sec) {
  if (!RT.auth.isAdmin()) {
    sec.innerHTML = '<div class="rt-card" style="max-width:520px;margin:30px auto;text-align:center;padding:34px"><i class="fas fa-shield-halved" style="font-size:2.4rem;color:var(--rt-amber)"></i><h2 style="margin:12px 0 6px">Akses Admin Dibatasi</h2><p style="color:var(--rt-muted);font-size:.86rem">Halaman ini hanya untuk administrator. Masuk dengan akun admin demo (<code>admin / admin123</code>), atau hubungi administrator produksi. Pada deployment nyata, setiap permintaan mutasi divalidasi ulang di server (RBAC) — gerbang di sini belum menggantikan otorisasi backend.</p><button class="rt-btn primary" id="ad-denied-login" style="margin-top:16px">Masuk sebagai Admin Demo</button></div>';
    $('#ad-denied-login', sec).onclick = () => { RT.authModal('login'); };
    return;
  }
  const tools = _cat0(), games = _gc0();
  const endpoints = [['auth', 'Autentikasi'], ['ai', 'AI generatif'], ['snifox', 'RyntaxAI'], ['chat', 'Realtime chat'], ['cloud', 'Cloud sinkron'], ['admin', 'Admin API'], ['leaderboard', 'Leaderboard'], ['aiImage', 'AI gambar'], ['aiTranslator', 'AI penerjemah'], ['fbDl', 'FB downloader'], ['twDl', 'X downloader'], ['audioDl', 'Audio downloader'], ['proxy', 'Proxy media']];
  const ann = store.get('rtyn-announcements', []);
  sec.innerHTML =
    '<div class="rt-page-head" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px"><div><h2 style="display:flex;gap:10px;align-items:center"><i class="fas fa-shield-halved" style="color:var(--rt-amber)"></i> Admin Control Center</h2><p style="color:var(--rt-muted);font-size:.82rem;margin-top:4px">Demo lokal: perubahan tersimpan di browser. Produksi wajib menambahkan RBAC di fungsi server.</p></div><button class="rt-btn danger" id="ad-logout">Keluar Admin</button></div>' +
    '<div class="rt-grid cols-4">' +
      '<div class="rt-stat"><b>' + RT.auth.users.length + '</b><span>Pengguna</span></div>' +
      '<div class="rt-stat"><b>' + tools.length + '</b><span>Tools Aktif</span></div>' +
      '<div class="rt-stat"><b>' + games.length + '</b><span>Game Terdaftar</span></div>' +
      '<div class="rt-stat"><b>' + RT.community.posts.length + '</b><span>Postingan</span></div></div>' +
    '<div class="rt-section-title"><b><i class="fas fa-users"></i> Pengguna</b></div><div class="rt-card" style="padding:0;overflow:auto"><table style="width:100%;font-size:.82rem;border-collapse:collapse"><thead><tr style="text-align:left;color:var(--rt-muted)"><th style="padding:10px">Username</th><th>Nama</th><th>Peran</th><th>Bergabung</th><th></th></tr></thead><tbody id="ad-users"></tbody></table></div>' +
    '<div class="rt-section-title"><b><i class="fas fa-toolbox"></i> Kelola Tools</b><span class="rt-more">nonaktif disembunyikan dari katalog baru</span></div><div class="rt-card" style="max-height:260px;overflow:auto" id="ad-tools"></div>' +
    '<div class="rt-section-title"><b><i class="fas fa-bullhorn"></i> Pengumuman</b></div><div class="rt-card" style="margin-bottom:12px"><input class="rt-input" id="ad-an-t" placeholder="Judul pengumuman" style="margin-bottom:8px"><textarea class="rt-input" id="ad-an-b" rows="2" placeholder="Isi singkat…" style="margin-bottom:10px"></textarea><button class="rt-btn primary" id="ad-an-go">Terbitkan</button></div><div id="ad-an-list"></div>' +
    '<div class="rt-grid cols-2" style="margin-top:14px"><div><div class="rt-section-title"><b><i class="fas fa-flag"></i> Laporan Masuk (' + RT.community.reports.length + ')</b></div><div class="rt-card" style="max-height:220px;overflow:auto" id="ad-reports"></div></div>' +
    '<div><div class="rt-section-title"><b><i class="fas fa-plug"></i> Status Endpoint</b></div><div class="rt-card" id="ad-eps"></div></div></div>' +
    '<div class="rt-section-title"><b><i class="fas fa-activity"></i> Log Aktivitas Terbaru</b></div><div class="rt-card" style="max-height:220px;overflow:auto" id="ad-log"></div>';
  $('#ad-logout', sec).onclick = () => RT.auth.confirmLogout();
  $('#ad-users', sec).innerHTML = RT.auth.users.map(u => '<tr style="border-top:1px solid var(--rt-line)"><td><b>@' + esc(u.username) + '</b></td><td>' + esc(u.displayName) + '</td><td>' + (u.role === 'admin' ? '<span style="color:var(--rt-amber);font-weight:800">admin</span>' : 'user') + '</td><td>' + new Date(u.createdAt).toLocaleDateString('id-ID') + '</td><td style="text-align:right;white-space:nowrap"><button class="rt-chip" data-role="' + u.username + '">' + (u.role === 'admin' ? 'Jadikan User' : 'Jadikan Admin') + '</button>' + (u.username !== 'admin' ? ' <button class="rt-chip" data-deluser="' + u.username + '">Hapus</button>' : '') + '</td></tr>').join('');
  $$('[data-role]', sec).forEach(b => b.onclick = () => { const u = RT.auth.users.find(x => x.username === b.dataset.role); if (u.username === 'admin') return; u.role = u.role === 'admin' ? 'user' : 'admin'; RT.auth._save(); toast('Peran @' + u.username + ' diperbarui.'); RT.page_admin(sec); });
  $$('[data-deluser]', sec).forEach(b => b.onclick = () => { if (!confirm('Hapus akun @' + b.dataset.deluser + ' dari penyimpanan lokal?')) return; RT.auth.users = RT.auth.users.filter(x => x.username !== b.dataset.deluser); RT.auth._save(); RT.page_admin(sec); });
  $('#ad-tools', sec).innerHTML = tools.map(t => { const off = RT.admin.disabledTools.has(t.id); return '<div class="rt-row-line"><i class="fas fa-wrench" style="width:18px;color:var(--rt-blue)"></i><span style="flex:1;font-size:.83rem">' + esc(t.name) + ' <small style="color:var(--rt-faint)">· ' + esc(t.category || '') + '</small></span><label class="rt-switch"><input type="checkbox" data-tog-tool="' + t.id + '" ' + (off ? '' : 'checked') + '><span></span></label></div>'; }).join('');
  $$('[data-tog-tool]', sec).forEach(c => c.onchange = () => { c.checked ? RT.admin.disabledTools.delete(c.dataset.togTool) : RT.admin.disabledTools.add(c.dataset.togTool); RT.admin.saveTools(); });
  $('#ad-eps', sec).innerHTML = endpoints.map(([k, label]) => { const on = !!ENDPOINTS[k]; return '<div class="rt-row-line"><span style="flex:1;font-size:.83rem">' + label + ' <code style="color:var(--rt-faint);font-size:.72rem">ENDPOINTS.' + k + '</code></span><span style="font-size:.76rem;font-weight:800;color:' + (on ? '#a9acb1' : '#c0c3c7') + '">' + (on ? 'TERHUBUNG' : 'KOSONG') + '</span></div>'; }).join('');
  $('#ad-reports', sec).innerHTML = RT.community.reports.length ? RT.community.reports.slice().reverse().map(r => '<div class="rt-row-line"><i class="fas fa-flag" style="width:18px;color:#9b9fa4"></i><div style="flex:1;font-size:.82rem"><b>@' + esc(r.target) + '</b> · ' + esc(r.reason) + '<br><small style="color:var(--rt-faint)">' + new Date(r.at).toLocaleString('id-ID') + '</small></div></div>').join('') : '<p style="color:var(--rt-muted);font-size:.84rem">Belum ada laporan.</p>';
  $('#ad-an-go', sec).onclick = () => { const t = $('#ad-an-t', sec).value.trim(), b = $('#ad-an-b', sec).value.trim(); if (!t || !b) return; ann.unshift({ id: 'a' + Date.now().toString(36), title: t, body: b, at: Date.now() }); store.set('rtyn-announcements', ann); RT.notif.push('system', 'Pengumuman baru', t); RT.page_admin(sec); };
  $('#ad-an-list', sec).innerHTML = ann.slice(0, 6).map(a => '<div class="rt-card" style="margin-bottom:10px;display:flex;gap:12px;align-items:center"><i class="fas fa-bullhorn" style="color:var(--rt-amber)"></i><div style="flex:1"><b style="font-size:.88rem">' + esc(a.title) + '</b><p style="font-size:.8rem;color:var(--rt-muted);margin:2px 0 0">' + esc(a.body) + '</p></div><button class="rt-chip" data-delan="' + a.id + '">Hapus</button></div>').join('');
  $$('[data-delan]', sec).forEach(b => b.onclick = () => { const list = store.get('rtyn-announcements', []).filter(x => x.id !== b.dataset.delan); store.set('rtyn-announcements', list); RT.page_admin(sec); });
  $('#ad-log', sec).innerHTML = RT.xp.data.history.slice(0, 25).map(h => '<div class="rt-row-line"><i class="fas fa-clock" style="width:18px;color:var(--rt-muted)"></i><span style="flex:1;font-size:.8rem">' + esc(h.label) + '</span><small style="color:var(--rt-faint)">' + new Date(h.at).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' }) + '</small></div>').join('') || '<p style="color:var(--rt-muted);font-size:.84rem">Belum ada aktivitas terekam.</p>';
};
})();
} catch (e) { console.error('[fitur blok 9]', e); }

;try {
/* ---------- blok 10 ---------- */
/* =====================================================================
   RYNTAX UPGRADE — CHUNK F: sinkronisasi tool terdaftar ke katalog global
   (tool yang didaftarkan modul upgrade setelah adapter legacy berjalan)
   ===================================================================== */
(function () {
  'use strict';
  const arr = window.tools || [];
  const seen = new Set(arr.map(t => t.id));
  const CAT_ALIAS = { Downloader: 'downloader', Utilities: 'utility' };
  (window.TOOLS || []).forEach(t => {
    if (seen.has(t.id)) return;
    const catId = CAT_ALIAS[t.category] || String(t.category || 'other').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const rec = {
      id: t.id, name: t.name,
      desc: (t.description !== undefined ? t.description : (t.desc || '')),
      category: catId, catLabel: t.category,
      icon: 'fas fa-cube',
      svg: (window.Util && Util.icon) ? Util.icon(t.icon || '') : '',
      badges: [].concat(t.badge || []),
      keywords: t.keywords || '',
      _tool: t
    };
    if (t.category === 'Games') rec.hidden = true;
    arr.push(rec); seen.add(t.id);
  });
  window.tools = arr;
})();
} catch (e) { console.error('[fitur blok 10]', e); }

;try {
/* ---------- blok 11 ---------- */
/* =====================================================================
   V2 — KATEGORI RAPI, PENCARIAN AKURAT, DAN DETEKSI LAYANAN
   1) Setiap tool dimasukkan ke SATU kategori yang jelas (peta eksplisit per id).
   2) Pencarian: normalisasi teks, sinonim Indonesia/Inggris, pembobotan
      (nama > kata kunci > kategori > deskripsi), toleransi salah ketik ringan,
      hasil diurutkan berdasarkan relevansi, hitungan tab sesuai kata kunci.
   3) Tool yang hanya jalan dengan backend disembunyikan otomatis bila backend
      tidak terjangkau (mis. dibuka sebagai file lokal atau fungsi belum di-deploy).
   ===================================================================== */
(function () {
  'use strict';

  /* ---------- 1. Taksonomi ---------- */
  const CATS = [
    { id: 'semua', name: 'SEMUA', label: '', icon: 'fas fa-th-large' },
    { id: 'downloader', name: 'DOWNLOADER', label: 'Downloader', icon: 'fas fa-download' },
    { id: 'media', name: 'MEDIA', label: 'Media & Hiburan', icon: 'fas fa-photo-film' },
    { id: 'gambar', name: 'GAMBAR', label: 'Gambar & Desain', icon: 'fas fa-image' },
    { id: 'kreatif', name: 'KREATIF', label: 'Kreatif & Meme', icon: 'fas fa-palette' },
    { id: 'dokumen', name: 'PDF & DOKUMEN', label: 'PDF & Dokumen', icon: 'fas fa-file-pdf' },
    { id: 'teks', name: 'TEKS', label: 'Teks', icon: 'fas fa-font' },
    { id: 'developer', name: 'DEVELOPER', label: 'Developer', icon: 'fas fa-code' },
    { id: 'kalkulator', name: 'KALKULATOR', label: 'Kalkulator', icon: 'fas fa-calculator' },
    { id: 'keuangan', name: 'KEUANGAN', label: 'Keuangan', icon: 'fas fa-wallet' },
    { id: 'kesehatan', name: 'KESEHATAN', label: 'Kesehatan', icon: 'fas fa-heart-pulse' },
    { id: 'edukasi', name: 'EDUKASI & SAINS', label: 'Edukasi & Sains', icon: 'fas fa-graduation-cap' },
    { id: 'ibadah', name: 'IBADAH', label: 'Ibadah', icon: 'fas fa-mosque' },
    { id: 'ai', name: 'AI', label: 'AI', icon: 'fas fa-robot' },
    { id: 'info', name: 'CEK & INFO', label: 'Cek & Info', icon: 'fas fa-circle-info' },
    { id: 'utilitas', name: 'UTILITAS', label: 'Utilitas', icon: 'fas fa-screwdriver-wrench' }
  ];
  const CAT_BY_ID = {}; CATS.forEach(c => { CAT_BY_ID[c.id] = c; });

  const MAP = {
    downloader: 'tiktok-dl instagram-dl youtube-dl applemusic-dl fb-video-dl mediafire-dl sfile-dl snackvideo-dl twitter-x-dl spotify-dl yt-thumbnail audio-downloader universal-url-dl',
    media: 'ryntax-music pencari-lagu ryntax-tube ryntax-bilibili ryntax-drama ryntax-manga ryntax-pinterest ryntax-clips ryntax-resep soundboard-indonesia anime-quote alight-preset am-premium',
    gambar: 'image-compressor image-resizer image-converter image-cropper image-editor color-picker palette-generator remove-bg hd-upscaler structure-designer-3d',
    kreatif: 'brat-generator brat-anime iphone-quotly fake-story fake-lobby-ff fake-lobby-ml sertifikat-tolol komik-generator majalah-cover tts-customizer',
    dokumen: 'image-to-pdf pdf-merge pdf-split pdf-rotate pdf-to-image docx-to-pdf text-to-pdf template-makalah cv-generator',
    teks: 'word-counter case-converter text-reverser text-cleaner dedupe-lines text-diff penerjemah-sederhana lorem-ipsum grammar-checker-id email-generator thesis-topic research-question',
    developer: 'json-formatter html-formatter css-formatter js-formatter url-codec uuid-gen hash-gen markdown-editor base64-codec get-html ryntax-deploy',
    kalkulator: 'percentage-calculator calculator-pro scientific-calc unit-converter date-calc timezone-converter random-number fisika-akselerasi',
    keuangan: 'currency-converter catatan-keuangan catatan-hutang qris-generator',
    kesehatan: 'bmi-calculator bmr-tdee jarak-lari jadwal-kontrol turun-berat pengingat-tidur catat-haid asupan-hamil makanan-sehat senam-kebugaran penyakit-manusia',
    edukasi: 'test-iq streak-sekolah kamus-id-en belajar-jepang tes-psikolog tumbuhan-hari unsur-kimia tata-surya organ-manusia bidang-bangunan bendera-negara cek-npsn tutorial-affiliate',
    ibadah: 'al-quran jadwal-sholat satu-juz-sehari',
    ai: 'ryntax-ai ai-summarizer caption-generator story-generator prompt-generator',
    info: 'ip-check device-info nik-checker phishing-check cek-wa keamanan-wifi hari-libur jadwal-bola ryntax-berita google-maps',
    utilitas: 'password-generator qr-generator qr-reader stopwatch countdown-timer email-sementara foto-ke-link file-ke-link video-ke-url ryntax-nokos target-harian batas-layar jadwal-kerja'
  };
  const BY_ID = {};
  Object.keys(MAP).forEach(cat => MAP[cat].split(/\s+/).forEach(id => { BY_ID[id] = cat; }));
  // cadangan untuk tool baru yang belum didaftarkan di peta: tebak dari label lama
  const FALLBACK = { Downloader: 'downloader', Media: 'media', Image: 'gambar', Creative: 'kreatif', PDF: 'dokumen', Text: 'teks', Developer: 'developer',
    Calculators: 'kalkulator', Finance: 'keuangan', Keuangan: 'keuangan', Kesehatan: 'kesehatan', Pendidikan: 'edukasi', Sains: 'edukasi', Referensi: 'edukasi',
    Ibadah: 'ibadah', AI: 'ai', Info: 'info', Peta: 'info', Generators: 'teks', Utilities: 'utilitas', Harian: 'utilitas', Produktif: 'utilitas', Fun: 'media', Design: 'gambar' };

  tools.forEach(t => {
    if (t.hidden) return;
    const id = BY_ID[t.id] || FALLBACK[t.catLabel] || 'utilitas';
    t.category = id;
    t.catLabel = CAT_BY_ID[id].label;
  });
  toolCategories.length = 0;
  CATS.forEach(c => toolCategories.push({ id: c.id, name: c.name, icon: c.icon }));
  if (!CAT_BY_ID[activeCategory]) activeCategory = 'semua';

  /* ---------- 2. Mesin pencarian ---------- */
  const norm = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const words = s => { const n = norm(s); return n ? n.split(' ') : []; };
  const STOP = new Set('dan di ke dari yang untuk tool tools alat fitur aplikasi buat bikin membuat cara dengan atau the a an of to for'.split(' '));
  const SYN_GROUPS = [
    'download unduh dl downloader',
    'gambar foto image img picture pic photo',
    'video film klip clip',
    'lagu musik music audio mp3 song',
    'teks text tulisan kalimat',
    'hitung kalkulator calculator calc kalkulasi',
    'ubah konversi konverter convert converter',
    'kompres compress kompresi perkecil kecilkan',
    'sholat shalat salat solat prayer adzan azan',
    'quran alquran qur ngaji mengaji tilawah',
    'password sandi katasandi',
    'qr qrcode barcode',
    'ai gpt chatgpt chatbot',
    'berita news kabar',
    'bola sepakbola football soccer sepak',
    'latar background bg transparan backdrop',
    'uang duit rupiah currency kurs',
    'sekolah npsn school',
    'catat catatan note notes',
    'hutang utang piutang debt',
    'haid menstruasi period mens',
    'hamil kehamilan pregnant',
    'terjemah terjemahan penerjemah translate translator',
    'kamus dictionary kosakata',
    'wa whatsapp',
    'tiktok tt',
    'instagram ig reels',
    'youtube yt',
    'facebook fb',
    'twitter tweet',
    'hash md5 sha sha256 checksum',
    'uuid guid',
    'warna color colour palet palette',
    'crop potong pangkas',
    'gabung merge combine satukan',
    'pecah split pisah',
    'rotate rotasi putar',
    'timer countdown mundur',
    'komik comic manga webtoon manhwa',
    'anime donghua kartun',
    'resep masakan masak memasak kuliner koki',
    'lokasi peta map maps gps',
    'persen persentase percentage diskon discount',
    'js javascript',
    'html web website situs',
    'tts suara voice ucapan',
    'email surel mail imel',
    'phishing penipuan scam',
    'makalah paper esai essay skripsi tesis thesis',
    'cv resume lamaran',
    'quote kutipan',
    'pdf dokumen document',
    'umur usia tanggal date kalender',
    'ringkas ringkasan rangkum summary summarizer',
    'bahasa language'
  ];
  const SYN = {};
  SYN_GROUPS.forEach(g => { const a = g.split(' '); a.forEach(w => { (SYN[w] = SYN[w] || new Set()); a.forEach(x => { if (x !== w) SYN[w].add(x); }); }); });

  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i]; let rowMin = i;
      for (let j = 1; j <= b.length; j++) {
        const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        cur.push(v); if (v < rowMin) rowMin = v;
      }
      if (rowMin > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }

  const IDX = new Map();
  function indexOf(t) {
    let x = IDX.get(t);
    if (x) return x;
    const cat = CAT_BY_ID[t.category] || {};
    x = {
      name: words(t.name), nameN: norm(t.name),
      id: words(t.id),
      kw: words(t.keywords || ''),
      cat: words((cat.label || '') + ' ' + (cat.name || '')),
      desc: words(t.desc || ''), descN: norm(t.desc || '')
    };
    x.fuzzy = Array.from(new Set(x.name.concat(x.kw, x.id))).filter(w => w.length >= 4);
    IDX.set(t, x);
    return x;
  }
  const matchIn = (arr, q, exact, prefix, sub) => {
    let best = 0;
    for (const w of arr) {
      if (w === q) return exact;
      if (q.length >= 3 && w.startsWith(q)) best = Math.max(best, prefix);
      else if (q.length >= 3 && w.indexOf(q) !== -1) best = Math.max(best, sub);
    }
    return best;
  };
  function tokenScore(x, tok, fuzzy) {
    const variants = [[tok, 1]];
    if (SYN[tok]) SYN[tok].forEach(s => variants.push([s, 0.8]));
    let best = 0;
    for (const [q, w] of variants) {
      const s = Math.max(
        matchIn(x.name, q, 10, 8, 5),
        matchIn(x.id, q, 6, 5, 3),
        matchIn(x.kw, q, 6, 4, 3),
        matchIn(x.cat, q, 4, 3, 0),
        w === 1 ? matchIn(x.desc, q, 3, 2, q.length >= 5 ? 1 : 0) : 0
      ) * w;
      if (s > best) best = s;
    }
    if (best === 0 && fuzzy && tok.length >= 4) {
      const max = tok.length >= 7 ? 2 : 1;
      for (const w of x.fuzzy) { if (lev(tok, w, max) <= max) { best = 3; break; } }
    }
    return best;
  }
  function run(query) {
    const q = norm(query);
    let toks = q.split(' ').filter(w => w && !STOP.has(w) && (w.length > 1 || /\d/.test(w)));
    if (!toks.length && q) toks = q.split(' ').filter(Boolean);
    const out = { items: [], mode: 'and' };
    if (!toks.length) return out;
    const list = tools.filter(t => !t.hidden);
    // salah ketik hanya ditoleransi untuk kata yang tidak cocok persis dengan tool mana pun
    const fz = {};
    toks.forEach(tok => { fz[tok] = !list.some(t => tokenScore(indexOf(t), tok, false) > 0); });
    const score = (t, needAll) => {
      const x = indexOf(t); let sum = 0, hit = 0;
      for (const tok of toks) { const s = tokenScore(x, tok, fz[tok]); if (s > 0) { hit++; sum += s; } else if (needAll) return 0; }
      if (!hit) return 0;
      if (x.nameN === q) sum += 20; else if (x.nameN.startsWith(q)) sum += 8; else if (x.nameN.indexOf(q) !== -1) sum += 5;
      return sum - (toks.length - hit) * 4;
    };
    let items = list.map((t, i) => ({ tool: t, score: score(t, true), i })).filter(o => o.score > 0);
    if (!items.length) { out.mode = 'or'; items = list.map((t, i) => ({ tool: t, score: score(t, false), i })).filter(o => o.score > 0); }
    items.sort((a, b) => (b.score - a.score) || (a.i - b.i));
    out.items = items;
    return out;
  }
  window.RyntaxSearch = { run, norm };

  /* Dipakai juga oleh pencarian di dalam tumpukan */
  toolMatches = function (tool, q) {
    if (!q || !String(q).trim()) return true;
    const x = indexOf(tool), toks = norm(q).split(' ').filter(w => w && !STOP.has(w));
    if (!toks.length) return true;
    return toks.every(tok => tokenScore(x, tok, false) > 0);
  };

  /* ---------- 3. Tampilan kategori & hasil ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function counts() {
    const q = searchQuery.trim(), c = {};
    CATS.forEach(k => { c[k.id] = 0; });
    const list = q ? run(q).items.map(o => o.tool) : tools.filter(t => !t.hidden);
    list.forEach(t => { c[t.category] = (c[t.category] || 0) + 1; c.semua++; });
    return c;
  }

  renderCategories = function () {
    const container = document.getElementById('category-tabs');
    const keepScroll = container.scrollLeft;
    const c = counts();
    container.innerHTML = '';
    CATS.forEach(cat => {
      if (cat.id !== 'semua' && c[cat.id] === 0 && activeCategory !== cat.id) return;
      const btn = document.createElement('button');
      btn.className = 'cat-btn' + (activeCategory === cat.id ? ' active' : '');
      btn.innerHTML = '<i class="' + cat.icon + '"></i> ' + cat.name + ' <span>' + c[cat.id] + '</span>';
      btn.onclick = () => {
        if (activeCategory === cat.id) return;
        activeCategory = cat.id;
        renderCategories();
        /* skeleton singkat sebelum kartu tampil */
        const box = document.getElementById('tools-container');
        box.setAttribute('aria-busy', 'true');
        box.innerHTML = '<div class="sk-wrap" aria-hidden="true">' + '<div class="sk-card"><span class="sk sk-ic"></span><div class="sk-tx"><span class="sk sk-l1"></span><span class="sk sk-l2"></span><span class="sk sk-l3"></span></div></div>'.repeat(5) + '</div>';
        clearTimeout(window.__skT);
        window.__skT = setTimeout(() => renderTools(true), 260);
      };
      container.appendChild(btn);
    });
    container.scrollLeft = keepScroll;
    const act = container.querySelector('.cat-btn.active');
    if (act) container.scrollTo({ left: act.offsetLeft - (container.clientWidth - act.offsetWidth) / 2, behavior: 'smooth' });
  };

  const NOTE_STYLE = 'margin:0 0 12px;padding:10px 12px;border:var(--border-thin);border-radius:12px;font-size:.82rem;font-weight:700;background:var(--lime,#d9f99d);color:#111';

  renderTools = function (animate) {
    if (animate === undefined) animate = true;
    const container = document.getElementById('tools-container');
    const q = searchQuery.trim();
    const cards = []; let total = 0, notes = '', other = 0;

    if (!q) {
      const source = CARDS.length ? CARDS : visibleTools().map(t => ({ tool: t }));
      source.forEach(c => {
        if (c.stack) {
          const ms = c.stack.members.filter(t => !t.hidden && (activeCategory === 'semua' || t.category === activeCategory));
          if (!ms.length) return;
          total += ms.length;
          cards.push(ms.length === 1 ? { tool: ms[0] } : { stack: c.stack, members: ms });
        } else if (!c.tool.hidden && (activeCategory === 'semua' || c.tool.category === activeCategory)) {
          total++; cards.push({ tool: c.tool });
        }
      });
    } else {
      const res = run(q);
      const inCat = res.items.filter(o => activeCategory === 'semua' || o.tool.category === activeCategory);
      other = res.items.length - inCat.length;
      inCat.forEach(o => cards.push({ tool: o.tool, showCat: activeCategory === 'semua' }));
      total = inCat.length;
      if (res.mode === 'or' && res.items.length) notes += '<div style="' + NOTE_STYLE + '"><i class="fas fa-lightbulb"></i> Tidak ada yang cocok persis dengan semua kata. Menampilkan hasil yang paling mirip.</div>';
      if (other > 0) notes += '<div style="' + NOTE_STYLE + ';background:#fde68a">' + other + ' hasil lain ada di kategori lain. <button type="button" id="v2-all" style="margin-left:6px;border:var(--border-thin);border-radius:8px;padding:3px 10px;font-weight:800;background:#fff;color:#111;cursor:pointer">Lihat semua</button></div>';
    }

    const tc = document.getElementById('tool-count');
    tc.innerText = total; tc.classList.remove('sk-count');
    container.removeAttribute('aria-busy');
    container.innerHTML = notes;
    const allBtn = document.getElementById('v2-all');
    if (allBtn) allBtn.onclick = () => { activeCategory = 'semua'; renderCategories(); renderTools(false); };

    if (!cards.length) {
      const hot = tools.filter(t => !t.hidden && t.hot !== false && ((t.badges || []).length || t.hot)).slice(0, 5);
      container.insertAdjacentHTML('beforeend',
        '<div style="text-align:center;padding:26px 10px;font-weight:700;color:#666">Tidak ada fitur untuk “' + esc(q) + '”.<br><span style="font-weight:600;font-size:.85rem">Coba kata lain, mis. “kompres”, “pdf”, “unduh”, “kalkulator”.</span></div>' +
        (hot.length ? '<div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center">' + hot.map(t => '<button type="button" class="cat-btn" data-open="' + esc(t.id) + '">' + esc(shortName(t)) + '</button>').join('') + '</div>' : ''));
      container.querySelectorAll('[data-open]').forEach(b => { b.onclick = () => { const t = tools.find(x => x.id === b.dataset.open); if (t) openToolDetail(t); }; });
      return;
    }

    const frag = document.createDocumentFragment();
    cards.forEach((c, i) => {
      const card = document.createElement('div');
      card.className = 'tool-card-wrapper' + (c.stack ? ' is-stack' : '') + (animate ? '' : ' no-anim');
      card.style.setProperty('--i', Math.min(i, 12));
      card.onclick = () => openCard(c);
      if (c.stack) {
        const s = c.stack, n = c.members.length;
        const names = c.members.slice(0, 3).map(shortName).join(' • ') + (n > 3 ? ' • +' + (n - 3) : '');
        card.innerHTML = '<div class="tool-card"><div class="tool-icon"><i class="' + s.icon + '"></i></div><div class="tool-info"><div class="tool-title">' + esc(s.name) +
          ' <span class="stack-count"><i class="fas fa-layer-group"></i> ' + n + ' TOOLS</span></div><div class="tool-desc">' + esc(s.desc) + '</div><div class="stack-names">' + esc(names) +
          '</div></div><div class="tool-decor"><i class="fas fa-angles-right"></i></div></div>';
      } else {
        const tool = c.tool;
        const hotBadge = (tool.hot ? '<span class="hot-badge">HOT</span>' : '') + (tool.badges || []).map(b => '<span class="hot-badge" style="margin-left:4px">' + esc(b) + '</span>').join('');
        const catTag = c.showCat ? ' <span class="stack-count">' + esc((CAT_BY_ID[tool.category] || {}).name || '') + '</span>' : '';
        card.innerHTML = '<div class="tool-card"><div class="tool-icon">' + iconOf(tool) + '</div><div class="tool-info"><div class="tool-title">' + esc(tool.name) + ' ' + hotBadge + catTag +
          '</div><div class="tool-desc">' + esc(tool.desc) + '</div></div><div class="tool-decor"><i class="fas fa-angles-right"></i></div></div>';
      }
      frag.appendChild(card);
    });
    container.appendChild(frag);
  };

  filterTools = function () {
    searchQuery = document.getElementById('search-input').value;
    renderCategories();
    renderTools(false);
  };

  const inp = document.getElementById('search-input');
  if (inp) {
    inp.setAttribute('placeholder', 'Cari fitur, mis. kompres pdf, unduh tiktok, kalkulator…');
    inp.setAttribute('autocomplete', 'off');
    inp.setAttribute('enterkeyhint', 'search');
  }

  /* ---------- 4. Deteksi layanan backend ---------- */
  // Tool yang TIDAK punya cara kerja lain selain backend milik sendiri.
  const NEEDS_BACKEND = {
    'ryntax-nokos': 'nokos', 'foto-ke-link': 'foto', 'file-ke-link': 'file',
    'ryntax-clips': 'clips', 'ryntax-bilibili': 'bilibili', 'ryntax-pinterest': 'pinterest'
  };
  const probe = url => {
    if (!url) return Promise.resolve(false);
    if (location.protocol === 'file:') return Promise.resolve(false);
    return fetch(url, { method: 'GET', cache: 'no-store', signal: AbortSignal.timeout(7000) })
      .then(r => !(r.status === 404 || r.status === 410 || /text\/html/i.test(r.headers.get('content-type') || '')))
      .catch(e => !!(e && (e.name === 'TimeoutError' || e.name === 'AbortError')));
  };
  window.RyntaxAvailability = { needs: NEEDS_BACKEND, dead: [] };

  function applyAvailability(deadKeys) {
    let changed = false;
    window.RyntaxAvailability.dead = [];
    tools.forEach(t => {
      const k = NEEDS_BACKEND[t.id];
      if (!k) return;
      const hide = deadKeys.has(k);
      if (hide) window.RyntaxAvailability.dead.push(t.id);
      if (!!t.hidden !== hide) { t.hidden = hide; t.unavailable = hide; changed = true; }
    });
    if (changed) { buildStacks(); if (window.__skDone) { renderCategories(); renderTools(false); } }
  }

  /* ---------- 5. Render awal ---------- */
  // sembunyikan dulu tool yang butuh backend; ditampilkan lagi hanya jika backend terbukti ada
  tools.forEach(t => { if (NEEDS_BACKEND[t.id]) { t.hidden = true; t.unavailable = true; } });
  buildStacks();
  /* skeleton tetap tampil minimal ~650 ms sejak halaman dibuka, lalu kartu asli muncul dengan animasi */
  window.__skDone = false;
  setTimeout(function () { window.__skDone = true; renderCategories(); renderTools(true); }, Math.max(0, 650 - (performance.now ? performance.now() : 0)));

  (async function () {
    const keys = Array.from(new Set(Object.keys(NEEDS_BACKEND).map(id => NEEDS_BACKEND[id])));
    const dead = new Set(), cache = {};
    await Promise.all(keys.map(async k => {
      const u = (typeof ENDPOINTS !== 'undefined') ? ENDPOINTS[k] : '';
      if (!(u in cache)) cache[u] = probe(u);
      if (!(await cache[u])) dead.add(k);
    }));
    applyAvailability(dead);
  })();
})();
} catch (e) { console.error('[fitur blok 11]', e); }

;try {
/* ---------- blok 12 ---------- */
/* =====================================================================
   MODE LAYAR PENUH SAAT BERMAIN (semua game: Catur, Tic-Tac-Toe, Ludo,
   Ular Tangga, Monopoli GO). Tombol menu (header, burger, navigasi bawah,
   sidebar, tombol kembali, judul) disembunyikan selama permainan berjalan.
   Menu muncul lagi saat pemain keluar ke menu game / meninggalkan halaman.
   ===================================================================== */
(function gameFullscreen() {
  'use strict';
  const css = document.createElement('style');
  css.id = 'game-full-css';
  css.textContent = `
body.game-full{overflow:hidden!important}
body.game-full>header,body.game-full header,body.game-full .bottom-nav,body.game-full #rt-sidebar,body.game-full #rt-burger,body.game-full #rt-drawer,body.game-full .bg-decor,body.game-full #fx-bar{display:none!important}
body.game-full #tool-detail-page{position:fixed!important;inset:0;z-index:3000;display:block;width:auto!important;max-width:none!important;margin:0!important;padding:max(10px,env(safe-area-inset-top)) 12px max(14px,env(safe-area-inset-bottom))!important;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;background:var(--bg-base)}
html.dark body.game-full #tool-detail-page{background:#0b0b0b}
body.game-full #tool-detail-page>.back-btn,body.game-full #tool-detail-page .tool-detail-header,body.game-full #tool-detail-page .stack-nav,body.game-full #tool-detail-page #stack-grid,body.game-full #tool-detail-page #detail-crumb{display:none!important}
body.game-full #tool-detail-page .tool-panel{background:transparent!important;border:0!important;box-shadow:none!important;backdrop-filter:none!important;border-radius:0!important;padding:0!important;margin:0 auto!important;max-width:520px}
body.game-full #toast{z-index:100000;bottom:24px}
`;
  document.head.appendChild(css);

  const B = document.body;
  const holder = () => document.getElementById('tool-dynamic-content');
  const page = () => document.getElementById('tool-detail-page');
  // Penanda "sedang main": papan catur, papan/dadu Ludo-Ular Tangga-Monopoli, atau papan Tic-Tac-Toe
  const playing = () => {
    const h = holder(), p = page();
    return !!(h && p && p.classList.contains('active') && h.querySelector('.ch-board, .arc.pg [data-host], .arc.tt, .arc.sp'));
  };
  // Layar penuh sungguhan (menyembunyikan bar browser) bila didukung; jika tidak, overlay CSS tetap memenuhi layar
  const fs = on => {
    try {
      const d = document, el = d.documentElement, cur = d.fullscreenElement || d.webkitFullscreenElement;
      if (on && !cur) { const r = el.requestFullscreen || el.webkitRequestFullscreen; if (r) { const pr = r.call(el, { navigationUI: 'hide' }); if (pr && pr.catch) pr.catch(() => { }); } }
      else if (!on && cur) { const x = d.exitFullscreen || d.webkitExitFullscreen; if (x) { const pr = x.call(d); if (pr && pr.catch) pr.catch(() => { }); } }
    } catch (e) { /* abaikan */ }
  };
  let raf = 0, was = false;
  const arcOn = () => { const h = holder(), p = page(); return !!(h && p && p.classList.contains('active') && h.querySelector('.arc')); };
  const check = () => {
    raf = 0; B.classList.toggle('arc-on', arcOn()); const on = playing(); if (on === was) return;
    was = on; B.classList.toggle('game-full', on); fs(on);
    if (on) { const p = page(); if (p) p.scrollTop = 0; }
  };
  const sched = () => { if (!raf) raf = requestAnimationFrame(check); };
  const h = holder(), p = page();
  if (h) new MutationObserver(sched).observe(h, { childList: true, subtree: true });
  if (p) new MutationObserver(sched).observe(p, { attributes: true, attributeFilter: ['class'] });
  // Tombol "Keluar" Tic-Tac-Toe: kembali ke halaman asal (sama seperti tombol kembali biasa)
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-gf-exit]')) return;
    const b = document.querySelector('#tool-detail-page > .back-btn'); if (b) b.click();
  });
})();
} catch (e) { console.error('[fitur blok 12]', e); }

;try {
/* ---------- blok 13 ---------- */
/* =====================================================================
   AKUN: VERIFIKASI GMAIL (KODE EMAIL) + LOGIN EMAIL + WAJIB LOGIN UNTUK TOOLS
   ---------------------------------------------------------------------
   Isi pengaturan di bagian CFG di bawah ini:
   1) emailjs        : konfigurasi layanan email untuk pengiriman kode OTP,
      lalu Email Template: kolom "To email" = {{to_email}}, isi pesan memuat {{code}}.
      Salin Public Key, Service ID, dan Template ID ke sini.
   ===================================================================== */
(function () {
'use strict';
if (!window.RT || !RT.auth || !RT.modal) return;

const CFG = Object.assign({
  emailjs: { publicKey: '', serviceId: '', templateId: '' },
  gateTools: true,    // true = tools wajib login
  gateGames: false,   // true = tool kategori Games juga wajib login
  codeTtlMin: 10,     // masa berlaku kode (menit)
  resendSec: 60,      // jeda kirim ulang (detik)
  maxTries: 5,        // batas salah memasukkan kode
  devShowCode: false  // HANYA uji coba: tampilkan kode di layar bila EmailJS belum diisi
}, window.RT_AUTH_CONFIG || {});

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = RT.esc, auth = RT.auth;
const GMAIL = /^[a-z0-9._%+\-]+@(gmail|googlemail)\.com$/i;
const normEmail = s => String(s || '').trim().toLowerCase();
const normUser = s => String(s || '').trim().toLowerCase().replace(/^@/, '');
const newSalt = () => (window.RT_SEC ? RT_SEC.newSalt() : Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join(''));
const newCode = () => { const a = new Uint32Array(1); crypto.getRandomValues(a); return String(a[0] % 1000000).padStart(6, '0'); };

/* Hash sama persis dengan sistem lama agar akun lama tetap bisa masuk */
async function hash(pw, salt) {
  if (window.RT_SEC && RT_SEC.isModern(salt) && window.crypto && crypto.subtle) return RT_SEC.pbkdf2(pw, salt); // PBKDF2 untuk akun baru/migrasi
  const data = salt + '::' + pw;
  if (window.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 5381; for (let i = 0; i < data.length; i++) h = ((h << 5) + h + data.charCodeAt(i)) >>> 0;
  return 'f' + h.toString(36) + salt.length;
}

/* ---------- Kode verifikasi email ---------- */
let pend = null; // { kind, email, name, salt, codeHash, exp, tries, sentAt, data }

async function sendMail(email, name, code) {
  const E = CFG.emailjs || {};
  if (E.publicKey && E.serviceId && E.templateId) {
    let r;
    try {
      r = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ service_id: E.serviceId, template_id: E.templateId, user_id: E.publicKey,
          template_params: { to_email: email, to_name: name || email, code: code, app_name: 'RyntaxTools', expire_min: CFG.codeTtlMin } })
      });
    } catch (e) { throw new Error('Tidak bisa menghubungi layanan email. Periksa koneksi internet.'); }
    if (!r.ok) throw new Error('Gagal mengirim email verifikasi (kode ' + r.status + '). Periksa pengaturan EmailJS.');
    return {};
  }
  if (CFG.devShowCode) return { dev: code };
  throw new Error('Pengiriman email belum diaktifkan. Pemilik situs perlu mengisi pengaturan emailjs di index.html.');
}

async function issue(kind, email, name, data) {
  const code = newCode(), salt = newSalt();
  const res = await sendMail(email, name, code);
  pend = { kind: kind, email: email, name: name, salt: salt, codeHash: await hash(code, salt),
    exp: Date.now() + CFG.codeTtlMin * 60000, tries: 0, sentAt: Date.now(), data: data };
  return Object.assign({ sentAt: pend.sentAt }, res);
}

async function checkCode(kind, code) {
  if (!pend || pend.kind !== kind) throw new Error('Sesi verifikasi tidak ditemukan. Ulangi dari awal.');
  if (Date.now() > pend.exp) { pend = null; throw new Error('Kode kedaluwarsa. Minta kode baru.'); }
  if (pend.tries >= CFG.maxTries) { pend = null; throw new Error('Terlalu banyak percobaan. Minta kode baru.'); }
  pend.tries++;
  if ((await hash(String(code || '').trim(), pend.salt)) !== pend.codeHash) {
    throw new Error('Kode salah. Sisa percobaan: ' + (CFG.maxTries - pend.tries) + '.');
  }
  const p = pend; pend = null; return p;
}

function startSession(u) { auth.session = { uid: u.id, at: Date.now() }; auth._session(); }
/* Jembatan ke Community Center (Supabase): satu kali login di Profil langsung tersambung */
function bridge(detail) {
  window.__rtAuthLast = detail;
  try { window.dispatchEvent(new CustomEvent('rt:auth', { detail: detail })); } catch (e) { /* abaikan */ }
}
let regPw = null; // sandi pendaftaran, hanya di memori sampai akun dibuat
function notify(t, m) { try { RT.notif && RT.notif.push('social', t, m); } catch (e) { /* abaikan */ } }

/* ---------- Metode akun ---------- */
auth.register = async function () { throw new Error('Pendaftaran wajib verifikasi kode email.'); };

auth.startRegister = async function (username, display, email, pw, pw2) {
  username = normUser(username); email = normEmail(email); pw = String(pw || ''); pw2 = String(pw2 || '');
  if (!/^[a-z0-9_.]{3,20}$/.test(username)) throw new Error('Username 3-20 karakter: huruf, angka, titik, atau garis bawah.');
  if (!GMAIL.test(email)) throw new Error('Gunakan alamat Gmail yang valid (contoh: nama@gmail.com).');
  if (pw.length < 6) throw new Error('Kata sandi minimal 6 karakter.');
  if (pw !== pw2) throw new Error('Konfirmasi kata sandi tidak sama.');
  if (auth.users.some(u => u.username === username)) throw new Error('Username sudah dipakai.');
  if (auth.users.some(u => u.email === email)) throw new Error('Email ini sudah terdaftar. Silakan masuk.');
  const salt = newSalt();
  const data = { username: username, displayName: String(display || '').trim() || username, email: email, salt: salt, passHash: await hash(pw, salt) };
  const r = await issue('register', email, data.displayName, data);
  regPw = { email: email, pw: pw };
  return r;
};

auth.finishRegister = async function (code) {
  const p = await checkCode('register', code);
  if (auth.users.some(u => u.username === p.data.username || u.email === p.data.email)) throw new Error('Username atau email sudah terpakai.');
  const u = Object.assign({ id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), bio: '', avatar: '', role: 'user', provider: 'password', emailVerified: true, createdAt: Date.now() }, p.data);
  auth.users.push(u); auth._save(); startSession(u);
  notify('Akun dibuat', 'Selamat datang, @' + u.username + '! Email ' + u.email + ' sudah terverifikasi.');
  if (regPw && regPw.email === u.email) bridge({ type: 'password', email: u.email, password: regPw.pw, username: u.username, displayName: u.displayName });
  regPw = null;
  return u;
};

auth.resendCode = async function () {
  if (!pend) throw new Error('Sesi verifikasi tidak ditemukan. Ulangi dari awal.');
  const wait = CFG.resendSec * 1000 - (Date.now() - pend.sentAt);
  if (wait > 0) throw new Error('Tunggu ' + Math.ceil(wait / 1000) + ' detik sebelum kirim ulang.');
  if (pend.data && pend.data.uid === null) { pend.sentAt = Date.now(); return { sentAt: pend.sentAt }; } // email tidak terdaftar: tampil sama, tidak mengirim apa pun
  return issue(pend.kind, pend.email, pend.name, pend.data);
};

auth.login = async function (ident, pw) {
  ident = normUser(ident);
  const u = auth.users.find(x => x.username === ident || (x.email && x.email === ident));
  if (!u) throw new Error('Akun tidak ditemukan. Daftar menggunakan Gmail dan verifikasi OTP.');
  if (!u.passHash) throw new Error('Akun ini belum memiliki kata sandi. Gunakan pemulihan akun atau hubungi dukungan.');
  if ((await hash(String(pw || ''), u.salt)) !== u.passHash) throw new Error('Kata sandi salah.');
  startSession(u);
  if (u.email) bridge({ type: 'password', email: u.email, password: String(pw || ''), username: u.username, displayName: u.displayName });
  try { RT.xp && RT.xp.award('login', 15, 'Login harian', 1); } catch (e) { /* abaikan */ }
  notify('Berhasil masuk', 'Selamat datang kembali, @' + u.username + '.');
  return u;
};

auth.startReset = async function (email) {
  email = normEmail(email);
  if (!GMAIL.test(email)) throw new Error('Masukkan alamat Gmail yang dipakai saat mendaftar.');
  const u = auth.users.find(x => x.email === email && x.passHash);
  if (!u) { // tampilan sama agar alamat email yang terdaftar tidak bisa ditebak
    pend = { kind: 'reset', email: email, name: '', salt: newSalt(), codeHash: 'x', exp: Date.now() + CFG.codeTtlMin * 60000, tries: 0, sentAt: Date.now(), data: { uid: null } };
    return { sentAt: pend.sentAt };
  }
  return issue('reset', email, u.displayName, { uid: u.id });
};

auth.finishReset = async function (code, newPw) {
  newPw = String(newPw || '');
  if (newPw.length < 6) throw new Error('Kata sandi baru minimal 6 karakter.');
  const p = await checkCode('reset', code);
  const u = auth.users.find(x => x.id === p.data.uid);
  if (!u) throw new Error('Akun tidak ditemukan.');
  u.salt = newSalt(); u.passHash = await hash(newPw, u.salt); auth._save();
  return u;
};

/* Login Google dihapus: pendaftaran dan autentikasi memakai email + OTP Supabase. */

/* ---------- Setelah berhasil masuk ---------- */
let pendingTool = null;
function afterAuth() {
  RT.closeModal();
  try { RT.profile && RT.profile.render(); } catch (e) { /* abaikan */ }
  if (pendingTool && $('#lk-in')) { // masih di tool yang terkunci: langsung buka
    const t = pendingTool; pendingTool = null;
    try { _swap.call(window, t, 1, true); } catch (e) { /* abaikan */ }
  } else { pendingTool = null; const back = RT._authReturn; RT._authReturn = null; RT.nav.go(back || 'profile'); }
}

RT._afterAuth = afterAuth; // dipakai modal Supabase setelah login/verifikasi berhasil
/* ---------- Modal Masuk / Daftar / Lupa sandi ---------- */
RT.authModal = function (mode) {
  const m = RT.modal('<h3 id="am-title"></h3><div class="rt-chip-row" id="am-tabs" style="margin-bottom:14px"></div><div id="am-body"></div>');
  const body = $('#am-body', m), title = $('#am-title', m), tabs = $('#am-tabs', m);
  let timer = null;
  const F = (id, label, ph, type, extra) => '<div class="rt-field"><label class="rt-label" for="' + id + '">' + label + '</label><input class="rt-input" id="' + id + '" type="' + (type || 'text') + '" placeholder="' + ph + '" ' + (extra || '') + '></div>';
  const BTN = (t) => '<button class="rt-btn primary" id="am-go" type="button" style="width:100%">' + t + '</button><p id="am-err" role="alert" style="color:var(--rt-red);font-size:.82rem;margin-top:10px;min-height:1em"></p>';
  const OR = ''; // Metode Google dihapus; autentikasi hanya Gmail + OTP.
  const err = () => $('#am-err', m);
  const note = t => { const e = err(); if (e) { e.style.color = '#9fa3a8'; e.textContent = t; } };
  const run = (btn, fn) => async () => {
    const e = err(); if (e) { e.style.color = 'var(--rt-red)'; e.textContent = ''; }
    btn.disabled = true;
    try { await fn(); } catch (x) { const e2 = err(); if (e2) { e2.style.color = 'var(--rt-red)'; e2.textContent = x.message; } }
    finally { btn.disabled = false; }
  };
  const setTabs = k => {
    tabs.style.display = '';
    tabs.innerHTML = [['login', 'Masuk'], ['register', 'Daftar'], ['forgot', 'Lupa sandi']].map(a => '<button type="button" class="rt-chip' + (a[0] === k ? ' active' : '') + '" data-m="' + a[0] + '">' + a[1] + '</button>').join('');
    $$('.rt-chip', tabs).forEach(c => c.onclick = () => show(c.dataset.m));
  };
  const enter = () => $$('input', body).forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') { const b = $('#am-go', body); if (b) b.click(); } }));

  /* Layar kode verifikasi (dipakai untuk daftar & atur ulang sandi) */
  const codeView = (ctx, titleText, extraFields, btnText, onSubmit, backTo) => {
    title.textContent = titleText; tabs.style.display = 'none';
    body.innerHTML = '<p style="color:var(--rt-muted);font-size:.86rem;margin-bottom:12px">Kami mengirim kode 6 digit ke <b>' + esc(ctx.email) + '</b>. Cek kotak masuk atau folder spam. Kode berlaku ' + CFG.codeTtlMin + ' menit.</p>' +
      (ctx.dev ? '<p style="font-size:.8rem;margin-bottom:10px;color:#c0c3c7">Mode uji, kode Anda: <b>' + esc(ctx.dev) + '</b></p>' : '') +
      F('am-code', 'Kode verifikasi', '123456', 'text', 'inputmode="numeric" maxlength="6" autocomplete="one-time-code" style="letter-spacing:.35em;text-align:center;font-size:1.2rem"') +
      (extraFields || '') + BTN(btnText) +
      '<div style="display:flex;justify-content:space-between;gap:8px;margin-top:4px"><button class="rt-btn ghost" id="am-resend" type="button">Kirim ulang</button><button class="rt-btn ghost" id="am-back" type="button">Ubah email</button></div>';
    enter();
    const go = $('#am-go', body), rs = $('#am-resend', body);
    let sent = ctx.sentAt || Date.now();
    const tick = () => { const left = Math.ceil(CFG.resendSec - (Date.now() - sent) / 1000); rs.disabled = left > 0; rs.textContent = left > 0 ? 'Kirim ulang (' + left + ')' : 'Kirim ulang'; if (left <= 0) clearInterval(timer); };
    tick(); timer = setInterval(tick, 1000);
    go.onclick = run(go, onSubmit);
    const doResend = run(rs, async () => {
      const r = await auth.resendCode(); sent = r.sentAt || Date.now();
      clearInterval(timer); timer = setInterval(tick, 1000);
      note(r.dev ? 'Mode uji, kode baru: ' + r.dev : 'Kode baru sudah dikirim.');
    });
    rs.onclick = async () => { await doResend(); tick(); };
    $('#am-back', body).onclick = () => show(backTo);
  };

  function show(k, ctx) {
    clearInterval(timer);
    if (k === 'login') {
      title.textContent = 'Masuk Akun'; setTabs('login');
      body.innerHTML = F('am-id', 'Username atau email', 'username / nama@gmail.com') + F('am-pw', 'Kata sandi', '••••••••', 'password') + BTN('Masuk') + OR;
      enter();
      const go = $('#am-go', body);
      go.onclick = run(go, async () => { await auth.login($('#am-id', m).value, $('#am-pw', m).value); afterAuth(); });
    } else if (k === 'register') {
      title.textContent = 'Buat Akun Baru'; setTabs('register');
      body.innerHTML = F('am-user', 'Username', 'mis. ryntax_warrior') + F('am-name', 'Nama tampil', 'Nama yang ditampilkan') + F('am-mail', 'Email Gmail', 'nama@gmail.com', 'email', 'autocomplete="email"') + F('am-pw', 'Kata sandi', 'Min. 6 karakter', 'password') + F('am-pw2', 'Ulangi sandi', '', 'password') + BTN('Kirim kode verifikasi') + OR;
      enter();
      const go = $('#am-go', body);
      go.onclick = run(go, async () => {
        const email = $('#am-mail', m).value;
        const r = await auth.startRegister($('#am-user', m).value, $('#am-name', m).value, email, $('#am-pw', m).value, $('#am-pw2', m).value);
        show('verify', { email: normEmail(email), dev: r.dev, sentAt: r.sentAt });
      });
    } else if (k === 'verify') {
      codeView(ctx, 'Verifikasi Email', '', 'Verifikasi & buat akun', async () => { await auth.finishRegister($('#am-code', m).value); afterAuth(); }, 'register');
    } else if (k === 'forgot') {
      title.textContent = 'Atur Ulang Sandi'; setTabs('forgot');
      body.innerHTML = F('am-mail', 'Email Gmail akun Anda', 'nama@gmail.com', 'email') + BTN('Kirim kode') +
        '<p style="color:var(--rt-faint);font-size:.76rem">Masukkan Gmail terdaftar untuk menerima instruksi pemulihan kata sandi.</p>';
      enter();
      const go = $('#am-go', body);
      go.onclick = run(go, async () => {
        const email = $('#am-mail', m).value; const r = await auth.startReset(email);
        show('reset', { email: normEmail(email), dev: r.dev, sentAt: r.sentAt });
      });
    } else if (k === 'reset') {
      codeView(ctx, 'Atur Ulang Sandi', F('am-npw', 'Kata sandi baru', 'Min. 6 karakter', 'password'), 'Simpan sandi baru', async () => {
        await auth.finishReset($('#am-code', m).value, $('#am-npw', m).value);
        show('login'); note('Sandi diperbarui. Silakan masuk.');
      }, 'forgot');
    }
  }
  show(mode === 'register' || mode === 'forgot' ? mode : 'login');
};

/* ---------- Tools wajib akun ---------- */
const isLocked = tool => {
  if (!CFG.gateTools || !tool || auth.me()) return false;
  const reg = (window.tools || []).find(t => t.id === tool.id);
  if (!reg) return false;                                     // bukan tool terdaftar (mis. game arcade)
  if (reg.catLabel === 'Games' && !CFG.gateGames) return false;
  return true;
};
window.RT_AUTH_LOCKED = isLocked;

function showLock(tool) {
  const h = document.getElementById('tool-dynamic-content'); if (!h) return;
  try { mountToken++; } catch (e) { /* abaikan */ }
  h.removeAttribute('data-real'); h.classList.remove('swap-out', 'swap-in');
  document.body.classList.remove('ft-wide');
  h.innerHTML = '<div class="rt-card" style="text-align:center;padding:28px 18px"><div style="font-size:2.2rem" aria-hidden="true">🔒</div>' +
    '<h3 style="font-weight:800;margin:8px 0 6px">Masuk untuk memakai tool ini</h3>' +
    '<p style="color:var(--rt-muted);font-size:.88rem;margin-bottom:16px">Buat akun gratis menggunakan Gmail dan verifikasi kode OTP.</p>' +
    '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button class="rt-btn primary" id="lk-in" type="button">Masuk</button><button class="rt-btn" id="lk-up" type="button">Daftar</button></div></div>';
  const ask = mode => { pendingTool = tool; RT.authModal(mode); };
  $('#lk-in', h).onclick = () => ask('login');
  $('#lk-up', h).onclick = () => ask('register');
  ask('login');
}

const _swap = window.swapMount;
if (typeof _swap === 'function') {
  window.swapMount = function (tool) {
    if (isLocked(tool)) { showLock(tool); return; }
    return _swap.apply(this, arguments);
  };
}
})();
} catch (e) { console.error('[fitur blok 13]', e); }
