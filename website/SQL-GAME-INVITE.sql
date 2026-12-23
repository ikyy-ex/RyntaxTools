-- RyntaxTools: undang teman ke room game (jalankan sekali di Supabase > SQL Editor)
-- Hanya pengguna yang sudah berteman (community_friend_requests.status = 'accepted') yang bisa saling mengundang.
create table if not exists public.game_invites (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null default auth.uid(),
  receiver_id uuid not null,
  game text not null,
  game_name text not null default '',
  code text not null,
  sender_name text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists game_invites_receiver_idx on public.game_invites (receiver_id, created_at desc);
alter table public.game_invites enable row level security;

drop policy if exists game_invites_insert on public.game_invites;
create policy game_invites_insert on public.game_invites for insert to authenticated
with check (
  sender_id = auth.uid()
  and exists (
    select 1 from public.community_friend_requests f
    where f.status = 'accepted'
      and ((f.sender_id = auth.uid() and f.receiver_id = game_invites.receiver_id)
        or (f.receiver_id = auth.uid() and f.sender_id = game_invites.receiver_id))
  )
);

drop policy if exists game_invites_select on public.game_invites;
create policy game_invites_select on public.game_invites for select to authenticated
using (receiver_id = auth.uid() or sender_id = auth.uid());

drop policy if exists game_invites_delete on public.game_invites;
create policy game_invites_delete on public.game_invites for delete to authenticated
using (receiver_id = auth.uid() or sender_id = auth.uid());

-- Agar undangan sampai langsung (Realtime)
do $$ begin
  alter publication supabase_realtime add table public.game_invites;
exception when duplicate_object then null; end $$;
