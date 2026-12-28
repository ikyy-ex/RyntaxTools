// Penyimpanan berkas upload.
//  - S3_UPLOAD_* terisi -> S3 / Cloudflare R2 (permanen, diutamakan)
//  - Vercel + BLOB_READ_WRITE_TOKEN terisi -> Vercel Blob (permanen)
//  - Lainnya -> folder disk (lokal: ./data/uploads, di Vercel: /tmp yang SEMENTARA)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { uploadS3Ready, uploadPut, uploadGet } from './s3-upload.mjs';

const useBlob = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const dir = () => resolve(process.env.UPLOAD_DIR || (process.env.VERCEL ? join(tmpdir(), 'ryntax-uploads') : join(process.cwd(), 'data', 'uploads')));
const SAFE = /^[a-f0-9]{24}(\.[a-z0-9]{1,8})?$/;
export const isSafeId = id => SAFE.test(id || '');
const PREFIX = 'ryntax-uploads/';

async function blobLib() { return import('@vercel/blob'); }

export async function putFile(id, buf, meta) {
  if (uploadS3Ready()) {
    await uploadPut(PREFIX + id, buf);
    await uploadPut(PREFIX + id + '.meta.json', Buffer.from(JSON.stringify(meta)));
    return;
  }
  if (useBlob()) {
    const { put } = await blobLib();
    await put(PREFIX + id, buf, { access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/octet-stream' });
    await put(PREFIX + id + '.meta.json', JSON.stringify(meta), { access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' });
    return;
  }
  await mkdir(dir(), { recursive: true });
  await writeFile(join(dir(), id), buf);
  await writeFile(join(dir(), id + '.meta.json'), JSON.stringify(meta));
}

async function blobRead(pathname) {
  const { list } = await blobLib();
  const r = await list({ prefix: pathname, limit: 5 });
  const hit = (r.blobs || []).find(b => b.pathname === pathname);
  if (!hit) return null;
  const res = await fetch(hit.url);
  return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
}

export async function getFile(id) {
  if (!isSafeId(id)) return null;
  try {
    if (uploadS3Ready()) {
      const data = await uploadGet(PREFIX + id);
      if (!data) return null;
      let meta = {}; try { const m = await uploadGet(PREFIX + id + '.meta.json'); if (m) meta = JSON.parse(m.toString('utf8')); } catch { /* tanpa meta */ }
      return { data, meta };
    }
    if (useBlob()) {
      const data = await blobRead(PREFIX + id);
      if (!data) return null;
      let meta = {}; try { const m = await blobRead(PREFIX + id + '.meta.json'); if (m) meta = JSON.parse(m.toString('utf8')); } catch { /* tanpa meta */ }
      return { data, meta };
    }
    const data = await readFile(join(dir(), id));
    let meta = {}; try { meta = JSON.parse(await readFile(join(dir(), id + '.meta.json'), 'utf8')); } catch { /* tanpa meta */ }
    return { data, meta };
  } catch { return null; }
}

export const storageMode = () => (uploadS3Ready() ? 's3' : useBlob() ? 'vercel-blob' : process.env.VERCEL ? 'tmp-sementara' : 'disk');
