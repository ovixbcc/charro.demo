/* Professional services: a second kind of provider beside mentors (doctor, engineer, psychologist, digital marketer …) who will
   publish services and sell booked sessions. A professional is a separate kind of account (role 'professional'): a mentor account
   can never be one, and the reverse (owner's decision, 20 Dec 2026; plan in the project doc "Chaatro-professional-services").

   STEP 1 (this file so far): the settings, applying, the admin's decision.
     admin_records collection 'pro_settings', id 'main':
       { on (the whole section is open), share (Chaatro's % of a booking, 40), refund: { fullHours, fullPct, midHours, midPct, latePct },
         professions: [{ id, en, bn, licence (label of the registration number, '' = none asked), on }] }
     admin_records collection 'professionals', id = the applicant's account id:
       { id, ref, name, email, phone, district, profession, specialty, licence, years, bio, avatar, files:[{key,path,name,size}],
         status: 'pending' | 'approved' | 'rejected', reason, share (null = the default), created, decidedAt, decidedBy }

   Rules:
     - only a plain account may apply: never a mentor or a mentor applicant, an affiliate partner or applicant, an admin, an institution;
     - the ID document and the certificates are for the admin only: they are never sent back to the applicant or anyone else. */
const crypto = require('crypto');
const SB = require('../api/_sb');
const enc = encodeURIComponent;
const COL = 'professionals', SET = 'pro_settings', BUCKET = 'form-files';
const PHONE = /^(?:\+?88)?01[3-9]\d{8}$/;
const FILES = { idDoc: /\.(pdf|jpe?g|png)$/i, cert: /\.(pdf|jpe?g|png)$/i, photo: /\.(jpe?g|png)$/i };
const MIME = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
const MAXB = 5 * 1048576;
/* the professions the section opens with; the admin can change the list */
const DEF_PROFESSIONS = [
  { id: 'doctor', en: 'Doctor', bn: 'ডাক্তার', licence: 'BMDC registration number', on: true },
  { id: 'psychologist', en: 'Psychologist / Counsellor', bn: 'সাইকোলজিস্ট / কাউন্সেলর', licence: 'Licence or registration number', on: true },
  { id: 'engineer', en: 'Engineer', bn: 'ইঞ্জিনিয়ার', licence: '', on: true },
  { id: 'lawyer', en: 'Lawyer', bn: 'আইনজীবী', licence: 'Bar Council enrolment number', on: true },
  { id: 'accountant', en: 'Accountant / Tax adviser', bn: 'হিসাবরক্ষক / কর পরামর্শক', licence: '', on: true },
  { id: 'digital-marketing', en: 'Digital marketing', bn: 'ডিজিটাল মার্কেটিং', licence: '', on: true },
  { id: 'software', en: 'Software & IT', bn: 'সফটওয়্যার ও আইটি', licence: '', on: true },
  { id: 'design', en: 'Design & creative', bn: 'ডিজাইন ও ক্রিয়েটিভ', licence: '', on: true },
  { id: 'business', en: 'Business & career consulting', bn: 'ব্যবসা ও ক্যারিয়ার পরামর্শ', licence: '', on: true },
  { id: 'nutrition', en: 'Nutritionist / Dietitian', bn: 'পুষ্টিবিদ', licence: '', on: true },
];
const DEF = { on: false, share: 40, refund: { fullHours: 48, fullPct: 100, midHours: 24, midPct: 90, latePct: 70 } };

const mail = async (kind, d) => { try { await require('./mail').proMail(kind, d); } catch (e) { /* a mail is a courtesy after the thing is saved */ } };
const fail = (status, code) => Object.assign(new Error(code), { status, code });
const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, n);
const digits = v => String(v == null ? '' : v).replace(/[\s-]/g, '');
const pct = (v, d) => { const n = Math.round(Number(v) * 100) / 100; return isFinite(n) && n >= 0 && n <= 100 ? n : d; };

