/* Payment terms (server/terms.js) and the mentor ledger that uses them (server/teacher.js myStats): every kind of term,
   the by-student term, the start date, the order of the rules, and that an unfinished term never changes anything. */
const path = require('path'), ROOT = path.join(__dirname, '..');
let bad = 0; const ok = (n, c, x) => { if (c) console.log('PASS', n); else { bad++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const TERMS = require(path.join(ROOT, 'server/terms.js'));
const C = [{ id: 'c3', data: {} }, { id: 'c2', data: {} }, { id: 'c1s2', data: { parent: 'c1' } }, { id: 'c1', data: {} }];   /* newest first; c1 is the first course, c1s2 its section */
const P = [
  { cid: 'c1', amount: 1000, user: 'A', at: '2026-12-01T05:00:00Z' },    /* A's first course: c1 */
  { cid: 'c1s2', amount: 1000, user: 'A', at: '2026-12-10T05:00:00Z' },  /* same course (its section): still first */
  { cid: 'c2', amount: 2000, user: 'A', at: '2026-12-12T05:00:00Z' },    /* another course: later */
  { cid: 'c2', amount: 2000, user: 'B', at: '2026-12-05T05:00:00Z' },    /* B's first course: c2 */
  { cid: 'c2', amount: 2000, user: 'B', at: '2026-12-20T05:00:00Z' },    /* B's second instalment of the first course: first */
  { cid: 'c1', amount: 1000, user: 'B', at: '2026-12-25T05:00:00Z' } ];  /* B, another course: later */
const fees = (group, own) => TERMS.split({ payments: P, courses: C, group, own: own == null ? null : own, base: 30 }).map(x => Math.round(x.fee));
const sum = a => a.reduce((x, y) => x + y, 0);
ok('no group: the standard rate on every payment', fees(null).join() === '300,300,600,600,600,300');
ok('pct: the same % on every payment', fees({ kind: 'pct', pct: 10, members: [] }).join() === '100,100,200,200,200,100');
ok('tier: the first course (and its section) at one %, later courses at another', fees({ kind: 'tier', first: 40, next: 10 }).join() === '400,400,200,200,200,400');
ok('amt: a fixed platform fee, never more than the payment', fees({ kind: 'amt', amt: 1500 }).join() === '1000,1000,1500,1500,1500,1000');
ok('tfix: a fixed amount to the mentor, the rest to the platform', fees({ kind: 'tfix', tfix: 800 }).join() === '200,200,1200,1200,1200,200');
const stuPct = { kind: 'stu', fMode: 'pct', fVal: 50, nMode: 'pct', nVal: 80 };
ok('by student, %: first course 50% to the mentor (instalments and its section included), other courses 80%', fees(stuPct).join() === '500,500,400,1000,1000,200', fees(stuPct));
const stuAmt = { kind: 'stu', fMode: 'amt', fVal: 600, nMode: 'amt', nVal: 5000 };
ok('by student, fixed: the mentor gets the fixed amount, capped at the payment', fees(stuAmt).join() === '400,400,0,1400,1400,0', fees(stuAmt));
const stuMix = { kind: 'stu', fMode: 'amt', fVal: 600, nMode: 'pct', nVal: 90 };
ok('by student, mixed: fixed on the first course, % on the later ones', fees(stuMix).join() === '400,400,200,1400,1400,100', fees(stuMix));
const dated = Object.assign({ from: '2026-12-11' }, stuPct);
ok('a start date: earlier payments at the standard rate, later ones by the term; "first course" still counts the whole history', fees(dated).join() === '300,300,400,600,1000,200', fees(dated));
ok('the start day is the Dhaka day (a payment at 23:30 Dhaka on the day before is before it)', TERMS.split({ payments: [{ cid: 'c1', amount: 1000, user: 'Z', at: '2026-12-10T17:30:00Z' }, { cid: 'c1', amount: 1000, user: 'Y', at: '2026-12-10T18:30:00Z' }], courses: C, group: { kind: 'pct', pct: 10, from: '2026-12-11' }, own: null, base: 30 }).map(x => x.fee).join() === '300,100');
ok('a rate set for the mentor alone wins over the group', fees(stuPct, 20).join() === '200,200,400,400,400,200');
ok('an unfinished term is ignored (standard rate), never a zero', fees({ kind: 'stu', fMode: 'pct' }).join() === '300,300,600,600,600,300' && fees({ kind: 'tier', first: 10 }).join() === '300,300,600,600,600,300' && !TERMS.usable({ kind: 'stu', fMode: 'pct', fVal: 150, nMode: 'pct', nVal: 10 }));
ok('a fee is never negative and never more than the payment', TERMS.split({ payments: P, courses: C, group: { kind: 'amt', amt: 1e9 }, own: null, base: 30 }).every(x => x.fee === x.amount) && fees({ kind: 'tfix', tfix: 1e9 }).every(x => x === 0));
ok('the mentor is found in their group only', TERMS.groupOf([{ data: { id: 'g1', kind: 'pct', pct: 5, members: ['t9'] } }, { data: { id: 'g2', kind: 'pct', pct: 7, members: ['t1'] } }], 't1').id === 'g2' && TERMS.groupOf([{ data: { members: ['x'] } }], 't1') === null);
ok('the term is described in words for the mentor', /first course a student buys from you, you get 50%/.test(TERMS.describe(stuPct)) && /a fixed BDT 600/.test(TERMS.describe(stuAmt)) && TERMS.describe({ kind: 'stu' }) === '');

/* ---- the ledger: the same numbers reach the mentor's page and the payout lock ---- */
const TID = '00000000-0000-4000-8000-0000000000aa';
let GROUPS = [], FLAGS = [];
const sp = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sp] = { id: sp, filename: sp, loaded: true, exports: { on: () => true, ev: () => '', insertRow: async () => true, patchRows: async () => true, signDownload: async () => '', write: async () => true,
  rest: async p => { if (/collection=eq\.courses/.test(p)) return C; if (/collection=eq\.settings/.test(p)) return [{ data: { share: 30 } }]; if (/collection=eq\.teacher_flags/.test(p)) return FLAGS; if (/collection=eq\.teacher_groups/.test(p)) return GROUPS; if (/^profiles/.test(p)) return []; return []; } } };
const np = require.resolve(path.join(ROOT, 'server/_net.js'));
require.cache[np] = { id: np, filename: np, loaded: true, exports: { rest: async p => /^orders/.test(p) ? P.map((x, i) => ({ cid: x.cid, amount: x.amount, user_id: x.user, created_at: x.at, kind: 'course', plan: 'full', fmt: 'group', order_id: 'o' + i })) : [] } };
const subsP = require.resolve(path.join(ROOT, 'server/subs.js'));
require.cache[subsP] = { id: subsP, filename: subsP, loaded: true, exports: { stateForCourses: async () => [], lockedSet: async () => new Set() } };
(async () => {
  let T; try { T = require(path.join(ROOT, 'server/teacher.js')); } catch (e) { ok('server/teacher.js loads', false, String(e.message)); process.exit(1); }
  const stats = T.myStats || (T._test && T._test.myStats);
  if (typeof stats !== 'function') { ok('myStats is reachable for the test', false, Object.keys(T)); process.exit(1); }
  let s = await stats(TID, C);
  ok('ledger, no group: 30% of 9,000 to the platform, as before', s.sales === 9000 && s.company === 2700 && s.earned === 6300 && s.shareFrom === 'settings', [s.sales, s.company, s.earned, s.shareFrom]);
  GROUPS = [{ data: Object.assign({ id: 'g1', name: 'G', members: [TID] }, stuPct) }];
  s = await stats(TID, C);
  ok('ledger, by-student term: platform 3,600, mentor 5,400, and the two always add up to the sales', s.company === 3600 && s.earned === 5400 && s.company + s.earned === s.sales && s.shareFrom === 'group' && s.term && s.term.kind === 'stu' && s.sharePct === 40, [s.company, s.earned, s.shareFrom, s.sharePct]);
  ok('ledger: each course carries its own split', s.perCourse.every(x => x.company + x.earned === x.sales) && sum(s.perCourse.map(x => x.company)) === 3600, s.perCourse);
  FLAGS = [{ data: { share: 20 } }];
  s = await stats(TID, C);
  ok('ledger: a rate set for the mentor alone still wins over the group', s.company === 1800 && s.earned === 7200 && s.shareFrom === 'teacher' && !s.term, [s.company, s.shareFrom]);
  FLAGS = []; GROUPS = [{ data: { id: 'g1', name: 'G', kind: 'stu', members: [TID] } }];
  s = await stats(TID, C);
  ok('ledger: an unfinished term changes nothing', s.company === 2700 && s.shareFrom === 'settings', [s.company, s.shareFrom]);
  console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
