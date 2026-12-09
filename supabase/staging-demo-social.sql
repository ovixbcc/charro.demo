-- Chaatro.com STAGING only: demo social links for the ten demo mentors (safe to run again).
-- Mentors 1-9 get a different set of networks each, mentor 10 gets none, so the public profile shows
-- only the icons a mentor filled in. These are made-up demo addresses, not real accounts.
update public.admin_records set data = data || jsonb_build_object('social', jsonb_build_object('facebook', 'https://www.facebook.com/chaatro.demo.mentor1', 'linkedin', 'https://www.linkedin.com/in/chaatro-demo-mentor-1', 'youtube', 'https://www.youtube.com/@chaatrodemomentor1', 'tiktok', 'https://www.tiktok.com/@chaatrodemomentor1', 'instagram', 'https://www.instagram.com/chaatro.demo.mentor1')), version = version + 1
 where collection = 'teacher_web' and id = 'aaaa0001-0000-4000-8000-000000000001';
update public.admin_records set data = data || jsonb_build_object('social', jsonb_build_object('facebook', 'https://www.facebook.com/chaatro.demo.mentor2', 'linkedin', 'https://www.linkedin.com/in/chaatro-demo-mentor-2', 'instagram', 'https://www.instagram.com/chaatro.demo.mentor2')), version = version + 1
 where collection = 'teacher_web' and id = 'aaaa0002-0000-4000-8000-000000000002';
update public.admin_records set data = data || jsonb_build_object('social', jsonb_build_object('linkedin', 'https://www.linkedin.com/in/chaatro-demo-mentor-3', 'youtube', 'https://www.youtube.com/@chaatrodemomentor3')), version = version + 1
 where collection = 'teacher_web' and id = 'aaaa0003-0000-4000-8000-000000000003';
update public.admin_records set data = data || jsonb_build_object('social', jsonb_build_object('facebook', 'https://www.facebook.com/chaatro.demo.mentor4', 'instagram', 'https://www.instagram.com/chaatro.demo.mentor4', 'tiktok', 'https://www.tiktok.com/@chaatrodemomentor4')), version = version + 1
 where collection = 'teacher_web' and id = 'aaaa0004-0000-4000-8000-000000000004';
update public.admin_records set data = data || jsonb_build_object('social', jsonb_build_object('linkedin', 'https://www.linkedin.com/in/chaatro-demo-mentor-5')), version = version + 1
 where collection = 'teacher_web' and id = 'aaaa0005-0000-4000-8000-000000000005';
update public.admin_records set data = data || jsonb_build_object('social', jsonb_build_object('youtube', 'https://www.youtube.com/@chaatrodemomentor6', 'facebook', 'https://www.facebook.com/chaatro.demo.mentor6')), version = version + 1
 where collection = 'teacher_web' and id = 'aaaa0006-0000-4000-8000-000000000006';
update public.admin_records set data = data || jsonb_build_object('social', jsonb_build_object('instagram', 'https://www.instagram.com/chaatro.demo.mentor7', 'tiktok', 'https://www.tiktok.com/@chaatrodemomentor7', 'youtube', 'https://www.youtube.com/@chaatrodemomentor7')), version = version + 1
 where collection = 'teacher_web' and id = 'aaaa0007-0000-4000-8000-000000000007';
update public.admin_records set data = data || jsonb_build_object('social', jsonb_build_object('facebook', 'https://www.facebook.com/chaatro.demo.mentor8', 'linkedin', 'https://www.linkedin.com/in/chaatro-demo-mentor-8', 'youtube', 'https://www.youtube.com/@chaatrodemomentor8', 'instagram', 'https://www.instagram.com/chaatro.demo.mentor8')), version = version + 1
 where collection = 'teacher_web' and id = 'aaaa0008-0000-4000-8000-000000000008';
update public.admin_records set data = data || jsonb_build_object('social', jsonb_build_object('linkedin', 'https://www.linkedin.com/in/chaatro-demo-mentor-9', 'facebook', 'https://www.facebook.com/chaatro.demo.mentor9')), version = version + 1
 where collection = 'teacher_web' and id = 'aaaa0009-0000-4000-8000-000000000009';
