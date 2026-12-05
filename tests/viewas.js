/* "View as": a super admin opens a teacher's or student's account read-only.
   The pass is signed and short-lived, only a super admin can get one, admins cannot be viewed, every start is logged,
   and with a pass nothing can be changed: no payment, payout, profile edit, message, upload or form. */
const path = require('path'), ROOT = path.join(__dirname, '..');
process.chdir(ROOT);
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };

const SUPER = '11111111-1111-4111-8111-111111111111', ACC = '11111111-1111-4111-8111-222222222222', TCH = '22222222-2222-4222-8222-222222222222',
  STU = '33333333-3333-4333-8333-333333333333', ADM2 = '44444444-4444-4444-8444-444444444444';
const PROFILES = {
  [SUPER]: { id: SUPER, role: 'admin', admin_level: 'super', full_name: 'Boss', email: 'boss@x.com' },
  [ACC]: { id: ACC, role: 'admin', admin_level: 'accounts', full_name: 'Acc', email: 'acc@x.com' },
  [TCH]: { id: TCH, role: 'teacher', full_name: 'Tina Teacher', email: 't@x.com' },
  [STU]: { id: STU, role: 'student', full_name: 'Sam Student', email: 's@x.com' },
  [ADM2]: { id: ADM2, role: 'admin', admin_level: 'dev', full_name: 'Dev', email: 'd@x.com' } };
const LOG = []; let DEMOTED = false;
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
const SBM = { on: () => true, ev: n => (/SERVICE/.test(n) ? 'test-service-key' : ''),
  rest: async p => { const m = /^profiles\?id=eq\.([0-9a-f-]+)/.exec(p); if (!m) return []; const r = PROFILES[m[1]]; if (!r) return [];
    const o = Object.assign({}, r); if (DEMOTED && m[1] === SUPER) o.admin_level = 'academic'; return [o]; },
  insertRow: async (t, row) => { LOG.push({ t, row }); return true; },
  verifyUser: async tk => { if (/^va1\./.test(tk)) return require(path.join(ROOT, 'api/_viewas.js')).open(tk);
    const m = /^real-(.+)$/.exec(tk); const r = m && PROFILES[m[1]]; return r ? { id: r.id, email: r.email, name: r.full_name } : null; } };
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: SBM };
const VA = require(path.join(ROOT, 'api/_viewas.js'));
const A = require(path.join(ROOT, 'api/_auth.js'));
const EP = require(path.join(ROOT, 'server/admin/viewas.js'));

const call = async (h, req) => { const out = { code: 0, body: null }; const res = { setHeader() {}, status(c) { out.code = c; return this; }, json(b) { out.body = b; return this; } }; await h(req, res); return out; };
const rq = (tk, method, url, body) => ({ method, url, headers: { authorization: 'Bearer ' + tk }, body, query: {} });

