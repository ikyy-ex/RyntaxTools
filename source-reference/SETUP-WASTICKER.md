# Kirim stiker langsung ke WhatsApp (tanpa aplikasi tambahan)

Tool **Membuat Sticker** (tab Foto dan Video/Sticker Bersuara) punya kotak "Kirim langsung ke WhatsApp". Server
(`/api/wasticker`) meneruskan file stiker ke chat pengguna lewat **WhatsApp Cloud API** milik Meta,
jadi stiker langsung muncul sebagai stiker (bukan foto/video). Pengguna cukup ketuk stikernya lalu
**Tambahkan ke favorit**. Kotak ini otomatis tersembunyi sampai kamu mengisi dua variabel di bawah.

## 1. Siapkan di Meta (sekali saja)
1. Buka <https://developers.facebook.com> > **My Apps > Create App** > tipe **Business** > tambahkan produk **WhatsApp**.
2. Di **WhatsApp > API Setup** kamu mendapat: **Phone number ID** dan nomor uji dari Meta.
   Token di halaman itu hanya berlaku sementara (sekitar 24 jam), cukup untuk mencoba.
3. Token permanen: **business.facebook.com > Settings > Users > System users** > buat System User (Admin) >
   **Assign assets** (aplikasi kamu, kendalikan penuh) > **Generate token** dengan izin
   `whatsapp_business_messaging` dan `whatsapp_business_management`. Pilih masa berlaku "Never".
4. Mode uji: nomor penerima harus ditambahkan di API Setup (maks. 5 nomor). Agar siapa saja bisa memakai,
   daftarkan nomor bot sendiri (WhatsApp > API Setup > Add phone number), selesaikan verifikasi bisnis
   bila diminta, lalu ubah aplikasi ke mode **Live**.
5. Pakai nomor yang **khusus untuk bot**. Nomor yang didaftarkan ke Cloud API tidak dipakai seperti
   nomor WhatsApp biasa.

## 2. Isi di Vercel (Project > Settings > Environment Variables), lalu Redeploy
| Nama | Isi |
|---|---|
| `WA_CLOUD_TOKEN` | token dari langkah 1.3 (atau sementara dari API Setup) |
| `WA_CLOUD_PHONE_ID` | Phone number ID dari API Setup |
| `WA_BOT_NUMBER` | nomor bot format `62812xxxxxxx` (untuk tombol "Buka chat bot"), opsional tapi disarankan |

## 3. Cara pengguna memakainya
1. Buat stiker di tool, lalu tekan **1. Buka chat bot** dan kirim pesan apa saja (mis. "hi").
2. Isi nomor WhatsApp sendiri, tekan **2. Kirim sebagai stiker**.
3. Di WhatsApp, ketuk stikernya > **Tambahkan ke favorit**.

## Aturan penting dari Meta
- Bot hanya boleh mengirim stiker ke nomor yang mengirim pesan ke bot dalam **24 jam terakhir**.
  Kalau belum, situs menampilkan pesan agar pengguna mengirim "hi" dulu (kode galat Meta 131047).
- Batas ukuran stiker: statis 100 KB, animasi 500 KB, WebP 512x512 (tool sudah menyesuaikan otomatis).
- Server membatasi 6 permintaan/menit per IP dan 12 stiker/jam per nomor penerima.
- Cek harga dan kebijakan terbaru Meta untuk pesan di dalam jendela layanan sebelum dipakai ramai.

## Stiker + suara
Stiker WhatsApp (WebP) **tidak bisa membawa suara**, itu batasan format dari WhatsApp. Tab **Video** membuat paket yang
bekerja nyata:
1. **Stiker animasi** (512x512, maks 500 KB, maks 10 detik).
2. **Suara** (MP3) dari video atau file audio sendiri.
3. **Video MP4 bersuara** (H.264 + AAC/MP3) yang bisa dikirim sebagai video.

Cara kirim: tombol **① Kirim stiker** lalu **② Kirim suara** (chat yang sama), atau **Kirim sebagai video bersuara**.
Bila kotak "Kirim langsung ke WhatsApp" aktif, tombol **Kirim stiker + suara** mengirim keduanya berurutan lewat bot
(stiker dulu, audio menyusul). Server menerima field opsional `audio` (MP3/M4A/AAC/OGG/AMR, maks 4 MB) dan memakai
2 dari batas 12 pesan/jam per nomor penerima.

Catatan teknis: video MP4 dibuat di perangkat dengan WebCodecs (H.264) dan muxer bawaan. Suara AAC memakai encoder
bawaan browser bila ada; kalau tidak, MP3 lewat pustaka lamejs dari CDN (butuh internet). Browser yang tidak punya
WebCodecs memakai MediaRecorder; hasilnya sering WebM, yang tidak diterima WhatsApp (tool memberi peringatan).

## Dynamic Island di luar aplikasi (Ryntax Music)
- `scripts/patch-android.mjs` menambahkan izin `SYSTEM_ALERT_WINDOW` dan menyalin `IslandOverlay.java`.
- Setelah build ulang APK: buka Ryntax Music > Pustaka > Pengaturan > "Island di luar aplikasi", tekan **Beri izin**, aktifkan "Tampil di atas aplikasi lain" untuk Ryntax Tools, lalu kembali dan tekan **Tes**.
- Pil hanya muncul saat aplikasi tidak sedang dibuka (di dalam aplikasi dipakai Dynamic Island versi web).
