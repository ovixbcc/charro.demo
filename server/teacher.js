/* The approved-teacher side of course creation.
   A teacher owns only the rows in admin_records collection "course_requests" whose data.tid is their own profile id.
   That is the SAME table and collection the admin panel already reads and writes (js/portal-admin.js: the "Awaiting
   approval" / "Draft courses" tables, F.cdec -> PX.publishCourse). So once a mentor submits a request here, the
   existing admin review page sees it, and approving it already creates the real "courses" record the normal way —
   nothing about the admin side needed to change.
   A teacher may only ever set status to 'draft' or 'review'; only admin (through /api/admin/data) may set
   'live' or 'rejected', or write liveId. Editing a live course is allowed and re-enters review (its liveId is
   preserved from the database so the admin's approval republishes onto the same live course). */
const SB = require('../api/_sb');
const TERMS = require('./terms');
const NET = require('./_net');
const K = require('./catalog');
const { check, ID } = require('../api/admin/_collections');
const SUBS = require('./subs');

const fail = (status, code) => Object.assign(new Error(code), { status, code });
const key = id => 'admin_records?collection=eq.course_requests&id=eq.' + id;
const stamp = userId => ({ updated_by: userId, updated_at: new Date().toISOString() });
const OWN_STATUS = ['draft', 'review'];

const myRequests = async tid => {
  const r = await SB.rest('admin_records?collection=eq.course_requests&deleted_at=is.null&data->>tid=eq.' + tid + '&select=id,data,version&order=created_at.desc');
  if (r === null) throw fail(503, 'DB_ERROR');
  return r;
};
const myCourses = async tid => {
  const r = await SB.rest('admin_records?collection=eq.courses&deleted_at=is.null&data->>teacher=eq.' + tid + '&select=id,data&order=created_at.desc');
  if (r === null) throw fail(503, 'DB_ERROR');
  return r;
};

/* a course_requests row the caller owns, fresh from the database (never trust a client-sent copy) */
const ownRow = async (userId, id) => {
  if (typeof id !== 'string' || !ID.test(id)) throw fail(400, 'BAD_BODY');
  const r = await SB.rest(key(id) + '&deleted_at=is.null&select=id,data,version');
  if (r === null) throw fail(503, 'DB_ERROR');
  if (!r.length) throw fail(404, 'NOT_FOUND');
  if (r[0].data.tid !== userId) throw fail(403, 'FORBIDDEN');
  return r[0];
};

/* a course sent for review needs a description of 50 to 250 words (formatting marks are not counted) */
const descWords = t => String(t == null ? '' : t).replace(/\*\*?/g, '').replace(/^\s*[-•]\s+/gm, '').trim().split(/\s+/).filter(Boolean).length;
const descOk = (raw, status) => { if (status !== 'review') return; const w = descWords(raw && raw.desc); if (w < 50 || w > 250) throw fail(400, 'BAD_DESC'); };
/* every course carries ALL of its public details, even as a draft: YouTube video, thumbnail, start date, description (50-250 words) and at least one content heading */
const needAll = raw => {
  const r = raw || {};
  if (!YT.test(String(r.video || '').trim())) throw fail(400, 'NEEDS_VIDEO');
  if (!String(r.thumb || '').trim()) throw fail(400, 'NEEDS_THUMB');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(r.start || '').trim())) throw fail(400, 'NEEDS_START');
  if (!Array.isArray(r.topics) || !r.topics.some(x => x && String(x.t || '').trim())) throw fail(400, 'NEEDS_TOPICS');
  descOk(r, 'review');
};
/* a course's extra subjects (beside the main one): ids only, never 'other', no repeats, at most two */
const moreSubs = raw => { const main = String((raw && raw.subject) || '');
  return (Array.isArray(raw && raw.subjectsMore) ? raw.subjectsMore : []).map(x => String(x || '').trim()).filter((x, i, a2) => x && x !== 'other' && x !== main && a2.indexOf(x) === i).slice(0, 2); };
const createOne = async (userId, raw, status) => {
  if (!OWN_STATUS.includes(status)) throw fail(400, 'BAD_STATUS');
  await requireReady(userId);   /* a new course needs the teacher onboarding finished */
  descOk(raw, status);
  needAll(raw);
  if (status === 'review') throw fail(400, 'NEEDS_DRAFT_FIRST');   /* the course's Drive link is added to Mentor's Content after the draft exists */
  const data = Object.assign({}, raw, { subjectsMore: moreSubs(raw), tid: userId, status, date: K.todayDhaka(), liveId: undefined, reason: undefined });
  const v = check('course_requests', data);
  if (!v.ok) throw fail(400, 'BAD_DATA');
  const r = await SB.write('POST', 'admin_records?select=version', Object.assign({ collection: 'course_requests', id: v.data.id, data: v.data }, stamp(userId)));
  if (!r.ok || !r.rows.length) throw fail(r.status === 409 ? 409 : 503, r.status === 409 ? 'CONFLICT' : 'DB_ERROR');
  return { id: v.data.id, version: r.rows[0].version, status };
};

