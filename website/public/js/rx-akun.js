/* Pisahkan data pribadi per akun. Harus dimuat sebelum script lain. */
(function () {
  'use strict';
  var OWNER = 'rx-akun-pemilik', VAULT = 'rx-vault:';
  var PRIBADI = /^(rtyn-(fav-|hist-|notif$|missions-claimed|ai-convos|game-hub|sp-|xp-v1:guest$)|ryntax-donghua-(history|bookmarks)|rx-resep-|rx-komik-(fav|hist)$|rx-pin-(col|hist)$)/;
  function uid() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (/^sb-.+-auth-token$/.test(k)) {
          var s = JSON.parse(localStorage.getItem(k));
          if (s && s.user && s.user.id) return s.user.id;
        }
      }
    } catch (e) { }
    return 'guest';
  }
  function pindah(dari, ke) {
    var v = localStorage.getItem(dari);
    if (v === null) return;
    localStorage.removeItem(dari);
    try { localStorage.setItem(ke, v); } catch (e) { localStorage.setItem(dari, v); }
  }
  var aktif = uid();
  try {
    var lama = localStorage.getItem(OWNER);
    if (lama && lama !== aktif) {
      var semua = Object.keys(localStorage);
      semua.filter(function (k) { return PRIBADI.test(k); })
        .forEach(function (k) { pindah(k, VAULT + lama + ':' + k); });
      var awalan = VAULT + aktif + ':';
      Object.keys(localStorage).filter(function (k) { return k.indexOf(awalan) === 0; })
        .forEach(function (k) { pindah(k, k.slice(awalan.length)); });
    }
    if (aktif === 'guest') localStorage.removeItem('rtyn-session-v1');
    localStorage.setItem(OWNER, aktif);
  } catch (e) { }
  /* Akun berganti: muat ulang agar data lama di memori ikut bersih */
  var proses = false;
  function cek() {
    if (proses || uid() === aktif) return;
    proses = true;
    setTimeout(function () { location.reload(); }, 800);
  }
  window.addEventListener('rt:supabase-auth', cek);
  window.addEventListener('storage', cek);
  setInterval(cek, 1500);
})();
