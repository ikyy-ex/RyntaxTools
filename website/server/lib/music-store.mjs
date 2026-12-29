// Penyimpanan musik Rixalys = AWS S3 / Cloudflare R2 (S3-compatible). Satu-satunya sumber musik Rixalys Music.
// Daftar lagu dibaca dari bucket (opsional hanya di bawah S3_MUSIC_PREFIX), audio dialirkan lewat server dengan dukungan Range.
// Hanya membaca. Kunci akses tetap di server (lihat lib/s3.mjs untuk daftar variabel lingkungan).
//
// Konvensi isi bucket:
//   Artis - Judul.mp3                 -> artis & judul diambil dari nama file (boleh di dalam folder)
//   Artis - Judul [pop, santai].mp3   -> penanda genre/suasana opsional di akhir nama
//   Folder/Judul.mp3                  -> tanpa " - ", artis = nama folder, album = nama folder
//   Artis - Judul.jpg                 -> sampul lagu (nama sama dengan lagu); cover.jpg di folder/akar = sampul bawaan
import { createHash } from 'node:crypto';
import { s3Ready, s3Prefix, s3List, s3Get, s3Bytes, s3Presign } from './s3.mjs';
import { catOf, catExplicit, catFromLang, catHint, catFromGenreParam, CAT_KEYS } from './music-cat.mjs';

export const storeReady = s3Ready;
const sha1 = v => createHash('sha1').update(v).digest('hex');
const EXT = /\.(mp3|m4a|aac|wav|flac|ogg|opus|weba)$/i;
const IMG = /\.(jpe?g|png|webp)$/i;
const IMG_MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const EXT_MIME = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', flac: 'audio/flac', ogg: 'audio/ogg', opus: 'audio/ogg', weba: 'audio/webm' };
const extOf = n => ((/\.([A-Za-z0-9]{2,5})$/.exec(n || '') || [])[1] || '').toLowerCase();
const audioMime = n => EXT_MIME[extOf(n)] || 'audio/mpeg';
const stem = k => String(k).replace(/\.[A-Za-z0-9]{2,5}$/, '').toLowerCase();
const dirOf = k => k.slice(0, k.lastIndexOf('/') + 1);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const meta = new Map(); // id pendek (tanpa "s3:") -> { key, mime, size, mt, cover }
/* Genre & suasana lagu (dipakai Smart Autoplay): penanda di nama file ("Artis - Judul [pop, santai].mp3"), lalu tag genre ID3 di dalam file. */
const GENRES = [['phonk', /phonk/], ['lo-fi', /lo-?fi/], ['hip-hop', /hip-?\s?hop|\brap\b/], ['r&b', /r&b|\brnb\b|soul/], ['electronic', /electro|\bedm\b|techno|trance|house|dubstep|dance/], ['acoustic', /acoustic|akustik/], ['classical', /classic|klasik/], ['ambient', /ambient/], ['jazz', /jazz/], ['metal', /metal/], ['rock', /rock|punk/], ['folk', /folk/], ['reggae', /reggae/], ['pop', /pop/]];
const genreKey = s => { s = String(s || '').toLowerCase(); const g = GENRES.find(x => x[1].test(s)); return g ? g[0] : ''; };
const MOOD = /\b(sedih|galau|mellow|santai|chill|tenang|semangat|upbeat|ceria|happy|romantis|koplo|dangdut)\b/g;

