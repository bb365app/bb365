-- BB365 database, step 8: Clubs and Shop, managed from the admin panel (Admin panel > Clubs and shop).
--   partners: add, change, hide or delete clubs and products, upload their photos, and show or hide the Clubs and Shop tabs.
-- Paste all of this in Supabase > SQL Editor > New query, then press Run. Safe to run again. Needs steps 1, 3, 5 and 7.

-- 1) Allow the new permission.
alter table public.staff drop constraint if exists staff_perms_check;
alter table public.staff add constraint staff_perms_check
  check (perms <@ array['streams', 'results', 'events', 'news', 'team', 'members', 'predictions', 'partners']::text[]);

create or replace function public.staff_set(member_email text, new_perms text[], hours int default null) returns text
language plpgsql security definer set search_path = '' as $$
declare uid uuid; p text[]; ends timestamptz;
begin
  if not public.has_perm('team') then raise exception 'not allowed'; end if;
  if hours is not null and (hours < 0 or hours > 8760) then raise exception 'bad time'; end if;
  p := coalesce(array(select distinct x from unnest(new_perms) x
        where x = any (array['streams', 'results', 'events', 'news', 'team', 'members', 'predictions', 'partners'])), '{}');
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

-- 2) Clubs (gyms that signed with BB365). Price is per month in the club's own currency (KD in Kuwait, SAR in Saudi Arabia).
create table if not exists public.clubs (
  id uuid primary key default gen_random_uuid(),
  country text not null check (country in ('kw', 'sa')),
  name text not null check (char_length(trim(name)) between 2 and 80),
  name_ar text not null default '' check (char_length(name_ar) <= 80),
  area text not null default '' check (char_length(area) <= 80),
  perks text[] not null default '{}' check (cardinality(perks) <= 8),
  price numeric(10, 3) check (price is null or (price >= 0 and price < 100000)),
  price_3m numeric(10, 3) check (price_3m is null or (price_3m >= 0 and price_3m < 300000)),
  link text not null check (link like 'https://%' and char_length(link) <= 500),
  img_url text not null default '' check (img_url = '' or (img_url like 'https://%' and char_length(img_url) <= 500)),
  visible boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);

-- 3) Products (from stores that signed with BB365). Price in the country's own currency; "Buy" opens the store's link.
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  country text not null check (country in ('kw', 'sa')),
  cat text not null check (cat in ('supplements', 'clothing', 'gear')),
  name text not null check (char_length(trim(name)) between 2 and 80),
  name_ar text not null default '' check (char_length(name_ar) <= 80),
  detail text not null default '' check (char_length(detail) <= 120),
  store text not null default '' check (char_length(store) <= 60),
  price numeric(10, 3) check (price is null or (price >= 0 and price < 100000)),
  link text not null check (link like 'https://%' and char_length(link) <= 500),
  img_url text not null default '' check (img_url = '' or (img_url like 'https://%' and char_length(img_url) <= 500)),
  visible boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);

-- 4) Switches: show the Clubs tab and the Shop tab in the app's bottom bar (both off until partners sign).
create table if not exists public.app_flags (
  key text primary key check (key in ('clubs_tab', 'shop_tab')),
  "on" boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.app_flags (key, "on") values ('clubs_tab', false), ('shop_tab', false) on conflict (key) do nothing;

-- Everyone sees visible rows; the team with "partners" sees every row and can change them.
alter table public.clubs enable row level security;
alter table public.products enable row level security;
alter table public.app_flags enable row level security;

drop policy if exists "clubs are public" on public.clubs;
create policy "clubs are public" on public.clubs for select using (visible or (select public.has_perm('partners')));
drop policy if exists "team adds clubs" on public.clubs;
create policy "team adds clubs" on public.clubs for insert to authenticated with check ((select public.has_perm('partners')));
drop policy if exists "team changes clubs" on public.clubs;
create policy "team changes clubs" on public.clubs for update to authenticated using ((select public.has_perm('partners'))) with check ((select public.has_perm('partners')));
drop policy if exists "team removes clubs" on public.clubs;
create policy "team removes clubs" on public.clubs for delete to authenticated using ((select public.has_perm('partners')));

drop policy if exists "products are public" on public.products;
create policy "products are public" on public.products for select using (visible or (select public.has_perm('partners')));
drop policy if exists "team adds products" on public.products;
create policy "team adds products" on public.products for insert to authenticated with check ((select public.has_perm('partners')));
drop policy if exists "team changes products" on public.products;
create policy "team changes products" on public.products for update to authenticated using ((select public.has_perm('partners'))) with check ((select public.has_perm('partners')));
drop policy if exists "team removes products" on public.products;
create policy "team removes products" on public.products for delete to authenticated using ((select public.has_perm('partners')));

drop policy if exists "flags are public" on public.app_flags;
create policy "flags are public" on public.app_flags for select using (true);
drop policy if exists "team changes flags" on public.app_flags;
create policy "team changes flags" on public.app_flags for update to authenticated using ((select public.has_perm('partners'))) with check ((select public.has_perm('partners')));

grant select on public.clubs, public.products, public.app_flags to anon, authenticated;
grant insert, update, delete on public.clubs, public.products to authenticated;
grant update on public.app_flags to authenticated;

-- 5) Photos of clubs and products: a public folder "partners" (anyone can view; only the team with "partners" can upload or delete).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('partners', 'partners', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "team uploads partner photos" on storage.objects;
create policy "team uploads partner photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'partners' and (select public.has_perm('partners')));
drop policy if exists "team removes partner photos" on storage.objects;
create policy "team removes partner photos" on storage.objects for delete to authenticated
  using (bucket_id = 'partners' and (select public.has_perm('partners')));
