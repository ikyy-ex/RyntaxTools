-- =====================================================================
-- RYNTAX PUBLIC USER PROFILE (Community Center)
-- Jalankan SEKALI di Supabase > SQL Editor (aman diulang).
--
-- Yang dibuat:
--   * rx_profile_ext     : cover, showcase, pengaturan privasi, status "sedang mendengarkan"
--   * rx_room_history    : riwayat ruang Ryntax Together (untuk "Mutual Rooms")
--   * rx_dm              : pesan langsung (tombol Message)
--   * Fungsi RPC         : rx_public_profile, rx_profile_save, rx_set_listening, rx_clear_listening,
--                          rx_note_room, rx_dm_send, rx_dm_thread, rx_dm_unread
--
-- Prinsip privasi:
--   * Klien TIDAK bisa membaca/menulis tabel milik orang lain secara langsung.
--     Semua data profil orang lain lewat rx_public_profile() yang memeriksa
--     pengaturan privasi pemilik, blokir, dan hubungan pertemanan di SERVER.
--   * Tabel streak / achievement / aktivitas tidak disentuh dan tetap tertutup.
--   * Fitur lama (chat, teman, toko, together) tidak diubah.
-- =====================================================================

-- ---------- 1) Pengaturan & tampilan profil publik ----------
create table if not exists public.rx_profile_ext (
  user_id            uuid primary key references auth.users(id) on delete cascade,
  cover              text    not null default '',
  cover_preset       int     not null default 0 check (cover_preset between 0 and 7),
  showcase           jsonb   not null default '[]'::jsonb,
  show_online        boolean not null default true,
  show_bio           boolean not null default true,
  show_joined        boolean not null default true,
  show_stats         boolean not null default true,
  show_achievements  boolean not null default true,
  show_friends       boolean not null default true,
  show_rooms         boolean not null default true,
  show_activity      boolean not null default true,
  show_listening     boolean not null default false,      -- opt-in
  listening_audience text    not null default 'friends' check (listening_audience in ('everyone','friends')),
  allow_messages     text    not null default 'everyone' check (allow_messages in ('everyone','friends','nobody')),
  listening          jsonb,
  listening_at       timestamptz,
  updated_at         timestamptz not null default now()
);
alter table public.rx_profile_ext enable row level security;
revoke all on public.rx_profile_ext from anon, authenticated;
grant select on public.rx_profile_ext to authenticated;
drop policy if exists rx_ext_self_sel on public.rx_profile_ext;
create policy rx_ext_self_sel on public.rx_profile_ext for select to authenticated using (user_id = auth.uid());

-- ---------- 2) Riwayat ruang Together (mutual rooms) ----------
create table if not exists public.rx_room_history (
  user_id   uuid not null references auth.users(id) on delete cascade,
  room_code text not null,
  room_name text not null,
  first_at  timestamptz not null default now(),
  last_at   timestamptz not null default now(),
  primary key (user_id, room_code)
);
alter table public.rx_room_history enable row level security;
revoke all on public.rx_room_history from anon, authenticated;

-- ---------- 3) Pesan langsung ----------
create table if not exists public.rx_dm (
  id          bigint generated always as identity primary key,
  sender_id   uuid not null references auth.users(id) on delete cascade,
  receiver_id uuid not null references auth.users(id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 1000),
  created_at  timestamptz not null default now(),
  read_at     timestamptz
);
create index if not exists rx_dm_pair_idx on public.rx_dm (least(sender_id, receiver_id), greatest(sender_id, receiver_id), id desc);
create index if not exists rx_dm_rcv_idx  on public.rx_dm (receiver_id, read_at);
alter table public.rx_dm enable row level security;
revoke all on public.rx_dm from anon, authenticated;
grant select on public.rx_dm to authenticated;
drop policy if exists rx_dm_sel on public.rx_dm;
create policy rx_dm_sel on public.rx_dm for select to authenticated using (sender_id = auth.uid() or receiver_id = auth.uid());
do $$ begin alter publication supabase_realtime add table public.rx_dm; exception when others then null; end $$;

