-- =====================================================================
-- RYNTAX STREAK & COINS REWARDS
-- Jalankan SEKALI di Supabase > SQL Editor (aman diulang).
--
-- * Saldo TIDAK baru: semua hadiah masuk ke public.coin_wallets
--   (tabel yang sama dengan Toko Koin dan coin_game_reward).
-- * Harga toko, tabel lama, dan fungsi lama tidak disentuh.
-- * Klien tidak boleh menulis tabel di bawah ini. Semuanya lewat fungsi
--   security definer, jadi klaim ganda dan manipulasi hadiah ditolak server.
-- * Hari berganti pukul 00:00 WIB (Asia/Jakarta).
-- =====================================================================

-- ---------- Tabel ----------
create table if not exists public.rx_streaks (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  streak_day  int  not null default 0,      -- hari ke-N yang terakhir diklaim (tanpa batas atas)
  last_claim  date,                          -- tanggal WIB klaim terakhir
  best_day    int  not null default 0,      -- streak tertinggi yang pernah dicapai
  total_days  int  not null default 0,      -- total hari check-in
  cycles      int  not null default 0,      -- tidak dipakai lagi (streak kini tanpa batas)
  updated_at  timestamptz not null default now()
);

create table if not exists public.rx_activity_log (
  user_id    uuid not null references auth.users(id) on delete cascade,
  day        date not null,
  kind       text not null check (kind in ('login','tool','ai','game','finish','win')),
  ref        text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day, kind, ref)
);

create table if not exists public.rx_reward_log (
  id            bigint generated always as identity primary key,
  user_id       uuid not null references auth.users(id) on delete cascade,
  day           date not null,
  source        text not null,               -- streak, streak_bonus, login, tools3, ai, game, finish, win, daily_all, ach:<id>
  amount        int  not null check (amount > 0),
  label         text not null,
  balance_after int,
  created_at    timestamptz not null default now(),
  unique (user_id, day, source)              -- satu sumber hanya sekali per hari
);
create index if not exists rx_reward_log_user_idx on public.rx_reward_log (user_id, id desc);

create table if not exists public.rx_achievements (
  id     text primary key,
  title  text not null,
  descr  text not null,
  tier   text not null check (tier in ('easy','medium','hard')),
  reward int  not null check (reward in (20,50,100)),
  metric text not null,
  target int  not null check (target > 0),
  sort   int  not null default 0
);

create table if not exists public.rx_achievement_unlocks (
  user_id     uuid not null references auth.users(id) on delete cascade,
  ach_id      text not null references public.rx_achievements(id),
  unlocked_at timestamptz not null default now(),
  primary key (user_id, ach_id)
);

-- Tabel hanya boleh diakses lewat fungsi (tanpa policy = klien langsung ditolak)
alter table public.rx_streaks            enable row level security;
alter table public.rx_activity_log       enable row level security;
alter table public.rx_reward_log         enable row level security;
alter table public.rx_achievements       enable row level security;
alter table public.rx_achievement_unlocks enable row level security;
revoke all on public.rx_streaks, public.rx_activity_log, public.rx_reward_log,
              public.rx_achievements, public.rx_achievement_unlocks from anon, authenticated;

