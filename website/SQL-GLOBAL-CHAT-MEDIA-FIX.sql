-- Opsional tapi disarankan. Jalankan sekali di Supabase > SQL Editor.
-- Mengizinkan pesan berisi foto/video saja (tanpa teks).
alter table public.community_messages
  drop constraint if exists community_messages_content_check;
alter table public.community_messages
  add constraint community_messages_content_check
  check (
    char_length(coalesce(content, '')) <= 500
    and (char_length(btrim(coalesce(content, ''))) > 0 or media_url is not null)
  );

-- Hapus pesan / foto / video milik sendiri.
drop policy if exists "Community messages delete own" on public.community_messages;
create policy "Community messages delete own"
on public.community_messages for delete to authenticated
using (auth.uid() = user_id);

drop policy if exists "Community media delete own folder" on storage.objects;
create policy "Community media delete own folder"
on storage.objects for delete to authenticated
using (
  bucket_id = 'community-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);
