# Perpindahan lagu otomatis per kategori (Indonesia / Inggris / Phonk)

Saat lagu selesai (atau tombol Berikutnya ditekan), Ryntax Music memutar lagu **dari kategori yang sama**:
Indonesia ke Indonesia, Inggris ke Inggris, Phonk ke Phonk. Bila semua lagu kategori itu sudah diputar, pemutar lanjut ke **lagu serupa**
(Smart Autoplay: genre, mood, tempo) dan kunci kategori tetap sama.

## Cara lagu diberi kategori

Urutan keyakinan (server: `server/lib/music-cat.mjs`, salinan browser otomatis: `public/js/rx-music-cat.js`):

1. **Penanda eksplisit (paling akurat, disarankan)**
   - Folder: `Indonesia/`, `Inggris/` (atau `English/`, `Barat/`), `Phonk/`
   - Atau tag di nama file: `Artis - Judul [phonk].mp3`, `[indonesia]`, `[inggris]`; boleh digabung dengan suasana: `[indonesia, galau]`
   - Atau tag ID3 di dalam file: genre (TCON) berisi "Phonk", bahasa (TLAN) `ind` / `eng`
2. **Tebakan dari judul + artis** (kamus kata Indonesia vs Inggris + daftar artis Indonesia). Dipakai hanya bila tidak ada penanda.
3. **Tidak yakin** -> lagu tanpa kategori. Lagu ini tidak dimasukkan ke kategori mana pun secara paksa
   (supaya tidak salah kelompok). Beri folder/tag agar masuk kategori.

Phonk selalu menang atas bahasa: lagu Phonk berjudul Indonesia tetap masuk Phonk.

## Perilaku

- Lagu yang kamu tambahkan sendiri ke antrean diputar sekali meski beda kategori, lalu kembali ke kategori sebelumnya.
- Playlist/antrean campuran: lagu beda kategori dilewati (dipindah ke belakang antrean). Tombol Sebelumnya tidak masuk ke kategori lain.
- Memilih lagu baru dari Beranda/Pencarian/Playlist menetapkan kategori baru dan mengulang hitungan "kategori habis".
- Lagu berikutnya disiapkan dan diunduh ke memori sebelum lagu sekarang selesai, jadi perpindahan tanpa jeda berarti.
  Bila persiapan gagal (jaringan), dicoba lagi tiap 20 detik, bukan menunggu lagu habis.
- Pengaturan > Pemutaran > **Kunci kategori lagu** (bawaan aktif). Mati = perilaku lama.
- Berfungsi dengan Smart Autoplay aktif maupun mati.

## API backend (`/api/ryntax-music`)

- `?random=1&cat=id|en|phonk&exclude=s3:a,s3:b` -> hanya lagu kategori itu. `results` kosong berarti kategori habis. Respons juga memuat `catTotal` dan `fresh`.
- `?trending=1&cat=phonk` atau `?q=kata&cat=id` -> daftar/pencarian dibatasi kategori. Chip genre "Indonesia" dan "Phonk" di Beranda ikut memfilter.
- Setiap lagu membawa field `cat` (`id`, `en`, `phonk`, atau kosong).

## Berkas yang diubah / ditambah

- Baru: `server/lib/music-cat.mjs`, `public/js/rx-music-cat.js` (hasil `node scripts/sync-music-cat.mjs`), `scripts/sync-music-cat.mjs`, berkas ini.
- Diubah: `server/lib/music-store.mjs`, `server/handlers/ryntax-music.mjs`, `public/js/app.js` (mesin pemutar), `public/index.html` (muat skrip + versi), `public/sw.js` (versi cache).
- Tidak ada perubahan `.java`; tampilan dan fitur lain tidak diubah. Setelah `music-cat.mjs` diubah, jalankan `node scripts/sync-music-cat.mjs`.

## Pembaruan 20 Des 2026
- Deteksi Inggris diperkuat: daftar artis Inggris/internasional ditambahkan (`EN_ARTISTS` di `server/lib/music-cat.mjs`), jadi lagu seperti "Blinding Lights - The Weeknd" kini masuk kategori Inggris, bukan "tanpa kategori". Lagu yang benar-benar tidak jelas tetap tanpa kategori.
- Setelah mengubah `music-cat.mjs`: `node scripts/sync-music-cat.mjs` lalu `node scripts/test-music-cat.mjs`.
