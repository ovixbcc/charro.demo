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
