// POST /api/snifox-image   Body: { "prompt": "..." }
// Balas : { "image": "data:image/png;base64,..." }  atau  { "image": "https://..." }  atau  { "error": "..." }
import { json, wrap, rateLimit, tooMany } from '../lib/util.mjs';
import { generateImage, SnifoxError } from '../lib/snifox.mjs';

export const config = { path: '/api/snifox-image' };

export default wrap(async req => {
  if (req.method !== 'POST') return json({ error: 'Gunakan metode POST.' }, 405);
  const wait = rateLimit(req, 'snifox-image', 8); if (wait) return tooMany(wait);
  let b; try { b = await req.json(); } catch { return json({ error: 'Body bukan JSON yang valid.' }, 400); }
  const prompt = String(b && b.prompt || '').trim().slice(0, 1000);
  if (prompt.length < 3) return json({ error: 'Deskripsi gambar terlalu pendek.' }, 400);
  try {
    const r = await generateImage(prompt);
    return json({ image: r.url ? r.url : `data:${r.mime};base64,${r.data}` });
  } catch (e) {
    if (e instanceof SnifoxError) return json({ error: e.message }, e.status || 502);
    throw e;
  }
});
