-- Chaatro: allow the new 'professional' account type (professional services: doctor, engineer, psychologist ...).
-- Safe to run twice. Changes no existing row. Run on STAGING first, later on LIVE.
-- Until this is run, approving a professional application in the admin panel answers "ROLE_SQL_NEEDED".
-- It keeps 'affiliate' in the list, so it is safe whether or not affiliate-role.sql was run before.

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('student','teacher','admin','institution','affiliate','professional'));

-- check: should list the six roles
select pg_get_constraintdef(oid) as allowed_roles from pg_constraint where conname = 'profiles_role_check';
