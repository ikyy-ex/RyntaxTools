// POST /api/snifox   (alias lama: /api/gemini)
// Body  : { "messages": [{ "role": "system|user|assistant", "content": "..." }],
//           "mode": "chat" | "code" }                        // opsional, bawaan chat
// Balas : { "reply": "...", "mode": "chat" }  atau  { "error": "..." }
import { json, wrap, rateLimit, tooMany } from '../lib/util.mjs';
import { ask, SnifoxError, MODES, MAX_IMAGES, validImage } from '../lib/snifox.mjs';

export const config = { path: ['/api/snifox', '/api/gemini'] };

export default wrap(async req => {
  if (req.method !== 'POST') return json({ error: 'Gunakan metode POST.' }, 405);
  const wait = rateLimit(req, 'snifox', 30); if (wait) return tooMany(wait);

  let body;
  try { body = await req.json(); } catch { return json({ error: 'Body bukan JSON yang valid.' }, 400); }
  if (!body || !Array.isArray(body.messages) || !body.messages.length) return json({ error: 'Field "messages" wajib berupa array.' }, 400);
  const mode = MODES.includes(body.mode) ? body.mode : 'chat';
  // gambar: maksimal MAX_IMAGES per pesan, format & ukuran dicek di sini agar pengguna tahu penyebabnya
  for (const m of body.messages) {
    if (m && m.images == null) continue;
    if (!Array.isArray(m.images) || m.images.length > MAX_IMAGES || !m.images.every(validImage))
      return json({ error: `Gambar tidak didukung. Pakai PNG, JPG, atau WebP, maksimal ${MAX_IMAGES} gambar, masing-masing sekitar 1 MB.` }, 400);
  }

  try { return json({ reply: await ask({ messages: body.messages, mode }), mode }); }
  catch (e) {
    if (e instanceof SnifoxError) return json({ error: e.message }, e.status || 502);
    throw e;
  }
});
