-- Chaatro - profile picture. By default a user's Google photo is shown; this column holds the
-- picture they uploaded themselves instead (a small data URL). Empty/null means "use the Google photo".
-- Additive only and safe to run more than once. Nothing existing is changed or deleted.

alter table public.profiles
  add column if not exists avatar text;
