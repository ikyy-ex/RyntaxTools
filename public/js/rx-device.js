/* RYNTAX - jembatan perangkat (aplikasi Android / Capacitor)
   1) Izin: sebelum kamera, mikrofon, lokasi, atau notifikasi dipakai, munculkan dialog izin SISTEM Android
      (gaya "Izinkan RyntaxTools mengambil gambar dan merekam video? / Saat aplikasi digunakan / Hanya kali ini / Jangan izinkan").
   2) Rotasi: screen.orientation.lock('landscape') diarahkan ke native (landscape otomatis walau rotasi otomatis HP mati).
   Di browser biasa semua ini tidak aktif (perilaku bawaan browser tetap dipakai). */
(function () {
  'use strict';
  if (window.RxDevice) return;
  var C = window.Capacitor;
  var native = !!(C && C.isNativePlatform && C.isNativePlatform());
  function plug() {
    try { return (C.Plugins && C.Plugins.RxDevice) || (plug._p || (plug._p = C.registerPlugin('RxDevice'))); } catch (e) { return null; }
  }
  var cache = {};
  /* ensure('camera'|'microphone'|'location'|'notifications') -> Promise<boolean> */
  function ensure(type) {
    if (!native) return Promise.resolve(true);
    if (cache[type]) return Promise.resolve(true);
    var p = plug(); if (!p || !p.ensure) return Promise.resolve(true);
    return p.ensure({ type: type }).then(function (r) { var ok = !!(r && r.granted); if (ok) cache[type] = 1; return ok; }, function () { return true; });
  }
  function setLandscape(on) {
    var p = native && plug(); if (!p || !p.setLandscape) return Promise.resolve(false);
    return p.setLandscape({ on: !!on }).then(function () { return true; }, function () { return false; });
  }
  window.RxDevice = { native: native, ensure: ensure, setLandscape: setLandscape };
  if (!native) return;

  /* --- rotasi: semua kode game yang memanggil screen.orientation.lock/unlock otomatis memakai native --- */
  try {
    var so = screen.orientation;
    if (so) {
      var lock0 = so.lock && so.lock.bind(so), unlock0 = so.unlock && so.unlock.bind(so);
      so.lock = function (o) {
        if (/landscape/.test(String(o))) return setLandscape(true).then(function (ok) { if (ok) return; return lock0 ? lock0(o) : Promise.reject(new Error('unsupported')); });
        return lock0 ? lock0(o) : Promise.reject(new Error('unsupported'));
      };
      so.unlock = function () { setLandscape(false); try { if (unlock0) unlock0(); } catch (e) { /* */ } };
    }
  } catch (e) { /* */ }

  /* --- izin kamera / mikrofon --- */
  try {
    var md = navigator.mediaDevices;
    if (md && md.getUserMedia) {
      var gum0 = md.getUserMedia.bind(md);
      md.getUserMedia = function (c) {
        c = c || {};
        var need = [];
        if (c.video) need.push('camera');
        if (c.audio) need.push('microphone');
        return need.reduce(function (p, t) { return p.then(function (ok) { return ok === false ? false : ensure(t); }); }, Promise.resolve(true))
          .then(function (ok) {
            if (ok === false) { var e = new Error('Permission denied'); e.name = 'NotAllowedError'; throw e; }
            return gum0(c);
          });
      };
    }
  } catch (e) { /* */ }

  /* --- izin lokasi --- */
  try {
    var g = navigator.geolocation;
    if (g) {
      var gc = g.getCurrentPosition.bind(g), gw = g.watchPosition.bind(g);
      g.getCurrentPosition = function (ok, err, opt) {
        ensure('location').then(function (yes) {
          if (yes) gc(ok, err, opt); else if (err) err({ code: 1, message: 'User denied Geolocation' });
        });
      };
      g.watchPosition = function (ok, err, opt) {
        var id = Math.floor(Math.random() * 1e6) + 1, real = null, dead = false, clr = g.clearWatch.bind(g);
        ensure('location').then(function (yes) {
          if (dead) return;
          if (yes) real = gw(ok, err, opt); else if (err) err({ code: 1, message: 'User denied Geolocation' });
        });
        g.clearWatch = function (x) { if (x === id) { dead = true; if (real != null) clr(real); } else clr(x); };
        return id;
      };
    }
  } catch (e) { /* */ }

  /* --- izin notifikasi (web Notification) --- */
  try {
    if (window.Notification && Notification.requestPermission) {
      var rp = Notification.requestPermission.bind(Notification);
      Notification.requestPermission = function (cb) {
        return ensure('notifications').then(function () { return rp(cb); });
      };
    }
  } catch (e) { /* */ }
})();
