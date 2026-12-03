// POST /api/wacheck  Body: { number: "62812..." } -> { status }
// Memvalidasi format E.164. Untuk memeriksa akun WhatsApp, hubungkan layanan resmi yang Anda punya izinnya:
// WA_CHECK_API_URL (menerima POST {number}, membalas JSON dengan "status" atau "exists") dan opsional WA_CHECK_API_KEY.
import { json, fail, wrap, getJson, rateLimit, tooMany, env } from '../lib/util.mjs';

export const config = { path: '/api/wacheck' };

export default wrap(async req => {
  if (req.method !== 'POST') return fail('Gunakan metode POST.', 405);
  const wait = rateLimit(req, 'wacheck', 10); if (wait) return tooMany(wait);
  let b; try { b = await req.json(); } catch { return fail('Body bukan JSON yang valid.', 400); }
  const number = String(b && b.number || '').replace(/\D/g, '');
  if (!/^[1-9]\d{7,14}$/.test(number)) return json({ status: 'Format nomor tidak valid (gunakan kode negara, mis. 62812…).' });
  if (!env('WA_CHECK_API_URL')) return json({ status: 'Format nomor valid. Pemeriksaan akun butuh layanan resmi: isi WA_CHECK_API_URL di server.', valid: true });
  try {
    const d = await getJson(env('WA_CHECK_API_URL'), { method: 'POST', headers: { 'Content-Type': 'application/json', ...(env('WA_CHECK_API_KEY') ? { Authorization: 'Bearer ' + env('WA_CHECK_API_KEY') } : {}) }, body: JSON.stringify({ number }), timeout: 15000 });
    return json({ status: d.status || (d.exists === true ? 'Terdaftar di WhatsApp' : d.exists === false ? 'Tidak terdaftar di WhatsApp' : 'Selesai'), valid: true });
  } catch (e) { return fail('Layanan pemeriksa gagal: ' + e.message, 502); }
});
