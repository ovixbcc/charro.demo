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
/* footer social links: empty, or a full https link */
const httpsLink = (v, p) => (v === '' || (typeof v === 'string' && /^https:\/\/[^\s"'<>`]{3,280}$/.test(v)) ? v : fail(p));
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
/* per-weekday class time: { sat: "19:30", wed: "20:00" } (24h HH:MM) */
const slotTime = (v, p) => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : fail(p));
const slots = opt(map(slotTime, 7));
/* an optional SECOND class on the same weekday (24h HH:MM), at least the class length plus a 30-minute gap after the first: { sat: "21:00" } */
const slots2 = opt(map(slotTime, 7));
const plan = obj({ key: str(8, 1), m: one([0, 1, 3, 6, 12]), actual: num(0, 1e7), disc: num(0, 1e7), first: opt(num(0, 1e7)) });
const plans = map(arr(plan, 0, 8), 40);
/* the course's material: a list of topics, each with its sub-topics (shown on the public course page) */
const courseTopics = opt(arr(obj({ t: str(200, 1), subs: arr(str(200, 1), 0, 30) }), 0, 60));

const color = (v, p) => (typeof v === 'string' && (v === '' || /^#[0-9a-fA-F]{6}$/.test(v)) ? v : fail(p));
const date = str(10);

/* website settings: one record per part of the site */
/* the Cadet College page: one block of text per language. An empty field or list means "use the built-in text". */
const isoDay = (v, p) => (v === '' || (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) ? v : fail(p));
const cadetText = obj({ title: str(160), desc: str(320), h1: str(160), lead: str(700), alt: str(200), updated: isoDay,
  facts: arr(str(240), 0, 12), sections: arr(obj({ h: str(160), p: str(8000) }), 0, 30), faq: arr(obj({ q: str(300), a: str(3000) }), 0, 40) });
const SITE_PARTS = {
  cadet: obj({ id, img: image, bn: cadetText, en: cadetText }),
  brand: obj({ id, name: str(80), logo: image, logoFooter: image, favicon: image, color, copyright: str(300), onboardVideo: opt(httpsLink), social: opt(obj({ facebook: opt(httpsLink), whatsapp: opt(httpsLink), tiktok: opt(httpsLink), linkedin: opt(httpsLink), instagram: opt(httpsLink), x: opt(httpsLink) })) }),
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
const coupon = rule({ id: CODE, code: CODE, type: one(['pct', 'flat']), v: num(1, 1e7), scope, by: id, active: bool, uses: int(0, 1e7), limit: int(1, 1e7), expiry: date, status: opt(one(['pending', 'approved', 'rejected'])), reason: opt(str(500)) },
  x => (x.code !== x.id ? 'code' : x.type === 'pct' && x.v > 100 ? 'v' : ''));
const referral = rule({ id: one(['s', 't', 'disc']), type: one(['pct', 'fixed']), v: num(0, 1e7) }, x => (x.type === 'pct' && x.v > 100 ? 'v' : ''));
const LEVEL = one(['super', 'accounts', 'academic', 'dev']);

/* batch 4: money records, support, organisations, schedule and CRM notes. None of these moves money, creates a login or changes an order. */
const STATUS = one(['pending', 'confirmed', 'voided']);
const payout = rule({ id, tid: id, name: str(200, 1), amount: int(1, 1e7), method: str(60, 1), ref: str(120, 1), date, note: str(1000), voided: bool, voidReason: str(500), source: opt(one(['request', 'admin'])), reqId: opt(str(80)) },
  x => (x.voided && !x.voidReason.trim() ? 'voidReason' : ''));
const manualPay = rule({ id, name: str(120, 1), contact: str(200), cid: str(80), course: str(260, 1), amount: int(1, 1e7), discount: int(0, 1e7), method: str(60, 1), ref: str(120), note: str(1000), date, status: STATUS, voidReason: str(500) },
  x => (x.status === 'confirmed' && x.ref.trim().length < 4 ? 'ref' : x.status === 'voided' && !x.voidReason.trim() ? 'voidReason' : ''));
/* money records are not rewritten after the fact: may this change be made to the saved record? */
const same = (a, b, but) => Object.keys(Object.assign({}, a, b)).every(k => but.includes(k) || JSON.stringify(a[k]) === JSON.stringify(b[k]));
/* A recorded (paid) payout: a cancelled one is final; otherwise it may be cancelled, or edited by a Super Admin
   (only the payment details — method / reference / note / amount / date — never the teacher, name or source).
   Who may update it at all (Super only, not Accounts) is enforced in api/admin/data.js. */
const payoutLock = (old, next) => {
  if (old.voided) return false;
  if (next.voided === true) return same(old, next, ['voided', 'voidReason']);
  return same(old, next, ['method', 'ref', 'note', 'amount', 'date', 'voidReason']);
};
const manualLock = (old, next) => (old.status === 'pending' ? same(old, next, ['status', 'ref', 'method', 'amount', 'discount', 'note', 'voidReason'])
  : old.status === 'confirmed' ? next.status === 'voided' && same(old, next, ['status', 'voidReason']) : false);

/* who may see (read) and change (write) each collection; follows the admin levels in the panel */
const ACADEMIC = ['super', 'academic'], CONTENT_R = ['super', 'academic', 'dev'], DEV = ['super', 'dev'];
const SUPER = ['super'], PRICE_R = ['super', 'accounts', 'dev'];
const MONEY = ['super', 'accounts'], HELP = ['super', 'accounts', 'academic'];
const C = {
  programs: { read: ACADEMIC, write: ACADEMIC, canDelete: false, shape: obj({ id, code: str(20, 1), bn: str(160, 1), en: str(160, 1), s: two(60), d: two(2000), thumb: opt(image), video: opt(link), hidden: opt(bool) }) },
  course_types: { read: ACADEMIC, write: ACADEMIC, canDelete: false, shape: obj({ id, bn: str(60, 1), en: str(60, 1), seats: int(1, 100), on: bool, base: opt(bool) }) },
  /* the subjects/topics a course can be about. The built-in list in js/data.js is the starting point; a saved
     record with the same id replaces it, and a new id adds a subject. A hidden subject stays on existing courses
     but is not offered on the teacher's course form or in the site filters. */
  subjects: { read: ACADEMIC, write: ACADEMIC, canDelete: false, shape: obj({ id, code: str(20, 1), bn: str(80, 1), en: str(80, 1), thumb: opt(image), hidden: opt(bool) }) },
  courses: { read: CONTENT_R, write: ACADEMIC, canDelete: false, shape: obj({ free: opt(bool), id, state: one(['live', 'off']), parent: opt(id), secNo: opt(int(2, 99)), pid: int(1, 1e9), program: id, subject: id, subjectsMore: opt(arr(id, 0, 2)), programOther: opt(str(80)), subjectOther: opt(str(80)), kind: one(['regular', 'crash']), medium: opt(one(['bangla', 'english', 'em'])), teacher: id, base: num(0, 1e7), months: num(0, 600), cpw: num(0, 50), weeks: num(0, 1000), start: str(10), seats: num(0, 1000), formats: arr(id, 1, 5), rating: num(0, 5), reviews: num(0, 1e7), enrolled: num(0, 1e7), featured: opt(bool), video: opt(link), thumb: opt(image), days: arr(DAY, 0, 7), slots, slots2, dur: opt(num(15, 300)), time: two(60), title: two(260), short: two(3000), plans: opt(plans), topics: courseTopics }) },
  course_requests: { read: ACADEMIC, write: ACADEMIC, canDelete: true, shape: obj({ free: opt(bool), id, tid: id, title: str(200, 1), program: id, subject: id, subjectsMore: opt(arr(id, 0, 2)), programOther: opt(str(80)), subjectOther: opt(str(80)), kind: one(['regular', 'crash']), medium: opt(one(['bangla', 'english', 'em'])), weeks: num(0, 1000), cpw: num(0, 50), days: arr(DAY, 0, 7), slots, slots2, dur: opt(num(15, 300)), time: str(60), formats: arr(id, 1, 5), desc: opt(str(3000)), video: opt(link), thumb: opt(image), plans, topics: courseTopics, start: opt(str(10)), date: str(10), status: one(['review', 'draft', 'rejected', 'live']), reason: opt(str(500)), liveId: opt(id) }) },
  bundles: { read: ACADEMIC, write: ACADEMIC, canDelete: true, shape: obj({ id, courses: arr(id, 2, 12), disc: num(1, 70), active: bool, by: str(20), title: two(200), desc: nul(two(1000)) }) },
  announcements: { read: CONTENT_R, write: DEV, canDelete: true, shape: obj({ id, title: str(200, 1), body: str(2000, 1), aud: one(['all', 'student', 'teacher']), active: bool, date }) },
  featured: { read: CONTENT_R, write: DEV, canDelete: false, shape: obj({ id: one(['home']), courses: arr(id, 0, 200) }) },
  reviews: { read: ACADEMIC, write: ACADEMIC, canDelete: true, shape: obj({ id, by: one(['a', 's']), name: two(120), from: two(160), course: str(80), teacher: id, rating: int(1, 5), text: two(3000), date, photo: opt(image) }) },
  /* A teacher's own public profile: what the website shows about them beyond the application. The mentor edits
     this freely from their portal (server/teacher.js), unlike the KYC facts, which come from the approved
     application and can never be changed from the browser. id = the teacher's account id. */
  teacher_web: { read: CONTENT_R, write: ACADEMIC, canDelete: false, shape: obj({
    id,
    tagline: opt(str(160)),
    edu: opt(arr(obj({ t: str(160, 1), o: opt(str(160)), y: opt(str(60)), d: opt(str(400)) }), 0, 20)),
    work: opt(arr(obj({ t: str(160, 1), o: opt(str(160)), y: opt(str(60)), d: opt(str(400)) }), 0, 20)),
    teach: opt(arr(obj({ t: str(160, 1), o: opt(str(160)), y: opt(str(60)), d: opt(str(400)) }), 0, 20)),
    certs: opt(arr(obj({ t: str(160, 1), o: opt(str(160)), y: opt(str(60)) }), 0, 30)),
    co: opt(arr(str(160, 1), 0, 30)),
    interests: opt(arr(str(80, 1), 0, 30)),
    hobbies: opt(arr(str(80, 1), 0, 30)),
    special: opt(arr(str(120, 1), 0, 30)),
    /* optional social links (https, on the network's own site); see server/social.js */
    social: opt(obj({ facebook: opt(str(300)), linkedin: opt(str(300)), youtube: opt(str(300)), tiktok: opt(str(300)), instagram: opt(str(300)) })),
  }) },
  /* The teacher's PRIVATE Google Drive links (their intro video and one per course) and whether they have submitted their
     profile. Written by the teacher portal (server/teacher.js), read by admins only. Never served on the public site. */
  teacher_content: { read: CONTENT_R, write: ACADEMIC, canDelete: false, shape: obj({
    id,
    intro: opt(str(400)),
    courses: opt(arr(obj({ cid: id, url: str(400) }), 0, 100)),
    submitted: opt(bool),
    submittedAt: opt(str(10)),
  }) },
  blog_posts: { read: CONTENT_R, write: DEV, canDelete: true, shape: obj({ id, by: one(['a', 's', 't']), uid: opt(id), author: str(120), status: one(['pending', 'published', 'rejected', 'draft', 'withdrawn']), date, title: str(140, 1), topic: str(200, 1), cat: id, cover: opt(image), note: opt(str(1000)), postId: opt(str(80)), blocks: arr(block, 0, 30) }) },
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
  /* a record of money paid to a teacher; it sends no money. A wrong entry is cancelled (voided), never edited or removed. */
  payouts: { read: MONEY, write: MONEY, canDelete: false, lock: payoutLock, shape: payout },
  /* money received outside the payment gateway; separate from table orders, which this never touches */
  manual_payments: { read: MONEY, write: MONEY, canDelete: false, lock: manualLock, shape: manualPay },
  /* What an admin has decided about one student's instalments on one course. The id is "<account uuid>__<course id>".
     graceTo: that course's classes stay open until this date (at most 7 days past the due date).
     waived: instalments forgiven, counted as if paid.  blocked: close the course by hand.
     server/subs.js reads this; the student never sees it, only its effect. */
  sub_flags: { read: MONEY, write: MONEY, canDelete: false, shape: obj({
    id, name: str(200), course: str(260), blocked: bool, note: str(1000),
    uid: opt(str(40)), cid: opt(str(80)), graceTo: opt(str(10)), waived: opt(int(0, 60)), at: opt(str(30)),
  }) },
  reschedules: { read: ACADEMIC, write: ACADEMIC, canDelete: true, shape: obj({ id, cid: id, tid: str(80), name: str(260, 1), curDate: date, curTime: str(40), newDate: date, newTime: str(40, 1), reason: str(500, 1), status: one(['approved']), via: one(['admin']), date }) },
  /* status and internal notes for a message sent through the website contact form (the message itself stays in its own table) */
  tickets: { read: HELP, write: ACADEMIC, canDelete: false, shape: obj({ id, name: str(120), status: one(['open', 'progress', 'closed']), notes: arr(obj({ id, at: str(30), text: str(2000, 1), by: str(200) }), 0, 100) }) },
  /* no password field on purpose */
  institutions: { read: ACADEMIC, write: ACADEMIC, canDelete: false, shape: obj({ id, status: one(['pending', 'active', 'suspended', 'rejected']), name: str(160, 1), type: str(20), address: str(300), contact: str(120), desig: str(80), phone: str(30), email: str(200), est: int(0, 1e6), msg: str(3000), logo: image, seats: int(0, 1e6), cids: arr(id, 0, 200), at: date, apprAt: date, reason: opt(str(500)) }) },
  student_notes: { read: HELP, write: SUPER, canDelete: false, shape: obj({ id, name: str(200), note: str(3000), blocked: bool, phone: opt(str(40)), remarks: opt(arr(obj({ at: str(30), text: str(2000, 1) }), 0, 100)) }) },
  teacher_groups: { read: ACADEMIC, write: ACADEMIC, canDelete: true, shape: obj({ id, name: str(80, 1), kind: one(['pct', 'tier', 'amt', 'tfix', 'stu']), pct: opt(num(0, 100)), first: opt(num(0, 100)), next: opt(num(0, 100)), amt: opt(num(0, 1e7)), tfix: opt(num(0, 1e7)),
    /* 'stu' (by student): the mentor's share of a payment for the first course a student bought from them (fMode/fVal), and for their other courses (nMode/nVal); from = the day the term starts */
    fMode: opt(one(['pct', 'amt'])), fVal: opt(num(0, 1e7)), nMode: opt(one(['pct', 'amt'])), nVal: opt(num(0, 1e7)), from: opt(date), members: arr(id, 0, 500) }) },
  teacher_flags: { read: ACADEMIC, write: ACADEMIC, canDelete: false, shape: obj({ id, name: str(200), share: nul(num(0, 100)), banned: bool, note: str(1000), earned: opt(num(0, 1e9)), phone: opt(str(40)), remarks: opt(arr(obj({ at: str(30), text: str(2000, 1) }), 0, 100)) }) },
  /* a teacher's own saved payout account (bank or mobile wallet). The mentor writes it through /api/teacher; admins only read it. */
  teacher_payouts: { read: MONEY, write: MONEY, canDelete: false, shape: obj({ id, tid: id, method: one(['bank', 'mobile']), accName: str(120), accNo: str(60), bankName: str(120), branch: str(120), routing: str(20), walletType: one(['bkash', 'nagad', 'rocket', 'upay', 'gpay', '']), walletNo: str(40) }) },
  /* a payout request a teacher submits; an admin approves (records a payout + marks it paid, with a reference) or rejects it */
  payout_requests: { read: MONEY, write: MONEY, canDelete: true, shape: obj({ id, tid: id, name: str(200), amount: int(1, 1e7), note: str(500), status: one(['pending', 'approved', 'rejected', 'paid']), ref: str(120), date, decidedAt: str(40) }) },
  /* a course notice a teacher publishes for one of their courses; enrolled students see it on that course */
  course_notices: { read: ACADEMIC, write: ACADEMIC, canDelete: true, shape: obj({ id, cid: id, tid: id, title: str(200, 1), body: str(5000, 1), date, file: opt(obj({ name: str(120, 1), size: int(0, 5242880), path: str(200, 1) })) }) },
  /* a blocked day (government holiday etc.): one row per day. No class happens or can be scheduled on these dates. */
  holidays: { read: ACADEMIC, write: ACADEMIC, canDelete: true, shape: obj({ id, name: str(160, 1), date }) },
  /* An error a visitor's browser hit, reported by js/errors.js through /api/forms. Written by the server,
     never by the admin panel: an admin only reads these and clears them. Nothing identifying is kept. */
  js_errors: { read: DEV, write: DEV, canDelete: true, shape: obj({
    id, msg: str(300), src: opt(str(200)), line: opt(int(0, 999999)), stack: opt(str(1200)),
    page: opt(str(200)), hash: opt(str(60)), ua: opt(str(200)), role: opt(str(20)),
    at: opt(str(30)), first: opt(str(30)), count: opt(int(0, 99999)),
  }) },
  /* a two-way support ticket a teacher opens from their portal; admins (support) see it, reply and set status */
  support_tickets: { read: HELP, write: HELP, canDelete: false, shape: obj({ id, tid: id, by: opt(one(['t', 's'])), name: str(200), subject: str(200, 1), cat: str(40), status: one(['open', 'progress', 'closed']), date, msgs: arr(obj({ from: one(['u', 'a']), text: str(3000, 1), at: str(30) }), 1, 100) }) },
  /* a user's own referral code (id = the code). Every student and mentor gets one to share. */
  referral_codes: { read: PRICE_R, write: PRICE_R, canDelete: false, shape: obj({ id, uid: id, role: one(['s', 't']), name: str(200) }) },
  /* referral money ledger (server-written). earn = a referrer earned a bonus; spend = a student used wallet credit on a course;
     payout = a teacher's referral balance paid out. A user's balance = sum(earn) - sum(spend) - sum(payout). */
  referral_earnings: { read: MONEY, write: MONEY, canDelete: false, shape: obj({ id, uid: id, role: one(['s', 't']), kind: one(['earn', 'spend', 'payout']), amount: num(0, 1e7), order: str(60), note: opt(str(200)), at: str(30) }) },
  /* what a pending order carries for referral settlement (id = txn); read at eps/return when the payment succeeds */
  referral_pending: { read: MONEY, write: MONEY, canDelete: true, shape: obj({ id, buyer: id, ref: opt(str(40)), ownerUid: opt(id), ownerRole: opt(one(['s', 't'])), bonus: num(0, 1e7), wallet: num(0, 1e7), order: str(60), at: str(30), coupon: opt(str(40)), couponCounted: opt(bool) }) },
};

const MAX_BYTES = 1400000;   /* one record; the database refuses more than 1.5 MB */
/* -> { ok:true, data } | { ok:false, field } */
const check = (name, data) => {
  try { const out = C[name].shape(data, name); return Buffer.byteLength(JSON.stringify(out)) <= MAX_BYTES ? { ok: true, data: out } : { ok: false, field: name + '.size' }; }
  catch (e) { if (e instanceof Bad) return { ok: false, field: e.path }; throw e; }
};
const has = name => typeof name === 'string' && Object.prototype.hasOwnProperty.call(C, name);
module.exports = { C, check, has, ID };
