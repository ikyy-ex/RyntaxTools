/* Pemilih warna bawaan aplikasi + bilah atas berwarna tema yang menampilkan nama menu saat di-scroll. */
(() => {
  const css = document.createElement('style');
  css.textContent = `
#rx-nav{position:fixed;left:0;right:0;top:0;z-index:2147483000;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);background:linear-gradient(180deg,var(--rx-theme,#152c55) 0,color-mix(in srgb,var(--rx-theme,#152c55) 45%,#101113) 260px,#101113 600px),#101113;color:#fff;text-align:center;font-weight:700;font-size:1.02rem;opacity:0;pointer-events:none;transition:opacity .25s ease}
#rx-nav b{display:block;height:52px;line-height:52px}
#rx-nav.on{opacity:1}
/* Music: di bawah tombol cari (1000) dan pemutar penuh, tab lengket turun di bawah bilah */
body.rx-music-view #rx-nav{z-index:990}
html:root body.rx-music-view .rm .sp-top{top:calc(52px + env(safe-area-inset-top,0px))}
#rx-set .rxset-bar{position:sticky;top:0;z-index:5;background:color-mix(in srgb,var(--rx-theme,#152c55) 88%,transparent);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
#rx-cp{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.55)}
#rx-cp .s{width:100%;max-width:460px;box-sizing:border-box;padding:20px 20px calc(20px + env(safe-area-inset-bottom,0px));border-radius:24px 24px 0 0;background:#1c1d21;color:#fff;animation:rx-up .25s ease}
#rx-cp h3{display:flex;justify-content:space-between;align-items:center;margin:0 0 16px;font-size:1.1rem}
#rx-cp h3 i{width:44px;height:44px;border-radius:12px;border:1px solid #fff3}
#rx-cp .g{display:grid;grid-template-columns:repeat(6,1fr);gap:10px}
#rx-cp .g button{aspect-ratio:1;border-radius:50%;border:2px solid #ffffff22;padding:0}
#rx-cp label{display:block;margin-top:14px;font-size:.8rem;color:#a3a3ab}
#rx-cp input{-webkit-appearance:none;appearance:none;width:100%;height:14px;margin-top:8px;border-radius:99px}
#rx-cp input::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;border-radius:50%;background:#fff;box-shadow:0 1px 5px #000a}
#rx-cp .a{display:flex;gap:10px;margin-top:20px}
#rx-cp .a button{flex:1;height:48px;border:0;border-radius:14px;font-weight:700;background:#2a2c31;color:#fff}
#rx-cp .a .ok{background:var(--rxs-accent,#34c759)}
@keyframes rx-up{from{transform:translateY(100%)}}
@media (prefers-reduced-motion:reduce){#rx-nav,#rx-cp .s{transition:none;animation:none}}`;
  document.head.appendChild(css);

  /* ---------- Pemilih warna ---------- */
  const hex = (h, s, l) => { const f = n => { const k = (n + h / 30) % 12, a = s / 100 * Math.min(l / 100, 1 - l / 100); return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
  const hsl = v => { const [r, g, b] = [1, 3, 5].map(i => parseInt(v.substr(i, 2), 16) / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, l = (M + m) / 2;
    const h = !d ? 0 : M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, d ? d / (1 - Math.abs(2 * l - 1)) * 100 : 0, l * 100]; };
  const SW = ['#ef4444', '#f97316', '#fbbf24', '#34c759', '#14b8a6', '#38bdf8', '#3b82f6', '#6366f1', '#8b5cf6', '#ec4899', '#101113', '#ffffff'];
  function picker(target) {
    let val = target.value;
    const el = document.createElement('div'); el.id = 'rx-cp';
    el.innerHTML = '<div class="s" role="dialog" aria-label="Pilih warna"><h3>Pilih warna<i></i></h3><div class="g">' + SW.map(c => '<button type="button" data-c="' + c + '" aria-label="' + c + '" style="background:' + c + '"></button>').join('') +
      '</div><label>Rona<input type="range" max="360"></label><label>Saturasi<input type="range" max="100"></label><label>Kecerahan<input type="range" max="100"></label><div class="a"><button type="button">Batal</button><button type="button" class="ok">Simpan</button></div></div>';
    const [H, S, L] = el.querySelectorAll('input'), chip = el.querySelector('h3 i');
    const paint = () => { chip.style.background = val;
      H.style.background = 'linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)';
      S.style.background = 'linear-gradient(90deg,' + hex(+H.value, 0, +L.value) + ',' + hex(+H.value, 100, +L.value) + ')';
      L.style.background = 'linear-gradient(90deg,#000,' + hex(+H.value, +S.value, 50) + ',#fff)'; };
    const load = v => { val = v; const c = hsl(v); H.value = c[0]; S.value = c[1]; L.value = c[2]; paint(); };
    el.addEventListener('input', () => { val = hex(+H.value, +S.value, +L.value); paint(); });
    el.addEventListener('click', e => {
      e.stopPropagation();
      if (e.target.dataset.c) return load(e.target.dataset.c);
      if (e.target.classList.contains('ok')) { target.value = val; ['input', 'change'].forEach(t => target.dispatchEvent(new Event(t, { bubbles: true }))); el.remove(); }
      else if (e.target === el || e.target.closest('.a')) el.remove();
    });
    document.body.appendChild(el); load(val);
  }
  document.addEventListener('click', e => { const t = e.target; if (t.matches && t.matches('input[type=color]')) { e.preventDefault(); picker(t); } }, true);

  /* ---------- Bilah atas ---------- */
  const NAMES = { search: 'Tools', rewards: 'Leaderboard', profile: 'Profil' }; /* bilah untuk ini dan Ryntax Music */
  const nav = document.createElement('div'); nav.id = 'rx-nav'; nav.innerHTML = '<b></b>'; nav.setAttribute('aria-hidden', 'true');
  document.body.appendChild(nav);
  const name = () => {
    if (document.body.classList.contains('rx-music-view')) return document.querySelector('.rm-salam') ? 'Beranda' : 'Ryntax Music';
    const p = document.querySelector('.page.active'); if (!p) return '';
    const id = p.id.replace(/-page$/, '');
    if (id === 'profile') return (p.querySelector('.pfx-name,.pfx h2') || {}).textContent || 'Profil';
    return NAMES[id] || '';
  };
  const hide = () => nav.classList.remove('on');
  document.addEventListener('scroll', e => {
    const t = e.target === document ? document.scrollingElement : e.target;
    /* hanya gulir halaman utama; daftar kecil dan Pengaturan punya bilah sendiri */
    if (!t || t.id === 'rx-set' || t.clientHeight < innerHeight * .6 || t.closest('#rx-set,#rx-cp,.rt-modal,.rm-np,.rm-sheet,#rx-dock')) return;
    const n = name(); if (nav.firstChild.textContent !== n) nav.firstChild.textContent = n;
    nav.classList.toggle('on', !!n && t.scrollTop > 70);
  }, { capture: true, passive: true });
  addEventListener('hashchange', hide);
  document.addEventListener('click', e => { if (e.target.closest('[data-rx],.back-btn,[data-a]')) hide(); }, true);
})();
