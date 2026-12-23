# Beranda Ryntax Music bergaya Spotify (20 Des 2026)

Beranda Ryntax Music kini berlayout seperti Spotify dan semua bagiannya dibangun dari **lagu asli di koleksi** + riwayat/disukai/playlist-mu, dikelompokkan per artis
(contoh: lagu Hindia -> kartu "Hindia" di Radio, Artis favoritmu, dan Album; isinya hanya lagu Hindia).

Urutan bagian: avatar + chip kategori (Semua / Indonesia / Inggris / Phonk) · akses cepat 2 kolom · Sering kamu putar baru-baru ini ·
Mulai mendengarkan (geser, 3 lagu per halaman) · Baru diputar · Baru saja didengar · Radio populer · Artis favoritmu · Album dari lagu yang kamu suka.

Fungsi: chip menyaring seluruh Beranda per kategori; ketuk artis/album membuka halaman koleksi (Putar, Acak, daftar lagu); ketuk kartu Radio langsung memutar
lagu artis itu saja (diacak); menu ⋮ memakai menu lagu yang sudah ada. Menu bawah: Beranda, Cari, Koleksi, Buat (Riwayat pindah ke Koleksi).

Berkas: `public/js/app.js` (modul Ryntax Music: HM*, VIEWS.home, VIEWS.collection), `public/css/rx-music-spotify.css` (baru), `public/index.html`, `public/sw.js` (versi cache).
Backend tidak diubah; koleksi dibaca lewat `/api/ryntax-music?list=1` (maks. 1500 lagu, diingat 10 menit).
