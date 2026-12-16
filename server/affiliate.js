/* Affiliate partners. A separate kind of account (role 'affiliate') that brings students to Chaatro and earns a commission.

   STEP 1 (this file so far): applying, the admin's decision, the settings.
     admin_records collection 'affiliates', id = the applicant's account id:
       { id, ref, name, email, phone, area, payMethod, payNumber, nid, files:[{key,path,name,size}], avatar,
         status: 'pending' | 'approved' | 'rejected', reason, code, rate (null = the default), created, decidedAt, decidedBy }
     admin_records collection 'affiliate_settings', id 'main': { rate (default commission %, 5), minPayout (taka, 200) }

   Rules set by the owner (16 Dec 2026):
     - only a plain account may apply: never a mentor, a mentor applicant, an admin, or an account that has bought a course;
     - an affiliate account never buys a course and never applies as a mentor (api/eps/init.js, api/forms.js);
     - the NID number and the NID pictures are for the admin only: they are never sent back to the applicant or anyone else;
     - the applicant's own picture is their Google picture; one is uploaded only when the Google account has none. */
const crypto = require('crypto');
const SB = require('../api/_sb');
const enc = encodeURIComponent;
const COL = 'affiliates', SET = 'affiliate_settings', BUCKET = 'form-files';
const DEF = { rate: 5, minPayout: 200 };
const PHONE = /^(?:\+?88)?01[3-9]\d{8}$/, NID = /^(\d{10}|\d{13}|\d{17})$/;
const PAY = ['bkash', 'nagad', 'rocket', 'bank'];
const FILES = { nidFront: /\.(jpe?g|png)$/i, nidBack: /\.(jpe?g|png)$/i, photo: /\.(jpe?g|png)$/i };
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
const MAXB = 5 * 1048576;
const fail = (status, code) => Object.assign(new Error(code), { status, code });
const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, n);
const digits = v => String(v == null ? '' : v).replace(/[\s-]/g, '');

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
const settings = async () => {
  const d = (await getRow(SET, 'main')) || {};
  const rate = Number(d.rate), min = Number(d.minPayout);
  return { rate: isFinite(rate) && rate >= 0 && rate <= 50 ? rate : DEF.rate, minPayout: isFinite(min) && min >= 0 && min <= 100000 ? Math.round(min) : DEF.minPayout };
};
const cleanRate = v => { const r = Math.round(Number(v) * 100) / 100; if (!isFinite(r) || r < 0 || r > 50) throw fail(400, 'BAD_RATE'); return r; };
const saveSettings = async (raw, by) => {
  const min = Math.round(Number(raw && raw.minPayout));
  if (!isFinite(min) || min < 0 || min > 100000) throw fail(400, 'BAD_MIN');
  const d = { id: 'main', rate: cleanRate(raw && raw.rate), minPayout: min };
  await putRow(SET, 'main', d, by);
  return { rate: d.rate, minPayout: d.minPayout };
};

/* ---------- who may apply ---------- */
/* -> '' when the account may apply, or the reason code. role is the account's role as read from the database. */
const blocked = async (uid, role) => {
  if (role === 'affiliate') return 'ALREADY_AFFILIATE';
  if (role !== 'student') return 'ROLE_CANNOT_APPLY';   /* a mentor, an admin or an institution account */
  const [apps, orders] = await Promise.all([
    SB.rest('teacher_applications?user_id=eq.' + enc(uid) + '&select=review_status&limit=5'),
    SB.rest('orders?user_id=eq.' + enc(uid) + '&status=eq.SUCCESS&select=txn&limit=1')]);
  if (apps === null || orders === null) throw fail(503, 'DB_ERROR');
  if (apps.some(a => a.review_status === 'pending' || a.review_status === 'approved')) return 'MENTOR_CANNOT_APPLY';
  if (orders.length) return 'STUDENT_CANNOT_APPLY';
  return '';
};
/* is this account an affiliate applicant or partner? (used to keep such an account away from the mentor form) */
const isPartner = async uid => { const r = await getRow(COL, uid); return !!(r && (r.status === 'pending' || r.status === 'approved')); };

