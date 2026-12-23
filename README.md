# RyntaxNative

Aplikasi Android RyntaxTools sebagai proyek Gradle murni (tanpa Node/npm untuk build).

## Cara membuat APK
1. Unggah **seluruh isi** folder ini (termasuk `.github`) ke repository GitHub yang kosong.
2. Buka tab **Actions** > **Build APK** > **Run workflow**.
3. Unduh artifact `RyntaxTools-APK`, lalu pasang `app-debug.apk`.

Bila APK lama sudah terpasang dan pemasangan ditolak (tanda tangan berbeda), hapus dulu APK lama.

## Isi
- `app/` kode Android (Dynamic Island, lirik layar kunci, notifikasi musik, stiker WhatsApp, splash, ikon)
- `modules/` pustaka Capacitor yang dipakai aplikasi
- `website/` frontend dan backend; deploy ke hosting dengan root directory `website`
- `arsip-native-lama/` layar Java versi lama, tidak ikut dibuild

## Perlu diketahui
- Online: dimuat dari https://www.ryntaxtools.my.id seperti biasa. Offline: tampilan dibaca dari dalam APK.
- Fitur yang memakai server (API, login, chat, AI, unduh) tetap butuh internet.
- Deploy ulang folder `website` agar perubahan `sw.js` berlaku.
- Beranda dan sebagian tool sudah native; sisanya masih WebView. Rincian di `FULL_NATIVE_MIGRATION_STATUS.md`.
