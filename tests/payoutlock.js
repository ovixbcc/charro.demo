/* Payouts: the server never lets a teacher be paid more than they earned (create, approve a request, edit the amount),
   earned is one ledger (gateway sales + confirmed manual payments, minus the company share), referral cash-outs are separate. */
const path = require('path'), ROOT = path.join(__dirname, '..');
process.chdir(ROOT);
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const TID = '22222222-2222-4222-8222-222222222222';
const DB = [], ORDERS = [];
const parse = p => { const o = {}; (p.split('?')[1] || '').split('&').forEach(x => { const i = x.indexOf('='); if (i > 0) o[decodeURIComponent(x.slice(0, i))] = decodeURIComponent(x.slice(i + 1)); }); return o; };
const ev = v => (v || '').replace(/^eq\./, '');
const rowsFor = p => { const o = parse(p);
  return DB.filter(r => (!o.collection || r.collection === ev(o.collection)) && (!o.id || r.id === ev(o.id))
    && !(o.deleted_at === 'is.null' && r.deleted_at) && !(o.deleted_at === 'not.is.null' && !r.deleted_at)
    && !(o['data->>tid'] && r.data.tid !== ev(o['data->>tid'])) && !(o['data->>teacher'] && r.data.teacher !== ev(o['data->>teacher']))); };
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => true,
  rest: async p => {
    if (p.startsWith('orders')) return ORDERS.map(o => Object.assign({}, o));
    if (p.startsWith('profiles')) return [{ id: TID }];
    if (p.startsWith('admin_records')) return rowsFor(p).map(r => ({ id: r.id, data: r.data, version: r.version }));
    return [];
  },
  restPage: async p => ({ rows: rowsFor(p).map(r => ({ id: r.id, data: r.data, version: r.version })), total: 0 }),
  write: async (m, p, body) => {
    if (m === 'POST') { DB.push({ collection: body.collection, id: body.id, data: body.data, version: 1 }); return { ok: true, rows: [{ version: 1 }] }; }
    const r = rowsFor(p.replace('&deleted_at=is.null', ''))[0]; if (!r) return { ok: true, rows: [] };
    if (body.data) r.data = body.data; if (body.deleted_at) r.deleted_at = body.deleted_at; r.version = body.version; return { ok: true, rows: [{ version: r.version }] };
  }, patchRows: async () => true, insertRow: async () => ({ ok: true, rows: [] }), verifyUser: async () => null } };
const authPath = require.resolve(path.join(ROOT, 'api/_auth.js'));
require.cache[authPath] = { id: authPath, filename: authPath, loaded: true, exports: { requireRole: async () => ({ level: 'super', user: { id: 'admin-1' } }), identify: async () => null, ROLES: [], LEVELS: [] } };
const H = require(path.join(ROOT, 'server/admin/data.js'));
const TCH = require(path.join(ROOT, 'server/teacher.js'));

const call = async ops => { let out = { code: 0, body: null }; const res = { setHeader() {}, status(c) { out.code = c; return this; }, json(b) { out.body = b; return this; } };
  await H({ method: 'POST', query: {}, body: { ops } }, res); return out; };
let n = 0;
const pay = (amount, extra) => { const id = 'po' + (++n); return { op: 'create', c: 'payouts', id, data: Object.assign({ id, tid: TID, name: 'T', amount, method: 'bKash', ref: 'REF' + n + 'XX', date: '2026-12-01', note: 'x', voided: false, voidReason: '' }, extra || {}), id_: id }; };
const net = () => DB.filter(r => r.collection === 'payouts' && !r.deleted_at && !r.data.voided).reduce((a, r) => a + r.data.amount, 0);

