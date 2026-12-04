/* GET /api/admin/analytics?from=YYYY-MM-DD&to=YYYY-MM-DD   (admin only)
   Business & operational analytics for the admin dashboard, computed server-side from real data:
   orders (payments IN), payouts (OUT, Super only), manual payments, referral ledger, courses/teachers.
   Read only. Money figures count real (non-sandbox) successful payments on production; on staging/preview the
   sandbox test payments are included so the dashboard has data to show.
   Field-level roles: Super sees everything (incl. OUT, Net, amount due). Accounts sees revenue/sales but NOT
   payouts/net/due. Academic/dev see counts only (no money). Enforced here, not just in the UI. */
const SB = require('../../api/_sb');
const NET = require('../_net');
const { requireRole } = require('../../api/_auth');

const MONEY = ['super', 'accounts'];
const isProd = () => String(process.env.VERCEL_ENV || '') === 'production';
const dhaka = ts => { const t = Date.parse(ts); return isFinite(t) ? new Date(t + 6 * 3600000).toISOString().slice(0, 10) : ''; };
const num = v => { const n = Number(v); return isFinite(n) ? n : 0; };
const ymd = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) ? d : null;
const addDays = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
const word = v => { if (v && typeof v === 'object') return v.bn || v.en || ''; if (typeof v === 'string' && v.charAt(0) === '{') { try { const o = JSON.parse(v); return o.bn || o.en || ''; } catch (e) {} } return v || ''; };

