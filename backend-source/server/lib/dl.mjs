// Mesin downloader: TikTok (tikwm), YouTube/Instagram/Facebook/X (Cobalt), cadangan template API sendiri.
// Balasan seragam: { status:'ok', title, author, duration, cover, provider, medias:[{url,quality,type,ext}] }
import { fail, json, getJson, wrap, rateLimit, tooMany, env } from './util.mjs';

const HOSTS = {
  tiktok: /(^|\.)tiktok\.com$/i,
  instagram: /(^|\.)instagram\.com$/i,
  youtube: /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/i,
  facebook: /(^|\.)(facebook\.com|fb\.watch|fb\.com)$/i,
  twitter: /(^|\.)(twitter\.com|x\.com)$/i,
  audio: null
};
const NAMES = { tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube', facebook: 'Facebook', twitter: 'X/Twitter', audio: 'audio' };

async function viaTikwm(url) {
  const d = await getJson('https://www.tikwm.com/api/?hd=1&url=' + encodeURIComponent(url), { timeout: 20000 });
  if (d.code !== 0 || !d.data) throw new Error(d.msg || 'TikTok tidak mengembalikan data');
  const x = d.data, abs = u => (u ? (/^https?:/.test(u) ? u : 'https://www.tikwm.com' + u) : '');
  const medias = [];
  if (x.hdplay) medias.push({ url: abs(x.hdplay), quality: 'HD', type: 'video', ext: 'mp4' });
  if (x.play) medias.push({ url: abs(x.play), quality: 'SD', type: 'video', ext: 'mp4' });
  if (x.wmplay) medias.push({ url: abs(x.wmplay), quality: 'SD watermark', type: 'video', ext: 'mp4' });
  if (x.music) medias.push({ url: abs(x.music), quality: 'Audio', type: 'audio', ext: 'mp3' });
  (x.images || []).forEach((u, i) => medias.push({ url: u, quality: 'Slide ' + (i + 1), type: 'image' }));
  if (!medias.length) throw new Error('Tidak ada tautan unduhan');
  return { title: x.title || '', author: x.author && (x.author.nickname || x.author.unique_id) || '', duration: x.duration ? x.duration + ' dtk' : '', cover: abs(x.cover), provider: 'tikwm', medias };
}

async function cobaltOnce(url, { quality, audio }) {
  const base = env('COBALT_API_URL').replace(/\/+$/, '');
  const headers = { 'Content-Type': 'application/json' };
  if (env('COBALT_API_KEY')) headers.Authorization = 'Api-Key ' + env('COBALT_API_KEY');
  const body = { url, videoQuality: quality, downloadMode: audio ? 'audio' : 'auto', audioFormat: 'mp3', filenameStyle: 'basic' };
  const d = await getJson(base + '/', { method: 'POST', headers, body: JSON.stringify(body), timeout: 30000 }).catch(e => {
    if (e.data && e.data.status === 'error') throw new Error('Cobalt: ' + ((e.data.error && e.data.error.code) || 'galat'));
    throw e;
  });
  if (d.status === 'error') throw new Error('Cobalt: ' + ((d.error && d.error.code) || 'galat'));
  const out = [];
  if (d.status === 'tunnel' || d.status === 'redirect') {
    out.push({ url: d.url, quality: audio ? 'MP3' : (quality === 'max' ? 'Terbaik' : quality + 'p'), type: audio ? 'audio' : 'video', ext: audio ? 'mp3' : (String(d.filename || '').split('.').pop() || 'mp4').slice(0, 4), filename: d.filename });
  } else if (d.status === 'picker') {
    (d.picker || []).forEach((p, i) => out.push({ url: p.url, quality: (p.type === 'photo' ? 'Gambar ' : 'Video ') + (i + 1), type: p.type === 'photo' ? 'image' : 'video' }));
    if (d.audio) out.push({ url: d.audio, quality: 'Audio', type: 'audio', ext: 'mp3' });
  }
  return { out, filename: d.filename || '' };
}

async function viaCobalt(url, { quality, format, kind }) {
  if (!env('COBALT_API_URL')) throw new Error('COBALT_API_URL belum diisi di server');
  const audio = format === 'mp3' || kind === 'audio';
  let plan;
  if (audio) plan = ['max'];
  else if (/^\d{3,4}$/.test(quality)) plan = [quality];
  else if (quality === 'lowest') plan = ['144'];
  else plan = ['max', '720', '360']; // "best": tawarkan beberapa resolusi
  const res = await Promise.allSettled(plan.map(q => cobaltOnce(url, { quality: q, audio })));
  const medias = [], seen = new Set();
  let title = '', err = null;
  res.forEach(r => {
    if (r.status === 'rejected') { err = err || r.reason; return; }
    title = title || r.value.filename.replace(/\.[a-z0-9]{2,4}$/i, '');
    r.value.out.forEach(m => { if (!seen.has(m.url)) { seen.add(m.url); medias.push(m); } });
  });
  if (!medias.length) throw err || new Error('Cobalt tidak mengembalikan tautan');
  return { title, author: '', duration: '', cover: '', provider: 'cobalt', medias };
}

// Cadangan: API downloader lain milik Anda. DOWNLOADER_API_TEMPLATE contoh: https://api.contoh.com/aio?url={url}
async function viaTemplate(url) {
  const tpl = env('DOWNLOADER_API_TEMPLATE');
  if (!tpl.includes('{url}')) throw new Error('DOWNLOADER_API_TEMPLATE belum diisi');
  const d = await getJson(tpl.replace('{url}', encodeURIComponent(url)), { timeout: 25000 });
  return { ...d, provider: 'template' }; // frontend membaca struktur JSON apa pun yang memuat tautan
}

export function downloader(kind) {
  return wrap(async req => {
    if (req.method !== 'POST') return fail('Gunakan metode POST.', 405);
    const wait = rateLimit(req, 'dl', 20); if (wait) return tooMany(wait);
    let b; try { b = await req.json(); } catch { return fail('Body bukan JSON yang valid.', 400); }
    let u; try { u = new URL(String(b && b.url || '')); } catch { return fail('URL tidak valid.', 400); }
    if (!/^https?:$/.test(u.protocol)) return fail('URL harus diawali https://', 400);
    const re = HOSTS[kind];
    if (re && !re.test(u.hostname)) return fail('URL harus berasal dari ' + NAMES[kind] + '.', 400);

    const opt = { quality: String(b.quality || 'best'), format: String(b.format || ''), kind };
    const url = u.href, steps = [];
    const isTT = HOSTS.tiktok.test(u.hostname);
    if (isTT) steps.push(() => viaTikwm(url).then(r => kind === 'audio' ? { ...r, medias: r.medias.filter(m => m.type === 'audio') } : r));
    if (!isTT || kind !== 'tiktok') steps.push(() => viaCobalt(url, opt));
    if (env('DOWNLOADER_API_TEMPLATE')) steps.push(() => viaTemplate(url));

    let lastErr = null;
    for (const s of steps) {
      try {
        const r = await s();
        if (r && (r.medias ? r.medias.length : true)) return json({ status: 'ok', ...r });
      } catch (e) { lastErr = e; }
    }
    const hint = env('COBALT_API_URL') || isTT ? '' : '. Isi COBALT_API_URL (instance Cobalt Anda) agar layanan ini aktif.';
    return fail((lastErr && lastErr.message ? lastErr.message : 'Gagal memproses URL.') + hint, 502, { code: 'DOWNLOAD_FAILED' });
  });
}
