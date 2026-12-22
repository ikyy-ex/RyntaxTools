-- RyntaxTools: perbaikan fitur Teman (jalankan sekali di Supabase > SQL Editor)
-- Aman dijalankan berulang. Membuat tabel bila belum ada, lalu memasang izin (RLS):
--   kirim permintaan, lihat, terima/tolak (penerima), batalkan / hapus teman (kedua pihak), dan Realtime.
create table if not exists public.community_friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);
-- Beri nama FK sesuai yang dipakai aplikasi bila tabel lama dibuat tanpa nama tersebut
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'community_friend_requests_sender_id_fkey') then
    alter table public.community_friend_requests add constraint community_friend_requests_sender_id_fkey foreign key (sender_id) references public.profiles(id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'community_friend_requests_receiver_id_fkey') then
    alter table public.community_friend_requests add constraint community_friend_requests_receiver_id_fkey foreign key (receiver_id) references public.profiles(id) on delete cascade;
  end if;
end $$;

-- Satu hubungan per pasangan (dua arah), hapus duplikat lama dulu
delete from public.community_friend_requests a using public.community_friend_requests b
 where a.ctid < b.ctid and least(a.sender_id,a.receiver_id) = least(b.sender_id,b.receiver_id)
   and greatest(a.sender_id,a.receiver_id) = greatest(b.sender_id,b.receiver_id);
create unique index if not exists community_friend_pair_uq
  on public.community_friend_requests (least(sender_id, receiver_id), greatest(sender_id, receiver_id));

alter table public.community_friend_requests enable row level security;

drop policy if exists friend_select on public.community_friend_requests;
create policy friend_select on public.community_friend_requests for select to authenticated
  using (sender_id = auth.uid() or receiver_id = auth.uid());

drop policy if exists friend_insert on public.community_friend_requests;
create policy friend_insert on public.community_friend_requests for insert to authenticated
  with check (sender_id = auth.uid() and receiver_id <> auth.uid());

drop policy if exists friend_update on public.community_friend_requests;
create policy friend_update on public.community_friend_requests for update to authenticated
  using (receiver_id = auth.uid()) with check (receiver_id = auth.uid());

drop policy if exists friend_delete on public.community_friend_requests;
create policy friend_delete on public.community_friend_requests for delete to authenticated
  using (sender_id = auth.uid() or receiver_id = auth.uid());

-- Realtime: permintaan baru / diterima / teman dihapus langsung muncul
do $$ begin
  alter publication supabase_realtime add table public.community_friend_requests;
exception when duplicate_object then null; end $$;
