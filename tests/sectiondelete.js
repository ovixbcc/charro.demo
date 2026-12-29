/* An admin deletes a course's section (server/sections.js remove, /api/admin/sections op 'delete'):
   never the first section (the course itself), never a section with students or one that sits in a bundle,
   who may do it, what goes away (the section and its classes from today on) and what stays (past classes, the other sections). */
const path = require('path'), ROOT = path.join(__dirname, '..');
process.chdir(ROOT);
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const T1 = '11111111-1111-4111-8111-111111111111', ADM = '99999999-9999-4999-8999-999999999999';
const bd = n => new Date(Date.now() + 6 * 3600000 + n * 86400000).toISOString().slice(0, 10);
const base = { teacher: T1, state: 'live', formats: ['group'], seats: 7, title: { bn: 'গ্রুপ', en: 'Group course' }, days: ['sat'], time: { bn: '7:00 PM', en: '7:00 PM' }, start: '2027-01-10' };
const mk = (id, more) => ({ id, version: 3, deleted_at: null, data: Object.assign({}, base, { id }, more || {}) });
let REC, ORDERS, BUNDLES, CLASSES, LOGS, WRITES, DOWN;
const reset = () => { REC = [mk('cg'), mk('cg_s2', { parent: 'cg', secNo: 2 }), mk('cg_s3', { parent: 'cg', secNo: 3 }), mk('cg_s4', { parent: 'cg', secNo: 4 })]; ORDERS = []; BUNDLES = []; LOGS = []; WRITES = []; DOWN = ''; FORGOT.length = 0;
  CLASSES = [{ id: 1, course_id: 'cg_s2', date: bd(-3), status: 'scheduled' }, { id: 2, course_id: 'cg_s2', date: bd(0), status: 'scheduled' }, { id: 3, course_id: 'cg_s2', date: bd(4), status: 'scheduled' }, { id: 4, course_id: 'cg_s2', date: bd(6), status: 'cancelled' }, { id: 5, course_id: 'cg_s3', date: bd(4), status: 'scheduled' }, { id: 6, course_id: 'cg', date: bd(4), status: 'scheduled' }]; };
const val = (p, k) => { const m = new RegExp('[?&]' + k + '=([a-z]+)\\.([^&]+)').exec(p); return m ? [m[1], decodeURIComponent(m[2])] : null; };
const clsMatch = (c, p) => { const cid = val(p, 'course_id'), dt = val(p, 'date'), st = val(p, 'status'); return (!cid || c.course_id === cid[1]) && (!dt || (dt[0] === 'gte' ? c.date >= dt[1] : c.date > dt[1])) && (!st || c.status === st[1]); };
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => true,
  rest: async p => {
    if (DOWN && p.startsWith(DOWN)) return null;
    if (p.startsWith('orders?')) { const cid = val(p, 'cid'); return ORDERS.filter(o => (!cid || o.cid === cid[1]) && o.status === 'SUCCESS'); }
    if (p.indexOf('collection=eq.bundles') >= 0) return BUNDLES;
    if (p.indexOf('collection=eq.courses') >= 0) { const id = val(p, 'id'); return REC.filter(r => !r.deleted_at && (!id || r.id === id[1])).map(r => ({ id: r.id, data: r.data, version: r.version })); }
    if (p.startsWith('class_sessions?')) return CLASSES.filter(c => clsMatch(c, p)).map(c => ({ id: c.id }));
    return [];
  },
  write: async (m, p, body) => { WRITES.push([m, p]);
    if (m === 'PATCH' && p.indexOf('collection=eq.courses') >= 0) { const id = val(p, 'id'), v = val(p, 'version'), r = REC.find(x => x.id === id[1] && !x.deleted_at && String(x.version) === v[1]); if (!r) return { ok: true, rows: [] }; Object.assign(r, body); return { ok: true, rows: [{ version: r.version }] }; }
    if (m === 'DELETE' && p.startsWith('class_sessions?')) { CLASSES = CLASSES.filter(c => !clsMatch(c, p)); return { ok: true, rows: [] }; }
    return { ok: true, rows: [] }; },
  patchRows: async () => true, insertRow: async (t, row) => { LOGS.push([t, row]); return true; }, verifyUser: async () => null } };
let WHO = { ok: true, user: { id: ADM }, role: 'admin', level: 'super' };
const ap = require.resolve(path.join(ROOT, 'api/_auth.js'));
require.cache[ap] = { id: ap, filename: ap, loaded: true, exports: { identify: async () => WHO, ROLES: [], LEVELS: [],
  requireRole: async (req, res, roles, levels) => { if (!roles.includes(WHO.role) || (levels && !levels.includes(WHO.level))) { res.status(403).json({ ok: false, code: 'FORBIDDEN' }); return null; } return WHO; } } };
const FORGOT = [];
const cm = require.resolve(path.join(ROOT, 'server/classmail.js'));
require.cache[cm] = { id: cm, filename: cm, loaded: true, exports: { forget: async id => { FORGOT.push(id); return 0; }, tick: async () => ({}) } };
const SEC = require(path.join(ROOT, 'server/sections.js'));
const H = require(path.join(ROOT, 'api/admin/[op].js'));
const call = async body => { let code = 200, out; const res = { setHeader() {}, status(c) { code = c; return this; }, json(b) { out = b; } }; await H({ method: 'POST', query: { op: 'sections' }, body, headers: {} }, res); return { code, j: out }; };
const ex = async f => { try { await f(); return null; } catch (e) { return e; } };
const here = id => REC.some(r => r.id === id && !r.deleted_at);

