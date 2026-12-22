-- Jalankan sekali di Supabase > SQL Editor.
-- Menambahkan lampiran foto/video ke pesan Global Chat yang sudah ada.

alter table public.community_messages
  add column if not exists media_url text,
  add column if not exists media_type text;

alter table public.community_messages
  drop constraint if exists community_messages_media_type_check;
alter table public.community_messages
  add constraint community_messages_media_type_check
  check (media_type is null or media_type in ('image','video'));

-- Bucket publik agar foto/video dapat ditampilkan oleh anggota komunitas.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'community-media',
  'community-media',
  true,
  31457280,
  array['image/jpeg','image/png','image/webp','image/gif','image/heic','video/mp4','video/webm','video/quicktime']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Pengguna yang login boleh mengunggah ke folder dengan nama UID miliknya.
drop policy if exists "Community media upload own folder" on storage.objects;
create policy "Community media upload own folder"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'community-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- Media dapat dibaca publik agar tampil di chat komunitas.
drop policy if exists "Community media public read" on storage.objects;
create policy "Community media public read"
on storage.objects for select to public
using (bucket_id = 'community-media');
