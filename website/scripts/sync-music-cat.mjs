// Membuat salinan browser dari server/lib/music-cat.mjs -> public/js/rx-music-cat.js  (window.RxCat)
// Jalankan setiap kali music-cat.mjs diubah:  node scripts/sync-music-cat.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(root, 'server/lib/music-cat.mjs'), 'utf8');
const body = src.replace(/^export\s+/gm, '');
const out = `/* DIBUAT OTOMATIS dari server/lib/music-cat.mjs (node scripts/sync-music-cat.mjs). Jangan diubah langsung. */\n(function () {\n${body}\nwindow.RxCat = { CAT_NAMES, CAT_KEYS, catExplicit, catFromLang, catHint, catOf, catFromGenreParam };\n})();\n`;
writeFileSync(join(root, 'public/js/rx-music-cat.js'), out);
console.log('rx-music-cat.js dibuat (' + out.length + ' byte)');
