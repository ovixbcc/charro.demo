/* GET /api/admin/teachers?page=1&size=20   (admin only; levels super + academic)
   Returns the saved teacher applications (newest first, all saved fields, status) and, separately, approved teachers (profiles.role = 'teacher').
   POST approves or rejects one application (see below).
   ?view=names returns the approved teachers (id, name, e-mail, joined) for the payout and CRM pages (also for level accounts),
   and takes q (name, e-mail or a whole account id), from / to (Dhaka days they joined) and page / size.
   Files are NOT linked here: the admin asks /api/admin/file for a short-lived link per file. */
const SB = require('../../api/_sb');
const { requireRole } = require('../../api/_auth');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/* POST { id, decision: 'approved' | 'rejected' }
   Only the account that actually submitted the application (user_id, set by the server from a verified login) can get the teacher role.
   The typed e-mail is never used for that. Admin and institution accounts keep their role.
   Rejecting an application that was approved before takes the teacher role back, unless another approved application remains.
   The role is changed first: if saving the status then fails, pressing the button again completes it. */
const decide = async (req, res, who) => {
  const fail = (st, code) => res.status(st).json({ ok: false, code });
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  const id = String((b && b.id) || ''), decision = b && b.decision;
  if (!UUID.test(id) || !['approved', 'rejected'].includes(decision)) return fail(400, 'BAD_BODY');
  const found = await SB.rest('teacher_applications?id=eq.' + id + '&select=id,user_id,review_status,email,full_name');
  if (found === null) return fail(503, 'DB_ERROR');
  if (!found.length) return fail(404, 'NOT_FOUND');
  const app = found[0], uid = app.user_id;
  let account = 'nolink';
  if (uid) {
    const p = await SB.rest('profiles?id=eq.' + encodeURIComponent(uid) + '&select=role');
    if (p === null) return fail(503, 'DB_ERROR');
    const role = p[0] && p[0].role;
    if (!role) account = 'nolink';
    else if (role === 'admin' || role === 'institution') account = 'kept';
    else if (decision === 'approved') {
      if (role === 'teacher') account = 'already';
      else { if ((await SB.patchRows('profiles?id=eq.' + encodeURIComponent(uid) + '&role=eq.student', { role: 'teacher' })) !== true) return fail(503, 'DB_ERROR'); account = 'granted'; }
    } else if (role === 'teacher' && app.review_status === 'approved') {
      const other = await SB.rest('teacher_applications?user_id=eq.' + encodeURIComponent(uid) + '&review_status=eq.approved&id=neq.' + id + '&select=id&limit=1');
      if (other === null) return fail(503, 'DB_ERROR');
      if (other.length) account = 'still';
      else { if ((await SB.patchRows('profiles?id=eq.' + encodeURIComponent(uid) + '&role=eq.teacher', { role: 'student' })) !== true) return fail(503, 'DB_ERROR'); account = 'removed'; }
    } else account = 'unchanged';
  }
  if ((await SB.patchRows('teacher_applications?id=eq.' + id, { review_status: decision })) !== true) return fail(503, 'DB_ERROR');
  /* Who approved or rejected whom is kept in the decision log (admin_history), like every other admin action:
     making someone a mentor is the most sensitive thing this panel does. A logging problem never undoes the decision. */
  try { await SB.insertRow('admin_history', { collection: 'teacher_decisions', record_id: id, action: 'update', by_user: (who && who.user && who.user.id) || null,
    data: { decision, was: app.review_status || '', account, applicant: uid || null, name: app.full_name || '' } }); } catch (e) { console.error('decision log', String(e.message || e)); }
  /* tell the applicant, once, after the decision is safely saved; a mail problem never undoes it */
  if (app.review_status !== decision) {
    try {
      const MAIL = require('../mail'); let to = app.email || '', nm = app.full_name || '';
      if (!to && uid) { const pr = await SB.rest('profiles?id=eq.' + encodeURIComponent(uid) + '&select=email,full_name'); if (Array.isArray(pr) && pr[0]) { to = pr[0].email || ''; nm = nm || pr[0].full_name || ''; } }
      if (to) await (decision === 'approved' ? MAIL.teacherApproved : MAIL.teacherRejected)({ appId: id, email: to, name: nm });
    } catch (e) { console.error('decision mail', String(e.message || e)); }
  }
  res.status(200).json({ ok: true, review: decision, account });
};

/* GET ?view=profile: how complete every mentor's profile is, for the Mentors CRM. The same five checks the mentor portal shows,
   each worth 20%. Only yes/no per check leaves the server, never the private Drive link. null = the database could not be read. */
