/* "Email a group": the five mentor groups, who is in each, test mail, batches, duplicate guard, per-person keys, the log. */
const path = require('path'), ROOT = path.join(__dirname, '..');
let bad = 0; const ok = (n, c, x) => { if (c) console.log('PASS', n); else { bad++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } };
const sent = []; let mailOk = true;
const fp = require.resolve(path.join(ROOT, 'api/_fetch.js'));
require.cache[fp] = { id: fp, filename: fp, loaded: true, exports: { timedFetch: async (url, o) => { const b = JSON.parse(o.body); sent.push({ b, key: o.headers['Idempotency-Key'] }); return mailOk ? { ok: true, text: async () => '' } : { ok: false, status: 500, text: async () => 'x' }; } } };
let admin = true;
const ap = require.resolve(path.join(ROOT, 'api/_auth.js'));
require.cache[ap] = { id: ap, filename: ap, loaded: true, exports: { ROLES: [], LEVELS: [], identify: async () => ({ ok: true }), requireRole: async (req, res) => { if (!admin) { res.status(403).json({ ok: false, code: 'FORBIDDEN' }); return null; } return { user: { id: 'adm', email: 'boss@example.com' }, level: 'super' }; } } };
const logs = []; let recent = [];
const mentors = [{ id: 'm1', full_name: 'Ann Lee', email: 'ann@x.com' }, { id: 'm2', full_name: 'Bob', email: 'bob@x.com' }, { id: 'm3', full_name: 'Cy', email: 'cy@x.com' }];
const courses = [{ data: { teacher: 'm1', state: 'live' } }, { data: { teacher: 'm2', state: 'off' } }, { data: { teacher: 'm3', state: 'live', removed: true } }];
const apps = { pending: [{ user_id: 'u1', full_name: 'Pia Das', email: 'Pia@x.com' }, { user_id: 'u2', full_name: 'Pia again', email: 'pia@x.com' }, { user_id: 'm1', full_name: 'Ann Lee', email: 'ann@x.com' }, { user_id: 'u9', full_name: 'Bad', email: 'not-an-email' }], rejected: [{ user_id: 'u3', full_name: 'Raj', email: 'raj@x.com' }, { user_id: 'm2', full_name: 'Bob', email: 'bob@x.com' }] };
const intent = [{ id: 'n1', full_name: 'Nila K', email: 'nila@x.com', phone: '', created_at: '2026-12-10T05:00:00Z' }];
const sp = require.resolve(path.join(ROOT, 'api/_sb.js'));
const page = async u => { let m;
  if ((m = /^teacher_applications\?review_status=eq\.(\w+)/.exec(u))) return { rows: apps[m[1]] || [], total: 0 };
  if (/^profiles\?role=eq\.teacher/.test(u)) return { rows: mentors, total: 3 };
  if (/^admin_records\?collection=eq\.courses/.test(u)) return { rows: courses, total: 3 };
  return { rows: [], total: 0 }; };
require.cache[sp] = { id: sp, filename: sp, loaded: true, exports: { on: () => true, ev: () => '', insertRow: async (t, r) => { logs.push(r); return true; },
  rest: async u => { if (/mentor_intent=eq\.true/.test(u)) return intent; if (/^teacher_applications\?user_id=in/.test(u) || /^orders\?user_id=in/.test(u)) return []; if (/^admin_history\?collection=eq\.admin_group_emails/.test(u)) return recent; return []; },
  restPage: async u => page(u) } };
