// POST /api/transcribe  multipart { file:<audio WAV maks 4 MB>, language?:'id'|'en'|... }
//   -> { segments:[{start,end,text}], language }
// Groq whisper-large-v3-turbo. Butuh GROQ_API_KEY.
import { json, fail, wrap, env } from '../lib/util.mjs';
import { requireUser } from '../lib/auth.mjs';

const MAX = 4 * 1024 * 1024;

export default wrap(async req => {
  if (req.method !== 'POST') return fail('Gunakan metode POST.', 405);
  const who = await requireUser(req, 'transcribe', 20);
  if (who.res) return who.res;
  const key = env('GROQ_API_KEY');
  if (!key) return fail('GROQ_API_KEY belum diisi di server.', 503, { code: 'NOT_CONFIGURED' });

  let fd; try { fd = await req.formData(); } catch { return fail('Kirim multipart/form-data dengan field "file".', 400); }
  const f = fd.get('file');
  if (!f || typeof f === 'string' || !f.size) return fail('Field "file" kosong.', 400);
  if (f.size > MAX) return fail('Potongan audio maksimal 4 MB.', 413);

  const out = new FormData();
  out.append('file', f, 'audio.wav');
  out.append('model', env('GROQ_STT_MODEL', 'whisper-large-v3-turbo'));
  out.append('response_format', 'verbose_json');
  out.append('temperature', '0');
  const lang = String(fd.get('language') || '');
  if (/^[a-z]{2}$/.test(lang)) out.append('language', lang);

  let res, data;
  try {
    res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + key }, body: out, signal: AbortSignal.timeout(50000) });
    data = await res.json();
  } catch { return fail('Layanan transkripsi tidak merespons.', 504); }
  if (res.status === 429) return fail('Kuota transkripsi sedang penuh. Coba lagi sebentar.', 429, { code: 'RATE_LIMITED', retryAfter: +res.headers.get('retry-after') || 20 });
  if (!res.ok) { console.error('[transcribe]', res.status, JSON.stringify(data).slice(0, 300)); return fail(res.status === 401 ? 'GROQ_API_KEY ditolak.' : `Transkripsi gagal (HTTP ${res.status}).`, 502); }
  const segments = (data.segments || []).map(s => ({ start: +s.start || 0, end: +s.end || 0, text: String(s.text || '').trim() })).filter(s => s.text);
  return json({ status: 'ok', segments, language: data.language || lang });
});
