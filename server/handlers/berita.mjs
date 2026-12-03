// GET /api/berita?source=Semua|Kompas|...&q=kata -> [{ title, link, date, desc, thumb, source }]  (RSS)
import { json, fail, wrap, getText, param, rateLimit, tooMany, stripTags, httpsUrl } from '../lib/util.mjs';

export const config = { path: '/api/berita' };
const FEEDS = {
  'Kompas': 'https://rss.kompas.com/api/feed/social?apikey=bc58c81819dff4b8d5c53540a2dc7c94',
  'CNN Indonesia': 'https://www.cnnindonesia.com/nasional/rss',
  'Antara': 'https://www.antaranews.com/rss/terkini.xml',
  'Detik': 'https://rss.detik.com/index.php/detikcom',
  'Tempo': 'https://rss.tempo.co/nasional'
};
const tag = (x, t) => { const m = new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`, 'i').exec(x); return m ? m[1] : ''; };

async function feed(name) {
  const xml = await getText(FEEDS[name], { timeout: 12000, headers: { Accept: 'application/rss+xml, application/xml, text/xml' } });
  return (xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || []).slice(0, 30).map(it => {
    const desc = tag(it, 'description');
    const img = (/<enclosure[^>]+url=["']([^"']+)/i.exec(it) || /<media:(?:content|thumbnail)[^>]+url=["']([^"']+)/i.exec(it) || /<img[^>]+src=["']([^"']+)/i.exec(desc) || [])[1];
    return { title: stripTags(tag(it, 'title')), link: stripTags(tag(it, 'link')), date: stripTags(tag(it, 'pubDate')), desc: stripTags(desc).slice(0, 160), thumb: httpsUrl(img), source: name };
  }).filter(i => i.title && /^https?:\/\//.test(i.link));
}

export default wrap(async req => {
  const src = param(req, 'source') || 'Semua', q = param(req, 'q').toLowerCase().slice(0, 80);
  const wait = rateLimit(req, 'berita', 30); if (wait) return tooMany(wait);
  const names = src === 'Semua' ? Object.keys(FEEDS) : FEEDS[src] ? [src] : null;
  if (!names) return fail('Sumber tidak dikenal.', 400);
  const res = await Promise.allSettled(names.map(feed));
  let items = res.flatMap(r => r.status === 'fulfilled' ? r.value : []);
  if (!items.length) return fail('Semua sumber RSS gagal dimuat.', 502);
  if (q) items = items.filter(i => (i.title + ' ' + i.desc).toLowerCase().includes(q));
  items.sort((a, b) => new Date(b.date) - new Date(a.date));
  return json(items.slice(0, 40), 200, { 'Cache-Control': 'public, max-age=300' });
});
