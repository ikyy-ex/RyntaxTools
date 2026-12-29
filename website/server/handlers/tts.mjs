// POST /api/tts  Body: { text, voice?, lang?, rate?, pitch? }  ->  audio (wav/mp3)
// Suara dibuat oleh Rixalys AI (lihat lib/snifox.mjs). Bila penyedia tidak punya TTS, balas galat jelas agar frontend memakai suara browser.
import { fail, wrap, rateLimit, tooMany, CORS } from '../lib/util.mjs';
import { speech, SnifoxError } from '../lib/snifox.mjs';

export default wrap(async req => {
  if (req.method !== 'POST') return fail('Gunakan metode POST.', 405);
  const wait = rateLimit(req, 'tts', 10); if (wait) return tooMany(wait);
  let b; try { b = await req.json(); } catch { return fail('Body bukan JSON yang valid.', 400); }
  const text = String(b && b.text || '').trim();
  if (!text) return fail('Teks wajib diisi.', 400);
  if (text.length > 1500) return fail('Teks maksimal 1.500 karakter.', 400);
  try {
    const out = await speech(text, { voice: b.voice, lang: b.lang, rate: Math.min(2, Math.max(0.5, +b.rate || 1)) });
    if (!out) return fail('Suara Rixalys AI belum aktif di server (isi SNIFOX_TTS_MODEL). Gunakan tombol Putar untuk suara browser.', 501);
    return new Response(out.buf, { headers: { 'Content-Type': out.mime, 'Cache-Control': 'no-store', ...CORS } });
  } catch (e) {
    if (e instanceof SnifoxError) return fail(e.message, e.status || 502);
    throw e;
  }
});
