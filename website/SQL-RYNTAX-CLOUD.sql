-- =====================================================================
-- RYNTAX CLOUD — jalankan SEKALI di Supabase > SQL Editor > New query > Run
-- Membuat: bucket privat "cloud", tabel folder & file, kebijakan akses (RLS),
-- dan kuota 50 MB per pengguna. Setiap pengguna hanya bisa melihat miliknya sendiri.
-- Aman dijalankan ulang.
-- =====================================================================

-- 1) Bucket privat (maks 8 MB per file)
insert into storage.buckets (id, name, public, file_size_limit)
values ('cloud', 'cloud', false, 8388608)
on conflict (id) do update set public = false, file_size_limit = 8388608;

-- 2) Tabel
create table if not exists public.cloud_folders (
  id        text primary key,
  owner     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name      text not null check (char_length(name) between 1 and 120),
  parent_id text,
  at        bigint not null default (extract(epoch from now()) * 1000)::bigint
);

create table if not exists public.cloud_files (
  id        text primary key,
  owner     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name      text not null check (char_length(name) between 1 and 255),
  type      text not null default '',
  size      bigint not null check (size >= 0 and size <= 8388608),
  folder_id text,
  path      text not null,
  at        bigint not null default (extract(epoch from now()) * 1000)::bigint
);

create index if not exists cloud_folders_owner_idx on public.cloud_folders (owner);
create index if not exists cloud_files_owner_idx   on public.cloud_files (owner);

-- 3) RLS tabel: hanya pemilik
alter table public.cloud_folders enable row level security;
alter table public.cloud_files   enable row level security;

drop policy if exists cloud_folders_own on public.cloud_folders;
create policy cloud_folders_own on public.cloud_folders
  for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());

drop policy if exists cloud_files_own on public.cloud_files;
create policy cloud_files_own on public.cloud_files
  for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());

-- 4) Kuota 50 MB per pengguna (ditegakkan di server)
create or replace function public.cloud_check_quota() returns trigger
language plpgsql security definer set search_path = public as $$
declare used bigint;
begin
  select coalesce(sum(size), 0) into used from public.cloud_files where owner = new.owner;
  if used + new.size > 52428800 then
    raise exception 'Kuota Cloud 50 MB penuh';
  end if;
  return new;
end $$;

drop trigger if exists cloud_quota on public.cloud_files;
create trigger cloud_quota before insert on public.cloud_files
  for each row execute function public.cloud_check_quota();

-- 5) RLS Storage: pengguna hanya mengakses folder <user-id>/ miliknya
drop policy if exists cloud_obj_select on storage.objects;
create policy cloud_obj_select on storage.objects for select to authenticated
  using (bucket_id = 'cloud' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists cloud_obj_insert on storage.objects;
create policy cloud_obj_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'cloud' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists cloud_obj_update on storage.objects;
create policy cloud_obj_update on storage.objects for update to authenticated
  using (bucket_id = 'cloud' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists cloud_obj_delete on storage.objects;
create policy cloud_obj_delete on storage.objects for delete to authenticated
  using (bucket_id = 'cloud' and (storage.foldername(name))[1] = auth.uid()::text);