const updateOne = async (userId, id, version, raw, status) => {
  if (!OWN_STATUS.includes(status)) throw fail(400, 'BAD_STATUS');
  descOk(raw, status);
  if (typeof version !== 'number' || version <= 0) throw fail(400, 'BAD_BODY');
  needAll(raw);
  const old = await ownRow(userId, id);
  if (old.version !== version) throw fail(409, 'CONFLICT');
  /* sending a NEW course (not an edit of a live one) for approval: onboarding done, the course's YouTube video and its Drive link in */
  if (status === 'review' && !old.data.liveId) {
    await requireReady(userId);
    if (!YT.test(String((raw && raw.video) || '').trim())) throw fail(400, 'NEEDS_VIDEO');
    const cont = await myContent(userId);
    if (!driveOk(((cont.courses || []).find(x => x.cid === id) || {}).url)) throw fail(400, 'NEEDS_DRIVE');
  }
  /* A teacher may edit their own live course: the edit re-enters review, and the admin's approval republishes it
     onto the same live course (its liveId is preserved from the database, never taken from the browser). The live
     course keeps showing its current content until the admin approves the change. */
  const date = status === 'review' && old.data.status !== 'review' ? K.todayDhaka() : old.data.date;
  const data = Object.assign({}, raw, { subjectsMore: moreSubs(raw), id, tid: userId, status, date, liveId: old.data.liveId, reason: undefined });
  const v = check('course_requests', data);
  if (!v.ok) throw fail(400, 'BAD_DATA');
  const r = await SB.write('PATCH', key(id) + '&version=eq.' + version + '&deleted_at=is.null&select=version', Object.assign({ data: v.data, version: version + 1 }, stamp(userId)));
  if (!r.ok) throw fail(503, 'DB_ERROR');
  if (!r.rows.length) throw fail(409, 'CONFLICT');
  return { id, version: r.rows[0].version, status };
};

const withdrawOne = async (userId, id, version) => {
  if (typeof version !== 'number' || version <= 0) throw fail(400, 'BAD_BODY');
  const old = await ownRow(userId, id);
  if (old.version !== version) throw fail(409, 'CONFLICT');
  if (old.data.status !== 'review') throw fail(409, 'NOT_IN_REVIEW');
  const data = Object.assign({}, old.data, { status: 'draft' });
  const v = check('course_requests', data);
  if (!v.ok) throw fail(400, 'BAD_DATA');
  const r = await SB.write('PATCH', key(id) + '&version=eq.' + version + '&deleted_at=is.null&select=version', Object.assign({ data: v.data, version: version + 1 }, stamp(userId)));
  if (!r.ok) throw fail(503, 'DB_ERROR');
  if (!r.rows.length) throw fail(409, 'CONFLICT');
  return { id, version: r.rows[0].version, status: 'draft' };
};

const deleteOne = async (userId, id, version) => {
  if (typeof version !== 'number' || version <= 0) throw fail(400, 'BAD_BODY');
  const old = await ownRow(userId, id);
  if (old.version !== version) throw fail(409, 'CONFLICT');
  if (old.data.liveId) throw fail(409, 'NOT_DELETABLE');   /* backs a live course — edit it instead of deleting */
  if (!['draft', 'rejected'].includes(old.data.status)) throw fail(409, 'NOT_DELETABLE');
  const r = await SB.write('PATCH', key(id) + '&version=eq.' + version + '&deleted_at=is.null&select=version', Object.assign({ deleted_at: new Date().toISOString(), version: version + 1 }, stamp(userId)));
  if (!r.ok) throw fail(503, 'DB_ERROR');
  if (!r.rows.length) throw fail(409, 'CONFLICT');
  return { id, version: r.rows[0].version };
};

/* the teacher's own public profile bits (intro video + bio), kept on their approved teacher_applications row */
/* The company's share of a course sale, as a percentage, used when the admin has saved no number and set
   no rate for the teacher. A teacher therefore keeps 100 - DEFAULT_SHARE. Having a default here is what stops
   a payout request from failing with NO_SHARE on a fresh install. */
const DEFAULT_SHARE = 35;
const YT = /^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i;   /* m.youtube.com is what a phone's Share button gives */
const myProfile = async userId => {
  const COLS = 'video_url,bio,created_at,institution,dept,year,district,status,subjects,programs,formats,experience_years,ref,files';
  const COLS2 = COLS + ',institution2';
  /* versions / subjects_other arrive with a later migration: ask for them, and fall back if that SQL is not applied yet */
  let r = await SB.rest('teacher_applications?user_id=eq.' + userId + '&review_status=eq.approved&select=' + COLS2 + ',versions,subjects_other&order=created_at.desc&limit=1');
  if (r === null) r = await SB.rest('teacher_applications?user_id=eq.' + userId + '&review_status=eq.approved&select=' + COLS + ',versions,subjects_other&order=created_at.desc&limit=1');
  if (r === null) r = await SB.rest('teacher_applications?user_id=eq.' + userId + '&review_status=eq.approved&select=' + COLS + '&order=created_at.desc&limit=1');
  if (r === null) throw fail(503, 'DB_ERROR');
  const a = r[0] || {};
  /* the facts below come from the approved application: shown on the profile page, read-only (changing them would
     undo what the admin actually approved — a teacher asks Support instead). */
  return { video: a.video_url || '', bio: a.bio || '',
    institution: [a.institution, a.institution2].filter(Boolean).join(' · '), dept: a.dept || '', year: a.year || '', district: a.district || '', status: a.status || '',
    subjects: Array.isArray(a.subjects) ? a.subjects : [], programs: Array.isArray(a.programs) ? a.programs : [], formats: Array.isArray(a.formats) ? a.formats : [], versions: Array.isArray(a.versions) ? a.versions : [], subjectsOther: a.subjects_other || '',
    experience: a.experience_years == null ? null : Number(a.experience_years), ref: a.ref || '', appliedAt: a.created_at || '',
    /* which documents are on file (type, name, size) - never the storage path */
    files: (Array.isArray(a.files) ? a.files : []).map(f => ({ key: String((f && f.key) || ''), name: String((f && f.name) || ''), size: Number(f && f.size) || 0 })) };
};
const updateProfile = async (userId, d) => {
  const video = typeof d.video === 'string' ? d.video.trim().slice(0, 300) : '';
  if (video && !YT.test(video)) throw fail(400, 'BAD_VIDEO');
  const bio = typeof d.bio === 'string' ? d.bio.trim().slice(0, 3000) : '';
  if (bio && bio.length < 10) throw fail(400, 'BAD_BIO');
  const patch = { video_url: video }; if (bio) patch.bio = bio;
  const r = await SB.write('PATCH', 'teacher_applications?user_id=eq.' + userId + '&review_status=eq.approved&select=user_id', patch);
  if (!r.ok) throw fail(503, 'DB_ERROR');
  if (!r.rows.length) throw fail(404, 'NO_APPLICATION');
  return { video, bio };
};

