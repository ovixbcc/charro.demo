-- Remembers that a person signed in from the "Become a mentor" page, so that logging in again before the application is sent
-- opens the application page and not the student portal. Safe to run more than once. Nothing else changes.
alter table public.profiles add column if not exists mentor_intent boolean not null default false;
notify pgrst, 'reload schema';
