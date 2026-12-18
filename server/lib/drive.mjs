// Google Drive (Service Account) untuk "Koleksi Ryntax": daftar lagu dari SATU folder + streaming dengan dukungan Range.
// Hanya membaca. Dua mode autentikasi:
//  1) Service Account (GOOGLE_SERVICE_ACCOUNT_JSON) -> folder boleh privat, dibagikan ke email service account.
//  2) API Key (GOOGLE_API_KEY) -> folder harus "Siapa saja yang memiliki link" (Viewer). Dipakai bila organisasi memblokir kunci service account.
// Pengguna tidak perlu login Google; kunci tetap di server.
import { createSign } from 'node:crypto';
import { env } from './util.mjs';

const SCOPE = 'https://www.googleapis.com/auth/drive.readonly';
const API = 'https://www.googleapis.com/drive/v3';
const b64u = v => Buffer.from(v).toString('base64url');

function creds() {
  let email = env('GOOGLE_SA_EMAIL'), key = env('GOOGLE_SA_PRIVATE_KEY');
  const raw = env('GOOGLE_SERVICE_ACCOUNT_JSON');
  if (raw) { try { const j = JSON.parse(raw); email = j.client_email; key = j.private_key; } catch { /* JSON rusak */ } }
  key = String(key || '').replace(/\\n/g, '\n');
  return email && key ? { email, key } : null;
}
const folderId = () => { const f = env('DRIVE_MUSIC_FOLDER_ID'); return /^[A-Za-z0-9_-]{10,}$/.test(f) ? f : ''; };
const apiKey = () => env('GOOGLE_API_KEY');
export const driveReady = () => !!(folderId() && (creds() || apiKey()));
async function auth() {
  if (creds()) return { headers: { Authorization: `Bearer ${await token()}` }, key: '' };
  return { headers: {}, key: apiKey() };
}

