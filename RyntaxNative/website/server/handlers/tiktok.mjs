import { downloader } from '../lib/dl.mjs';
// POST /api/tiktok  Body: { url, quality?, format? }
export default downloader('tiktok');
