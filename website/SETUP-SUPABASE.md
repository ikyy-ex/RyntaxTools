# Agar pendaftaran (kode OTP ke Gmail) benar-benar jalan

Kode situs sudah memakai Supabase Auth. Tiga hal ini diatur sekali di dashboard Supabase
(https://supabase.com/dashboard → project `wgmblihbgvxyobxtdvxa`):

1. **Authentication → Providers → Email**: aktifkan, dan nyalakan **Confirm email**.
2. **Authentication → Email Templates → "Confirm signup"**: ganti isinya supaya mengirim KODE (bukan tautan):

   Subject: `Kode verifikasi RYNTAX Tools`

   Body:
   ```html
   <h2>Kode verifikasi RYNTAX Tools</h2>
   <p>Masukkan kode ini di situs untuk mengaktifkan akunmu:</p>
   <p style="font-size:30px;font-weight:bold;letter-spacing:8px">{{ .Token }}</p>
   <p>Kode berlaku sebentar. Abaikan email ini jika kamu tidak mendaftar.</p>
   ```
3. **Authentication → Email Templates → "Magic Link"** (dipakai tombol *Lanjutkan dengan Google / kode Gmail*):
   isi dengan template yang sama seperti "Confirm signup" di atas (memakai `{{ .Token }}`), agar yang terkirim adalah KODE.
4. **Authentication → Providers → Email → Minimum password length**: boleh dibiarkan 6; situs sendiri memaksa sandi baru tepat 8 karakter.
5. **Authentication → URL Configuration**: isi *Site URL* dengan `https://NAMA-PROYEK-ANDA.vercel.app`
   dan tambahkan URL itu ke *Redirect URLs* (dipakai tautan "Lupa sandi").

**Penting — batas email:** SMTP bawaan Supabase hanya mengirim beberapa email per jam
dan hanya ke anggota tim project. Untuk pengguna umum, pasang SMTP sendiri di
**Project Settings → Authentication → SMTP Settings** (mis. Resend, Brevo, atau SMTP Gmail
dengan App Password). Tanpa ini, pendaftar akan melihat "Terlalu banyak permintaan email".

Tabel `profiles` (kolom `id`, `username`, `display_name`) dan kebijakan RLS-nya sudah dipakai
Community Center; tidak perlu diubah.

## Undang teman ke game (2 sistem)
- **Undang Teman**: jalankan `SQL-GAME-INVITE.sql` sekali di Supabase > SQL Editor. Di room game, tekan tombol "Undang Teman" > tab *Undang Teman*, pilih teman (hijau = online). Teman menerima kartu undangan dan tekan "Gabung".
- **Pakai Kode**: tab *Pakai Kode* menampilkan kode room untuk disalin/dibagikan. Teman masuk lewat menu Game > (nama game) > "Gabung dengan Kode". Tidak butuh SQL, login, atau pertemanan.
- Berlaku untuk Catur, Ludo, Ular Tangga, Monopoli GO, UNO, dan Biliar 3D. Undangan kedaluwarsa setelah 10 menit.

## Toko Koin: 90 item (Nama, Bingkai, Gelar, Efek Global Chat)
Jalankan `SQL-TOKO-ITEMS.sql` sekali di Supabase > SQL Editor (aman diulang). Isinya: kolom `bubble` di `user_style`,
fungsi `shop_buy` / `shop_equip` yang mendukung 4 jenis barang, dan 90 item katalog
(25 warna nama, 25 bingkai profil, 25 gelar, 15 efek Global Chat). Item lama tidak dihapus.
Tampilan efeknya ada di `public/css/rx-shop-fx.css` dan `public/js/rx-shop-fx.js`; kunci item = nama kelas CSS.

## RYNTAX Streak & Coins Rewards (menggantikan kartu Musik di Beranda)
Jalankan `SQL-STREAK-REWARDS.sql` sekali di Supabase > SQL Editor (aman diulang). Syarat: tabel `coin_wallets` sudah ada (dari Toko Koin).
- Hadiah masuk ke saldo yang sama (`coin_wallets`); tidak ada saldo baru, harga toko tidak berubah.
- Klien tidak punya akses tulis ke tabel `rx_*`; semua lewat fungsi `rx_checkin`, `rx_activity`, `rx_state`, `rx_history`.
- Hari berganti 00:00 WIB. Batas Coins misi harian: 60. Streak tanpa batas: hari 1-10 (5,5,10,10,15,15,50,10,15,100), 11-20 = 10, 21-30 = 15, 31+ = 20 per hari; bonus milestone kelipatan 10 mulai hari 20 = +100, hari 30 = +200, 50 = +300, 100 = +1000, 365 = +3000. Lewat sehari kembali ke hari 1. Angka ini ada di fungsi `rx__streak_reward` dan `rx__streak_bonus` (SQL) serta `rewardOf`/`bonusOf` (rx-streak.js); ubah keduanya bersamaan.
- Riwayat transaksi: tabel `rx_reward_log`. Katalog achievement: tabel `rx_achievements` (ubah judul/target/hadiah lewat SQL Editor).
- Tampilan: `public/css/rx-streak.css`, `public/js/rx-streak.js`. Titik pemicu aktivitas: buka tool, buka game, panggilan `/api/snifox`, dan akhir pertandingan (Party, UNO, Biliar, Solitaire, Sudoku). Game baru cukup memanggil `RxStreak.match(idUnik, menang)` saat ronde selesai.


## Masuk dengan Google (layar "Masuk dengan Google" + pemilih akun)

Layar awal kini menampilkan tombol **Masuk dengan Google** dan **Lewati**. Tombol memakai OAuth Google asli Supabase.
Aktifkan sekali:

1. **Google Cloud Console → APIs & Services → Credentials → Create OAuth client ID (Web application)**.
   *Authorized redirect URIs*: `https://wgmblihbgvxyobxtdvxa.supabase.co/auth/v1/callback`
   (di layar persetujuan, isi nama aplikasi & domain situs agar tampil "Lanjutkan ke ryntaxtools.my.id").
2. **Supabase → Authentication → Providers → Google**: aktifkan, isi *Client ID* dan *Client Secret*.
3. **Supabase → Authentication → URL Configuration → Redirect URLs**, tambahkan:
   - `https://ryntaxtools.my.id/**` dan `https://www.ryntaxtools.my.id/**`
   - `id.my.ryntaxtools.app://auth-callback`  (untuk APK; wajib, kalau tidak login di APK gagal)
4. Deploy folder `public/`, lalu **build ulang APK** (GitHub Actions). `patch-android.mjs` memasang intent-filter
   deep link dan `MainActivity` meneruskan hasil login ke web. APK lama tidak bisa kembali dari browser setelah login.

Di APK, Google menolak login di dalam WebView, jadi halaman Google dibuka di browser sistem lalu kembali ke aplikasi
lewat deep link (PKCE). Di web biasa prosesnya redirect satu halaman. Login email/sandi tetap ada di menu Profil.
