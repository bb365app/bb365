-- BB365 database, step 7: two new team permissions for the admin panel.
--   members:     find a member, change an offensive name, block or unblock them, delete their account
--   predictions: change when picks close for a show (if its date moves)
-- Paste all of this in Supabase > SQL Editor > New query, then press Run. Safe to run again. Needs steps 1, 3 and 5.

-- 1) Allow the two new permissions.
alter table public.staff drop constraint if exists staff_perms_check;
alter table public.staff add constraint staff_perms_check
  check (perms <@ array['streams', 'results', 'events', 'news', 'team', 'members', 'predictions']::text[]);

create or replace function public.staff_set(member_email text, new_perms text[], hours int default null) returns text
language plpgsql security definer set search_path = '' as $$
declare uid uuid; p text[]; ends timestamptz;
begin
  if not public.has_perm('team') then raise exception 'not allowed'; end if;
  if hours is not null and (hours < 0 or hours > 8760) then raise exception 'bad time'; end if;
  p := coalesce(array(select distinct x from unnest(new_perms) x
        where x = any (array['streams', 'results', 'events', 'news', 'team', 'members', 'predictions'])), '{}');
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

-- 2) Members. A blocked member cannot sign in and cannot save picks.
alter table public.profiles add column if not exists blocked boolean not null default false;

-- picks: also refuse a blocked member
drop policy if exists "add own picks" on public.predictions;
create policy "add own picks" on public.predictions for insert to authenticated
  with check ((select auth.uid()) = user_id and public.show_open(show_id)
              and not exists (select 1 from public.profiles where id = (select auth.uid()) and blocked));
drop policy if exists "change own picks" on public.predictions;
create policy "change own picks" on public.predictions for update to authenticated
  using ((select auth.uid()) = user_id and public.show_open(show_id))
  with check ((select auth.uid()) = user_id and public.show_open(show_id)
              and not exists (select 1 from public.profiles where id = (select auth.uid()) and blocked));

-- members cannot set "blocked" on themselves (only these functions can)
revoke update on public.profiles from authenticated;
grant update (name, country, lang) on public.profiles to authenticated;

-- find members by email or name (newest first, 50 at most)
drop function if exists public.member_find(text);
create function public.member_find(q text) returns table (id uuid, email text, name text, blocked boolean, joined timestamptz, picks bigint, team boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_perm('members') then raise exception 'not allowed'; end if;
  return query
    select u.id, u.email::text, coalesce(p.name, ''), coalesce(p.blocked, false), u.created_at,
           (select count(*) from public.predictions x where x.user_id = u.id),
           exists (select 1 from public.staff s where s.user_id = u.id)
    from auth.users u left join public.profiles p on p.id = u.id
    where coalesce(trim(q), '') = '' or u.email ilike '%' || trim(q) || '%' or p.name ilike '%' || trim(q) || '%'
    order by u.created_at desc limit 50;
end $$;
revoke all on function public.member_find(text) from public, anon;
grant execute on function public.member_find(text) to authenticated;

-- the team cannot act on the owner, on another team member, or on themselves
create or replace function public.member_guard(uid uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when uid = (select auth.uid()) then 'is_self'
              when exists (select 1 from public.staff where user_id = uid) then 'is_team'
              when not exists (select 1 from auth.users where id = uid) then 'no_account'
              else 'ok' end
$$;
revoke all on function public.member_guard(uuid) from public, anon, authenticated;

create or replace function public.member_rename(uid uuid, new_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare g text; n text := left(trim(coalesce(new_name, '')), 40);
begin
  if not public.has_perm('members') then raise exception 'not allowed'; end if;
  g := public.member_guard(uid); if g <> 'ok' then return g; end if;
  if char_length(n) < 2 then return 'bad_name'; end if;
  update public.profiles set name = n where id = uid;
  update auth.users set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('name', n) where id = uid;
  return 'ok';
end $$;
revoke all on function public.member_rename(uuid, text) from public, anon;
grant execute on function public.member_rename(uuid, text) to authenticated;

create or replace function public.member_block(uid uuid, on_off boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare g text;
begin
  if not public.has_perm('members') then raise exception 'not allowed'; end if;
  g := public.member_guard(uid); if g <> 'ok' then return g; end if;
  update public.profiles set blocked = on_off where id = uid;
  update auth.users set banned_until = case when on_off then 'infinity'::timestamptz else null end where id = uid;
  if on_off then delete from auth.sessions where user_id = uid; end if; -- signs them out everywhere
  return 'ok';
end $$;
revoke all on function public.member_block(uuid, boolean) from public, anon;
grant execute on function public.member_block(uuid, boolean) to authenticated;

create or replace function public.member_delete(uid uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare g text;
begin
  if not public.has_perm('members') then raise exception 'not allowed'; end if;
  g := public.member_guard(uid); if g <> 'ok' then return g; end if;
  delete from auth.users where id = uid; -- profile and picks go with it
  return 'ok';
end $$;
revoke all on function public.member_delete(uuid) from public, anon;
grant execute on function public.member_delete(uuid) to authenticated;

-- 3) When picks close. Only the team with "predictions" can change it.
create or replace function public.show_lock_set(show text, closes timestamptz) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_perm('predictions') then raise exception 'not allowed'; end if;
  if closes is null or closes < now() - interval '30 days' or closes > now() + interval '2 years' then return 'bad_time'; end if;
  update public.shows set locks_at = closes where id = show;
  if not found then return 'no_show'; end if;
  return 'ok';
end $$;
revoke all on function public.show_lock_set(text, timestamptz) from public, anon;
grant execute on function public.show_lock_set(text, timestamptz) to authenticated;
