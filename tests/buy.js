/* Server-side gate: who may start a purchase, and nobody buys their own course. */
const path = require('path'), ROOT = path.join(__dirname, '..');
const TCH = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', STU = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ADM = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };

/* ---- 1. api/_price.js : OWN_COURSE ---- */
const catPath = require.resolve(path.join(ROOT, 'server/catalog.js'));
const COURSE = { id: 'zz1', teacher: TCH, title: { en: 'Math' }, program: 'ssc', subject: 'math', formats: ['group', 'one'],
  state: 'live', days: ['sat'], time: { en: '7:00 PM' }, weeks: 12, cpw: 2, months: 6, start: '2027-01-10', price: 5000, medium: 'em', kind: 'regular' };
const BUNDLE = { id: 'bz1', active: true, title: { en: 'Pack' }, courses: ['zz1'], disc: 10 };
COURSE.months = 12;
COURSE.plans = { group: [{ key: 'full', m: 0, actual: 6000, disc: 5500 }, { key: 'month', m: 1, actual: 550, disc: 500 }], one: [{ key: 'full', m: 0, actual: 9000, disc: 8500 }, { key: 'month', m: 1, actual: 800, disc: 750 }] };
require.cache[catPath] = { id: catPath, filename: catPath, loaded: true, exports: {
  load: async () => { const B = require(path.join(ROOT, 'js/data.js')) || {}; return null; },
  todayDhaka: () => '2026-12-01' } };
/* js/data.js is a browser file, so build the catalog the way api/_price.js expects it instead */
const B = {};
(function () {
  const vm = require('vm'), fs = require('fs');
  const src = fs.readFileSync(path.join(ROOT, 'js/data.js'), 'utf8');
  const ctx = { window: {}, document: { documentElement: {} }, console };
  vm.createContext(ctx); vm.runInContext(src + '\n;this.__x={COURSES,BUNDLES,CTYPES,COUPONS,pricingFor,planTotal,bundleCalc,bundleCourses};', ctx);
  Object.assign(B, ctx.__x);
})();
require.cache[catPath].exports.load = async () => ({ B, courses: [COURSE], bundles: [BUNDLE], ctypes: [{ id: 'one', seats: 1, on: true, base: true }, { id: 'group', seats: 7, on: true, base: true }], coupons: { SAVE100: { code: 'SAVE100', type: 'flat', v: 100, active: true, status: 'approved' }, OTHERC: { code: 'OTHERC', type: 'pct', v: 50, active: true, status: 'approved', scope: 'some-other-course' } }, programs: [], subjects: [] });