-- ---------- Katalog achievement ----------
insert into public.rx_achievements (id, title, descr, tier, reward, metric, target, sort) values
  ('first_steps',  'Langkah Pertama',     'Check-in harian pertamamu',            'easy',   20, 'checkin_days', 1,  10),
  ('tool_explorer','Penjelajah Tools',    'Buka 5 tools berbeda',                 'easy',   20, 'tools',        5,  11),
  ('first_game',   'Pemain Baru',         'Mainkan 1 game',                       'easy',   20, 'games',        1,  12),
  ('ai_curious',   'Kenalan dengan AI',   'Gunakan fitur AI pertama kali',        'easy',   20, 'ai_days',      1,  13),
  ('first_finish', 'Tuntas Satu Ronde',   'Selesaikan 1 pertandingan',            'easy',   20, 'finish',       1,  14),
  ('streak_7',     'Konsisten 7 Hari',    'Capai streak hari ke-7',               'medium', 50, 'best_day',     7,  20),
  ('win_5',        'Juara Lima Kali',     'Menangkan 5 pertandingan',             'medium', 50, 'wins',         5,  21),
  ('tools_25',     'Kolektor Tools',      'Buka 25 tools berbeda',                'medium', 50, 'tools',        25, 22),
  ('ai_7',         'Teman Setia AI',      'Pakai fitur AI di 7 hari berbeda',     'medium', 50, 'ai_days',      7,  23),
  ('games_10',     'Gamer Sejati',        'Mainkan 10 game berbeda',              'medium', 50, 'games',        10, 24),
  ('streak_10',    'Streak 10 Hari',      'Capai streak hari ke-10',              'hard',  100, 'best_day',     10, 30),
  ('win_25',       'Legenda Arena',       'Menangkan 25 pertandingan',            'hard',  100, 'wins',         25, 31),
  ('tools_75',     'Master Tools',        'Buka 75 tools berbeda',                'hard',  100, 'tools',        75, 32),
  ('ai_30',        'Sahabat Digital',     'Pakai fitur AI di 30 hari berbeda',    'hard',  100, 'ai_days',      30, 33),
  ('cycles_3',     'Streak 30 Hari',      'Capai streak hari ke-30',              'hard',  100, 'best_day',     30, 34)
on conflict (id) do update
  set title = excluded.title, descr = excluded.descr, tier = excluded.tier, reward = excluded.reward,
      metric = excluded.metric, target = excluded.target, sort = excluded.sort;

-- ---------- Fungsi internal (tidak bisa dipanggil klien) ----------
create or replace function public.rx__today()
returns date language sql stable as $$ select (now() at time zone 'Asia/Jakarta')::date $$;

-- Hadiah harian streak: hari 1-10 sesuai tabel, 11-20 = 10, 21-30 = 15, 31+ = 20 (tidak naik lagi).
create or replace function public.rx__streak_reward(p_day int)
returns int language sql immutable as $$
  select case
    when p_day < 1 then 0
    when p_day <= 10 then (array[5,5,10,10,15,15,50,10,15,100])[p_day]
    when p_day <= 20 then 10
    when p_day <= 30 then 15
    else 20 end
$$;

-- Bonus milestone: tiap kelipatan 10 hari mulai hari 20 = +100 (hari 10 sudah 100 di tabel harian);
-- hari 30 = +200, hari 50 = +300, hari 100 = +1000, hari 365 = +3000.
create or replace function public.rx__streak_bonus(p_day int)
returns int language sql immutable as $$
  select case
    when p_day = 365 then 3000
    when p_day = 100 then 1000
    when p_day = 50  then 300
    when p_day = 30  then 200
    when p_day >= 20 and p_day % 10 = 0 then 100
    else 0 end
$$;

-- Tambah koin ke saldo utama (coin_wallets) + catat transaksi. Mengembalikan jumlah yang dikreditkan (0 = ditolak/duplikat).
-- p_capped = true: dihitung ke batas harian 60 Coins (misi harian). Streak dan achievement tidak dibatasi.
create or replace function public.rx__credit(p_uid uuid, p_day date, p_source text, p_amount int, p_label text, p_capped boolean)
returns int
language plpgsql security definer set search_path = public as $$
declare
  bal int;
  used int;
begin
  if p_amount is null or p_amount < 1 then return 0; end if;
  if p_capped then
    select coalesce(sum(amount), 0) into used from public.rx_reward_log
     where user_id = p_uid and day = p_day
       and source in ('login','tools3','ai','game','finish','win','daily_all');
    if used + p_amount > 60 then return 0; end if;
  end if;
  insert into public.rx_reward_log (user_id, day, source, amount, label)
  values (p_uid, p_day, p_source, p_amount, p_label)
  on conflict (user_id, day, source) do nothing;
  if not found then return 0; end if;
  insert into public.coin_wallets (user_id, coins) values (p_uid, p_amount)
  on conflict (user_id) do update set coins = public.coin_wallets.coins + p_amount
  returning coins into bal;
  update public.rx_reward_log set balance_after = bal
   where user_id = p_uid and day = p_day and source = p_source;
  return p_amount;
