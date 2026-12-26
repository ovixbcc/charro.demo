/* GET /api/admin/orders?page=1&size=10&status=all|paid|pending|failed|refunded&q=&from=&to=&cid=&tid=&plan=
   (cid = one course, tid = one teacher's courses, plan = plan key such as full, month, q3)
   GET /api/admin/orders?view=facets   -> the choices for those filters (courses, teachers, plans)   (admin only; levels super + accounts)
   q matches the order id, the gateway transaction id, the payer's phone, e-mail or name, and a whole account id.
   from / to are Dhaka days, inclusive, on when the payment was made.
   GET /api/admin/orders?view=summary                                     (any admin level; each number only if that level may see it)
   Read only. Money totals count real (non-sandbox) successful payments only. */
const SB = require('../../api/_sb');
const { requireRole } = require('../../api/_auth');
const ORD = require('../_orders');
const NET = require('../_net');
const ATTR = require('../attribution');
const FIND = require('./_find');
const num = (v, d, lo, hi) => { const n = parseInt(v, 10); return isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const MONEY = ['super', 'accounts'], PEOPLE = ['super', 'accounts', 'academic'], APPS = ['super', 'academic'];
const FILTER = { all: '', paid: '&status=eq.SUCCESS', refunded: '&status=eq.REFUNDED', pending: '&status=eq.PENDING', failed: '&status=in.(FAILED,UNKNOWN)', cancel: '&status=eq.CANCEL' };
const row = o => ({ refund: (o.status === 'REFUNDED' || Number(o.refunded_amount) > 0) ? { amount: Number(o.refunded_amount) || Number(o.amount) || 0, full: o.status === 'REFUNDED', at: o.refunded_at || null, reason: o.refund_reason || '', ref: o.refund_ref || '', note: o.refund_note || '' } : null, orderId: o.order_id, txn: o.txn, uid: o.user_id || '', name: o.customer_name || '', phone: o.customer_phone || '', email: o.customer_email || '', product: o.product || '', kind: o.kind || '', cid: o.cid || '', fmt: o.fmt || '', plan: o.plan || '', source: ATTR.sourceOf(o.attribution).label, amount: Number(o.amount), status: o.status, sandbox: o.sandbox !== false, at: o.created_at });

const summary = async (level, res) => {
  const out = { ok: true, money: null, students: null, teachers: null, applications: null, courses: null, todo: {} };
  const count = async path => { const r = await SB.restPage(path, 0, 0); if (!r) throw new Error('db'); return r.total; };
  try {
    const jobs = [];   /* run side by side so the dashboard opens quickly */
    if (MONEY.includes(level)) jobs.push(Promise.all([
      NET.restPage('orders?status=eq.SUCCESS&sandbox=eq.false&select=amount', 0, 999),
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
  /* "To do today" on the dashboard: how many things wait for an admin, each only for a level that may act on it.
     Extra to the numbers above: one that cannot be counted is simply left out, and never stops the dashboard. */
  out.todo = {};
  const rec = (col, st) => 'admin_records?collection=eq.' + col + '&deleted_at=is.null&data->>status=eq.' + st + '&select=id';
  const want = [];
  if (APPS.includes(level)) want.push(['courseReview', rec('course_requests', 'review')], ['webinars', rec('webinars', 'pending')]);
  if (MONEY.includes(level)) want.push(['payoutReq', rec('payout_requests', 'pending')], ['affApps', rec('affiliates', 'pending')], ['affPayouts', rec('affiliate_payouts', 'pending')]);
  if (PEOPLE.includes(level)) want.push(['tickets', rec('support_tickets', 'open')]);
  await Promise.all(want.map(async ([k, path]) => { try { out.todo[k] = await count(path); } catch (e) { /* left out */ } }));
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
    let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } } b = b || {};
    /* Refund: only a paid order can be refunded. It is marked REFUNDED with who/when/why, and from then on it no longer counts
       as revenue, as a seat, as an enrollment or in the teacher's earnings (all of those read only SUCCESS orders). */
    if (b.op === 'refund') {
      const txn = String(b.txn || '').trim().slice(0, 80), reason = String(b.reason || '').trim().slice(0, 300), ref = String(b.ref || '').trim().slice(0, 120), note = String(b.note || '').trim().slice(0, 1000);
      const pct = Math.round(Number(b.percent));
      if (!txn) return res.status(400).json({ ok: false, code: 'BAD_TXN' });
      if (reason.length < 3) return res.status(400).json({ ok: false, code: 'REASON_REQUIRED' });
      if (!(pct >= 1 && pct <= 100)) return res.status(400).json({ ok: false, code: 'BAD_PERCENT' });
      const o = await SB.rest('orders?txn=eq.' + encodeURIComponent(txn) + '&select=txn,status,amount,refunded_amount&limit=1');
      if (!Array.isArray(o)) return res.status(503).json({ ok: false, code: 'NEEDS_SQL' });   /* the refund columns are not there yet: supabase/refunds.sql */
      if (!o.length) return res.status(404).json({ ok: false, code: 'NOT_FOUND' });
      if (o[0].status !== 'SUCCESS') return res.status(409).json({ ok: false, code: 'NOT_PAID' });
      /* the percentage is of what the student paid; money already refunded before counts against it */
      const paid = Number(o[0].amount) || 0, already = Number(o[0].refunded_amount) || 0, left = Math.max(0, paid - already);
      const give = pct >= 100 ? left : Math.min(left, Math.round(paid * pct) / 100);
      if (give <= 0) return res.status(409).json({ ok: false, code: 'NOTHING_LEFT' });
      const total = Math.round((already + give) * 100) / 100, full = total >= paid - 0.005;
      const done = await SB.patchRows('orders?txn=eq.' + encodeURIComponent(txn) + '&status=eq.SUCCESS', Object.assign({ refunded_amount: total, refunded_at: new Date().toISOString(), refund_reason: reason, refund_ref: ref || null, refund_note: note || null, refunded_by: who.user && who.user.id ? who.user.id : null }, full ? { status: 'REFUNDED' } : {}));
      if (done !== true) return res.status(503).json({ ok: false, code: 'NEEDS_SQL' });
      /* an affiliate partner's commission on this order shrinks with the refund (server/affiliate.js); never fails the refund itself */
      try { await require('../affiliate').onRefund(txn, total); } catch (e) { console.error('affiliate refund failed', txn, String(e.message || e)); }
      return res.status(200).json({ ok: true, txn, refunded: give, total, full });
    }
    const r = await ORD.reconcilePending(null, 50);
    return res.status(200).json({ ok: true, checked: r.checked, paid: r.paid, failed: r.failed, mismatched: r.mismatched });
  }
  /* GET ?view=facets : the choices for the Payments filters: courses, teachers and the payment plans that exist */
  if (req.method === 'GET' && q.view === 'facets') {
    const pickTitle = t => (t && typeof t === 'object' ? String(t.en || t.bn || '') : String(t || ''));
    const cs = [], plans = { full: 0, month: 1 };
    for (let from = 0; from < 5000; from += 1000) {
      const r = await SB.restPage('admin_records?collection=eq.courses&deleted_at=is.null&select=id,data&order=created_at.asc', from, from + 999);
      if (!r) return res.status(503).json({ ok: false, code: 'DB_ERROR' });
      r.rows.forEach(x => { const d = x.data || {}; cs.push({ id: x.id, title: pickTitle(d.title) || x.id, tid: String(d.teacher || '') });
        Object.keys(d.plans || {}).forEach(f => (Array.isArray(d.plans[f]) ? d.plans[f] : []).forEach(p => { if (p && /^[A-Za-z0-9_-]{1,30}$/.test(p.key || '') && p.key !== 'full') plans[p.key] = Math.max(0, +p.m || 0); })); });
      if (r.rows.length < 1000) break;
    }
    let tc = await SB.rest('profiles?role=eq.teacher&select=id,full_name,short_id&limit=1000');
    if (tc === null) tc = await SB.rest('profiles?role=eq.teacher&select=id,full_name&limit=1000');
    if (tc === null) return res.status(503).json({ ok: false, code: 'DB_ERROR' });
    return res.status(200).json({ ok: true, courses: cs, plans: Object.keys(plans).map(k => ({ key: k, m: plans[k] })),
      teachers: tc.map(t => ({ id: t.id, name: t.full_name || '', pid: t.short_id || '' })) });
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
  /* more filters: one course, one teacher (all of their courses), one payment plan. Ids and keys are checked, never trusted. */
  const SAFE = /^[A-Za-z0-9_-]{1,80}$/;
  let more = '';
  const cid = String(q.cid || ''), tid = String(q.tid || ''), plan = String(q.plan || '');
  if (cid) more += SAFE.test(cid) ? '&cid=eq.' + encodeURIComponent(cid) : '&order_id=eq.__no_such_order__';
  if (tid) {
    if (!FIND.isUuid(tid)) more += '&order_id=eq.__no_such_order__';
    else {
      const cs = await SB.rest('admin_records?collection=eq.courses&deleted_at=is.null&data->>teacher=eq.' + encodeURIComponent(tid) + '&select=id&limit=1000');
      if (cs === null) return res.status(503).json({ ok: false, code: 'DB_ERROR' });
      const ids = cs.map(x => x.id).filter(x => SAFE.test(x || ''));
      more += ids.length ? '&cid=in.(' + ids.map(encodeURIComponent).join(',') + ')' : '&order_id=eq.__no_such_order__';
    }
  }
  if (plan) more += SAFE.test(plan) ? '&plan=eq.' + encodeURIComponent(plan) : '&order_id=eq.__no_such_order__';
  more += ATTR.filter(q.source);   /* where the buyer came from (last touch) */
  const r = await SB.restPage('orders?select=*&order=created_at.desc' + FILTER[status] + find + span + more, from, from + size - 1);
  if (!r) return res.status(503).json({ ok: false, code: 'DB_ERROR' });
  res.status(200).json({ ok: true, page, size, status, q: term, from: FIND.day(q.from), to: FIND.day(q.to), total: r.total, orders: r.rows.map(row) });
};
