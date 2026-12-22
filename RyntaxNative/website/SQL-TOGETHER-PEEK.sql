-- Kartu undangan Ryntax Together di Global Chat: mengambil data ruangan terkini (jumlah pendengar & lagu).
-- Jalankan SEKALI di Supabase > SQL Editor > Run. Aman dijalankan ulang.
create or replace function public.together_peek(p_code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r together_rooms;
begin
  perform together_uid();
  select * into r from together_rooms where code = upper(btrim(coalesce(p_code,'')));
  if not found then return null; end if;
  return jsonb_build_object(
    'title', r.track->>'title', 'artist', r.track->>'artist',
    'host', (select nullif(p.username,'') from together_profiles p where p.user_id = r.host_id),
    'listeners', (select count(*) from together_members m where m.room_id = r.id));
end $$;
revoke all on function public.together_peek(text) from public, anon;
grant execute on function public.together_peek(text) to authenticated;
