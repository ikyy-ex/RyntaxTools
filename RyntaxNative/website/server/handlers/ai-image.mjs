// POST /api/ai-image  JSON { op:'mask'|'erase', image:<data URI>, mask?:<data URI> }
//   mask  -> { mask: <data URI PNG> }   BiRefNet v2 (hanya mask, jadi respons kecil)
//   erase -> { url }                    Bria Eraser (URL hasil di CDN fal, agar tidak kena batas 4,5 MB respons Vercel)
// Butuh FAL_KEY. Kunci hanya ada di server.
import { json, fail, wrap, env } from '../lib/util.mjs';
import { requireUser } from '../lib/auth.mjs';

const DATA = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX = 4 * 1024 * 1024;

export default wrap(async req => {
  if (req.method !== 'POST') return fail('Gunakan metode POST.', 405);
  const who = await requireUser(req, 'ai-image', 8);
  if (who.res) return who.res;
  const key = env('FAL_KEY');
  if (!key) return fail('FAL_KEY belum diisi di server.', 503, { code: 'NOT_CONFIGURED' });

  let body; try { body = await req.json(); } catch { return fail('Body harus JSON.', 400); }
  const { op, image, mask } = body || {};
  if (op !== 'mask' && op !== 'erase') return fail('Operasi tidak dikenal.', 400);
  if (typeof image !== 'string' || !DATA.test(image)) return fail('Gambar tidak valid.', 400);
  if (op === 'erase' && (typeof mask !== 'string' || !DATA.test(mask))) return fail('Mask tidak valid.', 400);
  if (image.length + (mask || '').length > MAX) return fail('Gambar terlalu besar.', 413);

  const endpoint = op === 'mask' ? 'fal-ai/birefnet/v2' : 'fal-ai/bria/eraser';
  const input = op === 'mask'
    ? { image_url: image, mask_only: true, sync_mode: true, output_format: 'png' }
    : { image_url: image, mask_url: mask, mask_type: 'manual' };

  let res, data;
  try {
    res = await fetch('https://fal.run/' + endpoint, {
      method: 'POST', headers: { Authorization: 'Key ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify(input), signal: AbortSignal.timeout(50000)
    });
    data = await res.json();
  } catch { return fail('Layanan AI tidak merespons. Coba lagi.', 504); }
  if (!res.ok) {
    console.error('[ai-image]', res.status, JSON.stringify(data).slice(0, 300));
    const why = { 401: 'FAL_KEY ditolak.', 402: 'Saldo fal.ai habis.', 403: 'Akses fal.ai ditolak (cek FAL_KEY dan saldo).', 429: 'Layanan AI sedang sibuk. Coba lagi sebentar.' };
    return fail(why[res.status] || `Layanan AI HTTP ${res.status}`, 502);
  }
  const url = data && data.image && data.image.url;
  if (!url) return fail('Layanan AI tidak mengembalikan gambar.', 502);
  return json(op === 'mask' ? { status: 'ok', mask: url } : { status: 'ok', url });
});
