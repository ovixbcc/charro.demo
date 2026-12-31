/* The catalog the website sells: courses, bundles, programs, class types and coupons saved by the admin panel
   (table admin_records, read with the server key). It is used by
   - api/catalog.js  (public: live courses and the PUBLIC facts of their approved teachers), and
   - api/_price.js   (the server prices a checkout from this data, never from what the browser sends).
   A course is "for sale" only when: state is live, its teacher has the teacher role (approved), its program is not hidden,
   and its program and subject are known. The price formulas stay in js/data.js (one place for the website and the server). */
const fs = require('fs'), path = require('path'), vm = require('vm');
const SB = require('../api/_sb');
const SEC = require('./sections');

const fail = (status, code, message) => Object.assign(new Error(message || code), { status, code });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let SRC = null;

/* js/data.js in a fresh sandbox: the built-in programs, subjects, class types and the price functions. Its sample lists are empty. */
const base = () => {
  try {
    if (!SRC) SRC = fs.readFileSync(path.join(process.cwd(), 'js', 'data.js'), 'utf8');
    return vm.runInContext(SRC + '\n;({ COURSES, BUNDLES, COUPONS, PROGRAMS, SUBJECTS, CTYPES, pricingFor, planTotal, bundleCalc })', vm.createContext({}), { timeout: 2000 });
  } catch (e) { throw fail(503, 'NO_CATALOG', 'Price catalog is unavailable'); }
};

/* every saved (not deleted) record of one collection -> array of data objects; null from the database means an error */
const records = async name => {
  const out = [];
  for (let from = 0; from < 5000; from += 1000) {
    const r = await SB.restPage('admin_records?collection=eq.' + name + '&deleted_at=is.null&select=id,data&order=created_at.asc', from, from + 999);
    if (!r) throw fail(503, 'DB_ERROR', 'The catalog could not be read');
    r.rows.forEach(x => { if (x && x.data && typeof x.data === 'object' && !x.data.removed) out.push(x.data); });
    if (r.rows.length < 1000) break;
  }
  return out;
};

/* teachers who have the teacher role: Set of ids */
const teacherIds = async ids => {
  const want = [...new Set(ids.filter(x => UUID.test(x || '')))];
  if (!want.length) return new Set();
  const r = await SB.rest('profiles?id=in.(' + want.join(',') + ')&role=eq.teacher&select=id');
  if (r === null) throw fail(503, 'DB_ERROR', 'The catalog could not be read');
  return new Set(r.map(x => x.id));
};

/* the public facts of teachers (id -> object shaped like the website's TEACHERS). Never: phone, e-mail, district, files, referral. */
/* A picture that lives on this site, and nothing else. It must sit under /img/ or /media/, end in an image
   extension, and contain no "//" (which would point at another site altogether) and no ".." (which would climb
   out of those folders). Google account pictures are accepted separately, by googlePic below. */
const ownPic = v => typeof v === 'string' && v.length <= 120
  && /^\/(?:img|media)\/[A-Za-z0-9._\-/]+\.(?:png|jpe?g|webp|svg|avif)$/i.test(v)
  && v.indexOf('//') < 0 && v.indexOf('..') < 0;

/* A Google account photo: https, on googleusercontent.com, nothing else. */
const googlePic = v => typeof v === 'string' && v.length <= 400 && /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\/[A-Za-z0-9._\-=\/~%?&+]*$/i.test(v);

/* A cadet mentor (the home banner's "View mentor profiles" button, /mentors/cadet): the profile is complete (intro video, bio,
   headline, education) and a cadet college is named in either institution or in an education row. Any college ("Rajshahi
   Cadet College", "ঝিনাইদহ ক্যাডেট কলেজ"): only the words "cadet college" matter. A course is not needed. */
