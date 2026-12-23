// Utilitas bersama untuk semua fungsi backend RyntaxTools.
export const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Deploy-Password, Range, If-Range'
};

export const json = (obj, status = 200, headers = {}) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS, ...headers }
  });

// Format galat yang dipahami frontend: { status:'error', error, message }
export const fail = (message, status = 400, extra = {}) =>
  json({ status: 'error', ok: false, error: extra.code || message, message, ...extra }, status);

export const param = (req, key) => new URL(req.url).searchParams.get(key) || '';
// Buang spasi/baris baru dan tanda kutip yang sering ikut tersalin ke environment variable.
const clean = v => String(v || '').trim().replace(/^(["'])(.*)\1$/, '$2').trim();
export const env = (k, d = '') => clean(process.env[k]) || d;

// Pembungkus: preflight CORS + tangkap galat tak terduga.
export const wrap = fn => async (req, ctx) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  try { return await fn(req, ctx); }
  catch (e) { console.error('[fn]', e); return fail('Terjadi kesalahan di server.', 500); }
};

export async function getJson(url, opt = {}) {
  const { timeout = 15000, headers = {}, ...rest } = opt;
  const res = await fetch(url, { ...rest, headers: { 'User-Agent': UA, Accept: 'application/json', ...headers }, signal: AbortSignal.timeout(timeout) });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { /* bukan JSON */ }
  if (!res.ok) throw Object.assign(new Error((data && (data.message || data.error)) || `HTTP ${res.status}`), { status: res.status, data });
  if (data === null) throw new Error('Respons bukan JSON');
  return data;
}
export async function getText(url, opt = {}) {
  const { timeout = 15000, headers = {}, ...rest } = opt;
  const res = await fetch(url, { ...rest, headers: { 'User-Agent': UA, ...headers }, signal: AbortSignal.timeout(timeout) });
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
  return res.text();
}

// Pembatas laju sederhana per IP (memori instance; cukup untuk meredam penyalahgunaan).
const buckets = new Map();
export function rateLimit(req, name, max = 30, windowMs = 60000) {
  const ip = (req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
  const k = name + '|' + ip, now = Date.now();
  let b = buckets.get(k);
  if (!b || now > b.reset) { b = { n: 0, reset: now + windowMs }; buckets.set(k, b); }
  b.n++;
  if (buckets.size > 5000) for (const [key, v] of buckets) if (now > v.reset) buckets.delete(key);
  return b.n > max ? Math.ceil((b.reset - now) / 1000) : 0; // 0 = lolos, selain itu detik tunggu
}
export const tooMany = sec => fail(`Terlalu banyak permintaan. Coba lagi ${sec} detik lagi.`, 429, { code: 'RATE_LIMITED' });

export const decodeEntities = s => String(s || '')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d));
export const stripTags = s => decodeEntities(String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
export const httpsUrl = u => { u = String(u || ''); if (u.startsWith('//')) u = 'https:' + u; return /^https:\/\//i.test(u) ? u : u.startsWith('http://') ? 'https://' + u.slice(7) : ''; };
