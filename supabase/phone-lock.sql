-- Phone number lock: once an account has a phone number, nobody can change or remove it from the website or with their
-- own login (a different number goes in as the secondary / parent contact).
-- Only an administrator can, in Supabase. The server (service key) and the Supabase SQL Editor are not affected.
-- Safe to run more than once. Run on STAGING first, then on LIVE.
create or replace function public.keep_profile_phone() returns trigger
language plpgsql set search_path = public as $$
begin
  if coalesce(trim(old.phone), '') <> '' and new.phone is distinct from old.phone
     and current_user in ('anon', 'authenticated') then
    raise exception 'a phone number on file cannot be changed or removed';
  end if;
  return new;
end $$;
drop trigger if exists keep_profile_phone on public.profiles;
create trigger keep_profile_phone before update on public.profiles
  for each row execute function public.keep_profile_phone();
