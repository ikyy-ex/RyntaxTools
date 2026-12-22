/* Statistik penggunaan mingguan: mencatat pemakaian ke Supabase (SQL-STATISTIK.sql) dan menampilkannya. */
(function () {
  'use strict';
  var DAY = 864e5, WIB = 7 * 36e5, NAMA = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
  var PANJANG = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  var ov = null, offset = 0, seq = 0, timer = null, semua = false;
  function get(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function sb() { return window.RYNTAX_SUPABASE || null; }
  async function user() { var c = sb(); if (!c) return null; var r = await c.auth.getSession(); var s = r.data && r.data.session; return s ? s.user.id : null; }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  function monday(off) { var n = new Date(Date.now() + WIB); return iso(n.getTime() - ((n.getUTCDay() + 6) % 7) * DAY + off * 7 * DAY); }
  function esc(s) { var d = document.createElement('i'); d.textContent = s == null ? '' : s; return d.innerHTML.replace(/"/g, '&quot;'); }
  function dur(sec) { var m = Math.floor(sec / 60), j = Math.floor(m / 60); return j ? j + ' j ' + (m % 60) + ' mnt' : m + ' mnt'; }
  function tgl(s, o) { return new Date(s + 'T00:00:00Z').toLocaleDateString('id-ID', Object.assign({ timeZone: 'UTC' }, o || { day: 'numeric', month: 'short' })); }

  /* ---------- Pencatatan ---------- */
  var uid = null;
  /* Durasi berasal dari penghitung 'rx-online'; hanya selisih baru yang diberikan ke akun aktif. */
  function collect() {
    var on = get('rx-online', {}).d || {}, st = get('rx-use', null) || { seen: {}, u: {} };
    if (!uid && !st.claimed) return st;
    var mine = uid ? (st.u[uid] = st.u[uid] || {}) : null;
    Object.keys(on).forEach(function (k) {
      var add = on[k] - (st.seen[k] || 0);
      if (add > 0 && mine) mine[k] = (mine[k] || 0) + add;
      st.seen[k] = on[k];
    });
    if (mine) { st.claimed = 1; Object.keys(mine).sort().slice(0, -30).forEach(function (k) { delete mine[k]; }); }
    put('rx-use', st); return st;
  }
  function record(kind, ref, label) {
    if (!uid || ref === 'ryntax-music') return;
    var q = get('rx-use-q:' + uid, []);
    q.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 9), at: new Date().toISOString(), kind: kind, ref: String(ref), label: String(label || ref) });
    put('rx-use-q:' + uid, q.slice(-300)); setTimeout(sync, 1500);
  }
  var busy = null;
  function sync() {
    if (busy) return busy;
    busy = (async function () {
      uid = await user(); var st = collect(); if (!uid || !navigator.onLine) return;
      var dev = get('rx-device-id', null); if (!dev) { dev = Math.random().toString(36).slice(2, 12); put('rx-device-id', dev); }
      var key = 'rx-use-q:' + uid, q = get(key, []);
      var r = await sb().rpc('rx_usage_sync', { p_device: dev, p_days: st.u[uid] || {}, p_events: q });
      if (r.error) throw r.error;
      var sent = {}; q.forEach(function (e) { sent[e.id] = 1; });
      put(key, get(key, []).filter(function (e) { return !sent[e.id]; }));
    })().finally(function () { busy = null; });
    return busy;
  }
  function quiet() { sync().catch(function (e) { console.warn('[Statistik]', e && e.message); }); }
  function title(id) { var t = (window.tools || []).find(function (x) { return x.id === id; }); return t ? t.name : String(id).replace(/-/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }
  function hook() {
    var x = window.RT && RT.xp; if (!x) return false;
    if (x._rxstat) return true; x._rxstat = 1;
    [['markUsedTool', 'tool'], ['markPlayed', 'game']].forEach(function (p) {
      var old = x[p[0]]; x[p[0]] = function (id) { try { record(p[1], id, title(id)); } catch (e) { } return old.apply(this, arguments); };
    });
    var f = window.fetch;
    window.fetch = function (a) {
      var res = f.apply(this, arguments), u = typeof a === 'string' ? a : (a && a.url) || '';
      if (/\/api\/snifox(?:[\/?#]|$)/.test(u)) res.then(function (r) { if (r.ok) record('ai', 'snifox', 'Fitur AI'); }, function () { });
      return res;
    };
    return true;
  }

  /* ---------- Tampilan ---------- */
  function delta(now, prev) {
    if (!prev) return now ? 'Belum ada data pembanding' : 'Belum ada aktivitas';
    var p = Math.round((now - prev) / prev * 100);
    return p ? (p > 0 ? '▲ ' : '▼ ') + Math.abs(p) + '%' : 'Sama';
  }
  function view(d) {
    var prev = d.days.slice(0, 7), cur = d.days.slice(7), today = iso(Date.now() + WIB);
    var sum = function (a, k) { return a.reduce(function (t, x) { return t + Number(x[k]); }, 0); };
    /* minggu berjalan dibandingkan dengan hari yang sama saja, agar adil */
    var len = offset === 0 ? cur.filter(function (x) { return x.day <= today; }).length : 7;
    var sec = sum(cur, 'sec'), n = sum(cur, 'n'), psec = sum(prev.slice(0, len), 'sec'), pn = sum(prev.slice(0, len), 'n');
    var aktif = cur.filter(function (x) { return x.sec > 0 || x.n > 0; }).length;
    var best = 0; cur.forEach(function (x, i) { if (x.sec > cur[best].sec || (x.sec === cur[best].sec && x.n > cur[best].n)) best = i; });
    var max = Math.max(60, Math.max.apply(null, cur.map(function (x) { return x.sec; })));
    var h = '<section class="st-hero"><div><small>Durasi</small><b>' + dur(sec) + '</b><em>' + delta(sec, psec) + '</em></div>' +
      '<div><small>Total aktivitas</small><b>' + n + '</b><em>' + delta(n, pn) + '</em></div></section>' +
      '<p class="st-note">Dibandingkan ' + (len < 7 ? NAMA[0] + '–' + NAMA[len - 1] + ' minggu sebelumnya' : 'minggu sebelumnya') + ' (' + dur(psec) + ', ' + pn + ' aktivitas)</p>' +
      '<section><h4>Aktivitas harian</h4><ol class="st-bars">' + cur.map(function (x, i) {
        var m = Math.floor(x.sec / 60);
        return '<li class="' + (x.day === today ? 'now' : '') + '" aria-label="' + PANJANG[i] + ', ' + dur(x.sec) + ', ' + x.n + ' aktivitas"><small>' + (m ? (m >= 60 ? (Math.round(m / 6) / 10).toLocaleString('id-ID') + 'j' : m + 'm') : '') + '</small><span><i style="height:' + (x.sec / max * 100) + '%;animation-delay:' + i * 35 + 'ms"></i></span>' + NAMA[i] + '</li>';
      }).join('') + '</ol></section>' +
      '<section class="st-grid"><div><small>Hari aktif</small><b>' + aktif + ' / 7</b></div><div><small>Rata-rata per hari aktif</small><b>' + dur(aktif ? sec / aktif : 0) + '</b></div>' +
      '<div class="st-wide"><small>Hari paling aktif</small><b>' + (aktif ? PANJANG[best] + ', ' + tgl(cur[best].day) : 'Belum ada') + '</b>' + (aktif ? '<em>' + dur(cur[best].sec) + ' · ' + cur[best].n + ' aktivitas</em>' : '') + '</div></section>';
    var top = semua ? d.top : d.top.slice(0, 5);
    h += '<section><h4>Paling sering digunakan</h4>' + (top.length ? top.map(function (t) {
      var p = Math.round(t.n / n * 100);
      return '<div class="st-row"><span>' + esc(t.label) + '</span><small>' + t.n + '× · ' + p + '%</small><u><i style="width:' + p + '%"></i></u></div>';
    }).join('') : '<p class="st-note">Belum ada Tools, game, atau AI yang dipakai.</p>') +
      (d.top.length > 5 ? '<button type="button" data-st="all">' + (semua ? 'Ringkas' : 'Lihat semua (' + d.top.length + ')') + '</button>' : '') + '</section>';
    h += '<section><h4>Riwayat aktivitas</h4>' + cur.slice().reverse().filter(function (x) { return x.sec > 0 || x.n > 0; }).map(function (x) {
      var items = d.log.filter(function (l) { return l.day === x.day; });
      return '<details data-day="' + x.day + '"><summary><span>' + tgl(x.day, { weekday: 'long', day: 'numeric', month: 'short' }) + '</span><small>' + dur(x.sec) + ' · ' + x.n + ' aktivitas</small></summary>' +
        (items.length ? items.map(function (l) { return '<p><span>' + esc(l.label) + '</span><time>' + (l.old ? '' : new Date(l.at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })) + '</time></p>'; }).join('') : '<p><span>' + (x.n ? 'Rincian lama tidak ditampilkan' : 'Hanya waktu pemakaian') + '</span></p>') + '</details>';
    }).join('') + (aktif ? '' : '<p class="st-note">Tidak ada aktivitas pada minggu ini.</p>') + '</section>';
    return h;
  }
  function msg(t, btn) { return '<div class="st-msg"><p>' + t + '</p>' + (btn || '') + '</div>'; }
  async function load() {
    if (!ov) return;
    var me = ++seq, start = monday(offset), body = ov.querySelector('.st-body');
    ov.querySelector('.st-nav b').textContent = tgl(start) + ' – ' + tgl(iso(Date.parse(start) + 6 * DAY), { day: 'numeric', month: 'short', year: 'numeric' });
    ov.querySelector('[data-st="next"]').disabled = offset >= 0;
    try {
      var id = await user();
      if (!id) { body.innerHTML = msg('Masuk untuk melihat statistik akunmu.', '<button type="button" data-st="login">Masuk</button>'); return; }
      var lokal = false; try { await sync(); } catch (e) { lokal = true; }
      var r = await sb().rpc('rx_usage_week', { p_start: start }); if (r.error) throw r.error;
      if (!ov || me !== seq) return;
      var open = [].map.call(body.querySelectorAll('details[open]'), function (e) { return e.dataset.day; });
      ov.querySelector('[data-st="prev"]').disabled = !r.data.first || r.data.first >= start;
      var html = (lokal ? '<p class="st-note">Pemakaian terbaru belum tersinkron.</p>' : '') + view(r.data);
      if (body._html !== html) {
        var diam = body.dataset.week === start;
        body.innerHTML = body._html = html; body.dataset.week = start; body.classList.toggle('diam', diam);
        open.forEach(function (k) { var e = body.querySelector('details[data-day="' + k + '"]'); if (e) e.open = true; });
      }
    } catch (e) {
      if (!ov || me !== seq) return;
      var setup = /PGRST202|42883|42P01|does not exist|schema cache/i.test((e && (e.code + ' ' + e.message)) || '');
      body._html = ''; body.innerHTML = msg(setup ? 'Statistik belum aktif di server. Jalankan SQL-STATISTIK.sql di Supabase.' : 'Statistik belum bisa dimuat. Periksa koneksi internet.', '<button type="button" data-st="retry">Coba lagi</button>');
    }
  }
  function close() { if (!ov) return; ov.remove(); ov = null; clearInterval(timer); document.documentElement.classList.remove('st-open'); }
  function open() {
    close(); offset = 0; semua = false;
    ov = document.createElement('div'); ov.id = 'rx-stats'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Statistik penggunaan mingguan');
    ov.innerHTML = '<header><button type="button" data-st="close" aria-label="Kembali">‹</button><h3>Statistik mingguan</h3></header>' +
      '<div class="st-nav"><button type="button" data-st="prev" aria-label="Minggu sebelumnya">‹</button><b></b><button type="button" data-st="next" aria-label="Minggu berikutnya">›</button></div><div class="st-body">' + msg('Memuat statistik…') + '</div>';
    ov.addEventListener('click', function (e) {
      var b = e.target.closest('[data-st]'); if (!b) return; var a = b.dataset.st;
      if (a === 'close') return close();
      if (a === 'prev') { offset--; semua = false; } else if (a === 'next') { offset++; semua = false; }
      else if (a === 'all') semua = !semua;
      else if (a === 'login') { close(); try { RT.authModal('login'); } catch (x) { } return; }
      load();
    });
    document.body.appendChild(ov); document.documentElement.classList.add('st-open'); load();
    timer = setInterval(function () { if (!document.hidden) load(); }, 30000);
  }
  window.RxStats = { open: open, close: close };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  addEventListener('hashchange', close);
  document.addEventListener('visibilitychange', function () { quiet(); if (!document.hidden) load(); });
  addEventListener('online', quiet);
  addEventListener('rt:supabase-auth', function () { quiet(); load(); });
  var tries = 0, iv = setInterval(function () { if (hook() || ++tries > 60) { clearInterval(iv); quiet(); } }, 500);
  setInterval(function () { if (!document.hidden) quiet(); }, 60000);
})();
