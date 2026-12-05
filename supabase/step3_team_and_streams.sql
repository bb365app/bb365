-- BB365 database, step 3: the team (roles) and live-stream links for the admin panel.
-- Paste all of this in Supabase > SQL Editor > New query.
-- FIRST: on the last lines, put the email you sign in to BB365 with between the quotes. Then press Run.
-- Safe to run again: it only adds what is missing.

-- 1) The team. Roles: owner (everything + manages the team), admin (everything except the team),
--    streams (live-stream links), results (live results at the venue), editor (events and news).
create table if not exists public.staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'streams', 'results', 'editor')),
  added_at timestamptz not null default now(),
  added_by uuid
);
alter table public.staff enable row level security;
drop policy if exists "see own team row" on public.staff;
create policy "see own team row" on public.staff for select to authenticated using ((select auth.uid()) = user_id);
-- no insert/update/delete policies: the team changes only through the owner functions below

create or replace function public.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select role from public.staff where user_id = (select auth.uid())), '');
$$;
revoke all on function public.my_role() from public;
grant execute on function public.my_role() to anon, authenticated;

-- true for the owner, admins, and anyone whose role is in the list
create or replace function public.has_role(roles text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff where user_id = (select auth.uid()) and (role in ('owner', 'admin') or role = any (roles)));
$$;
revoke all on function public.has_role(text[]) from public;
grant execute on function public.has_role(text[]) to anon, authenticated;

-- Owner only: see the team, add or change a member by email, remove a member.
create or replace function public.staff_list() returns table (email text, role text, added_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if public.my_role() <> 'owner' then raise exception 'not allowed'; end if;
  return query select u.email::text, s.role, s.added_at from public.staff s join auth.users u on u.id = s.user_id order by s.added_at;
end $$;
revoke all on function public.staff_list() from public, anon;
grant execute on function public.staff_list() to authenticated;

create or replace function public.staff_set(member_email text, new_role text) returns text
language plpgsql security definer set search_path = '' as $$
declare uid uuid;
begin
  if public.my_role() <> 'owner' then raise exception 'not allowed'; end if;
  if new_role not in ('admin', 'streams', 'results', 'editor') then raise exception 'bad role'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(member_email));
  if uid is null then return 'no_account'; end if;
  if uid = (select auth.uid()) then return 'is_owner'; end if;
  insert into public.staff (user_id, role, added_by) values (uid, new_role, (select auth.uid()))
  on conflict (user_id) do update set role = excluded.role, added_by = excluded.added_by
  where public.staff.role <> 'owner';
  return 'ok';
end $$;
revoke all on function public.staff_set(text, text) from public, anon;
grant execute on function public.staff_set(text, text) to authenticated;

create or replace function public.staff_remove(member_email text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if public.my_role() <> 'owner' then raise exception 'not allowed'; end if;
  delete from public.staff s using auth.users u
  where u.id = s.user_id and lower(u.email) = lower(trim(member_email)) and s.role <> 'owner';
  return 'ok';
end $$;
revoke all on function public.staff_remove(text) from public, anon;
grant execute on function public.staff_remove(text) to authenticated;

-- 2) Live-stream links by event id. Everyone can read them; owner, admins and the streams role can change them.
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
create policy "team adds streams" on public.streams for insert to authenticated with check ((select public.has_role(array['streams'])));
drop policy if exists "team changes streams" on public.streams;
create policy "team changes streams" on public.streams for update to authenticated using ((select public.has_role(array['streams']))) with check ((select public.has_role(array['streams'])));
drop policy if exists "team removes streams" on public.streams;
create policy "team removes streams" on public.streams for delete to authenticated using ((select public.has_role(array['streams'])));

-- 3) Make YOUR account the owner: put your BB365 sign-in email between the quotes.
insert into public.staff (user_id, role)
select id, 'owner' from auth.users where lower(email) = lower('PUT-YOUR-EMAIL-HERE')
on conflict (user_id) do update set role = 'owner';
