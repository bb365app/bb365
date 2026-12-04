-- BB365 database, step 1: accounts and predictions.
-- Paste all of this in Supabase > SQL Editor > New query, then press Run.
-- Safe to run again: it only adds what is missing.

-- 1) Profiles: one row per account (name shown in rankings, country, language).
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 40),
  country text not null default 'kw' check (country in ('kw', 'sa')),
  lang text not null default 'ar' check (lang in ('ar', 'en')),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

drop policy if exists "profiles are public" on public.profiles;
create policy "profiles are public" on public.profiles for select using (true);
drop policy if exists "own profile insert" on public.profiles;
create policy "own profile insert" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- A profile is made automatically when someone signs up.
create or replace function public.new_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(left(new.raw_user_meta_data ->> 'name', 40), ''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.new_profile();

-- 2) Shows: when picks close for each show (00:00 Gulf time on show day).
create table if not exists public.shows (
  id text primary key,
  name text not null,
  locks_at timestamptz not null
);
alter table public.shows enable row level security;
drop policy if exists "shows are public" on public.shows;
create policy "shows are public" on public.shows for select using (true);

-- 3) Predictions: a member's top 3 for one division of one show.
create table if not exists public.predictions (
  user_id uuid not null references auth.users (id) on delete cascade,
  show_id text not null references public.shows (id) on delete cascade,
  division text not null check (char_length(division) <= 60),
  picks text[] not null check (cardinality(picks) between 1 and 3),
  updated_at timestamptz not null default now(),
  primary key (user_id, show_id, division)
);
alter table public.predictions enable row level security;

-- Is this show still open for picks?
create or replace function public.show_open(s text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.shows where id = s and now() < locks_at)
$$;

-- You always see your own picks; everyone's picks become visible once the show locks.
drop policy if exists "read picks" on public.predictions;
create policy "read picks" on public.predictions for select
  using ((select auth.uid()) = user_id or not public.show_open(show_id));
-- You can add or change only your own picks, and only before the show locks.
drop policy if exists "add own picks" on public.predictions;
create policy "add own picks" on public.predictions for insert to authenticated
  with check ((select auth.uid()) = user_id and public.show_open(show_id));
drop policy if exists "change own picks" on public.predictions;
create policy "change own picks" on public.predictions for update to authenticated
  using ((select auth.uid()) = user_id and public.show_open(show_id))
  with check ((select auth.uid()) = user_id and public.show_open(show_id));
drop policy if exists "delete own picks" on public.predictions;
create policy "delete own picks" on public.predictions for delete to authenticated
  using ((select auth.uid()) = user_id and public.show_open(show_id));

-- Only what the app needs is opened to it.
grant select on public.profiles, public.shows, public.predictions to anon, authenticated;
grant insert, update on public.profiles to authenticated;
grant insert, update, delete on public.predictions to authenticated;
grant execute on function public.show_open(text) to anon, authenticated;

-- 4) The next shows (from competitors.json). Picks close at 00:00 Gulf time on show day.
insert into public.shows (id, name, locks_at) values
  ('Taiwan Pro 2026', 'Taiwan Pro 2026', '2026-12-04 00:00:00+03'),
  ('Saudi Arabia Pro 2026', 'Saudi Arabia Pro 2026', '2026-12-05 00:00:00+03'),
  ('Austria Pro 2026', 'Austria Pro 2026', '2026-12-12 00:00:00+03'),
  ('Argentina Pro 2026', 'Argentina Pro 2026', '2026-12-13 00:00:00+03'),
  ('Huanji China Pro 2026', 'Huanji China Pro 2026', '2026-12-13 00:00:00+03'),
  ('India Pro 2026', 'India Pro 2026', '2026-12-18 00:00:00+03')
on conflict (id) do update set locks_at = excluded.locks_at;

create or replace function public.delete_me() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = (select auth.uid());
$$;
revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;
