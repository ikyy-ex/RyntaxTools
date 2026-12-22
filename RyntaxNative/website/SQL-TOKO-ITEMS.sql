-- RyntaxTools: katalog Toko Koin baru (90 item) + dukungan efek Global Chat.
-- Jalankan SEKALI di Supabase > SQL Editor. Aman diulang (idempotent): item yang sudah ada hanya diperbarui.
--
--   Nama 25 | Bingkai 25 | Gelar 25 | Efek Global Chat 15  = 90 item
--
-- Catatan: item lama di tabel shop_items TIDAK dihapus (pembelian pengguna tetap aman).

-- 1) Skema (dibuat bila belum ada) ------------------------------------------------------
create table if not exists public.shop_items (
  id text primary key, kind text not null, name text not null,
  price int not null default 0 check (price >= 0), value text not null default ''
);
alter table public.shop_items add column if not exists descr text;

create table if not exists public.user_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id text not null, created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create table if not exists public.user_style (
  user_id uuid primary key references auth.users(id) on delete cascade,
  color text, frame text, title text
);
alter table public.user_style add column if not exists bubble text;

-- Nilai gaya kini berupa kunci efek (mis. 'rainbow'), bukan hanya warna hex: lepas CHECK lama yang membatasinya.
do $$ declare r record; begin
  for r in select conrelid::regclass as t, conname from pg_constraint
           where contype = 'c' and conrelid = 'public.user_style'::regclass loop
    execute format('alter table %s drop constraint %I', r.t, r.conname);
  end loop;
  for r in select conrelid::regclass as t, conname from pg_constraint
           where contype = 'c' and conrelid = 'public.shop_items'::regclass
             and pg_get_constraintdef(oid) ilike '%kind%' loop
    execute format('alter table %s drop constraint %I', r.t, r.conname);
  end loop;
end $$;

-- 2) Izin baca (tulis hanya lewat fungsi di bawah) ----------------------------------------
alter table public.shop_items enable row level security;
alter table public.user_items enable row level security;
alter table public.user_style enable row level security;
drop policy if exists "shop_items_read" on public.shop_items;
create policy "shop_items_read" on public.shop_items for select to authenticated using (true);
drop policy if exists "user_items_read_own" on public.user_items;
create policy "user_items_read_own" on public.user_items for select to authenticated using (user_id = auth.uid());
drop policy if exists "user_style_read_all" on public.user_style;
create policy "user_style_read_all" on public.user_style for select to authenticated using (true);

-- 3) Fungsi beli & pakai (mendukung kind: color, frame, title, bubble) ---------------------
do $$ declare r record; begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('shop_buy', 'shop_equip') loop
    execute 'drop function ' || r.sig;
  end loop;
end $$;

create function public.shop_buy(p_item text)
returns int language plpgsql security definer set search_path = public as $fn$
declare uid uuid := auth.uid(); it public.shop_items%rowtype; bal int;
begin
  if uid is null then raise exception 'Belum masuk'; end if;
  select * into it from public.shop_items where id::text = p_item;
  if not found then raise exception 'Barang tidak ditemukan'; end if;
  if exists (select 1 from public.user_items where user_id = uid and item_id::text = p_item) then
    raise exception 'Barang ini sudah kamu miliki';
  end if;
  update public.coin_wallets set coins = coins - it.price
   where user_id = uid and coins >= it.price returning coins into bal;
  if not found then raise exception 'Koin kamu belum cukup'; end if;
  insert into public.user_items (user_id, item_id) values (uid, it.id);
  return bal;
end $fn$;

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
    bubble = case when it.kind = 'bubble' then (case when on_ then it.value end) else bubble end
  where user_id = uid;
end $fn$;

revoke all on function public.shop_buy(text) from public, anon;
revoke all on function public.shop_equip(text, boolean) from public, anon;
grant execute on function public.shop_buy(text) to authenticated;
grant execute on function public.shop_equip(text, boolean) to authenticated;

