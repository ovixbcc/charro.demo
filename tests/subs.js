/* Where a student stands on an instalment course: what is due, when, and who is locked out. */
const path = require('path'), ROOT = path.join(__dirname, '..');
const vm = require('vm'), fs = require('fs');
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };

const STU = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const TODAY = '2027-06-15';

/* the real price formulas, loaded the way api/_price.js loads them */
const B = {};
{ const ctx = { window: {}, document: { documentElement: {} }, console };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/data.js'), 'utf8') + '\n;this.__x={COURSES,BUNDLES,CTYPES,COUPONS,pricingFor,planTotal,bundleCalc};', ctx);
  Object.assign(B, ctx.__x); }

/* a 12-month course billed every month, ৳500 an instalment */
const COURSE = { id: 'zz1', teacher: 'tt', title: { en: 'Math' }, program: 'c9-10', subject: 'math',
  formats: ['group'], state: 'live', days: ['sat'], time: { en: '7:00 PM' }, weeks: 48, cpw: 2, months: 12,
  start: '2027-01-10', price: 6000, medium: 'em', kind: 'regular',
  plans: { group: [{ key: 'full', m: 0, actual: 6000, disc: 5500 }, { key: 'month', m: 1, actual: 550, disc: 500 }] } };

let ORDERS = [], GRANTS = [];
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => true,
  rest: async p => {
    if (p.startsWith('orders?')) return ORDERS;
    if (p.indexOf('collection=eq.sub_flags') >= 0) return GRANTS;
    return [];
  } } };
const catPath = require.resolve(path.join(ROOT, 'server/catalog.js'));
require.cache[catPath] = { id: catPath, filename: catPath, loaded: true, exports: {
  load: async () => ({ B, courses: [COURSE], bundles: [], ctypes: [], coupons: {}, programs: [], subjects: [] }),
  todayDhaka: () => TODAY } };

const S = require(path.join(ROOT, 'server/subs.js'));
const ord = (at, plan) => ({ cid: 'zz1', kind: 'sub', plan: plan || 'month', fmt: 'group', amount: 500, created_at: at + 'T10:00:00Z' });
const grant = d => [{ id: STU + '__zz1', data: Object.assign({ cid: 'zz1' }, d) }];