/* a teacher's own coupons (they created). Each starts 'pending' and inactive until an admin approves it. */
const CODE = /^[A-Z0-9_-]{2,30}$/;
const myCoupons = async tid => {
  const r = await SB.rest('admin_records?collection=eq.coupons&deleted_at=is.null&data->>by=eq.' + tid + '&select=id,data&order=created_at.desc');
  if (r === null) throw fail(503, 'DB_ERROR');
  return r.map(x => x.data);
};
/* a teacher may create a coupon only for their OWN course (a specific course id they own, or all of their courses
   via "t:<their id>"). It is saved inactive and pending; the price engine ignores it until an admin approves it. */
const createCoupon = async (userId, raw) => {
  const code = String((raw && raw.code) || '').trim().toUpperCase();
  if (!CODE.test(code)) throw fail(400, 'BAD_CODE');
  const type = raw.type === 'flat' ? 'flat' : 'pct';
  const v = Math.round(Number(raw.v) || 0);
  if (!(v > 0) || (type === 'pct' && v > 100)) throw fail(400, 'BAD_VALUE');
  const limit = Math.max(1, Math.min(1e7, Math.round(Number(raw.limit) || 50)));
  const expiry = String(raw.expiry || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(expiry) || expiry < K.todayDhaka()) throw fail(400, 'BAD_EXPIRY');
  const scope = String((raw && raw.scope) || '').trim();
  const mine = await myCourses(userId), ids = new Set(mine.map(c => c.id));
  if (!(scope === 't:' + userId || ids.has(scope))) throw fail(403, 'BAD_SCOPE');   /* only their own course(s) */
  const data = { id: code, code, type, v, scope, by: userId, active: false, uses: 0, limit, expiry, status: 'pending' };
  const chk = check('coupons', data);
  if (!chk.ok) throw fail(400, 'BAD_DATA');
  const r = await SB.write('POST', 'admin_records?select=version', Object.assign({ collection: 'coupons', id: code, data: chk.data }, stamp(userId)));
  if (!r.ok || !r.rows.length) throw fail(r.status === 409 ? 409 : 503, r.status === 409 ? 'CODE_EXISTS' : 'DB_ERROR');
  return { id: code, status: 'pending' };
};

/* ---------- the teacher's own payout account (bank / mobile wallet) ----------
   Stored in admin_records collection "teacher_payouts", one row per teacher (id = their user id). The teacher is the
   only writer of their own account; admins read it on the payouts page to know where to send the money. */
const PKEY = tid => 'admin_records?collection=eq.teacher_payouts&id=eq.' + tid;
const myPayout = async tid => {
  const r = await SB.rest(PKEY(tid) + '&deleted_at=is.null&select=data');
  if (r === null) throw fail(503, 'DB_ERROR');
  return r.length ? r[0].data : null;
};
const savePayout = async (tid, raw) => {
  const method = raw && raw.method === 'bank' ? 'bank' : 'mobile';
  const s = (k, n) => String((raw && raw[k]) || '').trim().slice(0, n);
  const data = method === 'bank'
    ? { id: tid, tid, method, accName: s('accName', 120), accNo: s('accNo', 60), bankName: s('bankName', 120), branch: s('branch', 120), routing: s('routing', 20), walletType: '', walletNo: '' }
    : { id: tid, tid, method, accName: '', accNo: '', bankName: '', branch: '', routing: '', walletType: ['bkash', 'nagad', 'rocket', 'upay', 'gpay'].includes(raw && raw.walletType) ? raw.walletType : 'bkash', walletNo: s('walletNo', 40) };
  if (method === 'bank' && !(data.accName && data.accNo && data.bankName)) throw fail(400, 'BAD_DATA');
  if (method === 'mobile' && !/^01[3-9]\d{8}$/.test(data.walletNo)) throw fail(400, 'BAD_WALLET');   /* wallet number follows the mobile-number rule */
  const v = check('teacher_payouts', data);
  if (!v.ok) throw fail(400, 'BAD_DATA');
  const ex = await SB.rest(PKEY(tid) + '&select=version,deleted_at');
  if (ex === null) throw fail(503, 'DB_ERROR');
  if (ex.length) {
    const r = await SB.write('PATCH', PKEY(tid) + '&version=eq.' + ex[0].version + '&select=version', Object.assign({ data: v.data, deleted_at: null, version: ex[0].version + 1 }, stamp(tid)));
    if (!r.ok) throw fail(503, 'DB_ERROR');
    if (!r.rows.length) throw fail(409, 'CONFLICT');
    return { ok: true };
  }
  const r = await SB.write('POST', 'admin_records?select=version', Object.assign({ collection: 'teacher_payouts', id: tid, data: v.data }, stamp(tid)));
  if (!r.ok || !r.rows.length) throw fail(r.status === 409 ? 409 : 503, r.status === 409 ? 'CONFLICT' : 'DB_ERROR');
  return { ok: true };
};

