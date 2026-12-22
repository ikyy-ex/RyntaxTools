// GET /api/health -> { ok, time, services:{ <nama>:{ configured } } }
// "configured" = environment variable yang dibutuhkan sudah terisi (tanpa membocorkan nilainya).
import { storageMode } from '../lib/storage.mjs';
const has = (...k) => k.every(x => Boolean((process.env[x] || '').trim()));
import { hasSnifoxKey } from '../lib/snifox.mjs';

export default async () =>
  new Response(JSON.stringify({
    ok: true, time: new Date().toISOString(), storage: storageMode(),
    services: {
      snifox: { configured: hasSnifoxKey() },
      tts: { configured: hasSnifoxKey() },
      resep: { configured: true, note: hasSnifoxKey() ? 'snifox' : 'themealdb' },
      rembg: { configured: has('REMOVEBG_API_KEY') },
      'ai-image': { configured: has('FAL_KEY') },
      transcribe: { configured: has('GROQ_API_KEY') },
      proxy: { configured: true },
      tiktok: { configured: true },
      youtube: { configured: has('COBALT_API_URL') },
      instagram: { configured: has('COBALT_API_URL') },
      facebook: { configured: has('COBALT_API_URL') },
      twitter: { configured: has('COBALT_API_URL') },
      audio: { configured: true },
      nokos: { configured: has('FIVESIM_API_KEY') },
      upload: { configured: true },
      deploy: { configured: has('DEPLOY_PASSWORD', 'NETLIFY_TOKEN') },
      qris: { configured: has('MIDTRANS_SERVER_KEY') },
      wacheck: { configured: has('WA_CHECK_API_URL') },
      songlink: { configured: true, note: has('SPOTIFY_CLIENT_ID', 'SPOTIFY_CLIENT_SECRET') ? 'spotify-api' : 'songlink+youtube' },
      tube: { configured: true, note: has('YOUTUBE_API_KEY') ? 'youtube-api' : 'scrape' },
      bilibili: { configured: true }, pinterest: { configured: true }, manga: { configured: true },
      bola: { configured: true }, berita: { configured: true }, npsn: { configured: true },
      music: { configured: has('S3_ENDPOINT', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'), note: 's3' }, katalog: { configured: true }
    }
  }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' } });
