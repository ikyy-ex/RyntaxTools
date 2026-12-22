/* Halaman Pengaturan profil (layar penuh, kartu berkelompok, aksen biru). */
(function () {
  'use strict';
  if (window.RxSettings) return;

  const svg = d => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const IC = {
    back: svg('<path d="M15 5l-7 7 7 7"/>'),
    next: svg('<path d="M9 5l7 7-7 7"/>'),
    search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
    edit: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
    sync: svg('<path d="M7 18a4 4 0 0 1-.5-8 6 6 0 0 1 11.500 1A3.500 3.500 0 0 1 17.500 18M12 20v-8m-3 3l3-3 3 3"/>'),
    play: svg('<path d="M8 5l11 7-11 7z"/>'),
    lyric: svg('<path d="M4 4h16v13H9l-5 4zM8 9h8M8 13h5"/>'),
    look: svg('<path d="M12 3a9 9 0 1 0 0 18c2 0 2-1.500 1.500-2.500s0-2.500 1.500-2.500h3c2 0 3-1.500 3-4 0-5-4-9-9-9z"/><path d="M7.500 11h.01M10 7.500h.01M15 7.500h.01"/>'),
    image: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 17l5-5 5 5 3-3 5 5"/>'),
    trash: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
    phone: svg('<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 5h4"/>'),
    speed: svg('<path d="M4 18a9 9 0 1 1 16 0zM12 14l4-5"/>'),
    lock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
    share: svg('<path d="M12 15V3m-4 4l4-4 4 4M5 12v8h14v-8"/>'),
    data: svg('<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.700 3.600 3 8 3s8-1.300 8-3V5M4 12c0 1.700 3.600 3 8 3s8-1.300 8-3"/>'),
    user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 15-5 16 0"/>'),
    stat: svg('<path d="M5 20v-7M10 20V4M15 20v-10M20 20v-5"/>'),
    badge: svg('<circle cx="12" cy="9" r="6"/><path d="M8.500 14L7 22l5-3 5 3-1.500-8"/>'),
    gift: svg('<path d="M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7C9 7 7 3 10 3c2 0 2 4 2 4s0-4 2-4c3 0 1 4-2 4"/>'),
    link: svg('<path d="M10 14l4-4M9 8l3-3a4 4 0 0 1 6 6l-3 3M15 16l-3 3a4 4 0 0 1-6-6l3-3"/>'),
    bell: svg('<path d="M6 16V10a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/>'),
    menu: svg('<path d="M4 6h16M4 12h16M4 18h16"/>'),
    out: svg('<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/>')
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let root = null, pending = null, opener = null, depth = 0;

  /* Warna kartu Aktivitas di Profil (disimpan di perangkat ini) */
  const ACT_COLORS = ['#a78bfa', '#38bdf8', '#34d399', '#fbbf24', '#fb7185', '#e5e7eb'];
  const actColor = () => { try { const c = localStorage.getItem('rx-act-color'); if (/^#[0-9a-f]{6}$/i.test(c)) return c; } catch (e) { } return ACT_COLORS[0]; };
  const setActColor = c => { try { localStorage.setItem('rx-act-color', c); } catch (e) { } document.documentElement.style.setProperty('--rx-act', c); };
  document.documentElement.style.setProperty('--rx-act', actColor());
  const colorCard = () => '<div class="rxset-card rxset-pad"><b>Warna aktivitas</b><div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:12px;align-items:center">' +
    ACT_COLORS.map(c => '<button type="button" data-color="' + c + '" aria-label="Warna ' + c + '" aria-pressed="' + (c === actColor()) + '" style="width:36px;height:36px;padding:0;border-radius:50%;background:' + c + ';border:3px solid ' + (c === actColor() ? '#fff' : 'transparent') + '"></button>').join('') +
    '<input type="color" aria-label="Warna lain" value="' + actColor() + '" style="width:44px;height:36px;padding:0;border:0;background:none"></div></div>';

  /* [aksi, ikon, judul, keterangan, kata kunci pencarian, perlu login] */
  function groups(me) {
    return [
      [['sync', IC.sync, 'Sinkron akun', 'Simpan lagu disukai dan playlist ke akunmu', 'cadangkan pulihkan backup']],
      [['music:play', IC.play, 'Pemutaran', '', 'autoplay crossfade timer tidur antrean musik'],
       ['music:lirik', IC.lyric, 'Lirik', '', 'lirik layar kunci']],
      [['tampilan', IC.image, 'Tampilan', '', 'tema warna latar'],
       ['music:island', IC.phone, 'Dynamic Island dan notifikasi', '', 'widget pil'],
       window.RxGfx && ['perf', IC.speed, 'Performa', '', 'grafik animasi ringan fps']],
      [['privacy', IC.lock, 'Privasi', '', 'keamanan umum', 1],
       ['share', IC.share, 'Bagikan profil', '', 'tautan umum', 1],
       ['music:sound', IC.play, 'Suara dan kuota', '', 'kualitas audio equalizer penghemat data umum'],
       ['music:lib', IC.data, 'Data', '', 'ekspor impor riwayat offline penyimpanan cadangan']],
      [['badge', IC.badge, 'Badge', '', 'lencana'],
       ['koleksi', IC.gift, 'Koleksi', '', 'toko item'],
       ['statistik', IC.stat, 'Statistik', '', 'level xp streak'],
       ['sosial', IC.link, 'Sosial', '', 'teman'],
       ['notif', IC.bell, 'Notifikasi', '', 'pemberitahuan'],
       ['menu', IC.menu, 'Menu', '', 'navigasi'],
       window.rxSecurityCenter && ['security', IC.lock, 'Pusat Keamanan', 'Sandi, sesi, dan status akun', 'password keamanan', 1],
       me && window.RT.auth.isAdmin() && ['admin', IC.speed, 'Admin Control Center', 'Kelola platform', 'admin']]
    ];
  }

  const row = r => '<button type="button" class="rxset-row' + (r[0] === 'logout' ? ' danger' : '') + '" data-a="' + r[0] + '" data-login="' + (r[5] || '') + '" data-q="' + esc((r[2] + ' ' + r[4]).toLowerCase()) + '">' +
    '<span class="rxset-ic">' + r[1] + '</span><span class="rxset-tx"><b>' + r[2] + '</b>' + (r[3] ? '<small>' + r[3] + '</small>' : '') + '</span>' + IC.next + '</button>';

  /* Tampilan & lirik (disimpan di perangkat) */
  const THEMES = { zaitun: ['Zaitun', '#2a2a14'], biru: ['Biru', '#14284a'], ungu: ['Ungu', '#2a1b45'], hitam: ['Hitam', '#0e0f10'] };
  const pref = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
  const setPref = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } applyPrefs(); };
  function applyPrefs() {
    const s = document.documentElement.style;
    s.setProperty('--rxset-top', (THEMES[pref('rx-set-theme', 'zaitun')] || THEMES.zaitun)[1]);
    s.setProperty('--rx-ly-align', pref('rx-ly-align', 'left'));
    s.setProperty('--rx-ly-size', pref('rx-ly-size', '22') + 'px');
  }
  applyPrefs();
  const choice = (key, cur, list) => '<div class="rxset-card rxset-choice" data-key="' + key + '">' + list.map(o => '<button type="button" data-v="' + o[0] + '" role="radio" aria-checked="' + (o[0] === cur) + '"><i style="' + (o[2] || '') + '"></i><span>' + o[1] + '</span></button>').join('') + '</div>';
  function wireChoice() {
    root.querySelectorAll('.rxset-choice button').forEach(b => b.onclick = () => {
      setPref(b.parentNode.dataset.key, b.dataset.v);
      b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', x === b));
    });
  }
  function appearance() {
    root.innerHTML = '<div class="rxset-wrap">' + top('Tampilan', 'Kembali ke Pengaturan') + '<h2>Warna latar pengaturan</h2>' +
      choice('rx-set-theme', pref('rx-set-theme', 'zaitun'), Object.keys(THEMES).map(k => [k, THEMES[k][0], 'background:linear-gradient(' + THEMES[k][1] + ',#0e0f10)'])) + '</div>';
    root.querySelector('.rxset-back').onclick = up; wireChoice(); root.scrollTop = 0;
  }
  function lyricStyle(host) {
    const size = pref('rx-ly-size', '22');
    host.insertAdjacentHTML('beforebegin', '<div class="rxset-card rxset-pad rxset-lyprev"><p>Contoh baris lirik</p><p class="on">Baris yang sedang dinyanyikan</p><p>Baris berikutnya</p></div><h2>Susunan baris</h2>' +
      choice('rx-ly-align', pref('rx-ly-align', 'left'), [['left', 'Rata kiri'], ['center', 'Di tengah'], ['right', 'Rata kanan']]) +
      '<div class="rxset-card rxset-pad rxset-size"><span>A</span><input type="range" min="16" max="30" value="' + size + '" aria-label="Ukuran lirik"><b>A</b></div><h2>Saat lagu berjalan</h2>');
    wireChoice(); root.querySelector('.rxset-size input').oninput = e => setPref('rx-ly-size', e.target.value);
  }
  async function storageCard() {
    const wrap = root.querySelector('.rxset-wrap');
    wrap.insertAdjacentHTML('beforeend', '<h2>Kosongkan</h2><div class="rxset-card"><button type="button" class="rxset-row danger" data-clearcache><span class="rxset-ic">' + IC.data + '</span><span class="rxset-tx"><b>Kosongkan cache aplikasi</b><small>Lagu offline dan akun tidak ikut terhapus</small></span></button></div>');
    const b = wrap.querySelector('[data-clearcache]'), note = b.querySelector('small');
    b.onclick = async () => {
      if (!navigator.onLine) return say('Sambungkan internet dulu.');
      try { for (const k of await caches.keys()) if (k.startsWith('ryntax-shell-')) await caches.delete(k); say('Cache aplikasi dikosongkan.'); } catch (e) { say('Cache tidak bisa dikosongkan di perangkat ini.'); }
    };
    try { const e = await navigator.storage.estimate(); note.textContent = 'Terpakai ' + (e.usage / 1048576).toFixed(1) + ' MB. Lagu offline dan akun tidak ikut terhapus'; } catch (e) { }
  }

  function top(title, label) {
    if (title !== 'Pengaturan') return '<div class="rxset-bar"><button type="button" class="rxset-back" aria-label="' + label + '">' + IC.back + '</button><h1>' + title + '</h1></div>';
    return '<button type="button" class="rxset-back" aria-label="' + label + '">' + IC.back + '</button><h1>' + title + '</h1>';
  }

  function main() {
    const me = window.RT.auth.me();
    const av = me && me.avatar ? '<img src="' + esc(me.avatar) + '" alt="">' : esc(me ? String(me.displayName || me.username || '?').charAt(0).toUpperCase() : '?');
    const account = '<button type="button" class="rxset-row rxset-acct" data-a="' + (me ? 'profil' : 'login') + '" data-q="akun profil edit nama username foto bio banner ' + esc(me ? (me.displayName + ' ' + me.username).toLowerCase() : 'masuk login') + '">' +
      '<span class="rxset-av">' + av + '</span><span class="rxset-tx"><b>' + esc(me ? me.displayName : 'Masuk atau daftar') + '</b><small>' + esc(me ? '@' + me.username : 'Simpan profil dan pengaturanmu') + '</small></span>' + IC.next + '</button>';
    root.innerHTML = '<div class="rxset-wrap">' + top('Pengaturan', 'Kembali') +
      '<label class="rxset-search">' + IC.search + '<input type="search" placeholder="Cari di pengaturan" aria-label="Cari di pengaturan" autocomplete="off"></label>' +
      '<h2>Akun RyntaxTools</h2>' +
      groups(me).map((g, i) => {
        const rows = g.filter(Boolean).map(row).join('');
        return rows || i === 0 ? '<div class="rxset-card">' + (i === 0 ? account : '') + rows + '</div>' : '';
      }).join('') +
      '<p class="rxset-empty" hidden>Pengaturan tidak ditemukan.</p></div>';
    root.querySelector('.rxset-back').onclick = () => close();
    root.querySelector('input').oninput = e => {
      const q = e.target.value.trim().toLowerCase(); let found = 0;
      root.querySelectorAll('.rxset-card').forEach(card => {
        let n = 0;
        card.querySelectorAll('.rxset-row').forEach(b => { b.hidden = !b.dataset.q.includes(q); if (!b.hidden) n++; });
        card.hidden = !n; found += n;
      });
      root.querySelector('.rxset-empty').hidden = !!found;
    };
    root.querySelectorAll('[data-a]').forEach(b => b.onclick = () => act(b.dataset.a, b.dataset.login));
  }

  function performance() {
    root.innerHTML = '<div class="rxset-wrap">' + top('Performa', 'Kembali ke Pengaturan') + '<div class="rxset-card rxset-pad"><div data-rx-gfx></div></div></div>';
    root.querySelector('.rxset-back').onclick = up;
    window.RxGfx.mount(root.querySelector('[data-rx-gfx]'));
    root.scrollTop = 0;
  }

  /* ---------- Halaman Profil ---------- */
  const sbUser = async () => {
    const sb = window.RYNTAX_SUPABASE; if (!sb) return null;
    try { const r = await sb.auth.getSession(); return r.data && r.data.session ? r.data.session.user.id : null; } catch (e) { return null; }
  };
  const say = m => { if (typeof toast === 'function') toast(m); };
  const avatar = me => me.avatar ? '<img src="' + esc(me.avatar) + '" alt="">' : esc(String(me.displayName || me.username || '?').charAt(0).toUpperCase());

  /* Buka sub-halaman: tombol kembali HP kembali ke daftar Pengaturan dulu */
  function sub(view) { history.pushState({ rxSet: 2 }, ''); depth = 2; view(); root.scrollTop = 0; }
  const up = () => history.back();

  function profile() {
    const me = window.RT.auth.me(); if (!me) return main();
    const item = (a, icon, label, danger) => '<button type="button" class="rxset-row' + (danger ? ' danger' : '') + '" data-p="' + a + '"><span class="rxset-ic">' + icon + '</span><span class="rxset-tx"><b>' + label + '</b></span>' + (danger ? '' : IC.next) + '</button>';
    root.innerHTML = '<div class="rxset-wrap">' +
      '<div class="rxset-bar"><button type="button" class="rxset-back" aria-label="Kembali ke Pengaturan">' + IC.back + '</button><h1>Profil</h1></div>' +
      '<div class="rxset-hero"><span class="rxset-av">' + avatar(me) + '</span><h3>' + esc(me.displayName || me.username) + '</h3><p>@' + esc(me.username) + '</p>' +
        (me.email ? '<p class="rxset-mail">' + esc(me.email) + '</p>' : '') +
        '<button type="button" class="rxset-pill" data-p="photo">Ubah foto</button><input type="file" accept="image/*" hidden></div>' +
      '<div class="rxset-card">' + item('name', IC.edit, 'Ubah nama') + item('username', IC.user, 'Ubah username') + item('bio', IC.lyric, 'Ubah bio') + item('banner', IC.image, 'Ubah banner') + '</div>' +
      '<div class="rxset-card"><label class="rxset-row"><span class="rxset-ic">' + IC.stat + '</span><span class="rxset-tx"><b>Tampilkan statistik di profil</b></span><input type="checkbox" class="rxset-sw" role="switch" disabled></label>' +
        item('public', IC.share, 'Lihat profil publik') + '</div>' +
      colorCard() +
      '<div class="rxset-card">' + item('logout', IC.out, 'Keluar', true) + '</div></div>';
    const paintColor = c => { setActColor(c); root.querySelectorAll('[data-color]').forEach(x => { const on = x.dataset.color === c; x.style.borderColor = on ? '#fff' : 'transparent'; x.setAttribute('aria-pressed', on); }); };
    root.querySelectorAll('[data-color]').forEach(x => x.onclick = () => paintColor(x.dataset.color));
    root.querySelector('input[type=color]').oninput = e => paintColor(e.target.value);
    root.querySelector('.rxset-back').onclick = up;
    const file = root.querySelector('input[type=file]');
    file.onchange = () => photo(file.files[0]);
    root.querySelectorAll('[data-p]').forEach(b => b.onclick = async () => {
      const a = b.dataset.p;
      if (a === 'photo') return file.click();
      if (a === 'name') return ask('Ubah nama', me.displayName, 30, v => v ? save({ displayName: v }) : 'Nama tidak boleh kosong.');
      if (a === 'bio') return ask('Ubah bio', me.bio, 160, v => save({ bio: v }), true);
      if (a === 'username') return ask('Ubah username', me.username, 20, rename);
      if (a === 'banner') return window.RT.profile.open('banner');
      if (a === 'logout') return close(() => window.RT.auth.confirmLogout());
      const id = await sbUser();
      if (!id || !window.RxPublicProfile) return say('Profil publik perlu akun yang tersambung ke server.');
      window.RxPublicProfile.open({}, { id: id });
    });
    stats(root.querySelector('.rxset-sw'));
  }

  function save(patch) { window.RT.auth.updateProfile(patch); window.RT.profile.render(); say('Profil disimpan.'); }

  async function rename(value) {
    const name = value.toLowerCase().replace(/^@/, ''), me = window.RT.auth.me();
    if (!/^[a-z0-9_.]{3,20}$/.test(name)) return 'Pakai 3–20 huruf, angka, titik, atau garis bawah.';
    if (name === me.username) return;
    const taken = 'Username sudah dipakai.', id = await sbUser();
    if (id) {
      const sb = window.RYNTAX_SUPABASE;
      const found = await sb.from('profiles').select('id').ilike('username', name.replace(/_/g, '\\_')).neq('id', id).limit(1);
      if (found.error) return 'Gagal memeriksa username. Coba lagi.';
      if (found.data && found.data.length) return taken;
      const r = await sb.from('profiles').update({ username: name }).eq('id', id);
      if (r.error) return r.error.code === '23505' ? taken : 'Username gagal disimpan. Coba lagi.';
    } else if ((window.RT.auth.users || []).some(u => u.id !== me.id && u.username === name)) return taken;
    save({ username: name });
  }

  /* submit mengembalikan teks bila ada kesalahan */
  function ask(title, value, max, submit, long) {
    const tag = long ? 'textarea rows="3"' : 'input type="text"';
    const m = window.RT.modal('<div class="rxset-dlg"><h3>' + title + '</h3><' + tag + ' class="rt-input" maxlength="' + max + '" aria-label="' + title + '">' + (long ? '</textarea>' : '') +
      '<p role="alert"></p><button type="button" class="rxset-ok">Simpan</button><button type="button" class="rxset-no">Batal</button></div>');
    const input = m.querySelector('.rxset-dlg .rt-input'), ok = m.querySelector('.rxset-ok');
    input.value = value || ''; input.focus();
    m.querySelector('.rxset-no').onclick = () => window.RT.closeModal();
    ok.onclick = async () => {
      ok.disabled = true;
      let err;
      try { err = await submit(input.value.trim()); } catch (e) { err = 'Gagal menyimpan. Cek koneksi.'; }
      if (err) { m.querySelector('[role=alert]').textContent = err; ok.disabled = false; return; }
      window.RT.closeModal(); if (root) profile();
    };
  }

  function photo(f) {
    if (!f) return;
    const bad = () => say('Gambar tidak bisa dibaca, coba file lain.');
    const url = URL.createObjectURL(f), img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); bad(); };
    img.onload = () => {
      const c = document.createElement('canvas'), k = Math.min(img.width, img.height); c.width = c.height = 160;
      c.getContext('2d').drawImage(img, (img.width - k) / 2, (img.height - k) / 2, k, k, 0, 0, 160, 160);
      URL.revokeObjectURL(url);
      save({ avatar: c.toDataURL('image/jpeg', .85) }); if (root) profile();
    };
    img.src = url;
  }

  async function stats(box) {
    const id = await sbUser(); if (!id) return;
    const sb = window.RYNTAX_SUPABASE;
    const r = await sb.from('rx_profile_ext').select('show_stats').eq('user_id', id).maybeSingle();
    if (r.error) return;
    box.checked = !r.data || r.data.show_stats !== false; box.disabled = false;
    box.onchange = async () => {
      box.disabled = true;
      const s = await sb.rpc('rx_profile_save', { p: { show_stats: box.checked } });
      if (s.error) { box.checked = !box.checked; say('Pengaturan statistik gagal disimpan.'); }
      box.disabled = false;
    };
  }

  /* Setiap bagian pengaturan lagu punya halamannya sendiri */
  const MUSIC = { sync: 'Sinkron akun', play: 'Pemutaran', lirik: 'Lirik', island: 'Dynamic Island dan notifikasi', sound: 'Suara dan kuota', lib: 'Data' };
  function music(key) {
    root.innerHTML = '<div class="rxset-wrap">' + top(MUSIC[key], 'Kembali ke Pengaturan') + '<div data-rx-music></div></div>';
    root.querySelector('.rxset-back').onclick = up;
    if (window.rxMusicSettingsPage) window.rxMusicSettingsPage(root.querySelector('[data-rx-music]'), key);
    else say('Pengaturan musik sedang disiapkan.');
    if (key === 'lirik') lyricStyle(root.querySelector('[data-rx-music]'));
    if (key === 'lib') storageCard();
  }

  function act(a, needLogin) {
    const RT = window.RT;
    if (a === 'login' || (needLogin && !RT.auth.me())) return close(() => RT.authModal('login'));
    if (a === 'perf') return sub(performance);
    if (a === 'tampilan') return sub(appearance);
    if (a === 'sync') return sub(() => music('sync'));
    if (a.indexOf('music:') === 0) return sub(() => music(a.slice(6)));
    if (a === 'profil') return sub(profile);
    if (a === 'koleksi' || a === 'sosial') return close(() => RT.profile.open(a));
    if (a === 'notif' || a === 'menu') return close(() => setTimeout(() => { const t = document.getElementById(a === 'notif' ? 'hdr-bell' : 'rx-burger'); if (t) t.click(); }, 0));
    if (a === 'security') return window.rxSecurityCenter();
    if (a === 'admin') return close(() => RT.nav.go('admin'));
    RT.profile.open(a);   /* privacy, share: tampil di atas halaman ini */
  }

  function remove() {
    if (!root) return;
    root.remove(); root = null;
    document.documentElement.classList.remove('rxset-open');
    removeEventListener('popstate', onPop); removeEventListener('keydown', onKey);
    if (opener && opener.isConnected) opener.focus();
    const next = pending; pending = null;
    if (next) next();
  }
  const onPop = () => {
    if (!pending && history.state && history.state.rxSet === 1) { depth = 1; main(); } else remove();
  };
  const onKey = e => { if (e.key === 'Escape' && !document.querySelector('.rt-modal-backdrop')) close(); };

  /* Tutup dulu (termasuk entri riwayat), baru jalankan aksi berikutnya */
  function close(next) {
    if (!root) return;
    pending = next || null;
    if (history.state && history.state.rxSet) history.go(-depth); else remove();
  }

  function open() {
    if (root) return;
    opener = document.activeElement;
    root = document.createElement('div');
    root.id = 'rx-set';
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Pengaturan');
    document.body.appendChild(root);
    document.documentElement.classList.add('rxset-open');
    main();
    history.pushState({ rxSet: 1 }, ''); depth = 1;
    addEventListener('popstate', onPop); addEventListener('keydown', onKey);
    root.querySelector('.rxset-back').focus({ preventScroll: true });
  }

  window.RxSettings = { open: open, close: close };
})();
