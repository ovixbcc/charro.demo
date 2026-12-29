/* Server-side price calculation. The browser's amount is never trusted.
   The courses, bundles and coupons come from the database (server/catalog.js: admin_records, only courses that are live, with an approved teacher).
   The price formulas come from js/data.js (the same code the website uses), run with those courses. */
const K = require('../server/catalog');
const planOptions = (C, c, fmt) => {
  if (c.free) return [{ key: 'full', m: 0, actual: 0, disc: 0 }];
  if (c.plans && c.plans[fmt]) return c.plans[fmt];
  const p = C.pricingFor(c)[fmt];
  return [{ key: 'full', m: 0, actual: p.fullA, disc: p.fullD }, { key: 'month', m: 1, actual: p.perA, disc: p.perD }];
};
const firstOf = o => (o.m === 0 ? o.disc : (o.first != null ? o.first : o.disc));
const cut = (cp, base) => (cp ? (cp.type === 'pct' ? Math.round(base * cp.v / 100) : Math.min(cp.v, base)) : 0);
const bad = (error, code) => Object.assign(new Error(error), { status: 400, code });

const forbid = (error, code) => Object.assign(new Error(error), { status: 403, code });
/* A teacher may never buy (or be enrolled free in) their own course: the sale would be counted as their own
   earning and would inflate the "enrolled" number on their course. uid = the signed-in buyer, when known. */
const ownCourse = 'You cannot enroll in your own course.';

/* b = অনুরোধের body, uid = signed-in buyer (optional). ফেরত: { amount, product } অথবা error ছোঁড়ে */
const price = async (b, uid) => {
  const kind = String(b.kind || '');
  if (kind === 'p2p') throw bad('P2P online payment is temporarily closed.', 'P2P_CLOSED');
  let C, K0; try { K0 = await K.load(); C = K0.B; } catch (e) { throw Object.assign(new Error('Price catalog is unavailable'), { status: e.status || 503, code: e.code || 'NO_CATALOG' }); }
  /* the formulas read these lists, so they hold the database items (nothing else) while this request is priced */
  C.COURSES.length = 0; K0.courses.forEach(c => C.COURSES.push(c));
  C.BUNDLES.length = 0; K0.bundles.forEach(x => C.BUNDLES.push(x));
  C.CTYPES.length = 0; K0.ctypes.forEach(x => C.CTYPES.push(x));
  Object.keys(C.COUPONS).forEach(k => delete C.COUPONS[k]);
  const today = K.todayDhaka();
  Object.keys(K0.coupons).forEach(k => { const x = K0.coupons[k]; if (x.active !== false && (!x.expiry || x.expiry >= today) && !(x.limit > 0 && x.uses >= x.limit) && (!x.status || x.status === 'approved')) C.COUPONS[k] = x; });
  if (kind === 'course') {
    const c = C.COURSES.find(x => x.id === String(b.cid || '')); if (!c) throw bad('Unknown course');
    if (uid && c.teacher === uid) throw forbid(ownCourse, 'OWN_COURSE');
    const fmt = c.formats.includes(b.fmt) ? b.fmt : null; if (!fmt) throw bad('Unknown class format');
    if (!(c.plans && c.plans[fmt]) && !C.pricingFor(c)[fmt]) throw bad('Unknown class format');
    const opts = planOptions(C, c, fmt), o = opts.find(x => x.key === b.plan) || opts[0];
    const tt = C.planTotal(c, o), cp = C.COUPONS[String(b.code || '')], ok = cp && cp.active !== false && (!cp.scope || cp.scope === c.id || cp.scope === 't:' + c.teacher || cp.scope === c.id.split('-')[0]);
    const cu = ok ? cut(cp, tt.d) : 0, f = firstOf(o);
    return { amount: Math.max(0, f - Math.round(cu * f / Math.max(1, tt.d))), course: c, coupon: ok && cu > 0 ? String(b.code) : '', free: !!c.free };
  }
  if (kind === 'sub') {
    /* one instalment of a course already started. The price is the plan's own per-instalment figure — never a
       number from the browser — and a coupon scoped to this course, this teacher or this programme may reduce it. */
    const c = C.COURSES.find(x => x.id === String(b.cid || '')); if (!c) throw bad('Unknown course');
    if (uid && c.teacher === uid) throw forbid(ownCourse, 'OWN_COURSE');
    const fmt = c.formats.includes(b.fmt) ? b.fmt : c.formats[0], opts = planOptions(C, c, fmt), o = opts.find(x => x.key === b.plan) || opts[0];
    if (!(o && o.m > 0)) throw bad('This course is not paid in instalments', 'NOT_INSTALMENT');
    const base = Math.max(0, Math.round(Number(o.disc) || 0));
    const cp = C.COUPONS[String(b.code || '')], ok = cp && cp.active !== false && (!cp.scope || cp.scope === c.id || cp.scope === 't:' + c.teacher || cp.scope === c.id.split('-')[0]);
    const cu = ok ? cut(cp, base) : 0;
    return { amount: Math.max(0, base - cu), course: c, coupon: ok && cu > 0 ? String(b.code) : '' };
  }
  if (kind === 'bundle') {
    const bd = C.BUNDLES.find(x => x.id === String(b.bid || '')); if (!bd || !bd.active) throw bad('Unknown bundle');
    const k = C.bundleCalc(bd);
    if (uid && (k.cs || []).some(c => c && c.teacher === uid)) throw forbid('This bundle contains your own course.', 'OWN_COURSE');
    const cp = C.COUPONS[String(b.code || '')], ok = cp && cp.active !== false && (cp.scope === 'bundles' || cp.scope === 'b:' + bd.id);
    return { amount: k.price - (ok ? cut(cp, k.price) : 0), bundle: bd, coupon: ok ? String(b.code) : '' };
  }
  throw bad('Unknown order type');
};
module.exports = { price };
