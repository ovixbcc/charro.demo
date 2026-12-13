/* A bundle order covers every course in the bundle: the course room (files, messages) and the paid-course list follow it. */
const path = require('path').join(__dirname, '..') + '/';
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const STU = '11111111-1111-4111-8111-111111111111', TCH = '22222222-2222-4222-8222-222222222222';
let orders = [{ cid: 'b1', kind: 'bundle' }, { cid: 'c9', kind: 'course' }];
const files = [{ id: 'f1', name: 'Notes', size: 1, path: 'course/c1/abcdefgh12.pdf', created_at: 'x' }];
const SB = {
  rest: async p => {
    if (p.startsWith('admin_records?collection=eq.courses')) { const id = /id=eq\.([^&]+)/.exec(p)[1]; return [{ data: { teacher: TCH, id } }]; }
    if (p.startsWith('admin_records?collection=eq.bundles')) return [{ id: 'b1', data: { courses: ['c1', 'c2'] } }];
    if (p.startsWith('orders?')) return orders.slice();
    if (p.startsWith('course_files?')) return files.slice();
    if (p.startsWith('course_messages?')) return [];
    if (p.startsWith('subscriptions') || p.startsWith('subs')) return [];
    return [];
  }, write: async () => ({ ok: true, status: 201, rows: [] }), signDownload: async (b, pth) => 'https://dl/' + pth,
};
require.cache[require.resolve(path + 'api/_sb.js')] = { id: 'x', filename: 'x', loaded: true, exports: SB };
const E = require(path + 'server/enrolled.js'), C = require(path + 'server/course.js');
const S = { user: { id: STU, email: 's@x' }, name: 'Rahim' };
(async () => {
  let r = await E.paidCids(STU);
  ok('a bundle order returns the courses inside it, not the bundle id', r.includes('c1') && r.includes('c2') && !r.includes('b1'), r);
  ok('a normal course order still counts', r.includes('c9'), r);
  ok('a course outside every order is not included', !r.includes('c3'), r);
  const t = async (n, fn, good) => { let out; try { out = await fn(); } catch (e) { out = e.code || e.message; } ok(n, good(out), out); };
  await t('bundle student can open the room of a course in the bundle', () => C.handle(S, { act: 'list', cid: 'c1' }, 's', ['c1']), x => x.role === 's' && x.files.length === 1);
  await t('bundle student can download a file of a course in the bundle', () => C.handle(S, { act: 'download', cid: 'c2', path: 'course/c2/abcdefgh12.pdf' }, 's', ['c2']), x => /^https:\/\/dl\/course\/c2\//.test(x.url));
  await t('bundle student cannot open a course outside the bundle', () => C.handle(S, { act: 'list', cid: 'c3' }, 's', []), x => x === 'FORBIDDEN');
  orders = [];
  await t('no order: no access', () => C.handle(S, { act: 'list', cid: 'c1' }, 's', []), x => x === 'FORBIDDEN');
  orders = [{ cid: 'b1', kind: 'bundle' }]; const keep = SB.rest; SB.rest = async p => (p.startsWith('orders?') ? null : keep(p));
  await t('orders unreadable: an error, never access', () => C.handle(S, { act: 'list', cid: 'c1' }, 's', []), x => x === 'DB_ERROR');
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