const CADET_COLLEGE = /cadet[\s-]*col+[ea]ge|ক্যাডেট[\s-]*কলেজ/i;
const isCadetMentor = (a, web) => {
  const c = profileChecks(a.video_url, a.bio, web, '');
  if (!(c.video && c.bio && c.headline && c.edu)) return false;
  return [a.institution, a.institution2].concat(...(web.edu || []).map(x => [x && x.t, x && x.o])).some(v => CADET_COLLEGE.test(String(v || '')));
};
const publicTeachers = async (ids, courses) => {
  const want = [...new Set(ids.filter(x => UUID.test(x || '')))], out = {};
  if (!want.length) return out;
  const list = want.join(',');
  let [pr, ap, web, upl, flg, dmo, dec] = await Promise.all([
    SB.rest('profiles?id=in.(' + list + ')&select=id,full_name,avatar_url'),
    SB.rest('teacher_applications?user_id=in.(' + list + ')&review_status=eq.approved&select=user_id,institution,institution2,dept,year,subjects,experience_years,bio,video_url,files,created_at&order=created_at.desc'),
    /* what each teacher writes about themselves in their portal (qualifications, experience, interests…) */
    SB.rest('admin_records?collection=eq.teacher_web&deleted_at=is.null&id=in.(' + list + ')&select=id,data'),
    /* who has uploaded a picture of their own (only the ids come back: the pictures themselves can be large) */
    SB.rest('profiles?id=in.(' + list + ')&avatar=not.is.null&select=id'),
    SB.rest('admin_records?collection=eq.teacher_flags&deleted_at=is.null&id=in.(' + list + ')&select=id,data'),
    /* which mentors offer a free introductory (demo) class right now: only a yes/no is published (the times come when a student asks) */
    SB.rest('admin_records?collection=eq.demo_settings&deleted_at=is.null&id=in.(' + list + ')&select=id,data'),
    /* when each mentor was approved (the decision log, newest first): the website lists the newest mentor first */
    SB.rest('admin_history?collection=eq.teacher_decisions&select=at,data&order=at.desc&limit=2000'),
  ]);
  /* the latest real approval of each mentor (pressing Approve again on an approved one does not count) */
  const okAt = {}; (Array.isArray(dec) ? dec : []).forEach(x => { const d = x && x.data; if (d && d.decision === 'approved' && d.was !== 'approved' && d.applicant && !okAt[d.applicant]) okAt[d.applicant] = Date.parse(x.at) || 0; });
  const demoSet = new Set((Array.isArray(dmo) ? dmo : []).filter(x => x && x.data && x.data.on === true && x.data.link && Array.isArray(x.data.slots) && x.data.slots.length).map(x => x.id));
  /* Flagship Mentor: the admin gave this mentor an own company share of exactly 10% (so the mentor keeps 90%). Only this yes/no is published, never the number. */
  const flagSet = new Set((Array.isArray(flg) ? flg : []).filter(x => x && x.data && x.data.share != null && x.data.share !== '' && +x.data.share === 10).map(x => x.id));
  const uploaded = new Set((Array.isArray(upl) ? upl : []).map(x => x.id));
  const webOf = {}; (Array.isArray(web) ? web : []).forEach(x => { webOf[x.id] = x.data || {}; });
  if (pr === null) throw fail(503, 'DB_ERROR', 'The catalog could not be read');
  if (ap === null) {   /* the institution2 column is not there yet: read the applications without it */
    ap = await SB.rest('teacher_applications?user_id=in.(' + list + ')&review_status=eq.approved&select=user_id,institution,dept,year,subjects,experience_years,bio,video_url,files,created_at&order=created_at.desc');
    if (ap === null) throw fail(503, 'DB_ERROR', 'The catalog could not be read');
  }
  const two = s => { const v = String(s == null ? '' : s).slice(0, 2000); return { bn: v, en: v }; };
  /* the teacher's own profile entries, cleaned down to what the public page shows */
  const wtxt = (v, n) => String(v == null ? '' : v).slice(0, n);
  const wrows = (v, max) => (Array.isArray(v) ? v : []).slice(0, max).map(x => ({ t: wtxt(x && x.t, 160), o: wtxt(x && x.o, 160), y: wtxt(x && x.y, 60), d: wtxt(x && x.d, 400) })).filter(x => x.t);
  const wwords = (v, n, max) => (Array.isArray(v) ? v : []).slice(0, max).map(x => wtxt(x, n)).filter(Boolean);
  const webRow = w => ({ tagline: wtxt(w && w.tagline, 160), edu: wrows(w && w.edu, 20), work: wrows(w && w.work, 20), teach: wrows(w && w.teach, 20),
    certs: wrows(w && w.certs, 30), co: wwords(w && w.co, 160, 30), interests: wwords(w && w.interests, 80, 30),
    hobbies: wwords(w && w.hobbies, 80, 30), special: wwords(w && w.special, 120, 30), social: require('./social').clean(w && w.social) });
  /* the teacher's public intro video: only a real YouTube link is passed through (the site shows its thumbnail and plays it) */
  const ytOk = u => (typeof u === 'string' && /^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(u.trim()) ? u.trim().slice(0, 300) : '');
  pr.forEach(p => {
    const a = ap.find(x => x.user_id === p.id) || {}, mine = courses.filter(c => c.teacher === p.id);
    const stu = mine.reduce((s, c) => s + (+c.enrolled || 0), 0), rev = mine.reduce((s, c) => s + (+c.reviews || 0), 0);
    out[p.id] = {
      id: p.id, n: two(p.full_name || 'Mentor'), inst: two(a.institution), inst2: two(a.institution2), dept: two(a.dept), yr: two(a.year),
      subs: Array.isArray(a.subjects) ? a.subjects.slice(0, 10) : [], exp: +a.experience_years || 0, bio: two(a.bio),
      rating: rev ? Math.round(mine.reduce((s, c) => s + (+c.rating || 0) * (+c.reviews || 0), 0) / rev * 10) / 10 : 0, reviews: rev, stu,
      flagship: false /* LIVE: the Flagship Mentor tag is staging-only for now (staging has flagSet.has(p.id)) */, demo: demoSet.has(p.id), badges: { id: true, pay: true, doc: true }, color: '#8C52FF', video: ytOk(a.video_url),
      web: webRow(webOf[p.id]),
      cadet: isCadetMentor(a, webOf[p.id] || {}),
      /* for the order of the mentor lists: the approval time, or for mentors approved before the log, when they applied */
      since: okAt[p.id] || Date.parse(a.created_at) || 0,
      /* The picture shown for a teacher: once verified, the photo from the approved application (it cannot be changed
         after that); before that, the one they uploaded, otherwise the photo of their Google account (kept on the
         profile row at sign-in), otherwise a picture stored ON THIS SITE. Any other address is never published. */
      photo: (Array.isArray(a.files) && a.files.some(f => f && f.key === 'photo' && f.path)) ? '/api/public?tphoto=' + p.id
        : uploaded.has(p.id) ? '/api/public?avatar=' + p.id
        : (googlePic(p.avatar_url) || ownPic(p.avatar_url)) ? p.avatar_url : '',
    };
  });
  return out;
};

