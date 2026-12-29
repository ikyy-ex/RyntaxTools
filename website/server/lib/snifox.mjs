// Mesin Rixalys AI (dipakai chat, coding, resep, TTS). Kunci hanya dari environment server.
//
// Dua cara menyambungkan Rixalys AI (dipilih otomatis, urutan prioritas):
//   1) Endpoint kompatibel OpenAI  : SNIFOX_API_URL + SNIFOX_API_KEY  (+ SNIFOX_MODEL)
//   2) Cadangan lama (Google)      : GEMINI_API_KEY (tetap jalan agar kunci lama tidak terbuang)
// Pengguna situs hanya melihat nama "Rixalys AI"; penyedia di belakangnya tidak pernah dikirim ke browser.
import { env } from './util.mjs';

export class SnifoxError extends Error { constructor(msg, status) { super(msg); this.status = status; } }

const apiUrl = () => env('SNIFOX_API_URL').replace(/\/+$/, '');
export const provider = () => (apiUrl() && env('SNIFOX_API_KEY')) ? 'openai' : (env('GEMINI_API_KEY') ? 'google' : '');
export const hasSnifoxKey = () => Boolean(provider());

const GOOGLE_DEFAULT = 'gemini-flash-latest';
const googleName = (raw, fb = GOOGLE_DEFAULT) => {
  const m = String(raw || '').trim().toLowerCase().replace(/^(models\/)+/, '').replace(/\s+/g, '-');
  return /^gemini-[a-z0-9.-]+$/.test(m) ? m : fb;
};
const chatModel = () => provider() === 'openai' ? (env('SNIFOX_MODEL') || 'gpt-4o-mini') : googleName(env('SNIFOX_MODEL') || env('GEMINI_MODEL'));

const MAX_MESSAGES = 30, MAX_CHARS = 24000;
export const MODES = ['chat', 'code'];

const PERSONA = 'Kamu adalah RyntaxAI, asisten AI di dalam situs Rixalys. Jawab dengan bahasa yang dipakai pengguna (bawaan: Indonesia), jelas, ramah, dan ringkas. Namamu RyntaxAI; kamu tidak perlu menyebut model atau penyedia teknologi di balik layanan ini.';
const SYSTEM = {
  chat: PERSONA,
  code: PERSONA + '\n\nMODE CODING: kamu programmer senior. Tulis kode LENGKAP yang bisa langsung dijalankan (jangan dipotong dengan "..."), pakai blok kode markdown dengan label bahasa, beri penjelasan singkat, tunjukkan akar masalah bila memperbaiki bug, sebut risiko keamanan bila ada, dan beri langkah menjalankan jika perlu. Tolak permintaan membuat malware, exploit, atau alat penyerangan.'
};

// ---- normalisasi pesan -------------------------------------------------------------
// Gambar dikirim sebagai data URI (png/jpeg/webp). Batas dijaga agar muat di batas permintaan Vercel.
export const MAX_IMAGES = 2, MAX_IMAGE_CHARS = 1400000;
const IMG_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
export const validImage = u => typeof u === 'string' && u.length <= MAX_IMAGE_CHARS && IMG_RE.test(u);
export function cleanMessages(messages) {
  const out = [];
  for (const m of (messages || []).slice(-MAX_MESSAGES)) {
    const text = String(m && m.content != null ? m.content : '').slice(0, MAX_CHARS).trim();
    const role = m.role === 'system' ? 'system' : (m.role === 'assistant' || m.role === 'model') ? 'assistant' : 'user';
    const images = role === 'user' ? (Array.isArray(m.images) ? m.images : []).filter(validImage).slice(0, MAX_IMAGES) : [];
    if (!text && !images.length) continue;
    out.push({ role, text, images });
  }
  return out;
}
// ---- penyedia 1: endpoint kompatibel OpenAI --------------------------------------------------
async function openaiFetch(path, body, timeout) {
  let res;
  try {
    res = await fetch(apiUrl() + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env('SNIFOX_API_KEY') },
      body: JSON.stringify(body), signal: AbortSignal.timeout(timeout)
    });
  } catch { throw new SnifoxError('Rixalys AI tidak merespons (timeout atau jaringan).', 504); }
  return res;
}
async function openaiJson(path, body, timeout) {
  const res = await openaiFetch(path, body, timeout);
  let data = null; try { data = await res.json(); } catch { /* null */ }
  if (!res.ok) {
    const msg = (data && data.error && (data.error.message || data.error)) || `Rixalys AI mengembalikan HTTP ${res.status}`;
    throw new SnifoxError(typeof msg === 'string' ? msg : 'Rixalys AI menolak permintaan.', res.status === 429 ? 429 : 502);
  }
  return data;
}
function openaiMessages(msgs, system) {
  const out = [{ role: 'system', content: [system, ...msgs.filter(m => m.role === 'system').map(m => m.text)].join('\n\n') }];
  const rest = msgs.filter(m => m.role !== 'system');
  rest.forEach(m => out.push({ role: m.role, content: m.images && m.images.length
    ? [{ type: 'text', text: m.text || 'Jelaskan gambar ini.' }, ...m.images.map(url => ({ type: 'image_url', image_url: { url } }))]
    : m.text }));
  return out;
}

