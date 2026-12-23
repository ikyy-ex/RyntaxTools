-- RYNTAX TOGETHER: dengar bareng + chat real-time (jalankan sekali di Supabase > SQL Editor; aman diulang).
-- Semua perubahan data lewat fungsi di bawah (SECURITY DEFINER), jadi aturan 50 orang, host, ruang privat,
-- dan "hanya lagu Google Drive" ditegakkan di server, bukan di browser.

create table if not exists public.together_profiles (
  user_id uuid primary key,
  name text not null default 'Pengguna',
  username text not null default '',
  avatar text not null default '',
  updated_at timestamptz not null default now()
);
create table if not exists public.together_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  host_id uuid not null,
  is_public boolean not null default true,
  track jsonb,
  playing boolean not null default false,
  position_ms bigint not null default 0,
  anchor_at timestamptz not null default now(),
  duration_ms bigint not null default 0,
  seq bigint not null default 0,   -- naik tiap ganti lagu
  rev bigint not null default 0,   -- naik tiap ada perubahan (pemicu Realtime)
  created_at timestamptz not null default now()
);
create table if not exists public.together_members (
  user_id uuid primary key,        -- satu orang hanya di satu ruangan
  room_id uuid not null references public.together_rooms(id) on delete cascade,
  joined_at timestamptz not null default clock_timestamp(),
  last_seen timestamptz not null default now()
);
create index if not exists together_members_room_idx on public.together_members (room_id, joined_at);
create table if not exists public.together_queue (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.together_rooms(id) on delete cascade,
  track jsonb not null
);
create index if not exists together_queue_room_idx on public.together_queue (room_id, id);
create table if not exists public.together_messages (
  id bigint generated always as identity primary key,
  room_id uuid references public.together_rooms(id) on delete cascade,  -- null = obrolan umum
  user_id uuid not null,
  body text not null,
  reply_name text,
  reply_body text,
  created_at timestamptz not null default now()
);
create index if not exists together_messages_room_idx on public.together_messages (room_id, id desc);
create table if not exists public.together_kicks (
  room_id uuid not null references public.together_rooms(id) on delete cascade,
  user_id uuid not null,
  primary key (room_id, user_id)
);
create table if not exists public.together_invites (
  id bigint generated always as identity primary key,
  sender_id uuid not null,
  receiver_id uuid not null,
  room_id uuid not null references public.together_rooms(id) on delete cascade,
  code text not null,
  room_name text not null,
  sender_name text not null,
  created_at timestamptz not null default now()
);
create index if not exists together_invites_rcv_idx on public.together_invites (receiver_id, id desc);

create or replace function public.together_is_member(p_room uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from together_members where room_id = p_room and user_id = auth.uid()) $$;

alter table public.together_profiles enable row level security;
alter table public.together_rooms    enable row level security;
alter table public.together_members  enable row level security;
alter table public.together_queue    enable row level security;
alter table public.together_messages enable row level security;
alter table public.together_kicks    enable row level security;
alter table public.together_invites  enable row level security;

revoke all on public.together_profiles, public.together_rooms, public.together_members, public.together_queue,
  public.together_messages, public.together_kicks, public.together_invites from anon, authenticated;
grant select on public.together_profiles, public.together_rooms, public.together_members, public.together_queue,
  public.together_messages, public.together_invites to authenticated;

drop policy if exists tg_prof_sel on public.together_profiles;
create policy tg_prof_sel on public.together_profiles for select to authenticated using (true);
drop policy if exists tg_room_sel on public.together_rooms;
create policy tg_room_sel on public.together_rooms for select to authenticated using (public.together_is_member(id));
drop policy if exists tg_mem_sel on public.together_members;
create policy tg_mem_sel on public.together_members for select to authenticated using (public.together_is_member(room_id));
drop policy if exists tg_q_sel on public.together_queue;
create policy tg_q_sel on public.together_queue for select to authenticated using (public.together_is_member(room_id));
drop policy if exists tg_msg_sel on public.together_messages;
create policy tg_msg_sel on public.together_messages for select to authenticated
  using (room_id is null or public.together_is_member(room_id));
drop policy if exists tg_inv_sel on public.together_invites;
create policy tg_inv_sel on public.together_invites for select to authenticated using (receiver_id = auth.uid());

-- ---------- Pembantu internal ----------
create or replace function public.together_uid() returns uuid language plpgsql stable set search_path = public as $$
begin if auth.uid() is null then raise exception 'LOGIN'; end if; return auth.uid(); end $$;

create or replace function public.together_ms() returns bigint language sql volatile as
$$ select (extract(epoch from clock_timestamp()) * 1000)::bigint $$;

