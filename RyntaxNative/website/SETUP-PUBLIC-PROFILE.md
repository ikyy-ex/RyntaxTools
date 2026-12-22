# Public User Profile (Community Center)

## Pasang (sekali saja)
1. Supabase > SQL Editor > jalankan **SQL-PUBLIC-PROFILE.sql** (aman diulang).
2. Deploy ulang situs/APK seperti biasa. Tanpa SQL ini, tampilan lama otomatis dipakai (tidak ada yang rusak).

## Cara membuka
- Global Chat: ketuk foto profil pengguna.
- Tab Teman: ketuk foto/nama teman, avatar teman online, atau foto di permintaan masuk.
- Dari profil: ketuk Mutual Friends untuk pindah profil (tombol panah kembali muncul).
- Tautan bagikan: `https://domain-kamu/?profile=username` (membuka profil setelah login).

## Fitur
Foto, cover, username, User ID (ketuk untuk salin), status online, bio, badge, tanggal bergabung, statistik,
achievements, mutual friends, mutual rooms, showcase, activity timeline, Currently Listening (Ryntax Music).
Tombol sesuai hubungan: Add Friend / Terima / Tolak / Batalkan / Remove Friend, Message, Share Profile, Report, Block / Buka Blokir.

## Privasi (profil sendiri > Privasi / Edit Tampilan)
- Tiap bagian bisa disembunyikan: online, bio, tanggal bergabung, statistik, achievements, teman, ruang Together, timeline.
- Currently Listening **mati secara bawaan**; bisa dibatasi "hanya teman". Data lagu kedaluwarsa 4 menit setelah berhenti.
- Pesan: semua pengguna / hanya teman / tidak ada. Dibatasi 20 pesan per menit.
- Server (rx_public_profile) yang memeriksa privasi, blokir, dan hubungan; klien tidak membaca tabel orang lain langsung.
- Email, telepon, dan data akun tidak pernah dikirim.

## Berkas
- `public/js/rx-public-profile.js` (baru), `SQL-PUBLIC-PROFILE.sql` (baru)
- Perubahan kecil: `public/index.html` (showProfile mendelegasikan ke modul baru; foto/nama teman bisa diketuk),
  `public/js/app.js` (event `rx-listening`), `public/js/rx-together.js` (event `rx-room-entered`), `public/sw.js` (versi cache).

## Perbaikan bio & kartu streak
- Bio tidak muncul di profil publik: jalankan **SQL-FIX-BIO.sql** (sekali, aman diulang). Bio kini disimpan lewat RPC `rx_bio_save`,
  terpisah dari foto, dan disinkronkan otomatis setelah login.
- Kartu "hari beruntun" ditata ulang (angka, label, chip tingkat api, keterangan) di `public/js/rx-flame.js`.
