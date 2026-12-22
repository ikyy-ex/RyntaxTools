-- Migrasi Ryntax Together -> lagu dari S3. Jalankan SEKALI di Supabase > SQL Editor
-- (untuk database yang sudah memakai SQL-RYNTAX-TOGETHER.sql versi lama yang mewajibkan id "dr:").
create or replace function public.together_clean_track(p jsonb) returns jsonb language plpgsql stable set search_path = public as $$
declare n text;
begin
  if p is null or coalesce(p->>'id','') !~ '^s3:[A-Za-z0-9][A-Za-z0-9._-]{0,120}$' then raise exception 'BAD_TRACK'; end if;
  select name into n from together_profiles where user_id = auth.uid();
  return jsonb_build_object('id', p->>'id', 'title', left(coalesce(nullif(p->>'title',''),'Tanpa judul'),140),
    'artist', left(coalesce(p->>'artist',''),100), 'by', coalesce(n,'Pengguna'), 'by_id', auth.uid());
end $$;