/* ---------- mentors with a complete profile ----------
   The five checks of the mentor portal: intro video (YouTube), bio, headline, education, and the private Drive link of the
   intro video. server/teacher.js uses this too. The website listing looks only at the four public ones. */
const YT = /^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i;   /* m.youtube.com is what a phone's Share button gives */
const DRIVE = /^https:\/\/(drive|docs)\.google\.com\/[^\s"'<>`]{4,380}$/i;
const driveOk = u => typeof u === 'string' && DRIVE.test(u.trim());
const profileChecks = (video, bio, web, intro) => ({ video: YT.test(String(video || '').trim()), bio: String(bio || '').trim().length >= 10,
  headline: !!String((web && web.tagline) || '').trim(), edu: ((web && web.edu) || []).length >= 1, drive: driveOk(intro) });

/* Ids of the mentors whose public profile is complete: intro video, bio, headline and education. They are listed on the
   website even before their first course. The private Drive link is not looked at: public code never reads
   the mentor's private content. A banned mentor is left out. A failed lookup gives an empty list, so the catalog is never broken. */
const completeMentorIds = async () => {
  try {
    const web = await SB.rest('admin_records?collection=eq.teacher_web&deleted_at=is.null&select=id,data&limit=2000');
    const webOf = new Map((Array.isArray(web) ? web : []).filter(x => x && UUID.test(x.id || '') && x.data && x.data.tagline && (x.data.edu || []).length).map(x => [x.id, x.data]));
    if (!webOf.size) return [];
    const role = [...await teacherIds([...webOf.keys()])];
    if (!role.length) return [];
    const list = role.join(',');
    const [ap, flg] = await Promise.all([
      SB.rest('teacher_applications?user_id=in.(' + list + ')&review_status=eq.approved&select=user_id,video_url,bio&order=created_at.desc'),
      SB.rest('admin_records?collection=eq.teacher_flags&deleted_at=is.null&id=in.(' + list + ')&select=id,data'),
    ]);
    if (!Array.isArray(ap)) return [];
    const banned = new Set((Array.isArray(flg) ? flg : []).filter(x => x && x.data && x.data.banned).map(x => x.id));
    return role.filter(id => {
      if (banned.has(id)) return false;
      const a = ap.find(x => x.user_id === id) || {}, c = profileChecks(a.video_url, a.bio, webOf.get(id), '');
      return c.video && c.bio && c.headline && c.edu;
    });
  } catch (e) { console.error('complete mentors', String(e.message || e)); return []; }
};

const todayDhaka = () => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);

