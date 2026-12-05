// Backend Ryntax Music. Sumber legal: Audius (lagu artis independen) + Internet Archive (musik bebas/CC/domain publik).
// Param sama dengan yang dipakai frontend:
//   ?q=kata&type=all|track|song|artist|album|genre   ?trending=1&genre=pop   -> { results:[track], sources, via }
//   ?stream=au:<id> | ia:<id>            -> redirect ke audio stream
//   ?download=au:<id> | ia:<id>          -> { allowed, url, filename, message }
//   ?download=...&proxy=1                -> berkas diteruskan lewat server (bila browser memblokir unduhan langsung)
import { json, fail, wrap, getJson, param, rateLimit, tooMany, CORS } from '../lib/util.mjs';

const AU = 'https://api.audius.co', APP = 'RyntaxMusic', IA = 'https://archive.org';
const GEN = { pop: 'Pop', rock: 'Rock', 'hip-hop': 'Hip-Hop/Rap', electronic: 'Electronic', 'lo-fi': 'Lo-Fi', jazz: 'Jazz', acoustic: 'Acoustic', 'r&b': 'R&B/Soul', classical: 'Classical', ambient: 'Ambient', metal: 'Metal', folk: 'Folk', reggae: 'Reggae', house: 'House', soundtrack: 'Soundtrack', latin: 'Latin' };
// kata kunci genre untuk Internet Archive (kolom subject)
const IA_SUBJ = { pop: 'pop', rock: 'rock', 'hip-hop': 'hip hop', electronic: 'electronic', 'lo-fi': 'lofi', jazz: 'jazz', acoustic: 'acoustic', 'r&b': 'soul', classical: 'classical', ambient: 'ambient', metal: 'metal', folk: 'folk', reggae: 'reggae', house: 'house', soundtrack: 'soundtrack', latin: 'latin' };
const gkey = s => { s = String(s || '').toLowerCase().trim(); if (/hip|rap/.test(s)) return 'hip-hop'; if (/lo-?fi/.test(s)) return 'lo-fi'; if (/r&b|rnb|soul/.test(s)) return 'r&b'; if (/electro|edm|techno|trance/.test(s)) return 'electronic'; if (/klasik|classic/.test(s)) return 'classical'; if (/akustik|acoustic/.test(s)) return 'acoustic'; return GEN[s] ? s : ''; };
const ID = /^(au|ia):([A-Za-z0-9][A-Za-z0-9._-]{0,120})$/;

const au = async (path, params = {}) => (await getJson(`${AU}/v1${path}?` + new URLSearchParams({ ...params, app_name: APP }), { timeout: 12000 })).data;

function track(t, album) {
  if (!t || !t.id || !t.title || t.is_streamable === false || t.is_stream_gated || t.is_delete || t.is_unlisted) return null;
  const a = t.artwork || {};
  return { id: 'au:' + t.id, src: 'audius', title: t.title, artist: (t.user && (t.user.name || t.user.handle)) || '', album: album || '', genre: t.genre || '', duration: Math.round(t.duration || 0), cover: a['480x480'] || a['150x150'] || '', coverLg: a['1000x1000'] || a['480x480'] || '', dl: !!(t.is_downloadable && !t.is_download_gated), link: t.permalink ? 'https://audius.co' + t.permalink : '', license: t.license || '' };
}
const list = (a, al) => (Array.isArray(a) ? a : []).map(t => track(t, al)).filter(Boolean);
const dedupe = arr => { const s = new Set(); return arr.filter(t => t && !s.has(t.id) && s.add(t.id)); };
const mix = (a, b) => { const out = []; for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) out.push(a[i]); if (b[i]) out.push(b[i]); } return dedupe(out); };

