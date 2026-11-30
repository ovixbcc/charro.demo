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

-- 4) The private "form-files" bucket so far accepted only PDF, Word and JPG/PNG. Course files, notice attachments
--    and message attachments may also be PowerPoint, Excel, WebP, text and ZIP. The 5 MB per-file limit stays.
update storage.buckets
   set file_size_limit = 5242880,
       allowed_mime_types = array[
         'application/pdf',
         'application/msword',
         'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
         'application/vnd.ms-powerpoint',
         'application/vnd.openxmlformats-officedocument.presentationml.presentation',
         'application/vnd.ms-excel',
         'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
         'image/jpeg', 'image/png', 'image/webp',
         'text/plain',
         'application/zip', 'application/x-zip-compressed'
       ]
 where id = 'form-files';

-- 5) The public "media" storage bucket is not used by the website, but any signed-in user could upload files into
--    it. Taking away the upload and delete rules closes that door; reading stays allowed so nothing already there
--    breaks. (The site's own private bucket is "form-files" and is unaffected.)
drop policy if exists "media own upload" on storage.objects;
drop policy if exists "media own delete" on storage.objects;

-- 6) A student's class review now waits for an admin to approve it before it is shown anywhere public
--    (the teacher's profile, the course page and the home-page carousel). Everything already written counts
--    as "pending", so nothing appears on the site until an admin says so.
alter table public.session_reviews
  add column if not exists review_status text not null default 'pending';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'session_reviews_review_status_check') then
    alter table public.session_reviews
      add constraint session_reviews_review_status_check
      check (review_status in ('pending', 'approved', 'rejected'));
  end if;
end $$;
create index if not exists session_reviews_status_idx on public.session_reviews (review_status, created_at desc);

-- 7) A teacher may name a SECOND organisation (both are shown next to their name on the site). The first one is
--    the existing "institution" column; this is the optional second one.
alter table public.teacher_applications
  add column if not exists institution2 text;
