/* The teacher's earnings page: the rate that applies to them, who paid what on which basis,
   course-by-course income, the whole split, and who must pay to keep their classes. */
const path = require('path'), ROOT = path.join(__dirname, '..');
process.chdir(ROOT);
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };

const TID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const S1 = 'bbbb0001-0000-4000-8000-000000000001';
const S2 = 'bbbb0002-0000-4000-8000-000000000002';
const NAMES = { [S1]: 'Arif Hossain', [S2]: 'Mitu Akter' };

/* one course paid in full, one paid monthly over 6 months at 500 an instalment */
const C_FULL = { id: 'cf', teacher: TID, state: 'live', title: { bn: 'গণিত', en: 'Math' }, months: 3, formats: ['group','one'],
  plans: { group: [{ key: 'full', m: 0, actual: 3000, disc: 3000 }], one: [{ key: 'full', m: 0, actual: 5000, disc: 5000 }] } };
const C_SUB = { id: 'cs', teacher: TID, state: 'live', title: { bn: 'পদার্থ', en: 'Physics' }, months: 6, formats: ['group'],
  plans: { group: [{ key: 'full', m: 0, actual: 3000, disc: 3000 }, { key: 'month', m: 1, actual: 500, disc: 500 }] } };

let ORDERS = [], SETTINGS = 35, FLAGS = null, GRANTS = [];
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => true,
  rest: async p => {
    if (p.indexOf('collection=eq.settings') >= 0) return SETTINGS == null ? [] : [{ data: { id: 'general', share: SETTINGS } }];
    if (p.indexOf('collection=eq.teacher_flags') >= 0) return FLAGS == null ? [] : [{ data: { id: TID, share: FLAGS } }];
    if (p.indexOf('collection=eq.sub_flags') >= 0) return GRANTS;
    if (p.indexOf('collection=eq.payouts') >= 0 || p.indexOf('collection=eq.payout_requests') >= 0) return [];
    if (p.indexOf('collection=eq.courses') >= 0) return [{ id: 'cf', data: C_FULL }, { id: 'cs', data: C_SUB }];
    if (p.startsWith('profiles?')) {
      const ids = (p.match(/in\.\(([^)]*)\)/) || [, ''])[1].split(',').map(x => decodeURIComponent(x.trim()));
      return ids.filter(x => NAMES[x]).map(x => ({ id: x, full_name: NAMES[x] }));
    }
    if (p.startsWith('orders?')) return ORDERS;
    return [];
  },
  restPage: async p => ({ rows: p.indexOf('collection=eq.courses') >= 0 ? [{ id: 'cf', data: C_FULL }, { id: 'cs', data: C_SUB }] : [], total: 0 }),
  write: async () => ({ ok: true }), patchRows: async () => ({ ok: true }), insertRow: async () => ({ ok: true, rows: [] }), verifyUser: async () => null } };
const catPath = require.resolve(path.join(ROOT, 'server/catalog.js'));
const realCat = require(catPath);
require.cache[catPath] = { id: catPath, filename: catPath, loaded: true, exports: Object.assign({}, realCat, {
  load: async () => ({ B: {}, courses: [C_FULL, C_SUB], bundles: [], ctypes: [], coupons: {}, programs: [], subjects: [] }),
  todayDhaka: () => '2027-06-15' }) };

const TCH = require(path.join(ROOT, 'server/teacher.js'));
const ord = (o) => Object.assign({ cid: 'cf', user_id: S1, kind: 'course', plan: 'full', fmt: 'group',
  amount: 3000, created_at: '2027-01-10T10:00:00Z', order_id: 'O1' }, o);

