/* A mentor gives one file to every section of a course in one go; a student of any such section can open it, nobody else can. */
const path = require('path'), ROOT = path.join(__dirname, '..');
let bad = 0; const ok = (n, c, x) => { if (c) console.log('PASS', n); else { bad++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } };
const TCH = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', STU = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const courses = { c1: { teacher: TCH }, c1_s2: { teacher: TCH, parent: 'c1' }, c1_s3: { teacher: 'someone-else', parent: 'c1' }, c9: { teacher: TCH } };
let files = [];
const SB = {
  rest: async p => {
    let m;
    if ((m = /^admin_records\?collection=eq\.courses&id=eq\.([^&]+)&/.exec(p))) return courses[m[1]] ? [{ data: courses[m[1]] }] : [];
    if ((m = /^admin_records\?collection=eq\.courses&deleted_at=is\.null&or=\(id\.eq\.([^,]+),data->>parent\.eq\.([^)]+)\)/.exec(p))) return Object.keys(courses).filter(k => k === m[1] || courses[k].parent === m[2]).map(k => ({ id: k, data: courses[k] }));
    if (p.startsWith('orders?')) return p.includes(STU) ? [{ cid: 'c1_s2', kind: 'course' }] : [];   /* the student paid for section 2 only */
    if ((m = /^course_files\?course_id=eq\.([^&]+)&path=eq\.([^&]+)&/.exec(p))) return files.filter(f => f.course_id === m[1] && f.path === decodeURIComponent(m[2])).map(f => ({ id: 'x' }));
    if (p.startsWith('course_files?')) return files.slice();
    return null; },
  write: async (m, p, b) => { if (p === 'course_files') { files.push(b); return { ok: true, status: 201, rows: [{ id: '99999999-9999-4999-8999-999999999999' }] }; } return { ok: false, status: 500, rows: [] }; },
  signUpload: async (b, p) => 'https://up/' + p, signDownload: async (b, p) => 'https://dl/' + p,
};
require.cache[path.join(ROOT, 'api/_sb.js')] = { id: 'x', filename: 'x', loaded: true, exports: SB };
const subsPath = require.resolve(path.join(ROOT, 'server/subs.js'));
require.cache[subsPath] = { id: subsPath, filename: subsPath, loaded: true, exports: { lockedSet: async () => new Set(), stateOf: async () => [], dueFor: async () => null, grantKey: () => '', addMonths: () => '', addDays: () => '', GRACE_MAX_DAYS: 7 } };
const C = require(path.join(ROOT, 'server/course.js'));
const T = { user: { id: TCH, email: 't@x.com' }, name: 'Mentor' }, S = { user: { id: STU, email: 's@x.com' }, name: 'Rahim' };
const P = 'course/c1/abcdefgh12.pdf', F = { name: 'a.pdf', size: 100, path: P };
const cids = () => files.map(f => f.course_id).sort().join();
(async () => {
  let r = await C.handle(T, { act: 'addfile', cid: 'c1', file: F, title: 'Notes', all: true }, 't', ['c1']);
  ok('with all, the file is listed in this section and in my other sections only', cids() === 'c1,c1_s2' && r.shared === 1, [cids(), r]);
  ok('every row points at the same stored file, with the same heading', files.every(f => f.path === P && f.name === 'Notes'));
  files = []; r = await C.handle(T, { act: 'addfile', cid: 'c1', file: F, all: false }, 't', ['c1']);
  ok('without all it stays in this section', cids() === 'c1' && r.shared === 0, cids());
  files = []; await C.handle(T, { act: 'addfile', cid: 'c1', file: F, all: 'yes' }, 't', ['c1']);
  ok('anything but true is not "all"', cids() === 'c1', cids());
  files = []; await C.handle(T, { act: 'addfile', cid: 'c1_s2', file: { name: 'a.pdf', size: 1, path: 'course/c1_s2/abcdefgh12.pdf' }, all: true }, 't', ['c1_s2']);
  ok('from a later section it reaches the first section too, never another mentor\'s section or another course', cids() === 'c1,c1_s2', cids());
  files = []; await C.handle(T, { act: 'addfile', cid: 'c1', file: F, all: true }, 't', ['c1']);
  r = await C.handle(S, { act: 'download', cid: 'c1_s2', path: P }, 's', ['c1_s2']);
  ok('a student of section 2 can open a file that was uploaded for section 1', /^https:\/\/dl\/course\/c1\/abcdefgh12\.pdf$/.test(r.url), r);
  let err = ''; try { await C.handle(S, { act: 'download', cid: 'c1_s2', path: 'course/c9/zzzzzzzz99.pdf' }, 's', ['c1_s2']); } catch (e) { err = e.code; }
  ok('a path in another course that is not listed for this section is refused', err === 'BAD_PATH', err);
  err = ''; try { await C.handle(S, { act: 'download', cid: 'c1', path: P }, 's', ['c1']); } catch (e) { err = e.code; }
  ok('a student who did not pay for section 1 still cannot open its files', err === 'FORBIDDEN', err);
  err = ''; files = []; try { await C.handle(S, { act: 'download', cid: 'c1_s2', path: P }, 's', ['c1_s2']); } catch (e) { err = e.code; }
  ok('without a listing for their section the path is refused', err === 'BAD_PATH', err);
  err = ''; try { await C.handle(S, { act: 'download', cid: 'c1_s2', path: '../../etc/passwd' }, 's', ['c1_s2']); } catch (e) { err = e.code; }
  ok('a path that is not a course file path is refused', err === 'BAD_PATH', err);
  console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
