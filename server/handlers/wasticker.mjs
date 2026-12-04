// /api/wasticker
//   GET  -> { ok, configured, bot }  (status fitur + nomor bot untuk tombol "Buka chat bot")
//   POST (multipart: phone, sticker=file .webp) -> mengirim file itu ke chat WhatsApp penerima SEBAGAI STIKER
//        lewat WhatsApp Cloud API (Meta). Stiker langsung muncul di chat; ketuk > "Tambahkan ke favorit".
//
// Syarat dari Meta: penerima harus mengirim pesan ke nomor bot dalam 24 jam terakhir (jendela layanan),
// kecuali nomor itu terdaftar sebagai nomor uji. Di luar itu Meta menolak dengan kode 131047.
// Environment: WA_CLOUD_TOKEN, WA_CLOUD_PHONE_ID, (opsional) WA_BOT_NUMBER, WA_GRAPH_VERSION.
import { json, fail, wrap, rateLimit, tooMany, env } from '../lib/util.mjs';

export const config = { path: '/api/wasticker' };

const MAX_STATIC = 100 * 1024, MAX_ANIM = 500 * 1024;
/* batas per NOMOR PENERIMA (tidak peduli IP), supaya satu nomor tidak bisa dibanjiri stiker */
const perPhone = new Map();
function phoneLimit(to, max = 12, windowMs = 3600000) {
  const now = Date.now(); let b = perPhone.get(to);
  if (!b || now > b.reset) { b = { n: 0, reset: now + windowMs }; perPhone.set(to, b); }
  b.n++;
  if (perPhone.size > 5000) for (const [k, v] of perPhone) if (now > v.reset) perPhone.delete(k);
  return b.n > max ? Math.ceil((b.reset - now) / 1000) : 0;
}
const GRAPH = () => 'https://graph.facebook.com/' + env('WA_GRAPH_VERSION', 'v21.0');

/** 0812… -> 62812…; kembalikan '' bila tidak masuk akal (E.164: 8–15 digit, tanpa 0 di depan). */
export function normalizePhone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  return /^[1-9]\d{7,14}$/.test(d) ? d : '';
}

/** Periksa isi WebP: RIFF/WEBP, 512x512, animasi atau tidak. */
export function inspectWebp(u) {
  if (u.length < 30 || u.toString('latin1', 0, 4) !== 'RIFF' || u.toString('latin1', 8, 12) !== 'WEBP') return { error: 'File bukan WebP yang valid.' };
  let animated = false, w = 0, h = 0, p = 12;
  while (p + 8 <= u.length) {
    const id = u.toString('latin1', p, p + 4), n = u.readUInt32LE(p + 4);
    if (id === 'VP8X') { animated = !!(u[p + 8] & 0x02); w = 1 + (u[p + 12] | u[p + 13] << 8 | u[p + 14] << 16); h = 1 + (u[p + 15] | u[p + 16] << 8 | u[p + 17] << 16); }
    if (id === 'ANIM' || id === 'ANMF') animated = true;
    p += 8 + n + (n & 1);
  }
  if (w && (w !== 512 || h !== 512)) return { error: `Ukuran stiker harus 512×512 (ini ${w}×${h}).` };
  return { animated };
}

/** Terjemahkan galat Graph API ke pesan yang bisa ditindaklanjuti pengguna. */
export function explain(err, bot) {
  const c = err && err.code, sub = err && err.error_subcode;
  const botTxt = bot ? ' (' + bot + ')' : '';
  if (c === 131047 || c === 131049) return { code: 'WINDOW_CLOSED', status: 409, message: `Kirim pesan apa saja (mis. “hi”) ke nomor bot${botTxt} dari WhatsApp kamu dulu, lalu coba kirim stiker lagi dalam 24 jam.` };
  if (c === 131030) return { code: 'NOT_ALLOWED', status: 403, message: 'Nomor ini belum terdaftar sebagai penerima uji. Tambahkan di Meta > WhatsApp > API Setup, atau aktifkan nomor bot untuk produksi.' };
  if (c === 190 || sub === 463 || sub === 467) return { code: 'TOKEN_INVALID', status: 502, message: 'Token WhatsApp di server kedaluwarsa/salah. Perbarui WA_CLOUD_TOKEN lalu deploy ulang.' };
  if (c === 131026) return { code: 'UNDELIVERABLE', status: 422, message: 'Pesan tidak bisa dikirim ke nomor ini. Pastikan nomor aktif di WhatsApp.' };
  if (c === 131056 || c === 130429 || c === 80007) return { code: 'META_RATE', status: 429, message: 'WhatsApp sedang membatasi pengiriman. Coba lagi beberapa saat.' };
  return { code: 'META_ERROR', status: 502, message: 'WhatsApp menolak: ' + ((err && (err.error_user_msg || err.message)) || 'galat tidak dikenal') };
}

