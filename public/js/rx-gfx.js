/* Mode Performa (tersimpan di perangkat), dipakai halaman Profil, game, dan seluruh aplikasi/APK.
   Otomatis = menyesuaikan kemampuan ponsel. Hemat / Seimbang / Maksimal mengubah efek animasi di game DAN di seluruh
   tampilan (kelas html.rx-pm-hemat | rx-pm-seimbang | rx-pm-maks). API lama (quality, fps, dpr) tetap ada untuk game lain.
   Perubahan disiarkan lewat event window 'rx:gfx' (game) dan 'rx:perf' (seluruh aplikasi). */
(function () {
  'use strict';
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const mem = {};
  const read = k => (k in mem ? mem[k] : get(k));
  const write = (k, v) => { mem[k] = v; try { localStorage.setItem(k, v); } catch (e) { /* penyimpanan diblokir: berlaku sampai halaman ditutup */ } };

  const MODES = [
    ['auto', 'Otomatis', 'Sesuai kemampuan ponsel.'],
    ['hemat', 'Hemat', 'Animasi & efek minimal, paling ringan dan hemat baterai.'],
    ['seimbang', 'Seimbang', 'Animasi berulang dihentikan, efek game tetap lengkap.'],
    ['maks', 'Maksimal', 'Semua animasi dan efek aktif.'],
    ['kustom', 'Kustom', 'Atur setiap pilihan.']
  ];
  const PRESET = {
    hemat: { res: 'low', fps: 30, glow: false, shadow: false, parts: false, dust: false, grid: false, wave: false },
    seimbang: { res: 'medium', fps: 60, glow: true, shadow: true, parts: true, dust: true, grid: true, wave: true },
    maks: { res: 'high', fps: 0, glow: true, shadow: true, parts: true, dust: true, grid: true, wave: true }
  };
  const TOGGLES = [['glow', 'Cahaya neon'], ['shadow', 'Bayangan'], ['parts', 'Partikel'], ['dust', 'Debu cahaya'], ['grid', 'Latar kisi'], ['wave', 'Animasi halus']];
  const SELECTS = [['res', 'Resolusi', [['low', 'Rendah'], ['medium', 'Sedang'], ['high', 'Tinggi']]], ['fps', 'Batas FPS', [['0', 'Tanpa batas'], ['30', '30'], ['45', '45'], ['60', '60']]]];

  function mode() {
    const m = read('rx-gfx-mode');
    if (MODES.some(x => x[0] === m)) return m;
    /* pindahkan pengaturan versi lama (Kualitas & FPS) */
    const q = read('rx-gfx-q'), f = +read('rx-gfx-fps') || 0;
    return (q && q !== 'auto') || f ? 'kustom' : 'auto';
  }
  function custom() {
    const c = Object.assign({}, PRESET.seimbang);
    const q = read('rx-gfx-q'); if (q === 'low' || q === 'medium' || q === 'high') c.res = q;
    if (+read('rx-gfx-fps')) c.fps = +read('rx-gfx-fps');
    try { Object.assign(c, JSON.parse(read('rx-gfx-custom') || '{}')); } catch (e) { /* data rusak: pakai bawaan */ }
    if (c.res !== 'low' && c.res !== 'medium' && c.res !== 'high') c.res = 'medium';
    c.fps = +c.fps || 0;
    return c;
  }
  /* ---------- efek global: seluruh aplikasi & APK ---------- */
  const isApk = () => { try { const C = window.Capacitor; return !!(C && C.isNativePlatform && C.isNativePlatform()); } catch (e) { return false; } };
  /* tingkat efektif: 'hemat' | 'seimbang' | 'maks' */
  function level() {
    const m = mode();
    if (m === 'hemat' || m === 'seimbang' || m === 'maks') return m;
    if (m === 'kustom') { const c = custom(); return (!c.wave && !c.glow) ? 'hemat' : (!c.wave || !c.glow || c.res === 'low') ? 'seimbang' : 'maks'; }
    let t = null; try { t = JSON.parse(read('rx-gfx-test') || 'null'); } catch (e) { /* abaikan */ }
    if (t && PRESET[t.mode]) return t.mode;
    const ram = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
    if (ram <= 2 || cores <= 4) return 'hemat';
    return isApk() ? 'seimbang' : 'maks';
  }
  const GCSS = ''
    /* Seimbang & Hemat: animasi yang berulang terus dihentikan (loading/spinner tetap jalan) */
    + 'html:is(.rx-pm-seimbang,.rx-pm-hemat) :where(*,*::before,*::after):not(.fa-spin):not(.fa-pulse):not([class*=\"spin\"]):not([class*=\"load\"]):not([class*=\"typing\"]):not([class*=\"skel\"]):not([class*=\"progress\"]){animation-iteration-count:1!important}'
    + 'html:is(.rx-pm-seimbang,.rx-pm-hemat) :is(#rt-sky,.rx-lg-orbs){display:none!important}'
    /* Hemat: animasi & transisi dipersingkat, blur kaca, bayangan teks, dan will-change dimatikan */
    + 'html.rx-pm-hemat :where(*,*::before,*::after):not(.fa-spin):not(.fa-pulse):not([class*=\"spin\"]):not([class*=\"load\"]):not([class*=\"typing\"]):not([class*=\"skel\"]):not([class*=\"progress\"]){animation-duration:.01ms!important;animation-delay:0s!important;animation-iteration-count:1!important;will-change:auto!important}'
    + 'html.rx-pm-hemat :where(*,*::before,*::after){transition-duration:.01ms!important;transition-delay:0s!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;text-shadow:none!important}'
    + 'html.rx-pm-hemat{scroll-behavior:auto!important}'
    /* saat Tes ponsel: bekukan animasi halaman agar hasil tidak bergantung pada mode yang sedang aktif */
    + 'html.rx-bench *,html.rx-bench *::before,html.rx-bench *::after{animation-play-state:paused!important;transition:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;filter:none!important;box-shadow:none!important;text-shadow:none!important}'
    + 'html.rx-bench body>*:not([data-rx-bench]){visibility:hidden!important}';
  function setSky(on) {
    const s = window.rtSky; if (!s) return;
    try {
      if (on && s.stopped) { s.stopped = false; if (s.resize) addEventListener('resize', s.resize); s.start(); }
      else if (!on && !s.stopped) s.stop();
    } catch (e) { /* abaikan */ }
  }
  let lastLv = '';
  function applyGlobal() {
    const lv = level(), h = document.documentElement;
    if (!document.getElementById('rx-pm-global-css')) { const st = document.createElement('style'); st.id = 'rx-pm-global-css'; st.textContent = GCSS; (document.head || h).appendChild(st); }
    ['hemat', 'seimbang', 'maks'].forEach(x => h.classList.toggle('rx-pm-' + x, x === lv));
    h.setAttribute('data-rx-perf', lv);
    setSky(lv === 'maks' && !isApk());
    if (lv !== lastLv) { lastLv = lv; try { window.dispatchEvent(new CustomEvent('rx:perf', { detail: { level: lv } })); } catch (e) { /* abaikan */ } }
  }
  applyGlobal();
  document.addEventListener('DOMContentLoaded', applyGlobal);
  window.addEventListener('load', applyGlobal);
  { let n = 0; const iv = setInterval(() => { if (window.rtSky || ++n > 40) { clearInterval(iv); applyGlobal(); } }, 500); }   /* langit dibuat belakangan */

  const opts = () => { const m = mode(); return m === 'auto' ? null : Object.assign({}, m === 'kustom' ? custom() : PRESET[m]); };
  const emit = () => { applyGlobal(); try { window.dispatchEvent(new CustomEvent('rx:gfx')); } catch (e) { /* abaikan */ } };
  function setMode(m) {
    if (!MODES.some(x => x[0] === m)) return;
    if (m === 'kustom' && !read('rx-gfx-custom')) write('rx-gfx-custom', JSON.stringify(opts() || custom()));
    write('rx-gfx-mode', m); emit();
  }
  function setCustom(k, v) { const c = custom(); c[k] = v; write('rx-gfx-custom', JSON.stringify(c)); write('rx-gfx-mode', 'kustom'); emit(); }

  /* ---------- tes ponsel: menggambar beban mirip game, diukur di kondisi yang SAMA untuk semua mode ----------
     Hasil tes tidak boleh bergantung pada mode yang sedang aktif (dulu: Hemat -> disarankan Maksimal, Maksimal -> Hemat).
     Selama tes: seluruh halaman tidak dirender (blur kaca, bayangan, animasi CSS), semua loop requestAnimationFrame milik
     fitur lain (langit, efek, game) ditahan lalu dilanjutkan setelah tes, 0,5 dtk pertama dibuang (pemanasan), dan nilai
     diambil dari rata-rata frame setelah membuang 10% frame terlambat. */
  function benchmark() {
    return new Promise(res => {
      const h = document.documentElement;
      const rawRaf = window.requestAnimationFrame.bind(window), rawCaf = window.cancelAnimationFrame.bind(window);
      const origRaf = window.requestAnimationFrame, origCaf = window.cancelAnimationFrame;
      const held = new Map(); let hid = 0x7ffe0000;
      window.requestAnimationFrame = cb => { const id = ++hid; held.set(id, cb); return id; };
      window.cancelAnimationFrame = id => { if (held.has(id)) held.delete(id); else rawCaf(id); };
      h.classList.add('rx-bench'); setSky(false);
      const cv = document.createElement('canvas'), d = 1;
      const w = cv.width = Math.round(window.innerWidth * d), ch = cv.height = Math.round(window.innerHeight * d);
      cv.setAttribute('data-rx-bench', '1');
      cv.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:100001;background:#0d0e11;visibility:visible';
      document.body.appendChild(cv);
      const x = cv.getContext('2d'), s = document.createElement('canvas'); s.width = s.height = 96;
      const sx = s.getContext('2d'), g = sx.createRadialGradient(40, 38, 2, 48, 48, 46);
      g.addColorStop(0, '#fff'); g.addColorStop(0.5, '#22d3ee'); g.addColorStop(1, 'rgba(8,60,90,0)'); sx.fillStyle = g; sx.fillRect(0, 0, 96, 96);
      const WARM = 500, TOTAL = 2500, dts = [];
      let n = 0, t0 = 0, prev = 0, ended = false;
      const done = fps => {
        if (ended) return; ended = true;
        cv.remove(); h.classList.remove('rx-bench');
        window.requestAnimationFrame = origRaf; window.cancelAnimationFrame = origCaf;
        held.forEach(cb => { try { rawRaf(cb); } catch (e) { /* abaikan */ } }); held.clear();   /* lanjutkan loop fitur lain */
        applyGlobal();                                                 /* kembalikan efek sesuai mode aktif */
        if (!(fps > 0)) { res(null); return; }                         /* tab tersembunyi / pengukuran gagal: jangan ubah apa pun */
        const ram = navigator.deviceMemory || 8;
        const pick = fps >= 48 && ram > 3 ? 'maks' : fps >= 30 && ram > 1 ? 'seimbang' : 'hemat';
        write('rx-gfx-test', JSON.stringify({ mode: pick, fps: Math.round(fps) }));
        res({ mode: pick, fps: Math.round(fps) });
      };
      const calc = () => {
        if (dts.length < 8) { done(0); return; }
        dts.sort((a, b) => a - b);
        const keep = dts.slice(0, Math.max(6, Math.floor(dts.length * 0.9)));
        const mean = keep.reduce((a, b) => a + b, 0) / keep.length;
        done(1000 / mean);
      };
      const step = t => {
        if (ended) return;
        if (document.hidden) { done(0); return; }
        if (!t0) t0 = t;
        if (prev && t - t0 > WARM) dts.push(t - prev);
        prev = t; n++;
        x.globalCompositeOperation = 'source-over';
        x.fillStyle = '#0d0e11'; x.fillRect(0, 0, w, ch);
        x.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 450; i++) x.drawImage(s, (i * 97 + n * 7) % w, (i * 53 + n * 3) % ch, 90, 90);
        x.globalCompositeOperation = 'source-over';
        x.fillStyle = 'rgba(255,255,255,.85)'; x.font = '600 15px sans-serif'; x.textAlign = 'center';
        x.fillText('Menguji ponsel\u2026 jangan tutup layar', w / 2, ch / 2);
        if (t - t0 < TOTAL) rawRaf(step); else calc();
      };
      try { rawRaf(step); } catch (e) { done(0); }
      setTimeout(() => { if (!ended) done(0); }, TOTAL + 4000);        /* pengaman: tes tidak boleh menggantung */
    });
  }

  /* ---------- tampilan ---------- */
  const CSS = '.rxpm{display:block;position:relative;width:100%;max-width:100%;height:auto;min-width:0;margin:0;box-sizing:border-box;border-radius:14px;background:#1b1d22;border:1px solid rgba(255,255,255,.08);color:#fff;text-align:left;overflow:hidden}'
    + '.rxpm button,.rxpm-pop button{appearance:none;-webkit-appearance:none;margin:0;font-family:inherit;font-size:inherit;line-height:1.3;color:#fff;background:none;border:0;cursor:pointer;text-align:left;touch-action:manipulation}'
    + '.rxpm-row{display:flex;flex-wrap:nowrap;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:52px;padding:9px 14px;font-size:.9rem;box-sizing:border-box}'
    + '.rxpm-row+.rxpm-row,.rxpm-more .rxpm-row{border-top:1px solid rgba(255,255,255,.08)!important}'
    + '.rxpm-row>span:first-child{min-width:0;flex:1 1 auto}.rxpm-row:disabled{opacity:.6}'
    + '.rxpm-row small{display:block;font-size:.74rem;color:#9aa0aa;margin-top:2px}'
    + '.rxpm-val{color:#9aa0aa;white-space:nowrap}'
    + '.rxpm-sw{width:44px;height:26px;border-radius:99px;background:#3a3d45;position:relative;flex:none}'
    + '.rxpm-sw::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .18s}'
    + '[aria-checked="true"]>.rxpm-sw{background:#2fb65a}[aria-checked="true"]>.rxpm-sw::after{transform:translateX(18px)}'
    + '.rxpm-row select{background:#262930;color:#fff;border:1px solid rgba(255,255,255,.14);border-radius:9px;padding:6px 8px}'
    + '.rxpm-back{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.5);box-sizing:border-box}'
    + '.rxpm-pop{width:min(360px,100%);max-height:100%;overflow:auto;padding:6px 0;border-radius:26px;background:#23252b;border:1px solid rgba(255,255,255,.16);box-shadow:0 20px 60px rgba(0,0,0,.6)}'
    + '.rxpm-opt{display:flex;gap:10px;align-items:center;width:100%;padding:10px 18px 10px 14px}'
    + '.rxpm-list{border-top:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.03)}.rxpm-list .rxpm-opt{box-sizing:border-box;min-height:52px}.rxpm-list .rxpm-opt+.rxpm-opt{border-top:1px solid rgba(255,255,255,.06)}.rxpm-list .rxpm-opt[aria-checked="true"]{background:rgba(255,255,255,.06)}.rxpm-list .rxpm-opt b{font-size:.9rem}.rxpm-list .rxpm-opt small{font-size:.74rem}'
    + '.rxpm-opt i{width:18px;flex:none;font-style:normal;font-size:1.05rem}'
    + '.rxpm-opt b{display:block;font-weight:500;font-size:1rem}.rxpm-opt small{display:block;color:#a5abb5;font-size:.8rem;line-height:1.35}'
    /* akordeon: tinggi dianimasikan lewat Web Animations API (tidak terpengaruh aturan global Mode Hemat/Seimbang) */
    + '.rxpm-fold{display:none;overflow:hidden;height:auto}'
    + '.rxpm-chev{display:inline-block;margin-left:5px;font-size:.78em;line-height:1;will-change:transform;transform-origin:50% 55%}'
    + '.rxpm-opt{transition:background-color .15s}.rxpm-opt:active{background:rgba(255,255,255,.06)}'
    + '.rxpm-rec{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;border-top:1px solid rgba(255,255,255,.08);background:rgba(124,108,255,.08);font-size:.82rem;color:#c9ccd4;box-sizing:border-box}'
    + '.rxpm-rec b{color:#fff;font-weight:600}.rxpm-rec span{min-width:0;flex:1 1 auto;line-height:1.35}'
    + '.rxpm-chip{flex:none;padding:7px 14px;border-radius:99px;background:#6d5efc!important;color:#fff;font-weight:600;font-size:.8rem;text-align:center!important}.rxpm-chip:active{opacity:.85}'
    + '.rxpm-row[aria-busy=\"true\"]{opacity:.6;pointer-events:none}';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
  const label = (title, sub) => { const s = el('span', '', title); if (sub) s.appendChild(el('small', '', sub)); return s; };
  const nameOf = m => MODES.find(x => x[0] === m)[1];

  function popup(onPick) {
    const back = el('div', 'rxpm-back'), pop = el('div', 'rxpm-pop'); pop.setAttribute('role', 'listbox'); pop.setAttribute('aria-label', 'Mode Performa');
    MODES.forEach(m => {
      const b = el('button', 'rxpm-opt'); b.setAttribute('role', 'option'); b.setAttribute('aria-selected', String(mode() === m[0]));
      b.appendChild(el('i', '', mode() === m[0] ? '\u2713' : '')); const t = el('span'); t.appendChild(el('b', '', m[1])); t.appendChild(el('small', '', m[2])); b.appendChild(t);
      b.onclick = () => { back.remove(); setMode(m[0]); onPick(); };
      pop.appendChild(b);
    });
    back.onclick = e => { if (e.target === back) back.remove(); };
    back.appendChild(pop); document.body.appendChild(back);
  }

  /* ---------- animasi akordeon (Web Animations API) ---------- */
  const reduced = () => { try { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } };
  const EASE = 'cubic-bezier(.22,.8,.24,1)';
  function fold(w, open, instant) {
    const isOpen = w.style.display === 'block';
    const from = isOpen ? w.offsetHeight : 0;                 /* dibaca sebelum animasi lama dibatalkan: lanjut mulus dari posisi sekarang */
    if (w._an) { try { w._an.cancel(); } catch (e) { /* abaikan */ } w._an = null; }
    if (open === isOpen && !w._busy) return;
    w._busy = false;
    const finish = () => { w._an = null; w._busy = false; w.style.height = ''; if (!open) w.style.display = 'none'; };
    w.style.display = 'block';
    if (instant || reduced() || !w.animate) { finish(); return; }
    w.style.height = 'auto';
    const to = open ? w.scrollHeight : 0;
    w.style.height = to + 'px';
    if (from === to) { finish(); return; }
    w._busy = true;
    const a = w.animate([{ height: from + 'px' }, { height: to + 'px' }], { duration: open ? 300 : 220, easing: EASE });
    w._an = a;
    a.onfinish = finish;
    a.oncancel = () => { if (w._an === a) finish(); };
    if (open) {                                                /* pilihan muncul berurutan, halus */
      Array.prototype.forEach.call(w.querySelectorAll('.rxpm-opt'), (o, k) => {
        try { o.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 240, delay: 40 + k * 28, easing: EASE, fill: 'backwards' }); } catch (e) { /* abaikan */ }
      });
    }
  }
  function spin(chev, open, instant) {
    const to = open ? 'rotate(180deg)' : 'rotate(0deg)', from = chev.style.transform || 'rotate(0deg)';
    chev.style.transform = to;
    if (instant || reduced() || !chev.animate || from === to) return;
    try { chev.animate([{ transform: from }, { transform: to }], { duration: 260, easing: EASE }); } catch (e) { /* abaikan */ }
  }

  function mount(host) {
    if (!host) return;
    if (!document.getElementById('rxpm-css')) { const st = el('style'); st.id = 'rxpm-css'; st.textContent = CSS; document.head.appendChild(st); }
    if (host._rxpmOff) { try { host._rxpmOff(); } catch (e) { /* abaikan */ } }
    let listOpen = false, rec = null;

    const box = el('div', 'rxpm');
    /* baris mode + daftar pilihan */
    const pick = el('button', 'rxpm-row'); pick.setAttribute('data-rxpm', 'mode'); pick.setAttribute('aria-haspopup', 'listbox');
    const pickLab = label('Mode Performa', ' '), pickSub = pickLab.querySelector('small');
    const val = el('span', 'rxpm-val'), valTxt = document.createTextNode(''), chev = el('span', 'rxpm-chev', '\u25be');
    val.appendChild(valTxt); val.appendChild(chev); pick.appendChild(pickLab); pick.appendChild(val); box.appendChild(pick);

    const listW = el('div', 'rxpm-fold'), list = el('div', 'rxpm-list'); list.setAttribute('role', 'radiogroup'); list.setAttribute('aria-label', 'Mode Performa');
    listW.id = 'rxpm-list-' + Math.random().toString(36).slice(2, 7); pick.setAttribute('aria-controls', listW.id);
    const optEls = {};
    MODES.forEach(x => {
      const b = el('button', 'rxpm-opt'); b.setAttribute('role', 'radio'); b.setAttribute('data-rxpm-mode', x[0]);
      const tick = el('i'); const t = el('span'); t.appendChild(el('b', '', x[1])); t.appendChild(el('small', '', x[2])); b.appendChild(tick); b.appendChild(t);
      b.onclick = () => { setListOpen(false); if (mode() !== x[0]) setMode(x[0]); sync(); };
      list.appendChild(b); optEls[x[0]] = { b, tick };
    });
    listW.appendChild(list); box.appendChild(listW);

    /* baris tes ponsel + rekomendasi (mode TIDAK diubah otomatis) */
    const test = el('button', 'rxpm-row'); test.setAttribute('data-rxpm', 'test');
    const testLab = label('Tes ponsel', ' '), testSub = testLab.querySelector('small');
    test.appendChild(testLab); test.appendChild(el('span', 'rxpm-val', '\u203a')); box.appendChild(test);
    const recW = el('div', 'rxpm-fold'), recRow = el('div', 'rxpm-rec'), recTxt = el('span'), apply = el('button', 'rxpm-chip', 'Terapkan');
    apply.setAttribute('data-rxpm', 'apply'); recRow.appendChild(recTxt); recRow.appendChild(apply); recW.appendChild(recRow); box.appendChild(recW);

    /* pengaturan kustom */
    const moreW = el('div', 'rxpm-fold'), more = el('div', 'rxpm-more'); moreW.appendChild(more); box.appendChild(moreW);
    let moreBuilt = false; const moreRefs = [];
    function buildMore() {
      if (moreBuilt) return; moreBuilt = true; const c = custom();
      SELECTS.forEach(s => {
        const row = el('label', 'rxpm-row'); row.appendChild(label(s[1]));
        const sel = el('select'); sel.setAttribute('data-rxpm', s[0]);
        s[2].forEach(o => { const op = el('option', '', o[1]); op.value = o[0]; sel.appendChild(op); });
        sel.onchange = () => setCustom(s[0], s[0] === 'fps' ? +sel.value : sel.value);
        row.appendChild(sel); more.appendChild(row); moreRefs.push(() => { sel.value = String(custom()[s[0]]); });
      });
      TOGGLES.forEach(t => {
        const row = el('button', 'rxpm-row'); row.setAttribute('role', 'switch'); row.setAttribute('data-rxpm', t[0]);
        row.appendChild(label(t[1])); row.appendChild(el('span', 'rxpm-sw'));
        row.onclick = () => setCustom(t[0], !custom()[t[0]]);
        more.appendChild(row); moreRefs.push(() => row.setAttribute('aria-checked', String(!!custom()[t[0]])));
      });
      void c;
    }

    function setListOpen(v, instant) { listOpen = v; pick.setAttribute('aria-expanded', String(v)); spin(chev, v, instant); fold(listW, v, instant); }
    function sync(instant) {
      const m = mode(), info = MODES.find(x => x[0] === m);
      pickSub.textContent = info[2]; valTxt.nodeValue = info[1];
      MODES.forEach(x => { const o = optEls[x[0]], on = x[0] === m; o.b.setAttribute('aria-checked', String(on)); o.tick.textContent = on ? '\u2713' : ''; });
      let last = null; try { last = JSON.parse(read('rx-gfx-test') || 'null'); } catch (e) { /* abaikan */ }
      if (!test.disabled) testSub.textContent = last && PRESET[last.mode] ? 'Terakhir: cocok ' + nameOf(last.mode) + ', ' + (+last.fps) + ' fps' : 'Ukur dan pilih mode yang cocok.';
      /* rekomendasi hanya muncul bila berbeda dari mode yang sedang dipakai */
      const showRec = !!(rec && m !== 'auto' && m !== rec.mode);
      if (showRec) { recTxt.textContent = ''; recTxt.appendChild(document.createTextNode('Hasil tes ' + rec.fps + ' fps. Disarankan: ')); recTxt.appendChild(el('b', '', nameOf(rec.mode))); recTxt.appendChild(document.createTextNode('. Mode kamu tidak diubah.')); }
      fold(recW, showRec, instant);
      if (m === 'kustom') { buildMore(); moreRefs.forEach(f => f()); }
      fold(moreW, m === 'kustom', instant);
    }

    pick.onclick = () => setListOpen(!listOpen);
    apply.onclick = () => { const r = rec; rec = null; if (r) setMode(r.mode); sync(); };
    test.onclick = async () => {
      if (test.disabled) return;
      test.disabled = true; test.setAttribute('aria-busy', 'true'); testSub.textContent = 'Menguji ponsel\u2026 jangan tutup layar';
      let r = null; try { r = await benchmark(); } catch (e) { /* abaikan */ }
      test.disabled = false; test.removeAttribute('aria-busy');
      if (r) { rec = r; if (mode() === 'auto') emit(); }       /* mode pilihan pengguna tidak pernah diganti oleh tes; hanya 'Otomatis' yang mengikuti hasilnya */
      sync();
      if (!r) testSub.textContent = 'Pengukuran gagal, coba lagi dengan layar tetap menyala.';
    };

    const onGfx = () => { if (!box.isConnected && !host.contains(box)) { off(); return; } sync(); };
    window.addEventListener('rx:gfx', onGfx);
    function off() { window.removeEventListener('rx:gfx', onGfx); if (host._rxpmOff === off) host._rxpmOff = null; }
    host._rxpmOff = off;

    host.textContent = ''; host.appendChild(box);
    pick.setAttribute('aria-expanded', 'false'); spin(chev, false, true);
    sync(true);
  }

  window.RxGfx = {
    mode, setMode, opts, setCustom, mount, benchmark,
    level, apply: applyGlobal,
    quality: () => { const o = opts(); if (o) return o.res; const l = level(); return l === 'hemat' ? 'low' : l === 'seimbang' ? 'medium' : 'auto'; },
    fps: () => { const o = opts(); if (o) return o.fps; return level() === 'hemat' ? 30 : 0; },
    dpr: max => Math.min(window.devicePixelRatio || 1, max, { low: 1, medium: 1.5 }[window.RxGfx.quality()] || max)
  };
})();
