# RyntaxNative — hasil integrasi sumber RyntaxTools

## Status
Paket ini adalah **hasil integrasi sumber terbaru RyntaxTools ke proyek Android RyntaxNative**.
Paket ini **belum dapat dinyatakan Full Native**. Beberapa halaman utama masih dirender oleh
Capacitor WebView. File website dipertahankan sebagai fallback agar fitur, tampilan, autentikasi,
dan alur backend yang sudah berjalan tidak rusak selama migrasi.

## Yang sudah disinkronkan
- Seluruh `RyntaxTools/public/` terbaru disalin ke `website/public/`.
- Source backend `server/`, `api/`, dan `data/` disimpan di `backend-source/` sebagai referensi
  agar endpoint dan integrasi layanan tidak hilang.
- Kelas Java native dari `android-native/java/` disinkronkan ke modul Android, kecuali
  `MainActivity.java` yang dipertahankan dari RyntaxNative karena memiliki integrasi tambahan
  untuk HomeActivity, RxOffline, dan deep-link.
- Resource Android native yang belum ada ditambahkan tanpa menimpa resource khusus RyntaxNative.
- Struktur Gradle, modul Capacitor, manifest, dan plugin proyek RyntaxNative tetap dipertahankan.

## Yang sudah native berdasarkan implementasi yang tersedia
- Android activity/service untuk musik, notifikasi musik, Dynamic Island/accessibility,
  lock-screen lyrics, sticker provider, perangkat, splash, dan pemilih file.
- `HomeActivity` dan `NativeTool` menyediakan beranda/tool native terbatas.
- Implementasi tool native hanya berlaku untuk ID yang ditangani `NativeTool.punya(id)`.

## Yang BELUM Full Native
Pemeriksaan source menunjukkan:
- `MainActivity` masih turunan `BridgeActivity` dan mengakses `getBridge().getWebView()`.
- `app/src/main/res/layout/activity_main.xml` masih menggunakan komponen WebView.
- Aset website masih disalin oleh task Gradle `salinWeb` ke `app/src/main/assets/public`.
- Sebagian besar halaman dan fitur kompleks (akun, profil, AI, musik UI, sosial/chat,
  Together, toko/koin, game, downloader, asset editing, dan fitur lain) masih berada
  di `website/public` dan berjalan melalui lapisan web/Capacitor.
- Kode Java native untuk seluruh fitur tersebut belum tersedia. Menghapus WebView sekarang
  akan menghilangkan fungsi-fungsi itu, sehingga sengaja tidak dilakukan.

## Tahap teknis wajib sebelum menyebut Full Native
1. Buat screen dan navigation Android untuk semua halaman, mempertahankan layout serta state.
2. Implementasikan seluruh alur fitur ke Java/Kotlin native dan hubungkan ke endpoint backend
   yang sama; jangan mengganti kontrak API/database.
3. Migrasikan login OAuth/PKCE, upload/download, kamera, media, realtime chat, dan pembayaran
   dengan alur Android yang setara.
4. Jalankan pengujian regresi tiap fitur dan bandingkan screenshot sebelum/sesudah.
5. Setelah parity terverifikasi, hapus Capacitor/WebView dan task `salinWeb`, lalu build APK
   release dan uji pada perangkat Android.

## Jaminan perubahan pada paket ini
Integrasi ini sengaja tidak menghapus website, backend, API, database configuration, maupun
modul Capacitor. Ini mengurangi risiko kehilangan fitur, tetapi berarti belum memenuhi
permintaan Full Native secara tuntas. Jangan menghapus `website/` atau `backend-source/`
sebelum migrasi dan pengujian fitur selesai.
