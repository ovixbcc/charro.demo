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

const ACADEMIC = ['super', 'academic'];
const C = {
  programs: { levels: ACADEMIC, canDelete: false, shape: obj({ id, code: str(20, 1), bn: str(160, 1), en: str(160, 1), s: two(60), d: two(2000), thumb: opt(image), video: opt(link), hidden: opt(bool) }) },
  course_types: { levels: ACADEMIC, canDelete: false, shape: obj({ id, bn: str(60, 1), en: str(60, 1), seats: int(1, 100), on: bool, base: opt(bool) }) },
  courses: { levels: ACADEMIC, canDelete: false, shape: obj({ id, state: one(['live', 'off']), pid: int(1, 1e9), program: id, subject: id, kind: one(['regular', 'crash']), teacher: id, base: num(0, 1e7), months: num(0, 600), cpw: num(0, 50), weeks: num(0, 1000), start: str(10), seats: num(0, 1000), formats: arr(id, 1, 5), rating: num(0, 5), reviews: num(0, 1e7), enrolled: num(0, 1e7), featured: bool, video: opt(link), thumb: opt(image), days: arr(DAY, 0, 7), time: two(60), title: two(260), short: two(3000), plans: opt(plans) }) },
  course_requests: { levels: ACADEMIC, canDelete: true, shape: obj({ id, tid: id, title: str(200, 1), program: id, subject: id, kind: one(['regular', 'crash']), weeks: num(0, 1000), cpw: num(0, 50), days: arr(DAY, 0, 7), time: str(60), formats: arr(id, 1, 5), desc: opt(str(3000)), video: opt(link), thumb: opt(image), plans, date: str(10), status: one(['review', 'draft', 'rejected', 'live']), reason: opt(str(500)), liveId: opt(id) }) },
  bundles: { levels: ACADEMIC, canDelete: true, shape: obj({ id, courses: arr(id, 2, 12), disc: num(1, 70), active: bool, by: str(20), title: two(200), desc: nul(two(1000)) }) },
};

/* -> { ok:true, data } | { ok:false, field } */
const check = (name, data) => {
  try { return { ok: true, data: C[name].shape(data, name) }; }
  catch (e) { if (e instanceof Bad) return { ok: false, field: e.path }; throw e; }
};
const has = name => typeof name === 'string' && Object.prototype.hasOwnProperty.call(C, name);
module.exports = { C, check, has, ID };
