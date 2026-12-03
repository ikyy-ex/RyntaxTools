/* RYNTAX Tools — Supabase Auth (email/password + email OTP) */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = 'https://wgmblihbgvxyobxtdvxa.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_4A8Sk-kNCe2g0AfVzidVUg_8lXwNDnQ';
const sb = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});
window.RYNTAX_SUPABASE = sb;

const waitForRT = () => new Promise(resolve => {
  if (window.RT?.auth && window.RT?.modal) return resolve();
  let n = 0; const timer = setInterval(() => {
    if (window.RT?.auth && window.RT?.modal) { clearInterval(timer); resolve(); }
    else if (++n > 100) { clearInterval(timer); resolve(); }
  }, 50);
});
const clean = s => String(s || '').trim();
const emailNorm = s => clean(s).toLowerCase();
const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const localKey = 'ryntax-supabase-profiles-v1';
let currentProfile = null;
let authReady = false;

function readProfiles() { try { return JSON.parse(localStorage.getItem(localKey) || '[]'); } catch { return []; } }
function saveProfiles(list) { try { localStorage.setItem(localKey, JSON.stringify(list)); } catch {} }
function usernameFrom(user) {
  const meta = user?.user_metadata || {};
  let name = clean(meta.username || meta.full_name || meta.name || user?.email?.split('@')[0] || 'pengguna')
    .toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 20);
  if (name.length < 3) name = (name + 'user').slice(0, 3);
  return name;
}
async function ensureProfile(user) {
  if (!user) { currentProfile = null; return null; }
  const saved = readProfiles();
  const old = saved.find(x => x.id === user.id) || {};
  const meta = user.user_metadata || {};
  const profile = {
    id: user.id,
    username: old.username || usernameFrom(user),
    displayName: old.displayName || clean(meta.display_name || meta.full_name || meta.name || user.email?.split('@')[0] || 'Pengguna'),
    email: user.email || '',
    bio: old.bio || '',
    avatar: old.avatar || meta.avatar_url || meta.picture || '',
    role: old.role === 'admin' ? 'admin' : 'user',
    provider: user.app_metadata?.provider || 'email',
    emailVerified: !!user.email_confirmed_at,
    createdAt: old.createdAt || Date.parse(user.created_at || '') || Date.now()
  };
  const idx = saved.findIndex(x => x.id === user.id);
  if (idx >= 0) saved[idx] = profile; else saved.push(profile);
  saveProfiles(saved);
  currentProfile = profile;
  // Keep the existing Community Center profile table in sync. Its RLS must
  // permit each signed-in user to insert/update only their own row.
  try {
    const { error } = await sb.from('profiles').upsert({
      id: user.id,
      username: profile.username,
      display_name: profile.displayName,
    }, { onConflict: 'id' });
    if (error) console.warn('[RYNTAX Auth] Profile sync:', error.message);
  } catch (e) { console.warn('[RYNTAX Auth] Profile sync:', e); }
  return profile;
}
function dispatchAuth(type) {
  try { window.dispatchEvent(new CustomEvent('rt:supabase-auth', { detail: { type, user: currentProfile } })); } catch {}
  try { window.RT?.profile?.render?.(); } catch {}
  try { window.RT?.xp?.reload?.(); } catch {}
}
function errorText(error) {
  const msg = error?.message || 'Terjadi kesalahan autentikasi.';
  if (/invalid login credentials/i.test(msg)) return 'Email atau kata sandi salah.';
  if (/email not confirmed/i.test(msg)) return 'Email belum diverifikasi. Daftar ulang atau minta kode verifikasi baru.';
  if (/user already registered/i.test(msg)) return 'Email sudah terdaftar. Silakan masuk.';
  if (/password should be at least/i.test(msg)) return 'Kata sandi harus tepat 8 karakter.';
  if (/email address.*invalid|invalid.*email/i.test(msg)) return 'Alamat email tidak valid.';
  if (/only request this (after|once)|after \d+ seconds/i.test(msg)) return 'Tunggu sebentar sebelum meminta kode lagi.';
  if (/provider is not enabled/i.test(msg)) return 'Provider Google belum diaktifkan di Supabase.';
  if (/rate limit|too many requests|security purposes/i.test(msg)) return 'Terlalu banyak permintaan email. Tunggu beberapa menit lalu coba lagi.';
  if (/token has expired|otp.*(expired|invalid)|invalid.*otp/i.test(msg)) return 'Kode salah atau sudah kedaluwarsa. Minta kode baru.';
  if (/signups? not allowed|signup.*disabled/i.test(msg)) return 'Pendaftaran sedang dinonaktifkan di Supabase.';
  if (/failed to fetch|networkerror|load failed/i.test(msg)) return 'Tidak bisa terhubung ke server. Periksa koneksi internet.';
  if (/error sending (confirmation|recovery|magic)|sending.*email/i.test(msg)) return 'Server gagal mengirim email. Pemilik situs perlu memeriksa pengaturan SMTP di Supabase.';
  return msg;
}

