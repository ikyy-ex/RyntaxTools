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

  /* ---------- tes ponsel: layar uji dengan scan berurutan ----------
     Hasil tes tidak boleh bergantung pada mode yang sedang aktif. Selama tes seluruh halaman tidak dirender (blur kaca,
     bayangan, animasi CSS), loop requestAnimationFrame fitur lain ditahan lalu dilanjutkan setelah tes, 0,5 dtk pertama
     dibuang (pemanasan) dan frame terlambat 10% dibuang. Layar uji hanya memakai transform/tinggi 8 bar + teks: ringan.
     Delapan bar = delapan pengaturan Mode Kustom. Bar biru terang bergerak kontinu dari kiri ke kanan (posisi dihitung dari
     waktu, bukan per langkah, sehingga tetap mulus walau ada frame terlewat). */
  const BT_ICONS = [
    '<rect x="4" y="5" width="16" height="14" rx="2.5"/><path d="M8 9h3M8 9v3M16 15h-3M16 15v-3"/>',
    '<path d="M4.5 16a7.5 7.5 0 1 1 15 0"/><path d="M12 16l3.5-4.5"/>',
    '<circle cx="12" cy="12" r="3.6"/><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6L18 18M18 6l-1.4 1.4M7.4 16.6L6 18"/>',
    '<path d="M12 4l8 4.5-8 4.5-8-4.5z"/><path d="M4 12.5l8 4.5 8-4.5"/>',
    '<circle cx="7" cy="8" r="1.6"/><circle cx="16" cy="7" r="1.2"/><circle cx="12" cy="13" r="2"/><circle cx="18" cy="16" r="1.4"/><circle cx="6.5" cy="17" r="1.1"/>',
    '<path d="M12 4l1.8 5.2L19 11l-5.2 1.8L12 18l-1.8-5.2L5 11l5.2-1.8z"/>',
    '<rect x="4.5" y="4.5" width="15" height="15" rx="2"/><path d="M4.5 9.5h15M4.5 14.5h15M9.5 4.5v15M14.5 4.5v15"/>',
    '<path d="M3.5 12c2-5 4-5 6 0s4 5 6 0 3-4 5-2"/>'
  ];
  const BT_CSS = ''
    + '.rxbt{position:fixed;inset:0;z-index:100001;display:flex;align-items:center;justify-content:center;box-sizing:border-box;padding:max(16px,env(safe-area-inset-top)) 16px max(16px,env(safe-area-inset-bottom));background:#0d0e11;color:#fff;font-family:inherit;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}'
    + '.rxbt-cv{position:absolute;inset:0;width:100%;height:100%;opacity:.06;pointer-events:none}'
    + '.rxbt-card{position:relative;width:min(100%,420px);box-sizing:border-box;padding:18px 18px 16px;border-radius:18px;background:#17181d;border:1px solid rgba(255,255,255,.08)}'
    + '.rxbt-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px}'
    + '.rxbt-txt{min-width:0;flex:1 1 auto}'
    + '.rxbt-cap{font-size:.72rem;letter-spacing:.06em;text-transform:uppercase;color:#7d8594;font-weight:600;line-height:1.2}'
    + '.rxbt-title{margin-top:5px;font-size:1.55rem;font-weight:700;line-height:1.15}'
    + '.rxbt-sub{margin-top:5px;font-size:.82rem;line-height:1.35;color:#a5abb5;min-height:2.7em}'
    + '.rxbt-cap span,.rxbt-title span,.rxbt-sub span,.rxbt-lab span{display:inline-block;will-change:opacity,transform}'
    + '.rxbt-fps{flex:none;text-align:right;line-height:1}.rxbt-fps b{display:block;font-size:2.1rem;font-weight:700;font-variant-numeric:tabular-nums;min-width:2.6ch}.rxbt-fps small{display:block;margin-top:4px;color:#7d8594;font-size:.75rem}'
    + '.rxbt-bars{display:flex;gap:8px;height:132px;margin-top:14px}'
    + '.rxbt-col{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;gap:8px}'
    + '.rxbt-well{position:relative;flex:1 1 auto;width:100%}'
    + '.rxbt-bar{position:absolute;left:0;right:0;bottom:0;height:20%;border-radius:99px;background:linear-gradient(180deg,#8fc8ff,#3b82f6);opacity:.3}'
    + '.rxbt-col svg{flex:none;width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;color:#5b6270}'
    + '.rxbt-col.on svg{color:#7db8ff}'
    + '.rxbt-foot{display:flex;align-items:center;gap:12px;margin-top:14px}'
    + '.rxbt-track{flex:1 1 auto;height:3px;border-radius:3px;background:rgba(255,255,255,.08);overflow:hidden}'
    + '.rxbt-track i{display:block;width:100%;height:100%;border-radius:3px;background:linear-gradient(90deg,#3b82f6,#8fc8ff);transform-origin:0 50%;transform:scaleX(0)}'
    + '.rxbt-lab{flex:none;font-size:.74rem;color:#7d8594}';

  function benchmark() {
    return new Promise(res => {
      const h = document.documentElement, N = 8, WARM = 500, TOTAL = 2500, SETTLE = 650, HOLD = 1700;
      const rawRaf = window.requestAnimationFrame.bind(window), rawCaf = window.cancelAnimationFrame.bind(window);
      const origRaf = window.requestAnimationFrame, origCaf = window.cancelAnimationFrame;
      const held = new Map(); let hid = 0x7ffe0000;
      window.requestAnimationFrame = cb => { const id = ++hid; held.set(id, cb); return id; };
      window.cancelAnimationFrame = id => { if (held.has(id)) held.delete(id); else rawCaf(id); };
      h.classList.add('rx-bench'); setSky(false);
      if (!document.getElementById('rxbt-css')) { const st = document.createElement('style'); st.id = 'rxbt-css'; st.textContent = BT_CSS; document.head.appendChild(st); }

      /* ----- layar uji ----- */
      const ov = document.createElement('div'); ov.className = 'rxbt'; ov.setAttribute('data-rx-bench', '1'); ov.setAttribute('role', 'status'); ov.setAttribute('aria-live', 'polite'); ov.setAttribute('aria-label', 'Menguji ponsel');
      const names = ['Resolusi', 'Batas FPS'].concat(TOGGLES.map(t => t[1]));
      ov.innerHTML = '<canvas class="rxbt-cv"></canvas><div class="rxbt-card"><div class="rxbt-head"><div class="rxbt-txt">'
        + '<div class="rxbt-cap"><span>Tes ponsel</span></div><div class="rxbt-title"><span>Mengukur\u2026</span></div><div class="rxbt-sub"><span>Tetap di layar ini.</span></div></div>'
        + '<div class="rxbt-fps"><b>0</b><small>fps</small></div></div>'
        + '<div class="rxbt-bars">' + BT_ICONS.map((ic, k) => '<div class="rxbt-col" title="' + names[k] + '"><div class="rxbt-well"><i class="rxbt-bar"></i></div><svg viewBox="0 0 24 24" aria-hidden="true">' + ic + '</svg></div>').join('') + '</div>'
        + '<div class="rxbt-foot"><div class="rxbt-track"><i></i></div><div class="rxbt-lab"><span>Mengukur setiap frame</span></div></div></div>';
      document.body.appendChild(ov);
      const cv = ov.querySelector('canvas'), card = ov.querySelector('.rxbt-card');
      const w = cv.width = Math.max(1, Math.round(window.innerWidth)), ch = cv.height = Math.max(1, Math.round(window.innerHeight));
      const bars = Array.prototype.slice.call(ov.querySelectorAll('.rxbt-bar')), cols = Array.prototype.slice.call(ov.querySelectorAll('.rxbt-col'));
      const capS = ov.querySelector('.rxbt-cap span'), titS = ov.querySelector('.rxbt-title span'), subS = ov.querySelector('.rxbt-sub span'), labS = ov.querySelector('.rxbt-lab span');
      const fpsB = ov.querySelector('.rxbt-fps b'), fill = ov.querySelector('.rxbt-track i');
      const lit = new Array(N).fill(false), hNow = new Array(N).fill(0.2);

      /* ----- beban uji (kanvas hampir tak terlihat, tetap digambar penuh) ----- */
      const x = cv.getContext('2d'), sp = document.createElement('canvas'); sp.width = sp.height = 96;
      const sx = sp.getContext('2d'), g = sx.createRadialGradient(40, 38, 2, 48, 48, 46);
      g.addColorStop(0, '#fff'); g.addColorStop(0.5, '#22d3ee'); g.addColorStop(1, 'rgba(8,60,90,0)'); sx.fillStyle = g; sx.fillRect(0, 0, 96, 96);

      const swap = (span, txt) => {
        if (reduced() || !span.animate) { span.textContent = txt; return; }
        const a = span.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-3px)' }], { duration: 120, easing: 'ease-in', fill: 'forwards' });
        a.onfinish = () => { span.textContent = txt; try { span.animate([{ opacity: 0, transform: 'translateY(3px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EASE }); } catch (e) { /* abaikan */ } a.cancel(); };
      };
      const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
      const lerp = (a, b, t) => a + (b - a) * t;

      let ended = false, phase = 'scan', t0 = 0, prev = 0, n = 0, tR = 0, result = null, safety = 0, holdT = 0;
      const dts = [], sSum = new Array(N).fill(0), sCnt = new Array(N).fill(0), ring = []; let lastTxt = 0, slow = 0;
      const finalH = new Array(N).fill(0.5), fromH = new Array(N).fill(0.5);

      const cleanup = r => {
        if (ended) return; ended = true; clearTimeout(safety); clearTimeout(holdT);
        ov.remove(); h.classList.remove('rx-bench');
        window.requestAnimationFrame = origRaf; window.cancelAnimationFrame = origCaf;
        held.forEach(cb => { try { rawRaf(cb); } catch (e) { /* abaikan */ } }); held.clear();   /* lanjutkan loop fitur lain */
        applyGlobal();                                                 /* kembalikan efek sesuai mode aktif */
        res(r);
      };
      const close = () => {
        if (ended || phase === 'closing') return; phase = 'closing'; clearTimeout(holdT);
        if (reduced() || !ov.animate) { cleanup(result); return; }
        const a = ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-in', fill: 'forwards' });
        a.onfinish = () => cleanup(result);
      };
      ov.addEventListener('click', () => { if (phase === 'result') close(); });

      const paintBars = P => {                                         /* P = posisi scan 0..N (kontinu) */
        for (let k = 0; k < N; k++) {
          const d = k + 0.5 - P, bump = Math.exp(-(d * d) / 0.3);          /* gelombang halus di sekitar posisi scan */
          const l = smooth(k - 0.1, k + 0.9, P), doneH = 0.34 + 0.3 * (k / (N - 1));
          let hh = lerp(0.2, doneH, l); hh += (0.98 - hh) * bump * 0.9;
          hNow[k] = hh;
          bars[k].style.height = (hh * 100).toFixed(1) + '%';
          bars[k].style.opacity = (0.3 + 0.7 * Math.max(l, bump)).toFixed(2);
          const on = l > 0.5; if (on !== lit[k]) { lit[k] = on; cols[k].classList.toggle('on', on); }
        }
      };

      const calc = () => {
        if (dts.length < 8) return null;
        const sorted = dts.slice().sort((a, b) => a - b);
        const keep = sorted.slice(0, Math.max(6, Math.floor(sorted.length * 0.9)));
        return 1000 / (keep.reduce((a, b) => a + b, 0) / keep.length);
      };

      const step = t => {
        if (ended) return;
        if (document.hidden) { cleanup(null); return; }               /* tab tersembunyi: batalkan tanpa mengubah apa pun */
        if (!t0) t0 = t;
        if (phase === 'scan') {
          const el_ = t - t0;
          if (prev) {
            const dt = t - prev, sl = Math.min(N - 1, Math.floor(el_ / TOTAL * N));
            sSum[sl] += dt; sCnt[sl]++;
            if (el_ > WARM) { dts.push(dt); if (dt > 33.4) slow++; }
            ring.push(dt); if (ring.length > 10) ring.shift();
          }
          prev = t; n++;
          x.globalCompositeOperation = 'source-over'; x.fillStyle = '#0d0e11'; x.fillRect(0, 0, w, ch);
          x.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 450; i++) x.drawImage(sp, (i * 97 + n * 7) % w, (i * 53 + n * 3) % ch, 90, 90);
          x.globalCompositeOperation = 'source-over';
          const P = Math.min(1, el_ / TOTAL) * N;
          paintBars(P); fill.style.transform = 'scaleX(' + (P / N).toFixed(4) + ')';
          if (t - lastTxt > 180 && ring.length > 2) { lastTxt = t; fpsB.textContent = Math.round(1000 / (ring.reduce((a, b) => a + b, 0) / ring.length)); }
          if (el_ >= TOTAL) {
            const fps = calc();
            if (!(fps > 0)) { cleanup(null); return; }
            const ram = navigator.deviceMemory || 8, pick = fps >= 48 && ram > 3 ? 'maks' : fps >= 30 && ram > 1 ? 'seimbang' : 'hemat';
            result = { mode: pick, fps: Math.round(fps) };
            write('rx-gfx-test', JSON.stringify(result));
            /* tinggi akhir tiap bar: tangga naik halus + sedikit variasi dari fps terukur per tahap */
            const per = sSum.map((sm, k) => sCnt[k] ? 1000 / (sm / sCnt[k]) : fps), best = Math.max.apply(null, per) || 1;
            for (let k = 0; k < N; k++) { fromH[k] = hNow[k]; finalH[k] = 0.34 + 0.3 * (k / (N - 1)) + 0.28 * Math.min(1, per[k] / best); }
            const pct = dts.length ? Math.round(slow / dts.length * 100) : 0, info = [pct + '% frame lambat'];
            if (navigator.deviceMemory) info.push('RAM ' + navigator.deviceMemory + ' GB');
            try { if (performance.memory) info.push('memori aplikasi ' + Math.round(performance.memory.usedJSHeapSize / 1048576) + ' MB'); } catch (e) { /* abaikan */ }
            fpsB.textContent = result.fps; swap(capS, 'Cocok untuk ponsel kamu'); swap(titS, nameOf(pick)); swap(subS, info.join(' \u00b7 ')); swap(labS, 'Selesai');
            phase = 'result'; tR = t; fill.style.transform = 'scaleX(1)';
            holdT = setTimeout(close, SETTLE + HOLD);
          }
        } else if (phase === 'result') {
          const e = Math.min(1, (t - tR) / SETTLE), ee = 1 - Math.pow(1 - e, 3);
          for (let k = 0; k < N; k++) { bars[k].style.height = (lerp(fromH[k], finalH[k], ee) * 100).toFixed(1) + '%'; bars[k].style.opacity = (1).toString(); if (!lit[k]) { lit[k] = true; cols[k].classList.add('on'); } }
          if (e >= 1) return;                                          /* selesai menetap: tidak perlu loop lagi */
        }
        rawRaf(step);
      };

      /* muncul halus, lalu mulai mengukur (0,5 dtk pertama = pemanasan) */
      if (!reduced() && ov.animate) { try { ov.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' }); card.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: EASE }); } catch (e) { /* abaikan */ } }
      paintBars(0);
      try { rawRaf(step); } catch (e) { cleanup(null); }
      safety = setTimeout(() => { if (!ended) cleanup(result); }, TOTAL + SETTLE + HOLD + 4000);   /* pengaman: tes tidak boleh menggantung */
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