-- ---------- Pembantu internal ----------
create or replace function public.rx__uid() returns uuid language plpgsql stable set search_path = public as $$
begin if auth.uid() is null then raise exception 'LOGIN'; end if; return auth.uid(); end $$;

-- 'none' | 'friends' | 'pending_out' | 'pending_in'
create or replace function public.rx__relation(a uuid, b uuid) returns text language plpgsql stable security definer set search_path = public as $$
declare r record;
begin
  select sender_id, status into r from community_friend_requests
   where (sender_id = a and receiver_id = b) or (sender_id = b and receiver_id = a) limit 1;
  if not found then return 'none'; end if;
  if r.status = 'accepted' then return 'friends'; end if;
  if r.status = 'pending' then return case when r.sender_id = a then 'pending_out' else 'pending_in' end; end if;
  return 'none';
end $$;
revoke all on function public.rx__relation(uuid, uuid) from public, anon, authenticated;

create or replace function public.rx__blocked(a uuid, b uuid) returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  return exists (select 1 from community_blocks where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a));
exception when undefined_table then return false; end $$;
revoke all on function public.rx__blocked(uuid, uuid) from public, anon, authenticated;

-- ---------- Simpan pengaturan / tampilan profil sendiri ----------
create or replace function public.rx_profile_save(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := rx__uid();
  cur public.rx_profile_ext;
  v_cover text; v_show jsonb; v_aud text; v_msg text; v_prev int;
  icons text[] := array['star','trophy','gamepad','music','code','palette','camera','rocket','heart','bolt','crown','book'];
begin
  insert into rx_profile_ext (user_id) values (uid) on conflict (user_id) do nothing;
  select * into cur from rx_profile_ext where user_id = uid;

  v_cover := cur.cover;
  if p ? 'cover' then
    v_cover := coalesce(p->>'cover', '');
    if v_cover <> '' and not (
         (v_cover ~ '^https://[^\s"''<>`\\]+$' and length(v_cover) <= 500)
      or (v_cover ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$' and length(v_cover) <= 300000)) then
      raise exception 'BAD_COVER';
    end if;
  end if;

  v_prev := cur.cover_preset;
  if p ? 'cover_preset' then v_prev := greatest(0, least(7, coalesce((p->>'cover_preset')::int, 0))); end if;

  v_show := cur.showcase;
  if p ? 'showcase' and jsonb_typeof(p->'showcase') = 'array' then
    select coalesce(jsonb_agg(jsonb_build_object(
        'title', left(trim(e->>'title'), 40),
        'sub',   left(trim(coalesce(e->>'sub', '')), 80),
        'url',   case when coalesce(e->>'url','') ~ '^https://[^\s"''<>`\\]+$' and length(e->>'url') <= 300 then e->>'url' else '' end,
        'icon',  case when (e->>'icon') = any(icons) then e->>'icon' else 'star' end)), '[]'::jsonb)
      into v_show
      from (select e from jsonb_array_elements(p->'showcase') e where length(trim(coalesce(e->>'title',''))) > 0 limit 4) s;
  end if;

  v_aud := cur.listening_audience;
  if p ? 'listening_audience' and (p->>'listening_audience') in ('everyone','friends') then v_aud := p->>'listening_audience'; end if;
  v_msg := cur.allow_messages;
  if p ? 'allow_messages' and (p->>'allow_messages') in ('everyone','friends','nobody') then v_msg := p->>'allow_messages'; end if;

  update rx_profile_ext set
    cover = v_cover, cover_preset = v_prev, showcase = v_show,
    show_online       = coalesce((p->>'show_online')::boolean,       show_online),
    show_bio          = coalesce((p->>'show_bio')::boolean,          show_bio),
    show_joined       = coalesce((p->>'show_joined')::boolean,       show_joined),
    show_stats        = coalesce((p->>'show_stats')::boolean,        show_stats),
    show_achievements = coalesce((p->>'show_achievements')::boolean, show_achievements),
    show_friends      = coalesce((p->>'show_friends')::boolean,      show_friends),
    show_rooms        = coalesce((p->>'show_rooms')::boolean,        show_rooms),
    show_activity     = coalesce((p->>'show_activity')::boolean,     show_activity),
    show_listening    = coalesce((p->>'show_listening')::boolean,    show_listening),
    listening_audience = v_aud, allow_messages = v_msg, updated_at = now()
  where user_id = uid;

  -- mematikan "sedang mendengarkan" langsung menghapus data lagu yang tersimpan
  update rx_profile_ext set listening = null, listening_at = null where user_id = uid and show_listening = false;
  return (select to_jsonb(x) - 'user_id' - 'listening' - 'listening_at' from rx_profile_ext x where x.user_id = uid);
end $$;
revoke all on function public.rx_profile_save(jsonb) from public, anon;
grant execute on function public.rx_profile_save(jsonb) to authenticated;

-- ---------- Currently listening (hanya bila pemilik mengizinkan) ----------
create or replace function public.rx_set_listening(p_title text, p_artist text, p_cover text) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := rx__uid(); ok boolean;
begin
  select show_listening into ok from rx_profile_ext where user_id = uid;
  if not coalesce(ok, false) then return false; end if;
  update rx_profile_ext set
    listening = jsonb_build_object(
      'title',  left(coalesce(nullif(trim(p_title), ''), 'Tanpa judul'), 120),
      'artist', left(coalesce(p_artist, ''), 100),
      'cover',  case when coalesce(p_cover, '') ~ '^https://[^\s"''<>`\\]+$' and length(p_cover) <= 500 then p_cover else '' end),
    listening_at = now()
  where user_id = uid;
  return true;
end $$;
revoke all on function public.rx_set_listening(text, text, text) from public, anon;
grant execute on function public.rx_set_listening(text, text, text) to authenticated;

create or replace function public.rx_clear_listening() returns void
language plpgsql security definer set search_path = public as $$
begin update rx_profile_ext set listening = null, listening_at = null where user_id = rx__uid(); end $$;
revoke all on function public.rx_clear_listening() from public, anon;
grant execute on function public.rx_clear_listening() to authenticated;

-- ---------- Catat ruang Together yang dimasuki (nama diambil dari server, bukan dari klien) ----------
create or replace function public.rx_note_room(p_code text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := rx__uid(); rn text;
begin
  select r.name into rn from together_rooms r join together_members m on m.room_id = r.id
   where m.user_id = uid and r.code = p_code limit 1;
  if rn is null then return; end if;
  insert into rx_room_history (user_id, room_code, room_name) values (uid, p_code, left(rn, 60))
  on conflict (user_id, room_code) do update set last_at = now(), room_name = excluded.room_name;
exception when undefined_table then null; end $$;
revoke all on function public.rx_note_room(text) from public, anon;
grant execute on function public.rx_note_room(text) to authenticated;

-- ---------- PROFIL PUBLIK (satu-satunya pintu baca data orang lain) ----------
create or replace function public.rx_public_profile(p_uid uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := rx__uid();
  pj jsonb; e public.rx_profile_ext; rel text; selfv boolean := (me = p_uid);
  res jsonb; joined timestamptz; xp int; tmp jsonb; n int; today date := (now() at time zone 'Asia/Jakarta')::date;
  can_msg boolean; show_listen boolean := false; ev jsonb := '[]'::jsonb; bd int; lastc date; sday int;
begin
  select to_jsonb(pr) into pj from profiles pr where pr.id = p_uid;
  if pj is null then return jsonb_build_object('ok', false, 'reason', 'unavailable'); end if;
  if not selfv and exists (select 1 from community_blocks where blocker_id = p_uid and blocked_id = me) then
    return jsonb_build_object('ok', false, 'reason', 'unavailable');
  end if;
  select * into e from rx_profile_ext where user_id = p_uid;
  if not found then e.user_id := p_uid; e.cover := ''; e.cover_preset := 0; e.showcase := '[]'::jsonb;
    e.show_online := true; e.show_bio := true; e.show_joined := true; e.show_stats := true; e.show_achievements := true;
    e.show_friends := true; e.show_rooms := true; e.show_activity := true; e.show_listening := false;
    e.listening_audience := 'friends'; e.allow_messages := 'everyone'; end if;

  rel := case when selfv then 'self' else rx__relation(me, p_uid) end;
  res := jsonb_build_object('ok', true, 'id', p_uid, 'username', pj->>'username',
           'display_name', coalesce(nullif(pj->>'display_name',''), pj->>'username'), 'relation', rel);

  if not selfv and exists (select 1 from community_blocks where blocker_id = me and blocked_id = p_uid) then
    return res || jsonb_build_object('relation', 'blocked_by_me');
  end if;

  can_msg := not selfv and (e.allow_messages = 'everyone' or (e.allow_messages = 'friends' and rel = 'friends'));
  res := res || jsonb_build_object('can_message', can_msg, 'show_online', e.show_online or selfv,
           'cover', e.cover, 'cover_preset', e.cover_preset, 'showcase', e.showcase);
  if rel in ('pending_in','pending_out') then
    res := res || jsonb_build_object('request_id', (select id from community_friend_requests
       where (sender_id = me and receiver_id = p_uid) or (sender_id = p_uid and receiver_id = me) limit 1));
  elsif rel = 'friends' then
    res := res || jsonb_build_object('request_id', (select id from community_friend_requests
       where status = 'accepted' and ((sender_id = me and receiver_id = p_uid) or (sender_id = p_uid and receiver_id = me)) limit 1));
  end if;

  -- bio (hanya bila diizinkan)
  if e.show_bio or selfv then
    begin select jsonb_build_object('bio', ua.bio) into tmp from user_avatars ua where ua.user_id = p_uid;
      if tmp is not null then res := res || tmp; end if;
    exception when others then null; end;
  end if;

  -- tanggal bergabung
  select coalesce((pj->>'created_at')::timestamptz, (select u.created_at from auth.users u where u.id = p_uid)) into joined;
  if e.show_joined or selfv then res := res || jsonb_build_object('joined_at', joined); end if;

  -- statistik komunitas
  if e.show_stats or selfv then
    xp := coalesce((pj->>'xp')::int, (pj->>'reputation')::int, 0);
    res := res || jsonb_build_object('xp', xp);
    begin
      select streak_day, best_day, total_days, last_claim into sday, bd, n, lastc from rx_streaks where user_id = p_uid;
      if found then
        if lastc is null or lastc < today - 1 then sday := 0; end if;
        res := res || jsonb_build_object('streak', coalesce(sday,0), 'best_streak', coalesce(bd,0), 'checkin_days', coalesce(n,0));
      end if;
    exception when undefined_table then null; end;
    begin
      res := res || jsonb_build_object(
        'wins',  (select count(*) from rx_activity_log where user_id = p_uid and kind = 'win'),
        'games', (select count(distinct ref) from rx_activity_log where user_id = p_uid and kind = 'game'),
        'tools', (select count(distinct ref) from rx_activity_log where user_id = p_uid and kind = 'tool'));
    exception when undefined_table then null; end;
  end if;
  if e.show_friends or selfv then
    res := res || jsonb_build_object('friends_count',
      (select count(*) from community_friend_requests where status = 'accepted' and (sender_id = p_uid or receiver_id = p_uid)));
  end if;

  -- achievements
  if e.show_achievements or selfv then
    begin
      select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'descr', a.descr, 'tier', a.tier, 'at', u.unlocked_at)
               order by u.unlocked_at desc), '[]'::jsonb)
        into tmp from rx_achievement_unlocks u join rx_achievements a on a.id = u.ach_id where u.user_id = p_uid;
      res := res || jsonb_build_object('achievements', tmp);
    exception when undefined_table then null; end;
  end if;

  -- mutual friends & mutual rooms (hanya irisan, daftar teman asli tidak bocor)
  if not selfv then
    if e.show_friends then
      select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.nm, 'username', x.un)), '[]'::jsonb) into tmp from (
        select pr.id, coalesce(nullif(pr.display_name,''), pr.username) nm, pr.username un from profiles pr
         where pr.id in (select case when sender_id = me then receiver_id else sender_id end from community_friend_requests
                          where status = 'accepted' and (sender_id = me or receiver_id = me))
           and pr.id in (select case when sender_id = p_uid then receiver_id else sender_id end from community_friend_requests
                          where status = 'accepted' and (sender_id = p_uid or receiver_id = p_uid))
           and not exists (select 1 from community_blocks b where (b.blocker_id = me and b.blocked_id = pr.id) or (b.blocker_id = pr.id and b.blocked_id = me))
         limit 12) x;
      res := res || jsonb_build_object('mutual_friends', tmp);
    end if;
    if e.show_rooms then
      begin
        select coalesce(jsonb_agg(jsonb_build_object('name', x.room_name, 'live', x.live, 'at', x.last_at)), '[]'::jsonb) into tmp from (
          select a.room_name, b.last_at,
                 exists (select 1 from together_members m join together_rooms r on r.id = m.room_id where m.user_id = p_uid and r.code = a.room_code) live
            from rx_room_history a join rx_room_history b on b.room_code = a.room_code and b.user_id = p_uid
           where a.user_id = me order by b.last_at desc limit 6) x;
        res := res || jsonb_build_object('mutual_rooms', tmp);
      exception when undefined_table then null; end;
    end if;
  end if;

  -- currently listening
  if selfv then show_listen := e.show_listening;
  else show_listen := e.show_listening and (e.listening_audience = 'everyone' or rel = 'friends'); end if;
  if show_listen and e.listening is not null and e.listening_at > now() - interval '4 minutes' then
    res := res || jsonb_build_object('listening', e.listening || jsonb_build_object('at', e.listening_at));
  end if;

  -- activity timeline
  if e.show_activity or selfv then
    if (e.show_joined or selfv) and joined is not null then
      ev := ev || jsonb_build_array(jsonb_build_object('k', 'join', 't', 'Bergabung di RyntaxTools', 'at', joined));
    end if;
    begin
      select ev || coalesce(jsonb_agg(jsonb_build_object('k', 'ach', 't', 'Meraih "' || a.title || '"', 'at', u.unlocked_at)), '[]'::jsonb) into ev from (
        select ach_id, unlocked_at from rx_achievement_unlocks where user_id = p_uid order by unlocked_at desc limit 5) u
        join rx_achievements a on a.id = u.ach_id;
    exception when undefined_table then null; end;
    begin
      select ev || coalesce(jsonb_agg(jsonb_build_object('k', 'streak', 't', 'Streak terbaik ' || best_day || ' hari', 'at', updated_at)), '[]'::jsonb) into ev
        from rx_streaks where user_id = p_uid and best_day >= 3;
    exception when undefined_table then null; end;
    if e.show_friends or selfv then
      select ev || coalesce(jsonb_agg(jsonb_build_object('k', 'friend', 't', 'Menambah teman baru', 'at', c.created_at)), '[]'::jsonb) into ev from (
        select created_at from community_friend_requests where status = 'accepted' and (sender_id = p_uid or receiver_id = p_uid)
         order by created_at desc limit 3) c;
    end if;
    if e.show_rooms or selfv then
      begin
        select ev || coalesce(jsonb_agg(jsonb_build_object('k', 'room', 't', 'Mendengarkan bareng di Ryntax Together', 'at', last_at)), '[]'::jsonb) into ev
          from (select last_at from rx_room_history where user_id = p_uid order by last_at desc limit 1) r;
      exception when undefined_table then null; end;
    end if;
    select coalesce(jsonb_agg(x order by (x->>'at')::timestamptz desc), '[]'::jsonb) into tmp
      from (select x from jsonb_array_elements(ev) x order by (x->>'at')::timestamptz desc limit 8) s;
    res := res || jsonb_build_object('timeline', tmp);
  end if;
  return res;
