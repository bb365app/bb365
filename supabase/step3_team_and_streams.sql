-- BB365 database, step 3: the team (permissions) and live-stream links for the admin panel.
-- Paste all of this in Supabase > SQL Editor > New query.
-- FIRST: on the last lines, put the email you sign in to BB365 with between the quotes. Then press Run.
-- Safe to run again: it only adds what is missing.

-- 1) The team. The owner can do everything and can never be removed. Everyone else gets any mix of permissions:
--    streams (live-stream links), results (live results at the venue), events (add shows), news (news and headlines),
--    team (add, change and remove team members, except the owner).
create table if not exists public.staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  is_owner boolean not null default false,
  perms text[] not null default '{}' check (perms <@ array['streams', 'results', 'events', 'news', 'team']::text[]),
  added_at timestamptz not null default now(),
  added_by uuid
);
alter table public.staff enable row level security;
drop policy if exists "see own team row" on public.staff;
create policy "see own team row" on public.staff for select to authenticated using ((select auth.uid()) = user_id);
-- no insert/update/delete policies: the team changes only through the functions below

-- what the signed-in account may do: {"owner": true/false, "perms": [...]}
create or replace function public.my_perms() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce((select json_build_object('owner', is_owner, 'perms', perms) from public.staff where user_id = (select auth.uid())),
                  json_build_object('owner', false, 'perms', '[]'::json));
$$;
revoke all on function public.my_perms() from public;
grant execute on function public.my_perms() to anon, authenticated;

-- true for the owner and for members who have this permission
create or replace function public.has_perm(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff where user_id = (select auth.uid()) and (is_owner or p = any (perms)));
$$;
revoke all on function public.has_perm(text) from public;
grant execute on function public.has_perm(text) to anon, authenticated;

-- Team managers (owner, or the "team" permission): see the team, add or change a member by email, remove a member.
create or replace function public.staff_list() returns table (email text, is_owner boolean, perms text[], added_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_perm('team') then raise exception 'not allowed'; end if;
  return query select u.email::text, s.is_owner, s.perms, s.added_at from public.staff s join auth.users u on u.id = s.user_id order by s.is_owner desc, s.added_at;
end $$;
revoke all on function public.staff_list() from public, anon;
grant execute on function public.staff_list() to authenticated;

create or replace function public.staff_set(member_email text, new_perms text[]) returns text
language plpgsql security definer set search_path = '' as $$
declare uid uuid; p text[];
begin
  if not public.has_perm('team') then raise exception 'not allowed'; end if;
  p := coalesce(array(select distinct x from unnest(new_perms) x where x = any (array['streams', 'results', 'events', 'news', 'team'])), '{}');
  select id into uid from auth.users where lower(email) = lower(trim(member_email));
  if uid is null then return 'no_account'; end if;
  if exists (select 1 from public.staff where user_id = uid and is_owner) then return 'is_owner'; end if;
  if uid = (select auth.uid()) then return 'is_self'; end if;
  if cardinality(p) = 0 then delete from public.staff where user_id = uid; return 'removed'; end if;
  insert into public.staff (user_id, perms, added_by) values (uid, p, (select auth.uid()))
  on conflict (user_id) do update set perms = excluded.perms, added_by = excluded.added_by;
  return 'ok';
end $$;
revoke all on function public.staff_set(text, text[]) from public, anon;
grant execute on function public.staff_set(text, text[]) to authenticated;

create or replace function public.staff_remove(member_email text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_perm('team') then raise exception 'not allowed'; end if;
  delete from public.staff s using auth.users u
  where u.id = s.user_id and lower(u.email) = lower(trim(member_email)) and not s.is_owner and s.user_id <> (select auth.uid());
  return 'ok';
end $$;
revoke all on function public.staff_remove(text) from public, anon;
grant execute on function public.staff_remove(text) to authenticated;

-- 2) Live-stream links by event id. Everyone can read them; the owner and members with the streams permission can change them.
create table if not exists public.streams (
  event_id text primary key check (event_id ~ '^[a-z0-9-]{1,80}$'),
  url text not null check (url like 'https://%' and char_length(url) <= 500),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
alter table public.streams enable row level security;
drop policy if exists "streams are public" on public.streams;
create policy "streams are public" on public.streams for select using (true);
drop policy if exists "team adds streams" on public.streams;
create policy "team adds streams" on public.streams for insert to authenticated with check ((select public.has_perm('streams')));
drop policy if exists "team changes streams" on public.streams;
create policy "team changes streams" on public.streams for update to authenticated using ((select public.has_perm('streams'))) with check ((select public.has_perm('streams')));
drop policy if exists "team removes streams" on public.streams;
create policy "team removes streams" on public.streams for delete to authenticated using ((select public.has_perm('streams')));

-- 3) Make YOUR account the owner: put your BB365 sign-in email between the quotes.
insert into public.staff (user_id, is_owner, perms)
select id, true, array['streams', 'results', 'events', 'news', 'team'] from auth.users where lower(email) = lower('PUT-YOUR-EMAIL-HERE')
on conflict (user_id) do update set is_owner = true, perms = excluded.perms;
