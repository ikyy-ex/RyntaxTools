// GET /api/proxy?url=<https-url>
// Proxy sederhana untuk melewati CORS. Hanya HTTPS publik; alamat internal diblokir (anti-SSRF).
import { lookup } from 'node:dns/promises';
import net from 'node:net';

const MAX_BYTES = 25 * 1024 * 1024;

function isPrivate(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v.startsWith('::ffff:')) return isPrivate(v.slice(7));
  return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80');
}

const err = (m, s) => new Response(JSON.stringify({ error: m }), { status: s, headers: { 'Content-Type': 'application/json' } });

export default async (req) => {
  const raw = new URL(req.url).searchParams.get('url');
  if (!raw) return err('Parameter url wajib.', 400);
  let target;
  try { target = new URL(raw); } catch { return err('URL tidak valid.', 400); }
  if (target.protocol !== 'https:') return err('Hanya URL HTTPS yang diizinkan.', 400);
  try {
    const addrs = await lookup(target.hostname, { all: true });
    if (!addrs.length || addrs.some(a => isPrivate(a.address))) return err('Alamat tujuan tidak diizinkan.', 403);
  } catch { return err('Host tidak ditemukan.', 502); }

  let res;
  try {
    res = await fetch(target, { redirect: 'error', signal: AbortSignal.timeout(25000), headers: { 'User-Agent': 'RyntaxTools-Proxy/2.1' } });
  } catch { return err('Gagal mengambil URL tujuan.', 502); }

  const len = Number(res.headers.get('content-length') || 0);
  if (len > MAX_BYTES) return err('Berkas terlalu besar.', 413);
  const headers = new Headers();
  const type = res.headers.get('content-type') || 'application/octet-stream';
  headers.set('Content-Type', type);
  // Isi dari luar tidak boleh dijalankan sebagai halaman di domain kita (XSS: mencuri token login).
  headers.set('X-Content-Type-Options', 'nosniff');
  if (!/^application\/pdf\b/i.test(type)) headers.set('Content-Security-Policy', "default-src 'none'; sandbox");
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Cache-Control', 'public, max-age=300');
  // Content-Length bisa tidak ada atau tidak jujur: hitung byte yang benar-benar lewat.
  let total = 0;
  const batas = new TransformStream({
    transform(potong, ctl) {
      total += potong.byteLength;
      if (total > MAX_BYTES) ctl.error(new Error('Berkas terlalu besar.'));
      else ctl.enqueue(potong);
    }
  });
  return new Response(res.body && res.body.pipeThrough(batas), { status: res.status, headers });
};