(async () => {
  /* one full payment: the split uses the standard rate */
  ORDERS = [ord({})]; SETTINGS = 35; FLAGS = null; GRANTS = [];
  let st = await TCH.myStats(TID);
  ok('the rate that applies is reported, and where it came from', st.sharePct === 35 && st.shareFrom === 'settings', { p: st.sharePct, f: st.shareFrom });
  ok('the split adds up to the sale exactly', st.earned + st.company === st.sales && st.sales === 3000, { e: st.earned, c: st.company, s: st.sales });
  ok('the teacher keeps 65%', st.earned === 1950 && st.company === 1050, { e: st.earned, c: st.company });

  /* a rate set for this teacher wins, and reaches the split */
  FLAGS = 50;
  st = await TCH.myStats(TID);
  ok('a rate set for this teacher is used and labelled', st.sharePct === 50 && st.shareFrom === 'teacher', { p: st.sharePct, f: st.shareFrom });
  ok('and the split follows it', st.earned === 1500 && st.company === 1500, { e: st.earned, c: st.company });
  FLAGS = null;

  /* who paid what, on which basis */
  ORDERS = [ord({}), ord({ cid: 'cf', user_id: S2, fmt: 'one', amount: 5000, order_id: 'O2', created_at: '2027-02-10T10:00:00Z' }),
            ord({ cid: 'cs', user_id: S2, kind: 'sub', plan: 'month', amount: 500, order_id: 'O3', created_at: '2027-03-10T10:00:00Z' })];
  st = await TCH.myStats(TID);
  ok('every payment is listed', (st.payments || []).length === 3, (st.payments || []).length);
  ok('the newest payment comes first', st.payments[0].ref === 'O3', st.payments.map(x => x.ref));
  ok('the basis is reported: one-to-one or group, full or instalment',
    st.payments.some(x => x.fmt === 'one' && x.plan === 'full') && st.payments.some(x => x.plan === 'month'), st.payments.map(x => x.fmt + '/' + x.plan));
  ok('only a first name is shown to the teacher', st.payments.every(x => !/\s/.test(x.name)) && st.payments.some(x => x.name === 'Arif'), st.payments.map(x => x.name));
  ok('no e-mail, phone or account id reaches the teacher',
    !/@|01[0-9]{9}|bbbb0001/.test(JSON.stringify(st.payments)), null);

  /* course by course */
  const cf = st.perCourse.find(x => x.cid === 'cf'), cs = st.perCourse.find(x => x.cid === 'cs');
  ok('each course carries its own sales and split', cf.sales === 8000 && cf.earned + cf.company === 8000, cf);
  ok('and a second course is counted separately', cs.sales === 500 && cs.earned === 325, cs);
  ok('the course splits add up to the total', st.perCourse.reduce((a, x) => a + x.earned, 0) === st.earned, { per: st.perCourse.map(x => x.earned), total: st.earned });
  ok('students are counted per course, not double counted', cf.students === 2 && cs.students === 1, { cf: cf.students, cs: cs.students });

  /* who must pay to keep their classes: one instalment paid in March, six due by June */
  ok('a student behind on instalments is named', (st.atRisk || []).some(x => x.name === 'Mitu' && x.cid === 'cs'), st.atRisk);
  const r = (st.atRisk || []).find(x => x.cid === 'cs');
  ok('with how many instalments are in, and what is owed', r && r.paid === 1 && r.total === 6 && r.amount === 500, r);
  ok('and the course is shown as closed', r && r.locked === true, r);
  ok('the student who paid in full is not on that list', !(st.atRisk || []).some(x => x.cid === 'cf'), st.atRisk);

  /* An admin extension shows here too — but only within the 7-day rule. This student's instalment was due
     on 10 April, so an extension can reach 17 April at the latest; a longer one is cut back to that, which
     is in the past, so the course stays closed. That is the rule working, not a gap. */
  GRANTS = [{ id: S2 + '__cs', data: { uid: S2, cid: 'cs', graceTo: '2027-06-20' } }];
  st = await TCH.myStats(TID);
  let r2 = (st.atRisk || []).find(x => x.cid === 'cs');
  ok('an over-long extension is cut to 7 days past the due date', r2 && r2.graceTo === '2027-04-17', r2 && r2.graceTo);
  ok('and a cut-back extension that has passed leaves the course closed', r2 && r2.locked === true, r2 && r2.locked);

  /* a student whose instalment is due now, with an extension inside the 7 days, is open */
  ORDERS = [ord({}), ord({ cid: 'cs', user_id: S2, kind: 'sub', plan: 'month', amount: 500, order_id: 'O3', created_at: '2027-01-15T10:00:00Z' }),
            ord({ cid: 'cs', user_id: S2, kind: 'sub', plan: 'month', amount: 500, order_id: 'O4', created_at: '2027-02-15T10:00:00Z' }),
            ord({ cid: 'cs', user_id: S2, kind: 'sub', plan: 'month', amount: 500, order_id: 'O5', created_at: '2027-03-15T10:00:00Z' }),
            ord({ cid: 'cs', user_id: S2, kind: 'sub', plan: 'month', amount: 500, order_id: 'O6', created_at: '2027-04-15T10:00:00Z' }),
            ord({ cid: 'cs', user_id: S2, kind: 'sub', plan: 'month', amount: 500, order_id: 'O7', created_at: '2027-05-15T10:00:00Z' })];
  GRANTS = [{ id: S2 + '__cs', data: { uid: S2, cid: 'cs', graceTo: '2027-06-20' } }];
  st = await TCH.myStats(TID);
  r2 = (st.atRisk || []).find(x => x.cid === 'cs');
  ok('an extension inside the 7 days keeps the course open, and shows the date', r2 && r2.locked === false && r2.graceTo === '2027-06-20', r2);
  ok('and the instalment count is right', r2 && r2.paid === 5 && r2.total === 6, r2 && { p: r2.paid, t: r2.total });

  /* what the teacher may withdraw never exceeds what they earned */
  GRANTS = [];
  st = await TCH.myStats(TID);
  const can = await TCH.payableNow(TID);
  ok('the withdrawable figure is the earnings less what was paid', can === st.earned, { can, earned: st.earned });
  ok('and it is never more than the earnings', can <= st.earned, { can, earned: st.earned });

  /* ---- and the page itself, drawn in a real DOM ---- */
  const { execFileSync } = require('child_process');
  const page = probe => {
    const out = execFileSync(process.execPath, [path.join(__dirname, 'run.js'), 'teacher', '#t-earnings', '12'],
      { encoding: 'utf8', timeout: 120000, env: Object.assign({}, process.env, { AFTER: probe }) });
    const j = JSON.parse(out);
    if (j.errors && j.errors.length) throw new Error('page errors: ' + JSON.stringify(j.errors));
    if (typeof j.after === 'string') throw new Error(j.after);
    return j.after;
  };
  const P = tab => `PX.S.tab = Object.assign(PX.S.tab || {}, { tearn: '${tab}' }); PX.refresh(); const m = document.querySelector('.pt-main') || document.body;
    const t = (m.textContent || '').replace(/\\s+/g, ' ');
    const mxEl = m.querySelector('[name=amount]');
    return {
      rate: /commission rate|কমিশন হার/.test(t),
      rateForYou: /set for you|আপনার জন্য নির্ধারিত/.test(t),
      split: /platform.s share|প্ল্যাটফর্মের অংশ/i.test(t),
      byCourse: /Earnings by course|কোর্স অনুযায়ী আয়/.test(t),
      payments: /Student payments|স্টুডেন্টদের পেমেন্ট/.test(t),
      names: /Mitu/.test(t) && /Arif/.test(t),
      basis: /1-to-1|১-টু-১/.test(t) && /instalment|কিস্তি/i.test(t),
      closed: /classes are closed|ক্লাস বন্ধ/i.test(t),
      ceiling: (t.match(/(?:withdraw up to|সর্বোচ্চ)\\s*৳\\s?([\\d,]+)/) || [])[1] || null,
      maxAttr: mxEl ? mxEl.getAttribute('max') : null,
      tables: m.querySelectorAll('table').length, text: t };`;
  const pov = page(P('overview')), pco = page(P('courses')), pst = page(P('students')), ppo = page(P('payout')), phi = page(P('history'));
  ok('Overview section: the rate, and that it was set for them', pov.rate && pov.rateForYou, pov);
  ok("Overview section: the platform's share beside theirs", pov.split, pov);
  ok('Earnings-by-course section has its own table', pco.byCourse && pco.tables === 1 && !pco.payments, pco);
  ok('Students section: payments with first names', pst.payments && pst.names, pst);
  ok('and on what basis each was paid', pst.basis, pst);
  ok('a student whose classes are closed is named in that section', pst.closed && pst.tables >= 2, pst);
  ok('Get-paid section states the most they can withdraw', ppo.ceiling === '7050', ppo.ceiling);
  ok('and the amount box will not accept more than that', ppo.maxAttr === '7050', ppo.maxAttr);
  ok('Requests & payouts section has the two history tables', /My payouts|আমার পরিশোধিত/.test(phi.text) && /payout requests|রিকোয়েস্ট/.test(phi.text), phi);
  ok('each section shows only its own content', pov.tables === 0 && !ppo.payments && !phi.payments, { a: pov.tables, b: ppo.payments, c: phi.payments });

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL (threw) ' + (e.stack || e.message).slice(0, 300)); process.exit(1); });