-- 4) Katalog 90 item ------------------------------------------------------------------------
insert into public.shop_items (id, kind, name, price, value, descr) values
  ('color-ocean-blue','color','Ocean Blue',100,'ocean-blue','Biru cerah'),
  ('color-rose-pink','color','Rose Pink',100,'rose-pink','Pink cerah'),
  ('color-emerald','color','Emerald',150,'emerald','Hijau emerald'),
  ('color-royal-purple','color','Royal Purple',150,'royal-purple','Ungu kerajaan'),
  ('color-blood-red','color','Blood Red',200,'blood-red','Merah menyala'),
  ('color-sunset-orange','color','Sunset Orange',200,'sunset-orange','Oranye sunset'),
  ('color-ice-white','color','Ice White',250,'ice-white','Putih es'),
  ('color-golden-name','color','Golden Name',300,'golden-name','Emas'),
  ('color-neon-cyan','color','Neon Cyan',350,'neon-cyan','Cyan neon'),
  ('color-neon-green','color','Neon Green',350,'neon-green','Hijau neon'),
  ('color-deep-violet','color','Deep Violet',400,'deep-violet','Ungu gelap'),
  ('color-electric-blue','color','Electric Blue',450,'electric-blue','Biru elektrik'),
  ('color-rainbow','color','Rainbow',600,'rainbow','Gradasi pelangi'),
  ('color-galaxy','color','Galaxy',700,'galaxy','Gradasi galaksi'),
  ('color-flame-name','color','Flame Name',750,'flame-name','Gradasi api'),
  ('color-holographic','color','Holographic',900,'holographic','Efek hologram'),
  ('color-diamond','color','Diamond',1000,'diamond','Kilau berlian'),
  ('color-aurora','color','Aurora',1200,'aurora','Gradasi aurora'),
  ('color-liquid-gold','color','Liquid Gold',1500,'liquid-gold','Emas bergerak'),
  ('color-cyber-glitch','color','Cyber Glitch',1700,'cyber-glitch','Efek glitch'),
  ('color-cosmic-flow','color','Cosmic Flow',2000,'cosmic-flow','Aliran kosmik'),
  ('color-plasma','color','Plasma',2300,'plasma','Cahaya plasma'),
  ('color-infinity','color','Infinity',2800,'infinity','Gradasi berubah'),
  ('color-celestial','color','Celestial',3500,'celestial','Cahaya surgawi'),
  ('color-divine-spectrum','color','Divine Spectrum',4500,'divine-spectrum','Animasi spektrum'),
  ('frame-blue-circle','frame','Blue Circle',100,'blue-circle','Lingkaran biru'),
  ('frame-pink-circle','frame','Pink Circle',100,'pink-circle','Lingkaran pink'),
  ('frame-green-light','frame','Green Light',150,'green-light','Cahaya hijau'),
  ('frame-purple-light','frame','Purple Light',150,'purple-light','Cahaya ungu'),
  ('frame-red-neon','frame','Red Neon',200,'red-neon','Neon merah'),
  ('frame-gold-ring','frame','Gold Ring',250,'gold-ring','Lingkaran emas'),
  ('frame-ice-frame','frame','Ice Frame',300,'ice-frame','Efek es'),
  ('frame-fire-frame','frame','Fire Frame',350,'fire-frame','Cahaya api'),
  ('frame-electric-frame','frame','Electric Frame',400,'electric-frame','Petir kecil'),
  ('frame-cyber-frame','frame','Cyber Frame',450,'cyber-frame','Garis futuristik'),
  ('frame-plasma-ring','frame','Plasma Ring',500,'plasma-ring','Aura plasma'),
  ('frame-galaxy-frame','frame','Galaxy Frame',600,'galaxy-frame','Bintang galaksi'),
  ('frame-aurora-ring','frame','Aurora Ring',700,'aurora-ring','Cahaya aurora'),
  ('frame-diamond-frame','frame','Diamond Frame',800,'diamond-frame','Berlian berkilau'),
  ('frame-royal-frame','frame','Royal Frame',900,'royal-frame','Emas kerajaan'),
  ('frame-hologram-frame','frame','Hologram Frame',1100,'hologram-frame','Hologram bergerak'),
  ('frame-dragon-frame','frame','Dragon Frame',1300,'dragon-frame','Ornamen naga'),
  ('frame-phoenix-frame','frame','Phoenix Frame',1500,'phoenix-frame','Api phoenix'),
  ('frame-dark-matter','frame','Dark Matter',1700,'dark-matter','Aura gelap'),
  ('frame-cosmic-portal','frame','Cosmic Portal',2000,'cosmic-portal','Portal kosmik'),
  ('frame-thunder-god','frame','Thunder God',2300,'thunder-god','Petir berputar'),
  ('frame-infinity-ring','frame','Infinity Ring',2700,'infinity-ring','Cincin cahaya'),
  ('frame-celestial-frame','frame','Celestial Frame',3200,'celestial-frame','Partikel bintang'),
  ('frame-mythic-aura','frame','Mythic Aura',4000,'mythic-aura','Aura multiwarna'),
  ('frame-divine-crown','frame','Divine Crown',5000,'divine-crown','Mahkota dan cahaya'),
  ('title-beginner','title','Beginner',50,'Beginner','Gelar di samping nama'),
  ('title-explorer','title','Explorer',100,'Explorer','Gelar di samping nama'),
  ('title-active-player','title','Active Player',150,'Active Player','Gelar di samping nama'),
  ('title-night-warrior','title','Night Warrior',200,'Night Warrior','Gelar di samping nama'),
  ('title-speed-runner','title','Speed Runner',250,'Speed Runner','Gelar di samping nama'),
  ('title-game-master','title','Game Master',300,'Game Master','Gelar di samping nama'),
  ('title-cyber-hunter','title','Cyber Hunter',350,'Cyber Hunter','Gelar di samping nama'),
  ('title-elite-player','title','Elite Player',400,'Elite Player','Gelar di samping nama'),
  ('title-shadow-king','title','Shadow King',500,'Shadow King','Gelar di samping nama'),
  ('title-pro-gamer','title','Pro Gamer',600,'Pro Gamer','Gelar di samping nama'),
  ('title-royal-legend','title','Royal Legend',700,'Royal Legend','Gelar di samping nama'),
  ('title-golden-warrior','title','Golden Warrior',800,'Golden Warrior','Gelar di samping nama'),
  ('title-ryntax-champion','title','Ryntax Champion',900,'Ryntax Champion','Gelar di samping nama'),
  ('title-legendary-one','title','Legendary One',1000,'Legendary One','Gelar di samping nama'),
  ('title-the-destroyer','title','The Destroyer',1200,'The Destroyer','Gelar di samping nama'),
  ('title-immortal','title','Immortal',1400,'Immortal','Gelar di samping nama'),
  ('title-supreme-master','title','Supreme Master',1600,'Supreme Master','Gelar di samping nama'),
  ('title-galaxy-emperor','title','Galaxy Emperor',1800,'Galaxy Emperor','Gelar di samping nama'),
  ('title-eternal-legend','title','Eternal Legend',2000,'Eternal Legend','Gelar di samping nama'),
  ('title-mythic-warrior','title','Mythic Warrior',2300,'Mythic Warrior','Gelar di samping nama'),
  ('title-king-of-games','title','King of Games',2600,'King of Games','Gelar di samping nama'),
  ('title-cosmic-overlord','title','Cosmic Overlord',3000,'Cosmic Overlord','Gelar di samping nama'),
  ('title-divine-legend','title','Divine Legend',3500,'Divine Legend','Gelar di samping nama'),
  ('title-the-unstoppable','title','The Unstoppable',4000,'The Unstoppable','Gelar di samping nama'),
  ('title-ryntax-god','title','RYNTAX GOD',5000,'RYNTAX GOD','Gelar di samping nama'),
  ('bubble-blue-bubble','bubble','Blue Bubble',150,'blue-bubble','Bubble biru'),
  ('bubble-pink-bubble','bubble','Pink Bubble',150,'pink-bubble','Bubble pink'),
  ('bubble-dark-bubble','bubble','Dark Bubble',200,'dark-bubble','Bubble gelap'),
  ('bubble-neon-bubble','bubble','Neon Bubble',300,'neon-bubble','Pinggiran neon'),
  ('bubble-gold-bubble','bubble','Gold Bubble',400,'gold-bubble','Bubble emas'),
  ('bubble-glass-chat','bubble','Glass Chat',500,'glass-chat','Transparan kaca'),
  ('bubble-gradient-chat','bubble','Gradient Chat',600,'gradient-chat','Gradasi warna'),
  ('bubble-rainbow-chat','bubble','Rainbow Chat',750,'rainbow-chat','Pelangi'),
  ('bubble-cyber-chat','bubble','Cyber Chat',900,'cyber-chat','Garis cyber'),
  ('bubble-fire-chat','bubble','Fire Chat',1100,'fire-chat','Efek api dekoratif'),
  ('bubble-galaxy-chat','bubble','Galaxy Chat',1300,'galaxy-chat','Latar galaksi'),
  ('bubble-hologram-chat','bubble','Hologram Chat',1600,'hologram-chat','Efek hologram'),
  ('bubble-royal-chat','bubble','Royal Chat',1900,'royal-chat','Ornamen kerajaan'),
  ('bubble-mythic-chat','bubble','Mythic Chat',2500,'mythic-chat','Aura animasi'),
  ('bubble-divine-chat','bubble','Divine Chat',3500,'divine-chat','Efek eksklusif')
on conflict (id) do update set
  kind = excluded.kind, name = excluded.name, price = excluded.price, value = excluded.value, descr = excluded.descr;
