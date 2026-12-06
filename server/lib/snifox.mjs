// Mesin SnifoxAI (dipakai chat, coding, analisis foto, buat gambar, resep, TTS). Kunci hanya dari environment server.
//
// Dua cara menyambungkan SnifoxAI (dipilih otomatis, urutan prioritas):
//   1) Endpoint kompatibel OpenAI  : SNIFOX_API_URL + SNIFOX_API_KEY  (+ SNIFOX_MODEL)
//   2) Cadangan lama (Google)      : GEMINI_API_KEY (tetap jalan agar kunci lama tidak terbuang)
// Pengguna situs hanya melihat nama "SnifoxAI"; penyedia di belakangnya tidak pernah dikirim ke browser.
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
export const MODES = ['chat', 'code', 'vision'];

const PERSONA = 'Kamu adalah SnifoxAI, asisten AI di dalam situs Ryntax Tools. Jawab dengan bahasa yang dipakai pengguna (bawaan: Indonesia), jelas, ramah, dan ringkas. Namamu SnifoxAI; kamu tidak perlu menyebut model atau penyedia teknologi di balik layanan ini.';
const SYSTEM = {
  chat: PERSONA,
  code: PERSONA + '\n\nMODE CODING: kamu programmer senior. Tulis kode LENGKAP yang bisa langsung dijalankan (jangan dipotong dengan "..."), pakai blok kode markdown dengan label bahasa, beri penjelasan singkat, tunjukkan akar masalah bila memperbaiki bug, sebut risiko keamanan bila ada, dan beri langkah menjalankan jika perlu. Tolak permintaan membuat malware, exploit, atau alat penyerangan.',
  vision: PERSONA + '\n\nMODE FOTO: analisis gambar terlampir dengan teliti: deskripsi isi, teks yang terbaca (OCR), objek, warna, suasana, lalu jawab pertanyaan pengguna tentang gambar itu. Jangan menebak identitas seseorang dari wajahnya. Bila gambar tidak jelas, katakan apa adanya.'
};

// ---- normalisasi pesan & gambar -------------------------------------------------------------
export function cleanMessages(messages) {
  const out = [];
  for (const m of (messages || []).slice(-MAX_MESSAGES)) {
    const text = String(m && m.content != null ? m.content : '').slice(0, MAX_CHARS).trim();
    if (!text) continue;
    const role = m.role === 'system' ? 'system' : (m.role === 'assistant' || m.role === 'model') ? 'assistant' : 'user';
    out.push({ role, text });
  }
  return out;
}
const IMG_MIME = /^image\/(jpeg|png|webp|gif)$/;
export function cleanImages(images) {
  if (!images) return [];
  if (!Array.isArray(images) || images.length > 3) throw new SnifoxError('Maksimal 3 gambar per permintaan.', 400);
  return images.map(i => {
    const mime = String(i && i.mime || '').toLowerCase(), data = String(i && i.data || '').replace(/^data:[^,]*,/, '');
    if (!IMG_MIME.test(mime) || !/^[A-Za-z0-9+/=]+$/.test(data) || !data) throw new SnifoxError('Format gambar tidak didukung (gunakan JPG, PNG, WEBP, atau GIF).', 400);
    if (data.length > 3_200_000) throw new SnifoxError('Gambar terlalu besar. Perkecil dulu (maks sekitar 2,4 MB).', 413);
    return { mime, data };
  });
}

