/* =====================================================================
   RIXALYS COLLECTION — js/rx-collection.js
   Halaman Collection (tombol bulat di dock bawah) dengan 4 kategori:
     Music     : Lagu Disukai, Playlist, Lagu Diunduh
     Tools     : Tools favorit
     Games     : Game favorit + Skin
     Purchased : Semua barang yang sudah dibeli (user_items)
   Penyimpanan per akun:
     - Tools/Game favorit, Skin, daftar Lagu Diunduh -> tabel rx_collection (SQL-COLLECTION.sql)
     - Lagu Disukai & Playlist                       -> tabel music_library (sudah ada)
     - Barang dibeli                                 -> tabel user_items (sudah ada)
   Terpisah dari Riwayat aktivitas di Profil (RT.history tidak disentuh).
   ===================================================================== */
(function () {
  'use strict';
  var RT = window.RT; if (!RT) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var sb = function () { return window.RYNTAX_SUPABASE || null; };
  var ls = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { } }
  };
  var KD = 'rx-col-data', KM = 'rx-col-meta', KO = 'rx-col-owner', KSTASH = 'rx-col-stash-', KBUY = 'rx-col-buy-';
  var WORM_SKIN_KEY = 'rx-worm-skin';

  /* ---------------- data lokal (skin, lagu diunduh) ---------------- */
  var D = (function () { var d = ls.get(KD, {}) || {}; return { skins: Array.isArray(d.skins) ? d.skins : [], dl: Array.isArray(d.dl) ? d.dl : [] }; })();
  var meta = ls.get(KM, { updated: 0 }) || { updated: 0 };
  var state = { msg: '', ok: null, timer: 0, pulling: false, lastPull: 0, uid: null };
  var fav = RT.fav, favSave = fav._save;

  function saveLocal() { ls.set(KD, D); }
  function snapshot() { return { v: 1, tools: fav.tools.slice(), games: fav.games.slice(), skins: D.skins, dl: D.dl }; }
  function hasData(s) { return !!(s && ((s.tools || []).length || (s.games || []).length || (s.skins || []).length || (s.dl || []).length)); }
  function arr(a) { return Array.isArray(a) ? a : []; }
  function uniq(a) { var seen = {}; return arr(a).filter(function (x) { return typeof x === 'string' && x && x.length < 80 && !seen[x] && (seen[x] = 1); }).slice(0, 500); }
  function cleanSkins(a) { var seen = {}; return arr(a).filter(function (s) { return s && typeof s.g === 'string' && isFinite(s.i) && !seen[s.g + ':' + s.i] && (seen[s.g + ':' + s.i] = 1); }).slice(0, 200); }
  function cleanDl(a) { var seen = {}; return arr(a).filter(function (x) { return x && x.id && x.t && x.t.title && !seen[x.id] && (seen[x.id] = 1); }).slice(0, 600); }
  function merge(a, b) {
    return { tools: uniq(arr(a.tools).concat(arr(b.tools))), games: uniq(arr(a.games).concat(arr(b.games))), skins: cleanSkins(arr(a.skins).concat(arr(b.skins))), dl: cleanDl(arr(a.dl).concat(arr(b.dl))) };
  }
  /* terapkan data ke penyimpanan lokal TANPA memicu sinkron balik */
  function apply(d) {
    d = d || {};
    fav.tools = uniq(d.tools); fav.games = uniq(d.games); favSave.call(fav);
    D.skins = cleanSkins(d.skins); D.dl = cleanDl(d.dl); saveLocal();
  }
  function wipeLocal() { apply({}); meta = { updated: 0 }; ls.set(KM, meta); }

  /* ---------------- sinkron akun ---------------- */
  function touch() {
    meta = { updated: Date.now() }; ls.set(KM, meta);
    clearTimeout(state.timer); state.timer = setTimeout(push, 1500);
  }
  async function user() { var c = sb(); if (!c) return null; try { var r = await c.auth.getSession(); return r && r.data && r.data.session ? r.data.session.user : null; } catch (e) { return null; } }
  async function push() {
    clearTimeout(state.timer);
    var u = await user(); if (!u || ls.get(KO, null) !== u.id) return;   /* data lokal bukan milik akun ini: jangan ditulis */
    var at = meta.updated || Date.now();
    var r = await sb().from('rx_collection').upsert({ user_id: u.id, data: snapshot(), updated_at: new Date(at).toISOString() });
    if (r.error) { state.ok = false; state.msg = 'Sinkron belum aktif: jalankan SQL-COLLECTION.sql di Supabase.'; }
    else { state.ok = true; state.msg = 'Tersinkron ' + new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }); }
    paintStatus();
  }
  async function pull(force) {
    if (state.pulling) return; if (!force && Date.now() - state.lastPull < 30000) return;
    state.pulling = true;
    try {
      var u = await user(); if (!u) { state.uid = null; state.msg = ''; state.ok = null; return; }
      state.uid = u.id; state.lastPull = Date.now();
      var own = ls.get(KO, null), local = null, lm = 0, adopt = false;
      if (own === u.id) { local = snapshot(); lm = meta.updated || 0; }
      else if (own) { stashFor(own); wipeLocal(); }                                   /* perangkat dipakai akun lain: pisahkan datanya */
      else if (hasData(snapshot())) { local = snapshot(); adopt = true; }              /* data tamu sebelum masuk: gabungkan ke akun */
      if (!local) { var st = ls.get(KSTASH + u.id, null); if (st && st.data) { local = st.data; lm = st.updated || 0; } }
      ls.set(KO, u.id);
      var r = await sb().from('rx_collection').select('data,updated_at').eq('user_id', u.id).maybeSingle();
      if (r.error) { state.ok = false; state.msg = 'Sinkron belum aktif: jalankan SQL-COLLECTION.sql di Supabase.'; if (local && !hasData(snapshot())) apply(local); return; }
      var su = r.data ? Date.parse(r.data.updated_at) || 0 : 0;
      if (!r.data) { if (local) { apply(local); touch(); } }
      else if (adopt) { apply(merge(local, r.data.data || {})); touch(); }
      else if (local && lm > su) { apply(local); touch(); }
      else { apply(r.data.data || {}); meta = { updated: su }; ls.set(KM, meta); ls.del(KSTASH + u.id); state.ok = true; state.msg = 'Dimuat dari akun'; }
      if (state.ok === null) { state.ok = true; state.msg = 'Tersinkron'; }
      offReset(); repaint();
    } catch (e) { state.ok = false; state.msg = 'Sinkron gagal. Coba lagi nanti.'; }
    finally { state.pulling = false; paintStatus(); }
  }
  function stashFor(uid) { if (uid) ls.set(KSTASH + uid, { data: snapshot(), updated: meta.updated || 0 }); }
  function onAuth(e) {
    var t = e && e.detail && e.detail.type;
    if (t === 'logout' || t === 'signed-out') {
      var own = ls.get(KO, null);
      if (own) { clearTimeout(state.timer); stashFor(own); wipeLocal(); ls.set(KO, null); ls.del(KBUY + own); }
      state.uid = null; state.ok = null; state.msg = ''; buy = null; repaint(); return;
    }
    buy = null; state.lastPull = 0; pull(true); if (tab === 'buy' && isOpen()) loadBuy();
  }
  window.addEventListener('rt:supabase-auth', onAuth);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) pull(false); });

  /* Tools/Game favorit memakai RT.fav yang sudah ada: setiap perubahan ikut tersinkron */
  fav._save = function () { var r = favSave.apply(this, arguments); touch(); repaint(); return r; };

  /* ---------------- Lagu diunduh: daftar ikut akun, file tetap di perangkat ---------------- */
  var prevLocal = null, RMc = function () { return (typeof RM !== 'undefined' && RM && RM.col) || null; };
  function offReset() { prevLocal = null; offSync(); }
  function offSync() {
    var m = RMc(); if (!m) return;
    var cur = {}; m.off().forEach(function (x) { if (x && x.id && x.track && !x.imported && /^(s3|it):/.test(x.id)) cur[x.id] = x; });
    var changed = false;
    Object.keys(cur).forEach(function (id) {
      if (prevLocal && prevLocal[id]) return;
      if (!D.dl.some(function (d) { return d.id === id; })) { D.dl.unshift({ id: id, t: cur[id].track, at: cur[id].saved || Date.now() }); changed = true; }
    });
    if (prevLocal) Object.keys(prevLocal).forEach(function (id) {
      if (cur[id]) return;
      var n = D.dl.length; D.dl = D.dl.filter(function (d) { return d.id !== id; }); if (D.dl.length !== n) changed = true;   /* dihapus dari perangkat = dihapus dari daftar */
    });
    prevLocal = cur;
    if (changed) { saveLocal(); touch(); repaint(); }
  }
  function hookMusic() {
    var m = RMc(); if (!m) { setTimeout(hookMusic, 500); return; }
    m.sub(function (k) { if (k === 'off') offSync(); else if (k === 'lib' || k === 'dl') repaint(); });
    (m.loaded || Promise.resolve()).then(function () { offSync(); });
  }

  /* ---------------- Skin game ---------------- */
  function addSkin(g, i, n, a, b) {
    i = +i; if (!g || !isFinite(i)) return;
    var k = D.skins.findIndex(function (s) { return s.g === g && s.i === i; });
    if (k < 0) D.skins.unshift({ g: g, i: i, n: String(n || 'Skin').slice(0, 30), a: String(a || '#888').slice(0, 20), b: String(b || '#444').slice(0, 20), at: Date.now() });
    else { var s = D.skins.splice(k, 1)[0]; s.at = Date.now(); D.skins.unshift(s); }
    saveLocal(); touch(); repaint();
  }
  var GAME_NAMES = { worm: 'Worm Arena' };
  function usedSkin(g) { if (g === 'worm') { try { var v = localStorage.getItem(WORM_SKIN_KEY); return v == null ? 0 : parseInt(v, 10) || 0; } catch (e) { return 0; } } return -1; }
  function useSkin(g, i) { if (g === 'worm') { try { localStorage.setItem(WORM_SKIN_KEY, String(i)); } catch (e) { } } if (RT.toast) RT.toast('Skin dipakai.'); repaint(); }

  /* ---------------- Barang dibeli (server, per akun) ---------------- */
  var buy = null, buyBusy = false, buyFilter = 'all';
  async function loadBuy() {
    var u = await user(); if (!u) { buy = { guest: true }; return; }
    if (buyBusy) return; buyBusy = true;
    var cached = ls.get(KBUY + u.id, null); if (cached && !buy) { buy = { items: cached }; repaint(); }
    try {
      var r = await Promise.all([sb().from('shop_items').select('*'), sb().from('user_items').select('item_id,created_at').eq('user_id', u.id), sb().from('user_style').select('*').eq('user_id', u.id).maybeSingle()]);
      if (r[0].error || r[1].error) throw (r[0].error || r[1].error);
      var cat = {}; (r[0].data || []).forEach(function (i) { cat[i.id] = i; });
      var st = (r[2] && r[2].data) || {};
      var items = (r[1].data || []).map(function (o) {
        var i = cat[o.item_id] || { id: o.item_id, kind: 'other', name: o.item_id, value: '', descr: '' };
        var on = (i.kind === 'fx' || i.kind === 'deco' || i.kind === 'color' || i.kind === 'frame' || i.kind === 'title' || i.kind === 'bubble' || i.kind === 'badge') && st[i.kind] != null && st[i.kind] === i.value;
        return { id: i.id, kind: i.kind, name: i.name, descr: i.descr || '', value: i.value || '', price: i.price, at: o.created_at, on: !!on };
      }).sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
      buy = { items: items }; ls.set(KBUY + u.id, items);
    } catch (e) { buy = buy && buy.items ? buy : { error: true }; }
    buyBusy = false; repaint();
  }

  /* ---------------- tampilan ---------------- */
  var tab = 'music', lim = {}, openPl = {}, built = null;
  var IC = {
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    tools: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94z"/>',
    games: '<line x1="6" x2="10" y1="11" y2="11"/><line x1="8" x2="8" y1="9" y2="13"/><line x1="15" x2="15.01" y1="12" y2="12"/><line x1="18" x2="18.01" y1="10" y2="10"/><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z"/>',
    buy: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    play: '<polygon points="6 3 20 12 6 21 6 3"/>', down: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', chev: '<path d="m6 9 6 6 6-6"/>', check: '<path d="M20 6 9 17l-5-5"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    list: '<path d="M21 15V6"/><path d="M18.5 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"/><path d="M12 12H3"/><path d="M16 6H3"/><path d="M12 18H3"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'
  };
  var ic = function (k, s) { s = s || 20; return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + '</svg>'; };
  var TABS = [['music', 'Music', 'music'], ['tools', 'Tools', 'tools'], ['games', 'Games', 'games'], ['buy', 'Purchased', 'buy']];

  function counts() {
    var m = RMc(), n = {};
    n.music = m ? m.likes().length + m.pls().length + D.dl.length : D.dl.length;
    n.tools = toolList().length; n.games = fav.games.length + D.skins.length;
    n.buy = buy && buy.items ? buy.items.length : null; return n;
  }
  function toolList() { return fav.tools.map(function (id) { return (window.tools || []).find(function (t) { return t.id === id; }); }).filter(Boolean); }
  function emptyBox(icon, t, p) { return '<div class="rxc-empty">' + ic(icon, 30) + '<b>' + esc(t) + '</b><span>' + esc(p) + '</span></div>'; }
  function sec(title, count, inner, extra) { return '<section class="rxc-sec"><div class="rxc-sh"><h3>' + esc(title) + '</h3><small>' + count + '</small>' + (extra || '') + '</div>' + inner + '</section>'; }
  function cover(t) {
    var u = t && t.cover; if (u && /^(https:\/\/|\/api\/|data:image\/)/.test(u)) return '<img src="' + esc(u) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">';
    return '';
  }
  function ini(t) { return esc(String((t && t.title) || '?').trim().slice(0, 1).toUpperCase()); }
  function trackRows(list, key, opt) {
    var cap = lim[key] || 8, show = list.slice(0, cap), m = RMc();
    var h = '<div class="rxc-list">' + show.map(function (t, i) {
      var local = m && m.offHas(t.id);
      return '<div class="rxc-row" data-play="' + key + '" data-i="' + i + '"><span class="rxc-cv"><i>' + ini(t) + '</i>' + cover(t) + '</span><span class="rxc-tx"><b>' + esc(t.title) + '</b><small>' + esc(t.artist || '') + (opt && opt.dl ? (local ? ' · Tersimpan di perangkat' : ' · Belum ada di perangkat ini') : '') + '</small></span>' +
        (opt && opt.dl && !local ? '<button type="button" class="rxc-ib" data-dl="' + esc(t.id) + '" aria-label="Unduh ke perangkat ini">' + ic('down', 18) + '</button>' : '<span class="rxc-ib dim">' + ic('play', 16) + '</span>') + '</div>';
    }).join('') + '</div>';
    if (list.length > cap) h += '<button type="button" class="rxc-more" data-more="' + key + '">Lihat semua (' + list.length + ')</button>';
    return h;
  }
  var lists = {};
  function viewMusic() {
    var m = RMc(); if (!m) return emptyBox('music', 'Music belum siap', 'Tunggu sebentar lalu buka lagi.');
    var likes = m.likes(), pls = m.pls(), dl = D.dl.map(function (x) { return x.t; });
    lists.likes = likes; lists.dl = dl;
    var h = sec('Lagu Disukai', likes.length, likes.length ? trackRows(likes, 'likes') : emptyBox('heart', 'Belum ada lagu disukai', 'Tekan tanda + pada lagu di Beranda untuk menyimpannya di sini.'));
    h += sec('Playlist', pls.length, pls.length ? '<div class="rxc-pls">' + pls.map(function (p) {
      lists['pl:' + p.id] = p.tracks;
      var o = !!openPl[p.id];
      return '<div class="rxc-pl' + (o ? ' open' : '') + '"><div class="rxc-plh"><button type="button" class="rxc-plt" data-pl="' + esc(p.id) + '" aria-expanded="' + o + '"><span class="rxc-plc">' + ic('list', 22) + '</span><span class="rxc-tx"><b>' + esc(p.name) + '</b><small>' + p.tracks.length + ' lagu</small></span><span class="rxc-chev">' + ic('chev', 18) + '</span></button>' +
        (p.tracks.length ? '<button type="button" class="rxc-ib" data-playpl="' + esc(p.id) + '" aria-label="Putar playlist">' + ic('play', 16) + '</button>' : '') + '</div>' +
        (o ? (p.tracks.length ? trackRows(p.tracks, 'pl:' + p.id) : '<p class="rxc-mute">Playlist ini masih kosong.</p>') : '') + '</div>';
    }).join('') + '</div>' : emptyBox('list', 'Belum ada playlist', 'Buat playlist di tab Buat pada Beranda.'));
    h += sec('Diunduh', dl.length, dl.length ? trackRows(dl, 'dl', { dl: true }) + '<p class="rxc-note">Daftar ikut akunmu. File lagu tersimpan di tiap perangkat; di perangkat baru tekan ikon unduh untuk menyimpannya lagi.</p>' : emptyBox('down', 'Belum ada lagu diunduh', 'Unduh lagu dari Beranda agar bisa diputar offline.'));
    return h;
  }
  function tile(icon, bg, title, sub, attrs, rm) {
    return '<div class="rxc-tile" ' + attrs + ' role="button" tabindex="0"><span class="rxc-ti" style="' + (bg ? 'background:' + bg : '') + '">' + icon + '</span><span class="rxc-tx"><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></span>' + rm + '</div>';
  }
  function viewTools() {
    var L = toolList(), ids = fav.tools.length;
    return sec('Tools Favorit', L.length, L.length ? '<div class="rxc-grid">' + L.map(function (t) {
      return tile(t.svg || '<i class="fas fa-cube"></i>', '', t.name, t.desc || t.catLabel || '', 'data-tool="' + esc(t.id) + '"', '<button type="button" class="rxc-ib" data-rmfav="tool:' + esc(t.id) + '" aria-label="Hapus dari Collection">' + ic('x', 16) + '</button>');
    }).join('') + '</div>' : emptyBox('tools', 'Belum ada tool favorit', 'Buka sebuah tool lalu tandai bintang agar tersimpan di Collection.')) + (ids > L.length ? '' : '');
  }
  function viewGames() {
    var G = fav.games.map(function (id) { return { id: id, g: RT.findGame ? RT.findGame(id) : null }; });
    var h = sec('Game Favorit', G.length, G.length ? '<div class="rxc-grid">' + G.map(function (x) {
      var g = x.g || {};
      return tile(g.iconHtml || '<i class="fas fa-gamepad"></i>', 'linear-gradient(135deg,#3a3d44,#1f2125)', g.name || x.id, g.desc || 'Game', 'data-game="' + esc(x.id) + '"', '<button type="button" class="rxc-ib" data-rmfav="game:' + esc(x.id) + '" aria-label="Hapus dari Collection">' + ic('x', 16) + '</button>');
    }).join('') + '</div>' : emptyBox('games', 'Belum ada game favorit', 'Tekan bintang pada kartu game di menu Game.'));
    var S = D.skins;
    h += sec('Skin', S.length, S.length ? '<div class="rxc-grid skins">' + S.map(function (s) {
      var on = usedSkin(s.g) === s.i;
      return '<div class="rxc-skin' + (on ? ' on' : '') + '"><span class="rxc-sw" style="background:radial-gradient(circle at 35% 30%,#fff8,' + esc(s.a) + ' 50%,' + esc(s.b) + ')"></span><span class="rxc-tx"><b>' + esc(s.n) + '</b><small>' + esc(GAME_NAMES[s.g] || s.g) + '</small></span>' +
        (on ? '<span class="rxc-tag">' + ic('check', 14) + ' Dipakai</span>' : '<button type="button" class="rxc-btn" data-useskin="' + esc(s.g) + ':' + s.i + '">Pakai</button>') + '</div>';
    }).join('') + '</div>' : emptyBox('games', 'Belum ada skin', 'Skin yang kamu pilih di game (mis. Worm Arena) otomatis tersimpan di sini.'));
    return h;
  }
  function swatch(i) {
    var v = String(i.value || ''), hex = /^#[0-9a-f]{3,8}$/i.test(v);
    return hex ? '<span class="rxc-ti" style="background:' + v + '"></span>' : '<span class="rxc-ti">' + ic('buy', 20) + '</span>';
  }
  function viewBuy() {
    if (!buy) return '<div class="rxc-empty"><span>Memuat barang…</span></div>';
    if (buy.guest) return emptyBox('lock', 'Masuk untuk melihat pembelianmu', 'Barang yang dibeli tersimpan di akunmu dan muncul di semua perangkat.') + '<button type="button" class="rxc-btn wide" data-login="1">Masuk / Daftar</button>';
    if (buy.error) return emptyBox('buy', 'Pembelian belum bisa dimuat', 'Periksa koneksi lalu buka Collection lagi.');
    var L = window.RXSHOP && window.RXSHOP.LABEL || {}, items = buy.items || [];
    if (!items.length) return emptyBox('buy', 'Belum ada barang dibeli', 'Barang, efek, dan item dari Toko Koin akan muncul di sini.');
    var kinds = []; items.forEach(function (i) { if (kinds.indexOf(i.kind) < 0) kinds.push(i.kind); });
    if (buyFilter !== 'all' && kinds.indexOf(buyFilter) < 0) buyFilter = 'all';
    var list = items.filter(function (i) { return buyFilter === 'all' || i.kind === buyFilter; });
    return '<div class="rxc-chips">' + [['all', 'Semua']].concat(kinds.map(function (k) { return [k, L[k] || k]; })).map(function (k) { return '<button type="button" class="rxc-chip' + (buyFilter === k[0] ? ' on' : '') + '" data-bf="' + esc(k[0]) + '">' + esc(k[1]) + '</button>'; }).join('') + '</div>' +
      sec('Barang Dibeli', list.length, '<div class="rxc-grid">' + list.map(function (i) {
        return '<div class="rxc-tile static">' + swatch(i) + '<span class="rxc-tx"><b>' + esc(i.name) + '</b><small>' + esc(L[i.kind] || i.kind) + (i.descr ? ' · ' + esc(i.descr) : '') + '</small></span>' + (i.on ? '<span class="rxc-tag">' + ic('check', 14) + ' Dipakai</span>' : '') + '</div>';
      }).join('') + '</div>');
  }
  function note() {
    if (state.uid) return '<span class="rxc-st ' + (state.ok === false ? 'bad' : '') + '" id="rxc-st">' + esc(state.msg || 'Tersimpan di akunmu') + '</span>';
    return '<span class="rxc-st" id="rxc-st">Masuk agar Collection tersimpan di akun dan ikut ke semua perangkat.</span>';
  }
  function paintStatus() { var e = $('#rxc-st'); if (e) { e.className = 'rxc-st' + (state.ok === false ? ' bad' : ''); e.textContent = state.uid ? (state.msg || 'Tersimpan di akunmu') : 'Masuk agar Collection tersimpan di akun dan ikut ke semua perangkat.'; } }
  function paint() {
    if (!built) return;
    var n = counts();
    $('.rxc-tabs', built).innerHTML = TABS.map(function (t) {
      return '<button type="button" role="tab" aria-selected="' + (tab === t[0]) + '" class="' + (tab === t[0] ? 'on' : '') + '" data-tab="' + t[0] + '">' + ic(t[2], 18) + '<span>' + t[1] + '</span>' + (n[t[0]] != null ? '<em>' + n[t[0]] + '</em>' : '') + '</button>';
    }).join('');
    $('.rxc-note0', built).innerHTML = note();
    var body = $('.rxc-body', built), y = body.scrollTop;
    body.innerHTML = tab === 'music' ? viewMusic() : tab === 'tools' ? viewTools() : tab === 'games' ? viewGames() : viewBuy();
  }
  function isOpen() { var p = $('#collection-page'); return !!(p && p.classList.contains('active')); }
  var painting = 0;
  function repaint() { if (!built || !isOpen()) return; clearTimeout(painting); painting = setTimeout(paint, 60); }

  /* ---------------- aksi ---------------- */
  function onClick(e) {
    var t = e.target, b;
    if ((b = t.closest('[data-tab]'))) { tab = b.dataset.tab; if (tab === 'buy') loadBuy(); paint(); return; }
    if ((b = t.closest('[data-more]'))) { lim[b.dataset.more] = 9999; paint(); return; }
    if ((b = t.closest('[data-bf]'))) { buyFilter = b.dataset.bf; paint(); return; }
    if ((b = t.closest('[data-login]'))) { try { RT.nav.go('profile'); } catch (x) { } return; }
    if ((b = t.closest('[data-dl]'))) {
      e.stopPropagation(); var tr = D.dl.map(function (x) { return x.t; }).find(function (x) { return x.id === b.dataset.dl; });
      var m = RMc(); if (tr && m) m.download(tr); return;
    }
    if ((b = t.closest('[data-rmfav]'))) {
      e.stopPropagation(); var p = b.dataset.rmfav.split(':'); RT.fav.toggle(p[0], p.slice(1).join(':')); paint(); return;
    }
    if ((b = t.closest('[data-useskin]'))) { var q = b.dataset.useskin.split(':'); useSkin(q[0], +q[1]); return; }
    if ((b = t.closest('[data-playpl]'))) { e.stopPropagation(); var pl = (RMc().pls().find(function (x) { return x.id === b.dataset.playpl; }) || {}).tracks || []; RMc().play(pl, 0, 'Collection'); return; }
    if ((b = t.closest('[data-pl]'))) { openPl[b.dataset.pl] = !openPl[b.dataset.pl]; paint(); return; }
    if ((b = t.closest('[data-play]'))) { var l = lists[b.dataset.play] || []; if (RMc()) RMc().play(l, +b.dataset.i, 'Collection'); return; }
    if ((b = t.closest('[data-tool]'))) { var tool = (window.tools || []).find(function (x) { return x.id === b.dataset.tool; }); if (tool && window.openToolDetail) window.openToolDetail(tool); return; }
    if ((b = t.closest('[data-game]'))) { var g = RT.findGame && RT.findGame(b.dataset.game); if (g) { RT.nav.go('game'); RT.playGame(g); } return; }
  }

  RT.pages = RT.pages || {};
  RT.pages.collection = function (secEl) {
    secEl.innerHTML = '<div class="rxc"><div class="rxc-head"><div><h1>Collection</h1><p class="rxc-note0"></p></div></div><div class="rxc-tabs" role="tablist" aria-label="Kategori Collection"></div><div class="rxc-body"></div></div>';
    built = secEl.firstChild;
    built.addEventListener('click', onClick);
    built.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.rxc-tile[role=button]')) { e.preventDefault(); e.target.click(); } });
    paint();
  };

  /* dibuka dari tombol bulat di dock */
  function open() {
    var go = function () { try { RT.nav.go('collection'); } catch (e) { } };
    go(); tab = tab || 'music';
    setTimeout(function () {
      if (!built) RT.buildPage('collection');
      paint(); pull(false);
      var m = RMc(); if (m && m.sync) m.sync().then(function () { repaint(); }, function () { });
      if (tab === 'buy') loadBuy(); else if (!buy) loadBuy().catch(function () { });
      window.scrollTo(0, 0);
    }, 30);
  }

  window.RxCollection = { open: open, skin: addSkin, sync: function () { return pull(true); }, _state: state };
  hookMusic();
  user().then(function (u) { if (u) { state.uid = u.id; pull(true); } });
})();
