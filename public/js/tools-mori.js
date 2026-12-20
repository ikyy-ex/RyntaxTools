/* =====================================================================
   DOWNLOADER — gaya tampilan aplikasi downloader (Simpan apa saja, dari mana saja)
   Tampilan: tempel tautan -> deteksi platform otomatis -> pilih resolusi -> Download.
   Sistem unduhan: memakai mesin RxDL milik RyntaxTools (app.js):
     RxDL.fetchInfo (backend /api/* -> API Nexa -> proxy) dan RxDL.mount
     (pilih format + resolusi, progres nyata, batal, cadangan proxy).
   Dimuat setelah js/app.js (butuh registerTool, RxDL, ENDPOINTS, Util, store).
   ===================================================================== */
(function () {
'use strict';

/* ---------- daftar platform (urutan sama seperti layar Mori) ---------- */
const PLATFORMS = [
  { id: 'tiktok',     name: 'TikTok',      ic: 'fab fa-tiktok',      re: /(^|\.)tiktok\.com$/i, ep: 'tiktok' },
  { id: 'instagram',  name: 'Instagram',   ic: 'fab fa-instagram',   re: /(^|\.)(instagram\.com|instagr\.am)$/i, ep: 'instagram' },
  { id: 'youtube',    name: 'YouTube',     ic: 'fab fa-youtube',     re: /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/i, ep: 'youtube' },
  { id: 'twitter',    name: 'Twitter',     ic: 'fab fa-twitter',     re: /(^|\.)(twitter\.com|x\.com|t\.co)$/i, ep: 'twDl' },
  { id: 'spotify',    name: 'Spotify',     ic: 'fab fa-spotify',     re: /(^|\.)(spotify\.com|spotify\.link)$/i },
  { id: 'bilibili',   name: 'Bilibili',    ic: 'fas fa-tv',          re: /(^|\.)(bilibili\.com|bilibili\.tv|b23\.tv)$/i },
  { id: 'douyin',     name: 'Douyin',      ic: 'fas fa-music',       re: /(^|\.)(douyin\.com|iesdouyin\.com)$/i },
  { id: 'rednote',    name: 'RedNote',     ic: 'fas fa-book-open',   re: /(^|\.)(xiaohongshu\.com|xhslink\.com|rednote\.com)$/i },
  { id: 'threads',    name: 'Threads',     ic: 'fas fa-at',          re: /(^|\.)threads\.(net|com)$/i },
  { id: 'pinterest',  name: 'Pinterest',   ic: 'fab fa-pinterest',   re: /(^|\.)(pinterest\.[a-z.]+|pin\.it)$/i },
  { id: 'applemusic', name: 'Apple Music', ic: 'fab fa-apple',       re: /(^|\.)music\.apple\.com$/i },
  { id: 'facebook',   name: 'Facebook',    ic: 'fab fa-facebook',    re: /(^|\.)(facebook\.com|fb\.watch|fb\.com)$/i, ep: 'fbDl' },
  { id: 'bandcamp',   name: 'Bandcamp',    ic: 'fab fa-bandcamp',    re: /(^|\.)bandcamp\.com$/i },
  { id: 'pixiv',      name: 'Pixiv',       ic: 'fas fa-palette',     re: /(^|\.)pixiv\.net$/i },
  { id: 'reddit',     name: 'Reddit',      ic: 'fab fa-reddit',      re: /(^|\.)(reddit\.com|redd\.it)$/i },
  { id: 'terabox',    name: 'TeraBox',     ic: 'fas fa-cloud-arrow-down', re: /(^|\.)(terabox\.[a-z.]+|1024terabox\.com|teraboxapp\.com|4funbox\.com|mirrobox\.com|nephobox\.com)$/i },
  { id: 'soundcloud', name: 'SoundCloud',  ic: 'fab fa-soundcloud',  re: /(^|\.)(soundcloud\.com|snd\.sc)$/i },
  { id: 'weibo',      name: 'Weibo',       ic: 'fab fa-weibo',       re: /(^|\.)(weibo\.com|weibo\.cn|video\.weibo\.com)$/i }
];
const AUDIO_ONLY = new Set(['spotify', 'applemusic', 'bandcamp', 'soundcloud']);

const KEY_HIST = 'rx-mori-hist', KEY_SET = 'rx-mori-set', KEY_SEEN = 'rx-mori-seen';
const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const detect = raw => {
  let u; try { u = new URL(String(raw || '').trim()); } catch (e) { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  return PLATFORMS.find(p => p.re.test(u.hostname)) || { id: 'lain', name: 'Situs lain', ic: 'fas fa-link', re: null };
};
const firstUrl = t => { const m = String(t || '').match(/https?:\/\/[^\s<>"']+/i); return m ? m[0].replace(/[),.;]+$/, '') : ''; };

function css() {
  if (document.getElementById('rxmori-css')) return;
  const s = document.createElement('style'); s.id = 'rxmori-css';
  s.textContent = `
.mori{--mb:#fdfaf3;--mi:#16130f;--mm:#e9e4d7;--mf:#f5f1e6;position:relative;background:var(--mb);color:var(--mi);border-radius:14px;padding:16px 14px 92px;min-height:70vh;font-family:inherit}
.mori *{box-sizing:border-box}
.mori [hidden]{display:none!important}
.mori-top{display:flex;justify-content:space-between;align-items:center}
.mori-ib{position:relative;width:42px;height:42px;border:0;background:transparent;color:var(--mi);font-size:1.45rem;cursor:pointer;border-radius:10px}
.mori-ib:active{background:var(--mm)}
.mori-dot{position:absolute;top:5px;right:4px;width:11px;height:11px;border-radius:50%;background:#ef4444}
.mori h2{font-size:2.1rem;font-weight:600;line-height:1.1;margin:14px 0 2px;letter-spacing:-.5px}
.mori-sub{font-size:.95rem;opacity:.65;margin:0 0 20px}
.mori-fw{position:relative;border:2.5px solid var(--mi);border-radius:8px;padding:6px 8px 6px 14px;display:flex;align-items:center;gap:6px;background:var(--mb)}
.mori-fw label{position:absolute;top:-11px;left:12px;background:var(--mb);padding:0 6px;font-size:.78rem;font-weight:600;letter-spacing:.3px}
.mori-in{flex:1;min-width:0;border:0;outline:0;background:transparent;color:inherit;font:inherit;font-size:1.05rem;padding:12px 0}
.mori-in::placeholder{opacity:.45}
.mori-menu{position:absolute;right:0;top:calc(100% + 6px);z-index:5;background:var(--mb);border:2px solid var(--mi);border-radius:10px;box-shadow:3px 3px 0 var(--mi);min-width:170px;overflow:hidden}
.mori-menu button{display:flex;gap:10px;align-items:center;width:100%;padding:11px 14px;border:0;background:transparent;color:inherit;font:inherit;font-weight:600;text-align:left;cursor:pointer}
.mori-menu button:active{background:var(--mm)}
.mori-lab{font-size:.74rem;letter-spacing:2px;font-weight:600;opacity:.65;margin:26px 0 12px 6px}
.mori-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px 14px}
.mori-p{display:flex;align-items:center;gap:14px;border:1px solid var(--mi);border-radius:4px;background:var(--mf);padding:0 16px;height:57px;font:inherit;font-weight:700;letter-spacing:1px;font-size:.9rem;color:inherit;cursor:pointer;text-align:left}
.mori-p i{width:22px;text-align:center;font-size:1.25rem;flex:none}
.mori-p.on{background:var(--mi);color:var(--mb)}
.mori-p:active{transform:scale(.98)}
.mori-hint{font-size:.82rem;margin:10px 4px 0;opacity:.8;min-height:1.2em}
.mori-res{margin-top:20px;border:2px solid var(--mi);border-radius:10px;padding:14px;background:var(--mf);box-shadow:3px 3px 0 var(--mi)}
.mori-res .rxdl-chip{border-color:var(--mi)}
.mori-res .rxdl-chip[aria-pressed="true"]{background:var(--mi);border-color:var(--mi);color:var(--mb)}
.mori-res .rxdl-bar i{background:var(--mi)}
.mori-res .btn-primary{background:var(--mi);color:var(--mb);border:2px solid var(--mi)}
.mori-st{font-weight:600;font-size:.9rem;margin-top:14px;min-height:1.2em}
.mori-sk{height:84px;border-radius:10px;margin-top:20px;background:linear-gradient(90deg,#e9e4d7,#f5f1e6,#e9e4d7);background-size:200% 100%;animation:morisk 1s linear infinite}
@keyframes morisk{to{background-position:-200% 0}}
.mori-fab{position:fixed;bottom:26px;width:75px;height:75px;border:0;border-radius:6px;background:var(--mm);color:var(--mi);font-size:1.6rem;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.25);z-index:30;display:none}
.mori-fab:active{transform:scale(.94)}
.mori.on-screen .mori-fab{display:block}
.mori-fab.l{left:max(14px,calc(50% - 360px + 14px))}.mori-fab.r{right:max(14px,calc(50% - 360px + 14px))}
.mori-sheet{position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center}
.mori-sh{width:100%;max-width:560px;max-height:82vh;overflow:auto;background:var(--mb);color:var(--mi);border-radius:18px 18px 0 0;padding:18px 16px 28px;border:2px solid var(--mi);border-bottom:0}
.mori-sh h3{font-size:1.3rem;font-weight:700;margin:0 0 4px;display:flex;justify-content:space-between;align-items:center}
.mori-row{display:flex;gap:10px;align-items:center;padding:12px 0;border-bottom:1px dashed rgba(0,0,0,.25)}
.mori-row .t{flex:1;min-width:0}.mori-row b{display:block;font-size:.92rem;word-break:break-word;line-height:1.3}
.mori-row small{opacity:.65;font-size:.76rem}
.mori-sb{border:2px solid var(--mi);background:var(--mb);color:var(--mi);border-radius:8px;padding:7px 11px;font:inherit;font-weight:700;font-size:.8rem;cursor:pointer}
.mori-sb.dk{background:var(--mi);color:var(--mb)}
.mori-set{display:grid;gap:6px;margin-top:14px}
.mori-set .opts{display:flex;gap:6px;flex-wrap:wrap}
.mori-set .lb{font-weight:700;font-size:.85rem;margin-top:8px}
.mori-ch{border:2px solid var(--mi);border-radius:99px;padding:6px 14px;background:var(--mb);color:var(--mi);font:inherit;font-weight:700;font-size:.82rem;cursor:pointer}
.mori-ch[aria-pressed="true"]{background:var(--mi);color:var(--mb)}
`;
  document.head.appendChild(s);
}

registerTool({
  id: 'ryntax-mori', name: 'Downloader', category: 'Downloader', badge: 'BARU',
  description: 'Simpan video, musik & gambar dari TikTok, Instagram, YouTube, Spotify, Pinterest dan 15+ platform lain. Tempel tautan, pilih resolusi, unduh.',
  keywords: 'downloader unduh simpan video musik audio tiktok instagram youtube twitter x spotify bilibili douyin rednote threads pinterest apple music facebook bandcamp pixiv reddit terabox soundcloud weibo',
  icon: '<path d="M12 3v12"/><path d="M7 11l5 5 5-5"/><path d="M5 21h14"/>',
  mount(root) {
    css();
    const S = Object.assign({ prefer: 'best', kind: 'auto' }, store.get(KEY_SET, {}));
    let hist = store.get(KEY_HIST, []), busy = false, runId = 0, curPlat = null;
    root.innerHTML = `<div class="mori">
      <div class="mori-top">
        <button type="button" class="mori-ib" data-a="set" aria-label="Pengaturan"><i class="fas fa-gear"></i></button>
        <button type="button" class="mori-ib" data-a="hist" aria-label="Riwayat"><i class="fas fa-clock-rotate-left"></i><span class="mori-dot" data-r="dot" hidden></span></button>
      </div>
      <h2>Downloader</h2><p class="mori-sub">Simpan apa saja, dari mana saja.</p>
      <div class="mori-fw">
        <label for="mori-url">Tautan media</label>
        <input id="mori-url" class="mori-in" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Tempel tautan di sini…">
        <button type="button" class="mori-ib" data-a="menu" aria-label="Menu" aria-haspopup="true"><i class="fas fa-list"></i></button>
        <div class="mori-menu" data-r="menu" hidden>
          <button type="button" data-a="paste"><i class="fas fa-paste"></i> Tempel</button>
          <button type="button" data-a="clear"><i class="fas fa-xmark"></i> Hapus</button>
          <button type="button" data-a="go"><i class="fas fa-download"></i> Proses</button>
        </div>
      </div>
      <div class="mori-hint" data-r="hint" aria-live="polite"></div>
      <div data-r="plat"><div class="mori-lab">PLATFORM DIDUKUNG</div>
        <div class="mori-grid">${PLATFORMS.map(p => '<button type="button" class="mori-p" data-p="' + p.id + '"><i class="' + p.ic + '"></i><span>' + p.name + '</span></button>').join('')}</div></div>
      <div data-r="sk" class="mori-sk rx-skel" hidden></div>
      <div data-r="res" class="mori-res" hidden></div>
      <div class="mori-st" data-r="st" aria-live="polite"></div>
      <button type="button" class="mori-fab l" data-a="top" aria-label="Daftar platform"><i class="fas fa-grip"></i></button>
      <button type="button" class="mori-fab r" data-a="paste" aria-label="Tempel dari papan klip"><i class="fas fa-clipboard"></i></button>
    </div>`;
    const wrap = root.querySelector('.mori'), R = n => wrap.querySelector('[data-r="' + n + '"]'), inp = wrap.querySelector('#mori-url');
    const st = (t, c) => { const e = R('st'); e.style.color = c || 'inherit'; e.textContent = t || ''; };

    /* tombol melayang hanya tampil selama halaman tool terlihat */
    const io = 'IntersectionObserver' in window ? new IntersectionObserver(en => wrap.classList.toggle('on-screen', en[0].isIntersecting)) : null;
    if (io) io.observe(wrap); else wrap.classList.add('on-screen');

    const unseen = () => hist.length && store.get(KEY_SEEN, 0) < hist[0].t;
    const dot = () => { R('dot').hidden = !unseen(); };
    const saveHist = () => { hist = hist.slice(0, 40); store.set(KEY_HIST, hist); dot(); };
    dot();

    function mark(p) {
      curPlat = p; wrap.querySelectorAll('[data-p]').forEach(b => b.classList.toggle('on', !!p && b.dataset.p === p.id));
      R('hint').textContent = !p ? '' : p.id === 'lain' ? 'Platform tidak dikenal — tetap dicoba lewat mesin unduhan umum.' : 'Terdeteksi: ' + p.name + (AUDIO_ONLY.has(p.id) ? ' · diunduh sebagai audio.' : '.');
    }
    inp.addEventListener('input', () => { const u = firstUrl(inp.value); mark(u ? detect(u) : null); });
    wrap.querySelectorAll('[data-p]').forEach(b => b.addEventListener('click', () => {
      const p = PLATFORMS.find(x => x.id === b.dataset.p); mark(p);
      R('hint').textContent = p.name + ': tempel tautan ' + p.name + ' lalu tekan Enter.'; inp.focus();
    }));

    async function run(rawText) {
      const url = firstUrl(rawText != null ? rawText : inp.value);
      if (!url) { st('Tempel tautan lengkap diawali https://', '#d93a3a'); return; }
      const p = detect(url); if (!p) { st('Tautan tidak valid.', '#d93a3a'); return; }
      if (busy) return; busy = true; const id = ++runId; inp.value = url; mark(p);
      R('res').hidden = true; R('res').innerHTML = ''; R('sk').hidden = false; R('plat').hidden = true; st('Mengambil info media…');
      try {
        const epKey = p.ep && ENDPOINTS[p.ep] ? ENDPOINTS[p.ep] : '';
        const info = await RxDL.fetchInfo(url, epKey ? { ep: epKey, body: { url: url, quality: S.prefer, format: S.kind === 'audio' ? 'mp3' : '' } } : {});
        if (id !== runId) return;
        const kind = S.kind === 'auto' ? (AUDIO_ONLY.has(p.id) ? 'audio' : 'video') : S.kind;
        R('sk').hidden = true; R('res').hidden = false;
        RxDL.mount(R('res'), info, { prefer: S.prefer, kind: kind, name: info.title || ('download-' + p.id) });
        st(info.options.length + ' pilihan ditemukan — pilih resolusi lalu tekan Download.', '#1f8a4c');
        hist.unshift({ t: Date.now(), url: url, p: p.id, pn: p.name, title: info.title || url, ok: 1 }); saveHist();
      } catch (e) {
        if (id !== runId) return;
        R('sk').hidden = true; R('plat').hidden = false;
        st('Gagal: ' + (e && e.message ? e.message : 'periksa koneksi') + '. Coba lagi sebentar.', '#d93a3a');
        hist.unshift({ t: Date.now(), url: url, p: p.id, pn: p.name, title: url, ok: 0 }); saveHist();
      } finally { busy = false; }
    }

    async function paste(auto) {
      let t = '';
      try { t = await navigator.clipboard.readText(); } catch (e) { /* ditolak */ }
      const u = firstUrl(t);
      if (!u) { st('Papan klip kosong / tidak berisi tautan. Tempel manual di kolom.', '#b86b00'); inp.focus(); return; }
      inp.value = u; mark(detect(u)); if (auto) run(u);
    }
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
    inp.addEventListener('paste', () => setTimeout(() => { const u = firstUrl(inp.value); if (u) { inp.value = u; mark(detect(u)); run(u); } }, 30));

    function sheet(html, onMount) {
      const el = document.createElement('div'); el.className = 'mori-sheet'; el.innerHTML = '<div class="mori-sh" role="dialog" aria-modal="true">' + html + '</div>';
      el.addEventListener('click', e => { if (e.target === el) el.remove(); });
      document.body.appendChild(el); onMount(el); return el;
    }
    function openHist() {
      store.set(KEY_SEEN, Date.now()); dot();
      const draw = el => {
        el.querySelector('.mori-sh').innerHTML = '<h3>Riwayat <button class="mori-sb" data-x>Tutup</button></h3>' +
          (hist.length ? hist.map((h, i) => '<div class="mori-row"><div class="t"><b>' + E(h.title) + '</b><small>' + E(h.pn) + ' · ' + new Date(h.t).toLocaleString('id-ID') + (h.ok ? '' : ' · gagal') + '</small></div><button class="mori-sb dk" data-o="' + i + '">Buka</button><button class="mori-sb" data-d="' + i + '" aria-label="Hapus">✕</button></div>').join('') +
            '<div style="margin-top:14px"><button class="mori-sb" data-c>Hapus semua riwayat</button></div>' : '<p style="opacity:.65;margin-top:14px">Belum ada unduhan.</p>');
        el.querySelector('[data-x]').onclick = () => el.remove();
        el.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { const h = hist[+b.dataset.o]; el.remove(); run(h.url); });
        el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { hist.splice(+b.dataset.d, 1); saveHist(); draw(el); });
        const c = el.querySelector('[data-c]'); if (c) c.onclick = () => { hist = []; saveHist(); draw(el); };
      };
      sheet('', draw);
    }
    function openSet() {
      const Q = [['best', 'Terbaik'], ['1080', '1080p'], ['720', '720p'], ['480', '480p'], ['360', '360p'], ['lowest', 'Hemat']], K = [['auto', 'Otomatis'], ['video', 'Video'], ['audio', 'Audio']];
      const draw = el => {
        const chips = (arr, key) => arr.map(a => '<button type="button" class="mori-ch" data-k="' + key + '" data-v="' + a[0] + '" aria-pressed="' + (S[key] === a[0]) + '">' + a[1] + '</button>').join('');
        el.querySelector('.mori-sh').innerHTML = '<h3>Pengaturan <button class="mori-sb" data-x>Selesai</button></h3><div class="mori-set"><div class="lb">Kualitas video bawaan</div><div class="opts">' + chips(Q, 'prefer') + '</div><div class="lb">Jenis unduhan bawaan</div><div class="opts">' + chips(K, 'kind') + '</div><p style="opacity:.65;font-size:.8rem;margin-top:10px">Bila resolusi pilihan tidak tersedia, dipilih yang terdekat. Anda tetap bisa mengganti di hasil.</p></div>';
        el.querySelector('[data-x]').onclick = () => el.remove();
        el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { S[b.dataset.k] = b.dataset.v; store.set(KEY_SET, S); draw(el); });
      };
      sheet('', draw);
    }

    const menu = R('menu');
    document.addEventListener('click', e => { if (!menu.hidden && !e.target.closest('[data-a="menu"],[data-r="menu"]')) menu.hidden = true; });
    wrap.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
      if (a !== 'menu') menu.hidden = true;
      if (a === 'menu') menu.hidden = !menu.hidden;
      else if (a === 'paste') paste(true);
      else if (a === 'clear') { inp.value = ''; mark(null); R('res').hidden = true; R('res').innerHTML = ''; R('plat').hidden = false; st(''); inp.focus(); }
      else if (a === 'go') run();
      else if (a === 'hist') openHist();
      else if (a === 'set') openSet();
      else if (a === 'top') { R('res').hidden = true; R('plat').hidden = false; R('plat').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    });
  }
});
})();
