// GET /api/pinterest?q=kata -> [{ title, desc, thumb, url }]  (pencarian publik Pinterest, best effort)
import { json, fail, wrap, getJson, param, rateLimit, tooMany, httpsUrl } from '../lib/util.mjs';

export const config = { path: '/api/pinterest' };

export default wrap(async req => {
  const q = param(req, 'q').trim().slice(0, 80);
  if (!q) return fail('Parameter q wajib.', 400);
  const wait = rateLimit(req, 'pin', 20); if (wait) return tooMany(wait);
  const data = JSON.stringify({ options: { query: q, scope: 'pins', rs: 'typed' }, context: {} });
  const src = '/search/pins/?q=' + encodeURIComponent(q);
  let d;
  try {
    d = await getJson(`https://www.pinterest.com/resource/BaseSearchResource/get/?source_url=${encodeURIComponent(src)}&data=${encodeURIComponent(data)}`, {
      headers: { 'X-Requested-With': 'XMLHttpRequest', 'X-Pinterest-AppState': 'active', Referer: 'https://www.pinterest.com/' }
    });
  } catch (e) { return fail('Pinterest tidak dapat dihubungi: ' + e.message, 502); }
  const res = (d.resource_response && d.resource_response.data && d.resource_response.data.results) || [];
  const items = res.filter(p => p && p.id && p.images).slice(0, 30).map(p => ({
    title: String(p.grid_title || p.title || p.description || 'Pin').slice(0, 100),
    desc: String((p.pinner && p.pinner.username) || '').slice(0, 60),
    thumb: httpsUrl((p.images['474x'] || p.images['236x'] || p.images.orig || {}).url),
    url: 'https://www.pinterest.com/pin/' + p.id + '/'
  })).filter(x => x.thumb);
  return json(items, 200, { 'Cache-Control': 'public, max-age=600' });
});
