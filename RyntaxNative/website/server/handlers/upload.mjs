// POST /api/upload  (multipart, field "file", maks 4 MB)  -> { url }
// GET  /api/upload?id=<id>                                -> berkas
import { randomBytes } from 'node:crypto';
import { json, fail, wrap, param, rateLimit, tooMany, CORS } from '../lib/util.mjs';
import { putFile, getFile, isSafeId } from '../lib/storage.mjs';

const MAX = 4 * 1024 * 1024;
const INLINE = /^(image\/(png|jpe?g|gif|webp|avif)|video\/(mp4|webm)|audio\/(mpeg|ogg|wav|mp4)|application\/pdf)$/;
const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/avif': 'avif', 'video/mp4': 'mp4', 'video/webm': 'webm', 'audio/mpeg': 'mp3', 'audio/ogg': 'ogg', 'audio/wav': 'wav', 'application/pdf': 'pdf' };

export default wrap(async req => {
  if (req.method === 'GET') {
    const id = param(req, 'id');
    if (!isSafeId(id)) return fail('ID berkas tidak valid.', 400);
    const f = await getFile(id);
    if (!f) return fail('Berkas tidak ditemukan.', 404);
    const type = f.meta.type || 'application/octet-stream', inline = INLINE.test(type);
    const name = String(f.meta.name || id).replace(/[^\w.\- ]+/g, '_').slice(0, 100);
    return new Response(f.data, { headers: { 'Content-Type': inline ? type : 'application/octet-stream', 'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${name}"`, 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Cache-Control': 'public, max-age=86400', ...CORS } });
  }
  if (req.method !== 'POST') return fail('Gunakan metode POST.', 405);
  const wait = rateLimit(req, 'upload', 15); if (wait) return tooMany(wait);
  const len = +req.headers.get('content-length') || 0;
  if (len > MAX + 64 * 1024) return fail('Ukuran file maksimal 4 MB.', 413);
  let fd; try { fd = await req.formData(); } catch { return fail('Kirim sebagai multipart/form-data dengan field "file".', 400); }
  const f = fd.get('file');
  if (!f || typeof f === 'string' || !f.size) return fail('Field "file" kosong.', 400);
  if (f.size > MAX) return fail('Ukuran file maksimal 4 MB.', 413);

  const type = (f.type || 'application/octet-stream').toLowerCase();
  const ext = EXT[type] || (/\.([a-z0-9]{1,8})$/i.exec(f.name || '') || [])[1] || '';
  const id = randomBytes(12).toString('hex') + (ext ? '.' + ext.toLowerCase() : '');
  await putFile(id, Buffer.from(await f.arrayBuffer()), { name: f.name || id, type, size: f.size, at: Date.now() });
  const origin = new URL(req.url).origin;
  return json({ status: 'ok', url: `${origin}/api/upload?id=${id}`, size: f.size, type });
});