/* -> { B: built-in sandbox, programs, ctypes, courses (for sale), bundles (active, every course for sale), coupons } */
const load = async () => {
  const B = base();
  const [programs, ctypes, subjects, courses0, bundles, coupons, featured] = await Promise.all(['programs', 'course_types', 'subjects', 'courses', 'bundles', 'coupons', 'featured'].map(records));
  const courses = SEC.expandAll(courses0);   /* every section becomes a full course record (its own days/time/start, the course's price and words) */
  const star = new Set([].concat(...featured.map(f => (Array.isArray(f.courses) ? f.courses : []))));
  /* a saved item replaces the built-in one with the same id; new ones are added */
  const merge = (built, saved) => { const m = new Map(); built.forEach(x => m.set(x.id, x)); saved.forEach(x => m.set(x.id, Object.assign({}, m.get(x.id) || {}, x))); return [...m.values()]; };
  /* a saved note about a program that is no longer on the list (a picture, a hidden flag) is not a program */
  const progAll = merge(B.PROGRAMS, programs).filter(p => p && (p.en || p.bn)), typeAll = merge(B.CTYPES, ctypes), subAll = merge(B.SUBJECTS, subjects);
  const progOk = new Map(progAll.map(p => [p.id, p])), subOk = new Set(subAll.map(s => s.id));
  /* ONE class size: a 1-to-1 course always has 1 seat; every other course has the size of its class type (e.g. Group of 7 = 7).
     The number saved inside a course when it was made is ignored, so changing a type's size can never leave old courses on another number. */
  const tSize = new Map(typeAll.map(t => [t.id, Number(t.seats) || 0]));
  courses.forEach(c => { const f = Array.isArray(c.formats) ? c.formats[0] : null; if (f === 'one') c.seats = 1; else if (f && tSize.get(f) > 0) c.seats = tSize.get(f); });
  const okTeachers = await teacherIds(courses.filter(c => c.state === 'live').map(c => c.teacher));
  const sale = courses.map(c => Object.assign({}, c, { featured: star.has(c.id) })).filter(c => c.state === 'live' && okTeachers.has(c.teacher) && progOk.has(c.program) && !progOk.get(c.program).hidden && subOk.has(c.subject) && Array.isArray(c.formats) && c.formats.length >= 1);
  const ids = new Set(sale.map(c => c.id));
  const bundleOk = bundles.filter(b => b.active && Array.isArray(b.courses) && b.courses.length > 1 && b.courses.every(id => ids.has(id)));
  const cp = {}; coupons.forEach(c => { cp[c.code] = c; });
  return { B, programs: progAll, ctypes: typeAll, subjects: subAll, courses: sale, bundles: bundleOk, coupons: cp, saved: courses };
};

/* Check ONE coupon code against ONE course or bundle. The website no longer receives the list of coupon codes
   (anyone could have read it and used every code), so this is how the checkout learns that a typed code is good.
   A code that does not exist, is off, expired, used up, not yet approved, or made for another course answers the
   same way: not valid. The real discount is always worked out again in api/_price.js when the payment starts. */
const couponCheck = async (code, cid, bid) => {
  const k = String(code || '').trim().toUpperCase().slice(0, 40);
  const no = { valid: false };
  if (!/^[A-Z0-9_-]{2,40}$/.test(k)) return no;
  const all = await load();
  const c = all.coupons[k];
  const today = todayDhaka();
  if (!c || c.active === false || (c.expiry && c.expiry < today) || (c.limit > 0 && c.uses >= c.limit) || (c.status && c.status !== 'approved')) return no;
  if (bid) {
    const b = (all.bundles || []).find(x => x.id === bid);
    if (!b || !(c.scope === 'bundles' || c.scope === 'b:' + b.id)) return no;
  } else {
    const course = (all.courses || []).find(x => x.id === cid);
    if (!course || !(!c.scope || c.scope === course.id || c.scope === 't:' + course.teacher || c.scope === String(course.id).split('-')[0])) return no;
  }
  return { valid: true, code: k, type: c.type, v: c.v, bn: c.bn || '', en: c.en || '' };
};

