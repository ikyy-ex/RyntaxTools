// Katalog JSON yang bisa Anda edit sendiri di folder data/katalog/:
//   GET /api/katalog/clips    -> data/katalog/clips.json    [{ t, u, c, l }]
//   GET /api/katalog/donghua  -> data/katalog/donghua.json  [{ id, title, ... }]  (katalog Rixalys Donghua)
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { json, fail, wrap } from '../lib/util.mjs';

export const config = { path: ['/api/katalog/clips', '/api/katalog/donghua'] };

export default wrap(async req => {
  const name = new URL(req.url).pathname.split('/').pop();
  if (!/^(clips|donghua)$/.test(name)) return fail('Katalog tidak ditemukan.', 404);
  const roots = [process.env.LAMBDA_TASK_ROOT, process.cwd()].filter(Boolean);
  for (const r of roots) {
    try { return json(JSON.parse(await readFile(join(r, 'data', 'katalog', name + '.json'), 'utf8')), 200, { 'Cache-Control': 'public, max-age=300' }); } catch { /* coba lokasi berikutnya */ }
  }
  return json([], 200); // kosong -> frontend memakai data bawaan
});