/* ---------- the teacher's own payout requests ----------
   Stored in admin_records collection "payout_requests". The teacher creates one (pending); only an admin may change its
   status (approve -> records a payout + marks it paid with a reference, or reject) through /api/admin. */
const myPayoutReqs = async tid => {
  const r = await SB.rest('admin_records?collection=eq.payout_requests&deleted_at=is.null&data->>tid=eq.' + tid + '&select=data&order=created_at.desc');
  if (r === null) throw fail(503, 'DB_ERROR');
  return r.map(x => x.data);
};
/* the teacher's recorded (paid) payouts — both admin-created and from their own approved requests — so the mentor
   panel shows the same records as the admin panel (same status, method, reference, note). */
const myPayouts = async tid => {
  const r = await SB.rest('admin_records?collection=eq.payouts&deleted_at=is.null&data->>tid=eq.' + encodeURIComponent(tid) + '&select=data&order=created_at.desc');
  if (r === null) throw fail(503, 'DB_ERROR');
  return r.map(x => x.data);
};
/* How much of their course earnings this teacher may still ask for: what they earned, minus what the admin has
   already paid, minus the requests still waiting. Referral cash-outs are counted on their own balance
   (server/referral.js) and are left out of this one, so the two cannot be spent twice. */
const payableNow = async tid => {
  const courses = await myCourses(tid);
  const st = await myStats(tid, courses);
  if (st.earned == null) throw fail(409, 'NO_SHARE');   /* only if the sales themselves could not be read */
  const reqs = await myPayoutReqs(tid);
  const waiting = reqs.filter(x => x && x.status === 'pending' && !(typeof x.note === 'string' && x.note.indexOf('[REF]') === 0)).reduce((a, x) => a + (+x.amount || 0), 0);
  return Math.max(0, Math.round(st.earned - st.paid - waiting));
};

/* One ledger of course earnings for a teacher: the SAME numbers the teacher portal shows. The admin pages and the
   "never pay more than earned" lock in server/admin/data.js use this and nothing else. */
const ledger = async tid => {
  const st = await myStats(tid);
  if (st.earned == null) throw fail(503, 'NO_BALANCE');
  return { earned: st.earned, paid: st.paid, due: st.due, over: st.over || 0, sharePct: st.sharePct };
};

const createPayoutReq = async (tid, tname, raw, opts) => {
  const amount = Math.round(Number(raw && raw.amount) || 0);
  if (!(amount > 0) || amount > 1e7) throw fail(400, 'BAD_AMOUNT');
  const acc = await myPayout(tid);
  if (!acc) throw fail(400, 'NO_ACCOUNT');   /* must save a payout account before requesting */
  /* a teacher cannot ask for more than they have actually earned (a referral cash-out is checked on its own balance) */
  if (!(opts && opts.skipBalance)) {
    const left = await payableNow(tid);
    if (amount > left) { const e = fail(400, 'OVER_BALANCE'); e.available = left; throw e; }
  }
  const note = String((raw && raw.note) || '').trim().slice(0, 500);
  const id = 'pr' + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36);
  const data = { id, tid, name: String(tname || '').slice(0, 200) || tid, amount, note, status: 'pending', ref: '', date: K.todayDhaka(), decidedAt: '' };
  const v = check('payout_requests', data);
  if (!v.ok) throw fail(400, 'BAD_DATA');
  const r = await SB.write('POST', 'admin_records?select=version', Object.assign({ collection: 'payout_requests', id, data: v.data }, stamp(tid)));
  if (!r.ok || !r.rows.length) throw fail(r.status === 409 ? 409 : 503, r.status === 409 ? 'CONFLICT' : 'DB_ERROR');
  return { id, status: 'pending' };
};

/* ---------- the teacher's own public profile ("web profile") ----------
   Everything the website shows about a teacher beyond their approved application: qualifications, work and
   teaching experience, certifications, co-curricular activities, interests, hobbies and specialities. The teacher
   edits this freely. The KYC facts (name on file, photo, ID, phone, e-mail, institution) are NOT here: they come
   from the approved application and cannot be changed from the browser. Stored in admin_records as "teacher_web",
   one record per teacher, so no database change is needed. */
