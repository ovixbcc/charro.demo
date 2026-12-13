-- Profile lock: a signed-in user can no longer change their own profile row straight from the browser.
-- Why: the old rule let a student edit any column of their own row except role / admin_level / a saved phone.
-- That included the e-mail column, and admins are made with "update profiles set role = 'admin' where email = ...":
-- a student who had put that e-mail on their own row would have been made an admin by the same statement.
-- The website never writes this table from the browser (every change goes through the server), so nothing on the
-- site changes. Reading one's own row still works. Safe to run more than once. Run on STAGING first, then on LIVE.
drop policy if exists "profiles update own" on public.profiles;
revoke update on public.profiles from anon, authenticated;
notify pgrst, 'reload schema';

-- Check (deletes nothing): each e-mail should belong to exactly one account. This should return no rows.
select lower(email) as email, count(*) from public.profiles where email is not null group by 1 having count(*) > 1;
-- Check: a profile e-mail that differs from the real login e-mail. This should return no rows.
select p.id, p.email as profile_email, u.email as login_email, p.role from public.profiles p join auth.users u on u.id = p.id where lower(coalesce(p.email, '')) <> lower(coalesce(u.email, ''));
