/* A mentor whose profile is complete is listed on the website even before the first course (owner, 29 Dec 2026).
   "Complete" = video, bio, headline and education (the public part of the portal's checks). An incomplete, banned or non-mentor account is not listed. */
const path = require('path'), ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const id = n => n + n + n + n + n + n + n + n + '-1111-4111-8111-111111111111';
const FULL = id('a'), NODRIVE = id('b'), NOEDU = id('c'), BANNED = id('d'), STUDENT = id('e'), NOVIDEO = id('f');
const ALL = [FULL, NODRIVE, NOEDU, BANNED, STUDENT, NOVIDEO];
const DRIVE = 'https://drive.google.com/drive/folders/abcdefgh';
const content = ALL.map(i => ({ id: i, data: { intro: i === NODRIVE ? '' : DRIVE } }));
const web = ALL.map(i => ({ id: i, data: { tagline: 'Maths mentor', edu: i === NOEDU ? [] : [{ t: 'BSc', o: 'BUET', y: '2024' }] } }));
const apps = ALL.map(i => ({ user_id: i, video_url: i === NOVIDEO ? '' : 'https://youtu.be/abc123def45', bio: 'I have taught maths for many years.', institution: 'BUET', subjects: [] }));
const only = (p, list, key) => { const m = /(?:^|[?&])(?:id|user_id)=in\.\(([^)]*)\)/.exec(p); return m ? list.filter(x => m[1].split(',').includes(x[key])) : list; };
let broken = false, readPrivate = false, decisions = [];
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => true,
  rest: async p => {
    if (broken && /teacher_web/.test(p)) return null;
    if (p.startsWith('profiles') && /role=eq\.teacher/.test(p)) return only(p, ALL.filter(i => i !== STUDENT).map(i => ({ id: i })), 'id');
    if (p.startsWith('profiles') && /avatar=not/.test(p)) return [];
    if (p.startsWith('profiles')) return only(p, ALL.map(i => ({ id: i, full_name: 'Mentor ' + i[0] })), 'id');
    if (p.startsWith('teacher_applications')) return only(p, apps, 'user_id');
    if (/collection=eq\.teacher_content/.test(p)) { readPrivate = true; return content; }
    if (/collection=eq\.teacher_web/.test(p)) return only(p, web, 'id');
    if (/collection=eq\.teacher_flags/.test(p)) return only(p, [{ id: BANNED, data: { banned: true } }], 'id');
    if (p.startsWith('admin_history')) return decisions;
    return [];
  },
  restPage: async () => ({ rows: [], total: 0 }) } };
const K = require(path.join(ROOT, 'server/catalog.js'));
(async () => {
  const ids = await K.completeMentorIds();
  ok('only mentors with a complete public profile are picked (the private Drive link does not count)', ids.slice().sort().join() === [FULL, NODRIVE].join(), ids.map(x => x[0]));
  const v = await K.publicView();
  ok('they are in the public catalog without any course', v.courses.length === 0 && v.teachers.length === 2 && v.teachers.some(x => x.id === FULL && x.n.en === 'Mentor a'), v.teachers);
  ok('the private teacher_content collection is never read', !readPrivate && !JSON.stringify(v).includes('drive.google.com'), readPrivate);
  /* the newest approved mentor is listed first */
  const said = (who, at, was) => ({ at, data: { decision: 'approved', applicant: who, was: was || 'pending' } });
  const order = async () => (await K.publicView()).teachers.map(x => x.id[0]).join('');
  decisions = [said(NODRIVE, '2026-12-20T00:00:00Z'), said(FULL, '2026-12-10T00:00:00Z')];
  ok('the mentor approved last comes first', (await order()) === 'ba', await order());
  decisions = [said(FULL, '2026-12-28T00:00:00Z'), said(NODRIVE, '2026-12-20T00:00:00Z')];
  ok('and the order follows the approval dates', (await order()) === 'ab', await order());
  decisions = [said(FULL, '2026-12-29T00:00:00Z', 'approved'), said(NODRIVE, '2026-12-20T00:00:00Z'), said(FULL, '2026-12-10T00:00:00Z')];
  ok('pressing Approve again on an approved mentor does not move them up', (await order()) === 'ba', await order());
  decisions = [];
  const pages = require(path.join(ROOT, 'server/pages.js'));
  const p = await pages.renderData('mentors', '', 'en');
  ok('the search-engine mentor list names them', p && p.html.includes('Mentor a'), p && p.path);
  /* /mentors/cadet: only mentors whose institution or education names a cadet college */
  apps[0].institution = 'Rajshahi Cadet College';
  const cv = await K.publicView(), cp = await pages.renderData('mentors', 'cadet', 'en');
  ok('the catalog marks the cadet mentor only', cv.teachers.filter(x => x.cadet).map(x => x.id).join() === FULL, cv.teachers.map(x => x.cadet));
  ok('the search-engine cadet mentor page has its own address and only that mentor', cp && cp.path === '/mentors/cadet' && cp.html.includes('Mentor a') && !cp.html.includes('Mentor b'), cp && cp.path);
  apps[0].institution = 'BUET';
  const m = await pages.renderData('mentor', FULL, 'en');
  ok('their search-engine profile page has no empty course list', m && m.html.includes('Mentor a') && !/<ul><\/ul>/.test(m.html), m && m.path);
  /* the Mentors CRM: how complete each mentor's profile is (five checks, 20% each) */
  const authPath = require.resolve(path.join(ROOT, 'api/_auth.js'));
  require.cache[authPath] = { id: authPath, filename: authPath, loaded: true, exports: { requireRole: async () => ({ user: { id: FULL }, role: 'admin', level: 'super' }) } };
  const admin = require(path.join(ROOT, 'server/admin/teachers.js'));
  let body; await admin({ method: 'GET', query: { view: 'profile' } }, { setHeader() {}, status() { return { json: j => { body = j; } }; } });
  const P = body && body.profiles || {};
  ok('CRM: a full profile is 100%', P[FULL] && P[FULL].pct === 100, P[FULL]);
  ok('CRM: one missing item is 80%, and the item is named', P[NODRIVE] && P[NODRIVE].pct === 80 && P[NODRIVE].checks.drive === false && P[NOEDU].checks.edu === false, [P[NODRIVE], P[NOEDU]]);
  ok('CRM: only yes/no leaves the server, never the Drive link', !JSON.stringify(body).includes('drive.google'), 1);
  broken = true;
  ok('a failed lookup never breaks the catalog', (await K.publicView()).teachers.length === 0, 1);
  console.log(fail ? fail + ' failed' : 'all ' + pass + ' passed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL crash', e); process.exit(1); });
