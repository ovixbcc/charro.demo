-- Chaatro.com - LIVE database: remove every STUDENT account and what belongs to it
-- =========================================================================
-- Removes : accounts whose role is 'student' (and who have NOT applied to be a mentor),
--           their login, orders and payments, attendance, class reviews, course messages,
--           website contact messages, referral records, notes, instalment flags and intro (demo) class bookings.
-- Keeps   : admins, mentors, mentor applicants (role 'student' + an application),
--           courses, bundles, coupons, mentor payouts, all site setup.
--
-- WARNING: this cannot be undone. Check Supabase > Database > Backups first.
--
-- How to run: run STEP 1 first (deletes nothing, only counts). If the numbers look right, run STEP 2
-- in one go. Then run STEP 3 to confirm.
-- =========================================================================


-- ============================ STEP 1 - look first (deletes nothing) ============================

with s as (
  select p.id from public.profiles p
   where p.role = 'student'
     and not exists (select 1 from public.teacher_applications a where a.user_id = p.id)
)
select 'students to remove'                         as item, count(*) from s
union all select 'admins (kept)',                       count(*) from public.profiles where role = 'admin'
union all select 'mentors (kept)',                      count(*) from public.profiles where role = 'teacher'
union all select 'applicants kept (student + application)', count(*) from public.profiles p
          where p.role = 'student' and exists (select 1 from public.teacher_applications a where a.user_id = p.id)
union all select 'orders that will go',                 count(*) from public.orders where user_id in (select id from s)
union all select 'orders that stay (mentors/others)',   count(*) from public.orders where user_id is null or user_id not in (select id from s)

-- Who will be DELETED (check this list before STEP 2):
select p.short_id, p.full_name, p.email, p.phone, u.created_at as joined
  from public.profiles p join auth.users u on u.id = p.id
 where p.role = 'student'
   and not exists (select 1 from public.teacher_applications a where a.user_id = p.id)
 order by u.created_at;


-- ============================ STEP 2 - remove (run all at once) ============================

begin;

do $$
declare admins int;
begin
  select count(*) into admins from public.profiles where role = 'admin';
  if admins = 0 then
    raise exception 'Stopped: no admin account found. Nothing was deleted.';
  end if;
end $$;

create temp table _stu on commit drop as
  select p.id from public.profiles p
   where p.role = 'student'
     and not exists (select 1 from public.teacher_applications a where a.user_id = p.id);

-- records that point at a student
delete from public.class_attendance  where student_id in (select id from _stu);
delete from public.session_reviews   where student_id in (select id from _stu);
delete from public.course_messages   where user_id    in (select id from _stu);
delete from public.contact_messages  where user_id    in (select id from _stu);
delete from public.orders            where user_id    in (select id from _stu);

-- admin-panel records about a student (setup records are not touched)
delete from public.admin_records
 where deleted_at is null
   and (
        (collection = 'student_notes'     and id in (select id::text from _stu))
     or (collection = 'sub_flags'         and data->>'uid'     in (select id::text from _stu))
     or (collection = 'referral_codes'    and data->>'uid'     in (select id::text from _stu))
     or (collection = 'referral_earnings' and data->>'uid'     in (select id::text from _stu))
     or (collection = 'referral_pending'  and data->>'buyer'   in (select id::text from _stu))
     or (collection = 'support_tickets'   and data->>'tid'     in (select id::text from _stu))
     or (collection = 'demo_bookings'     and data->>'sid'     in (select id::text from _stu))
     or (collection = 'reviews'           and data->>'by' = 's')
   );

-- finally the login; the profile row goes with it
delete from auth.users where id in (select id from _stu);

commit;


-- ============================ STEP 3 - check ============================
-- students should now be 0 (applicants, if any, stay)

select 'students left (no application)' as item, count(*) from public.profiles p
 where p.role = 'student' and not exists (select 1 from public.teacher_applications a where a.user_id = p.id)
union all select 'admins',  count(*) from public.profiles where role = 'admin'
union all select 'mentors', count(*) from public.profiles where role = 'teacher'
union all select 'orders left', count(*) from public.orders;