const profileStatus = async () => {
  const K = require('../catalog');
  const t = await SB.rest('profiles?role=eq.teacher&select=id&order=created_at.desc&limit=2000');
  if (!Array.isArray(t)) return null;
  const ids = t.map(x => x.id).filter(x => UUID.test(x || ''));
  const [web, cont] = await Promise.all(['teacher_web', 'teacher_content'].map(c => SB.rest('admin_records?collection=eq.' + c + '&deleted_at=is.null&select=id,data&limit=2000')));
  if (!Array.isArray(web) || !Array.isArray(cont)) return null;
  const apps = [];
  for (let i = 0; i < ids.length; i += 100) {
    const a = await SB.rest('teacher_applications?user_id=in.(' + ids.slice(i, i + 100).join(',') + ')&review_status=eq.approved&select=user_id,video_url,bio&order=created_at.desc');
    if (!Array.isArray(a)) return null;
    apps.push(...a);
  }
  const of = list => new Map(list.map(x => [x.id, x.data || {}])), W = of(web), C = of(cont), A = new Map();
  apps.forEach(a => { if (!A.has(a.user_id)) A.set(a.user_id, a); });
  const out = {};
  ids.forEach(id => {
    const a = A.get(id) || {}, c = C.get(id) || {}, checks = K.profileChecks(a.video_url, a.bio, W.get(id), c.intro);
    const v = Object.values(checks);
    out[id] = { pct: Math.round(v.filter(Boolean).length * 100 / v.length), checks, submitted: !!c.submitted };
  });
  return out;
};