/* seats already taken: one per paying student per course (a 1-to-1 class has no shared seats; a bundle takes a seat in each of its courses).
   The saved course "seats" is the class size, so the seats left = that size minus the paid orders. Returns null when orders cannot be read. */
const seatsTaken = async (bundles) => {
  const live = String(process.env.VERCEL_ENV || '').trim() === 'production';
  const rows = await SB.rest('orders?status=eq.SUCCESS' + (live ? '&sandbox=eq.false' : '') + '&select=user_id,kind,cid,fmt&limit=20000');
  if (!Array.isArray(rows)) return null;
  const inBundle = {}; (bundles || []).forEach(b => { inBundle[b.id] = Array.isArray(b.courses) ? b.courses : []; });
  const m = new Map(), add = (cid, u) => { if (!cid) return; if (!m.has(cid)) m.set(cid, new Set()); m.get(cid).add(u); };
  rows.forEach((r, i) => {
    if (!r || !r.cid) return;
    const u = r.user_id || ('guest' + i);
    if (r.kind === 'bundle') (inBundle[r.cid] || []).forEach(id => add(id, u)); else add(r.cid, u);
  });
  return m;
};

/* A seat is also held for a student who is in the middle of paying. A payment that was started but never finished frees its seat after this long. */
const HOLD_MIN = 30;
/* Everyone who holds a seat, per course id, in the order they got it: paid students first (oldest first), then students whose payment started
   in the last HOLD_MIN minutes. A bundle holds a seat in each of its courses. Entries: { u: user key, paid: bool }. Returns null when orders cannot be read. */
const seatQueue = async (bundles) => {
  const live = String(process.env.VERCEL_ENV || '').trim() === 'production';
  const sb = live ? '&sandbox=eq.false' : '';
  const since = encodeURIComponent(new Date(Date.now() - HOLD_MIN * 60000).toISOString());
  const [paid, wait] = await Promise.all([
    SB.rest('orders?status=eq.SUCCESS' + sb + '&select=txn,user_id,kind,cid,created_at&order=created_at.asc&limit=20000'),
    SB.rest('orders?status=eq.PENDING&created_at=gte.' + since + sb + '&select=txn,user_id,kind,cid,created_at&order=created_at.asc&limit=5000'),
  ]);
  if (!Array.isArray(paid)) return null;
  const inBundle = {}; (bundles || []).forEach(b => { inBundle[b.id] = Array.isArray(b.courses) ? b.courses : []; });
  const q = new Map(), seen = new Set();
  const add = (cid, u, ok) => { if (!cid) return; const key = cid + '|' + u; if (seen.has(key)) return; seen.add(key); if (!q.has(cid)) q.set(cid, []); q.get(cid).push({ u, paid: ok }); };
  const feed = (rows, ok) => (Array.isArray(rows) ? rows : []).forEach((r, i) => {
    if (!r || !r.cid || (r.kind !== 'course' && r.kind !== 'bundle' && r.kind != null)) return;
    const u = r.user_id || ((ok ? 'guest' : 'hold') + i);
    if (r.kind === 'bundle') (inBundle[r.cid] || []).forEach(id => add(id, u, ok)); else add(r.cid, u, ok);
  });
  feed(paid, true); feed(wait, false);
  return q;
};

/* May this student have a seat in every course of this purchase? -> null (yes) or { code: 'SEATS_FULL' | 'SEATS_HELD', cid }.
   Used before the payment starts AND again right after the order is saved, so two students racing for the last seat cannot both get it:
   whoever came first keeps it. Cannot be read (database trouble) -> null, a paying student is never turned away by a failed lookup. */
const seatCheck = async (K0, pr, uid) => {
  const ids = pr.course ? [pr.course.id] : (pr.bundle && Array.isArray(pr.bundle.courses) ? pr.bundle.courses : []);
  if (!ids.length) return null;
  const q = await seatQueue(K0.bundles); if (!q) return null;
  const key = uid || '';
  for (const id of ids) {
    const c = (K0.courses || []).find(x => x.id === id); if (!c) continue;
    const cap = SEC.capacity(c); if (!(cap > 0)) continue;
    const list = q.get(id) || [], i = key ? list.findIndex(x => x.u === key) : -1;
    if (i >= 0 && i < cap) continue;                       /* already holds one of the seats */
    const ahead = i >= 0 ? i : list.length;                /* people in front of this student */
    if (ahead >= cap) return { code: list.filter(x => x.paid && x.u !== key).length >= cap ? 'SEATS_FULL' : 'SEATS_HELD', cid: id };
  }
  return null;
};

