// Backend Ryntax Music. Sumber legal: Audius (lagu artis independen) + Jamendo (musik Creative Commons, butuh JAMENDO_CLIENT_ID)
// + Internet Archive (musik bebas/CC/domain publik). Lirik: LRCLIB (basis data lirik komunitas).
// Param sama dengan yang dipakai frontend:
//   ?q=kata&type=all|track|song|artist|album|genre   ?trending=1&genre=pop   -> { results:[track], sources, via }
//   ?stream=au:<id> | ja:<id> | ia:<id> | dr:<id> (Google Drive, Koleksi Ryntax)  -> redirect ke audio stream
//   ?lyrics=1&title=&artist=&duration=   -> { found, synced, plain, source }
//   ?download=au:<id> | ja:<id> | ia:<id> -> { allowed, url, filename, message }
//   ?download=...&proxy=1                -> berkas diteruskan lewat server (bila browser memblokir unduhan langsung); mendukung Range (unduhan bisa dilanjutkan)
//   ?cover=dr:<id> | ?cover=gen&title=&artist=  -> gambar sampul (asli dari Drive / tertanam di file / otomatis)
//   ?ping=1                              -> pemanasan: siapkan token Google + daftar lagu Drive sebelum lagu pertama diminta
import { json, fail, wrap, getJson, param, rateLimit, tooMany, CORS, env } from '../lib/util.mjs';
import { driveSearch, driveStream, driveCover, driveRandom, driveWarm, genCover } from '../lib/drive.mjs';

const AU = 'https://api.audius.co', APP = 'RyntaxMusic', IA = 'https://archive.org';
const GEN = { pop: 'Pop', rock: 'Rock', 'hip-hop': 'Hip-Hop/Rap', electronic: 'Electronic', 'lo-fi': 'Lo-Fi', jazz: 'Jazz', acoustic: 'Acoustic', 'r&b': 'R&B/Soul', classical: 'Classical', ambient: 'Ambient', metal: 'Metal', folk: 'Folk', reggae: 'Reggae', house: 'House', soundtrack: 'Soundtrack', latin: 'Latin' };
// kata kunci genre untuk Internet Archive (kolom subject)
const IA_SUBJ = { pop: 'pop', rock: 'rock', 'hip-hop': 'hip hop', electronic: 'electronic', 'lo-fi': 'lofi', jazz: 'jazz', acoustic: 'acoustic', 'r&b': 'soul', classical: 'classical', ambient: 'ambient', metal: 'metal', folk: 'folk', reggae: 'reggae', house: 'house', soundtrack: 'soundtrack', latin: 'latin' };
const gkey = s => { s = String(s || '').toLowerCase().trim(); if (/hip|rap/.test(s)) return 'hip-hop'; if (/lo-?fi/.test(s)) return 'lo-fi'; if (/r&b|rnb|soul/.test(s)) return 'r&b'; if (/electro|edm|techno|trance/.test(s)) return 'electronic'; if (/klasik|classic/.test(s)) return 'classical'; if (/akustik|acoustic/.test(s)) return 'acoustic'; return GEN[s] ? s : ''; };
const isID = p => p.lang === 'id' || p.genre === 'indonesia' || (p.type === 'genre' && /^(lagu\s+)?indonesia$/i.test(String(p.q || '').trim()));
const ID = /^(au|ja|ia|it|dr):([A-Za-z0-9][A-Za-z0-9._-]{0,120})$/;
// Pengalihan ke sumber audio. Di-cache singkat oleh browser: tiap potongan Range/seek tidak perlu menanyakan alamat lagi. CORS agar fetch() (preload/unduhan) ikut mengikuti.
const redir = url => new Response(null, { status: 302, headers: { Location: url, 'Cache-Control': 'private, max-age=600', ...CORS } });
// fetch dengan batas waktu hanya sampai header tiba (isi file dialirkan tanpa batas waktu tetap)
async function fetchHdr(url, opt = {}, ms = 15000) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { ...opt, signal: ctl.signal }); } finally { clearTimeout(t); }
}

