-- RyntaxTools: Efek Profil GRATIS (tidak dijual di Toko lagi).
-- Jalankan SEKALI di Supabase > SQL Editor. Aman diulang (idempotent).
--
--   * Pengguna memilih efek lewat Edit Profil (tanpa membeli, tanpa koin).
--   * Fungsi fx_set memeriksa daftar kunci efek yang sah; null = tanpa efek.
--   * Barang kind='fx' di tabel shop_items TIDAK dihapus (agar riwayat pembelian lama tetap utuh);
--     aplikasi hanya menyembunyikannya dari Toko.

alter table public.user_style add column if not exists fx text;

create or replace function public.fx_set(p_fx text)
returns void language plpgsql security definer set search_path = public as $fn$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Belum masuk'; end if;
  if p_fx is not null and p_fx not in (
    'profile-glow','star-particles','snowfall','fire-particles','floating-hearts',
    'galaxy-background','neon-background','matrix-background','aurora-background','cyber-background',
    'royal-background','space-portal','cosmic-storm','mythic-universe','divine-universe'
  ) then raise exception 'Efek tidak dikenal'; end if;
  insert into public.user_style (user_id) values (uid) on conflict (user_id) do nothing;
  update public.user_style set fx = p_fx where user_id = uid;
end $fn$;

revoke all on function public.fx_set(text) from public, anon;
grant execute on function public.fx_set(text) to authenticated;
