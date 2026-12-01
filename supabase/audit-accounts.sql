-- Chaatro: read-only account audit (changes nothing). Run on LIVE in Supabase -> SQL editor.
-- Replace the two e-mails below with the real ones if they differ.

-- 1) Both accounts: login, profile role and teacher application
select u.email, u.id, u.created_at as login_created, u.last_sign_in_at,
       p.role, p.admin_level, p.full_name,
       (select count(*) from public.teacher_applications t where t.user_id = u.id) as applications,
       (select string_agg(t.review_status, ',') from public.teacher_applications t where t.user_id = u.id) as app_status
from auth.users u
left join public.profiles p on p.id = u.id
where lower(u.email) in ('ovixbcc@gmail.com', 'oviexbcc@gmail.com')
order by u.email;

-- 2) Every admin account that exists right now
select p.email, p.role, p.admin_level, p.id from public.profiles p where p.role = 'admin';

-- 3) Any other account that looks similar (typo / second login)
select u.email, u.id, p.role from auth.users u left join public.profiles p on p.id = u.id
where u.email ilike '%ovi%' order by u.email;

-- 4) FIX, only if (1) shows the account that should be admin has role = 'student' (run on its own):
-- update public.profiles set role = 'admin', admin_level = 'super' where lower(email) = 'PUT-THE-ADMIN-EMAIL-HERE';