end $$;

create or replace function public.rx__metric(p_uid uuid, p_metric text)
returns int
language plpgsql security definer set search_path = public as $$
declare v int := 0;
begin
  if p_metric = 'checkin_days' then select coalesce(total_days,0) into v from public.rx_streaks where user_id = p_uid;
  elsif p_metric = 'best_day' then select coalesce(best_day,0) into v from public.rx_streaks where user_id = p_uid;
  elsif p_metric = 'cycles'   then select coalesce(cycles,0)   into v from public.rx_streaks where user_id = p_uid;
  elsif p_metric = 'tools'    then select count(distinct ref) into v from public.rx_activity_log where user_id = p_uid and kind = 'tool';
  elsif p_metric = 'games'    then select count(distinct ref) into v from public.rx_activity_log where user_id = p_uid and kind = 'game';
  elsif p_metric = 'ai_days'  then select count(distinct day) into v from public.rx_activity_log where user_id = p_uid and kind = 'ai';
  elsif p_metric = 'finish'   then select count(*) into v from public.rx_activity_log where user_id = p_uid and kind = 'finish';
  elsif p_metric = 'wins'     then select count(*) into v from public.rx_activity_log where user_id = p_uid and kind = 'win';
  end if;
  return coalesce(v, 0);
end $$;

-- Buka achievement yang sudah memenuhi syarat dan kreditkan hadiahnya. Mengembalikan array award baru.
create or replace function public.rx__check_ach(p_uid uuid, p_day date)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  a record; aw jsonb := '[]'::jsonb; got int;
begin
  for a in
    select * from public.rx_achievements x
     where not exists (select 1 from public.rx_achievement_unlocks u where u.user_id = p_uid and u.ach_id = x.id)
     order by x.sort
  loop
    if public.rx__metric(p_uid, a.metric) >= a.target then
      insert into public.rx_achievement_unlocks (user_id, ach_id) values (p_uid, a.id) on conflict do nothing;
      if found then
        got := public.rx__credit(p_uid, p_day, 'ach:' || a.id, a.reward, 'Achievement: ' || a.title, false);
        aw := aw || jsonb_build_array(jsonb_build_object('source','ach:'||a.id,'amount',got,'label','Achievement: '||a.title,'kind','achievement'));
      end if;
    end if;
  end loop;
  return aw;
end $$;

