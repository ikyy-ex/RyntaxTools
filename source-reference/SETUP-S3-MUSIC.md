# Ryntax Music — penyimpanan S3 (Cloudflare R2 / AWS S3)

Ryntax Music kini hanya memakai **satu sumber lagu: bucket S3** milik Ryntax. Jamendo, Audius, Internet Archive, iTunes dan Google Drive sudah dihapus dari kode.

## 1. Variabel lingkungan (Vercel > Settings > Environment Variables, atau `.env` lokal)

| Variabel | Isi |
|---|---|
| `S3_ENDPOINT` | `https://2d7cdfae18c56d61c8d3ceaa4526dc2a.r2.cloudflarestorage.com` (tanpa nama bucket) |
| `S3_BUCKET` | nama bucket R2 |
| `S3_ACCESS_KEY_ID` | Access Key ID (R2 > Manage API Tokens, izin *Object Read*) |
| `S3_SECRET_ACCESS_KEY` | Secret Access Key |
| `S3_REGION` | opsional, bawaan `auto` (R2). Untuk AWS S3 isi region, mis. `ap-southeast-1` |
| `S3_MUSIC_PREFIX` | opsional, hanya baca folder ini, mis. `music/` |

Kunci hanya dipakai di server. Jangan taruh di frontend, APK, atau GitHub. Bucket **tidak perlu publik** dan **tidak perlu CORS**, karena audio dialirkan lewat `/api/ryntax-music`.

## 2. Susunan file di bucket

```
music/Tulus - Hati-Hati di Jalan.mp3
music/Tulus - Hati-Hati di Jalan.jpg        <- sampul lagu (nama sama)
music/cover.jpg                              <- sampul bawaan (opsional)
music/Dewa 19/Kangen [pop, santai].mp3       <- genre/suasana opsional dalam [ ]
```

- Kategori otomatis (Indonesia / Inggris / Phonk): taruh lagu di folder `Indonesia/`, `Inggris/`, `Phonk/` atau beri tag `[phonk]`, `[indonesia]`, `[inggris]` di nama file. Lihat `KATEGORI-LAGU-OTOMATIS.md`.
- Format audio: mp3, m4a, aac, wav, flac, ogg, opus, weba.
- Nama `Artis - Judul`; tanpa ` - ` maka artis/album = nama folder.
- Sampul: gambar bernama sama, atau `cover.jpg` di folder/akar; kalau tidak ada dipakai gambar tertanam di file lagu, lalu sampul otomatis.
- Daftar lagu di-cache 5 menit; lagu baru muncul otomatis.

## 3. ID lagu

ID lagu sekarang berbentuk `s3:<hash>`. ID lama (`dr:`, `au:`, `ja:`, `ia:`, `it:`) tidak lagi dikenali. Playlist/Suka lama yang berisi lagu dari sumber tersebut tidak akan bisa diputar.

## 4. Pengujian

`GET /api/health` -> `services.music.configured` bernilai `true` bila keempat variabel wajib terisi.
`GET /api/ryntax-music?trending=1` -> daftar lagu terbaru dari bucket.

## 5. Ryntax Together (Supabase)

Database lama masih menolak id lagu selain `dr:`. Jalankan `SQL-RYNTAX-TOGETHER-S3.sql` sekali di Supabase SQL Editor agar ruang Together menerima lagu `s3:`.