const keyOf = (c, id) => 'admin_records?collection=eq.' + c + '&id=eq.' + enc(id);
const getRow = async (c, id) => {
  const r = await SB.rest(keyOf(c, id) + '&deleted_at=is.null&select=data,version&limit=1');
  if (r === null) throw fail(503, 'DB_ERROR');
  return r[0] ? r[0].data || {} : null;
};
const putRow = async (c, id, data, by) => {
  for (let i = 0; i < 2; i++) {
    const cur = await SB.rest(keyOf(c, id) + '&select=version&limit=1');
    if (cur === null) throw fail(503, 'DB_ERROR');
    const stamp = by ? { updated_by: by, updated_at: new Date().toISOString() } : { updated_at: new Date().toISOString() };
    const w = cur.length
      ? await SB.write('PATCH', keyOf(c, id) + '&version=eq.' + cur[0].version + '&select=version', Object.assign({ data, deleted_at: null, version: cur[0].version + 1 }, stamp))
      : await SB.write('POST', 'admin_records?select=version', Object.assign({ collection: c, id, data }, stamp));
    if (w.ok && (cur.length ? w.rows.length : true)) return true;
    if (!w.ok && w.status !== 409) throw fail(503, 'DB_ERROR');
  }
  throw fail(409, 'CONFLICT');
};

/* ---------- settings ---------- */
const cleanProfessions = list => {
  const out = [], seen = new Set();
  for (const p of (Array.isArray(list) ? list : []).slice(0, 60)) {
    const en = str(p && p.en, 60), bn = str(p && p.bn, 60) || en;
    let id = str(p && p.id, 40).toLowerCase() || en.toLowerCase();
    id = id.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    if (!id || !en || seen.has(id)) continue; seen.add(id);
    out.push({ id, en, bn, licence: str(p && p.licence, 80), on: !(p && p.on === false) });
  }
  return out;
};
const settings = async () => {
  const d = (await getRow(SET, 'main')) || {}, r = d.refund || {}, R = DEF.refund;
  const hours = (v, dv) => { const n = Math.round(Number(v)); return isFinite(n) && n >= 0 && n <= 720 ? n : dv; };
  const full = hours(r.fullHours, R.fullHours), mid = Math.min(full, hours(r.midHours, R.midHours));
  const list = cleanProfessions(d.professions);
  return { on: d.on === true, share: pct(d.share, DEF.share),
    refund: { fullHours: full, fullPct: pct(r.fullPct, R.fullPct), midHours: mid, midPct: pct(r.midPct, R.midPct), latePct: pct(r.latePct, R.latePct) },
    professions: list.length ? list : DEF_PROFESSIONS.map(p => Object.assign({}, p)) };
};
const need = (v, lo, hi, code) => { const n = Number(v); if (v === '' || v == null || !isFinite(n) || n < lo || n > hi) throw fail(400, code); return n; };
const saveSettings = async (raw, by) => {
  raw = raw || {}; const r = raw.refund || {};
  const share = Math.round(need(raw.share, 0, 90, 'BAD_SHARE') * 100) / 100;
  const fullHours = Math.round(need(r.fullHours, 0, 720, 'BAD_REFUND')), midHours = Math.round(need(r.midHours, 0, 720, 'BAD_REFUND'));
  if (midHours > fullHours) throw fail(400, 'BAD_REFUND');
  const fullPct = need(r.fullPct, 0, 100, 'BAD_REFUND'), midPct = need(r.midPct, 0, 100, 'BAD_REFUND'), latePct = need(r.latePct, 0, 100, 'BAD_REFUND');
  if (midPct > fullPct || latePct > midPct) throw fail(400, 'BAD_REFUND');   /* cancelling later never pays back more */
  const professions = cleanProfessions(raw.professions);
  if (!professions.length) throw fail(400, 'BAD_PROFESSIONS');
  const d = { id: 'main', on: raw.on === true, share, refund: { fullHours, fullPct, midHours, midPct, latePct }, professions };
  await putRow(SET, 'main', d, by);
  return settings();
};
/* what the public pages may know: whether the section is open, and the professions on offer */
const publicInfo = async () => { const s = await settings(); return { on: s.on, professions: s.professions.filter(p => p.on).map(p => ({ id: p.id, en: p.en, bn: p.bn, licence: p.licence })) }; };