/* all live rows of an admin_records collection (small sets: payouts, manual, referral, courses, flags, requests, tickets) */
const recs = async c => { const r = await SB.rest('admin_records?collection=eq.' + c + '&deleted_at=is.null&select=data'); return r === null ? null : r.map(x => x.data); };
/* count-only helper (PostgREST total via a 1-row page) */
const count = async path => { const r = await SB.restPage(path, 0, 0); return r ? r.total : 0; };
/* every SUCCESS order in [from, toEx) — paginated, capped so one slow query never hangs the page */
const paidOrders = async (from, toEx, sb) => {
  const out = []; const sel = 'orders?status=eq.SUCCESS' + sb + '&created_at=gte.' + from + 'T00:00:00&created_at=lt.' + toEx + 'T00:00:00&select=amount,kind,cid,fmt,plan,user_id,created_at,product&order=created_at.asc';
  for (let f = 0; f < 20000;) { const r = await NET.restPage(sel, f, f + 999); if (!r) return null; out.push(...r.rows); if (r.rows.length < 1000 || f + 1000 >= r.total) break; f += 1000; }
  return out;
};

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ ok: false, code: 'METHOD' });
  const who = await requireRole(req, res, ['admin'], ['super', 'accounts', 'academic', 'dev']); if (!who) return;
  const level = who.level, canMoney = MONEY.includes(level), isSuper = level === 'super';

  const q = req.query || {};
  const today = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
  let to = ymd(q.to) || today, from = ymd(q.from) || addDays(to, -29);
  if (from > to) { const t = from; from = to; to = t; }
  const span = Math.max(1, daysBetween(from, to) + 1);
  const toEx = addDays(to, 1);
  const pFrom = addDays(from, -span), pTo = from;   /* previous equal-length window, for comparison */
  const sb = isProd() ? '&sandbox=eq.false' : '';
  const inRange = (d, a, b) => d && d >= a && d < b;   /* [a, b) on YYYY-MM-DD */

  try {
    const [orders, prevOrders, failN, cancelN, pendN, manual, payouts, refs, courses, teachers, programs, flags, preqs, tickets, newStu, prevNewStu] = await Promise.all([
      paidOrders(from, toEx, sb),
      NET.restPage('orders?status=eq.SUCCESS' + sb + '&created_at=gte.' + pFrom + 'T00:00:00&created_at=lt.' + pTo + 'T00:00:00&select=amount', 0, 19999),
      count('orders?status=eq.FAILED' + sb + '&created_at=gte.' + from + 'T00:00:00&created_at=lt.' + toEx + 'T00:00:00&select=order_id'),
      count('orders?status=eq.CANCEL' + sb + '&created_at=gte.' + from + 'T00:00:00&created_at=lt.' + toEx + 'T00:00:00&select=order_id'),
      count('orders?status=eq.PENDING' + sb + '&created_at=gte.' + from + 'T00:00:00&created_at=lt.' + toEx + 'T00:00:00&select=order_id'),
      recs('manual_payments'), recs('payouts'), recs('referral_earnings'), recs('courses'),
      SB.rest('profiles?role=eq.teacher&select=id,full_name,email'),
      recs('programs'), recs('teacher_flags'), recs('payout_requests'), recs('support_tickets'),
      count('profiles?role=eq.student&created_at=gte.' + from + 'T00:00:00&created_at=lt.' + toEx + 'T00:00:00&select=id'),
      count('profiles?role=eq.student&created_at=gte.' + pFrom + 'T00:00:00&created_at=lt.' + pTo + 'T00:00:00&select=id'),
    ]);
    if (!orders || !prevOrders || manual === null || payouts === null || refs === null || courses === null || teachers === null) return res.status(503).json({ ok: false, code: 'DB_ERROR' });

    const courseById = {}; courses.forEach(c => { courseById[c.id] = { title: word(c.title), teacher: c.teacher, program: c.program }; });
    const progById = {}; (programs || []).forEach(p => { progById[p.id] = word(p.s) || word(p.bn) || p.code || p.id; });
    const teacherName = {}; teachers.forEach(t => { teacherName[t.id] = t.full_name || t.email || t.id; });

    /* ---- money in (orders + confirmed manual payments) ---- */
    const orderIn = orders.reduce((a, o) => a + num(o.amount), 0);
    const manualInRows = manual.filter(m => m.status === 'confirmed' && inRange(m.date, from, toEx));
    const manualIn = manualInRows.reduce((a, m) => a + num(m.amount), 0);
    const inTotal = orderIn + manualIn;
    const prevIn = prevOrders.rows.reduce((a, o) => a + num(o.amount), 0);

    /* ---- daily series (Dhaka days) ---- */
    const dayMap = {}; for (let d = from; d < toEx; d = addDays(d, 1)) dayMap[d] = { d, in: 0, out: 0 };
    orders.forEach(o => { const d = dhaka(o.created_at); if (dayMap[d]) dayMap[d].in += num(o.amount); });
    manualInRows.forEach(m => { if (dayMap[m.date]) dayMap[m.date].in += num(m.amount); });

    /* ---- by source (order.kind) ---- */
    const bySource = { course: 0, bundle: 0, sub: 0, manual: manualIn };
    orders.forEach(o => { const k = o.kind === 'bundle' ? 'bundle' : o.kind === 'sub' ? 'sub' : 'course'; bySource[k] += num(o.amount); });

    /* ---- sales: top courses / teachers / programs / format ---- */
    const byCourse = {}, byTeacher = {}, byProgram = {}, byFormat = { one: { c: 0, r: 0 }, group: { c: 0, r: 0 } };
    orders.forEach(o => {
      const cid = o.cid || '', amt = num(o.amount), info = courseById[cid] || {};
      if (cid) { (byCourse[cid] = byCourse[cid] || { cid, title: info.title || o.product || cid, c: 0, r: 0 }); byCourse[cid].c++; byCourse[cid].r += amt; }
      const tid = info.teacher; if (tid) { (byTeacher[tid] = byTeacher[tid] || { tid, name: teacherName[tid] || '—', c: 0, r: 0 }); byTeacher[tid].c++; byTeacher[tid].r += amt; }
      const pg = info.program; if (pg) { (byProgram[pg] = byProgram[pg] || { pg, name: progById[pg] || pg, c: 0, r: 0 }); byProgram[pg].c++; byProgram[pg].r += amt; }
      const f = o.fmt === 'one' ? 'one' : 'group'; byFormat[f].c++; byFormat[f].r += amt;
    });
    const top = (obj, n) => Object.values(obj).sort((a, b) => b.r - a.r).slice(0, n);

    /* ---- students & enrollments ---- */
    const buyers = {}; orders.forEach(o => { if (o.user_id) buyers[o.user_id] = (buyers[o.user_id] || 0) + 1; });
    const payingStudents = Object.keys(buyers).length, repeatBuyers = Object.values(buyers).filter(x => x > 1).length;
    const installments = orders.filter(o => o.kind === 'sub' || (o.plan && o.plan !== 'full' && o.plan !== 'x')).length;

    /* ---- pricing ---- */
    const courseOrders = orders.filter(o => (o.kind || 'course') === 'course');
    const aov = orders.length ? Math.round(orderIn / orders.length) : 0;
    const avgCoursePrice = courseOrders.length ? Math.round(courseOrders.reduce((a, o) => a + num(o.amount), 0) / courseOrders.length) : 0;

    /* ---- payments ops ---- */
    const successN = orders.length, triedN = successN + failN + cancelN;
    const payments = { success: successN, failed: failN, cancel: cancelN, pending: pendN, rate: triedN ? Math.round(successN * 1000 / triedN) / 10 : 0, gateway: { c: successN, r: orderIn }, manual: { c: manualInRows.length, r: manualIn } };

    /* ---- referral (ledger in range, by `at` date) ---- */
    const refIn = refs.filter(r => inRange((r.at || '').slice(0, 10), from, toEx));
    const referral = { earned: 0, spent: 0, paidout: 0, events: refIn.length };
    refIn.forEach(r => { const a = num(r.amount); if (r.kind === 'earn') referral.earned += a; else if (r.kind === 'spend') referral.spent += a; else if (r.kind === 'payout') referral.paidout += a; });

    /* ---- operational ---- */
    const pendingReqs = (preqs || []).filter(r => r.status === 'pending').length;
    const openTickets = (tickets || []).filter(t => t.status === 'open' || t.status === 'progress').length;

    const resp = {
      ok: true, level, range: { from, to, span },
      students: { new: newStu, prevNew: prevNewStu, paying: payingStudents, repeat: repeatBuyers, enrollments: successN, installments },
      payments,
      ops: { pendingReqs, openTickets },
    };
    if (canMoney) {
      resp.money = { in: inTotal, prevIn, bySource };
      resp.series = Object.values(dayMap);
      resp.sales = { topCourses: top(byCourse, 10), topTeachers: top(byTeacher, 10), topPrograms: top(byProgram, 8), byFormat };
      resp.pricing = { aov, avgCoursePrice };
      resp.referral = referral;
    } else {
      /* academic/dev: counts only, no money */
      resp.sales = { topCourses: top(byCourse, 10).map(x => ({ cid: x.cid, title: x.title, c: x.c })), topTeachers: top(byTeacher, 10).map(x => ({ tid: x.tid, name: x.name, c: x.c })), byFormat: { one: { c: byFormat.one.c }, group: { c: byFormat.group.c } } };
    }
    if (isSuper) {
      /* OUT / Net / amount due — Super Admin only */
      const payoutRows = payouts.filter(p => !p.voided && inRange(p.date, from, toEx));
      const outTotal = payoutRows.reduce((a, p) => a + num(p.amount), 0);
      Object.values(dayMap).forEach(x => { x.out = 0; });
      payoutRows.forEach(p => { if (dayMap[p.date]) dayMap[p.date].out += num(p.amount); });
      const paidByTeacher = {}; payouts.filter(p => !p.voided).forEach(p => { paidByTeacher[p.tid] = (paidByTeacher[p.tid] || 0) + num(p.amount); });
      /* amount due now = what the single ledger says every teacher is still owed (the same numbers as the teacher portal) */
      let dueTotal = 0;
      try {
        const TCH = require('../teacher');
        const ids = (teachers || []).map(t => t.id);
        for (let i = 0; i < ids.length; i += 8) await Promise.all(ids.slice(i, i + 8).map(async id => { const l = await TCH.ledger(id); dueTotal += l.due; }));
      } catch (e) { dueTotal = 0; }
      resp.money.out = outTotal; resp.money.net = inTotal - outTotal; resp.ops.dueTotal = dueTotal;
    }
    res.status(200).json(resp);
  } catch (e) { console.error('analytics', String(e && e.message || e)); res.status(503).json({ ok: false, code: 'DB_ERROR' }); }
};
