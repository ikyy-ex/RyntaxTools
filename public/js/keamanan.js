/* =====================================================================
   RYNTAX KEAMANAN — modul penguatan keamanan (dimuat SETELAH fitur.js)
   Isi:
   1. Hash sandi PBKDF2-SHA256 + migrasi otomatis akun lama saat login
   2. Kebijakan sandi (min. 8 karakter, tolak sandi umum)
   3. Pembatasan percobaan login (lockout bertahap) + pesan error seragam
   4. Sesi kedaluwarsa (idle + maksimum) + sinkron logout antar tab
   5. Penghapusan akun admin demo; admin hanya lewat email terverifikasi
   6. Sanitizer HTML (RT.sanitize) + penjaga tautan berbahaya
   7. Pusat Keamanan (menu Profil): status, ganti sandi, keluar semua sesi
   Konfigurasi: window.RT_SECURITY_CONFIG (diisi di index.html)
   ===================================================================== */
(function () {
  'use strict';

  var CFG = Object.assign({
    adminEmails: [],        // email Gmail pemilik/admin (huruf kecil). Kosong = tidak ada admin
    pbkdf2Iter: 200000,     // jumlah iterasi PBKDF2 untuk akun baru / hasil migrasi
    minPassword: 8,         // panjang minimum sandi baru
    maxFails: 5,            // gagal login sebelum dikunci
    lockBaseSec: 30,        // lama kunci awal (detik), berlipat tiap pelanggaran
    lockMaxSec: 900,        // lama kunci maksimum (15 menit)
    idleMinutes: 120,       // keluar otomatis bila tidak aktif
    sessionDays: 7          // masa maksimum satu sesi
  }, window.RT_SECURITY_CONFIG || {});

  var LOCK_KEY = 'rtyn-sec-lock';
  var enc = new TextEncoder();
  var RTS = window.RT_SEC = window.RT_SEC || {};

  /* ---------- Util kecil ---------- */
  function toHex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return b.toString(16).padStart(2, '0'); }).join(''); }
  function randHex(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return toHex(a); }
  function safeEq(a, b) { // perbandingan waktu-konstan
    a = String(a); b = String(b);
    var d = a.length ^ b.length;
    for (var i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
    return d === 0;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* kuota penuh */ } }
  function toast(m) { try { if (window.Util && Util.toast) return Util.toast(m); if (window.RT && RT.toast) return RT.toast(m); } catch (e) { /* abaikan */ } }

  /* ---------- 1. PBKDF2 ---------- */
  // Salt baru berformat "p1$<iterasi>$<hex acak>"; salt lama (tanpa awalan) tetap dikenali sebagai hash lama.
  RTS.newSalt = function () { return (window.crypto && crypto.subtle) ? 'p1$' + CFG.pbkdf2Iter + '$' + randHex(16) : randHex(8); };
  RTS.isModern = function (salt) { return /^p1\$\d+\$/.test(String(salt || '')); };
  RTS.pbkdf2 = async function (pw, salt) {
    var m = /^p1\$(\d+)\$/.exec(String(salt));
    var iter = m ? Math.min(Math.max(+m[1], 10000), 1000000) : CFG.pbkdf2Iter;
    var key = await crypto.subtle.importKey('raw', enc.encode(String(pw)), 'PBKDF2', false, ['deriveBits']);
    var bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(String(salt)), iterations: iter }, key, 256);
    return 'p1:' + toHex(bits);
  };
  RTS.safeEq = safeEq;

  /* ---------- 2. Kebijakan sandi ---------- */
  var COMMON = ['password', 'password1', 'password123', '12345678', '123456789', '1234567890', 'qwertyui', 'qwerty123', 'iloveyou', 'admin123', 'admin1234', 'letmein1', 'welcome1', 'abc12345', 'indonesia', 'indonesia123', 'sayang123', 'bismillah', 'rahasia123', 'ryntax123', 'ryntaxtools', '11111111', '00000000', 'asdfghjk', 'p@ssw0rd', 'passw0rd'];
  RTS.checkPassword = function (pw, ctx) {
    pw = String(pw || ''); ctx = ctx || {};
    if (pw.length < CFG.minPassword) return 'Kata sandi minimal ' + CFG.minPassword + ' karakter.';
    if (pw.length > 128) return 'Kata sandi terlalu panjang (maks. 128 karakter).';
    var low = pw.toLowerCase();
    if (COMMON.indexOf(low) >= 0 || /^(.)\1+$/.test(pw) || /^(0123456789|1234567890|abcdefgh)/.test(low)) return 'Kata sandi terlalu mudah ditebak. Gunakan kombinasi yang lebih unik.';
    var parts = [ctx.username, String(ctx.email || '').split('@')[0]].filter(function (x) { return x && String(x).length >= 3; });
    for (var i = 0; i < parts.length; i++) if (low.indexOf(String(parts[i]).toLowerCase()) >= 0) return 'Kata sandi tidak boleh memuat username atau email Anda.';
    var classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter(function (r) { return r.test(pw); }).length;
    if (pw.length < 12 && classes < 2) return 'Gabungkan minimal dua jenis karakter (huruf, angka, atau simbol).';
    return '';
  };
  RTS.strength = function (pw) {
    pw = String(pw || ''); var s = 0;
    if (pw.length >= 8) s++; if (pw.length >= 12) s++; if (pw.length >= 16) s++;
    s += [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter(function (r) { return r.test(pw); }).length > 2 ? 1 : 0;
    return ['Sangat lemah', 'Lemah', 'Cukup', 'Kuat', 'Sangat kuat'][Math.min(s, 4)];
  };

  /* ---------- 6. Sanitizer HTML ---------- */
  var BAD_TAGS = /^(script|style|iframe|frame|frameset|object|embed|applet|link|meta|base|form|input|button|textarea|select|option|template|noscript|svg|math)$/i;
  var URL_ATTR = /^(href|src|xlink:href|action|formaction|poster|background|srcset)$/i;
  RTS.safeUrl = function (u, allowDataImg) {
    var v = String(u || '').replace(/[\u0000-\u0020\u00a0\u1680\u180e\u2000-\u2029\u205f\u3000]/g, '').toLowerCase();
    if (/^(javascript|vbscript|file):/.test(v)) return false;
    if (/^data:/.test(v)) return !!allowDataImg && /^data:image\/(png|jpe?g|gif|webp|avif);base64,/.test(v);
    return true;
  };
  RTS.sanitize = function (html) {
    var doc = new DOMParser().parseFromString('<!doctype html><body>' + String(html == null ? '' : html), 'text/html');
    var all = Array.prototype.slice.call(doc.body.querySelectorAll('*'));
    all.forEach(function (el) {
      if (!el.parentNode) return;
      if (BAD_TAGS.test(el.tagName)) { el.parentNode.removeChild(el); return; }
      Array.prototype.slice.call(el.attributes).forEach(function (a) {
        var n = a.name.toLowerCase();
        if (n.indexOf('on') === 0 || n === 'style' && /expression|url\s*\(|javascript:/i.test(a.value)) { el.removeAttribute(a.name); return; }
        if (URL_ATTR.test(n) && !RTS.safeUrl(a.value, el.tagName === 'IMG' && n === 'src')) el.removeAttribute(a.name);
      });
      if (el.tagName === 'A') {
        if (el.getAttribute('target') === '_blank' || /^https?:/i.test(el.getAttribute('href') || '')) el.setAttribute('rel', 'noopener noreferrer');
      }
    });
    return doc.body.innerHTML;
  };

  // Penjaga klik: blokir tautan javascript:/vbscript: yang lolos ke DOM
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href]');
    if (a && !RTS.safeUrl(a.getAttribute('href'), false)) { e.preventDefault(); e.stopPropagation(); toast('Tautan diblokir demi keamanan.'); }
  }, true);

  /* ---------- 3-5: bagian yang membutuhkan RT.auth ---------- */
  function hardenAuth(RT) {
    var auth = RT.auth;
    if (auth.__hardened) return; auth.__hardened = true;

    // 5a. Hapus akun admin demo bawaan (admin/admin123) bila masih tersimpan
    (async function purgeDemoAdmin() {
      try {
        var before = auth.users.length;
        auth.users = auth.users.filter(function (u) { return !(u.id === 'u-demo-admin' || (u.username === 'admin' && u.salt === 'demoSalt99')); });
        if (auth.users.length !== before) {
          if (auth.session && !auth.users.some(function (u) { return u.id === auth.session.uid; })) { auth.session = null; auth._session(); }
          auth._save();
        }
      } catch (e) { /* abaikan */ }
    })();

    // 5b. Admin hanya untuk email terverifikasi yang terdaftar di konfigurasi
    var admins = (CFG.adminEmails || []).map(function (x) { return String(x).trim().toLowerCase(); }).filter(Boolean);
    auth.isAdmin = function () {
      var u = auth.me();
      return !!(u && u.emailVerified === true && u.email && admins.indexOf(String(u.email).toLowerCase()) >= 0);
    };

    // 5c. Fungsi reset lama tanpa verifikasi dimatikan (reset sah lewat startReset/finishReset)
    auth.resetPassword = async function () { throw new Error('Reset sandi wajib lewat kode verifikasi email.'); };

    // 2. Kebijakan sandi pada pendaftaran & reset
    var _startRegister = auth.startRegister;
    if (typeof _startRegister === 'function') {
      auth.startRegister = async function (username, display, email, pw, pw2) {
        var msg = RTS.checkPassword(pw, { username: username, email: email });
        if (msg) throw new Error(msg);
        return _startRegister.apply(auth, arguments);
      };
    }
    var _finishReset = auth.finishReset;
    if (typeof _finishReset === 'function') {
      auth.finishReset = async function (code, newPw) {
        var msg = RTS.checkPassword(newPw, {});
        if (msg) throw new Error(msg);
        return _finishReset.apply(auth, arguments);
      };
    }

    // 3. Lockout login + pesan seragam + migrasi hash
    function lockState(id) { var all = jget(LOCK_KEY, {}); return { all: all, s: all[id] || { n: 0, until: 0, level: 0 } }; }
    var _login = auth.login.bind(auth);
    auth.login = async function (ident, pw) {
      var id = String(ident || '').trim().toLowerCase().replace(/^@/, '').slice(0, 80);
      var st = lockState(id), now = Date.now();
      if (st.s.until > now) throw new Error('Terlalu banyak percobaan. Coba lagi dalam ' + Math.ceil((st.s.until - now) / 1000) + ' detik.');
      try {
        var u = await _login(ident, pw);
        var all = jget(LOCK_KEY, {}); delete all[id]; jset(LOCK_KEY, all);
        // Migrasi: akun dengan hash lama diperbarui ke PBKDF2
        var rec = auth.users.find(function (x) { return x.id === u.id; });
        if (rec && rec.passHash && !RTS.isModern(rec.salt) && window.crypto && crypto.subtle) {
          rec.salt = RTS.newSalt(); rec.passHash = await RTS.pbkdf2(String(pw || ''), rec.salt); rec.pwChangedAt = Date.now(); auth._save();
        }
        auth.session = Object.assign({}, auth.session, { last: Date.now() }); auth._session();
        return u;
      } catch (e) {
        var msg = String(e && e.message || '');
        if (/Google/i.test(msg) && !/salah/i.test(msg)) throw e; // petunjuk akun Google tetap ditampilkan
        var st2 = lockState(id); st2.s.n += 1;
        if (st2.s.n >= CFG.maxFails) {
          st2.s.level += 1; st2.s.n = 0;
          st2.s.until = Date.now() + Math.min(CFG.lockBaseSec * Math.pow(2, st2.s.level - 1), CFG.lockMaxSec) * 1000;
        }
        st2.all[id] = st2.s; jset(LOCK_KEY, st2.all);
        throw new Error('Username/email atau kata sandi salah.');
      }
    };

    // 4. Sesi kedaluwarsa
    var idleMs = CFG.idleMinutes * 60000, maxMs = CFG.sessionDays * 86400000;
    function expired() {
      var s = auth.session; if (!s) return false;
      var now = Date.now();
      return (now - (s.at || 0) > maxMs) || (now - (s.last || s.at || 0) > idleMs);
    }
    var _me = auth.me.bind(auth);
    auth.me = function () {
      if (auth.session && expired()) { endSession('Sesi berakhir. Silakan masuk lagi.'); return null; }
      return _me();
    };
    function endSession(note) {
      try { auth.session = null; auth._session(); } catch (e) { /* abaikan */ }
      try { window.dispatchEvent(new CustomEvent('rt:auth', { detail: { type: 'logout' } })); } catch (e) { /* abaikan */ }
      if (note) toast(note);
      try { RT.profile && RT.profile.render(); } catch (e) { /* abaikan */ }
    }
    var lastTouch = 0;
    function touch() {
      var now = Date.now(); if (!auth.session || now - lastTouch < 30000) return; lastTouch = now;
      auth.session.last = now; auth._session();
    }
    ['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach(function (ev) { addEventListener(ev, touch, { passive: true, capture: true }); });
    setInterval(function () { if (auth.session && expired()) endSession('Sesi berakhir karena tidak aktif.'); }, 60000);

    // Sinkron logout/login antar tab
    addEventListener('storage', function (e) {
      if (e.key !== 'rtyn-session-v1') return;
      try { auth.session = e.newValue ? JSON.parse(e.newValue) : null; } catch (x) { auth.session = null; }
      try { RT.profile && RT.profile.render(); } catch (x) { /* abaikan */ }
    });

    // 7. Pusat Keamanan di menu Profil
    var _render = RT.profile.render.bind(RT.profile);
    RT.profile.render = function () {
      _render();
      try {
        var me = auth.me(); if (!me) return;
        var page = document.querySelector('#profile-page'); if (!page) return;
        var host = page.querySelector('.rt-menu-item-x'); host = host && host.parentNode; if (!host) return;
        host.insertAdjacentHTML('beforeend', RT.profile.item('fa-lock', 'Pusat Keamanan', 'Sandi, sesi & status akun', 'security'));
        var it = host.lastElementChild, keluar = host.querySelector('[data-page="pf-out"]'); if (keluar) host.appendChild(keluar); it.onclick = function () { securityCenter(RT); };
      } catch (e) { /* abaikan */ }
    };
    try { RT.profile.render(); } catch (e) { /* abaikan */ }
  }

  function fmt(ts) { try { return new Date(ts).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return '-'; } }

  function securityCenter(RT) {
    var auth = RT.auth, me = auth.me(); if (!me) return RT.authModal('login');
    var s = auth.session || {}, modern = RTS.isModern(me.salt), hasPw = !!me.passHash;
    function row(ok, t, d) { return '<li style="display:flex;gap:10px;align-items:flex-start;margin:8px 0"><span style="font-size:1.05rem;line-height:1.3">' + (ok ? '✅' : '⚠️') + '</span><span><b>' + esc(t) + '</b><br><span style="color:var(--rt-muted);font-size:.78rem">' + esc(d) + '</span></span></li>'; }
    var expAt = Math.min((s.at || Date.now()) + CFG.sessionDays * 86400000, (s.last || s.at || Date.now()) + CFG.idleMinutes * 60000);
    var m = RT.modal(
      '<h3><i class="fas fa-lock"></i> Pusat Keamanan</h3>' +
      '<ul style="list-style:none;padding:0;margin:10px 0">' +
        row(location.protocol === 'https:' || location.hostname === 'localhost', 'Koneksi aman (HTTPS)', location.protocol === 'https:' ? 'Data dikirim terenkripsi.' : 'Buka lewat https:// agar data tidak bisa disadap.') +
        (hasPw ? row(modern, 'Perlindungan sandi', modern ? 'Sandi disimpan dengan PBKDF2-SHA256.' : 'Masih format lama. Akan ditingkatkan otomatis saat login berikutnya, atau ganti sandi sekarang.') : row(true, 'Masuk dengan Google', 'Akun ini tidak memakai sandi lokal.')) +
        row(me.emailVerified === true, 'Email terverifikasi', me.email ? me.email : 'Belum ada email.') +
        row(true, 'Sesi aktif', 'Mulai ' + fmt(s.at) + ' · berakhir otomatis ±' + fmt(expAt)) +
      '</ul>' +
      (hasPw ?
        '<h4 style="margin:14px 0 6px">Ganti kata sandi</h4>' +
        '<input id="sc-old" class="rt-input" type="password" autocomplete="current-password" placeholder="Sandi saat ini" style="width:100%;margin-bottom:8px">' +
        '<input id="sc-new" class="rt-input" type="password" autocomplete="new-password" placeholder="Sandi baru (min. ' + CFG.minPassword + ' karakter)" style="width:100%;margin-bottom:4px">' +
        '<div id="sc-str" style="font-size:.74rem;color:var(--rt-muted);margin-bottom:8px">Kekuatan: -</div>' +
        '<input id="sc-new2" class="rt-input" type="password" autocomplete="new-password" placeholder="Ulangi sandi baru" style="width:100%;margin-bottom:8px">' +
        '<p id="sc-msg" role="alert" style="font-size:.8rem;min-height:1.1em;margin:4px 0"></p>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="rt-btn primary" id="sc-save" type="button">Simpan sandi</button>' : '<div style="display:flex;gap:8px;flex-wrap:wrap">') +
      '<button class="rt-btn danger" id="sc-out" type="button"><i class="fas fa-right-from-bracket"></i> Keluar</button><button class="rt-btn" id="sc-close" type="button">Tutup</button></div>'
    );
    var $ = function (sel) { return m.querySelector(sel); };
    $('#sc-close').onclick = function () { RT.closeModal(); };
    $('#sc-out').onclick = function () { RT.closeModal(); (auth.confirmLogout ? auth.confirmLogout() : auth.logout()); };
    if (hasPw) {
      $('#sc-new').addEventListener('input', function () { $('#sc-str').textContent = 'Kekuatan: ' + RTS.strength(this.value); });
      $('#sc-save').onclick = async function () {
        var msg = $('#sc-msg'), btn = this; msg.style.color = 'var(--rt-red)';
        var oldPw = $('#sc-old').value, nw = $('#sc-new').value, nw2 = $('#sc-new2').value;
        try {
          if (nw !== nw2) throw new Error('Konfirmasi kata sandi tidak sama.');
          var pol = RTS.checkPassword(nw, { username: me.username, email: me.email }); if (pol) throw new Error(pol);
          if (nw === oldPw) throw new Error('Sandi baru harus berbeda dari sandi lama.');
          btn.disabled = true;
          var rec = auth.users.find(function (x) { return x.id === me.id; });
          var cur = RTS.isModern(rec.salt) ? await RTS.pbkdf2(oldPw, rec.salt) : null;
          var ok = cur !== null ? safeEq(cur, rec.passHash) : await legacyCheck(rec, oldPw);
          if (!ok) throw new Error('Sandi saat ini salah.');
          rec.salt = RTS.newSalt(); rec.passHash = await RTS.pbkdf2(nw, rec.salt); rec.pwChangedAt = Date.now(); auth._save();
          try { window.dispatchEvent(new CustomEvent('rt:sec-pwchange', { detail: { password: nw } })); } catch (e) { /* abaikan */ }
          msg.style.color = 'var(--rt-green, #888c92)'; msg.textContent = 'Kata sandi berhasil diganti.';
          $('#sc-old').value = $('#sc-new').value = $('#sc-new2').value = '';
        } catch (e) { msg.textContent = e.message; }
        btn.disabled = false;
      };
    }
  }

  // Verifikasi hash lama (SHA-256 bersalt) untuk akun yang belum dimigrasi
  async function legacyCheck(rec, pw) {
    var buf = await crypto.subtle.digest('SHA-256', enc.encode(rec.salt + '::' + pw));
    return safeEq(toHex(buf), rec.passHash);
  }

  /* ---------- Inisialisasi ---------- */
  function boot() {
    if (window.RT && RT.auth && RT.profile && RT.modal) { hardenAuth(window.RT); return true; }
    return false;
  }
  if (!boot()) {
    var tries = 0, iv = setInterval(function () { if (boot() || ++tries > 100) clearInterval(iv); }, 100);
  }
})();
