/* RYNTAX - Ajak teman ke room game dengan 2 sistem:
   1) UNDANG TEMAN  : pilih dari daftar teman (yang sudah berteman) -> teman menerima kartu undangan, tekan "Gabung" langsung masuk.
   2) PAKAI KODE    : salin / bagikan kode room, teman memasukkannya lewat menu "Gabung dengan Kode".
   Di lobi room (Catur/Ludo/Ular Tangga/Monopoli) ada tombol "Undang Teman" bawaan yang memanggil window.RYNTAX_INVITE.open({code,game});
   untuk game lain (UNO/Biliar) tombol melayang "Undang" muncul selama kode room tampil. Penerima: kartu undangan muncul di atas layar.
   Jalur 1 butuh tabel game_invites (lihat SQL-GAME-INVITE.sql); jalur 2 tidak butuh akun sama sekali. */
(function () {
  'use strict';
  var GAMES = { chess: 'Catur Online', ludo: 'Ludo', snake: 'Ular Tangga', mono: 'Monopoli GO', uno: 'UNO', billiard: 'Biliar 3D', worm: 'Worm Zone' };
  var OPEN = { billiard: 'biliar-3d', worm: 'ryntax-worm-arena' };           /* kunci Arcade.open untuk game dari games-baru.js */
  var SEL = '.arc,.bl3d,.uno-portal,.uno,[data-r="menu"]';
  var TTL = 10 * 60000;                             /* undangan kedaluwarsa setelah 10 menit */
  var COOLDOWN = 20000;                             /* jeda kirim ulang ke teman yang sama */
  var room = null, sb = null, me = null, myName = '', rcvCh = null, onCh = null, pollT = 0;
  var online = {}, seen = {}, sent = {}, ui = {}, tab = 'friends', cache = null, query = '';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  var css = document.createElement('style');
  css.textContent = '#gi-btn{position:fixed;left:12px;bottom:calc(96px + env(safe-area-inset-bottom,0px));z-index:2147482990;display:none;align-items:center;gap:6px;padding:9px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.35);background:linear-gradient(135deg,#5e6268,#5c6066);color:#fff;font:800 .8rem system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.4);cursor:pointer}' +
    '#gi-btn.on{display:inline-flex}' +
    '#gi-panel{position:fixed;left:12px;bottom:calc(144px + env(safe-area-inset-bottom,0px));z-index:2147482991;width:min(340px,calc(100vw - 24px));max-height:60vh;overflow:auto;display:none;background:rgba(21,25,28,.97);color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:16px;padding:12px;font:600 .85rem system-ui,sans-serif;box-shadow:0 12px 34px rgba(0,0,0,.55)}' +
    '#gi-panel.open{display:block}#gi-panel h4{margin:0 0 8px;font-size:.95rem}#gi-panel small{opacity:.7;display:block;margin:6px 0 8px}' +
    '.gi-tabs{display:flex;gap:4px;padding:3px;border-radius:999px;background:rgba(255,255,255,.08);margin-bottom:10px}' +
    '.gi-tabs button{flex:1;border:0;border-radius:999px;padding:7px 6px;background:transparent;color:#d4d6d9;font:800 .76rem system-ui,sans-serif;cursor:pointer}' +
    '.gi-tabs button.on{background:linear-gradient(135deg,#5e6268,#5c6066);color:#fff}' +
    '.gi-row{display:flex;align-items:center;gap:8px;padding:7px 0;border-top:1px solid rgba(255,255,255,.1)}.gi-row span.n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.gi-dot{width:8px;height:8px;border-radius:50%;background:#707479;flex:none}.gi-dot.on{background:#888c92}' +
    '.gi-b{border:0;border-radius:999px;padding:6px 12px;font:800 .75rem system-ui,sans-serif;background:#888c92;color:#181c1f;cursor:pointer}.gi-b:disabled{opacity:.55}.gi-b.x{background:#505358;color:#fff}.gi-b.b{background:#9ea2a7;color:#1b1f22}' +
    '.gi-q{width:100%;box-sizing:border-box;margin:0 0 6px;padding:8px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.07);color:#fff;font:600 .82rem system-ui,sans-serif;outline:0}' +
    '.gi-code{font:900 2rem ui-monospace,Menlo,monospace;letter-spacing:.3em;text-align:center;padding:12px 0 12px .3em;margin:2px 0 10px;border-radius:12px;background:rgba(0,0,0,.35);user-select:all}' +
    '.gi-acts{display:flex;gap:8px}.gi-acts .gi-b{flex:1;padding:9px 12px}' +
    '#gi-toast{position:fixed;left:50%;top:calc(12px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:2147483600;width:min(360px,calc(100vw - 20px));display:flex;flex-direction:column;gap:8px}' +
    '#gi-m{position:fixed;inset:0;z-index:2147483000;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(18,22,25,.55);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}#gi-m.open{display:flex}' +
    '#gi-m .gm{width:100%;max-width:380px;max-height:82vh;display:flex;flex-direction:column;background:#fff;color:#111;border:3px solid #111;border-radius:22px;box-shadow:5px 5px 0 #111;padding:16px;font:700 .9rem system-ui,sans-serif;animation:giIn .25s ease-out}' +
    '#gi-m .gh{display:flex;align-items:center;gap:8px;margin-bottom:10px}#gi-m .gh h3{flex:1;margin:0;font-size:1.05rem;font-weight:900}' +
    '#gi-m .gx{width:34px;height:34px;border-radius:50%;border:2px solid #111;background:#d8dadd;color:#111;cursor:pointer;font-size:.9rem;box-shadow:2px 2px 0 #111}' +
    '#gi-m .gc{display:inline-block;margin:0 0 10px;padding:4px 10px;border:2px solid #111;border-radius:10px;background:#e9eaec;font:900 .85rem ui-monospace,Menlo,monospace;letter-spacing:.2em}' +
    '#gi-m .gq{width:100%;box-sizing:border-box;margin:0 0 8px;padding:9px 12px;border:2px solid #111;border-radius:12px;background:#fff;color:#111;font:700 .85rem system-ui,sans-serif;outline:0}' +
    '#gi-m .gl{overflow:auto;display:flex;flex-direction:column;gap:8px;padding:2px 4px 6px 2px}' +
    '#gi-m .gr{display:flex;align-items:center;gap:10px;padding:8px 10px;border:2px solid #111;border-radius:14px;background:#fff}' +
    '#gi-m .ga{position:relative;width:36px;height:36px;flex:none;border-radius:50%;border:2px solid #111;background:#dddfe1;display:grid;place-items:center;font-weight:900}' +
    '#gi-m .ga i{position:absolute;right:-3px;bottom:-3px;width:11px;height:11px;border-radius:50%;border:2px solid #fff;background:#a3a7ac}#gi-m .ga i.on{background:#888c92}' +
    '#gi-m .gn{flex:1;min-width:0}#gi-m .gn b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#gi-m .gn small{margin:0;opacity:.6;font-weight:700;font-size:.72rem}' +
    '#gi-m .gb{border:2px solid #111;border-radius:999px;padding:7px 14px;background:#c6c9cc;color:#111;font:900 .78rem system-ui,sans-serif;cursor:pointer;box-shadow:2px 2px 0 #111}#gi-m .gb:disabled{opacity:.6;box-shadow:none;background:#e1e2e5}' +
    '#gi-m .gs{margin:8px 2px 0;font-size:.76rem;font-weight:700;opacity:.65;text-align:center}#gi-m .ge{padding:18px 6px;text-align:center;font-weight:700;opacity:.75}' +
    '.gi-card{background:rgba(21,25,28,.98);color:#fff;border:1px solid rgba(94,98,104,.8);border-radius:16px;padding:12px;font:600 .85rem system-ui,sans-serif;box-shadow:0 12px 34px rgba(0,0,0,.6);animation:giIn .3s ease-out}@keyframes giIn{from{opacity:0;transform:translateY(-14px)}}' +
    '.gi-card p{margin:0 0 8px}.gi-card .r{display:flex;gap:8px;justify-content:flex-end}';
  css.textContent += '#gi-m,#gi-panel,#gi-btn,#gi-toast{touch-action:manipulation;-webkit-user-select:none;user-select:none}#gi-m .gl,#gi-panel{touch-action:pan-y;-webkit-overflow-scrolling:touch}#gi-m input,#gi-panel input{-webkit-user-select:text;user-select:text}' +
    '#gi-toast{pointer-events:none}#gi-toast>*{pointer-events:auto}' +
    '.gi-inl{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;box-sizing:border-box;margin:10px 0 4px;padding:12px 14px;border:2px solid #111;border-radius:16px;background:#bec1c5;color:#111;font:900 .95rem system-ui,sans-serif;box-shadow:0 3px 0 #111;cursor:pointer;transition:transform .12s,box-shadow .12s}.gi-inl:active{transform:translateY(3px);box-shadow:0 0 0 #111}';
  document.head.appendChild(css);

  /* Saat game layar penuh (.rx-land / .uno-portal), HANYA isi elemen layar penuh itu yang terlihat.
     Karena itu panel/popup/toast undangan dipindah ke dalamnya, dan dikembalikan ke body saat keluar. */
  function host() {
    var fs = document.fullscreenElement || document.webkitFullscreenElement;
    if (fs && fs !== document.documentElement && fs !== document.body && !/^(VIDEO|CANVAS|IMG|IFRAME|AUDIO)$/.test(fs.tagName)) return fs;
    return document.body;
  }
  function place() {
    var h = host();
    [ui.btn, ui.panel, ui.toast, ui.modal].forEach(function (el) { if (el && el.parentNode !== h) h.appendChild(el); });
  }
  function say(text) {
    mk(); place();
    var el = document.createElement('div'); el.className = 'gi-card';
    el.innerHTML = '<p>' + esc(text) + '</p><div class="r"><button class="gi-b x" type="button">Tutup</button></div>';
    el.querySelector('button').onclick = function () { el.remove(); };
    ui.toast.appendChild(el); setTimeout(function () { try { el.remove(); } catch (e) { } }, 7000);
  }
  function mk() {
    if (ui.btn) return;
    ui.btn = document.createElement('button'); ui.btn.id = 'gi-btn'; ui.btn.type = 'button'; ui.btn.innerHTML = '<i class="fas fa-user-plus"></i> Undang Teman';
    ui.panel = document.createElement('div'); ui.panel.id = 'gi-panel';
    ui.toast = document.createElement('div'); ui.toast.id = 'gi-toast';
    ui.modal = document.createElement('div'); ui.modal.id = 'gi-m';
    ui.modal.onclick = function (e) { if (e.target === ui.modal) closeModal(); };
    place();
    ui.btn.onclick = function () { ui.panel.classList.toggle('open'); if (ui.panel.classList.contains('open')) { cache = null; renderPanel(); } };
  }

  async function init() {
    sb = window.RYNTAX_SUPABASE; if (!sb) return false;
    try { var r = await sb.auth.getSession(); var u = r && r.data && r.data.session && r.data.session.user; if (!u) { teardown(); return true; }
      if (me === u.id) return true; teardown(); me = u.id;
      try { var pr = await sb.from('profiles').select('username,display_name').eq('id', me).maybeSingle(); myName = (pr.data && (pr.data.display_name || pr.data.username)) || 'Temanmu'; } catch (e) { myName = 'Temanmu'; }
      /* presence: tampilkan teman yang sedang online */
      onCh = sb.channel('ryntax-game-online', { config: { presence: { key: me } } });
      onCh.on('presence', { event: 'sync' }, function () { online = {}; Object.keys(onCh.presenceState()).forEach(function (k) { online[k] = 1; }); if (ui.panel && ui.panel.classList.contains('open') && tab === 'friends') renderPanel(true); if (ui.modal && ui.modal.classList.contains('open')) renderModal(true); })
        .subscribe(function (st) { if (st === 'SUBSCRIBED') { try { onCh.track({ at: Date.now() }); } catch (e) { } } });
      /* undangan masuk (realtime) + cadangan polling bila Realtime belum diaktifkan di Supabase */
      rcvCh = sb.channel('ryntax-game-invites-' + me).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'game_invites', filter: 'receiver_id=eq.' + me }, function (p) { showInvite(p.new); }).subscribe();
      pull(); pollT = setInterval(pull, 15000);
    } catch (e) { }
    return true;
  }
  async function pull() {
    if (!sb || !me) return;
    try { var old = await sb.from('game_invites').select('*').eq('receiver_id', me).gte('created_at', new Date(Date.now() - TTL).toISOString()).order('created_at', { ascending: false }).limit(3); (old.data || []).forEach(showInvite); } catch (e) { }
  }
  function teardown() { try { if (rcvCh && sb) sb.removeChannel(rcvCh); if (onCh && sb) sb.removeChannel(onCh); } catch (e) { } clearInterval(pollT); rcvCh = onCh = null; me = null; online = {}; cache = null; sent = {}; }

  async function friends() {
    if (cache) return cache;
    var q = await sb.from('community_friend_requests')
      .select('sender_id,receiver_id,sender:profiles!community_friend_requests_sender_id_fkey(username,display_name),receiver:profiles!community_friend_requests_receiver_id_fkey(username,display_name)')
      .eq('status', 'accepted').or('sender_id.eq.' + me + ',receiver_id.eq.' + me);
    if (q.error) throw q.error;
    var seenId = {};
    cache = (q.data || []).map(function (f) { var mine = f.sender_id === me, p = mine ? f.receiver : f.sender; return { id: mine ? f.receiver_id : f.sender_id, name: (p && (p.display_name || p.username)) || 'Pengguna' }; })
      .filter(function (f) { if (seenId[f.id]) return false; seenId[f.id] = 1; return true; });
    return cache;
  }

  /* ---------- panel: 2 tab ---------- */
  function shareText() {
    var g = room ? GAMES[room.game] || 'game' : 'game';
    return 'Ayo main ' + g + ' bareng di RyntaxTools! Buka menu Game → ' + g + (room && room.game === 'worm' ? ' → Private Room → Gabung dengan Kode' : ' → Gabung dengan Kode') + ', lalu masukkan kode: ' + (room && room.code);
  }
  async function copyText(t) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); return true; } } catch (e) { }
    try { var ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); var ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e) { return false; }
  }
  /* undang lewat Global Chat (tabel community_messages) */
  var gcAt = 0;
  function gcBtn() { return '<button type="button" class="gi-b b" data-gc style="width:100%;margin:8px 0"><i class="fas fa-earth-asia"></i> Kirim ke Global Chat</button>'; }
  document.addEventListener('click', async function (e) {
    var b = e.target.closest && e.target.closest('[data-gc]'); if (!b) return;
    var r = mroom || room; if (!r) return;
    if (!sb || !me) { say('Masuk ke akun dulu untuk mengirim ke Global Chat.'); return; }
    if (Date.now() - gcAt < 30000) { say('Tunggu sebentar sebelum mengirim lagi.'); return; }
    gcAt = Date.now(); b.disabled = true;
    var g = GAMES[r.game] || 'game';
    var res = await sb.from('community_messages').insert({ user_id: me, content: '🎮 Ayo mabar ' + g + '! Kode room: ' + r.code + '. Buka menu Game → ' + g + (r.game === 'worm' ? ' → Private Room' : '') + ' → Gabung dengan Kode.' });
    if (res.error) { gcAt = 0; b.disabled = false; say('Gagal mengirim: ' + res.error.message); } else b.textContent = 'Terkirim ke Global Chat ✓';
  }, true);
  function head() {
    var gName = room ? GAMES[room.game] || 'game ini' : '';
    return gcBtn() + '<h4>Ajak teman main ' + esc(gName) + '</h4><div class="gi-tabs"><button type="button" data-t="friends"' + (tab === 'friends' ? ' class="on"' : '') + '><i class="fas fa-user-group"></i> Undang Teman</button><button type="button" data-t="code"' + (tab === 'code' ? ' class="on"' : '') + '><i class="fas fa-key"></i> Pakai Kode</button></div>';
  }
  function bindTabs() { ui.panel.querySelectorAll('.gi-tabs button').forEach(function (b) { b.onclick = function () { tab = b.dataset.t; renderPanel(); }; }); }

  async function renderPanel(keepQuery) {
    if (!room) { ui.panel.classList.remove('open'); return; }
    if (tab === 'code') {
      ui.panel.innerHTML = head() + '<div class="gi-code">' + esc(room.code) + '</div>' +
        '<div class="gi-acts"><button class="gi-b b" type="button" data-a="copy"><i class="fas fa-copy"></i> Salin Kode</button><button class="gi-b" type="button" data-a="share"><i class="fas fa-share-nodes"></i> Bagikan</button></div>' +
        '<small>Teman cukup buka menu Game → ' + esc(GAMES[room.game] || 'game ini') + ' → <b>Gabung dengan Kode</b>, lalu masukkan kode di atas. Tidak perlu berteman atau login.</small>';
      bindTabs();
      var cb = ui.panel.querySelector('[data-a=copy]'), sh = ui.panel.querySelector('[data-a=share]');
      cb.onclick = async function () { var ok = await copyText(room.code); cb.innerHTML = ok ? '<i class="fas fa-check"></i> Tersalin' : 'Salin manual'; setTimeout(function () { cb.innerHTML = '<i class="fas fa-copy"></i> Salin Kode'; }, 1500); };
      sh.onclick = async function () {
        if (navigator.share) { try { await navigator.share({ title: 'Main ' + (GAMES[room.game] || 'game'), text: shareText() }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
        var ok = await copyText(shareText()); sh.innerHTML = ok ? '<i class="fas fa-check"></i> Pesan disalin' : 'Gagal'; setTimeout(function () { sh.innerHTML = '<i class="fas fa-share-nodes"></i> Bagikan'; }, 1500);
      };
      return;
    }
    /* tab teman */
    if (!sb || !me) { ui.panel.innerHTML = head() + '<small>Masuk ke akun komunitas dulu untuk mengundang teman langsung. Sementara itu, kamu tetap bisa mengajak teman lewat tab <b>Pakai Kode</b>.</small>'; bindTabs(); return; }
    if (!cache) { ui.panel.innerHTML = head() + (window.RxSkel ? RxSkel.html('rows', 3, { h: 44 }) : '<div>Memuat teman…</div>'); bindTabs(); }
    var list;
    try { list = await friends(); } catch (e) { ui.panel.innerHTML = head() + '<small>Gagal memuat daftar teman: ' + esc(e.message || e) + '. Kamu masih bisa pakai tab <b>Pakai Kode</b>.</small>'; bindTabs(); return; }
    if (tab !== 'friends') return;
    var q = (query || '').toLowerCase();
    var shown = list.filter(function (f) { return !q || f.name.toLowerCase().indexOf(q) >= 0; }).sort(function (a, b) { return (online[b.id] ? 1 : 0) - (online[a.id] ? 1 : 0) || a.name.localeCompare(b.name); });
    var prev = ui.panel.querySelector('.gi-q'), hadFocus = keepQuery && prev && document.activeElement === prev;
    ui.panel.innerHTML = head() + (list.length > 6 ? '<input class="gi-q" type="search" placeholder="Cari teman…" value="' + esc(query) + '">' : '') +
      (shown.length ? shown.map(function (f) { var cool = sent[f.id] && Date.now() - sent[f.id] < COOLDOWN; return '<div class="gi-row"><i class="gi-dot' + (online[f.id] ? ' on' : '') + '"></i><span class="n">' + esc(f.name) + '</span><button class="gi-b' + (cool ? ' x' : '') + '" data-id="' + esc(f.id) + '"' + (cool ? ' disabled' : '') + '>' + (cool ? 'Terkirim ✓' : 'Undang') + '</button></div>'; }).join('')
        : '<div class="gi-row">' + (list.length ? 'Tidak ada teman yang cocok.' : 'Belum ada teman. Tambah teman di menu Komunitas &gt; Teman, atau pakai tab <b>Pakai Kode</b>.') + '</div>') +
      '<small>Hanya teman yang sudah berteman. Hijau = sedang online.</small>';
    bindTabs();
    var qi = ui.panel.querySelector('.gi-q');
    if (qi) { qi.oninput = function () { query = qi.value; renderPanel(true); }; if (hadFocus) { qi.focus(); try { qi.setSelectionRange(qi.value.length, qi.value.length); } catch (e) { } } }
    ui.panel.querySelectorAll('.gi-b[data-id]').forEach(function (b) { b.onclick = function () { send(b); }; });
  }
  async function send(b, r0) {
    var rm = r0 || room; if (!rm) return; var id = b.dataset.id; b.disabled = true; b.textContent = 'Mengirim…';
    var r = await sb.from('game_invites').insert({ sender_id: me, receiver_id: id, game: rm.game, game_name: GAMES[rm.game] || '', code: rm.code, sender_name: myName });
    if (r.error) { b.disabled = false; b.textContent = 'Undang'; var m = String(r.error.message || ''); say(/game_invites|relation|does not exist/i.test(m) ? 'Fitur undangan teman belum aktif. Jalankan SQL-GAME-INVITE.sql di Supabase. (Sementara, pakai tab Pakai Kode.)' : /row-level|policy/i.test(m) ? 'Hanya bisa mengundang teman yang sudah berteman.' : 'Gagal mengirim undangan: ' + m); return; }
    sent[id] = Date.now(); b.textContent = 'Terkirim ✓'; b.classList.add('x');
    setTimeout(function () { if (ui.panel.classList.contains('open') && tab === 'friends') renderPanel(true); if (ui.modal.classList.contains('open')) renderModal(true); }, COOLDOWN + 100);
  }

  /* ---------- popup "Undang Teman" (dipanggil dari tombol di lobi room) ---------- */
  var mroom = null;
  function closeModal() { ui.modal.classList.remove('open'); mroom = null; }
  async function renderModal(keep) {
    if (!mroom) return;
    var g = GAMES[mroom.game] || 'game ini';
    var top = '<div class="gh"><h3>Undang Teman</h3><button class="gx" type="button" data-x aria-label="Tutup"><i class="fas fa-xmark"></i></button></div>' +
      '<div>Main <b>' + esc(g) + '</b> &middot; kode <span class="gc">' + esc(mroom.code) + '</span></div>' + gcBtn();
    var draw = function (inner) { ui.modal.innerHTML = '<div class="gm">' + top + inner + '</div>'; ui.modal.querySelector('[data-x]').onclick = closeModal; };
    if (!sb || !me) { draw('<div class="ge">Masuk ke akun komunitas dulu untuk mengundang teman langsung.<br>Sementara itu, bagikan <b>kode room</b> ke temanmu.</div>'); return; }
    if (!cache) draw(window.RxSkel ? RxSkel.html('rows', 3, { h: 44 }) : '<div class="ge">Memuat teman…</div>');
    var list;
    try { list = await friends(); } catch (e) { if (!mroom) return; draw('<div class="ge">Gagal memuat daftar teman: ' + esc(e.message || e) + '.<br>Kamu masih bisa memakai kode room.</div>'); return; }
    if (!mroom) return;
    var q = (query || '').toLowerCase();
    var shown = list.filter(function (f) { return !q || f.name.toLowerCase().indexOf(q) >= 0; }).sort(function (a, b) { return (online[b.id] ? 1 : 0) - (online[a.id] ? 1 : 0) || a.name.localeCompare(b.name); });
    var prev = ui.modal.querySelector('.gq'), hadFocus = keep && prev && document.activeElement === prev;
    draw((list.length > 6 ? '<input class="gq" type="search" placeholder="Cari teman…" value="' + esc(query) + '">' : '') +
      '<div class="gl">' + (shown.length ? shown.map(function (f) {
        var cool = sent[f.id] && Date.now() - sent[f.id] < COOLDOWN, on = !!online[f.id];
        return '<div class="gr"><div class="ga">' + esc((f.name || '?').charAt(0).toUpperCase()) + '<i class="' + (on ? 'on' : '') + '"></i></div><div class="gn"><b>' + esc(f.name) + '</b><small>' + (on ? 'Online' : 'Offline') + '</small></div><button class="gb" type="button" data-id="' + esc(f.id) + '"' + (cool ? ' disabled' : '') + '>' + (cool ? 'Terkirim ✓' : 'Undang') + '</button></div>';
      }).join('') : '<div class="ge">' + (list.length ? 'Tidak ada teman yang cocok.' : 'Belum ada teman. Tambah teman di menu Komunitas &gt; Teman, atau bagikan kode room.') + '</div>') + '</div>' +
      '<div class="gs">Hanya teman yang sudah berteman bisa diundang.</div>');
    var qi = ui.modal.querySelector('.gq');
    if (qi) { qi.oninput = function () { query = qi.value; renderModal(true); }; if (hadFocus) { qi.focus(); try { qi.setSelectionRange(qi.value.length, qi.value.length); } catch (e) { } } }
    ui.modal.querySelectorAll('.gb[data-id]').forEach(function (b) { b.onclick = function () { send(b, mroom); }; });
  }
  function openModal(r) {
    if (!r || !r.code || !GAMES[r.game]) return;
    mk(); place(); mroom = { code: String(r.code).toUpperCase(), game: r.game }; query = ''; cache = null;
    ui.modal.classList.add('open'); ui.panel.classList.remove('open');
    init().then(function () { renderModal(); }); renderModal();
  }
  window.RYNTAX_INVITE = { open: openModal, close: closeModal };

  /* ---------- undangan masuk ---------- */
  function showInvite(inv) {
    if (!inv || seen[inv.id] || !GAMES[inv.game]) return; seen[inv.id] = 1;
    if (Date.now() - new Date(inv.created_at).getTime() > TTL) { drop(inv.id); return; }
    mk(); place(); var el = document.createElement('div'); el.className = 'gi-card';
    el.innerHTML = '<p><b>' + esc(inv.sender_name || 'Temanmu') + '</b> mengundangmu main <b>' + esc(GAMES[inv.game]) + '</b>.</p><div class="r"><button class="gi-b x" data-a="no">Tolak</button><button class="gi-b" data-a="yes">Gabung</button></div>';
    ui.toast.appendChild(el);
    var done = function () { try { el.remove(); } catch (e) { } drop(inv.id); };
    el.querySelector('[data-a=no]').onclick = done;
    el.querySelector('[data-a=yes]').onclick = function () {
      if (room && inGame() && !confirm('Kamu sedang berada di sebuah room. Keluar dan gabung ke ' + (GAMES[inv.game]) + ' milik ' + (inv.sender_name || 'temanmu') + '?')) return;
      done(); join(inv.game, inv.code);
    };
    setTimeout(function () { try { el.remove(); } catch (e) { } }, 60000);
    try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) { }
  }
  function drop(id) { try { sb.from('game_invites').delete().eq('id', id).then(function () { }, function () { }); } catch (e) { } }

  /* buka game lalu isi kode room otomatis.
     Catatan: game mabar kini berjalan di lapisan layar penuh (.rx-land / .uno-portal / .bl3d) di luar #tool-dynamic-content,
     jadi form "Gabung" harus dicari di lapisan itu, bukan hanya di #tool-dynamic-content. */
  var ROOTS = ['.rx-land', '.uno-portal', '.bl3d', '#tool-dynamic-content'];
  function findIn(sel) {
    for (var i = 0; i < ROOTS.length; i++) {
      var r = document.querySelector(ROOTS[i]); if (!r) continue;
      var q = r.querySelector(sel); if (q && !q.closest('#gi-m,#gi-panel,#gi-toast')) return q;
    }
    return null;
  }
  function fill(inp, code) {
    try { var set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(inp, code); } catch (e) { inp.value = code; }
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function join(game, code) {
    var key = OPEN[game] || game;
    code = String(code || '').toUpperCase();
    if (game === 'worm') window.RYNTAX_WORM = null;
    try { if (typeof window.RTX_openGame === 'function') window.RTX_openGame(key); else { say('Game belum siap. Buka menu Game lalu Gabung dengan Kode, masukkan kode: ' + code); return; } } catch (e) { say('Gagal membuka game. Masukkan kode ' + code + ' lewat menu Gabung dengan Kode.'); return; }
    var t0 = Date.now(), clicked = 0, done = false;
    var tm = setInterval(function () {
      if (done) return;
      if (game === 'worm') {   /* WORM ZONE: tunggu menu game siap lalu masuk Private Room lewat API game */
        if (window.RYNTAX_WORM && window.RYNTAX_WORM.join) { done = true; clearInterval(tm); setTimeout(function () { try { window.RYNTAX_WORM.join(code); } catch (e) { say('Belum bisa masuk otomatis. Buka Private Room lalu masukkan kode: ' + code); } }, 200); return; }
        if (Date.now() - t0 > 15000) { clearInterval(tm); say('Belum bisa masuk otomatis. Buka WORM ZONE > Private Room lalu masukkan kode: ' + code); }
        return;
      }
      if (Date.now() - t0 > 15000) { clearInterval(tm); say('Belum bisa masuk otomatis. Buka Gabung dengan Kode lalu masukkan kode: ' + code); return; }
      /* UNO & Biliar: input kode + tombol Gabung ada di menu awal */
      var ci = findIn('[data-r="code"]'), cj = findIn('[data-r="join"]');
      if (ci && cj) { done = true; clearInterval(tm); fill(ci, code); setTimeout(function () { cj.click(); }, 120); return; }
      /* Catur / Ludo / Ular Tangga / Monopoli: layar "Gabung dengan Kode" */
      var inp = findIn('[data-in]'), go = findIn('[data-a="go"]');
      if (inp && go) { done = true; clearInterval(tm); fill(inp, code); setTimeout(function () { go.click(); }, 120); return; }
      /* menu awal game: tekan "Gabung dengan Kode" (diulang pelan bila layarnya belum berganti) */
      var jb = findIn('[data-a="join"]');
      if (jb && Date.now() - clicked > 1800) { clicked = Date.now(); jb.click(); }
    }, 300);
  }

  /* Tombol "Undang Teman" hanya boleh ada di lobi. Saat game sedang dimainkan (lobi tertutup) tombol & panelnya disembunyikan. */
  function lobbyOpen(root, code) {
    var els = (root.querySelectorAll ? root.querySelectorAll('[data-r="lcode"],[data-code]') : []);
    for (var i = 0; i < els.length; i++) {
      var e = els[i], hid = false, txt = (e.textContent || '').replace(/\s+/g, '').toUpperCase();
      for (var n = e; n && n !== document.body; n = n.parentElement) { var cs = getComputedStyle(n); if (n.hidden || cs.display === 'none' || cs.visibility === 'hidden') { hid = true; break; } }
      if (!hid && /[A-Z0-9]{4,}/.test(txt) && (!code || txt.indexOf(code) >= 0)) return true;
    }
    return false;
  }
  function wormRoom() { return window.RYNTAX_WORM_ROOM || ''; }   /* kode Private Room WORM ZONE yang sedang aktif */
  function inGame() { return !!document.querySelector(SEL + ',.rx-land') || !!wormRoom(); }
  function gameRoot() { return document.querySelector('.rx-land') || document.querySelector('.uno-portal') || document.querySelector('.bl3d') || document.getElementById('tool-dynamic-content') || document.body; }
  /* UNO & Biliar: sisipkan tombol "Undang Teman" langsung di lobi (sama seperti Catur/Ludo/Ular Tangga/Monopoli) */
  function inlineBtn(root) {
    if (!room || (room.game !== 'uno' && room.game !== 'billiard')) return;
    var lc = root.querySelector('[data-r="lcode"]'); if (!lc) return;
    var lobby = lc.closest('[data-r="lobby"]') || lc.parentElement;
    if (lobby.querySelector('[data-a="invite"]')) return;
    if (room.game === 'uno') { var hc = lobby.querySelector('[data-r="hostctl"]'); if (hc && hc.hidden) return; }
    var b = document.createElement('button'); b.type = 'button'; b.className = 'gi-inl'; b.setAttribute('data-a', 'invite');
    b.innerHTML = '<i class="fas fa-user-plus"></i> Undang Teman';
    b.onclick = function () { if (room) openModal(room); };
    var anchor = (room.game === 'uno' ? lobby.querySelector('[data-r="lcopyrow"]') : lc.nextElementSibling) || lc;
    anchor.insertAdjacentElement('afterend', b);
  }
  function sync() {
    mk(); place();
    var root = gameRoot();
    var worm = !!(room && room.game === 'worm');
    var shown = worm ? wormRoom() === room.code : !!(room && room.code && lobbyOpen(root, room.code)); /* tombol hanya ada selama kode room masih tampil di lobi */
    if (shown) inlineBtn(root);
    var inline = worm || !!(root.querySelector && root.querySelector('[data-a="invite"]'));
    var on = !!(room && room.code && inGame() && shown && !inline);       /* tidak lagi butuh login: tab "Pakai Kode" selalu bisa dipakai */
    ui.btn.classList.toggle('on', on);
    if (mroom && (!room || !shown) && ui.modal) closeModal();   /* lobi sudah ditutup / game dimulai */
    if (!on) { ui.panel.classList.remove('open'); if (room && (!inGame() || !shown)) { room = null; query = ''; } }
  }
  function onRoom(e) { var d = e && e.detail; if (!d || !d.code || !GAMES[d.game]) return; var code = String(d.code).toUpperCase(); if (!room || room.code !== code) { tab = 'friends'; query = ''; } room = { code: code, game: d.game }; init().then(sync); }
  ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (ev) { document.addEventListener(ev, function () { place(); setTimeout(place, 120); }); });
  window.addEventListener('ryntax:invite-room', onRoom);
  window.addEventListener('ryntax:game-room', onRoom);
  window.addEventListener('rt:supabase-auth', function () { setTimeout(function () { init().then(sync); }, 300); });
  function boot() { mk(); init(); setInterval(function () { if (!me) init(); sync(); }, 1500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
