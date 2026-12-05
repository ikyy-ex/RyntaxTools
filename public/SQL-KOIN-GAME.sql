-- RyntaxTools: koin dari bermain game (jalankan sekali di Supabase > SQL Editor)
-- Saldo koin tetap satu: tabel coin_wallets (sama dengan Toko Koin).
create or replace function public.coin_game_reward(p_amount int)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  total int;
begin
  if uid is null then raise exception 'Belum masuk'; end if;
  if p_amount is null or p_amount < 1 or p_amount > 5 then raise exception 'Jumlah koin tidak valid'; end if;
  insert into public.coin_wallets (user_id, coins) values (uid, p_amount)
  on conflict (user_id) do update set coins = public.coin_wallets.coins + p_amount
  returning coins into total;
  return total;
end $$;
revoke all on function public.coin_game_reward(int) from public, anon;
grant execute on function public.coin_game_reward(int) to authenticated;