const au = async (path, params = {}) => (await getJson(`${AU}/v1${path}?` + new URLSearchParams({ ...params, app_name: APP }), { timeout: 12000 })).data;

function track(t, album) {
  if (!t || !t.id || !t.title || t.is_streamable === false || t.is_stream_gated || t.is_delete || t.is_unlisted) return null;
  const a = t.artwork || {};
  return { id: 'au:' + t.id, src: 'audius', title: t.title, artist: (t.user && (t.user.name || t.user.handle)) || '', album: album || '', genre: t.genre || '', duration: Math.round(t.duration || 0), cover: a['480x480'] || a['150x150'] || a['1000x1000'] || '', coverLg: a['1000x1000'] || a['480x480'] || a['150x150'] || '', dl: !!(t.is_downloadable && !t.is_download_gated), link: t.permalink ? 'https://audius.co' + t.permalink : '', license: t.license || '' };
}
const list = (a, al) => (Array.isArray(a) ? a : []).map(t => track(t, al)).filter(Boolean);
const dedupe = arr => { const s = new Set(); return arr.filter(t => t && !s.has(t.id) && s.add(t.id)); };
/* Lagu tanpa gambar sampul (Audius/Archive/Jamendo kadang kosong) diberi sampul otomatis dari server, supaya tidak ada kotak kosong. */
const withGen = (arr, origin) => /^https:\/\//.test(origin || '') ? arr.map(t => (t && !t.cover ? { ...t, cover: `${origin}/api/ryntax-music?cover=gen&title=${encodeURIComponent(String(t.title || '').slice(0, 80))}&artist=${encodeURIComponent(String(t.artist || '').slice(0, 60))}`, coverLg: '' } : t)).map(t => (t && t.cover && !t.coverLg ? { ...t, coverLg: t.cover } : t)) : arr;
const mix = (a, b) => { const out = []; for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) out.push(a[i]); if (b[i]) out.push(b[i]); } return dedupe(out); };

