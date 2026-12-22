# Ryntax Together — cara mengaktifkan

1. Supabase (project yang sama dengan login): SQL Editor > jalankan `SQL-RYNTAX-TOGETHER.sql` (aman diulang).
   Untuk undang teman di dalam aplikasi, `SQL-FRIENDS.sql` harus sudah pernah dijalankan.
2. Pastikan lagu dari S3 sudah jalan di Ryntax Music (lihat `SETUP-S3-MUSIC.md`).
3. Deploy ulang. Buka Ryntax Music, ketuk tombol bulat "siaran" di kanan atas.

## Berkas
- Baru: `public/js/rx-together.js`, `SQL-RYNTAX-TOGETHER.sql`, berkas ini.
- Diubah: `public/index.html` (satu baris `<script>`).

## Perilaku
- Maks. 50 orang per ruangan; satu akun di satu ruangan.
- Host mengatur putar / jeda / geser / next. Anggota menambah lagu; jeda anggota hanya di perangkatnya sendiri.
- Antrean kosong: host otomatis memutar lagu acak dari S3.
- Anggota yang hilang > 90 detik dikeluarkan otomatis; host berpindah ke anggota terlama.

## Perlu diperhatikan
- Bandwidth: audio tiap pendengar lewat fungsi Vercel. Lagu 4 MB x 50 orang = sekitar 200 MB per lagu.
  Pantau kuota Vercel dan bucket S3; bila ramai, pindahkan streaming ke server/CDN sendiri.
- Kuota koneksi Supabase Realtime bergantung pada paket.
- Saat layar HP mati, Android dapat menahan audio/timer WebView; Together belum terhubung ke notifikasi musik native.

## Perbaikan (Minta lagu & lagu terpotong)
- Jalankan `SQL-FIX-TOGETHER.sql` sekali di Supabase > SQL Editor. Ini menghilangkan pesan "Hanya lagu dari Koleksi Ryntax (S3) yang bisa diputar" saat Minta lagu, dan memperbaiki durasi lagu.
- Pindah lagu kini hanya saat audio benar-benar selesai (`ended`), bukan menebak dari durasi.
- "Minta lagu" kini menampilkan seluruh koleksi per halaman (`/api/ryntax-music?list=1`), dengan tombol "Muat lebih banyak", dan pencarian sampai 300 hasil.
