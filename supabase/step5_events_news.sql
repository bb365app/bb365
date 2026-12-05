-- BB365 database, step 5: shows added by the team, news edits (admin panel > Events, News), and time-limited team access.
-- Paste all of this in Supabase > SQL Editor > New query, then press Run. Safe to run again.
-- Needs step 3 (the team) first.

-- 1) Shows the team adds (local and Gulf shows that are not on the IFBB Pro schedule). Each one needs a source link.
create table if not exists public.team_events (
  id text primary key check (id ~ '^t-[a-z0-9-]{1,60}$'),
  name text not null check (char_length(trim(name)) between 2 and 120),
  start_date date not null,
  end_date date,
  place text not null default '' check (char_length(place) <= 120),
  divs text[] not null default '{}' check (divs <@ array['open', '212', 'classic', 'physique', 'wheelchair']::text[]),
  fed text not null default '' check (char_length(fed) <= 80),
  source_url text not null check (source_url like 'https://%' and char_length(source_url) <= 500),
  about text not null default '' check (char_length(about) <= 600),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);
alter table public.team_events enable row level security;
drop policy if exists "team events are public" on public.team_events;
create policy "team events are public" on public.team_events for select using (true);
drop policy if exists "team adds events" on public.team_events;
create policy "team adds events" on public.team_events for insert to authenticated with check ((select public.has_perm('events')));
drop policy if exists "team changes events" on public.team_events;
create policy "team changes events" on public.team_events for update to authenticated using ((select public.has_perm('events'))) with check ((select public.has_perm('events')));
drop policy if exists "team removes events" on public.team_events;
create policy "team removes events" on public.team_events for delete to authenticated using ((select public.has_perm('events')));

-- 2) News edits by story link: hide a story, or replace its Arabic headline.
create table if not exists public.news_edits (
  url text primary key check (url like 'https://%' and char_length(url) <= 600),
  hidden boolean not null default false,
  title_ar text not null default '' check (char_length(title_ar) <= 300),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
alter table public.news_edits enable row level security;
drop policy if exists "news edits are public" on public.news_edits;
create policy "news edits are public" on public.news_edits for select using (true);
drop policy if exists "team adds news edits" on public.news_edits;
create policy "team adds news edits" on public.news_edits for insert to authenticated with check ((select public.has_perm('news')));
drop policy if exists "team changes news edits" on public.news_edits;
create policy "team changes news edits" on public.news_edits for update to authenticated using ((select public.has_perm('news'))) with check ((select public.has_perm('news')));
drop policy if exists "team removes news edits" on public.news_edits;
create policy "team removes news edits" on public.news_edits for delete to authenticated using ((select public.has_perm('news')));

-- 3) Team access for a set time: give a member 4 hours, 8 hours, a day, a week, or no end. When the time is up,
--    the database stops letting them do anything; the owner never expires.
alter table public.staff add column if not exists expires_at timestamptz;

create or replace function public.my_perms() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce((select json_build_object('owner', is_owner, 'perms', perms, 'expires_at', expires_at) from public.staff
                   where user_id = (select auth.uid()) and (is_owner or expires_at is null or expires_at > now())),
                  json_build_object('owner', false, 'perms', '[]'::json));
$$;
revoke all on function public.my_perms() from public;
grant execute on function public.my_perms() to anon, authenticated;

create or replace function public.has_perm(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff where user_id = (select auth.uid())
                 and (is_owner or ((expires_at is null or expires_at > now()) and p = any (perms))));
$$;
revoke all on function public.has_perm(text) from public;
grant execute on function public.has_perm(text) to anon, authenticated;

drop function if exists public.staff_list();
create function public.staff_list() returns table (email text, is_owner boolean, perms text[], added_at timestamptz, expires_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_perm('team') then raise exception 'not allowed'; end if;
  return query select u.email::text, s.is_owner, s.perms, s.added_at, s.expires_at from public.staff s join auth.users u on u.id = s.user_id order by s.is_owner desc, s.added_at;
end $$;
revoke all on function public.staff_list() from public, anon;
grant execute on function public.staff_list() to authenticated;

-- hours: null = no end, 0 = keep the member's current end time, 1..8760 = that many hours from now
drop function if exists public.staff_set(text, text[]);
drop function if exists public.staff_set(text, text[], int);
create function public.staff_set(member_email text, new_perms text[], hours int default null) returns text
language plpgsql security definer set search_path = '' as $$
declare uid uuid; p text[]; ends timestamptz;
begin
  if not public.has_perm('team') then raise exception 'not allowed'; end if;
  if hours is not null and (hours < 0 or hours > 8760) then raise exception 'bad time'; end if;
  p := coalesce(array(select distinct x from unnest(new_perms) x where x = any (array['streams', 'results', 'events', 'news', 'team'])), '{}');
  select id into uid from auth.users where lower(email) = lower(trim(member_email));
  if uid is null then return 'no_account'; end if;
  if exists (select 1 from public.staff where user_id = uid and is_owner) then return 'is_owner'; end if;
  if uid = (select auth.uid()) then return 'is_self'; end if;
  if cardinality(p) = 0 then delete from public.staff where user_id = uid; return 'removed'; end if;
  if hours = 0 then select expires_at into ends from public.staff where user_id = uid;
  elsif hours is null then ends := null;
  else ends := now() + make_interval(hours => hours); end if;
  insert into public.staff (user_id, perms, added_by, expires_at) values (uid, p, (select auth.uid()), ends)
  on conflict (user_id) do update set perms = excluded.perms, added_by = excluded.added_by, expires_at = excluded.expires_at;
  return 'ok';
end $$;
revoke all on function public.staff_set(text, text[], int) from public, anon;
grant execute on function public.staff_set(text, text[], int) to authenticated;
