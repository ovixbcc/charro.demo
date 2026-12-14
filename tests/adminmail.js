/* Admin e-mail to one person + the "Not applied yet" list: who may send, what is checked, what is logged, who is left out of Students. */
const path = require('path'), ROOT = path.join(__dirname, '..');
let bad = 0; const ok = (n, c, x) => { if (c) console.log('PASS', n); else { bad++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } };
const sent = []; let mailOk = true;
const fp = require.resolve(path.join(ROOT, 'api/_fetch.js'));
require.cache[fp] = { id: fp, filename: fp, loaded: true, exports: { timedFetch: async (url, o) => { const b = JSON.parse(o.body); sent.push({ b, key: o.headers['Idempotency-Key'] }); return mailOk ? { ok: true, text: async () => '' } : { ok: false, status: 500, text: async () => 'x' }; } } };
let role = 'super', admin = true;
const ap = require.resolve(path.join(ROOT, 'api/_auth.js'));
require.cache[ap] = { id: ap, filename: ap, loaded: true, exports: { ROLES: [], LEVELS: [], identify: async () => ({ ok: true }), requireRole: async (req, res, roles, levels) => { if (!admin) { res.status(403).json({ ok: false, code: 'FORBIDDEN' }); return null; } return { ok: true, role: 'admin', level: role, user: { id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', email: 'sobujovi1445@gmail.com' } }; } } };
const U = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', T = 'cccccccc-cccc-cccc-cccc-cccccccccccc', ADM = 'dddddddd-dddd-dddd-dddd-dddddddddddd', N1 = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', N2 = 'ffffffff-ffff-ffff-ffff-ffffffffffff', N3 = '99999999-9999-9999-9999-999999999999';
const profiles = { [U]: { id: U, role: 'student', full_name: 'Rahim <b>', email: 'rahim@example.com' }, [T]: { id: T, role: 'teacher', full_name: 'Tania', email: 'tania@example.com' }, [ADM]: { id: ADM, role: 'admin', full_name: 'Boss', email: 'boss@example.com' } };
const logs = [], urls = [];
const intent = [{ id: N1, short_id: 20011, full_name: 'Nila', email: 'nila@example.com', phone: '', created_at: '2026-12-10T05:00:00Z' }, { id: N2, short_id: 20012, full_name: 'Applied', email: 'a@example.com', phone: '', created_at: '2026-12-11T05:00:00Z' }, { id: N3, short_id: 20013, full_name: 'Bought', email: 'b@example.com', phone: '', created_at: '2026-12-12T05:00:00Z' }];
let dbDown = false;
const sp = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sp] = { id: sp, filename: sp, loaded: true, exports: { on: () => true, ev: () => '', insertRow: async (t, r) => { logs.push({ t, r }); return true; },
  rest: async u => { urls.push(u); if (dbDown) return null; let m;
    if ((m = /^profiles\?id=eq\.([^&]+)&select=id,role,full_name,email/.exec(u))) return profiles[m[1]] ? [profiles[m[1]]] : [];
    if (/mentor_intent=eq\.true/.test(u)) return intent;
    if (/^teacher_applications\?user_id=in/.test(u)) return [{ user_id: N2 }];
    if (/^orders\?user_id=in/.test(u)) return [{ user_id: N3 }];
    return []; },
  restPage: async u => { urls.push(u); return { rows: [], total: 0 }; } } };
process.env.RESEND_API_KEY = 're_test';
const mail = require(path.join(ROOT, 'server/admin/email.js')), teachers = require(path.join(ROOT, 'server/admin/teachers.js')), students = require(path.join(ROOT, 'server/admin/students.js')), INTENT = require(path.join(ROOT, 'server/admin/_intent.js'));
const call = async (h, method, body, query) => { let code = 200, out; const res = { setHeader() {}, status(c) { code = c; return this; }, json(b) { out = b; } }; await h({ method, headers: {}, query: query || {}, body }, res); return { code, out }; };
const b64 = s => Buffer.from(s, 'latin1').toString('base64');
const PDF = b64('%PDF-1.4 test'), PNG = Buffer.concat([Buffer.from([0x89]), Buffer.from('PNG....')]).toString('base64');
const good = (extra) => Object.assign({ id: U, subject: 'About your course', message: 'Hello\nsee https://example.com/a?x=1&y=2 now\n\nSecond <script>alert(1)</script> paragraph', key: 'abcdefgh1234' }, extra || {});
(async () => {
  let r = await call(mail, 'GET'); ok('only POST', r.code === 405);
  admin = false; r = await call(mail, 'POST', good()); ok('a non-admin is refused and nothing is sent', r.code === 403 && !sent.length, r); admin = true;
  for (const [n, o, c] of [['bad id', { id: 'nope' }, 'BAD_ID'], ['short subject', { subject: 'x' }, 'BAD_SUBJECT'], ['long subject', { subject: 'x'.repeat(151) }, 'BAD_SUBJECT'], ['empty message', { message: ' ' }, 'BAD_MESSAGE'], ['huge message', { message: 'x'.repeat(5001) }, 'BAD_MESSAGE']]) { sent.length = 0; r = await call(mail, 'POST', good(o)); ok(n + ' is refused', r.code === 400 && r.out.code === c && !sent.length, r); }
  sent.length = 0; r = await call(mail, 'POST', good({ id: ADM })); ok('an admin account cannot be written to from here', r.code === 403 && r.out.code === 'NOT_EDITABLE' && !sent.length, r);
  r = await call(mail, 'POST', good({ id: '12345678-1234-1234-1234-123456789012' })); ok('an unknown account is 404', r.code === 404);
  r = await call(mail, 'POST', good({ to: 'evil@example.com', email: 'evil@example.com' }));
  ok('a student mail is sent to the address on the account, never one typed in the request', r.code === 200 && sent.length === 1 && sent[0].b.to[0] === 'rahim@example.com', [r, sent.map(x => x.b.to)]);
  const m = sent[0].b;
  ok('Reply-To is the admin who sent it', m.reply_to === 'sobujovi1445@gmail.com', m.reply_to);
  ok('subject is kept and the idempotency key is per account and press', m.subject === 'About your course' && sent[0].key === 'admmail-' + U + '-abcdefgh1234', sent[0].key);
  ok('typed text is escaped (no script tag), links become clickable, line breaks kept', !/<script/i.test(m.html) && m.html.includes('&lt;script&gt;') && /<a href="https:\/\/example.com\/a\?x=1&amp;y=2"/.test(m.html) && m.html.includes('Hello<br>see'), m.html.slice(0, 900));
  ok('the mail has the Chaatro frame and a plain-text twin', m.html.includes('img/logo.png') && /Hello/.test(m.text));
  ok('it is written to the decision log with who, to whom, subject', logs.length === 1 && logs[0].t === 'admin_history' && logs[0].r.collection === 'admin_emails' && logs[0].r.record_id === U && logs[0].r.data.subject === 'About your course' && logs[0].r.data.to === 'rahim@example.com' && logs[0].r.by_user === 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', logs[0]);
  sent.length = 0; r = await call(mail, 'POST', good({ id: T, files: [{ name: 'Fee list.pdf', data: PDF }, { name: 'pic.png', data: PNG }] }));
  ok('a mentor gets the mail with both attachments', r.code === 200 && sent[0].b.to[0] === 'tania@example.com' && sent[0].b.attachments.length === 2 && sent[0].b.attachments[0].filename === 'Fee list.pdf' && sent[0].b.attachments[0].content === PDF, r);
  for (const [n, files, c] of [
    ['4 files', [1, 2, 3, 4].map(i => ({ name: 'a' + i + '.pdf', data: PDF })), 'TOO_MANY_FILES'],
    ['an .exe file', [{ name: 'setup.exe', data: PDF }], 'BAD_FILE_TYPE'],
    ['a file with no extension', [{ name: 'readme', data: PDF }], 'BAD_FILE_TYPE'],
    ['a text file renamed .pdf', [{ name: 'x.pdf', data: b64('hello world') }], 'BAD_FILE_TYPE'],
    ['broken base64', [{ name: 'x.pdf', data: '%%%%' }], 'BAD_FILE'],
    ['files over 3 MB together', [{ name: 'a.pdf', data: b64('%PDF' + 'a'.repeat(1600000)) }, { name: 'b.pdf', data: b64('%PDF' + 'a'.repeat(1600000)) }], 'FILES_TOO_BIG'],
    ['files not an array', 'x', 'TOO_MANY_FILES']]) { sent.length = 0; logs.length = 0; r = await call(mail, 'POST', good({ files })); ok(n + ' is refused: ' + c, r.code === 400 && r.out.code === c && !sent.length && !logs.length, r); }
  r = await call(mail, 'POST', good({ files: [{ name: '../../etc/pass wd?.pdf', data: PDF }] })); ok('a file name is cleaned of path and odd characters', r.code === 200 && sent[sent.length - 1].b.attachments[0].filename === 'pass wd.pdf', sent[sent.length - 1].b.attachments);
  logs.length = 0; mailOk = false; r = await call(mail, 'POST', good()); ok('a provider failure is reported and nothing is logged as sent', r.code === 502 && r.out.code === 'SEND_FAILED' && !logs.length, r); mailOk = true;
  delete process.env.RESEND_API_KEY; r = await call(mail, 'POST', good()); ok('with no mail key the admin is told, not silently ignored', r.code === 503 && r.out.code === 'MAIL_OFF', r); process.env.RESEND_API_KEY = 're_test';

  /* ---- Not applied yet ---- */
  const na = await INTENT();
  ok('Not applied yet = intent, minus those with an application, minus those who bought', na.length === 1 && na[0].id === N1 && na[0].sid === 20011, na);
  dbDown = true; ok('a database problem is null, not an empty list', (await INTENT()) === null); dbDown = false;
  r = await call(teachers, 'GET', null, { view: 'notapplied' }); ok('the Mentors CRM gets the list', r.code === 200 && r.out.notApplied.total === 1 && r.out.notApplied.rows[0].email === 'nila@example.com', r);
  r = await call(teachers, 'GET', null, { view: 'notapplied', q: 'zzz' }); ok('and can search it', r.out.notApplied.total === 0);
  r = await call(teachers, 'GET', null, { view: 'notapplied', from: '2026-12-11' }); ok('and filter by the day they joined', r.out.notApplied.total === 0);
  dbDown = true; r = await call(teachers, 'GET', null, { view: 'notapplied' }); ok('a database problem is a 503', r.code === 503); dbDown = false;
  urls.length = 0; await call(students, 'GET', null, {});
  ok('the Students CRM leaves those accounts out', urls.some(u => u.startsWith('profiles?role=eq.student') && u.includes('&id=not.in.(' + N1 + ')')), urls.filter(u => /profiles\?role/.test(u)));
  urls.length = 0; dbDown = true; await call(students, 'GET', null, {}).catch(() => {}); dbDown = false;
  console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