// ---- penyedia 2: Google (cadangan lama) ------------------------------------------------------
async function googleRequest(payload, model, timeout, fallback = GOOGLE_DEFAULT) {
  const go = async mdl => {
    let res;
    try {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(mdl)}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env('GEMINI_API_KEY') },
        body: JSON.stringify(payload), signal: AbortSignal.timeout(timeout)
      });
    } catch { throw new SnifoxError('Rixalys AI tidak merespons (timeout atau jaringan).', 504); }
    let data = null; try { data = await res.json(); } catch { /* null */ }
    if (!res.ok) {
      const err = new SnifoxError((data && data.error && data.error.message) || `Rixalys AI mengembalikan HTTP ${res.status}`, res.status === 429 ? 429 : 502);
      err.upstream = res.status; throw err;
    }
    return data;
  };
  try { return await go(model); }
  catch (e) { if (e.upstream === 404 && model !== fallback) return go(fallback); throw e; } // model pensiun: coba cadangan
}
function googlePayload(msgs, system, cfg) {
  const sys = [system, ...msgs.filter(m => m.role === 'system').map(m => m.text)].join('\n\n'), contents = [];
  for (const m of msgs.filter(x => x.role !== 'system')) {
    const role = m.role === 'assistant' ? 'model' : 'user', last = contents[contents.length - 1];
    const parts = [...(m.images || []).map(u => { const [, mime, data] = /^data:(image\/[a-z]+);base64,(.*)$/.exec(u); return { inlineData: { mimeType: mime, data } }; }), { text: m.text || 'Jelaskan gambar ini.' }];
    if (last && last.role === role) last.parts.push(...parts); else contents.push({ role, parts });
  }
  while (contents.length && contents[0].role !== 'user') contents.shift();
  return { contents, systemInstruction: { parts: [{ text: sys }] }, generationConfig: cfg };
}
const googleText = d => { const c = d && d.candidates && d.candidates[0]; return c && c.content && Array.isArray(c.content.parts) ? c.content.parts.map(p => p.text || '').join('').trim() : ''; };

// Model penalaran (GPT-5/6) menolak max_tokens & temperature; token berpikir ikut memakai batas keluaran.
const limits = (model, temperature, max) => /^gpt-[56]/i.test(model)
  ? { reasoning_effort: 'low', max_completion_tokens: max + 2000 }
  : { temperature, max_tokens: max };

