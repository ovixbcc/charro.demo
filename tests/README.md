# Automated checks

These checks are not part of the website. They are never deployed (see `.vercelignore`);
they exist so a change can be proven not to have broken anything before it goes live.

## Running them

```
cd tests
npm install     # once, the first time (downloads jsdom and playwright)
npx playwright install chromium   # once: the browser the browser checks use
npm test
```

The last line is the only one that matters:

```
Everything passed.
```

If it says `N CHECK(S) BROKEN — do not deploy`, do not merge to `main`.
The lines above tell you which check failed.

## What is checked

**Server checks** — these load the real server files and answer their database calls
with made-up data, so they run without touching Supabase:

| File | What it proves |
|---|---|
| `room.js` | The course room: who may read a course's files and messages, who may upload, the 5 MB limit, the file types allowed, attendance |
| `rec.js` | Class schedule: classes follow the course's days and time, and a class added by hand is kept only while it still matches |
| `ord.js` | A payment the student never came back from is asked about again and settled |
| `buy.js` | Who may buy a course: an admin may not, a teacher may not, and nobody buys their own course |
| `apply.js` | Who may apply to teach: an admin may not, and nobody applies twice |

**Page checks** — `run.js` opens the real `index.html` with every script in a headless
browser, signs in a made-up user, and visits every page of a portal. A page fails if it
throws a single error or comes out empty. Four kinds of account are checked: a visitor
who is not signed in, a student, someone whose teacher application is still under review,
and an approved teacher.

## Adding a check

For a server rule, copy `apply.js`: it is the shortest one. Replace a module with your own
fake through `require.cache`, call the real function, and assert what should happen.

For a page, add the page's hash to the right line in `all.js`.

Keep every check offline: no real network calls, no real database, no secrets.