-- Status lengkap untuk UI
create or replace function public.rx__state(p_uid uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  today date := public.rx__today();
  st public.rx_streaks%rowtype;
  eff int := 0; claimed boolean := false; nxt int; m int;
  n_tools int; has_login boolean; has_ai boolean; has_game boolean; has_fin boolean; has_win boolean;
  earned int; bal int; ach jsonb; miss jsonb; all_done boolean; bonus_done boolean;
begin
  select * into st from public.rx_streaks where user_id = p_uid;
  if found and st.last_claim is not null then
    if st.last_claim >= today then eff := st.streak_day; claimed := true;
    elsif st.last_claim = today - 1 then eff := st.streak_day;
    else eff := 0; end if;
  end if;
  if claimed then nxt := eff; else nxt := eff + 1; end if;
  m := case when claimed then eff + 1 else nxt end;
  while public.rx__streak_bonus(m) = 0 and m < eff + 400 loop m := m + 1; end loop;

  select count(distinct ref) into n_tools from public.rx_activity_log where user_id = p_uid and day = today and kind = 'tool';
  select exists(select 1 from public.rx_activity_log where user_id = p_uid and day = today and kind = 'login')  into has_login;
  select exists(select 1 from public.rx_activity_log where user_id = p_uid and day = today and kind = 'ai')     into has_ai;
  select exists(select 1 from public.rx_activity_log where user_id = p_uid and day = today and kind = 'game')   into has_game;
  select exists(select 1 from public.rx_activity_log where user_id = p_uid and day = today and kind = 'finish') into has_fin;
  select exists(select 1 from public.rx_activity_log where user_id = p_uid and day = today and kind = 'win')    into has_win;
  all_done := has_login and n_tools >= 3 and has_ai and has_game and has_fin;
  select exists(select 1 from public.rx_reward_log where user_id = p_uid and day = today and source = 'daily_all') into bonus_done;

  select coalesce(sum(amount), 0) into earned from public.rx_reward_log
   where user_id = p_uid and day = today and source in ('login','tools3','ai','game','finish','win','daily_all');
  select coalesce(coins, 0) into bal from public.coin_wallets where user_id = p_uid;

  miss := jsonb_build_array(
    jsonb_build_object('id','login','title','Login harian','cur',case when has_login then 1 else 0 end,'max',1,'reward',5),
    jsonb_build_object('id','tools','title','Buka 3 tools','cur',least(n_tools,3),'max',3,'reward',5),
    jsonb_build_object('id','ai','title','Gunakan fitur AI','cur',case when has_ai then 1 else 0 end,'max',1,'reward',5),
    jsonb_build_object('id','game','title','Bermain game','cur',case when has_game then 1 else 0 end,'max',1,'reward',5),
    jsonb_build_object('id','finish','title','Selesaikan pertandingan','cur',case when has_fin then 1 else 0 end,'max',1,'reward',5),
    jsonb_build_object('id','win','title','Menangkan pertandingan (bonus)','cur',case when has_win then 1 else 0 end,'max',1,'reward',5,'bonus',true)
  );

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', x.id, 'title', x.title, 'descr', x.descr, 'tier', x.tier, 'reward', x.reward, 'target', x.target,
           'cur', least(public.rx__metric(p_uid, x.metric), x.target),
           'unlocked', exists(select 1 from public.rx_achievement_unlocks u where u.user_id = p_uid and u.ach_id = x.id)
         ) order by x.sort), '[]'::jsonb)
    into ach from public.rx_achievements x;

  return jsonb_build_object(
    'today', today,
    'streak_day', eff,
    'claimed_today', claimed,
    'next_day', nxt,
    'today_reward', public.rx__streak_reward(nxt),
    'today_bonus', public.rx__streak_bonus(nxt),
    'next_milestone', jsonb_build_object('day', m, 'bonus', public.rx__streak_bonus(m)),
    'best_day', coalesce(st.best_day, 0),
    'total_days', coalesce(st.total_days, 0),
    'cycles', coalesce(st.cycles, 0),
    'missions', miss,
    'all_done', all_done,
    'all_bonus_claimed', bonus_done,
    'all_bonus', 10,
    'earned_today', earned,
    'daily_cap', 60,
    'achievements', ach,
    'balance', coalesce(bal, 0)
  );
end $$;

-- ---------- Fungsi publik (dipanggil aplikasi) ----------
-- Check-in harian: klaim streak (tanpa batas hari) + bonus milestone + misi login. Otomatis, sekali per hari.
create or replace function public.rx_checkin()
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  today date := public.rx__today();
  st public.rx_streaks%rowtype;
  nxt int; got int; bon int; aw jsonb := '[]'::jsonb; ins int;
