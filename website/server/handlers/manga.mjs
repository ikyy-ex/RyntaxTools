// MangaDex (API resmi) untuk Rixalys Manga.
//   GET /api/katalog/manga?q=judul        -> [{ id, title, thumb }]
//   GET /api/katalog/manga?id=<mangaId>   -> { chapters:[{ id, name }] }
//   GET /api/katalog/manga?chapter=<id>   -> { pages:[https://...] }
import { json, fail, wrap, getJson, param, rateLimit, tooMany } from '../lib/util.mjs';

export const config = { path: '/api/katalog/manga' };
const MD = 'https://api.mangadex.org', UUID = /^[0-9a-f-]{36}$/i;
const pick = o => (o && (o.id || o.en || o['ja-ro'] || Object.values(o)[0])) || '';

export default wrap(async req => {
  const wait = rateLimit(req, 'manga', 60); if (wait) return tooMany(wait);
  const id = param(req, 'id'), chapter = param(req, 'chapter'), q = param(req, 'q').trim();
  try {
    if (chapter) {
      if (!UUID.test(chapter)) return fail('ID chapter tidak valid.', 400);
      const d = await getJson(`${MD}/at-home/server/${chapter}`);
      const c = d.chapter || {};
      const saver = param(req, 'saver') === '1' && (c.dataSaver || []).length; // ?saver=1 -> gambar hemat kuota
      const files = saver ? c.dataSaver : (c.data || []), dir = saver ? 'data-saver' : 'data';
      return json({ pages: files.map(f => `${d.baseUrl}/${dir}/${c.hash}/${f}`).filter(u => u.startsWith('https://')) }, 200, { 'Cache-Control': 'public, max-age=1800' });
    }
    if (id) {
      if (!UUID.test(id)) return fail('ID manga tidak valid.', 400);
      const d = await getJson(`${MD}/manga/${id}/feed?translatedLanguage[]=id&translatedLanguage[]=en&order[chapter]=asc&limit=500&includeExternalUrl=0&contentRating[]=safe&contentRating[]=suggestive`);
      const seen = new Set(), chapters = [];
      for (const c of d.data || []) {
        const a = c.attributes || {}; if (a.externalUrl || !a.pages) continue;
        const key = a.chapter + '|' + a.translatedLanguage; if (seen.has(key)) continue; seen.add(key);
        chapters.push({ id: c.id, name: 'Ch. ' + (a.chapter || '?') + (a.title ? ' — ' + a.title : '') + ' [' + (a.translatedLanguage || '').toUpperCase() + ']' });
      }
      return json({ chapters }, 200, { 'Cache-Control': 'public, max-age=900' });
    }
    const sort = q ? 'order[relevance]=desc' : 'order[followedCount]=desc';
    const d = await getJson(`${MD}/manga?${q ? 'title=' + encodeURIComponent(q.slice(0, 80)) + '&' : ''}limit=24&includes[]=cover_art&${sort}&contentRating[]=safe&contentRating[]=suggestive&availableTranslatedLanguage[]=id&availableTranslatedLanguage[]=en`);
    const items = (d.data || []).map(m => {
      const cover = (m.relationships || []).find(r => r.type === 'cover_art');
      const file = cover && cover.attributes && cover.attributes.fileName;
      const a = m.attributes || {}, st = { ongoing: 'Berjalan', completed: 'Tamat', hiatus: 'Hiatus', cancelled: 'Batal' }[a.status] || a.status || '';
      return { id: m.id, title: pick(a.title), thumb: file ? `https://uploads.mangadex.org/covers/${m.id}/${file}.256.jpg` : '', desc: [a.year, st].filter(Boolean).join(' · ') };
    });
    return json(items, 200, { 'Cache-Control': 'public, max-age=600' });
  } catch (e) { return fail('MangaDex tidak dapat dihubungi: ' + e.message, 502); }
});
