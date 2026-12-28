/* =====================================================================
   TOOLS MEDIA TERPISAH — Pinterest, Komik (Manga)
   Masing-masing adalah tool sendiri (kartu sendiri di beranda, tidak lagi
   ditumpuk). Donghua ada di app.js (id 'ryntax-drama').
   Dimuat setelah js/app.js dan sebelum js/tools-baru.js & js/fitur.js.
   Memakai helper app: Util, esc, store, setSt, ENDPOINTS, registerTool.
   ===================================================================== */
(function () {
'use strict';

/* ---------- gaya bersama ---------- */
function css() {
  if (document.getElementById('rxm-css')) return;
  const st = document.createElement('style'); st.id = 'rxm-css';
  st.textContent = `
.rxm-tabs{display:flex;gap:4px;padding:4px;border:2px solid var(--line);border-radius:12px;background:var(--field);margin-bottom:12px;overflow-x:auto}
.rxm-tab{flex:1;min-width:max-content;border:0;background:transparent;color:inherit;padding:9px 12px;border-radius:9px;font-weight:800;font-size:.88rem;cursor:pointer;white-space:nowrap}
.rxm-tab.on{background:var(--ink);color:var(--surface)}
.rxm-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.rxm-chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
.rxm-grid{display:grid;gap:12px;grid-template-columns:repeat(2,minmax(0,1fr));margin-top:12px}
@media(min-width:720px){.rxm-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(min-width:1000px){.rxm-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
.rxm-card{background:var(--surface);border:2.5px solid var(--line);border-radius:10px;box-shadow:3px 3px 0 var(--line);padding:8px;text-align:left;color:inherit;cursor:pointer;display:block;width:100%}
.rxm-card:active{transform:translate(2px,2px);box-shadow:1px 1px 0 var(--line)}
.rxm-thumb{width:100%;aspect-ratio:4/3;object-fit:cover;border:2px solid var(--line);border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:2.2rem;color:#111;background:#ffe14d}
.rxm-cover{aspect-ratio:3/4}
.rxm-ct{display:block;font-weight:800;font-size:.86rem;line-height:1.25;margin-top:8px;word-break:break-word}
.rxm-cd{display:block;font-size:.74rem;opacity:.7;margin-top:2px}
.rxm-box{background:var(--surface);border:2.5px solid var(--line);border-radius:10px;box-shadow:3.5px 3.5px 0 var(--line);padding:14px;margin-top:12px}
.rxm-h{font-weight:900;font-size:1.05rem;margin-bottom:8px}
.rxm-empty{border:2px dashed var(--line);border-radius:10px;padding:26px 14px;text-align:center;margin-top:12px;opacity:.85}
.rxm-sk{height:150px;border-radius:10px;background:linear-gradient(90deg,rgba(127,127,127,.15),rgba(127,127,127,.3),rgba(127,127,127,.15));background-size:200% 100%;animation:rxmsk 1.1s infinite linear}
@keyframes rxmsk{to{background-position:-200% 0}}
.rxm-ing{display:flex;gap:8px;align-items:flex-start;padding:6px 0;border-bottom:1px dashed rgba(127,127,127,.35);cursor:pointer;font-size:.92rem}
.rxm-ing input{margin-top:3px;width:18px;height:18px;flex:none}
.rxm-ing.done span{text-decoration:line-through;opacity:.5}
.rxm-step{display:flex;gap:10px;padding:8px 0;font-size:.92rem;line-height:1.5}
.rxm-step b.n{flex:none;width:26px;height:26px;border-radius:50%;background:var(--ink);color:var(--surface);display:flex;align-items:center;justify-content:center;font-size:.8rem}
.rxm-cook{text-align:center;padding:10px 4px}
.rxm-cook .rxm-big{font-size:1.25rem;line-height:1.6;font-weight:700;min-height:8em;display:flex;align-items:center;justify-content:center}
.rxm-bar{height:8px;border-radius:99px;background:rgba(127,127,127,.25);overflow:hidden}
.rxm-bar i{display:block;height:100%;background:#1f8a4c;transition:width .25s}
.rxm-masonry{column-count:2;column-gap:10px;margin-top:12px}
@media(min-width:720px){.rxm-masonry{column-count:3}}
@media(min-width:1000px){.rxm-masonry{column-count:4}}
.rxm-pin{break-inside:avoid;margin:0 0 10px;padding:0;overflow:hidden;position:relative}
.rxm-pin img{width:100%;display:block;min-height:90px;background:rgba(127,127,127,.2)}
.rxm-pin .cap{padding:6px 8px;font-size:.76rem;font-weight:700;line-height:1.25}
.rxm-pin .sv{position:absolute;top:6px;right:6px;border:2px solid var(--line);background:var(--surface);color:inherit;border-radius:99px;width:32px;height:32px;font-size:1rem;cursor:pointer}
.rxm-lb{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.88);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:12px;gap:10px}
.rxm-lb img{max-width:100%;max-height:70vh;object-fit:contain;border-radius:8px;background:#222}
.rxm-lb .cap{color:#fff;font-weight:700;text-align:center;max-width:640px;font-size:.9rem}
.rxm-lb .btns{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
.rxm-lb .btn{color:#111}
.rxm-bar2{position:sticky;top:0;z-index:5;background:var(--surface);border:2.5px solid var(--line);border-radius:10px;padding:8px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;justify-content:space-between}
.rxm-page{width:100%;max-width:760px;display:block;margin:0 auto;border:2px solid var(--line);background:#222;min-height:200px}
.rxm-pages{display:grid;gap:6px;margin-top:12px;justify-items:center}
.rxm-pages.fit img{max-width:100%}
.rxm-note{font-size:.78rem;opacity:.75;margin-top:10px;line-height:1.45}
.rxm-ban{border:2px solid #b86b00;background:rgba(255,200,60,.18);border-radius:8px;padding:8px 10px;font-size:.8rem;margin-top:10px}
`;
  document.head.appendChild(st);
}

/* ---------- helper ---------- */
const $ = (s, r) => Util.$(s, r);
const $$ = (s, r) => Util.$$(s, r);
async function getJson(url) {
  const r = await fetch(url, { headers: { Accept: 'application/json' }, signal: (window.AbortSignal && AbortSignal.timeout) ? AbortSignal.timeout(25000) : undefined });
  if (!r.ok) { let m = ''; try { const j = await r.json(); m = j.message || j.error || ''; } catch (e) { /* abaikan */ } throw new Error(m || ('HTTP ' + r.status)); }
  return r.json();
}
const qs = o => new URLSearchParams(o).toString();
const okImg = u => /^https:\/\//.test(u || '');
const sk = n => Array.from({ length: n }, () => '<div class="rxm-sk rx-skel"></div>').join('');
function tabs(root, list, onPick) {
  const bar = document.createElement('div'); bar.className = 'rxm-tabs'; bar.setAttribute('role', 'tablist');
  bar.innerHTML = list.map((t, i) => '<button type="button" class="rxm-tab' + (i ? '' : ' on') + '" data-t="' + t[0] + '" role="tab">' + t[1] + '</button>').join('');
  root.appendChild(bar);
  $$('.rxm-tab', bar).forEach(b => b.addEventListener('click', () => { $$('.rxm-tab', bar).forEach(x => x.classList.toggle('on', x === b)); onPick(b.dataset.t); }));
  return { bar, set(label, k) { const b = $('[data-t="' + k + '"]', bar); if (b) b.innerHTML = label; } };
}
async function dlBlob(url, name) {
  try {
    const src = ENDPOINTS.proxy ? ENDPOINTS.proxy + encodeURIComponent(url) : url;
    const r = await fetch(src); if (!r.ok) throw 0;
    const b = await r.blob(), a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000); return true;
  } catch (e) { window.open(url, '_blank', 'noopener,noreferrer'); return false; }
}

/* 1) RIXALYS RESEP KOKI dipindah ke js/rx-koki.js */

/* =====================================================================
   2) RIXALYS PINTEREST
   ===================================================================== */
registerTool({
  id: 'ryntax-pinterest', name: 'Rixalys Pinterest', category: 'Media',
  description: 'Cari gambar inspirasi, lihat ukuran besar, unduh, dan simpan ke koleksi pribadi.',
  keywords: 'pinterest gambar foto inspirasi cari pin wallpaper aesthetic unduh koleksi simpan',
  icon: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M10 17l-1 4"/>',
  mount(root) {
    css();
    const CK = 'rx-pin-col', HK = 'rx-pin-hist';
    let col = store.get(CK, []), hist = store.get(HK, []), items = [], tab = 'cari', q = '', pinAlt = false;
    const QUICK = ['wallpaper aesthetic', 'desain kamar', 'outfit', 'kuliner', 'anime', 'tato', 'logo', 'tanaman hias'];
    root.innerHTML = '<div id="pn-tabs"></div><div id="pn-main"></div>';
    const T = tabs($('#pn-tabs', root), [['cari', '🔍 Cari'], ['col', '📌 Koleksi']], k => { tab = k; view(); });
    const M = $('#pn-main', root);
    const inCol = it => col.some(c => c.url === it.url);
    const saveCol = () => { store.set(CK, col); T.set('📌 Koleksi' + (col.length ? ' (' + col.length + ')' : ''), 'col'); };
    saveCol();
    function toggle(it) { if (inCol(it)) col = col.filter(c => c.url !== it.url); else col.unshift({ title: it.title, desc: it.desc, thumb: it.thumb, full: it.full || it.thumb, url: it.url, src: it.src }); saveCol(); }

    function masonry(list) {
      return '<div class="rxm-masonry">' + list.map((it, i) => '<figure class="rxm-card rxm-pin" data-i="' + i + '"><img src="' + esc(it.thumb) + '" alt="' + esc(it.title) + '" loading="lazy" referrerpolicy="no-referrer"><button type="button" class="sv" data-s="' + i + '" aria-label="Simpan ke koleksi">' + (inCol(it) ? '📌' : '＋') + '</button>' +
        '<figcaption class="cap">' + esc(it.title) + (it.desc ? '<span class="rxm-cd">' + esc(it.desc) + '</span>' : '') + '</figcaption></figure>').join('') + '</div>';
    }
    function bind(list, reRender) {
      $$('.rxm-pin', M).forEach(f => f.addEventListener('click', e => {
        const i = +f.dataset.i; if (e.target.closest('.sv')) { toggle(list[i]); reRender(); return; } lightbox(list, i, reRender);
      }));
      $$('img', M).forEach(im => im.addEventListener('error', () => { const f = im.closest('.rxm-pin'); if (f) f.style.display = 'none'; }, { once: true }));
    }
    function view() {
      if (tab === 'col') {
        M.innerHTML = col.length ? '<p class="rxm-note">' + col.length + ' pin tersimpan di perangkat ini.</p>' + masonry(col) + '<div class="mt-3"><button id="pn-clr" class="btn" type="button">Kosongkan koleksi</button></div>' : '<div class="rxm-empty">Koleksi kosong.<br>Tekan <b>＋</b> pada gambar untuk menyimpan.</div>';
        bind(col, view); const c = $('#pn-clr', M); if (c) c.addEventListener('click', () => { if (confirm('Hapus semua pin dari koleksi?')) { col = []; saveCol(); view(); } });
        return;
      }
      M.innerHTML = '<div class="rxm-row"><input id="pn-q" class="field" style="flex:1;min-width:0" placeholder="Cari gambar, mis. wallpaper aesthetic" autocomplete="off" enterkeyhint="search" value="' + esc(q) + '"><button id="pn-go" class="btn btn-primary" type="button">Cari</button></div>' +
        '<div class="rxm-chips">' + QUICK.map(x => '<button type="button" class="chip" data-q="' + x + '">' + x + '</button>').join('') + '</div>' +
        '<div class="rxm-chips" id="pn-h">' + hist.map(h => '<button type="button" class="chip" data-q="' + esc(h) + '" style="opacity:.8">🕘 ' + esc(h) + '</button>').join('') + '</div>' +
        '<p id="pn-st" class="text-sm mt-3 font-semibold" aria-live="polite"></p><div id="pn-out"></div>';
      $('#pn-go', M).addEventListener('click', () => run($('#pn-q', M).value));
      $('#pn-q', M).addEventListener('keydown', e => { if (e.key === 'Enter') run(e.target.value); });
      $$('[data-q]', M).forEach(b => b.addEventListener('click', () => { $('#pn-q', M).value = b.dataset.q; run(b.dataset.q); }));
      if (items.length) paint();
    }
    function paint() { const out = $('#pn-out', M); if (!out) return; out.innerHTML = (pinAlt ? '<div class="rxm-ban">Menampilkan gambar berlisensi terbuka (Openverse) karena Pinterest tidak merespons.</div>' : '') + masonry(items); bind(items, paint); }
    async function run(text) {
      text = String(text || '').trim(); const st = $('#pn-st', M), out = $('#pn-out', M);
      if (!text) { setSt(st, 'Masukkan kata kunci.', '#d93a3a'); return; }
      q = text; hist = [text].concat(hist.filter(h => h !== text)).slice(0, 6); store.set(HK, hist);
      out.innerHTML = '<div class="rxm-masonry">' + [150, 220, 180, 260, 200, 150].map(h => '<div class="rxm-sk rx-skel" style="height:' + h + 'px;margin-bottom:10px"></div>').join('') + '</div>'; setSt(st, 'Mencari…');
      try {
        const d = await getJson(ENDPOINTS.pinterest + '?q=' + encodeURIComponent(text));
        items = (Array.isArray(d) ? d : (d.results || [])).filter(x => okImg(x.thumb));
        const alt = items.length && items.every(x => x.src === 'openverse');
        setSt(st, items.length ? items.length + ' gambar.' : 'Tidak ada hasil. Coba kata kunci lain.', items.length ? '#1f8a4c' : '#b86b00');
        const draw = () => { out.innerHTML = (alt ? '<div class="rxm-ban">Pinterest sedang tidak merespons dari server, jadi yang tampil adalah gambar berlisensi terbuka (Openverse). Tombol “Buka” mengarah ke sumber aslinya.</div>' : '') + (items.length ? masonry(items) : '<div class="rxm-empty">Tidak ada gambar.</div>'); bind(items, draw); };
        pinAlt = alt; draw();
        const h = $('#pn-h', M); if (h) h.innerHTML = hist.map(x => '<button type="button" class="chip" data-q="' + esc(x) + '" style="opacity:.8">🕘 ' + esc(x) + '</button>').join('');
        $$('#pn-h [data-q]', M).forEach(b => b.addEventListener('click', () => { $('#pn-q', M).value = b.dataset.q; run(b.dataset.q); }));
      } catch (e) {
        out.innerHTML = '<div class="rxm-empty">Gagal mengambil gambar.<br><span class="text-xs">' + esc(e.message) + '</span><br><a class="btn mt-3 inline-block" target="_blank" rel="noopener noreferrer" href="https://www.pinterest.com/search/pins/?q=' + encodeURIComponent(text) + '">Cari langsung di Pinterest</a></div>';
        setSt(st, 'Gagal: ' + e.message, '#d93a3a');
      }
    }

    /* ----- lightbox ----- */
    function lightbox(list, i, after) {
      const lb = document.createElement('div'); lb.className = 'rxm-lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true');
      const close = () => { document.removeEventListener('keydown', key); lb.remove(); if (after) after(); };
      function key(e) { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); }
      function go(d) { const n = i + d; if (n >= 0 && n < list.length) { i = n; paint(); } }
      function paint() {
        const it = list[i], full = okImg(it.full) ? it.full : it.thumb;
        lb.innerHTML = '<img src="' + esc(full) + '" alt="' + esc(it.title) + '" referrerpolicy="no-referrer"><div class="cap">' + esc(it.title) + (it.desc ? ' · ' + esc(it.desc) : '') + '</div><div class="btns"><button class="btn" data-a="prev"' + (i ? '' : ' disabled') + '>←</button><button class="btn" data-a="save">' + (inCol(it) ? '📌 Tersimpan' : '＋ Simpan') + '</button><button class="btn" data-a="dl">⬇ Unduh</button><button class="btn" data-a="copy">🔗 Salin tautan</button>' + (/^https?:\/\//.test(it.url || '') ? '<a class="btn" target="_blank" rel="noopener noreferrer" href="' + esc(it.url) + '">Buka ↗</a>' : '') + '<button class="btn" data-a="next"' + (i < list.length - 1 ? '' : ' disabled') + '>→</button><button class="btn" data-a="x">✕</button></div>';
        const im = $('img', lb); im.addEventListener('error', () => { if (im.src !== it.thumb && okImg(it.thumb)) im.src = it.thumb; }, { once: true });
        $$('[data-a]', lb).forEach(b => b.addEventListener('click', async () => {
          const a = b.dataset.a;
          if (a === 'x') close(); else if (a === 'prev') go(-1); else if (a === 'next') go(1);
          else if (a === 'save') { toggle(it); paint(); }
          else if (a === 'copy') Util.copy(it.url || full);
          else if (a === 'dl') { b.textContent = '…'; const ext = (/\.(jpe?g|png|webp|gif)(?:$|\?)/i.exec(full) || [0, 'jpg'])[1].toLowerCase(); await dlBlob(full, 'ryntax-pin-' + (it.title || 'gambar').replace(/[^\w]+/g, '-').slice(0, 30) + '.' + ext); b.textContent = '⬇ Unduh'; }
        }));
      }
      lb.addEventListener('click', e => { if (e.target === lb) close(); });
      document.addEventListener('keydown', key); document.body.appendChild(lb); paint();
    }
    view();
  }
});

