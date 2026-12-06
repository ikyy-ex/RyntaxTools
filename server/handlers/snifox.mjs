// POST /api/snifox   (alias lama: /api/gemini)
// Body  : { "messages": [{ "role": "system|user|assistant", "content": "..." }],
//           "mode": "chat" | "code" | "vision",              // opsional, bawaan chat
//           "images": [{ "mime": "image/jpeg", "data": "<base64>" }] }   // opsional, maks 3
// Balas : { "reply": "...", "mode": "chat" }  atau  { "error": "..." }
import { json, wrap, rateLimit, tooMany } from '../lib/util.mjs';
import { ask, SnifoxError, MODES } from '../lib/snifox.mjs';

export const config = { path: ['/api/snifox', '/api/gemini'] };

export default wrap(async req => {
  if (req.method !== 'POST') return json({ error: 'Gunakan metode POST.' }, 405);
  const wait = rateLimit(req, 'snifox', 30); if (wait) return tooMany(wait);

  let body;
  try { body = await req.json(); } catch { return json({ error: 'Body bukan JSON yang valid.' }, 400); }
  if (!body || !Array.isArray(body.messages) || !body.messages.length) return json({ error: 'Field "messages" wajib berupa array.' }, 400);
  const mode = MODES.includes(body.mode) ? body.mode : (Array.isArray(body.images) && body.images.length ? 'vision' : 'chat');
  if (mode === 'vision' && !(Array.isArray(body.images) && body.images.length)) return json({ error: 'Mode foto butuh minimal 1 gambar.' }, 400);

  try { return json({ reply: await ask({ messages: body.messages, mode, images: body.images }), mode }); }
  catch (e) {
    if (e instanceof SnifoxError) return json({ error: e.message }, e.status || 502);
    throw e;
  }
});
