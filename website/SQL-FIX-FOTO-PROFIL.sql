-- =====================================================================
-- RYNTAX: FOTO PROFIL TIDAK MUNCUL DI GLOBAL CHAT / LEADERBOARD / PROFIL PUBLIK
-- Penyebab: tabel user_avatars belum punya kebijakan (RLS policy) baca & tulis,
-- sehingga foto tidak tersimpan di server dan tidak bisa dibaca akun lain.
-- Jalankan SEKALI di Supabase > SQL Editor (aman diulang).
-- Setelah itu, buka Community Center sekali di tiap akun agar fotonya terkirim.
-- =====================================================================

create table if not exists public.user_avatars (
  user_id uuid primary key references auth.users(id) on delete cascade,
  avatar  text,
  bio     text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.user_avatars add column if not exists avatar text;
alter table public.user_avatars add column if not exists bio text not null default '';
alter table public.user_avatars add column if not exists updated_at timestamptz not null default now();
do $$ begin
  alter table public.user_avatars alter column avatar drop not null;
exception when others then null; end $$;

alter table public.user_avatars enable row level security;

drop policy if exists "avatar_read_auth"  on public.user_avatars;
drop policy if exists "avatar_insert_own" on public.user_avatars;
drop policy if exists "avatar_update_own" on public.user_avatars;

create policy "avatar_read_auth"  on public.user_avatars for select to authenticated using (true);
create policy "avatar_insert_own" on public.user_avatars for insert to authenticated with check (auth.uid() = user_id);
create policy "avatar_update_own" on public.user_avatars for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update on public.user_avatars to authenticated;

-- Simpan foto lewat fungsi server (tidak bergantung pada kebijakan tabel)
create or replace function public.rx_avatar_save(p_avatar text) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if p_avatar is not null and p_avatar !~ '^(data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+|https://[^\s"''<>`\\]+)$' then
    raise exception 'INVALID_AVATAR';
  end if;
  insert into user_avatars (user_id, avatar, updated_at) values (uid, p_avatar, now())
    on conflict (user_id) do update set avatar = excluded.avatar, updated_at = now();
  return true;
end $$;
revoke all on function public.rx_avatar_save(text) from public, anon;
grant execute on function public.rx_avatar_save(text) to authenticated;

-- Baca foto banyak akun sekaligus (cadangan bila tabel tidak bisa dibaca langsung)
create or replace function public.rx_avatars_get(p_ids uuid[]) returns table(user_id uuid, avatar text)
language sql security definer stable set search_path = public as $$
  select ua.user_id, ua.avatar from user_avatars ua
  where ua.user_id = any(p_ids) and ua.avatar is not null and auth.uid() is not null;
$$;
revoke all on function public.rx_avatars_get(uuid[]) from public, anon;
grant execute on function public.rx_avatars_get(uuid[]) to authenticated;
