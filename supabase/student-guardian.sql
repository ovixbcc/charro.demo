-- Chaatro - a student's parent/guardian (name + contact number), both optional, shown on the student's own profile.
-- Additive only and safe to run more than once. Nothing existing is changed or deleted.

alter table public.profiles add column if not exists guardian_name text;
alter table public.profiles add column if not exists guardian_phone text;
