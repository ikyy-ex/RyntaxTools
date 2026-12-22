-- RyntaxTools: Toko Koin tahap 2 = + 30 item (Efek Profil 15, Badge & Identitas 15).
-- Jalankan SETELAH SQL-TOKO-ITEMS.sql, SEKALI di Supabase > SQL Editor. Aman diulang (idempotent).
--
--   Total katalog: 90 (tahap 1) + 30 (tahap 2) = 120 item.
--   Semua pembelian permanen, 1 item hanya bisa dibeli sekali, koin berkurang hanya bila transaksi berhasil
--   (dijaga fungsi shop_buy di server), item tersimpan di tabel user_items (tidak hilang saat logout/ganti perangkat).
--   Badge hanyalah identitas kosmetik, BUKAN tanda verifikasi akun atau status admin.

-- 0) Pengaman: kolom/constraint yang biasanya dibuat SQL-TOKO-ITEMS.sql (aman bila sudah ada) ----
alter table public.shop_items add column if not exists descr text;
alter table public.user_style add column if not exists bubble text;
do $$ declare r record; begin
  for r in select conrelid::regclass as t, conname from pg_constraint
           where contype = 'c' and conrelid = 'public.shop_items'::regclass
             and pg_get_constraintdef(oid) ilike '%kind%' loop
    execute format('alter table %s drop constraint %I', r.t, r.conname);
  end loop;
  for r in select conrelid::regclass as t, conname from pg_constraint
           where contype = 'c' and conrelid = 'public.user_style'::regclass loop
    execute format('alter table %s drop constraint %I', r.t, r.conname);
  end loop;
end $$;

-- 1) Kolom gaya baru ----------------------------------------------------------------------
alter table public.user_style add column if not exists fx text;
alter table public.user_style add column if not exists badge text;

-- 2) shop_equip: tambah kind 'fx' dan 'badge' ----------------------------------------------
do $$ declare r record; begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = 'shop_equip' loop
    execute 'drop function ' || r.sig;
  end loop;
end $$;

create function public.shop_equip(p_item text, p_on boolean)
returns void language plpgsql security definer set search_path = public as $fn$
declare uid uuid := auth.uid(); it public.shop_items%rowtype; on_ boolean := coalesce(p_on, false);
begin
  if uid is null then raise exception 'Belum masuk'; end if;
  select * into it from public.shop_items where id::text = p_item;
  if not found then raise exception 'Barang tidak ditemukan'; end if;
  if not exists (select 1 from public.user_items where user_id = uid and item_id::text = p_item) then
    raise exception 'Kamu belum memiliki barang ini';
  end if;
  insert into public.user_style (user_id) values (uid) on conflict (user_id) do nothing;
  update public.user_style set
    color  = case when it.kind = 'color'  then (case when on_ then it.value end) else color  end,
    frame  = case when it.kind = 'frame'  then (case when on_ then it.value end) else frame  end,
    title  = case when it.kind = 'title'  then (case when on_ then it.value end) else title  end,
    bubble = case when it.kind = 'bubble' then (case when on_ then it.value end) else bubble end,
    fx     = case when it.kind = 'fx'     then (case when on_ then it.value end) else fx     end,
    badge  = case when it.kind = 'badge'  then (case when on_ then it.value end) else badge  end
  where user_id = uid;
end $fn$;

revoke all on function public.shop_equip(text, boolean) from public, anon;
grant execute on function public.shop_equip(text, boolean) to authenticated;

-- 3) Katalog 30 item ------------------------------------------------------------------------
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
  ('fx-divine-universe','fx','Divine Seraph',7500,'divine-universe','Pedang suci bersayap 3D, halo, bulu cahaya'),
  ('badge-rookie','badge','Rookie Badge',100,'rookie','Bintang kecil'),
  ('badge-active','badge','Active Badge',150,'active','Ikon petir'),
  ('badge-gamer','badge','Gamer Badge',200,'gamer','Ikon gamepad'),
  ('badge-vip','badge','VIP Badge',350,'vip','Tulisan VIP'),
  ('badge-elite','badge','Elite Badge',500,'elite','Perisai'),
  ('badge-diamond','badge','Diamond Badge',700,'diamond','Berlian'),
  ('badge-champion','badge','Champion Badge',900,'champion','Piala'),
  ('badge-royal','badge','Royal Badge',1100,'royal','Mahkota'),
  ('badge-legend','badge','Legend Badge',1300,'legend','Bintang emas'),
  ('badge-cyber','badge','Cyber Badge',1500,'cyber','Ikon cyber'),
  ('badge-mythic','badge','Mythic Badge',2000,'mythic','Simbol mythic'),
  ('badge-phoenix','badge','Phoenix Badge',2300,'phoenix','Burung api'),
  ('badge-galaxy','badge','Galaxy Badge',2700,'galaxy','Planet'),
  ('badge-divine','badge','Divine Badge',3500,'divine','Sayap cahaya'),
  ('badge-infinity','badge','Infinity Badge',4000,'infinity','Simbol infinity')
on conflict (id) do update set
  kind = excluded.kind, name = excluded.name, price = excluded.price, value = excluded.value, descr = excluded.descr;
