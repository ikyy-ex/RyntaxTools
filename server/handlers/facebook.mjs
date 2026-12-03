import { downloader } from '../lib/dl.mjs';
// POST /api/facebook  Body: { url, quality?, format? }
export default downloader('facebook');
