// POST /api/rembg  (multipart, field "image_file")  ->  image/png tanpa background
// Meneruskan ke remove.bg; butuh REMOVEBG_API_KEY.
import { fail, wrap, rateLimit, tooMany, CORS, env } from '../lib/util.mjs';

export default wrap(async req => {
  if (req.method !== 'POST') return fail('Gunakan metode POST.', 405);
  const key = env('REMOVEBG_API_KEY');
  if (!key) return fail('REMOVEBG_API_KEY belum diisi di server.', 503);
  const wait = rateLimit(req, 'rembg', 10); if (wait) return tooMany(wait);
  let fd; try { fd = await req.formData(); } catch { return fail('Kirim multipart/form-data dengan field "image_file".', 400); }
  const f = fd.get('image_file');
  if (!f || typeof f === 'string' || !f.size) return fail('Field "image_file" kosong.', 400);
  if (f.size > 4 * 1024 * 1024) return fail('Gambar maksimal 4 MB (batas Vercel).', 413);
  if (!/^image\/(png|jpe?g|webp)$/i.test(f.type)) return fail('Format harus PNG, JPG, atau WebP.', 415);

  const out = new FormData();
  out.append('image_file', f, f.name || 'image');
  out.append('size', 'auto'); out.append('format', 'png');
  let res;
  try { res = await fetch('https://api.remove.bg/v1.0/removebg', { method: 'POST', headers: { 'X-Api-Key': key }, body: out, signal: AbortSignal.timeout(40000) }); }
  catch { return fail('remove.bg tidak merespons.', 504); }
  if (!res.ok) {
    const why = { 402: 'Kuota remove.bg habis.', 403: 'API key remove.bg ditolak. Periksa REMOVEBG_API_KEY di server, lalu deploy ulang.', 429: 'remove.bg sedang membatasi permintaan. Coba lagi sebentar.' };
    return fail(why[res.status] || `remove.bg HTTP ${res.status}`, 502);
  }
  return new Response(await res.arrayBuffer(), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-store', ...CORS } });
});
