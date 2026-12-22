# Deploy RyntaxTools ke Vercel

## Struktur
```
public/            situs statis (index.html, css/, js/)
api/[...path].mjs  satu fungsi Vercel untuk semua endpoint /api/*
server/            router, handler tiap endpoint, dan lib bersama
data/katalog/      katalog JSON (dibaca oleh fungsi, tidak diekspos publik)
vercel.json        header keamanan, rewrite, durasi fungsi
server.mjs         server lokal (npm start), opsional
```

## Cara deploy
**Lewat GitHub (disarankan)**
1. Upload isi folder ini ke repo GitHub.
2. vercel.com > Add New > Project > pilih repo. Framework Preset: **Other**. Biarkan Build Command dan Output Directory kosong (sudah diatur di `vercel.json`).
3. Isi Environment Variables (lihat `.env.example`), lalu Deploy.

**Lewat CLI**
```bash
npm i -g vercel
vercel          # preview
vercel --prod   # produksi
```

## Environment Variables
Sama seperti `.env.example`. Yang kosong hanya membuat fitur terkait menampilkan "belum dikonfigurasi". Minimal isi `SNIFOX_API_URL` + `SNIFOX_API_KEY` (atau `GEMINI_API_KEY` sebagai cadangan lama) agar RyntaxAI aktif.

## Perbedaan dari Netlify
- Endpoint kini di `/api/<nama>`. Alamat lama `/.netlify/functions/<nama>` tetap bekerja lewat rewrite.
- Upload file: tambahkan **Vercel Blob** (Project > Storage > Create > Blob) agar file permanen. Tanpa itu, file hanya sementara di `/tmp`.
- Batas ukuran body fungsi Vercel 4,5 MB, jadi upload, remove.bg, dan ZIP Deploy dibatasi 4 MB.
- Durasi fungsi diatur 60 detik di `vercel.json`.
- Fitur Ryntax Deploy tetap membuat situs di Netlify lewat API Netlify (butuh `NETLIFY_TOKEN`).
- Supabase: ubah *Site URL* dan *Redirect URLs* ke domain Vercel Anda (lihat `SETUP-SUPABASE.md`).
