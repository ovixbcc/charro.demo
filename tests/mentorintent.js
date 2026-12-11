/* Someone who signed in from the "Become a mentor" page but never sent the application: every later login takes them back to that page,
   not to the student portal. Once an application exists (or they have bought a course, or they are a mentor) nothing changes. */
const path = require('path'), Module = require('module'), fs = require('fs');
const root = path.join(__dirname, '..');
let patched = [], rows = {};
const SBmock = { rest: async p => {
    if (p.startsWith('teacher_applications')) return rows.app || [];
    if (p.startsWith('profiles') && /mentor_intent/.test(p)) return rows.intentCol === false ? null : [{ mentor_intent: !!rows.intent }];
    return []; },
  patchRows: async (p, b) => { patched.push([p, b]); return true; }, verifyUser: async () => null };
const AUTHmock = { identify: async () => ({ ok: true, user: { id: '11111111-1111-4111-8111-111111111111', email: 'a@b.c' }, role: rows.role, level: null, name: 'N', phone: '01711111111', joined: '', photo: '', guardianName: '', guardianPhone: '' }) };
const orig = Module._load;
Module._load = function (req, parent, ...r) {
  const f = parent && parent.filename || '';
  if (/api[\\/]me\.js$/.test(f)) { if (req === './_auth') return AUTHmock; if (req === './_sb') return SBmock; if (/server\/(support|referral|course|blog|_orders|subs|_classes)$/.test(req)) return new Proxy({}, { get: () => async () => [] }); }
  return orig.call(this, req, parent, ...r);
};
const me = require('../api/me.js');
let fails = 0; const ok = (n, c, d) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  ' + JSON.stringify(d))); if (!c) fails++; };
const call = async (method, body) => { let out, code = 200; await me({ method, query: {}, headers: {}, body }, { setHeader() {}, status(c) { code = c; return { json: j => { out = j; } }; } }); out = out || {}; out.__code = code; return out; };
(async () => {
  /* ---- server ---- */
  rows = { role: 'student', app: [], intent: true };
  let j = await call('GET');
  ok('a student who came to apply and has not applied: mentorIntent is true', j.ok && j.mentorIntent === true, j);
  rows = { role: 'student', app: [{ review_status: 'pending' }], intent: true };
  j = await call('GET');
  ok('after the application is sent the flag stops counting', j.ok && j.mentorIntent === false && j.teacherStatus === 'pending', j);
  rows = { role: 'student', app: [], intent: false };
  ok('an ordinary student is not flagged', (await call('GET')).mentorIntent === false);
  rows = { role: 'student', app: [], intentCol: false };
  j = await call('GET');
  ok('before the SQL is run nothing breaks (flag reads as no)', j.ok && j.mentorIntent === false, j);
  rows = { role: 'student', app: [] }; patched = [];
  j = await call('POST', { op: 'mentor_intent' });
  ok('the intent is saved on the student\'s own profile row', j.ok && patched.length === 1 && patched[0][1].mentor_intent === true && /^profiles\?id=eq\./.test(patched[0][0]), [j, patched]);
  rows = { role: 'teacher', app: [] }; patched = [];
  j = await call('POST', { op: 'mentor_intent' });
  ok('a mentor or admin account writes nothing', j.ok && !patched.length && j.mentorIntent === false, [j, patched]);

  /* ---- browser side: where does logging in land? ---- */
  const { JSDOM } = require('jsdom');
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'https://staging.chaatro.com/', runScripts: 'outside-only' });
  const w = dom.window; w.fetch = async () => ({ ok: false, json: async () => ({}) });
  w.eval(fs.readFileSync(path.join(root, 'js/supabase-auth.js'), 'utf8'));
  const A = w.CHAUTH;
  const set = o => Object.assign(A, { user: { id: 'u1' }, roleLoaded: true, role: 'student', mentorIntent: false, teacherStatus: null, teacherPending: false, bought: false, provisional: false }, o);
  set({ mentorIntent: true });
  ok('came to apply, not applied: home is the application page', A.home() === '#become-teacher', A.home());
  w.localStorage.removeItem('chaatro_goform');
  A.home(true);
  ok('at login the form is scrolled into view', w.localStorage.getItem('chaatro_goform') === '1');
  set({ mentorIntent: true, teacherStatus: 'pending', teacherPending: true });
  ok('application sent: the mentor portal as before', A.home() === '#t-home', A.home());
  set({ mentorIntent: true, bought: true });
  ok('has bought a course: keeps the student home', A.home() === '#s-home', A.home());
  set({});
  ok('an ordinary student: the student home', A.home() === '#s-home', A.home());
  set({ role: 'teacher', mentorIntent: true });
  ok('a mentor: the mentor home', A.home() === '#t-home', A.home());
  set({ mentorIntent: true, roleLoaded: false });
  ok('before the role is known nothing is forced', A.home() !== '#become-teacher', A.home());

  /* the page that starts the sign-in remembers the intent; the app sends users there at login */
  const sa = fs.readFileSync(path.join(root, 'js/supabase-auth.js'), 'utf8'), ap = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
  ok('signing in from the Become-a-mentor page sets the intent flag', /\^#become\/\.test\(h\)\) \{ localStorage\.setItem\(GOFORM, '1'\); localStorage\.setItem\(MI, '1'\)/.test(sa));
  ok('the login and sign-up pages redirect with the "land on the form" option', (ap.match(/location\.replace\(homeHash\(true\)\)/g) || []).length === 2);
  console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(1); });
