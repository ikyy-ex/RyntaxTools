import { downloader } from '../lib/dl.mjs';
// POST /api/twitter  Body: { url, quality?, format? }
export default downloader('twitter');
