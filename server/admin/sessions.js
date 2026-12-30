/* /api/admin/sessions — class sessions. Used by TEACHERS (their own courses only) and ADMINS (super/academic, any course).
   GET  ?course_id=<cid>   -> sessions of that course (newest-first by date)
   GET  (teacher, no cid)  -> sessions across all the teacher's own courses
   POST { op:'create', course_id, date, start_time, duration_min, title, join_source, join_url }
   POST { op:'update', id, <fields> }
   POST { op:'cancel', id }   (soft: status='cancelled')
   POST { op:'delete', id }   (hard remove; admin only)
   Writes always go through the service role; the browser can never read/write these tables directly (RLS, no policies). */
const SB = require('../../api/_sb');
const { identify } = require('../../api/_auth');
const CLS = require('../_classes');
const ZOOM = require('../_zoom');
const ROOMS = require('../classroom');
const VID = require('../video');

const CID = /^[A-Za-z0-9][A-Za-z0-9_-]{1,60}$/;
const UUID = /^[0-9a-f-]{36}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ADMIN_OK = ['super', 'academic'];

const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const enc = encodeURIComponent;
const toMin = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s == null ? '' : s)); return m ? (+m[1]) * 60 + (+m[2]) : null; };
/* a class date + HH:MM as a Bangladesh-time ISO string for Zoom (defaults to 09:00 when no time is set) */
const iso = (date, startStr) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(startStr || '')); return date + 'T' + (m ? String(m[1]).padStart(2, '0') : '09') + ':' + (m ? m[2] : '00') + ':00+06:00'; };
/* a teacher cannot hold two live classes at the same time: true if [start,start+dur) overlaps an existing non-cancelled class */
async function clashes(tid, date, startMin, durMin, exceptId) {
  if (!tid || startMin == null) return false;   /* no time given -> cannot compare, so do not block */
  const rows = await SB.rest('class_sessions?teacher_id=eq.' + enc(tid) + '&date=eq.' + enc(date) + '&status=neq.cancelled&select=id,start_time,duration_min');
  if (!Array.isArray(rows)) return false;
  const aEnd = startMin + (durMin || 60);
  return rows.some(r => { if (exceptId && r.id === exceptId) return false; const bs = toMin(r.start_time); if (bs == null) return false; return startMin < bs + (r.duration_min || 60) && bs < aEnd; });
}

