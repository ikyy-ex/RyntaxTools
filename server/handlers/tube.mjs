// GET /api/tube?q=kata -> [{ title, desc, thumb, url }]
// Dengan YOUTUBE_API_KEY memakai YouTube Data API v3; tanpa kunci membaca halaman hasil pencarian YouTube (best effort).
import { json, fail, wrap, getJson, getText, param, rateLimit, tooMany, env, httpsUrl } from '../lib/util.mjs';

const watch = id => 'https://www.youtube.com/watch?v=' + id;

async function viaApi(q, mode) {
  const key = env('YOUTUBE_API_KEY');
  if (mode === 'trending') {
    const d = await getJson(`https://www.googleapis.com/youtube/v3/videos?part=snippet&chart=mostPopular&regionCode=ID&maxResults=24&key=${key}`);
    return (d.items || []).map(v => ({ title: v.snippet.title, desc: v.snippet.channelTitle, thumb: httpsUrl(v.snippet.thumbnails.medium && v.snippet.thumbnails.medium.url), url: watch(v.id) }));
  }
  const live = mode === 'live' ? '&eventType=live' : '';
  const d = await getJson(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=24&regionCode=ID&q=${encodeURIComponent(q)}${live}&key=${key}`);
  return (d.items || []).filter(v => v.id && v.id.videoId).map(v => ({ title: v.snippet.title, desc: v.snippet.channelTitle, thumb: httpsUrl(v.snippet.thumbnails.medium && v.snippet.thumbnails.medium.url), url: watch(v.id.videoId) }));
}

async function viaScrape(q, mode) {
  const sp = mode === 'live' ? '&sp=EgJAAQ%253D%253D' : '&sp=EgIQAQ%253D%253D';
  const html = await getText(`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&hl=id&gl=ID${sp}`, { headers: { Cookie: 'CONSENT=YES+1; SOCS=CAI', 'Accept-Language': 'id-ID,id;q=0.9' } });
  const m = /var ytInitialData\s*=\s*(\{[\s\S]*?\});<\/script>/.exec(html);
  if (!m) throw new Error('Format halaman YouTube berubah');
  const out = [];
  (function walk(o, d) {
    if (!o || typeof o !== 'object' || d > 14 || out.length >= 24) return;
    if (o.videoRenderer && o.videoRenderer.videoId) {
      const v = o.videoRenderer, id = v.videoId;
      out.push({ title: (v.title.runs || []).map(r => r.text).join(''), desc: ((v.ownerText && v.ownerText.runs) || []).map(r => r.text).join('') + (v.lengthText ? ' · ' + v.lengthText.simpleText : ''), thumb: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`, url: watch(id) });
      return;
    }
    for (const k in o) walk(o[k], d + 1);
  })(JSON.parse(m[1]), 0);
  return out;
}

export default wrap(async req => {
  let q = param(req, 'q').trim().slice(0, 100);
  if (!q) return fail('Parameter q wajib.', 400);
  const wait = rateLimit(req, 'tube', 30); if (wait) return tooMany(wait);
  const low = q.toLowerCase();
  const mode = low === 'trending' ? 'trending' : low === 'live' ? 'live' : 'search';
  if (mode === 'trending' && !env('YOUTUBE_API_KEY')) q = 'trending indonesia';
  if (mode === 'live' && !env('YOUTUBE_API_KEY')) q = 'live indonesia';
  let items = [];
  try { items = env('YOUTUBE_API_KEY') ? await viaApi(q, mode) : await viaScrape(q, mode); }
  catch (e) { if (env('YOUTUBE_API_KEY')) { try { items = await viaScrape(q, mode); } catch { /* gagal */ } } if (!items.length) return fail('Gagal mengambil video: ' + e.message, 502); }
  return json(items, 200, { 'Cache-Control': 'public, max-age=300' });
});