export default wrap(async req => {
  const token = env('WA_CLOUD_TOKEN'), pid = env('WA_CLOUD_PHONE_ID'), bot = env('WA_BOT_NUMBER').replace(/\D/g, '');
  const configured = !!(token && pid);
  if (req.method === 'GET') return json({ ok: true, configured, bot });
  if (req.method !== 'POST') return fail('Gunakan metode GET atau POST.', 405);
  if (!configured) return fail('Pengiriman langsung belum diaktifkan di server (WA_CLOUD_TOKEN / WA_CLOUD_PHONE_ID belum diisi).', 503, { code: 'NOT_CONFIGURED' });
  const wait = rateLimit(req, 'wasticker', 6); if (wait) return tooMany(wait);

  let fd; try { fd = await req.formData(); } catch { return fail('Kirim multipart/form-data dengan field "phone" dan "sticker".', 400); }
  const to = normalizePhone(fd.get('phone'));
  if (!to) return fail('Nomor WhatsApp tidak valid. Contoh: 0812xxxxxxx atau 62812xxxxxxx.', 400, { code: 'BAD_PHONE' });
  const wait2 = phoneLimit(to); if (wait2) return tooMany(Math.min(wait2, 3600));
  const f = fd.get('sticker');
  if (!f || typeof f === 'string' || !f.size) return fail('Field "sticker" kosong.', 400);
  if (f.size > MAX_ANIM + 4096) return fail('File terlalu besar untuk stiker WhatsApp (maks 100 KB statis / 500 KB animasi).', 413);
  const buf = Buffer.from(await f.arrayBuffer()), info = inspectWebp(buf);
  if (info.error) return fail(info.error, 415, { code: 'BAD_WEBP' });
  const limit = info.animated ? MAX_ANIM : MAX_STATIC;
  if (buf.length > limit) return fail(`Stiker ${info.animated ? 'animasi' : 'statis'} maksimal ${limit / 1024} KB (ini ${Math.ceil(buf.length / 1024)} KB).`, 413, { code: 'TOO_BIG' });

  const auth = { Authorization: 'Bearer ' + token };
  try {
    const up = new FormData();
    up.append('messaging_product', 'whatsapp'); up.append('type', 'image/webp');
    up.append('file', new Blob([buf], { type: 'image/webp' }), 'sticker.webp');
    const r1 = await fetch(`${GRAPH()}/${pid}/media`, { method: 'POST', headers: auth, body: up, signal: AbortSignal.timeout(30000) });
    const d1 = await r1.json().catch(() => ({}));
    if (!r1.ok || !d1.id) { const e = explain(d1.error, bot); return fail(e.message, e.status, { code: e.code }); }

    const r2 = await fetch(`${GRAPH()}/${pid}/messages`, {
      method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(30000),
      body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'sticker', sticker: { id: d1.id } })
    });
    const d2 = await r2.json().catch(() => ({}));
    if (!r2.ok) { const e = explain(d2.error, bot); return fail(e.message, e.status, { code: e.code }); }
    return json({ ok: true, status: 'success', message: 'Stiker terkirim. Buka WhatsApp, ketuk stikernya lalu “Tambahkan ke favorit”.', id: d2.messages && d2.messages[0] && d2.messages[0].id });
  } catch (e) {
    return fail('Server WhatsApp (Meta) tidak merespons. Coba lagi.', 504, { code: 'TIMEOUT' });
  }
});
