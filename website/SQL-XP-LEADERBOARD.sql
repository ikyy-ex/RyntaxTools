-- RyntaxTools: simpan XP tiap akun agar Leaderboard menampilkan level yang sama dengan Profil.
-- Jalankan sekali di Supabase > SQL Editor.
alter table public.profiles add column if not exists xp int not null default 0;

create or replace function public.xp_sync(p_xp int)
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
  update public.profiles
     set xp = greatest(xp, least(greatest(coalesce(p_xp, 0), 0), 1000000))
   where id = uid
   returning xp into total;
  return coalesce(total, 0);
end $$;
revoke all on function public.xp_sync(int) from public, anon;
grant execute on function public.xp_sync(int) to authenticated;
