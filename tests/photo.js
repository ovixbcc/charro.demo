/* A teacher's picture: the verified KYC photo first, then a picture stored on this site,
   and never a photo held anywhere else. */
const path = require('path'), ROOT = path.join(__dirname, '..');
process.chdir(ROOT);   /* server/catalog.js reads js/data.js from the working directory, as it does on Vercel */
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };

const T1 = '11111111-1111-4111-8111-111111111111';
const COURSE = { id: 'c1', teacher: T1, state: 'live', subject: 'math', program: 'c9-10', kind: 'regular',
  formats: ['group'], base: 1000, months: 3, cpw: 2, weeks: 12, start: '2026-01-01', seats: 7, days: ['sat'],
  time: { bn: '৭টা', en: '7:00 PM' }, title: { bn: 'গণিত', en: 'Math' }, short: { bn: 'বিবরণ', en: 'About' },
  rating: 5, reviews: 1, enrolled: 1, topics: [] };
let PROFILE = {}, APP = {};
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => true,
  rest: async p => {
    /* teacherIds() asks which of these accounts actually hold the teacher role */
    if (p.startsWith('profiles?') && p.indexOf('role=eq.teacher') >= 0) return [{ id: T1 }];
    if (p.startsWith('profiles?')) return [Object.assign({ id: T1, full_name: 'A Teacher' }, PROFILE)];
    if (p.startsWith('teacher_applications?')) return [Object.assign({ user_id: T1, institution: 'BUET', dept: 'CSE', subjects: ['math'], experience_years: 3, bio: 'b', files: [], created_at: '2026-01-01' }, APP)];
    return [];
  },
  /* the catalogue reads admin_records in pages */
  restPage: async p => ({ rows: p.indexOf('collection=eq.courses') >= 0 ? [{ id: 'c1', data: COURSE }] : [], total: 0 }),
  write: async () => ({ ok: true }), patchRows: async () => ({ ok: true }),
  insertRow: async () => ({ ok: true, rows: [] }), verifyUser: async () => null } };
const K = require(path.join(ROOT, 'server/catalog.js'));
/* through publicView, the same path the website uses */
const photoOf = async () => {
  const v = await K.publicView();
  const t = (v.teachers || []).find(x => x.id === T1);
  return t ? t.photo : '(teacher missing)';
};
(async () => {
  PROFILE = {}; APP = {};
  ok('no photo anywhere means no photo', (await photoOf()) === '', await photoOf());

  APP = { files: [{ key: 'photo', path: 'teacher/x/p.jpg' }] };
  ok('the verified KYC photo is used when there is one', (await photoOf()) === '/api/public?tphoto=' + T1, await photoOf());

  APP = { files: [] }; PROFILE = { avatar_url: '/img/seed/t01.svg' };
  ok('a picture stored on this site is used next', (await photoOf()) === '/img/seed/t01.svg', await photoOf());

  PROFILE = { avatar_url: 'https://lh3.googleusercontent.com/a/abc=s96-c' };
  ok("a photo held somewhere else is never published", (await photoOf()) === '', await photoOf());
  PROFILE = { avatar_url: '//evil.test/x.png' };
  ok('a protocol-relative address is refused too', (await photoOf()) === '', await photoOf());
  PROFILE = { avatar_url: '/img/../../etc/passwd' };
  ok('a path trying to climb out is refused', (await photoOf()) === '', await photoOf());
  PROFILE = { avatar_url: '/img/seed/t01.svg?x=1' };
  ok('a query string on the path is refused', (await photoOf()) === '', await photoOf());

  APP = { files: [{ key: 'photo', path: 'teacher/x/p.jpg' }] }; PROFILE = { avatar_url: '/img/seed/t01.svg' };
  ok('with both, the verified photo still wins', (await photoOf()) === '/api/public?tphoto=' + T1, await photoOf());

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL (threw) ' + e.message); process.exit(1); });
