// Backend Ryntax Music (sumber legal: Audius). Param sama dengan yang dipakai frontend:
//   ?q=kata&type=song|artist|album|genre   ?trending=1&genre=pop   -> { results:[track], sources, via }
//   ?stream=au:<id>            -> redirect ke audio stream
//   ?download=au:<id>          -> { allowed, url, filename, message }
//   ?download=au:<id>&proxy=1  -> berkas diteruskan lewat server (bila browser memblokir unduhan langsung)
import { json, fail, wrap, getJson, param, rateLimit, tooMany, CORS } from '../lib/util.mjs';

const AU = 'https://api.audius.co', APP = 'RyntaxMusic';
const GEN = { pop: 'Pop', rock: 'Rock', 'hip-hop': 'Hip-Hop/Rap', electronic: 'Electronic', 'lo-fi': 'Lo-Fi', jazz: 'Jazz', acoustic: 'Acoustic', 'r&b': 'R&B/Soul', classical: 'Classical', ambient: 'Ambient', metal: 'Metal', folk: 'Folk', reggae: 'Reggae', house: 'House', soundtrack: 'Soundtrack', latin: 'Latin' };
const gkey = s => { s = String(s || '').toLowerCase().trim(); if (/hip|rap/.test(s)) return 'hip-hop'; if (/lo-?fi/.test(s)) return 'lo-fi'; if (/r&b|rnb|soul/.test(s)) return 'r&b'; if (/electro|edm|techno|trance/.test(s)) return 'electronic'; if (/klasik|classic/.test(s)) return 'classical'; return GEN[s] ? s : ''; };
const ID = /^au:([A-Za-z0-9]+)$/;

const au = async (path, params = {}) => (await getJson(`${AU}/v1${path}?` + new URLSearchParams({ ...params, app_name: APP }), { timeout: 12000 })).data;

function track(t, album) {
  if (!t || !t.id || !t.title || t.is_streamable === false || t.is_stream_gated || t.is_delete || t.is_unlisted) return null;
  const a = t.artwork || {};
  return { id: 'au:' + t.id, src: 'audius', title: t.title, artist: (t.user && (t.user.name || t.user.handle)) || '', album: album || '', genre: t.genre || '', duration: Math.round(t.duration || 0), cover: a['480x480'] || a['150x150'] || '', coverLg: a['1000x1000'] || a['480x480'] || '', dl: !!(t.is_downloadable && !t.is_download_gated), link: t.permalink ? 'https://audius.co' + t.permalink : '', license: t.license || '' };
}
const list = (a, al) => (Array.isArray(a) ? a : []).map(t => track(t, al)).filter(Boolean);

async function search(p) {
  let items;
  if (p.trending) items = list(await au('/tracks/trending', GEN[p.genre] ? { genre: GEN[p.genre], time: 'week' } : { time: 'week' })).slice(0, 24);
  else if (p.type === 'artist') {
    const us = ((await au('/users/search', { query: p.q, limit: 5 })) || []).filter(u => u.track_count > 0).slice(0, 2);
    items = (await Promise.all(us.map(u => au('/users/' + u.id + '/tracks', { limit: 25, sort: 'plays' }).then(l => list(l)).catch(() => [])))).flat();
  } else if (p.type === 'album') {
    const ps = (await au('/playlists/search', { query: p.q, limit: 8 })) || [];
    const al = (ps.some(x => x.is_album) ? ps.filter(x => x.is_album) : ps).slice(0, 2);
    items = (await Promise.all(al.map(x => au('/playlists/' + x.id + '/tracks').then(l => list(l, x.playlist_name)).catch(() => [])))).flat();
  } else if (p.type === 'genre' && GEN[gkey(p.q)]) items = list(await au('/tracks/trending', { genre: GEN[gkey(p.q)], time: 'month' }));
  if (!items || (!items.length && !p.trending)) items = list(await au('/tracks/search', { query: p.q, limit: 30 }));
  return { results: items, sources: { audius: 'ok' }, via: 'function' };
}

export default wrap(async req => {
  const wait = rateLimit(req, 'music', 120); if (wait) return tooMany(wait);
  const stream = param(req, 'stream'), dl = param(req, 'download');

  if (stream) {
    const m = ID.exec(stream); if (!m) return fail('ID lagu tidak valid.', 400);
    return Response.redirect(`${AU}/v1/tracks/${m[1]}/stream?app_name=${APP}`, 302);
  }
  if (dl) {
    const m = ID.exec(dl); if (!m) return fail('ID lagu tidak valid.', 400);
    let t; try { t = await au('/tracks/' + m[1]); } catch (e) { return fail('Lagu tidak ditemukan.', 404); }
    if (!t || !t.is_downloadable || t.is_download_gated) return json({ allowed: false, message: 'Pemilik hak tidak mengizinkan lagu ini diunduh.' });
    const url = `${AU}/v1/tracks/${m[1]}/download?app_name=${APP}`;
    const filename = `${t.title} - ${(t.user && t.user.name) || ''}`.replace(/[\\/:*?"<>|]+/g, ' ').trim();
    if (!param(req, 'proxy')) return json({ allowed: true, url, filename });
    const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(60000) });
    if (!r.ok) return fail('Sumber unduhan gagal (HTTP ' + r.status + ').', 502);
    return new Response(r.body, { headers: { 'Content-Type': r.headers.get('content-type') || 'audio/mpeg', 'Cache-Control': 'no-store', ...CORS } });
  }
  const type = param(req, 'type'), q = param(req, 'q').trim().slice(0, 80), trending = param(req, 'trending');
  if (!trending && !q) return fail('Parameter q wajib.', 400);
  try { return json(await search({ q, type, trending, genre: param(req, 'genre') }), 200, { 'Cache-Control': 'public, max-age=300' }); }
  catch (e) { return fail('Audius tidak dapat dihubungi: ' + e.message, 502); }
});