/* ---------------- Audius ---------------- */
async function audius(p) {
  let items;
  if (p.trending && isID(p)) return [];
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

/* ---------------- Jamendo (musik Creative Commons) ---------------- */
const JA = 'https://api.jamendo.com/v3.0';
const jaKey = () => env('JAMENDO_CLIENT_ID');
const jaGet = async (path, params) => (await getJson(`${JA}${path}?` + new URLSearchParams({ client_id: jaKey(), format: 'json', ...params }), { timeout: 12000 })).results || [];
const JA_TAG = { pop: 'pop', rock: 'rock', 'hip-hop': 'hiphop', electronic: 'electronic', 'lo-fi': 'lofi', jazz: 'jazz', acoustic: 'acoustic', 'r&b': 'rnb', classical: 'classical', ambient: 'ambient', metal: 'metal', folk: 'folk', reggae: 'reggae' };
function jaTrack(x) {
  if (!x || !x.id || !x.name || !x.audio) return null;
  return { id: 'ja:' + x.id, src: 'jamendo', title: String(x.name).slice(0, 140), artist: String(x.artist_name || '').slice(0, 100), album: String(x.album_name || '').slice(0, 100), genre: '', duration: +x.duration || 0,
    cover: x.image || x.album_image || '', coverLg: (x.image || x.album_image || '').replace(/([?&])width=\d+/, '$1width=500') , dl: x.audiodownload_allowed === true, link: x.shareurl || '', license: x.license_ccurl || '' };
}
async function jamendo(p) {
  if (!jaKey()) return null;
  const base = { limit: p.trending ? '12' : '20', include: 'licenses', imagesize: '300', audioformat: 'mp32', audiodlformat: 'mp32' };
  let r;
  if (isID(p)) {
    /* Mode Indonesia: lirik berbahasa Indonesia (lang=id) + tag indonesia, digabung */
    const extra = p.trending || p.type === 'genre' || !p.q ? {} : { search: p.q };
    const order = p.trending ? 'popularity_week' : 'popularity_total';
    const [a, b] = await Promise.allSettled([
      jaGet('/tracks/', { ...base, order, lang: 'id', ...extra }),
      jaGet('/tracks/', { ...base, order, fuzzytags: 'indonesia', ...extra })
    ]);
    r = [].concat(a.status === 'fulfilled' ? a.value : [], b.status === 'fulfilled' ? b.value : []);
    return dedupe(r.map(jaTrack).filter(Boolean));
  }
  if (p.trending) r = await jaGet('/tracks/', { ...base, order: 'popularity_week', ...(JA_TAG[p.genre] ? { tags: JA_TAG[p.genre] } : {}) });
  else if (p.type === 'artist') r = await jaGet('/tracks/', { ...base, order: 'popularity_total', artist_name: p.q });
  else if (p.type === 'album') r = await jaGet('/tracks/', { ...base, order: 'popularity_total', album_name: p.q });
  else if (p.type === 'genre') r = await jaGet('/tracks/', { ...base, order: 'popularity_total', tags: JA_TAG[gkey(p.q)] || p.q });
  else if (p.type === 'track' || p.type === 'song') r = await jaGet('/tracks/', { ...base, order: 'relevance', namesearch: p.q });
  else r = await jaGet('/tracks/', { ...base, order: 'relevance', search: p.q });
  return dedupe(r.map(jaTrack).filter(Boolean));
}
const jaCache = new Map();
async function jaFile(id, fmt = 'mp32') {
  const ck = id + ':' + fmt, hit = jaCache.get(ck); if (hit && Date.now() - hit.at < 1800e3) return hit.v;
  if (!jaKey()) throw new Error('Jamendo belum dikonfigurasi');
  const r = (await jaGet('/tracks/', { id, audioformat: fmt, audiodlformat: 'mp32' }))[0];
  if (!r || !r.audio) throw new Error('Lagu tidak ditemukan');
  const v = { url: r.audio, dl: r.audiodownload_allowed === true ? r.audiodownload : '', title: r.name, artist: r.artist_name };
  jaCache.set(ck, { at: Date.now(), v }); if (jaCache.size > 300) jaCache.delete(jaCache.keys().next().value);
  return v;
}

/* ---------------- Apple iTunes Search (metadata + preview resmi) ---------------- */
const IT = 'https://itunes.apple.com';
async function itunes(p) {
  const id = isID(p);
  let term = String(p.q || '').trim();
  if (p.trending) { if (!id) return []; term = 'lagu indonesia terbaru'; }
  else if (id && (p.type === 'genre' || !term)) term = 'lagu indonesia';
  if (!term) return [];
  const countries = id || p.country === 'ID' ? ['ID'] : p.country === 'US' ? ['US'] : ['ID', 'US'];
  const lists = await Promise.all(countries.map(async country => {
    const qs = new URLSearchParams({ term, country, media: 'music', entity: 'song', limit: '18' });
    const d = await getJson(`${IT}/search?${qs}`, { timeout: 12000 });
    return (Array.isArray(d.results) ? d.results : []).map(x => {
      if (!x.trackId || !x.trackName || !x.previewUrl) return null;
      return {
        id: 'it:' + x.trackId, src: 'itunes', title: String(x.trackName).slice(0, 140),
        artist: String(x.artistName || '').slice(0, 100), album: String(x.collectionName || '').slice(0, 100),
        genre: String(x.primaryGenreName || ''), duration: Math.round((+x.trackTimeMillis || 0) / 1000),
        cover: String(x.artworkUrl100 || '').replace(/100x100bb/, '300x300bb'),
        coverLg: String(x.artworkUrl100 || '').replace(/100x100bb/, '600x600bb'),
        dl: false, link: x.trackViewUrl || '', license: 'Apple-provided preview; preview only',
        availability: 'preview', region: country
      };
    }).filter(Boolean);
  }));
  return dedupe(lists.flat());
}
async function itunesFile(id) {
  const d = await getJson(`${IT}/lookup?id=${encodeURIComponent(id)}`, { timeout: 12000 });
  const x = (d.results || []).find(v => v.trackId === Number(id));
  if (!x || !x.previewUrl) throw new Error('Preview resmi tidak tersedia untuk lagu ini');
  return { url: x.previewUrl };
}

/* ---------------- Lirik (LRCLIB) ---------------- */
async function lyrics(title, artist, duration) {
  const H = { 'User-Agent': 'RyntaxMusic/1.0 (https://ryntaxtools.my.id)' };
  const pick = d => d && (d.syncedLyrics || d.plainLyrics) ? { found: true, synced: d.syncedLyrics || '', plain: d.plainLyrics || '', source: 'LRCLIB' } : null;
  try {
    const qs = new URLSearchParams({ track_name: title, artist_name: artist, ...(duration ? { duration: String(duration) } : {}) });
    const r = pick(await getJson('https://lrclib.net/api/get?' + qs, { timeout: 10000, headers: H })); if (r) return r;
  } catch { /* lanjut ke pencarian */ }
  try {
    const arr = await getJson('https://lrclib.net/api/search?' + new URLSearchParams({ track_name: title, ...(artist ? { artist_name: artist } : {}) }), { timeout: 10000, headers: H });
    const r = (Array.isArray(arr) ? arr : []).map(pick).find(Boolean); if (r) return r;
  } catch { /* tidak ada */ }
  return { found: false };
}

/* ---------------- Pencarian gabungan ---------------- */
async function search(p) {
  // Saklar (Vercel env): MUSIC_DRIVE_ONLY=1 -> hanya Koleksi Ryntax (Drive). MUSIC_ITUNES=1 -> aktifkan lagi cuplikan iTunes 30 detik (bawaan: mati).
  const driveOnly = env('MUSIC_DRIVE_ONLY') === '1' || p.source === 'drive', useIt = env('MUSIC_ITUNES') === '1' && !driveOnly;
  const [a, b, j, it, dr] = await Promise.allSettled([driveOnly ? [] : audius(p), driveOnly ? [] : archive(p), driveOnly ? null : jamendo(p), useIt ? itunes(p) : [], driveSearch(p, p.origin)]);
  const st = (x, off) => x.status === 'fulfilled' ? (x.value === null ? 'off' : 'ok') : 'error';
  const sources = { audius: st(a), archive: st(b), jamendo: st(j), itunes: st(it), drive: st(dr) };
  const dr1 = dr.status === 'fulfilled' && dr.value ? dr.value : [];
  if (a.status === 'rejected' && b.status === 'rejected' && j.status !== 'fulfilled') throw a.reason;
  const au1 = a.status === 'fulfilled' ? a.value : [], ia1 = b.status === 'fulfilled' ? b.value : [], ja1 = j.status === 'fulfilled' && j.value ? j.value : [], it1 = it.status === 'fulfilled' ? it.value : [];
  const mix3 = (...ls) => { const out = []; for (let i = 0; i < Math.max(0, ...ls.map(l => l.length)); i++) ls.forEach(l => { if (l[i]) out.push(l[i]); }); return dedupe(out); };
  const merged = p.trending ? (isID(p) ? ja1 : mix3(au1, ja1)) : isID(p) ? mix3(ja1, it1, au1, ia1.slice(0, 6)) : mix3(it1, au1, ja1, ia1.slice(0, 12));
  const results = driveOnly ? dedupe(dr1) : dedupe([...dr1, ...merged]); // Koleksi Ryntax (Drive) tampil paling atas
  return { results: withGen(results.length || !p.trending || isID(p) ? results : ia1, p.origin), sources, via: 'function' };
}

export default wrap(async req => {
  const stream = param(req, 'stream'), dl = param(req, 'download'), cover = param(req, 'cover');
  /* permintaan audio (tiap potongan Range dihitung satu kali) punya jatah sendiri yang longgar, supaya lagu tidak tersendat kena batas 429 */
  /* sampul: satu daftar bisa memuat 30-40 gambar sekaligus, jadi punya jatah sendiri; kalau ikut jatah 120/menit gambar sisanya kena 429 lalu kosong */
  const wait = stream ? rateLimit(req, 'music-stream', 1500) : cover ? rateLimit(req, 'music-cover', 1200) : rateLimit(req, 'music', 120); if (wait) return tooMany(wait);
  if (cover) {
    if (cover === 'gen') return genCover(param(req, 'title'), param(req, 'artist'));
    const m = /^dr:([A-Za-z0-9][A-Za-z0-9._-]{0,120})$/.exec(cover); if (!m) return fail('ID sampul tidak valid.', 400);
    try { const c = await driveCover(m[1]); return c || fail('Lagu tidak ada di Koleksi Ryntax.', 404); } catch (e) { return genCover('', '', true); /* Drive sedang bermasalah: tetap kirim gambar (tidak di-cache lama) */ }
  }
  if (param(req, 'ping')) {
    // pemanasan: bangunkan fungsi serverless, ambil token Google & daftar lagu Drive lebih dulu
    let drive = 'off'; try { drive = (await driveWarm()) ? 'ok' : 'off'; } catch (e) { drive = 'error'; }
    return json({ ok: true, drive }, 200, { 'Cache-Control': 'no-store' });
  }
  if (param(req, 'random')) {
    // ?random=1&limit=40&exclude=dr:a,dr:b -> { results:[track], total, via } : lagu acak dari SELURUH folder Drive (untuk lanjutan antrean/autoplay)
    const ex = param(req, 'exclude').split(',').map(s => s.trim()).filter(s => /^dr:[A-Za-z0-9][A-Za-z0-9._-]{0,120}$/.test(s)).slice(0, 150);
    const origin = 'https://' + (req.headers.get('x-forwarded-host') || req.headers.get('host') || new URL(req.url).host);
    try {
      const r = await driveRandom(+param(req, 'limit') || 40, ex, origin);
      return json({ results: r ? r.tracks : [], total: r ? r.total : 0, drive: r ? 'ok' : 'off', via: 'function' }, 200, { 'Cache-Control': 'no-store' });
    } catch (e) { return fail('Koleksi Ryntax (Drive) tidak dapat dihubungi: ' + e.message, 502); }
  }
  if (param(req, 'lyrics')) {
    const title = param(req, 'title').trim().slice(0, 120); if (!title) return fail('Parameter title wajib.', 400);
    return json(await lyrics(title, param(req, 'artist').trim().slice(0, 100), Math.round(+param(req, 'duration')) || 0), 200, { 'Cache-Control': 'public, max-age=86400' });
  }

  if (stream) {
    const m = ID.exec(stream); if (!m) return fail('ID lagu tidak valid.', 400);
    if (m[1] === 'dr') { try { const d = await driveStream(m[2], req); return d ? d.res : fail('Lagu tidak ada di Koleksi Ryntax.', 404); } catch (e) { return fail('Audio Drive tidak tersedia: ' + e.message, 502); } }
    if (m[1] === 'it') { try { return redir((await itunesFile(m[2])).url); } catch (e) { return fail('Preview tidak tersedia: ' + e.message, 404); } }
    if (m[1] === 'au') return redir(`${AU}/v1/tracks/${m[2]}/stream?app_name=${APP}`);
    if (m[1] === 'ja') { try { return redir((await jaFile(m[2], param(req, 'quality') === 'low' ? 'mp31' : 'mp32')).url); } catch (e) { return fail('Audio tidak ditemukan: ' + e.message, 404); } }
    try { return redir((await iaFile(m[2])).url); } catch (e) { return fail('Audio tidak ditemukan: ' + e.message, 404); }
  }
  if (dl) {
    const m = ID.exec(dl); if (!m) return fail('ID lagu tidak valid.', 400);
    if (m[1] === 'dr') {
      if (!param(req, 'proxy')) return json({ allowed: true, url: '/api/ryntax-music?stream=' + dl, filename: 'Koleksi Ryntax' });
      try { const d = await driveStream(m[2], req); return d ? d.res : fail('Lagu tidak ada di Koleksi Ryntax.', 404); } catch (e) { return fail('Audio Drive tidak tersedia: ' + e.message, 502); }
    }
    if (m[1] === 'it') return json({ allowed: false, message: 'Preview iTunes hanya untuk diputar, bukan untuk diunduh.' });
    let url, filename;
    if (m[1] === 'au') {
      let t; try { t = await au('/tracks/' + m[2]); } catch (e) { return fail('Lagu tidak ditemukan.', 404); }
      if (!t || !t.is_downloadable || t.is_download_gated) return json({ allowed: false, message: 'Pemilik hak tidak mengizinkan lagu ini diunduh.' });
      url = `${AU}/v1/tracks/${m[2]}/download?app_name=${APP}`;
      filename = `${t.title} - ${(t.user && t.user.name) || ''}`;
    } else if (m[1] === 'ja') {
      let f; try { f = await jaFile(m[2]); } catch (e) { return fail('Lagu tidak ditemukan: ' + e.message, 404); }
      if (!f.dl) return json({ allowed: false, message: 'Pemilik hak tidak mengizinkan lagu ini diunduh.' });
      url = f.dl; filename = `${f.title} - ${f.artist || ''}`;
    } else {
      let f; try { f = await iaFile(m[2]); } catch (e) { return fail('Lagu tidak ditemukan: ' + e.message, 404); }
      url = f.url; filename = `${f.title}${f.artist ? ' - ' + f.artist : ''}`;
    }
    filename = filename.replace(/[\\/:*?"<>|]+/g, ' ').trim();
    if (!param(req, 'proxy')) return json({ allowed: true, url, filename });
    // Range diteruskan ke sumber: unduhan bisa dipotong-potong dan dilanjutkan dari byte terakhir bila koneksi terputus
    const rg = req.headers.get('range'), ifr = req.headers.get('if-range');
    let r;
    try { r = await fetchHdr(url, { redirect: 'follow', headers: { ...(rg ? { Range: rg } : {}), ...(ifr ? { 'If-Range': ifr } : {}) } }, 20000); }
    catch (e) { return fail('Sumber unduhan tidak dapat dihubungi.', 502); }
    if (r.status === 416) return new Response(null, { status: 416, headers: { 'Content-Range': r.headers.get('content-range') || 'bytes */*', ...CORS } });
    if (!r.ok && r.status !== 206) return fail('Sumber unduhan gagal (HTTP ' + r.status + ').', 502);
    const h = { 'Content-Type': r.headers.get('content-type') || 'audio/mpeg', 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes', 'Access-Control-Expose-Headers': 'Content-Range, Content-Length, Accept-Ranges, ETag', ...CORS };
    for (const k of ['content-length', 'content-range', 'etag']) if (r.headers.get(k)) h[k] = r.headers.get(k);
    return new Response(r.body, { status: r.status === 206 ? 206 : 200, headers: h });
  }
  const type = param(req, 'type'), q = param(req, 'q').trim().slice(0, 80), trending = param(req, 'trending');
  if (!trending && !q) return fail('Parameter q wajib.', 400);
  try { return json(await search({ q, type, trending, source: param(req, 'source'), genre: param(req, 'genre'), lang: param(req, 'lang') === 'id' ? 'id' : '', origin: 'https://' + (req.headers.get('x-forwarded-host') || req.headers.get('host') || new URL(req.url).host) }), 200, { 'Cache-Control': 'public, max-age=300' }); }
  catch (e) { return fail('Sumber musik tidak dapat dihubungi: ' + e.message, 502); }
});
