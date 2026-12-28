-- Step 9: friend leagues, the season table, and scoring from the official placings.
-- Paste all of this in Supabase > SQL Editor > New query, then press Run.
-- Safe to run again. Needs steps 1 to 7. It adds new tables and functions and changes no existing row.

-- 1) Six Gulf countries instead of two.
alter table public.profiles drop constraint if exists profiles_country_check;
alter table public.profiles add constraint profiles_country_check check (country in ('kw', 'sa', 'ae', 'bh', 'qa', 'om'));

-- 2) The same man cannot fill two places (rows saved before today are left as they are).
alter table public.predictions drop constraint if exists predictions_no_repeat;
alter table public.predictions add constraint predictions_no_repeat check (
  (cardinality(picks) < 2 or picks[1] <> picks[2]) and (cardinality(picks) < 3 or (picks[3] <> picks[1] and picks[3] <> picks[2]))) not valid;
create index if not exists predictions_round on public.predictions (show_id, division);

-- 3) The three official names of a finished round. Each place holds every spelling of the name that was on the competitor list.
create table if not exists public.round_results (
  show_id text not null references public.shows (id) on delete cascade,
  division text not null check (division in ('open', '212', 'classic', 'physique', 'wheelchair')),
  first text[] not null check (cardinality(first) between 1 and 8),
  second text[] not null check (cardinality(second) between 1 and 8),
  third text[] not null check (cardinality(third) between 1 and 8),
  scored_at timestamptz not null default now(),
  scored_by uuid default auth.uid(),
  primary key (show_id, division)
);
alter table public.round_results enable row level security;
drop policy if exists "round results are public" on public.round_results;
create policy "round results are public" on public.round_results for select using (true);
revoke insert, update, delete, truncate on public.round_results from anon, authenticated;
grant select on public.round_results to anon, authenticated;

-- 5 for the winner, 3 for second, 2 for third, 1 for a podium man in another place. One pick counts once for each place.
create or replace function public.pick_score(p text[], r public.round_results) returns table (points int, exact int)
language sql immutable set search_path = '' as $$
  select coalesce(sum(case when y.i = y.place then (array[5, 3, 2])[y.i] else 1 end), 0)::int, count(*) filter (where y.i = y.place)::int
  from (select distinct on (x.place) x.i, x.place
        from (select i, case when p[i] = any (r.first) then 1 when p[i] = any (r.second) then 2 when p[i] = any (r.third) then 3 end as place
              from generate_series(1, 3) i) x
        where x.place is not null order by x.place, (x.i = x.place) desc, x.i) y
$$;
revoke all on function public.pick_score(text[], public.round_results) from public, anon, authenticated;

-- 4) Leagues. Nobody reads or writes these tables directly; the functions below do it and check who is asking.
create table if not exists public.leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 40),
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  owner uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.league_members (
  league_id uuid not null references public.leagues (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (league_id, user_id)
);
create index if not exists league_members_user on public.league_members (user_id);
alter table public.leagues enable row level security;
alter table public.league_members enable row level security;
revoke all on public.leagues, public.league_members from anon, authenticated;

-- an empty league removes itself (its last member left or deleted the account)
create or replace function public.league_sweep() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.leagues l where l.id = old.league_id and not exists (select 1 from public.league_members m where m.league_id = l.id);
  return null;
end $$;
revoke all on function public.league_sweep() from public, anon, authenticated;
drop trigger if exists league_sweep on public.league_members;
create trigger league_sweep after delete on public.league_members for each row execute function public.league_sweep();

-- the owner, or the longest-standing member if the owner's account is gone
create or replace function public.league_owner(l uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(x.owner, (select m.user_id from public.league_members m where m.league_id = x.id order by m.joined_at, m.user_id limit 1))
  from public.leagues x where x.id = l
$$;
create or replace function public.in_league(l uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.league_members where league_id = l and user_id = (select auth.uid()))
$$;
create or replace function public.league_code() returns text
language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 6)
$$;
create or replace function public.is_blocked() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and blocked)
$$;
revoke all on function public.league_owner(uuid), public.in_league(uuid), public.league_code(), public.is_blocked() from public, anon, authenticated;

-- a code nobody else has
create or replace function public.fresh_code() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare c text;
begin
  loop c := public.league_code(); exit when not exists (select 1 from public.leagues where code = c); end loop;
  return c;
end $$;
revoke all on function public.fresh_code() from public, anon, authenticated;

create or replace function public.league_create(league_name text) returns json
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); n text := trim(coalesce(league_name, '')); l public.leagues;
begin
  if me is null then return json_build_object('error', 'sign_in'); end if;
  if public.is_blocked() then return json_build_object('error', 'blocked'); end if;
  if char_length(n) not between 2 and 40 then return json_build_object('error', 'bad_name'); end if;
  perform pg_advisory_xact_lock(hashtext(me::text)); -- two taps at once cannot pass the limits
  if (select count(*) from public.leagues where owner = me) >= 10 or (select count(*) from public.league_members where user_id = me) >= 30
    then return json_build_object('error', 'too_many'); end if;
  insert into public.leagues (name, code, owner) values (n, public.fresh_code(), me) returning * into l;
  insert into public.league_members (league_id, user_id) values (l.id, me);
  return json_build_object('id', l.id, 'name', l.name, 'code', l.code);
