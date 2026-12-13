/* The mentor application is where a mentor-to-be gives their mobile number: it is kept on the account (once), so nothing asks again. */
const path = require('path'), ROOT = path.join(__dirname, '..');
const STU = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
let PROFILE = { phone: '', full_name: '' }, patched = [], INS = true;
const authPath = require.resolve(path.join(ROOT, 'api/_auth.js'));
require.cache[authPath] = { id: authPath, filename: authPath, loaded: true, exports: { identify: async () => ({ ok: true, user: { id: STU, email: 's@x.com' }, role: 'student' }), requireRole: async () => null, ROLES: [], LEVELS: [] } };
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => true,
  rest: async p => (p.startsWith('profiles?') ? [PROFILE] : []),
  restPage: async () => ({ total: 0 }),
  verifyUser: async () => ({ id: STU, email: 's@x.com' }),
  insertRow: async () => INS,
  patchRows: async (p, b) => { patched.push([p, b]); return true; },
  signUpload: async () => 'https://x/u' } };
const forms = require(path.join(ROOT, 'api/forms.js'));
const mk = phone => ({ fullName: 'Test Mentor', phone, district: 'Dhaka', institution: 'BUET', dept: 'CSE', status: 'student', year: '3rd', subjects: ['math'], programs: ['ssc'], formats: ['group'], versions: ['bangla'], experience_years: 2, video: '', bio: 'A biography that is comfortably longer than the minimum, with enough words to pass the twenty word rule that every application must now meet.' });
const call = async phone => { let code = 0, body = null; const res = { setHeader() {}, status(c) { code = c; return this; }, json(b) { body = b; return this; } };
  await forms({ method: 'POST', headers: { authorization: 'Bearer x', 'content-type': 'application/json' }, query: {}, body: { type: 'teacher', data: mk(phone), files: [{ key: 'cv', name: 'cv.pdf', size: 1000 }, { key: 'idDoc', name: 'id.pdf', size: 1000 }, { key: 'photo', name: 'me.jpg', size: 1000 }] } }, res); return { code, body }; };
(async () => {
  let g = await call('+8801711111111');
  ok('application accepted', g.code === 200 && g.body.ok, g);
  ok('account without a number gets it, in the canonical 01XXXXXXXXX form, and the name', patched.length === 1 && patched[0][1].phone === '01711111111' && patched[0][1].full_name === 'Test Mentor', patched);
  PROFILE = { phone: '01822222222', full_name: 'Old Name' }; patched = [];
  g = await call('01711111111');
  ok('a number already on the account is never replaced', g.code === 200 && patched.length === 0, patched);
  PROFILE = { phone: '', full_name: 'Keep Me' }; patched = [];
  g = await call('01711111111');
  ok('an existing name is kept', patched.length === 1 && patched[0][1].phone === '01711111111' && !('full_name' in patched[0][1]), patched);
  INS = false; PROFILE = { phone: '', full_name: '' }; patched = [];
  g = await call('01711111111');
  ok('a failed save writes nothing to the account', g.code === 503 && patched.length === 0, [g, patched]);
  console.log(fail ? fail + ' failed' : 'all ' + pass + ' passed'); process.exit(fail ? 1 : 0);
})();
