-- BB365 database, step 4: live results entered by the team at the venue (admin panel > Live results).
-- Paste all of this in Supabase > SQL Editor > New query, then press Run. Safe to run again.
-- Needs step 3 (the team) first.

create table if not exists public.results (
  event_id text not null check (event_id ~ '^[a-z0-9-]{1,80}$'),
  division text not null check (division in ('open', '212', 'classic', 'physique', 'wheelchair')),
  place int not null check (place between 1 and 30),
  athlete text not null check (char_length(trim(athlete)) between 1 and 80),
  country text not null default '' check (char_length(country) <= 40),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (event_id, division, place)
);
alter table public.results enable row level security;
drop policy if exists "results are public" on public.results;
create policy "results are public" on public.results for select using (true);
drop policy if exists "team adds results" on public.results;
create policy "team adds results" on public.results for insert to authenticated with check ((select public.has_perm('results')));
drop policy if exists "team changes results" on public.results;
create policy "team changes results" on public.results for update to authenticated using ((select public.has_perm('results'))) with check ((select public.has_perm('results')));
drop policy if exists "team removes results" on public.results;
create policy "team removes results" on public.results for delete to authenticated using ((select public.has_perm('results')));