/* ---------- applying ---------- */
/* user = the verified account { id, email, name, avatar }; d = the form; fin = [{ key, name, size }].
   -> { ref, uploads:[{ key, url, mime }] }: the browser then PUTs each file to its one-time upload address. */
const apply = async (user, role, d, fin) => {
  const why = await blocked(user.id, role); if (why) throw fail(403, why);
  const old = await getRow(COL, user.id);
  if (old && (old.status === 'pending' || old.status === 'approved')) throw fail(409, 'ALREADY_APPLIED');
  const row = { id: user.id, name: str(d && d.name, 120), email: str(user.email, 160), phone: digits(d && d.phone).replace(/^\+?88/, ''), area: str(d && d.area, 120),
    payMethod: str(d && d.payMethod, 12).toLowerCase(), payNumber: str(d && d.payNumber, 40), nid: digits(d && d.nid), avatar: str(user.avatar, 400) };
  if (row.name.length < 3 || !PHONE.test(row.phone) || row.area.length < 2 || !PAY.includes(row.payMethod) || row.payNumber.length < 5) throw fail(400, 'INVALID');
  if (!NID.test(row.nid)) throw fail(400, 'BAD_NID');
  if (!(d && d.agree === true)) throw fail(400, 'MUST_AGREE');
  const ref = 'CHT-A-' + String(10000 + crypto.randomInt(90000));
  const files = [];
  for (const f of (Array.isArray(fin) ? fin : []).slice(0, 4)) {
    const key = str(f && f.key, 12), name = str(f && f.name, 120), size = Number(f && f.size), ext = (name.split('.').pop() || '').toLowerCase();
    if (!FILES[key] || !FILES[key].test(name) || !(size > 0 && size <= MAXB) || !MIME[ext] || files.some(x => x.key === key)) throw fail(400, 'BAD_FILE');
    files.push({ key, name, size, path: 'affiliate/' + ref + '/' + key + '.' + ext, mime: MIME[ext] });
  }
  if (!files.some(f => f.key === 'nidFront') || !files.some(f => f.key === 'nidBack')) throw fail(400, 'FILES_REQUIRED');
  if (!row.avatar && !files.some(f => f.key === 'photo')) throw fail(400, 'PHOTO_REQUIRED');   /* no Google picture: the applicant's own photo is needed */
  Object.assign(row, { ref, files: files.map(f => ({ key: f.key, path: f.path, name: f.name, size: f.size })), status: 'pending', reason: '', code: '', rate: null,
    created: new Date().toISOString(), decidedAt: '', decidedBy: '' });
  await putRow(COL, user.id, row, user.id);
  const uploads = [];
  for (const f of files) uploads.push({ key: f.key, url: (await SB.signUpload(BUCKET, f.path)) || '', mime: f.mime });
  return { ref, uploads };
};

/* what the applicant may see of their own record: never the NID number, never the files */
const mine = async uid => {
  const r = await getRow(COL, uid);
  if (!r) return { status: 'none' };
  return { status: r.status, ref: r.ref, reason: r.status === 'rejected' ? r.reason || '' : '', code: r.status === 'approved' ? r.code || '' : '', name: r.name || '', created: r.created || '' };
};

/* ---------- the admin ---------- */
const adminView = (r, def) => ({ id: r.id, ref: r.ref, name: r.name, email: r.email, phone: r.phone, area: r.area, payMethod: r.payMethod, payNumber: r.payNumber, nid: r.nid,
  avatar: r.avatar || '', files: (r.files || []).map(f => f.key), status: r.status, reason: r.reason || '', code: r.code || '',
  rate: r.rate == null ? null : r.rate, effRate: r.rate == null ? def : r.rate, created: r.created || '', decidedAt: r.decidedAt || '' });
