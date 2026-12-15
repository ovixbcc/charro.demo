const path = require('path'), ROOT = path.join(__dirname, '..');
const td = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
const now = new Date(Date.now() + 6 * 3600000), hm = d => String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0');
/* a class 3 hours from now (the clock wraps past midnight) is never open now: its link opens 15 minutes before it, and a wrapped time is already over today */
const S1 = '22222222-2222-4222-8222-222222222222', S2 = '33333333-3333-4333-8333-333333333333', LATER = '44444444-4444-4444-8444-444444444444';
const TCH = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', STU = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', OUT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const db = { files: [], msgs: [], att: [] }; const log = [];
const SB = {
  rest: async p => { log.push(p);
    if (p.startsWith('admin_records?collection=eq.courses')) return /id=eq\.c1/.test(p) ? [{ data: { teacher: TCH } }] : /id=eq\.c2/.test(p) ? [{ data: { teacher: 'someone-else' } }] : [];
    if (p.startsWith('orders?')) return p.includes(STU) ? [{ cid: 'c1', kind: 'course' }] : [];   /* the student paid for c1 only */
    if (p.startsWith('course_files?')) return db.files.slice();
    if (p.startsWith('course_messages?course_id=eq.')) return db.msgs.slice().reverse();
    if (p.startsWith('course_messages?course_id=in.')) return db.msgs.map(m => ({ course_id: m.course_id, user_id: m.user_id, created_at: m.created_at })).reverse();
    if (p.startsWith('class_sessions?')) return p.includes(S1) ? [{ course_id: 'c1', date: td, status: 'scheduled', start_time: hm(now), duration_min: 60 }] : p.includes(LATER) ? [{ course_id: 'c1', date: td, status: 'scheduled', start_time: hm(new Date(now.getTime() + 3 * 3600000)), duration_min: 60 }] : p.includes(S2) ? [{ course_id: 'c1', date: '2026-01-01', status: 'scheduled', start_time: '10:00' }] : [];
    if (p.startsWith('class_attendance?student_id')) return db.att.filter(a => p.includes(a.student_id));
    if (p.startsWith('class_attendance?course_id')) return db.att;
    if (p.startsWith('profiles?')) return [{ id: STU, full_name: 'Rahim' }];
    return null; },
  write: async (m, p, b) => { log.push(m + ' ' + p);
    if (p === 'course_files') { db.files.push(Object.assign({ id: '99999999-9999-4999-8999-999999999999', created_at: 'x' }, b)); return { ok: true, status: 201, rows: [{ id: '99999999-9999-4999-8999-999999999999' }] }; }
    if (p.startsWith('course_files?id=')) { db.files = []; return { ok: true, status: 200, rows: [] }; }
    if (p === 'course_messages') { db.msgs.push(Object.assign({ id: 'm' + db.msgs.length, created_at: new Date().toISOString() }, b)); return { ok: true, status: 201, rows: [{ id: 'm' }] }; }
    if (p === 'class_attendance') { if (db.att.some(a => a.session_id === b.session_id && a.student_id === b.student_id)) return { ok: false, status: 409, rows: [] }; db.att.push(b); return { ok: true, status: 201, rows: [b] }; }
    return { ok: false, status: 500, rows: [] }; },
  signUpload: async (b, p) => 'https://up/' + p, signDownload: async (b, p) => 'https://dl/' + p,
};
require.cache[path.join(ROOT, 'api/_sb.js')] = { id: 'x', filename: 'x', loaded: true, exports: SB };
/* server/subs.js decides whether a student's instalment is overdue; the room only asks it. */
let LOCKED = new Set();
const subsPath = require.resolve(path.join(ROOT, 'server/subs.js'));
require.cache[subsPath] = { id: subsPath, filename: subsPath, loaded: true, exports: {
  lockedSet: async () => LOCKED, stateOf: async () => [], dueFor: async () => null,
  grantKey: (u, c) => u + '__' + c, addMonths: () => '', addDays: () => '', GRACE_MAX_DAYS: 7 } };
