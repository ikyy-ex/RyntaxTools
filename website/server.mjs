// Server lokal / VPS: menyajikan situs statis (public/) + menjalankan endpoint backend (server/handlers)
// pada alamat yang sama dengan Vercel (/api/<nama>).
//   npm start      -> http://localhost:8888
// Di Vercel tidak perlu file ini: public/ disajikan otomatis dan api/[...path].mjs menjalankan backend.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const PUB = join(ROOT, 'public');
if (existsSync(join(ROOT, '.env'))) { try { process.loadEnvFile(join(ROOT, '.env')); } catch { /* .env opsional */ } }
const PORT = Number(process.env.PORT) || 8888;

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
  '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.webmanifest': 'application/manifest+json'
};

// Ambil header keamanan global dari vercel.json agar sama seperti produksi.
function globalHeaders() {
  const out = {};
  try {
    const cfg = JSON.parse(readFileSync(join(ROOT, 'vercel.json'), 'utf8'));
    const rule = (cfg.headers || []).find(h => h.source.startsWith('/((?!api/)'));
    for (const h of (rule && rule.headers) || []) out[h.key] = h.value;
  } catch { /* tanpa vercel.json */ }
  delete out['Strict-Transport-Security']; // jangan paksa HTTPS di localhost
  if (out['Content-Security-Policy']) out['Content-Security-Policy'] = out['Content-Security-Policy'].replace('; upgrade-insecure-requests', '');
  return out;
}
const BASE_HEADERS = globalHeaders();

import { resolveHandler } from './server/router.mjs';
import { sendResponse } from './server/lib/send.mjs';
const resolveFn = resolveHandler;

async function readBody(req) {
  const chunks = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > 30 * 1024 * 1024) throw new Error('payload terlalu besar'); chunks.push(c); }
  return Buffer.concat(chunks);
}

async function handleFunction(req, res, fn, url) {
  const hasBody = !['GET', 'HEAD'].includes(req.method);
  const request = new Request(url, { method: req.method, headers: req.headers, body: hasBody ? await readBody(req) : undefined });
  const response = await fn(request, {});
  const base = Object.fromEntries(Object.entries(BASE_HEADERS).map(([k, v]) => [k.toLowerCase(), v]));
  await sendResponse(req, res, response, base);
}

async function handleStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  let file = normalize(join(PUB, rel));
  if (!file.startsWith(PUB + sep)) { res.writeHead(404); return res.end('Not found'); }
  try {
    const st = await stat(file);
    if (st.isDirectory()) file = join(file, 'index.html');
  } catch {
    if (extname(file)) { res.writeHead(404, BASE_HEADERS); return res.end('Not found'); }
    file = join(PUB, 'index.html'); // fallback SPA
  }
  try {
    const data = await readFile(file);
    res.writeHead(200, { ...BASE_HEADERS, 'Content-Type': MIME[extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch { res.writeHead(404, BASE_HEADERS); res.end('Not found'); }
}

http.createServer(async (req, res) => {
  try {
    // Di belakang proxy hosting (Render, Nginx) protokol asli ada di x-forwarded-proto.
    const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim() === 'https' ? 'https' : 'http';
    const url = new URL(req.url, `${proto}://${req.headers.host || 'localhost'}`);
    if (url.pathname.startsWith('/.netlify/functions/') || url.pathname.startsWith('/api/')) {
      const fn = resolveFn(url.pathname);
      if (fn) return await handleFunction(req, res, fn, url.href);
      { res.writeHead(404, { 'Content-Type': 'application/json' }); return res.end('{"error":"fungsi tidak ditemukan"}'); }
    }
    await handleStatic(req, res, url.pathname);
  } catch (e) {
    console.error('[server]', e);
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end('{"error":"kesalahan server"}');
  }
}).listen(PORT, () => {
  console.log(`RyntaxTools berjalan di http://localhost:${PORT}`);
  console.log(((process.env.SNIFOX_API_URL && process.env.SNIFOX_API_KEY) || process.env.GEMINI_API_KEY) ? 'RyntaxAI: aktif' : 'RyntaxAI: belum dikonfigurasi (isi SNIFOX_API_URL + SNIFOX_API_KEY di .env, salin dari .env.example)');
});
