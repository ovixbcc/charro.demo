/* POST /api/forms  — saves the public forms (teacher application, contact, institution application).
   Body: { type: 'teacher'|'contact'|'institution', data: {...}, files: [{key,name,size,type}] }
   Returns { ok:true, ref, uploads:[{key,url}] } only after the row is really saved; otherwise { ok:false, error }.
   Needs SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (already set for payments) and supabase/forms.sql applied. */
const SB = require('./_sb');
const { identify } = require('./_auth');
const TH = require('./_throttle');
const BUCKET = 'form-files';
const MAXB = 5 * 1048576;
const PHONE = /^(?:\+?88)?01[3-9]\d{8}$/, EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FILE_RULES = {
  teacher: { cv: /\.(pdf|docx?)$/i, idDoc: /\.(pdf|jpe?g|png)$/i, certs: /\.(pdf|jpe?g|png)$/i, photo: /\.(jpe?g|png)$/i },
  institution: { logo: /\.(jpe?g|png)$/i },
  contact: {},
};
const MIME = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, n);
const list = (v, n, m) => (Array.isArray(v) ? v : []).slice(0, m).map(x => str(x, n)).filter(Boolean);
const code = p => p + String(10000 + Math.floor(Math.random() * 89999));
const bad = (res, status, error) => res.status(status).json({ ok: false, error });

/* ---- how often the same person may send a public form ----
   These endpoints are open to anyone, so one script could fill the tables (and the admin's inbox) in minutes.
   We count what is already saved — by mobile number, by account and in total — and refuse politely when it is
   clearly too much. Counting uses the columns the tables already have, so no database change is needed.
   A counting problem never blocks a real person: if the count cannot be read, the form goes through. */