const WKEY = tid => 'admin_records?collection=eq.teacher_web&id=eq.' + encodeURIComponent(tid);
const SOCIAL = require('./social');
const EMPTY_WEB = { tagline: '', edu: [], work: [], teach: [], certs: [], co: [], interests: [], hobbies: [], special: [], social: {} };
const myWeb = async tid => {
  const r = await SB.rest(WKEY(tid) + '&deleted_at=is.null&select=data,version');
  if (r === null) return Object.assign({ version: 0 }, EMPTY_WEB);   /* never block the profile page on this */
  if (!r.length) return Object.assign({ version: 0 }, EMPTY_WEB);
  return Object.assign({}, EMPTY_WEB, r[0].data, { version: r[0].version });
};
const saveWeb = async (tid, raw) => {
  const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, n);
  const rows = (v, withDetail) => (Array.isArray(v) ? v : []).slice(0, 20)
    .map(x => { const o = { t: txt(x && x.t, 160), o: txt(x && x.o, 160), y: txt(x && x.y, 60) }; if (withDetail) o.d = txt(x && x.d, 400); return o; })
    .filter(x => x.t);
  const words = (v, n, max) => (Array.isArray(v) ? v : []).slice(0, max).map(x => txt(x, n)).filter(Boolean);
  const data = { id: tid, tagline: txt(raw && raw.tagline, 160),
    edu: rows(raw && raw.edu, true), work: rows(raw && raw.work, true), teach: rows(raw && raw.teach, true),
    certs: (Array.isArray(raw && raw.certs) ? raw.certs : []).slice(0, 30).map(x => ({ t: txt(x && x.t, 160), o: txt(x && x.o, 160), y: txt(x && x.y, 60) })).filter(x => x.t),
    co: words(raw && raw.co, 160, 30), interests: words(raw && raw.interests, 80, 30),
    hobbies: words(raw && raw.hobbies, 80, 30), special: words(raw && raw.special, 120, 30),
    social: SOCIAL.clean(raw && raw.social) };
  if (SOCIAL.bad(raw && raw.social).length) throw fail(400, 'BAD_SOCIAL');
  const v = check('teacher_web', data); if (!v.ok) throw fail(400, 'BAD_DATA');
  const cur = await SB.rest(WKEY(tid) + '&select=id,version,deleted_at');
  if (cur === null) throw fail(503, 'DB_ERROR');
  if (cur.length) {
    const w = await SB.write('PATCH', WKEY(tid) + '&version=eq.' + cur[0].version + '&select=version', Object.assign({ data: v.data, deleted_at: null, version: cur[0].version + 1 }, stamp(tid)));
    if (!w.ok) throw fail(503, 'DB_ERROR');
    if (!w.rows.length) throw fail(409, 'CONFLICT');
    return { saved: true, version: w.rows[0].version };
  }
  const w = await SB.write('POST', 'admin_records?select=version', Object.assign({ collection: 'teacher_web', id: tid, data: v.data }, stamp(tid)));
  if (!w.ok || !w.rows.length) throw fail(w.status === 409 ? 409 : 503, w.status === 409 ? 'CONFLICT' : 'DB_ERROR');
  return { saved: true, version: w.rows[0].version };
};

/* ---------- teacher onboarding: private Google Drive links + "profile ready" ----------
   Mentor's Content holds ONLY Google Drive links (the mentor's own intro video and one per course). It is stored as
   admin_records "teacher_content" (id = the teacher's account id), read by admins, and is NEVER put into any public
   payload (server/catalog.js does not read it). The YouTube links are the public ones: the web profile video and the
   course video. A teacher is "ready" when the profile is complete AND they pressed Submit; only then can they
   create a new course or add a new section (courses and sections that are already live are not touched). */
