// GET /api/songlink?title=<judul>&artist=<artis>&url=<link Apple Music>&dur=<detik>
// Balas: { ok, youtube, youtubeMusic, spotify, appleMusic }  -> semuanya link ASLI ke lagu/video (bukan halaman pencarian).
// Urutan: (1) song.link/Odesli (dicocokkan lewat link Apple Music), (2) cadangan: cari video di YouTube lalu pilih yang paling cocok
// (judul, artis, durasi), (3) Spotify API bila SPOTIFY_CLIENT_ID + SPOTIFY_CLIENT_SECRET diisi. Link yang tidak ditemukan dikosongkan.
import { json, fail, wrap, getJson, getText, param, rateLimit, tooMany, env } from '../lib/util.mjs';

export const config = { path: '/api/songlink' };

const YT_ID = /^[\w-]{11}$/;
const watch = id => 'https://www.youtube.com/watch?v=' + id;
const ytIdOf = u => { const m = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/.exec(String(u || '')); return m ? m[1] : ''; };
const spotifyOf = u => { const m = /^https:\/\/open\.spotify\.com\/(?:intl-[a-z]+\/)?track\/([A-Za-z0-9]{10,30})/.exec(String(u || '')); return m ? 'https://open.spotify.com/track/' + m[1] : ''; };
const appleOf = u => /^https:\/\/(music|itunes)\.apple\.com\//i.test(String(u || '')) ? String(u).replace(/&uo=\d+/, '') : '';
const norm = t => String(t || '').toLowerCase().replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/[^a-z0-9\u00c0-\u024f ]+/g, ' ').replace(/\s+/g, ' ').trim();
const BAD = /cover|karaoke|remix|live|lyrics?|lirik|instrumental|sped|slowed|reverb|8d|nightcore|reaction|tutorial/;

// ---- cache sederhana (memori instance) ----
const cache = new Map();
const cget = k => { const c = cache.get(k); if (c && Date.now() < c.exp) return c.v; cache.delete(k); return null; };
const cset = (k, v, ttl) => { if (cache.size > 800) cache.delete(cache.keys().next().value); cache.set(k, { v, exp: Date.now() + ttl }); };

// ---- 1) song.link / Odesli ----
async function viaSongLink(appleUrl) {
  const key = env('SONGLINK_API_KEY');
  const d = await getJson('https://api.song.link/v1-alpha.1/links?userCountry=ID&songIfSingle=true&url=' + encodeURIComponent(appleUrl) + (key ? '&key=' + encodeURIComponent(key) : ''), { timeout: 9000 });
  const L = d.linksByPlatform || {}, u = p => (L[p] && L[p].url) || '';
  return { yt: ytIdOf(u('youtube')), ytm: ytIdOf(u('youtubeMusic')), spotify: spotifyOf(u('spotify')), apple: appleOf(u('appleMusic')) };
}

// ---- 2) cadangan: pencarian YouTube + penilaian kecocokan ----
const secs = t => String(t || '').split(':').reverse().reduce((s, p, i) => s + (parseInt(p, 10) || 0) * Math.pow(60, i), 0);
async function ytSearch(q) {
  const html = await getText('https://www.youtube.com/results?hl=id&gl=ID&sp=EgIQAQ%253D%253D&search_query=' + encodeURIComponent(q), { headers: { Cookie: 'CONSENT=YES+1; SOCS=CAI', 'Accept-Language': 'id-ID,id;q=0.9' }, timeout: 9000 });
  const m = /var ytInitialData\s*=\s*(\{[\s\S]*?\});<\/script>/.exec(html);
  if (!m) throw new Error('format halaman YouTube berubah');
  const out = [];
  (function walk(o, d) {
    if (!o || typeof o !== 'object' || d > 14 || out.length >= 15) return;
    if (o.videoRenderer && o.videoRenderer.videoId) {
      const v = o.videoRenderer;
      out.push({ id: v.videoId, title: (v.title.runs || []).map(r => r.text).join(''), uploader: ((v.ownerText && v.ownerText.runs) || []).map(r => r.text).join(''), dur: secs(v.lengthText && v.lengthText.simpleText) });
      return;
    }
    for (const k in o) walk(o[k], d + 1);
  })(JSON.parse(m[1]), 0);
  return out;
}
function bestVideo(list, title, artist, want) {
  const nt = norm(title), na = norm(artist); let best = null, bs = -99;
  for (const v of list) {
    const t = norm(v.title), u = norm(v.uploader), tl = (v.title || '').toLowerCase(); let sc = 0;
    if (nt && t.includes(nt)) sc += 3;
    if (na && (t.includes(na) || u.includes(na))) sc += 2;
    if (/topic|official|vevo/.test(u + ' ' + tl)) sc += 1;
    if (BAD.test(tl) && !BAD.test(nt)) sc -= 4;
    if (want && v.dur) { const d = Math.abs(v.dur - want); sc += d <= 5 ? 4 : d <= 15 ? 2 : d > 45 ? -3 : 0; }
    if (sc > bs) { bs = sc; best = v; }
  }
  return bs >= 5 ? best : null;
}

