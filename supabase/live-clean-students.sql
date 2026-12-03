-- Chaatro live: remove all STUDENT accounts and ALL payment history.
-- Kept: admins, teachers (accounts, applications, Zoom settings), courses, class schedule, site settings, coupons.
-- NOT reversible (use Point-in-Time Recovery). Run STEP 1 first, then STEP 2, then STEP 3.

-- STEP 1: preview (deletes nothing)
select 'admins (kept)' item, count(*) from public.profiles where role='admin'
union all select 'teachers (kept)', count(*) from public.profiles where role='teacher'
union all select 'students (deleted)', count(*) from public.profiles where role='student'
union all select 'other roles (kept)', count(*) from public.profiles where role not in ('admin','teacher','student')
union all select 'orders/payments (deleted)', count(*) from public.orders;

-- STEP 2: delete (run all at once; all-or-nothing)
begin;
do $$ begin
  if (select count(*) from public.profiles where role='admin') = 0 then
    raise exception 'Stopped: no admin account found. Nothing deleted.';
  end if;
end $$;

delete from public.orders;
delete from public.admin_records where collection in
  ('payouts','payout_requests','teacher_payouts','manual_payments','referral_codes','referral_earnings','referral_pending','student_notes','sub_flags');
delete from public.course_messages where user_id in (select id from public.profiles where role='student');
-- students' logins; their profile, attendance and reviews go with them (on delete cascade)
delete from auth.users u using public.profiles p where p.id = u.id and p.role = 'student';
commit;

-- STEP 3: check (students and orders should be 0)
select 'students' item, count(*) from public.profiles where role='student'
union all select 'orders', count(*) from public.orders
union all select 'admins', count(*) from public.profiles where role='admin'
union all select 'teachers', count(*) from public.profiles where role='teacher';