/* =====================================================================
   3) RIXALYS KOMIK (MangaDex)
   ===================================================================== */
registerTool({
  id: 'ryntax-manga', name: 'Rixalys Komik', category: 'Media', badge: 'BARU',
  description: 'Baca komik, manga & manhwa (sub Indonesia/Inggris) dengan pembaca vertikal, riwayat baca, dan favorit.',
  keywords: 'komik manga manhwa webtoon baca chapter reader mangadex favorit riwayat lanjut baca comic',
  icon: '<path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"/>',
  mount(root) {
    css();
    const FK = 'rx-komik-fav', HK = 'rx-komik-hist', SK = 'rx-komik-set';
    let fav = store.get(FK, []), hist = store.get(HK, {}), set = Object.assign({ saver: false, lang: 'all', desc: false }, store.get(SK, {}));
    let tab = 'jelajah', list = [], q = '', manga = null, chs = [], idx = 0;
    root.innerHTML = '<div id="km-tabs"></div><div id="km-main"></div>';
    const T = tabs($('#km-tabs', root), [['jelajah', '🔍 Jelajah'], ['fav', '♥ Favorit'], ['riwayat', '🕘 Riwayat']], k => { tab = k; manga = null; view(); });
    const M = $('#km-main', root);
    const isFav = m => fav.some(f => f.id === m.id);
    const saveFav = () => { store.set(FK, fav); T.set('♥ Favorit' + (fav.length ? ' (' + fav.length + ')' : ''), 'fav'); };
    const saveHist = () => store.set(HK, hist);
    saveFav();
    const COLS = ['#FFE14D', '#FF8AD1', '#9ADBFF', '#A8F0C6'];
    const api = p => { if (!ENDPOINTS.manga) return Promise.reject(new Error('sumber komik belum diatur')); return getJson(ENDPOINTS.manga + '?' + qs(p)); };

    function grid(arr) {
      return '<div class="rxm-grid">' + arr.map((m, i) => '<button type="button" class="rxm-card" data-i="' + i + '">' + (okImg(m.thumb) ? '<img class="rxm-thumb rxm-cover" src="' + esc(m.thumb) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '<div class="rxm-thumb rxm-cover" style="background:' + COLS[i % 4] + '">📖</div>') +
        '<span class="rxm-ct">' + esc(m.title) + '</span>' + (m.desc ? '<span class="rxm-cd">' + esc(m.desc) + '</span>' : '') + (hist[m.id] ? '<span class="rxm-cd">▶ ' + esc(hist[m.id].name || '') + '</span>' : '') + '</button>').join('') + '</div>';
    }
    function bindGrid(arr) { $$('.rxm-card', M).forEach(b => b.addEventListener('click', () => openManga(arr[+b.dataset.i]))); }

    function view() {
      if (manga) return;
      if (tab === 'fav') { M.innerHTML = fav.length ? grid(fav) : '<div class="rxm-empty">Belum ada komik favorit.<br>Buka komik lalu tekan <b>♡ Favorit</b>.</div>'; bindGrid(fav); return; }
      if (tab === 'riwayat') {
        const arr = Object.keys(hist).map(id => Object.assign({ id }, hist[id])).sort((a, b) => b.ts - a.ts);
        M.innerHTML = arr.length ? '<div class="rxm-row" style="justify-content:space-between"><span class="rxm-note">Lanjutkan dari chapter terakhir.</span><button id="km-clr" class="btn" type="button">Hapus riwayat</button></div>' + grid(arr.map(a => ({ id: a.id, title: a.title, thumb: a.thumb, desc: '' }))) : '<div class="rxm-empty">Riwayat bacaan kosong.</div>';
        bindGrid(arr); const c = $('#km-clr', M); if (c) c.addEventListener('click', () => { hist = {}; saveHist(); view(); }); return;
      }
      M.innerHTML = '<div class="rxm-row"><input id="km-q" class="field" style="flex:1;min-width:0" placeholder="Cari judul komik / manga / manhwa" autocomplete="off" enterkeyhint="search" value="' + esc(q) + '"><button id="km-go" class="btn btn-primary" type="button">Cari</button></div>' +
        '<div class="rxm-chips">' + ['Solo Leveling', 'One Piece', 'Naruto', 'Jujutsu Kaisen', 'Tower of God', 'Doraemon', 'Kimetsu no Yaiba'].map(x => '<button type="button" class="chip" data-q="' + x + '">' + x + '</button>').join('') + '</div>' +
        '<p id="km-st" class="text-sm mt-3 font-semibold" aria-live="polite"></p><div id="km-out"></div><p class="rxm-note">Sumber: MangaDex (API resmi, konten dari penerjemah komunitas). Dukung kreator dengan membeli karya aslinya.</p>';
      $('#km-go', M).addEventListener('click', () => search($('#km-q', M).value));
      $('#km-q', M).addEventListener('keydown', e => { if (e.key === 'Enter') search(e.target.value); });
      $$('[data-q]', M).forEach(b => b.addEventListener('click', () => { $('#km-q', M).value = b.dataset.q; search(b.dataset.q); }));
      if (list.length) { $('#km-out', M).innerHTML = grid(list); bindGrid(list); } else search(q);
    }
    async function search(text) {
      q = String(text || '').trim(); const st = $('#km-st', M), out = $('#km-out', M);
      out.innerHTML = '<div class="rxm-grid">' + sk(6) + '</div>'; setSt(st, q ? 'Mencari…' : 'Memuat komik populer…');
      try {
        list = await api({ q }); if (!Array.isArray(list)) list = [];
        setSt(st, list.length ? (q ? list.length + ' judul.' : 'Komik terpopuler.') : 'Tidak ada judul yang cocok.', list.length ? '#1f8a4c' : '#b86b00');
        out.innerHTML = list.length ? grid(list) : '<div class="rxm-empty">Tidak ada hasil. Coba judul lain (bahasa Inggris/Jepang romaji).</div>'; bindGrid(list);
      } catch (e) { out.innerHTML = '<div class="rxm-empty">Gagal memuat dari sumber.<br><span class="text-xs">' + esc(e.message) + '</span><br><button id="km-re" class="btn mt-3" type="button">Coba lagi</button></div>'; setSt(st, '', ''); $('#km-re', M).addEventListener('click', () => search(q)); }
    }

    /* ----- detail & daftar chapter ----- */
    async function openManga(m) {
      manga = m; M.innerHTML = '<div class="rxm-grid">' + sk(3) + '</div>'; window.scrollTo(0, 0);
      try { chs = (await api({ id: m.id })).chapters || []; } catch (e) { M.innerHTML = '<div class="rxm-empty">Gagal memuat chapter.<br><span class="text-xs">' + esc(e.message) + '</span></div><div class="mt-3"><button id="km-b" class="btn" type="button">← Kembali</button></div>'; $('#km-b', M).addEventListener('click', closeManga); return; }
      chapterList();
    }
    function closeManga() { manga = null; view(); }
    const langOf = c => (/\[(\w+)\]\s*$/.exec(c.name) || [0, ''])[1];
    const near = (i, d) => { let j = i + d; while (chs[j] && set.lang !== 'all' && langOf(chs[j]).toLowerCase() !== set.lang) j += d; return chs[j] ? j : -1; };
    function chapterList() {
      const m = manga, h = hist[m.id];
      let arr = chs.map((c, i) => ({ c, i })).filter(o => set.lang === 'all' || langOf(o.c).toLowerCase() === set.lang);
      if (set.desc) arr = arr.slice().reverse();
      M.innerHTML = '<div class="rxm-row" style="justify-content:space-between"><button id="km-b" class="btn" type="button">← Kembali</button><button id="km-f" class="btn' + (isFav(m) ? ' btn-primary' : '') + '" type="button">' + (isFav(m) ? '♥ Favorit' : '♡ Favorit') + '</button></div>' +
        '<div class="rxm-box"><div class="rxm-row" style="flex-wrap:nowrap;align-items:flex-start">' + (okImg(m.thumb) ? '<img src="' + esc(m.thumb) + '" alt="" referrerpolicy="no-referrer" style="width:96px;flex:none;border:2px solid var(--line);border-radius:6px">' : '') +
        '<div style="min-width:0"><h3 style="font-weight:900;font-size:1.2rem;line-height:1.25">' + esc(m.title) + '</h3><p class="muted text-sm">' + esc(m.desc || '') + '</p><p class="muted text-sm">' + chs.length + ' chapter</p>' +
        (chs.length ? '<div class="rxm-row mt-2"><button id="km-read" class="btn btn-primary" type="button">' + (h ? '▶ Lanjut: ' + esc(h.name) : '▶ Mulai baca') + '</button></div>' : '') + '</div></div></div>' +
        '<div class="rxm-box"><div class="rxm-row" style="justify-content:space-between"><div class="rxm-h" style="margin:0">Chapter</div><div class="rxm-row">' +
        '<select id="km-l" class="field" style="width:auto;padding:.3rem .5rem" aria-label="Bahasa"><option value="all">Semua bahasa</option><option value="id">Indonesia</option><option value="en">English</option></select>' +
        '<button id="km-o" class="chip" type="button">' + (set.desc ? '↓ Terbaru' : '↑ Terlama') + '</button></div></div>' +
        '<div id="km-c" class="mt-2" style="display:grid;gap:6px;max-height:60vh;overflow:auto">' + (arr.length ? arr.map(o => '<button type="button" class="btn" data-ch="' + o.i + '" style="text-align:left;' + (h && h.idx === o.i ? 'background:var(--ink);color:var(--surface)' : '') + '">' + esc(o.c.name) + '</button>').join('') : '<div class="rxm-empty">Tidak ada chapter untuk bahasa ini.</div>') + '</div></div>';
      $('#km-l', M).value = set.lang;
      $('#km-b', M).addEventListener('click', closeManga);
      $('#km-f', M).addEventListener('click', () => { if (isFav(m)) fav = fav.filter(f => f.id !== m.id); else fav.unshift({ id: m.id, title: m.title, thumb: m.thumb || '', desc: m.desc || '' }); saveFav(); chapterList(); });
      $('#km-l', M).addEventListener('change', e => { set.lang = e.target.value; store.set(SK, set); chapterList(); });
      $('#km-o', M).addEventListener('click', () => { set.desc = !set.desc; store.set(SK, set); chapterList(); });
      const rd = $('#km-read', M); if (rd) rd.addEventListener('click', () => { let i = h && chs[h.idx] && h.chId === chs[h.idx].id ? h.idx : arr[0].i; if (!h) i = (set.desc ? arr[arr.length - 1] : arr[0]).i; read(i); });
      $$('[data-ch]', M).forEach(b => b.addEventListener('click', () => read(+b.dataset.ch)));
    }

    /* ----- pembaca ----- */
    async function read(i) {
      if (!chs[i]) return; idx = i; const c = chs[i], m = manga;
      hist[m.id] = { title: m.title, thumb: m.thumb || '', chId: c.id, name: c.name, idx: i, ts: Date.now() }; saveHist();
      M.innerHTML = '<div class="rxm-bar2"><button class="btn" id="rk-l" type="button">← Daftar</button><b class="text-sm" style="flex:1;min-width:0;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(c.name) + '</b></div><div class="rxm-pages">' + sk(3) + '</div>';
      $('#rk-l', M).addEventListener('click', chapterList); window.scrollTo(0, 0);
      let pages = [];
      try { pages = (await api({ chapter: c.id, saver: set.saver ? 1 : 0 })).pages || []; }
      catch (e) { M.innerHTML = '<div class="rxm-empty">Gagal memuat halaman.<br><span class="text-xs">' + esc(e.message) + '</span><br><button id="rk-re" class="btn mt-3" type="button">Coba lagi</button> <button id="rk-l2" class="btn mt-3" type="button">← Daftar</button></div>'; $('#rk-re', M).addEventListener('click', () => read(i)); $('#rk-l2', M).addEventListener('click', chapterList); return; }
      if (idx !== i) return;
      const nav = '<div class="rxm-row" style="justify-content:center;margin:14px 0"><button class="btn" data-n="-1"' + (chs[i - 1] ? '' : ' disabled') + '>← Sebelumnya</button><button class="btn btn-primary" data-n="1"' + (chs[i + 1] ? '' : ' disabled') + '>Berikutnya →</button></div>';
      M.innerHTML = '<div class="rxm-bar2"><button class="btn" id="rk-l" type="button">← Daftar</button><b class="text-sm" style="flex:1;min-width:0;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(m.title) + ' · ' + esc(c.name) + '</b>' +
        '<label class="text-xs" style="display:flex;gap:4px;align-items:center;cursor:pointer"><input type="checkbox" id="rk-s"' + (set.saver ? ' checked' : '') + '> Hemat data</label></div>' +
        (pages.length ? '<div class="rxm-pages fit">' + pages.map((u, n) => '<img class="rxm-page" data-p="' + n + '" src="' + esc(u) + '" alt="Halaman ' + (n + 1) + '" loading="lazy" referrerpolicy="no-referrer">').join('') + '</div>' : '<div class="rxm-empty">Chapter ini tidak punya halaman yang bisa dibaca di sini.</div>') + nav;
      $('#rk-l', M).addEventListener('click', chapterList);
      $('#rk-s', M).addEventListener('change', e => { set.saver = e.target.checked; store.set(SK, set); read(i); });
      $$('[data-n]', M).forEach(b => b.addEventListener('click', () => { const j = near(i, +b.dataset.n); if (j >= 0) read(j); }));
      $$('.rxm-page', M).forEach(im => im.addEventListener('error', () => { if (im.dataset.r) return; im.dataset.r = '1'; const u = im.src; setTimeout(() => { im.src = u; }, 1200); }));
      readKeys();
    }
    let keyFn = null;
    function readKeys() {
      if (keyFn) document.removeEventListener('keydown', keyFn);
      keyFn = e => {
        if (!root.isConnected) { document.removeEventListener('keydown', keyFn); return; }
        if (!$('.rxm-pages', M) || /INPUT|SELECT|TEXTAREA/.test((e.target.tagName || ''))) return;
        const j = near(idx, e.key === 'ArrowRight' ? 1 : -1); if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && j >= 0) read(j);
      };
      document.addEventListener('keydown', keyFn);
    }
    view();
  }
});

})();
