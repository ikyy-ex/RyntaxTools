-- RyntaxTools: Toko Koin = kategori baru "Efek Profil RyntaxTools" (16 dekorasi tepi/sudut kotak profil).
-- Jalankan SETELAH SQL-TOKO-ITEMS-2.sql, SEKALI di Supabase > SQL Editor. Aman diulang (idempotent).
-- Desain & harga baru (Profile Card Effects): menjalankan ulang file ini memperbarui nama, harga & deskripsi.
-- Item lama 'deco-phoenix-rebirth' (bila ada) TIDAK dihapus agar pembelian lama utuh; aplikasi menyembunyikannya
-- dari Toko dan pemiliknya tetap melihat efek (ditampilkan sebagai Inferno).
--
--   Basic 100-500 | Premium 600-1.500 | Epic 1.600-3.000 | Legendary 3.200-5.000 koin.
--   Pembelian permanen & dijaga fungsi shop_buy di server (tidak diubah). Item dipakai lewat shop_equip (kind 'deco').

alter table public.user_style add column if not exists deco text;

-- 1) Hapus constraint 'kind' lama agar kind baru 'deco' diterima --------------------------------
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

-- 2) shop_equip: tambah kind 'deco' ---------------------------------------------------------------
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
    badge  = case when it.kind = 'badge'  then (case when on_ then it.value end) else badge  end,
    deco   = case when it.kind = 'deco'   then (case when on_ then it.value end) else deco   end
  where user_id = uid;
end $fn$;

revoke all on function public.shop_equip(text, boolean) from public, anon;
grant execute on function public.shop_equip(text, boolean) to authenticated;

-- 3) Katalog 16 item ------------------------------------------------------------------------------
insert into public.shop_items (id, kind, name, price, value, descr) values
  ('deco-starlight','deco','Starlight',100,'starlight','Basic · Rel biru tipis berpendar, bintang bergaris di sudut, bintang berkelip'),
  ('deco-neon-edge','deco','Neon Edge',200,'neon-edge','Basic · Bingkai bersudut tajam, pelat neon cyan di sudut, cahaya berlari'),
  ('deco-sakura','deco','Sakura',300,'sakura','Basic · Bunga sakura bergerombol di sudut, kelopak berguguran di tepian'),
  ('deco-electric','deco','Electric',500,'electric','Basic · Petir biru menyambar sepanjang tepian, rel putih-biru menyala'),
  ('deco-golden-dust','deco','Golden Dust',600,'golden-dust','Premium · Selubung asap emas mengalir di tepian, serbuk emas beterbangan'),
  ('deco-galaxy','deco','Galaxy',1000,'galaxy','Premium · Nebula ungu mengalir, planet bercincin mengorbit di tepian'),
  ('deco-ice-crystal','deco','Ice Crystal',1300,'ice-crystal','Premium · Gugusan kristal es di sudut, kepingan salju berputar, kilau es'),
  ('deco-inferno','deco','Inferno',1500,'inferno','Premium · Lidah api menjilat tepian dan sudut, bara beterbangan'),
  ('deco-holographic','deco','Holographic',1800,'holographic','Epic · Pelangi iridesen, serpih prisma di sudut, kilau menyapu'),
  ('deco-cyberpunk','deco','Cyberpunk',2200,'cyberpunk','Epic · Bingkai bersudut potong, pelat magenta-cyan, jalur sirkuit berdenyut, glitch'),
  ('deco-dragon-aura','deco','Dragon Aura',2600,'dragon-aura','Epic · Naga ungu di sudut kanan-atas, api violet mengalir di tepian'),
  ('deco-celestial','deco','Celestial',3000,'celestial','Epic · Cincin orbit emas melingkari kotak, planet dan bola cahaya mengorbit'),
  ('deco-royal-gold','deco','Royal Gold',3500,'royal-gold','Legendary · Bingkai emas ganda, mahkota di sudut atas, sayap emas di sudut bawah'),
  ('deco-dark-matter','deco','Dark Matter',4000,'dark-matter','Legendary · Rantai energi ungu, asap kegelapan di sudut, petir ungu menyambar'),
  ('deco-divine-light','deco','Divine Light',4500,'divine-light','Legendary · Sayap malaikat putih-emas, halo dan mahkota suci, bulu cahaya berjatuhan'),
  ('deco-ultimate-legend','deco','Ultimate Legend',5000,'ultimate-legend','Legendary · Puncak koleksi: pita neon biru-ungu, mahkota emas, plat kristal bercahaya, percikan dan kilat')
on conflict (id) do update set
  kind = excluded.kind, name = excluded.name, price = excluded.price, value = excluded.value, descr = excluded.descr;
