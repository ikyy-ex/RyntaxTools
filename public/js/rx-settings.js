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

  /* ---------- Daftar utama ---------- */
  const THEMES = { zaitun: ['Zaitun', '#29291a'], biru: ['Biru', '#152c55'], ungu: ['Ungu', '#261c3a'], hitam: ['Hitam', '#101113'], hijau: ['Hijau', '#12352b'], merah: ['Merah', '#3a1620'] };
  const pref = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
  const setPref = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } applyPrefs(); };
  /* warna tema bebas digelapkan seperlunya agar teks putih tetap terbaca */
  const themeColor = () => { const v = pref('rx-set-theme', 'biru'); if (!/^#[0-9a-f]{6}$/i.test(v)) return (THEMES[v] || THEMES.biru)[1];
    const c = [1, 3, 5].map(i => parseInt(v.substr(i, 2), 16)), k = Math.min(1, 96 / Math.max(1, ...c)); return 'rgb(' + c.map(x => Math.round(x * k)).join(',') + ')'; };
  const custom = (key, cur, def) => '<label style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:12px">Warna sendiri<input type="color" data-custom="' + key + '" value="' + (/^#[0-9a-f]{6}$/i.test(cur) ? cur : def) + '" style="width:56px;height:36px;padding:0;border:0;background:none"></label>';
  function applyPrefs() {
    const h = document.documentElement, al = pref('rx-ly-align', ''), sz = pref('rx-ly-size', '');
    h.style.setProperty('--rxset-top', themeColor());
    [['rx-ly-style', 'lystyle', 'baris'], ['rx-ly-duet', 'duet', '0'], ['rx-cover', 'cover', ''], ['rx-spin', 'spin', '0'], ['rx-mini', 'mini', 'kaca'], ['rx-miniprog', 'miniprog', '1'], ['rx-minidl', 'minidl', '1']].forEach(x => { h.dataset[x[1]] = pref(x[0], x[2]); });
    h.style.setProperty('--rx-theme', themeColor());
    h.style.setProperty('--rxs-accent', pref('rx-set-accent', '#34c759'));
    const font = pref('rx-font', '');
    if (!font) delete h.dataset.rxfont;
    else {
      h.dataset.rxfont = '1'; h.style.setProperty('--rx-font', font === 'system-ui' ? font : '"' + font + '"');
      if (font !== 'system-ui' && !document.getElementById('rxf-' + font)) { const l = document.createElement('link'); l.id = 'rxf-' + font; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=' + font.replace(/ /g, '+') + ':wght@400;600;800&display=swap'; document.head.appendChild(l); }
    }
    h.dataset.lygap = pref('rx-ly-gap', 'sedang'); h.dataset.lyblur = pref('rx-ly-blur', '0');
    if (al) { h.style.setProperty('--rx-ly-align', al); h.dataset.lyal = al; }
    if (sz) { h.style.setProperty('--rx-ly-size', sz + 'px'); h.dataset.lysz = sz; }
  }
  applyPrefs();

  const row = (a, icon, title, note, q, login) => '<button type="button" class="rxset-row" data-a="' + a + '" data-login="' + (login || '') + '" data-q="' + esc((title + ' ' + (q || '')).toLowerCase()) + '"><span class="rxset-ic">' + icon + '</span><span class="rxset-tx"><b>' + title + '</b>' + (note ? '<small>' + note + '</small>' : '') + '</span>' + IC.next + '</button>';
  const card = h => h ? '<div class="rxset-card">' + h + '</div>' : '';
  const head = t => '<h2>' + t + '</h2>';
  const bar = t => '<div class="rxset-bar"><button type="button" class="rxset-back" aria-label="Kembali">' + IC.back + '</button><h1>' + t + '</h1></div>';
  function page(title, html) {
    root.innerHTML = '<div class="rxset-wrap">' + bar(title) + html + '</div>';
    root.querySelector('.rxset-back').onclick = up;
  }

  function main() {
    const me = window.RT.auth.me(), last = +pref('rx-last-backup', 0);
    const account = '<button type="button" class="rxset-row rxset-acct" data-a="' + (me ? 'profil' : 'login') + '" data-q="akun profil nama username foto bio banner"><span class="rxset-av">' + (me ? avatar(me) : '?') + '</span><span class="rxset-tx"><b>' + esc(me ? me.displayName || me.username : 'Masuk atau daftar') + '</b><small>' + esc(me ? '@' + me.username : 'Simpan profil dan pengaturanmu') + '</small></span>' + IC.next + '</button>';
    root.innerHTML = '<div class="rxset-wrap"><button type="button" class="rxset-back" aria-label="Kembali">' + IC.back + '</button><h1>Pengaturan</h1>' +
      '<label class="rxset-search">' + IC.search + '<input type="search" placeholder="Cari di pengaturan" aria-label="Cari di pengaturan" autocomplete="off"></label>' + head('Akun RyntaxTools') +
      card(account + row('backup', IC.sync, 'Cadangkan sekarang', last ? 'Terakhir dicadangkan: ' + new Date(last).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : 'Disukai, playlist, dan riwayat', 'backup sinkron', 1) + row('restore', IC.data, 'Pulihkan dari akun', '', 'restore sinkron', 1)) +
      card(row('play', IC.play, 'Pemutaran', '', 'kualitas autoplay crossfade timer tidur equalizer') + row('lirik', IC.lyric, 'Lirik', '', 'rata ukuran layar kunci')) +
      card(row('look', IC.look, 'Tampilan', '', 'tema warna') + row('island', IC.phone, 'Dynamic Island dan notifikasi', '', 'pil kartu') + (window.RxGfx ? row('perf', IC.speed, 'Performa', '', 'grafik fps tes ponsel') : '')) +
      card(row('general', IC.menu, 'Umum', '', 'sinkron hemat data notifikasi privasi') + row('data', IC.data, 'Data', '', 'penyimpanan cache ekspor impor riwayat offline')) +
      head('Lainnya') +
      card(row('privacy', IC.lock, 'Privasi', '', 'keamanan', 1) + row('share', IC.share, 'Bagikan profil', '', 'tautan', 1) + row('badge', IC.badge, 'Badge', '', 'lencana') + row('koleksi', IC.gift, 'Koleksi', '', 'toko item') + row('statistik', IC.stat, 'Statistik', '', 'level xp streak') + row('sosial', IC.link, 'Sosial', '', 'teman') + row('notif', IC.bell, 'Notifikasi', '', 'pemberitahuan') + row('menu', IC.menu, 'Menu', '', 'navigasi') +
        (window.rxSecurityCenter ? row('security', IC.lock, 'Pusat Keamanan', '', 'sandi password sesi', 1) : '') + (me && window.RT.auth.isAdmin() ? row('admin', IC.speed, 'Admin Control Center', '', '') : '')) +
      '<p class="rxset-empty" hidden>Pengaturan tidak ditemukan.</p></div>';
    root.querySelector('.rxset-back').onclick = () => close();
    root.querySelector('input').oninput = e => {
      const q = e.target.value.trim().toLowerCase(); let found = 0;
      root.querySelectorAll('.rxset-card').forEach(c => {
        let n = 0;
        c.querySelectorAll('.rxset-row').forEach(b => { b.hidden = !b.dataset.q.includes(q); if (!b.hidden) n++; });
        c.hidden = !n; found += n;
      });
      root.querySelector('.rxset-empty').hidden = !!found;
    };
    root.querySelectorAll('[data-a]').forEach(b => b.onclick = () => act(b.dataset.a, b.dataset.login));
  }

  /* ---------- Sub-halaman pemutar: memakai preferensi asli dari app.js ---------- */
  const line = (icon, title, note, control) => '<div class="rxset-row"><span class="rxset-ic">' + icon + '</span><span class="rxset-tx"><b>' + title + '</b>' + (note ? '<small>' + note + '</small>' : '') + '</span>' + control + '</div>';
  const sw = (title, on, attr) => '<button type="button" class="rxs-sw" role="switch" aria-checked="' + !!on + '" aria-label="' + title + '" ' + attr + '></button>';
  const tg = (icon, title, key, on, note) => line(icon, title, note, sw(title, on, 'data-pf="' + key + ':toggle"'));
  let menus = {}, sleepMin = 0;
  const UD = svg('<path d="M8 9l4-4 4 4M8 15l4 4 4-4"/>');
  const pick = (key, label, list, cur) => { menus[key] = { list: list, cur: cur }; const o = list.find(x => String(x[0]) === String(cur)) || list[0];
    return '<button type="button" class="rxs-pick" data-menu="' + key + '" aria-haspopup="menu" aria-label="' + label + ': ' + o[1] + '">' + o[1] + UD + '</button>'; };
  const seg = (key, cur, list) => '<div class="rxs-seg">' + list.map(o => '<button type="button" data-pref="' + key + '" data-v="' + o[0] + '" aria-pressed="' + (o[0] === cur) + '">' + o[1] + '</button>').join('') + '</div>';
  function menu(btn, done) {
    const m = menus[btn.dataset.menu], bg = document.createElement('div');
    bg.className = 'rxs-menubg';
    bg.innerHTML = '<div class="rxs-menu" role="menu">' + m.list.map(o => '<button type="button" role="menuitemradio" data-v="' + o[0] + '" aria-checked="' + (String(o[0]) === String(m.cur)) + '">' + o[1] + '</button>').join('') + '</div>';
    root.appendChild(bg);
    const el = bg.firstChild, r = btn.getBoundingClientRect(), h = el.offsetHeight;
    const up = r.bottom + h + 12 > innerHeight;
    el.style.top = Math.max(8, up ? r.top - h - 6 : r.bottom + 6) + 'px';
    el.style.right = Math.max(10, innerWidth - r.right) + 'px';
    el.style.transformOrigin = up ? 'bottom right' : 'top right';
    bg.onclick = e => { const b = e.target.closest('[data-v]'); if (b) done(btn.dataset.menu, b.dataset.v); bg.remove(); };
    bg.onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); bg.remove(); btn.focus(); } };
    (el.querySelector('[aria-checked=true]') || el.firstChild).focus({ preventScroll: true });
  }
  const tiles = (key, cur, list) => '<div class="rxs-tiles">' + list.map(o => '<button type="button" ' + (key.indexOf('rx-') ? 'data-pf="' + key + ':' + o[0] + '"' : 'data-pref="' + key + '" data-v="' + o[0] + '"') + ' aria-pressed="' + (String(o[0]) === String(cur)) + '"><i>' + o[2] + '</i><span>' + o[1] + '</span></button>').join('') + '</div>';
  const bars = n => [1, 2, 3].map(i => '<u style="height:' + (6 + (i === 2 ? n * 7 : n * 5)) + 'px"></u>').join('');
  const lines = a => '<em class="' + a + '"><u></u><u></u><u></u></em>';
  const btn = (attr, icon, title, note, danger) => '<button type="button" class="rxset-row' + (danger ? ' danger' : '') + '" ' + attr + '><span class="rxset-ic">' + icon + '</span><span class="rxset-tx"><b>' + title + '</b>' + (note ? '<small>' + note + '</small>' : '') + '</span></button>';

  const PAGES = {
    play: ['Pemutaran', s => { const P = s.PF;
      return card('<div class="rxset-pad"><b>Kualitas</b>' + tiles('quality', P.quality, [['low', 'Hemat', bars(0)], ['normal', 'Seimbang', bars(1)], ['high', 'Jernih', bars(2)], ['auto', 'Otomatis', bars(3)]]) + '<small>Lagu Koleksi Ryntax selalu memakai kualitas aslinya.</small></div>') +
        head('Selama diputar') + card(line(IC.sync, 'Di antara lagu', 'Crossfade', pick('fade', 'Crossfade', [[0, 'Langsung'], [3, '3 detik'], [5, '5 detik'], [8, '8 detik'], [12, '12 detik']], P.fade)) +
          tg(IC.stat, 'Smart Autoplay', 'smart', s.smart, 'Lanjut ke lagu yang serupa') + tg(IC.lock, 'Kunci kategori lagu', 'cat', s.cat) + tg(IC.sync, 'Urutan acak', 'rand', P.rand) + tg(IC.play, 'Autoplay', 'autoplay', P.autoplay, 'Dipakai saat Smart Autoplay mati') + tg(IC.next, 'Lewati lagu yang gagal', 'skipErr', P.skipErr)) +
        head('Suara keluar') + card(tg(IC.stat, 'Bentuk suara', 'eq', P.eq, 'Equalizer') + (P.eq ? line(IC.menu, 'Preset', '', pick('preset', 'Preset', Object.keys(s.eqp).map(k => [k, s.eqp[k][0]]), P.preset)) : '')) +
        head('Musik berhenti') + card(tg(IC.out, 'Berhenti saat antrean habis', 'stopEnd', P.stopEnd) + tg(IC.phone, 'Putar saat layar mati', 'bg', P.bg) +
          line(IC.bell, 'Jam tidur', '<span id="rm-slrem">' + (s.sleep.end ? 'Timer berjalan' : s.sleep.eot ? 'Mati setelah lagu ini' : 'Timer mati') + '</span>', pick('sleep', 'Jam tidur', [[0, 'Mati'], [5, '5 menit'], [15, '15 menit'], [30, '30 menit'], [60, '60 menit'], [-1, 'Akhir lagu']], s.sleep.eot ? -1 : s.sleep.end ? sleepMin : 0))); }],
    lirik: ['Lirik', s => { const P = s.PF, size = pref('rx-ly-size', '22');
      const duet = pref('rx-ly-duet', '0') === '1';
      return head('Gaya lirik') + card('<div class="rxset-pad">' + tiles('rx-ly-style', pref('rx-ly-style', 'baris'), [['baris', 'Baris', lines('left')], ['chat', 'Chat', '<em class="chat"><u></u><u></u><u></u></em>']]) + '</div>') +
        card(line(IC.user, 'Duet di dua sisi', 'Baris dalam kurung pindah ke kanan', sw('Duet di dua sisi', duet, 'data-pref="rx-ly-duet" data-v="' + (duet ? 0 : 1) + '"'))) + head('Susunan baris') + card('<div class="rxset-pad">' + tiles('rx-ly-align', pref('rx-ly-align', 'left'), [['left', 'Rata kiri', lines('left')], ['center', 'Di tengah', lines('center')], ['right', 'Rata kanan', lines('right')]]) +
        '<div class="rxset-size"><span>A</span><input type="range" min="16" max="30" value="' + size + '" aria-label="Ukuran lirik"><b>A</b></div>' + seg('rx-ly-gap', pref('rx-ly-gap', 'sedang'), [['rapat', 'Rapat'], ['sedang', 'Sedang'], ['lega', 'Lega']]) + '</div>') +
        head('Saat lagu berjalan') + card(line(IC.lyric, 'Baris lain dibuat samar', '', sw('Baris lain dibuat samar', pref('rx-ly-blur', '0') === '1', 'data-pref="rx-ly-blur" data-v="' + (pref('rx-ly-blur', '0') === '1' ? 0 : 1) + '"'))) +
        head('Di luar aplikasi (APK Android)') + card(tg(IC.lyric, 'Lirik di Dynamic Island', 'lyIsland', P.lyIsland !== false) + tg(IC.lock, 'Lirik saat ponsel terkunci', 'lyLock', P.lyLock !== false) +
          (P.lyLock !== false ? tg(IC.phone, 'Layar tetap menyala', 'lyLockAwake', P.lyLockAwake) + btn('data-set="locktest"', IC.play, 'Tes layar kunci') : '')); }],
    island: ['Dynamic Island', s => { const P = s.PF, cur = P.islStyle || 'hitam';
      const C = { hitam: '#000', putih: '#f4f5f7', otomatis: 'linear-gradient(90deg,#000 50%,#fff 50%)', buram: 'linear-gradient(#3a3b41,#17181c)', bening: 'linear-gradient(90deg,#1f6aa8,#05579a 45%,#b07c1e 55%,#b88a3c 80%,#05579a 94%)', sampul: 'linear-gradient(#062f2f,#0a1a2c)', gradasi: 'linear-gradient(#033352,#0a121c)', senja: 'linear-gradient(#05302d,#0a1a2c);box-shadow:0 0 0 2px #b8894a' };
      const set = (key, list) => tiles(key, cur, list.map(o => [o[0], o[1], '<s style="background:' + C[o[0]] + '"></s>']));
      const bar = P.islBar || 'sampul';
      const BC = { sampul: cur === 'bening' ? '#fff' : '#ffb84d', biru: '#3b82f6', hijau: '#2fc55a', ungu: '#8b5cf6', jingga: '#f97316', pink: '#ec4899', pelangi: '#f44' };
      const wave = '<em class="' + (bar === 'pelangi' ? 'rainbow' : '') + '" style="color:' + (BC[bar] || bar) + '">' + [10, 15, 21, 17, 13, 9].map((h, i) => '<u style="height:' + h + 'px;animation-delay:-' + (i * .23) + 's;animation-duration:' + (.45 + (i % 3) * .15) + 's"></u>').join('') + '</em>';
      return '<div class="rxs-island"><span style="background:' + (C[cur] || cur) + '"><i style="border-radius:' + (P.islRound ? '50%' : '8px') + '"></i>' + wave + '</span></div>' +
        card(tg(IC.phone, 'Dynamic Island', 'island', P.island !== false, 'Butuh APK Android') + btn('data-perm', IC.lock, 'Izin Android', 'Izinkan tampil di atas aplikasi lain')) +
        head('Gaya') + card('<div class="rxset-pad">' + set('islPreset', [['hitam', 'Malam'], ['putih', 'Siang'], ['buram', 'Embun'], ['bening', 'Kristal'], ['senja', 'Senja']]) + custom('islStyle', cur, '#1f6aa8') + '</div>') +
        head('Warna gelombang') + card('<div class="rxset-pad">' + tiles('islBar', P.islBar || 'sampul', [['sampul', 'Sampul', '#888'], ['biru', 'Biru', '#3b82f6'], ['hijau', 'Hijau', '#2fc55a'], ['ungu', 'Ungu', '#8b5cf6'], ['jingga', 'Jingga', '#f97316'], ['pink', 'Pink', '#ec4899'], ['pelangi', 'Pelangi', 'linear-gradient(90deg,#f44,#fc0,#2c6,#38f,#a5f)']].map(o => [o[0], o[1], '<s style="background:' + o[2] + '"></s>'])) + custom('islBar', P.islBar, '#38bdf8') + '</div>') +
        head('Atur') + card(line(IC.image, 'Sampul bulat', '', sw('Sampul bulat', P.islRound, 'data-pf="islRound:toggle"')) +
          line(IC.phone, 'Letak pil', '', pick('islOffset', 'Letak pil', [[0, 'Pas kamera'], [4, 'Agak turun'], [8, 'Lebih turun']], P.islOffset || 0)) +
          line(IC.play, 'Sentuhan', '', pick('islTap', 'Sentuhan', [['card', 'Buka kartu'], ['app', 'Buka aplikasi']], P.islTap || 'card')) +
          line(IC.speed, 'Kartu menutup otomatis', '', pick('islandTime', 'Menutup otomatis', [[3, '3 detik'], [6, '6 detik'], [12, '12 detik'], [0, 'Tidak']], P.islandTime)) +
          btn('data-pf="islReset:1"', IC.sync, 'Atur ulang Dynamic Island')) +
        head('Notifikasi') + card(line(IC.bell, 'Notifikasi pemutar', '', sw('Notifikasi pemutar', s.npn, 'data-set="npn"')) + btn('data-set="npntest"', IC.play, 'Tes notifikasi')); }],
    general: ['Umum', s => head('Akun') + card(line(IC.sync, 'Sinkron akun', esc(s.msg), sw('Sinkron akun', s.sync, 'data-set="sync"'))) +
      head('Jaringan') + card(tg(IC.data, 'Penghemat data', 'saver', s.PF.saver, 'Kualitas rendah, tanpa gambar sampul'))],
    data: ['Data', s => card('<div class="rxset-pad"><small>Penyimpanan</small><h3 data-use>Menghitung…</h3><div class="rxs-meter"><i></i></div><p>Lagu offline: ' + s.off + ' (' + (s.offB / 1048576).toFixed(1) + ' MB)</p></div>') +
      head('Batas') + card(line(IC.data, 'Batas lagu offline', 'Unduhan baru ditolak bila penuh', pick('rx-off-max', 'Batas lagu offline', [[0, 'Tanpa batas'], [250, '250 MB'], [500, '500 MB'], [1024, '1 GB'], [2048, '2 GB']], pref('rx-off-max', '0')))) +
      head('Kosongkan') + card(btn('data-set="clroff"', IC.trash, 'Hapus semua unduhan', '', 1) + btn('data-clearcache', IC.trash, 'Kosongkan cache aplikasi', 'Lagu offline dan akun tetap ada', 1)) +
      head('Cadangan') + card(btn('data-set="export"', IC.share, 'Simpan cadangan ke file', s.likes + ' disukai, ' + s.pls + ' playlist') + btn('data-set="import"', IC.data, 'Pulihkan dari file')) + '<input type="file" id="rm-imp" accept=".json,application/json" hidden>' +
      head('Riwayat') + card(btn('data-set="clrrecent"', IC.trash, 'Hapus riwayat putar', s.recent + ' lagu', 1) + btn('data-set="clrhist"', IC.trash, 'Hapus riwayat pencarian', s.hist + ' pencarian', 1))]
  };

  function player(key) {
    page(PAGES[key][0], '<div class="rxs-box"></div>');
    const box = root.querySelector('.rxs-box'), api = window.rxMusic;
    if (!api) { box.textContent = 'Pemutar belum siap. Muat ulang halaman.'; return; }
    const chosen = (k, v) => { if (k === 'sleep') { sleepMin = +v; api.sleep(+v); draw(); } else if (k === 'rx-off-max') { setPref(k, v); draw(); } else api.pf(k + ':' + v); };
    box.addEventListener('input', e => { if (e.target.type === 'range') setPref('rx-ly-size', e.target.value); });
    box.addEventListener('change', e => { const k = e.target.dataset.custom; if (k) { api.pf(k + ':' + e.target.value); draw(); } });
    box.addEventListener('click', async e => {
      const mb = e.target.closest('[data-menu]'); if (mb) return menu(mb, chosen);
      const p = e.target.closest('[data-pref]');
      if (p) { setPref(p.dataset.pref, p.dataset.v); draw(); }
      if (e.target.closest('[data-perm]')) {
        const n = window.RxNotif && RxNotif.island;
        if (n && n.available()) n.permission().catch(() => say('Izin belum diberikan.')); else say('Izin hanya tersedia di APK Android.');
      }
      if (e.target.closest('[data-clearcache]')) {
        if (!navigator.onLine) return say('Sambungkan internet dulu.');
        try { for (const k of await caches.keys()) if (k.startsWith('ryntax-shell-')) await caches.delete(k); say('Cache aplikasi dikosongkan.'); } catch (x) { say('Cache tidak bisa dikosongkan.'); }
      }
    });
    function draw() {
      box.innerHTML = PAGES[key][1](api.state());
      const use = box.querySelector('[data-use]'); if (!use) return;
      Promise.resolve(navigator.storage && navigator.storage.estimate()).then(v => {
        use.textContent = v ? (v.usage / 1048576).toFixed(1) + ' MB dipakai RyntaxTools' : 'Ukuran tidak tersedia';
        if (v && v.quota) box.querySelector('.rxs-meter i').style.width = Math.max(1, v.usage / v.quota * 100) + '%';
      }).catch(() => { use.textContent = 'Ukuran tidak tersedia'; });
    }
    api.mount(box, draw);
  }

  function look() {
    const top = root.scrollTop, on = (k, d) => pref(k, d) === '1';
    const toggle = (icon, title, k, d) => line(icon, title, '', sw(title, on(k, d), 'data-pref="' + k + '" data-v="' + (on(k, d) ? 0 : 1) + '"'));
    const dot = c => '<s style="background:' + c + '"></s>';
    const theme = pref('rx-set-theme', 'biru'), cover = pref('rx-cover', ''), box = h => card('<div class="rxset-pad">' + h + '</div>');
    page('Tampilan', head('Tema') + box(tiles('rx-set-theme', theme, Object.keys(THEMES).map(k => [k, THEMES[k][0], dot(THEMES[k][1])])) + custom('rx-set-theme', theme, '#152c55')) +
      head('Warna saklar') + box(tiles('rx-set-accent', pref('rx-set-accent', '#34c759'), [['#34c759', 'Hijau'], ['#3b82f6', 'Biru'], ['#8b5cf6', 'Ungu'], ['#f97316', 'Jingga'], ['#ec4899', 'Pink']].map(x => [x[0], x[1], dot(x[0])])) + custom('rx-set-accent', pref('rx-set-accent', '#34c759'), '#34c759')) + colorCard() +
      head('Huruf') + card(line(IC.edit, 'Jenis huruf', 'Berlaku di seluruh aplikasi', pick('rx-font', 'Jenis huruf', [['', 'Bawaan'], ['system-ui', 'Huruf ponsel'], ['Inter', 'Inter'], ['Poppins', 'Poppins'], ['Nunito', 'Nunito'], ['Lora', 'Lora']], pref('rx-font', '')))) +
      head('Sampul pemutar') + box(tiles('rx-cover', cover, [['', 'Bawaan', '<s class="rxs-cv" style="border-radius:8px"></s>'], ['kotak', 'Kotak', '<s class="rxs-cv" style="border-radius:0"></s>'], ['lembut', 'Lembut', '<s class="rxs-cv" style="border-radius:13px"></s>'], ['bulat', 'Bulat', '<s class="rxs-cv" style="border-radius:50%"></s>']])) +
      card(toggle(IC.sync, 'Sampul berputar', 'rx-spin', '0')) +
      head('Pemutar mini') + box('<b>Bahan</b>' + seg('rx-mini', pref('rx-mini', 'kaca'), [['kaca', 'Kaca'], ['polos', 'Polos']])) + card(toggle(IC.stat, 'Bilah progres', 'rx-miniprog', '1') + toggle(IC.data, 'Tombol unduh', 'rx-minidl', '1')));
    root.scrollTop = top;
    root.querySelectorAll('[data-pref]').forEach(b => b.onclick = () => { setPref(b.dataset.pref, b.dataset.v); look(); });
    root.querySelector('[data-menu]').onclick = e => menu(e.currentTarget, (k, v) => { setPref(k, v); look(); });
    const paint = c => { setActColor(c); look(); };
    root.querySelectorAll('[data-color]').forEach(b => b.onclick = () => paint(b.dataset.color));
    root.querySelector('input[aria-label="Warna lain"]').onchange = e => paint(e.target.value);
    root.querySelectorAll('[data-custom]').forEach(i => i.onchange = () => { setPref(i.dataset.custom, i.value); look(); });
  }
  function performance() {
    page('Performa', '<div class="rxset-card rxset-pad rxs-chart"></div>' + card('<div class="rxset-pad" data-rx-gfx></div>'));
    const G = window.RxGfx, host = root.querySelector('[data-rx-gfx]'), chart = root.querySelector('.rxs-chart');
    G.mount(host);
    let fps = '…';
    const draw = () => {
      const o = G.opts && (G.opts() || G.preset(G.level())); if (!o) return;
      const list = [['glow', 'Neon'], ['shadow', 'Bayang'], ['parts', 'Partikel'], ['dust', 'Debu'], ['grid', 'Kisi'], ['wave', 'Animasi']], n = list.filter(x => o[x[0]]).length;
      const mode = G.mode();
      chart.innerHTML = '<div class="rxs-chead"><h3>' + ({ auto: 'Otomatis', hemat: 'Hemat', seimbang: 'Seimbang', maks: 'Maksimal', kustom: 'Kustom' }[mode] || mode) + '</h3><b>' + n + '<small>/6 efek</small></b></div><div class="rxs-bars">' +
        list.map((x, i) => '<span><i><u style="height:' + (o[x[0]] ? 45 + i * 11 : 8) + '%"></u></i>' + x[1] + '</span>').join('') + '</div><small>Layar sekarang: ' + fps + ' fps</small>';
    };
    draw(); new MutationObserver(draw).observe(host, { childList: true, subtree: true });
    let count = 0, start = 0;
    const tick = t => { if (!chart.isConnected) return; start = start || t; count++; if (t - start < 1000) return requestAnimationFrame(tick); fps = Math.round(count * 1000 / (t - start)); draw(); };
    requestAnimationFrame(tick);
  }

  async function backup() {
    if (!window.rxMusic) return say('Pemutar belum siap.');
    say('Mencadangkan…');
    const r = await window.rxMusic.backup();
    if (r.ok) { try { localStorage.setItem('rx-last-backup', Date.now()); } catch (e) { } if (root && !depthSub()) main(); }
    say(r.msg);
  }
  const depthSub = () => history.state && history.state.rxSet === 2;
  function restore() {
    const api = window.rxMusic; if (!api) return say('Pemutar belum siap.');
    const s = api.state(), bg = document.createElement('div');
    bg.className = 'rxs-sheetbg';
    bg.innerHTML = '<div class="rxs-sheet" role="dialog" aria-label="Pulihkan data"><i></i><h3>Pulihkan data dari akun?</h3><p>Di ponsel ini sekarang:</p><ul><li>' + s.likes + ' lagu disukai</li><li>' + s.pls + ' playlist</li><li>' + s.recent + ' riwayat putar</li></ul><p>Jika cadangan di akun lebih baru, data di atas diganti.</p><button type="button" data-ok>Pulihkan</button><button type="button" data-no>Batal</button></div>';
    root.appendChild(bg);
    bg.onclick = async e => {
      const ok = e.target.closest('[data-ok]');
      if (ok || e.target === bg || e.target.closest('[data-no]')) bg.remove();
      if (ok) { say('Memulihkan…'); say((await api.restore()).msg); }
    };
  }

  function act(a, needLogin) {
    const RT = window.RT;
    if (a === 'login' || (needLogin && !RT.auth.me())) return close(() => RT.authModal('login'));
    if (a === 'backup') return backup();
    if (a === 'restore') return restore();
    if (PAGES[a]) return sub(() => player(a));
    if (a === 'look') return sub(look);
    if (a === 'perf') return sub(performance);
    if (a === 'profil') return sub(profile);
    if (a === 'koleksi' || a === 'sosial') return close(() => RT.profile.open(a));
    if (a === 'notif' || a === 'menu') return close(() => setTimeout(() => { const t = document.getElementById(a === 'notif' ? 'hdr-bell' : 'rx-burger'); if (t) t.click(); }, 0));
    if (a === 'security') return window.rxSecurityCenter();
    if (a === 'admin') return close(() => RT.nav.go('admin'));
    RT.profile.open(a);
  }

