-- BB365 database, step 2: let a member delete their own account (the App Store requires this).
-- Paste in Supabase > SQL Editor > New query, then press Run.
create or replace function public.delete_me() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = (select auth.uid());
$$;
revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;