/* The real numbers behind each course's card and its mentor's profile: how many students have paid (a 1-to-1 student counts too),
   and the average of the star ratings an admin has approved (class reviews, table session_reviews). Returns { enrolled: Map, rating: Map } or null. */
const courseStats = async (bundles) => {
  const live = String(process.env.VERCEL_ENV || '').trim() === 'production';
  const [rows, rv, ses] = await Promise.all([
    SB.rest('orders?status=eq.SUCCESS' + (live ? '&sandbox=eq.false' : '') + '&select=user_id,kind,cid&limit=20000'),
    SB.rest('session_reviews?review_status=eq.approved&select=session_id,rating&limit=20000'),
    SB.rest('class_sessions?select=id,course_id&limit=50000'),
  ]);
  if (!Array.isArray(rows)) return null;
  const inBundle = {}; (bundles || []).forEach(b => { inBundle[b.id] = Array.isArray(b.courses) ? b.courses : []; });
  const en = new Map(), add = (cid, u) => { if (!cid) return; if (!en.has(cid)) en.set(cid, new Set()); en.get(cid).add(u); };
  rows.forEach((r, i) => { if (!r || !r.cid) return; const u = r.user_id || ('guest' + i); if (r.kind === 'bundle') (inBundle[r.cid] || []).forEach(id => add(id, u)); else add(r.cid, u); });
  const cOf = {}; (Array.isArray(ses) ? ses : []).forEach(x => { cOf[x.id] = x.course_id; });
  const ra = new Map(); (Array.isArray(rv) ? rv : []).forEach(x => { const c = cOf[x.session_id]; const n = +x.rating; if (!c || !(n >= 1 && n <= 5)) return; const o = ra.get(c) || { sum: 0, n: 0 }; o.sum += n; o.n++; ra.set(c, o); });
  return { enrolled: en, rating: ra };
};
const withStats = (courses, st) => !st ? courses : courses.map(c => { const e = st.enrolled.get(c.id), r = st.rating.get(c.id); return Object.assign({}, c, { enrolled: e ? e.size : 0, reviews: r ? r.n : 0, rating: r ? Math.round(r.sum / r.n * 10) / 10 : 0 }); });

/* Pictures the admin uploaded are stored inside the record as base64 text, which made /api/catalog about 5 MB.
   The public catalog now carries a short address for each one instead (/api/public?thumb=<collection>.<id>&v=<hash>); the browser
   fetches the picture only when it is shown, and caches it. The record itself is not changed. */