-- Hanya kolom yang aman yang disimpan; id wajib lagu Koleksi Ryntax di S3 (s3:...).
create or replace function public.together_clean_track(p jsonb) returns jsonb language plpgsql stable set search_path = public as $$
declare n text;
begin
  if p is null or coalesce(p->>'id','') !~ '^s3:[A-Za-z0-9][A-Za-z0-9._-]{0,120}$' then raise exception 'BAD_TRACK'; end if;
  select name into n from together_profiles where user_id = auth.uid();
  return jsonb_build_object('id', p->>'id', 'title', left(coalesce(nullif(p->>'title',''),'Tanpa judul'),140),
    'artist', left(coalesce(p->>'artist',''),100), 'by', coalesce(n,'Pengguna'), 'by_id', auth.uid());
end $$;

-- Buang anggota yang hilang (> 90 dtk tanpa kabar), pindahkan host, hapus ruangan kosong.
create or replace function public.together_sweep(p_room uuid) returns void language plpgsql security definer set search_path = public as $$
declare r together_rooms; gone int; h uuid;
begin
  select * into r from together_rooms where id = p_room for update;
  if not found then return; end if;
  delete from together_members where room_id = p_room and last_seen < now() - interval '90 seconds';
  get diagnostics gone = row_count;
  select user_id into h from together_members where room_id = p_room order by (user_id = r.host_id) desc, joined_at limit 1;
  if h is null then delete from together_rooms where id = p_room; return; end if;
  if gone > 0 or h <> r.host_id then update together_rooms set host_id = h, rev = rev + 1 where id = p_room; end if;
end $$;

create or replace function public.together_state(p_room uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare r together_rooms;
begin
  perform together_uid();
  if not together_is_member(p_room) then raise exception 'NOT_MEMBER'; end if;
  select * into r from together_rooms where id = p_room;
  return jsonb_build_object(
    'room', jsonb_build_object('id', r.id, 'code', r.code, 'name', r.name, 'host_id', r.host_id, 'is_public', r.is_public,
      'track', r.track, 'playing', r.playing, 'position_ms', r.position_ms,
      'anchor_ms', (extract(epoch from r.anchor_at) * 1000)::bigint, 'duration_ms', r.duration_ms, 'seq', r.seq, 'rev', r.rev),
    'members', coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'name', coalesce(p.name,'Pengguna'),
        'username', coalesce(p.username,''), 'avatar', coalesce(p.avatar,'')) order by (m.user_id = r.host_id) desc, m.joined_at)
      from together_members m left join together_profiles p on p.user_id = m.user_id where m.room_id = p_room), '[]'::jsonb),
    'queue', coalesce((select jsonb_agg(jsonb_build_object('qid', q.id, 'track', q.track) order by q.id)
      from together_queue q where q.room_id = p_room), '[]'::jsonb),
    'server_ms', together_ms());
end $$;

-- ---------- API ----------
create or replace function public.together_hello(p_name text, p_username text, p_avatar text) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := together_uid(); a text := coalesce(p_avatar,'');
begin
  if length(a) > 20000 or a !~ '^(https://[^"''<> ]+|data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+)$' then a := ''; end if;
  insert into together_profiles(user_id, name, username, avatar, updated_at)
  values (u, left(coalesce(nullif(btrim(p_name),''),'Pengguna'),40), left(coalesce(p_username,''),24), a, now())
  on conflict (user_id) do update set name = excluded.name, username = excluded.username,
    avatar = case when excluded.avatar = '' then together_profiles.avatar else excluded.avatar end, updated_at = now();
end $$;

create or replace function public.together_leave() returns void language plpgsql security definer set search_path = public as $$
declare u uuid := together_uid(); rid uuid;
begin
  select room_id into rid from together_members where user_id = u;
  if rid is null then return; end if;
  perform 1 from together_rooms where id = rid for update;
  delete from together_members where user_id = u;
  update together_rooms set rev = rev + 1 where id = rid;
  perform together_sweep(rid);
end $$;

