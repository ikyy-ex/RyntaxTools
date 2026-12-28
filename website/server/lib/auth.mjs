// Verifikasi akun Supabase (pola yang sama dengan handlers/asset.mjs) untuk endpoint AI berbayar.
import { env, getJson, fail, rateLimit, tooMany } from './util.mjs';

const SB_URL = env('SUPABASE_URL', 'https://wgmblihbgvxyobxtdvxa.supabase.co');
const SB_KEY = env('SUPABASE_ANON_KEY', 'sb_publishable_4A8Sk-kNCe2g0AfVzidVUg_8lXwNDnQ');

/** -> { uid } bila boleh lanjut, atau { res } berisi respons galat. */
export async function requireUser(req, bucket, perMinute) {
  const login = () => ({ res: fail('Masuk ke akun Rixalys dulu untuk memakai fitur AI.', 401, { code: 'LOGIN_REQUIRED' }) });
  const m = /^Bearer\s+(.+)$/i.exec(req.headers.get('authorization') || '');
  if (!m) return login();
  let uid = null;
  try {
    const u = await getJson(SB_URL + '/auth/v1/user', { headers: { Authorization: 'Bearer ' + m[1], apikey: SB_KEY }, timeout: 8000 });
    uid = /^[0-9a-f-]{36}$/i.test((u && u.id) || '') ? u.id : null;
  } catch { /* token ditolak */ }
  if (!uid) return login();
  const wait = rateLimit(req, bucket + '|' + uid, perMinute);
  return wait ? { res: tooMany(wait) } : { uid };
}
