-- ছাত্র.com — the new program list (Elementary … Skill), December 2026.
-- The list itself lives in the site's code. This only tidies what the DATABASE still remembers of the old
-- one, so nothing points at a program that no longer exists. Run on STAGING, then LIVE. Safe to run again.

begin;

-- 1) notes the admin panel saved about retired programs (a picture, a hidden flag)
delete from public.admin_records
 where collection = 'programs'
   and id in ('c1-3', 'c4-5', 'c6-8', 'c9-10', 'c11-12', 'cadet', 'du-ka', 'du-kha', 'du-ga', 'du-gha', 'gst-eng', 'issb', 'bcs');

-- 2) courses made under a retired program move to the nearest new one
update public.admin_records
   set data = jsonb_set(data, '{program}', to_jsonb(
      case data ->> 'program'
        when 'c1-3' then 'elementary'
        when 'c4-5' then 'primary'
        when 'c6-8' then 'jsc'
        when 'c9-10' then 'ssc'
        when 'c11-12' then 'hsc'
        when 'cadet' then 'secondary'
        when 'du-ka' then 'du'
        when 'du-kha' then 'du'
        when 'du-ga' then 'du'
        when 'du-gha' then 'du'
        when 'gst-eng' then 'gst-uni'
        when 'issb' then 'skill'
        when 'bcs' then 'skill'
      end))
 where collection in ('courses', 'course_requests')
   and data ->> 'program' in ('c1-3', 'c4-5', 'c6-8', 'c9-10', 'c11-12', 'cadet', 'du-ka', 'du-kha', 'du-ga', 'du-gha', 'gst-eng', 'issb', 'bcs');

-- 3) teacher applications that named a retired program
update public.teacher_applications a
   set programs = (
     select array_agg(distinct case p
        when 'c1-3' then 'elementary'
        when 'c4-5' then 'primary'
        when 'c6-8' then 'jsc'
        when 'c9-10' then 'ssc'
        when 'c11-12' then 'hsc'
        when 'cadet' then 'secondary'
        when 'du-ka' then 'du'
        when 'du-kha' then 'du'
        when 'du-ga' then 'du'
        when 'du-gha' then 'du'
        when 'gst-eng' then 'gst-uni'
        when 'issb' then 'skill'
        when 'bcs' then 'skill'
        else p end)
       from unnest(a.programs) as p)
 where a.programs && array['c1-3', 'c4-5', 'c6-8', 'c9-10', 'c11-12', 'cadet', 'du-ka', 'du-kha', 'du-ga', 'du-gha', 'gst-eng', 'issb', 'bcs']::text[];

commit;

-- check: no course should be listed here
--   select id, data ->> 'program' from public.admin_records where collection = 'courses'
--    and data ->> 'program' in ('c1-3', 'c4-5', 'c6-8', 'c9-10');
