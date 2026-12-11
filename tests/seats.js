/* Seats: a class never has more students than its size (group = the class type's size, 1-to-1 = 1), a student who is paying holds a seat,
   two students racing for the last seat cannot both get it, a bundle needs a seat in every course, and the size comes from one place. */
const path = require('path'), ROOT = path.join(__dirname, '..');
process.chdir(ROOT);
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const T1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const NOW = Date.now(), ago = m => new Date(NOW - m * 60000).toISOString();
let ORDERS = [], REC = {};
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  restPage: async (q) => { const m = /collection=eq\.([a-z_]+)/.exec(q); return { rows: (REC[m && m[1]] || []).map(d => ({ id: d.id, data: d })) }; },
  rest: async (q) => {
    if (/^profiles\?/.test(q)) return [{ id: T1 }];
    if (!/^orders\?/.test(q)) return [];
    const st = /status=eq\.([A-Z]+)/.exec(q)[1], since = /created_at=gte\.([^&]+)/.exec(q);
    return ORDERS.filter(o => o.status === st && (!since || o.created_at >= decodeURIComponent(since[1])));
  } } };
const K = require(path.join(ROOT, 'server/catalog.js'));
const order = (u, cid, status, min, kind) => ({ txn: 'T' + Math.random(), user_id: u, cid, kind: kind || 'course', status, created_at: ago(min == null ? 60 : min) });
const stu = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const C = id => ({ id, formats: ['group'], seats: 7 });
(async () => {
  const K0 = { bundles: [{ id: 'b1', courses: ['g1', 'g2'] }], courses: [C('g1'), C('g2'), { id: 'o1', formats: ['one'], seats: 7 }] };
  const pr = id => ({ course: K0.courses.find(c => c.id === id) });

  ORDERS = []; for (let i = 1; i <= 4; i++) ORDERS.push(order(stu(i), 'g1', 'SUCCESS'));
  ok('4 of 7 paid: the next student may enroll', (await K.seatCheck(K0, pr('g1'), stu(50))) === null);
  for (let i = 5; i <= 7; i++) ORDERS.push(order(stu(i), 'g1', 'SUCCESS'));
  let r = await K.seatCheck(K0, pr('g1'), stu(50));
  ok('7 of 7 paid: the 8th student is refused (SEATS_FULL)', r && r.code === 'SEATS_FULL', r);
  ok('a student who already holds a seat is not blocked', (await K.seatCheck(K0, pr('g1'), stu(3))) === null);

  ORDERS = []; for (let i = 1; i <= 6; i++) ORDERS.push(order(stu(i), 'g1', 'SUCCESS'));
  ORDERS.push(order(stu(7), 'g1', 'PENDING', 5));
  r = await K.seatCheck(K0, pr('g1'), stu(50));
  ok('6 paid + 1 paying right now: the last seat is held (SEATS_HELD)', r && r.code === 'SEATS_HELD', r);
  ok('the student who is paying keeps their own seat', (await K.seatCheck(K0, pr('g1'), stu(7))) === null);
  ORDERS[6].created_at = ago(45);
  ok('a payment abandoned for 45 minutes frees the seat', (await K.seatCheck(K0, pr('g1'), stu(50))) === null);
  ORDERS[6] = order(stu(7), 'g1', 'FAILED', 2);
  ok('a failed or cancelled payment holds nothing', (await K.seatCheck(K0, pr('g1'), stu(50))) === null);

  /* the race: both students saved their order before looking again; the one who came first keeps the seat */
  ORDERS = []; for (let i = 1; i <= 6; i++) ORDERS.push(order(stu(i), 'g1', 'SUCCESS'));
  ORDERS.push(order(stu(60), 'g1', 'PENDING', 2)); ORDERS.push(order(stu(61), 'g1', 'PENDING', 1));
  ok('last seat race: the first student keeps it', (await K.seatCheck(K0, pr('g1'), stu(60))) === null);
  r = await K.seatCheck(K0, pr('g1'), stu(61));
  ok('last seat race: the second student is turned away', r && r.code === 'SEATS_HELD', r);

  ORDERS = [order(stu(1), 'o1', 'SUCCESS')];
  r = await K.seatCheck(K0, pr('o1'), stu(2));
  ok('a 1-to-1 class takes one student only', r && r.code === 'SEATS_FULL', r);

  /* a bundle holds a seat in each of its courses */
  ORDERS = []; for (let i = 1; i <= 7; i++) ORDERS.push(order(stu(i), 'g2', 'SUCCESS'));
  r = await K.seatCheck(K0, { bundle: K0.bundles[0] }, stu(50));
  ok('a bundle is refused when one of its courses is full', r && r.code === 'SEATS_FULL' && r.cid === 'g2', r);
  ORDERS = [order(stu(1), 'b1', 'SUCCESS', 60, 'bundle')];
  ok('a bundle order takes a seat in each course', (await K.seatQueue(K0.bundles)).get('g2').length === 1 && (await K.seatQueue(K0.bundles)).get('g1').length === 1);
  ORDERS = []; ok('an empty class lets anyone in', (await K.seatCheck(K0, { bundle: K0.bundles[0] }, stu(50))) === null);
  ORDERS = [order(stu(1), 'g1', 'SUCCESS', 60, 'sub')];
  ok('an instalment payment is not a second seat', ((await K.seatQueue([])).get('g1') || []).length === 0);

  /* one place for the class size: the class type's size, whatever number the old course carries */
  REC = { course_types: [{ id: 'group', seats: 7, on: true }, { id: 'ct1', seats: 10, on: true }, { id: 'one', seats: 1, on: true }],
    courses: [{ id: 'a', state: 'live', teacher: T1, program: 'ssc', subject: 'math', formats: ['group'], seats: 3 },
              { id: 'b', state: 'live', teacher: T1, program: 'ssc', subject: 'math', formats: ['ct1'], seats: 7 },
              { id: 'c', state: 'live', teacher: T1, program: 'ssc', subject: 'math', formats: ['one'], seats: 7 }] };
  const L = await K.load(), seat = id => (L.saved.find(c => c.id === id) || {}).seats;
  ok('a group course shows the class type size (7), not an old saved number', seat('a') === 7, seat('a'));
  ok('a bigger class type (10) gives 10 seats', seat('b') === 10, seat('b'));
  ok('a 1-to-1 course always has 1 seat', seat('c') === 1, seat('c'));

  /* the handler uses it in the right places */
  const src = require('fs').readFileSync(path.join(ROOT, 'api/eps/init.js'), 'utf8');
  ok('payment start checks seats before AND after saving the order, for courses and bundles', (src.match(/K\.seatCheck/g) || []).length === 3 && /\['course', 'bundle'\]/.test(src));
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(1); });