/* ---------------- Audius ---------------- */
async function audius(p) {
  let items;
  if (p.trending) return list(await au('/tracks/trending', GEN[p.genre] ? { genre: GEN[p.genre], time: 'week' } : { time: 'week' })).slice(0, 24);
  if (p.type === 'artist') {
    const us = ((await au('/users/search', { query: p.q, limit: 5 })) || []).filter(u => u.track_count > 0).slice(0, 2);
    items = (await Promise.all(us.map(u => au('/users/' + u.id + '/tracks', { limit: 25, sort: 'plays' }).then(l => list(l)).catch(() => [])))).flat();
  } else if (p.type === 'album') {
    const ps = (await au('/playlists/search', { query: p.q, limit: 8 })) || [];
    const al = (ps.some(x => x.is_album) ? ps.filter(x => x.is_album) : ps).slice(0, 2);
    items = (await Promise.all(al.map(x => au('/playlists/' + x.id + '/tracks').then(l => list(l, x.playlist_name)).catch(() => [])))).flat();
  } else if (p.type === 'genre' && GEN[gkey(p.q)]) items = list(await au('/tracks/trending', { genre: GEN[gkey(p.q)], time: 'month' }));
  if (items && items.length) return items;
  // pencarian umum: judul + lagu terpopuler dari artis/band yang namanya cocok
  const [byTitle, byArtist] = await Promise.all([
    au('/tracks/search', { query: p.q, limit: 30 }).then(l => list(l)).catch(() => []),
    p.type === 'track' || p.type === 'song' ? [] : au('/users/search', { query: p.q, limit: 3 }).then(us => Promise.all((us || []).filter(u => u.track_count > 0).slice(0, 1).map(u => au('/users/' + u.id + '/tracks', { limit: 15, sort: 'plays' }).then(l => list(l)).catch(() => [])))).then(r => r.flat()).catch(() => [])
  ]);
  return dedupe(byTitle.concat(byArtist));
}

