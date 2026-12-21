// Router tunggal untuk semua endpoint backend. Dipakai oleh api/[...path].mjs (Vercel) dan server.mjs (lokal).
import * as m_ai_image from './handlers/ai-image.mjs';
import * as m_transcribe from './handlers/transcribe.mjs';
import * as m_asset from './handlers/asset.mjs';
import * as m_audio from './handlers/audio.mjs';
import * as m_berita from './handlers/berita.mjs';
import * as m_bilibili from './handlers/bilibili.mjs';
import * as m_bola from './handlers/bola.mjs';
import * as m_deploy from './handlers/deploy.mjs';
import * as m_design from './handlers/design.mjs';
import * as m_facebook from './handlers/facebook.mjs';
import * as m_health from './handlers/health.mjs';
import * as m_instagram from './handlers/instagram.mjs';
import * as m_katalog from './handlers/katalog.mjs';
import * as m_koki from './handlers/koki.mjs';
import * as m_manga from './handlers/manga.mjs';
import * as m_nokos from './handlers/nokos.mjs';
import * as m_npsn from './handlers/npsn.mjs';
import * as m_pinterest from './handlers/pinterest.mjs';
import * as m_proxy from './handlers/proxy.mjs';
import * as m_qris from './handlers/qris.mjs';
import * as m_rembg from './handlers/rembg.mjs';
import * as m_resep from './handlers/resep.mjs';
import * as m_ryntax_music from './handlers/ryntax-music.mjs';
import * as m_snifox from './handlers/snifox.mjs';
import * as m_songlink from './handlers/songlink.mjs';
import * as m_tiktok from './handlers/tiktok.mjs';
import * as m_tts from './handlers/tts.mjs';
import * as m_tube from './handlers/tube.mjs';
import * as m_twitter from './handlers/twitter.mjs';
import * as m_upload from './handlers/upload.mjs';
import * as m_wacheck from './handlers/wacheck.mjs';
import * as m_wasticker from './handlers/wasticker.mjs';
import * as m_youtube from './handlers/youtube.mjs';
const MODS = {
  'ai-image': m_ai_image,
  'transcribe': m_transcribe,
  'asset': m_asset,
  'audio': m_audio,
  'berita': m_berita,
  'bilibili': m_bilibili,
  'bola': m_bola,
  'deploy': m_deploy,
  'design': m_design,
  'facebook': m_facebook,
  'health': m_health,
  'instagram': m_instagram,
  'katalog': m_katalog,
  'koki': m_koki,
  'manga': m_manga,
  'nokos': m_nokos,
  'npsn': m_npsn,
  'pinterest': m_pinterest,
  'proxy': m_proxy,
  'qris': m_qris,
  'rembg': m_rembg,
  'resep': m_resep,
  'ryntax-music': m_ryntax_music,
  'snifox': m_snifox,
  'songlink': m_songlink,
  'tiktok': m_tiktok,
  'tts': m_tts,
  'tube': m_tube,
  'twitter': m_twitter,
  'upload': m_upload,
  'wacheck': m_wacheck,
  'wasticker': m_wasticker,
  'youtube': m_youtube,
};

const byName = new Map(), byPath = [];
for (const [name, mod] of Object.entries(MODS)) {
  byName.set(name, mod.default);
  for (const p of [].concat((mod.config && mod.config.path) || [])) {
    const prefix = p.endsWith('/*') ? p.slice(0, -2) : null;
    byPath.push({ test: pn => prefix ? (pn === prefix || pn.startsWith(prefix + '/')) : pn === p, handler: mod.default, len: p.length });
  }
}
byPath.sort((a, b) => b.len - a.len); // rute paling spesifik lebih dulu

export function resolveHandler(pathname) {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const hit = byPath.find(r => r.test(clean));
  if (hit) return hit.handler;
  const m = /^\/(?:api|\.netlify\/functions)\/([^/]+)$/.exec(clean); // /api/<nama> atau alias lama
  return m && byName.has(m[1]) ? byName.get(m[1]) : null;
}
export const handlerNames = () => [...byName.keys()];