/* ---------- who may apply ---------- */
/* -> '' when the account may apply, or the reason code. role is the account's role as read from the database. */
const blocked = async (uid, role) => {
  if (role === 'professional') return 'ALREADY_PROFESSIONAL';
  if (role === 'teacher') return 'MENTOR_CANNOT_APPLY';
  if (role === 'affiliate') return 'AFFILIATE_CANNOT_APPLY';
  if (role !== 'student') return 'ROLE_CANNOT_APPLY';   /* an admin or an institution account */
  const [apps, aff] = await Promise.all([
    SB.rest('teacher_applications?user_id=eq.' + enc(uid) + '&select=review_status&limit=5'),
    SB.rest(keyOf('affiliates', uid) + '&deleted_at=is.null&select=data&limit=1')]);
  if (apps === null || aff === null) throw fail(503, 'DB_ERROR');
  if (apps.some(a => a.review_status === 'pending' || a.review_status === 'approved')) return 'MENTOR_CANNOT_APPLY';
  const a = aff[0] && aff[0].data; if (a && (a.status === 'pending' || a.status === 'approved')) return 'AFFILIATE_CANNOT_APPLY';
  return '';
};
/* is this account a professional applicant or an approved professional? (keeps such an account away from the mentor and affiliate forms) */
const isPro = async uid => { const r = await getRow(COL, uid); return !!(r && (r.status === 'pending' || r.status === 'approved')); };

/* ---------- applying ---------- */
/* user = the verified account { id, email, name, avatar }; d = the form; fin = [{ key, name, size }].
   -> { ref, uploads:[{ key, url, mime }] }: the browser then PUTs each file to its one-time upload address. */
const apply = async (user, role, d, fin) => {
  const s = await settings();
  if (!s.on) throw fail(403, 'CLOSED');
  const why = await blocked(user.id, role); if (why) throw fail(403, why);
  const old = await getRow(COL, user.id);
  if (old && (old.status === 'pending' || old.status === 'approved')) throw fail(409, 'ALREADY_APPLIED');
  d = d || {};
  const prof = s.professions.find(p => p.on && p.id === str(d.profession, 40));
  if (!prof) throw fail(400, 'BAD_PROFESSION');
  const years = Math.round(Number(d.years));
  const row = { id: user.id, name: str(d.name, 120), email: str(user.email, 160), phone: digits(d.phone).replace(/^\+?88/, ''), district: str(d.district, 80),
    profession: prof.id, specialty: str(d.specialty, 160), licence: str(d.licence, 60), years: isFinite(years) && years >= 0 && years <= 70 ? years : -1,
    bio: str(d.bio, 1200), avatar: str(user.avatar, 400) };
  if (row.name.length < 3 || !PHONE.test(row.phone) || row.district.length < 2 || row.specialty.length < 3 || row.years < 0 || row.bio.length < 40) throw fail(400, 'INVALID');
  if (prof.licence && row.licence.length < 3) throw fail(400, 'LICENCE_REQUIRED');
  if (d.agree !== true) throw fail(400, 'MUST_AGREE');
  const ref = 'CHT-P-' + String(10000 + crypto.randomInt(90000));
  const files = [];
  for (const f of (Array.isArray(fin) ? fin : []).slice(0, 6)) {
    const key = str(f && f.key, 12), name = str(f && f.name, 120), size = Number(f && f.size), ext = (name.split('.').pop() || '').toLowerCase();
    const n = files.filter(x => x.key === key).length;
    if (!FILES[key] || !FILES[key].test(name) || !(size > 0 && size <= MAXB) || !MIME[ext] || (key !== 'cert' && n > 0) || n >= 3) throw fail(400, 'BAD_FILE');
    files.push({ key, name, size, path: 'professional/' + ref + '/' + key + '-' + n + '.' + ext, mime: MIME[ext] });
  }
  if (!files.some(f => f.key === 'idDoc') || !files.some(f => f.key === 'cert')) throw fail(400, 'FILES_REQUIRED');
  if (!row.avatar && !files.some(f => f.key === 'photo')) throw fail(400, 'PHOTO_REQUIRED');   /* no Google picture: the applicant's own photo is needed */
  Object.assign(row, { ref, files: files.map(f => ({ key: f.key, path: f.path, name: f.name, size: f.size })), status: 'pending', reason: '', share: null,
    created: new Date().toISOString(), decidedAt: '', decidedBy: '' });
  await putRow(COL, user.id, row, user.id);
  const uploads = [];
  for (const f of files) uploads.push({ key: f.key, url: (await SB.signUpload(BUCKET, f.path)) || '', mime: f.mime });
  await mail('applied', { name: row.name, email: row.email, ref, profession: prof.en, id: ref });
  return { ref, uploads };
};

/* what the applicant may see of their own record: never the licence number back, never the files */
const mine = async uid => {
  const r = await getRow(COL, uid);
  if (!r) return { status: 'none' };
  return { status: r.status, ref: r.ref, reason: r.status === 'rejected' ? r.reason || '' : '', name: r.name || '', profession: r.profession || '', created: r.created || '' };
};

