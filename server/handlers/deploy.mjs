// POST /api/deploy  (multipart: "file" = ZIP berisi index.html, header X-Deploy-Password)  -> { url }
// Butuh DEPLOY_PASSWORD dan NETLIFY_TOKEN (opsional NETLIFY_ACCOUNT_SLUG). Membuat situs Netlify baru dari ZIP.
import { createHash, timingSafeEqual } from 'node:crypto';
import { json, fail, wrap, getJson, rateLimit, tooMany, env } from '../lib/util.mjs';

export const config = { path: '/api/deploy' };
const sha = s => createHash('sha256').update(String(s)).digest();

export default wrap(async req => {
  if (req.method !== 'POST') return fail('Gunakan metode POST.', 405);
  if (!env('DEPLOY_PASSWORD') || !env('NETLIFY_TOKEN')) return fail('DEPLOY_PASSWORD dan NETLIFY_TOKEN belum diisi di server.', 503, { code: 'DEPLOY_NOT_CONFIGURED' });
  const wait = rateLimit(req, 'deploy', 5, 300000); if (wait) return tooMany(wait);
  let pw = ''; try { pw = decodeURIComponent(req.headers.get('x-deploy-password') || ''); } catch { /* kosong */ }
  if (!timingSafeEqual(sha(pw), sha(env('DEPLOY_PASSWORD')))) return fail('Kata sandi deploy salah.', 401);

  let fd; try { fd = await req.formData(); } catch { return fail('Kirim multipart/form-data dengan field "file".', 400); }
  const f = fd.get('file');
  if (!f || typeof f === 'string' || !f.size) return fail('Field "file" kosong.', 400);
  if (f.size > 4 * 1024 * 1024) return fail('ZIP maksimal 4 MB (batas Vercel).', 413);
  const buf = Buffer.from(await f.arrayBuffer());
  if (buf.readUInt32LE(0) !== 0x04034b50) return fail('Berkas bukan ZIP yang valid.', 400);

  const H = { Authorization: 'Bearer ' + env('NETLIFY_TOKEN') };
  const slug = env('NETLIFY_ACCOUNT_SLUG');
  try {
    const site = await getJson('https://api.netlify.com/api/v1/' + (slug ? slug + '/' : '') + 'sites', { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: '{}', timeout: 25000 });
    await getJson(`https://api.netlify.com/api/v1/sites/${site.id}/deploys`, { method: 'POST', headers: { ...H, 'Content-Type': 'application/zip' }, body: buf, timeout: 60000 });
    return json({ status: 'ok', url: site.ssl_url || site.url || `https://${site.name}.netlify.app`, siteId: site.id });
  } catch (e) { return fail('Netlify menolak: ' + e.message, 502); }
});
