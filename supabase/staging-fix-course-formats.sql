-- ছাত্র.com — STAGING ONLY: the demo courses were seeded with two class types each (1:1 and group),
-- so every card showed two prices. A real course has exactly one. This gives each demo course the one
-- type its own demo payments already use, and keeps only that type's price plans.
-- Touches only the seeded courses (ids starting "sc-"). Safe to run more than once.

update public.admin_records r
   set data = jsonb_set(
                jsonb_set(r.data, '{formats}', jsonb_build_array(x.fmt)),
                '{plans}', jsonb_build_object(x.fmt, r.data -> 'plans' -> x.fmt))
  from (select cid, min(fmt) as fmt
          from public.orders
         where order_id like 'SEED-%' and fmt in ('one', 'group')
         group by cid
        having count(distinct fmt) = 1) x
 where r.collection = 'courses'
   and r.id = x.cid
   and r.id like 'sc-%'
   and (r.data -> 'plans') ? x.fmt;

-- a seeded course nobody "bought" keeps the group type
update public.admin_records r
   set data = jsonb_set(jsonb_set(r.data, '{formats}', '["group"]'::jsonb),
                        '{plans}', jsonb_build_object('group', r.data -> 'plans' -> 'group'))
 where r.collection = 'courses' and r.id like 'sc-%'
   and jsonb_array_length(r.data -> 'formats') > 1
   and (r.data -> 'plans') ? 'group';

-- check: every demo course should now show exactly one type
--   select id, data -> 'formats' from public.admin_records where collection = 'courses' and id like 'sc-%';
