// GET /api/pinterest?q=kata -> [{ title, desc, thumb, full, url, src }]
// Utama: pencarian publik Pinterest (best effort). Jika Pinterest menolak / kosong (sering terjadi dari IP server),
// otomatis memakai Openverse (gambar berlisensi terbuka) supaya tool tetap bisa dipakai. Item cadangan bertanda src:'openverse'.
import { json, fail, wrap, getJson, param, rateLimit, tooMany, httpsUrl } from '../lib/util.mjs';

export const config = { path: '/api/pinterest' };

async function viaPinterest(q) {
  const data = JSON.stringify({ options: { query: q, scope: 'pins', rs: 'typed' }, context: {} });
  const src = '/search/pins/?q=' + encodeURIComponent(q);
  const d = await getJson(`https://www.pinterest.com/resource/BaseSearchResource/get/?source_url=${encodeURIComponent(src)}&data=${encodeURIComponent(data)}`, {
    headers: { 'X-Requested-With': 'XMLHttpRequest', 'X-Pinterest-AppState': 'active', Referer: 'https://www.pinterest.com/' }
  });
  const res = (d.resource_response && d.resource_response.data && d.resource_response.data.results) || [];
  return res.filter(p => p && p.id && p.images).slice(0, 50).map(p => {
    const im = p.images;
    return {
      title: String(p.grid_title || p.title || p.description || 'Pin').replace(/\s+/g, ' ').slice(0, 100),
      desc: String((p.pinner && p.pinner.username) || '').slice(0, 60),
      thumb: httpsUrl((im['474x'] || im['236x'] || im['736x'] || im.orig || {}).url),
      full: httpsUrl((im.orig || im['736x'] || im['474x'] || {}).url),
      url: 'https://www.pinterest.com/pin/' + p.id + '/', src: 'pinterest'
    };
  }).filter(x => x.thumb);
}

async function viaOpenverse(q) {
  const d = await getJson('https://api.openverse.org/v1/images/?page_size=30&mature=false&q=' + encodeURIComponent(q));
  return (d.results || []).map(p => ({
    title: String(p.title || 'Gambar').slice(0, 100),
    desc: [p.creator, (p.license || '').toUpperCase()].filter(Boolean).join(' · ').slice(0, 80),
    thumb: httpsUrl(p.thumbnail || p.url), full: httpsUrl(p.url || p.thumbnail),
    url: httpsUrl(p.foreign_landing_url || p.url), src: 'openverse'
  })).filter(x => x.thumb);
}

export default wrap(async req => {
  const q = param(req, 'q').trim().slice(0, 80);
  if (!q) return fail('Parameter q wajib.', 400);
  const wait = rateLimit(req, 'pin', 20); if (wait) return tooMany(wait);
  let items = [], err = '';
  try { items = await viaPinterest(q); } catch (e) { err = e.message; console.warn('[pinterest]', e.message); }
  if (!items.length) { try { items = await viaOpenverse(q); } catch (e) { if (!err) err = e.message; } }
  if (!items.length && err) return fail('Pinterest tidak dapat dihubungi: ' + err, 502);
  return json(items, 200, { 'Cache-Control': 'public, max-age=600' });
});
