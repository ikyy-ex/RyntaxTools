# Tema Ryntax Noir + animasi mulus

Referensi: video layar (hitam netral, kartu datar, dock pil dengan penanda geser).

## Warna & tema
- `public/css/rx-darkglass.css` ditulis ulang: hitam `#0e0f14`, kartu `#191a1f`, aksen putih. Tidak ada lagi cyan/navy.
- Kartu sorot (premium/streak) memakai slate `#233144 -> #18222f` seperti kartu "Kilas balik".
- `theme-color` di `index.html` dan warna splash Android diganti ke `#0e0f14`.

## Penyebab patah-patah yang dibuang
- `backdrop-filter: blur(20px)` di semua kartu, list, modal, input -> dihapus (blur hanya tersisa di dock bawah + mini player, 14px).
- Partikel, orbs melayang, nebula, bintang, kanvas langit, parallax, tilt 3D, sorot kursor -> dimatikan (`rx-darkglass.js`, `rx-liquid.js`).
- Transisi halaman memakai `filter: blur(8px)` -> diganti fade + geser 8px (0.26 dtk, hanya opacity/transform).

## Animasi baru
- Dock bawah: pil penanda abu-putih yang meluncur dengan pegas (kepala cepat, ekor lembut), membesar seperti lensa kaca saat diseret (`rx-navfx.js`, `rx-navfx.css`).
- Modal: fade + naik tipis. Tombol/kartu: umpan balik tekan `scale(.97)`.
- Mode hemat (`rt-lite`) mematikan blur dock dan semua animasi masuk.

Cache-buster CSS/JS dan `sw.js` (v145) sudah dinaikkan supaya perangkat memuat versi baru.
