// Bentuk resep bersama untuk /api/resep dan /api/koki.
const teks = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
const daftar = (v, n, len) => (Array.isArray(v) ? v : []).map(x => teks(typeof x === 'object' && x ? Object.values(x).join(' ') : x, len)).filter(Boolean).slice(0, n);
const angka = (v, min, max) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= min && n <= max ? n : 0; };
export const KATEGORI = ['Sarapan', 'Lauk', 'Sayur', 'Nasi & Mie', 'Sup', 'Camilan', 'Minuman'];

export const FORMAT_RESEP = '{"title": string, "desc": string satu kalimat, "kat": salah satu dari ' + KATEGORI.join('/') + ', "porsi": angka, "menit": angka total waktu, "biaya": angka perkiraan total rupiah untuk seluruh porsi, ' +
  '"ing": array string (jumlah berupa angka di DEPAN, mis. "2 siung bawang putih"), "steps": array string langkah terperinci (sebutkan api, durasi dalam menit, dan tanda matang)}';

export function rapikanResep(x) {
  if (!x || typeof x !== 'object') return null;
  const r = {
    title: teks(x.title, 120), desc: teks(x.desc, 240), thumb: '', kat: KATEGORI.includes(x.kat) ? x.kat : '',
    porsi: angka(x.porsi, 1, 100), menit: angka(x.menit, 1, 1440), biaya: angka(x.biaya, 500, 100000000),
    ing: daftar(x.ing, 40, 200), steps: daftar(x.steps, 30, 700)
  };
  return r.title && r.ing.length && r.steps.length ? r : null;
}
export const daftarResep = (r, max = 8) => (Array.isArray(r) ? r : (r && (r.resep || r.recipes || r.results)) || []).map(rapikanResep).filter(Boolean).slice(0, max);
