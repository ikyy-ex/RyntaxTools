-- RyntaxTools: koin dari bermain game + BATAS HARIAN (jalankan sekali di Supabase > SQL Editor)
-- Saldo koin tetap satu: tabel coin_wallets (sama dengan Toko Koin).
-- Batas harian dihitung di server (reset 00:00 WIB) sehingga tidak bisa dilewati lewat client.
-- Ubah angka 50 di bawah bila ingin batas lain, dan samakan dengan COIN_DAILY_CAP di public/js/fitur.js.

create table if not exists public.coin_game_daily (
  user_id uuid not null,
  day date not null,
  earned int not null default 0,
  primary key (user_id, day)
);
alter table public.coin_game_daily enable row level security;
-- Tanpa policy: tabel hanya disentuh oleh fungsi security definer di bawah.

create or replace function public.coin_game_reward(p_amount int)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  cap constant int := 50;
  today date := (now() at time zone 'Asia/Jakarta')::date;
  got int;
  grant_n int;
  total int;
begin
  if uid is null then raise exception 'Belum masuk'; end if;
  if p_amount is null or p_amount < 1 or p_amount > 5 then raise exception 'Jumlah koin tidak valid'; end if;

  insert into public.coin_game_daily (user_id, day, earned) values (uid, today, 0)
  on conflict (user_id, day) do nothing;
  select earned into got from public.coin_game_daily where user_id = uid and day = today for update;

  grant_n := least(p_amount, greatest(0, cap - got));
  if grant_n > 0 then
    update public.coin_game_daily set earned = got + grant_n where user_id = uid and day = today;
    insert into public.coin_wallets (user_id, coins) values (uid, grant_n)
    on conflict (user_id) do update set coins = public.coin_wallets.coins + grant_n;
  end if;

  select coins into total from public.coin_wallets where user_id = uid;
  return coalesce(total, 0);
end $$;
revoke all on function public.coin_game_reward(int) from public, anon;
grant execute on function public.coin_game_reward(int) to authenticated;

-- Berapa koin dari game yang sudah didapat hari ini (untuk sinkron antar perangkat)
create or replace function public.coin_game_today()
returns int
language sql
security definer
set search_path = public
stable
as $$
  select coalesce((select earned from public.coin_game_daily
                   where user_id = auth.uid() and day = (now() at time zone 'Asia/Jakarta')::date), 0);
$$;
revoke all on function public.coin_game_today() from public, anon;
grant execute on function public.coin_game_today() to authenticated;