const adminList = async () => {
  const [rows, s] = await Promise.all([SB.rest('admin_records?collection=eq.' + COL + '&deleted_at=is.null&select=data&order=updated_at.desc&limit=1000'), settings()]);
  if (rows === null) throw fail(503, 'DB_ERROR');
  return { rows: rows.map(x => adminView(x.data || {}, s.rate)).sort((a, b) => String(b.created).localeCompare(String(a.created))), settings: s };
};
/* no I/O/0/1, so a code is easy to read out */
const newCode = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; const b = crypto.randomBytes(7); for (let i = 0; i < 7; i++) s += A[b[i] % A.length]; return s; };
const codeTaken = async code => { const r = await SB.rest('admin_records?collection=eq.' + COL + '&data->>code=eq.' + enc(code) + '&select=id&limit=1'); if (r === null) throw fail(503, 'DB_ERROR'); return r.length > 0; };

/* approve: the account becomes an affiliate (role first, so a failed status save is completed by pressing again); reject: needs a reason */
const decide = async (id, dec, reason, by) => {
  const r = await getRow(COL, id); if (!r) throw fail(404, 'NOT_FOUND');
  if (dec === 'approve') {
    if (r.status === 'approved') return adminView(r, (await settings()).rate);
    const p = await SB.rest('profiles?id=eq.' + enc(id) + '&select=role&limit=1');
    if (p === null) throw fail(503, 'DB_ERROR');
    const role = p[0] && p[0].role;
    if (!role) throw fail(409, 'NO_ACCOUNT');
    if (role !== 'affiliate') {
      const why = await blocked(id, role); if (why) throw fail(409, why);   /* became a mentor or a buyer while waiting */
      /* the database must allow the new role (supabase/affiliate-role.sql); until that is run this write is refused */
      if ((await SB.patchRows('profiles?id=eq.' + enc(id) + '&role=eq.student', { role: 'affiliate' })) !== true) throw fail(503, 'ROLE_SQL_NEEDED');
      const chk = await SB.rest('profiles?id=eq.' + enc(id) + '&select=role&limit=1');
      if (!chk || !chk[0] || chk[0].role !== 'affiliate') throw fail(503, 'ROLE_SQL_NEEDED');
    }
    let code = r.code;
    for (let i = 0; !code && i < 6; i++) { const c = newCode(); if (!(await codeTaken(c))) code = c; }
    if (!code) throw fail(503, 'DB_ERROR');
    Object.assign(r, { status: 'approved', reason: '', code, decidedAt: new Date().toISOString(), decidedBy: by });
  } else if (dec === 'reject') {
    const why = str(reason, 300); if (why.length < 3) throw fail(400, 'REASON_REQUIRED');
    if (r.status === 'approved') {   /* taking the partnership back: the account is a plain account again */
      if ((await SB.patchRows('profiles?id=eq.' + enc(id) + '&role=eq.affiliate', { role: 'student' })) !== true) throw fail(503, 'DB_ERROR');
    }
    Object.assign(r, { status: 'rejected', reason: why, decidedAt: new Date().toISOString(), decidedBy: by });
  } else throw fail(400, 'BAD_REQUEST');
  await putRow(COL, id, r, by);
  return adminView(r, (await settings()).rate);
};
/* one partner's own commission; '' or null puts them back on the default */
const setRate = async (id, rate, by) => {
  const r = await getRow(COL, id); if (!r) throw fail(404, 'NOT_FOUND');
  r.rate = rate === '' || rate == null ? null : cleanRate(rate);
  await putRow(COL, id, r, by);
  return adminView(r, (await settings()).rate);
};
/* a 60-second link to one of the applicant's files, for the admin only */
const fileUrl = async (id, key) => {
  const r = await getRow(COL, id); if (!r) throw fail(404, 'NOT_FOUND');
  const f = (r.files || []).find(x => x.key === key); if (!f) throw fail(404, 'NOT_FOUND');
  const url = await SB.signDownload(BUCKET, f.path, 60);
  if (!url) throw fail(503, 'SIGN_FAILED');
  return url;
};

module.exports = { DEF, settings, saveSettings, blocked, isPartner, apply, mine, adminList, decide, setRate, fileUrl, fail };
