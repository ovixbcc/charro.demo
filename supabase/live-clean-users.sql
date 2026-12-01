-- ছাত্র.com — লাইভ ডাটাবেজ থেকে ইউজারের সব ডাটা মুছে ফেলা
-- =========================================================================
-- যা মুছবে : সব স্টুডেন্ট ও টিচার অ্যাকাউন্ট, তাদের লগইন, আবেদন, কোর্স, অর্ডার ও
--             পেমেন্ট, ক্লাস ও হাজিরা, রিভিউ, মেসেজ ও ফাইলের রেকর্ড, পেআউট,
--             রেফারেল, কুপন, সাপোর্ট টিকিট, ব্লগ পোস্ট, ওয়েবসাইটের মেসেজ।
-- যা থাকবে : রোল 'admin' আছে এমন প্রতিটি অ্যাকাউন্ট, এবং সাইটের নিজের সেটআপ —
--             প্রোগ্রাম, বিষয়, কোর্স টাইপ, পলিসির লেখা, ওয়েবসাইটের টেক্সট,
--             পেমেন্ট সেটিংস, ব্যাজ, কর্মীর অ্যাক্সেস লেভেল, ছুটির দিন, ঘোষণা।
--
-- ⚠️  এটা ফেরানো যায় না। চালানোর আগে Supabase → Database → Backups-এ গিয়ে
--     একটা ব্যাকআপ আছে কি না নিশ্চিত করুন।
--
-- কীভাবে চালাবেন: ধাপ ১ আগে চালান (কিছুই মোছে না, শুধু দেখায়)। সংখ্যাগুলো
-- ঠিক মনে হলে তবেই ধাপ ২ চালান। শেষে ধাপ ৩ দিয়ে মিলিয়ে নিন।
-- =========================================================================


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
   'courses', 'course_requests', 'course_notices', 'bundles', 'featured', 'coupons',
   'teacher_flags', 'teacher_web', 'teacher_payouts', 'teacher_groups',
   'student_notes', 'sub_flags',
   'payouts', 'payout_requests', 'manual_payments',
   'reviews', 'blog_posts', 'support_tickets', 'tickets', 'reschedules', 'institutions',
   'referral_codes', 'referral_earnings', 'referral_pending',
   'js_errors'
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
