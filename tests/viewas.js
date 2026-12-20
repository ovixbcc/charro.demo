/* "View as": a super admin opens a teacher's or student's account read-only.
   The pass is signed and short-lived, only a super admin can get one, admins cannot be viewed, every start is logged,
   and with a plain pass nothing can be changed. An edit pass works in a mentor's account only (see "Edit as" below). */
const path = require('path'), ROOT = path.join(__dirname, '..');
process.chdir(ROOT);
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };

const SUPER = '11111111-1111-4111-8111-111111111111', ACC = '11111111-1111-4111-8111-222222222222', TCH = '22222222-2222-4222-8222-222222222222',
  STU = '33333333-3333-4333-8333-333333333333', ADM2 = '44444444-4444-4444-8444-444444444444';
const PROFILES = {
  [SUPER]: { id: SUPER, role: 'admin', admin_level: 'super', full_name: 'Boss', email: 'boss@x.com' },
  [ACC]: { id: ACC, role: 'admin', admin_level: 'accounts', full_name: 'Acc', email: 'acc@x.com' },
  [TCH]: { id: TCH, role: 'teacher', full_name: 'Tina Mentor', email: 't@x.com' },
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
  ok('a super admin gets a pass for a mentor', r.code === 200 && r.body.ok && /^va1\./.test(r.body.token) && r.body.user.role === 'teacher', r);
  ok('the start is logged with who looked at whom', LOG.length === 1 && LOG[0].t === 'admin_history' && LOG[0].row.collection === 'viewas_log' && LOG[0].row.data.by === SUPER && LOG[0].row.data.target === TCH && LOG[0].row.data.event === 'start', LOG);
  r = await call(EP, rq('real-' + SUPER, 'POST', '/api/admin/viewas', { uid: STU }));
  ok('and for a student', r.code === 200 && r.body.user.role === 'student', r);
  const stuPass = r.body.token;
  r = await call(EP, rq('real-' + ACC, 'POST', '/api/admin/viewas', { uid: TCH }));
  ok('an accounts admin cannot', r.code === 403, r);
  r = await call(EP, rq('real-' + TCH, 'POST', '/api/admin/viewas', { uid: STU }));
  ok('a mentor cannot', r.code === 403, r);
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
  ok('with the pass the server sees the mentor, not the admin', w.ok && w.user.id === TCH && w.role === 'teacher' && w.viewAs && w.viewAs.by === SUPER, w);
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
  ok('the mentor themselves is not affected', plain.ok && !plain.viewAs, plain);

  /* ---- "Edit as": the pass that may also change the account ---- */
  {
    ok('a plain pass is not an edit pass', o.viewAs.edit === false);
    r = await call(EP, rq('real-' + ACC, 'POST', '/api/admin/viewas', { uid: TCH, edit: true }));
    ok('an accounts admin cannot get an edit pass', r.code === 403, r);
    const n0 = LOG.length;
    r = await call(EP, rq('real-' + SUPER, 'POST', '/api/admin/viewas', { uid: TCH, edit: true }));
    ok('a super admin gets an edit pass for a mentor', r.code === 200 && r.body.edit === true && VA.open(r.body.token).viewAs.edit === true, r.body);
    ok('starting edit mode is logged as such', LOG.length === n0 + 1 && LOG[n0].row.data.event === 'start-edit' && /Editing as Tina Mentor/.test(LOG[n0].row.reason), LOG[n0]);
    r = await call(EP, rq('real-' + SUPER, 'POST', '/api/admin/viewas', { uid: ADM2, edit: true }));
    ok('another admin can never be edited', r.code === 403 && r.body.code === 'NOT_VIEWABLE', r);
    const et = VA.mint(SUPER, { id: TCH, email: 't@x.com', name: 'Tina Mentor' }, undefined, true), es = VA.mint(SUPER, { id: STU, email: 's@x.com', name: 'Sam Student' }, undefined, true);
    ok('turning a read-only pass into an edit pass by hand is refused', (() => { const parts = t.split('.'); const body = JSON.parse(Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString()); body.edit = 1; return VA.open('va1.' + Buffer.from(JSON.stringify(body)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') + '.' + parts[2]) === null; })());
    const e = async (tk, m, url, body) => (await A.identify(rq(tk, m, url, body)));
    const last = () => LOG[LOG.length - 1].row;
    const no = async (tk, m, url, body) => { const y = await e(tk, m, url, body); return !y.ok && y.status === 403 && y.code === 'VIEW_ONLY'; };
    let n = LOG.length, x = await e(et, 'POST', '/api/teacher', { op: 'web', data: { tagline: 'x' } });
    ok('edit pass: saving the mentor web profile is allowed, as the mentor', x.ok && x.user.id === TCH && x.role === 'teacher' && x.viewAs.edit === true, x);
    ok('…and the change is logged first: which admin, whose account, what', LOG.length === n + 1 && last().data.event === 'edit' && last().data.by === SUPER && last().data.target === TCH && last().data.what === 'teacher:web' && last().by_user === SUPER && /Edited as Tina Mentor: teacher:web/.test(last().reason), last());
    n = LOG.length; x = await e(et, 'POST', '/api/teacher', { op: 'submit', data: { id: 'cr12', title: 'x' } });
    ok('creating or editing a course is allowed and the log names the course', x.ok && LOG.length === n + 1 && last().data.what === 'teacher:submit' && last().data.id === 'cr12', last());
    ok('profile, sections, Mentor\'s Content, intro-class settings, notices and coupons are allowed', (await Promise.all(['profile', 'content', 'onsubmit', 'addsection', 'editsection', 'demosave', 'democancel', 'demoresched', 'notice', 'noticedel', 'coupon', 'withdraw', 'delete', 'ticket', 'ticketreply'].map(op => e(et, 'POST', '/api/teacher', { op })))).every(y => y.ok));
    n = LOG.length; x = await e(et, 'POST', '/api/me', { op: 'profile', name: 'Tina', phone: '01711111111' });
    ok('the mentor\'s own name and phone can be edited, and it is logged', x.ok && x.user.id === TCH && LOG.length === n + 1 && last().data.what === 'me:profile' && last().data.target === TCH, last());

    n = LOG.length; x = await e(et, 'POST', '/api/me', { op: 'room', act: 'send', cid: 'c1', body: 'hi' });
    ok('a course-room action is allowed and logged with its kind', x.ok && LOG.length === n + 1 && last().data.what === 'me:room:send' && last().data.id === 'c1', last());
    n = LOG.length; x = await e(et, 'POST', '/api/teacher', { op: 'payout', data: { method: 'bkash' } });
    ok('the mentor\'s payout account can be saved, and it is logged', x.ok && x.user.id === TCH && LOG.length === n + 1 && last().data.what === 'teacher:payout', last());
    n = LOG.length;
    ok('a payout request and a referral cash-out can be made for the mentor, each logged', (await e(et, 'POST', '/api/teacher', { op: 'payoutreq', data: { amount: 500 } })).ok && (await e(et, 'POST', '/api/teacher', { op: 'refpayout', data: { amount: 200 } })).ok && LOG.length === n + 2 && last().data.what === 'teacher:refpayout', LOG.length - n);
    /* a student's account: never edited, whatever the pass says */
    r = await call(EP, rq('real-' + SUPER, 'POST', '/api/admin/viewas', { uid: STU, edit: true }));
    ok('no edit pass is given for a student', r.code === 403 && r.body.code === 'NOT_EDITABLE', r);
    r = await call(EP, rq('real-' + SUPER, 'POST', '/api/admin/viewas', { uid: STU }));
    ok('a student can still be viewed read-only', r.code === 200 && r.body.edit === false, r);
    n = LOG.length;
    ok('an edit pass on a student account changes nothing: profile, intro booking, course room', await no(es, 'POST', '/api/me', { op: 'profile', name: 'Sam', phone: '01711111111' }) && await no(es, 'POST', '/api/me', { op: 'demobook' }) && await no(es, 'POST', '/api/me', { op: 'democancel' }) && await no(es, 'POST', '/api/me', { op: 'room', act: 'send', cid: 'c1', body: 'hi' }) && LOG.length === n, LOG.length - n);
    ok('…but it still reads, like a plain pass', (await e(es, 'POST', '/api/me', { op: 'room', act: 'list' })).ok && LOG.length === n);
    n = LOG.length;
    ok('reading with an edit pass writes no log line', (await e(et, 'GET', '/api/teacher')).ok && (await e(et, 'POST', '/api/me', { op: 'room', act: 'list' })).ok && LOG.length === n, LOG.length - n);
    n = LOG.length;
    ok('edit pass: a payment is still refused', await no(es, 'POST', '/api/eps/init', { kind: 'course' }) && await no(es, 'GET', '/api/eps/verify?txn=1'));
    ok('edit pass: an affiliate cash-out and booking an intro class are refused for a mentor too', await no(et, 'POST', '/api/me', { op: 'affpayout' }) && await no(et, 'POST', '/api/me', { op: 'demobook' }));
    ok('edit pass: an application or any other form is still refused', await no(es, 'POST', '/api/forms', { type: 'teacher', data: {} }) && await no(es, 'POST', '/api/forms', { type: 'affiliate', data: {} }) && await no(es, 'POST', '/api/forms', { type: 'professional', data: {} }));
    ok('edit pass: a review, joining a class, and the tracking calls are still refused', await no(es, 'POST', '/api/me', { op: 'review' }) && await no(es, 'POST', '/api/me', { op: 'demojoin' }) && await no(et, 'POST', '/api/teacher', { op: 'demojoin' }) && await no(es, 'POST', '/api/me', { op: 'afftag' }) && await no(es, 'POST', '/api/me', { op: 'affpayout' }) && await no(es, 'POST', '/api/me', { op: 'attribution' }));
    ok('edit pass: an operation nobody listed is refused', await no(et, 'POST', '/api/teacher', { op: 'somethingnew' }) && await no(et, 'POST', '/api/teacher', {}) && await no(et, 'DELETE', '/api/teacher') && await no(et, 'POST', '/api/catalog', { op: 'profile' }));
    ok('edit pass: it cannot reach the admin panel or mint another pass', (await call(EP, rq(et, 'POST', '/api/admin/viewas', { uid: STU, edit: true }))).code !== 200);
    ok('a refused action writes no log line', LOG.length === n, LOG.length - n);
    /* no line, no change */
    const ins = SBM.insertRow; SBM.insertRow = async () => false;
    x = await e(et, 'POST', '/api/teacher', { op: 'web', data: {} });
    ok('when the log line cannot be written the change is refused', !x.ok && x.code === 'LOG_FAILED' && x.status === 503, x);
    SBM.insertRow = async () => { throw new Error('down'); };
    x = await e(et, 'POST', '/api/teacher', { op: 'web', data: {} });
    ok('…also when the log write throws', !x.ok && x.code === 'LOG_FAILED', x);
    SBM.insertRow = ins;
    /* the edit pass dies like the plain one */
    ok('an edit pass is over after 30 minutes', VA.open(et, Date.now() + 31 * 60 * 1000) === null);
    DEMOTED = true; ok('an edit pass stops working when the admin stops being a super admin', !(await e(et, 'POST', '/api/teacher', { op: 'web', data: {} })).ok); DEMOTED = false;
    const fsx = require('fs'), sx = f => fsx.readFileSync(path.join(ROOT, f), 'utf8');
    ok('the money and consent endpoints still carry their own refusal', /wp\.viewAs\) return res\.status\(403\)/.test(sx('api/forms.js')) && /u && u\.viewAs\) return res\.status\(403\)/.test(sx('api/forms.js')) && (sx('api/me.js').match(/if \(w\.viewAs\) return res\.status\(403\)/g) || []).length >= 2);
    ok('the "Edit as" button is for a super admin only and needs two presses', /data-edit="1"/.test(sx('js/portal-admin-live.js')) && /b\.dataset\.edit && !b\.dataset\.armed/.test(sx('js/portal-admin-live.js')) && /A\.level === 'super' && uid/.test(sx('js/portal-admin-live.js')) && /who === 'teacher' \? ` <button class="btn btn-o btn-sm va-edit"/.test(sx('js/portal-admin-live.js')));
  }

  /* the pass dies with the admin's rights */
  DEMOTED = true;
  const dead = await A.identify(rq(t, 'GET', '/api/me'));
  ok('if the admin stops being a super admin the pass stops working', !dead.ok && dead.status === 401, dead);
  DEMOTED = false;

  /* the pages */
  const fs = require('fs'), src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
  ok('the admin mentor and student pages have the button, for a super admin only', /A\.level === 'super'/.test(src('js/portal-admin-live.js')) && /data-ad="viewas"/.test(src('js/portal-admin-live.js')));
  ok('the Mentors CRM and Students CRM rows have the button too', /PX\.viewAsBtn\(t\.id, 'teacher'\)/.test(src('js/portal-admin-real.js')) && /PX\.viewAsBtn\(u\.id, 'student'\)/.test(src('js/portal-admin-live.js')));
  ok('the banner page is loaded', /js\/viewas\.js/.test(src('index.html')));
  ok('the pass is kept in this tab only', /sessionStorage\.setItem\(VKEY/.test(src('js/supabase-auth.js')) && !/localStorage\.setItem\(VKEY/.test(src('js/supabase-auth.js')));

  /* the banner, in a real DOM */
  { const { JSDOM } = require('jsdom');
    const dom = new JSDOM('<!doctype html><body><div id="app"></div></body>', { runScripts: 'outside-only', url: 'http://localhost/#t-home' });
    const win = dom.window; let stopped = 0;
    win.CHAUTH = { viewAs: { token: 'va1.x', exp: Date.now() + 29 * 60 * 1000, user: { id: TCH, name: 'Tina Mentor', email: 't@x.com', role: 'teacher' } }, stopViewAs() { stopped++; }, notify() {} };
    win.fetch = () => Promise.resolve({ status: 200, clone() { return this; }, json: async () => ({}) });
    win.eval(require('fs').readFileSync(path.join(ROOT, 'js/viewas.js'), 'utf8'));
    await new Promise(r => setTimeout(r, 60));
    const bar = win.document.getElementById('viewas-bar');
    ok('the red bar shows who is being viewed, and that it is read-only', bar && /Tina Mentor/.test(bar.textContent) && /read-only/.test(bar.textContent), bar && bar.textContent);
    ok('it shows the time left', bar && /Left 2\d:\d\d/.test(bar.textContent), bar && bar.textContent);
    bar.querySelector('[data-viewas-exit]').click();
    ok('Exit ends the view', stopped === 1, stopped);
    /* the same page in edit mode */
    const dom2 = new JSDOM('<!doctype html><body><div id="app"></div></body>', { runScripts: 'outside-only', url: 'http://localhost/#t-home' });
    const w2 = dom2.window; const said = [];
    w2.CHAUTH = { viewAs: { token: 'va1.x', edit: true, exp: Date.now() + 29 * 60 * 1000, user: { id: TCH, name: 'Tina Mentor', email: 't@x.com', role: 'teacher' } }, stopViewAs() {}, notify(m) { said.push(m); } };
    w2.fetch = () => Promise.resolve({ status: 403, clone() { return this; }, json: async () => ({ ok: false, code: 'VIEW_ONLY' }) });
    w2.eval(require('fs').readFileSync(path.join(ROOT, 'js/viewas.js'), 'utf8'));
    await new Promise(r => setTimeout(r, 60));
    const bar2 = w2.document.getElementById('viewas-bar');
    ok('in edit mode the bar says EDITING, that saves are real and logged, and looks different', bar2 && /EDITING as: Tina Mentor/.test(bar2.textContent) && /really changes this account/.test(bar2.textContent) && /logged/.test(bar2.textContent) && !/read-only/.test(bar2.textContent) && bar2.className === 'is-edit', bar2 && bar2.textContent);
    await w2.fetch('/api/eps/init'); await new Promise(r => setTimeout(r, 30));
    ok('a refused action in edit mode explains what stays with the owner', said.length === 1 && /even in edit mode/.test(said[0]) && /gateway/.test(said[0]), said);
    const plain = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' }).window; plain.CHAUTH = {};
    plain.eval(require('fs').readFileSync(path.join(ROOT, 'js/viewas.js'), 'utf8'));
    ok('without a pass there is no bar', !plain.document.getElementById('viewas-bar'));
  }

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL (threw) ' + (e.stack || e.message).slice(0, 400)); process.exit(1); });