// ---- penyedia 1: endpoint kompatibel OpenAI --------------------------------------------------
async function openaiFetch(path, body, timeout) {
  let res;
  try {
    res = await fetch(apiUrl() + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env('SNIFOX_API_KEY') },
      body: JSON.stringify(body), signal: AbortSignal.timeout(timeout)
    });
  } catch { throw new SnifoxError('SnifoxAI tidak merespons (timeout atau jaringan).', 504); }
  return res;
}
async function openaiJson(path, body, timeout) {
  const res = await openaiFetch(path, body, timeout);
  let data = null; try { data = await res.json(); } catch { /* null */ }
  if (!res.ok) {
    const msg = (data && data.error && (data.error.message || data.error)) || `SnifoxAI mengembalikan HTTP ${res.status}`;
    throw new SnifoxError(typeof msg === 'string' ? msg : 'SnifoxAI menolak permintaan.', res.status === 429 ? 429 : 502);
  }
  return data;
}
function openaiMessages(msgs, system, images) {
  const out = [{ role: 'system', content: [system, ...msgs.filter(m => m.role === 'system').map(m => m.text)].join('\n\n') }];
  const rest = msgs.filter(m => m.role !== 'system');
  rest.forEach((m, i) => {
    if (images.length && i === rest.length - 1 && m.role === 'user')
      out.push({ role: 'user', content: [{ type: 'text', text: m.text }, ...images.map(im => ({ type: 'image_url', image_url: { url: `data:${im.mime};base64,${im.data}` } }))] });
    else out.push({ role: m.role, content: m.text });
  });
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
    } catch { throw new SnifoxError('SnifoxAI tidak merespons (timeout atau jaringan).', 504); }
    let data = null; try { data = await res.json(); } catch { /* null */ }
    if (!res.ok) {
      const err = new SnifoxError((data && data.error && data.error.message) || `SnifoxAI mengembalikan HTTP ${res.status}`, res.status === 429 ? 429 : 502);
      err.upstream = res.status; throw err;
    }
    return data;
  };
  try { return await go(model); }
  catch (e) { if (e.upstream === 404 && model !== fallback) return go(fallback); throw e; } // model pensiun: coba cadangan
}
function googlePayload(msgs, system, images, cfg) {
  const sys = [system, ...msgs.filter(m => m.role === 'system').map(m => m.text)].join('\n\n'), contents = [];
  for (const m of msgs.filter(x => x.role !== 'system')) {
    const role = m.role === 'assistant' ? 'model' : 'user', last = contents[contents.length - 1];
    if (last && last.role === role) last.parts.push({ text: m.text }); else contents.push({ role, parts: [{ text: m.text }] });
  }
  while (contents.length && contents[0].role !== 'user') contents.shift();
  if (images.length && contents.length) { const l = contents[contents.length - 1]; if (l.role === 'user') images.forEach(im => l.parts.push({ inlineData: { mimeType: im.mime, data: im.data } })); }
  return { contents, systemInstruction: { parts: [{ text: sys }] }, generationConfig: cfg };
}
const googleText = d => { const c = d && d.candidates && d.candidates[0]; return c && c.content && Array.isArray(c.content.parts) ? c.content.parts.map(p => p.text || '').join('').trim() : ''; };

// ---- API publik ------------------------------------------------------------------------------
// ask({ messages, mode, images }) -> teks jawaban
export async function ask({ messages, mode = 'chat', images = [], json = false, temperature }) {
  if (!hasSnifoxKey()) throw new SnifoxError('SnifoxAI belum dikonfigurasi di server (isi SNIFOX_API_URL + SNIFOX_API_KEY).', 503);
  const m = MODES.includes(mode) ? mode : 'chat';
  const msgs = cleanMessages(messages);
  if (!msgs.some(x => x.role === 'user')) throw new SnifoxError('Pesan kosong.', 400);
  const imgs = cleanImages(images);
  const maxTokens = m === 'code' ? 6000 : 2048, timeout = m === 'code' ? 52000 : 40000, temp = temperature != null ? temperature : (m === 'code' ? 0.3 : 0.7);

  let reply = '', why = '';
  if (provider() === 'openai') {
    const data = await openaiJson('/chat/completions', { model: chatModel(), messages: openaiMessages(msgs, SYSTEM[m], imgs), temperature: temp, max_tokens: maxTokens }, timeout);
    const c = data && data.choices && data.choices[0], content = c && c.message && c.message.content;
    reply = (Array.isArray(content) ? content.map(p => p.text || '').join('') : String(content || '')).trim(); why = c && c.finish_reason;
  } else {
    const cfg = { temperature: temp, maxOutputTokens: maxTokens }; if (json) cfg.responseMimeType = 'application/json';
    const data = await googleRequest(googlePayload(msgs, SYSTEM[m], imgs, cfg), chatModel(), timeout);
    reply = googleText(data); why = (data && data.promptFeedback && data.promptFeedback.blockReason) || (data && data.candidates && data.candidates[0] && data.candidates[0].finishReason);
  }
  if (!reply) throw new SnifoxError(`SnifoxAI tidak memberi jawaban (${why || 'kosong'}).`, 502);
  return reply;
}

