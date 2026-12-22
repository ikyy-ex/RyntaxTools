-- PERBAIKAN Ryntax Together. Jalankan SEKALI di Supabase > SQL Editor > Run. Aman dijalankan ulang.
-- 1) Memperbaiki "Hanya lagu dari Koleksi Ryntax (S3) yang bisa diputar" saat Minta lagu
--    (database lama masih menolak id s3: karena hanya menerima id lama "dr:").
-- 2) Durasi lagu boleh dikoreksi naik, dan pindah lagu otomatis lebih longgar,
--    supaya lagu tidak terpotong sebelum selesai.

create or replace function public.together_clean_track(p jsonb) returns jsonb language plpgsql stable set search_path = public as $$
declare n text;
begin
  if p is null or coalesce(p->>'id','') !~ '^s3:[A-Za-z0-9][A-Za-z0-9._-]{0,120}$' then raise exception 'BAD_TRACK'; end if;
  select name into n from together_profiles where user_id = auth.uid();
  return jsonb_build_object('id', p->>'id', 'title', left(coalesce(nullif(p->>'title',''),'Tanpa judul'),140),
    'artist', left(coalesce(p->>'artist',''),100), 'by', coalesce(n,'Pengguna'), 'by_id', auth.uid());
end $$;

create or replace function public.together_duration(p_room uuid, p_seq bigint, p_ms bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  update together_rooms set duration_ms = p_ms where id = p_room and seq = p_seq and (duration_ms = 0 or p_ms > duration_ms)
    and host_id = together_uid() and together_is_member(p_room) and p_ms between 1000 and 21600000;
end $$;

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