const P = require(path.join(ROOT, 'api/_price.js'));
(async () => {
  let r = null, e = null;
  try { r = await P.price({ kind: 'course', cid: 'zz1', fmt: 'group', plan: 'full' }, STU); } catch (x) { e = x; }
  /* the fixture's price formula is not the point here; what matters is that the new gate does not refuse a real buyer */
  ok('a student is not refused a course by another mentor', !e && r && r.course, e ? (e.code||e.message) : r);

  e = null; try { await P.price({ kind: 'course', cid: 'zz1', fmt: 'group', plan: 'full' }, TCH); } catch (x) { e = x; }
  ok('the course owner is refused (course)', e && e.code === 'OWN_COURSE' && e.status === 403, e && { c: e.code, s: e.status });

  e = null; try { await P.price({ kind: 'sub', cid: 'zz1', fmt: 'group', plan: 'month' }, TCH); } catch (x) { e = x; }
  ok('the course owner is refused (monthly instalment)', e && e.code === 'OWN_COURSE', e && e.code);

  /* one instalment: the price is the plan's own figure, and a coupon may reduce it */
  e = null; r = null; try { r = await P.price({ kind: 'sub', cid: 'zz1', fmt: 'group', plan: 'month' }, STU); } catch (x) { e = x; }
  ok('an instalment costs the plan price, not the full course', !e && r && r.amount === 500, e ? e.code : r);
  e = null; r = null; try { r = await P.price({ kind: 'sub', cid: 'zz1', fmt: 'one', plan: 'month' }, STU); } catch (x) { e = x; }
  ok('the 1-to-1 instalment has its own price', !e && r && r.amount === 750, e ? e.code : r);
  e = null; r = null; try { r = await P.price({ kind: 'sub', cid: 'zz1', fmt: 'group', plan: 'full' }, STU); } catch (x) { e = x; }
  ok('a pay-once plan cannot be paid as an instalment', e && e.code === 'NOT_INSTALMENT', e ? e.code : r);
  e = null; r = null; try { r = await P.price({ kind: 'sub', cid: 'zz1', fmt: 'group', plan: 'month', code: 'SAVE100' }, STU); } catch (x) { e = x; }
  ok('a coupon reduces an instalment', !e && r && r.amount === 400 && r.coupon === 'SAVE100', e ? e.code : r);
  e = null; r = null; try { r = await P.price({ kind: 'sub', cid: 'zz1', fmt: 'group', plan: 'month', code: 'OTHERC' }, STU); } catch (x) { e = x; }
  ok('a coupon for another course is ignored', !e && r && r.amount === 500 && !r.coupon, e ? e.code : r);
  e = null; r = null; try { r = await P.price({ kind: 'sub', cid: 'zz1', fmt: 'group', plan: 'month', code: 'NOPE' }, STU); } catch (x) { e = x; }
  ok('a made-up coupon changes nothing', !e && r && r.amount === 500, e ? e.code : r);

  e = null; try { await P.price({ kind: 'bundle', bid: 'bz1' }, TCH); } catch (x) { e = x; }
  ok('a bundle holding their own course is refused', e && e.code === 'OWN_COURSE', e && (e.code||e.message));

  e = null; r = null; try { r = await P.price({ kind: 'bundle', bid: 'bz1' }, STU); } catch (x) { e = x; }
  ok('a student is not refused that bundle', !e && r && r.bundle, e ? (e.code||e.message) : r);

  e = null; r = null; try { r = await P.price({ kind: 'course', cid: 'zz1', fmt: 'group', plan: 'full' }); } catch (x) { e = x; }
  ok('no uid (a guest price check) still works', !e && r, e && (e.code||e.message));

  /* ---- 2. api/eps/init.js : the role gate ---- */
  const authPath = require.resolve(path.join(ROOT, 'api/_auth.js'));
  let WHO = { ok: true, user: { id: STU, email: 's@x.com' }, role: 'student' };
  require.cache[authPath] = { id: authPath, filename: authPath, loaded: true, exports: { identify: async () => WHO, requireRole: async () => null, ROLES: [], LEVELS: [] } };
  const epsPath = require.resolve(path.join(ROOT, 'api/_eps.js'));
  require.cache[epsPath] = { id: epsPath, filename: epsPath, loaded: true, exports: { cfg: () => ({ sandbox: true }), missing: () => [], init: async () => ({ ok: false, error: 'stub' }) } };
  const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
  require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
    on: () => true, rest: async () => [], patchRows: async () => ({ ok: true }), insertOrder: async () => ({ ok: true }),
    updateOrder: async () => ({ ok: true }), verifyUser: async () => null, write: async () => ({ ok: true }) } };
  const init = require(path.join(ROOT, 'api/eps/init.js'));
  const call = async () => { let code = 0, body = null;
    const res = { setHeader() {}, status(c) { code = c; return this; }, json(b) { body = b; return this; } };
    await init({ method: 'POST', headers: { authorization: 'Bearer x' }, query: {},
      body: { phone: '01711111111', kind: 'course', cid: 'zz1', fmt: 'group', plan: 'full' } }, res);
    return { code, body }; };

  WHO = { ok: true, user: { id: ADM, email: 'a@x.com' }, role: 'admin' };
  let g = await call(); ok('an admin cannot start a purchase', g.code === 403 && g.body.code === 'ROLE_CANNOT_BUY', g);

  WHO = { ok: true, user: { id: TCH, email: 't@x.com' }, role: 'teacher' };
  g = await call(); ok('a mentor is refused on their own course (OWN_COURSE)', g.code === 403 && g.body.code === 'OWN_COURSE', g);

  WHO = { ok: true, user: { id: STU, email: 'm2@x.com' }, role: 'teacher' };
  g = await call(); ok('a verified mentor may buy another mentor\'s course', g.code !== 403 && (!g.body.code || !['ROLE_CANNOT_BUY', 'OWN_COURSE'].includes(g.body.code)), g);

  WHO = { ok: false, status: 503, code: 'ROLE_LOOKUP_FAILED' };
  g = await call(); ok('an unreadable role sells nothing (fails closed)', g.code === 503 && g.body.code === 'ROLE_LOOKUP_FAILED', g);

  WHO = { ok: false, status: 401, code: 'AUTH_INVALID' };
  g = await call(); ok('a signed-out visitor is asked to log in', g.code === 401 && g.body.code === 'LOGIN_REQUIRED', g);

  WHO = { ok: true, user: { id: TCH, email: 't@x.com' }, role: 'student' };
  g = await call(); ok('a student who owns the course is refused (OWN_COURSE)', g.code === 403 && g.body.code === 'OWN_COURSE', g);

  WHO = { ok: true, user: { id: STU, email: 's@x.com' }, role: 'student' };
  g = await call(); ok('a real student gets past the gate', g.code !== 403 && (!g.body.code || !['ROLE_CANNOT_BUY', 'OWN_COURSE'].includes(g.body.code)), g);

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
