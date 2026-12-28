// Backend Rixalys Music. Satu-satunya sumber lagu: penyimpanan S3 (Cloudflare R2 / AWS S3) milik Rixalys. Lirik: LRCLIB (basis data lirik komunitas).
// Param sama dengan yang dipakai frontend:
//   ?q=kata&type=all|track|song|artist|album|genre   ?trending=1&genre=pop   -> { results:[track], sources, via }
//   ?random=1&limit=40&exclude=s3:a,s3:b  -> { results:[track], total } : lagu acak dari seluruh bucket (autoplay)
//   ?random=1&cat=id|en|phonk&exclude=... -> hanya lagu kategori itu (Indonesia / Inggris / Phonk): { results, total, catTotal, fresh }. results kosong = kategori habis.
//   ?trending=1&cat=phonk | ?q=kata&cat=id -> daftar/cari lagu dibatasi satu kategori. Tiap lagu membawa field cat ('id'|'en'|'phonk'|'').
//   ?stream=s3:<id>                      -> audio dari S3 (mendukung Range)
//   ?lyrics=1&title=&artist=&duration=   -> { found, synced, plain, source }
//   ?download=s3:<id>                    -> { allowed, url, filename }
//   ?download=...&proxy=1                -> berkas diteruskan lewat server; mendukung Range (unduhan bisa dilanjutkan)
//   ?cover=s3:<id> | ?cover=gen&title=&artist=  -> gambar sampul (asli dari bucket / tertanam di file / otomatis)
//   ?ping=1                              -> pemanasan: muat daftar lagu S3 sebelum lagu pertama diminta
import { json, fail, wrap, getJson, param, rateLimit, tooMany } from '../lib/util.mjs';
import { storeSearch, storeStream, storeCover, storeRandom, storeWarm, storeList, genCover, storeDirect } from '../lib/music-store.mjs';

const ID = /^s3:([A-Za-z0-9][A-Za-z0-9._-]{0,120})$/;

/* Lagu tanpa gambar sampul diberi sampul otomatis dari server, supaya tidak ada kotak kosong. */
const withGen = (arr, origin) => /^https:\/\//.test(origin || '') ? arr.map(t => (t && !t.cover ? { ...t, cover: `${origin}/api/ryntax-music?cover=gen&title=${encodeURIComponent(String(t.title || '').slice(0, 80))}&artist=${encodeURIComponent(String(t.artist || '').slice(0, 60))}`, coverLg: '' } : t)).map(t => (t && t.cover && !t.coverLg ? { ...t, coverLg: t.cover } : t)) : arr;
const originOf = req => 'https://' + (req.headers.get('x-forwarded-host') || req.headers.get('host') || new URL(req.url).host);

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

/* ---------------- Pencarian ---------------- */
async function search(p) {
  const r = await storeSearch(p, p.origin);
  const results = r || [];
  return { results: withGen(results, p.origin), sources: { s3: r === null ? 'off' : 'ok' }, via: 'function' };
}

