import { downloader } from '../lib/dl.mjs';
// POST /api/instagram  Body: { url, quality?, format? }
export default downloader('instagram');