// ---- API publik ------------------------------------------------------------------------------
// ask({ messages, mode }) -> teks jawaban
export async function ask({ messages, mode = 'chat', json = false, temperature, maxTokens: batas }) {
  if (!hasSnifoxKey()) throw new SnifoxError('Rixalys AI belum dikonfigurasi di server (isi SNIFOX_API_URL + SNIFOX_API_KEY).', 503);
  const m = MODES.includes(mode) ? mode : 'chat';
  const msgs = cleanMessages(messages);
  if (!msgs.some(x => x.role === 'user')) throw new SnifoxError('Pesan kosong.', 400);
  const maxTokens = batas || (m === 'code' ? 6000 : 2048), timeout = m === 'code' ? 52000 : 40000, temp = temperature != null ? temperature : (m === 'code' ? 0.3 : 0.7);

  let reply = '', why = '';
  if (provider() === 'openai') {
    const data = await openaiJson('/chat/completions', { model: chatModel(), messages: openaiMessages(msgs, SYSTEM[m]), ...limits(chatModel(), temp, maxTokens) }, timeout);
    const c = data && data.choices && data.choices[0], content = c && c.message && c.message.content;
    reply = (Array.isArray(content) ? content.map(p => p.text || '').join('') : String(content || '')).trim(); why = c && c.finish_reason;
  } else {
    const cfg = { temperature: temp, maxOutputTokens: maxTokens }; if (json) cfg.responseMimeType = 'application/json';
    const data = await googleRequest(googlePayload(msgs, SYSTEM[m], cfg), chatModel(), timeout);
    reply = googleText(data); why = (data && data.promptFeedback && data.promptFeedback.blockReason) || (data && data.candidates && data.candidates[0] && data.candidates[0].finishReason);
  }
  if (!reply) throw new SnifoxError(`Rixalys AI tidak memberi jawaban (${why || 'kosong'}).`, 502);
  return reply;
}

// Minta jawaban JSON valid (dipakai resep, dll).
export async function askJson(prompt, { temperature = 0.4, maxTokens } = {}) {
  const t = await ask({ messages: [{ role: 'user', content: prompt + '\n\nBalas HANYA JSON valid, tanpa teks lain dan tanpa blok kode.' }], json: true, temperature, maxTokens });
  const clean = t.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  try { return JSON.parse(clean); }
  catch { const a = clean.search(/[[{]/), b = Math.max(clean.lastIndexOf(']'), clean.lastIndexOf('}')); if (a >= 0 && b > a) { try { return JSON.parse(clean.slice(a, b + 1)); } catch { /* jatuh ke galat */ } } throw new SnifoxError('Jawaban Rixalys AI bukan JSON valid.', 502); }
}

// speech(text, opt) -> { buf:Buffer, mime } atau null bila penyedia tidak punya TTS
export async function speech(text, { voice, lang = 'id', rate = 1 } = {}) {
  if (!hasSnifoxKey()) throw new SnifoxError('Rixalys AI belum dikonfigurasi di server.', 503);
  if (provider() === 'openai') {
    const model = env('SNIFOX_TTS_MODEL'); if (!model) return null;
    const res = await openaiFetch('/audio/speech', { model, input: text, voice: env('SNIFOX_TTS_VOICE') || 'alloy', speed: rate }, 40000);
    if (!res.ok) throw new SnifoxError(`Suara Rixalys AI gagal (HTTP ${res.status}).`, 502);
    return { buf: Buffer.from(await res.arrayBuffer()), mime: res.headers.get('content-type') || 'audio/mpeg' };
  }
  const VOICES = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Aoede', 'Leda', 'Zephyr', 'Orus', 'Callirrhoe', 'Autonoe'];
  const v = VOICES.find(x => x.toLowerCase() === String(voice || '').toLowerCase()) || env('TTS_VOICE', 'Kore');
  const pace = rate < 0.85 ? 'dengan pelan' : rate > 1.2 ? 'dengan cepat' : 'dengan kecepatan normal';
  const bahasa = /^en/i.test(lang) ? 'bahasa Inggris' : 'bahasa Indonesia';
  const TTS = 'gemini-3.8-flash-tts';
  const d = await googleRequest({
    contents: [{ parts: [{ text: `Bacakan ${pace} dalam ${bahasa}: ${text}` }] }],
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: v } } } }
  }, googleName(env('SNIFOX_TTS_MODEL') || env('GEMINI_TTS_MODEL'), TTS), 28000, TTS);
  const part = d && d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts && d.candidates[0].content.parts.find(p => p.inlineData);
  if (!part) throw new SnifoxError('Rixalys AI tidak mengembalikan audio.', 502);
  const sr = +(/rate=(\d+)/.exec(part.inlineData.mimeType || '') || [])[1] || 24000, pcm = Buffer.from(part.inlineData.data, 'base64');
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return { buf: Buffer.concat([h, pcm]), mime: 'audio/wav' };
}
