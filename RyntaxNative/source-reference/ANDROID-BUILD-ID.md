# RyntaxTools Android build

Konfigurasi ini membungkus website yang sudah online menggunakan Capacitor.

- Nama aplikasi: RyntaxTools
- Package ID: id.my.ryntaxtools.app
- URL website: https://ryntaxtools.my.id
- Backend/API tetap berada di hosting website.

## Build melalui GitHub Actions dari HP Android

1. Ekstrak ZIP ini.
2. Unggah seluruh isi folder `RyntaxTools` ke repository GitHub (bukan folder pembungkus luarnya).
3. Pastikan branch utama repository bernama `main` atau `master`.
4. Buka tab Actions di repository GitHub.
5. Pilih workflow `Build RyntaxTools Android`.
6. Tekan `Run workflow` dan tunggu sampai status hijau.
7. Buka hasil workflow dan unduh artifact `RyntaxTools-Android-builds`.
8. Ekstrak artifact untuk memperoleh APK dan AAB.

## Penting tentang AAB

Workflow menghasilkan APK debug untuk pengujian dan AAB release yang belum ditandatangani. AAB belum siap diunggah ke Google Play sampai ditandatangani dengan upload keystore milik developer. Jangan membagikan file keystore atau password-nya.

## Catatan domain

Aplikasi memuat situs melalui HTTPS. Domain harus aktif, sertifikat TLS valid, dan seluruh endpoint/API website harus berfungsi. Mengubah website menjadi APK tidak otomatis membuat backend berjalan offline.

## Stiker langsung ke WhatsApp (tanpa aplikasi tambahan)

APK ini membawa plugin native `WaSticker` dan `StickerContentProvider` (folder `android-native/`).
Workflow memasangnya otomatis lewat `node scripts/patch-android.mjs` setelah `npx cap add android`.
Di dalam aplikasi, tool **Pembuat Sticker** dan **Sticker Bersuara** menampilkan kotak **Pack stiker**
dengan tombol **Tambahkan ke WhatsApp** (minimal 3, maksimal 30 stiker per pack; stiker animasi dan
statis dibuat di pack terpisah). Di browser biasa kotak ini tidak muncul.

Karena aplikasi memuat `https://ryntaxtools.my.id`, perubahan di `public/` harus di-deploy ke hosting
website juga, bukan hanya di-build ulang APK-nya.

## Update 2.3.2 — unduh & bagikan stiker di APK

- Plugin `WaSticker` kini punya `saveFile` (simpan ke folder Download) dan `shareFile` (lembar bagikan Android).
  Tombol **Unduh** dan **Bagikan ke WhatsApp** di tool Sticker Bersuara / Pembuat Sticker memakainya otomatis di APK.
- Tombol baru **📲 Jadikan stiker WhatsApp** (satu ketuk). Pack baru 1–2 stiker diisi otomatis sampai 3 (aturan WhatsApp).
- Agar berfungsi: (1) deploy folder `public/` ke hosting, (2) build ulang APK lewat GitHub Actions lalu pasang APK baru.
  Tanpa APK baru, tombol tetap jalan dengan cara lama (unduhan biasa).

## Update 2.3.3 — bilah loading & tombol kembali

- `public/js/native-feel.js` (baru): garis loading di atas layar (warna aksen) saat pindah halaman, buka tool, dan permintaan jaringan hasil aksi pengguna.
- Tombol kembali di APK: tutup dialog -> kembali ke halaman sebelumnya -> di Beranda muncul "Tekan sekali lagi untuk keluar" (2 detik), baru keluar. Butuh build ulang APK (`MainActivity.java`).

## Notifikasi pemutar Ryntax Music (gaya layar kunci)

Plugin native `MusicNotif` + `MusicService` (folder `android-native/java/`) menampilkan sampul, judul, artis, bilah progres,
dan tombol Sebelumnya / Putar-Jeda / Berikutnya di bilah notifikasi dan layar kunci. Dipasang otomatis oleh
`node scripts/patch-android.mjs`. Setelah mengganti file ini, **build ulang APK** (GitHub Actions) dan **deploy `public/`**
ke hosting. APK lama tetap memakai notifikasi biasa.

## Putar terus saat layar mati
`MusicService` memegang WakeLock + WifiLock selama lagu diputar, dan `MainActivity` menjaga WebView tetap hidup. Untuk hasil terbaik di HP
Xiaomi/Oppo/Vivo/Samsung: Pengaturan HP > Aplikasi > RyntaxTools > Baterai > "Tanpa batasan" dan izinkan "Jalan di latar belakang".