const picHash = v => { let h = 5381; for (let i = 0; i < v.length; i++) h = ((h << 5) + h + v.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const slimPics = (list, coll) => (Array.isArray(list) ? list : []).map(x => {
  if (x && typeof x.thumb === 'string' && /^data:image\//.test(x.thumb) && /^[A-Za-z0-9_-]{1,80}$/.test(String(x.id || ''))) return Object.assign({}, x, { thumb: '/api/public?thumb=' + coll + '.' + x.id + '&v=' + picHash(x.thumb) });
  return x;
});

/* what the website may show to anyone */
const publicView = async () => {
  const k = await load();
  try { k.courses = withStats(k.courses, await courseStats(k.bundles)); } catch (e) { /* keep the saved numbers */ }
  /* seats left in every section (a section is a course record): class size minus the students who have paid */
  let tk = null; try { tk = await seatsTaken(k.bundles); } catch (e) { tk = null; }
  const left = c => { const cap = SEC.capacity(c); return Math.max(0, cap - (tk && tk.has(c.id) ? tk.get(c.id).size : 0)); };
  const kids = k.courses.filter(SEC.isSection), mains = k.courses.filter(c => !SEC.isSection(c));
  const byP = {}; kids.forEach(c => { (byP[c.parent] = byP[c.parent] || []).push(c); });
  const secOf = (c, no) => ({ id: c.id, no, days: c.days || [], time: c.time, slots: c.slots || null, slots2: c.slots2 || null, start: c.start || '', cap: SEC.capacity(c), left: tk ? left(c) : SEC.capacity(c), full: tk ? left(c) <= 0 : false });
  /* the lowest full price a student pays (for search-engine pages and cards); the checkout always prices again on the server */
  try { k.B.CTYPES.length = 0; k.ctypes.forEach(x => k.B.CTYPES.push(x)); } catch (e) { /* built-in types stay */ }
  const fromPrice = c => { try { const pr = k.B.pricingFor(c); const v = (c.formats || []).map(f => pr[f] && pr[f].fullD).filter(x => x > 0); return v.length ? Math.min.apply(null, v) : 0; } catch (e) { return 0; } };
  const out = mains.map(c => {
    const mine = (byP[c.id] || []).sort((a, b) => (a.secNo || 0) - (b.secNo || 0));
    const all = [c].concat(mine);
    const base = (Array.isArray(c.formats) && c.formats.includes('one')) ? c : Object.assign({}, c, { seats: tk ? left(c) : c.seats });
    /* the course card counts every section's students and reviews together */
    const en = all.reduce((n, x) => n + (+x.enrolled || 0), 0), rv = all.reduce((n, x) => n + (+x.reviews || 0), 0);
    const rt = rv ? Math.round(all.reduce((n, x) => n + (+x.rating || 0) * (+x.reviews || 0), 0) / rv * 10) / 10 : 0;
    return Object.assign({}, base, { fromPrice: fromPrice(c), enrolled: en, reviews: rv, rating: rt, secs: all.map((x, i) => secOf(x, i === 0 ? 1 : (x.secNo || i + 1))) });
  });
  /* mentors of the courses on sale, plus every mentor whose profile is complete (even without a course yet) */
  const t = await publicTeachers(out.map(c => c.teacher).concat(await completeMentorIds()), out);
  /* coupon codes are NOT sent to the browser: the checkout asks the server to check one typed code (couponCheck) */
  return { courses: slimPics(out.filter(c => t[c.teacher]), 'courses'), sections: slimPics(kids.filter(c => t[c.teacher]), 'courses'), teachers: Object.values(t).sort((a, b) => b.since - a.since), bundles: k.bundles, programs: slimPics(k.programs, 'programs'), ctypes: k.ctypes, subjects: slimPics(k.subjects, 'subjects') };
};

/* courses a student has PAID for, even when the course is switched off later, so "My courses" keeps working. { courses, teachers } */
const ownView = async (userId, sandboxOk, liveCourses) => {
  if (!UUID.test(userId || '')) return { courses: [], teachers: [] };
  const o = await SB.rest('orders?user_id=eq.' + userId + '&status=eq.SUCCESS' + (sandboxOk ? '' : '&sandbox=eq.false') + '&select=kind,cid');
  if (o === null) throw fail(503, 'DB_ERROR', 'Orders could not be read');
  const wantC = new Set(), wantB = new Set();
  o.forEach(r => { if (r.cid) (r.kind === 'bundle' ? wantB : wantC).add(r.cid); });
  if (!wantC.size && !wantB.size) return { courses: [], teachers: [] };
  const [all0, bundles] = await Promise.all([records('courses'), wantB.size ? records('bundles') : []]);
  const all = SEC.expandAll(all0);
  bundles.filter(b => wantB.has(b.id)).forEach(b => (b.courses || []).forEach(id => wantC.add(id)));
  const have = new Set(liveCourses.map(c => c.id));
  const mine = all.filter(c => wantC.has(c.id) && !have.has(c.id)).map(c => Object.assign({}, c, { off: true }));
  const t = await publicTeachers(mine.map(c => c.teacher), mine);
  /* notices for every course this student owns (live or off) — only their own courses' notices are ever sent */
  const owned = [...wantC].filter(x => /^[A-Za-z0-9_-]{1,80}$/.test(x || ''));
  let notices = [];
  if (owned.length) {
    const nr = await SB.rest('admin_records?collection=eq.course_notices&deleted_at=is.null&data->>cid=in.(' + owned.join(',') + ')&select=data&order=created_at.desc');
    if (nr) notices = nr.map(x => x.data).filter(x => x && x.title);
  }
  return { courses: mine, teachers: Object.values(t), notices };
};

module.exports = { picHash, courseStats, withStats, load, seatsTaken, seatQueue, seatCheck, HOLD_MIN, couponCheck, publicView, ownView, todayDhaka, fail, publicTeachers, YT, profileChecks, driveOk, completeMentorIds, isCadetMentor };
