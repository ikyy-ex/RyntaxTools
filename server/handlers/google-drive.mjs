// Google Drive OAuth bridge for RYNTAX Music. Tokens are stored server-side in a private Supabase table.
import { json, fail, wrap, env } from '../lib/util.mjs';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const COOKIE = 'rx_music_oauth_state';
const scope = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email';
const cfg = () => ({
  clientId: env('GOOGLE_CLIENT_ID'), clientSecret: env('GOOGLE_CLIENT_SECRET'),
  redirect: env('GOOGLE_REDIRECT_URI'), stateSecret: env('GOOGLE_OAUTH_STATE_SECRET'),
  supabaseUrl: env('SUPABASE_URL'), serviceKey: env('SUPABASE_SERVICE_ROLE_KEY'),
  adminEmail: env('RYNTAX_MUSIC_ADMIN_EMAIL').toLowerCase()
});
const ready = c => Object.values(c).every(Boolean);
const b64 = v => Buffer.from(v).toString('base64url');
const sign = v => createHmac('sha256', cfg().stateSecret).update(v).digest('base64url');
function cookie(value, maxAge = 600) { return `${COOKIE}=${value}; HttpOnly; Secure; SameSite=Lax; Path=/api/google; Max-Age=${maxAge}`; }
function validState(req, state) {
  const c = cfg(); const raw = (req.headers.get('cookie') || '').split(';').map(x => x.trim()).find(x => x.startsWith(COOKIE + '='));
  if (!raw || !state) return false;
  const packed = raw.slice(COOKIE.length + 1); const [nonce, mac] = packed.split('.');
  if (!nonce || !mac || state !== nonce) return false;
  const expected = Buffer.from(sign(nonce)); const actual = Buffer.from(mac);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
async function supa(path, c, init = {}) {
  const r = await fetch(`${c.supabaseUrl.replace(/\/$/, '')}/rest/v1/${path}`, { ...init, headers: {
    apikey: c.serviceKey, Authorization: `Bearer ${c.serviceKey}`, 'Content-Type': 'application/json', ...init.headers
  } });
  const body = await r.text(); if (!r.ok) throw new Error(`Supabase ${r.status}: ${body.slice(0, 250)}`);
  return body ? JSON.parse(body) : null;
}

export default wrap(async req => {
  const u = new URL(req.url); const action = u.pathname.split('/').filter(Boolean).pop(); const c = cfg();
  if (action === 'auth') {
    if (!ready(c)) return fail('Konfigurasi Google OAuth atau Supabase belum lengkap.', 503);
    if (req.method !== 'GET') return fail('Metode tidak didukung.', 405);
    const nonce = randomBytes(24).toString('base64url');
    const stateCookie = `${nonce}.${sign(nonce)}`;
    const target = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    target.search = new URLSearchParams({ client_id: c.clientId, redirect_uri: c.redirect, response_type: 'code', scope, access_type: 'offline', prompt: 'consent', state: nonce }).toString();
    return new Response(null, { status: 302, headers: { Location: target.toString(), 'Set-Cookie': cookie(stateCookie), 'Cache-Control': 'no-store' } });
  }
  if (action === 'callback') {
    if (!ready(c)) return fail('Konfigurasi Google OAuth atau Supabase belum lengkap.', 503);
    const state = u.searchParams.get('state'); const code = u.searchParams.get('code');
    if (!validState(req, state)) return fail('Pemeriksaan OAuth state gagal. Mulai koneksi dari dashboard lagi.', 400);
    if (!code) return fail('Google tidak mengirim authorization code.', 400);
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code, client_id: c.clientId, client_secret: c.clientSecret, redirect_uri: c.redirect, grant_type: 'authorization_code' }) });
    const token = await tokenRes.json(); if (!tokenRes.ok) return fail('Google gagal menukar authorization code.', 502);
    const meRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', { headers: { Authorization: `Bearer ${token.access_token}` } });
    const me = await meRes.json();
    if (!meRes.ok || !me.email || me.email.toLowerCase() !== c.adminEmail) return fail('Akun Google bukan email admin RYNTAX yang diizinkan.', 403);
    const existing = await supa('ryntax_google_tokens?select=id&provider=eq.google&limit=1', c);
    const row = { provider: 'google', account_email: me.email, access_token: token.access_token, refresh_token: token.refresh_token || null, expires_at: new Date(Date.now() + (token.expires_in || 3600) * 1000).toISOString(), scope: token.scope || scope, updated_at: new Date().toISOString() };
    if (existing?.length) await supa(`ryntax_google_tokens?id=eq.${existing[0].id}`, c, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(row) });
    else await supa('ryntax_google_tokens', c, { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(row) });
    return new Response('<!doctype html><meta name="viewport" content="width=device-width"><title>RYNTAX Music</title><body style="font:16px system-ui;background:#101014;color:white;padding:32px"><h2>Google Drive berhasil terhubung</h2><p>Akun admin telah diotorisasi. Kamu boleh menutup halaman ini.</p></body>', { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Set-Cookie': cookie('', 0), 'Cache-Control': 'no-store' } });
  }
  if (action === 'status') {
    if (!ready(c)) return json({ configured: false });
    const rows = await supa('ryntax_google_tokens?select=account_email,expires_at,updated_at&provider=eq.google&limit=1', c);
    return json({ configured: true, connected: !!rows?.length, account: rows?.[0]?.account_email || null, updatedAt: rows?.[0]?.updated_at || null });
  }
  return fail('Endpoint Google Drive tidak ditemukan.', 404);
});
