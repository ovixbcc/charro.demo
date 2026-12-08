/* Who may submit a teacher application. */
const path = require('path'), ROOT = path.join(__dirname, '..');
const STU = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', ADM = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };

let WHO = { ok: true, user: { id: STU, email: 's@x.com' }, role: 'student' };
let APPS = [];                                   /* existing applications for this account */
const authPath = require.resolve(path.join(ROOT, 'api/_auth.js'));
require.cache[authPath] = { id: authPath, filename: authPath, loaded: true, exports: { identify: async () => WHO, requireRole: async () => null, ROLES: [], LEVELS: [] } };
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => true,
  rest: async p => (p.startsWith('teacher_applications?') ? APPS : []),
  restPage: async () => ({ total: 0 }),
  verifyUser: async () => (WHO.ok ? WHO.user : null),
  write: async () => ({ ok: true, status: 201, rows: [{ id: 'x' }] }),
  insertRow: async () => ({ ok: true, rows: [{ id: 'x' }] }),
  patchRows: async () => ({ ok: true }),
  signUpload: async () => ({ ok: true, url: 'https://x/u' }) } };

const forms = require(path.join(ROOT, 'api/forms.js'));
const DATA = { fullName: 'Test Teacher', phone: '01711111111', district: 'Dhaka', institution: 'BUET', dept: 'CSE',
  status: 'student', year: '3rd', subjects: ['math'], programs: ['ssc'], formats: ['group'], versions: ['bangla'],
  experience_years: 2, video: '', bio: 'A biography that is comfortably longer than the minimum, with enough words to pass the twenty word rule that every application must now meet.' };
const call = async () => { let code = 0, body = null;
  const res = { setHeader() {}, status(c) { code = c; return this; }, json(b) { body = b; return this; } };
  await forms({ method: 'POST', headers: { authorization: 'Bearer x', 'content-type': 'application/json' }, query: {},
    body: { type: 'teacher', data: DATA, files: [] } }, res);
  return { code, body }; };

(async () => {
  WHO = { ok: true, user: { id: ADM, email: 'a@x.com' }, role: 'admin' }; APPS = [];
  let g = await call(); ok('an admin cannot apply to teach', g.code === 403 && g.body.error === 'ADMIN_CANNOT_APPLY', g);

  WHO = { ok: true, user: { id: STU, email: 's@x.com' }, role: 'student' }; APPS = [];
  g = await call(); ok('a plain account may apply', g.code !== 403 && (!g.body.error || g.body.error !== 'ADMIN_CANNOT_APPLY'), g);

  APPS = [{ review_status: 'approved' }];
  g = await call(); ok('an approved teacher cannot apply again', g.code === 409 && g.body.error === 'ALREADY_APPLIED', g);

  APPS = [{ review_status: 'pending' }];
  g = await call(); ok('a waiting applicant cannot apply again', g.code === 409 && g.body.error === 'ALREADY_APPLIED', g);

  APPS = [{ review_status: 'rejected' }];
  g = await call(); ok('a rejected applicant may apply again', g.code !== 409, g);

  WHO = { ok: false, status: 503, code: 'ROLE_LOOKUP_FAILED' };
  require.cache[sbPath].exports.verifyUser = async () => ({ id: STU, email: 's@x.com' });
  APPS = [];
  g = await call(); ok('an unreadable role does not block a real applicant', g.code !== 403, g);

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
