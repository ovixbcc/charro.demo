-- Chaatro - every database change that is waiting, in ONE file. Run it once on staging and once on live.
-- Additive only and safe to run more than once. Nothing existing is changed or deleted.

-- 1) A student's parent / guardian (name + contact number), both optional - shown on the student's own profile.
alter table public.profiles add column if not exists guardian_name text;
alter table public.profiles add column if not exists guardian_phone text;

-- 2) The public contact / support form can carry an optional e-mail address.
alter table public.contact_messages add column if not exists email text;
