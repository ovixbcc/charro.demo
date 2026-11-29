-- ============================================================================
-- Chaatro — full database setup for a Supabase project (e.g. PRODUCTION).
-- One file, in the right order. Additive only and safe to run more than once:
-- it creates what is missing and never deletes or changes existing data.
-- Run it in: Supabase (the LIVE project) -> SQL Editor -> New query -> Run.
-- ============================================================================

-- ############################ PART 1: profiles, orders, storage ############################
-- Chaatro: Supabase schema (additive only; safe to run more than once)

-- 1) Profiles: one row per logged-in user (filled automatically on sign-up)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  email text,
  avatar_url text,
  role text not null default 'student' check (role in ('student', 'teacher', 'admin')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, avatar_url)
  values (new.id,
          coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
          new.email,
          new.raw_user_meta_data ->> 'avatar_url')
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2) Orders / payments (EPS). Written only by the server (service role).
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_id text not null,
  txn text unique,
  user_id uuid references auth.users (id) on delete set null,
  customer_name text,
  customer_phone text,
  customer_email text,
  product text,
  amount numeric(12,2) not null,
  currency text not null default 'BDT',
  gateway text not null default 'eps',
  sandbox boolean not null default true,
  status text not null default 'PENDING' check (status in ('PENDING','SUCCESS','FAILED','CANCEL','UNKNOWN')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_user_idx on public.orders (user_id);
create index if not exists orders_status_idx on public.orders (status);

-- 3) Row Level Security
alter table public.profiles enable row level security;
alter table public.orders enable row level security;

drop policy if exists "profiles read own" on public.profiles;
create policy "profiles read own" on public.profiles for select to authenticated using (auth.uid() = id);
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id and role = 'student');
drop policy if exists "orders read own" on public.orders;
create policy "orders read own" on public.orders for select to authenticated using (auth.uid() = user_id);
-- (no insert/update policies on orders: only the server's service-role key can write)

-- 4) Storage: public-read bucket for course/teacher images, uploads only into the user's own folder
insert into storage.buckets (id, name, public) values ('media', 'media', true)
  on conflict (id) do nothing;
drop policy if exists "media public read" on storage.objects;
create policy "media public read" on storage.objects for select using (bucket_id = 'media');
drop policy if exists "media own upload" on storage.objects;
create policy "media own upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "media own delete" on storage.objects;
create policy "media own delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);


-- ############################ PART 2: roles (admin levels, institution) ############################
-- Phase 1: roles. Additive and safe to run twice. Existing rows/data are not changed.

-- 1) allow the 'institution' role
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('student','teacher','admin','institution'));

-- 2) admin staff level (only meaningful when role = 'admin')
alter table public.profiles add column if not exists admin_level text;
alter table public.profiles drop constraint if exists profiles_admin_level_check;
alter table public.profiles add constraint profiles_admin_level_check
  check (admin_level is null or admin_level in ('super','accounts','academic','dev'));

-- 3) nobody can change role / admin_level from the browser. Requests coming from the website (anon key or a logged-in user)
--    run as the database roles 'anon' / 'authenticated'; the server's service-role key and the Supabase SQL Editor do not.
--    (Deliberately NOT security definer: inside a definer function current_user would be the owner and the check would never fire.)
create or replace function public.protect_profile_roles() returns trigger
language plpgsql set search_path = public as $$
begin
  if (new.role is distinct from old.role or new.admin_level is distinct from old.admin_level)
     and current_user in ('anon', 'authenticated') then
    raise exception 'role and admin_level can only be changed by an administrator in Supabase';
  end if;
  return new;
end $$;

drop trigger if exists protect_profile_roles on public.profiles;
create trigger protect_profile_roles before update on public.profiles
  for each row execute function public.protect_profile_roles();



-- ############################ PART 3: saved forms (teacher / contact / institution) ############################
-- Chaatro: saved forms (teacher applications, contact messages, institution applications)
-- Additive only; safe to run more than once. Does NOT touch profiles/orders.
-- RLS is ON with NO policies: the browser cannot read or write these tables.
-- Only the server (service role key, in /api/forms) can insert; admins read them in the Supabase dashboard.

