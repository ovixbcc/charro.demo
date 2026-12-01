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
