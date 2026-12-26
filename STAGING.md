# Staging test steps (staging.chaatro.com)

Branch `staging` only. `main` (chaatro.com) is untouched until staging is checked and merged.
Staging shows an amber "STAGING" strip at the bottom and is hidden from search engines.

## Roles
- Sign in with Google. A new account is a **student**.
- **Teacher:** a student applies at `#become-teacher`; an admin approves in the admin portal; the account then becomes a teacher and opens the teacher dashboard (the application's phone number is reused, no second popup).
- **Admin:** set in the `profiles` table (`role = admin`, `admin_level` super / academic / dev …). Roles are read on the server (`/api/me`); the browser cannot grant them.
- "Switch to student/teacher portal" appears in the sidebar only for accounts that have both sides.
- A role lookup failure shows the account as student; if everyone looks like a student, check that the `profiles` table has the columns in `supabase/live-update-all.sql`.

## Quick checks
1. Log in with Google (the account chooser always appears), refresh, log out.
2. Home: four banner slides turn every 3 s (cadet first); 1:1 / payment strip turns every 4 s.
3. Program cards: photo with purple footer shade, name, description and course count readable.
4. Order: cadet college first, then programs / subjects / teachers with more courses first.
5. Teacher flow: apply → admin approves → teacher dashboard, no phone popup.
6. Sandbox payment (EPS) for a course; checking out the same course twice is refused.
7. Share a link: `/` shows the site preview, `/become-teacher` shows the teacher preview (images load from chaatro.com, so only after the first live deploy).
8. Fonts: open the site with Google blocked; Bangla text must still use Anek Bangla.

## On-site classroom (Daily.co, test)
- Needs `DAILY_API_KEY` in Vercel, **Preview only**, then a redeploy. Without it the classroom is off and nothing about it shows in the portals.
- Practice room: `/classroom?c=test` (any signed-in account; a mentor or admin is the host; each pass lasts 60 minutes). It does not exist on the live site.
- A real course: portal → Set class link → "ছাত্র.com classroom" → turn on. Classes then open from the same Join button, 15 minutes before the class to 30 minutes after it.
- To go back: save a Zoom / Meet link in "Default class link" of the same page.
- Code: `server/classroom.js`, `classroom.html`, `js/classroom.js`, `css/classroom.css`; Daily's library is kept in `js/vendor/`. No SQL, no new serverless function.

## Closed / not included
- P2P is closed (`/api/eps/init` answers `P2P_CLOSED`).
- Payment is online only (EPS); no cash option. Production never runs sandbox payments.

## Automated checks
`cd tests && npm test` must end with "Everything passed." before anything is merged to `main`.
