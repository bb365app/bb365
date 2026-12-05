-- BB365 database, step 5: shows added by the team, and news edits (admin panel > Events, News).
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
