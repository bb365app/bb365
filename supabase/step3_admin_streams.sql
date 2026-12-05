-- BB365 database, step 3: admin panel, part 1 (live-stream links).
-- Paste all of this in Supabase > SQL Editor > New query, then press Run.
-- Safe to run again: it only adds what is missing.

-- 1) Admins: the accounts allowed to use the admin panel. Nobody can add themselves from the app.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.admins enable row level security;
drop policy if exists "see own admin row" on public.admins;
create policy "see own admin row" on public.admins for select to authenticated using ((select auth.uid()) = user_id);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- 2) Live-stream links by event id. Everyone can read them; only admins can add, change or remove them.
create table if not exists public.streams (
  event_id text primary key check (event_id ~ '^[a-z0-9-]{1,80}$'),
  url text not null check (url like 'https://%' and char_length(url) <= 500),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
alter table public.streams enable row level security;
drop policy if exists "streams are public" on public.streams;
create policy "streams are public" on public.streams for select using (true);
drop policy if exists "admins add streams" on public.streams;
create policy "admins add streams" on public.streams for insert to authenticated with check ((select public.is_admin()));
drop policy if exists "admins change streams" on public.streams;
create policy "admins change streams" on public.streams for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "admins remove streams" on public.streams;
create policy "admins remove streams" on public.streams for delete to authenticated using ((select public.is_admin()));

-- 3) Make YOUR account an admin: put the email you sign in to BB365 with between the quotes, then Run again.
insert into public.admins (user_id)
select id from auth.users where email = 'PUT-YOUR-EMAIL-HERE'
on conflict do nothing;
