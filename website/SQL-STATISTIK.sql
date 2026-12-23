-- Statistik penggunaan mingguan. Jalankan SEKALI di Supabase > SQL Editor, setelah SQL-STREAK-REWARDS.sql.
create table if not exists public.rx_usage_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  device  text not null,
  day     date not null,
  seconds int  not null default 0 check (seconds between 0 and 86400),
  primary key (user_id, device, day)
);
create table if not exists public.rx_usage_events (
  user_id uuid not null references auth.users(id) on delete cascade,
  id      text not null,
  at      timestamptz not null default now(),
  kind    text not null check (kind in ('tool','game','ai')),
  ref     text not null,
  label   text not null,
  primary key (user_id, id)
);
create index if not exists rx_usage_events_at on public.rx_usage_events (user_id, at desc);
alter table public.rx_usage_daily enable row level security;
alter table public.rx_usage_events enable row level security;

-- Aman dikirim ulang: durasi memakai nilai terbesar, aktivitas memakai id unik.
create or replace function public.rx_usage_sync(p_device text, p_days jsonb, p_events jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Belum masuk'; end if;
  insert into rx_usage_daily (user_id, device, day, seconds)
  select uid, left(p_device, 40), d.key::date, least(greatest(d.value::numeric::int, 0), 86400)
  from jsonb_each_text(coalesce(p_days, '{}')) d
  where d.key::date between current_date - 30 and current_date + 1
  on conflict (user_id, device, day) do update set seconds = greatest(rx_usage_daily.seconds, excluded.seconds);

  insert into rx_usage_events (user_id, id, at, kind, ref, label)
  select uid, left(e->>'id', 64), least((e->>'at')::timestamptz, now()), e->>'kind', left(e->>'ref', 64), left(e->>'label', 80)
  from jsonb_array_elements(coalesce(p_events, '[]')) with ordinality x(e, n)
  where n <= 300 and (e->>'at')::timestamptz > now() - interval '30 days'
  on conflict do nothing;
end $$;

-- p_start = hari Senin (kalender WIB). Mengembalikan 14 hari: minggu sebelumnya + minggu dipilih.
create or replace function public.rx_usage_week(p_start date)
returns jsonb language sql stable security definer set search_path = public as $$
  with ev as (
    select *, (at at time zone 'Asia/Jakarta')::date as day from rx_usage_events
    where user_id = auth.uid()
      and at >= (p_start - 7)::timestamp at time zone 'Asia/Jakarta'
      and at <  (p_start + 7)::timestamp at time zone 'Asia/Jakarta'
  )
  select jsonb_build_object(
    'days', (select jsonb_agg(jsonb_build_object('day', g::date,
        'sec', (select coalesce(sum(seconds), 0) from rx_usage_daily where user_id = auth.uid() and day = g::date),
        'n', (select count(*) from ev where ev.day = g::date)) order by g)
      from generate_series(p_start - 7, p_start + 6, interval '1 day') g),
    'top', (select coalesce(jsonb_agg(t order by t.n desc, t.label), '[]') from (
        select kind, ref, max(label) as label, count(*) as n from ev where day >= p_start group by kind, ref) t),
    'log', (select coalesce(jsonb_agg(l order by l.at desc), '[]') from (
        select at, day, kind, label, id like 'lama-%' as old from ev where day >= p_start order by at desc limit 200) l),
    'first', least(
        (select min(day) from rx_usage_daily where user_id = auth.uid() and seconds > 0),
        (select min((at at time zone 'Asia/Jakarta')::date) from rx_usage_events where user_id = auth.uid()))
  )
$$;

revoke all on function public.rx_usage_sync(text, jsonb, jsonb), public.rx_usage_week(date) from public, anon;
grant execute on function public.rx_usage_sync(text, jsonb, jsonb), public.rx_usage_week(date) to authenticated;

-- Isi awal dari catatan lama (hanya bila tabel masih kosong). Catatan lama satu kali per fitur per hari.
insert into public.rx_usage_events (user_id, id, at, kind, ref, label)
select user_id, 'lama-' || md5(day::text || kind || ref), (day + time '12:00') at time zone 'Asia/Jakarta', kind, ref,
       case when kind = 'ai' then 'Fitur AI' else initcap(replace(ref, '-', ' ')) end
from public.rx_activity_log
where kind in ('tool','game','ai') and ref <> 'ryntax-music'
  and not exists (select 1 from public.rx_usage_events)
on conflict do nothing;