const FIND = require('./_find');
const INTENT = require('./_intent');
const ATTR = require('../attribution');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ ok: false, code: 'METHOD' });
  const names = req.method === 'GET' && !!req.query && req.query.view === 'names';   /* the payout page needs teacher names only */
  const who = await requireRole(req, res, ['admin'], names ? ['super', 'accounts', 'academic'] : ['super', 'academic']); if (!who) return;
  if (req.method === 'POST') return decide(req, res, who);
  const qy = req.query || {}, term = FIND.term(qy.q), span = FIND.range(qy, 'created_at');
  if (qy.view === 'profile') {
    const profiles = await profileStatus();
    return profiles ? res.status(200).json({ ok: true, profiles }) : res.status(503).json({ ok: false, code: 'DB_ERROR' });
  }
  if (qy.view === 'notapplied') {
    /* signed in from Become a Mentor, no application sent yet (see _intent.js); searched here on name, e-mail or phone */
    let all = await INTENT();
    if (all !== null && qy.source) { const f = String(qy.source).toLowerCase().trim(); all = all.filter(r => ATTR.sourceOf(r.attribution).label.toLowerCase() === f || ATTR.sourceOf(r.attribution).source === f); }
    if (all === null) return res.status(503).json({ ok: false, code: 'DB_ERROR' });
    const low = term.toLowerCase(), fromD = FIND.day(qy.from), toD = FIND.day(qy.to);
    const day = x => { const d = new Date(new Date(x).getTime() + 6 * 3600000); return isNaN(d) ? '' : d.toISOString().slice(0, 10); };
    const rows = all.filter(r => (!low || [r.name, r.email, r.phone, r.sid].join(' ').toLowerCase().includes(low)) && (!fromD || day(r.joined) >= fromD) && (!toD || day(r.joined) <= toD));
    return res.status(200).json({ ok: true, notApplied: { total: rows.length, rows } });
  }
  /* a teacher id (20007) is matched as a number, a whole account uuid on its own */
  const byId = FIND.isShort(term) ? '&short_id=eq.' + FIND.shortOf(term) : FIND.idEq('id', term);
  const find = byId || (term ? FIND.ilike(['full_name', 'email'], term) : '');
  const TSEL = 'profiles?role=eq.teacher&select=id,short_id,full_name,email,phone,created_at&order=created_at.desc';
  const TSEL0 = 'profiles?role=eq.teacher&select=id,full_name,email,phone,created_at&order=created_at.desc';
  const tRow = x => ({ id: x.id, sid: x.short_id || null, name: x.full_name || x.email || '', email: x.email || '', phone: String(x.phone || '').trim(), joined: x.created_at });
  /* short_id may not be applied yet: ask for it, fall back without it, so the panel never breaks */
  const tPage = async (lo, hi) => (await SB.restPage(TSEL + find + span, lo, hi)) || (await SB.restPage(TSEL0 + (FIND.isShort(term) ? '' : find) + span, lo, hi));
  if (names && qy.ids) {
    /* names for specific account ids (any role): the class-link page lists the owner of every course, an admin who teaches included */
    const ids = String(qy.ids).split(',').map(x => x.trim()).filter(x => UUID.test(x)).slice(0, 200);
    if (!ids.length) return res.status(200).json({ ok: true, teachers: { total: 0, rows: [] } });
    let p = await SB.rest('profiles?id=in.(' + ids.join(',') + ')&select=id,short_id,full_name,email');
    if (p === null) p = await SB.rest('profiles?id=in.(' + ids.join(',') + ')&select=id,full_name,email');
    if (p === null) return res.status(503).json({ ok: false, code: 'DB_ERROR' });
    return res.status(200).json({ ok: true, teachers: { total: p.length, rows: p.map(tRow) } });
  }
  if (names) {
    /* asked without a size, this is the name list the payout and CRM pages need whole, not one page of it */
    const size = qy.size ? FIND.size(qy.size) : 500, page = FIND.page(qy.page), from = (page - 1) * size;
    const t = await tPage(from, from + size - 1);
    if (!t) return res.status(503).json({ ok: false, code: 'DB_ERROR' });
    const rows = t.rows.map(tRow);
    /* A mentor gave a phone number on the application. An older account may not have it on the profile yet: show that number
       rather than an empty cell (best effort: the list still opens if this lookup fails). */
    const bare = rows.filter(r => !r.phone).map(r => r.id).filter(x => UUID.test(x)).slice(0, 200);
    if (bare.length) { try { const ap = await SB.rest('teacher_applications?user_id=in.(' + bare.join(',') + ')&review_status=eq.approved&select=user_id,phone,created_at&order=created_at.desc');
      if (Array.isArray(ap)) { const ph = {}; ap.forEach(a => { if (a.user_id && a.phone && !ph[a.user_id]) ph[a.user_id] = String(a.phone).trim(); }); rows.forEach(r => { if (!r.phone && ph[r.id]) r.phone = ph[r.id]; }); } } catch (e) { /* the phone is a help, not a condition */ } }
    return res.status(200).json({ ok: true, page, size, q: term, from: FIND.day(qy.from), to: FIND.day(qy.to), teachers: { total: t.total, rows } });
  }

  const size = FIND.size(qy.size), page = FIND.page(qy.page), from = (page - 1) * size;
  const aFind = FIND.idEq('user_id', term) || (term ? FIND.ilike(['full_name', 'email', 'phone', 'ref', 'institution'], term) : '');
  /* filter tabs: new = still pending and sent in the last 3 days; pending / approved / rejected = that review status */
  const st = String(qy.status || ''), aStat = st === 'new' ? '&review_status=eq.pending&created_at=gte.' + encodeURIComponent(new Date(Date.now() - 3 * 86400000).toISOString())
    : ['pending', 'approved', 'rejected'].includes(st) ? '&review_status=eq.' + st : '';
  const apps = await SB.restPage('teacher_applications?select=*&order=created_at.desc' + aFind + aStat + span + ATTR.filter(qy.source), from, from + size - 1);
  const tch = await tPage(0, 999);
  if (!apps || !tch) return res.status(503).json({ ok: false, code: 'DB_ERROR' });
  /* which account (if any) sent each application, so the admin can see who would become a teacher */
  const ids = [...new Set(apps.rows.map(a => a.user_id).filter(x => UUID.test(x || '')))];
  const acc = ids.length ? await SB.rest('profiles?id=in.(' + ids.join(',') + ')&select=id,email,role') : [];
  if (acc === null) return res.status(503).json({ ok: false, code: 'DB_ERROR' });
  const accOf = a => { const p = acc.find(x => x.id === a.user_id); return p ? { id: p.id, email: p.email || '', role: p.role } : null; };
  res.status(200).json({
    ok: true, page, size, q: term, from: FIND.day(qy.from), to: FIND.day(qy.to),
    applications: { total: apps.total, rows: apps.rows.map(a => ({ account: accOf(a), id: a.id, ref: a.ref, name: a.full_name, phone: a.phone, email: a.email, district: a.district, institution: [a.institution, a.institution2].filter(Boolean).join(' · '), dept: a.dept, status: a.status, year: a.year, subjects: a.subjects || [], programs: a.programs || [], formats: a.formats || [], versions: a.versions || [], subjectsOther: a.subjects_other || '', experience: a.experience_years, bio: a.bio, referral: a.referral, review: a.review_status, at: a.created_at, source: ATTR.sourceOf(a.attribution).label, files: (a.files || []).map(f => ({ key: f.key, name: f.name, size: f.size, path: f.path })) })) },
    teachers: { total: tch.total, rows: tch.rows.map(tRow) },
  });
};