// ---- 3) Spotify API (opsional) ----
let spTok = { v: '', exp: 0 };
async function viaSpotify(title, artist) {
  const cid = env('SPOTIFY_CLIENT_ID'), sec = env('SPOTIFY_CLIENT_SECRET'); if (!cid || !sec) return '';
  if (Date.now() > spTok.exp) {
    const t = await getJson('https://accounts.spotify.com/api/token', { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from(cid + ':' + sec).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials', timeout: 8000 });
    spTok = { v: t.access_token, exp: Date.now() + Math.max(60, (t.expires_in || 3600) - 120) * 1000 };
  }
  const q = `track:${title} artist:${artist}`;
  const d = await getJson('https://api.spotify.com/v1/search?type=track&limit=5&q=' + encodeURIComponent(q), { headers: { Authorization: 'Bearer ' + spTok.v }, timeout: 8000 });
  const nt = norm(title), na = norm(artist);
  const hit = ((d.tracks && d.tracks.items) || []).find(x => norm(x.name).includes(nt) && (x.artists || []).some(a => norm(a.name).includes(na) || na.includes(norm(a.name))));
  return hit ? spotifyOf(hit.external_urls && hit.external_urls.spotify) : '';
}

export default wrap(async req => {
  if (req.method !== 'GET') return fail('Gunakan metode GET.', 405);
  const title = param(req, 'title').trim().slice(0, 150), artist = param(req, 'artist').trim().slice(0, 150);
  const apple = appleOf(param(req, 'url')), dur = Math.min(Math.max(+param(req, 'dur') || 0, 0), 3600);
  if (!title) return fail('Parameter title wajib.', 400);
  const wait = rateLimit(req, 'songlink', 60); if (wait) return tooMany(wait);

  const key = norm(title) + '|' + norm(artist);
  const hit = cget(key); if (hit) return json(hit, 200, { 'Cache-Control': 'public, max-age=3600' });

  let r = { yt: '', ytm: '', spotify: '', apple };
  if (apple) { try { r = Object.assign(r, Object.fromEntries(Object.entries(await viaSongLink(apple)).filter(([, v]) => v))); } catch { /* lanjut ke cadangan */ } }
  if (!r.yt && !r.ytm) {
    try { const b = bestVideo(await ytSearch(artist + ' ' + title), title, artist, dur); if (b && YT_ID.test(b.id)) r.yt = b.id; } catch { /* tidak ditemukan */ }
  }
  if (!r.spotify) { try { r.spotify = await viaSpotify(title, artist); } catch { /* opsional */ } }

  const vid = r.yt || r.ytm;
  const out = { ok: true, youtube: vid ? watch(vid) : '', youtubeMusic: vid ? 'https://music.youtube.com/watch?v=' + vid : '', spotify: r.spotify, appleMusic: r.apple };
  cset(key, out, vid ? 6 * 3600e3 : 5 * 60e3);
  return json(out, 200, { 'Cache-Control': vid ? 'public, max-age=3600' : 'no-store' });
});