/* ---------- the admin ---------- */
const adminView = (r, def) => ({ id: r.id, ref: r.ref, name: r.name, email: r.email, phone: r.phone, district: r.district, profession: r.profession, specialty: r.specialty,
  licence: r.licence || '', years: r.years, bio: r.bio || '', avatar: r.avatar || '', files: (r.files || []).map((f, i) => ({ i, key: f.key, name: f.name })),
  status: r.status, reason: r.reason || '', share: r.share == null ? null : r.share, effShare: r.share == null ? def : r.share, created: r.created || '', decidedAt: r.decidedAt || '' });
const adminList = async () => {
  const [rows, s] = await Promise.all([SB.rest('admin_records?collection=eq.' + COL + '&deleted_at=is.null&select=data&order=updated_at.desc&limit=1000'), settings()]);
  if (rows === null) throw fail(503, 'DB_ERROR');
  return { rows: rows.map(x => adminView(x.data || {}, s.share)).sort((a, b) => String(b.created).localeCompare(String(a.created))), settings: s };
};
/* approve: the account becomes a professional (role first, so a failed status save is completed by pressing again); reject: needs a reason */
const decide = async (id, dec, reason, by) => {
  const r = await getRow(COL, id); if (!r) throw fail(404, 'NOT_FOUND');
  const s = await settings();
  if (dec === 'approve') {
    if (r.status === 'approved') return adminView(r, s.share);
    const p = await SB.rest('profiles?id=eq.' + enc(id) + '&select=role&limit=1');
    if (p === null) throw fail(503, 'DB_ERROR');
    const role = p[0] && p[0].role;
    if (!role) throw fail(409, 'NO_ACCOUNT');
    if (role !== 'professional') {
      const why = await blocked(id, role); if (why) throw fail(409, why);   /* became a mentor or an affiliate partner while waiting */
      /* the database must allow the new role (supabase/professional-role.sql); until that is run this write is refused */
      if ((await SB.patchRows('profiles?id=eq.' + enc(id) + '&role=eq.student', { role: 'professional' })) !== true) throw fail(503, 'ROLE_SQL_NEEDED');
      const chk = await SB.rest('profiles?id=eq.' + enc(id) + '&select=role&limit=1');
      if (!chk || !chk[0] || chk[0].role !== 'professional') throw fail(503, 'ROLE_SQL_NEEDED');
    }
    Object.assign(r, { status: 'approved', reason: '', decidedAt: new Date().toISOString(), decidedBy: by });
  } else if (dec === 'reject') {
    const why = str(reason, 300); if (why.length < 3) throw fail(400, 'REASON_REQUIRED');
    if (r.status === 'approved') {   /* taking the approval back: the account is a plain account again */
      if ((await SB.patchRows('profiles?id=eq.' + enc(id) + '&role=eq.professional', { role: 'student' })) !== true) throw fail(503, 'DB_ERROR');
    }
    Object.assign(r, { status: 'rejected', reason: why, decidedAt: new Date().toISOString(), decidedBy: by });
  } else throw fail(400, 'BAD_REQUEST');
  await putRow(COL, id, r, by);
  await mail(r.status === 'approved' ? 'approved' : 'rejected', { name: r.name, email: r.email, ref: r.ref, reason: r.reason, id: r.ref + '-' + r.decidedAt });
  return adminView(r, s.share);
};
/* one professional's own share for Chaatro; '' or null puts them back on the default */
const setShare = async (id, share, by) => {
  const r = await getRow(COL, id); if (!r) throw fail(404, 'NOT_FOUND');
  r.share = share === '' || share == null ? null : Math.round(need(share, 0, 90, 'BAD_SHARE') * 100) / 100;
  await putRow(COL, id, r, by);
  return adminView(r, (await settings()).share);
};
/* a 60-second link to one of an applicant's files (i = its place in the list) */
const fileUrl = async (id, i) => {
  const r = await getRow(COL, id); if (!r) throw fail(404, 'NOT_FOUND');
  const f = (r.files || [])[Number(i)]; if (!f || !Number.isInteger(Number(i))) throw fail(404, 'NOT_FOUND');
  const url = await SB.signDownload(BUCKET, f.path, 60);
  if (!url) throw fail(503, 'SIGN_FAILED');
  return url;
};

module.exports = { settings, saveSettings, publicInfo, blocked, isPro, apply, mine, adminList, decide, setShare, fileUrl, DEF, DEF_PROFESSIONS };