const DRIVE = /^https:\/\/(drive|docs)\.google\.com\/[^\s"'<>`]{4,380}$/i;
const driveOk = u => typeof u === 'string' && DRIVE.test(u.trim());
const CKEY = tid => 'admin_records?collection=eq.teacher_content&id=eq.' + encodeURIComponent(tid);
const myContent = async tid => {
  const r = await SB.rest(CKEY(tid) + '&deleted_at=is.null&select=data,version');
  if (r === null || !r.length) return { version: 0, intro: '', courses: [], submitted: false };
  return Object.assign({ intro: '', courses: [], submitted: false }, r[0].data, { version: r[0].version });
};
const writeContent = async (tid, data) => {
  const v = check('teacher_content', Object.assign({ id: tid }, data)); if (!v.ok) throw fail(400, 'BAD_DATA');
  const cur = await SB.rest(CKEY(tid) + '&select=id,version,deleted_at');
  if (cur === null) throw fail(503, 'DB_ERROR');
  if (cur.length) {
    const w = await SB.write('PATCH', CKEY(tid) + '&version=eq.' + cur[0].version + '&select=version', Object.assign({ data: v.data, deleted_at: null, version: cur[0].version + 1 }, stamp(tid)));
    if (!w.ok) throw fail(503, 'DB_ERROR');
    if (!w.rows.length) throw fail(409, 'CONFLICT');
    return { version: w.rows[0].version };
  }
  const w = await SB.write('POST', 'admin_records?select=version', Object.assign({ collection: 'teacher_content', id: tid, data: v.data }, stamp(tid)));
  if (!w.ok || !w.rows.length) throw fail(w.status === 409 ? 409 : 503, w.status === 409 ? 'CONFLICT' : 'DB_ERROR');
  return { version: w.rows[0].version };
};
const saveContent = async (tid, raw) => {
  const cur = await myContent(tid);
  const intro = String((raw && raw.intro) || '').trim();
  if (intro && !driveOk(intro)) throw fail(400, 'BAD_LINK');
  const own = new Set([].concat((await myCourses(tid)).map(c => c.id), (await myRequests(tid)).map(c => c.id)));
  const courses = [];
  (Array.isArray(raw && raw.courses) ? raw.courses : []).slice(0, 100).forEach(x => {
    const cid = String((x && x.cid) || ''), url = String((x && x.url) || '').trim();
    if (!own.has(cid)) throw fail(403, 'BAD_SCOPE');
    if (!url) return;
    if (!driveOk(url)) throw fail(400, 'BAD_LINK');
    courses.push({ cid, url });
  });
  const w = await writeContent(tid, { intro, courses, submitted: !!cur.submitted, submittedAt: cur.submittedAt || '' });
  return { saved: true, version: w.version };
};
const onboarding = async tid => {
  const [prof, web, cont] = await Promise.all([myProfile(tid), myWeb(tid), myContent(tid)]);
  const checks = { video: YT.test(String(prof.video || '').trim()), bio: String(prof.bio || '').trim().length >= 10, headline: !!String(web.tagline || '').trim(), edu: (web.edu || []).length >= 1, drive: driveOk(cont.intro) };
  const complete = Object.keys(checks).every(k => checks[k]);
  return { checks, complete, submitted: !!cont.submitted, ready: complete && !!cont.submitted };
};
const submitOnboarding = async tid => {
  const o = await onboarding(tid);
  if (!o.complete) { const e = fail(400, 'INCOMPLETE'); e.checks = o.checks; throw e; }
  const cur = await myContent(tid);
  await writeContent(tid, { intro: cur.intro || '', courses: cur.courses || [], submitted: true, submittedAt: K.todayDhaka() });
  return { submitted: true };
};
const requireReady = async tid => { const o = await onboarding(tid); if (!o.ready) throw fail(403, 'ONBOARD_REQUIRED'); };

/* ---------- course notices (a teacher publishes a notice for one of their courses) ----------
   Stored in admin_records collection "course_notices". Enrolled students receive them through the catalog's
   "mine" payload (server/catalog.js ownView), so only a student who paid for the course sees its notices. */
const myNotices = async tid => {
  const r = await SB.rest('admin_records?collection=eq.course_notices&deleted_at=is.null&data->>tid=eq.' + tid + '&select=id,data,version&order=created_at.desc');
  if (r === null) throw fail(503, 'DB_ERROR');
  return r.map(x => Object.assign({ version: x.version }, x.data));
};
const createNotice = async (tid, raw) => {
  const cid = String((raw && raw.cid) || '').trim();
  if (!ID.test(cid)) throw fail(400, 'BAD_BODY');
  const mine = await myCourses(tid); if (!mine.some(c => c.id === cid)) throw fail(403, 'BAD_SCOPE');   /* only their own course */
  const title = String((raw && raw.title) || '').trim().slice(0, 200);
  const body = String((raw && raw.body) || '').trim().slice(0, 5000);
  if (!title || !body) throw fail(400, 'BAD_DATA');
  const id = 'nt' + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36);
  const data = { id, cid, tid, title, body, date: K.todayDhaka() };
  if (raw && raw.file) data.file = require('./course').fileOf(cid, raw.file);   /* an optional attachment, already uploaded under this course */
  const v = check('course_notices', data); if (!v.ok) throw fail(400, 'BAD_DATA');
  const r = await SB.write('POST', 'admin_records?select=version', Object.assign({ collection: 'course_notices', id, data: v.data }, stamp(tid)));
  if (!r.ok || !r.rows.length) throw fail(r.status === 409 ? 409 : 503, r.status === 409 ? 'CONFLICT' : 'DB_ERROR');
  return { id };
};
const deleteNotice = async (tid, id) => {
  if (typeof id !== 'string' || !ID.test(id)) throw fail(400, 'BAD_BODY');
  const r = await SB.rest('admin_records?collection=eq.course_notices&id=eq.' + id + '&deleted_at=is.null&select=id,data,version');
  if (r === null) throw fail(503, 'DB_ERROR'); if (!r.length) throw fail(404, 'NOT_FOUND');
  if (r[0].data.tid !== tid) throw fail(403, 'FORBIDDEN');
  const w = await SB.write('PATCH', 'admin_records?collection=eq.course_notices&id=eq.' + id + '&version=eq.' + r[0].version + '&deleted_at=is.null&select=version', Object.assign({ deleted_at: new Date().toISOString(), version: r[0].version + 1 }, stamp(tid)));
  if (!w.ok) throw fail(503, 'DB_ERROR'); if (!w.rows.length) throw fail(409, 'CONFLICT');
  return { id };
};

/* ---------- the teacher's own numbers for the dashboard ----------
   Sales = successful payments for the teacher's own courses (the live site never counts a sandbox payment).
   The teacher's share is what is left after the company share: a rate set for this mentor wins, then the rate
   saved in admin Settings, then DEFAULT_SHARE. Paid = payouts the admin has recorded (not voided). */
