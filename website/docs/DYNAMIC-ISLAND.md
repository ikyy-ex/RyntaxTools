# Dynamic Island Ryntax Music

Dynamic Island **hanya muncul setelah pengguna keluar dari aplikasi** (APK Android). Di dalam aplikasi tidak ada
pil/kartu Dynamic Island sama sekali (kode tampilan versi web sudah dihapus dari `public/js/app.js`).

## Ukuran (tidak berubah)
Pil 264x64 u, kartu 702x321 u (u = lebar layar / 720), radius, posisi tepat di tengah lubang kamera, dan fisika pegas
sama persis dengan sebelumnya (`IslandOverlay.java`).

## Pil
Sampul + gelombang. Saat timer Pomodoro berjalan, sisa waktunya tampil di samping gelombang (pil tidak ikut menghilang
selama timer jalan). Tekan = pil mengempis lalu memantul. Ketuk = mekar menjadi kartu.
Tidak ada lagi jam, tanggal, atau cincin baterai di island.

## Kartu (geser kiri/kanan atau pakai panah / titik halaman)
1. **Pemutar** — sampul, judul, tombol lirik, progres (ketuk atau seret), like / prev / play / next / bagikan.
2. **Lirik** — lirik tersinkron real-time: baris aktif membesar dan menyala, daftar bergulir halus, seret = gulir manual
   (3 detik lalu kembali mengikuti lagu), ketuk baris = loncat ke baris itu. Rona bawah mengikuti warna sampul.
3. **Pomodoro** — hitung mundur 25 menit fokus / 5 menit rehat, tombol putar-jeda, atur ulang, pilih Fokus atau Rehat.
   Cincin merah menunjukkan sisa waktu. Selesai = getar + popup, lalu otomatis siap untuk sesi berikutnya.
4. **Pengingat Minum** — jumlah minum hari ini dari target (Atur = 1 / 1,5 / 2 / 2,5 / 3 L), tombol Minum (+250 ml),
   saklar pengingat tiap 1 jam (06.00-22.00), busur persen; ketuk busur = grafik per jam.
5. **Rak File** — tempat simpan file sementara: ketuk untuk memilih file, ketuk ubin untuk membuka, tahan lalu seret untuk
   membagikan ke aplikasi lain, silang = keluarkan dari rak (file aslinya tidak dihapus).
6. **Daftar Tugas** — Tambah, centang dengan ketukan, Edit (ubah teks / hapus), bisa digulir. Tersimpan di perangkat.

Geser ke atas = tutup kartu (kembali ke pil) / tutup pil. Kartu menutup otomatis hanya di halaman Pemutar.

## Popup (headset, Pomodoro selesai, waktunya minum)
Pil melebar menjadi popup singkat: nama perangkat + "Terhubung · 79%" dengan cincin baterai headset (Bluetooth audio atau
earphone kabel), atau pesan Pomodoro / minum. Ketuk = buka kartu, geser ke atas = tutup. Butuh izin "Perangkat di sekitar"
(Android 12+, diminta bersama izin lainnya). Baterai headset hanya tampil bila HP menyediakannya.
Popup hanya muncul di luar aplikasi, sama seperti island.

## Alur lirik
`app.js` memuat lirik (LRCLIB) -> `RxNotif.island.lyrics()` -> `MusicNotifPlugin.islandLyrics` -> `IslandOverlay.setLyrics`.
Lirik tersinkron dikirim sekali sebagai daftar `{t, x}`; baris aktif dihitung native dari posisi lagunya sendiri.
Posisi disinkronkan ulang dari web saat seek / jeda / lanjut dan saat selisih > 0,7 detik (aplikasi di latar belakang).

Setelah mengubah file ini, build ulang APK (`npm run android:build` / workflow GitHub Actions).

## Lirik di layar kunci (baru)
Saat HP **terkunci**, layar **menyala**, dan lagu **sedang diputar** dengan lirik yang sudah dimuat, muncul layar kunci khusus di atas
layar kunci sistem (`LockLyricsActivity.java`), seperti pada video referensi:

- gembok, tanggal (mis. "Senin 23 November"), dan jam besar;
- lirik tersinkron rata kiri berukuran besar: baris aktif putih dan **terisi per kata (karaoke)** mengikuti lagu, baris lain abu-abu,
  memudar di tepi atas/bawah; teks dalam tanda kurung `(...)` tampil sebagai baris miring kecil (vokal latar);
- kartu pemutar kaca: sampul, judul, artis, bilah progres (ketuk/seret), sebelumnya / putar-jeda / berikutnya;
- "Geser ke atas untuk membuka": isi layar terangkat mengikuti jari, lalu sistem meminta PIN / pola / sidik jari (dibatalkan = kembali ke layar ini).
  Tombol kembali menutupnya dan menampilkan layar kunci sistem biasa.
- ketuk sebuah baris lirik = loncat ke baris itu; seret = gulir manual (3 detik lalu kembali mengikuti lagu).
- latar mengikuti warna sampul lagu.

Alur: `MusicService` mendengarkan layar menyala / mati / HP dibuka. Layar menyala + terkunci + lagu diputar + lirik siap -> `LockLyricsActivity.maybeShow()`.
Layar mati atau HP dibuka -> ditutup. Data (judul, sampul, posisi, lirik) dibaca dari `IslandOverlay.snapshot()`, jadi memakai sumber yang sama dengan
Dynamic Island dan tombol kontrolnya lewat jalur yang sama (`MusicNotifPlugin.emit`). Dynamic Island sendiri tidak diubah.
Bila sistem menahan pembukaan Activity dari latar belakang, dipakai notifikasi layar penuh sebagai cadangan (izin `USE_FULL_SCREEN_INTENT`).

Pengaturan (Ryntax Music > Pengaturan > Akun & notifikasi): **Lirik di layar kunci** (aktif bawaan), **Layar tetap menyala**, dan tombol **Tes layar kunci**
(menampilkan layar ini tanpa perlu mengunci HP). Lirik yang tampil memakai pengaturan **Lirik di Dynamic Island** (harus aktif).

Catatan: layar ini hanya muncul bila HP memakai kunci layar (geser / PIN / pola / sidik jari). Izin "Tampil di atas aplikasi lain" yang sudah
diminta untuk Dynamic Island juga membantu layar ini muncul. Setelah mengubah file native, build ulang APK.