/* ---------- Halaman Profil ---------- */
  const sbUser = async () => {
    const sb = window.RYNTAX_SUPABASE; if (!sb) return null;
    try { const r = await sb.auth.getSession(); return r.data && r.data.session ? r.data.session.user.id : null; } catch (e) { return null; }
  };
  const say = m => {
    const old = document.querySelector('.rxs-hud'); if (old) old.remove();
    const h = document.createElement('div'), warn = /gagal|belum|tidak bisa|nyalakan|sambungkan|hanya|dulu/i.test(m);
    h.className = 'rxs-hud'; h.setAttribute('role', 'status');
    h.innerHTML = '<b aria-hidden="true">' + (warn ? '!' : '✓') + '</b><span>' + esc(m) + '</span>';
    document.body.appendChild(h); setTimeout(() => h.remove(), 2000);
  };
  const avatar = me => me.avatar ? '<img src="' + esc(me.avatar) + '" alt="">' : esc(String(me.displayName || me.username || '?').charAt(0).toUpperCase());

  /* Buka sub-halaman: tombol kembali HP kembali ke daftar Pengaturan dulu */
  function sub(view) { history.pushState({ rxSet: 2 }, ''); depth = 2; view(); root.scrollTop = 0; slide('rxs-in'); }
  const slide = c => { const w = root && root.querySelector('.rxset-wrap'); if (w) w.classList.add(c); };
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
      '<div class="rxset-card">' + item('logout', IC.out, 'Keluar', true) + '</div></div>';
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

  function remove() {
    if (!root) return;
    const old = root; root = null;
    old.classList.remove('rxs-open'); old.classList.add('rxs-leave'); old.inert = true;
    setTimeout(() => old.remove(), 280);
    document.documentElement.classList.remove('rxset-open');
    removeEventListener('popstate', onPop); removeEventListener('keydown', onKey);
    if (opener && opener.isConnected) opener.focus();
    const next = pending; pending = null;
    if (next) next();
  }
  const onPop = () => {
    if (!pending && history.state && history.state.rxSet === 1) { depth = 1; main(); slide('rxs-back'); } else remove();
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
    document.querySelectorAll('#rx-set').forEach(x => x.remove());
    root.id = 'rx-set'; root.className = 'rxs-open';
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
