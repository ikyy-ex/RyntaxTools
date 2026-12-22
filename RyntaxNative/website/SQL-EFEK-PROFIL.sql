-- RyntaxTools: Efek Profil 3D (15 tema). Jalankan SEKALI di Supabase > SQL Editor. Aman diulang.
-- Hanya mengganti nama & deskripsi item kind='fx'. id, value, dan harga TIDAK berubah,
-- sehingga pembelian, item terpasang, koin, dan riwayat transaksi pengguna tetap utuh.

insert into public.shop_items (id, kind, name, price, value, descr) values
  ('fx-profile-glow','fx','Neon Ronin',400,'profile-glow','Katana kembar 3D, kelopak neon, tebasan silang'),
  ('fx-star-particles','fx','Astral Star',600,'star-particles','Bintang emas 3D dengan satelit permata'),
  ('fx-snowfall','fx','Frost Crystal',800,'snowfall','Kristal es 3D, badai salju, cincin beku'),
  ('fx-fire-particles','fx','Phoenix Flame',1000,'fire-particles','Phoenix 3D mengepakkan sayap, bara naik'),
  ('fx-floating-hearts','fx','Sakura Heart',1200,'floating-hearts','Hati 3D berlapis dengan hati melayang'),
  ('fx-galaxy-background','fx','Orbit Galaxy',1500,'galaxy-background','Planet bercincin 3D, nebula ungu, bintang'),
  ('fx-neon-background','fx','Neon Tesseract',1800,'neon-background','Kubus neon bersarang 3D, serpih digital'),
  ('fx-matrix-background','fx','Matrix Sentinel',2200,'matrix-background','Helm penjaga 3D, hujan kode hijau'),
  ('fx-aurora-background','fx','Aurora Spirit',2700,'aurora-background','Roh aurora 3D bertentakel, bola cahaya'),
  ('fx-cyber-background','fx','Cyber Drone',3300,'cyber-background','Drone 3D berbaling-baling, glitch merah'),
  ('fx-royal-background','fx','Royal Crown',4000,'royal-background','Mahkota emas 3D bertabur permata'),
  ('fx-space-portal','fx','Void Portal',4800,'space-portal','Gerbang cincin 3D berputar, garis warp'),
  ('fx-cosmic-storm','fx','Storm Dragon',5600,'cosmic-storm','Naga badai 3D, petir, lima tebasan'),
  ('fx-mythic-universe','fx','Prism Butterfly',6500,'mythic-universe','Kupu-kupu prisma 3D, kilau pelangi, petir'),
  ('fx-divine-universe','fx','Divine Seraph',7500,'divine-universe','Pedang suci bersayap 3D, halo, bulu cahaya')
on conflict (id) do update set
  kind = excluded.kind, name = excluded.name, price = excluded.price, value = excluded.value, descr = excluded.descr;
