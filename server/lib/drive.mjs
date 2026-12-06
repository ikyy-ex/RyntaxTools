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

let tok = null;
async function token() {
  if (tok && Date.now() < tok.exp - 60e3) return tok.v;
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
function toTrack(f) {
  const base = String(f.name || '').replace(EXT, '').replace(/_/g, ' ').trim();
  const i = base.indexOf(' - ');
  const artist = i > 0 ? base.slice(0, i).trim() : 'Koleksi Ryntax';
  const title = (i > 0 ? base.slice(i + 3) : base).trim() || 'Tanpa judul';
  meta.set(f.id, { mime: /^audio\//.test(f.mimeType) ? f.mimeType : 'audio/mpeg', size: +f.size || 0 });
  return { id: 'dr:' + f.id, src: 'drive', title: title.slice(0, 140), artist: artist.slice(0, 100), album: 'Koleksi Ryntax', genre: '', duration: 0,
    cover: '', coverLg: '', dl: true, link: '', license: 'Koleksi Ryntax', availability: 'full' };
}

let cache = null;
export async function driveTracks(force = false) {
  if (!driveReady()) return null;
  if (!force && cache && Date.now() - cache.at < 300e3) return cache.v;
  const a = await auth(), files = []; let page = '';
  do {
    const qs = new URLSearchParams({
      q: `'${folderId()}' in parents and trashed=false and (mimeType contains 'audio/' or name contains '.mp3' or name contains '.m4a' or name contains '.flac' or name contains '.ogg' or name contains '.wav' or mimeType contains 'image/')`,
      fields: 'nextPageToken,files(id,name,mimeType,size,modifiedTime)', pageSize: '1000', orderBy: 'modifiedTime desc',
      supportsAllDrives: 'true', includeItemsFromAllDrives: 'true', ...(a.key ? { key: a.key } : {}), ...(page ? { pageToken: page } : {})
    });
    const r = await fetch(`${API}/files?${qs}`, { headers: a.headers, signal: AbortSignal.timeout(15000) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('Drive list gagal (HTTP ' + r.status + ')');
    files.push(...(d.files || [])); page = d.nextPageToken || '';
  } while (page && files.length < 3000);
  const isAudio = f => EXT.test(f.name || '') || /^audio\//.test(f.mimeType);
  covers.clear();
  for (const f of files) if (/^image\//.test(f.mimeType || '')) covers.set(baseName(f.name), { id: f.id, mime: f.mimeType });
  const v = files.filter(isAudio).map(f => {
    const t = toTrack(f), c = covers.get(baseName(f.name)) || covers.get('cover') || null;
    meta.get(f.id).cover = c; return t;
  });
  cache = { at: Date.now(), v }; return v;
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
export async function driveCover(id) {
  const list = await driveTracks(); if (list === null) return null;
  const t = list.find(x => x.id === 'dr:' + id); if (!t) return null;
  const c = (meta.get(id) || {}).cover;
  if (c) {
    try {
      const a = await auth();
      const r = await fetch(`${API}/files/${encodeURIComponent(c.id)}?alt=media&supportsAllDrives=true${a.key ? '&key=' + encodeURIComponent(a.key) : ''}`, { headers: a.headers, signal: AbortSignal.timeout(15000) });
      if (r.ok) return new Response(r.body, { headers: { 'Content-Type': c.mime || 'image/jpeg', 'Cache-Control': 'public, max-age=86400', 'Access-Control-Allow-Origin': '*' } });
    } catch { /* jatuh ke sampul otomatis */ }
  }
  return new Response(svgCover(t.title, t.artist), { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'public, max-age=86400', 'Access-Control-Allow-Origin': '*' } });
}

// Teruskan audio dari Drive. Hanya file yang ada di folder yang boleh diputar.
export async function driveStream(id, req) {
  let list = await driveTracks(); if (list === null) throw new Error('Google Drive belum dikonfigurasi');
  let hit = list.find(x => x.id === 'dr:' + id);
  if (!hit) { list = await driveTracks(true); hit = list.find(x => x.id === 'dr:' + id); }
  if (!hit) return null;
  const a = await auth(), h = { ...a.headers };
  const range = req.headers.get('range'); if (range && /^bytes=\d*-\d*$/.test(range)) h.Range = range;
  const r = await fetch(`${API}/files/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true${a.key ? '&key=' + encodeURIComponent(a.key) : ''}`, { headers: h, signal: AbortSignal.timeout(55000) });
  if (!r.ok && r.status !== 206) throw new Error('Drive menolak (HTTP ' + r.status + ')');
  const m = meta.get(id) || { mime: 'audio/mpeg' };
  const out = { 'Content-Type': m.mime, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=3600',
    'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Content-Range, Content-Length, Accept-Ranges' };
  for (const k of ['content-length', 'content-range']) if (r.headers.get(k)) out[k] = r.headers.get(k);
  return { res: new Response(r.body, { status: r.status, headers: out }), track: hit };
}
