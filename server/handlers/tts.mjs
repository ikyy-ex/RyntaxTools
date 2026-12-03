// POST /api/tts  Body: { text, voice?, lang?, rate?, pitch? }  ->  audio/wav
// Memakai Gemini TTS (GEMINI_API_KEY). Suara bawaan: env TTS_VOICE (default "Kore").
import { fail, wrap, rateLimit, tooMany, CORS, env } from '../lib/util.mjs';
import { callGemini, modelName, GeminiError } from '../lib/gemini.mjs';

const TTS_MODEL = 'gemini-3.8-flash-tts';
const VOICES = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Aoede', 'Leda', 'Zephyr', 'Orus', 'Callirrhoe', 'Autonoe'];

function wav(pcm, rate = 24000) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

export default wrap(async req => {
  if (req.method !== 'POST') return fail('Gunakan metode POST.', 405);
  const wait = rateLimit(req, 'tts', 10); if (wait) return tooMany(wait);
  let b; try { b = await req.json(); } catch { return fail('Body bukan JSON yang valid.', 400); }
  const text = String(b && b.text || '').trim();
  if (!text) return fail('Teks wajib diisi.', 400);
  if (text.length > 1500) return fail('Teks maksimal 1.500 karakter.', 400);

  const voice = VOICES.find(v => v.toLowerCase() === String(b.voice || '').toLowerCase()) || env('TTS_VOICE', 'Kore');
  const rate = Math.min(2, Math.max(0.5, +b.rate || 1));
  const pace = rate < 0.85 ? 'dengan pelan' : rate > 1.2 ? 'dengan cepat' : 'dengan kecepatan normal';
  const lang = /^en/i.test(b.lang || '') ? 'bahasa Inggris' : 'bahasa Indonesia';
  try {
    const data = await callGemini({
      contents: [{ parts: [{ text: `Bacakan ${pace} dalam ${lang}: ${text}` }] }],
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } }
    }, modelName(env('GEMINI_TTS_MODEL'), TTS_MODEL), 28000, TTS_MODEL);
    const part = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts.find(p => p.inlineData);
    if (!part) return fail('Gemini tidak mengembalikan audio.', 502);
    const sr = +(/rate=(\d+)/.exec(part.inlineData.mimeType || '') || [])[1] || 24000;
    return new Response(wav(Buffer.from(part.inlineData.data, 'base64'), sr), { headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store', ...CORS } });
  } catch (e) {
    if (e instanceof GeminiError) return fail(e.message, e.status || 502);
    throw e;
  }
});
