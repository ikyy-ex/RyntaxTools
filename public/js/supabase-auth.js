/* RYNTAX Tools — Supabase Auth (Google OAuth + email/password + email OTP) */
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
  /* Nama dan username yang tersimpan di server didahulukan, agar perubahan tidak tertimpa di perangkat lain */
  let row = null;
  try { row = (await sb.from('profiles').select('username,display_name').eq('id', user.id).maybeSingle()).data; } catch (e) { }
  const profile = {
    id: user.id,
    username: row?.username || old.username || usernameFrom(user),
    displayName: row?.display_name || old.displayName || clean(meta.display_name || meta.full_name || meta.name || user.email?.split('@')[0] || 'Pengguna'),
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
  // ---- Masuk dengan Google (OAuth asli: pemilih akun Google -> persetujuan -> kembali ke aplikasi) ----
  // Web  : redirect satu halaman, sesi dibaca otomatis (detectSessionInUrl).
  // APK  : Google menolak login di WebView, jadi URL dibuka di browser sistem (PKCE) dan hasilnya
  //        kembali lewat deep link  <appId>://auth-callback  yang diteruskan MainActivity ke __rxAuthDeepLink().
  const APP_SCHEME = 'id.my.ryntaxtools.app';
  const OAUTH_KEY = 'rx-oauth-pkce';
  const isNative = () => { try { const C = window.Capacitor; return !!(C && (C.isNativePlatform ? C.isNativePlatform() : (C.getPlatform && C.getPlatform() !== 'web'))); } catch { return false; } };
  let sbOauth = null;
  const oauthClient = () => sbOauth || (sbOauth = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { flowType: 'pkce', storageKey: OAUTH_KEY, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false }
  }));
  const clearOauthStore = () => { try { localStorage.removeItem(OAUTH_KEY); localStorage.removeItem(OAUTH_KEY + '-code-verifier'); } catch {} };
  const oauthDone = (ok, message) => { window.__rxOauthBusy = false; try { window.dispatchEvent(new CustomEvent('rx:oauth-done', { detail: { ok, message } })); } catch {} };
  const oauthToast = m => { try { window.Util?.toast ? window.Util.toast(m) : window.RT?.notif?.push?.('social', 'Login Google', m); } catch {} };
  auth.googleSignIn = async () => {
    try { localStorage.setItem('rx-keep', '1'); localStorage.setItem('rx-oauth-pending', '1'); } catch {}
    const queryParams = { prompt: 'select_account' };
    if (isNative()) {
      const { data, error } = await oauthClient().auth.signInWithOAuth({
        provider: 'google', options: { redirectTo: APP_SCHEME + '://auth-callback', skipBrowserRedirect: true, queryParams }
      });
      if (error || !data?.url) throw new Error(errorText(error || { message: 'Gagal membuka login Google.' }));
      /* Tab dalam aplikasi (Chrome Custom Tab lewat @capacitor/browser): login Google tampil seperti jendela di atas aplikasi,
         tidak melempar pengguna ke aplikasi Google/Chrome. Hasilnya tetap kembali lewat deep link. APK lama tanpa plugin -> cara lama. */
      try {
        const B = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Browser;
        if (B && B.open) { await B.open({ url: data.url }); return { native: true }; }
      } catch {}
      window.location.href = data.url;   // cadangan: Capacitor membuka URL luar di browser sistem
      return { native: true };
    }
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams } });
    if (error) throw new Error(errorText(error));
    return { native: false };
  };
  window.__rxAuthDeepLink = url => {
    let u; try { u = new URL(url); } catch { return false; }
    if (u.protocol !== APP_SCHEME + ':') return false;
    (async () => {
      window.__rxOauthBusy = true;
      try {
        const q = new URLSearchParams(u.search), h = new URLSearchParams((u.hash || '').replace(/^#/, ''));
        const err = q.get('error_description') || h.get('error_description') || q.get('error') || h.get('error');
        if (err) throw new Error(/access_denied/i.test(err) ? 'Login Google dibatalkan.' : err.replace(/\+/g, ' '));
        const code = q.get('code');
        if (!code) throw new Error('Respons login Google tidak lengkap. Coba lagi.');
        const { data, error } = await oauthClient().auth.exchangeCodeForSession(code);
        if (error || !data?.session) throw new Error(errorText(error || { message: 'Gagal menyelesaikan login Google.' }));
        const { error: e2 } = await sb.auth.setSession({ access_token: data.session.access_token, refresh_token: data.session.refresh_token });
        if (e2) throw new Error(errorText(e2));
        clearOauthStore();   // jangan signOut klien ini: sesi server yang sama kini dipakai klien utama
        oauthDone(true);
      } catch (e) { clearOauthStore(); try { localStorage.removeItem('rx-oauth-pending'); } catch {} oauthToast(e.message || 'Login Google gagal.'); oauthDone(false, e.message); }
    })();
    return true;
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
    try { window.dispatchEvent(new CustomEvent('rt:profile-updated')); } catch (e) { }
  };

  // Modal Masuk / Daftar / Lanjutkan dengan Google (kode Gmail) / Lupa sandi.
  const GOOGLE_SVG = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
  const LOGO_SRC = 'img/logo-mark.png?v=20261211-lg2';
  /* Kolase fitur di layar sambutan (nama = menu yang benar-benar ada di RyntaxTools) */
  const WELCOME_COLS = [
    [['fa-download', 'Downloader', '#666a70', 150], ['fa-wand-magic-sparkles', 'Ryntax AI', '#7a7e84', 120], ['fa-gamepad', 'Games', '#7f8389', 170], ['fa-music', 'Music', '#a9adb1', 125]],
    [['fa-toolbox', 'Tools Center', '#84888e', 135], ['fa-comments', 'Komunitas', '#73777d', 165], ['fa-cloud-arrow-up', 'Ryntax Cloud', '#82868b', 120], ['fa-store', 'Toko Koin', '#b1b5b9', 150]],
    [['fa-code', 'Get Code HTML', '#84888e', 160], ['fa-qrcode', 'QR Code', '#91959a', 120], ['fa-heart', 'Favorit', '#75797f', 145], ['fa-clock-rotate-left', 'Riwayat', '#888c92', 130]]
  ];
  const welcomeTile = t => '<div class="rxw-tile" style="--c:' + t[2] + ';--h:' + t[3] + 'px"><span class="rxw-ic"><i class="fas ' + t[0] + '"></i></span><b>' + t[1] + '</b><u></u><u></u></div>';
  /* Layar sambutan setelah masuk / daftar (seperti layar "Beautiful UI. Ready to build." di video) */
  const showWelcome = (kind, onGo) => {
    document.getElementById('rx-welcome')?.remove();
    const p = currentProfile || {};
    const first = clean(p.displayName || p.username || 'Pengguna').split(/\s+/)[0];
    const cols = WELCOME_COLS.map(c => { const set = '<div class="rxw-set">' + c.map(welcomeTile).join('') + '</div>'; return '<div class="rxw-col">' + set + set + '</div>'; }).join('');
    const el = document.createElement('div');
    el.id = 'rx-welcome'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Selamat datang di RyntaxTools');
    el.innerHTML =
      '<div class="rxw-collage" aria-hidden="true">' + cols + '</div><div class="rxw-shade"></div>' +
      '<div class="rxw-body">' +
        '<div class="rxw-kick"><i class="fas fa-circle-check"></i><span>' + (kind === 'register' ? 'Akun berhasil dibuat' : 'Berhasil masuk') + '</span></div>' +
        '<h2>Semua tools.<br>Siap dipakai.</h2>' +
        '<p>Halo, <b style="color:#fff">' + escapeHtml(first) + '</b>! Downloader, AI, game, musik, dan komunitas ada dalam satu tempat — tinggal pilih dan mulai.</p>' +
        '<button type="button" class="rxw-go" id="rxw-go">Mulai Sekarang<i class="fas fa-arrow-right" aria-hidden="true"></i></button>' +
        '<div class="rxw-foot">Tools · Game · Ryntax AI · Komunitas</div>' +
      '</div>';
    document.body.appendChild(el);
    const btn = el.querySelector('#rxw-go'); try { btn.focus({ preventScroll: true }); } catch {}
    let gone = false;
    btn.onclick = () => {
      if (gone) return; gone = true; el.classList.add('out');
      setTimeout(() => { el.remove(); try { onGo(); } catch (err) { console.warn('[RYNTAX Auth] setelah sambutan:', err); } }, 460);
    };
  };
  /* "Tetap masuk": bila tidak dicentang, sesi berakhir saat tab/browser ditutup (dicek di bagian bawah file ini) */
  const setKeep = on => { try { if (on) localStorage.setItem('rx-keep', '1'); else { localStorage.setItem('rx-keep', '0'); sessionStorage.setItem('rx-sess', '1'); } } catch {} };

  /* Petir latar (seperti di video): kilat bercabang jatuh dari atas ke arah logo, berkedip, lalu hilang.
     Digambar di kanvas .ra-bolt; berhenti sendiri saat form ditutup. Dimatikan bila pengguna memilih "kurangi gerakan". */
  const startLightning = root => {
    const cv = root && root.querySelector('.ra-bolt');
    if (!cv || !cv.getContext || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let W = 0, H = 0, bolts = [], flash = 0, next = performance.now() + 650, again = 0, raf = 0;
    const fit = () => {
      const w = root.clientWidth, h = root.clientHeight; if (!w || !h) return;
      W = w; H = h; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit(); try { new ResizeObserver(fit).observe(root); } catch (e) { addEventListener('resize', fit); }
    const rnd = (a, b) => a + Math.random() * (b - a);
    const make = () => {
      const top = root.querySelector('.ra-top');
      const yEnd = top ? Math.max(120, top.offsetTop + top.offsetHeight * rnd(.55, .95)) : H * .4;
      const x0 = W * rnd(.18, .82), pts = [[x0, -6]]; let x = x0, y = -6;
      while (y < yEnd) { y += rnd(9, 24); x += rnd(-22, 22); pts.push([x, y]); }
      const branches = [];
      pts.forEach((p, i) => {
        if (i < 2 || i > pts.length - 2 || Math.random() > .26) return;
        const dir = Math.random() < .5 ? -1 : 1, b = [[p[0], p[1]]]; let bx = p[0], by = p[1];
        for (let k = 0, n = 3 + Math.floor(Math.random() * 4); k < n; k++) { bx += dir * rnd(6, 16); by += rnd(7, 18); b.push([bx, by]); }
        branches.push(b);
      });
      return { pts, branches, born: performance.now(), life: rnd(420, 700), ph: rnd(0, 6) };
    };
    const path = pts => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); };
    const draw = (b, a) => {
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.shadowColor = '#787c82'; ctx.shadowBlur = 22;
      ctx.strokeStyle = 'rgba(156,160,165,' + (a * .55) + ')'; ctx.lineWidth = 5; path(b.pts); ctx.stroke();
      ctx.shadowBlur = 10; ctx.strokeStyle = 'rgba(229,231,233,' + a + ')'; ctx.lineWidth = 1.9; path(b.pts); ctx.stroke();
      ctx.lineWidth = 1.1; ctx.strokeStyle = 'rgba(229,231,233,' + (a * .75) + ')';
      b.branches.forEach(br => { path(br); ctx.stroke(); });
      ctx.shadowBlur = 0;
    };
    const frame = t => {
      if (!cv.isConnected) return;
      raf = requestAnimationFrame(frame);
      if (document.hidden || !W) return;
      if (t >= next) { bolts.push(make()); flash = 1; next = t + rnd(2400, 5200); if (Math.random() < .45) again = t + 140; }
      if (again && t >= again) { bolts.push(make()); flash = Math.max(flash, .7); again = 0; }
      ctx.clearRect(0, 0, W, H);
      if (flash > .01) {
        const g = ctx.createRadialGradient(W / 2, H * .22, 0, W / 2, H * .22, Math.max(W, H) * .7);
        g.addColorStop(0, 'rgba(166,170,175,' + (flash * .26) + ')'); g.addColorStop(1, 'rgba(166,170,175,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); flash *= .9;
      }
      bolts = bolts.filter(b => t - b.born < b.life);
      bolts.forEach(b => { const k = (t - b.born) / b.life; draw(b, Math.max(0, (1 - k) * (.62 + .38 * Math.sin(k * 40 + b.ph)))); });
    };
    raf = requestAnimationFrame(frame);
  };

  // Modal Masuk / Daftar / Lanjutkan dengan Google (kode Gmail) / Lupa sandi — gaya "Welcome back" dari video referensi.
  window.RT.authModal = function (mode) {
    const modal = RT.modal(
      '<div class="rt-supa-auth rx-auth">' +
        '<canvas class="ra-bolt" aria-hidden="true"></canvas>' +
        '<button type="button" class="rt-supa-close" id="rt-supa-close" aria-label="Tutup"><i class="fas fa-xmark"></i></button>' +
        '<div class="ra-top">' +
          '<div class="rx-brand"><img src="' + LOGO_SRC + '" alt="" draggable="false"><span>Ryntax<i>Tools</i></span></div>' +
          '<div class="rt-supa-head"><h3 id="rt-supa-title"></h3><p id="rt-supa-sub"></p></div>' +
        '</div>' +
        '<div class="rx-sheet" id="rx-sheet">' +
          '<div class="rx-tabs" id="rx-tabs" role="tablist"><i class="ra-pill"></i><button type="button" role="tab" data-tab="login">Masuk</button><button type="button" role="tab" data-tab="register">Daftar</button></div>' +
          '<form id="rt-supa-form" novalidate><div id="rt-supa-fields"></div>' +
            '<button class="rt-supa-submit" id="rt-supa-submit" type="submit"><span class="rt-supa-spin" aria-hidden="true"></span><span id="rt-supa-label"></span></button>' +
            '<p id="rt-supa-msg" role="status" aria-live="polite"></p></form>' +
          '<div class="rt-supa-or" id="rt-supa-or"><span>atau lanjutkan dengan</span></div>' +
          '<button type="button" class="rt-supa-google" id="rt-supa-google">' + GOOGLE_SVG + '<span>Lanjutkan dengan Google</span></button>' +
          '<div class="rt-supa-foot" id="rt-supa-foot"></div>' +
        '</div>' +
      '</div>');
    const $ = (s, root = modal) => root.querySelector(s);
    const shake = () => { const sh = document.querySelector('.rx-auth .rx-sheet'); if (sh && sh.animate) sh.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 420, easing: 'ease' }); };
    /* Tap di luar kartu TIDAK menutup modal (hanya tombol ✕). Kartu bergetar halus sebagai penanda. */
    if (!modal._rtKeepAuth) {
      modal._rtKeepAuth = true;
      modal.addEventListener('click', e => {
        const bd = e.target;
        if (!bd.classList || !bd.classList.contains('rt-modal-backdrop') || !bd.querySelector('.rx-auth')) return;
        e.stopPropagation();
        shake();
      }, true);
    }
    const fields = $('#rt-supa-fields'), form = $('#rt-supa-form'), msg = $('#rt-supa-msg'), submit = $('#rt-supa-submit'), foot = $('#rt-supa-foot');
    let currentMode = ['register', 'reset', 'newpassword', 'google'].includes(mode) ? mode : 'login';
    let pendingEmail = '', otpKind = 'signup', backMode = 'register', cd = 0, cdTimer = null;

    const field = (id, ph, type, ac, icon, extra = '') =>
      '<div class="ra-f" data-f="' + id + '"><div class="rt-supa-input"><i class="fas ' + icon + '" aria-hidden="true"></i>' +
      '<input id="' + id + '" type="' + type + '" placeholder="' + ph + '" aria-label="' + ph + '" autocomplete="' + ac + '" ' + extra + '>' +
      (type === 'password' ? '<button type="button" class="rt-supa-eye" data-eye="' + id + '" aria-label="Tampilkan sandi"><i class="fas fa-eye"></i></button>' : '') +
      '</div><small class="rx-err" role="alert"></small></div>';
    const pwx = 'maxlength="8" minlength="8"';
    const message = (text, good = false) => { msg.textContent = text; msg.className = good ? 'good' : ''; };
    const busy = on => { submit.disabled = on; submit.classList.toggle('loading', on); };
    const finishAuth = () => {
      if (RT._afterAuth) RT._afterAuth();
      else { RT.closeModal(); if (RT._authReturn) { const d = RT._authReturn; RT._authReturn = null; RT.nav.go(d); } else RT.profile?.render?.(); }
    };
    const done = kind => showWelcome(kind, finishAuth);   // sambutan dulu, lanjut setelah "Mulai Sekarang"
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
      login: ['Selamat datang kembali.', 'Lanjutkan dari tempat terakhirmu — tools favoritmu sudah menunggu.'],
      register: ['Buat akunmu.', 'Gabung sekarang dan buka semua tools, game, dan AI.'],
      google: ['Lanjutkan dengan Google', 'Kami kirim kode verifikasi ke Gmail kamu'],
      reset: ['Atur ulang sandi.', 'Kami kirim tautan reset ke email akunmu'],
      otp: ['Verifikasi email.', 'Masukkan kode yang kami kirim ke Gmail'],
      newpassword: ['Buat sandi baru.', 'Sandi baru harus tepat 8 karakter']
    };
    const LABELS = { login: 'Masuk', register: 'Buat Akun', google: 'Kirim kode ke Gmail', reset: 'Kirim tautan reset', otp: 'Verifikasi & lanjutkan', newpassword: 'Simpan sandi baru' };

    const render = () => {
      $('#rt-supa-title').textContent = TITLES[currentMode][0];
      $('#rt-supa-sub').textContent = TITLES[currentMode][1];
      $('#rt-supa-label').textContent = LABELS[currentMode];
      const isTab = currentMode === 'login' || currentMode === 'register', tabs = $('#rx-tabs');
      tabs.hidden = !isTab;
      if (isTab) { tabs.dataset.on = currentMode; tabs.querySelectorAll('button').forEach(b => { const on = b.dataset.tab === currentMode; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); }); }
      $('#rt-supa-or').hidden = !isTab; $('#rt-supa-google').hidden = !isTab;
      foot.innerHTML =
        currentMode === 'login' ? '<span>Baru di RyntaxTools?</span>' + link('rt-go-register', 'Buat akun')
        : currentMode === 'register' ? '<span>Sudah punya akun?</span>' + link('rt-go-login', 'Masuk')
        : currentMode === 'otp' ? link('rt-supa-resend', 'Kirim ulang kode', 'disabled') + link('rt-supa-back', 'Ganti email')
        : currentMode === 'newpassword' ? '' : link('rt-go-login', 'Kembali ke Masuk');
      fields.innerHTML =
        currentMode === 'register'
          ? '<div class="rt-supa-row">' +
              field('rt-supa-name', 'Nama lengkap', 'text', 'name', 'fa-user') +
              field('rt-supa-user', 'Username', 'text', 'username', 'fa-at', 'autocapitalize="none" spellcheck="false" maxlength="20"') +
            '</div>' +
            field('rt-supa-email', 'Alamat Gmail', 'email', 'email', 'fa-envelope', 'inputmode="email" autocapitalize="none"') +
            '<div class="rt-supa-row">' +
              field('rt-supa-password', 'Sandi (8 karakter)', 'password', 'new-password', 'fa-lock', pwx) +
              field('rt-supa-confirm', 'Ulangi sandi', 'password', 'new-password', 'fa-lock', pwx) +
            '</div>' +
            '<div class="ra-f rx-agree" data-f="rt-supa-agree"><label class="rx-chk"><input type="checkbox" id="rt-supa-agree"><span>Saya setuju dengan <b>Syarat</b> &amp; <b>Kebijakan Privasi</b></span></label><small class="rx-err" role="alert"></small></div>'
        : currentMode === 'otp'
          ? '<p class="rt-supa-otp-note">Masukkan kode yang dikirim ke <b>' + escapeHtml(pendingEmail) + '</b>. Cek juga folder Spam.</p>' +
            '<div class="ra-f" data-f="rt-supa-otp"><div class="rt-supa-input rt-supa-otpbox"><input id="rt-supa-otp" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="6" minlength="6" autocomplete="one-time-code" placeholder="••••••" aria-label="Kode verifikasi"></div><small class="rx-err" role="alert"></small></div>'
        : currentMode === 'google'
          ? field('rt-supa-email', 'Alamat Gmail', 'email', 'email', 'fa-envelope', 'inputmode="email" autocapitalize="none"')
        : currentMode === 'reset'
          ? field('rt-supa-email', 'Email akun', 'email', 'email', 'fa-envelope', 'inputmode="email" autocapitalize="none"')
        : currentMode === 'newpassword'
          ? field('rt-supa-password', 'Kata sandi baru', 'password', 'new-password', 'fa-lock', pwx) +
            field('rt-supa-confirm', 'Ulangi sandi baru', 'password', 'new-password', 'fa-lock', pwx)
          : field('rt-supa-email', 'Alamat email', 'email', 'email', 'fa-envelope', 'inputmode="email" autocapitalize="none"') +
            field('rt-supa-password', 'Kata sandi', 'password', 'current-password', 'fa-lock') +
            '<div class="rx-opts"><label class="rx-chk"><input type="checkbox" id="rt-supa-keep" checked><span>Tetap masuk</span></label>' + link('rt-go-reset', 'Lupa sandi?') + '</div>';
      message('');
      const first = fields.querySelector('input:not([type=checkbox])'); if (first && matchMedia('(pointer:fine)').matches) first.focus();
      const otp = $('#rt-supa-otp'); if (otp) { otp.focus(); otp.addEventListener('input', () => { otp.value = otp.value.replace(/\D/g, '').slice(0, 6); }); }
    };

    /* Galat per kolom (kolom merah + pesan kecil di bawahnya, seperti di video) */
    const v = id => ($('#' + id) ? $('#' + id).value : '');
    const setErr = (id, text) => {
      const w = fields.querySelector('[data-f="' + id + '"]'); if (!w) return;
      w.classList.toggle('err', !!text); const s = w.querySelector('.rx-err'); if (s) s.textContent = text || '';
    };
    const clearErrs = () => fields.querySelectorAll('[data-f]').forEach(w => { w.classList.remove('err'); const s = w.querySelector('.rx-err'); if (s) s.textContent = ''; });
    fields.addEventListener('input', e => { const w = e.target.closest && e.target.closest('[data-f]'); if (w && w.classList.contains('err')) setErr(w.dataset.f, ''); });
    const validate = () => {
      clearErrs(); let bad = null; const bump = (id, t) => { setErr(id, t); if (!bad) bad = id; };
      const email = emailNorm(v('rt-supa-email')), pw = v('rt-supa-password'), pw2 = v('rt-supa-confirm');
      if (currentMode === 'login') {
        if (!email) bump('rt-supa-email', 'Masukkan alamat email.'); else if (!/^\S+@\S+\.\S+$/.test(email)) bump('rt-supa-email', 'Alamat email tidak valid.');
        if (!pw) bump('rt-supa-password', 'Masukkan kata sandi.');
      } else if (currentMode === 'register') {
        if (!clean(v('rt-supa-name'))) bump('rt-supa-name', 'Masukkan nama lengkap.');
        if (!USERNAME.test(clean(v('rt-supa-user')).toLowerCase().replace(/^@/, ''))) bump('rt-supa-user', '3-20 karakter: huruf kecil, angka, titik, atau _.');
        if (!email) bump('rt-supa-email', 'Masukkan alamat Gmail.'); else if (!GMAIL.test(email)) bump('rt-supa-email', 'Gunakan alamat Gmail yang valid.');
        if (pw.length !== PW_LEN) bump('rt-supa-password', 'Sandi harus tepat ' + PW_LEN + ' karakter.');
        if (!pw2) bump('rt-supa-confirm', 'Ulangi kata sandi.'); else if (pw2 !== pw) bump('rt-supa-confirm', 'Konfirmasi sandi tidak sama.');
        if (!$('#rt-supa-agree').checked) bump('rt-supa-agree', 'Centang persetujuan untuk melanjutkan.');
      } else if (currentMode === 'google') {
        if (!email) bump('rt-supa-email', 'Masukkan alamat Gmail.'); else if (!GMAIL.test(email)) bump('rt-supa-email', 'Gunakan alamat Gmail yang valid.');
      } else if (currentMode === 'reset') {
        if (!/^\S+@\S+\.\S+$/.test(email)) bump('rt-supa-email', 'Masukkan alamat email yang valid.');
      } else if (currentMode === 'otp') {
        if (!/^\d{6}$/.test(v('rt-supa-otp').trim())) bump('rt-supa-otp', 'Masukkan kode verifikasi dari Gmail.');
      } else {
        if (pw.length !== PW_LEN) bump('rt-supa-password', 'Sandi harus tepat ' + PW_LEN + ' karakter.');
        if (pw2 !== pw) bump('rt-supa-confirm', 'Konfirmasi sandi tidak sama.');
      }
      if (bad) { message(''); const t = $('#' + bad); if (t && t.type !== 'checkbox') t.focus(); }
      return !bad;
    };

    /* Tombol kembali (HP/browser): dari Daftar/OTP/Lupa sandi -> kembali ke Masuk. Di layar Masuk tidak menutup form
       dan tidak pernah memperlihatkan halaman tools di belakangnya (kartu hanya bergetar). */
    let pushed = false, ignorePop = false;
    const nudge = shake;
    const pushMode = () => { if (!pushed) { try { history.pushState({ rxAuth: 1 }, ''); pushed = true; } catch (e) { } } };
    const popMode = () => { if (pushed) { pushed = false; ignorePop = true; try { history.back(); } catch (e) { } setTimeout(() => { ignorePop = false; }, 500); } };
    const onPop = () => {
      if (!$('.rx-auth')) { removeEventListener('popstate', onPop); return; }
      if (ignorePop) { ignorePop = false; return; }
      pushed = false;
      if (currentMode !== 'login') go('login', true); else nudge();
    };
    addEventListener('popstate', onPop);
    window.__rxAuthBack = () => {
      if (!$('.rx-auth')) return 'none';
      if (currentMode !== 'login') { popMode(); go('login', true); return 'handled'; }
      return 'root';
    };

    /* Pergantian layar (Masuk <-> Daftar, dst.): isi memudar+blur -> tinggi kartu beranimasi -> isi baru naik */
    let fxBusy = false;
    const reduceMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const go = (m, fx) => {
      if (fxBusy) return;
      if (m === 'login') popMode(); else pushMode();
      const root = $('.rx-auth'), sheet = $('#rx-sheet');
      if (!fx || !root || !sheet || reduceMotion()) { currentMode = m; render(); return; }
      fxBusy = true;
      const h0 = sheet.offsetHeight;
      sheet.style.height = h0 + 'px'; sheet.classList.add('rx-lock'); root.classList.add('rx-out');
      setTimeout(() => {
        currentMode = m; render();
        sheet.style.height = 'auto'; const h1 = sheet.offsetHeight; sheet.style.height = h0 + 'px'; void sheet.offsetHeight; sheet.style.height = h1 + 'px';
        root.classList.remove('rx-out'); root.classList.add('rx-in');
      }, 220);
      setTimeout(() => { sheet.style.height = ''; sheet.classList.remove('rx-lock'); root.classList.remove('rx-in'); fxBusy = false; }, 800);
    };

    $('.rx-auth').addEventListener('click', async e => {   // pada kartu (bukan #rt-modal-root) agar tidak menumpuk tiap modal dibuka
      const b = e.target.closest && e.target.closest('button'); if (!b) return;
      const id = b.id;
      if (b.dataset.tab) { if (b.dataset.tab !== currentMode) go(b.dataset.tab, true); }
      else if (id === 'rt-go-register') go('register', true);
      else if (id === 'rt-go-login') go('login', true);
      else if (id === 'rt-go-reset') go('reset', true);
      else if (id === 'rt-supa-back') go(backMode, true);
      else if (id === 'rt-supa-resend') {
        if (cd > 0) return;
        b.disabled = true;
        try {
          if (otpKind === 'email') await auth.startGmailCode(pendingEmail); else await auth.resendSignupOtp(pendingEmail);
          message('Kode baru sudah dikirim. Periksa Inbox dan folder Spam.', true); startCooldown(60);
        } catch (er) { message(errorText(er)); b.disabled = false; }
      }
    });
    $('#rt-supa-google').onclick = async () => {
      busy(true); message('Membuka Google...', true);
      try { await auth.googleSignIn(); } catch (err) { message(errorText(err)); busy(false); }
      setTimeout(() => { if (document.body.contains(submit)) { busy(false); message(''); } }, 4000);
    };
    $('#rt-supa-close').onclick = () => RT.closeModal();
    fields.addEventListener('click', e => {
      const eye = e.target.closest('[data-eye]'); if (!eye) return;
      const inp = $('#' + eye.dataset.eye); const show = inp.type === 'password'; inp.type = show ? 'text' : 'password';
      eye.querySelector('i').className = 'fas ' + (show ? 'fa-eye-slash' : 'fa-eye');
    });

    form.onsubmit = async e => {
      e.preventDefault();
      if (!validate()) return;
      busy(true); message('');
      try {
        if (currentMode === 'login') {
          await auth.login(v('rt-supa-email'), v('rt-supa-password'));
          setKeep($('#rt-supa-keep') ? $('#rt-supa-keep').checked : true);
          done('login');
        } else if (currentMode === 'register') {
          const email = emailNorm(v('rt-supa-email'));
          const r = await auth.register(v('rt-supa-user'), v('rt-supa-name'), email, v('rt-supa-password'), v('rt-supa-confirm'));
          if (r.confirmationRequired) { pendingEmail = email; otpKind = 'signup'; backMode = 'register'; go('otp'); startCooldown(60); message('Kode verifikasi dikirim ke Gmail kamu.', true); }
          else { setKeep(true); done('register'); }
        } else if (currentMode === 'google') {
          const email = emailNorm(v('rt-supa-email'));
          await auth.startGmailCode(email);
          pendingEmail = email; otpKind = 'email'; backMode = 'google'; go('otp'); startCooldown(60); message('Kode verifikasi dikirim ke Gmail kamu.', true);
        } else if (currentMode === 'otp') {
          const code = v('rt-supa-otp').trim();
          if (otpKind === 'email') await auth.verifyGmailCode(pendingEmail, code); else await auth.verifySignupOtp(pendingEmail, code);
          try { RT.notif?.push?.('social', 'Email berhasil diverifikasi', 'Akun RYNTAX Anda sudah aktif.'); } catch {}
          setKeep(true); done(otpKind === 'signup' ? 'register' : 'login');
        } else if (currentMode === 'reset') {
          await auth.resetPassword(emailNorm(v('rt-supa-email')));
          message('Jika email terdaftar, tautan reset sudah dikirim. Cek Inbox dan Spam.', true);
        } else {
          await auth.updatePassword(v('rt-supa-password')); RT.closeModal();
          try { RT.notif?.push?.('social', 'Kata sandi diperbarui', 'Gunakan kata sandi baru saat masuk berikutnya.'); } catch {}
        }
      } catch (err) { message(errorText(err)); }
      finally { busy(false); }
    };
    render(); startLightning($('.rx-auth')); return modal;
  };

  /* ---- Verifikasi OTP setelah Google: sesi Google dilepas, sesi baru dibuat hanya bila kode email benar ---- */
  const OTP_KEY = 'rx-otp-wait';
  const readWait = () => { try { const w = JSON.parse(localStorage.getItem(OTP_KEY)); return w && Date.now() - w.at < 600000 ? w : null; } catch { return null; } };
  const needsOtp = session => {
    try {
      if (!session || localStorage.getItem('rx-oauth-pending') !== '1') return false;
      const c = JSON.parse(atob(session.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return (c.amr || []).some(a => a.method === 'oauth');
    } catch { return false; }
  };
  const sendOtp = async email => {
    const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
    if (error) throw new Error(errorText(error));
  };
  let holding = null;
  const holdForOtp = session => holding || (holding = (async () => {
    const email = session.user.email;
    try { localStorage.removeItem('rx-oauth-pending'); localStorage.setItem(OTP_KEY, JSON.stringify({ email, at: Date.now() })); } catch {}
    await sb.auth.signOut({ scope: 'local' });
    try { if (document.querySelector('.rx-auth')) window.RT?.closeModal?.(); } catch {}
    showOtp(email, true);
    holding = null;
  })());
  function showOtp(email, send) {
    document.getElementById('rx-otp')?.remove();
    const el = document.createElement('div'); el.id = 'rx-otp'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Verifikasi kode OTP');
    el.style.cssText = 'position:fixed;inset:0;z-index:100100;display:grid;place-items:center;padding:20px;background:rgba(0,0,0,.94);color:#fff;font-family:Outfit,system-ui,sans-serif';
    const btn = 'width:100%;height:50px;border-radius:999px;font:700 15px inherit;cursor:pointer;margin-top:12px;';
    el.innerHTML = '<form style="width:100%;max-width:360px;text-align:center"><h2 style="margin:0 0 8px;font-size:22px">Masukkan kode OTP</h2><p style="margin:0 0 18px;color:#b9bcc1;font-size:14px">Kode dikirim ke <b>' + escapeHtml(email) + '</b>. Cek Inbox dan Spam.</p>' +
      '<input inputmode="numeric" autocomplete="one-time-code" maxlength="8" aria-label="Kode OTP" style="box-sizing:border-box;width:100%;height:56px;border-radius:14px;border:1px solid #4a4d52;background:#141516;color:#fff;text-align:center;font-size:26px;letter-spacing:.3em">' +
      '<p data-msg aria-live="polite" style="min-height:20px;margin:10px 0 0;font-size:13px;color:#ffb4b4"></p>' +
      '<button type="submit" style="' + btn + 'border:0;background:#fff;color:#111">Verifikasi</button><button type="button" data-re style="' + btn + 'border:1px solid #4a4d52;background:none;color:#fff">Kirim ulang kode</button><button type="button" data-no style="' + btn + 'border:0;background:none;color:#b9bcc1">Batal</button></form>';
    document.body.appendChild(el);
    const q = x => el.querySelector(x), input = q('input'), re = q('[data-re]'), ok = q('[type=submit]'), msg = t => { q('[data-msg]').textContent = t || ''; };
    let timer = 0;
    const close = () => { clearInterval(timer); try { localStorage.removeItem(OTP_KEY); } catch {} el.remove(); };
    const cooldown = () => {
      let n = 60; re.disabled = true; clearInterval(timer); re.textContent = 'Kirim ulang (60)';
      timer = setInterval(() => { re.textContent = --n > 0 ? 'Kirim ulang (' + n + ')' : 'Kirim ulang kode'; if (n <= 0) { re.disabled = false; clearInterval(timer); } }, 1000);
    };
    const request = async () => { msg(''); re.disabled = true; try { await sendOtp(email); cooldown(); } catch (e) { msg(e.message); re.disabled = false; } };
    input.oninput = () => { input.value = input.value.replace(/\D/g, ''); };
    re.onclick = request;
    q('[data-no]').onclick = close;
    q('form').onsubmit = async e => {
      e.preventDefault();
      if (input.value.length < 6) { msg('Kode terdiri dari 6 sampai 8 angka.'); return; }
      ok.disabled = true; ok.textContent = 'Memeriksa…';
      try { await auth.verifyGmailCode(email, input.value); close(); }
      catch (err) { msg(err.message); ok.disabled = false; ok.textContent = 'Verifikasi'; }
    };
    if (send) request(); else cooldown();
    input.focus();
  }

  sb.auth.onAuthStateChange((event, session) => {
    // Run Supabase queries outside the auth callback to avoid auth-lock deadlocks.
    if (event === 'PASSWORD_RECOVERY') { setTimeout(() => window.RT?.authModal?.('newpassword'), 0); }
    if (needsOtp(session)) { setTimeout(() => holdForOtp(session), 0); return; }
    const fromOauth = event === 'SIGNED_IN' && !!session && (() => { try { return localStorage.getItem('rx-oauth-pending') === '1'; } catch { return false; } })();
    if (fromOauth) { try { localStorage.removeItem('rx-oauth-pending'); } catch {} }
    Promise.resolve().then(async () => {
      auth.session = session ? { uid: session.user.id, at: Date.now() } : null;
      await ensureProfile(session?.user || null);
      auth.users = readProfiles(); authReady = true;
      dispatchAuth(session ? 'session' : 'signed-out');
      if (fromOauth) { try { window.RT?.xp?.award?.('login', 15, 'Login harian', 1); } catch {} try { if (document.querySelector('.rx-auth')) window.RT?.closeModal?.(); } catch {} }
    }).catch(err => console.warn('[RYNTAX Auth] Session sync:', err));
  });
  /* "Tetap masuk" tidak dicentang: sesi hanya berlaku selama tab/browser belum ditutup */
  /* Di APK sesi tidak pernah dikeluarkan otomatis saat aplikasi dibuka ulang */
  const nativeApp = (() => { try { const C = window.Capacitor; return !!(C && (C.isNativePlatform ? C.isNativePlatform() : C.platform && C.platform !== 'web')); } catch { return false; } })();
  try { if (nativeApp) localStorage.setItem('rx-keep', '1'); } catch {}
  try { if (localStorage.getItem('rx-keep') === '0' && !sessionStorage.getItem('rx-sess')) { await sb.auth.signOut(); localStorage.removeItem('rx-keep'); } } catch {}
  let { data: { session } } = await sb.auth.getSession();
  if (needsOtp(session)) { await holdForOtp(session); session = null; }
  else if (!session && readWait()) showOtp(readWait().email, false);
  await ensureProfile(session?.user || null);
  auth.session = session ? { uid: session.user.id, at: Date.now() } : null;
  auth.users = readProfiles(); authReady = true;
  dispatchAuth(session ? 'session' : 'signed-out');
  window.RYNTAX_AUTH_READY = true;
}
