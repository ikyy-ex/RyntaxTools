// Foto makanan asli dari Wikipedia / Wikimedia Commons (lisensi bebas, tanpa kunci API).
import { getJson, httpsUrl } from './util.mjs';

const UA = 'RyntaxTools/2.3 (https://ryntaxtools.my.id; resep-koki)';
const ambil = (host, p) => getJson(`https://${host}/w/api.php?` + new URLSearchParams({ action: 'query', format: 'json', ...p }), { timeout: 7000, headers: { 'User-Agent': UA } });
const halaman = d => Object.values((d && d.query && d.query.pages) || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
const kata = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
// Kata bahan mentah: artikel satu kata seperti ini berisi foto hewan/tanaman, bukan masakan.
const MENTAH = new Set('ayam sapi kambing ikan udang telur pisang kentang jagung kangkung wortel cabai bawang teh nasi mie mi beras sayur kol tomat ubi es kue air santan gula'.split(' '));
const bitmap = u => /\.(jpe?g|png|webp)(\?|$)/i.test(u) && !/\.svg/i.test(u);

async function dariWikipedia(q) {
  const words = new Set(kata(q));
  const d = await ambil('id.wikipedia.org', { generator: 'search', gsrsearch: q, gsrlimit: '6', prop: 'pageimages', piprop: 'thumbnail|name', pithumbsize: '640' });
  let best = null, skor = 0;
  for (const p of halaman(d)) {
    const t = kata(String(p.title).replace(/\(.*?\)/g, ''));
    if (!p.thumbnail || !bitmap(p.thumbnail.source) || !t.length || !t.every(w => words.has(w))) continue;
    if (t.length === 1 && MENTAH.has(t[0])) continue;
    if (t.length > skor) { best = p; skor = t.length; }
  }
  return best ? { url: httpsUrl(best.thumbnail.source), sumber: 'https://id.wikipedia.org/wiki/Berkas:' + encodeURIComponent(best.pageimage || '') } : null;
}

async function dariCommons(q) {
  const words = kata(q);
  for (const n of [...new Set([words.length, 3, 2])].filter(n => n <= words.length && n > 0)) {
    const inti = words.slice(0, n);
    const d = await ambil('commons.wikimedia.org', { generator: 'search', gsrnamespace: '6', gsrsearch: inti.join(' ') + ' filetype:bitmap', gsrlimit: '8', prop: 'imageinfo', iiprop: 'url', iiurlwidth: '640' });
    for (const p of halaman(d)) {
      const i = p.imageinfo && p.imageinfo[0], nama = kata(p.title).join(' ');
      if (i && bitmap(i.thumburl || '') && inti.filter(w => nama.includes(w)).length >= Math.min(2, inti.length))
        return { url: httpsUrl(i.thumburl), sumber: httpsUrl(i.descriptionurl) };
    }
  }
  return null;
}

const cache = new Map();
// cari(['judul resep', 'nama masakan baku']) -> { url, sumber } | { url:'' }
export async function cariFoto(kandidat) {
  const list = [...new Set(kandidat.map(s => kata(s).slice(0, 8).join(' ')).filter(Boolean))];
  const k = list.join('|');
  if (cache.has(k)) return cache.get(k);
  let hasil = null, galat = false;
  for (const fn of [dariWikipedia, dariCommons]) {
    for (const q of list) { try { hasil = await fn(q); } catch { galat = true; } if (hasil) break; }
    if (hasil) break;
  }
  const out = hasil || { url: '' };
  if (hasil || !galat) { if (cache.size > 500) cache.clear(); cache.set(k, out); }
  else out.sementara = true;
  return out;
}
