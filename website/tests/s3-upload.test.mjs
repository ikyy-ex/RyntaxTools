// node --test tests/   (server S3 tiruan lokal, tidak butuh akun atau internet)
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { createHash, createHmac } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const SECRET = 'rahasia-tulis';
const sha = v => createHash('sha256').update(v).digest('hex');
const mac = (k, v) => createHmac('sha256', k).update(v).digest();

function validSignature(req, body) {
  const m = /Credential=([^/]+)\/(\d{8})\/([^/]+)\/s3\/aws4_request, SignedHeaders=([^,]+), Signature=([0-9a-f]+)/.exec(req.headers.authorization || '');
  if (!m || m[1] !== 'id-tulis') return false;
  const [, , day, region, signed, sig] = m, u = new URL(req.url, 'http://x');
  if (req.headers['x-amz-content-sha256'] !== sha(body)) return false;
  const canon = [req.method, u.pathname, u.search.slice(1), signed.split(';').map(n => `${n}:${req.headers[n]}\n`).join(''), signed, sha(body)].join('\n');
  const sts = ['AWS4-HMAC-SHA256', req.headers['x-amz-date'], `${day}/${region}/s3/aws4_request`, sha(canon)].join('\n');
  const key = mac(mac(mac('AWS4' + SECRET, day), region), 's3');
  return createHmac('sha256', mac(key, 'aws4_request')).update(sts).digest('hex') === sig;
}

test('upload tersimpan di bucket S3 terpisah dan bisa diunduh lagi', async t => {
  const objects = new Map();
  const s3 = http.createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks), key = new URL(req.url, 'http://x').pathname;
    if (!validSignature(req, body)) { res.writeHead(403); return res.end(); }
    if (req.method === 'PUT') { objects.set(key, body); return res.end(); }
    if (!objects.has(key)) { res.writeHead(404); return res.end(); }
    res.end(objects.get(key));
  });
  await new Promise(r => s3.listen(0, r));
  const port = 18000 + Math.floor(Math.random() * 1000);
  const app = spawn(process.execPath, ['server.mjs'], { cwd: fileURLToPath(new URL('..', import.meta.url)), env: {
    PORT: String(port), S3_ENDPOINT: `http://127.0.0.1:${s3.address().port}`, S3_UPLOAD_BUCKET: 'upload',
    S3_UPLOAD_ACCESS_KEY_ID: 'id-tulis', S3_UPLOAD_SECRET_ACCESS_KEY: SECRET } });
  t.after(() => { app.kill(); s3.close(); });
  await new Promise(r => app.stdout.once('data', r));
  const base = `http://127.0.0.1:${port}`;

  const bytes = Buffer.from([0, 1, 2, 250, 255]);
  const fd = new FormData(); fd.append('file', new Blob([bytes], { type: 'image/png' }), 'a b.png');
  const up = await (await fetch(base + '/api/upload', { method: 'POST', body: fd, headers: { 'x-forwarded-proto': 'https' } })).json();
  assert.equal(up.status, 'ok');
  assert.match(up.url, /^https:\/\//, 'link harus https di belakang proxy hosting');
  const id = new URL(up.url).searchParams.get('id');
  assert.ok(objects.has('/upload/ryntax-uploads/' + id), 'objek harus ada di bucket upload');

  const down = await fetch(`${base}/api/upload?id=${id}`);
  assert.deepEqual(Buffer.from(await down.arrayBuffer()), bytes);
  assert.equal(down.headers.get('content-type'), 'image/png');
  assert.equal((await fetch(`${base}/api/upload?id=${'0'.repeat(24)}`)).status, 404);
  assert.equal((await (await fetch(base + '/api/health')).json()).storage, 's3');
});
