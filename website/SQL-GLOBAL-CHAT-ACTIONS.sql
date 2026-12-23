-- Fitur menu pesan Global Chat (Balas, Laporkan, Blokir). Jalankan sekali di Supabase > SQL Editor.

-- 1) Balas pesan: simpan kutipan pesan yang dibalas
alter table public.community_messages
  add column if not exists reply_name text,
  add column if not exists reply_body text;

-- 2) Blokir pengguna
create table if not exists public.community_blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);
alter table public.community_blocks enable row level security;
drop policy if exists "Blocks read own" on public.community_blocks;
create policy "Blocks read own" on public.community_blocks for select to authenticated using (auth.uid() = blocker_id);
drop policy if exists "Blocks insert own" on public.community_blocks;
create policy "Blocks insert own" on public.community_blocks for insert to authenticated with check (auth.uid() = blocker_id and blocked_id <> auth.uid());
drop policy if exists "Blocks delete own" on public.community_blocks;
create policy "Blocks delete own" on public.community_blocks for delete to authenticated using (auth.uid() = blocker_id);

-- 3) Laporan pesan (hanya bisa dikirim; dibaca admin lewat dashboard Supabase)
create table if not exists public.community_reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reported_id uuid,
  message_id text,
  content text,
  reason text,
  created_at timestamptz not null default now()
);
alter table public.community_reports enable row level security;
drop policy if exists "Reports insert own" on public.community_reports;
create policy "Reports insert own" on public.community_reports for insert to authenticated with check (auth.uid() = reporter_id);
