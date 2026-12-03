// POST /api/nokos  Body: { app, country }  -> pesan nomor virtual (5sim.net, butuh FIVESIM_API_KEY)
// GET  /api/nokos?id=123            -> cek SMS/OTP yang masuk
// GET  /api/nokos?id=123&cancel=1   -> batalkan pesanan
import { json, fail, wrap, getJson, param, rateLimit, tooMany, env } from '../lib/util.mjs';

const APPS = { whatsapp: 'whatsapp', telegram: 'telegram', instagram: 'instagram', tiktok: 'tiktok', lainnya: 'other' };
const COUNTRIES = { indonesia: 'indonesia', 'amerika serikat': 'usa', inggris: 'england', malaysia: 'malaysia' };
const API = 'https://5sim.net/v1/user';
const call = (path) => getJson(API + path, { headers: { Authorization: 'Bearer ' + env('FIVESIM_API_KEY'), Accept: 'application/json' }, timeout: 20000 });

export default wrap(async req => {
  if (!env('FIVESIM_API_KEY')) return fail('FIVESIM_API_KEY belum diisi di server.', 503, { code: 'NOKOS_NOT_CONFIGURED' });
  const wait = rateLimit(req, 'nokos', 8); if (wait) return tooMany(wait);

  if (req.method === 'GET') {
    const id = param(req, 'id');
    if (!/^\d{1,12}$/.test(id)) return fail('Parameter id tidak valid.', 400);
    const d = await call(`/${param(req, 'cancel') ? 'cancel' : 'check'}/${id}`).catch(e => ({ _err: e.message }));
    if (d._err) return fail('Gagal menghubungi penyedia: ' + d._err, 502);
    const sms = (d.sms || []).map(s => ({ from: s.sender, text: s.text, code: s.code, date: s.date }));
    return json({ status: 'ok', id: d.id, phone: d.phone, orderStatus: d.status, sms, title: sms.length ? 'OTP: ' + (sms[sms.length - 1].code || sms[sms.length - 1].text) : 'Status ' + d.status + ', menunggu SMS…' });
  }
  if (req.method !== 'POST') return fail('Gunakan metode POST.', 405);
  let b; try { b = await req.json(); } catch { return fail('Body bukan JSON yang valid.', 400); }
  const product = APPS[String(b.app || '').toLowerCase()], country = COUNTRIES[String(b.country || '').toLowerCase()];
  if (!product || !country) return fail('Layanan atau negara tidak didukung.', 400);
  try {
    const d = await call(`/buy/activation/${country}/any/${product}`);
    return json({ status: 'ok', id: d.id, phone: d.phone, price: d.price, expires: d.expires, title: `${d.phone} (${b.app}). ID pesanan ${d.id}. Cek OTP: ?id=${d.id}` });
  } catch (e) {
    const m = /no free phones/i.test(e.message) ? 'Stok nomor kosong untuk pilihan ini.' : /not enough/i.test(e.message) ? 'Saldo penyedia tidak cukup.' : 'Penyedia menolak: ' + e.message;
    return fail(m, 502);
  }
});
