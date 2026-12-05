// ASSET EDITING berbayar: link folder hanya diberikan server setelah pembayaran QRIS terverifikasi.
//   GET  /api/asset/info                 -> { price, configured }
//   POST /api/asset/charge               (Authorization: Bearer <token Supabase>)  -> QRIS Rp10.000
//   GET  /api/asset/status?order=<id>    (Bearer) -> { status, paid }
//   POST /api/asset/redeem  {order}      (Bearer) -> { folderUrl, embedUrl }  bila sudah lunas
// Kepemilikan: order_id berbentuk AST-<uid pengguna>-<acak>, jadi pesanan milik orang lain ditolak.
// Env: MIDTRANS_SERVER_KEY, MIDTRANS_ENV, ASSET_FOLDER_ID (ID folder Google Drive, JANGAN ditaruh di kode klien).
import { randomBytes } from 'node:crypto';
import { json, fail, wrap, getJson, rateLimit, tooMany, env } from '../lib/util.mjs';

export const config = { path: ['/api/asset/*'] };
const PRICE = 10000;
const SB_URL = env('SUPABASE_URL', 'https://wgmblihbgvxyobxtdvxa.supabase.co');
const SB_KEY = env('SUPABASE_ANON_KEY', 'sb_publishable_4A8Sk-kNCe2g0AfVzidVUg_8lXwNDnQ');
const base = () => env('MIDTRANS_ENV') === 'production' ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com';
const auth = () => 'Basic ' + Buffer.from(env('MIDTRANS_SERVER_KEY') + ':').toString('base64');
const call = (path, opt = {}) => getJson(base() + path, { ...opt, headers: { Authorization: auth(), 'Content-Type': 'application/json', Accept: 'application/json' }, timeout: 20000 });
const wib = s => { const t = Date.parse(String(s || '').replace(' ', 'T') + '+07:00'); return isFinite(t) ? t : Date.now() + 15 * 60000; };

async function userId(req) {
  const m = /^Bearer\s+(.+)$/i.exec(req.headers.get('authorization') || '');
  if (!m) return null;
  try {
    const u = await getJson(SB_URL + '/auth/v1/user', { headers: { Authorization: 'Bearer ' + m[1], apikey: SB_KEY }, timeout: 10000 });
    return /^[0-9a-f-]{36}$/i.test(u && u.id || '') ? u.id : null;
  } catch { return null; }
}
const ownOrder = (order, uid) => typeof order === 'string' && order.length <= 50 && order.startsWith('AST-' + uid + '-');
const isPaid = d => d && String(d.status_code) === '200' && ['settlement', 'capture'].includes(d.transaction_status)
  && !['deny', 'challenge'].includes(d.fraud_status) && Math.round(+d.gross_amount) === PRICE;

export default wrap(async req => {
  const path = new URL(req.url).pathname.replace(/\/+$/, '');
  if (path.endsWith('/info')) return json({ ok: true, price: PRICE, configured: !!(env('MIDTRANS_SERVER_KEY') && env('ASSET_FOLDER_ID')) });
  if (!env('MIDTRANS_SERVER_KEY') || !env('ASSET_FOLDER_ID'))
    return json({ ok: false, error: 'NOT_CONFIGURED', message: 'Pembayaran atau folder aset belum dikonfigurasi di server (MIDTRANS_SERVER_KEY, ASSET_FOLDER_ID).' }, 503);

  const uid = await userId(req);
  if (!uid) return json({ ok: false, error: 'LOGIN_REQUIRED', message: 'Masuk ke akun dulu.' }, 401);
  const wait = rateLimit(req, 'asset' + uid, 20); if (wait) return tooMany(wait);

  if (path.endsWith('/charge') && req.method === 'POST') {
    const orderId = 'AST-' + uid + '-' + randomBytes(3).toString('hex');
    try {
      const d = await call('/v2/charge', { method: 'POST', body: JSON.stringify({
        payment_type: 'qris',
        transaction_details: { order_id: orderId, gross_amount: PRICE },
        qris: { acquirer: 'gopay' },
        custom_expiry: { expiry_duration: 15, unit: 'minute' },
        item_details: [{ id: 'asset-editing', price: PRICE, quantity: 1, name: 'ASSET EDITING (akses selamanya)' }]
      }) });
      if (!/^20[12]$/.test(String(d.status_code))) return json({ ok: false, message: d.status_message || 'Midtrans menolak transaksi.' }, 502);
      const qr = (d.actions || []).find(a => /qr/i.test(a.name));
      return json({ ok: true, order: orderId, amount: PRICE, expiresAt: wib(d.expiry_time), qrisPayload: d.qr_string || '', qrImageUrl: qr ? qr.url : '' });
    } catch (e) { return json({ ok: false, message: 'Midtrans: ' + e.message }, 502); }
  }

  if (path.endsWith('/status') || path.endsWith('/redeem')) {
    let order = new URL(req.url).searchParams.get('order') || '';
    if (req.method === 'POST') { try { order = String((await req.json()).order || ''); } catch { return fail('Body bukan JSON yang valid.', 400); } }
    if (!ownOrder(order, uid)) return json({ ok: false, message: 'Kode pesanan tidak valid untuk akun ini.' }, 403);
    let d;
    try { d = await call('/v2/' + encodeURIComponent(order) + '/status'); }
    catch (e) { return json({ ok: false, message: 'Gagal memeriksa pembayaran: ' + e.message }, 502); }
    if (String(d.status_code) === '404') return json({ ok: true, paid: false, status: 'not_found' });
    const paid = isPaid(d);
    if (path.endsWith('/status')) return json({ ok: true, paid, status: d.transaction_status });
    if (!paid) return json({ ok: false, paid: false, status: d.transaction_status, message: 'Pembayaran belum lunas.' }, 402);
    const id = env('ASSET_FOLDER_ID');
    return json({ ok: true, paid: true, folderUrl: 'https://drive.google.com/drive/folders/' + id, embedUrl: 'https://drive.google.com/embeddedfolderview?id=' + id }, 200, { 'Cache-Control': 'no-store' });
  }
  return fail('Rute tidak ditemukan.', 404);
});
