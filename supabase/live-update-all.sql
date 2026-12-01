-- Chaatro: ALL pending database changes, one file. Run on LIVE (and on STAGING if not yet run there).
-- Additive and safe to run again. Nothing is deleted. The destructive clean-up is a separate file (live-clean-users.sql) and goes LAST.

-- ================================================================
-- from production-setup.sql, PART 5 (the live database was missing these; without profiles.phone nobody could be recognised as admin/teacher)
-- ================================================================
alter table public.orders add column if not exists kind text;
alter table public.orders add column if not exists cid  text;
alter table public.orders add column if not exists fmt  text;
alter table public.orders add column if not exists plan text;
create index if not exists orders_cid_idx on public.orders (cid);
alter table public.profiles add column if not exists phone text;

-- ================================================================
-- from all-pending-updates.sql
-- ================================================================
-- Chaatro - every database change that is waiting, in ONE file. Run it once on staging and once on live.
-- Additive only and safe to run more than once. Nothing existing is changed or deleted.

-- 1) A student's parent / guardian (name + contact number), both optional - shown on the student's own profile.
alter table public.profiles add column if not exists guardian_name text;
alter table public.profiles add column if not exists guardian_phone text;

-- 2) The public contact / support form can carry an optional e-mail address.
alter table public.contact_messages add column if not exists email text;


-- ================================================================
-- from teacher-versions.sql
-- ================================================================
-- Chaatro - stage 3: the teacher application records which version(s) a teacher can teach in,
-- and any subject they typed themselves when "Other" was chosen.
-- Additive only and safe to run more than once. Nothing existing is changed or deleted.

alter table public.teacher_applications
  add column if not exists versions text[] not null default '{}';

alter table public.teacher_applications
  add column if not exists subjects_other text;


-- ================================================================
-- from profile-photo.sql
-- ================================================================
-- Chaatro - profile picture. By default a user's Google photo is shown; this column holds the
-- picture they uploaded themselves instead (a small data URL). Empty/null means "use the Google photo".
-- Additive only and safe to run more than once. Nothing existing is changed or deleted.

alter table public.profiles
  add column if not exists avatar text;


-- ================================================================
-- from class-schedule.sql
-- ================================================================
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


-- ================================================================
-- from course-room.sql
-- ================================================================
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


-- ================================================================
-- from short-ids.sql
-- ================================================================
-- ছাত্র.com — a short, stable ID for every student and teacher (profiles.short_id)
-- Why: the panel could only search by name, phone or e-mail, because an account's only id was its long
-- uuid. This gives each account a short number (20001, 20002, …) that an admin can read out, write down
-- and search for. It never changes once given, and it is never reused.
-- Safe to run more than once. Run on STAGING first, then LIVE. Nothing is deleted or overwritten.

begin;

-- 1) the column
alter table public.profiles add column if not exists short_id bigint;

-- 2) the counter behind it (starts at 20001, the number the panel has always shown as a student id)
create sequence if not exists public.profiles_short_id_seq as bigint start with 20001 increment by 1 no cycle;

-- 3) give every account that exists today a number, oldest account first, so the order makes sense
with ordered as (
  select id, row_number() over (order by created_at, id) as rn
  from public.profiles
  where short_id is null
)
update public.profiles p
set short_id = 20000 + o.rn
from ordered o
where p.id = o.id;

-- 4) move the counter past everything already given out
select setval('public.profiles_short_id_seq', greatest(20001, coalesce((select max(short_id) from public.profiles), 20000) + 1), false);

-- 5) every new account gets the next number by itself
alter table public.profiles alter column short_id set default nextval('public.profiles_short_id_seq');

-- 6) two accounts can never share a number, and searching by it is quick
create unique index if not exists profiles_short_id_key on public.profiles (short_id);

commit;

-- check: every account has a number, and they are all different
--   select count(*) as accounts, count(short_id) as with_id, count(distinct short_id) as different from public.profiles;


