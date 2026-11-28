/* What the admin panel may save in table admin_records: one entry per collection, with who may use it and the exact shape of a record.
   Unknown fields are dropped; wrong types are refused. The record id always comes from data.id and must be a plain id. */
const ID = /^[A-Za-z0-9_-]{1,80}$/;
class Bad extends Error { constructor(path) { super(path); this.path = path; } }
const fail = p => { throw new Bad(p); };
const TAG = /<[a-zA-Z/!?]/;   /* text must never contain something that looks like an HTML tag */

const str = (max, min = 0) => (v, p) => (typeof v === 'string' && v.length >= min && v.length <= max && !TAG.test(v) ? v : fail(p));
const num = (lo, hi) => (v, p) => (typeof v === 'number' && isFinite(v) && v >= lo && v <= hi ? v : fail(p));
const int = (lo, hi) => (v, p) => (Number.isInteger(v) && v >= lo && v <= hi ? v : fail(p));
const bool = (v, p) => (typeof v === 'boolean' ? v : fail(p));
const one = list => (v, p) => (list.includes(v) ? v : fail(p));
const id = (v, p) => (typeof v === 'string' && ID.test(v) ? v : fail(p));
const image = (v, p) => (v === '' || (typeof v === 'string' && v.length <= 400000 && (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(v) || /^https:\/\/[^\s"'<>`]{1,500}$/.test(v))) ? v : fail(p));
const link = (v, p) => (typeof v === 'string' && v.length <= 300 && !/["'<>`]/.test(v) && !/^\s*(javascript|data|vbscript):/i.test(v) ? v : fail(p));
const arr = (of, lo, hi) => (v, p) => (Array.isArray(v) && v.length >= lo && v.length <= hi ? v.map((x, i) => of(x, p + '.' + i)) : fail(p));
const opt = of => Object.assign((v, p) => of(v, p), { optional: true });
const nul = of => Object.assign((v, p) => (v === null ? null : of(v, p)), { optional: true });
const obj = shape => (v, p) => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) fail(p);
  const out = {};
  Object.keys(shape).forEach(k => {
    if (v[k] === undefined) { if (!shape[k].optional) fail(p + '.' + k); return; }
    out[k] = shape[k](v[k], p + '.' + k);
  });
  return out;
};
const map = (of, max) => (v, p) => {
  if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).length > max) fail(p);
  const out = {}; Object.keys(v).forEach(k => { if (!ID.test(k)) fail(p); out[k] = of(v[k], p + '.' + k); }); return out;
};

const two = max => obj({ bn: str(max), en: str(max) });
const DAY = one(['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri']);
const plan = obj({ key: str(8, 1), m: one([0, 1, 3, 6, 12]), actual: num(0, 1e7), disc: num(0, 1e7), first: opt(num(0, 1e7)) });
const plans = map(arr(plan, 0, 8), 40);

const color = (v, p) => (typeof v === 'string' && (v === '' || /^#[0-9a-fA-F]{6}$/.test(v)) ? v : fail(p));
const date = str(10);

/* website settings: one record per part of the site */
const SITE_PARTS = {
  brand: obj({ id, name: str(80), logo: image, logoFooter: image, favicon: image, color, copyright: str(300) }),
  bar: obj({ id, on: bool, text: two(300), link, bg: color }),
  nav: obj({ id, hidden: map(bool, 40) }),
  texts: obj({ id, bn: map(str(5000), 900), en: map(str(5000), 900) }),
  slide: obj({ id, off: bool, img: image }),
};
const sitePart = (v, p) => {
  const k = v && typeof v.id === 'string' ? (/^slide_[a-z0-9]{1,10}$/.test(v.id) ? 'slide' : v.id) : '';
  return Object.prototype.hasOwnProperty.call(SITE_PARTS, k) ? SITE_PARTS[k](v, p) : fail(p + '.id');
};
const block = obj({ h: str(160), sub: str(200), p: str(30000), img: image });

/* a built-in item that the admin deleted is kept as { id, removed: true } so that it does not come back */
const orRemoved = shape => { const full = obj(shape), gone = obj({ id, removed: one([true]) }); return (v, p) => (v && v.removed === true ? gone(v, p) : full(v, p)); };
/* extra rule across fields: returns the name of the wrong field, or '' */
const rule = (shape, test) => (v, p) => { const out = obj(shape)(v, p), bad = test(out); return bad ? fail(p + '.' + bad) : out; };
const CODE = (v, p) => (typeof v === 'string' && /^[A-Z0-9_-]{2,30}$/.test(v) ? v : fail(p));
const scope = (v, p) => (typeof v === 'string' && (v === '' || /^([tb]:)?[A-Za-z0-9_-]{1,80}$/.test(v)) ? v : fail(p));
const coupon = rule({ id: CODE, code: CODE, type: one(['pct', 'flat']), v: num(1, 1e7), scope, by: id, active: bool, uses: int(0, 1e7), limit: int(1, 1e7), expiry: date },
  x => (x.code !== x.id ? 'code' : x.type === 'pct' && x.v > 100 ? 'v' : ''));
const referral = rule({ id: one(['s', 't']), type: one(['pct', 'fixed']), v: num(0, 1e7) }, x => (x.type === 'pct' && x.v > 100 ? 'v' : ''));
const LEVEL = one(['super', 'accounts', 'academic', 'dev']);

/* who may see (read) and change (write) each collection; follows the admin levels in the panel */
const ACADEMIC = ['super', 'academic'], CONTENT_R = ['super', 'academic', 'dev'], DEV = ['super', 'dev'];
const SUPER = ['super'], PRICE_R = ['super', 'accounts', 'dev'];
const C = {
  programs: { read: ACADEMIC, write: ACADEMIC, canDelete: false, shape: obj({ id, code: str(20, 1), bn: str(160, 1), en: str(160, 1), s: two(60), d: two(2000), thumb: opt(image), video: opt(link), hidden: opt(bool) }) },
  course_types: { read: ACADEMIC, write: ACADEMIC, canDelete: false, shape: obj({ id, bn: str(60, 1), en: str(60, 1), seats: int(1, 100), on: bool, base: opt(bool) }) },
  courses: { read: CONTENT_R, write: ACADEMIC, canDelete: false, shape: obj({ id, state: one(['live', 'off']), pid: int(1, 1e9), program: id, subject: id, kind: one(['regular', 'crash']), teacher: id, base: num(0, 1e7), months: num(0, 600), cpw: num(0, 50), weeks: num(0, 1000), start: str(10), seats: num(0, 1000), formats: arr(id, 1, 5), rating: num(0, 5), reviews: num(0, 1e7), enrolled: num(0, 1e7), featured: opt(bool), video: opt(link), thumb: opt(image), days: arr(DAY, 0, 7), time: two(60), title: two(260), short: two(3000), plans: opt(plans) }) },
  course_requests: { read: ACADEMIC, write: ACADEMIC, canDelete: true, shape: obj({ id, tid: id, title: str(200, 1), program: id, subject: id, kind: one(['regular', 'crash']), weeks: num(0, 1000), cpw: num(0, 50), days: arr(DAY, 0, 7), time: str(60), formats: arr(id, 1, 5), desc: opt(str(3000)), video: opt(link), thumb: opt(image), plans, date: str(10), status: one(['review', 'draft', 'rejected', 'live']), reason: opt(str(500)), liveId: opt(id) }) },
  bundles: { read: ACADEMIC, write: ACADEMIC, canDelete: true, shape: obj({ id, courses: arr(id, 2, 12), disc: num(1, 70), active: bool, by: str(20), title: two(200), desc: nul(two(1000)) }) },
  announcements: { read: CONTENT_R, write: DEV, canDelete: true, shape: obj({ id, title: str(200, 1), body: str(2000, 1), aud: one(['all', 'student', 'teacher']), active: bool, date }) },
  featured: { read: CONTENT_R, write: DEV, canDelete: false, shape: obj({ id: one(['home']), courses: arr(id, 0, 200) }) },
  reviews: { read: ACADEMIC, write: ACADEMIC, canDelete: true, shape: obj({ id, by: one(['a', 's']), name: two(120), from: two(160), course: str(80), teacher: id, rating: int(1, 5), text: two(3000), date, photo: opt(image) }) },
  blog_posts: { read: CONTENT_R, write: DEV, canDelete: true, shape: obj({ id, by: one(['a', 's', 't']), author: str(120), status: one(['pending', 'published', 'rejected', 'draft', 'withdrawn']), date, title: str(140, 1), topic: str(200, 1), cat: id, cover: opt(image), note: opt(str(1000)), postId: opt(str(80)), blocks: arr(block, 0, 30) }) },
  site: { read: DEV, write: DEV, canDelete: false, shape: sitePart },
  policies: { read: DEV, write: DEV, canDelete: true, shape: orRemoved({ id, title: str(200, 1), body: str(20000, 1), aud: arr(one(['student', 'teacher']), 1, 2), date }) },
  badges: { read: DEV, write: DEV, canDelete: true, shape: orRemoved({ id, aud: one(['student', 'teacher']), name: str(60, 1), desc: str(200), metric: one(['courses', 'quizzes', 'reviews', 'blogs', 'students', 'rating', 'exp']), target: num(0.1, 1e9), color, icon: one(['star', 'trophy', 'book', 'heart', 'bolt', 'crown']), img: image, on: bool }) },
  coupons: { read: PRICE_R, write: SUPER, canDelete: false, shape: coupon },
  referral: { read: PRICE_R, write: SUPER, canDelete: false, shape: referral },
  settings: { read: DEV, write: DEV, canDelete: false, shape: obj({ id: one(['general']), share: num(0, 100), channels: obj({ cash: bool, bkash: bool, ssl: bool }) }) },
  /* only the non-secret switches of the payment gateway: keys and passwords stay on the server and have no field here */
  gateway: { read: DEV, write: DEV, canDelete: false, shape: obj({ id: one(['eps']), on: bool, def: bool, bn: str(80, 1), en: str(80, 1) }) },
  /* a staff directory only: it creates no login and grants no access (real access is profiles.role / admin_level) */
  staff: { read: SUPER, write: SUPER, canDelete: false, shape: obj({ id, name: str(120, 1), role: str(120, 1), level: LEVEL, email: str(200, 3), active: bool }) },
};

const MAX_BYTES = 1400000;   /* one record; the database refuses more than 1.5 MB */
/* -> { ok:true, data } | { ok:false, field } */
const check = (name, data) => {
  try { const out = C[name].shape(data, name); return Buffer.byteLength(JSON.stringify(out)) <= MAX_BYTES ? { ok: true, data: out } : { ok: false, field: name + '.size' }; }
  catch (e) { if (e instanceof Bad) return { ok: false, field: e.path }; throw e; }
};
const has = name => typeof name === 'string' && Object.prototype.hasOwnProperty.call(C, name);
module.exports = { C, check, has, ID };
