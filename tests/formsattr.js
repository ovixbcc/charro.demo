/* Forms must save even when the browser sends no attribution (ad-blocker) and the "attribution" column is not in the database yet.
   Supabase refuses a row that mentions a missing column, even with the value null, so the key must not be in the row at all.
   The stub below behaves like that. node tests/formsattr.js */
const path = require('path'), ROOT = path.join(__dirname, '..');
let bad = 0; const ok = (n, c, x) => { if (c) console.log('PASS', n); else { bad++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const ap = require.resolve(path.join(ROOT, 'api/_auth.js'));
require.cache[ap] = { id: ap, filename: ap, loaded: true, exports: { identify: async () => ({ ok: true, user: { id: 'u' }, role: 'student' }), requireRole: async () => null, ROLES: [], LEVELS: [] } };
const MISSING = new Set(); let saved = [], tries = 0, anyOk = true;
const sp = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sp] = { id: sp, filename: sp, loaded: true, exports: { on: () => true, verifyUser: async () => ({ id: '11111111-1111-1111-1111-111111111111', email: 'a@example.com' }), rest: async () => [], restPage: async () => ({ rows: [], total: 0 }),
  insertRow: async (t, row) => { tries++; if (!anyOk) return false; if (Object.keys(row).some(k => MISSING.has(k))) return false; saved.push({ t, row }); return true; }, patchRows: async () => true, signUpload: async () => 'https://up' } };
delete process.env.RESEND_API_KEY;
const forms = require(path.join(ROOT, 'api/forms.js'));
const FILES = [{ key: 'cv', name: 'cv.pdf', size: 10 }, { key: 'idDoc', name: 'id.pdf', size: 10 }, { key: 'photo', name: 'p.jpg', size: 10 }];
const DATA = {
  teacher: { fullName: 'Rahim Uddin', phone: '01711111111', institution: 'BUET', subjects: ['math'], programs: ['ssc'], bio: 'word '.repeat(25) },
  contact: { name: 'Karim', phone: '01711111112', email: 'k@example.com', message: 'Hello there' },
  institution: { name: 'Dhaka School', type: 'school', est: 100, address: 'Dhaka', contact: 'Mr A', desig: 'Head', phone: '01711111113', email: 'h@example.com', msg: 'Need classes' },
};
let n = 0;
const post = async (type, attribution) => { saved = []; tries = 0; let code = 200, body; const res = { setHeader() {}, status(c) { code = c; return this; }, json(b) { body = b; } };
  const b = { type, data: DATA[type], files: type === 'teacher' ? FILES : [] }; if (attribution !== undefined) b.attribution = attribution;
  await forms({ method: 'POST', headers: { authorization: 'Bearer x', 'x-forwarded-for': '8.8.' + (++n) + '.1' }, query: {}, body: b }, res); return { code, body, row: saved[0] && saved[0].row }; };
const ATTR = { first: { utm_source: 'facebook', ts: Date.now() }, last: { utm_source: 'facebook', ts: Date.now() } };
(async () => {
  for (const type of ['teacher', 'contact', 'institution']) {
    MISSING.clear(); MISSING.add('attribution');
    let r = await post(type);
    ok(type + ': no attribution sent + column missing -> saved', r.code === 200 && r.body && r.body.ok === true && r.row && !('attribution' in r.row), [r.code, r.body]);
    r = await post(type, null);
    ok(type + ': attribution null + column missing -> saved', r.code === 200 && r.row && !('attribution' in r.row), [r.code, r.body]);
    r = await post(type, ATTR);
    ok(type + ': real attribution + column missing -> saved without it', r.code === 200 && r.row && !('attribution' in r.row), [r.code, r.body]);
    MISSING.clear();
    r = await post(type, ATTR);
    ok(type + ': column there -> the cleaned attribution is saved', r.code === 200 && r.row && r.row.attribution && r.row.attribution.last && r.row.attribution.last.utm_source === 'facebook' && tries === 1, [r.code, r.row && r.row.attribution, tries]);
    r = await post(type);
    ok(type + ': column there, none sent -> saved with no attribution key (one try)', r.code === 200 && r.row && !('attribution' in r.row) && tries === 1, [r.code, tries]);
  }
  /* older databases: attribution AND the newer columns missing together */
  MISSING.clear(); ['attribution', 'versions', 'subjects_other', 'institution2'].forEach(k => MISSING.add(k));
  let r = await post('teacher');
  ok('mentor application: attribution + newer columns all missing -> still saved', r.code === 200 && r.row && !('attribution' in r.row) && !('versions' in r.row), [r.code, r.body]);
  MISSING.clear(); ['attribution', 'email'].forEach(k => MISSING.add(k));
  r = await post('contact');
  ok('contact: attribution + email columns missing -> still saved', r.code === 200 && r.row && !('attribution' in r.row) && !('email' in r.row), [r.code, r.body]);
  /* a real database failure still says so, and logs which form it was */
  anyOk = false; const logs = []; const old = console.error; console.error = (...a) => logs.push(a.join(' '));
  r = await post('teacher'); console.error = old; anyOk = true;
  ok('every insert refused -> 503 SAVE_FAILED and a log line naming the form', r.code === 503 && r.body && r.body.error === 'SAVE_FAILED' && logs.some(l => /SAVE_FAILED teacher teacher_applications/.test(l)), [r.code, r.body, logs]);
  console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
