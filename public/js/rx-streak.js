/* =====================================================================
   RYNTAX STREAK & COINS REWARDS — js/rx-streak.js
   Menggantikan kartu "RYNTAX Music" di Beranda. Seluruh hadiah dihitung dan
   divalidasi di server (SQL-STREAK-REWARDS.sql) lalu masuk ke saldo RYNTAX
   Coins yang sama (tabel coin_wallets). File ini hanya:
     1) melaporkan aktivitas nyata ke server,
     2) menampilkan kalender streak, misi, achievement, dan notifikasi Coins.
   Tidak mengubah saldo secara lokal: angka saldo selalu diambil dari server.
   ===================================================================== */
(function () {
  'use strict';
  /* Tabel hadiah ini HARUS sama dengan rx__streak_reward / rx__streak_bonus di SQL (server tetap yang menentukan). */
  const R10 = [5, 5, 10, 10, 15, 15, 50, 10, 15, 100];
  const rewardOf = d => d < 1 ? 0 : d <= 10 ? R10[d - 1] : d <= 20 ? 10 : d <= 30 ? 15 : 20;
  const bonusOf = d => d === 365 ? 3000 : d === 100 ? 1000 : d === 50 ? 300 : d === 30 ? 200 : (d >= 20 && d % 10 === 0) ? 100 : 0;
  const nextMilestone = from => { for (let d = Math.max(1, from); d < from + 400; d++) if (bonusOf(d) > 0) return d; return from; };
  const prevMilestone = upto => { for (let d = upto; d >= 1; d--) if (bonusOf(d) > 0) return d; return 0; };
  const TIERS = [['easy', 'Mudah', 20], ['medium', 'Menengah', 50], ['hard', 'Sulit', 100]];
  const MISSION_ICON = { login: 'fa-right-to-bracket', tools: 'fa-toolbox', ai: 'fa-robot', game: 'fa-gamepad', finish: 'fa-flag-checkered', win: 'fa-trophy' };

  const $ = (s, r) => (r || document).querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = n => (Number(n) || 0).toLocaleString('id-ID');
  const wibDay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const reduce = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

  const S = {
    el: null, tab: 'streak', page: null, state: null, uid: null, authKnown: false, err: '', loading: false,
    chain: Promise.resolve(), seen: new Set(), seenDay: '', checked: '', toastQ: [], popup: false
  };

  /* ---------- Supabase ---------- */
  const sb = () => window.RYNTAX_SUPABASE || null;
  async function getUid() {
    try { const c = sb(); if (!c) return null; const { data } = await c.auth.getSession(); return (data && data.session && data.session.user && data.session.user.id) || null; } catch (e) { return null; }
  }
  function rpc(name, args) {
    const c = sb(); if (!c) return Promise.reject(new Error('Supabase belum siap'));
    return c.rpc(name, args || {}).then(r => { if (r.error) throw r.error; return r.data; });
  }
  function isSetupError(e) {
    const m = String((e && (e.message || e.code)) || '');
    return /PGRST202|42883|42P01|does not exist|Could not find the function|schema cache/i.test(m);
  }
  function fail(e) {
    if (isSetupError(e)) { S.err = 'setup'; console.warn('[Streak] Fungsi server belum ada. Jalankan SQL-STREAK-REWARDS.sql di Supabase > SQL Editor.', e && e.message); }
    else { S.err = 'net'; console.warn('[Streak]', e && e.message); }
    render();
  }
  const enqueue = fn => { const p = S.chain.then(fn); S.chain = p.catch(() => { }); return p; };

  /* ---------- Hasil dari server ---------- */
  function handle(res) {
    if (!res) return;
    S.err = '';
    if (res.state) S.state = res.state;
    const aw = (res.awards || []).filter(a => a && a.amount > 0);
    if (aw.length) {
      syncCoins();
      aw.forEach(a => { try { window.RT && RT.notif && RT.notif.push('reward', '+' + a.amount + ' Coins', a.label); } catch (e) { } });
      const streak = aw.find(a => a.kind === 'streak');
      const mile = aw.find(a => a.kind === 'milestone');
      const rest = aw.filter(a => a !== streak && a !== mile);
      if (!streak && mile) rest.unshift(mile);
      rest.forEach(a => S.toastQ.push(a));
      if (streak) showReward(streak, mile); else flushToasts();
    }
    render();
  }
  function syncCoins() {
    try { if (window.RT && RT.coins && RT.coins.refresh) RT.coins.refresh(true); } catch (e) { }
  }

  /* ---------- Check-in & aktivitas ---------- */
  function checkin(force) {
    return enqueue(async () => {
      const id = await getUid();
      S.authKnown = true;
      if (!id) { S.uid = null; S.state = null; render(); return; }
      const key = id + ':' + wibDay();
      if (!force && S.checked === key && S.state) return;
      S.uid = id; S.loading = true; render();
      try { S.checked = key; handle(await rpc('rx_checkin')); }
      catch (e) { S.checked = ''; fail(e); }
      finally { S.loading = false; render(); }
    });
  }
  function refresh() {
    return enqueue(async () => {
      if (!S.uid) return;
      try { handle({ state: await rpc('rx_state') }); } catch (e) { fail(e); }
    });
  }
  function activity(kind, ref) {
    ref = String(ref == null || ref === '' ? 'x' : ref).slice(0, 64);
    const day = wibDay();
    if (S.seenDay !== day) { S.seen.clear(); S.seenDay = day; }
    const key = kind + ':' + ref;
    if (S.seen.has(key)) return Promise.resolve(null);
    S.seen.add(key);
    return enqueue(async () => {
      const id = S.uid || await getUid();
      if (!id) return;
      S.uid = id;
      try { handle(await rpc('rx_activity', { p_kind: kind, p_ref: ref })); }
      catch (e) { S.seen.delete(key); if (isSetupError(e)) fail(e); }
    });
  }
  /* Selesai/menang pertandingan. ref harus unik per pertandingan. */
  function match(ref, won) {
    ref = String(ref || ('m-' + Date.now().toString(36)));
    activity('finish', ref);
    if (won) activity('win', ref);
  }

  /* ---------- Penyadap aksi nyata (tanpa mengubah fitur lama) ---------- */
  function hookApp() {
    const RT = window.RT;
    if (RT && RT.xp && !RT.xp._rxs) {
      RT.xp._rxs = 1;
      const mu = RT.xp.markUsedTool;
      RT.xp.markUsedTool = function (id) { try { activity('tool', id); } catch (e) { } return mu.apply(this, arguments); };
      const mp = RT.xp.markPlayed;
      RT.xp.markPlayed = function (id) { try { activity('game', id); } catch (e) { } return mp.apply(this, arguments); };
      const aw = RT.xp.award;
      RT.xp.award = function (action) {
        try { if (action === 'solitaire-win' || /^sudoku-/.test(String(action))) match(action + '-' + Date.now().toString(36), true); } catch (e) { }
        return aw.apply(this, arguments);
      };
    }
    if (!window.__rxsFetch) {
      window.__rxsFetch = 1;
      const of = window.fetch;
      if (typeof of === 'function') {
        window.fetch = function () {
          const p = of.apply(this, arguments);
          try {
            const a0 = arguments[0], u = typeof a0 === 'string' ? a0 : (a0 && a0.url) || '';
            if (/\/api\/snifox(?:[/?#]|$)/.test(u)) p.then(r => { if (r && r.ok) activity('ai', 'snifox'); }, () => { });
          } catch (e) { }
          return p;
        };
      }
    }
  }

  /* ---------- Tampilan ---------- */
  function fallbackState() {
    return { streak_day: 0, claimed_today: false, next_day: 1, missions: [], achievements: [], earned_today: 0, daily_cap: 60, all_bonus: 10, best_day: 0, total_days: 0 };
  }
  const coinsNow = () => { try { return (window.RT && RT.xp && RT.xp.data && RT.xp.data.coins) || 0; } catch (e) { return 0; } };

  /* Halaman kalender (10 hari per halaman). Otomatis mengikuti hari streak aktif; bisa digeser manual. */
  function focusDay(st) { return Math.max(1, (st.claimed_today ? st.streak_day : st.next_day) || 1); }
  function curPage(st) { return S.page != null ? S.page : Math.floor((focusDay(st) - 1) / 10); }
  function dayTiles(st) {
    const eff = st.streak_day || 0, nxt = st.next_day || 1, claimed = !!st.claimed_today;
    const base = curPage(st) * 10;
    let h = '';
    for (let i = 1; i <= 10; i++) {
      const d = base + i, bon = bonusOf(d);
      const done = S.uid && d <= eff;
      const today = S.uid && d === (claimed ? eff : nxt);
      const big = d === 7 || bon > 0;
      const ic = bon > 0 ? 'fa-trophy' : d === 7 ? 'fa-gift' : 'fa-coins';
      h += '<div class="rxs-day' + (done ? ' done' : '') + (today ? ' today' : '') + (big ? ' big' : '') + '"><small>Hari ' + d + '</small><i class="fas ' + ic + ' ic"></i><b>+' + rewardOf(d) + '</b>' + (bon > 0 ? '<em>+' + num(bon) + '</em>' : '') + '</div>';
    }
    return h;
  }

  function streakBody(st) {
    const eff = st.streak_day || 0, claimed = !!st.claimed_today;
    const page = curPage(st), from = page * 10 + 1;
    const nextDay = claimed ? eff + 1 : (st.next_day || 1);
    const ms = nextMilestone(claimed ? eff + 1 : nextDay), pm = prevMilestone(eff);
    const pct = ms > pm ? Math.max(0, Math.min(100, (eff - pm) / (ms - pm) * 100)) : 0;
    return '<div class="rxs-pager"><button type="button" class="rxs-pg" data-rxs="pg:-1" aria-label="Halaman sebelumnya"' + (page <= 0 ? ' disabled' : '') + '><i class="fas fa-chevron-left"></i></button>' +
      '<span>Hari ' + from + '–' + (from + 9) + '</span><button type="button" class="rxs-pg" data-rxs="pg:1" aria-label="Halaman berikutnya"><i class="fas fa-chevron-right"></i></button></div>' +
      '<div class="rxs-cal">' + dayTiles(st) + '</div>' +
      '<div class="rxs-prog"><div class="row"><span>Milestone hari ke-' + ms + '</span><b>+' + num(bonusOf(ms)) + ' Coins</b></div><div class="rxs-bar"><i style="width:' + pct + '%"></i></div></div>';
  }

  function missionBody(st) {
    const ms = st.missions || [];
    const cap = st.daily_cap || 60, earned = st.earned_today || 0;
    let h = '<div class="rxs-prog"><div class="row"><span>Coins misi hari ini</span><b>' + earned + '/' + cap + '</b></div><div class="rxs-bar"><i style="width:' + Math.min(100, earned / cap * 100) + '%"></i></div></div><div class="rxs-list">';
    if (!ms.length) h += '<div class="rxs-empty">Misi akan muncul setelah kamu masuk.</div>';
    ms.forEach(m => {
      const ok = m.cur >= m.max;
      h += '<div class="rxs-item' + (ok ? ' ok' : '') + '"><span class="ib"><i class="fas ' + (ok ? 'fa-check' : (MISSION_ICON[m.id] || 'fa-star')) + '"></i></span>' +
        '<span class="tx"><b>' + esc(m.title) + '</b><small>' + m.cur + '/' + m.max + (m.bonus ? ' · bonus' : '') + '</small></span><span class="rw"><i class="fas fa-coins"></i>+' + m.reward + '</span></div>';
    });
    if (ms.length) {
      const ok = !!st.all_done;
      h += '<div class="rxs-item' + (st.all_bonus_claimed ? ' ok' : '') + '"><span class="ib"><i class="fas ' + (st.all_bonus_claimed ? 'fa-check' : 'fa-gift') + '"></i></span><span class="tx"><b>Selesaikan semua misi</b><small>' + (ok && !st.all_bonus_claimed ? 'Hampir selesai' : 'Login, 3 tools, AI, game, pertandingan') + '</small></span><span class="rw"><i class="fas fa-coins"></i>+' + (st.all_bonus || 10) + '</span></div>';
    }
    return h + '</div>';
  }

  function achBody(st) {
    const list = st.achievements || [];
    if (!list.length) return '<div class="rxs-empty">Achievement akan muncul setelah kamu masuk.</div>';
    let h = '';
    TIERS.forEach(t => {
      const items = list.filter(a => a.tier === t[0]);
      if (!items.length) return;
      h += '<div class="rxs-sec"><span>' + t[1] + '</span><span>' + items.filter(a => a.unlocked).length + '/' + items.length + ' · +' + t[2] + '</span></div><div class="rxs-list" style="margin-top:8px">';
      items.forEach(a => {
        const pct = Math.min(100, a.cur / a.target * 100);
        h += '<div class="rxs-item' + (a.unlocked ? ' ok' : '') + '"><span class="ib"><i class="fas ' + (a.unlocked ? 'fa-check' : 'fa-trophy') + '"></i></span>' +
          '<span class="tx"><b>' + esc(a.title) + '</b><small>' + esc(a.descr) + ' · ' + a.cur + '/' + a.target + '</small><div class="rxs-bar" style="height:4px;margin-top:6px"><i style="width:' + pct + '%"></i></div></span>' +
          '<span class="rw"><i class="fas fa-coins"></i>+' + a.reward + '</span></div>';
      });
      h += '</div>';
    });
    return h;
  }

  /* ---------- Api RYNTAX: warna mengikuti panjang streak ----------
     abu-abu   : streak belum aktif (hari 1-2), belum masuk, atau putus/memudar
     kuning-oranye : hari 3 s/d 29 (hari 3-10 dst. sampai merah)
     merah     : mulai hari ke-30
     biru      : mulai hari ke-100
     ungu      : mulai hari ke-200
     Ubah angka di tabel ini bila ingin menggeser perubahan warna. */
  const FIRE = [[200, 'purple'], [100, 'blue'], [30, 'red'], [3, 'orange']];
  const fireTier = (days, on) => { if (!on) return 'gray'; for (const f of FIRE) if (days >= f[0]) return f[1]; return 'gray'; };

  /* Data untuk kartu ringkasan (angka hari, subjudul, hadiah berikutnya). Nominal Coins tetap dari rewardOf/bonusOf. */
  function heroInfo() {
    const st = S.state || fallbackState();
    const eff = st.streak_day || 0;
    const on = !!S.uid && eff > 0;
    let sub = 'Streak kamu saat ini';
    if (!S.uid) sub = S.authKnown ? 'Masuk untuk klaim hadiah harian' : 'Menyiapkan streak';
    else if (S.err === 'setup') sub = 'Server hadiah sedang disiapkan';
    else if (S.err === 'net' && !S.state) sub = 'Periksa koneksi internetmu';
    else if (!S.state) sub = 'Mengambil data streak';
    const nextN = st.claimed_today ? eff + 1 : (st.next_day || 1);
    const claimed = !!(S.uid && S.state && st.claimed_today);
    return { tier: fireTier(eff, on), days: on ? eff : 0, sub, label: claimed ? 'Hadiah besok' : 'Hadiah hari ini', reward: rewardOf(nextN), bonus: bonusOf(nextN) };
  }

  /* Ikon api: 3 lapis (luar, tengah, inti) + glow + cincin orbit + percikan. Hanya transform/opacity yang dianimasikan. */
  const FLAME_O = 'M52 3C54 20 70 30 78 52C88 78 76 108 50 114C24 108 12 80 22 54C27 40 38 36 41 22C46 28 49 18 52 3Z';
  const FLAME_M = 'M50 36C52 52 67 60 71 79C75 97 64 109 50 111C36 109 25 97 29 79C32 66 42 62 45 49C47 54 49 45 50 36Z';
  const FLAME_C = 'M50 66C51 77 60 82 61 94C62 104 56 110 50 110C44 110 38 104 39 94C40 82 49 77 50 66Z';
  const RING_UP = 'M-58 0A58 14 0 0 1 58 0', RING_DN = 'M-58 0A58 14 0 0 0 58 0';
  const RING2_UP = 'M-50 0A50 11 0 0 1 50 0', RING2_DN = 'M-50 0A50 11 0 0 0 50 0';
  function heroMarkup() {
    const ring = (up, dn, rot, front) => '<g transform="rotate(' + rot + ')">' + (front
      ? '<path class="rg" d="' + dn + '"/><path class="rc" d="' + dn + '"/>'
      : '<path class="rb" d="' + up + '"/>') + '</g>';
    return '<div class="rxs-hero" data-tier="gray">' +
      '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' +
      '<linearGradient id="rxsGo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--f2)"/><stop offset="1" style="stop-color:var(--f1)"/></linearGradient>' +
      '<linearGradient id="rxsGm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--f3)"/><stop offset="1" style="stop-color:var(--f2)"/></linearGradient>' +
      '<linearGradient id="rxsGc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:#fff"/><stop offset="1" style="stop-color:var(--f3)"/></linearGradient>' +
      '</defs></svg>' +
      '<div class="rxs-fl" aria-hidden="true">' +
      '<span class="rxs-glow"></span>' +
      '<svg class="rxs-ob rxs-ob-b" viewBox="0 0 132 132"><g transform="translate(66 84)">' + ring(RING_UP, RING_DN, -16, false) + ring(RING2_UP, RING2_DN, 11, false) + '</g></svg>' +
      '<svg class="rxs-fi f-o" viewBox="0 0 100 120"><path d="' + FLAME_O + '"/></svg>' +
      '<svg class="rxs-fi f-m" viewBox="0 0 100 120"><path d="' + FLAME_M + '"/></svg>' +
      '<svg class="rxs-fi f-c" viewBox="0 0 100 120"><path d="' + FLAME_C + '"/></svg>' +
      '<svg class="rxs-ob rxs-ob-f" viewBox="0 0 132 132"><g transform="translate(66 84)">' + ring(RING_UP, RING_DN, -16, true) + ring(RING2_UP, RING2_DN, 11, true) + '</g></svg>' +
      '<i class="rxs-em e1"></i><i class="rxs-em e2"></i><i class="rxs-em e3"></i>' +
      '</div>' +
      '<div class="rxs-hc">' +
      '<div class="rxs-num"><b class="n">00</b><i>Hari</i></div>' +
      '<small class="rxs-subt"></small>' +
      '<div class="rxs-hr"></div>' +
      '<div class="rxs-row"><span>Saldo Coins</span><b><span data-rt-coins>0</span> Coins</b></div>' +
      '<div class="rxs-row"><span class="rl"></span><b class="gr rv"></b></div>' +
      '<div class="rxs-row bn" hidden><span>Bonus milestone</span><b class="gr bv"></b></div>' +
      '</div></div>';
  }

  /* Angka hari menghitung naik (easeOutCubic). Hanya mengubah satu teks per frame, jadi ringan. */
  function setNum(h, to) {
    const out = h.querySelector('.n'); if (!out) return;
    if (h._to === to) return;
    h._to = to;
    cancelAnimationFrame(h._raf);
    const fmt = v => (v < 10 ? '0' : '') + v;
    const from = h._cur || 0;
    if (reduce() || from === to) { h._cur = to; out.textContent = fmt(to); return; }
    const t0 = performance.now(), dur = Math.min(1500, 650 + Math.abs(to - from) * 70);
    const step = t => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      h._cur = Math.round(from + (to - from) * e); out.textContent = fmt(h._cur);
      if (k < 1) h._raf = requestAnimationFrame(step);
      else { out.classList.remove('pop'); void out.offsetWidth; out.classList.add('pop'); }
    };
    h._raf = requestAnimationFrame(step);
  }

  function updateHero(h) {
    const f = heroInfo();
    if (h.dataset.tier !== f.tier) h.dataset.tier = f.tier;
    const set = (sel, txt) => { const e = h.querySelector(sel); if (e && e.textContent !== txt) e.textContent = txt; };
    set('.rxs-subt', f.sub);
    set('.rl', f.label);
    set('.rv', '+' + f.reward + ' Coins');
    const bn = h.querySelector('.bn'); if (bn) { bn.hidden = !(f.bonus > 0); set('.bv', '+' + num(f.bonus) + ' Coins'); }
    const c = h.querySelector('[data-rt-coins]'); if (c) c.textContent = num(coinsNow());
    setNum(h, f.days);
  }

  /* Animasi api berhenti sendiri saat kartu tidak terlihat (hemat baterai, tidak lag). */
  function watchHero(h) {
    try {
      if (!('IntersectionObserver' in window)) return;
      if (S.io) S.io.disconnect();
      S.io = new IntersectionObserver(es => { es.forEach(e => e.target.classList.toggle('rxs-idle', !e.isIntersecting)); }, { threshold: 0.01 });
      S.io.observe(h);
    } catch (e) { }
  }

  function headHTML() {
    return '<div class="rx-mh"><div><h2><i class="fas fa-fire"></i>RYNTAX Streak &amp; Coins</h2><p><b>Login</b> tiap hari, kumpulkan Coins!</p></div>' +
      '<button type="button" class="rx-pill" data-rxs="detail">Lihat Semua <i class="fas fa-arrow-right"></i></button></div>';
  }

  function restHTML() {
    const st = S.state || fallbackState();
    let body;
    if (!S.uid && S.authKnown) body = '<div class="rxs-cal">' + dayTiles(st) + '</div><button type="button" class="rx-cta rxs-cta" data-rxs="login"><i class="fas fa-right-to-bracket"></i> Masuk untuk mulai</button>';
    else if (S.err && !S.state) body = '<div class="rxs-empty">' + (S.err === 'setup' ? 'Fitur hadiah belum diaktifkan di server.' : 'Data streak belum bisa dimuat.') + '</div>' + (S.err === 'net' ? '<button type="button" class="rx-cta rxs-cta" data-rxs="retry"><i class="fas fa-rotate"></i> Coba lagi</button>' : '');
    else if (!S.state) body = '<div class="rxs-sk"></div><div class="rxs-sk"></div>';
    else body = S.tab === 'misi' ? missionBody(st) : S.tab === 'ach' ? achBody(st) : streakBody(st);

    const tab = (k, ic, lb) => '<button type="button" class="rxs-tab' + (S.tab === k ? ' on' : '') + '" data-rxs="tab:' + k + '"><i class="fas ' + ic + '"></i>' + lb + '</button>';
    return '<div class="rxs-tabs">' + tab('streak', 'fa-calendar-check', 'Streak') + tab('misi', 'fa-list-check', 'Misi') + tab('ach', 'fa-trophy', 'Achievement') + '</div>' + body;
  }

  function render() {
    if (!S.el || !S.el.isConnected) { S.el = document.getElementById('rxs-card'); if (!S.el) return; }
    /* Kartu ringkasan dibuat sekali lalu hanya diperbarui, jadi animasi api tidak mengulang saat pindah tab. */
    let hero = S.el.querySelector('.rxs-hero'), rest = S.el.querySelector('.rxs-rest');
    if (!hero || !rest) {
      S.el.innerHTML = headHTML() + heroMarkup() + '<div class="rxs-rest"></div>';
      hero = S.el.querySelector('.rxs-hero'); rest = S.el.querySelector('.rxs-rest');
      hero.classList.add('rev'); watchHero(hero);
    }
    updateHero(hero);
    rest.innerHTML = restHTML();
    if (!S.el._rxs) {
      S.el._rxs = 1;
      S.el.addEventListener('click', e => {
        const b = e.target.closest('[data-rxs]'); if (!b) return;
        e.stopPropagation();
        const a = b.dataset.rxs;
        if (a.indexOf('tab:') === 0) { S.tab = a.slice(4); render(); if (S.uid && !S.loading) refresh(); }
        else if (a.indexOf('pg:') === 0) { const st = S.state || fallbackState(); S.page = Math.max(0, curPage(st) + (+a.slice(3))); render(); }
        else if (a === 'detail') openDetail();
        else if (a === 'login') { try { window.RT && RT.authModal && RT.authModal('login'); } catch (x) { } }
        else if (a === 'retry') { S.err = ''; render(); checkin(true); }
      });
    }
    try { if (window.RT && RT.xp && RT.xp.syncUI) RT.xp.syncUI(); } catch (e) { }
  }

  function mount(el) {
    S.el = el; render();
    if (!S.authKnown || (S.uid && !S.state)) onAuth(); else if (S.uid) refresh();
  }

  /* ---------- Notifikasi Coins ---------- */
  function toastBox() {
    let b = $('.rxs-toasts'); if (b) return b;
    b = document.createElement('div'); b.className = 'rxs-toasts'; b.setAttribute('aria-live', 'polite'); document.body.appendChild(b); return b;
  }
  function flushToasts() {
    if (S.popup) return;
    const q = S.toastQ.splice(0);
    q.forEach((a, i) => setTimeout(() => {
      const t = document.createElement('div'); t.className = 'rxs-toast';
      const ic = a.kind === 'achievement' ? 'fa-trophy' : a.kind === 'bonus' ? 'fa-gift' : 'fa-coins';
      t.innerHTML = '<span class="c"><i class="fas ' + ic + '"></i></span><span><b>+' + num(a.amount) + ' Coins</b><small>' + esc(a.label) + '</small></span>';
      toastBox().appendChild(t);
      try { navigator.vibrate && navigator.vibrate(18); } catch (e) { }
      setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 380); }, 3400);
    }, i * 650));
  }

  function showReward(a, mile) {
    S.popup = true;
    const day = a.day || 0, total = a.amount + (mile ? mile.amount : 0);
    const ic = mile ? 'fa-trophy' : day === 7 ? 'fa-gift' : 'fa-coins';
    const ov = document.createElement('div'); ov.className = 'rxs-ov center'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    let fx = '';
    if (!reduce()) for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + Math.random() * .3, r = 90 + Math.random() * 70;
      fx += '<i class="rxs-coinfx" style="--x:' + Math.round(Math.cos(ang) * r) + 'px;--y:' + Math.round(Math.sin(ang) * r - 20) + 'px;--d:' + (i * 0.025).toFixed(3) + 's"></i>';
    }
    ov.innerHTML = '<div class="rxs-sheet rxs-win">' + fx + '<div class="gift"><i class="fas ' + ic + '"></i></div><h4>' + esc(a.label) + '</h4>' +
      '<div class="amt"><i class="fas fa-coins"></i>+' + num(total) + '</div><p>' + (mile ? 'Termasuk bonus milestone +' + num(mile.amount) + ' Coins. ' : '') + 'Coins sudah masuk ke saldo RYNTAX Coins kamu.</p>' +
      '<button type="button" class="rx-cta" style="margin:0 auto">Mantap <i class="fas fa-check"></i></button></div>';
    const close = () => { ov.remove(); S.popup = false; document.removeEventListener('keydown', onKey); flushToasts(); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('.rx-cta')) close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(ov);
    try { navigator.vibrate && navigator.vibrate([20, 40, 20]); } catch (e) { }
  }

  /* ---------- Detail & riwayat ---------- */
  async function openDetail() {
    const ov = document.createElement('div'); ov.className = 'rxs-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    const st = S.state || fallbackState();
    ov.innerHTML = '<div class="rxs-sheet"><h3><i class="fas fa-fire"></i>Streak &amp; Coins<button type="button" class="rxs-x" aria-label="Tutup"><i class="fas fa-xmark"></i></button></h3>' +
      '<div class="rxs-sum"><div><b>' + (st.total_days || 0) + '</b><small>Total hari</small></div><div><b>' + (st.best_day || 0) + '</b><small>Streak terbaik</small></div><div><b>' + (st.streak_day || 0) + '</b><small>Streak saat ini</small></div></div>' +
      '<div class="rxs-sec"><span>Riwayat Coins</span><span id="rxs-hc"></span></div><div class="rxs-list" id="rxs-hl"><div class="rxs-sk" style="margin:0"></div></div></div>';
    const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('.rxs-x')) close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(ov);
    const box = $('#rxs-hl', ov);
    if (!S.uid) { box.innerHTML = '<div class="rxs-empty">Masuk untuk melihat riwayat Coins.</div>'; return; }
    try {
      const rows = await rpc('rx_history', { p_limit: 30 });
      if (!ov.isConnected) return;
      if (!rows || !rows.length) { box.innerHTML = '<div class="rxs-empty">Belum ada transaksi. Mulai dari login harian!</div>'; return; }
      $('#rxs-hc', ov).textContent = rows.length + ' terakhir';
      box.innerHTML = rows.map(r => {
        const d = new Date(r.at), t = isNaN(d) ? '' : d.toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
        return '<div class="rxs-item ok"><span class="ib"><i class="fas ' + (r.source === 'streak' ? 'fa-fire' : /^ach:/.test(r.source) ? 'fa-trophy' : 'fa-coins') + '"></i></span><span class="tx"><b>' + esc(r.label) + '</b><small>' + esc(t) + '</small></span><span class="rw">+' + num(r.amount) + '</span></div>';
      }).join('');
    } catch (e) {
      box.innerHTML = '<div class="rxs-empty">' + (isSetupError(e) ? 'Fitur hadiah belum diaktifkan di server.' : 'Riwayat belum bisa dimuat.') + '</div>';
    }
  }

  /* ---------- Login/logout & pergantian hari ---------- */
  async function onAuth() {
    const id = await getUid();
    S.authKnown = true;
    if (id !== S.uid) { S.uid = id; S.state = null; S.err = ''; S.checked = ''; S.page = null; S.seen.clear(); }
    if (!id) { render(); return; }
    checkin();
  }

  function init() {
    hookApp();
    window.addEventListener('rt:supabase-auth', () => { onAuth(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && S.uid && S.checked !== S.uid + ':' + wibDay()) checkin(); });
    setInterval(() => { if (!document.hidden && S.uid && S.checked !== S.uid + ':' + wibDay()) checkin(); }, 60000);
    /* Supabase dimuat belakangan (module): tunggu sebentar bila event awal terlewat */
    let tries = 0; const iv = setInterval(() => {
      if (S.authKnown || ++tries > 40) { clearInterval(iv); return; }
      if (sb()) { clearInterval(iv); onAuth(); }
    }, 500);
    const el = document.getElementById('rxs-card'); if (el) mount(el);
  }

  window.RxStreak = { mount, activity, match, checkin, refresh, state: () => S.state, version: '1.1' };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
