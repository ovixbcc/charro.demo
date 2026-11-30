-- Chaatro - attendance, course files and course messages. Run once on staging and once on live.
-- Additive only and safe to run more than once. RLS is ON with NO policies: the browser can never read or
-- write these tables directly; only the website server can.

-- 1) Attendance: one row the first time a student opens a class's Join link.
create table if not exists public.class_attendance (
  session_id uuid not null references public.class_sessions (id) on delete cascade,
  student_id uuid not null references auth.users (id) on delete cascade,
  course_id  text not null,
  joined_at  timestamptz not null default now(),
  primary key (session_id, student_id)
);
create index if not exists class_attendance_student_idx on public.class_attendance (student_id);

-- 2) Files a teacher shares with a course (the file itself sits in the private "form-files" storage bucket).
create table if not exists public.course_files (
  id          uuid primary key default gen_random_uuid(),
  course_id   text not null,
  name        text not null,
  size        integer not null default 0,
  path        text not null,
  uploaded_by uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists course_files_course_idx on public.course_files (course_id, created_at desc);

-- 3) The course's group messages (teacher + enrolled students). An optional attached file: {name, size, path}.
create table if not exists public.course_messages (
  id         uuid primary key default gen_random_uuid(),
  course_id  text not null,
  user_id    uuid references auth.users (id) on delete set null,
  role       text not null default 's' check (role in ('s','t')),
  name       text not null default '',
  body       text not null default '',
  file       jsonb,
  created_at timestamptz not null default now()
);
create index if not exists course_messages_course_idx on public.course_messages (course_id, created_at desc);

alter table public.class_attendance enable row level security;
alter table public.course_files    enable row level security;
alter table public.course_messages enable row level security;
