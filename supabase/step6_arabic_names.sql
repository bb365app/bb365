-- BB365 database, step 6: Arabic athlete names written by the team (admin panel > Live results > Arabic names).
-- Paste all of this in Supabase > SQL Editor > New query, then press Run. Safe to run again. Needs step 3 (the team).
create table if not exists public.name_ar (
  en text primary key check (char_length(trim(en)) between 1 and 80),
  ar text not null check (char_length(trim(ar)) between 1 and 80),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
alter table public.name_ar enable row level security;
drop policy if exists "arabic names are public" on public.name_ar;
create policy "arabic names are public" on public.name_ar for select using (true);
drop policy if exists "team adds arabic names" on public.name_ar;
create policy "team adds arabic names" on public.name_ar for insert to authenticated with check ((select public.has_perm('results')) or (select public.has_perm('news')));
drop policy if exists "team changes arabic names" on public.name_ar;
create policy "team changes arabic names" on public.name_ar for update to authenticated using ((select public.has_perm('results')) or (select public.has_perm('news'))) with check ((select public.has_perm('results')) or (select public.has_perm('news')));
drop policy if exists "team removes arabic names" on public.name_ar;
create policy "team removes arabic names" on public.name_ar for delete to authenticated using ((select public.has_perm('results')) or (select public.has_perm('news')));