function toTrack(f) {
  const name = f.key.slice(f.key.lastIndexOf('/') + 1), pre = s3Prefix();
  let base = name.replace(EXT, '').replace(/_/g, ' ').trim(), tags = '';
  base = base.replace(/\s*\[([^\]]*)\]\s*$/, (all, x) => { if (!genreKey(x) && !catExplicit(x) && !new RegExp(MOOD.source, 'i').test(x)) return all; tags = x; return ''; }).trim();
  const rel = f.key.startsWith(pre) ? f.key.slice(pre.length) : f.key, parts = rel.split('/'), folder = parts.length > 1 ? parts[parts.length - 2].replace(/_/g, ' ').trim() : '';
  const genre = genreKey(tags), explicit = catExplicit(tags + ' / ' + parts.slice(0, -1).join(' / ')), mood = [...new Set(tags.toLowerCase().match(MOOD) || [])].join(' ');
  const i = base.indexOf(' - ');
  const artist = i > 0 ? base.slice(0, i).trim() : (folder || 'Koleksi Rixalys');
  const title = (i > 0 ? base.slice(i + 3) : base).trim() || 'Tanpa judul';
  const sid = sha1(f.key).slice(0, 24);
  meta.set(sid, { key: f.key, mime: audioMime(name), size: f.size || 0, mt: f.mt || '', etag: f.etag || '' });
  const t = { id: 's3:' + sid, src: 's3', title: title.slice(0, 140), artist: artist.slice(0, 100), album: (folder || 'Koleksi Rixalys').slice(0, 100), genre, mood, duration: 0,
    cover: '', coverLg: '', dl: true, link: '', license: 'Koleksi Rixalys', availability: 'full' };
  /* kategori: penanda eksplisit (tag nama file / folder) menang; tebakan judul+artis disimpan terpisah sebagai petunjuk (hint) */
  t.cat = explicit || (genre === 'phonk' ? 'phonk' : ''); t.hint = t.cat ? '' : catOf({ title: t.title, artist: t.artist, album: '', genre, mood });
  return t;
}

let cache = null, inflight = null, forcedAt = 0;
/* Daftar lagu disimpan 5 menit. Setelah kedaluwarsa, daftar lama langsung dipakai sambil diperbarui di latar belakang
   (pemutaran tidak menunggu bucket), dan bila bucket sedang bermasalah daftar lama tetap dipakai. Permintaan serentak berbagi satu pemanggilan. */
export async function storeTracks(force = false) {
  if (!storeReady()) return null;
  if (!force && cache) {
    if (Date.now() - cache.at >= 300e3) refresh().catch(() => { });
    return cache.v;
  }
  try { return await refresh(); } catch (e) { if (cache) return cache.v; throw e; }
}
const refresh = () => inflight || (inflight = loadList().finally(() => { inflight = null; }));
async function loadList() {
  const files = await s3List(), pre = s3Prefix().toLowerCase(), imgs = new Map();
  for (const f of files) if (IMG.test(f.key)) imgs.set(stem(f.key), { key: f.key, mime: IMG_MIME[extOf(f.key)] || 'image/jpeg' });
  const v = files.filter(f => EXT.test(f.key)).sort((a, b) => (a.mt < b.mt ? 1 : a.mt > b.mt ? -1 : 0)).map(f => {
    const t = toTrack(f);
    meta.get(t.id.slice(3)).cover = imgs.get(stem(f.key)) || imgs.get(dirOf(f.key).toLowerCase() + 'cover') || imgs.get(pre + 'cover') || imgs.get('cover') || null;
    return t;
  });
  cache = { at: Date.now(), v, byId: new Map(v.map(t => [t.id, t])) }; return v;
}
// Pemanasan: muat daftar lagu sebelum lagu pertama diminta (dipanggil dari ?ping=1).
export async function storeWarm() { if (!storeReady()) return false; await storeTracks(); return true; }
async function findTrack(id) {
  const list = await storeTracks(); if (list === null) throw new Error('Penyimpanan S3 belum dikonfigurasi');
  const key = 's3:' + id; let hit = cache.byId.get(key);
  if (!hit && Date.now() - forcedAt > 30e3) { forcedAt = Date.now(); await storeTracks(true); hit = cache.byId.get(key); } // lagu baru diunggah; maks. 1 muat ulang / 30 dtk
  return hit || null;
}

