-- Bike transportation requests from /transport/. Run once in Supabase SQL Editor (safe to re-run).
-- Website visitors can only INSERT new requests; only signed-in staff can read or change them.

create table if not exists public.transport_bookings (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  ref              text not null check (length(ref) <= 20),
  status           text not null default 'new' check (status in ('new','sent','confirmed','completed','cancelled')),
  name             text not null check (length(name) between 2 and 120),
  mobile           text not null check (length(mobile) between 8 and 30),
  email            text check (length(email) <= 200),
  remarks          text check (length(remarks) <= 1000),
  legs             jsonb not null check (jsonb_typeof(legs) = 'array' and jsonb_array_length(legs) between 1 and 2 and length(legs::text) <= 8000),
  total            numeric not null check (total between 0 and 1000),
  agreed_terms_at  timestamptz not null
);

alter table public.transport_bookings enable row level security;

drop policy if exists "public can request transport" on public.transport_bookings;
create policy "public can request transport" on public.transport_bookings
  for insert to anon with check (status = 'new');

drop policy if exists "staff full access transport" on public.transport_bookings;
create policy "staff full access transport" on public.transport_bookings
  for all to authenticated using (true) with check (true);

revoke all on public.transport_bookings from anon, authenticated;
grant insert on public.transport_bookings to anon;
grant select, insert, update, delete on public.transport_bookings to authenticated;

-- Let signed-in staff read the transport setting stored in app_settings
drop policy if exists "staff read transport setting" on public.app_settings;
create policy "staff read transport setting" on public.app_settings
  for select to authenticated using (key = 'transport_fee');