end $$;

create or replace function public.league_join(join_code text) returns json
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); l public.leagues;
begin
  if me is null then return json_build_object('error', 'sign_in'); end if;
  if public.is_blocked() then return json_build_object('error', 'blocked'); end if;
  select * into l from public.leagues where code = upper(trim(coalesce(join_code, ''))) for update;
  if l.id is null then perform pg_sleep(0.4); return json_build_object('error', 'no_league'); end if; -- guessing codes stays slow
  if not public.in_league(l.id) then
    if (select count(*) from public.league_members where user_id = me) >= 30 then return json_build_object('error', 'too_many'); end if;
    if (select count(*) from public.league_members where league_id = l.id) >= 100 then return json_build_object('error', 'full'); end if;
    insert into public.league_members (league_id, user_id) values (l.id, me) on conflict do nothing;
  end if;
  return json_build_object('id', l.id, 'name', l.name);
end $$;

create or replace function public.league_leave(league uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if not public.in_league(league) then return 'not_member'; end if;
  delete from public.league_members where league_id = league and user_id = me;
  update public.leagues set owner = (select m.user_id from public.league_members m where m.league_id = league order by m.joined_at, m.user_id limit 1)
  where id = league and owner = me;
  return 'ok';
end $$;

create or replace function public.league_rename(league uuid, new_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare n text := trim(coalesce(new_name, ''));
begin
  if public.league_owner(league) is distinct from (select auth.uid()) or (select auth.uid()) is null then return 'not_owner'; end if;
  if char_length(n) not between 2 and 40 then return 'bad_name'; end if;
  update public.leagues set name = n where id = league;
  return 'ok';
end $$;

create or replace function public.league_new_code(league uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  if public.league_owner(league) is distinct from (select auth.uid()) or (select auth.uid()) is null then return 'not_owner'; end if;
  c := public.fresh_code(); update public.leagues set code = c where id = league;
  return c;
end $$;

-- removing a member also changes the code, so the old invitation stops working
create or replace function public.league_kick(league uuid, member uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if public.league_owner(league) is distinct from (select auth.uid()) or (select auth.uid()) is null or member = (select auth.uid()) then return 'not_owner'; end if;
  delete from public.league_members where league_id = league and user_id = member;
  if found then update public.leagues set code = public.fresh_code() where id = league; end if;
  return 'ok';
end $$;

-- 5) Points. The server counts them, so nobody can edit his own.
create or replace function public.season_start() returns timestamptz
language sql stable security definer set search_path = '' as $$
  select date_trunc('year', coalesce(max(s.locks_at), now()) + interval '3 hours') - interval '3 hours'
  from public.round_results r join public.shows s on s.id = r.show_id
$$;
create or replace function public.score_lines(who uuid[], since timestamptz) returns table (user_id uuid, points int, exact int, rounds int)
language sql stable security definer set search_path = '' as $$
  select p.user_id, sum(k.points)::int, sum(k.exact)::int, count(distinct p.show_id)::int
  from public.round_results r
  join public.shows s on s.id = r.show_id and s.locks_at > since
  join public.predictions p on p.show_id = r.show_id and p.division = r.division
  cross join lateral public.pick_score(p.picks, r) k
  where who is null or p.user_id = any (who)
  group by p.user_id
$$;
revoke all on function public.season_start(), public.score_lines(uuid[], timestamptz) from public, anon, authenticated;

create or replace function public.league_lines(league uuid) returns table (user_id uuid, name text, country text, points int, exact int, rounds int, place int, me boolean)
language sql stable security definer set search_path = '' as $$
  select m.user_id, coalesce(p.name, ''), coalesce(p.country, ''), coalesce(s.points, 0), coalesce(s.exact, 0), coalesce(s.rounds, 0),
         rank() over (order by coalesce(s.points, 0) desc, coalesce(s.exact, 0) desc)::int, m.user_id = (select auth.uid())
  from public.league_members m
  join public.leagues l on l.id = m.league_id
  left join public.profiles p on p.id = m.user_id
  left join public.score_lines(array(select x.user_id from public.league_members x where x.league_id = league), (select y.created_at from public.leagues y where y.id = league)) s on s.user_id = m.user_id
  where m.league_id = league
$$;
revoke all on function public.league_lines(uuid) from public, anon, authenticated;

create or replace function public.league_table(league uuid) returns table (user_id uuid, name text, country text, points int, exact int, rounds int, place int, me boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.in_league(league) then raise exception 'not allowed'; end if;
  return query select * from public.league_lines(league) x order by x.place, x.name;
end $$;

create or replace function public.my_leagues() returns table (id uuid, name text, code text, owner boolean, members int, place int, points int)
language sql stable security definer set search_path = '' as $$
  select l.id, l.name, l.code, public.league_owner(l.id) = (select auth.uid()), x.members, x.place, x.points
  from public.league_members m
  join public.leagues l on l.id = m.league_id
  cross join lateral (select count(*)::int as members, max(y.place) filter (where y.me) as place, max(y.points) filter (where y.me) as points from public.league_lines(l.id) y) x
  where m.user_id = (select auth.uid())
  order by m.joined_at
$$;

-- what the members picked, only after the round has closed
create or replace function public.league_picks(league uuid, show text) returns table (user_id uuid, name text, division text, picks text[], points int)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.in_league(league) then raise exception 'not allowed'; end if;
  if not exists (select 1 from public.shows s where s.id = league_picks.show and s.locks_at <= now()) then return; end if;
  return query
    select p.user_id, coalesce(f.name, ''), p.division, p.picks, case when r.show_id is null then null else (select k.points from public.pick_score(p.picks, r) k) end
    from public.league_members m
    join public.predictions p on p.user_id = m.user_id and p.show_id = league_picks.show
    left join public.profiles f on f.id = p.user_id
    left join public.round_results r on r.show_id = p.show_id and r.division = p.division
    where m.league_id = league;
end $$;

-- the season table: the best 100, for everyone or for one country
create or replace function public.leaderboard(area text default null) returns table (user_id uuid, name text, country text, points int, exact int, rounds int, place int, me boolean)
language sql stable security definer set search_path = '' as $$
  select s.user_id, p.name, p.country, s.points, s.exact, s.rounds, rank() over (order by s.points desc, s.exact desc)::int, coalesce(s.user_id = (select auth.uid()), false)
  from public.score_lines(null, public.season_start()) s
  join public.profiles p on p.id = s.user_id and not p.blocked
  where area is null or p.country = area
  order by 7, 2 limit 100
$$;

-- 6) The team's side (permission "predictions"): open a round, and confirm its official placings.
create or replace function public.round_open(show text, closes timestamptz) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_perm('predictions') then raise exception 'not allowed'; end if;
  if show is null or char_length(trim(show)) not between 3 and 120 then return 'bad_name'; end if;
  if closes is null or closes < now() - interval '60 days' or closes > now() + interval '2 years' then return 'bad_time'; end if;
  insert into public.shows (id, name, locks_at) values (trim(show), trim(show), closes) on conflict (id) do nothing;
  return case when found then 'ok' else 'exists' end;
end $$;

create or replace function public.round_score(show text, division text, first text[], second text[], third text[]) returns json
language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_perm('predictions') then raise exception 'not allowed'; end if;
  if not exists (select 1 from public.shows s where s.id = round_score.show) then return json_build_object('error', 'no_show'); end if;
  if public.show_open(round_score.show) then return json_build_object('error', 'still_open'); end if;
  if round_score.first && round_score.second or round_score.first && round_score.third or round_score.second && round_score.third then return json_build_object('error', 'repeat'); end if;
  insert into public.round_results as r (show_id, division, first, second, third)
  values (round_score.show, round_score.division, round_score.first, round_score.second, round_score.third)
  on conflict on constraint round_results_pkey do update set first = excluded.first, second = excluded.second, third = excluded.third, scored_at = now(), scored_by = (select auth.uid());
  return json_build_object('ok', true, 'members', (select count(*) from public.predictions p where p.show_id = round_score.show and p.division = round_score.division));
end $$;

create or replace function public.rounds_scored() returns table (show_id text, division text)
language sql stable security definer set search_path = '' as $$
  select r.show_id, r.division from public.round_results r
$$;

-- 7) Who may call what.
revoke all on function public.league_create(text), public.league_join(text), public.league_leave(uuid), public.league_rename(uuid, text), public.league_new_code(uuid),
  public.league_kick(uuid, uuid), public.league_table(uuid), public.my_leagues(), public.league_picks(uuid, text), public.leaderboard(text),
  public.round_open(text, timestamptz), public.round_score(text, text, text[], text[], text[]), public.rounds_scored() from public, anon;
grant execute on function public.league_create(text), public.league_join(text), public.league_leave(uuid), public.league_rename(uuid, text), public.league_new_code(uuid),
  public.league_kick(uuid, uuid), public.league_table(uuid), public.my_leagues(), public.league_picks(uuid, text),
  public.round_open(text, timestamptz), public.round_score(text, text, text[], text[], text[]) to authenticated;
grant execute on function public.leaderboard(text), public.rounds_scored() to anon, authenticated;
-- 8) Let everyone read what the team adds (streams, live placings, shows, headline edits, Arabic names). The tables already have
--    their rules from steps 3 to 6, and those rules still decide who may write; only the basic permission was missing.
alter table public.streams enable row level security;
alter table public.results enable row level security;
alter table public.team_events enable row level security;
alter table public.news_edits enable row level security;
alter table public.name_ar enable row level security;
grant select on public.streams, public.results, public.team_events, public.news_edits, public.name_ar to anon, authenticated;
grant insert, update, delete on public.streams, public.results, public.team_events, public.news_edits, public.name_ar to authenticated;

notify pgrst, 'reload schema';