await waitForRT();
if (!window.RT?.auth) {
  console.error('[RYNTAX Auth] RT belum siap.');
} else {
  const auth = window.RT.auth;
  // Preserve the existing profile/game data structures, but remove local
  // password authentication as the authority.
  auth.users = readProfiles();
  auth.session = null;
  auth.me = () => currentProfile;
  auth.isAdmin = () => {
    const emails = window.RT_SECURITY_CONFIG?.adminEmails || [];
    return !!currentProfile && emails.map(x => String(x).toLowerCase()).includes(String(currentProfile.email || '').toLowerCase());
  };
  auth._save = () => saveProfiles(auth.users || []);
  auth._session = () => { try { window.RT?.xp?.reload?.(); } catch {} };
  auth.login = async (email, password) => {
    const { data, error } = await sb.auth.signInWithPassword({ email: emailNorm(email), password: String(password || '') });
    if (error) throw new Error(errorText(error));
    await ensureProfile(data.user); auth.users = readProfiles(); dispatchAuth('login');
    try { window.RT?.xp?.award?.('login', 15, 'Login harian', 1); } catch {}
    return currentProfile;
  };
  const GMAIL = /^[a-z0-9._%+\-]+@(gmail|googlemail)\.com$/i;
  const PW_LEN = 8; // kata sandi baru: tepat 8 karakter
  const checkPw = pw => { if (String(pw || '').length !== PW_LEN) throw new Error('Kata sandi harus tepat ' + PW_LEN + ' karakter.'); };
  const USERNAME = /^[a-z0-9_.]{3,20}$/;
  auth.register = async (username, displayName, email, password, password2) => {
    username = clean(username).toLowerCase().replace(/^@/, ''); displayName = clean(displayName); email = emailNorm(email);
    password = String(password || '');
    if (!USERNAME.test(username)) throw new Error('Username 3-20 karakter: huruf kecil, angka, titik, atau garis bawah.');
    if (!GMAIL.test(email)) throw new Error('Gunakan alamat Gmail yang valid (contoh: nama@gmail.com).');
    checkPw(password);
    if (password !== String(password2 || '')) throw new Error('Konfirmasi kata sandi tidak sama.');
    // Cek username (best effort: bila tabel profiles tidak bisa dibaca, lanjut saja)
    try {
      const { data: taken, error: e1 } = await sb.from('profiles').select('id').eq('username', username).maybeSingle();
      if (!e1 && taken) throw new Error('Username sudah dipakai.');
    } catch (e) { if (/sudah dipakai/.test(e.message)) throw e; }
    const { data, error } = await sb.auth.signUp({
      email, password,
      options: {
        emailRedirectTo: location.origin + location.pathname,
        data: { username, display_name: displayName || username }
      }
    });
    if (error) throw new Error(errorText(error));
    // Supabase tidak memberi error bila email sudah terdaftar & terverifikasi; ia mengembalikan user tanpa identities.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new Error('Email ini sudah terdaftar. Silakan masuk.');
    if (data.session && data.user) { await ensureProfile(data.user); auth.users = readProfiles(); dispatchAuth('register'); }
    return { confirmationRequired: !data.session, email };
  };
  auth.verifySignupOtp = async (email, token) => {
    const { data, error } = await sb.auth.verifyOtp({ email: emailNorm(email), token: clean(token), type: 'signup' });
    if (error) throw new Error(errorText(error));
    if (data.user) { await ensureProfile(data.user); auth.users = readProfiles(); dispatchAuth('register-verified'); }
    return currentProfile;
  };
  // Lanjutkan dengan Google/Gmail: kode 6 digit dikirim ke Gmail; akun dibuat otomatis bila belum ada.
  auth.startGmailCode = async email => {
    email = emailNorm(email);
    if (!GMAIL.test(email)) throw new Error('Gunakan alamat Gmail yang valid (contoh: nama@gmail.com).');
    const base = (email.split('@')[0].toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 14) || 'user');
    const username = (base.length < 3 ? base + 'usr' : base) + Math.floor(100 + Math.random() * 900);
    const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname, data: { username, display_name: base, full_name: base } } });
    if (error) throw new Error(errorText(error));
    return { email };
  };
  auth.verifyGmailCode = async (email, token) => {
    const { data, error } = await sb.auth.verifyOtp({ email: emailNorm(email), token: clean(token), type: 'email' });
    if (error) throw new Error(errorText(error));
    if (data.user) { await ensureProfile(data.user); auth.users = readProfiles(); dispatchAuth('login'); try { window.RT?.xp?.award?.('login', 15, 'Login harian', 1); } catch {} }
    return currentProfile;
  };
  auth.resendSignupOtp = async email => {
    const { error } = await sb.auth.resend({ type: 'signup', email: emailNorm(email) });
    if (error) throw new Error(errorText(error));
    return true;
  };
  auth.logout = async () => {
    const { error } = await sb.auth.signOut();
    if (error) throw new Error(errorText(error));
    currentProfile = null; auth.session = null; dispatchAuth('logout');
    try { window.RT?.notif?.push?.('social', 'Berhasil keluar', 'Anda telah keluar dari RYNTAX Tools.'); } catch {}
  };
  auth.confirmLogout = async () => {
    const yes = window.RyntaxConfirm
      ? await window.RyntaxConfirm({ title: 'Keluar dari akun?', danger: true, okText: 'Ya, keluar', cancelText: 'Batal', message: 'Anda akan keluar dari akun RYNTAX Tools.' })
      : confirm('Keluar dari akun?');
    if (yes) await auth.logout();
    return !!yes;
  };
  auth.resetPassword = async email => {
    const { error } = await sb.auth.resetPasswordForEmail(emailNorm(email), { redirectTo: location.origin + location.pathname });
    if (error) throw new Error(errorText(error));
    return true;
  };
  auth.updatePassword = async password => {
    checkPw(password);
    const { error } = await sb.auth.updateUser({ password: String(password) });
    if (error) throw new Error(errorText(error));
    return true;
  };
  auth.updateProfile = patch => {
    if (!currentProfile) return;
    Object.assign(currentProfile, patch || {});
    const list = readProfiles(); const i = list.findIndex(x => x.id === currentProfile.id);
    if (i >= 0) list[i] = currentProfile; else list.push(currentProfile);
    saveProfiles(list); auth.users = list;
    sb.from('profiles').update({ display_name: currentProfile.displayName, username: currentProfile.username }).eq('id', currentProfile.id).then(({error}) => { if (error) console.warn('[RYNTAX Auth] Profile update:', error.message); });
  };

  // Modal Masuk / Daftar / Lanjutkan dengan Google (kode Gmail) / Lupa sandi.
  const GOOGLE_SVG = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
  window.RT.authModal = function (mode) {
    const modal = RT.modal(
      '<div class="rt-supa-auth">' +
        '<button type="button" class="rt-supa-close" id="rt-supa-close" aria-label="Tutup"><i class="fas fa-xmark"></i></button>' +
        '<div class="rt-supa-head"><h3 id="rt-supa-title"></h3><p id="rt-supa-sub"></p></div>' +
        '<form id="rt-supa-form" novalidate><div id="rt-supa-fields"></div>' +
          '<button class="rt-supa-submit" id="rt-supa-submit" type="submit"><span class="rt-supa-spin" aria-hidden="true"></span><span id="rt-supa-label"></span><i class="fas fa-arrow-right" aria-hidden="true"></i></button>' +
          '<p id="rt-supa-msg" role="status" aria-live="polite"></p></form>' +
        '<div class="rt-supa-or" id="rt-supa-or"><span>atau lanjutkan dengan</span></div>' +
        '<button type="button" class="rt-supa-google" id="rt-supa-google">' + GOOGLE_SVG + '<span>Lanjutkan dengan Google (kode Gmail)</span></button>' +
        '<div class="rt-supa-foot" id="rt-supa-foot"></div>' +
      '</div>');
    const $ = (s, root = modal) => root.querySelector(s);
    const fields = $('#rt-supa-fields'), form = $('#rt-supa-form'), msg = $('#rt-supa-msg'), submit = $('#rt-supa-submit'), foot = $('#rt-supa-foot');
    let currentMode = ['register', 'reset', 'newpassword', 'google'].includes(mode) ? mode : 'login';
    let pendingEmail = '', otpKind = 'signup', backMode = 'register', cd = 0, cdTimer = null;

    const field = (id, label, type, ph, ac, icon, extra = '') =>
      '<label class="rt-supa-field" for="' + id + '"><span>' + label + '</span><div class="rt-supa-input"><i class="fas ' + icon + '" aria-hidden="true"></i>' +
      '<input id="' + id + '" type="' + type + '" placeholder="' + ph + '" autocomplete="' + ac + '" ' + extra + '>' +
      (type === 'password' ? '<button type="button" class="rt-supa-eye" data-eye="' + id + '" aria-label="Tampilkan sandi"><i class="fas fa-eye"></i></button>' : '') +
      '</div></label>';
    const pwx = 'maxlength="8" minlength="8"';
    const message = (text, good = false) => { msg.textContent = text; msg.className = good ? 'good' : ''; };
    const busy = on => { submit.disabled = on; submit.classList.toggle('loading', on); };
    const done = () => {
      if (RT._afterAuth) RT._afterAuth();
      else { RT.closeModal(); if (RT._authReturn) { const d = RT._authReturn; RT._authReturn = null; RT.nav.go(d); } else RT.profile?.render?.(); }
    };
    const tickResend = () => {
      const b = $('#rt-supa-resend'); if (!b || !b.isConnected) { clearInterval(cdTimer); return; }
      b.disabled = cd > 0; b.textContent = cd > 0 ? 'Kirim ulang kode (' + cd + ' dtk)' : 'Kirim ulang kode';
    };
    const startCooldown = (sec = 60) => {
      cd = sec; clearInterval(cdTimer); tickResend();
      cdTimer = setInterval(() => { cd = Math.max(0, cd - 1); tickResend(); if (cd <= 0) clearInterval(cdTimer); }, 1000);
    };
    const link = (id, text, extra = '') => '<button type="button" class="rt-supa-link" id="' + id + '" ' + extra + '>' + text + '</button>';

    const TITLES = {
      login: ['Masuk', 'Selamat datang kembali di RYNTAX Tools'],
      register: ['Buat Akun', 'Bergabunglah untuk membuka ruang kerja amanmu'],
      google: ['Lanjutkan dengan Google', 'Kami kirim kode verifikasi ke Gmail kamu'],
      reset: ['Atur Ulang Sandi', 'Kami kirim tautan reset ke email akunmu'],
      otp: ['Verifikasi Email', 'Masukkan kode yang kami kirim ke Gmail'],
      newpassword: ['Buat Sandi Baru', 'Sandi baru harus tepat 8 karakter']
    };
    const LABELS = { login: 'Masuk', register: 'Buat Akun', google: 'Kirim kode ke Gmail', reset: 'Kirim tautan reset', otp: 'Verifikasi & lanjutkan', newpassword: 'Simpan sandi baru' };

    const render = () => {
      $('#rt-supa-title').textContent = TITLES[currentMode][0];
      $('#rt-supa-sub').textContent = TITLES[currentMode][1];
      $('#rt-supa-label').textContent = LABELS[currentMode];
      const showAlt = currentMode === 'login' || currentMode === 'register';
      $('#rt-supa-or').hidden = !showAlt; $('#rt-supa-google').hidden = !showAlt;
      foot.innerHTML =
        currentMode === 'login' ? 'Belum punya akun? ' + link('rt-go-register', 'Daftar') + link('rt-go-reset', 'Lupa sandi?')
        : currentMode === 'register' ? 'Sudah punya akun? ' + link('rt-go-login', 'Masuk')
        : currentMode === 'otp' ? link('rt-supa-resend', 'Kirim ulang kode', 'disabled') + link('rt-supa-back', 'Ganti email')
        : currentMode === 'newpassword' ? '' : link('rt-go-login', 'Kembali ke Masuk');
      fields.innerHTML =
        currentMode === 'register'
          ? '<div class="rt-supa-row">' +
              field('rt-supa-name', 'Nama lengkap', 'text', 'Alex Johnson', 'name', 'fa-user') +
              field('rt-supa-user', 'Username', 'text', 'alex_j', 'username', 'fa-at', 'autocapitalize="none" spellcheck="false" maxlength="20"') +
            '</div>' +
            field('rt-supa-email', 'Alamat Gmail', 'email', 'nama@gmail.com', 'email', 'fa-envelope', 'inputmode="email" autocapitalize="none"') +
            '<div class="rt-supa-row">' +
              field('rt-supa-password', 'Kata sandi', 'password', '8 karakter', 'new-password', 'fa-lock', pwx) +
              field('rt-supa-confirm', 'Ulangi sandi', 'password', '8 karakter', 'new-password', 'fa-lock', pwx) +
            '</div>' +
            '<label class="rt-supa-terms"><input type="checkbox" id="rt-supa-agree"><span>Saya setuju dengan <b>Syarat</b> &amp; <b>Kebijakan Privasi</b></span></label>'
        : currentMode === 'otp'
          ? '<p class="rt-supa-otp-note">Masukkan kode yang dikirim ke <b>' + escapeHtml(pendingEmail) + '</b>. Cek juga folder Spam.</p>' +
            '<div class="rt-supa-input rt-supa-otpbox"><input id="rt-supa-otp" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="one-time-code" placeholder="••••••" aria-label="Kode verifikasi"></div>'
        : currentMode === 'google'
          ? field('rt-supa-email', 'Alamat Gmail', 'email', 'nama@gmail.com', 'email', 'fa-envelope', 'inputmode="email" autocapitalize="none"')
        : currentMode === 'reset'
          ? field('rt-supa-email', 'Email akun', 'email', 'nama@gmail.com', 'email', 'fa-envelope', 'inputmode="email" autocapitalize="none"')
        : currentMode === 'newpassword'
          ? field('rt-supa-password', 'Kata sandi baru', 'password', '8 karakter', 'new-password', 'fa-lock', pwx) +
            field('rt-supa-confirm', 'Ulangi sandi baru', 'password', '8 karakter', 'new-password', 'fa-lock', pwx)
          : field('rt-supa-email', 'Alamat email', 'email', 'nama@gmail.com', 'email', 'fa-envelope', 'inputmode="email" autocapitalize="none"') +
            field('rt-supa-password', 'Kata sandi', 'password', 'Masukkan kata sandi', 'current-password', 'fa-lock');
      message('');
      const first = fields.querySelector('input'); if (first && matchMedia('(pointer:fine)').matches) first.focus();
      const otp = $('#rt-supa-otp'); if (otp) { otp.focus(); otp.addEventListener('input', () => { otp.value = otp.value.replace(/\D/g, '').slice(0, 8); }); }
    };
    const go = m => { currentMode = m; render(); };

    foot.addEventListener('click', async e => {
      const id = e.target.closest('button')?.id;
      if (id === 'rt-go-register') go('register');
      else if (id === 'rt-go-login') go('login');
      else if (id === 'rt-go-reset') go('reset');
      else if (id === 'rt-supa-back') go(backMode);
      else if (id === 'rt-supa-resend') {
        if (cd > 0) return;
        const b = e.target.closest('button'); b.disabled = true;
        try {
          if (otpKind === 'email') await auth.startGmailCode(pendingEmail); else await auth.resendSignupOtp(pendingEmail);
          message('Kode baru sudah dikirim. Periksa Inbox dan folder Spam.', true); startCooldown(60);
        } catch (er) { message(errorText(er)); b.disabled = false; }
      }
    });
    $('#rt-supa-google').onclick = () => go('google');
    $('#rt-supa-close').onclick = () => RT.closeModal();
    fields.addEventListener('click', e => {
      const eye = e.target.closest('[data-eye]'); if (!eye) return;
      const inp = $('#' + eye.dataset.eye); const show = inp.type === 'password'; inp.type = show ? 'text' : 'password';
      eye.querySelector('i').className = 'fas ' + (show ? 'fa-eye-slash' : 'fa-eye');
    });

    form.onsubmit = async e => {
      e.preventDefault(); busy(true); message('Memproses…', true);
      const v = id => ($('#' + id) ? $('#' + id).value : '');
      try {
        if (currentMode === 'login') {
          if (!v('rt-supa-email').trim() || !v('rt-supa-password')) throw new Error('Isi email dan kata sandi.');
          await auth.login(v('rt-supa-email'), v('rt-supa-password'));
          done();
        } else if (currentMode === 'register') {
          if (!$('#rt-supa-agree').checked) throw new Error('Centang persetujuan Syarat & Kebijakan Privasi.');
          const email = emailNorm(v('rt-supa-email'));
          const r = await auth.register(v('rt-supa-user'), v('rt-supa-name'), email, v('rt-supa-password'), v('rt-supa-confirm'));
          if (r.confirmationRequired) { pendingEmail = email; otpKind = 'signup'; backMode = 'register'; go('otp'); startCooldown(60); message('Kode verifikasi dikirim ke Gmail kamu.', true); }
          else done();
        } else if (currentMode === 'google') {
          const email = emailNorm(v('rt-supa-email'));
          await auth.startGmailCode(email);
          pendingEmail = email; otpKind = 'email'; backMode = 'google'; go('otp'); startCooldown(60); message('Kode verifikasi dikirim ke Gmail kamu.', true);
        } else if (currentMode === 'otp') {
          const code = v('rt-supa-otp').trim();
          if (!/^\d{6,8}$/.test(code)) throw new Error('Masukkan kode verifikasi yang diterima di Gmail.');
          if (otpKind === 'email') await auth.verifyGmailCode(pendingEmail, code); else await auth.verifySignupOtp(pendingEmail, code);
          try { RT.notif?.push?.('social', 'Email berhasil diverifikasi', 'Akun RYNTAX Anda sudah aktif.'); } catch {}
          done();
        } else if (currentMode === 'reset') {
          const email = emailNorm(v('rt-supa-email'));
          if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Masukkan alamat email yang valid.');
          await auth.resetPassword(email);
          message('Jika email terdaftar, tautan reset sudah dikirim. Cek Inbox dan Spam.', true);
        } else {
          const pw = v('rt-supa-password');
          if (pw !== v('rt-supa-confirm')) throw new Error('Konfirmasi kata sandi tidak sama.');
          await auth.updatePassword(pw); RT.closeModal();
          try { RT.notif?.push?.('social', 'Kata sandi diperbarui', 'Gunakan kata sandi baru saat masuk berikutnya.'); } catch {}
        }
      } catch (err) { message(errorText(err)); }
      finally { busy(false); }
    };
    render(); return modal;
  };

  sb.auth.onAuthStateChange((event, session) => {
    // Run Supabase queries outside the auth callback to avoid auth-lock deadlocks.
    if (event === 'PASSWORD_RECOVERY') { setTimeout(() => window.RT?.authModal?.('newpassword'), 0); }
    Promise.resolve().then(async () => {
      auth.session = session ? { uid: session.user.id, at: Date.now() } : null;
      await ensureProfile(session?.user || null);
      auth.users = readProfiles(); authReady = true;
      dispatchAuth(session ? 'session' : 'signed-out');
    }).catch(err => console.warn('[RYNTAX Auth] Session sync:', err));
  });
  const { data: { session } } = await sb.auth.getSession();
  await ensureProfile(session?.user || null);
  auth.session = session ? { uid: session.user.id, at: Date.now() } : null;
  auth.users = readProfiles(); authReady = true;
  dispatchAuth(session ? 'session' : 'signed-out');
  window.RYNTAX_AUTH_READY = true;
}
