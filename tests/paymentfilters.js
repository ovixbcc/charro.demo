/* Subscriptions & payments: the one orders table can be filtered by status (paid, pending, failed, cancelled, refunded),
   course, teacher and payment type, together with the search. The ids are checked, never trusted. */
const path = require('path'), ROOT = path.join(__dirname, '..');
process.chdir(ROOT);
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const TID = '44444444-4444-4444-8444-444444444444';
let lastOrdersPath = '';
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => true,
  rest: async p => {
    if (p.startsWith('admin_records?collection=eq.courses') && p.includes('data->>teacher=eq.' + TID)) return [{ id: 'c1' }, { id: 'c2' }];
    if (p.startsWith('admin_records?collection=eq.courses') && p.includes('data->>teacher=eq.')) return [];
    if (p.startsWith('profiles?role=eq.teacher')) return [{ id: TID, full_name: 'Karim', short_id: 20001 }];
    return [];
  },
  restPage: async p => {
    if (p.startsWith('orders')) { lastOrdersPath = p; return { rows: [], total: 0 }; }
    if (p.startsWith('admin_records?collection=eq.courses')) return { rows: [
      { id: 'c1', data: { title: { bn: 'গণিত', en: 'Maths' }, teacher: TID, plans: { one: [{ key: 'month', m: 1 }, { key: 'q3', m: 3 }], group: [{ key: 'h6', m: 6 }] } } },
      { id: 'c2', data: { title: 'Physics', teacher: TID, plans: {} } }], total: 2 };
    return { rows: [], total: 0 };
  }, write: async () => ({ ok: true, rows: [] }), patchRows: async () => true, insertRow: async () => ({ ok: true, rows: [] }), verifyUser: async () => null } };
const authPath = require.resolve(path.join(ROOT, 'api/_auth.js'));
require.cache[authPath] = { id: authPath, filename: authPath, loaded: true, exports: { requireRole: async () => ({ level: 'super', user: { id: 'a' } }), identify: async () => null, ROLES: [], LEVELS: [] } };
const H = require(path.join(ROOT, 'server/admin/orders.js'));
const call = async query => { const out = { code: 0, body: null }; const res = { setHeader() {}, status(c) { out.code = c; return this; }, json(b) { out.body = b; return this; } };
  await H({ method: 'GET', query, headers: {} }, res); return out; };
const dec = s => decodeURIComponent(s);

(async () => {
  let r;
  for (const [k, want] of [['paid', 'status=eq.SUCCESS'], ['pending', 'status=eq.PENDING'], ['refunded', 'status=eq.REFUNDED'], ['cancel', 'status=eq.CANCEL'], ['failed', 'status=in.(FAILED,UNKNOWN)']]) {
    await call({ status: k }); ok('status "' + k + '" filters on ' + want, dec(lastOrdersPath).includes(want), lastOrdersPath);
  }
  await call({ status: 'cancel' }); ok('"failed" no longer swallows cancelled payments', !dec(lastOrdersPath).includes('CANCEL') || dec(lastOrdersPath).includes('status=eq.CANCEL'), lastOrdersPath);
  await call({ status: 'failed' }); ok('failed does not include cancelled', !dec(lastOrdersPath).includes('CANCEL'), lastOrdersPath);
  await call({ cid: 'c1' }); ok('a course filter narrows to that course', dec(lastOrdersPath).includes('cid=eq.c1'), lastOrdersPath);
  await call({ tid: TID }); ok('a teacher filter narrows to all of that teacher’s courses', dec(lastOrdersPath).includes('cid=in.(c1,c2)'), lastOrdersPath);
  await call({ tid: '55555555-5555-4555-8555-555555555555' }); ok('a teacher with no courses matches nothing', dec(lastOrdersPath).includes('__no_such_order__'), lastOrdersPath);
  await call({ tid: 'not-a-uuid' }); ok('a bad teacher id matches nothing', dec(lastOrdersPath).includes('__no_such_order__'), lastOrdersPath);
  await call({ plan: 'q3' }); ok('a payment type filters on the plan', dec(lastOrdersPath).includes('plan=eq.q3'), lastOrdersPath);
  await call({ plan: "x'),or=(id.eq.1" }); ok('a hostile plan value cannot add its own filter', dec(lastOrdersPath).includes('__no_such_order__') && !dec(lastOrdersPath).includes('or=(id.eq.1'), lastOrdersPath);
  await call({ cid: 'c1,or=(a.eq.1)' }); ok('a hostile course value cannot add its own filter', dec(lastOrdersPath).includes('__no_such_order__'), lastOrdersPath);
  await call({ status: 'paid', cid: 'c1', plan: 'month', q: 'TXN9' }); const p = dec(lastOrdersPath);
  ok('filters and search work together', p.includes('status=eq.SUCCESS') && p.includes('cid=eq.c1') && p.includes('plan=eq.month') && p.includes('TXN9'), p);

  r = await call({ view: 'facets' });
  ok('the filter choices list the courses with their names', r.code === 200 && r.body.courses.length === 2 && r.body.courses[0].title === 'Maths' && r.body.courses[1].title === 'Physics', r.body);
  ok('the teachers with their ids', r.body.teachers.length === 1 && r.body.teachers[0].name === 'Karim' && r.body.teachers[0].pid === 20001, r.body.teachers);
  const keys = r.body.plans.map(x => x.key + ':' + x.m).sort().join(',');
  ok('and every payment type that exists (one-time, monthly, 3 and 6 months)', keys === 'full:0,h6:6,month:1,q3:3', keys);

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL (threw) ' + e.stack); process.exit(1); });