(async () => {
  /* the pass itself */
  const t = VA.mint(SUPER, { id: TCH, email: 't@x.com', name: 'Tina' });
  ok('a pass is made', /^va1\./.test(t), t);
  const o = VA.open(t);
  ok('it opens to the viewed account and who is looking', o && o.id === TCH && o.viewAs.by === SUPER, o);
  ok('a changed pass is refused', VA.open(t.slice(0, -2) + (t.slice(-2) === 'AA' ? 'BB' : 'AA')) === null);
  ok('a pass with another body is refused', VA.open('va1.' + Buffer.from(JSON.stringify({ by: SUPER, uid: STU, exp: Date.now() + 1e6 })).toString('base64') + '.' + t.split('.')[2]) === null);
  ok('an old pass is refused', VA.open(t, Date.now() + 31 * 60 * 1000) === null);
  ok('a plain token is not a pass', VA.open('real-' + SUPER) === null);

  /* who may get one */
  let r = await call(EP, rq('real-' + SUPER, 'POST', '/api/admin/viewas', { uid: TCH }));
  ok('a super admin gets a pass for a teacher', r.code === 200 && r.body.ok && /^va1\./.test(r.body.token) && r.body.user.role === 'teacher', r);
  ok('the start is logged with who looked at whom', LOG.length === 1 && LOG[0].t === 'admin_history' && LOG[0].row.collection === 'viewas_log' && LOG[0].row.data.by === SUPER && LOG[0].row.data.target === TCH && LOG[0].row.data.event === 'start', LOG);
  r = await call(EP, rq('real-' + SUPER, 'POST', '/api/admin/viewas', { uid: STU }));
  ok('and for a student', r.code === 200 && r.body.user.role === 'student', r);
  const stuPass = r.body.token;
  r = await call(EP, rq('real-' + ACC, 'POST', '/api/admin/viewas', { uid: TCH }));
  ok('an accounts admin cannot', r.code === 403, r);
  r = await call(EP, rq('real-' + TCH, 'POST', '/api/admin/viewas', { uid: STU }));
  ok('a teacher cannot', r.code === 403, r);
  r = await call(EP, rq('real-' + SUPER, 'POST', '/api/admin/viewas', { uid: ADM2 }));
  ok('another admin cannot be viewed', r.code === 403 && r.body.code === 'NOT_VIEWABLE', r);
  r = await call(EP, rq('real-' + SUPER, 'POST', '/api/admin/viewas', { uid: 'nope' }));
  ok('a bad id is refused', r.code === 400, r);
  r = await call(EP, rq(stuPass, 'POST', '/api/admin/viewas', { uid: TCH }));
  ok('a pass cannot be used to get another pass', r.code === 403 || r.code === 401, r);
  r = await call(EP, rq('real-' + SUPER, 'POST', '/api/admin/viewas', { uid: STU, exit: true }));
  ok('leaving is logged too', r.code === 200 && LOG[LOG.length - 1].row.data.event === 'stop', LOG[LOG.length - 1]);

  /* what a pass sees, and what it cannot do */
  const w = await A.identify(rq(t, 'GET', '/api/teacher'));
  ok('with the pass the server sees the teacher, not the admin', w.ok && w.user.id === TCH && w.role === 'teacher' && w.viewAs && w.viewAs.by === SUPER, w);
  const g = async (m, url, body) => (await A.identify(rq(t, m, url, body)));
  ok('reading pages is allowed', (await g('GET', '/api/me')).ok && (await g('GET', '/api/teacher?x=1')).ok);
  ok('opening the course room is allowed', (await g('POST', '/api/teacher', { op: 'room', act: 'list', cid: 'c1' })).ok && (await g('POST', '/api/me', { op: 'room', act: 'counts' })).ok);
  const refused = async (m, url, body) => { const x = await g(m, url, body); return !x.ok && x.status === 403 && x.code === 'VIEW_ONLY'; };
  ok('a payout request is refused', await refused('POST', '/api/teacher', { op: 'payoutreq', data: { amount: 5 } }));
  ok('a referral cash-out is refused', await refused('POST', '/api/teacher', { op: 'refpayout', data: { amount: 5 } }));
  ok('saving the payout account is refused', await refused('POST', '/api/teacher', { op: 'payout', data: {} }));
  ok('editing a profile is refused', await refused('POST', '/api/me', { op: 'profile', name: 'x', phone: '017' }));
  ok('sending a course message is refused', await refused('POST', '/api/me', { op: 'room', act: 'send', cid: 'c1', body: 'hi' }));
  ok('uploading a file is refused', await refused('POST', '/api/teacher', { op: 'room', act: 'upload', cid: 'c1' }));
  ok('marking attendance is refused', await refused('POST', '/api/me', { op: 'room', act: 'attend', session_id: 's1' }));
  ok('a payment is refused', await refused('POST', '/api/eps/init', { kind: 'sub' }));
  ok('a payment check is refused', await refused('GET', '/api/eps/verify?txn=1'));
  ok('a review is refused', await refused('POST', '/api/me', { op: 'review' }));
  ok('a PUT / DELETE is refused', await refused('DELETE', '/api/teacher') && await refused('PUT', '/api/me'));
  const plain = await A.identify(rq('real-' + TCH, 'POST', '/api/teacher', { op: 'payoutreq', data: {} }));
  ok('the teacher themselves is not affected', plain.ok && !plain.viewAs, plain);

  /* the pass dies with the admin's rights */
  DEMOTED = true;
  const dead = await A.identify(rq(t, 'GET', '/api/me'));
  ok('if the admin stops being a super admin the pass stops working', !dead.ok && dead.status === 401, dead);
  DEMOTED = false;

  /* the pages */
  const fs = require('fs'), src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
  ok('the admin teacher and student pages have the button, for a super admin only', /A\.level === 'super'/.test(src('js/portal-admin-live.js')) && /data-ad="viewas"/.test(src('js/portal-admin-live.js')));
  ok('the Teachers CRM and Students CRM rows have the button too', /PX\.viewAsBtn\(t\.id, 'teacher'\)/.test(src('js/portal-admin-real.js')) && /PX\.viewAsBtn\(u\.id, 'student'\)/.test(src('js/portal-admin-live.js')));
  ok('the banner page is loaded', /js\/viewas\.js/.test(src('index.html')));
  ok('the pass is kept in this tab only', /sessionStorage\.setItem\(VKEY/.test(src('js/supabase-auth.js')) && !/localStorage\.setItem\(VKEY/.test(src('js/supabase-auth.js')));

  /* the banner, in a real DOM */
  { const { JSDOM } = require('jsdom');
    const dom = new JSDOM('<!doctype html><body><div id="app"></div></body>', { runScripts: 'outside-only', url: 'http://localhost/#t-home' });
    const win = dom.window; let stopped = 0;
    win.CHAUTH = { viewAs: { token: 'va1.x', exp: Date.now() + 29 * 60 * 1000, user: { id: TCH, name: 'Tina Teacher', email: 't@x.com', role: 'teacher' } }, stopViewAs() { stopped++; }, notify() {} };
    win.fetch = () => Promise.resolve({ status: 200, clone() { return this; }, json: async () => ({}) });
    win.eval(require('fs').readFileSync(path.join(ROOT, 'js/viewas.js'), 'utf8'));
    await new Promise(r => setTimeout(r, 60));
    const bar = win.document.getElementById('viewas-bar');
    ok('the red bar shows who is being viewed, and that it is read-only', bar && /Tina Teacher/.test(bar.textContent) && /read-only/.test(bar.textContent), bar && bar.textContent);
    ok('it shows the time left', bar && /Left 2\d:\d\d/.test(bar.textContent), bar && bar.textContent);
    bar.querySelector('[data-viewas-exit]').click();
    ok('Exit ends the view', stopped === 1, stopped);
    const plain = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' }).window; plain.CHAUTH = {};
    plain.eval(require('fs').readFileSync(path.join(ROOT, 'js/viewas.js'), 'utf8'));
    ok('without a pass there is no bar', !plain.document.getElementById('viewas-bar'));
  }

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL (threw) ' + (e.stack || e.message).slice(0, 400)); process.exit(1); });
