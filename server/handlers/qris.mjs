// QRIS dinamis lewat Midtrans Core API (https://docs.midtrans.com). Butuh MIDTRANS_SERVER_KEY.
//   POST /api/qris/charge               Body: { amount, payerName, note, clientRef, ... }
//   GET  /api/qris/transaction/<id>     -> { status, amount }
//   GET  /api/qris/static               -> { payload }  (env STATIC_QRIS_PAYLOAD)
//   POST /api/qris/webhook              notifikasi Midtrans (signature diverifikasi)
// MIDTRANS_ENV=production untuk mode live (default: sandbox).
import { createHash, randomBytes } from 'node:crypto';
import { json, fail, wrap, getJson, rateLimit, tooMany, env } from '../lib/util.mjs';

export const config = { path: ['/api/qris/*'] };
const MIN = 1000, MAX = 50000000;
const base = () => env('MIDTRANS_ENV') === 'production' ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com';
const auth = () => 'Basic ' + Buffer.from(env('MIDTRANS_SERVER_KEY') + ':').toString('base64');
const notConfigured = () => json({ ok: false, error: 'PAYMENT_GATEWAY_NOT_CONFIGURED', message: 'MIDTRANS_SERVER_KEY belum diisi di server.' }, 503);
const call = (path, opt = {}) => getJson(base() + path, { ...opt, headers: { Authorization: auth(), 'Content-Type': 'application/json', Accept: 'application/json' }, timeout: 20000 });
const wib = s => { const t = Date.parse(String(s || '').replace(' ', 'T') + '+07:00'); return isFinite(t) ? t : Date.now() + 15 * 60000; };

export default wrap(async req => {
  const path = new URL(req.url).pathname.replace(/\/+$/, '');
  if (path.endsWith('/static')) return json({ ok: true, payload: env('STATIC_QRIS_PAYLOAD') });

  if (path.endsWith('/webhook')) {
    if (!env('MIDTRANS_SERVER_KEY')) return notConfigured();
    let n; try { n = await req.json(); } catch { return fail('Body tidak valid.', 400); }
    const sig = createHash('sha512').update(String(n.order_id) + n.status_code + n.gross_amount + env('MIDTRANS_SERVER_KEY')).digest('hex');
    return sig === n.signature_key ? json({ ok: true }) : fail('Signature tidak valid.', 403);
  }

  if (!env('MIDTRANS_SERVER_KEY')) return notConfigured();

  const m = /\/transaction\/([^/]+)$/.exec(path);
  if (m && req.method === 'GET') {
    const id = decodeURIComponent(m[1]);
    if (!/^RTX-[A-Za-z0-9-]{4,50}$/.test(id)) return fail('ID transaksi tidak valid.', 400);
    try {
      const d = await call('/v2/' + encodeURIComponent(id) + '/status');
      if (d.status_code === '404') return fail('Transaksi tidak ditemukan.', 404);
      return json({ ok: true, id, status: d.transaction_status, amount: Math.round(+d.gross_amount || 0), paidAt: d.settlement_time || null });
    } catch (e) { return fail('Gagal membaca status: ' + e.message, 502); }
  }

  if (path.endsWith('/charge') && req.method === 'POST') {
    const wait = rateLimit(req, 'qris', 10); if (wait) return tooMany(wait);
    let b; try { b = await req.json(); } catch { return fail('Body bukan JSON yang valid.', 400); }
    const amount = Math.round(Number(b.amount));
    if (!isFinite(amount) || amount < MIN || amount > MAX) return json({ ok: false, message: `Nominal harus antara Rp${MIN.toLocaleString('id-ID')} dan Rp${MAX.toLocaleString('id-ID')}.` }, 400);
    const orderId = 'RTX-' + Date.now().toString(36) + '-' + randomBytes(4).toString('hex');
    try {
      const d = await call('/v2/charge', { method: 'POST', body: JSON.stringify({
        payment_type: 'qris',
        transaction_details: { order_id: orderId, gross_amount: amount },
        qris: { acquirer: 'gopay' },
        custom_expiry: { expiry_duration: 15, unit: 'minute' },
        customer_details: { first_name: String(b.payerName || 'Pelanggan').slice(0, 40) },
        item_details: [{ id: 'qris', price: amount, quantity: 1, name: String(b.note || b.storeName || 'Pembayaran').slice(0, 50) }]
      }) });
      if (!/^20[12]$/.test(String(d.status_code))) return json({ ok: false, message: d.status_message || 'Midtrans menolak transaksi.' }, 502);
      const qr = (d.actions || []).find(a => /qr/i.test(a.name));
      return json({ ok: true, transactionId: orderId, provider: 'midtrans', amount, expiresAt: wib(d.expiry_time), qrisPayload: d.qr_string || '', qrImageUrl: qr ? qr.url : '' });
    } catch (e) { return json({ ok: false, message: 'Midtrans: ' + e.message }, 502); }
  }
  return fail('Rute QRIS tidak ditemukan.', 404);
});
