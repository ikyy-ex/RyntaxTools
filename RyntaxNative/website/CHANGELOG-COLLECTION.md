# Collection (21 Des 2026)

Tombol bulat di dock bawah (dulu Cari) kini membuka halaman **Collection** di semua menu (ikon library-big).
Kategori: Music (disukai, playlist, diunduh) · Tools (favorit) · Games (favorit + skin) · Purchased (barang dibeli).

Per akun & tersinkron:
- Tools/Game favorit, skin, daftar lagu diunduh -> tabel `rx_collection` (**jalankan `SQL-COLLECTION.sql` sekali di Supabase**).
- Lagu Disukai & Playlist -> `music_library` (sudah ada). Barang dibeli -> `user_items` (sudah ada).
- File lagu unduhan tetap di perangkat; di perangkat baru daftar muncul dan bisa diunduh ulang.
- Ganti akun di satu perangkat memisahkan data (data akun lama disimpan sementara di perangkat dan kembali saat login lagi).

Terpisah dari Riwayat/Favorit di Profil. Berkas: `public/js/rx-collection.js`, `public/css/rx-collection.css`, `rx-dock.js/css`, API kecil `RM.col` di `app.js`, hook skin di `worm-arena.js`.
