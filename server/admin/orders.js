/* GET /api/admin/orders?page=1&size=10&status=all|paid|pending|failed&q=&from=&to=   (admin only; levels super + accounts)
   q matches the order id, the gateway transaction id, the payer's phone, e-mail or name, and a whole account id.
   from / to are Dhaka days, inclusive, on when the payment was made.
   GET /api/admin/orders?view=summary                                     (any admin level; each number only if that level may see it)
   Read only. Money totals count real (non-sandbox) successful payments only. */
const SB = require('../../api/_sb');
const { requireRole } = require('../../api/_auth');
const ORD = require('../_orders');
const FIND = require('./_find');
const num = (v, d, lo, hi) => { const n = parseInt(v, 10); return isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const MONEY = ['super', 'accounts'], PEOPLE = ['super', 'accounts', 'academic'], APPS = ['super', 'academic'];
const FILTER = { all: '', paid: '&status=eq.SUCCESS', pending: '&status=eq.PENDING', failed: '&status=in.(FAILED,CANCEL,UNKNOWN)' };
const row = o => ({ orderId: o.order_id, txn: o.txn, uid: o.user_id || '', name: o.customer_name || '', phone: o.customer_phone || '', email: o.customer_email || '', product: o.product || '', kind: o.kind || '', cid: o.cid || '', fmt: o.fmt || '', plan: o.plan || '', amount: Number(o.amount), status: o.status, sandbox: o.sandbox !== false, at: o.created_at });

const summary = async (level, res) => {
  const out = { ok: true, money: null, students: null, teachers: null, applications: null, courses: null };
  const count = async path => { const r = await SB.restPage(path, 0, 0); if (!r) throw new Error('db'); return r.total; };
  try {
    const jobs = [];   /* run side by side so the dashboard opens quickly */
    if (MONEY.includes(level)) jobs.push(Promise.all([
      SB.restPage('orders?status=eq.SUCCESS&sandbox=eq.false&select=amount', 0, 999),
      SB.restPage('orders?select=*&order=created_at.desc', 0, 4),
      count('orders?status=eq.PENDING&sandbox=eq.false&select=order_id'),
    ]).then(([paid, recent, pending]) => {
      if (!paid || !recent) throw new Error('db');
      out.money = { gross: paid.rows.reduce((a, o) => a + Number(o.amount || 0), 0), paid: paid.total, partial: paid.total > paid.rows.length, pending, recent: recent.rows.map(row) };
    }));
    if (PEOPLE.includes(level)) jobs.push(count('profiles?role=eq.student&select=id').then(n => { out.students = n; }), count('profiles?role=eq.teacher&select=id').then(n => { out.teachers = n; }));
    if (APPS.includes(level)) jobs.push(count('teacher_applications?review_status=eq.pending&select=id').then(n => { out.applications = n; }));
    jobs.push(count('admin_records?collection=eq.courses&deleted_at=is.null&data->>state=eq.live&select=id').then(n => { out.courses = n; }));
    await Promise.all(jobs);
  } catch (e) { return res.status(503).json({ ok: false, code: 'DB_ERROR' }); }
  res.status(200).json(out);
};

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ ok: false, code: 'METHOD' });
  const q = req.query || {}, isSum = req.method === 'GET' && q.view === 'summary';
  const who = await requireRole(req, res, ['admin'], isSum ? ['super', 'accounts', 'academic', 'dev'] : MONEY); if (!who) return;
  if (isSum) return summary(who.level, res);
  /* "Re-check pending payments": ask the gateway about every payment still waiting, and settle the ones that went
     through. This is how a student who paid but never returned to the site gets their enrollment. */
  if (req.method === 'POST') {
    const r = await ORD.reconcilePending(null, 50);
    return res.status(200).json({ ok: true, checked: r.checked, paid: r.paid, failed: r.failed, mismatched: r.mismatched });
  }
  const size = FIND.size(q.size), page = FIND.page(q.page), from = (page - 1) * size;
  const status = Object.prototype.hasOwnProperty.call(FILTER, q.status) ? q.status : 'all';
  const term = FIND.term(q.q);
  /* an account id is a uuid, which cannot be matched by ilike, so a whole one is matched on its own */
  let find = FIND.isUuid(term) ? FIND.idEq('user_id', term) : FIND.ilike(['order_id', 'txn', 'customer_phone', 'customer_email', 'customer_name'], term);
  /* a student id (20007) belongs to the account, not to the payment: find whose it is, then their payments.
     Before that column exists the lookup comes back empty-handed, and the plain text search stands. */
  if (FIND.isShort(term)) {
    const p = await SB.rest('profiles?short_id=eq.' + FIND.shortOf(term) + '&select=id&limit=1');
    if (p !== null) find = p.length ? '&user_id=eq.' + encodeURIComponent(p[0].id) : '&order_id=eq.' + encodeURIComponent('__no_such_order__');
  }
  const span = FIND.range(q, 'created_at');
  const r = await SB.restPage('orders?select=*&order=created_at.desc' + FILTER[status] + find + span, from, from + size - 1);
  if (!r) return res.status(503).json({ ok: false, code: 'DB_ERROR' });
  res.status(200).json({ ok: true, page, size, status, q: term, from: FIND.day(q.from), to: FIND.day(q.to), total: r.total, orders: r.rows.map(row) });
};