(async () => {
  /* paid the first instalment in January; by mid-June five more were due */
  ORDERS = [ord('2027-01-10', 'month')]; GRANTS = [];
  let s = (await S.stateOf(STU))[0];
  ok('one instalment covers one month', s && s.paid === 1 && s.m === 1 && s.total === 12, s);
  ok('next due is one month after the first payment', s && s.nextDue === '2027-02-10', s && s.nextDue);
  ok('long past due, so the course is locked', s && s.overdue === true && s.locked === true, s);
  ok('the amount owed is the plan price, from the server', s && s.amount === 500, s && s.amount);
  ok('how late they are is reported', s && s.daysLate === 125, s && s.daysLate);

  /* six instalments paid: covered to 10 July, nothing owed yet */
  ORDERS = ['2027-01-10', '2027-02-10', '2027-03-10', '2027-04-10', '2027-05-10', '2027-06-10'].map(d => ord(d));
  s = (await S.stateOf(STU))[0];
  ok('six instalments cover six months', s && s.paid === 6 && s.coversTo === '2027-07-10', s);
  ok('paid up to date, so not locked', s && s.overdue === false && s.locked === false, s);

  /* due exactly today counts as due */
  ORDERS = [ord('2027-01-15'), ord('2027-02-15'), ord('2027-03-15'), ord('2027-04-15'), ord('2027-05-15')];
  s = (await S.stateOf(STU))[0];
  ok('an instalment due today is due', s && s.nextDue === '2027-06-15' && s.overdue === true, s && { d: s.nextDue, o: s.overdue });

  /* the admin gives seven more days */
  GRANTS = grant({ graceTo: '2027-06-22' });
  s = (await S.stateOf(STU))[0];
  ok('inside the admin extension the course stays open', s && s.overdue === false && s.locked === false && s.graceTo === '2027-06-22', s);
  GRANTS = grant({ graceTo: '2027-06-14' });
  s = (await S.stateOf(STU))[0];
  ok('once the extension has run out it locks again', s && s.overdue === true, s);

  /* an extension longer than 7 days is cut back to 7, wherever the stored value came from */
  ORDERS = [ord('2027-01-15'), ord('2027-02-15'), ord('2027-03-15'), ord('2027-04-15'), ord('2027-05-15')];
  GRANTS = grant({ graceTo: '2099-01-01' });
  s = (await S.stateOf(STU))[0];
  ok('an over-long extension is cut to 7 days', s && s.graceTo === '2027-06-22', s && s.graceTo);
  GRANTS = grant({ graceTo: '2027-06-20' });
  s = (await S.stateOf(STU))[0];
  ok('an extension inside 7 days is kept as given', s && s.graceTo === '2027-06-20', s && s.graceTo);
  ORDERS = Array.from({ length: 12 }, () => ord('2027-01-10')); GRANTS = grant({ graceTo: '2027-12-31' });
  s = (await S.stateOf(STU))[0];
  ok('an extension on a fully paid course is meaningless and dropped', s && s.graceTo === '', s && s.graceTo);

  /* the admin forgives one instalment */
  ORDERS = [ord('2027-01-15'), ord('2027-02-15'), ord('2027-03-15'), ord('2027-04-15'), ord('2027-05-15')];
  GRANTS = grant({ waived: 1 });
  s = (await S.stateOf(STU))[0];
  ok('a forgiven instalment counts as paid', s && s.paid === 6 && s.waived === 1 && s.overdue === false, s);

  /* the admin closes the course by hand */
  GRANTS = grant({ blocked: true });
  ORDERS = ['2027-01-10', '2027-02-10', '2027-03-10', '2027-04-10', '2027-05-10', '2027-06-10'].map(d => ord(d));
  s = (await S.stateOf(STU))[0];
  ok('a course blocked by hand is locked even when paid up', s && s.blocked === true && s.locked === true, s);

  /* every instalment in: never due again */
  GRANTS = [];
  ORDERS = Array.from({ length: 12 }, (_, i) => ord('2027-0' + (i + 1 < 10 ? i + 1 : 1) + '-10'));
  ORDERS = Array.from({ length: 12 }, () => ord('2027-01-10'));
  s = (await S.stateOf(STU))[0];
  ok('a fully paid course is never due again', s && s.done === true && s.nextDue === '' && s.locked === false, s);
  const d = await S.dueFor(STU, 'zz1');
  ok('and it cannot be paid again', d && d.payable === false && d.why === 'PAID_IN_FULL', d);

  /* someone who paid in full, once, is not an instalment student at all */
  GRANTS = [];
  ORDERS = [{ cid: 'zz1', kind: 'course', plan: 'full', fmt: 'group', amount: 5500, created_at: '2027-01-10T10:00:00Z' }];
  ok('a one-off purchase is never treated as an instalment', (await S.stateOf(STU)).length === 0, await S.stateOf(STU));
  ok('and nothing is locked for them', (await S.lockedSet(STU)).size === 0, null);

  /* the locked set names only the overdue course */
  ORDERS = [ord('2027-01-10')]; GRANTS = [];
  const set = await S.lockedSet(STU);
  ok('the locked set holds just that course', set.size === 1 && set.has('zz1'), [...set]);

  /* nothing locks anyone out when the catalogue cannot be read */
  const realLoad = require.cache[catPath].exports.load;
  require.cache[catPath].exports.load = async () => { throw new Error('down'); };
  ok('a catalogue failure locks nobody out', (await S.lockedSet(STU)).size === 0, null);
  require.cache[catPath].exports.load = realLoad;

  /* 31 January + 1 month must not become 3 March */
  ok('a short month is handled', S.addMonths('2027-01-31', 1) === '2027-02-28', S.addMonths('2027-01-31', 1));

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
