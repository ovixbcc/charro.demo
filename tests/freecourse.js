/* A course marked free: nothing is charged whatever prices are typed, no instalments, no referral bonus, and the student is enrolled at once. */
const path = require('path'), fs = require('fs'), vm = require('vm'), ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const TCH = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', STU = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ctx = { window: {}, document: { documentElement: {} }, console };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/data.js'), 'utf8') + '\n;this.B={COURSES,BUNDLES,CTYPES,COUPONS,pricingFor,planTotal,bundleCalc};', ctx);
const PLANS = { group: [{ key: 'full', m: 0, actual: 6000, disc: 5500 }, { key: 'month', m: 1, actual: 550, disc: 500 }] };
const COURSE = { id: 'fr1', free: true, teacher: TCH, title: { en: 'Math' }, program: 'ssc', subject: 'math', formats: ['group'], state: 'live', days: ['sat'], time: { en: '7 PM' }, weeks: 12, cpw: 2, months: 6, start: '2027-01-10', base: 5000, plans: PLANS };
const mock = (f, exports) => { const p = require.resolve(path.join(ROOT, f)); require.cache[p] = { id: p, filename: p, loaded: true, exports }; };
mock('server/catalog.js', { load: async () => ({ B: ctx.B, courses: [COURSE], bundles: [], ctypes: [{ id: 'group', seats: 7, on: true, base: true }], coupons: {} }), todayDhaka: () => '2026-12-29', seatCheck: async () => null });
const saved = [], refs = [];
mock('api/_auth.js', { identify: async () => ({ ok: true, user: { id: STU, email: 's@x.com' }, role: 'student' }), requireRole: async () => null, ROLES: [], LEVELS: [] });
mock('api/_eps.js', { cfg: () => ({ sandbox: true }), missing: () => [], origin: () => 'http://x', init: async () => { throw new Error('the gateway must not be called for a free course'); } });
mock('api/_sb.js', { on: () => true, rest: async () => [], patchRows: async () => true, insertOrder: async o => { saved.push(o); return true; }, updateOrder: async () => true, verifyUser: async () => null, write: async () => ({ ok: true }) });
const REF = require(path.join(ROOT, 'server/referral.js'));
REF.validateRef = async () => ({ ok: true, owner: { uid: TCH, role: 't' }, disc: { type: 'pct', v: 10 } });
REF.recordPending = async (t, x) => { refs.push(x); }; REF.settle = async () => {}; REF.bonusConfig = async () => ({ type: 'fixed', v: 100 }); REF.calcBonus = () => 100;
(async () => {
  const d = ctx.B.pricingFor(COURSE).group;
  ok('the price list of a free course is all zero, whatever is typed below', d.fullA === 0 && d.fullD === 0 && d.perD === 0, d);
  ok('the same course without the tick keeps its prices', ctx.B.pricingFor(Object.assign({}, COURSE, { free: false })).group.fullD === 5500, 1);
  const P = require(path.join(ROOT, 'api/_price.js'));
  for (const plan of ['full', 'month']) { const r = await P.price({ kind: 'course', cid: 'fr1', fmt: 'group', plan }, STU); ok('asking for the "' + plan + '" plan still costs nothing', r.amount === 0 && r.free === true, r.amount); }
  let e = null; try { await P.price({ kind: 'sub', cid: 'fr1', fmt: 'group', plan: 'month' }, STU); } catch (x) { e = x; }
  ok('there is no instalment to pay', e && e.code === 'NOT_INSTALMENT', e && e.code);
  const init = require(path.join(ROOT, 'api/eps/init.js'));
  let code = 0, body = null; const res = { setHeader() {}, status(c) { code = c; return this; }, json(b) { body = b; return this; } };
  await init({ method: 'POST', headers: { authorization: 'Bearer x' }, query: {}, body: { name: 'Karim', phone: '01711111111', kind: 'course', cid: 'fr1', fmt: 'group', plan: 'full', ref: 'CHT-AAAAA' } }, res);
  ok('the student is enrolled at once, without the payment gateway', code === 200 && body.free === true && saved.length === 1 && saved[0].amount === 0 && saved[0].status === 'SUCCESS' && saved[0].gateway === 'free', [code, body, saved[0]]);
  ok('nobody earns a referral bonus from a free course', !refs.some(x => x.bonus > 0), refs);
  const C = require(path.join(ROOT, 'api/admin/_collections.js'));
  const src = fs.readFileSync(path.join(ROOT, 'api/admin/_collections.js'), 'utf8');
  ok('the tick is kept when a course or a course request is saved', (src.match(/free: opt\(bool\)/g) || []).length === 2 && !!C.check, 1);
  console.log(fail ? fail + ' failed' : 'all ' + pass + ' passed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL crash', e.stack); process.exit(1); });
