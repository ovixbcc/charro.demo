/* GET  /api/me  (Authorization: Bearer <access token>)  ->  { ok, id, email, role, level, name, phone }
   GET  /api/me?inbox=tickets                            ->  { ok, tickets:[...] }   (the signed-in user's support tickets)
   GET  /api/me?sessions                                 ->  { ok, sessions:[...] }  the student's class schedule (review-gate applied)
   POST /api/me  { op:'profile', name, phone }           ->  save the user's own display name + phone (after Google sign-in)
   POST /api/me  { op:'review', session_id, rating, text}->  the student's review of a class (unlocks the next class)
   POST /api/me  { op:'ticket', data:{subject,cat,msg} } ->  open a support ticket
   POST /api/me  { op:'ticketreply', id, text }          ->  reply to the user's own ticket
   The browser uses the role only to decide which portal to open; every protected API re-checks the role itself (api/_auth.js).
   Support tickets are scoped to the signed-in user: a user only ever reads or writes their own (server/support.js). */
const { identify } = require('./_auth');
/* a teacher whose application is approved has a verified photo: it is shown everywhere and can no longer be changed */
const verifiedPhoto = async uid => {
  const r = await SB.rest('teacher_applications?user_id=eq.' + enc(uid) + '&review_status=eq.approved&select=files&order=created_at.desc&limit=1');
  return !!(Array.isArray(r) && r[0] && Array.isArray(r[0].files) && r[0].files.some(f => f && f.key === 'photo' && f.path));
};
const googlePic = v => typeof v === 'string' && v.length <= 400 && /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\/[A-Za-z0-9._\-=\/~%?&+]*$/i.test(v);
const SB = require('./_sb');
const SUP = require('../server/support');
const REF = require('../server/referral');
const ROOM = require('../server/course');
const BLOGS = require('../server/blog');
const ORD = require('../server/_orders');
const SUBS = require('../server/subs');
const CLS = require('../server/_classes');