process.env.RESEND_API_KEY = 're_test';
const G = require(path.join(ROOT, 'server/admin/mailgroup.js'));
const call = async (method, body, query) => { let code = 200, out; const res = { setHeader() {}, status(c) { code = c; return this; }, json(b) { out = b; } }; await G({ method, headers: {}, query: query || {}, body }, res); return { code, out }; };
(async () => {
  let r = await call('GET'); const by = k => r.out.groups.find(g => g.key === k);
  ok('five groups with the right counts', r.code === 200 && r.out.groups.length === 5 && by('not_applied').count === 1 && by('pending').count === 1 && by('approved_live').count === 1 && by('approved_idle').count === 2 && by('rejected').count === 1, r.out);
  ok('pending: a duplicate address is used once, a bad address and a person who is already a mentor are left out', (await call('GET', null, { group: 'pending' })).out.sample.map(x => x.email).join() === 'pia@x.com');
  ok('rejected leaves out a rejected applicant who is a mentor now', (await call('GET', null, { group: 'rejected' })).out.sample.map(x => x.email).join() === 'raj@x.com');
  ok('approved_idle: no live course, or only a removed one', (await call('GET', null, { group: 'approved_idle' })).out.sample.map(x => x.email).join() === 'bob@x.com,cy@x.com');
  ok('an unknown group is refused', (await call('GET', null, { group: 'everyone' })).code === 400);
  admin = false; r = await call('POST', { group: 'pending', subject: 'Hi', message: 'Hello', key: 'abcdefgh1' }); ok('a non-admin is refused', r.code === 403 && !sent.length); admin = true;
  const good = x => Object.assign({ group: 'approved_idle', subject: 'Launch your course', message: 'Hi {name}, please launch.', key: 'abcdefgh1' }, x || {});
  for (const [n, o, c] of [['bad group', { group: 'x' }, 'BAD_GROUP'], ['short subject', { subject: 'x' }, 'BAD_SUBJECT'], ['empty message', { message: ' ' }, 'BAD_MESSAGE'], ['bad key', { key: 'no' }, 'BAD_KEY']]) { r = await call('POST', good(o)); ok('refused: ' + n, r.code === 400 && r.out.code === c, r); }
  ok('nothing was sent by the refusals', !sent.length);
  r = await call('POST', good({ test: true }));
  ok('a test goes to the admin only, marked [TEST], with their own name slot', r.code === 200 && sent.length === 1 && sent[0].b.to[0] === 'boss@example.com' && /^\[TEST\]/.test(sent[0].b.subject) && !logs.length, [r, sent.length, logs.length]);
  sent.length = 0;
  r = await call('POST', good());
  ok('one batch: each person gets their own mail, names filled in, opt-out line added', r.code === 200 && r.out.done === true && r.out.sent === 2 && sent.length === 2 && sent.every(s => s.b.to.length === 1) && /Hi Bob,/.test(sent[0].b.text) && /Hi Cy,/.test(sent[1].b.text) && /hello@chaatro\.com/.test(sent[0].b.text), [r.out, sent.map(s => s.b.to)]);
  ok('per-person idempotency keys differ and carry the press key', sent[0].key !== sent[1].key && /^admgrp-abcdefgh1-[0-9a-f]{16}$/.test(sent[0].key), sent.map(s => s.key));
  ok('start and end are logged once each', logs.length === 2 && logs[0].action === 'create' && logs[0].data.people === 2 && logs[1].action === 'update' && logs[1].data.sent === 2 && logs[0].collection === 'admin_group_emails', logs);
  recent = [{ id: 1 }]; sent.length = 0; r = await call('POST', good({ key: 'zzzzzzzz2' }));
  ok('the same subject to the same group within 24 hours is refused', r.code === 409 && r.out.code === 'RECENT_DUPLICATE' && !sent.length, r);
  r = await call('POST', good({ key: 'zzzzzzzz2', force: true })); ok('…unless the admin insists', r.code === 200 && sent.length === 2); recent = [];
  mailOk = false; sent.length = 0; r = await call('POST', good({ key: 'yyyyyyyy3', offset: 0 }));
  ok('a failed address is counted and listed, not fatal', r.code === 200 && r.out.failed === 2 && r.out.sent === 0 && r.out.failedTo.length === 2, r.out); mailOk = true;
  r = await call('POST', good({ group: 'pending', offset: 1, key: 'xxxxxxxx4' }));
  ok('an offset past the end sends nothing and finishes', r.code === 200 && r.out.done === true && r.out.sent === 0, r.out);
  const src = require('fs').readFileSync(path.join(ROOT, 'js/portal-admin-live.js'), 'utf8') + require('fs').readFileSync(path.join(ROOT, 'js/portal-admin-real.js'), 'utf8');
  ok('the admin page has the tab, the test button, a confirm step and keeps calling until done', /\['mg', T\('গ্রুপে ইমেইল'/.test(src) && /data-pa="mgtest"/.test(src) && /mgState\.armed/.test(src) && /r\.j\.done\) break/.test(src));
  ok('the router knows mailgroup', /mailgroup: require\('\.\.\/\.\.\/server\/admin\/mailgroup'\)/.test(require('fs').readFileSync(path.join(ROOT, 'api/admin/[op].js'), 'utf8')));
  console.log(bad ? bad + ' FAILED' : 'mailgroup.js: all passed.'); process.exit(bad ? 1 : 0);
})();
