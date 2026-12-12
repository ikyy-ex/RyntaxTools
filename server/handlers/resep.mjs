// GET /api/resep?q=nasi -> [{ title, desc, thumb, ing:[], steps:[] }]
// Utama: RyntaxAI (resep berbahasa Indonesia). Cadangan tanpa kunci: TheMealDB.
import { json, fail, wrap, getJson, param, rateLimit, tooMany, httpsUrl } from '../lib/util.mjs';
import { askJson, hasSnifoxKey } from '../lib/snifox.mjs';

export const config = { path: '/api/resep' };

async function viaSnifox(q) {
  const r = await askJson(
    `Berikan 5 resep masakan untuk kata kunci "${q}" (utamakan masakan Indonesia, bahan mudah didapat). ` +
    'Balas HANYA JSON array. Tiap objek: {"title": string, "desc": string satu kalimat, "ing": array string bahan beserta takaran, "steps": array string langkah singkat}. Bahasa Indonesia.');
  const list = Array.isArray(r) ? r : (r.resep || r.recipes || r.results || []);
  return list.filter(x => x && x.title).slice(0, 8).map(x => ({
    title: String(x.title).slice(0, 120), desc: String(x.desc || '').slice(0, 240), thumb: '',
    ing: (x.ing || []).map(String).slice(0, 40), steps: (x.steps || []).map(String).slice(0, 30)
  }));
}

// Kata kunci Indonesia -> Inggris agar pencarian TheMealDB (cadangan tanpa RyntaxAI) tetap menemukan hasil.
const ID_EN = { ayam: 'chicken', sapi: 'beef', daging: 'beef', kambing: 'lamb', babi: 'pork', ikan: 'fish', udang: 'prawn', telur: 'egg', nasi: 'rice', mie: 'noodle', mi: 'noodle', sayur: 'vegetable', kentang: 'potato', tahu: 'tofu', jagung: 'corn', coklat: 'chocolate', cokelat: 'chocolate', kue: 'cake', roti: 'bread', sup: 'soup', sop: 'soup', pisang: 'banana', apel: 'apple', jeruk: 'orange', kari: 'curry', goreng: 'fried', bakar: 'grilled', rebus: 'boiled', pedas: 'spicy', manis: 'sweet' };
const toEn = q => q.toLowerCase().split(/\s+/).map(w => ID_EN[w] || w).join(' ');
async function mealSearch(q) { return (await getJson('https://www.themealdb.com/api/json/v1/1/search.php?s=' + encodeURIComponent(q))).meals || []; }

async function viaMealDb(q) {
  let meals = await mealSearch(q);
  if (!meals.length) { const en = toEn(q); if (en !== q.toLowerCase()) meals = await mealSearch(en); }
  if (!meals.length) { // coba kata terakhir/terpanjang (mis. "nasi goreng" -> rice, fried)
    for (const w of toEn(q).split(' ').sort((a, b) => b.length - a.length)) { meals = await mealSearch(w); if (meals.length) break; }
  }
  return meals.slice(0, 8).map(m => {
    const ing = [];
    for (let i = 1; i <= 20; i++) { const n = (m['strIngredient' + i] || '').trim(); if (n) ing.push(((m['strMeasure' + i] || '').trim() + ' ' + n).trim()); }
    const steps = String(m.strInstructions || '').split(/\r?\n+/).map(s => s.trim()).filter(s => s.length > 3);
    return { title: m.strMeal, desc: [m.strCategory, m.strArea].filter(Boolean).join(' · '), thumb: httpsUrl(m.strMealThumb), ing, steps };
  });
}

export default wrap(async req => {
  const q = param(req, 'q').trim().slice(0, 80);
  if (!q) return fail('Parameter q wajib.', 400);
  const wait = rateLimit(req, 'resep', 20); if (wait) return tooMany(wait);
  let items = [];
  if (hasSnifoxKey()) { try { items = await viaSnifox(q); } catch (e) { console.warn('[resep] snifox:', e.message); } }
  if (!items.length) { try { items = await viaMealDb(q); } catch (e) { return fail('Sumber resep tidak dapat dihubungi.', 502); } }
  return json(items, 200, { 'Cache-Control': 'public, max-age=3600' });
});