const enc = encodeURIComponent;
/* "today" in Bangladesh (UTC+6), as YYYY-MM-DD, for the class review-gate */
const todayBD = () => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
/* the course ids the user has actually paid for (live site never counts a sandbox order) */
const titleOf = t => (t && typeof t === 'object') ? (t.en || t.bn || '') : String(t || '');
async function enrolledCids(userId) {
  const r = await require('../server/enrolled').paidCids(userId);   /* a bundle counts as every course inside it */
  return Array.isArray(r) ? r : [];
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ ok: false, code: 'METHOD' });
  /* only the plain profile call (GET /api/me with no query) shows the picture, so only it reads the picture */
  const w = await identify(req, { photo: req.method === 'GET' && !(req.query && Object.keys(req.query).length) });
  if (!w.ok) return res.status(w.status).json({ ok: false, code: w.code });
  const fail = (st, code) => res.status(st).json({ ok: false, code });

  if (req.method === 'GET' && req.query && req.query.pro) {   /* the caller's own professional application: its state, and the professions on offer (server/pro.js) */
    try { const PR = require('../server/pro'); const [st, info] = await Promise.all([PR.mine(w.user.id), PR.publicInfo()]); let why = ''; if (st.status === 'none' || st.status === 'rejected') why = await PR.blocked(w.user.id, w.role);
      return res.status(200).json({ ok: true, pro: st, blocked: why, open: info.on, professions: info.professions, hasPhoto: !!w.user.avatar, name: w.name || '', phone: w.phone || '' }); }
    catch (e) { return res.status(e.status || 503).json({ ok: false, code: e.code || 'DB_ERROR' }); }
  }
  if (req.method === 'GET' && req.query && req.query.affdash) {   /* an affiliate partner's own figures */
    if (w.role !== 'affiliate') return res.status(403).json({ ok: false, code: 'NOT_PARTNER' });
    try { return res.status(200).json(Object.assign({ ok: true }, await require('../server/affiliate').dash(w.user.id))); }
    catch (e) { return res.status(e.status || 503).json({ ok: false, code: e.code || 'DB_ERROR' }); }
  }
  if (req.method === 'GET' && req.query && req.query.webinars) {   /* this account's webinar registrations (the link only once it is out) */
    try { return res.status(200).json({ ok: true, mine: await require('../server/webinar').mine(w.user.id), name: w.name || w.user.name || '', phone: w.phone || '' }); }
    catch (e) { return res.status(e.status || 503).json({ ok: false, code: e.code || 'DB_ERROR' }); }
  }
  if (req.method === 'GET' && req.query && req.query.webhost) {   /* a mentor's own webinars: the count and the NAMES of who registered, nothing else about them */
    if (w.role !== 'teacher') return res.status(403).json({ ok: false, code: 'NOT_MENTOR' });
    try { return res.status(200).json(Object.assign({ ok: true }, await require('../server/webinar').hostList(w.user.id))); }
    catch (e) { return res.status(e.status || 503).json({ ok: false, code: e.code || 'DB_ERROR' }); }
  }
  if (req.method === 'GET' && req.query && req.query.affmgr) {   /* an affiliate manager's own page: their partners, commission and payments */
    if (w.role !== 'affiliate') return res.status(403).json({ ok: false, code: 'NOT_MANAGER' });
    try { return res.status(200).json(Object.assign({ ok: true }, await require('../server/affiliate').mgrDash(w.user.id))); }
    catch (e) { return res.status(e.status || 503).json({ ok: false, code: e.code || 'DB_ERROR' }); }
  }
  if (req.method === 'GET' && req.query && req.query.aff) {   /* the caller's own affiliate application: its state only (server/affiliate.js) */
    try { const AF = require('../server/affiliate'); const st = await AF.mine(w.user.id); let why = ''; if (st.status === 'none' || st.status === 'rejected') why = await AF.blocked(w.user.id, w.role);
      /* ?m=<manager code>: is it a working code? Only the manager's name and area come back, for the line under the box on the application form. */
      const mg = req.query.m ? await AF.managerPublic(String(req.query.m).slice(0, 12)) : undefined;
      return res.status(200).json({ ok: true, aff: st, blocked: why, hasPhoto: !!w.user.avatar, name: w.name || '', phone: w.phone || '', mgr: mg }); }
    catch (e) { return res.status(e.status || 503).json({ ok: false, code: e.code || 'DB_ERROR' }); }
  }
  if (req.method === 'GET' && req.query && (req.query.demo || req.query.demomine || req.query.demoid)) {   /* free introductory classes (server/demo.js) */
    try {
      const DM = require('../server/demo');
      if (req.query.demomine) return res.status(200).json({ ok: true, bookings: await DM.mine(w.user, 's') });
      if (req.query.demoid) return res.status(200).json({ ok: true, booking: await DM.one(w.user, String(req.query.demoid)) });
      return res.status(200).json(Object.assign({ ok: true }, await DM.availability(String(req.query.demo), require('../server/catalog'))));
    } catch (e) { return fail(e.status || 503, e.code || 'DB_ERROR'); }
  }

  if (req.method === 'GET') {
    /* keep the Google account photo on the profile row (best effort, never blocks): the sign-up trigger only copies it
       once, so an older account, or a photo changed at Google, would otherwise never reach the public pages. */
    if (!w.user.viewAs && !(req.query && Object.keys(req.query).length)) {
      try {
        const g = String(w.user.avatar || '');
        if (googlePic(g)) {
          const cur = await SB.rest('profiles?id=eq.' + enc(w.user.id) + '&select=avatar_url&limit=1');
          const have = Array.isArray(cur) && cur[0] ? String(cur[0].avatar_url || '') : null;
          if (have !== null && have !== g && (have === '' || googlePic(have))) await SB.patchRows('profiles?id=eq.' + enc(w.user.id), { avatar_url: g });
        }
      } catch (e) { /* the photo is a nicety */ }
    }
    if (req.query && req.query.inbox === 'tickets') {
      try { return res.status(200).json({ ok: true, tickets: await SUP.myTickets(w.user.id) }); }
      catch (e) { return fail(e.status || 503, e.code || 'DB_ERROR'); }
    }
    if (req.query && req.query.inbox === 'refcode') {
      try { const c = await REF.getOrCreateCode(w.user.id, w.role === 'teacher' ? 't' : 's', w.user.name || w.user.email || ''); return res.status(200).json({ ok: true, refcode: (c && c.id) || '' }); }
      catch (e) { return fail(e.status || 503, e.code || 'DB_ERROR'); }
    }
    if (req.query && req.query.ref) {
      try { const v = await REF.validateForBuyer(String(req.query.ref), w.user.id); return res.status(200).json({ ok: true, valid: v.valid, disc: v.disc, why: v.why || '' }); }
      catch (e) { return fail(e.status || 503, e.code || 'DB_ERROR'); }
    }
    if (req.query && req.query.inbox === 'wallet') {
      try { const l = await REF.ledgerOf(w.user.id), held = await REF.reservedOf(w.user.id).catch(() => 0);
        return res.status(200).json({ ok: true, wallet: Math.max(0, l.balance - held), balance: l.balance, held, earned: l.earned, spent: l.spent, paidout: l.paidout }); }
      catch (e) { return fail(e.status || 503, e.code || 'DB_ERROR'); }
    }
    if (req.query && req.query.sessions != null) {
      /* the student's class schedule for every course they paid for, with the review-gate applied:
         once a past class is unreviewed, every LATER class in that course is locked until the review is given. */
      const cids = await enrolledCids(w.user.id);
      if (!cids.length) return res.status(200).json({ ok: true, sessions: [] });
      /* the classes come from each course's own start date, weekdays and time: make sure they exist before listing them */
      let hol = new Set(); try { hol = (await CLS.reconcile(cids)) || hol; } catch (e) { /* listing still works */ }
      let rows = await SB.rest('class_sessions?course_id=in.(' + cids.map(enc).join(',') + ')&select=id,course_id,title,date,start_time,duration_min,join_url,join_source,status&order=date.asc,start_time.asc&limit=3000');
      if (rows === null) return fail(503, 'DB_ERROR');
      rows = rows.filter(s => !(hol.has(s.date) && s.date >= todayBD()));   /* no class on a day the admin switched off */
      /* a class that runs in the site's own classroom gets the classroom's address (server/video.js decides which do) */
      try { const VID = require('../server/video'); rows = VID.apply(rows, await CLS.coursesById(cids), await VID.settings()); } catch (e) { /* the saved links still work */ }
      const rv = await SB.rest('session_reviews?student_id=eq.' + enc(w.user.id) + '&select=session_id');
      if (rv === null) return fail(503, 'DB_ERROR');
      const reviewed = new Set(rv.map(r => r.session_id));
      const today = todayBD();
      let att = new Set(); try { att = new Set((await ROOM.myAttendance(w)).map(x => x.session_id)); } catch (e) { /* attendance is extra */ }
      /* a course whose instalment is overdue is closed until it is paid: no link, whatever the date */
      let payDue = new Set(); try { payDue = await SUBS.lockedSet(w.user.id); } catch (e) { /* never lock on a failure */ }
      /* per course: the earliest past, non-cancelled, unreviewed class blocks everything dated after it */
      const blockFrom = {};
      rows.forEach(s => {
        if (s.status !== 'cancelled' && s.date < today && !reviewed.has(s.id)) {
          if (!blockFrom[s.course_id] || s.date < blockFrom[s.course_id]) blockFrom[s.course_id] = s.date;
        }
      });
      const out = rows.map(s => {
        const payLocked = payDue.has(s.course_id) && s.status !== 'cancelled';
        const locked = payLocked || (!!blockFrom[s.course_id] && s.date > blockFrom[s.course_id] && s.status !== 'cancelled');
        /* the link opens 15 minutes before the class starts (and closes 30 minutes after it ends) */
        const isToday = s.status === 'scheduled' && s.date === today;
        const canJoin = !locked && isToday && !!s.join_url && CLS.linkOpen(s, today);
        /* a review can be given as soon as the class has ended (same day); only a class from an earlier day locks the next one */
        const needsReview = s.status !== 'cancelled' && CLS.ended(s, today) && !reviewed.has(s.id);
        return {
          id: s.id, course_id: s.course_id, title: CLS.cleanTitle(s.title), makeup: CLS.isMakeup(s), date: s.date,
          start_time: s.start_time || '', duration_min: s.duration_min || null,
          status: s.status, join_source: s.join_source,
          reviewed: reviewed.has(s.id), needsReview, locked, payLocked, canJoin,
          attended: att.has(s.id), ended: CLS.ended(s, today),
          today: isToday, hasLink: !!s.join_url, opensAt: isToday && !locked && s.join_url && !canJoin ? CLS.opensAt(s) : '',
          join_url: canJoin ? s.join_url : null,   /* link is only ever sent for a class you may join right now */
        };
      });
      return res.status(200).json({ ok: true, sessions: out });
    }
    const view = req.query && req.query.view;
    /* the signed-in user's own latest mentor application, read-only (whatever its status), so an applicant can see
       exactly what they sent. Only their own row, matched by the verified account id; never the storage paths. */
    if (view === 'application') {
      const COLS = 'ref,full_name,phone,email,district,institution,dept,status,year,subjects,programs,formats,experience_years,video_url,bio,files,review_status,created_at';
      const COLS2 = COLS + ',institution2';
      let r = await SB.rest('teacher_applications?user_id=eq.' + enc(w.user.id) + '&select=' + COLS2 + ',versions,subjects_other&order=created_at.desc&limit=1');
      if (r === null) r = await SB.rest('teacher_applications?user_id=eq.' + enc(w.user.id) + '&select=' + COLS + '&order=created_at.desc&limit=1');
      if (r === null) return fail(503, 'DB_ERROR');
      const a = r[0]; if (!a) return res.status(200).json({ ok: true, application: null });
      return res.status(200).json({ ok: true, application: {
        ref: a.ref || '', name: a.full_name || '', phone: a.phone || '', email: a.email || '', district: a.district || '', institution: [a.institution, a.institution2].filter(Boolean).join(' · '), dept: a.dept || '', status: a.status || '', year: a.year || '',
        subjects: a.subjects || [], subjectsOther: a.subjects_other || '', programs: a.programs || [], formats: a.formats || [], versions: a.versions || [],
        experience: a.experience_years == null ? null : Number(a.experience_years), video: a.video_url || '', bio: a.bio || '', review: a.review_status || 'pending', at: a.created_at,
        files: (Array.isArray(a.files) ? a.files : []).map(f => ({ key: String((f && f.key) || ''), name: String((f && f.name) || ''), size: Number(f && f.size) || 0 })) } });
    }
    if (view === 'blogs') {   /* the user's own blog posts, whatever their status */
      try { return res.status(200).json({ ok: true, blogs: await BLOGS.mine(w.user.id) }); } catch (e) { return fail(e.status || 503, e.code || 'DB_ERROR'); }
    }
    if (view === 'courses' || view === 'payments' || view === 'policies' || view === 'notices') {
      const id = enc(w.user.id);
      if (view === 'payments') {
        const r = await SB.rest('orders?user_id=eq.' + id + '&select=order_id,product,amount,currency,status,gateway,created_at,cid,kind&order=created_at.desc&limit=200');
        if (r === null) return fail(503, 'DB_ERROR');
        return res.status(200).json({ ok: true, payments: r.map(o => ({ ref: o.order_id || '', product: o.product || o.cid || '', amount: Number(o.amount) || 0, currency: o.currency || 'BDT', status: o.status, gateway: o.gateway || '', at: o.created_at, kind: o.kind || '' })) });
      }
      if (view === 'policies') {
        const rows = await SB.rest('admin_records?collection=eq.policies&deleted_at=is.null&select=data&order=updated_at.desc');
        if (rows === null) return fail(503, 'DB_ERROR');
        return res.status(200).json({ ok: true, policies: rows.map(r => r.data).filter(p => p && !p.removed && Array.isArray(p.aud) && p.aud.includes('student')).map(p => ({ title: p.title || '', body: p.body || '', date: p.date || '' })) });
      }
      const cids = await enrolledCids(w.user.id);
      if (!cids.length) return res.status(200).json({ ok: true, courses: [], notices: [] });
      const inC = 'in.(' + cids.map(enc).join(',') + ')';
      if (view === 'notices') {
        const r = await SB.rest('admin_records?collection=eq.course_notices&deleted_at=is.null&data->>cid=' + inC + '&select=data&order=created_at.desc&limit=200');
        if (r === null) return fail(503, 'DB_ERROR');
        return res.status(200).json({ ok: true, notices: r.map(x => x.data).filter(Boolean).map(d => ({ cid: d.cid, title: d.title || '', body: d.body || '', date: d.date || '', file: d.file || null })) });
      }
      /* view === 'courses' */
      const live = String(process.env.VERCEL_ENV || '').trim() === 'production';
      const ords = await SB.rest('orders?user_id=eq.' + id + '&status=eq.SUCCESS' + (live ? '&sandbox=eq.false' : '') + '&cid=' + inC + '&select=cid,fmt,plan,kind,product,created_at&order=created_at.desc');
      if (ords === null) return fail(503, 'DB_ERROR');
      const meta = {}; ords.forEach(o => { if (!meta[o.cid]) meta[o.cid] = o; });
      const cr = await SB.rest('admin_records?collection=eq.courses&deleted_at=is.null&id=' + inC + '&select=id,data');
      const cmap = {}; (Array.isArray(cr) ? cr : []).forEach(r => { cmap[r.id] = r.data || {}; });
      /* a student who bought a later section sees which section it is */
      Object.keys(cmap).forEach(k => { const c = cmap[k]; if (c.parent && c.title && typeof c.title === 'object') cmap[k] = Object.assign({}, c, { title: { bn: String(c.title.bn || '') + ' · সেকশন ' + c.secNo, en: String(c.title.en || '') + ' · Section ' + c.secNo } }); });
      const tids = [...new Set(Object.values(cmap).map(c => c.teacher).filter(Boolean))];
      const tmap = {}, imap = {};
      if (tids.length) { const pr = await SB.rest('profiles?id=in.(' + tids.map(enc).join(',') + ')&select=id,full_name'); (Array.isArray(pr) ? pr : []).forEach(p => { tmap[p.id] = p.full_name || ''; });
        /* the institution each teacher shows under their name (from the approved application) */
        let ap = await SB.rest('teacher_applications?user_id=in.(' + tids.map(enc).join(',') + ')&review_status=eq.approved&select=user_id,institution,institution2,created_at&order=created_at.desc');
        if (ap === null) ap = await SB.rest('teacher_applications?user_id=in.(' + tids.map(enc).join(',') + ')&review_status=eq.approved&select=user_id,institution,created_at&order=created_at.desc');   /* before the institution2 column exists */
        (Array.isArray(ap) ? ap : []).forEach(x => { if (x.user_id && !(x.user_id in imap)) imap[x.user_id] = [x.institution, x.institution2].filter(Boolean).join(' · '); }); }
      /* where each instalment course stands, so a card can say "instalment due" and open the payment screen */
      let subs = []; try { subs = await SUBS.stateOf(w.user.id); } catch (e) { /* the list still works */ }
      const subOf = {}; subs.forEach(x => { subOf[x.cid] = x; });
      const courses = cids.map(cid => { const c = cmap[cid] || {}, o = meta[cid] || {}; const tt = c.title && typeof c.title === 'object' ? c.title : null;
        return { cid, title: titleOf(c.title) || o.product || cid, titleBn: (tt && tt.bn) || '', titleEn: (tt && tt.en) || '', teacher: tmap[c.teacher] || '', teacherInst: imap[c.teacher] || '', fmt: o.fmt || '', plan: o.plan || '', kind: o.kind || '', days: c.days || [], time: c.time || '', at: o.created_at,
          /* what the public course card shows, so "My courses" can look the same */
          thumb: typeof c.thumb === 'string' ? c.thumb : '', medium: c.medium || '', subject: c.subject || '', subjectsMore: Array.isArray(c.subjectsMore) ? c.subjectsMore.slice(0, 2) : [], subjectOther: c.subjectOther || '', program: c.program || '', programOther: c.programOther || '', courseKind: c.kind || '', weeks: c.weeks || null, cpw: c.cpw || null, off: c.state === 'off',
          /* null for a course paid once and in full */
          sub: subOf[cid] ? { m: subOf[cid].m, total: subOf[cid].total, paid: subOf[cid].paid, amount: subOf[cid].amount,
            nextDue: subOf[cid].nextDue, graceTo: subOf[cid].graceTo, daysLate: subOf[cid].daysLate,
            done: subOf[cid].done, overdue: subOf[cid].overdue, blocked: subOf[cid].blocked, locked: subOf[cid].locked } : null }; });
      return res.status(200).json({ ok: true, courses });
    }
    /* A payment the student made but never came back from (tab closed, network died) is still PENDING: ask the
       gateway again now, so the course they paid for shows up by itself the next time they open the site. */
    /* These lookups do not depend on each other, so they run side by side: one after another they made every sign-in wait
       several seconds (each is a round trip to the database), long enough to break the return from Google. */
    const uq = enc(w.user.id), isStu = w.role === 'student', needPhone = !w.phone && w.role !== 'admin';
    const [bo, ta, mi] = await Promise.all([
      /* A payment the student made but never came back from (tab closed, network died) is still PENDING: ask the gateway
         again now, so the course they paid for shows up by itself. Then: has this account ever paid for a course? A teacher
         (or an applicant) only keeps a student side when the answer is yes. */
      (async () => { try { await ORD.reconcilePending(w.user.id, 5); } catch (e) { /* the portal opens either way */ }
        try { return await SB.rest('orders?user_id=eq.' + uq + '&status=eq.SUCCESS&cid=not.is.null&select=cid&limit=1'); } catch (e) { return null; } })(),
      /* the newest mentor application of this account: its status (a student account only) and the phone number given on it */
      (isStu || needPhone) ? SB.rest('teacher_applications?user_id=eq.' + uq + '&select=review_status,phone,created_at&order=created_at.desc&limit=1') : Promise.resolve(null),
      /* someone who signed in from the "Become a mentor" page but has not sent the application yet: every later login takes them back to that page
         (the profiles.mentor_intent column; if it does not exist yet this reads as "no", nothing breaks) */
      isStu ? SB.rest('profiles?id=eq.' + uq + '&select=mentor_intent&limit=1') : Promise.resolve(null),
    ]);
    const bought = Array.isArray(bo) && bo.length > 0;
    const app = Array.isArray(ta) && ta[0] ? ta[0] : null;
    let teacherPending = false, teacherStatus = null, mentorIntent = false;
    if (isStu) {   /* only a student account waits in the teacher portal; an admin or institution keeps its own panel */
      if (app) { teacherStatus = app.review_status || 'pending'; teacherPending = teacherStatus !== 'approved'; }
      else mentorIntent = Array.isArray(mi) && !!(mi[0] && mi[0].mentor_intent === true);
    }
    /* A teacher gave a name and phone number on the application form. If the account has no phone of its own yet,
       use that one (and keep it on the account) instead of asking for it again with the "your name and phone" popup. */
    let myPhone = w.phone || '';
    if (needPhone && app) {
      try { const ph = String(app.phone || '').trim(); if (ph) { myPhone = ph; await SB.patchRows('profiles?id=eq.' + uq, { phone: ph }); } } catch (e) { /* the popup simply asks, as before */ }
    }
    let myPhoto = w.photo || '', photoLocked = false;
    if (w.role === 'teacher') { try { if (await verifiedPhoto(w.user.id)) { myPhoto = '/api/public?tphoto=' + w.user.id; photoLocked = true; } } catch (e) { /* keep the saved picture */ } }
    return res.status(200).json({ ok: true, id: w.user.id, email: w.user.email, role: w.role, level: w.level, name: w.name || '', phone: myPhone, joined: w.joined || '', photo: myPhoto, photoLocked, guardianName: w.guardianName || '', guardianPhone: w.guardianPhone || '', teacherPending, teacherStatus, bought, mentorIntent });
  }

  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  const op = b && b.op;

  /* a student or parent books, cancels or joins a free introductory class (server/demo.js); a mentor does the same from /api/teacher */
  if (op === 'websave') {   /* a mentor creates a webinar, or corrects one that waits or was rejected; an admin approves it (server/webinar.js) */
    if (w.viewAs) return res.status(403).json({ ok: false, code: 'VIEW_ONLY' });
    if (w.role !== 'teacher') return res.status(403).json({ ok: false, code: 'NOT_MENTOR' });
    try { return res.status(200).json({ ok: true, row: await require('../server/webinar').hostSave(w.user.id, b) }); }
    catch (e) { return res.status(e.status || 503).json(Object.assign({ ok: false, code: e.code || 'DB_ERROR' }, e.extra || {})); }
  }
  if (op === 'webreg') {   /* register for a free webinar while logged in: name and e-mail; phone and district optional (server/webinar.js) */
    if (w.viewAs) return res.status(403).json({ ok: false, code: 'VIEW_ONLY' });
    try { return res.status(200).json({ ok: true, reg: await require('../server/webinar').register({ id: w.user.id, email: w.user.email, name: w.name || w.user.name, avatar: w.user.avatar }, b.wid, b) }); }
    catch (e) { return res.status(e.status || 503).json(Object.assign({ ok: false, code: e.code || 'DB_ERROR' }, e.extra || {})); }
  }
  if (op === 'affpayout') {   /* an affiliate partner asks for a withdrawal (server/affiliate.js has the rules) */
    if (w.viewAs) return res.status(403).json({ ok: false, code: 'VIEW_ONLY' });
    if (w.role !== 'affiliate') return res.status(403).json({ ok: false, code: 'NOT_PARTNER' });
    try { return res.status(200).json({ ok: true, payout: await require('../server/affiliate').requestPayout(w.user.id, b.amount) }); }
    catch (e) { return res.status(e.status || 503).json({ ok: false, code: e.code || 'DB_ERROR' }); }
  }
  if (op === 'afftag') {   /* this account opened an affiliate partner's link before logging in: remember whose student it is (once) */
    if (w.viewAs) return res.status(403).json({ ok: false, code: 'VIEW_ONLY' });
    try { return res.status(200).json(Object.assign({ ok: true }, await require('../server/affiliate').tag(w.user, w.role, b.code, w.name))); }
    catch (e) { return res.status(e.status || 503).json({ ok: false, code: e.code || 'DB_ERROR' }); }
  }
  if (op === 'demobook' || op === 'democancel' || op === 'demojoin') {
    if (w.user.viewAs || w.role === 'admin') return fail(403, 'FORBIDDEN');
    try {
      const DM = require('../server/demo');
      if (op === 'demobook') return res.status(200).json({ ok: true, booking: await DM.book(w.user, b, require('../server/catalog')) });
      if (op === 'democancel') return res.status(200).json({ ok: true, booking: await DM.cancel(w.user, b.id) });
      return res.status(200).json(Object.assign({ ok: true }, await DM.join(w.user, b.id)));
    } catch (e) { return fail(e.status || 503, e.code || 'DB_ERROR'); }
  }

  /* Save the signed-in user's own display name + phone (collected after Google sign-in).
     Service role writes the row, so it works for students and teachers alike; a user can only ever change their own row here. */
  if (op === 'profile') {
    const name = String((b && b.name) || '').trim().replace(/\s+/g, ' ');
    const phoneRaw = String((b && b.phone) || '').trim();
    if (name.length < 2 || name.length > 120) return fail(400, 'BAD_NAME');
    const bd = /^01[3-9]\d{8}$/.test(phoneRaw);           // Bangladesh, canonical 01XXXXXXXXX
    const intl = /^\+\d{6,15}$/.test(phoneRaw);           // any other country, +<dial><number>
    if (!bd && !intl) return fail(400, 'BAD_PHONE');
    const id = encodeURIComponent(w.user.id);
    /* a phone number already on the account is never changed from here (a new number goes in as the secondary / parent contact) */
    const cur = await SB.rest('profiles?id=eq.' + id + '&select=phone&limit=1');
    const onFile = Array.isArray(cur) && cur[0] ? String(cur[0].phone || '').trim() : '';
    const keepPhone = onFile || phoneRaw;
    let ok = await SB.patchRows('profiles?id=eq.' + id, { full_name: name, phone: keepPhone });
    let phoneSaved = ok === true;
    if (ok !== true) {   /* phone column may not be added yet: at least persist the name so nothing is lost */
      ok = await SB.patchRows('profiles?id=eq.' + id, { full_name: name });
      phoneSaved = false;
    }
    if (ok !== true) return fail(503, 'DB_ERROR');
    /* optional: the student's parent / guardian (name + contact number). Sent only by the student profile form. */
    let guardianSaved = null;
    if (b && (b.guardianName != null || b.guardianPhone != null)) {
      const gName = String(b.guardianName || '').trim().replace(/\s+/g, ' ').slice(0, 120);
      const gPhone = String(b.guardianPhone || '').trim();
      if (/[<>]/.test(gName)) return fail(400, 'BAD_GUARDIAN');
      if (gPhone && !/^01[3-9]\d{8}$/.test(gPhone) && !/^\+\d{6,15}$/.test(gPhone)) return fail(400, 'BAD_GUARDIAN_PHONE');
      guardianSaved = (await SB.patchRows('profiles?id=eq.' + id, { guardian_name: gName || null, guardian_phone: gPhone || null })) === true;
      if (guardianSaved) return res.status(200).json({ ok: true, name, phone: keepPhone, phoneSaved, guardianSaved, guardianName: gName, guardianPhone: gPhone });
    }
    return res.status(200).json({ ok: true, name, phone: keepPhone, phoneSaved, guardianSaved });
  }

  /* "I came here to become a mentor": saved when someone signs in from the Become-a-mentor page, so that signing in again before the application
     is sent opens that page again (not the student portal). Only a student account can set it, only on itself; it stops mattering once an application exists. */
  /* Where this person first came from, saved once on the profile at their first sign-in (never replaced later, never for staff). Best effort: a
     missing column or a bad value simply saves nothing and never breaks the sign-in. */
  if (op === 'attribution') {
    const a = require('../server/attribution').clean(b && b.attribution);
    if (!a || w.role === 'admin' || w.user.viewAs) return res.status(200).json({ ok: true, saved: false });
    const saved = await SB.patchRows('profiles?id=eq.' + enc(w.user.id) + '&attribution=is.null', { attribution: a });
    return res.status(200).json({ ok: true, saved: saved === true });
  }

  if (op === 'mentor_intent') {
    if (w.role !== 'student') return res.status(200).json({ ok: true, mentorIntent: false });
    const saved = await SB.patchRows('profiles?id=eq.' + enc(w.user.id), { mentor_intent: true });
    return res.status(200).json({ ok: true, mentorIntent: saved === true, saved: saved === true });
  }

  /* The user's own profile picture. An empty value puts the Google account photo back.
     The picture is a small data URL (the browser shrinks it before sending), stored on the profile row. */
  if (op === 'avatar') {
    const raw = String((b && b.avatar) || '').trim();
    if (w.role === 'teacher' && await verifiedPhoto(w.user.id).catch(() => false)) return fail(403, 'PHOTO_LOCKED');   /* a verified teacher's photo is fixed */
    const okImg = raw === '' || (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(raw) && raw.length <= 300000);
    if (!okImg) return fail(400, 'BAD_IMAGE');
    const saved = await SB.patchRows('profiles?id=eq.' + enc(w.user.id), { avatar: raw || null });
    if (saved !== true) return fail(503, 'DB_ERROR');
    return res.status(200).json({ ok: true, photo: raw });
  }

  /* A student's review of one class they attended. Required by the review-gate: until a past class is reviewed,
     the next class stays locked. One review per student per session (updated if submitted again). */
  if (op === 'review') {
    const sid = String((b && b.session_id) || '').trim();
    if (!/^[0-9a-f-]{36}$/i.test(sid)) return fail(400, 'BAD_ID');
    const rating = parseInt(b && b.rating, 10);
    if (!(rating >= 1 && rating <= 5)) return fail(400, 'BAD_RATING');
    const text = String((b && b.text) || '').trim().slice(0, 2000);
    const s = await SB.rest('class_sessions?id=eq.' + enc(sid) + '&select=course_id,date,status,start_time,duration_min&limit=1');
    if (s === null) return fail(503, 'DB_ERROR');
    if (!s.length) return fail(404, 'NOT_FOUND');
    if (s[0].status === 'cancelled') return fail(400, 'CANCELLED');
    const cids = await enrolledCids(w.user.id);
    if (!cids.includes(s[0].course_id)) return fail(403, 'NOT_ENROLLED');   /* only an enrolled student reviews */
    if (!CLS.ended(s[0], todayBD())) return fail(400, 'NOT_YET');                  /* a class that has not happened cannot be reviewed */
    const exists = await SB.rest('session_reviews?session_id=eq.' + enc(sid) + '&student_id=eq.' + enc(w.user.id) + '&select=id&limit=1');
    if (exists === null) return fail(503, 'DB_ERROR');
    let okw;
    if (exists.length) okw = (await SB.patchRows('session_reviews?session_id=eq.' + enc(sid) + '&student_id=eq.' + enc(w.user.id), { rating, text })) === true;
    else okw = (await SB.write('POST', 'session_reviews', { session_id: sid, student_id: w.user.id, rating, text })).ok === true;
    if (!okw) return fail(503, 'DB_ERROR');
    return res.status(200).json({ ok: true });
  }

  /* the user's own blog posts: send one to the admin for approval, take it back, or delete it */
  if (op === 'blog' || op === 'blogwd' || op === 'blogdel') {
    try {
      const r = op === 'blog' ? await BLOGS.save(w, w.role === 'teacher' ? 't' : 's', (b && b.data) || {}) : op === 'blogwd' ? await BLOGS.withdraw(w.user.id, b && b.id) : await BLOGS.remove(w.user.id, b && b.id);
      return res.status(200).json(Object.assign({ ok: true }, r));
    } catch (e) { return fail(e.status || 503, e.code || 'DB_ERROR'); }
  }
  /* enter the on-site video classroom of a course (server/classroom.js has the rules) */
  if (op === 'classroom') {
    try { return res.status(200).json(Object.assign({ ok: true }, await require('../server/classroom').enter(w, b))); }
    catch (e) { return res.status(e.status || 503).json(Object.assign({ ok: false, code: e.code && e.status ? e.code : 'DB_ERROR' }, e.extra || {})); }
  }
  /* the course room: files, group messages and attendance of the courses this user paid for */
  if (op === 'room') {
    try { const r = await ROOM.handle(w, b, 's', await enrolledCids(w.user.id)); return res.status(200).json(Object.assign({ ok: true }, r)); }
    catch (e) { return fail(e.status || 503, e.code || 'DB_ERROR'); }
  }
  if (!['ticket', 'ticketreply'].includes(op)) return fail(400, 'BAD_BODY');
  const by = w.role === 'teacher' ? 't' : 's';
  try {
    if (op === 'ticket') {
      const r = await SUP.createTicket(w.user.id, w.user.name || w.user.email || '', by, (b && b.data) || {});
      return res.status(200).json(Object.assign({ ok: true }, r));
    }
    const r = await SUP.replyTicket(w.user.id, b && b.id, b && b.text);
    return res.status(200).json(Object.assign({ ok: true }, r));
  } catch (e) { return fail(e.status || 503, e.code || 'DB_ERROR'); }
};
