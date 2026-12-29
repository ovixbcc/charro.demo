/* Where a student stands on every course they are paying for in instalments.
   Nothing here needs a new table: what has been paid is read from `orders`, and anything an admin
   grants (a few days more, or an instalment forgiven) is kept in admin_records under `sub_flags`.

   A course bought on a monthly plan is paid one instalment at a time. Each instalment covers `m`
   months, and a course that runs `c.months` months therefore takes ceil(c.months / m) of them. When
   the months a student has paid for have run out, the course is overdue: the classes of THAT course
   are closed to them (their other courses are untouched) until they pay the next instalment.

   An admin can give a student up to 7 more days (graceTo), or forgive instalments (waived, counted
   as if paid), or close the course by hand (blocked). */
const SB = require('../api/_sb');
const K = require('./catalog');

const enc = encodeURIComponent;
const UUID = /^[0-9a-f-]{36}$/i;
const isProd = () => String(process.env.VERCEL_ENV || '') === 'production';
const GRACE_MAX_DAYS = 7;          /* the most an admin may add in one go */

/* add whole months to a YYYY-MM-DD date, clamping to the end of a short month (31 Jan + 1 = 28 Feb) */
const addMonths = (d, m) => {
  const [y, mo, dd] = String(d).slice(0, 10).split('-').map(Number);
  if (!y || !mo || !dd) return '';
  const last = new Date(Date.UTC(y, mo - 1 + m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, mo - 1 + m, Math.min(dd, last))).toISOString().slice(0, 10);
};
const addDays = (d, n) => { const t = new Date(String(d).slice(0, 10) + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 86400000);

/* the instalment plan a student is on, from the course and the plan key saved on their order */
const planOf = (B, c, fmt, planKey) => {
  if (c.free) return null;   /* a free course has no instalments */
  const f = (c.formats || []).includes(fmt) ? fmt : (c.formats || [])[0];
  let opts = [];
  try { opts = (c.plans && c.plans[f]) ? c.plans[f] : (B.planOptions ? B.planOptions(c, f) : []); } catch (e) { opts = []; }
  if (!opts.length) {
    /* no plan list: fall back to the per-month price the formula gives */
    try { const p = B.pricingFor(c)[f]; if (p) opts = [{ key: 'full', m: 0, actual: p.fullA, disc: p.fullD }, { key: 'month', m: 1, actual: p.perA, disc: p.perD }]; } catch (e) { /* none */ }
  }
  return opts.find(o => o.key === planKey) || opts.find(o => o.m > 0) || null;
};

/* grants an admin has given this student, keyed by course id */
const grantsOf = async userId => {
  if (!UUID.test(userId || '')) return {};
  const r = await SB.rest('admin_records?collection=eq.sub_flags&deleted_at=is.null&data->>uid=eq.' + enc(userId) + '&select=id,data');
  const out = {};
  (Array.isArray(r) ? r : []).forEach(x => { const d = x.data || {}; if (d.cid) out[d.cid] = d; });
  return out;   /* a missing table or a read problem simply means no grants */
};
const grantKey = (userId, cid) => userId + '__' + cid;

/* -> [{ cid, title, m, total, paid, waived, amount, firstPaid, lastPaid, coversTo, nextDue, graceTo,
          overdue, blocked, locked, daysLate }]  — one entry per course bought in instalments.
   `locked` is the one field the rest of the site asks about: true = close this course for now. */
/* THE RULE, in one place: where one student stands on one course they are paying monthly.
   Both the student's lock (stateOf) and the mentor's earnings page (stateForCourses) call this, so the two
   can never disagree about who is behind.
     rows  = that student's successful orders for this course, oldest first
     c     = the course, from the catalogue
     g     = what an admin has granted this student on this course (may be empty)
   -> null when the course is not paid in instalments at all. */
const oneState = (B, c, rows, g, today) => {
  const plan = planOf(B, c, rows[0].fmt, rows[0].plan);
  if (!plan || !(plan.m > 0)) return null;           /* paid once, in full: never due anything */
  const months = Math.max(1, Number(c.months) || 1);
  const total = Math.max(1, Math.ceil(months / plan.m));
  const waived = Math.max(0, Math.min(total, Number(g.waived) || 0));
  const paid = Math.min(total, rows.length + waived);
  const firstPaid = String(rows[0].created_at || '').slice(0, 10);
  const lastPaid = String(rows[rows.length - 1].created_at || '').slice(0, 10);
  const coversTo = firstPaid ? addMonths(firstPaid, paid * plan.m) : '';
  const done = paid >= total;                        /* every instalment in: the course is fully paid */
  const nextDue = done ? '' : coversTo;
  /* an extension is capped at 7 days past the due date HERE, so no stored value can ever run longer
     than the rule, however it got into the record */
  let graceTo = (typeof g.graceTo === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(g.graceTo)) ? g.graceTo : '';
  if (graceTo && nextDue) { const cap = addDays(nextDue, GRACE_MAX_DAYS); if (graceTo > cap) graceTo = cap; }
  if (graceTo && !nextDue) graceTo = '';
  const pastDue = !!(nextDue && nextDue <= today);
  const inGrace = !!(graceTo && today <= graceTo);
  const overdue = pastDue && !inGrace;
  const blocked = !!g.blocked;
  return {
    cid: c.id, title: c.title, m: plan.m, total, paid, waived,
    amount: Math.max(0, Math.round(Number(plan.disc) || 0)),
    firstPaid, lastPaid, coversTo, nextDue, graceTo, done,
    overdue, blocked, locked: blocked || overdue,
    daysLate: pastDue && nextDue ? Math.max(0, daysBetween(nextDue, today)) : 0,
    note: typeof g.note === 'string' ? g.note.slice(0, 400) : '',
  };
};

const stateOf = async userId => {
  if (!UUID.test(userId || '')) return [];
  const live = isProd();
  const ords = await SB.rest('orders?user_id=eq.' + enc(userId) + '&status=eq.SUCCESS' + (live ? '&sandbox=eq.false' : '') + '&cid=not.is.null&select=cid,kind,plan,fmt,amount,created_at&order=created_at.asc');
  if (!Array.isArray(ords) || !ords.length) return [];
  let cat; try { cat = await K.load(); } catch (e) { return []; }   /* no catalogue: never lock anyone out */
  const B = cat.B, byC = {}; (cat.courses || []).forEach(c => { if (c && c.id) byC[c.id] = c; });
  const today = K.todayDhaka();
  const grants = await grantsOf(userId);

  const byCourse = {};
  ords.forEach(o => { const k = o.cid; (byCourse[k] = byCourse[k] || []).push(o); });

  const out = [];
  Object.keys(byCourse).forEach(cid => {
    const rows = byCourse[cid], c = byC[cid];
    if (!c) return;                                  /* course withdrawn: leave their access alone */
    const x = oneState(B, c, rows, grants[cid] || {}, today);
    if (x) out.push(x);
  });
  return out;
};

/* the course ids this student may not use right now */
const lockedSet = async userId => {
  try { const s = await stateOf(userId); return new Set(s.filter(x => x.locked).map(x => x.cid)); }
  catch (e) { return new Set(); }                    /* a failure never locks anyone out */
};

/* what one instalment costs, worked out on the server. The browser's number is never trusted. */
const dueFor = async (userId, cid) => {
  const s = await stateOf(userId);
  const x = s.find(y => y.cid === cid);
  if (!x) return null;
  if (x.done) return { ...x, payable: false, why: 'PAID_IN_FULL' };
  return { ...x, payable: true };
};

/* Every instalment student across a set of courses — what a teacher's earnings page needs.
   Uses the same oneState() rule as the student's own lock.
   -> [{ cid, student_id, ...the same fields stateOf gives }] */
const stateForCourses = async cids => {
  const want = [...new Set((cids || []).filter(x => typeof x === 'string' && x))].slice(0, 200);
  if (!want.length) return [];
  const live = isProd();
  const ords = await SB.rest('orders?status=eq.SUCCESS' + (live ? '&sandbox=eq.false' : '')
    + '&cid=in.(' + want.map(enc).join(',') + ')&user_id=not.is.null&select=cid,user_id,kind,plan,fmt,amount,created_at&order=created_at.asc&limit=5000');
  if (!Array.isArray(ords) || !ords.length) return [];
  let cat; try { cat = await K.load(); } catch (e) { return []; }
  const B = cat.B, byC = {}; (cat.courses || []).forEach(c => { if (c && c.id) byC[c.id] = c; });
  const today = K.todayDhaka();

  /* every grant on these courses, in one read, keyed by student and course */
  const grants = {};
  try {
    const g = await SB.rest('admin_records?collection=eq.sub_flags&deleted_at=is.null&select=id,data&limit=2000');
    (Array.isArray(g) ? g : []).forEach(x => { const d = x.data || {}; if (d.uid && d.cid) grants[d.uid + '|' + d.cid] = d; });
  } catch (e) { /* no grants is fine */ }

  const groups = {};
  ords.forEach(o => { const k = o.user_id + '|' + o.cid; (groups[k] = groups[k] || []).push(o); });
  const out = [];
  Object.keys(groups).forEach(k => {
    const rows = groups[k], c = byC[rows[0].cid];
    if (!c) return;
    const x = oneState(B, c, rows, grants[k] || {}, today);
    if (x) out.push(Object.assign({ student_id: rows[0].user_id }, x));
  });
  return out;
};

module.exports = { stateOf, lockedSet, dueFor, stateForCourses, grantKey, addMonths, addDays, GRACE_MAX_DAYS };