// Minta jawaban JSON valid (dipakai resep, dll).
export async function askJson(prompt, { temperature = 0.4 } = {}) {
  const t = await ask({ messages: [{ role: 'user', content: prompt + '\n\nBalas HANYA JSON valid, tanpa teks lain dan tanpa blok kode.' }], json: true, temperature });
  const clean = t.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  try { return JSON.parse(clean); }
  catch { const a = clean.search(/[[{]/), b = Math.max(clean.lastIndexOf(']'), clean.lastIndexOf('}')); if (a >= 0 && b > a) { try { return JSON.parse(clean.slice(a, b + 1)); } catch { /* jatuh ke galat */ } } throw new SnifoxError('Jawaban SnifoxAI bukan JSON valid.', 502); }
}

// generateImage(prompt) -> { mime, data(base64) } atau { url }
export async function generateImage(prompt) {
  if (!hasSnifoxKey()) throw new SnifoxError('SnifoxAI belum dikonfigurasi di server.', 503);
  if (provider() === 'openai') {
    const d = await openaiJson('/images/generations', { model: env('SNIFOX_IMAGE_MODEL') || 'gpt-image-1', prompt, n: 1, size: '1024x1024' }, 58000);
    const it = d && d.data && d.data[0];
    if (it && it.b64_json) return { mime: 'image/png', data: it.b64_json };
    if (it && it.url) return { url: it.url };
    throw new SnifoxError('SnifoxAI tidak mengembalikan gambar.', 502);
  }
  const model = googleName(env('SNIFOX_IMAGE_MODEL'), 'gemini-2.5-flash-image');
  const d = await googleRequest({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['IMAGE', 'TEXT'] } }, model, 58000, 'gemini-2.5-flash-image');
  const parts = (d && d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || [];
  const p = parts.find(x => x.inlineData && x.inlineData.data);
  if (!p) throw new SnifoxError('SnifoxAI tidak mengembalikan gambar (permintaan mungkin ditolak oleh filter keamanan).', 502);
  return { mime: p.inlineData.mimeType || 'image/png', data: p.inlineData.data };
}

// speech(text, opt) -> { buf:Buffer, mime } atau null bila penyedia tidak punya TTS
export async function speech(text, { voice, lang = 'id', rate = 1 } = {}) {
  if (!hasSnifoxKey()) throw new SnifoxError('SnifoxAI belum dikonfigurasi di server.', 503);
  if (provider() === 'openai') {
    const model = env('SNIFOX_TTS_MODEL'); if (!model) return null;
    const res = await openaiFetch('/audio/speech', { model, input: text, voice: env('SNIFOX_TTS_VOICE') || 'alloy', speed: rate }, 40000);
    if (!res.ok) throw new SnifoxError(`Suara SnifoxAI gagal (HTTP ${res.status}).`, 502);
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
  if (!part) throw new SnifoxError('SnifoxAI tidak mengembalikan audio.', 502);
  const sr = +(/rate=(\d+)/.exec(part.inlineData.mimeType || '') || [])[1] || 24000, pcm = Buffer.from(part.inlineData.data, 'base64');
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return { buf: Buffer.concat([h, pcm]), mime: 'audio/wav' };
}
