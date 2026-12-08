/* RYNTAX - Undang teman ke room game (hanya teman yang sudah berteman, hanya game yang punya mabar/kode room).
   Pengirim: tombol "Undang" muncul saat ada room aktif. Penerima: kartu undangan muncul di atas layar.
   Butuh tabel game_invites (lihat SQL-GAME-INVITE.sql). */
(function () {
  'use strict';
  var GAMES = { chess: 'Catur Online', ludo: 'Ludo', snake: 'Ular Tangga', mono: 'Monopoli GO', uno: 'UNO', billiard: 'Biliar 3D' };
  var OPEN = { billiard: 'biliar-3d' };           /* kunci Arcade.open untuk game dari games-baru.js */
  var SEL = '.arc,.bl3d,.uno-portal,.uno,[data-r="menu"]';
  var room = null, sb = null, me = null, myName = '', rcvCh = null, onCh = null, online = {}, seen = {}, ui = {};
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  var css = document.createElement('style');
  css.textContent = '#gi-btn{position:fixed;left:12px;bottom:calc(96px + env(safe-area-inset-bottom,0px));z-index:2147482990;display:none;align-items:center;gap:6px;padding:9px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.35);background:linear-gradient(135deg,#7c3aed,#2563eb);color:#fff;font:800 .8rem system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.4);cursor:pointer}' +
    '#gi-btn.on{display:inline-flex}' +
    '#gi-panel{position:fixed;left:12px;bottom:calc(144px + env(safe-area-inset-bottom,0px));z-index:2147482991;width:min(320px,calc(100vw - 24px));max-height:55vh;overflow:auto;display:none;background:rgba(15,15,35,.97);color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:16px;padding:12px;font:600 .85rem system-ui,sans-serif;box-shadow:0 12px 34px rgba(0,0,0,.55)}' +
    '#gi-panel.open{display:block}#gi-panel h4{margin:0 0 4px;font-size:.95rem}#gi-panel small{opacity:.7;display:block;margin-bottom:8px}' +
    '.gi-row{display:flex;align-items:center;gap:8px;padding:7px 0;border-top:1px solid rgba(255,255,255,.1)}.gi-row span.n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.gi-dot{width:8px;height:8px;border-radius:50%;background:#64748b;flex:none}.gi-dot.on{background:#22c55e}' +
    '.gi-b{border:0;border-radius:999px;padding:6px 12px;font:800 .75rem system-ui,sans-serif;background:#22c55e;color:#04210f;cursor:pointer}.gi-b:disabled{opacity:.55}.gi-b.x{background:#475569;color:#fff}' +
    '#gi-toast{position:fixed;left:50%;top:calc(12px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:2147483600;width:min(360px,calc(100vw - 20px));display:flex;flex-direction:column;gap:8px}' +
    '.gi-card{background:rgba(15,15,35,.98);color:#fff;border:1px solid rgba(124,58,237,.8);border-radius:16px;padding:12px;font:600 .85rem system-ui,sans-serif;box-shadow:0 12px 34px rgba(0,0,0,.6);animation:giIn .3s ease-out}@keyframes giIn{from{opacity:0;transform:translateY(-14px)}}' +
    '.gi-card p{margin:0 0 8px}.gi-card .r{display:flex;gap:8px;justify-content:flex-end}';
  document.head.appendChild(css);

  function mk() {
    if (ui.btn) return;
    ui.btn = document.createElement('button'); ui.btn.id = 'gi-btn'; ui.btn.type = 'button'; ui.btn.innerHTML = '<i class="fas fa-user-plus"></i> Undang Teman';
    ui.panel = document.createElement('div'); ui.panel.id = 'gi-panel';
    ui.toast = document.createElement('div'); ui.toast.id = 'gi-toast';
    document.body.appendChild(ui.btn); document.body.appendChild(ui.panel); document.body.appendChild(ui.toast);
    ui.btn.onclick = function () { ui.panel.classList.toggle('open'); if (ui.panel.classList.contains('open')) renderPanel(); };
  }

  async function init() {
    sb = window.RYNTAX_SUPABASE; if (!sb) return false;
    try { var r = await sb.auth.getSession(); var u = r && r.data && r.data.session && r.data.session.user; if (!u) { teardown(); return true; }
      if (me === u.id) return true; teardown(); me = u.id;
      try { var pr = await sb.from('profiles').select('username,display_name').eq('id', me).maybeSingle(); myName = (pr.data && (pr.data.display_name || pr.data.username)) || 'Temanmu'; } catch (e) { myName = 'Temanmu'; }
      /* presence: tampilkan teman yang sedang online */
      onCh = sb.channel('ryntax-game-online', { config: { presence: { key: me } } });
      onCh.on('presence', { event: 'sync' }, function () { online = {}; Object.keys(onCh.presenceState()).forEach(function (k) { online[k] = 1; }); if (ui.panel && ui.panel.classList.contains('open')) renderPanel(); })
        .subscribe(function (st) { if (st === 'SUBSCRIBED') { try { onCh.track({ at: Date.now() }); } catch (e) { } } });
      /* undangan masuk */
      rcvCh = sb.channel('ryntax-game-invites-' + me).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'game_invites', filter: 'receiver_id=eq.' + me }, function (p) { showInvite(p.new); }).subscribe();
      try { var old = await sb.from('game_invites').select('*').eq('receiver_id', me).gte('created_at', new Date(Date.now() - 10 * 60000).toISOString()).order('created_at', { ascending: false }).limit(3); (old.data || []).forEach(showInvite); } catch (e) { }
    } catch (e) { }
    return true;
  }
  function teardown() { try { if (rcvCh && sb) sb.removeChannel(rcvCh); if (onCh && sb) sb.removeChannel(onCh); } catch (e) { } rcvCh = onCh = null; me = null; online = {}; }

  async function friends() {
    var q = await sb.from('community_friend_requests')
      .select('sender_id,receiver_id,sender:profiles!community_friend_requests_sender_id_fkey(username,display_name),receiver:profiles!community_friend_requests_receiver_id_fkey(username,display_name)')
      .eq('status', 'accepted').or('sender_id.eq.' + me + ',receiver_id.eq.' + me);
    if (q.error) throw q.error;
    return (q.data || []).map(function (f) { var mine = f.sender_id === me, p = mine ? f.receiver : f.sender; return { id: mine ? f.receiver_id : f.sender_id, name: (p && (p.display_name || p.username)) || 'Pengguna' }; });
  }
  async function renderPanel() {
    var gName = room ? GAMES[room.game] || 'game ini' : '';
    if (!sb || !me) { ui.panel.innerHTML = '<h4>Undang Teman</h4><small>Masuk ke akun komunitas dulu untuk mengundang teman.</small>'; return; }
    ui.panel.innerHTML = '<h4>Undang ke ' + esc(gName) + '</h4><small>Hanya teman yang sudah berteman. Kode room: <b>' + esc(room && room.code) + '</b></small><div>Memuat teman…</div>';
    var list;
    try { list = await friends(); } catch (e) { ui.panel.innerHTML = '<h4>Undang Teman</h4><small>Gagal memuat daftar teman: ' + esc(e.message || e) + '</small>'; return; }
    list.sort(function (a, b) { return (online[b.id] ? 1 : 0) - (online[a.id] ? 1 : 0); });
    ui.panel.innerHTML = '<h4>Undang ke ' + esc(gName) + '</h4><small>Hanya teman yang sudah berteman. Kode room: <b>' + esc(room && room.code) + '</b></small>' +
      (list.length ? list.map(function (f) { return '<div class="gi-row"><i class="gi-dot' + (online[f.id] ? ' on' : '') + '"></i><span class="n">' + esc(f.name) + '</span><button class="gi-b" data-id="' + esc(f.id) + '">Undang</button></div>'; }).join('') : '<div class="gi-row">Belum ada teman. Tambah teman di menu Komunitas &gt; Teman.</div>');
    ui.panel.querySelectorAll('.gi-b').forEach(function (b) { b.onclick = function () { send(b); }; });
  }
  async function send(b) {
    if (!room) return; b.disabled = true; b.textContent = 'Mengirim…';
    var r = await sb.from('game_invites').insert({ sender_id: me, receiver_id: b.dataset.id, game: room.game, game_name: GAMES[room.game] || '', code: room.code, sender_name: myName });
    if (r.error) { b.disabled = false; b.textContent = 'Undang'; var m = String(r.error.message || ''); alert(/game_invites|relation|does not exist/i.test(m) ? 'Fitur undangan belum aktif. Jalankan SQL-GAME-INVITE.sql di Supabase.' : /row-level|policy/i.test(m) ? 'Hanya bisa mengundang teman yang sudah berteman.' : 'Gagal mengirim undangan: ' + m); return; }
    b.textContent = 'Terkirim ✓';
  }

  function showInvite(inv) {
    if (!inv || seen[inv.id] || !GAMES[inv.game]) return; seen[inv.id] = 1;
    if (Date.now() - new Date(inv.created_at).getTime() > 10 * 60000) { drop(inv.id); return; }
    mk(); var el = document.createElement('div'); el.className = 'gi-card';
    el.innerHTML = '<p><b>' + esc(inv.sender_name || 'Temanmu') + '</b> mengundangmu main <b>' + esc(GAMES[inv.game]) + '</b>.</p><div class="r"><button class="gi-b x" data-a="no">Tolak</button><button class="gi-b" data-a="yes">Gabung</button></div>';
    ui.toast.appendChild(el);
    var done = function () { try { el.remove(); } catch (e) { } drop(inv.id); };
    el.querySelector('[data-a=no]').onclick = done;
    el.querySelector('[data-a=yes]').onclick = function () { done(); join(inv.game, inv.code); };
    setTimeout(function () { try { el.remove(); } catch (e) { } }, 60000);
    try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) { }
  }
  function drop(id) { try { sb.from('game_invites').delete().eq('id', id).then(function () { }, function () { }); } catch (e) { } }

  /* buka game lalu isi kode room otomatis */
  function join(game, code) {
    var key = OPEN[game] || game;
    try { if (typeof window.RTX_openGame === 'function') window.RTX_openGame(key); else return; } catch (e) { return; }
    var t0 = Date.now(), step = 0;
    var tm = setInterval(function () {
      if (Date.now() - t0 > 8000) { clearInterval(tm); return; }
      var root = document.getElementById('tool-dynamic-content') || document;
      var ci = root.querySelector('[data-r="code"]'), cj = root.querySelector('[data-r="join"]');
      if (ci && cj) { clearInterval(tm); ci.value = code; ci.dispatchEvent(new Event('input', { bubbles: true })); cj.click(); return; }
      var inp = root.querySelector('[data-in]'), go = root.querySelector('[data-a="go"]');
      if (inp && go) { clearInterval(tm); inp.value = code; inp.dispatchEvent(new Event('input', { bubbles: true })); go.click(); return; }
      var jb = root.querySelector('[data-a="join"]'); if (jb && step++ < 1) jb.click();
    }, 350);
  }

  function inGame() { return !!document.querySelector(SEL); }
  function sync() {
    mk(); var root = document.getElementById('tool-dynamic-content') || document.body;
    var shown = !!(room && room.code && root.textContent.replace(/\s+/g, '').indexOf(room.code) >= 0); /* tombol hanya ada selama kode room masih tampil di lobi */
    var on = !!(room && room.code && inGame() && me && shown);
    ui.btn.classList.toggle('on', on);
    if (!on) { ui.panel.classList.remove('open'); if (room && (!inGame() || !shown)) room = null; }
  }
  function onRoom(e) { var d = e && e.detail; if (!d || !d.code || !GAMES[d.game]) return; room = { code: String(d.code).toUpperCase(), game: d.game }; init().then(sync); }
  window.addEventListener('ryntax:invite-room', onRoom);
  window.addEventListener('ryntax:game-room', onRoom);
  window.addEventListener('rt:supabase-auth', function () { setTimeout(function () { init().then(sync); }, 300); });
  function boot() { mk(); init(); setInterval(function () { if (!me) init(); sync(); }, 1500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
