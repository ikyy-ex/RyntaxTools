import { downloader } from '../lib/dl.mjs';
// POST /api/audio  Body: { url, quality?, format? }
export default downloader('audio');
