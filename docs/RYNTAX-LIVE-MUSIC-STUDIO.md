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

## Konfigurasi Google Drive di Vercel
Studio memakai endpoint RYNTAX Music yang sudah ada. Pencarian dan streaming Drive memerlukan:
- `DRIVE_MUSIC_FOLDER_ID`: ID folder Google Drive yang berisi koleksi lagu.
- Salah satu autentikasi server:
  - `GOOGLE_SERVICE_ACCOUNT_JSON` berisi JSON service account lengkap; atau
  - `GOOGLE_SA_EMAIL` dan `GOOGLE_SA_PRIVATE_KEY`; atau
  - `GOOGLE_API_KEY` jika folder dibagikan sebagai Viewer untuk siapa saja yang memiliki link.

Untuk service account, bagikan folder koleksi Drive ke alamat email service account sebagai Viewer. Jangan menaruh kredensial di file frontend, APK, atau GitHub.

**Penting:** OAuth Client + callback `/api/google/*` yang ada di proyek adalah koneksi admin OAuth yang terpisah. `server/lib/drive.mjs` saat ini menggunakan service account/API key untuk membaca dan streaming folder lagu. Jadi status OAuth tersimpan saja belum otomatis mengaktifkan pencarian folder ini.

## Deploy
Timpa file di atas, lalu redeploy.