let tok = null, tokP = null;
const dropToken = () => { tok = null; };
function token() {
  if (tok && Date.now() < tok.exp - 60e3) return Promise.resolve(tok.v);
  return tokP || (tokP = fetchToken().finally(() => { tokP = null; })); // beberapa permintaan serentak berbagi satu permintaan token
}
async function fetchToken() {
  const c = creds(), now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64u(JSON.stringify({ iss: c.email, scope: SCOPE, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const sig = createSign('RSA-SHA256').update(`${head}.${claim}`).sign(c.key).toString('base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${sig}` }),
    signal: AbortSignal.timeout(12000)
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.access_token) throw new Error('Autentikasi Google Drive gagal');
  tok = { v: d.access_token, exp: Date.now() + (d.expires_in || 3600) * 1000 };
  return tok.v;
}

const EXT = /\.(mp3|m4a|aac|wav|flac|ogg|opus|weba)$/i;
const meta = new Map(); // fileId -> { mime, size, cover }
const covers = new Map(); // nama dasar (huruf kecil) -> { id, mime }; 'cover' = sampul bawaan untuk semua lagu
const baseName = n => String(n || '').replace(/\.[A-Za-z0-9]{2,5}$/, '').replace(/_/g, ' ').trim().toLowerCase();
/* Tipe audio yang dikirim ke browser: ikuti ekstensi file bila tipe di Drive bukan audio (m4a sering tercatat video/mp4 atau octet-stream),
   supaya file tidak salah diberi label audio/mpeg lalu gagal diputar. */
const EXT_MIME = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', flac: 'audio/flac', ogg: 'audio/ogg', opus: 'audio/ogg', weba: 'audio/webm' };
function audioMime(f) {
  const ext = (/\.([A-Za-z0-9]{2,5})$/.exec(f.name || '') || [])[1], byExt = ext && EXT_MIME[ext.toLowerCase()];
  const mt = String(f.mimeType || '').toLowerCase();
  if (byExt && !(/^audio\//.test(mt) && !/x-m4a|x-mp4|mp4a/.test(mt))) return byExt;
  if (/x-m4a|mp4a/.test(mt)) return 'audio/mp4';
  return /^audio\//.test(mt) ? mt : (byExt || 'audio/mpeg');
}
/* Genre & suasana lagu Drive (dipakai Smart Autoplay). Urutan sumber: deskripsi file di Drive ("genre: pop; mood: santai"),
   penanda di nama file ("Artis - Judul [pop, santai].mp3"), lalu tag genre ID3 di dalam file. */
const GENRES = [['lo-fi', /lo-?fi/], ['hip-hop', /hip-?\s?hop|\brap\b/], ['r&b', /r&b|\brnb\b|soul/], ['electronic', /electro|\bedm\b|techno|trance|house|dubstep|dance/], ['acoustic', /acoustic|akustik/], ['classical', /classic|klasik/], ['ambient', /ambient/], ['jazz', /jazz/], ['metal', /metal/], ['rock', /rock|punk/], ['folk', /folk/], ['reggae', /reggae/], ['pop', /pop/]];
const genreKey = s => { s = String(s || '').toLowerCase(); const g = GENRES.find(x => x[1].test(s)); return g ? g[0] : ''; };
const MOOD = /\b(sedih|galau|mellow|santai|chill|tenang|semangat|upbeat|ceria|happy|romantis|koplo|dangdut)\b/g;
function toTrack(f) {
  let base = String(f.name || '').replace(EXT, '').replace(/_/g, ' ').trim();
  let tags = '';
  base = base.replace(/\s*\[([^\]]*)\]\s*$/, (all, x) => { if (!genreKey(x) && !new RegExp(MOOD.source, 'i').test(x)) return all; tags = x; return ''; }).trim();
  const desc = String(f.description || '').slice(0, 300);
  const gd = /genre\s*[:=]\s*([^;,\n]+)/i.exec(desc);
  const genre = genreKey(gd ? gd[1] : '') || genreKey(tags);
  const mood = [...new Set((desc + ' ' + tags).toLowerCase().match(MOOD) || [])].join(' ');
  const i = base.indexOf(' - ');
  const artist = i > 0 ? base.slice(0, i).trim() : 'Koleksi Ryntax';
  const title = (i > 0 ? base.slice(i + 3) : base).trim() || 'Tanpa judul';
  meta.set(f.id, { mime: audioMime(f), size: +f.size || 0, mt: f.modifiedTime || '' });
  return { id: 'dr:' + f.id, src: 'drive', title: title.slice(0, 140), artist: artist.slice(0, 100), album: 'Koleksi Ryntax', genre, mood, duration: 0,
    cover: '', coverLg: '', dl: true, link: '', license: 'Koleksi Ryntax', availability: 'full' };
}

let cache = null, inflight = null, forcedAt = 0;
/* Daftar lagu disimpan 5 menit. Setelah kedaluwarsa, daftar lama langsung dipakai sambil diperbarui di latar belakang
   (pemutaran tidak menunggu Drive), dan bila Drive sedang bermasalah daftar lama tetap dipakai. Permintaan serentak berbagi satu pemanggilan. */
export async function driveTracks(force = false) {
  if (!driveReady()) return null;
  if (!force && cache) {
    if (Date.now() - cache.at >= 300e3) refresh().catch(() => { });
    return cache.v;
  }
  try { return await refresh(); } catch (e) { if (cache) return cache.v; throw e; }
}
const refresh = () => inflight || (inflight = loadList().finally(() => { inflight = null; }));
async function loadList() {
  const a = await auth(), files = []; let page = '';
  do {
    const qs = new URLSearchParams({
      q: `'${folderId()}' in parents and trashed=false`,
      fields: 'nextPageToken,files(id,name,mimeType,size,modifiedTime,description)', pageSize: '1000', orderBy: 'modifiedTime desc',
      supportsAllDrives: 'true', includeItemsFromAllDrives: 'true', ...(a.key ? { key: a.key } : {}), ...(page ? { pageToken: page } : {})
    });
    const r = await fetch(`${API}/files?${qs}`, { headers: a.headers, signal: AbortSignal.timeout(15000) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { if (r.status === 401) dropToken(); throw new Error('Drive list gagal (HTTP ' + r.status + ')'); }
    files.push(...(d.files || [])); page = d.nextPageToken || '';
  } while (page && files.length < 3000);
  const isAudio = f => !/^application\/vnd\.google-apps/.test(f.mimeType || '') && (EXT.test(f.name || '') || /^audio\//.test(f.mimeType));
  covers.clear();
  for (const f of files) if (/^image\//.test(f.mimeType || '')) covers.set(baseName(f.name), { id: f.id, mime: f.mimeType });
  const v = files.filter(isAudio).map(f => {
    const t = toTrack(f), c = covers.get(baseName(f.name)) || covers.get('cover') || null;
    meta.get(f.id).cover = c; return t;
  });
  cache = { at: Date.now(), v, byId: new Map(v.map(t => [t.id, t])) }; return v;
}
// Pemanasan: siapkan token Google + daftar lagu sebelum lagu pertama diminta (dipanggil dari ?ping=1).
export async function driveWarm() { if (!driveReady()) return false; await Promise.all([driveTracks(), creds() ? token() : null]); return true; }
/* Instance baru (cold start): periksa SATU file saja agar audio langsung mengalir; daftar lengkap dimuat menyusul. */
async function findOne(id) {
  const a = await auth();
  const qs = new URLSearchParams({ fields: 'id,name,mimeType,size,modifiedTime,description,parents,trashed', supportsAllDrives: 'true', ...(a.key ? { key: a.key } : {}) });
  const r = await fetch(`${API}/files/${encodeURIComponent(id)}?${qs}`, { headers: a.headers, signal: AbortSignal.timeout(8000) });
  if (!r.ok) return null;
  const f = await r.json();
  if (f.trashed || !(f.parents || []).includes(folderId()) || !(EXT.test(f.name || '') || /^audio\//.test(f.mimeType || ''))) return null;
  return toTrack(f);
}
async function findTrack(id) {
  if (!cache && driveReady()) {
    try { const one = await findOne(id); if (one) { refresh().catch(() => { }); return one; } } catch { /* pakai jalur daftar */ }
  }
  const list = await driveTracks(); if (list === null) throw new Error('Google Drive belum dikonfigurasi');
  const key = 'dr:' + id; let hit = cache.byId.get(key);
  if (!hit && Date.now() - forcedAt > 30e3) { forcedAt = Date.now(); await driveTracks(true); hit = cache.byId.get(key); } // lagu baru diunggah; maks. 1 muat ulang / 30 dtk
  return hit || null;
}

// Cari/urutkan lagu Drive untuk endpoint search. trending = lagu terbaru diunggah.
export async function driveSearch(p, origin = '') {
  const all = await driveTracks(); if (all === null) return null;
  const withCover = t => { if (!/^https:\/\//.test(origin)) return t; const u = `${origin}/api/ryntax-music?cover=${t.id}`; return { ...t, cover: u, coverLg: u }; };
  if (p.trending) return all.slice(0, 12).map(withCover);
  const q = String(p.q || '').toLowerCase().trim(); if (!q) return [];
  const hit = t => (t.title + ' ' + t.artist).toLowerCase().includes(q);
  return all.filter(hit).slice(0, 30).map(withCover);
}

/* Tag TCON (genre) dibaca dari 16 KB pertama file. Hasil diingat; dibatasi waktu agar respons tidak lambat. */
const tagGenre = new Map(); // "id|modifiedTime" -> genre ('' = tidak ada tag)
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
async function fillGenres(tracks, budget = 1500) {
  const until = Date.now() + budget, keyOf = t => t.id + '|' + ((meta.get(t.id.slice(3)) || {}).mt || '');
  const todo = tracks.filter(t => !t.genre && !tagGenre.has(keyOf(t)) && /^audio\/mpeg/.test((meta.get(t.id.slice(3)) || {}).mime || ''));
  let i = 0;
  const work = async () => {
    while (i < todo.length && Date.now() < until) {
      const t = todo[i++];
      try { const b = await fetchHead(t.id.slice(3), 16384, Math.max(300, until - Date.now())); if (b) tagGenre.set(keyOf(t), genreKey(id3Text(b, 'TCON'))); } catch { /* dicoba lagi lain waktu */ }
    }
  };
  await Promise.all(Array.from({ length: 8 }, work));
  if (tagGenre.size > 4000) tagGenre.clear();
  return tracks.map(t => t.genre ? t : { ...t, genre: tagGenre.get(keyOf(t)) || '' });
}

// Lagu ACAK dari SELURUH isi folder Drive (bukan hasil pencarian). exclude = id 'dr:...' yang baru diputar supaya tidak berulang.
// Bila sisa lagu (setelah exclude) kurang dari n, kekurangannya diisi dari lagu yang dikecualikan agar koleksi kecil tetap bisa diputar terus.
const shufArr = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export async function driveRandom(n = 40, exclude = [], origin = '') {
  const all = await driveTracks(); if (all === null) return null;
  n = Math.min(100, Math.max(1, Math.floor(+n) || 40));
  const ex = new Set(exclude);
  const fresh = shufArr(all.filter(t => !ex.has(t.id)));
  const pick = fresh.slice(0, n);
  if (pick.length < n) pick.push(...shufArr(all.filter(t => ex.has(t.id))).slice(0, n - pick.length));
  const withCover = t => { if (!/^https:\/\//.test(origin)) return t; const u = `${origin}/api/ryntax-music?cover=${t.id}`; return { ...t, cover: u, coverLg: u }; };
  return { total: all.length, tracks: (await fillGenres(pick)).map(withCover) };
}

// Sampul lagu: gambar asli dari folder (nama sama dengan lagu, atau cover.jpg untuk semua), kalau tidak ada dibuat otomatis (SVG).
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
/* Baca n byte dari posisi `from`. Diulang sekali untuk 401/403/408/429/5xx; galat dilempar (BUKAN dianggap "file tanpa sampul"). */
async function fetchHead(id, n, ms = 20000, from = 0) {
  let last = '';
  for (let k = 0; k < 2; k++) {
    const a = await auth();
    const r = await fetch(`${API}/files/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true${a.key ? '&key=' + encodeURIComponent(a.key) : ''}`, { headers: { ...a.headers, Range: `bytes=${from}-${from + n - 1}` }, signal: AbortSignal.timeout(ms) });
    if (r.status === 416) { try { await r.body.cancel(); } catch { /* sudah ditutup */ } return Buffer.alloc(0); }
    if (r.ok || r.status === 206) {
      const chunks = []; let got = 0; const rd = r.body.getReader();
      while (got < n) { const { done, value } = await rd.read(); if (done) break; chunks.push(Buffer.from(value)); got += value.length; }
      try { await rd.cancel(); } catch { /* sudah selesai */ }
      return Buffer.concat(chunks).subarray(0, n);
    }
    last = 'HTTP ' + r.status; try { await r.body.cancel(); } catch { /* sudah ditutup */ }
    if (r.status === 401) dropToken();
    if (k === 0 && [401, 403, 408, 429, 500, 502, 503, 504].includes(r.status)) { await sleep(250 + Math.random() * 250); continue; }
    break;
  }
  throw new Error('Drive menolak (' + last + ')');
}
const emb = new Map(); // fileId -> { at, ttl, v, tr }  (tr = gagal sementara)
const embJobs = new Map(); let embBusy = 0; const embWait = [];
const embSlot = () => embBusy < 4 ? (embBusy++, Promise.resolve()) : new Promise(r => embWait.push(r)); // maks. 4 pembacaan sampul serentak (daftar 30 lagu tidak menghantam kuota Drive)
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
      const r = { at: Date.now(), ttl: 3e3, v: null, tr: true }; emb.set(id, r); return r; // gagal sementara: coba lagi sebentar lagi, JANGAN diingat sejam
    } finally { embFree(); embJobs.delete(id); if (emb.size > 400) emb.delete(emb.keys().next().value); }
  })();
  embJobs.set(id, job); return job;
}

const IMG_H = { 'Cache-Control': 'public, max-age=86400, s-maxage=86400', 'Access-Control-Allow-Origin': '*' };
export const genCover = (title, artist, noCache = false) => new Response(svgCover(String(title || '').slice(0, 80) || 'Lagu', String(artist || '').slice(0, 60)), { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': noCache ? 'no-store' : 'public, max-age=86400', 'Access-Control-Allow-Origin': '*' } });
export async function driveCover(id) {
  const list = await driveTracks(); if (list === null) return null;
  let t = cache.byId.get('dr:' + id);
  if (!t && Date.now() - forcedAt > 30e3) { forcedAt = Date.now(); await driveTracks(true); t = cache.byId.get('dr:' + id); } // lagu baru diunggah
  if (!t) return null;
  let transient = false;
  const c = (meta.get(id) || {}).cover;
  if (c) {
    try {
      const a = await auth();
      const r = await fetch(`${API}/files/${encodeURIComponent(c.id)}?alt=media&supportsAllDrives=true${a.key ? '&key=' + encodeURIComponent(a.key) : ''}`, { headers: a.headers, signal: AbortSignal.timeout(15000) });
      if (r.ok) return new Response(r.body, { headers: { 'Content-Type': c.mime || 'image/jpeg', ...IMG_H } });
      transient = true; if (r.status === 401) dropToken(); try { await r.body.cancel(); } catch { /* sudah ditutup */ }
    } catch { transient = true; /* jatuh ke sampul tertanam / otomatis */ }
  }
  const e = await embeddedCover(id); // sampul asli yang tertanam di file lagu
  if (e.v) return new Response(e.v.buf, { headers: { 'Content-Type': e.v.mime, ...IMG_H } });
  transient = transient || e.tr;
  return new Response(svgCover(t.title, t.artist), { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': transient ? 'no-store' : 'public, max-age=86400', 'Access-Control-Allow-Origin': '*' } });
}

// Teruskan audio dari Drive. Hanya file yang ada di folder yang boleh diputar.
/* Percobaan ke Drive dibuat singkat-tapi-banyak (4x, header maks. 7 dtk, jeda 120 ms bertahap): server sendiri yang mengulang secepatnya,
   sehingga pemutar di browser tidak sempat menganggap aliran macet dan memuat ulang lagu.
   /* Lagu dikirim per potongan lewat HTTP Range (206), bukan satu aliran panjang, dan dialirkan langsung (lihat lib/send.mjs):
   - potongan PERTAMA kecil (±512 KB) supaya lagu mulai berbunyi hampir seketika, potongan berikutnya 2 MB;
   - mendukung awalan (bytes=S-E), terbuka (bytes=S-), dan akhiran (bytes=-N), HEAD, ETag/If-Range, dan 416 yang benar;
   - permintaan ke Drive diulang otomatis (backoff) untuk 429/5xx/403-kuota, token otomatis diperbarui saat 401. */
const FIRST = 512 * 1024, CHUNK = 2 * 1024 * 1024;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function driveMedia(id, range, tries = 4, headMs = 7000) {
  let last = '';
  for (let k = 0; k < tries; k++) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), headMs); // batas waktu hanya sampai header tiba; isi dialirkan bebas
    try {
      const a = await auth();
      const url = `${API}/files/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true${a.key ? '&key=' + encodeURIComponent(a.key) : ''}`;
      const r = await fetch(url, { headers: { ...a.headers, ...(range ? { Range: range } : {}) }, signal: ctl.signal });
      clearTimeout(timer);
      if (r.ok || r.status === 206) return r;
      last = 'HTTP ' + r.status; try { await r.body.cancel(); } catch { /* sudah ditutup */ }
      if (r.status === 401) dropToken();
      else if (r.status === 404 || r.status === 416 || (r.status < 500 && ![403, 408, 429].includes(r.status))) break;
    } catch (e) { clearTimeout(timer); last = e.name === 'AbortError' ? 'waktu habis' : e.message; }
    if (k < tries - 1) await sleep(120 * 2 ** k + Math.random() * 120);
  }
  throw new Error('Drive menolak (' + (last || 'tanpa respons') + ')');
}
export async function driveStream(id, req) {
  const hit = await findTrack(id); if (!hit) return null;
  let m = meta.get(id) || { mime: 'audio/mpeg' }, total = +m.size || 0; const mt = m.mt ? Date.parse(m.mt) || 0 : 0;
  const etag = `"rx-${id}-${total}-${mt}"`, lastMod = mt ? new Date(mt).toUTCString() : '';
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Content-Range, Content-Length, Accept-Ranges, ETag' };
  const base = { 'Content-Type': m.mime, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=86400', ETag: etag, ...(lastMod ? { 'Last-Modified': lastMod } : {}), ...cors };
  const ok = (res) => ({ res, track: hit });
  let range = req.headers.get('range'); const ir = req.headers.get('if-range');
  if (ir && ir !== etag && ir !== lastMod) range = null; // berkas berubah sejak potongan sebelumnya: kirim ulang utuh
  if (req.method === 'HEAD') return ok(new Response(null, { status: 200, headers: { ...base, ...(total ? { 'Content-Length': String(total) } : {}) } }));
  if (!range && req.headers.get('if-none-match') === etag) return ok(new Response(null, { status: 304, headers: base }));
  const rm = range && /^bytes=(\d*)-(\d*)$/.exec(range);
  /* posisi di luar ukuran yang diingat: file mungkin baru diganti, muat ulang daftar sekali */
  if (rm && total > 0 && rm[1] !== '' && +rm[1] >= total && Date.now() - forcedAt > 30e3) { forcedAt = Date.now(); await driveTracks(true); total = +(meta.get(id) || {}).size || total; }
  if (rm && total > 0 && (rm[1] !== '' || rm[2] !== '')) {
    let s0, e0;
    if (rm[1] === '') { s0 = Math.max(0, total - +rm[2]); e0 = total - 1; }        // akhiran: bytes=-N (pemutar mencari penanda di ujung file)
    else { s0 = +rm[1]; e0 = rm[2] !== '' ? Math.min(+rm[2], total - 1) : total - 1; }
    if (s0 >= total || e0 < s0) return ok(new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + total, ...cors } }));
    e0 = Math.min(e0, s0 + (s0 === 0 ? FIRST : CHUNK) - 1);
    if (rm[2] === '' && total - 1 - e0 < CHUNK / 4) e0 = total - 1; // sisa kecil digabung, tidak perlu permintaan ekor terpisah
    const r = await driveMedia(id, `bytes=${s0}-${e0}`);
    const out = { ...base };
    if (r.status === 206) {
      const real = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(r.headers.get('content-range') || '');
      out['Content-Range'] = real ? real[0] : `bytes ${s0}-${e0}/${total}`;
      out['Content-Length'] = String(real ? +real[2] - +real[1] + 1 : e0 - s0 + 1); return ok(new Response(r.body, { status: 206, headers: out })); }
    if (r.headers.get('content-length')) out['Content-Length'] = r.headers.get('content-length'); // Drive mengabaikan Range: kirim utuh
    return ok(new Response(r.body, { status: 200, headers: out }));
  }
  // tanpa Range (atau ukuran tidak diketahui): teruskan apa adanya, dialirkan
  const r = await driveMedia(id, range && !rm ? null : range, 3, 15000);
  const out = { ...base };
  for (const k of ['content-length', 'content-range']) if (r.headers.get(k)) out[k] = r.headers.get(k);
  return ok(new Response(r.body, { status: r.status, headers: out }));
}
