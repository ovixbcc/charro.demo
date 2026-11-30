-- Chaatro - stage 3: the teacher application records which version(s) a teacher can teach in,
-- and any subject they typed themselves when "Other" was chosen.
-- Additive only and safe to run more than once. Nothing existing is changed or deleted.

alter table public.teacher_applications
  add column if not exists versions text[] not null default '{}';

alter table public.teacher_applications
  add column if not exists subjects_other text;