-- ================================================================
-- from default-policies.sql
-- ================================================================
-- ============================================================================
--  Chaatro — the first set of platform policies, for the teacher and student
--  portals.  Safe to run on staging and on live.
--
--  These are a DRAFT written to match what the site actually does today (the
--  35% / 65% default split, the seven-day extension, the instalment lock, the
--  review approval step, the 5 MB file limit).  They are not legal advice and
--  have not been reviewed by a lawyer — have someone qualified read them before
--  you rely on them, especially the refund and privacy sections.
--
--  Every one of them is editable afterwards in the admin panel:
--  Settings -> Policies.  Change the wording there, not in this file.
--
--  Safe to run more than once: an existing policy with the same id is left as
--  it is, so your edits are never overwritten.
-- ============================================================================

begin;

insert into public.admin_records (collection, id, data) values ('policies', 'teacher-conduct', '{"id": "teacher-conduct", "title": "টিচার আচরণবিধি", "aud": ["teacher"], "body": "১. আপনি যে তথ্য দিয়ে আবেদন করেছেন — নাম, প্রতিষ্ঠান, বিভাগ, অভিজ্ঞতা, সার্টিফিকেট — সব সত্য হতে হবে। ভেরিফিকেশনের সময় আমরা তা যাচাই করি। পরে কোনো তথ্য মিথ্যা প্রমাণিত হলে অ্যাকাউন্ট বন্ধ করা হবে।\n\n২. ক্লাস ছাত্র.com-এর ভেতরেই নিতে হবে। শিক্ষার্থীকে প্ল্যাটফর্মের বাইরে নিয়ে গিয়ে আলাদা লেনদেন করা যাবে না — এটি সবচেয়ে গুরুতর লঙ্ঘন এবং এতে অ্যাকাউন্ট সরাসরি বন্ধ হবে।\n\n৩. শিক্ষার্থীর ব্যক্তিগত তথ্য চাওয়া বা সংরক্ষণ করা যাবে না। আপনি তার শুধু প্রথম নাম দেখতে পান — এটাই যথেষ্ট। ফোন নম্বর, ইমেইল, সামাজিক মাধ্যমের ঠিকানা চাইবেন না।\n\n৪. শিক্ষার্থীরা অনেকেই অপ্রাপ্তবয়স্ক। তাদের সাথে আচরণ হতে হবে সম্পূর্ণ পেশাদার। ক্লাসের বাইরে ব্যক্তিগত যোগাযোগ, একান্ত আলাপ বা অনুপযুক্ত কোনো কথা বা ছবি — কোনোটিই গ্রহণযোগ্য নয়। এ ধরনের অভিযোগ পেলে তাৎক্ষণিকভাবে অ্যাকাউন্ট স্থগিত করে তদন্ত করা হবে।\n\n৫. ধর্ম, লিঙ্গ, অঞ্চল, বর্ণ বা প্রতিষ্ঠান নিয়ে কোনো বৈষম্যমূলক বা অবমাননাকর মন্তব্য করা যাবে না।\n\n৬. আপনার আপলোড করা নোট, প্রশ্ন বা ফাইল আপনার নিজের তৈরি হতে হবে, অথবা ব্যবহারের অনুমতি থাকতে হবে। অন্যের বই বা কোচিংয়ের উপকরণ হুবহু আপলোড করবেন না।\n\n৭. ক্লাসের লিঙ্ক শুধু ওই কোর্সের শিক্ষার্থীদের জন্য। লিঙ্ক অন্য কাউকে দেওয়া যাবে না।\n\n৮. রিভিউ বা রেটিং বাড়ানোর জন্য শিক্ষার্থীকে অনুরোধ, চাপ বা প্রণোদনা দেওয়া যাবে না। নিজের কোর্স নিজে কিনতেও পারবেন না — সিস্টেম এটি আটকে দেয়।", "date": "2026-12-01"}'::jsonb)
on conflict (collection, id) do nothing;
insert into public.admin_records (collection, id, data) values ('policies', 'teacher-classes', '{"id": "teacher-classes", "title": "ক্লাস, সময়সূচি ও অনুপস্থিতি", "aud": ["teacher"], "body": "১. কোর্স তৈরির সময় আপনি যে দিন ও সময় দিয়েছেন, ক্লাস সেই অনুযায়ীই হবে। সিস্টেম ওই দিন-সময় অনুযায়ী ক্লাস তৈরি করে।\n\n২. ক্লাসের লিঙ্ক ক্লাস শুরুর আগেই দিয়ে রাখুন। শিক্ষার্থী লিঙ্ক না পেলে সেটি আপনার দায়।\n\n৩. ছুটি বা অনিবার্য কারণে ক্লাস নিতে না পারলে অন্তত ২৪ ঘণ্টা আগে কোর্সের নোটিশে জানান এবং বিকল্প তারিখ দিন। হঠাৎ অসুস্থতা হলে যত দ্রুত সম্ভব জানান।\n\n৪. বারবার আগে না জানিয়ে ক্লাস বাদ দিলে কোর্সটি সাময়িকভাবে বন্ধ করে দেওয়া হতে পারে।\n\n৫. ক্লাসের সময়ের চেয়ে ছোট করে ক্লাস শেষ করবেন না। সময়সূচির বাইরে অতিরিক্ত ক্লাস নিতে চাইলে নিতে পারেন — সেটি আপনার ইচ্ছা।\n\n৬. হাতে তৈরি করা কোনো ক্লাস যদি কোর্সের নির্ধারিত দিন ও সময়ের সাথে না মেলে, সিস্টেম সেটি নিজে থেকে বাদ দিয়ে দেয়। তাই নতুন ক্লাস যোগ করার সময় কোর্সের দিন-সময় মিলিয়ে নিন।", "date": "2026-12-01"}'::jsonb)
on conflict (collection, id) do nothing;
insert into public.admin_records (collection, id, data) values ('policies', 'teacher-earnings', '{"id": "teacher-earnings", "title": "আয়, কমিশন ও পে-আউট", "aud": ["teacher"], "body": "১. কমিশন: প্রতিটি বিক্রি থেকে প্ল্যাটফর্ম একটি নির্দিষ্ট শতাংশ রাখে, বাকিটা আপনার আয়। ডিফল্ট হার — প্ল্যাটফর্ম ৩৫%, টিচার ৬৫%। আপনার জন্য আলাদা হার নির্ধারিত হলে আপনার আর্নিং পেজে তা স্পষ্ট লেখা থাকবে।\n\n২. আয়ের হিসাব আপনার আর্নিং পেজে সবসময় খোলা — কোন কোর্সে কত বিক্রি, প্ল্যাটফর্মের অংশ কত, আপনার কত, কতজন শিক্ষার্থী কী ভিত্তিতে (১-টু-১ না গ্রুপ, একবারে পুরো না মাসিক কিস্তি) কত টাকা দিয়েছে।\n\n৩. পে-আউট রিকোয়েস্ট: আপনার আয় থেকে ইতিমধ্যে পরিশোধিত টাকা ও অপেক্ষমাণ রিকোয়েস্ট বাদ দিয়ে যা থাকে, তার বেশি রিকোয়েস্ট করা যাবে না। সিস্টেম এটি নিজেই যাচাই করে।\n\n৪. পে-আউট পেতে আগে আপনার ব্যাংক বা মোবাইল ওয়ালেট অ্যাকাউন্টের তথ্য সেভ করতে হবে। অ্যাকাউন্ট আপনার নিজের নামে হতে হবে।\n\n৫. অ্যাডমিন রিকোয়েস্ট অনুমোদন করার পর টাকা পাঠানো হয় এবং রেফারেন্সসহ রেকর্ড করা হয়। অনুমোদন ও পরিশোধের সময় সম্পর্কে অ্যাডমিন টিম আপনাকে জানাবে।\n\n৬. রেফারেল বোনাস আপনার কোর্স-আয়ের সাথে মেশে না — এটি আলাদা ব্যালেন্সে জমা হয় এবং আলাদাভাবে তোলা যায়।\n\n৭. কোনো পেমেন্ট জালিয়াতি, চার্জব্যাক বা রিফান্ড হলে সেই বিক্রির আয় সমন্বয় করা হবে।\n\n৮. কর বা অন্য কোনো সরকারি দায় যদি প্রযোজ্য হয়, তা আইন অনুযায়ী কেটে রাখা হতে পারে।", "date": "2026-12-01"}'::jsonb)
on conflict (collection, id) do nothing;
insert into public.admin_records (collection, id, data) values ('policies', 'teacher-course', '{"id": "teacher-course", "title": "কোর্স তৈরি ও অনুমোদন", "aud": ["teacher"], "body": "১. নতুন কোর্স বা কোর্সের পরিবর্তন অ্যাডমিনের অনুমোদনের পর লাইভ হয়। অনুমোদনের আগে কোর্সটি রিভিউতে থাকে।\n\n২. কোর্সের বিবরণ ৫০ থেকে ২৫০ শব্দের মধ্যে হতে হবে এবং তা সত্যিকারের বিষয়বস্তু বোঝাতে হবে। \"সেরা\", \"গ্যারান্টেড চান্স\" জাতীয় অপ্রমাণযোগ্য দাবি করবেন না।\n\n৩. ফলাফলের নিশ্চয়তা দেওয়া যাবে না — কোনো ভর্তি পরীক্ষায় টিকে যাওয়ার বা নির্দিষ্ট জিপিএ পাওয়ার প্রতিশ্রুতি দেবেন না।\n\n৪. দাম ও কিস্তির পরিমাণ অনুমোদনের সময়েই ঠিক হয়। চলমান ব্যাচের দাম মাঝপথে বাড়ানো যাবে না।\n\n৫. কোর্সের থাম্বনেইল ও উপকরণে অন্যের ছবি, লোগো বা ব্র্যান্ড ব্যবহার করবেন না।\n\n৬. অনুমোদিত কোর্স সম্পাদনা করলে সেটি আবার রিভিউতে যায়; ততক্ষণ চালু কোর্সটি আগের মতোই চলতে থাকে।", "date": "2026-12-01"}'::jsonb)
on conflict (collection, id) do nothing;
insert into public.admin_records (collection, id, data) values ('policies', 'student-conduct', '{"id": "student-conduct", "title": "শিক্ষার্থী আচরণবিধি", "aud": ["student"], "body": "১. ক্লাসে সম্মানজনক আচরণ করুন। শিক্ষক ও সহপাঠীদের প্রতি অসম্মানজনক ভাষা, বিরক্ত করা বা ক্লাসে বিঘ্ন সৃষ্টি করা গ্রহণযোগ্য নয়।\n\n২. ক্লাসের লিঙ্ক শুধু আপনার জন্য। বন্ধু, ভাই-বোন বা অন্য কাউকে লিঙ্ক দেওয়া যাবে না। একই লিঙ্কে একাধিক জনকে পাওয়া গেলে ভর্তি বাতিল হতে পারে।\n\n৩. ক্লাসের রেকর্ডিং, নোট বা প্রশ্নপত্র প্ল্যাটফর্মের বাইরে শেয়ার করা, বিক্রি করা বা আপলোড করা যাবে না।\n\n৪. শিক্ষকের কাছে ব্যক্তিগত যোগাযোগের তথ্য চাইবেন না এবং প্ল্যাটফর্মের বাইরে আলাদা লেনদেনের প্রস্তাব দেবেন না। কোনো শিক্ষক এমন প্রস্তাব দিলে সাপোর্টে জানান।\n\n৫. গ্রুপ মেসেজে শুধু পড়াশোনা সংক্রান্ত কথা লিখুন। অপ্রাসঙ্গিক, বিজ্ঞাপনমূলক বা অশোভন কিছু পাঠাবেন না।\n\n৬. একটি অ্যাকাউন্ট একজনের। অন্যের অ্যাকাউন্ট ব্যবহার করা বা নিজের অ্যাকাউন্ট অন্যকে দেওয়া যাবে না।", "date": "2026-12-01"}'::jsonb)
on conflict (collection, id) do nothing;
insert into public.admin_records (collection, id, data) values ('policies', 'student-payment', '{"id": "student-payment", "title": "পেমেন্ট, কিস্তি ও রিফান্ড", "aud": ["student"], "body": "১. কোর্স দুইভাবে কেনা যায় — একবারে পুরো টাকা দিয়ে, অথবা মাসিক কিস্তিতে (যে কোর্সে এই সুবিধা আছে)।\n\n২. মাসিক কিস্তিতে কেনা কোর্সে প্রতি মাসের কিস্তি সময়মতো দিতে হবে। সময় হওয়ার সাত দিন আগে থেকেই আপনার ড্যাশবোর্ডে জানিয়ে দেওয়া হয়।\n\n৩. কিস্তির সময় পার হয়ে গেলে **সেই কোর্সের** ক্লাস লিঙ্ক, ফাইল ও গ্রুপ মেসেজ বন্ধ হয়ে যায়। আপনার অন্য কোর্সগুলো স্বাভাবিকভাবেই চলতে থাকে। কিস্তি পরিশোধ করলে সাথে সাথেই ওই কোর্স আবার খুলে যায়।\n\n৪. কিস্তির টাকা নির্ধারিত — এটি বদলানো যায় না। শুধু কুপন কোড এবং আপনার রেফারেল ওয়ালেটের ব্যালেন্স দিয়ে কমানো যায়।\n\n৫. বিশেষ প্রয়োজনে অ্যাডমিন সর্বোচ্চ সাত দিন পর্যন্ত সময় বাড়িয়ে দিতে পারেন, অথবা কোনো কিস্তি মাফ করতে পারেন। এটি অনুরোধসাপেক্ষ, অধিকার নয় — সাপোর্টে যোগাযোগ করুন।\n\n৬. রিফান্ড: কোর্সের প্রথম ক্লাস শুরু হওয়ার আগে অনুরোধ করলে পুরো টাকা ফেরত পাওয়া যায়। প্রথম ক্লাসের পর থেকে যে ক্লাসগুলো হয়ে গেছে তার অংশ কেটে অবশিষ্ট টাকা ফেরত দেওয়া হয়। শিক্ষকের কারণে ক্লাস না হলে সেই ক্লাসগুলোর টাকা সম্পূর্ণ ফেরতযোগ্য।\n\n৭. রিফান্ডের অনুরোধ সাপোর্টের মাধ্যমে করতে হবে। অনুমোদিত রিফান্ড যে মাধ্যমে পেমেন্ট করেছেন সেখানেই ফেরত যায়; সময় পেমেন্ট গেটওয়ের উপর নির্ভর করে।\n\n৮. আচরণবিধি গুরুতরভাবে লঙ্ঘনের কারণে ভর্তি বাতিল হলে টাকা ফেরতযোগ্য নয়।", "date": "2026-12-01"}'::jsonb)
on conflict (collection, id) do nothing;
insert into public.admin_records (collection, id, data) values ('policies', 'student-classes', '{"id": "student-classes", "title": "ক্লাস, উপস্থিতি ও রিভিউ", "aud": ["student"], "body": "১. ক্লাসের দিন ও সময় কোর্সের পাতায় এবং আপনার শিডিউলে দেখা যায়। ক্লাস শুরুর কিছু আগে জয়েন লিঙ্ক সক্রিয় হয়।\n\n২. আপনি লিঙ্কে ক্লিক করলে সিস্টেম উপস্থিতি হিসেবে গণনা করে।\n\n৩. ক্লাসের পরে আপনি রিভিউ দিতে পারেন। রিভিউ অ্যাডমিন অনুমোদন করার পরেই ওয়েবসাইটে দেখা যায় — এটি ভুয়া বা অসংগত রিভিউ আটকানোর জন্য।\n\n৪. রিভিউ হতে হবে আপনার নিজের সৎ অভিজ্ঞতা। মিথ্যা বা অন্যের হয়ে লেখা রিভিউ মুছে দেওয়া হবে।\n\n৫. কোনো ক্লাস না হলে, লিঙ্ক কাজ না করলে বা শিক্ষক না এলে সাপোর্টে জানান।\n\n৬. কোর্সে আপলোড করা ফাইল একটি সর্বোচ্চ ৫ মেগাবাইট পর্যন্ত হতে পারে এবং তা শুধু ওই কোর্সের সদস্যরাই দেখতে পান।", "date": "2026-12-01"}'::jsonb)
on conflict (collection, id) do nothing;
insert into public.admin_records (collection, id, data) values ('policies', 'platform-terms', '{"id": "platform-terms", "title": "প্ল্যাটফর্ম ব্যবহারের শর্ত", "aud": ["student", "teacher"], "body": "১. ছাত্র.com একটি অনলাইন শিক্ষা প্ল্যাটফর্ম, যেখানে শিক্ষক ও শিক্ষার্থী ১-টু-১ অথবা ছোট গ্রুপে ক্লাস করেন। প্ল্যাটফর্ম ব্যবহার করলে আপনি এই শর্তগুলো মেনে নিচ্ছেন।\n\n২. একটি অ্যাকাউন্ট একজন ব্যক্তির। অ্যাকাউন্টের নিরাপত্তা আপনার দায়িত্ব। অন্য কেউ আপনার অ্যাকাউন্ট ব্যবহার করছে সন্দেহ হলে সাথে সাথে জানান।\n\n৩. শিক্ষকের অ্যাকাউন্ট ও শিক্ষার্থীর অ্যাকাউন্ট আলাদা। শিক্ষক অ্যাকাউন্ট দিয়ে কোর্স কেনা যায় না, এবং অ্যাডমিন অ্যাকাউন্ট দিয়েও নয়।\n\n৪. প্ল্যাটফর্মের বাইরে গিয়ে শিক্ষক ও শিক্ষার্থীর মধ্যে সরাসরি লেনদেন নিষিদ্ধ। এতে কোনো পক্ষের নিরাপত্তা, রেকর্ড বা অভিযোগের সুযোগ থাকে না।\n\n৫. প্ল্যাটফর্মে আপলোড করা যেকোনো উপকরণের জন্য যিনি আপলোড করেছেন তিনিই দায়ী। অন্যের মেধাসম্পদ লঙ্ঘন করে এমন কিছু আপলোড করা যাবে না।\n\n৬. আমরা পরিষেবা সচল রাখার সর্বোচ্চ চেষ্টা করি, তবে ইন্টারনেট, বিদ্যুৎ বা তৃতীয় পক্ষের সেবার কারণে সাময়িক বিঘ্ন ঘটতে পারে। এমন হলে ক্ষতিগ্রস্ত ক্লাস পুনরায় নেওয়ার ব্যবস্থা করা হয়।\n\n৭. এই শর্তাবলি সময়ে সময়ে হালনাগাদ হতে পারে। গুরুত্বপূর্ণ পরিবর্তন হলে পোর্টালে জানানো হবে। পরিবর্তনের পর ব্যবহার চালিয়ে গেলে ধরে নেওয়া হবে আপনি তা মেনে নিয়েছেন।\n\n৮. এই শর্তাবলি বাংলাদেশের প্রচলিত আইনের অধীন।", "date": "2026-12-01"}'::jsonb)
on conflict (collection, id) do nothing;
insert into public.admin_records (collection, id, data) values ('policies', 'platform-privacy', '{"id": "platform-privacy", "title": "গোপনীয়তা ও তথ্য সুরক্ষা", "aud": ["student", "teacher"], "body": "১. আমরা যা সংগ্রহ করি: আপনার নাম, ইমেইল, ফোন নম্বর, আপনি যে কোর্সে ভর্তি হয়েছেন বা পড়াচ্ছেন তার তথ্য, পেমেন্টের রেকর্ড, ক্লাসে উপস্থিতি, এবং আপনি নিজে যা লিখেছেন (রিভিউ, মেসেজ, প্রোফাইল)। শিক্ষকের ক্ষেত্রে আবেদনের সময় দেওয়া পরিচয়পত্র ও সনদও সংগ্রহ করা হয়।\n\n২. কেন সংগ্রহ করি: ক্লাস পরিচালনা, পেমেন্ট ও আয়ের হিসাব, শিক্ষক যাচাই, সাপোর্ট দেওয়া এবং প্ল্যাটফর্মের নিরাপত্তার জন্য।\n\n৩. শিক্ষক আপনার সম্পর্কে কী দেখেন: শিক্ষার্থীর **শুধু প্রথম নাম**। শিক্ষার্থীর ইমেইল, ফোন নম্বর বা অ্যাকাউন্ট আইডি কোনো শিক্ষকের কাছে যায় না।\n\n৪. পেমেন্টের তথ্য: কার্ড বা মোবাইল ব্যাংকিংয়ের গোপন তথ্য আমরা সংরক্ষণ করি না — পেমেন্ট সরাসরি গেটওয়েতে হয়। আমাদের কাছে শুধু লেনদেনের রেফারেন্স ও পরিমাণ থাকে।\n\n৫. শিক্ষকের আপলোড করা পরিচয়পত্র ও সনদ ব্যক্তিগত স্টোরেজে রাখা হয়, শুধু যাচাইয়ের কাজে ব্যবহৃত হয়, এবং ওয়েবসাইটে কখনোই প্রকাশ করা হয় না।\n\n৬. কখন তথ্য অন্যকে দিই: পেমেন্ট প্রক্রিয়ার জন্য গেটওয়েকে, আইনগত বাধ্যবাধকতা থাকলে কর্তৃপক্ষকে। এর বাইরে আপনার তথ্য কাউকে বিক্রি বা ভাড়া দেওয়া হয় না।\n\n৭. আপনার অধিকার: নিজের তথ্য দেখা ও সংশোধনের অনুরোধ, অ্যাকাউন্ট বন্ধের অনুরোধ। অ্যাকাউন্ট বন্ধ করলেও হিসাব ও আইনগত প্রয়োজনে পেমেন্টের রেকর্ড নির্দিষ্ট সময় পর্যন্ত রাখা হয়।\n\n৮. কুকি ও স্থানীয় সংরক্ষণ: লগ-ইন অবস্থা ও আপনার পছন্দ মনে রাখার জন্য ব্রাউজারে কিছু তথ্য রাখা হয়।", "date": "2026-12-01"}'::jsonb)
on conflict (collection, id) do nothing;
insert into public.admin_records (collection, id, data) values ('policies', 'platform-safety', '{"id": "platform-safety", "title": "নিরাপত্তা ও শিশু সুরক্ষা", "aud": ["student", "teacher"], "body": "১. আমাদের অনেক শিক্ষার্থী অপ্রাপ্তবয়স্ক। তাদের নিরাপত্তা সর্বোচ্চ অগ্রাধিকার এবং এ বিষয়ে কোনো ছাড় নেই।\n\n২. শিক্ষক ও শিক্ষার্থীর সব যোগাযোগ প্ল্যাটফর্মের ভেতরে হতে হবে — কোর্সের গ্রুপ মেসেজ, নোটিশ ও ক্লাসের মধ্যে। ব্যক্তিগত নম্বর বা সামাজিক মাধ্যমে যোগাযোগ করা যাবে না।\n\n৩. কোনো শিক্ষার্থীর সাথে একান্ত ব্যক্তিগত সম্পর্ক তৈরির চেষ্টা, অনুপযুক্ত কথা, ছবি বা ইঙ্গিত সম্পূর্ণ নিষিদ্ধ। এমন অভিযোগ পেলে তাৎক্ষণিকভাবে অ্যাকাউন্ট স্থগিত করে তদন্ত করা হয় এবং প্রয়োজনে আইনি ব্যবস্থা নেওয়া হয়।\n\n৪. অভিভাবকেরা তাদের সন্তানের ক্লাস, উপস্থিতি ও পেমেন্টের তথ্য জানতে পারেন। অভিভাবকের তথ্য শিক্ষার্থীর প্রোফাইলে রাখা যায়।\n\n৫. ১-টু-১ ক্লাসে অভিভাবকের তত্ত্বাবধানে বা খোলা জায়গায় ক্লাস করতে আমরা উৎসাহিত করি।\n\n৬. কোনো অস্বস্তিকর ঘটনা ঘটলে সাথে সাথে সাপোর্টে জানান। আপনার পরিচয় গোপন রেখে অভিযোগ গ্রহণ করা হয়।", "date": "2026-12-01"}'::jsonb)
on conflict (collection, id) do nothing;
insert into public.admin_records (collection, id, data) values ('policies', 'platform-grievance', '{"id": "platform-grievance", "title": "অভিযোগ ও সমাধান", "aud": ["student", "teacher"], "body": "১. যেকোনো সমস্যা — ক্লাস, পেমেন্ট, আচরণ বা কোর্সের মান — আপনার পোর্টালের সাপোর্ট সেকশন থেকে জানাতে পারেন। এতে অভিযোগের রেকর্ড থাকে এবং অনুসরণ করা সহজ হয়।\n\n২. জরুরি প্রয়োজনে: hello@chaatro.com অথবা 01332-092905।\n\n৩. আমরা সাধারণত ২ কর্মদিবসের মধ্যে প্রথম উত্তর দেওয়ার চেষ্টা করি। পেমেন্ট ও নিরাপত্তা সংক্রান্ত অভিযোগ অগ্রাধিকার পায়।\n\n৪. অভিযোগ পেলে উভয় পক্ষের বক্তব্য ও প্ল্যাটফর্মের রেকর্ড (ক্লাস, উপস্থিতি, মেসেজ, পেমেন্ট) দেখে সিদ্ধান্ত নেওয়া হয়।\n\n৫. সিদ্ধান্তে একমত না হলে পুনর্বিবেচনার অনুরোধ করতে পারেন। সেটি ভিন্ন একজন কর্মকর্তা দেখবেন।\n\n৬. নিরাপত্তা বা শিশু সুরক্ষা সংক্রান্ত অভিযোগে অ্যাকাউন্ট আগে স্থগিত করে তারপর তদন্ত করা হয়।", "date": "2026-12-01"}'::jsonb)
on conflict (collection, id) do nothing;