const C = require(path.join(ROOT, 'server/course.js'));
const who = (id, name) => ({ user: { id, email: name + '@x.com' }, name });
const T = who(TCH, 'Mentor'), S = who(STU, 'Rahim'), O = who(OUT, 'Outsider');
let pass = 0, failN = 0;
const t = async (name, fn, want) => { let got; try { const r = await fn(); got = typeof want === 'function' ? (want(r) ? 'OK' : 'BAD ' + JSON.stringify(r)) : 'OK'; if (typeof want === 'string') got = 'expected ' + want + ' but succeeded'; } catch (e) { got = e.code === want ? 'OK' : 'threw ' + (e.code || e.message); } if (got === 'OK') pass++; else failN++; console.log((got === 'OK' ? 'PASS ' : 'FAIL ') + name + (got === 'OK' ? '' : ' -> ' + got)); };
(async () => {
  await t('outsider cannot list', () => C.handle(O, { act: 'list', cid: 'c1' }, 's', []), 'FORBIDDEN');
  await t('student of c1 cannot list c2', () => C.handle(S, { act: 'list', cid: 'c2' }, 's', ['c1']), 'FORBIDDEN');
  await t('bad course id refused', () => C.handle(S, { act: 'list', cid: 'c1/../x' }, 's', ['c1']), 'BAD_COURSE');
  await t('student lists c1 (empty)', () => C.handle(S, { act: 'list', cid: 'c1' }, 's', ['c1']), r => r.role === 's' && r.files.length === 0 && r.messages.length === 0);
  await t('student cannot upload a course file', () => C.handle(S, { act: 'upload', cid: 'c1', file: { name: 'a.pdf', size: 100 } }, 's', ['c1']), 'FORBIDDEN');
  let up; await t('mentor gets an upload link', async () => (up = await C.handle(T, { act: 'upload', cid: 'c1', file: { name: 'Ch 1.pdf', size: 100 } }, 't', ['c1'])), r => /^https:\/\/up\/course\/c1\/[a-z0-9]+\.pdf$/.test(r.url));
  await t('5 MB + 1 byte refused', () => C.handle(T, { act: 'upload', cid: 'c1', file: { name: 'a.pdf', size: 5 * 1048576 + 1 } }, 't', ['c1']), 'FILE_TOO_BIG');
  await t('exactly 5 MB allowed', () => C.handle(T, { act: 'upload', cid: 'c1', file: { name: 'a.pdf', size: 5 * 1048576 } }, 't', ['c1']), r => !!r.url);
  await t('.exe refused', () => C.handle(T, { act: 'upload', cid: 'c1', file: { name: 'a.exe', size: 10 } }, 't', ['c1']), 'BAD_FILE_TYPE');
  await t('mentor saves the file with their own heading', () => C.handle(T, { act: 'addfile', cid: 'c1', file: up.file, title: '  Chapter 3 worksheet  ' }, 't', ['c1']), r => !!r.id && db.files[0].name === 'Chapter 3 worksheet');
  await t('no heading falls back to the real file name', async () => { db.files = []; await C.handle(T, { act: 'addfile', cid: 'c1', file: up.file, title: '   ' }, 't', ['c1']); return db.files[0].name; }, r => r === 'Ch 1.pdf');
  await t('a very long heading is cut, not refused', async () => { db.files = []; await C.handle(T, { act: 'addfile', cid: 'c1', file: up.file, title: 'x'.repeat(400) }, 't', ['c1']); return db.files[0].name.length; }, r => r === 120);
  await t('the stored path still carries the real type', () => Promise.resolve(db.files[0].path), r => /\.pdf$/.test(r));
  await t('file with a path of another course refused', () => C.handle(T, { act: 'addfile', cid: 'c1', file: { name: 'x.pdf', size: 1, path: 'course/c2/abcdefgh12.pdf' } }, 't', ['c1']), 'BAD_FILE');
  await t('file path outside course folder refused', () => C.handle(T, { act: 'addfile', cid: 'c1', file: { name: 'x.pdf', size: 1, path: 'teacher/abc/nid.pdf' } }, 't', ['c1']), 'BAD_FILE');
  await t('student sees the file', () => C.handle(S, { act: 'list', cid: 'c1' }, 's', ['c1']), r => r.files.length === 1);
  await t('student downloads it', () => C.handle(S, { act: 'download', cid: 'c1', path: up.file.path }, 's', ['c1']), r => r.url.startsWith('https://dl/course/c1/'));
  await t('student cannot download another folder (mentor NID)', () => C.handle(S, { act: 'download', cid: 'c1', path: 'teacher/abc/nid.pdf' }, 's', ['c1']), 'BAD_PATH');
  await t('path traversal refused', () => C.handle(S, { act: 'download', cid: 'c1', path: 'course/c1/../../teacher/x.pdf' }, 's', ['c1']), 'BAD_PATH');
  await t('outsider cannot download', () => C.handle(O, { act: 'download', cid: 'c1', path: up.file.path }, 's', []), 'FORBIDDEN');
  await t('student cannot delete a file', () => C.handle(S, { act: 'delfile', cid: 'c1', id: '99999999-9999-4999-8999-999999999999' }, 's', ['c1']), 'FORBIDDEN');
  await t('empty message refused', () => C.handle(S, { act: 'send', cid: 'c1', body: '  ' }, 's', ['c1']), 'EMPTY');
  await t('outsider cannot send', () => C.handle(O, { act: 'send', cid: 'c1', body: 'hi' }, 's', []), 'FORBIDDEN');
  await t('student sends text', () => C.handle(S, { act: 'send', cid: 'c1', body: 'hello sir' }, 's', ['c1']), r => !!r.id);
  let cu; await t('student gets a chat upload link', async () => (cu = await C.handle(S, { act: 'upload', cid: 'c1', kind: 'chat', file: { name: 'hw.png', size: 5000 } }, 's', ['c1'])), r => !!r.url);
  await t('student sends a file message', () => C.handle(S, { act: 'send', cid: 'c1', body: '', file: cu.file }, 's', ['c1']), r => !!r.id);
  await t('mentor replies', () => C.handle(T, { act: 'send', cid: 'c1', body: 'ok' }, 't', ['c1']), r => !!r.id);
  await t('mentor reads 3 messages, roles + mine right', () => C.handle(T, { act: 'list', cid: 'c1' }, 't', ['c1']), r => r.messages.length === 3 && r.messages[0].role === 's' && r.messages[0].name === 'Rahim' && r.messages[2].mine === true && r.messages[1].file.name === 'hw.png');
  await t('mentor counts: 3 total, 2 new', () => C.handle(T, { act: 'counts' }, 't', ['c1']), r => r.counts.c1.total === 3 && r.counts.c1.fresh === 2);
  await t('counts after seen: 0 new', () => C.handle(T, { act: 'counts', seen: { c1: '2999-01-01T00:00:00Z' } }, 't', ['c1']), r => r.counts.c1.fresh === 0);
  await t('student joins a class that is open now', () => C.handle(S, { act: 'attend', session_id: S1 }, 's', ['c1']), r => r.ok);
  await t('joining twice is fine (counted once)', async () => { await C.handle(S, { act: 'attend', session_id: S1 }, 's', ['c1']); return db.att.length; }, r => r === 1);
  await t('cannot mark an old class', () => C.handle(S, { act: 'attend', session_id: S2 }, 's', ['c1']), 'NOT_TODAY');
  await t('cannot mark before the link opens', () => C.handle(S, { act: 'attend', session_id: LATER }, 's', ['c1']), 'NOT_OPEN');
  await t('mentor cannot mark attendance', () => C.handle(T, { act: 'attend', session_id: S1 }, 't', ['c1']), 'FORBIDDEN');
  await t('outsider cannot mark attendance', () => C.handle(O, { act: 'attend', session_id: S1 }, 's', []), 'FORBIDDEN');
  await t('student sees own attendance', () => C.handle(S, { act: 'attendance' }, 's', ['c1']), r => r.attended.length === 1);
  await t('mentor sees who joined', () => C.handle(T, { act: 'attendance' }, 't', ['c1']), r => r.joined[S1][0] === 'Rahim');
  await t('mentor deletes the file', () => C.handle(T, { act: 'delfile', cid: 'c1', id: '99999999-9999-4999-8999-999999999999' }, 't', ['c1']), r => !!r.id);
  await t('unknown action refused', () => C.handle(S, { act: 'nuke', cid: 'c1' }, 's', ['c1']), 'BAD_BODY');
  /* before the SQL is run the tables do not exist: reads must come back empty, not break the page */
  const keep = SB.rest; SB.rest = async p => (/^(course_files|course_messages|class_attendance)/.test(p) ? null : keep(p));
  await t('no tables yet: list is empty, not an error', () => C.handle(S, { act: 'list', cid: 'c1' }, 's', ['c1']), r => r.files.length === 0 && r.messages.length === 0);
  await t('no tables yet: counts are zero', () => C.handle(S, { act: 'counts' }, 's', ['c1']), r => r.counts.c1.total === 0);
  await t('no tables yet: attendance empty', () => C.handle(S, { act: 'attendance' }, 's', ['c1']), r => r.attended.length === 0);
  await t('no tables yet: mentor attendance empty', () => C.handle(T, { act: 'attendance' }, 't', ['c1']), r => Object.keys(r.joined).length === 0);
  /* ---- an overdue instalment closes that course for the student, and nobody else ---- */
  LOCKED = new Set(['c1']);
  await t('overdue instalment: the student cannot open the course', () => C.handle(S, { act: 'list', cid: 'c1' }, 's', ['c1']), 'SUB_DUE');
  await t('overdue instalment: no upload either', () => C.handle(S, { act: 'upload', cid: 'c1', kind: 'chat', file: { name: 'a.pdf', size: 10, type: 'application/pdf' } }, 's', ['c1']), 'SUB_DUE');
  await t('overdue instalment: no message either', () => C.handle(S, { act: 'send', cid: 'c1', body: 'hi' }, 's', ['c1']), 'SUB_DUE');
  await t('the mentor of that course is never affected', () => C.handle(T, { act: 'list', cid: 'c1' }, 't', ['c1']), r => r.role === 't');
  LOCKED = new Set();
  await t('once it is paid the course opens again', () => C.handle(S, { act: 'list', cid: 'c1' }, 's', ['c1']), r => r.role === 's');

  /* the portal says WHY the course is closed (not "could not load") and offers the payment screen */
  { const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'portal-room.js'), 'utf8');
    const good = /402 \? 'subdue'/.test(src) && /x\.e === 'subdue'/.test(src) && /#s-paysub-\$\{esc\(cid\)\}/.test(src) && /কিস্তি বাকি/.test(src) && /Instalment due/.test(src) && /complete the payment to continue/.test(src);
    if (good) { pass++; console.log('PASS the room page explains an overdue instalment and links to the payment screen'); } else { failN++; console.log('FAIL the room page does not explain an overdue instalment'); } }

  console.log(pass + ' passed, ' + failN + ' failed');
  process.exit(failN ? 1 : 0);
})();