/* admin-set holidays among the given dates (no class may be created on a holiday) */
async function holidaysIn(dates) {
  const rows = await SB.rest('admin_records?collection=eq.holidays&deleted_at=is.null&select=data');
  const all = new Set((Array.isArray(rows) ? rows : []).map(r => r.data && r.data.date).filter(Boolean));
  return new Set(dates.filter(d => all.has(d)));
}
/* course ids a teacher owns (admin_records collection 'courses', data.teacher = their id) */
async function ownedCourseIds(tid) {
  const rows = await SB.rest("admin_records?collection=eq.courses&deleted_at=is.null&data->>teacher=eq." + enc(tid) + "&select=id");
  return Array.isArray(rows) ? rows.map(r => r.id) : [];
}
/* the owning teacher id stored on a course (so an admin-created session records the right teacher) */
async function courseTeacher(cid) {
  const rows = await SB.rest("admin_records?collection=eq.courses&id=eq." + enc(cid) + "&deleted_at=is.null&select=data&limit=1");
  return Array.isArray(rows) && rows[0] && rows[0].data ? String(rows[0].data.teacher || '') : '';
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ ok: false, code: 'METHOD' });
  const w = await identify(req);
  if (!w.ok) return res.status(w.status).json({ ok: false, code: w.code });
  const isTeacher = w.role === 'teacher';
  const isAdmin = w.role === 'admin' && ADMIN_OK.includes(w.level);
  if (!isTeacher && !isAdmin) return res.status(403).json({ ok: false, code: 'FORBIDDEN' });
  const fail = (st, code) => res.status(st).json({ ok: false, code });

  /* which courses may this caller touch? teacher: only own; admin: any (checked per request) */
  const mine = isTeacher ? await ownedCourseIds(w.user.id) : null;
  const mayTouch = async cid => {
    if (isAdmin) return true;
    return mine.includes(cid);
  };

  if (req.method === 'GET') {
    if (req.query && req.query.zoom != null) {
      const tid = isAdmin && req.query.teacher_id ? str(req.query.teacher_id, 40) : w.user.id;
      return res.status(200).json(Object.assign({ ok: true, classroom: ROOMS.enabled(), classroomTest: ROOMS.enabled() && !ROOMS.isProd() }, await ZOOM.status(tid)));
    }
    const view = str(req.query && req.query.view, 12);
    if (view === 'policies') {
      /* published policies for teachers (read-only) */
      const rows = await SB.rest('admin_records?collection=eq.policies&deleted_at=is.null&select=data&order=updated_at.desc');
      if (rows === null) return fail(503, 'DB_ERROR');
      return res.status(200).json({ ok: true, policies: rows.map(r => r.data).filter(p => p && !p.removed && Array.isArray(p.aud) && p.aud.includes('teacher')).map(p => ({ title: p.title || '', body: p.body || '', date: p.date || '' })) });
    }
    /* An ADMIN moderating class reviews: every review, newest first, filtered by its approval state.
       A teacher asking for view=reviews keeps the old behaviour below (their own courses only, no names). */
    if (view === 'reviews' && isAdmin && !(req.query && req.query.course_id)) {
      const want = ['pending', 'approved', 'rejected'].includes(str(req.query && req.query.status, 10)) ? str(req.query.status, 10) : 'pending';
      let rv = await SB.rest('session_reviews?review_status=eq.' + want + '&select=id,session_id,student_id,rating,text,created_at,review_status&order=created_at.desc&limit=200');
      if (rv === null) return res.status(200).json({ ok: true, rows: [], needsSql: true });   /* the column is not there yet */
      if (!rv.length) return res.status(200).json({ ok: true, rows: [] });
      const sids = [...new Set(rv.map(r => r.session_id))].slice(0, 200);
      const ss = await SB.rest('class_sessions?id=in.(' + sids.map(enc).join(',') + ')&select=id,course_id,date');
      const byS = {}; (Array.isArray(ss) ? ss : []).forEach(x => { byS[x.id] = x; });
      const cr = await SB.rest('admin_records?collection=eq.courses&deleted_at=is.null&select=id,data');
      const byC = {}; (Array.isArray(cr) ? cr : []).forEach(x => { byC[x.id] = x.data || {}; });
      const uids = [...new Set(rv.map(r => r.student_id))].slice(0, 200);
      const names = {}, tnames = {};
      if (uids.length) { const pr = await SB.rest('profiles?id=in.(' + uids.map(enc).join(',') + ')&select=id,full_name'); (Array.isArray(pr) ? pr : []).forEach(x => { names[x.id] = x.full_name || ''; }); }
      const tids = [...new Set(Object.values(byC).map(c => c.teacher).filter(Boolean))].slice(0, 200);
      if (tids.length) { const tp = await SB.rest('profiles?id=in.(' + tids.map(enc).join(',') + ')&select=id,full_name'); (Array.isArray(tp) ? tp : []).forEach(x => { tnames[x.id] = x.full_name || ''; }); }
      const ttl = t => (t && typeof t === 'object') ? (t.en || t.bn || '') : String(t || '');
      return res.status(200).json({ ok: true, rows: rv.map(r => { const sx = byS[r.session_id] || {}, c = byC[sx.course_id] || {};
        return { id: r.id, rating: r.rating, text: r.text || '', at: r.created_at, status: r.review_status,
          student: names[r.student_id] || '', course_id: sx.course_id || '', course: ttl(c.title) || sx.course_id || '',
          teacher: tnames[c.teacher] || '', date: sx.date || '' }; }) });
    }
    if (view === 'students' || view === 'reviews') {
      const one = str(req.query && req.query.course_id, 61);
      if (one && (!CID.test(one) || !(await mayTouch(one)))) return fail(403, 'FORBIDDEN');
      const cids = one ? [one] : (isTeacher ? mine : []);
      if (!cids.length) return res.status(200).json({ ok: true, rows: [] });
      const inC = 'in.(' + cids.map(enc).join(',') + ')';
      if (view === 'students') {
        /* who has paid for these courses: name + course + date only (no phone / e-mail for a teacher) */
        const live = String(process.env.VERCEL_ENV || '').trim() === 'production';
        const o = await SB.rest('orders?cid=' + inC + '&status=eq.SUCCESS' + (live ? '&sandbox=eq.false' : '') + '&select=user_id,customer_name,cid,fmt,created_at&order=created_at.desc&limit=2000');
        if (o === null) return fail(503, 'DB_ERROR');
        const seen = new Set(), out = [];
        o.forEach(x => { const k = (x.user_id || x.customer_name) + '|' + x.cid; if (seen.has(k)) return; seen.add(k); out.push({ name: x.customer_name || '', course_id: x.cid, fmt: x.fmt || '', at: x.created_at }); });
        return res.status(200).json({ ok: true, rows: out });
      }
      const ss = await SB.rest('class_sessions?course_id=' + inC + '&select=id,course_id,date,title&limit=2000');
      if (ss === null) return fail(503, 'DB_ERROR');
      if (!ss.length) return res.status(200).json({ ok: true, rows: [] });
      const byId = {}; ss.forEach(x => { byId[x.id] = x; });
      const rv = await SB.rest('session_reviews?session_id=in.(' + ss.map(x => x.id).join(',') + ')&select=session_id,rating,text,created_at&order=created_at.desc&limit=2000');
      if (rv === null) return fail(503, 'DB_ERROR');
      return res.status(200).json({ ok: true, rows: rv.map(r => { const c = byId[r.session_id] || {}; return { course_id: c.course_id || '', date: c.date || '', title: c.title || '', rating: r.rating, text: r.text || '', at: r.created_at }; }) });
    }
    const cid = str(req.query && req.query.course_id, 61);
    if (cid && !CID.test(cid)) return fail(400, 'BAD_COURSE');
    let flt = '';
    if (cid) {
      if (!(await mayTouch(cid))) return fail(403, 'FORBIDDEN');
      flt = 'course_id=eq.' + enc(cid);
    } else if (isTeacher) {
      if (!mine.length) return res.status(200).json({ ok: true, sessions: [] });
      flt = 'course_id=in.(' + mine.map(enc).join(',') + ')';
    }
    /* classes follow each course's own schedule: bring them up to date before listing (a mentor's own courses, or the one asked for) */
    try { await CLS.reconcile(cid ? [cid] : (isTeacher ? mine : [])); } catch (e) { /* listing still works */ }
    const path = 'class_sessions?' + (flt ? flt + '&' : '') + 'select=*&order=date.desc&limit=3000';
    const rows = await SB.rest(path);
    if (rows === null) return fail(503, 'DB_ERROR');
    /* how each course gets its class link: 'zoom' (its own meeting per class), 'shared' (one link) or '' (none yet) */
    const links = {}; const today0 = CLS.todayBD();
    rows.forEach(r => {
      if (CLS.isMakeup(r) || r.status === 'cancelled') return;
      const l = links[r.course_id] = links[r.course_id] || { mode: '', url: '', date: '9999' };
      if (r.join_source === 'zoom') l.mode = 'zoom';
      else if (r.join_url && l.mode !== 'zoom' && r.date >= today0 && r.date < l.date) { l.mode = 'shared'; l.url = r.join_url; l.date = r.date; }
    });
    Object.values(links).forEach(l => { delete l.date; });
    /* where each course's classes happen ('room' = the classroom inside this site, 'link' = the mentor's own link), and why */
    const video = {}; let shown = rows;
    try {
      const pol = await VID.settings(), ids = [...new Set(rows.map(r => r.course_id).concat(cid ? [cid] : (isTeacher ? mine : [])))].filter(Boolean);
      const cmap = ids.length ? await CLS.coursesById(ids) : {};
      ids.forEach(id => { const c = cmap[id] || {}; video[id] = { mode: VID.modeOf(c, pol), platform: VID.choiceOf(c, pol), one: VID.isOne(c), own: ['room', 'link'].includes(c.video) ? c.video : '' }; });
      shown = VID.apply(rows, cmap, pol);
    } catch (e) { /* the saved links still show */ }
    return res.status(200).json({ ok: true, links, video, sessions: shown.map(r => Object.assign({}, r, { makeup: CLS.isMakeup(r), title: CLS.cleanTitle(r.title) })) });
  }

  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  const op = b && b.op;
  if (!['create', 'update', 'cancel', 'delete', 'generate', 'zoomcfg', 'setlink', 'setmode', 'makeup', 'reviewdecide'].includes(op)) return fail(400, 'BAD_BODY');

  /* One class link per course: the teacher (or an admin) gives the link once and every class from today onward uses it.
     Saving again replaces it. The classes themselves come from the course's start date, weekdays and time. */
  /* an admin approves or rejects one class review; only an approved one is ever shown in public */
  if (op === 'reviewdecide') {
    if (!isAdmin) return fail(403, 'FORBIDDEN');
    const id = str(b && b.id, 40), decision = b && b.decision;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return fail(400, 'BAD_ID');
    if (!['approved', 'rejected', 'pending'].includes(decision)) return fail(400, 'BAD_BODY');
    const okw = await SB.patchRows('session_reviews?id=eq.' + enc(id), { review_status: decision });
    if (okw !== true) return fail(503, 'DB_ERROR');
    return res.status(200).json({ ok: true, id, status: decision });
  }
  if (op === 'setlink') {
    const cid = str(b.course_id, 61);
    if (!CID.test(cid)) return fail(400, 'BAD_COURSE');
    if (!(await mayTouch(cid))) return fail(403, 'FORBIDDEN');
    let url = str(b.join_url, 500);
    if (b.classroom === true) {   /* the class runs on this website: the link is this site's own classroom page for this course */
      if (!ROOMS.enabled()) return fail(400, 'CLASSROOM_OFF');
      const host = String((req.headers && (req.headers['x-forwarded-host'] || req.headers.host)) || '').split(',')[0].trim().toLowerCase();
      if (!/^([a-z0-9-]+\.)*(chaatro\.com|vercel\.app)$/.test(host)) return fail(400, 'BAD_URL');
      url = ROOMS.linkFor('https://' + host, cid);
    }
    if (url && !/^https:\/\/[^\s"'<>`]{4,490}$/.test(url)) return fail(400, 'BAD_URL');
    await CLS.reconcile([cid]);
    const today = CLS.todayBD();
    const upcoming = await SB.rest('class_sessions?course_id=eq.' + enc(cid) + '&status=eq.scheduled&date=gte.' + today + '&select=id&limit=1');
    if (upcoming === null) return fail(503, 'DB_ERROR');
    if (!upcoming.length) return fail(400, 'NO_CLASSES');   /* the course has no start date / weekdays yet, or it has ended */
    const okp = await SB.patchRows('class_sessions?course_id=eq.' + enc(cid) + '&status=eq.scheduled&date=gte.' + today, { join_url: url || null, join_source: 'manual', zoom_meeting_id: null, updated_at: new Date().toISOString() });
    if (okp !== true) return fail(503, 'DB_ERROR');
    return res.status(200).json({ ok: true, join_url: url });
  }

  /* one link system per course: 'shared' = one link on every class, 'zoom' = a Zoom meeting created for every class */
  if (op === 'setmode') {
    const cid = str(b.course_id, 61);
    if (!CID.test(cid)) return fail(400, 'BAD_COURSE');
    if (!(await mayTouch(cid))) return fail(403, 'FORBIDDEN');
    if (b.mode !== 'zoom') return fail(400, 'BAD_MODE');
    const cmap = await CLS.coursesById([cid]); const c = cmap[cid];
    if (!c) return fail(404, 'NOT_FOUND');
    if (!c.teacher || !(await ZOOM.hasConfig(c.teacher))) return fail(400, 'ZOOM_NOT_CONFIGURED');
    await CLS.reconcile([cid]);
    const today = CLS.todayBD();
    const upcoming = await SB.rest('class_sessions?course_id=eq.' + enc(cid) + '&status=eq.scheduled&date=gte.' + today + '&select=id&limit=1');
    if (upcoming === null) return fail(503, 'DB_ERROR');
    if (!upcoming.length) return fail(400, 'NO_CLASSES');
    const okp = await SB.patchRows('class_sessions?course_id=eq.' + enc(cid) + '&status=eq.scheduled&date=gte.' + today, { join_url: null, join_source: 'zoom', zoom_meeting_id: null, updated_at: new Date().toISOString() });
    if (okp !== true) return fail(503, 'DB_ERROR');
    const f = await CLS.fillZoom(cid, c, today, 40);
    if (f.code && !f.made) return fail(f.code === 'ZOOM_NOT_CONFIGURED' ? 400 : 502, f.code);
    return res.status(200).json({ ok: true, made: f.made, left: f.left });
  }

  /* a make-up class: one extra class on a chosen date/time, using the course's own link (or its own Zoom meeting) */
  if (op === 'makeup') {
    const cid = str(b.course_id, 61);
    if (!CID.test(cid)) return fail(400, 'BAD_COURSE');
    if (!(await mayTouch(cid))) return fail(403, 'FORBIDDEN');
    const date = str(b.date, 10); if (!DATE.test(date)) return fail(400, 'BAD_DATE');
    if (date < CLS.todayBD()) return fail(400, 'PAST_DATE');
    const startTime = CLS.hhmm(str(b.start_time, 20)); if (!startTime) return fail(400, 'BAD_TIME');
    const dur = Math.min(600, Math.max(15, parseInt(b.duration_min, 10) || 60));
    const cmap = await CLS.coursesById([cid]); const c = cmap[cid];
    if (!c) return fail(404, 'NOT_FOUND');
    const tid = isTeacher ? w.user.id : (c.teacher || null);
    if ((await holidaysIn([date])).size) return fail(409, 'HOLIDAY');
    if (await clashes(tid, date, toMin(startTime), dur, null)) return fail(409, 'TIME_CONFLICT');
    const rows = await SB.rest('class_sessions?course_id=eq.' + enc(cid) + '&status=neq.cancelled&select=title,join_url,join_source,date&order=date.asc&limit=2000');
    if (rows === null) return fail(503, 'DB_ERROR');
    const reg = rows.filter(r => !CLS.isMakeup(r));
    const zoomMode = reg.some(r => r.join_source === 'zoom');
    let source = 'manual', link = null, zid = null;
    if (zoomMode) {
      const mt = await ZOOM.createMeeting(tid, { topic: 'Makeup: ' + cid, startISO: iso(date, startTime), duration: dur });
      if (!mt.ok) return fail(mt.code === 'ZOOM_NOT_CONFIGURED' ? 400 : 502, mt.code);
      source = 'zoom'; link = mt.join_url; zid = mt.id;
    } else {
      const t0 = CLS.todayBD();
      const wl = reg.filter(r => r.join_url);
      link = ((wl.find(r => r.date >= t0) || wl[wl.length - 1]) || {}).join_url || null;
    }
    const row = { course_id: cid, teacher_id: tid, title: 'makeup:' + str(b.note, 140), date, start_time: startTime, duration_min: dur, join_source: source, join_url: link, zoom_meeting_id: zid, status: 'scheduled', created_by: w.user.id };
    const r = await SB.write('POST', 'class_sessions?select=*', row);
    if (!r.ok) return fail(503, 'DB_ERROR');
    /* a make-up class is often set for the same day: hand its reminder mails over now instead of waiting for the next run */
    try { await require('../classmail').tick(); } catch (e) { /* the next reminder run does it */ }
    return res.status(200).json({ ok: true, session: r.rows[0] || null, hasLink: !!link });
  }

  /* save Zoom credentials for a teacher (a teacher sets their own; an admin may set them for a given teacher_id) */
  if (op === 'zoomcfg') {
    const tid = isAdmin && b.teacher_id ? str(b.teacher_id, 40) : w.user.id;
    if (isTeacher && tid !== w.user.id) return fail(403, 'FORBIDDEN');
    const r = await ZOOM.saveConfig(tid, w.user.id, { account_id: b.account_id, client_id: b.client_id, client_secret: b.client_secret });
    if (!r.ok) return fail(503, 'DB_ERROR');
    return res.status(200).json(Object.assign({ ok: true }, await ZOOM.status(tid)));
  }

  /* bulk-create the recurring classes of a course from a list of dates the client computed from its schedule.
     Skips any date that already has a class for this course, and any that would clash with the teacher's other classes. */
  if (op === 'generate') {
    const cid = str(b.course_id, 61);
    if (!CID.test(cid)) return fail(400, 'BAD_COURSE');
    if (!(await mayTouch(cid))) return fail(403, 'FORBIDDEN');
    let dates = Array.isArray(b.dates) ? b.dates.map(d => String(d)).filter(d => DATE.test(d)) : [];
    dates = [...new Set(dates)].slice(0, 400);
    if (!dates.length) return fail(400, 'NO_DATES');
    const startTime = str(b.start_time, 20) || null;
    const dur = Math.min(600, Math.max(1, parseInt(b.duration_min, 10) || 60));
    const tid = isTeacher ? w.user.id : (await courseTeacher(cid)) || null;
    /* one Zoom room reused for every generated class (the "fixed link"), or a manual default link */
    let source = 'manual', link = str(b.join_url, 500) || null, zid = null;
    if (b.zoom) {
      source = 'zoom';
      const firstDate = dates.slice().sort()[0];
      const mt = await ZOOM.createMeeting(tid, { topic: cid, startISO: iso(firstDate, startTime), duration: dur });
      if (!mt.ok) return fail(mt.code === 'ZOOM_NOT_CONFIGURED' ? 400 : 502, mt.code);
      link = mt.join_url; zid = mt.id;
    }
    const startMin = toMin(startTime);
    /* dates this course already has (any status) */
    const ex = await SB.rest('class_sessions?course_id=eq.' + enc(cid) + '&select=date');
    if (ex === null) return fail(503, 'DB_ERROR');
    const have = new Set(ex.map(r => r.date));
    /* the teacher's other live classes on these dates, fetched once, for the clash check */
    const byDate = {};
    if (tid && startMin != null) {
      const others = await SB.rest('class_sessions?teacher_id=eq.' + enc(tid) + '&status=neq.cancelled&date=in.(' + dates.map(enc).join(',') + ')&select=date,start_time,duration_min');
      if (others === null) return fail(503, 'DB_ERROR');
      others.forEach(o => { (byDate[o.date] = byDate[o.date] || []).push(o); });
    }
    const clashOn = d => (byDate[d] || []).some(o => { const bs = toMin(o.start_time); if (bs == null || startMin == null) return false; return startMin < bs + (o.duration_min || 60) && bs < startMin + dur; });
    const hol = await holidaysIn(dates);
    const rows = []; let skipped = 0;
    dates.forEach(d => {
      if (have.has(d) || hol.has(d) || clashOn(d)) { skipped++; return; }
      rows.push({ course_id: cid, teacher_id: tid, title: null, date: d, start_time: startTime, duration_min: dur, join_source: source, join_url: link, zoom_meeting_id: zid, status: 'scheduled', created_by: w.user.id });
    });
    if (!rows.length) return res.status(200).json({ ok: true, added: 0, skipped });
    const r = await SB.write('POST', 'class_sessions', rows);
    if (!r.ok) return fail(503, 'DB_ERROR');
    return res.status(200).json({ ok: true, added: rows.length, skipped });
  }

  if (op === 'create') {
    const cid = str(b.course_id, 61);
    if (!CID.test(cid)) return fail(400, 'BAD_COURSE');
    if (!(await mayTouch(cid))) return fail(403, 'FORBIDDEN');
    const date = str(b.date, 10); if (!DATE.test(date)) return fail(400, 'BAD_DATE');
    const source = b.join_source === 'zoom' ? 'zoom' : 'manual';
    const tid = isTeacher ? w.user.id : (await courseTeacher(cid)) || null;
    const startTime = str(b.start_time, 20) || null;
    const dur = Math.min(600, Math.max(1, parseInt(b.duration_min, 10) || 60));
    if ((await holidaysIn([date])).size) return fail(409, 'HOLIDAY');
    if (await clashes(tid, date, toMin(startTime), dur, null)) return fail(409, 'TIME_CONFLICT');
    let joinUrl = source === 'manual' ? (str(b.join_url, 500) || null) : null, zid = null;
    if (source === 'zoom') {
      const mt = await ZOOM.createMeeting(tid, { topic: str(b.title, 160) || cid, startISO: iso(date, startTime), duration: dur });
      if (!mt.ok) return fail(mt.code === 'ZOOM_NOT_CONFIGURED' ? 400 : 502, mt.code);
      joinUrl = mt.join_url; zid = mt.id;
    }
    const row = {
      course_id: cid,
      teacher_id: tid,
      title: str(b.title, 160) || null,
      date,
      start_time: startTime,
      duration_min: dur,
      join_source: source,
      join_url: joinUrl,
      zoom_meeting_id: zid,
      status: 'scheduled',
      created_by: w.user.id,
    };
    /* a Zoom auto-link is filled by the Zoom step later; manual link is used as typed */
    const r = await SB.write('POST', 'class_sessions?select=*', row);
    if (!r.ok) return fail(503, 'DB_ERROR');
    return res.status(200).json({ ok: true, session: r.rows[0] || null });
  }

  const id = str(b.id, 40); if (!UUID.test(id)) return fail(400, 'BAD_ID');
  /* load the session to check the caller owns its course */
  const found = await SB.rest('class_sessions?id=eq.' + enc(id) + '&select=id,course_id,teacher_id,date,start_time,duration_min&limit=1');
  if (found === null) return fail(503, 'DB_ERROR');
  if (!found.length) return fail(404, 'NOT_FOUND');
  const cur = found[0];
  if (!(await mayTouch(cur.course_id))) return fail(403, 'FORBIDDEN');

  if (op === 'cancel') {
    const r = await SB.patchRows('class_sessions?id=eq.' + enc(id), { status: 'cancelled', updated_at: new Date().toISOString() });
    try { await require('../classmail').forget(id); } catch (e) { /* the next reminder run cancels the waiting mails */ }
    if (r !== true) return fail(503, 'DB_ERROR');
    return res.status(200).json({ ok: true });
  }
  if (op === 'delete') {
    if (!isAdmin) return fail(403, 'FORBIDDEN');   /* only an admin hard-deletes */
    const r = await SB.write('DELETE', 'class_sessions?id=eq.' + enc(id), undefined);
    if (!r.ok) return fail(503, 'DB_ERROR');
    try { await require('../classmail').forget(id); } catch (e) { /* the next reminder run cancels the waiting mails */ }
    return res.status(200).json({ ok: true });
  }
  /* update */
  const patch = { updated_at: new Date().toISOString() };
  if (b.date != null) { const d = str(b.date, 10); if (!DATE.test(d)) return fail(400, 'BAD_DATE'); patch.date = d; }
  if (b.title != null) patch.title = str(b.title, 160) || null;
  if (b.start_time != null) patch.start_time = str(b.start_time, 20) || null;
  if (b.duration_min != null) patch.duration_min = Math.min(600, Math.max(1, parseInt(b.duration_min, 10) || 60));
  if (b.status != null && ['scheduled', 'done', 'cancelled'].includes(b.status)) patch.status = b.status;
  if (b.join_source != null) {
    patch.join_source = b.join_source === 'zoom' ? 'zoom' : 'manual';
    if (patch.join_source === 'manual' && b.join_url != null) patch.join_url = str(b.join_url, 500) || null;
  } else if (b.join_url != null) patch.join_url = str(b.join_url, 500) || null;
  /* if the timing changed, re-check the teacher does not now clash with another class */
  if (patch.date && (await holidaysIn([patch.date])).size) return fail(409, 'HOLIDAY');
  if (patch.date || patch.start_time !== undefined || patch.duration_min) {
    const date = patch.date || cur.date;
    const startStr = patch.start_time !== undefined ? patch.start_time : cur.start_time;
    const dur = patch.duration_min || cur.duration_min || 60;
    const tid = isTeacher ? w.user.id : (cur.teacher_id || (await courseTeacher(cur.course_id)));
    if (await clashes(tid, date, toMin(startStr), dur, id)) return fail(409, 'TIME_CONFLICT');
  }
  const r = await SB.patchRows('class_sessions?id=eq.' + enc(id), patch);
  if (r !== true) return fail(503, 'DB_ERROR');
  return res.status(200).json({ ok: true });
};
