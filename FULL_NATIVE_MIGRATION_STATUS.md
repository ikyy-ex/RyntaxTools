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
- Fake Lobby FF (fake-lobby-ff)
- Ryntax Donghua (ryntax-drama)
- Ryntax Tube (ryntax-tube)
- Google Maps (google-maps)
- Generator Makalah Otomatis (template-makalah)
- Tata Surya Interaktif (tata-surya)
- Organ Manusia 3D (organ-manusia)
- Struktur Bangunan 3D (structure-designer-3d)
- Ryntax Resep Koki (ryntax-resep)
- Ryntax Komik (ryntax-manga)
- Stabilizer Video (stabilizer-video)
- Membuat Sticker (pembuat-sticker)
- Video/Foto HD (hd-upscaler)
- Video to MP3 (video-to-mp3)
- Video Converter (video-converter)
- Mockup 3D (mockup-3d)
- Studio 3D (studio-3d)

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

## Tambahan v16
Native: Pas Foto, Foto Produk (`NativeFoto.java`; potong latar lewat /api/ai-image, perlu login). Total 88 dari 132; 44 masih web. Belum diuji di perangkat.

## Tambahan v15
Native: CV Generator, Penerjemah ID-EN (`NativeTulis.java`). Total 86 dari 132; 46 masih web. Generator Makalah (editor multi-halaman, DOCX/PDF) belum dipindahkan. Belum diuji di perangkat.

## Tambahan v14
Native: Al-Qur'an (`NativeQuran.java`). Total 84 dari 132; 48 masih web.
Beda dari web: 20 ayat per halaman; tanpa cadangan Al-Fatihah lokal; audio berhenti saat layar tool ditutup. Belum diuji di perangkat.

## Tambahan v13
Gaya bersama `RxGaya.java` (isian, tombol, jarak) untuk tool native berbasis teks. Native: 1 Hari 1 Juz. Total 83 dari 132; 49 masih web.
Belum diuji di perangkat.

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

## Tambahan v17
Native: Remove Background, Ganti Background, Hapus Objek (`NativeLatar.java`). Total 91 dari 132; 41 masih web (daftar di atas dikurangi tool yang sudah disebut di v10-v17).
Beda dari web: warna latar diketik (#rrggbb). Belum dikompilasi dan belum diuji di perangkat.

## Tambahan v18
Native: iPhone Quotly, Brat Anime, Fake Story, Sertifikat Tolol, Fake Lobby ML (`NativeKreasi.java`). Total 96 dari 132; 36 masih web. Font memakai font Android. Belum dikompilasi dan belum diuji di perangkat.
Fake Lobby FF belum dipindahkan: folder `website/public/img/lobi/` (foto lobi dan m.json) tidak ada di proyek.

## Tambahan v19
Native: Test IQ (`NativeKuis.java`), Generator Cover Majalah, Generator Komik. Total 99 dari 132; 33 masih web. Daftar di atas sudah dibersihkan dari tool yang ternyata sudah native. Belum dikompilasi dan belum diuji di perangkat.

## Tambahan v20
Native: Video ke URL (`NativeVideoUrl.java`). Total 100 dari 132; 32 masih web. Belum dikompilasi dan belum diuji di perangkat.

## Tambahan v21
Native: Perbaiki Chord Gitar (`NativeChord.java`, `ChordLogic.java`). Total 101 dari 132; 31 masih web. Belum dikompilasi dan belum diuji di perangkat.

## Tambahan v22
Native: Cari Preset Alight Motion, AM Kirim & Verifikasi, SS ke XML (`NativeBatch.java`). Total 104 dari 132; 28 masih web. Belum dikompilasi dan belum diuji di perangkat.

## Tambahan v23
Native: Aset Animasi Transparan, Animasi Teks, Bidang Bangunan (`NativeAnimasi.java`, `assets/bidang.json`). Total 107 dari 132; 25 masih web. Belum dikompilasi dan belum diuji di perangkat.

## Tambahan v24
Native: Video to GIF, Kompres Video, Gambar ke SVG, Subtitle Generator (`NativeMedia.java`, `RxOlah.java`; dependensi Media3 1.5.1). Total 111 dari 132; 21 masih web.
Beda dari web: Kompres Video selalu MP4 dan mempertahankan bitrate audio asli; Gambar ke SVG memakai penelusur sendiri (bukan ImageTracer), sisi terpanjang diproses maks 1200 px.
Teruji di JVM: encoder GIF, penelusur vektor, waktu SRT/VTT, ubah laju audio. Layar Android belum dikompilasi dan belum diuji di perangkat.

## Tambahan v25
Native: Transisi, Template PPT, Video ke Foto Live (`NativeKarya.java`, `RxBerkas.java`). Total 114 dari 132; 18 masih web.
Beda dari web: Transisi selalu MP4; klip Foto Live selalu MP4.
Teruji di JVM: penulis PPTX (dibuka python-pptx dan LibreOffice) dan susunan Motion Photo (belum dicoba di Galeri HP). Layar Android belum dikompilasi dan belum diuji di perangkat.

## Tambahan v26
Native: Video Converter ke MP4 (`NativeKonversi.java`). WebM/MOV/MKV tetap lewat versi web. Belum dikompilasi dan belum diuji di perangkat.

## Tambahan v27
Native: Video/Foto HD bagian foto (`NativeHd.java`, shader disalin dari web). Mode video tetap versi web. Belum dikompilasi dan belum diuji di perangkat.

## Tambahan v28
Native: Mockup 3D (`NativeMockup.java`, OpenGL ES 2). Pencahayaan hanya mendekati web. Belum dikompilasi dan belum diuji di perangkat.

## Tambahan v29
Native: Studio 3D (`NativeStudio3d.java`, ekspor PNG/GLB). Pencahayaan hanya mendekati web. Belum dikompilasi dan belum diuji di perangkat.

## Tambahan v30
Native: Ryntax Komik (`NativeKomik.java`). Belum dikompilasi dan belum diuji di perangkat.

## Tambahan v31
Native: Google Maps (`NativeMaps.java`); pratinjau peta di dalam aplikasi tetap versi web. Belum dikompilasi dan belum diuji di perangkat.

## Tambahan v32
Native: Ryntax Resep Koki (`NativeKoki.java`); katalog bawaan dan daftar belanja tetap versi web. Belum dikompilasi dan belum diuji di perangkat.
