// GET /api/katalog/npsn?npsn=20100001 -> objek { label: nilai } dari referensi.data.kemendikdasmen.go.id (best effort)
import { json, fail, wrap, getText, param, rateLimit, tooMany, stripTags } from '../lib/util.mjs';

export const config = { path: '/api/katalog/npsn' };

export default wrap(async req => {
  const npsn = param(req, 'npsn');
  if (!/^\d{8}$/.test(npsn)) return fail('NPSN harus 8 digit angka.', 400);
  const wait = rateLimit(req, 'npsn', 20); if (wait) return tooMany(wait);
  let html;
  try { html = await getText('https://referensi.data.kemendikdasmen.go.id/pendidikan/npsn/' + npsn, { timeout: 20000 }); }
  catch (e) { return fail(e.status === 404 ? 'NPSN tidak ditemukan.' : 'Situs referensi tidak dapat dihubungi.', e.status === 404 ? 404 : 502); }
  const out = {};
  const name = /<title>([\s\S]*?)<\/title>/i.exec(html);
  for (const row of html.match(/<tr[\s>][\s\S]*?<\/tr>/gi) || []) {
    const cells = (row.match(/<t[dh][\s>][\s\S]*?<\/t[dh]>/gi) || []).map(stripTags);
    const cs = cells.filter(c => c !== '' && c !== ':');
    if (cs.length >= 2) {
      const k = cs[0].replace(/:$/, '').trim(), v = cs.slice(1).join(' ').replace(/^:\s*/, '').trim();
      if (k && v && k.length <= 40 && !(k in out)) out[k] = v;
    }
  }
  if (!Object.keys(out).length) return fail('Data NPSN tidak ditemukan di halaman referensi.', 404);
  if (name && !out.Nama) out.Sumber = stripTags(name[1]).slice(0, 120);
  return json({ data: out }, 200, { 'Cache-Control': 'public, max-age=86400' });
});
