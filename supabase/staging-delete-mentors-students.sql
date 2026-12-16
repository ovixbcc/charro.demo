-- Chaatro STAGING: delete every mentor and every student account with everything that belongs to them. Admin accounts stay.
-- Asked for by the owner on 16 Dec 2026 ("all mentors, mine included; students with their accounts").
-- Removes : every account whose role is not 'admin' (mentors, students, institutions) and its login, all courses, course requests,
--           classes, attendance, reviews, files, messages, orders/payments, payouts, mentor applications and web profiles,
--           referral records, support tickets, intro (demo) class settings and bookings.
-- Keeps   : admin accounts, programs/subjects and all site settings, policies, coupons, blog posts, home-page testimonials.
-- After this the staging site has NO mentors and NO courses until new ones are made (or the demo seed files are run again).
-- Run STEP 1 first (it deletes nothing) and read the list. Run STEP 2 only after the counts look right.
-- CANNOT BE UNDONE. STAGING ONLY: never run this file on the live database.

-- ============================ ধাপ ১ — আগে দেখে নিন ============================
-- (কিছুই মোছে না)

select 'অ্যাডমিন (থাকবে)'            as item, count(*) from public.profiles where role = 'admin'
union all select 'স্টুডেন্ট (মুছবে)',        count(*) from public.profiles where role = 'student'
union all select 'টিচার (মুছবে)',           count(*) from public.profiles where role = 'teacher'
union all select 'অন্য রোল (মুছবে)',        count(*) from public.profiles where role not in ('admin', 'student', 'teacher')
union all select 'লগইন মোট',              count(*) from auth.users
union all select 'অর্ডার / পেমেন্ট',        count(*) from public.orders
union all select 'টিচার আবেদন',            count(*) from public.teacher_applications
union all select 'ক্লাস',                   count(*) from public.class_sessions
union all select 'হাজিরা',                  count(*) from public.class_attendance
union all select 'ক্লাস রিভিউ',             count(*) from public.session_reviews
union all select 'কোর্সের ফাইল',            count(*) from public.course_files
union all select 'কোর্সের মেসেজ',           count(*) from public.course_messages
union all select 'ওয়েবসাইটের মেসেজ',       count(*) from public.contact_messages
union all select 'প্রতিষ্ঠানের আবেদন',       count(*) from public.institution_applications
union all select 'টিচারের Zoom সেটিংস',    count(*) from public.teacher_integrations
union all select 'কোর্স (admin_records)',   count(*) from public.admin_records where collection = 'courses' and deleted_at is null;


-- Who will be DELETED (check this list; every other account is kept):
select p.short_id, p.full_name, u.email, p.role, u.created_at
  from auth.users u left join public.profiles p on p.id = u.id
 where coalesce(p.role, '') <> 'admin'
 order by p.role, u.created_at;

-- ============================ ধাপ ২ — মুছে ফেলা ============================
-- পুরোটা একবারে চালান। মাঝপথে কিছু আটকালে পুরোটাই বাতিল হয়ে যাবে, আধাআধি হবে না।

begin;

-- কোনো অ্যাডমিন অ্যাকাউন্ট না থাকলে এখানেই থেমে যাবে, যাতে ভুল করে সব মুছে না যায়
do $$
declare admins int;
begin
  select count(*) into admins from public.profiles where role = 'admin';
  if admins = 0 then
    raise exception 'থামানো হলো: রোল admin আছে এমন কোনো অ্যাকাউন্ট পাওয়া যায়নি। কিছুই মোছা হয়নি।';
  end if;
  raise notice 'অ্যাডমিন অ্যাকাউন্ট থাকবে: %', admins;
end $$;

-- ১) ক্লাস, হাজিরা, রিভিউ, কোর্সের ফাইল ও মেসেজ
delete from public.class_attendance;
delete from public.session_reviews;
delete from public.course_messages;
delete from public.course_files;
delete from public.class_sessions;

-- ২) টাকা ও আবেদন
delete from public.orders;
delete from public.teacher_applications;
delete from public.institution_applications;

-- ৩) ওয়েবসাইটের মেসেজ ও টিচারের নিজের ইন্টিগ্রেশন
delete from public.contact_messages;
delete from public.teacher_integrations;

-- ৪) অ্যাডমিন প্যানেলের যেসব রেকর্ড ইউজারকে ঘিরে — সেটআপের রেকর্ড ছোঁয়া হচ্ছে না
delete from public.admin_records
 where collection in (
   'courses', 'course_requests', 'course_notices', 'bundles', 'featured',
   'teacher_flags', 'teacher_web', 'teacher_content', 'teacher_payouts', 'teacher_groups',
   'student_notes', 'sub_flags',
   'payouts', 'payout_requests', 'manual_payments',
   'support_tickets', 'tickets', 'reschedules', 'institutions',
   'referral_codes', 'referral_earnings', 'referral_pending',
   'demo_settings', 'demo_bookings', 'teacher_decisions',
   'js_errors', 'mail_log'
 );

-- ৫) সবশেষে লগইন। এটা মুছলে প্রোফাইলও সঙ্গে সঙ্গে চলে যায়,
--    আর ওই Google অ্যাকাউন্টে আবার ঢুকলে একদম নতুন অ্যাকাউন্ট হিসেবে ঢুকবে।
delete from auth.users u
 where not exists (
   select 1 from public.profiles p where p.id = u.id and p.role = 'admin'
 );

commit;


-- ============================ ধাপ ৩ — মিলিয়ে নিন ============================
-- সব সংখ্যা ০ হওয়ার কথা, শুধু অ্যাডমিন ও লগইন সমান থাকবে।

select 'অ্যাডমিন'      as item, count(*) from public.profiles where role = 'admin'
union all select 'মোট প্রোফাইল',   count(*) from public.profiles
union all select 'মোট লগইন',      count(*) from auth.users
union all select 'অর্ডার',         count(*) from public.orders
union all select 'টিচার আবেদন',   count(*) from public.teacher_applications
union all select 'ক্লাস',          count(*) from public.class_sessions
union all select 'কোর্স',          count(*) from public.admin_records where collection = 'courses';


-- =========================================================================
-- ধাপ ৪ (ঐচ্ছিক) — অ্যাডমিনের সিদ্ধান্তের পুরোনো লগও মুছতে চাইলে
-- এটা আপনার নিজের কাজের ইতিহাস, ইউজারের ডাটা নয় — তাই উপরে রাখা হয়নি।
-- delete from public.admin_history;
-- =========================================================================