commit;

-- To remove them again (your own edits included), uncomment and run:
-- delete from public.admin_records where collection = 'policies' and id in ('teacher-conduct', 'teacher-classes', 'teacher-earnings', 'teacher-course', 'student-conduct', 'student-payment', 'student-classes', 'platform-terms', 'platform-privacy', 'platform-safety', 'platform-grievance');



-- ================================================================
-- from programs-2026-12.sql
-- ================================================================
-- ছাত্র.com — the new program list (Elementary … Skill), December 2026.
-- The list itself lives in the site's code. This only tidies what the DATABASE still remembers of the old
-- one, so nothing points at a program that no longer exists. Run on STAGING, then LIVE. Safe to run again.

begin;

-- 1) notes the admin panel saved about retired programs (a picture, a hidden flag)
delete from public.admin_records
 where collection = 'programs'
   and id in ('c1-3', 'c4-5', 'c6-8', 'c9-10', 'c11-12', 'du-ka', 'du-kha', 'du-ga', 'du-gha', 'gst-eng', 'issb', 'bcs');

-- 2) courses made under a retired program move to the nearest new one
update public.admin_records
   set data = jsonb_set(data, '{program}', to_jsonb(
      case data ->> 'program'
        when 'c1-3' then 'elementary'
        when 'c4-5' then 'primary'
        when 'c6-8' then 'jsc'
        when 'c9-10' then 'ssc'
        when 'c11-12' then 'hsc'
        when 'du-ka' then 'du'
        when 'du-kha' then 'du'
        when 'du-ga' then 'du'
        when 'du-gha' then 'du'
        when 'gst-eng' then 'gst-uni'
        when 'issb' then 'skill'
        when 'bcs' then 'skill'
      end))
 where collection in ('courses', 'course_requests')
   and data ->> 'program' in ('c1-3', 'c4-5', 'c6-8', 'c9-10', 'c11-12', 'du-ka', 'du-kha', 'du-ga', 'du-gha', 'gst-eng', 'issb', 'bcs');

-- 3) teacher applications that named a retired program
update public.teacher_applications a
   set programs = (
     select array_agg(distinct case p
        when 'c1-3' then 'elementary'
        when 'c4-5' then 'primary'
        when 'c6-8' then 'jsc'
        when 'c9-10' then 'ssc'
        when 'c11-12' then 'hsc'
        when 'du-ka' then 'du'
        when 'du-kha' then 'du'
        when 'du-ga' then 'du'
        when 'du-gha' then 'du'
        when 'gst-eng' then 'gst-uni'
        when 'issb' then 'skill'
        when 'bcs' then 'skill'
        else p end)
       from unnest(a.programs) as p)
 where a.programs && array['c1-3', 'c4-5', 'c6-8', 'c9-10', 'c11-12', 'du-ka', 'du-kha', 'du-ga', 'du-gha', 'gst-eng', 'issb', 'bcs']::text[];

commit;

-- check: no course should be listed here
--   select id, data ->> 'program' from public.admin_records where collection = 'courses'
--    and data ->> 'program' in ('c1-3', 'c4-5', 'c6-8', 'c9-10');

