import { downloader } from '../lib/dl.mjs';
// POST /api/youtube  Body: { url, quality?, format? }
export default downloader('youtube');
