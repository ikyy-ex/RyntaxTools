// Satu fungsi Vercel untuk SEMUA endpoint backend (/api/snifox, /api/tiktok, /api/katalog/manga, /api/qris/charge, dst.).
// Satu fungsi = tidak kena batas jumlah fungsi paket Hobby. Logika tiap endpoint ada di server/handlers/.
import { resolveHandler } from '../server/router.mjs';

const MAX_BODY = 4.5 * 1024 * 1024; // batas body fungsi Vercel

async function readBody(req) {
  const chunks = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > MAX_BODY) throw Object.assign(new Error('payload terlalu besar'), { status: 413 }); chunks.push(c); }
  return Buffer.concat(chunks);
}

const send = (res, status, obj) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(obj)); };

export default async function handler(req, res) {
  try {
    const proto = req.headers['x-forwarded-proto'] || 'https';
    const url = new URL(req.url, `${proto}://${req.headers.host || 'localhost'}`);
    const fn = resolveHandler(url.pathname);
    if (!fn) return send(res, 404, { error: 'endpoint tidak ditemukan' });

    const hasBody = !['GET', 'HEAD'].includes(req.method);
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) if (v != null) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
    const request = new Request(url, { method: req.method, headers, body: hasBody ? await readBody(req) : undefined });

    const response = await fn(request, {});
    res.statusCode = response.status;
    response.headers.forEach((v, k) => res.setHeader(k, v));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (e) {
    console.error('[api]', e);
    if (!res.headersSent) send(res, e.status || 500, { error: e.status === 413 ? 'Ukuran data terlalu besar.' : 'kesalahan server' });
    else res.end();
  }
}
