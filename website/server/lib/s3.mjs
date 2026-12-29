// Klien S3 ringan (tanpa dependensi) untuk penyimpanan musik Rixalys: AWS S3 / Cloudflare R2 / S3-compatible lain.
// Hanya operasi baca: ListObjectsV2, HeadObject, GetObject (dengan Range). Tanda tangan AWS Signature V4.
// Variabel lingkungan (server saja, jangan pernah di frontend/APK/GitHub):
//   S3_ENDPOINT           mis. https://<accountid>.r2.cloudflarestorage.com  (tanpa nama bucket)
//   S3_BUCKET             nama bucket
//   S3_ACCESS_KEY_ID      Access Key ID
//   S3_SECRET_ACCESS_KEY  Secret Access Key
//   S3_REGION             bawaan "auto" (Cloudflare R2). Untuk AWS S3 asli isi region, mis. ap-southeast-1
//   S3_MUSIC_PREFIX       opsional, hanya baca objek di dalam "folder" ini, mis. music/
import { createHash, createHmac } from 'node:crypto';
import { env } from './util.mjs';

const cfg = () => ({
  endpoint: env('S3_ENDPOINT').replace(/\/+$/, ''),
  bucket: env('S3_BUCKET'),
  id: env('S3_ACCESS_KEY_ID'),
  secret: env('S3_SECRET_ACCESS_KEY'),
  region: env('S3_REGION', 'auto'),
  prefix: env('S3_MUSIC_PREFIX').replace(/^\/+/, '')
});
export const s3Prefix = () => cfg().prefix;
export const s3Ready = () => { const c = cfg(); return !!(/^https?:\/\/[^/]+$/i.test(c.endpoint) && c.bucket && c.id && c.secret); };

const sha256 = v => createHash('sha256').update(v).digest('hex');
const hmac = (k, v) => createHmac('sha256', k).update(v).digest();
// RFC 3986: encodeURIComponent + ! ' ( ) * ; garis miring dipertahankan untuk path objek
const enc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
const encPath = key => String(key).split('/').map(enc).join('/');
const EMPTY = sha256('');

