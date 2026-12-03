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
