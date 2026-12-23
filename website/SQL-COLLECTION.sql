-- Collection per akun: Tools & Game favorit, skin game, dan daftar lagu yang diunduh.
-- Jalankan sekali di Supabase > SQL Editor. Aman dijalankan ulang.
-- Catatan: Lagu Disukai & Playlist memakai tabel music_library (SQL-MUSIC-LIBRARY.sql),
--          barang yang dibeli memakai tabel user_items (SQL-TOKO-ITEMS.sql). Keduanya sudah per akun.
--          File audio unduhan tetap di perangkat; yang disinkronkan hanya daftarnya (metadata).

create table if not exists public.rx_collection (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint rx_collection_size check (pg_column_size(data) <= 524288) -- batas 512 KB per akun
);

alter table public.rx_collection enable row level security;

drop policy if exists "rx_collection_select_own" on public.rx_collection;
drop policy if exists "rx_collection_insert_own" on public.rx_collection;
drop policy if exists "rx_collection_update_own" on public.rx_collection;
drop policy if exists "rx_collection_delete_own" on public.rx_collection;

create policy "rx_collection_select_own" on public.rx_collection
  for select to authenticated using (auth.uid() = user_id);
create policy "rx_collection_insert_own" on public.rx_collection
  for insert to authenticated with check (auth.uid() = user_id);
create policy "rx_collection_update_own" on public.rx_collection
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "rx_collection_delete_own" on public.rx_collection
  for delete to authenticated using (auth.uid() = user_id);

revoke all on public.rx_collection from anon;
grant select, insert, update, delete on public.rx_collection to authenticated;
