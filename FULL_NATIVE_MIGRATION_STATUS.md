# RyntaxNative — status migrasi native (v9)

**Belum Full Native.** Sebagian fitur masih dirender WebView (Capacitor). APK v9 belum pernah
dibuild atau diuji di perangkat: file Java baru hanya dicek kompilasi terhadap stub Android.

## Sudah native
- Beranda (halaman Tools): 132 tool, kategori, pencarian, kartu 2 kolom, dock bawah, animasi.
- 72 tool berjalan native (daftar `ADA` di `NativeTool.java`), dengan tema gelap dan animasi masuk.
- Login (email, daftar + kode verifikasi, lupa sandi, Google), Profil (level, ubah nama/username, keluar), Leaderboard.
- Komponen lama: notifikasi musik, Dynamic Island, lirik layar kunci, stiker WhatsApp, splash.

## Perbedaan tampilan yang diketahui dibanding web
- Font sistem Android, bukan Outfit / Space Grotesk.
- Dock tanpa blur kaca dan tanpa mini player.
- Urutan dan isi daftar tool disalin dari web saat v8 dibuat (`assets/tools.json`, `assets/icons/`).
  Tool baru di web harus ditambahkan ke dua tempat itu.
- Halaman tool native memakai tata letak Android sederhana, tidak identik dengan halaman web.

## Masih web
- Beranda Musik, Collection (bagian Music, Games, dan pengelolaan), Ryntax AI (fitur lanjutan: gambar, banyak percakapan, templat), chat, Together, toko, game.
- Bagian profil lain: ganti foto, sampul, bingkai/efek, koin, streak, teman, pengaturan; masuk lewat kode Gmail.
- Tool berikut (dibuka lewat WebView dari Beranda native):

- ASSET EDITING (am-premium)
- iPhone Quotly (iphone-quotly)
- Email Generator (email-generator)
- CV / Resume Generator (cv-generator)
- Fake Lobby FF (fake-lobby-ff)
- Fake Lobby ML (fake-lobby-ml)
- Remove Background (remove-bg)
- AM Kirim & Verifikasi (am-kirim-verifikasi)
- Video ke Foto Live (video-ke-foto-live)
- Gambar ke SVG (gambar-ke-svg)
- SS ke XML (ss-ke-xml)
- Brat Anime (brat-anime)
- Fake Story (fake-story)
- Cari Preset Alight Motion (alight-preset)
- Ryntax Donghua (ryntax-drama)
- Ryntax Tube (ryntax-tube)
- Sertifikat Tolol (sertifikat-tolol)
- Google Maps (google-maps)
- Video ke URL (video-ke-url)
- Catatan Keuangan (catatan-keuangan)
- Jadwal Kontrol Kesehatan (jadwal-kontrol)
- Pengingat Waktu Tidur (pengingat-tidur)
- 1 Hari 1 Juz Al-Qur'an (satu-juz-sehari)
- Asupan Ibu Hamil (asupan-hamil)
- Test IQ Ori (test-iq)
- Batas Waktu Layar HP (batas-layar)
- Streak Sekolah (streak-sekolah)
- Penerjemah ID ⇄ EN (penerjemah-sederhana)
- Kamus Indonesia–Inggris (kamus-id-en)
- Generator Komik (komik-generator)
- Generator Cover Majalah (majalah-cover)
- Generator Makalah Otomatis (template-makalah)
- Tes Kepribadian Sederhana (tes-psikolog)
- Al-Qur'an (al-quran)
- Tata Surya Interaktif (tata-surya)
- Organ Manusia 3D (organ-manusia)
- Bidang Bangunan & Arsitektur (bidang-bangunan)
- Struktur Bangunan 3D (structure-designer-3d)
- Ryntax Resep Koki (ryntax-resep)
- Ryntax Komik (ryntax-manga)
- Stabilizer Video (stabilizer-video)
- Perbaiki Chord Gitar (perbaiki-chord)
- Membuat Sticker (pembuat-sticker)
- Cek Nomor Kartu SIM (cek-nomor-sim)
- Video/Foto HD (hd-upscaler)
- Ganti Background (ganti-background)
- Foto Produk Marketplace (foto-produk)
- Pas Foto (pas-foto)
- Hapus Objek (hapus-objek)
- Video to MP3 (video-to-mp3)
- Video to GIF (video-to-gif)
- Video Converter (video-converter)
- Kompres Video (kompres-video)
- Subtitle Generator (subtitle-generator)
- Mockup 3D (mockup-3d)
- Studio 3D (studio-3d)
- Template PPT (template-ppt)
- Animasi Teks (animasi-teks)
- Transisi (transisi-video)
- Aset Animasi Transparan (aset-transparan)

## Checklist uji di HP
1. Buka aplikasi: Beranda tampil, gulir lancar, dock menciut saat gulir ke bawah.
2. Ganti kategori, cari tool, tekan "Semua →", tombol kembali.
3. Buka 1 tool native (mis. Password Gen) dan 1 tool web (mis. Remove Background).
4. Tombol dock: Beranda, Collection, Ryntax AI (web); Leaderboard, Profil (native).
5. Login Google dan email di Profil, lalu buka chat: harus sudah masuk. Keluar di Profil: web ikut keluar.
6. Diamkan lebih dari 1 jam, buka lagi: masih harus masuk (uji penyegaran token).
7. Putar musik, Dynamic Island.

## Risiko yang perlu diuji
Sesi login dipakai bersama oleh native dan WebView. Bila keduanya menyegarkan token bersamaan,
server bisa menolak token lama dan pengguna terlempar keluar.
XP harian hanya bertambah di bagian web; Profil native menampilkan XP yang tersimpan di server.

## Tambahan v12
Native: Kamus ID-EN, Tes Kepribadian, Cek Nomor SIM, Asupan Ibu Hamil (`NativeBelajar.java`, data di `assets/belajar.json`). Total 82 dari 132; 50 masih web.
Beda dari web: tata letak sederhana; Cek SIM maksimal 300 nomor, tanpa daftar prefix dan tombol telepon/SMS/WhatsApp. Test IQ belum dipindahkan. Belum diuji di perangkat.

## Tambahan v11
Native: Pengingat Tidur, Batas Layar (notifikasi lewat `RxIngat.java`), Email Generator. Total 78 dari 132 tool; 54 masih web.
Beda dari web: tata letak sederhana; Pengingat Tidur memakai nada notifikasi bawaan (tanpa pilihan nada, volume, musik sendiri). Belum diuji di perangkat.

## Tambahan v10
Native: Catatan Keuangan, Streak Sekolah, Jadwal Kontrol (`NativeHarian.java`). Total 75 dari 132 tool; 57 masih web.
Beda dari web: tata letak Android sederhana, tanpa bar kategori/badge warna, tanggal diketik, kalender lewat aplikasi Kalender (bukan .ics), tanpa notifikasi otomatis jadwal kontrol.
Belum diuji di perangkat.