begin
  if uid is null then raise exception 'Belum masuk'; end if;
  perform pg_advisory_xact_lock(hashtextextended('rx:' || uid::text, 7));

  insert into public.rx_streaks (user_id) values (uid) on conflict (user_id) do nothing;
  select * into st from public.rx_streaks where user_id = uid for update;

  if st.last_claim is null or st.last_claim < today then
    if st.last_claim = today - 1 and st.streak_day >= 1 then
      nxt := st.streak_day + 1;
    else
      nxt := 1;
    end if;
    update public.rx_streaks
       set streak_day = nxt, last_claim = today,
           best_day = greatest(best_day, nxt), total_days = total_days + 1, updated_at = now()
     where user_id = uid;
    got := public.rx__credit(uid, today, 'streak', public.rx__streak_reward(nxt), 'Daily Streak hari ke-' || nxt, false);
    if got > 0 then
      aw := aw || jsonb_build_array(jsonb_build_object('source','streak','amount',got,'label','Daily Streak hari ke-' || nxt,'kind','streak','day',nxt));
    end if;
    bon := public.rx__streak_bonus(nxt);
    if bon > 0 then
      got := public.rx__credit(uid, today, 'streak_bonus', bon, 'Bonus milestone hari ke-' || nxt, false);
      if got > 0 then
        aw := aw || jsonb_build_array(jsonb_build_object('source','streak_bonus','amount',got,'label','Bonus milestone hari ke-' || nxt,'kind','milestone','day',nxt));
      end if;
    end if;
  end if;

  insert into public.rx_activity_log (user_id, day, kind, ref) values (uid, today, 'login', 'app') on conflict do nothing;
  get diagnostics ins = row_count;
  if ins > 0 then
    got := public.rx__credit(uid, today, 'login', 5, 'Login harian', true);
    if got > 0 then aw := aw || jsonb_build_array(jsonb_build_object('source','login','amount',got,'label','Login harian','kind','mission')); end if;
  end if;

  aw := aw || public.rx__check_ach(uid, today);
  return jsonb_build_object('awards', aw, 'state', public.rx__state(uid));
end $$;