export default wrap(async req => {
  const stream = param(req, 'stream'), dl = param(req, 'download'), cover = param(req, 'cover');
  /* permintaan audio (tiap potongan Range dihitung satu kali) punya jatah sendiri yang longgar, supaya lagu tidak tersendat kena batas 429 */
  /* sampul: satu daftar bisa memuat 30-40 gambar sekaligus, jadi punya jatah sendiri; kalau ikut jatah 120/menit gambar sisanya kena 429 lalu kosong */
  const wait = stream ? rateLimit(req, 'music-stream', 1500) : cover ? rateLimit(req, 'music-cover', 1200) : rateLimit(req, 'music', 120); if (wait) return tooMany(wait);
  if (cover) {
    if (cover === 'gen') return genCover(param(req, 'title'), param(req, 'artist'));
    const m = ID.exec(cover); if (!m) return fail('ID sampul tidak valid.', 400);
    try { const c = await storeCover(m[1]); return c || fail('Lagu tidak ada di Koleksi Rixalys.', 404); } catch (e) { return genCover('', '', true); /* S3 sedang bermasalah: tetap kirim gambar (tidak di-cache lama) */ }
  }
  if (param(req, 'ping')) {
    // pemanasan: bangunkan fungsi serverless dan muat daftar lagu S3 lebih dulu
    let s3 = 'off'; try { s3 = (await storeWarm()) ? 'ok' : 'off'; } catch (e) { s3 = 'error'; }
    return json({ ok: true, s3 }, 200, { 'Cache-Control': 'no-store' });
  }
  if (param(req, 'list')) {
    // ?list=1&offset=0&limit=60 -> { results:[track], total, offset } : seluruh koleksi, terbaru dulu, per halaman
    try {
      const off = Math.max(0, Math.floor(+param(req, 'offset')) || 0), r = await storeList(off, +param(req, 'limit') || 60, originOf(req));
      return json({ results: r ? r.tracks : [], total: r ? r.total : 0, offset: off, s3: r ? 'ok' : 'off', via: 'function' }, 200, { 'Cache-Control': 'no-store' });
    } catch (e) { return fail('Penyimpanan musik (S3) tidak dapat dihubungi: ' + e.message, 502); }
  }
  if (param(req, 'random')) {
    // ?random=1&limit=40&exclude=s3:a,s3:b -> { results:[track], total, via } : lagu acak dari SELURUH bucket (untuk lanjutan antrean/autoplay)
    const ex = param(req, 'exclude').split(',').map(s => s.trim()).filter(s => ID.test(s)).slice(0, 150);
    try {
      const cat = param(req, 'cat'), r = await storeRandom(+param(req, 'limit') || 40, ex, originOf(req), /^(id|en|phonk)$/.test(cat) ? cat : '');
      return json({ results: r ? r.tracks : [], total: r ? r.total : 0, catTotal: r && r.catTotal != null ? r.catTotal : undefined, fresh: r && r.fresh != null ? r.fresh : undefined, s3: r ? 'ok' : 'off', via: 'function' }, 200, { 'Cache-Control': 'no-store' });
    } catch (e) { return fail('Penyimpanan musik (S3) tidak dapat dihubungi: ' + e.message, 502); }
  }
  if (param(req, 'lyrics')) {
    const title = param(req, 'title').trim().slice(0, 120); if (!title) return fail('Parameter title wajib.', 400);
    return json(await lyrics(title, param(req, 'artist').trim().slice(0, 100), Math.round(+param(req, 'duration')) || 0), 200, { 'Cache-Control': 'public, max-age=86400' });
  }

  if (stream) {
    const m = ID.exec(stream); if (!m) return fail('ID lagu tidak valid.', 400);
    if (param(req, 'direct')) {
      try { const u = await storeDirect(m[1]); if (u) return new Response(null, { status: 302, headers: { Location: u, 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' } }); } catch (e) { /* lanjut lewat server */ }
    }
    try { const d = await storeStream(m[1], req); return d ? d.res : fail('Lagu tidak ada di Koleksi Rixalys.', 404); } catch (e) { return fail('Audio S3 tidak tersedia: ' + e.message, 502); }
  }
  if (dl) {
    const m = ID.exec(dl); if (!m) return fail('ID lagu tidak valid.', 400);
    if (!param(req, 'proxy')) return json({ allowed: true, url: '/api/ryntax-music?stream=' + dl, filename: 'Koleksi Rixalys' });
    try { const d = await storeStream(m[1], req); return d ? d.res : fail('Lagu tidak ada di Koleksi Rixalys.', 404); } catch (e) { return fail('Audio S3 tidak tersedia: ' + e.message, 502); }
  }
  const type = param(req, 'type'), q = param(req, 'q').trim().slice(0, 80), trending = param(req, 'trending');
  if (!trending && !q) return fail('Parameter q wajib.', 400);
  try { return json(await search({ q, type, trending, genre: param(req, 'genre'), cat: param(req, 'cat'), limit: param(req, 'limit'), origin: originOf(req) }), 200, { 'Cache-Control': 'public, max-age=300' }); }
  catch (e) { return fail('Penyimpanan musik (S3) tidak dapat dihubungi: ' + e.message, 502); }
});
