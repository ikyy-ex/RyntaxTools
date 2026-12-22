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
  const isApk = () => true; /* WEB = APK: web memakai tingkat efek dan latar yang sama dengan aplikasi */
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

  /* ---------- halaman Performa: kartu status + tes di tempat ---------- */
  const nameOf = m => MODES.find(x => x[0] === m)[1];
  const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  const lastTest = () => { try { const t = JSON.parse(read('rx-gfx-test') || 'null'); return t && PRESET[t.mode] ? t : null; } catch (e) { return null; } };
  const DESC = { auto: 'Sesuai kemampuan ponsel', hemat: 'Paling ringan, untuk ponsel dengan RAM kecil.', seimbang: 'Efek lengkap dengan batas aman.', maks: 'Semua efek aktif.', kustom: 'Atur setiap pilihan.' };
  /* urutan = 8 bar: [kunci, nama, ikon] */
  const ITEMS = [
    ['glow', 'Cahaya neon', '<circle cx="12" cy="12" r="3.5"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M6 6l1.4 1.4M16.6 16.6L18 18M18 6l-1.4 1.4M7.4 16.6L6 18"/>'],
    ['shadow', 'Bayangan', '<path d="M12 4l8 4.5-8 4.5-8-4.5zM4 13l8 4.5 8-4.5"/>'],
    ['parts', 'Partikel', '<circle cx="7" cy="8" r="2"/><circle cx="16" cy="7" r="1.5"/><circle cx="12" cy="14" r="2.5"/><circle cx="18" cy="17" r="1.5"/>'],
    ['dust', 'Debu cahaya', '<path d="M12 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>'],
    ['grid', 'Latar kisi', '<path d="M4 4h16v16H4zM4 12h16M12 4v16"/>'],
    ['wave', 'Animasi halus', '<path d="M3 12c2-5 4-5 6 0s4 5 6 0 4-4 6 0"/>'],
    ['res', 'Resolusi', '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7 15l4-4 3 3 3-3"/>'],
    ['fps', 'Batas FPS', '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>']
  ];
  const CHOICES = { res: [['low', 'Rendah'], ['medium', 'Sedang'], ['high', 'Tinggi']], fps: [['0', 'Tanpa batas'], ['30', '30'], ['45', '45'], ['60', '60']] };
  const svg = p => '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';
  const CSS = `.pf{color:#fff;font-size:.9rem;text-align:left}.pf button{font:inherit;color:inherit;background:none;border:0;margin:0;cursor:pointer;text-align:left}.pf button:disabled{cursor:default}
.pf svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;flex:none}
.pf-hero{position:relative;overflow:hidden;isolation:isolate;border-radius:22px;padding:16px 16px 12px;background:linear-gradient(135deg,#171b26,#26365c);border:1px solid #ffffff17}
.pf-glow{position:absolute;z-index:-1;width:230px;height:230px;border-radius:50%;left:0;top:-90px;opacity:0;transition:opacity .5s;background:radial-gradient(circle,#9b6cffaa,transparent 68%)}.pf-glow+.pf-glow{left:auto;right:-40px;background:radial-gradient(circle,#3b82f699,transparent 68%)}.pf-hero.run .pf-glow{opacity:1}
.pf-head{display:flex;justify-content:space-between;gap:12px}.pf-cap{font-size:.68rem;font-weight:700;color:#a9b4c8;text-transform:uppercase}.pf-title{font-size:1.5rem;font-weight:700}.pf-sub{font-size:.8rem;color:#b8c0d0}
.pf-num{text-align:right;flex:none}.pf-num b{font-size:2.1rem;line-height:1;font-variant-numeric:tabular-nums}.pf-num small{color:#8d97ab}.pf-num div{font-size:.72rem;color:#8d97ab}
.pf-bars{display:flex;gap:7px;margin-top:12px}.pf-col{flex:1;display:flex;flex-direction:column;align-items:center;gap:7px;min-width:0}.pf-well{position:relative;width:100%;height:74px;border-radius:99px}.run .pf-well{background:#ffffff12}
.pf-well i{position:absolute;left:0;right:0;bottom:0;border-radius:99px;background:linear-gradient(#5b8cff,#a9d8ff);transition:height .45s cubic-bezier(.22,.8,.24,1),opacity .3s}.run .pf-well i{transition:none}
.pf-foot{font-size:.72rem;color:#a9b4c8;margin-top:8px}.pf-line{position:absolute;left:0;bottom:0;height:2px;width:100%;background:#6ea8ff;transform-origin:0 50%;transform:scaleX(0)}
.pf-act{display:none;gap:8px;align-items:center;margin-top:10px}.pf-act button{padding:9px 14px;border-radius:99px;font-weight:600}.pf .pf-use{background:#a9cdf5;color:#0c1a30}.pf .pf-use:disabled{opacity:.3}.pf .pf-x{margin-left:auto}
.pf h4{margin:16px 6px 7px;font-size:.74rem;color:#8d97ab}.pf-card{border-radius:18px;overflow:hidden;background:#1b1d22}
.pf .pf-row{display:flex;align-items:center;gap:11px;width:100%;min-height:48px;padding:8px 12px;box-sizing:border-box}.pf .pf-row+.pf-row{border-top:1px solid #ffffff10}.pf-ic{display:grid;place-items:center;width:26px;height:26px;border-radius:8px;background:#ffffff1c}.pf-row>span:nth-child(2){flex:1;min-width:0}.pf-row small{display:block;font-size:.72rem;color:#8d97ab}.pf-val{color:#9cc3ff;white-space:nowrap}
.pf-sw{width:44px;height:26px;border-radius:99px;background:#3a3d45;position:relative;flex:none}.pf-sw::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .2s}[aria-checked=true]>.pf-sw{background:var(--rx-accent,#30d158)}[aria-checked=true]>.pf-sw::after{transform:translateX(18px)}.pf-row:disabled .pf-sw{opacity:.4}.pf-row:disabled .pf-val{color:#8d97ab}.pf-note{font-size:.72rem;color:#8d97ab;margin:7px 6px}
.pf-back{position:fixed;inset:0;z-index:100002}.pf-pop{position:fixed;width:230px;max-height:70vh;overflow:auto;border-radius:18px;background:#22262cf5;border:1px solid #ffffff22;box-shadow:0 18px 50px #000a;transform-origin:100% 0}.pf-pop button{display:flex;gap:8px;width:100%;padding:9px 12px}.pf-pop i{width:14px;font-style:normal}.pf-pop small{display:block;font-size:.72rem;color:#9aa3b2}`;

  /* pilihan melayang di bawah baris yang ditekan */
  function menu(anchor, list, current, onPick) {
    const back = document.createElement('div'); back.className = 'pf pf-back';
    back.innerHTML = '<div class="pf-pop" role="listbox">' + list.map(o => '<button type="button" role="option" aria-selected="' + (o[0] === current) + '" data-v="' + o[0] + '"><i>' + (o[0] === current ? '✓' : '') + '</i><span>' + o[1] + (o[2] ? '<small>' + o[2] + '</small>' : '') + '</span></button>').join('') + '</div>';
    document.body.appendChild(back);
    const pop = back.firstChild, r = anchor.getBoundingClientRect();
    pop.style.left = Math.max(8, Math.min(r.right - 236, innerWidth - 238)) + 'px';
    pop.style.top = Math.max(8, Math.min(r.bottom - 6, innerHeight - pop.offsetHeight - 8)) + 'px';
    if (!reduced() && pop.animate) pop.animate([{ opacity: 0, transform: 'scale(.85)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.22,.8,.24,1)' });
    back.onclick = e => { const b = e.target.closest('[data-v]'); back.remove(); if (b) onPick(b.dataset.v); };
  }

  function mount(host) {
    if (!host) return;
    if (!document.getElementById('pf-css')) { const st = document.createElement('style'); st.id = 'pf-css'; st.textContent = CSS; document.head.appendChild(st); }
    if (host._pfOff) host._pfOff();
    const row = (key, icon, title, end, sub) => '<button type="button" class="pf-row" data-k="' + key + '"><span class="pf-ic">' + svg(icon) + '</span><span>' + title + (sub != null ? '<small>' + sub + '</small>' : '') + '</span>' + end + '</button>';
    host.innerHTML = '<div class="pf"><div class="pf-hero"><i class="pf-glow"></i><i class="pf-glow"></i><div class="pf-head" aria-live="polite"><div><div class="pf-cap"></div><div class="pf-title"></div><div class="pf-sub"></div></div><div class="pf-num"><b></b><small></small><div></div></div></div>'
      + '<div class="pf-bars">' + ITEMS.map(x => '<div class="pf-col" title="' + x[1] + '"><div class="pf-well"><i></i></div>' + svg(x[2]) + '</div>').join('') + '</div><div class="pf-foot"></div>'
      + '<div class="pf-act"><button type="button" class="pf-use"></button><button type="button" class="pf-again">Tes lagi</button><button type="button" class="pf-x">Tutup</button></div><i class="pf-line"></i></div>'
      + '<h4>Mode</h4><div class="pf-card">' + row('mode', '<path d="M4 7h16M4 12h16M4 17h16"/>', 'Mode performa', '<span class="pf-val"></span>') + row('test', '<path d="M4 16a8 8 0 1116 0M12 16l4-5"/>', 'Tes ponsel', '<span class="pf-val">›</span>', '') + '</div>'
      + '<h4>Rincian</h4><div class="pf-card">' + ITEMS.map(x => row(x[0], x[2], x[1], CHOICES[x[0]] ? '<span class="pf-val"></span>' : '<span class="pf-sw"></span>')).join('') + '</div><div class="pf-note"></div></div>';
    const $ = s => host.querySelector(s), bars = [].slice.call(host.querySelectorAll('.pf-well i')), hero = $('.pf-hero'), line = $('.pf-line');
    let result = null, running = false;
    const text = (cap, title, sub, num, of, unit, foot) => ['.pf-cap', '.pf-title', '.pf-sub', '.pf-num b', '.pf-num small', '.pf-num div', '.pf-foot'].forEach((s, i) => { $(s).textContent = [cap, title, sub, num, of, unit, foot][i]; });
    const bar = (i, h, o) => { bars[i].style.height = h + '%'; bars[i].style.opacity = o; };

    function sync() {
      if (running) return;
      const m = mode(), eff = m === 'kustom' ? custom() : PRESET[m === 'auto' ? level() : m], last = lastTest();
      const on = ITEMS.map(x => x[0] === 'res' ? eff.res !== 'low' : x[0] === 'fps' ? eff.fps !== 30 : !!eff[x[0]]), n = on.filter(Boolean).length;
      on.forEach((v, i) => bar(i, v ? 40 + i * 8.5 : 22, v ? 1 : .25));
      $('[data-k="mode"] .pf-val').textContent = (m === 'auto' ? 'Otomatis · ' + nameOf(level()) : nameOf(m)) + ' ⇕';
      $('[data-k="test"] small').textContent = last ? 'Terakhir: cocok ' + nameOf(last.mode) + ', ' + (+last.fps) + ' fps' : 'Ukur dan pilih mode yang cocok';
      ITEMS.forEach(x => {
        const b = $('[data-k="' + x[0] + '"]'), ch = CHOICES[x[0]];
        b.disabled = m !== 'kustom';
        if (ch) b.querySelector('.pf-val').textContent = (ch.find(c => c[0] === String(eff[x[0]])) || ch[0])[1];
        else { b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(!!eff[x[0]])); }
      });
      $('.pf-note').textContent = m === 'kustom' ? 'Berlaku langsung.' : 'Ubah lewat Kustom.';
      $('.pf-act').style.display = result ? 'flex' : 'none';
      if (result) {
        text('Hasil tes', nameOf(result.mode), result.info, result.fps, '', 'fps', 'Cocok untuk ponsel kamu');
        const used = m === result.mode || (m === 'auto' && level() === result.mode), use = $('.pf-use');
        use.disabled = used; use.textContent = (used ? 'Sedang dipakai ' : 'Pakai ') + nameOf(result.mode);
      } else text(m === 'auto' ? 'Otomatis' : 'Mode', nameOf(m === 'auto' ? level() : m), m === 'auto' ? 'Disetel untuk ponsel ini.' : DESC[m], n, '/8', 'efek', n + ' dari 8 efek aktif');
    }

    /* Tes di dalam kartu: 0,5 dtk pemanasan, loop fitur lain ditahan selama mengukur */
    function test() {
      if (running) return;
      running = true; result = null;
      const raf = window.requestAnimationFrame, caf = window.cancelAnimationFrame, held = new Map(); let id = 0x7ffe0000;
      window.requestAnimationFrame = cb => { held.set(++id, cb); return id; };
      window.cancelAnimationFrame = i => { if (!held.delete(i)) caf.call(window, i); };
      let top = host; while (top.parentNode && top.parentNode !== document.body) top = top.parentNode;
      top.setAttribute('data-rx-bench', '1'); document.documentElement.classList.add('rx-bench'); setSky(false);
      $('.pf-act').style.display = 'none'; hero.classList.add('run'); $('[data-k="test"]').disabled = $('[data-k="mode"]').disabled = true;
      text('Tes ponsel', 'Mengukur…', 'Tetap di layar ini.', 0, '', 'fps', 'Mengukur setiap frame');
      let t0 = 0, prev = 0, shown = 0; const dts = [];
      const done = () => {
        window.requestAnimationFrame = raf; window.cancelAnimationFrame = caf;
        held.forEach(cb => raf.call(window, cb));
        top.removeAttribute('data-rx-bench'); document.documentElement.classList.remove('rx-bench');
        hero.classList.remove('run'); line.style.transform = 'scaleX(0)'; running = false;
        $('[data-k="test"]').disabled = $('[data-k="mode"]').disabled = false;
        applyGlobal(); sync();
      };
      const step = t => {
        if (!host.isConnected || document.hidden) return done();
        t0 = t0 || t; const el = t - t0;
        if (prev && el > 500) dts.push(t - prev);
        prev = t;
        if (!reduced()) {
          for (let i = 0; i < 8; i++) bar(i, (58 + 22 * Math.sin(el / 210 - i * .8) + i * 2).toFixed(1), 1);
          [].forEach.call(hero.querySelectorAll('.pf-glow'), (g, i) => { g.style.transform = 'translate(' + (Math.sin(el / 620 + i * 3) * 80).toFixed(1) + 'px,' + (Math.cos(el / 480 + i) * 35).toFixed(1) + 'px)'; });
        }
        line.style.transform = 'scaleX(' + Math.min(1, el / 4000).toFixed(3) + ')';
        if (el - shown > 250 && dts.length > 8) { shown = el; $('.pf-num b').textContent = Math.round(10000 / dts.slice(-10).reduce((a, b) => a + b, 0) * 1); }
        if (el < 4000) return raf.call(window, step);
        if (dts.length < 8) return done();
        const keep = dts.slice().sort((a, b) => a - b).slice(0, Math.floor(dts.length * .9)), fps = 1000 / (keep.reduce((a, b) => a + b, 0) / keep.length);
        const ram = navigator.deviceMemory, pick = fps >= 48 && (ram || 8) > 3 ? 'maks' : fps >= 30 && (ram || 8) > 1 ? 'seimbang' : 'hemat';
        write('rx-gfx-test', JSON.stringify({ mode: pick, fps: Math.round(fps) }));
        result = { mode: pick, fps: Math.round(fps), info: Math.round(dts.filter(d => d > 33.4).length / dts.length * 100) + '% frame lambat' + (ram ? ' · RAM ' + ram + ' GB' : '') };
        done(); if (mode() === 'auto') emit();
      };
      raf.call(window, step);
    }

    host.onclick = e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      const k = b.dataset.k;
      if (k === 'test' || b.classList.contains('pf-again')) test();
      else if (b.classList.contains('pf-x')) { result = null; sync(); }
      else if (b.classList.contains('pf-use')) setMode(result.mode);
      else if (k === 'mode') menu(b, MODES.map(x => [x[0], x[1], DESC[x[0]]]), mode(), setMode);
      else if (CHOICES[k]) menu(b, CHOICES[k], String(custom()[k]), v => setCustom(k, k === 'fps' ? +v : v));
      else if (k) setCustom(k, !custom()[k]);
    };
    const onGfx = () => { if (!host.isConnected) return off(); sync(); };
    const off = () => window.removeEventListener('rx:gfx', onGfx);
    window.addEventListener('rx:gfx', onGfx); host._pfOff = off;
    sync();
  }

  window.RxGfx = {
    mode, setMode, opts, setCustom, mount,
    level, apply: applyGlobal, preset: n => PRESET[n],
    quality: () => { const o = opts(); if (o) return o.res; const l = level(); return l === 'hemat' ? 'low' : l === 'seimbang' ? 'medium' : 'auto'; },
    fps: () => { const o = opts(); if (o) return o.fps; return level() === 'hemat' ? 30 : 0; },
    dpr: max => Math.min(window.devicePixelRatio || 1, max, { low: 1, medium: 1.5 }[window.RxGfx.quality()] || max)
  };
})();