-- Lapor aktivitas. kind: tool | ai | game | finish | win. ref = pengenal (id tool, id game, id pertandingan).
-- Server menolak duplikat, membatasi jumlah laporan, dan memberi hadiah otomatis bila syarat terpenuhi.
create or replace function public.rx_activity(p_kind text, p_ref text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  today date := public.rx__today();
  k text := lower(coalesce(p_kind, ''));
  r text := left(btrim(coalesce(p_ref, 'x')), 64);
  ins int; cnt int; n_tools int; got int; aw jsonb := '[]'::jsonb;
  d_login boolean; d_ai boolean; d_game boolean; d_fin boolean;
begin
  if uid is null then raise exception 'Belum masuk'; end if;
  if k not in ('tool','ai','game','finish','win') then raise exception 'Jenis aktivitas tidak valid'; end if;
  if r = '' then r := 'x'; end if;
  perform pg_advisory_xact_lock(hashtextextended('rx:' || uid::text, 7));

  select count(*) into cnt from public.rx_activity_log where user_id = uid and day = today;
  if cnt >= 300 then
    return jsonb_build_object('awards', '[]'::jsonb, 'state', public.rx__state(uid), 'ignored', 'limit');
  end if;

  -- kemenangan hanya sah bila pertandingan yang sama sudah tercatat selesai
  if k = 'win' and not exists (select 1 from public.rx_activity_log where user_id = uid and day = today and kind = 'finish' and ref = r) then
    return jsonb_build_object('awards', '[]'::jsonb, 'state', public.rx__state(uid), 'ignored', 'no-finish');
  end if;

  insert into public.rx_activity_log (user_id, day, kind, ref) values (uid, today, k, r) on conflict do nothing;
  get diagnostics ins = row_count;

  if ins > 0 then
    if k = 'tool' then
      select count(distinct ref) into n_tools from public.rx_activity_log where user_id = uid and day = today and kind = 'tool';
      if n_tools >= 3 then
        got := public.rx__credit(uid, today, 'tools3', 5, 'Membuka 3 tools', true);
        if got > 0 then aw := aw || jsonb_build_array(jsonb_build_object('source','tools3','amount',got,'label','Membuka 3 tools','kind','mission')); end if;
      end if;
    elsif k = 'ai' then
      got := public.rx__credit(uid, today, 'ai', 5, 'Menggunakan fitur AI', true);
      if got > 0 then aw := aw || jsonb_build_array(jsonb_build_object('source','ai','amount',got,'label','Menggunakan fitur AI','kind','mission')); end if;
    elsif k = 'game' then
      got := public.rx__credit(uid, today, 'game', 5, 'Bermain game', true);
      if got > 0 then aw := aw || jsonb_build_array(jsonb_build_object('source','game','amount',got,'label','Bermain game','kind','mission')); end if;
    elsif k = 'finish' then
      got := public.rx__credit(uid, today, 'finish', 5, 'Menyelesaikan pertandingan', true);
      if got > 0 then aw := aw || jsonb_build_array(jsonb_build_object('source','finish','amount',got,'label','Menyelesaikan pertandingan','kind','mission')); end if;
    elsif k = 'win' then
      got := public.rx__credit(uid, today, 'win', 5, 'Memenangkan pertandingan', true);
      if got > 0 then aw := aw || jsonb_build_array(jsonb_build_object('source','win','amount',got,'label','Memenangkan pertandingan','kind','mission')); end if;
    end if;

    -- bonus: seluruh misi harian selesai (login, 3 tools, AI, game, selesaikan pertandingan)
    select count(distinct ref) into n_tools from public.rx_activity_log where user_id = uid and day = today and kind = 'tool';
    select exists(select 1 from public.rx_activity_log where user_id = uid and day = today and kind = 'login')  into d_login;
    select exists(select 1 from public.rx_activity_log where user_id = uid and day = today and kind = 'ai')     into d_ai;
    select exists(select 1 from public.rx_activity_log where user_id = uid and day = today and kind = 'game')   into d_game;
    select exists(select 1 from public.rx_activity_log where user_id = uid and day = today and kind = 'finish') into d_fin;
    if d_login and n_tools >= 3 and d_ai and d_game and d_fin then
      got := public.rx__credit(uid, today, 'daily_all', 10, 'Bonus semua misi harian', true);
      if got > 0 then aw := aw || jsonb_build_array(jsonb_build_object('source','daily_all','amount',got,'label','Bonus semua misi harian','kind','bonus')); end if;
    end if;

    aw := aw || public.rx__check_ach(uid, today);
  end if;

  return jsonb_build_object('awards', aw, 'state', public.rx__state(uid));
end $$;

create or replace function public.rx_state()
returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Belum masuk'; end if;
  return public.rx__state(uid);
end $$;

-- Riwayat transaksi Coins dari sistem ini
create or replace function public.rx_history(p_limit int default 30)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Belum masuk'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('source', source, 'amount', amount, 'label', label, 'day', day, 'at', created_at, 'balance_after', balance_after) order by id desc)
      from (select * from public.rx_reward_log where user_id = uid order by id desc limit least(greatest(coalesce(p_limit,30),1),100)) t
  ), '[]'::jsonb);
end $$;

-- ---------- Hak akses ----------
revoke all on function public.rx__today() from public, anon, authenticated;
revoke all on function public.rx__streak_reward(int) from public, anon, authenticated;
revoke all on function public.rx__streak_bonus(int) from public, anon, authenticated;
revoke all on function public.rx__credit(uuid, date, text, int, text, boolean) from public, anon, authenticated;
revoke all on function public.rx__metric(uuid, text) from public, anon, authenticated;
revoke all on function public.rx__check_ach(uuid, date) from public, anon, authenticated;
revoke all on function public.rx__state(uuid) from public, anon, authenticated;
revoke all on function public.rx_checkin() from public, anon;
revoke all on function public.rx_activity(text, text) from public, anon;
revoke all on function public.rx_state() from public, anon;
revoke all on function public.rx_history(int) from public, anon;
grant execute on function public.rx_checkin() to authenticated;
grant execute on function public.rx_activity(text, text) to authenticated;
grant execute on function public.rx_state() to authenticated;
grant execute on function public.rx_history(int) to authenticated;
