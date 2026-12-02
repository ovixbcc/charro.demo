# Chaatro.com (ছাত্র.com)

Bangladeshi online e-learning platform: 1-to-1 and 1-to-7 group live classes by top-university teachers.

Single-page site (HTML, CSS, vanilla JS) with small serverless functions in `api/` on Vercel and a Supabase database.

| Branch | Address | Supabase project |
|---|---|---|
| `main` | chaatro.com (live) | live project |
| `staging` | staging.chaatro.com (test) | staging project |

Rule: change `staging` first, test, then merge to `main`. See `STAGING.md` for what to test and `tests/README.md` for the automated checks (`cd tests && npm install && npm test`).

## Portals
Student, teacher and admin portals sit behind Google sign-in. A person's role (student / teacher / admin) is read on the server from the `profiles` table; the browser is never trusted for it. `supabase/` holds the SQL (see `live-update-all.sql` for everything the live database needs).

## Share links
The site is one page, so social networks only see the home page's preview. `/become-teacher` (file `become-teacher.html`) is a share link for the teacher application page with its own preview image; it sends visitors on to `/#become-teacher`.

## Fonts
Anek Bangla and Plus Jakarta Sans are self-hosted (`fonts/`, `css/fonts.css`), so they load even when Google Fonts is slow or blocked.

## Payments
EPS only (courses, bundles, subscriptions); prices are computed on the server. Sandbox payments are blocked on production.