(async () => {
  DB.push({ collection: 'courses', id: 'c1', data: { id: 'c1', teacher: TID, state: 'live' }, version: 1 });
  DB.push({ collection: 'settings', id: 'general', data: { share: 40 }, version: 1 });
  ORDERS.push({ cid: 'c1', amount: 10000, user_id: 'u1', created_at: '2026-12-01T05:00:00Z', kind: 'course', plan: 'full', fmt: 'one', order_id: 'o1' });
  let L = await TCH.ledger(TID);
  ok('earned = sales minus the company share (10,000 at 40% = 6,000)', L.earned === 6000 && L.paid === 0 && L.due === 6000, L);

  let r = await call([pay(7000)]);
  ok('a payout above what is due is refused and says how much is due', r.code === 409 && r.body.code === 'OVER_PAYOUT' && r.body.available === 6000, r);
  ok('and nothing was saved', net() === 0, net());
  r = await call([pay(4000)]);
  ok('a payout within what is due is saved', r.code === 200 && net() === 4000, r);
  r = await call([pay(2001)]);
  ok('the next one is checked against what is left (2,000)', r.code === 409 && r.body.available === 2000, r);
  r = await call([pay(2000)]);
  ok('paying exactly what is left works', r.code === 200 && net() === 6000, r);
  r = await call([pay(1)]);
  ok('nothing more can be paid once it is all paid', r.code === 409 && r.body.available === 0, r);

  /* editing the amount */
  const row = DB.find(x => x.collection === 'payouts' && x.data.amount === 2000);
  const edit = amount => ({ op: 'update', c: 'payouts', id: row.id, version: row.version, data: Object.assign({}, row.data, { amount }) });
  r = await call([edit(2500)]);
  ok('raising an amount above what is due is refused', r.code === 409 && r.body.code === 'OVER_PAYOUT', r);
  r = await call([edit(1500)]);
  ok('lowering an amount is allowed', r.code === 200 && net() === 5500, r);

  /* cancelling gives the money back to "due" */
  const row2 = DB.find(x => x.collection === 'payouts' && x.data.amount === 4000);
  r = await call([{ op: 'update', c: 'payouts', id: row2.id, version: row2.version, data: Object.assign({}, row2.data, { voided: true, voidReason: 'wrong entry' }) }]);
  ok('a cancelled payout is accepted and frees its amount', r.code === 200 && (await TCH.ledger(TID)).due === 4500, r);
  r = await call([pay(4500)]);
  ok('and that freed amount can be paid again', r.code === 200 && (await TCH.ledger(TID)).due === 0, r);

  /* manual payments count as sales once confirmed; cancelled ones do not */
  DB.push({ collection: 'manual_payments', id: 'm1', data: { id: 'm1', cid: 'c1', amount: 1000, status: 'confirmed', date: '2026-12-02' }, version: 1 });
  DB.push({ collection: 'manual_payments', id: 'm2', data: { id: 'm2', cid: 'c1', amount: 5000, status: 'voided', date: '2026-12-02' }, version: 1 });
  DB.push({ collection: 'manual_payments', id: 'm3', data: { id: 'm3', cid: 'other', amount: 5000, status: 'confirmed', date: '2026-12-02' }, version: 1 });
  L = await TCH.ledger(TID);
  ok('a confirmed manual payment for the teacher’s course adds to what they earned (+600)', L.earned === 6600 && L.due === 600, L);

  /* referral cash-outs are a separate balance */
  DB.push({ collection: 'payout_requests', id: 'pr1', data: { id: 'pr1', tid: TID, name: 'T', amount: 800, note: '[REF] referral cash-out', status: 'pending', ref: '', date: '2026-12-02', decidedAt: '' }, version: 1 });
  r = await call([pay(800, { source: 'request', reqId: 'pr1' })]);
  ok('a referral cash-out is not stopped by the course balance', r.code === 200, r);
  L = await TCH.ledger(TID);
  ok('and it does not reduce what is due on course earnings', L.paid === 6000 && L.due === 600, L);
  r = await call([pay(900, { source: 'request', reqId: 'pr1' })]);
  ok('but it cannot be more than the cash-out that was requested', r.code === 409 && r.body.code === 'OVER_PAYOUT', r);

  /* a teacher with no sales has nothing to be paid */
  const other = '33333333-3333-4333-8333-333333333333';
  r = await call([pay(100, { tid: other })]);
  ok('a teacher who earned nothing cannot be paid', r.code === 409 && r.body.available === 0, r);

  /* a request that belongs to somebody else cannot be used */
  DB.push({ collection: 'payout_requests', id: 'pr2', data: { id: 'pr2', tid: other, name: 'O', amount: 100, note: '', status: 'pending', ref: '', date: '2026-12-02', decidedAt: '' }, version: 1 });
  r = await call([pay(100, { source: 'request', reqId: 'pr2' })]);
  ok('a payout cannot be tied to another teacher’s request', r.code === 409, r);

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL (threw) ' + e.stack); process.exit(1); });
