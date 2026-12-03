// POST /api/gemini
// Body  : { "messages": [{ "role": "system|user|assistant", "content": "..." }] }
// Balas : { "reply": "..." }  atau  { "error": "..." }
import { json, fail, wrap, rateLimit, tooMany } from '../lib/util.mjs';
import { callGemini, toGeminiPayload, replyText, GeminiError } from '../lib/gemini.mjs';

export { toGeminiPayload };

export default wrap(async req => {
  if (req.method !== 'POST') return json({ error: 'Gunakan metode POST.' }, 405);
  const wait = rateLimit(req, 'gemini', 30); if (wait) return tooMany(wait);

  let body;
  try { body = await req.json(); } catch { return json({ error: 'Body bukan JSON yang valid.' }, 400); }
  if (!body || !Array.isArray(body.messages) || !body.messages.length) return json({ error: 'Field "messages" wajib berupa array.' }, 400);
  const payload = toGeminiPayload(body.messages);
  if (!payload.contents.length) return json({ error: 'Pesan kosong.' }, 400);

  try {
    const data = await callGemini(payload);
    const reply = replyText(data);
    if (!reply) {
      const c = data && data.candidates && data.candidates[0];
      const why = (data && data.promptFeedback && data.promptFeedback.blockReason) || (c && c.finishReason) || 'kosong';
      return json({ error: `Gemini tidak memberi jawaban (${why}).` }, 502);
    }
    return json({ reply });
  } catch (e) {
    if (e instanceof GeminiError) return json({ error: e.message }, e.status || 502);
    throw e;
  }
});