/* Kategori akhir: penanda eksplisit > tag ID3 (genre/bahasa) yang sudah dibaca > tebakan judul+artis. hint dibuang dari respons. */
const tagInfo = new Map(); // "id|modifiedTime" -> { g: genre, c: kategori dari tag ('' bila tag tidak memberi petunjuk) }
const tagKey = t => t.id + '|' + ((meta.get(t.id.slice(3)) || {}).mt || '');
export const finalCat = t => t.cat || (tagInfo.get(tagKey(t)) || {}).c || t.hint || '';
const shape = (t, origin) => {
  const { hint, ...o } = t; o.cat = finalCat(t);
  const g = (tagInfo.get(tagKey(t)) || {}).g; if (!o.genre && g) o.genre = g;
  if (!/^https:\/\//.test(origin)) return o;
  const u = `${origin}/api/ryntax-music?cover=${t.id}`; return { ...o, cover: u, coverLg: u };
};
const coverUrl = shape;

// Cari/urutkan lagu untuk endpoint search. trending = lagu terbaru diunggah.
export async function storeSearch(p, origin = '') {
  const all = await storeTracks(); if (all === null) return null;
  const want = CAT_KEYS.includes(p.cat) ? p.cat : catFromGenreParam(p.genre); /* ?cat=id|en|phonk, atau chip genre "Indonesia"/"Phonk" */
  const pool = want ? await pickCat(all, want, 400) : all;
  if (p.trending) return pool.slice(0, 12).map(t => coverUrl(t, origin));
  const words = String(p.q || '').toLowerCase().trim().split(/\s+/).filter(Boolean); if (!words.length) return [];
  const hit = t => { const hay = (t.title + ' ' + t.artist + ' ' + t.album + ' ' + t.genre + ' ' + (t.mood || '')).toLowerCase(); return words.every(w => hay.includes(w)); };
  const lim = Math.min(300, Math.max(1, Math.floor(+p.limit) || 100)); /* dulu tetap 30; sekarang 100 (maks. 300 lewat ?limit=) */
  return pool.filter(hit).slice(0, lim).map(t => coverUrl(t, origin));
}

// Daftar LENGKAP koleksi (terbaru dulu) per halaman, untuk "Minta lagu" di Rixalys Together.
export async function storeList(offset = 0, limit = 60, origin = '') {
  const all = await storeTracks(); if (all === null) return null;
  const o = Math.max(0, Math.floor(+offset) || 0), n = Math.min(100, Math.max(1, Math.floor(+limit) || 60));
  return { total: all.length, tracks: all.slice(o, o + n).map(t => coverUrl(t, origin)) };
}

/* Tag TCON (genre) dan TLAN (bahasa) dibaca dari 16 KB pertama file. Hasil diingat (tagInfo); dibatasi waktu agar respons tidak lambat. */
const fetchHead = (sid, n, ms = 20000, from = 0) => { const m = meta.get(sid); if (!m) throw new Error('lagu tidak dikenal'); return s3Bytes(m.key, n, from, ms); };
function id3Text(buf, want) {
  if (!buf || buf.length < 10 || buf.toString('latin1', 0, 3) !== 'ID3') return '';
  const ver = buf[3], end = Math.min(10 + syncsafe(buf, 6), buf.length); if (ver < 3) return '';
  let pos = 10;
  while (pos + 10 <= end) {
    const id = buf.toString('latin1', pos, pos + 4); if (!/^[A-Z0-9]{4}$/.test(id)) break;
    const size = ver === 4 ? syncsafe(buf, pos + 4) : be32(buf, pos + 4), stop = pos + 10 + size; if (size <= 0 || stop > end) break;
    if (id === want) {
      const enc = buf[pos + 10], body = buf.subarray(pos + 11, stop);
      const t = enc === 1 || enc === 2 ? new TextDecoder(enc === 2 || body[0] === 0xFE ? 'utf-16be' : 'utf-16le').decode(body) : body.toString(enc === 3 ? 'utf8' : 'latin1');
      return t.replace(/\0+/g, ' ').trim();
    }
    pos = stop;
  }
  return '';
}
const isMp3 = t => /^audio\/mpeg/.test((meta.get(t.id.slice(3)) || {}).mime || '');
/* Baca tag genre + bahasa untuk lagu yang belum jelas kategorinya/genrenya. Aman dipanggil berulang (hasil di-cache). */
async function readTags(tracks, budget = 1500) {
  const until = Date.now() + budget;
  const todo = tracks.filter(t => (!t.genre || !finalCat(t)) && !tagInfo.has(tagKey(t)) && isMp3(t));
  let i = 0;
  const work = async () => {
    while (i < todo.length && Date.now() < until) {
      const t = todo[i++];
      try {
        const b = await fetchHead(t.id.slice(3), 16384, Math.max(300, until - Date.now()));
        if (!b) continue;
        const tcon = id3Text(b, 'TCON'), g = genreKey(tcon), c = g === 'phonk' ? 'phonk' : (catFromLang(id3Text(b, 'TLAN')) || catExplicit(tcon));
        tagInfo.set(tagKey(t), { g, c });
      } catch { /* dicoba lagi lain waktu */ }
    }
  };
  await Promise.all(Array.from({ length: 8 }, work));
  if (tagInfo.size > 4000) tagInfo.clear();
}
async function fillGenres(tracks, budget = 1500) { await readTags(tracks, budget); return tracks; }
/* Semua lagu dalam satu kategori. Lagu yang belum bisa dikenali dari nama/folder dibantu tag ID3-nya (maks. 40 per permintaan, sisanya di permintaan berikutnya). */
async function pickCat(all, want, limit = 400) {
  const unk = all.filter(t => !finalCat(t) && !tagInfo.has(tagKey(t)) && isMp3(t)).slice(0, 40);
  if (unk.length) await readTags(unk, 1200);
  return all.filter(t => finalCat(t) === want).slice(0, limit);
}

// Lagu ACAK dari SELURUH isi bucket (bukan hasil pencarian). exclude = id 's3:...' yang baru diputar supaya tidak berulang.
// Bila sisa lagu (setelah exclude) kurang dari n, kekurangannya diisi dari lagu yang dikecualikan agar koleksi kecil tetap bisa diputar terus.
const shufArr = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export async function storeRandom(n = 40, exclude = [], origin = '', cat = '') {
  const all = await storeTracks(); if (all === null) return null;
  n = Math.min(100, Math.max(1, Math.floor(+n) || 40));
  const ex = new Set(exclude);
  if (CAT_KEYS.includes(cat)) {
    /* Mode kategori KETAT: hanya lagu dari kategori itu. Tidak ada isi-ulang dari lagu yang dikecualikan:
       bila hasilnya kosong, pemutar tahu kategori ini sudah habis dan memakai "lagu serupa". */
    const inCat = await pickCat(all, cat), fresh = shufArr(inCat.filter(t => !ex.has(t.id)));
    const pick = fresh.slice(0, n);
    return { total: all.length, catTotal: inCat.length, fresh: fresh.length, tracks: (await fillGenres(pick)).map(t => coverUrl(t, origin)) };
  }
  const fresh = shufArr(all.filter(t => !ex.has(t.id)));
  const pick = fresh.slice(0, n);
  if (pick.length < n) pick.push(...shufArr(all.filter(t => ex.has(t.id))).slice(0, n - pick.length));
  return { total: all.length, tracks: (await fillGenres(pick)).map(t => coverUrl(t, origin)) };
}

// Sampul lagu: gambar asli di bucket (nama sama dengan lagu, atau cover.jpg), lalu sampul tertanam di file lagu, terakhir dibuat otomatis (SVG).
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function svgCover(title, artist) {
  let h = 0; for (const ch of title + artist) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const a = h % 360, b = (a + 55) % 360;
  const words = String(title).replace(/[^\p{L}\p{N} ]/gu, '').trim().split(/\s+/).filter(Boolean);
  const ini = ((words[0] || '?')[0] + (words[1] ? words[1][0] : '')).toUpperCase();
  const line = (t, n) => esc(t.length > n ? t.slice(0, n - 1) + '…' : t);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${a},70%,45%)"/><stop offset="1" stop-color="hsl(${b},75%,28%)"/></linearGradient></defs><rect width="600" height="600" fill="url(#g)"/><circle cx="470" cy="130" r="150" fill="#fff" opacity=".08"/><text x="300" y="330" text-anchor="middle" font-family="Arial,sans-serif" font-size="190" font-weight="700" fill="#fff" opacity=".92">${esc(ini)}</text><text x="300" y="450" text-anchor="middle" font-family="Arial,sans-serif" font-size="34" fill="#fff" opacity=".9">${line(title, 28)}</text><text x="300" y="495" text-anchor="middle" font-family="Arial,sans-serif" font-size="26" fill="#fff" opacity=".65">${line(artist, 32)}</text></svg>`;
}
// ---------- Sampul asli dari tag di dalam file lagu (mp3 ID3, FLAC, M4A) ----------
const syncsafe = (b, o) => ((b[o] & 127) << 21) | ((b[o + 1] & 127) << 14) | ((b[o + 2] & 127) << 7) | (b[o + 3] & 127);
const be32 = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
function sniff(b) {
  if (b.length > 3 && b[0] === 0xFF && b[1] === 0xD8) return 'image/jpeg';
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47) return 'image/png';
  if (b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return '';
}
const pic = img => { const mime = sniff(img); return mime ? { buf: img, mime } : null; };
function id3Picture(buf) {
  if (buf.length < 10 || buf.toString('latin1', 0, 3) !== 'ID3') return null;
  const ver = buf[3], flags = buf[5], end = Math.min(10 + syncsafe(buf, 6), buf.length);
  let tag = buf.subarray(10, end);
  if ((flags & 0x80) && ver < 4) tag = Buffer.from(tag.toString('latin1').replace(/\xFF\x00/g, '\xFF'), 'latin1');
  let pos = 0;
  if ((flags & 0x40) && ver >= 3 && tag.length >= 4) pos += ver === 4 ? syncsafe(tag, 0) : 4 + be32(tag, 0);
  const idLen = ver === 2 ? 3 : 4, hdr = ver === 2 ? 6 : 10;
  while (pos + hdr <= tag.length) {
    const id = tag.toString('latin1', pos, pos + idLen); if (!/^[A-Z0-9]+$/.test(id)) break;
    const size = ver === 2 ? ((tag[pos + 3] << 16) | (tag[pos + 4] << 8) | tag[pos + 5]) : ver === 4 ? syncsafe(tag, pos + 4) : be32(tag, pos + 4);
    const body = pos + hdr, stop = body + size; if (size <= 0 || stop > tag.length) break;
    if (id === 'APIC' || id === 'PIC') {
      const enc = tag[body]; let p = body + 1;
      if (id === 'APIC') { while (p < stop && tag[p] !== 0) p++; p++; } else p += 3; // tipe MIME / format
      p++; // jenis gambar
      if (enc === 1 || enc === 2) { while (p + 1 < stop && !(tag[p] === 0 && tag[p + 1] === 0)) p += 2; p += 2; } else { while (p < stop && tag[p] !== 0) p++; p++; }
      return pic(tag.subarray(p, stop));
    }
    pos = stop;
  }
  return null;
}
function flacPicture(buf) {
  if (buf.length < 8 || buf.toString('latin1', 0, 4) !== 'fLaC') return null;
  let pos = 4;
  while (pos + 4 <= buf.length) {
    const last = buf[pos] & 0x80, type = buf[pos] & 0x7f, len = (buf[pos + 1] << 16) | (buf[pos + 2] << 8) | buf[pos + 3], b = pos + 4;
    if (b + len > buf.length) return null;
    if (type === 6) {
      let p = b + 4; p += 4 + be32(buf, p); p += 4 + be32(buf, p) + 16; const n = be32(buf, p); p += 4;
      return p + n <= buf.length ? pic(buf.subarray(p, p + n)) : null;
    }
    if (last) break; pos = b + len;
  }
  return null;
}
function m4aPicture(buf) {
  const i = buf.indexOf('covr'); if (i < 0) return null;
  const d = i + 4; if (d + 16 > buf.length || buf.toString('latin1', d + 4, d + 8) !== 'data') return null;
  const size = be32(buf, d); if (d + size > buf.length) return null;
  return pic(buf.subarray(d + 16, d + size));
}
const IMG_H = { 'Cache-Control': 'public, max-age=86400, s-maxage=86400', 'Access-Control-Allow-Origin': '*' };
export const genCover = (title, artist, noCache = false) => new Response(svgCover(String(title || '').slice(0, 80) || 'Lagu', String(artist || '').slice(0, 60)), { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': noCache ? 'no-store' : 'public, max-age=86400', 'Access-Control-Allow-Origin': '*' } });
const emb = new Map(); // id -> { at, ttl, v, tr }  (tr = gagal sementara)
const embJobs = new Map(); let embBusy = 0; const embWait = [];
const embSlot = () => embBusy < 4 ? (embBusy++, Promise.resolve()) : new Promise(r => embWait.push(r)); // maks. 4 pembacaan sampul serentak
const embFree = () => { const n = embWait.shift(); if (n) n(); else embBusy--; };
async function readCover(id) {
  let b = await fetchHead(id, 262144);
  if (!b || b.length < 12) return null;
  if (b.toString('latin1', 0, 3) === 'ID3') {
    const need = Math.min(10 + syncsafe(b, 6), 4194304);
    if (need > b.length) b = await fetchHead(id, need);
    return id3Picture(b);
  }
  if (b.toString('latin1', 0, 4) === 'fLaC') { b = await fetchHead(id, 2097152); return flacPicture(b); }
  if (b.toString('latin1', 4, 8) === 'ftyp') {
    let p = m4aPicture(b); if (p) return p;
    b = await fetchHead(id, 1572864); p = m4aPicture(b); if (p) return p;
    const size = +(meta.get(id) || {}).size || 0; // m4a tanpa "faststart": metadata (moov) ada di ujung file
    if (size > 2 * 1572864) { b = await fetchHead(id, 1572864, 20000, size - 1572864); return m4aPicture(b); }
  }
  return null;
}
async function embeddedCover(id) {
  const hit = emb.get(id); if (hit && Date.now() - hit.at < hit.ttl) return hit;
  if (embJobs.has(id)) return embJobs.get(id);
  const job = (async () => {
    await embSlot();
    try {
      const v = (await readCover(id)) || null;
      const r = { at: Date.now(), ttl: 3600e3, v, tr: false }; emb.set(id, r); return r;
    } catch (e) {
      const r = { at: Date.now(), ttl: 3e3, v: null, tr: true }; emb.set(id, r); return r; // gagal sementara: coba lagi sebentar lagi
    } finally { embFree(); embJobs.delete(id); if (emb.size > 400) emb.delete(emb.keys().next().value); }
  })();
  embJobs.set(id, job); return job;
}

export async function storeCover(id) {
  const list = await storeTracks(); if (list === null) return null;
  const t = await findTrack(id); if (!t) return null;
  let transient = false;
  const c = (meta.get(id) || {}).cover;
  if (c) {
    try {
      const r = await s3Get(c.key, '', 15000);
      return new Response(r.body, { headers: { 'Content-Type': c.mime || 'image/jpeg', ...IMG_H } });
    } catch { transient = true; /* jatuh ke sampul tertanam / otomatis */ }
  }
  const e = await embeddedCover(id); // sampul asli yang tertanam di file lagu
  if (e.v) return new Response(e.v.buf, { headers: { 'Content-Type': e.v.mime, ...IMG_H } });
  transient = transient || e.tr;
  return new Response(svgCover(t.title, t.artist), { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': transient ? 'no-store' : 'public, max-age=86400', 'Access-Control-Allow-Origin': '*' } });
}

/* Audio dikirim per potongan lewat HTTP Range (206), dialirkan langsung (lihat lib/send.mjs):
   - potongan PERTAMA kecil (±512 KB) supaya lagu mulai berbunyi hampir seketika, potongan berikutnya 2 MB;
   - mendukung awalan (bytes=S-E), terbuka (bytes=S-), dan akhiran (bytes=-N), HEAD, ETag/If-Range, dan 416 yang benar;
   - permintaan ke bucket diulang otomatis (backoff) untuk 403/408/429/5xx. */
const FIRST = 512 * 1024, CHUNK = 2 * 1024 * 1024;
export async function storeStream(id, req) {
  const hit = await findTrack(id); if (!hit) return null;
  const m = meta.get(id); if (!m) return null;
  let total = +m.size || 0; const mt = m.mt ? Date.parse(m.mt) || 0 : 0;
  const etag = `"rx-${id}-${total}-${mt}"`, lastMod = mt ? new Date(mt).toUTCString() : '';
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Content-Range, Content-Length, Accept-Ranges, ETag' };
  const base = { 'Content-Type': m.mime, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=86400', ETag: etag, ...(lastMod ? { 'Last-Modified': lastMod } : {}), ...cors };
  const ok = res => ({ res, track: hit });
  const get = async rg => { try { return await s3Get(m.key, rg || ''); } catch (e) { if (e.status === 416) return null; throw e; } };
  let range = req.headers.get('range'); const ir = req.headers.get('if-range');
  if (ir && ir !== etag && ir !== lastMod) range = null; // berkas berubah sejak potongan sebelumnya: kirim ulang utuh
  if (req.method === 'HEAD') return ok(new Response(null, { status: 200, headers: { ...base, ...(total ? { 'Content-Length': String(total) } : {}) } }));
  if (!range && req.headers.get('if-none-match') === etag) return ok(new Response(null, { status: 304, headers: base }));
  const rm = range && /^bytes=(\d*)-(\d*)$/.exec(range);
  /* posisi di luar ukuran yang diingat: file mungkin baru diganti, muat ulang daftar sekali */
  if (rm && total > 0 && rm[1] !== '' && +rm[1] >= total && Date.now() - forcedAt > 30e3) { forcedAt = Date.now(); await storeTracks(true); total = +(meta.get(id) || {}).size || total; }
  if (rm && total > 0 && (rm[1] !== '' || rm[2] !== '')) {
    let s0, e0;
    if (rm[1] === '') { s0 = Math.max(0, total - +rm[2]); e0 = total - 1; }        // akhiran: bytes=-N (pemutar mencari penanda di ujung file)
    else { s0 = +rm[1]; e0 = rm[2] !== '' ? Math.min(+rm[2], total - 1) : total - 1; }
    if (s0 >= total || e0 < s0) return ok(new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + total, ...cors } }));
    e0 = Math.min(e0, s0 + (s0 === 0 ? FIRST : CHUNK) - 1);
    if (rm[2] === '' && total - 1 - e0 < CHUNK / 4) e0 = total - 1; // sisa kecil digabung, tidak perlu permintaan ekor terpisah
    const r = await get(`bytes=${s0}-${e0}`);
    if (!r) return ok(new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + total, ...cors } }));
    const out = { ...base };
    if (r.status === 206) {
      const real = /^bytes (\d+)-(\d+)\/(\d+|\*)$/.exec(r.headers.get('content-range') || '');
      out['Content-Range'] = real ? real[0] : `bytes ${s0}-${e0}/${total}`;
      out['Content-Length'] = String(real ? +real[2] - +real[1] + 1 : e0 - s0 + 1); return ok(new Response(r.body, { status: 206, headers: out })); }
    if (r.headers.get('content-length')) out['Content-Length'] = r.headers.get('content-length'); // bucket mengabaikan Range: kirim utuh
    return ok(new Response(r.body, { status: 200, headers: out }));
  }
  // tanpa Range (atau ukuran tidak diketahui): teruskan apa adanya, dialirkan
  const r = await get(range && !rm ? null : range);
  if (!r) return ok(new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + (total || '*'), ...cors } }));
  const out = { ...base };
  for (const k of ['content-length', 'content-range']) if (r.headers.get(k)) out[k] = r.headers.get(k);
  return ok(new Response(r.body, { status: r.status, headers: out }));
}

/* Alamat langsung ke bucket untuk pemutar (null bila lagu tidak ada). */
export async function storeDirect(id) {
  if (!(await findTrack(id))) return null;
  const m = meta.get(id);
  return m ? s3Presign(m.key, { 'response-content-type': m.mime }) : null;
}