(async () => {
  reset();
  let e = await ex(() => SEC.remove('cg', ADM));
  ok('the first (default) section is the course itself: it is never deleted', e && e.code === 'DEFAULT_SECTION' && e.status === 400 && here('cg') && !WRITES.length, e && e.code);
  ok('an unknown section, or a strange id, is refused', (await ex(() => SEC.remove('nope_s9', ADM))).code === 'NOT_FOUND' && (await ex(() => SEC.remove('../x', ADM))).code === 'BAD_BODY' && (await ex(() => SEC.remove('', ADM))).code === 'BAD_BODY');

  ORDERS = [{ cid: 'cg_s2', status: 'SUCCESS', user_id: 'u1' }, { cid: 'cg_s2', status: 'SUCCESS', user_id: 'u1' }, { cid: 'cg_s2', status: 'SUCCESS', user_id: 'u2' }, { cid: 'cg_s3', status: 'FAILED', user_id: 'u3' }];
  e = await ex(() => SEC.remove('cg_s2', ADM));
  ok('a section with students is refused, with how many', e && e.code === 'HAS_STUDENTS' && e.status === 409 && e.extra.students === 2 && here('cg_s2') && !WRITES.length && CLASSES.length === 6, e && e.extra);
  ok('a payment that failed does not count as a student', (await ex(() => SEC.remove('cg_s3', ADM))) === null && !here('cg_s3'));

  reset(); BUNDLES = [{ id: 'b1', data: { courses: ['cg_s2', 'other'] } }];
  e = await ex(() => SEC.remove('cg_s2', ADM));
  ok('a section that sits in a bundle is refused', e && e.code === 'IN_BUNDLE' && e.status === 409 && here('cg_s2') && !WRITES.length);

  reset(); DOWN = 'orders?';
  ok('if the payments cannot be read, nothing is deleted', (await ex(() => SEC.remove('cg_s2', ADM))).code === 'DB_ERROR' && here('cg_s2') && !WRITES.length);

  reset();
  const r = await SEC.remove('cg_s2', ADM);
  ok('an empty section is deleted', r.id === 'cg_s2' && r.parent === 'cg' && r.secNo === 2 && !here('cg_s2') && REC.find(x => x.id === 'cg_s2').version === 4 && REC.find(x => x.id === 'cg_s2').updated_by === ADM, r);
  ok('…the course and its other sections stay', here('cg') && here('cg_s3') && here('cg_s4'));
  ok('…its classes from today on go away; past ones, cancelled ones and other sections\' classes stay', r.classes === 2 && CLASSES.map(c => c.id).join() === '1,4,5,6', CLASSES.map(c => c.id));
  ok('…a reminder already handed over is called back', FORGOT.join() === '2,3');
  ok('…and it is written to the decision log', LOGS.length === 1 && LOGS[0][0] === 'admin_history' && LOGS[0][1].action === 'delete' && LOGS[0][1].record_id === 'cg_s2' && LOGS[0][1].by_user === ADM && LOGS[0][1].data.parent === 'cg');
  ok('deleting it a second time finds nothing', (await ex(() => SEC.remove('cg_s2', ADM))).code === 'NOT_FOUND');

  /* ---- the request ---- */
  reset();
  let a = await call({ op: 'delete', id: 'cg' });
  ok('request: the default section answers DEFAULT_SECTION', a.code === 400 && a.j.code === 'DEFAULT_SECTION');
  ORDERS = [{ cid: 'cg_s4', status: 'SUCCESS', user_id: 'u1' }];
  a = await call({ op: 'delete', id: 'cg_s4' });
  ok('request: a section with students answers HAS_STUDENTS with the number', a.code === 409 && a.j.code === 'HAS_STUDENTS' && a.j.students === 1 && here('cg_s4'), a);
  WHO = { ok: true, user: { id: ADM }, role: 'admin', level: 'dev' };
  ok('request: a Developer-level admin cannot delete a section', (await call({ op: 'delete', id: 'cg_s3' })).code === 403 && here('cg_s3'));
  WHO = { ok: true, user: { id: ADM }, role: 'admin', level: 'accounts' };
  ok('request: nor an Accounts-level admin', (await call({ op: 'delete', id: 'cg_s3' })).code === 403 && here('cg_s3'));
  WHO = { ok: true, user: { id: T1 }, role: 'teacher', level: null };
  ok('request: nor a mentor', (await call({ op: 'delete', id: 'cg_s3' })).code === 403 && here('cg_s3'));
  WHO = { ok: true, user: { id: ADM }, role: 'admin', level: 'super', viewAs: { by: 'x' } };
  ok('request: nothing is deleted while "viewing as" someone', (r2 => r2.code === 403 && r2.j.code === 'VIEW_ONLY')(await call({ op: 'delete', id: 'cg_s3' })) && here('cg_s3'));
  WHO = { ok: true, user: { id: ADM }, role: 'admin', level: 'academic' };
  a = await call({ op: 'delete', id: 'cg_s3' });
  ok('request: an Academic admin deletes an empty section', a.code === 200 && a.j.ok && a.j.id === 'cg_s3' && !here('cg_s3') && here('cg'), a);
  ok('request: an unknown op is refused', (await call({ op: 'wipe', id: 'cg_s2' })).code === 400);

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL (threw) ' + e.stack); process.exit(1); });