/* Buat permintaan bertanda tangan. Path-style: {endpoint}/{bucket}/{key} (cocok untuk R2 dan S3). */
export function _sign(method, key, query = {}) {
  const c = cfg(), host = new URL(c.endpoint).host;
  const path = '/' + enc(c.bucket) + (key ? '/' + encPath(key) : '');
  const qs = Object.keys(query).sort().map(k => enc(k) + '=' + enc(String(query[k]))).join('&');
  const amz = new Date().toISOString().replace(/[:-]|\.\d{3}/g, ''), day = amz.slice(0, 8);
  const headers = { host, 'x-amz-content-sha256': EMPTY, 'x-amz-date': amz };
  const names = Object.keys(headers).sort();
  const canon = [method, path, qs, names.map(n => n + ':' + headers[n] + '\n').join(''), names.join(';'), EMPTY].join('\n');
  const scope = `${day}/${c.region}/s3/aws4_request`;
  const sts = ['AWS4-HMAC-SHA256', amz, scope, sha256(canon)].join('\n');
  const kSign = hmac(hmac(hmac(hmac('AWS4' + c.secret, day), c.region), 's3'), 'aws4_request');
  const signature = createHmac('sha256', kSign).update(sts).digest('hex');
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${c.id}/${scope}, SignedHeaders=${names.join(';')}, Signature=${signature}`;
  delete headers.host; // fetch mengisi Host sendiri
  return { url: c.endpoint + path + (qs ? '?' + qs : ''), headers };
}

async function call(method, key, query, extra = {}, ms = 15000) {
  if (!s3Ready()) throw new Error('Penyimpanan S3 belum dikonfigurasi');
  const s = _sign(method, key, query);
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms); // batas waktu hanya sampai header tiba; isi dialirkan bebas
  try { return await fetch(s.url, { method, headers: { ...s.headers, ...extra }, signal: ctl.signal }); }
  catch (e) { throw new Error(e.name === 'AbortError' ? 'waktu habis' : e.message); }
  finally { clearTimeout(t); }
}

const unxml = s => String(s).replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, g) => {
  g = g.toLowerCase();
  if (g === 'amp') return '&'; if (g === 'lt') return '<'; if (g === 'gt') return '>'; if (g === 'quot') return '"'; if (g === 'apos') return "'";
  return String.fromCodePoint(g[1] === 'x' ? parseInt(g.slice(2), 16) : parseInt(g.slice(1), 10));
});
const tag = (x, n) => { const m = new RegExp(`<${n}>([\\s\\S]*?)</${n}>`).exec(x); return m ? unxml(m[1]) : ''; };

/* Semua objek di bawah prefix (semua halaman). Mengembalikan [{ key, size, mt, etag }] */
export async function s3List(maxObjects = 5000) {
  const prefix = cfg().prefix, out = []; let token = '';
  do {
    const r = await call('GET', '', { 'list-type': '2', 'max-keys': '1000', ...(prefix ? { prefix } : {}), ...(token ? { 'continuation-token': token } : {}) });
    const xml = await r.text();
    if (!r.ok) throw new Error('Daftar S3 gagal (HTTP ' + r.status + (tag(xml, 'Code') ? ' ' + tag(xml, 'Code') : '') + ')');
    for (const m of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
      const key = tag(m[1], 'Key'); if (!key || key.endsWith('/')) continue;
      out.push({ key, size: +tag(m[1], 'Size') || 0, mt: tag(m[1], 'LastModified'), etag: tag(m[1], 'ETag').replace(/"/g, '') });
    }
    token = tag(xml, 'IsTruncated') === 'true' ? tag(xml, 'NextContinuationToken') : '';
  } while (token && out.length < maxObjects);
  return out;
}

/* Metadata satu objek (null bila tidak ada). */
export async function s3Head(key) {
  const r = await call('HEAD', key, {}, {}, 8000);
  if (r.status === 404 || r.status === 403) return null;
  if (!r.ok) throw new Error('S3 menolak (HTTP ' + r.status + ')');
  return { key, size: +r.headers.get('content-length') || 0, mt: r.headers.get('last-modified') || '', etag: (r.headers.get('etag') || '').replace(/"/g, ''), type: r.headers.get('content-type') || '' };
}

/* Ambil objek (opsional Range). Diulang sekali untuk galat sementara. Response dikembalikan apa adanya (dialirkan). */
export async function s3Get(key, range = '', ms = 10000) {
  let last = '';
  for (let k = 0; k < 3; k++) {
    try {
      const r = await call('GET', key, {}, range ? { Range: range } : {}, ms);
      if (r.ok || r.status === 206) return r;
      last = 'HTTP ' + r.status; try { await r.body.cancel(); } catch { /* sudah ditutup */ }
      if (r.status === 404 || r.status === 416 || (r.status < 500 && ![403, 408, 429].includes(r.status))) { if (r.status === 416) { const e = new Error('416'); e.status = 416; throw e; } break; }
    } catch (e) { if (e.status === 416) throw e; last = e.message; }
    if (k < 2) await new Promise(r => setTimeout(r, 120 * 2 ** k + Math.random() * 120));
  }
  throw new Error('S3 menolak (' + (last || 'tanpa respons') + ')');
}

/* Baca n byte dari posisi `from` (untuk tag ID3/sampul). */
export async function s3Bytes(key, n, from = 0, ms = 20000) {
  const r = await s3Get(key, `bytes=${from}-${from + n - 1}`, ms).catch(e => { if (e.status === 416) return null; throw e; });
  if (!r) return Buffer.alloc(0);
  const chunks = []; let got = 0; const rd = r.body.getReader();
  while (got < n) { const { done, value } = await rd.read(); if (done) break; chunks.push(Buffer.from(value)); got += value.length; }
  try { await rd.cancel(); } catch { /* sudah selesai */ }
  return Buffer.concat(chunks).subarray(0, n);
}

/* URL GET bertanda tangan (berlaku sementara) agar HP mengambil audio langsung dari bucket, tanpa lewat server. */
export function s3Presign(key, query = {}, sec = 21600) {
  const c = cfg(), u = new URL(c.endpoint);
  const path = '/' + enc(c.bucket) + '/' + encPath(key);
  const amz = new Date().toISOString().replace(/[:-]|\.\d{3}/g, ''), day = amz.slice(0, 8);
  const scope = `${day}/${c.region}/s3/aws4_request`;
  const q = { ...query, 'X-Amz-Algorithm': 'AWS4-HMAC-SHA256', 'X-Amz-Credential': c.id + '/' + scope, 'X-Amz-Date': amz, 'X-Amz-Expires': String(sec), 'X-Amz-SignedHeaders': 'host' };
  const qs = Object.keys(q).sort().map(k => enc(k) + '=' + enc(String(q[k]))).join('&');
  const canon = ['GET', path, qs, 'host:' + u.host + '\n', 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const sts = ['AWS4-HMAC-SHA256', amz, scope, sha256(canon)].join('\n');
  const kSign = hmac(hmac(hmac(hmac('AWS4' + c.secret, day), c.region), 's3'), 'aws4_request');
  return u.origin + path + '?' + qs + '&X-Amz-Signature=' + createHmac('sha256', kSign).update(sts).digest('hex');
}
