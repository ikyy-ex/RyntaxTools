/* =====================================================================
   RIXALYS NOTIF — js/rx-notif.js
   1) Notifikasi sistem untuk APK (Capacitor Local Notifications): pengingat
      tetap berbunyi walau aplikasi ditutup. Di browser biasa, modul ini
      hanya melapor "bukan native" dan tool memakai pengingat dalam halaman.
   2) Mesin suara bersama (nada bawaan + musik sendiri) untuk tool pengingat.
   Dipakai oleh tool "Pengingat Waktu Tidur" dan "Batas Waktu Layar HP".
   ===================================================================== */
(function () {
  'use strict';
  if (window.RxNotif) return;

  var TONES = [['alarm', 'Alarm klasik'], ['bel', 'Bel lembut'], ['melodi', 'Melodi ceria'], ['sirine', 'Sirine']];

  /* ---------- Native (Capacitor) ---------- */
  function cap() { return window.Capacitor; }
  function native() {
    try { var c = cap(); return !!(c && (c.isNativePlatform ? c.isNativePlatform() : c.getPlatform && c.getPlatform() !== 'web')); } catch (e) { return false; }
  }
  function plug() {
    var c = cap(); if (!c) return null;
    try { return (c.Plugins && c.Plugins.LocalNotifications) || (plug._p || (plug._p = c.registerPlugin('LocalNotifications'))); } catch (e) { return null; }
  }

  var permP = null, chDone = {};
  function perm() {
    var p = plug(); if (!native() || !p) return Promise.resolve(false);
    if (permP) return permP;
    permP = p.checkPermissions().then(function (r) {
      if (r && r.display === 'granted') return true;
      return p.requestPermissions().then(function (x) { return !!(x && x.display === 'granted'); });
    }).then(function (ok) { if (!ok) permP = null; return ok; }).catch(function () { permP = null; return false; });
    return permP;
  }

  /* Android 8+: bunyi ditentukan oleh channel. Satu channel per nada (file rx_<nada>.wav di res/raw). */
  function channel(tone) {
    var p = plug(); if (!p || !p.createChannel) return Promise.resolve();
    var id = 'rx_' + tone; if (chDone[id]) return chDone[id];
    var label = 'Pengingat';
    TONES.forEach(function (t) { if (t[0] === tone) label = 'Pengingat · ' + t[1]; });
    var def = { id: id, name: label, description: 'Notifikasi pengingat Rixalys', importance: 5, visibility: 1, vibration: true, lights: true };
    if (tone !== 'layar') def.sound = 'rx_' + tone + '.wav'; /* 'layar' memakai bunyi notifikasi bawaan HP */
    chDone[id] = p.createChannel(def).catch(function () { /* channel sudah ada */ });
    return chDone[id];
  }

  /* Alarm tepat waktu di Android 12+ butuh izin "Alarm & pengingat"; diminta sekali saja. */
  function exact() {
    var p = plug(); if (!p || !p.checkExactNotificationSetting) return Promise.resolve();
    return p.checkExactNotificationSetting().then(function (r) {
      var denied = r && (r.exact_alarm === 'denied' || r.exactAlarm === 'denied');
      var asked = false; try { asked = !!localStorage.getItem('rx-exact-asked'); } catch (e) { }
      if (denied && !asked && p.changeExactNotificationSetting) {
        try { localStorage.setItem('rx-exact-asked', '1'); } catch (e) { }
        return p.changeExactNotificationSetting();
      }
    }).catch(function () { });
  }

  /* Siapkan izin + channel. Hasil: true bila notifikasi boleh dipakai. */
  function prepare(tone) {
    return perm().then(function (ok) {
      if (!ok) return false;
      return Promise.all([channel(tone || 'layar'), exact()]).then(function () { return true; });
    });
  }

  /* list: [{ id, title, body, tone, at: ms }  atau  { id, title, body, tone, daily: [jam, menit] }] */
  function schedule(list) {
    var p = plug(); if (!native() || !p || !list.length) return Promise.resolve(false);
    var items = list.map(function (n) {
      var o = {
        id: n.id, title: n.title, body: n.body, channelId: 'rx_' + (n.tone || 'layar'),
        smallIcon: 'ic_stat_rx', iconColor: '#5e6268', largeBody: n.body, autoCancel: true
      };
      o.schedule = n.daily ? { on: { hour: n.daily[0], minute: n.daily[1] }, allowWhileIdle: true } : { at: new Date(n.at), allowWhileIdle: true };
      return o;
    });
    return p.schedule({ notifications: items }).then(function () { return true; }).catch(function () { return false; });
  }
  function cancel(ids) {
    var p = plug(); if (!native() || !p || !ids.length) return Promise.resolve();
    return p.cancel({ notifications: ids.map(function (i) { return { id: i }; }) }).catch(function () { });
  }

  /* ---------- Mesin suara (nada bawaan + musik sendiri) ---------- */
  function makeSound(key) {
    var S = { tone: 'alarm', vol: 80, dur: 60, cust: '' };
    try { var j = JSON.parse(localStorage.getItem(key) || '{}'); for (var k in j) S[k] = j[k]; } catch (e) { }
    var A = { ctx: null, tm: 0, st: 0, au: null, url: '', on: false };
    function save() { try { localStorage.setItem(key, JSON.stringify(S)); } catch (e) { } }

    function ctxGet() {
      try { if (!A.ctx) A.ctx = new (window.AudioContext || window.webkitAudioContext)(); if (A.ctx.state === 'suspended') A.ctx.resume(); } catch (e) { A.ctx = null; }
      return A.ctx;
    }
    function cycle(kind) { /* satu putaran nada; kembalikan jeda (ms) ke putaran berikutnya */
      var c = ctxGet(); if (!c) return 2000;
      var t0 = c.currentTime + .03, v = Math.max(.05, S.vol / 100) * .5;
      function tone(f, st, d, type, g, f2) {
        var o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0 + st);
        if (f2) o.frequency.linearRampToValueAtTime(f2, t0 + st + d);
        a.gain.setValueAtTime(.0001, t0 + st); a.gain.exponentialRampToValueAtTime(Math.max(.0002, v * (g || 1)), t0 + st + .02); a.gain.exponentialRampToValueAtTime(.0001, t0 + st + d);
        o.connect(a); a.connect(c.destination); o.start(t0 + st); o.stop(t0 + st + d + .05);
      }
      if (kind === 'bel') { tone(1046.5, 0, 1.2, 'sine'); tone(1568, 0, .9, 'sine', .4); tone(2093, 0, .5, 'sine', .2); return 1900; }
      if (kind === 'melodi') { [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25].forEach(function (f, i) { tone(f, i * .22, .24, 'triangle', .9); }); return 1900; }
      if (kind === 'sirine') { tone(600, 0, .9, 'sawtooth', .5, 1200); tone(1200, .9, .9, 'sawtooth', .5, 600); return 1900; }
      for (var k2 = 0; k2 < 4; k2++) tone(k2 % 2 ? 660 : 880, k2 * .3, .22, 'square', .45);
      return 1700;
    }
    function silence() { clearTimeout(A.tm); A.tm = 0; if (A.au) { try { A.au.pause(); } catch (e) { } } }
    function stop() { clearTimeout(A.st); A.st = 0; var was = A.on; A.on = false; silence(); return was; }

    /* ms: lama bunyi (0 = sampai dimatikan; kosong = pakai pengaturan "Lama bunyi"). onEnd dipanggil saat berhenti sendiri. */
    function start(ms, onEnd) {
      stop(); A.on = true;
      if (S.tone === 'musik' && A.url) {
        var a = A.au || (A.au = new Audio(A.url)); a.loop = true; a.muted = false; a.volume = Math.min(1, S.vol / 100);
        try { a.currentTime = 0; } catch (e) { }
        var p = a.play(); if (p && p.catch) p.catch(function () { if (window.Util && Util.toast) Util.toast('Musik diblokir browser. Ketuk layar lalu coba lagi.'); });
      } else {
        var kind = S.tone === 'musik' ? 'alarm' : S.tone;
        (function loop() { if (!A.on) return; A.tm = setTimeout(loop, cycle(kind)); })();
      }
      var lim = ms == null ? (S.dur > 0 ? S.dur * 1000 : 0) : ms;
      if (lim) A.st = setTimeout(function () { if (stop() && onEnd) onEnd(); }, lim);
    }
    function unlock() { /* dipanggil dari klik pengguna agar browser mengizinkan bunyi nanti */
      ctxGet();
      if (A.url) {
        var a = A.au || (A.au = new Audio(A.url)); a.muted = true; var p = a.play();
        if (p && p.then) p.then(function () { a.pause(); a.currentTime = 0; a.muted = false; }).catch(function () { a.muted = false; });
      }
    }

    /* Musik sendiri disimpan di IndexedDB perangkat */
    function idb() { return new Promise(function (ok, no) { var r = indexedDB.open('rx-bunyi', 1); r.onupgradeneeded = function () { r.result.createObjectStore('f'); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; }); }
    function idbDo(mode, fn) {
      return idb().then(function (db) {
        return new Promise(function (ok, no) {
          var tx = db.transaction('f', mode), rq = fn(tx.objectStore('f'));
          tx.oncomplete = function () { db.close(); ok(rq && rq.result); }; tx.onerror = function () { no(tx.error); };
        });
      });
    }
    function setUrl(blob) { if (A.url) URL.revokeObjectURL(A.url); A.au = null; A.url = blob ? URL.createObjectURL(blob) : ''; }
    function load() { try { return idbDo('readonly', function (st) { return st.get('musik'); }).then(function (b) { if (b) setUrl(b); return !!b; }).catch(function () { return false; }); } catch (e) { return Promise.resolve(false); } }
    function setMusic(file) {
      return idbDo('readwrite', function (st) { return st.put(file, 'musik'); }).catch(function () { if (window.Util && Util.toast) Util.toast('Penyimpanan perangkat penuh atau diblokir. Musik hanya dipakai sampai halaman ditutup.'); })
        .then(function () { setUrl(file); S.cust = String(file.name || 'musik').slice(0, 60); S.tone = 'musik'; save(); });
    }
    function delMusic() {
      return idbDo('readwrite', function (st) { return st.delete('musik'); }).catch(function () { }).then(function () { setUrl(null); S.cust = ''; if (S.tone === 'musik') S.tone = 'alarm'; save(); });
    }
    function destroy() { stop(); if (A.url) { URL.revokeObjectURL(A.url); A.url = ''; } try { if (A.ctx) A.ctx.close(); } catch (e) { } A.ctx = null; }
    function setVolume() { if (A.au) A.au.volume = Math.min(1, S.vol / 100); }

    return {
      cfg: S, save: save, start: start, stop: stop, unlock: unlock, load: load, setMusic: setMusic, delMusic: delMusic, destroy: destroy, setVolume: setVolume,
      hasMusic: function () { return !!A.url; }, isOn: function () { return A.on; },
      toneOptions: function () { return TONES.concat(A.url ? [['musik', 'Musik saya: ' + (S.cust || 'file')]] : []); }
    };
  }

  /* ---------- Notifikasi "Sedang diputar" (Rixalys Music) ----------
     APK: notifikasi tetap di bilah notifikasi (tanpa bunyi) berisi judul + artis, dengan tombol Sebelumnya / Putar-Jeda / Berikutnya.
     Browser: notifikasi muncul saat tab disembunyikan (butuh izin notifikasi), tombol aksi diteruskan lewat service worker. */
  var MID = 770101, mSetup = null, mLast = '', mAsked = false;
  function fire(act, pos) { try { var ev = new CustomEvent('rx-music-action', { detail: act }); ev.pos = pos; window.dispatchEvent(ev); } catch (e) { } }
  /* Plugin native "MusicNotif" (APK baru): notifikasi gaya pemutar dengan sampul, progres & tombol kontrol */
  var mnBad = false, mnLis = false, askedP = false;
  /* Minta izin sekali saja, hasilnya tidak menghalangi: Android sendiri yang menentukan notifikasi boleh tampil atau tidak. */
  function permSoft() { if (askedP) return Promise.resolve(); askedP = true; return perm().then(function () { }, function () { }); }
  function mnPlug() {
    if (mnBad || !native()) return null; var c = cap(); if (!c) return null;
    try { var p = (c.Plugins && c.Plugins.MusicNotif) || (mnPlug._p || (mnPlug._p = c.registerPlugin('MusicNotif')));
      if (p && !mnLis && p.addListener) { mnLis = true; p.addListener('action', function (ev) { if (!ev) return; if (ev.action === 'seek') fire('seek', +ev.position || 0); else fire(ev.action); }); }
      return p; } catch (e) { return null; }
  }
  function musicSetup() {
    if (mSetup) return mSetup;
    var p = plug();
    mSetup = perm().then(function (ok) {
      if (!ok || !p) return false;
      var acts = function (mid) { return [{ id: 'prev', title: 'Sebelumnya' }, { id: 'toggle', title: mid }, { id: 'next', title: 'Berikutnya' }]; };
      return Promise.all([
        p.createChannel ? p.createChannel({ id: 'rx_music', name: 'Pemutar Rixalys Music', description: 'Lagu yang sedang diputar', importance: 2, visibility: 1, vibration: false, lights: false }).catch(function () { }) : null,
        p.registerActionTypes ? p.registerActionTypes({ types: [{ id: 'rx_music_play', actions: acts('Putar') }, { id: 'rx_music_pause', actions: acts('Jeda') }] }).catch(function () { }) : null
      ]).then(function () {
        try { p.addListener('localNotificationActionPerformed', function (ev) { if (ev && ev.notification && ev.notification.id === MID && ev.actionId && ev.actionId !== 'tap') fire(ev.actionId); }); } catch (e) { }
        return true;
      });
    }).catch(function () { mSetup = null; return false; });
    return mSetup;
  }
  function musicClear() {
    mLast = '';
    var mp = mnPlug(); if (mp) { try { mp.stop().catch(function () { }); } catch (e) { } }
    if (native()) { var p = plug(); if (p) p.cancel({ notifications: [{ id: MID }] }).catch(function () { }); return; }
    try { if ('serviceWorker' in navigator) navigator.serviceWorker.ready.then(function (r) { return r.getNotifications({ tag: 'rx-music' }); }).then(function (l) { l.forEach(function (n) { n.close(); }); }).catch(function () { }); } catch (e) { }
  }
  /* t: lagu {title, artist, cover} atau null untuk menghapus; playing: true/false */
  function nowPlaying(t, playing, ex) {
    if (!t) { musicClear(); return; }
    var mp = mnPlug();
    if (mp) {
      ex = ex || {};
      permSoft().then(function () {
        return mp.update({ title: t.title || 'Rixalys Music', artist: t.artist || '', cover: (function (u) { u = String(u || '').replace(/^http:\/\//, 'https://'); return /^https:/.test(u) ? u : ''; })(t.coverLg || t.cover), duration: +ex.duration || +t.duration || 0, position: +ex.position || 0, at: +ex.at || 0, playing: !!playing, liked: !!ex.liked, buffering: !!ex.buffering, want: !!ex.want });
      }).catch(function () { mnBad = true; mLast = ''; nowPlaying(t, playing, ex); }); /* APK lama tanpa plugin: pakai notifikasi biasa */
      return;
    }
    var key = (t.id || '') + '|' + (playing ? 1 : 0) + '|' + (native() ? 'n' : document.hidden ? 'h' : 'v'); if (key === mLast) return;
    var title = t.title || 'Rixalys Music', body = (t.artist || 'Rixalys Music') + (playing ? '' : ' · Dijeda');
    if (native()) {
      var p = plug(); if (!p) return; mLast = key;
      musicSetup().then(function (ok) {
        if (!ok) { mLast = ''; return; }
        return p.schedule({ notifications: [{ id: MID, title: title, body: body, channelId: 'rx_music', smallIcon: 'ic_stat_rx', iconColor: '#5e6268', ongoing: !!playing, autoCancel: false, actionTypeId: playing ? 'rx_music_pause' : 'rx_music_play' }] });
      }).catch(function () { mLast = ''; });
      return;
    }
    if (!('Notification' in window) || !('serviceWorker' in navigator)) return;
    if (!document.hidden) { if (mLast) musicClear(); return; }
    if (Notification.permission === 'default' && !mAsked) { mAsked = true; try { Notification.requestPermission(); } catch (e) { } return; }
    if (Notification.permission !== 'granted') return;
    mLast = key;
    navigator.serviceWorker.ready.then(function (r) {
      var o = { body: body, tag: 'rx-music', silent: true, renotify: false, icon: /^https:/.test(t.cover || '') ? t.cover : 'img/logo-192.png', badge: 'img/logo-192.png', actions: [{ action: 'prev', title: 'Sebelumnya' }, { action: 'toggle', title: playing ? 'Jeda' : 'Putar' }, { action: 'next', title: 'Berikutnya' }] };
      return r.showNotification(title, o);
    }).catch(function () { mLast = ''; });
  }
  try { if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (ev) { var d = ev && ev.data; if (d && d.type === 'rx-music-action') fire(d.action); }); } catch (e) { }

  /* Diagnosa notifikasi pemutar: menguji tiap langkah dan melaporkan hasilnya sebagai teks */
  function testMusic() {
    var out = []; mnBad = false;
    out.push('Aplikasi (APK): ' + (native() ? 'ya' : 'tidak, ini browser'));
    out.push('Plugin RxNotif: v6');
    var mp = mnPlug(); out.push('Plugin pemutar native: ' + (mp ? 'ada' : 'tidak ada'));
    if (!native()) return Promise.resolve(out.join('\n') + '\nDi browser, notifikasi hanya muncul saat tab disembunyikan dan izin diberikan (izin sekarang: ' + (window.Notification ? Notification.permission : 'tidak didukung') + ').');
    return perm().then(function (ok) {
      out.push('Izin notifikasi (menurut aplikasi): ' + (ok ? 'diberikan' : 'belum terdeteksi'));
      var hint = '\nJika notifikasi tidak muncul: Pengaturan HP > Aplikasi > Rixalys > Notifikasi, aktifkan semuanya (termasuk kategori "Pemutar Rixalys Music") dan matikan penghemat baterai untuk aplikasi ini.';
      if (mp) {
        return mp.update({ title: 'Tes notifikasi', artist: 'Rixalys Music', duration: 200, position: 10, playing: true })
          .then(function () { out.push('Plugin native update: OK. Cek bilah notifikasi dan layar kunci.'); return out.join('\n') + hint; })
          .catch(function (e) { out.push('Plugin native GAGAL: ' + ((e && (e.message || e.errorMessage)) || e)); return out.join('\n') + hint; });
      }
      var p = plug();
      return musicSetup().then(function (r) {
        out.push('Persiapan channel: ' + (r ? 'OK' : 'gagal'));
        return p.schedule({ notifications: [{ id: 770103, title: 'Tes notifikasi', body: 'Rixalys Music', channelId: 'rx_music', smallIcon: 'ic_stat_rx' }] });
      }).then(function () { out.push('Notifikasi biasa dikirim (APK belum memuat plugin pemutar baru: build ulang APK)'); return out.join('\n') + hint; })
        .catch(function (e) { out.push('Notifikasi biasa GAGAL: ' + ((e && (e.message || e.errorMessage)) || e)); return out.join('\n') + hint; });
    });
  }

  /* Dynamic Island di luar aplikasi (APK): kartu melayang native di atas aplikasi lain */
  function isl(m, a) { var p = mnPlug(); if (!p || !p[m]) return Promise.reject(new Error('Butuh APK versi terbaru (build ulang)')); return p[m](a || {}); }
  var island = {
    available: function () { var p = mnPlug(); return !!(p && p.islandStatus); },
    status: function () { return isl('islandStatus'); },
    config: function (enabled, seconds, look) { return isl('islandConfig', Object.assign({ enabled: !!enabled, seconds: +seconds || 0 }, look)); },
    permission: function () { return isl('islandPermission'); },
    accessibility: function () { return isl('islandAccessibility'); },
    ask: function () { return isl('askPermissions'); },
    lyrics: function (d) { return isl('islandLyrics', d || {}); },
    /* layar kunci lirik: jam besar + lirik karaoke + kartu pemutar di atas layar kunci (APK terbaru) */
    lockAvailable: function () { var p = mnPlug(); return !!(p && p.lockLyricsConfig); },
    lockStatus: function () { return isl('lockLyricsStatus'); },
    lockConfig: function (enabled, awake) { return isl('lockLyricsConfig', { enabled: !!enabled, awake: !!awake }); },
    lockTest: function (t) { return isl('lockLyricsTest', { title: (t && t.title) || 'Tes Layar Kunci', artist: (t && t.artist) || 'Rixalys Music' }); },
    test: function (t) { return isl('islandTest', { title: (t && t.title) || 'Tes Dynamic Island', artist: (t && t.artist) || 'Rixalys Music' }); }
  };
  window.RxNotif = { island: island, testMusic: testMusic, TONES: TONES, native: native, prepare: prepare, schedule: schedule, cancel: cancel, sound: makeSound, nowPlaying: nowPlaying };
})();