const myStats = async (tid, courses) => {
  const live = String(process.env.VERCEL_ENV || '').trim() === 'production';
  if (!Array.isArray(courses)) courses = await myCourses(tid);
  const ids = courses.map(c => c.id).filter(x => ID.test(x || ''));
  const out = { courses: courses.length, liveCourses: courses.filter(c => c.data && c.data.state !== 'off').length, students: 0, enrollments: 0, sales: 0, salesMonth: 0, orders: 0, sharePct: null, earned: null, paid: 0, due: null, requested: 0, perCourse: [] };
  const [payouts, preqs, st, tf, tg] = await Promise.all([myPayouts(tid), myPayoutReqs(tid),
    SB.rest('admin_records?collection=eq.settings&id=eq.general&deleted_at=is.null&select=data&limit=1'),
    SB.rest('admin_records?collection=eq.teacher_flags&id=eq.' + encodeURIComponent(tid) + '&deleted_at=is.null&select=data&limit=1'),
    SB.rest('admin_records?collection=eq.teacher_groups&deleted_at=is.null&select=data&limit=500')]);
  /* A referral cash-out is paid through the same payout record, but it spends the teacher's referral balance, not the
     course earnings: it must never count as "paid" against course earnings. */
  const refReq = new Set(preqs.filter(x => x && typeof x.note === 'string' && x.note.indexOf('[REF]') === 0).map(x => x.id));
  out.paid = payouts.filter(x => x && !x.voided && !(x.reqId && refReq.has(x.reqId))).reduce((a, x) => a + (+x.amount || 0), 0);
  out.requested = preqs.filter(x => x && x.status === 'pending').reduce((a, x) => a + (+x.amount || 0), 0);
  /* The company's share of a sale. Three steps, in order:
       1. a rate the admin set for THIS teacher (Mentors CRM) — it used to be saved and then ignored,
          so the admin panel promised a custom rate that never reached the teacher's own earnings;
       2. the rate saved in admin Settings;
       3. DEFAULT_SHARE, so a payout is never blocked just because nobody has saved a number yet.
     out.shareFrom says which of the three applies, and the portal shows it. */
  out.shareFrom = 'default';
  if (Array.isArray(st) && st[0] && st[0].data && isFinite(+st[0].data.share)) { out.sharePct = +st[0].data.share; out.shareFrom = 'settings'; }
  const own = Array.isArray(tf) && tf[0] && tf[0].data ? tf[0].data.share : null;
  if (own != null && isFinite(+own) && +own >= 0 && +own <= 100) { out.sharePct = +own; out.shareFrom = 'teacher'; }
  if (out.sharePct == null) out.sharePct = DEFAULT_SHARE;
  /* A payment term set for the mentor's group (Mentors CRM > Groups & payment terms) decides the split payment by payment,
     unless a rate was set for this mentor alone. server/terms.js holds the rules; every payment is collected in `pays`. */
  const ownPct = out.shareFrom === 'teacher' ? out.sharePct : null;
  const baseDoc = Array.isArray(st) && st[0] && st[0].data && isFinite(+st[0].data.share) ? +st[0].data.share : DEFAULT_SHARE;
  const group = ownPct == null ? TERMS.groupOf(tg, tid) : null, pays = [];
  if (ids.length) {
    const rows = await NET.rest('orders?status=eq.SUCCESS' + (live ? '&sandbox=eq.false' : '') + '&cid=in.(' + ids.map(encodeURIComponent).join(',') + ')&select=cid,amount,user_id,created_at,kind,plan,fmt,order_id&limit=5000');
    if (rows === null) throw fail(503, 'DB_ERROR');
    const month = K.todayDhaka().slice(0, 7), stu = new Set(), per = {};
    rows.forEach(o => {
      const a = Number(o.amount) || 0, d = new Date(Date.parse(o.created_at) + 6 * 3600000).toISOString().slice(0, 7);
      out.sales += a; out.orders++; if (d === month) out.salesMonth += a;
      pays.push({ cid: o.cid, amount: a, user: o.user_id || '', at: o.created_at });
      if (o.user_id) stu.add(o.user_id);
      const pc = per[o.cid] || (per[o.cid] = { cid: o.cid, sales: 0, students: new Set() }); pc.sales += a; if (o.user_id) pc.students.add(o.user_id);
    });
    out.students = stu.size;
    out.perCourse = courses.map(c => { const pc = per[c.id]; return { cid: c.id, title: c.data.title || '', state: c.data.state || 'live', students: pc ? pc.students.size : 0, sales: pc ? Math.round(pc.sales) : 0 }; });
    out.enrollments = out.perCourse.reduce((a, x) => a + x.students, 0);

    /* Every payment, so the teacher can see who paid for what, on which basis, and how much. First names
       only — a teacher has no business with a student's full name, e-mail or phone number. */
    const uids = [...new Set(rows.map(o => o.user_id).filter(Boolean))].slice(0, 400);
    const nm = {};
    for (let i = 0; i < uids.length; i += 100) {
      const pr = await SB.rest('profiles?id=in.(' + uids.slice(i, i + 100).map(encodeURIComponent).join(',') + ')&select=id,full_name');
      (Array.isArray(pr) ? pr : []).forEach(x => { nm[x.id] = String(x.full_name || '').trim().split(/\s+/)[0] || ''; });
    }
    const tt = {}; courses.forEach(c => { tt[c.id] = (c.data && c.data.title) || ''; });
    out.payments = rows.slice().sort((x, y) => String(y.created_at).localeCompare(String(x.created_at))).slice(0, 300)
      .map(o => ({ at: String(o.created_at || '').slice(0, 10), cid: o.cid, course: tt[o.cid] || o.cid,
        name: nm[o.user_id] || '',
        /* the basis they bought on: one-to-one or group, paid in full or by instalment */
        fmt: o.fmt === 'one' ? 'one' : 'group', plan: (o.kind === 'sub' || o.plan === 'month') ? 'month' : 'full',
        amount: Math.round(Number(o.amount) || 0), ref: String(o.order_id || '') }));
  }
  /* Money the platform confirmed outside the gateway (admin "manual payments") for this teacher's courses is a sale too:
     without it a teacher whose students paid by hand could never be paid. Cancelled / pending entries and test orders do not count. */
  out.manual = 0;
  if (ids.length) {
    const mp = await SB.rest('admin_records?collection=eq.manual_payments&deleted_at=is.null&select=data&limit=5000');
    if (mp === null) throw fail(503, 'DB_ERROR');
    mp.forEach(x => { const d = x && x.data; if (d && d.status === 'confirmed' && ids.includes(d.cid)) { const a = Number(d.amount) || 0; out.manual += a; out.sales += a;
      pays.push({ cid: d.cid, amount: a, user: d.uid || d.sid ? 'm:' + (d.uid || d.sid) : '', at: String(d.date || '') });
      if (String(d.date || '').slice(0, 7) === K.todayDhaka().slice(0, 7)) out.salesMonth += a;
      const pc = out.perCourse.find(y => y.cid === d.cid); if (pc) pc.sales += a; } });
  }
  out.sales = Math.round(out.sales); out.salesMonth = Math.round(out.salesMonth);
  out.company = null;
  if (out.sharePct != null) {
    if (TERMS.usable(group)) {
      /* a group term: split each payment by its rule, then add up (rounded once, so the two sides always add up to the sales) */
      const parts = TERMS.split({ payments: pays, courses, group, own: null, base: baseDoc });
      const fee = parts.reduce((a, p) => a + p.fee, 0), perFee = {};
      parts.forEach(p => { perFee[p.cid] = (perFee[p.cid] || 0) + p.fee; });
      out.company = Math.min(out.sales, Math.round(fee)); out.earned = out.sales - out.company;
      out.perCourse = out.perCourse.map(x => { const c = Math.min(x.sales, Math.round(perFee[x.cid] || 0)); return Object.assign({}, x, { earned: x.sales - c, company: c }); });
      /* shown to the mentor: the term in words, and the share it has come to so far */
      out.shareFrom = 'group'; out.term = { kind: group.kind, from: group.from || '', text: TERMS.describe(group) };
      out.sharePct = out.sales ? Math.round(out.company / out.sales * 1000) / 10 : out.sharePct;
    } else {
      out.earned = Math.round(out.sales * (100 - out.sharePct) / 100);
      out.company = out.sales - out.earned;                /* the platform's share, so the split adds up exactly */
      /* the same split on each course, from that course's own sales */
      out.perCourse = out.perCourse.map(x => { const e = Math.round(x.sales * (100 - out.sharePct) / 100); return Object.assign({}, x, { earned: e, company: x.sales - e }); });
    }
    out.due = Math.max(0, out.earned - out.paid);
    out.over = Math.max(0, out.paid - out.earned);   /* paid more than earned: shown as "over-paid", never hidden */
  }

  /* Students paying monthly whose classes stop unless they pay. Worked out by the same rule as the student's
     own lock (server/subs.js oneState), so the teacher's page and the lock can never disagree. */
  out.atRisk = [];
  try {
    const st2 = await SUBS.stateForCourses(courses.map(c => c.id));
    const uid2 = [...new Set(st2.map(x => x.student_id))].slice(0, 300);
    const nm2 = {};
    for (let i = 0; i < uid2.length; i += 100) {
      const pr = await SB.rest('profiles?id=in.(' + uid2.slice(i, i + 100).map(encodeURIComponent).join(',') + ')&select=id,full_name');
      (Array.isArray(pr) ? pr : []).forEach(x => { nm2[x.id] = String(x.full_name || '').trim().split(/\s+/)[0] || ''; });
    }
    const tt2 = {}; courses.forEach(c => { tt2[c.id] = (c.data && c.data.title) || ''; });
    out.atRisk = st2.filter(x => !x.done && (x.locked || x.nextDue))
      .map(x => ({ name: nm2[x.student_id] || '', cid: x.cid, course: tt2[x.cid] || x.cid,
        paid: x.paid, total: x.total, amount: x.amount, nextDue: x.nextDue, graceTo: x.graceTo,
        daysLate: x.daysLate, locked: !!x.locked, blocked: !!x.blocked }))
      .sort((a, b) => (b.locked - a.locked) || String(a.nextDue).localeCompare(String(b.nextDue)))
      .slice(0, 100);
  } catch (e) { /* the earnings page still works without it */ }
  return out;
};

module.exports = { ledger, myContent, saveContent, onboarding, submitOnboarding, requireReady, driveOk, myWeb, saveWeb, payableNow, myStats, myRequests, myCourses, myProfile, updateProfile, myCoupons, createCoupon, createOne, updateOne, withdrawOne, deleteOne, myPayout, savePayout, myPayoutReqs, myPayouts, createPayoutReq, myNotices, createNotice, deleteNotice, fail };