end $$;
revoke all on function public.rx_public_profile(uuid) from public, anon;
grant execute on function public.rx_public_profile(uuid) to authenticated;

-- ---------- Pesan langsung ----------
create or replace function public.rx_dm_send(p_to uuid, p_body text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := rx__uid(); rule text; rel text; b text := trim(coalesce(p_body, '')); row_ public.rx_dm;
begin
  if p_to is null or p_to = uid then raise exception 'BAD_TARGET'; end if;
  if length(b) < 1 or length(b) > 1000 then raise exception 'BAD_BODY'; end if;
  if not exists (select 1 from profiles where id = p_to) then raise exception 'BAD_TARGET'; end if;
  if rx__blocked(uid, p_to) then raise exception 'BLOCKED'; end if;
  select allow_messages into rule from rx_profile_ext where user_id = p_to;
  rule := coalesce(rule, 'everyone'); rel := rx__relation(uid, p_to);
  if rule = 'nobody' or (rule = 'friends' and rel <> 'friends') then raise exception 'NOT_ALLOWED'; end if;
  if (select count(*) from rx_dm where sender_id = uid and created_at > now() - interval '1 minute') >= 20 then raise exception 'RATE'; end if;
  insert into rx_dm (sender_id, receiver_id, body) values (uid, p_to, b) returning * into row_;
  return to_jsonb(row_);
end $$;
revoke all on function public.rx_dm_send(uuid, text) from public, anon;
grant execute on function public.rx_dm_send(uuid, text) to authenticated;

create or replace function public.rx_dm_thread(p_other uuid, p_limit int default 60) returns setof public.rx_dm
language plpgsql security definer set search_path = public as $$
declare uid uuid := rx__uid();
begin
  update rx_dm set read_at = now() where receiver_id = uid and sender_id = p_other and read_at is null;
  return query select * from (
    select * from rx_dm where (sender_id = uid and receiver_id = p_other) or (sender_id = p_other and receiver_id = uid)
     order by id desc limit greatest(1, least(coalesce(p_limit, 60), 200))) t order by id;
end $$;
revoke all on function public.rx_dm_thread(uuid, int) from public, anon;
grant execute on function public.rx_dm_thread(uuid, int) to authenticated;

create or replace function public.rx_dm_unread(p_other uuid default null) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from rx_dm where receiver_id = auth.uid() and read_at is null and (p_other is null or sender_id = p_other)
$$;
revoke all on function public.rx_dm_unread(uuid) from public, anon;
grant execute on function public.rx_dm_unread(uuid) to authenticated;

-- ---------- Simpan bio (RPC) ----------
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

-- ---------- Pengamanan bio (OPSIONAL) ----------
-- Secara bawaan kolom bio di tabel user_avatars masih bisa dibaca langsung oleh akun yang sudah masuk
-- (perilaku lama). Pengaturan "Tampilkan bio" sudah ditegakkan di tampilan profil publik via rx_public_profile().
-- Bila ingin menutup pembacaan langsung kolom bio di server juga, hapus tanda komentar blok di bawah ini
-- SETELAH menguji bahwa foto profil & sinkron Edit Profil tetap berjalan di akunmu:
--
-- revoke select on public.user_avatars from anon, authenticated;
-- grant select (user_id, avatar) on public.user_avatars to authenticated;
