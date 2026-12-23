# FOTO LIVE MUSIC (v3)

Poster "foto live": foto pengguna + kartu musik kaca 3D melayang + kilau bintang.

## Fitur
- Templat: Melayang (4 kartu), Trio, Duo, Solo. Gaya kaca: ikut warna foto, bening, gelap.
- Edit foto: filter, zoom, posisi, kecerahan, kontras, saturasi, kehangatan, buram, vinyet.
- Kartu: judul, artis, sampul sendiri, ukuran, putar, miring 3D. Geser / cubit di pratinjau.
- Karakter di depan kartu: deteksi otomatis (/api/rembg, butuh REMOVEBG_API_KEY) atau Lingkari / Kuas manual.
- Efek: gerak melayang, kilap kaca, kilau bintang, nama merek, teks bebas.
- Ekspor: Video Live (MP4/WebM, bisa bersuara), Motion Photo (Android, butuh perekaman MP4), PNG.
- Proyek tersimpan otomatis di perangkat (IndexedDB).

Suara dari lagu hasil pencarian hanya dipakai bila sumbernya mengizinkan unduhan
(lewat `/api/ryntax-music?download=...&proxy=1`).

## File
- `public/js/ryntax-live-music-studio.js` — seluruh studio.
- `public/index.html` — memuat file di atas (naikkan `?v=` setiap perubahan).

## Konfigurasi penyimpanan S3 di Vercel
Studio memakai endpoint RYNTAX Music yang sudah ada. Pencarian dan streaming lagu memerlukan variabel `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` (opsional `S3_REGION`, `S3_MUSIC_PREFIX`). Panduan lengkap: `SETUP-S3-MUSIC.md`. Jangan menaruh kredensial di file frontend, APK, atau GitHub.

## Deploy
Timpa file di atas, lalu redeploy.
