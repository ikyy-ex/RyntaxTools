// GET /api/katalog/bilibili?q=kata -> [{ title, desc, thumb, url }]  (API pencarian publik Bilibili, best effort)
import { json, fail, wrap, getJson, param, rateLimit, tooMany, stripTags, httpsUrl } from '../lib/util.mjs';

export const config = { path: '/api/katalog/bilibili' };

export default wrap(async req => {
  const q = param(req, 'q').trim().slice(0, 80);
  if (!q) return fail('Parameter q wajib.', 400);
  const wait = rateLimit(req, 'bili', 20); if (wait) return tooMany(wait);
  let d;
  try {
    d = await getJson('https://api.bilibili.com/x/web-interface/search/type?search_type=video&page=1&keyword=' + encodeURIComponent(q), {
      headers: { Referer: 'https://www.bilibili.com/', Cookie: 'buvid3=' + crypto.randomUUID() + 'infoc' }
    });
  } catch (e) { return fail('Bilibili tidak dapat dihubungi: ' + e.message, 502); }
  if (d.code !== 0) return fail('Bilibili menolak permintaan (kode ' + d.code + ').', 502);
  const items = ((d.data && d.data.result) || []).slice(0, 24).map(v => ({
    title: stripTags(v.title), desc: [v.author, v.duration].filter(Boolean).join(' · '), thumb: httpsUrl(v.pic),
    url: v.arcurl ? httpsUrl(v.arcurl) : 'https://www.bilibili.com/video/' + v.bvid
  }));
  return json(items, 200, { 'Cache-Control': 'public, max-age=600' });
});