/* ---------------- Internet Archive ---------------- */
const luc = s => String(s || '').replace(/[+\-&|!(){}[\]^"~*?:\\/]/g, ' ').replace(/\s+/g, ' ').trim();
const IA_SCOPE = 'mediatype:audio AND collection:(opensource_audio OR netlabels OR audio_music OR 78rpm OR etree)';
async function archive(p) {
  const w = luc(p.q).split(' ').filter(Boolean).slice(0, 6); if (!w.length && !p.trending) return [];
  let q;
  if (p.trending) q = IA_SUBJ[p.genre] ? `subject:(${IA_SUBJ[p.genre]}) AND ${IA_SCOPE}` : `collection:(netlabels) AND mediatype:audio`;
  else {
    const all = w.join(' AND ');
    if (p.type === 'artist') q = `creator:(${all})`;
    else if (p.type === 'album' || p.type === 'track' || p.type === 'song') q = `title:(${all})`;
    else if (p.type === 'genre') q = `subject:(${IA_SUBJ[gkey(p.q)] || all})`;
    else q = `(title:(${all}) OR creator:(${all}) OR subject:(${all}))`;
    q += ' AND ' + IA_SCOPE;
  }
  const qs = new URLSearchParams({ q, rows: p.trending ? '12' : '20', output: 'json', page: '1' });
  ['identifier', 'title', 'creator', 'licenseurl', 'subject', 'downloads'].forEach(f => qs.append('fl[]', f));
  qs.append('sort[]', 'downloads desc');
  const d = await getJson(`${IA}/advancedsearch.php?` + qs, { timeout: 12000 });
  const docs = (d && d.response && d.response.docs) || [];
  return dedupe(docs.map(x => {
    const id = String(x.identifier || ''); if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,120}$/.test(id) || !x.title) return null;
    const one = v => String(Array.isArray(v) ? v[0] : v || '');
    const lic = one(x.licenseurl);
    return { id: 'ia:' + id, src: 'archive', title: one(x.title).slice(0, 140), artist: one(x.creator).slice(0, 100), album: '', genre: '', duration: 0, cover: `${IA}/services/img/${id}`, coverLg: `${IA}/services/img/${id}`, dl: true, link: `${IA}/details/${id}`, license: /^https:\/\//.test(lic) ? lic : '' };
  }));
}
const AUDIO_EXT = /\.(mp3|ogg|oga|m4a|flac|wav)$/i;
const fileCache = new Map();
async function iaFile(id) {
  const hit = fileCache.get(id); if (hit && Date.now() - hit.at < 3600e3) return hit.v;
  const d = await getJson(`${IA}/metadata/${encodeURIComponent(id)}`, { timeout: 12000 });
  const files = (d.files || []).filter(f => AUDIO_EXT.test(f.name || '') && !/_spectrogram|\.afpk|_64kb|sample/i.test(f.name) && (+f.size || 0) < 150 * 1048576);
  const rank = f => { const n = f.name.toLowerCase(); return n.endsWith('.mp3') ? 0 : /\.(ogg|oga)$/.test(n) ? 1 : n.endsWith('.m4a') ? 2 : 3; };
  files.sort((a, b) => rank(a) - rank(b) || (a.name < b.name ? -1 : 1));
  const f = files[0]; if (!f) throw new Error('Tidak ada file audio pada item ini');
  const m = d.metadata || {}, one = v => String(Array.isArray(v) ? v[0] : v || '');
  const v = { url: `${IA}/download/${encodeURIComponent(id)}/${f.name.split('/').map(encodeURIComponent).join('/')}`, title: one(m.title) || id, artist: one(m.creator) };
  fileCache.set(id, { at: Date.now(), v }); if (fileCache.size > 300) fileCache.delete(fileCache.keys().next().value);
  return v;
}

/* ---------------- Pencarian gabungan ---------------- */
async function search(p) {
  const jobs = [audius(p), archive(p)];
  const [a, b] = await Promise.allSettled(jobs);
  const sources = { audius: a.status === 'fulfilled' ? 'ok' : 'error', archive: b.status === 'fulfilled' ? 'ok' : 'error' };
  if (a.status === 'rejected' && b.status === 'rejected') throw a.reason;
  const au1 = a.status === 'fulfilled' ? a.value : [], ia1 = b.status === 'fulfilled' ? b.value : [];
  const results = p.trending ? au1.concat(ia1.slice(0, 0)) : mix(au1, ia1.slice(0, 15));
  return { results: results.length || !p.trending ? results : ia1, sources, via: 'function' };
}

export default wrap(async req => {
  const wait = rateLimit(req, 'music', 120); if (wait) return tooMany(wait);
  const stream = param(req, 'stream'), dl = param(req, 'download');

  if (stream) {
    const m = ID.exec(stream); if (!m) return fail('ID lagu tidak valid.', 400);
    if (m[1] === 'au') return Response.redirect(`${AU}/v1/tracks/${m[2]}/stream?app_name=${APP}`, 302);
    try { return Response.redirect((await iaFile(m[2])).url, 302); } catch (e) { return fail('Audio tidak ditemukan: ' + e.message, 404); }
  }
  if (dl) {
    const m = ID.exec(dl); if (!m) return fail('ID lagu tidak valid.', 400);
    let url, filename;
    if (m[1] === 'au') {
      let t; try { t = await au('/tracks/' + m[2]); } catch (e) { return fail('Lagu tidak ditemukan.', 404); }
      if (!t || !t.is_downloadable || t.is_download_gated) return json({ allowed: false, message: 'Pemilik hak tidak mengizinkan lagu ini diunduh.' });
      url = `${AU}/v1/tracks/${m[2]}/download?app_name=${APP}`;
      filename = `${t.title} - ${(t.user && t.user.name) || ''}`;
    } else {
      let f; try { f = await iaFile(m[2]); } catch (e) { return fail('Lagu tidak ditemukan: ' + e.message, 404); }
      url = f.url; filename = `${f.title}${f.artist ? ' - ' + f.artist : ''}`;
    }
    filename = filename.replace(/[\\/:*?"<>|]+/g, ' ').trim();
    if (!param(req, 'proxy')) return json({ allowed: true, url, filename });
    const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(60000) });
    if (!r.ok) return fail('Sumber unduhan gagal (HTTP ' + r.status + ').', 502);
    return new Response(r.body, { headers: { 'Content-Type': r.headers.get('content-type') || 'audio/mpeg', 'Cache-Control': 'no-store', ...CORS } });
  }
  const type = param(req, 'type'), q = param(req, 'q').trim().slice(0, 80), trending = param(req, 'trending');
  if (!trending && !q) return fail('Parameter q wajib.', 400);
  try { return json(await search({ q, type, trending, genre: param(req, 'genre') }), 200, { 'Cache-Control': 'public, max-age=300' }); }
  catch (e) { return fail('Sumber musik tidak dapat dihubungi: ' + e.message, 502); }
});
