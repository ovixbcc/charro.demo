-- Phone number lock: once an account has a phone number, it can be CHANGED to another number but never blanked.
-- The website already refuses an empty number. This makes the database refuse it too, even if someone talks to the
-- database directly with their own login. The server (service key) and the Supabase SQL Editor are not affected.
-- Safe to run more than once. Run on STAGING first, then on LIVE.
create or replace function public.keep_profile_phone() returns trigger
language plpgsql set search_path = public as $$
begin
  if coalesce(trim(old.phone), '') <> '' and coalesce(trim(new.phone), '') = ''
     and current_user in ('anon', 'authenticated') then
    raise exception 'a phone number on file cannot be removed';
  end if;
  return new;
end $$;
drop trigger if exists keep_profile_phone on public.profiles;
create trigger keep_profile_phone before update on public.profiles
  for each row execute function public.keep_profile_phone();