create table if not exists public.teacher_applications (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique,
  full_name text not null,
  phone text not null,
  email text not null,
  district text,
  institution text,
  dept text,
  status text,
  year text,
  subjects text[] not null default '{}',
  programs text[] not null default '{}',
  formats text[] not null default '{}',
  experience_years numeric(4,1),
  video_url text,
  bio text,
  referral text,
  files jsonb not null default '[]'::jsonb,   -- [{key, path, name, size}] paths inside private bucket "form-files"
  user_id uuid references auth.users (id) on delete set null,
  review_status text not null default 'pending' check (review_status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  topic text,
  message text not null,
  user_id uuid references auth.users (id) on delete set null,
  handled boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.institution_applications (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique,
  name text not null,
  type text,
  est_students integer,
  address text,
  contact_person text not null,
  designation text,
  phone text not null,
  email text not null,
  requirements text,
  files jsonb not null default '[]'::jsonb,
  user_id uuid references auth.users (id) on delete set null,
  review_status text not null default 'pending' check (review_status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);

alter table public.teacher_applications enable row level security;
alter table public.contact_messages enable row level security;
alter table public.institution_applications enable row level security;
-- (intentionally no policies)

-- Private bucket for CVs / ID documents / photos / logos (5 MB per file, no public access)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('form-files', 'form-files', false, 5242880,
        array['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','image/jpeg','image/png'])
on conflict (id) do nothing;


-- ############################ PART 4: admin panel storage ############################
-- Chaatro admin panel storage. Additive only; safe to run more than once.
-- Creates 2 NEW tables. Does NOT change profiles, orders, the form tables or storage.
-- RLS is ON with NO policies: browsers cannot read or write. Only the website server (service role) can.

create table if not exists public.admin_records (
  collection  text not null check (collection ~ '^[a-z][a-z0-9_]{1,39}$'),      -- which menu, e.g. 'courses', 'blogs'
  id          text not null check (char_length(id) between 1 and 80),
  data        jsonb not null default '{}'::jsonb check (octet_length(data::text) <= 1500000),
  version     integer not null default 1,                                       -- stops two admins overwriting each other
  last_reason text,
  deleted_at  timestamptz,                                                      -- deleted items are only hidden, so they can be restored
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  updated_by  uuid references auth.users (id) on delete set null,
  primary key (collection, id)
);

create table if not exists public.admin_history (
  id         bigint generated always as identity primary key,
  collection text not null,
  record_id  text not null,
  action     text not null check (action in ('create','update','delete','restore')),
  data       jsonb,
  reason     text,
  by_user    uuid references auth.users (id) on delete set null,
  at         timestamptz not null default now()
);
create index if not exists admin_history_at_idx on public.admin_history (at desc);

-- every save is written to the history automatically (the "decision log")
create or replace function public.log_admin_record() returns trigger
language plpgsql set search_path = public as $$
declare act text;
begin
  if tg_op = 'INSERT' then act := 'create';
  elsif new.deleted_at is not null and old.deleted_at is null then act := 'delete';
  elsif new.deleted_at is null and old.deleted_at is not null then act := 'restore';
  else act := 'update';
  end if;
  insert into public.admin_history (collection, record_id, action, data, reason, by_user)
  values (new.collection, new.id, act, new.data, new.last_reason, new.updated_by);
  return new;
end $$;

drop trigger if exists log_admin_record on public.admin_records;
create trigger log_admin_record after insert or update on public.admin_records
  for each row execute function public.log_admin_record();

alter table public.admin_records enable row level security;
alter table public.admin_history enable row level security;
revoke all on public.admin_records, public.admin_history from anon, authenticated;
-- only the website server may use these tables (no delete; history can never be edited)
grant select, insert, update on public.admin_records to service_role;
grant select, insert on public.admin_history to service_role;
-- (intentionally no policies)


-- ############################ PART 5: extra columns added later ############################
-- what was bought (used by "My courses", analytics, class schedule, enrolment checks)
alter table public.orders add column if not exists kind text;
alter table public.orders add column if not exists cid  text;
alter table public.orders add column if not exists fmt  text;
alter table public.orders add column if not exists plan text;
create index if not exists orders_cid_idx on public.orders (cid);
-- the phone number collected after Google sign-in
alter table public.profiles add column if not exists phone text;


-- ############################ PART 6: live class schedule ############################
-- Chaatro: live class schedule (sessions + per-class reviews + per-teacher Zoom config).
-- Additive only; safe to run more than once. RLS is ON with NO policies:
-- the browser can never read or write these tables; only the website server (service role) can.

-- 1) Class sessions: one row per live class of a course.
create table if not exists public.class_sessions (
  id           uuid primary key default gen_random_uuid(),
  course_id    text not null,                         -- matches orders.cid / the course's admin_records id
  teacher_id   text,                                  -- the owning teacher's id (text: may be a legacy id)
  title        text,
  date         date not null,
  start_time   text,                                  -- e.g. "7:00 PM" (kept as text to match course.time)
  duration_min integer,
  join_url     text,                                  -- the class link (manual, or filled by Zoom)
  join_source  text not null default 'manual' check (join_source in ('manual','zoom')),
  zoom_meeting_id text,
  status       text not null default 'scheduled' check (status in ('scheduled','done','cancelled')),
  created_by   uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists class_sessions_course_idx on public.class_sessions (course_id, date);

-- 2) One review per student per class. The "review-gate": until a past class is reviewed,
--    the student's next class stays locked (enforced in the server, api/me.js).
create table if not exists public.session_reviews (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references public.class_sessions (id) on delete cascade,
  student_id  uuid not null references auth.users (id) on delete cascade,
  rating      smallint not null check (rating between 1 and 5),
  text        text,
  created_at  timestamptz not null default now(),
  unique (session_id, student_id)
);
create index if not exists session_reviews_student_idx on public.session_reviews (student_id);

-- 3) Per-teacher Zoom (Server-to-Server OAuth) credentials. Set by the teacher or by an admin.
--    SECRET: stored server-side only, never sent to any browser.
create table if not exists public.teacher_integrations (
  teacher_id         text primary key,
  zoom_account_id    text,
  zoom_client_id     text,
  zoom_client_secret text,
  updated_at         timestamptz not null default now(),
  updated_by         uuid references auth.users (id) on delete set null
);

alter table public.class_sessions enable row level security;
alter table public.session_reviews enable row level security;
alter table public.teacher_integrations enable row level security;
-- (intentionally no policies: only the service-role server key may touch these tables)


-- ============================================================================
-- AFTER this file has run: make your own account the Super Admin.
-- 1) Log in once on the live site with your Google account.
-- 2) Then run the line below SEPARATELY, with your own Google e-mail:
--
--   update public.profiles set role = 'admin', admin_level = 'super' where email = 'YOUR-GOOGLE-EMAIL';
-- ============================================================================
