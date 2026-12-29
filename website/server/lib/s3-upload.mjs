// Simpan & baca hasil upload di S3 / Cloudflare R2. Sengaja memakai bucket + kunci TERPISAH dari musik:
// kunci musik tetap "baca saja", dan file upload pengguna tidak muncul di Rixalys Music.
import { createHash, createHmac } from 'node:crypto';
import { env } from './util.mjs';

const cfg = () => ({
  endpoint: env('S3_ENDPOINT').replace(/\/+$/, ''),
  bucket: env('S3_UPLOAD_BUCKET'),
  id: env('S3_UPLOAD_ACCESS_KEY_ID'),
  secret: env('S3_UPLOAD_SECRET_ACCESS_KEY'),
  region: env('S3_REGION', 'auto')
});
export const uploadS3Ready = () => { const c = cfg(); return !!(c.endpoint && c.bucket && c.id && c.secret); };

const sha256 = v => createHash('sha256').update(v).digest('hex');
const hmac = (k, v) => createHmac('sha256', k).update(v).digest();

/* key hanya berisi huruf, angka, titik, strip dan "/" (dibuat server), jadi tidak perlu di-encode */
function request(method, key, body) {
  const c = cfg(), path = `/${c.bucket}/${key}`, hash = sha256(body || '');
  const amz = new Date().toISOString().replace(/[:-]|\.\d{3}/g, ''), day = amz.slice(0, 8);
  const headers = { host: new URL(c.endpoint).host, 'x-amz-content-sha256': hash, 'x-amz-date': amz };
  const names = Object.keys(headers).sort();
  const canon = [method, path, '', names.map(n => n + ':' + headers[n] + '\n').join(''), names.join(';'), hash].join('\n');
  const scope = `${day}/${c.region}/s3/aws4_request`;
  const signKey = hmac(hmac(hmac(hmac('AWS4' + c.secret, day), c.region), 's3'), 'aws4_request');
  const signature = createHmac('sha256', signKey).update(['AWS4-HMAC-SHA256', amz, scope, sha256(canon)].join('\n')).digest('hex');
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${c.id}/${scope}, SignedHeaders=${names.join(';')}, Signature=${signature}`;
  delete headers.host;
  return fetch(c.endpoint + path, { method, headers, body, signal: AbortSignal.timeout(20000) });
}

export async function uploadPut(key, body) {
  const r = await request('PUT', key, body);
  if (!r.ok) throw new Error('Upload ke S3 gagal (HTTP ' + r.status + ')');
}
export async function uploadGet(key) {
  const r = await request('GET', key);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('Baca dari S3 gagal (HTTP ' + r.status + ')');
  return Buffer.from(await r.arrayBuffer());
}
