/* The home page review row: approved, five-star, newest first, one per student per course. */
const path = require('path'), ROOT = path.join(__dirname, '..');
process.chdir(ROOT);
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };

const T1 = '11111111-1111-4111-8111-111111111111';
const stu = i => 'cccc' + String(i).padStart(4, '0') + '-0000-4000-8000-000000000000';
const ses = i => 'dddd' + String(i).padStart(4, '0') + '-0000-4000-8000-000000000000';
let REVIEWS = [], QUERIES = [], OWN = [];
const COURSE = { id: 'c1', teacher: T1, state: 'live' };
const COURSE2 = { id: 'c2', teacher: T1, state: 'off' };

const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => true,
  rest: async p => {
    QUERIES.push(p);
    if (p.startsWith('session_reviews?')) {
      /* answer the way PostgREST would: honour the filters the query actually asks for */
      let r = REVIEWS.slice();
      if (p.indexOf('review_status=eq.approved') >= 0) r = r.filter(x => x.review_status === 'approved');
      if (p.indexOf('rating=eq.5') >= 0) r = r.filter(x => +x.rating === 5);
      if (p.indexOf('text=not.is.null') >= 0) r = r.filter(x => x.text != null);
      return r.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    }
    if (p.startsWith('class_sessions?')) return REVIEWS.map(x => ({ id: x.session_id, course_id: x.course_id }));
    if (p.startsWith('profiles?')) return [...new Set(REVIEWS.map(x => x.student_id))].map((id, i) => ({ id, full_name: 'Student' + i + ' Rahman' }));
    return [];
  },
  restPage: async p => ({ rows: p.indexOf('collection=eq.courses') >= 0 ? [{ id: 'c1', data: COURSE }, { id: 'c2', data: COURSE2 }] : p.indexOf('collection=eq.reviews') >= 0 ? OWN.map(data => ({ id: data.id, data })) : [], total: 0 }),
  write: async () => ({ ok: true }), patchRows: async () => ({ ok: true }), insertRow: async () => ({ ok: true, rows: [] }), verifyUser: async () => null } };

const C = require(path.join(ROOT, 'server/content.js'));
const mk = (i, o) => Object.assign({ session_id: ses(i), student_id: stu(i), course_id: 'c1', rating: 5,
  text: 'A real sentence of praise number ' + i, review_status: 'approved',
  created_at: '2026-' + String(1 + (i % 12)).padStart(2, '0') + '-15T10:00:00Z' }, o || {});

(async () => {
  /* twelve good reviews: the row takes the ten newest */
  REVIEWS = Array.from({ length: 12 }, (_, i) => mk(i + 1));
  let r = await C.publicReviews(30);
  ok('enough reviews fill the row', r.length >= 10, r.length);
  const dates = r.map(x => x.date);
  ok('the newest come first', dates.join() === dates.slice().sort().reverse().join(), dates.slice(0, 3));
  ok('every one is marked five stars', r.every(x => x.rating === 5), r.map(x => x.rating));
  ok('only a first name is shown', r.every(x => !/\s/.test(x.name)), r.slice(0, 2).map(x => x.name));

  /* anything an admin has not approved never appears */
  REVIEWS = [mk(1), mk(2, { review_status: 'pending' }), mk(3, { review_status: 'rejected' })];
  r = await C.publicReviews(30);
  ok('a waiting review is not shown', r.length === 1, r.length);

  /* four stars is a real review, but not for this row */
  REVIEWS = [mk(1, { rating: 4 }), mk(2, { rating: 3 }), mk(3, { rating: 5 })];
  r = await C.publicReviews(30);
  ok('only five-star reviews reach the home page', r.length === 1, r.map(x => x.rating));
  ok('and the server asks the database for them, rather than filtering here', QUERIES.some(q => q.indexOf('rating=eq.5') >= 0), null);

  /* one student cannot fill the row from a single course */
  REVIEWS = Array.from({ length: 6 }, (_, i) => mk(i + 1, { student_id: stu(99) }));
  r = await C.publicReviews(30);
  ok('one student counts once per course', r.length === 1, r.length);

  /* a course switched off drops out of the row */
  REVIEWS = [mk(1, { course_id: 'c2' }), mk(2, { course_id: 'c1' })];
  r = await C.publicReviews(30);
  ok('a review of a switched-off course is not shown', r.length === 1 && r[0].course === 'c1', r);

  /* an empty or blank review is not a review */
  REVIEWS = [mk(1, { text: '  ' }), mk(2, { text: 'ok' }), mk(3)];
  r = await C.publicReviews(30);
  ok('a blank or one-word review is skipped', r.length === 1, r.map(x => x.text));

  /* nothing at all: the row reports nothing rather than failing */
  REVIEWS = [];
  r = await C.publicReviews(30);
  ok('no reviews yet means an empty list, not an error', Array.isArray(r) && r.length === 0, r);

  /* reviews the admin typed in */
  const own = (id, o) => Object.assign({ id, by: 'a', name: { bn: 'Rahima Begum', en: 'Rahima Begum' }, from: { bn: 'Parent, Dhaka', en: 'Parent, Dhaka' }, course: '', teacher: T1, rating: 5, text: { bn: 'My son likes the classes.', en: 'My son likes the classes.' }, date: '2026-12-30', photo: '' }, o || {});
  OWN = [own('rva1'), own('rva2', { rating: 4, photo: 'data:image/png;base64,AAAA' }), own('rvs3', { by: 's' }), own('rva4', { course: 'c2' })];
  REVIEWS = [mk(1)];
  r = await C.publicReviews(30);
  ok('admin-added reviews are public, with the student ones', r.length === 3 && r.filter(x => x.name === 'Rahima Begum').length === 2 && r[0].from === 'Parent, Dhaka' && r[0].teacher === T1, r);
  ok('…their picture is a short address, never the stored data; other kinds and switched-off courses are left out', r.some(x => /^\/api\/public\?thumb=reviews\.rva2&v=/.test(x.photo)) && !/base64/.test(JSON.stringify(r)), r);
  OWN = []; REVIEWS = [];

  /* the column not being there yet must show nothing, never everything */
  require.cache[sbPath].exports.rest = async p => (p.startsWith('session_reviews?') ? null : []);
  r = await C.publicReviews(30);
  ok('before the SQL is run, nothing is shown at all', Array.isArray(r) && r.length === 0, r);

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL (threw) ' + (e.stack || e.message)); process.exit(1); });