const enc = encodeURIComponent;
const countSince = async (table, filter, minutes) => {
  try {
    const since = new Date(Date.now() - minutes * 60000).toISOString();
    const r = await SB.restPage(table + '?select=id&created_at=gte.' + enc(since) + (filter || ''), 0, 0);
    return r ? r.total : -1;   /* -1 = could not count */
  } catch (e) { return -1; }
};
const over = (n, max) => n >= 0 && n >= max;
/* -> an error code when this submission should be refused, otherwise '' */
const tooMany = async (table, phone, uid) => {
  const digits = String(phone || '').replace(/\D/g, '').replace(/^88/, '');
  const [byPhone, byUser, all] = await Promise.all([
    digits ? countSince(table, '&phone=like.*' + enc(digits) + '*', 60) : Promise.resolve(0),
    uid ? countSince(table, '&user_id=eq.' + enc(uid), 60) : Promise.resolve(0),
    countSince(table, '', 10),
  ]);
  if (over(byPhone, 3)) return 'TOO_MANY';          /* same number, 3 in the last hour */
  if (over(byUser, 5)) return 'TOO_MANY';           /* same account, 5 in the last hour */
  if (over(all, 60)) return 'BUSY';                 /* a flood from anywhere: 60 in ten minutes */
  return '';
};

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return bad(res, 405, 'METHOD');
  if (!SB.on()) return bad(res, 503, 'NOT_CONFIGURED');
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  if (!b || typeof b !== 'object') return bad(res, 400, 'BAD_BODY');
  const type = b.type, d = b.data && typeof b.data === 'object' ? b.data : {};

  /* A page that breaks in a student's browser used to be invisible to us: they simply left. The site now
     reports the error here. No login is needed (a broken home page is the case that matters most) and
     nothing identifying is kept — no account id, no e-mail, and the address is stored without its query
     string, which can carry a token. Identical errors are counted on one record instead of piling up. */
  if (type === 'jserror') {
    const t = TH.check(req, 'jserror', { per: 10, all: 300, every: 600000 });
    if (t) return res.status(200).json({ ok: true, skipped: t });   /* never argue with a broken page */
    const clip = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, n);
    const msg = clip(d.msg, 300); if (msg.length < 3) return res.status(200).json({ ok: true });
    const page = clip(String(d.url || '').split('?')[0], 200);
    const rec = { msg, src: clip(d.src, 200), line: Math.max(0, Math.min(999999, parseInt(d.line, 10) || 0)),
      stack: clip(d.stack, 1200), page, hash: clip(d.hash, 60), ua: clip(d.ua, 200),
      role: ['visitor', 'student', 'teacher', 'admin'].includes(d.role) ? d.role : 'visitor',
      at: new Date().toISOString() };
    /* one record per distinct error, with a count — so a storm cannot fill the table */
    let a1 = 2166136261; const kk = rec.msg + '|' + rec.src + '|' + rec.line + '|' + rec.hash;
    for (let i = 0; i < kk.length; i++) a1 = Math.imul(a1 ^ kk.charCodeAt(i), 16777619) >>> 0;
    const id = 'e' + a1.toString(36);
    try {
      const have = await SB.rest('admin_records?collection=eq.js_errors&id=eq.' + enc(id) + '&select=id,data,version&limit=1');
      if (Array.isArray(have) && have[0]) {
        const old = have[0].data || {};
        await SB.patchRows('admin_records?collection=eq.js_errors&id=eq.' + enc(id),
          { data: Object.assign({}, old, rec, { id, first: old.first || rec.at, count: Math.min(99999, (+old.count || 1) + 1) }) });
      } else {
        await SB.insertRow('admin_records', { collection: 'js_errors', id, data: Object.assign({ id, first: rec.at, count: 1 }, rec) });
      }
    } catch (e) { /* losing one report must never break the page that sent it */ }
    return res.status(200).json({ ok: true });
  }

  /* a partner's link or QR code was opened: count the visit. No login; throttled; says nothing about whether the code exists. */
  if (type === 'affvisit') {
    if (!TH.check(req, 'affvisit', { per: 12, all: 600, every: 600000 })) { try { await require('../server/affiliate').visit(d.code); } catch (e) { /* ignore */ } }
    return res.status(200).json({ ok: true });
  }

  /* A professional's application (doctor, engineer, psychologist …). Kept in the admin store (server/pro.js); it always belongs to a
     signed-in plain account. The answer has the one-time upload addresses for the ID document, the certificates and the photo. */
  if (type === 'professional') {
    if (d.website) return res.status(200).json({ ok: true, ref: 'CHT-X-00000', uploads: [] });
    const wp = await identify(req);
    if (!wp.ok) return res.status(wp.status === 503 ? 503 : 401).json({ ok: false, error: wp.status === 503 ? 'ROLE_LOOKUP_FAILED' : 'LOGIN_REQUIRED' });
    if (wp.viewAs) return res.status(403).json({ ok: false, code: 'VIEW_ONLY' });
    if (TH.check(req, 'professional', { per: 6, all: 200, every: 3600000 })) return bad(res, 429, 'TOO_MANY');
    try { const out = await require('../server/pro').apply(wp.user, wp.role, d, b.files); return res.status(200).json({ ok: true, ref: out.ref, uploads: out.uploads }); }
    catch (e) { return bad(res, e.status || 503, e.code || 'SAVE_FAILED'); }
  }

  /* An affiliate partner's application. It is kept in the admin store (server/affiliate.js), not in a form table, and it always
     belongs to a signed-in plain account. The answer has the one-time upload addresses for the NID pictures. */
  if (type === 'affiliate') {
    if (d.website) return res.status(200).json({ ok: true, ref: 'CHT-X-00000', uploads: [] });
    const wa = await identify(req);
    if (!wa.ok) return res.status(wa.status === 503 ? 503 : 401).json({ ok: false, error: wa.status === 503 ? 'ROLE_LOOKUP_FAILED' : 'LOGIN_REQUIRED' });
    if (wa.viewAs) return res.status(403).json({ ok: false, code: 'VIEW_ONLY' });
    const ta = TH.check(req, 'affiliate', { per: 6, all: 200, every: 3600000 });
    if (ta) return bad(res, 429, 'TOO_MANY');
    try { const out = await require('../server/affiliate').apply(wa.user, wa.role, d, b.files); return res.status(200).json({ ok: true, ref: out.ref, uploads: out.uploads }); }
    catch (e) { return bad(res, e.status || 503, e.code || 'SAVE_FAILED'); }
  }

  /* a webinar registration by a person who is NOT logged in (server/webinar.js has the rules). A logged-in person uses /api/me. */
  if (type === 'webreg') {
    if (d.website) return res.status(200).json({ ok: true });
    if (TH.check(req, 'webreg', { per: 8, all: 600, every: 600000 })) return res.status(429).json({ ok: false, code: 'TOO_MANY' });
    try { await require('../server/webinar').registerGuest(d); return res.status(200).json({ ok: true }); }
    catch (e) { return res.status(e.status || 503).json(Object.assign({ ok: false, code: e.status ? e.code : 'DB_ERROR' }, e.extra || {})); }
  }
  /* the personal joining link of such a person opens the webinar's classroom */
  if (type === 'webjoin') {
    if (TH.check(req, 'webjoin', { per: 30, all: 2000, every: 600000 })) return res.status(429).json({ ok: false, code: 'TOO_MANY' });
    try { return res.status(200).json(Object.assign({ ok: true }, await require('../server/classroom').enterGuest(String(d.wid || ''), String(d.k || '')))); }
    catch (e) { return res.status(e.status || 503).json(Object.assign({ ok: false, code: e.status && e.code ? e.code : 'DB_ERROR' }, e.extra || {})); }
  }

  if (!FILE_RULES[type]) return bad(res, 400, 'BAD_TYPE');
  if (d.website) return res.status(200).json({ ok: true, ref: 'CHT-X-00000', uploads: [] }); /* honeypot: bots fill the hidden field; pretend success, save nothing */

  /* optional login: attach user id only if the token verifies (never trust an id from the browser) */
  const auth = String(req.headers.authorization || ''); const u = /^Bearer\s+\S+/.test(auth) ? await SB.verifyUser(auth.replace(/^Bearer\s+/, '')) : null;
  if (u && u.viewAs) return res.status(403).json({ ok: false, code: 'VIEW_ONLY' });   /* a "view as" pass never sends a form */
  const uid = u ? u.id : null;

  let row, table, ref = null;
  if (type === 'contact') {
    row = { name: str(d.name, 120), phone: str(d.phone, 20), email: str(d.email, 160), topic: str(d.topic, 20), message: str(d.message, 3000), user_id: uid };
    if (row.name.length < 2 || !PHONE.test(row.phone.replace(/[\s-]/g, '')) || row.message.length < 3) return bad(res, 400, 'INVALID');
    if (row.email && !EMAIL.test(row.email)) return bad(res, 400, 'INVALID');   /* optional, but must be an e-mail when given */
    if (!row.email) row.email = null;
    table = 'contact_messages';
    const t0 = await tooMany(table, row.phone, uid);
    if (t0) return bad(res, 429, t0);
  } else if (type === 'teacher') {
    /* A teacher application must belong to a real account: approving it turns THAT account into a teacher, and the
       e-mail is taken from the account, never from the form (so it cannot be pointed at somebody else). */
    if (!u) return bad(res, 401, 'LOGIN_REQUIRED');
    /* Only a plain account applies to teach. An admin account must not: approving the application would turn the
       admin's own account into a mentor and take away the admin panel. An already approved mentor is stopped by
       the ALREADY_APPLIED check below. The role comes from the database, never from the browser. */
    const wf = await identify(req);
    if (!wf.ok) return bad(res, 503, 'ROLE_LOOKUP_FAILED');   /* never accept an application when the role could not be read */
    if (wf.role === 'admin') return bad(res, 403, 'ADMIN_CANNOT_APPLY');
    /* an affiliate partner (or someone who has applied to be one) is never a mentor: the owner keeps the two kinds of account apart */
    if (wf.role === 'affiliate') return bad(res, 403, 'AFFILIATE_CANNOT_APPLY');
    try { if (await require('../server/affiliate').isPartner(u.id)) return bad(res, 403, 'AFFILIATE_CANNOT_APPLY'); } catch (e) { return bad(res, 503, 'ROLE_LOOKUP_FAILED'); }
    /* the same for a professional (or an applicant): a professional's account is never a mentor's */
    if (wf.role === 'professional') return bad(res, 403, 'PROFESSIONAL_CANNOT_APPLY');
    try { if (await require('../server/pro').isPro(u.id)) return bad(res, 403, 'PROFESSIONAL_CANNOT_APPLY'); } catch (e) { return bad(res, 503, 'ROLE_LOOKUP_FAILED'); }
    ref = code('CHT-T-');
    const exp = d.experience_years === '' || d.experience_years == null ? null : Number(d.experience_years);
    row = { ref, full_name: str(d.fullName, 120), phone: str(d.phone, 20), email: str(u.email || '', 160), district: str(d.district, 60), institution: str(d.institution, 160), institution2: str(d.institution2, 160), dept: str(d.dept, 120), status: str(d.status, 20), year: str(d.year, 40),
      subjects: list(d.subjects, 40, 30), programs: list(d.programs, 40, 30), formats: list(d.formats, 40, 10), versions: list(d.versions, 20, 5), subjects_other: str(d.subjectsOther, 200),
      experience_years: exp != null && isFinite(exp) && exp >= 0 && exp <= 60 ? exp : null,
      bio: str(d.bio, 3000), referral: str(d.referral, 40), user_id: uid };
    if (row.full_name.length < 3 || !PHONE.test(row.phone.replace(/[\s-]/g, '')) || !EMAIL.test(row.email) || !row.subjects.length || !row.programs.length || row.bio.split(/\s+/).filter(Boolean).length < 20) return bad(res, 400, 'INVALID');
    table = 'teacher_applications';
    /* one application per account at a time: a second one while the first is waiting (or already approved) would
       just confuse the admin. After a rejection the person may apply again. */
    const mineA = await SB.rest('teacher_applications?user_id=eq.' + enc(u.id) + '&select=review_status&order=created_at.desc&limit=5');
    if (Array.isArray(mineA) && mineA.some(x => x.review_status === 'pending' || x.review_status === 'approved')) return bad(res, 409, 'ALREADY_APPLIED');
    const t1 = await tooMany(table, row.phone, uid);
    if (t1) return bad(res, 429, t1);
  } else {
    ref = code('CHT-I-');
    const est = parseInt(d.est, 10);
    row = { ref, name: str(d.name, 160), type: str(d.type, 20), est_students: isFinite(est) && est >= 0 && est < 1e6 ? est : null, address: str(d.address, 300), contact_person: str(d.contact, 120), designation: str(d.desig, 80), phone: str(d.phone, 20), email: str(d.email, 160), requirements: str(d.msg, 3000), user_id: uid };
    if (row.name.length < 3 || !row.address || !row.contact_person || !PHONE.test(row.phone.replace(/[\s-]/g, '')) || !EMAIL.test(row.email)) return bad(res, 400, 'INVALID');
    table = 'institution_applications';
    const t2 = await tooMany(table, row.phone, uid);
    if (t2) return bad(res, 429, t2);
  }

  /* files: validate names/sizes/types, build storage paths (server-chosen; client names are only stored as labels) */
  const rules = FILE_RULES[type], files = [], uploads = [];
  const fin = (Array.isArray(b.files) ? b.files : []).slice(0, 8);
  const folder = (type === 'teacher' ? 'teacher/' : 'inst/') + (ref || 'x') + '/';
  for (const f of fin) {
    const key = str(f && f.key, 12), name = str(f && f.name, 120), size = Number(f && f.size), ext = (name.split('.').pop() || '').toLowerCase();
    if (!rules[key] || !rules[key].test(name) || !(size > 0 && size <= MAXB) || !MIME[ext]) return bad(res, 400, 'BAD_FILE');
    files.push({ key, name, size, path: folder + key + '-' + files.length + '.' + ext, mime: MIME[ext] });
  }
  /* The CV, the ID document and the photo are required on the form; the server insists too, so an application cannot be
     sent around the page without the documents the admin needs to verify a mentor. */
  if (type === 'teacher' && !['cv', 'idDoc', 'photo'].every(k => files.some(f => f.key === k))) return bad(res, 400, 'FILES_REQUIRED');
  if (type !== 'contact') row.files = files.map(f => ({ key: f.key, path: f.path, name: f.name, size: f.size }));

  /* where the visitor came from; cleaned, never trusted. The key is added ONLY when there is a value: even a null in the row makes
     Supabase refuse the whole insert when the attribution column is not there yet. */
  const attr = require('../server/attribution').clean(b.attribution);
  if (attr) row.attribution = attr;
  const insert = r => SB.insertRow(table, r);
  let ok = await insert(row);
  /* the attribution column may not be there yet: save the form without it */
  if (ok !== true && 'attribution' in row) { delete row.attribution; ok = await insert(row); }
  /* versions / subjects_other need the newer columns; if that SQL has not been applied yet, save the application
     without them rather than losing it. (row has no attribution any more here, so this copy has none either.) */
  if (ok !== true && type === 'teacher') {
    const r2 = Object.assign({}, row); delete r2.attribution; delete r2.versions; delete r2.subjects_other; delete r2.institution2;
    ok = await insert(r2);
  }
  /* same for the contact form's e-mail column: never lose a message because the column is not there yet */
  if (ok !== true && type === 'contact') { const r2 = Object.assign({}, row); delete r2.attribution; delete r2.email; ok = await insert(r2); }
  /* every Supabase answer is already logged by api/_sb.js (status and the first 200 characters of its error text); this line says which form it was */
  if (ok !== true) { console.error('forms SAVE_FAILED', type, table, ok === null ? 'database not configured' : 'every insert attempt was refused; see the "Supabase POST" lines just above'); return bad(res, 503, 'SAVE_FAILED'); }
  /* A copy of every contact message goes to hello@chaatro.com. The message is already saved: a mail problem never fails it. */
  if (type === 'contact') { try { await require('../server/mail').newContact(row); } catch (e) { console.error('contact mail', String(e.message || e)); } }
  /* Tell the reviewers by e-mail that a mentor application is waiting. The application is already saved: a mail problem never fails it. */
  if (type === 'teacher') { try { await require('../server/mail').newApplication({ ref, name: row.full_name, email: row.email, phone: row.phone, institution: row.institution, subjects: row.subjects }); } catch (e) { console.error('new application mail', String(e.message || e)); } }
  /* The mentor application is where a mentor-to-be gives their mobile number for the first time: keep it on the account
     (never replacing a number already there) so no other form asks again. Never blocks the application. */
  if (type === 'teacher' && uid && row.phone) {
    try {
      const id = enc(uid), cur = await SB.rest('profiles?id=eq.' + id + '&select=phone,full_name&limit=1');
      if (Array.isArray(cur) && cur[0] && !String(cur[0].phone || '').trim()) {
        const ph = row.phone.replace(/[\s-]/g, ''), patch = { phone: ph.replace(/^\+?88/, '') };   /* PHONE above allows Bangladesh numbers only: keep the canonical 01XXXXXXXXX form the checkout uses */
        if (!String(cur[0].full_name || '').trim() && row.full_name) patch.full_name = row.full_name;
        await SB.patchRows('profiles?id=eq.' + id, patch);
      }
    } catch (e) { /* ignore */ }
  }
  for (const f of files) {
    const url = await SB.signUpload(BUCKET, f.path);
    uploads.push({ key: f.key, url: url || '', mime: f.mime });
  }
  res.status(200).json({ ok: true, ref, uploads });
};