create or replace function public.together_create(p_name text, p_public boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := together_uid(); rid uuid; c text; i int := 0;
  abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  perform together_leave();
  loop
    select string_agg(substr(abc, 1 + floor(random() * length(abc))::int, 1), '') into c from generate_series(1,6);
    begin
      insert into together_rooms(code, name, host_id, is_public)
      values (c, left(coalesce(nullif(btrim(p_name),''),'Ruang musik'),50), u, coalesce(p_public,true)) returning id into rid;
      exit;
    exception when unique_violation then i := i + 1; if i > 8 then raise; end if;
    end;
  end loop;
  insert into together_members(user_id, room_id) values (u, rid);
  return together_state(rid);
end $$;

-- Gabung pakai kode (publik/privat) atau id (hanya ruang publik). Maksimal 50 orang.
create or replace function public.together_join(p_code text default null, p_room uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := together_uid(); rid uuid;
begin
  if p_code is not null then select id into rid from together_rooms where code = upper(btrim(p_code));
  else select id into rid from together_rooms where id = p_room and (is_public or together_is_member(id)); end if;
  if rid is null then raise exception 'NO_ROOM'; end if;
  perform together_sweep(rid);
  if together_is_member(rid) then
    update together_members set last_seen = now() where user_id = u;
    return together_state(rid);
  end if;
  if exists(select 1 from together_kicks where room_id = rid and user_id = u) then raise exception 'KICKED'; end if;
  perform together_leave();
  perform 1 from together_rooms where id = rid for update;   -- antre per ruangan: batas 50 tidak bisa diterobos
  if not found then raise exception 'NO_ROOM'; end if;
  if (select count(*) from together_members where room_id = rid) >= 50 then raise exception 'ROOM_FULL'; end if;
  insert into together_members(user_id, room_id) values (u, rid);
  update together_rooms set rev = rev + 1 where id = rid;
  return together_state(rid);
end $$;

create or replace function public.together_mine() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := together_uid(); rid uuid;
begin
  select room_id into rid from together_members where user_id = u and last_seen > now() - interval '90 seconds';
  if rid is null then return null; end if;
  update together_members set last_seen = now() where user_id = u;
  return together_state(rid);
end $$;

create or replace function public.together_ping(p_room uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := together_uid(); v bigint;
begin
  update together_members set last_seen = now() where user_id = u and room_id = p_room;
  if not found then return jsonb_build_object('member', false); end if;
  perform together_sweep(p_room);
  select rev into v from together_rooms where id = p_room;
  return jsonb_build_object('member', true, 'rev', v, 'server_ms', together_ms());
end $$;

create or replace function public.together_list() returns jsonb language plpgsql security definer set search_path = public as $$
declare x record;
begin
  perform together_uid();
  for x in select distinct room_id from together_members where last_seen < now() - interval '90 seconds' loop
    perform together_sweep(x.room_id);
  end loop;
  return coalesce((select jsonb_agg(t order by t.listeners desc, t.created_at desc) from (
    select r.id, r.name, r.track->>'id' as track_id, coalesce(p.username,'') as username, coalesce(p.name,'Pengguna') as host_name,
      (select count(*) from together_members m where m.room_id = r.id) as listeners, r.created_at
    from together_rooms r left join together_profiles p on p.user_id = r.host_id
    where r.is_public order by 6 desc, r.created_at desc limit 60) t), '[]'::jsonb);
end $$;

create or replace function public.together_add(p_room uuid, p_track jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r together_rooms; t jsonb;
begin
  perform together_uid();
  if not together_is_member(p_room) then raise exception 'NOT_MEMBER'; end if;
  t := together_clean_track(p_track);
  select * into r from together_rooms where id = p_room for update;
  if r.track is null then
    update together_rooms set track = t, playing = true, position_ms = 0, anchor_at = clock_timestamp(),
      duration_ms = 0, seq = seq + 1, rev = rev + 1 where id = p_room;
  else
    if (select count(*) from together_queue where room_id = p_room) >= 100 then raise exception 'QUEUE_FULL'; end if;
    if (select count(*) from together_queue where room_id = p_room and track->>'by_id' = auth.uid()::text) >= 10
       and r.host_id <> auth.uid() then raise exception 'QUEUE_LIMIT'; end if;
    insert into together_queue(room_id, track) values (p_room, t);
    update together_rooms set rev = rev + 1 where id = p_room;
  end if;
  return together_state(p_room);
end $$;

create or replace function public.together_remove(p_room uuid, p_qid bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform together_uid();
  if not together_is_member(p_room) then raise exception 'NOT_MEMBER'; end if;
  delete from together_queue q using together_rooms r where q.id = p_qid and q.room_id = p_room and r.id = p_room
    and (r.host_id = auth.uid() or q.track->>'by_id' = auth.uid()::text);
  update together_rooms set rev = rev + 1 where id = p_room;
  return together_state(p_room);
end $$;

-- Putar / jeda / geser: hanya host.
create or replace function public.together_control(p_room uuid, p_playing boolean, p_position_ms bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  update together_rooms set playing = p_playing and track is not null, position_ms = greatest(0, p_position_ms),
    anchor_at = clock_timestamp(), rev = rev + 1
  where id = p_room and host_id = together_uid() and together_is_member(p_room);
  if not found then raise exception 'HOST_ONLY'; end if;
  return together_state(p_room);
end $$;

-- Durasi diisi sekali per lagu (dari metadata audio), dipakai untuk pindah lagu otomatis saat host tertidur.
create or replace function public.together_duration(p_room uuid, p_seq bigint, p_ms bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  update together_rooms set duration_ms = p_ms where id = p_room and seq = p_seq and (duration_ms = 0 or p_ms > duration_ms)
    and host_id = together_uid() and together_is_member(p_room) and p_ms between 1000 and 21600000;
end $$;

-- Lagu berikutnya. p_seq mencegah lompat dua kali. Anggota biasa hanya boleh setelah lagu benar-benar habis.
create or replace function public.together_next(p_room uuid, p_seq bigint, p_qid bigint default null, p_fallback jsonb default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := together_uid(); r together_rooms; q together_queue; t jsonb; host boolean;
begin
  if not together_is_member(p_room) then raise exception 'NOT_MEMBER'; end if;
  select * into r from together_rooms where id = p_room for update;
  if r.seq <> p_seq then return together_state(p_room); end if;
  host := r.host_id = u;
  if not host and not (r.playing and r.duration_ms > 0
      and r.position_ms + extract(epoch from clock_timestamp() - r.anchor_at) * 1000 >= r.duration_ms + 10000) then
    return together_state(p_room);
  end if;
  select * into q from together_queue where room_id = p_room and (not host or p_qid is null or id = p_qid) order by id limit 1;
  if q.id is not null then
    delete from together_queue where id = q.id; t := q.track;
  elsif p_fallback is not null and host then
    t := together_clean_track(p_fallback) || jsonb_build_object('by', 'Autoplay');
  end if;
  update together_rooms set track = coalesce(t, track), playing = t is not null, position_ms = 0, anchor_at = clock_timestamp(),
    duration_ms = case when t is null then duration_ms else 0 end,
    seq = seq + 1, rev = rev + 1 where id = p_room;
  return together_state(p_room);
end $$;

create or replace function public.together_kick(p_room uuid, p_user uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform 1 from together_rooms where id = p_room and host_id = together_uid() for update;
  if not found or p_user = auth.uid() then raise exception 'HOST_ONLY'; end if;
  insert into together_kicks values (p_room, p_user) on conflict do nothing;
  delete from together_members where room_id = p_room and user_id = p_user;
  update together_rooms set rev = rev + 1 where id = p_room;
  return together_state(p_room);
end $$;

create or replace function public.together_send(p_room uuid, p_body text, p_reply bigint default null) returns bigint
language plpgsql security definer set search_path = public as $$
declare u uuid := together_uid(); b text := left(btrim(coalesce(p_body,'')),500); rn text; rb text; nid bigint;
begin
  if b = '' then raise exception 'EMPTY'; end if;
  if p_room is not null and not together_is_member(p_room) then raise exception 'NOT_MEMBER'; end if;
  if (select count(*) from together_messages where user_id = u and created_at > now() - interval '8 seconds') >= 6 then
    raise exception 'SLOW_DOWN';
  end if;
  if p_reply is not null then
    select coalesce(p.name,'Pengguna'), left(m.body,120) into rn, rb from together_messages m
    left join together_profiles p on p.user_id = m.user_id where m.id = p_reply and m.room_id is not distinct from p_room;
  end if;
  insert into together_messages(room_id, user_id, body, reply_name, reply_body) values (p_room, u, b, rn, rb) returning id into nid;
  if p_room is null then delete from together_messages where room_id is null and id < nid - 2000; end if;
  return nid;
end $$;

-- Undang teman (harus sudah berteman di community_friend_requests).
create or replace function public.together_invite(p_room uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := together_uid(); r together_rooms; n text;
begin
  if not together_is_member(p_room) then raise exception 'NOT_MEMBER'; end if;
  if to_regclass('public.community_friend_requests') is null or not exists(
    select 1 from community_friend_requests f where f.status = 'accepted'
      and ((f.sender_id = u and f.receiver_id = p_user) or (f.receiver_id = u and f.sender_id = p_user))) then
    raise exception 'NOT_FRIEND';
  end if;
  select * into r from together_rooms where id = p_room;
  select name into n from together_profiles where user_id = u;
  delete from together_invites where receiver_id = p_user and (sender_id = u or created_at < now() - interval '1 day');
  delete from together_kicks where room_id = p_room and user_id = p_user and r.host_id = u;
  insert into together_invites(sender_id, receiver_id, room_id, code, room_name, sender_name)
  values (u, p_user, p_room, r.code, r.name, coalesce(n,'Temanmu'));
end $$;

-- Izin eksekusi: hanya pengguna yang sudah masuk. together_sweep hanya untuk dipakai internal.
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'together\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.proname not in ('together_sweep','together_clean_track','together_uid','together_ms') then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;

-- Realtime
do $$ declare t text; begin
  foreach t in array array['together_rooms','together_messages','together_invites'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null; end;
  end loop;
end $$;
