-- =====================================================================
-- RYNTAX: PERBAIKAN BIO TIDAK MUNCUL DI PROFIL PUBLIK
-- Jalankan SEKALI di Supabase > SQL Editor (aman diulang).
-- Memastikan tabel/kolom bio ada dan menambah rx_bio_save() agar bio
-- tersimpan di server walau tabel user_avatars belum punya kebijakan tulis.
-- =====================================================================

create table if not exists public.user_avatars (
  user_id uuid primary key references auth.users(id) on delete cascade,
  avatar  text,
  bio     text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.user_avatars add column if not exists bio text not null default '';
alter table public.user_avatars add column if not exists updated_at timestamptz not null default now();
do $$ begin
  alter table public.user_avatars alter column avatar drop not null;
exception when others then null; end $$;

create or replace function public.rx_bio_save(p_bio text) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); b text := left(trim(coalesce(p_bio, '')), 300);
begin
  if uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  insert into user_avatars (user_id, bio, updated_at) values (uid, b, now())
    on conflict (user_id) do update set bio = excluded.bio, updated_at = now();
  return true;
end $$;
revoke all on function public.rx_bio_save(text) from public, anon;
grant execute on function public.rx_bio_save(text) to authenticated;
