-- Sinkron Pustaka Ryntax Music (Lagu Disukai, Playlist, Riwayat, lagu terakhir) per akun.
-- Jalankan sekali di Supabase > SQL Editor. Aman dijalankan ulang.
-- Hanya menyimpan metadata lagu (judul, artis, id). File audio tetap di S3/R2.

create table if not exists public.music_library (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint music_library_size check (pg_column_size(data) <= 1048576) -- batas 1 MB per akun
);

alter table public.music_library enable row level security;

drop policy if exists "music_library_select_own" on public.music_library;
drop policy if exists "music_library_insert_own" on public.music_library;
drop policy if exists "music_library_update_own" on public.music_library;
drop policy if exists "music_library_delete_own" on public.music_library;

create policy "music_library_select_own" on public.music_library
  for select to authenticated using (auth.uid() = user_id);
create policy "music_library_insert_own" on public.music_library
  for insert to authenticated with check (auth.uid() = user_id);
create policy "music_library_update_own" on public.music_library
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "music_library_delete_own" on public.music_library
  for delete to authenticated using (auth.uid() = user_id);

revoke all on public.music_library from anon;
grant select, insert, update, delete on public.music_library to authenticated;
