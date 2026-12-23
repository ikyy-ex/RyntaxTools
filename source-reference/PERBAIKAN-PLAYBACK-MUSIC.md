# Perbaikan playback Ryntax Music

Berkas yang diubah: `public/js/app.js` (mesin audio), `public/js/rx-notif.js`, `public/js/rx-perf.js`, `server/lib/drive.mjs`,
`android-native/java/{MusicNotifPlugin,MusicService,IslandOverlay,LockLyricsActivity}.java`, `public/index.html` (nomor versi), `public/sw.js` (versi cache).

## Akar masalah
1. **Timer jalan tanpa suara** - saat buffering, status "playing" tetap dikirim ke Dynamic Island, notifikasi, MediaSession dan layar kunci,
   lalu sisi native menghitung waktu sendiri. Sekarang ada status `buffering` (dari `readyState` + `seeking`) yang membekukan semua jam tersebut.
2. **Audio maju-mundur / kembali ke awal** - error, macet, timeout muat, "ended" terpotong dan koneksi kembali masing-masing memuat ulang sumber
   sendiri sehingga saling menimpa. Sekarang semuanya lewat satu jalur `reloadSame()` (dijadwalkan sekali, tidak bisa dobel) dan selalu lanjut dari
   `goodPos` (posisi terakhir yang terdengar / target seek terakhir), bukan dari `currentTime` yang jadi 0 setelah src diganti.
   Saat melanjutkan, suara ditahan sampai seek selesai agar awal lagu tidak terdengar sekilas.
3. **Lagu tiba-tiba berhenti / macet selamanya** - timer macet sekali-pakai diganti pengawas 1 detik (posisi tidak maju + buffer tidak bertambah);
   bila pemulihan habis, lagu pindah sumber/lewati, bukan diam. Jeda dari luar (mini-player, headset, fokus audio) tidak lagi dinyalakan ulang
   oleh pemulihan jaringan. `play`/`pause` di Media Session tidak lagi saling terbalik. Lagu setelah gagal dilanjutkan dari detik terakhir, bukan dari 0.
4. **Buffering** - unduhan preload lagu berikutnya dibatalkan saat lagu aktif buffering; WebView APK tidak lagi dianggap "tidak ada suara"
   (audio utama tidak ada di DOM, jadi `__rxKeepAlive` sebelumnya tidak melihatnya).
5. **Seek** - satu pintu `seek()`; target seek diingat; tombol +/-10 dtk memakai target, bukan posisi lama; geseran slider yang macet otomatis dilepas.
6. **Drive** - Range (awalan/terbuka/akhiran, 206, 416, ETag/If-Range) sudah didukung; percobaan ke Drive dipersingkat tapi diperbanyak
   (4x, header maks. 7 dtk, jeda 120 ms) supaya server yang mengulang, bukan pemutar.

## Catatan
- Perubahan `.java` baru berlaku setelah APK dibangun ulang. Perubahan web berlaku setelah deploy (versi `?v=` dan cache service worker sudah dinaikkan).
- APK lama tetap jalan: parameter `buffering` diabaikan, perilaku lama dipakai.
