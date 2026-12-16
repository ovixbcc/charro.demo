-- Chaatro: allow the new 'affiliate' account type (affiliate partners).
-- Safe to run twice. Changes no existing row. Run on STAGING first, later on LIVE.
-- Until this is run, approving an affiliate application in the admin panel answers "ROLE_SQL_NEEDED".

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('student','teacher','admin','institution','affiliate'));

-- check: should list the five roles
select pg_get_constraintdef(oid) as allowed_roles from pg_constraint where conname = 'profiles_role_check';
