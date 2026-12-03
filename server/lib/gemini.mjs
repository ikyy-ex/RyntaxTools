// Pemanggil Google Gemini (dipakai gemini, tts, resep). Kunci hanya dari environment server.
import { env } from './util.mjs';

export const hasGeminiKey = () => Boolean(env('GEMINI_API_KEY'));
export const DEFAULT_MODEL = 'gemini-flash-latest';
// Terima "models/x" atau "Gemini 3.5 Flash"; nilai yang tetap tidak sah diganti bawaan.
export function modelName(raw, fallback = DEFAULT_MODEL) {
  const m = String(raw || '').trim().toLowerCase().replace(/^(models\/)+/, '').replace(/\s+/g, '-');
  return /^gemini-[a-z0-9.-]+$/.test(m) ? m : fallback;
}
export const MODEL = () => modelName(env('GEMINI_MODEL'));
const MAX_MESSAGES = 30, MAX_CHARS = 24000;

export function toGeminiPayload(messages) {
  const system = [], contents = [];
  for (const m of messages.slice(-MAX_MESSAGES)) {
    const text = String(m && m.content != null ? m.content : '').slice(0, MAX_CHARS).trim();
    if (!text) continue;
    if (m.role === 'system') { system.push(text); continue; }
    const role = m.role === 'assistant' || m.role === 'model' ? 'model' : 'user';
    const last = contents[contents.length - 1];
    if (last && last.role === role) last.parts.push({ text }); else contents.push({ role, parts: [{ text }] });
  }
  while (contents.length && contents[0].role !== 'user') contents.shift();
  const payload = { contents, generationConfig: { temperature: 0.7, maxOutputTokens: 2048 } };
  if (system.length) payload.systemInstruction = { parts: [{ text: system.join('\n\n') }] };
  return payload;
}

export class GeminiError extends Error { constructor(msg, status) { super(msg); this.status = status; } }

export async function callGemini(payload, model = MODEL(), timeout = 40000, fallback = DEFAULT_MODEL) {
  try { return await request(payload, model, timeout); }
  catch (e) {
    // Model tidak ada / sudah dipensiunkan: coba sekali dengan model cadangan.
    if (e.upstream === 404 && model !== fallback) return request(payload, fallback, timeout);
    throw e;
  }
}

async function request(payload, model, timeout) {
  const key = env('GEMINI_API_KEY');
  if (!key) throw new GeminiError('GEMINI_API_KEY belum diisi di server.', 503);
  let res;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(payload), signal: AbortSignal.timeout(timeout)
    });
  } catch { throw new GeminiError('Gemini tidak merespons (timeout atau jaringan).', 504); }
  let data = null; try { data = await res.json(); } catch { /* null */ }
  if (!res.ok) {
    const err = new GeminiError((data && data.error && data.error.message) || `Gemini mengembalikan HTTP ${res.status}`, res.status === 429 ? 429 : 502);
    err.upstream = res.status;
    throw err;
  }
  return data;
}

export const replyText = data => {
  const c = data && data.candidates && data.candidates[0];
  return c && c.content && Array.isArray(c.content.parts) ? c.content.parts.map(p => p.text || '').join('').trim() : '';
};

// Minta Gemini membalas JSON valid.
export async function askJson(prompt, { temperature = 0.4, maxOutputTokens = 4096 } = {}) {
  const data = await callGemini({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature, maxOutputTokens, responseMimeType: 'application/json' }
  });
  const t = replyText(data);
  if (!t) throw new GeminiError('Gemini tidak memberi jawaban.', 502);
  try { return JSON.parse(t); } catch { throw new GeminiError('Jawaban Gemini bukan JSON valid.', 502); }
}
