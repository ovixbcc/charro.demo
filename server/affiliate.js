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
const DEF = { rate: 5, minPayout: 200, payDays: 7, mrate: 2.5 };   /* mrate: an affiliate manager's default commission % (see the managers section below) */
const MCODE = /^MG[A-HJ-NP-Z2-9]{6}$/;   /* payDays: withdrawals are asked for in the first N days of a month (0 = any day) */
const PHONE = /^(?:\+?88)?01[3-9]\d{8}$/, NID = /^(\d{10}|\d{13}|\d{17})$/;
const PAY = ['bkash', 'nagad', 'rocket', 'bank'];
const FILES = { nidFront: /\.(jpe?g|png)$/i, nidBack: /\.(jpe?g|png)$/i, photo: /\.(jpe?g|png)$/i };
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
const MAXB = 5 * 1048576;
/* e-mails are a courtesy after the thing is saved: never awaited into a failure */
const mail = async (kind, d) => { try { await require('./mail').affiliateMail(kind, d); } catch (e) { /* ignore */ } };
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
  const pd = d.payDays === undefined || d.payDays === null || d.payDays === '' ? NaN : Number(d.payDays);
  const mr = d.mrate === undefined || d.mrate === null || d.mrate === '' ? NaN : Number(d.mrate);
  return { rate: isFinite(rate) && rate >= 0 && rate <= 50 ? rate : DEF.rate, mrate: isFinite(mr) && mr >= 0 && mr <= 50 ? mr : DEF.mrate, minPayout: isFinite(min) && min >= 0 && min <= 100000 ? Math.round(min) : DEF.minPayout,
    payDays: Number.isInteger(pd) && pd >= 0 && pd <= 31 ? pd : DEF.payDays };
};
const cleanRate = v => { const r = Math.round(Number(v) * 100) / 100; if (!isFinite(r) || r < 0 || r > 50) throw fail(400, 'BAD_RATE'); return r; };
const saveSettings = async (raw, by) => {
  const min = Math.round(Number(raw && raw.minPayout));
  if (!isFinite(min) || min < 0 || min > 100000) throw fail(400, 'BAD_MIN');
  const cur = await settings();
  const pd = raw && raw.payDays !== undefined && raw.payDays !== '' && raw.payDays !== null ? Number(raw.payDays) : cur.payDays;
  if (!Number.isInteger(pd) || pd < 0 || pd > 31) throw fail(400, 'BAD_DAYS');
  const d = { id: 'main', rate: cleanRate(raw && raw.rate), mrate: raw && raw.mrate !== undefined && raw.mrate !== '' && raw.mrate !== null ? cleanRate(raw.mrate) : cur.mrate, minPayout: min, payDays: pd };
  await putRow(SET, 'main', d, by);
  return { rate: d.rate, mrate: d.mrate, minPayout: d.minPayout, payDays: d.payDays };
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
  /* someone who has applied to be a professional (server/pro.js) is not a plain account either */
  const pro = await SB.rest(keyOf('professionals', uid) + '&deleted_at=is.null&select=data&limit=1');
  if (pro === null) throw fail(503, 'DB_ERROR');
  if (pro[0] && pro[0].data && (pro[0].data.status === 'pending' || pro[0].data.status === 'approved')) return 'ROLE_CANNOT_APPLY';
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
  /* an affiliate manager's code (typed, or carried by the manager's link): the new partner is that manager's from the start.
     A code that is typed but wrong is refused, so the applicant can correct it instead of silently losing the manager. */
  let mgr = null; const mc = str(d && d.mcode, 12).toUpperCase();
  if (mc) { mgr = await managerByCode(mc); if (!mgr || mgr.id === user.id) throw fail(400, 'BAD_MGR_CODE'); }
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
    created: new Date().toISOString(), decidedAt: '', decidedBy: '', mgr: mgr ? mgr.id : '', mgrAt: mgr ? new Date().toISOString() : '' });
  await putRow(COL, user.id, row, user.id);
  const uploads = [];
  for (const f of files) uploads.push({ key: f.key, url: (await SB.signUpload(BUCKET, f.path)) || '', mime: f.mime });
  await mail('applied', { name: row.name, email: row.email, ref, id: ref });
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
  rate: r.rate == null ? null : r.rate, effRate: r.rate == null ? def : r.rate, created: r.created || '', decidedAt: r.decidedAt || '',
  manager: r.manager === true, mcode: r.manager === true ? r.mcode || '' : '', mrate: r.mrate == null ? null : r.mrate, mgr: r.mgr || '', mgrAt: r.mgrAt || '' });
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
  await mail(r.status === 'approved' ? 'approved' : 'rejected', { name: r.name, email: r.email, ref: r.ref, code: r.code, reason: r.reason, id: r.ref + '-' + r.decidedAt });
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

/* =====================================================================================================================
   STEPS 2-4: the partner's link, the students who came through it, the commission, the partner's and the admin's figures.

     affiliate_visits    id = the partner's account id        { id, n }                       how many times the link / QR was opened
     affiliate_students  id = the STUDENT's account id        { id, aff, code, name, at }     set once, at the student's first login after
                                                                                              opening a partner's link; never changed afterwards
     affiliate_earnings  id = 'earn_' + txn                   { id, aff, sid, sname, product, cid, amount, rate, commission, refunded, at }

   Money rules (owner, 16 Dec 2026):
     - commission = the partner's rate (own, or the default) of what the student ACTUALLY PAID;
     - only on the student's FIRST paid order, so with instalments only the first instalment counts;
     - it comes out of Chaatro's own share: a mentor's earnings are not touched by any of this;
     - a refund takes the commission back (in proportion for a part refund);
     - a partner's student never also pays out a referral bonus (server/referral.js asks onPaid()). */
const VIS = 'affiliate_visits', STU = 'affiliate_students', EARN = 'affiliate_earnings';
const CODE = /^[A-HJ-NP-Z2-9]{7}$/;
const round2 = x => Math.round(x * 100) / 100;
const listOf = async (c, filter) => { const r = await SB.rest('admin_records?collection=eq.' + c + '&deleted_at=is.null' + (filter || '') + '&select=data&limit=5000'); if (r === null) throw fail(503, 'DB_ERROR'); return r.map(x => x.data || {}); };
const byCode = async code => {
  const c = String(code || '').trim().toUpperCase(); if (!CODE.test(c)) return null;
  const r = await listOf(COL, '&data->>code=eq.' + enc(c) + '&data->>status=eq.approved');
  return r[0] || null;
};
/* the link or the QR code was opened: count it. Never throws (a visit that is not counted must not break the page). */
const visit = async code => {
  try { const a = await byCode(code); if (!a) return false; const cur = (await getRow(VIS, a.id)) || { id: a.id, n: 0 }; await putRow(VIS, a.id, { id: a.id, n: (Number(cur.n) || 0) + 1 }); return true; }
  catch (e) { return false; }
};
/* a student who opened a partner's link has logged in: remember whose student this is. Once only; the first partner keeps the student. */
const tag = async (user, role, code, name) => {
  if (role !== 'student') return { tagged: false, why: 'ROLE' };
  const a = await byCode(code); if (!a) return { tagged: false, why: 'NO_PARTNER' };
  if (a.id === user.id) return { tagged: false, why: 'SELF' };
  if (await getRow(STU, user.id)) return { tagged: false, why: 'ALREADY' };
  await putRow(STU, user.id, { id: user.id, aff: a.id, code: a.code, name: str(name || user.name || 'Student', 120), at: new Date().toISOString() }, user.id);
  return { tagged: true };
};
/* a payment succeeded. -> true when the buyer is a partner's student (the caller then pays no referral bonus). Idempotent: the earning's id is the txn. */
const onPaid = async txn => {
  const key = String(txn || '').slice(0, 80); if (!key) return false;
  let o = await SB.rest('orders?txn=eq.' + enc(key) + '&select=txn,user_id,amount,status,cid,product,customer_name,created_at&limit=1');
  if (o === null) o = await SB.rest('orders?txn=eq.' + enc(key) + '&select=txn,user_id,amount,status,product,customer_name,created_at&limit=1');   /* a database without the newer cid column */
  if (!o || !o[0] || !o[0].user_id) return false;
  const ord = o[0], st = await getRow(STU, ord.user_id);
  if (!st) return false;
  const amount = Number(ord.amount) || 0;
  if (ord.status !== 'SUCCESS' || amount <= 0) return true;
  /* first paid order only: any earlier paid (or refunded) order of this student means the commission was already decided */
  const others = await SB.rest('orders?user_id=eq.' + enc(ord.user_id) + '&status=in.(SUCCESS,REFUNDED)&amount=gt.0&txn=neq.' + enc(key) + '&select=txn,created_at&limit=50');
  if (others === null) throw fail(503, 'DB_ERROR');
  if (others.some(x => !ord.created_at || !x.created_at || String(x.created_at) <= String(ord.created_at))) return true;
  const a = await getRow(COL, st.aff); if (!a || a.status !== 'approved') return true;   /* the partnership ended: no new commission */
  const rate = a.rate == null ? (await settings()).rate : Number(a.rate);
  const row = { id: 'earn_' + key, txn: key, aff: a.id, sid: ord.user_id, sname: st.name || str(ord.customer_name, 120) || 'Student', product: str(ord.product, 100), cid: ord.cid || '',
    amount, rate, commission: round2(amount * rate / 100), refunded: 0, at: new Date().toISOString() };
  const w = await SB.write('POST', 'admin_records?select=version', { collection: EARN, id: row.id, data: row });
  if (!w.ok && w.status !== 409) throw fail(503, 'DB_ERROR');   /* 409: this payment was already counted */
  await managerEarn(a, ord, row);
  return true;
};
/* an order was refunded (total = everything refunded on it so far): the commission shrinks with it, down to nothing for a full refund */
const onRefund = async (txn, total) => {
  const id = 'earn_' + String(txn || '').slice(0, 80), e = await getRow(EARN, id); if (!e) return false;
  const back = Math.max(0, Math.min(Number(e.amount) || 0, Number(total) || 0));
  e.refunded = round2(back); e.commission = round2(((Number(e.amount) || 0) - back) * (Number(e.rate) || 0) / 100);
  await putRow(EARN, id, e);
  const me = await getRow(MEARN, 'm' + id);   /* the manager's share shrinks the same way */
  if (me) { me.refunded = e.refunded; me.commission = round2(((Number(me.amount) || 0) - back) * (Number(me.rate) || 0) / 100); await putRow(MEARN, me.id, me); }
  return true;
};
const sum = (rows, k) => round2(rows.reduce((a, r) => a + (Number(r[k]) || 0), 0));
const figures = (visits, students, earns) => ({ visits: Number(visits) || 0, students: students.length, buyers: new Set(earns.filter(e => e.commission > 0 || !(e.refunded > 0)).map(e => e.sid)).size,
  sales: round2(sum(earns, 'amount') - sum(earns, 'refunded')), commission: sum(earns, 'commission') });
const earnView = e => ({ name: e.sname, product: e.product, amount: e.amount, refunded: e.refunded || 0, rate: e.rate, commission: e.commission, at: e.at });

/* the partner's own page: figures, the students who came through the link (names only) and what they bought. No phone, no e-mail. */
const dash = async uid => {
  const a = await getRow(COL, uid); if (!a || a.status !== 'approved') throw fail(403, 'NOT_PARTNER');
  const [v, students, earns, s, pays] = await Promise.all([getRow(VIS, uid), listOf(STU, '&data->>aff=eq.' + enc(uid)), listOf(EARN, '&data->>aff=eq.' + enc(uid)), settings(), listOf('affiliate_payouts', '&data->>aff=eq.' + enc(uid))]);
  const by = k => (x, y) => String(y[k]).localeCompare(String(x[k]));
  const bal = balanceOf(earns, pays);
  const mg = a.mgr ? await getRow(COL, a.mgr) : null;
  return Object.assign({ manager: a.manager === true, myManager: isManager(mg) ? { name: mg.name || '', email: mg.email || '', phone: mg.phone || '', avatar: mg.avatar || '' } : null, code: a.code, name: a.name, rate: a.rate == null ? s.rate : a.rate, minPayout: s.minPayout, payDays: s.payDays, payMethod: a.payMethod, payNumber: a.payNumber,
    balance: bal, cannotAsk: cannotAsk(bal, pays, s), payouts: pays.sort(by('at')).map(payView) }, figures(v && v.n, students, earns),
    { students: students.sort(by('at')).map(x => ({ name: x.name, at: x.at, bought: earns.some(e => e.sid === x.id) })), earnings: earns.sort(by('at')).map(earnView) });
};
/* the admin: one partner with everything, students' account ids included */
const adminDetail = async id => {
  const a = await getRow(COL, id); if (!a) throw fail(404, 'NOT_FOUND');
  const [v, students, earns, s, pays] = await Promise.all([getRow(VIS, id), listOf(STU, '&data->>aff=eq.' + enc(id)), listOf(EARN, '&data->>aff=eq.' + enc(id)), settings(), listOf('affiliate_payouts', '&data->>aff=eq.' + enc(id))]);
  const by = k => (x, y) => String(y[k]).localeCompare(String(x[k]));
  const mg = a.mgr ? await getRow(COL, a.mgr) : null;
  return Object.assign({ partner: Object.assign(adminView(a, s.rate), { mgrName: mg ? mg.name || '' : '', effMrate: a.mrate == null ? s.mrate : a.mrate }), asManager: a.mcode ? await mgrData(a, s, true) : null,
    balance: balanceOf(earns, pays), payouts: pays.sort(by('at')).map(payView) }, figures(v && v.n, students, earns),
    { students: students.sort(by('at')).map(x => ({ id: x.id, name: x.name, at: x.at, bought: earns.some(e => e.sid === x.id) })), earnings: earns.sort(by('at')).map(e => Object.assign(earnView(e), { txn: e.txn, sid: e.sid })) });
};
/* the admin list with each partner's figures */
const adminListFull = async () => {
  const [base, vis, students, earns, pays] = await Promise.all([adminList(), listOf(VIS), listOf(STU), listOf(EARN), listOf('affiliate_payouts')]);
  base.rows.forEach(r => { const er = earns.filter(e => e.aff === r.id); Object.assign(r, figures((vis.find(v => v.id === r.id) || {}).n, students.filter(x => x.aff === r.id), er), { balance: balanceOf(er, pays.filter(p => p.aff === r.id)) }); });
  /* affiliate managers: whose partner each one is, and each manager's own figures */
  const [mearns, mpays] = await Promise.all([listOf(MEARN), listOf(MPAYO)]), nameOf = id => (base.rows.find(x => x.id === id) || {}).name || '';
  base.rows.forEach(r => {
    r.mgrName = r.mgr ? nameOf(r.mgr) : ''; r.effMrate = r.mrate == null ? base.settings.mrate : r.mrate;
    if (!r.manager && !mearns.some(e => e.mgr === r.id)) return;
    const team = base.rows.filter(x => x.mgr === r.id), ids = new Set(team.map(x => x.id)), te = earns.filter(e => ids.has(e.aff));
    r.team = { partners: team.length, approved: team.filter(x => x.status === 'approved').length, pending: team.filter(x => x.status === 'pending').length,
      active: new Set(te.filter(e => e.commission > 0).map(e => e.aff)).size, students: students.filter(x => ids.has(x.aff)).length, sales: round2(sum(te, 'amount') - sum(te, 'refunded')), partnerCommission: sum(te, 'commission') };
    r.mbalance = mBalanceOf(mearns.filter(e => e.mgr === r.id), mpays.filter(p => p.mgr === r.id));
  });
  base.mpayouts = mpays.sort((a, b) => String(b.at).localeCompare(String(a.at))).map(p => Object.assign(mpayView(p), { mgr: p.mgr, name: p.name }));
  base.mowed = mBalanceOf(mearns, mpays);
  base.payouts = await adminPayouts(); base.owed = balanceOf(earns, pays);
  base.totals = figures(vis.reduce((a, v) => a + (Number(v.n) || 0), 0), students, earns);
  return base;
};

/* =====================================================================================================================
   STEP 5: withdrawals.
     affiliate_payouts  id = 'po_' + 12 hex   { id, aff, amount, payMethod, payNumber, month:'YYYY-MM', status: 'pending' | 'paid' | 'rejected',
                                               at, decidedAt, decidedBy, ref (the admin's transfer reference), reason }
   Rules (owner, 16 Dec 2026): a partner asks once a month, in the first week (settings.payDays, Bangladesh dates), for at least settings.minPayout.
   The site moves no money: the admin sends it by bKash / bank as usual and then marks the request Paid with the transfer reference.
     balance = commission earned − requests that are paid or still waiting   (a rejected request gives the money back to the balance) */
const PAYO = 'affiliate_payouts';
const bdNow = () => new Date(Date.now() + 6 * 3600000);
const monthOf = d => d.toISOString().slice(0, 7);
const balanceOf = (earns, pays) => {
  const earned = sum(earns, 'commission'), paid = sum(pays.filter(p => p.status === 'paid'), 'amount'), waiting = sum(pays.filter(p => p.status === 'pending'), 'amount');
  return { earned, paid, waiting, available: Math.max(0, round2(earned - paid - waiting)) };
};
/* may this partner ask now? -> '' or the reason */
const cannotAsk = (bal, pays, s, now) => {
  const d = now || bdNow();
  if (pays.some(p => p.status === 'pending')) return 'PENDING_EXISTS';
  if (pays.some(p => p.month === monthOf(d) && p.status !== 'rejected')) return 'ONCE_A_MONTH';
  if (s.payDays > 0 && d.getUTCDate() > s.payDays) return 'WINDOW_CLOSED';
  if (bal.available < s.minPayout || bal.available <= 0) return 'BELOW_MIN';
  return '';
};
const payView = p => ({ id: p.id, amount: p.amount, status: p.status, at: p.at, decidedAt: p.decidedAt || '', ref: p.status === 'paid' ? p.ref || '' : '', reason: p.status === 'rejected' ? p.reason || '' : '', payMethod: p.payMethod, payNumber: p.payNumber });
const money = async uid => {
  const [earns, pays, s] = await Promise.all([listOf(EARN, '&data->>aff=eq.' + enc(uid)), listOf(PAYO, '&data->>aff=eq.' + enc(uid)), settings()]);
  const bal = balanceOf(earns, pays);
  return { earns, pays, s, bal, why: cannotAsk(bal, pays, s) };
};
/* the partner asks for a withdrawal. amount empty = everything available. */
const requestPayout = async (uid, amount) => {
  const a = await getRow(COL, uid); if (!a || a.status !== 'approved') throw fail(403, 'NOT_PARTNER');
  const m = await money(uid); if (m.why) throw fail(409, m.why);
  const amt = amount === '' || amount == null ? m.bal.available : round2(Number(amount));
  if (!isFinite(amt) || amt <= 0) throw fail(400, 'BAD_AMOUNT');
  if (amt < m.s.minPayout) throw fail(400, 'BELOW_MIN');
  if (amt > m.bal.available + 0.005) throw fail(400, 'OVER_BALANCE');
  const row = { id: 'po_' + crypto.randomBytes(6).toString('hex'), aff: uid, name: a.name, code: a.code, amount: amt, payMethod: a.payMethod, payNumber: a.payNumber, month: monthOf(bdNow()),
    status: 'pending', at: new Date().toISOString(), decidedAt: '', decidedBy: '', ref: '', reason: '' };
  await putRow(PAYO, row.id, row, uid);
  await mail('payoutAsked', { name: a.name, code: a.code, amount: amt, payMethod: a.payMethod, payNumber: a.payNumber, id: row.id });
  return payView(row);
};
/* the admin: Paid (with the transfer reference) or Rejected (with a reason). Only a waiting request can be decided. */
const decidePayout = async (id, dec, text, by) => {
  const p = await getRow(PAYO, String(id || '')); if (!p) throw fail(404, 'NOT_FOUND');
  if (p.status !== 'pending') throw fail(409, 'ALREADY_DECIDED');
  const t = str(text, 200);
  if (dec === 'paid') { if (t.length < 3) throw fail(400, 'REF_REQUIRED'); Object.assign(p, { status: 'paid', ref: t }); }
  else if (dec === 'reject') { if (t.length < 3) throw fail(400, 'REASON_REQUIRED'); Object.assign(p, { status: 'rejected', reason: t }); }
  else throw fail(400, 'BAD_REQUEST');
  Object.assign(p, { decidedAt: new Date().toISOString(), decidedBy: by });
  await putRow(PAYO, p.id, p, by);
  { const a = await getRow(COL, p.aff); if (a) await mail(p.status === 'paid' ? 'payoutPaid' : 'payoutRejected', { name: a.name, email: a.email, amount: p.amount, text: t, payMethod: p.payMethod, payNumber: p.payNumber, id: p.id }); }
  return Object.assign(payView(p), { aff: p.aff, name: p.name, code: p.code });
};
const adminPayouts = async () => (await listOf(PAYO)).sort((a, b) => String(b.at).localeCompare(String(a.at))).map(p => Object.assign(payView(p), { aff: p.aff, name: p.name, code: p.code, ref: p.ref || '', reason: p.reason || '' }));

/* =====================================================================================================================
   AFFILIATE MANAGERS (owner, 20 Dec 2026). A manager recruits affiliate partners and earns on what those partners sell.

     - There is no separate account and no application: a manager is an APPROVED PARTNER whom an admin promoted
       (affiliates row: manager:true, mcode, mrate). Only an admin promotes or takes it back. The person stays a partner:
       own link, own students, own partner commission, all as before.
     - A manager has a manager code (MG + 6 letters/digits) and a link that carries it. A new partner who applies through that link,
       or types the code in the application, is that manager's partner (affiliates row: mgr = the manager's id, mgrAt).
       An admin can also put any partner under a manager, move them, or take them out.
     - One level only: a manager has no manager (promoting clears it), and a partner cannot be put under themselves.
     - Manager commission = the manager's rate (own, or settings.mrate, default 2.5%) of what the partner's student ACTUALLY PAID,
       on exactly the orders that earn the partner a commission (the student's first paid order). It comes out of Chaatro's own share:
       the partner's commission and the mentor's earnings are not touched. A refund shrinks it the same way.
       Only sales made after the partner was put under the manager count, and only while the person is still a manager.
     - A manager's own students earn the partner commission only, never a manager commission on top.
     - Paying: the admin sends the money himself and records it (payDirect). The site moves no money.
         affiliate_mgr_earnings  id = 'mearn_' + txn   { id, txn, mgr, aff, affName, product, amount, rate, commission, refunded, at }
         affiliate_mgr_payouts   id = 'mpo_' + 12 hex  { id, mgr, name, amount, payMethod, payNumber, status:'paid', at, decidedAt, decidedBy, ref }
     - What a manager sees of their partners: name, phone, e-mail, area, status, counts, sales, earnings and withdrawals.
       Never the NID number or pictures, never the payout number, never a student's name, phone or e-mail. */
const MEARN = 'affiliate_mgr_earnings', MPAYO = 'affiliate_mgr_payouts';
function isManager(r) { return !!(r && r.status === 'approved' && r.manager === true); }
async function managerByCode(code) {
  const c = String(code || '').trim().toUpperCase(); if (!MCODE.test(c)) return null;
  const r = await listOf(COL, '&data->>mcode=eq.' + enc(c));
  return r.find(isManager) || null;
}
/* is this a working manager code? -> the manager's first name only (shown on the application form), or null */
const managerPublic = async code => { try { const m = await managerByCode(code); return m ? { name: str(m.name, 120), area: str(m.area, 120) } : null; } catch (e) { return null; } };
const t = v => { const n = Date.parse(v); return isFinite(n) ? n : 0; };
/* called from onPaid() right after the partner's own earning was written (or found already written). Idempotent: the id is the txn. */
async function managerEarn(a, ord, earn) {
  if (!a.mgr || a.mgr === a.id) return false;
  if (a.mgrAt && ord.created_at && t(ord.created_at) < t(a.mgrAt)) return false;   /* sold before the partner came under this manager */
  const m = await getRow(COL, a.mgr); if (!isManager(m)) return false;
  const rate = m.mrate == null ? (await settings()).mrate : Number(m.mrate);
  const row = { id: 'mearn_' + earn.txn, txn: earn.txn, mgr: m.id, aff: a.id, affName: str(a.name, 120), product: earn.product, amount: earn.amount, rate, commission: round2(earn.amount * rate / 100), refunded: 0, at: earn.at };
  const w = await SB.write('POST', 'admin_records?select=version', { collection: MEARN, id: row.id, data: row });
  if (!w.ok && w.status !== 409) throw fail(503, 'DB_ERROR');
  return w.ok;
}
function mBalanceOf(mearns, mpays) { const earned = sum(mearns, 'commission'), paid = sum(mpays, 'amount'); return { earned, paid, waiting: 0, available: Math.max(0, round2(earned - paid)) }; }
function mpayView(p) { return { id: p.id, amount: p.amount, status: 'paid', at: p.at, ref: p.ref || '', payMethod: p.payMethod, payNumber: p.payNumber }; }
const mgrCodeNew = async () => {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let i = 0; i < 6; i++) { let s = 'MG'; const b = crypto.randomBytes(6); for (let k = 0; k < 6; k++) s += A[b[k] % A.length];
    const r = await SB.rest('admin_records?collection=eq.' + COL + '&data->>mcode=eq.' + enc(s) + '&select=id&limit=1'); if (r === null) throw fail(503, 'DB_ERROR'); if (!r.length) return s; }
  throw fail(503, 'DB_ERROR');
};
/* admin: make an approved partner a manager (on:true) or an ordinary partner again (on:false). The code is kept, so promoting again brings the same link back. */
const promote = async (id, on, by) => {
  const r = await getRow(COL, id); if (!r) throw fail(404, 'NOT_FOUND');
  const fresh = on && r.manager !== true;
  if (on) {
    if (r.status !== 'approved') throw fail(409, 'NOT_APPROVED');
    if (!r.manager) Object.assign(r, { manager: true, mcode: r.mcode || await mgrCodeNew(), mgr: '', mgrAt: '', promotedAt: new Date().toISOString(), promotedBy: by });
  } else if (r.manager) Object.assign(r, { manager: false, demotedAt: new Date().toISOString() });
  await putRow(COL, id, r, by);
  if (fresh) await mail('promoted', { name: r.name, email: r.email, code: r.mcode, id: r.ref + '-' + r.promotedAt });
  return adminView(r, (await settings()).rate);
};
/* admin: put a partner under a manager (mgrId), or under nobody (''). */
const setManager = async (id, mgrId, by) => {
  const r = await getRow(COL, id); if (!r) throw fail(404, 'NOT_FOUND');
  const m = str(mgrId, 60);
  if (m) {
    if (m === id) throw fail(400, 'SELF');
    if (r.manager === true) throw fail(409, 'IS_MANAGER');   /* one level only */
    if (!isManager(await getRow(COL, m))) throw fail(400, 'NOT_MANAGER');
  }
  if ((r.mgr || '') !== m) Object.assign(r, { mgr: m, mgrAt: m ? new Date().toISOString() : '' });
  await putRow(COL, id, r, by);
  return adminView(r, (await settings()).rate);
};
/* one manager's own commission %; '' or null puts them back on the default */
const setMrate = async (id, rate, by) => {
  const r = await getRow(COL, id); if (!r) throw fail(404, 'NOT_FOUND');
  r.mrate = rate === '' || rate == null ? null : cleanRate(rate);
  await putRow(COL, id, r, by);
  return adminView(r, (await settings()).rate);
};
/* everything about one manager's team. full = the admin's view (ids included); otherwise the manager's own view. */
async function mgrData(a, s, full) {
  const partners = await listOf(COL, '&data->>mgr=eq.' + enc(a.id));
  const [mearns, mpays] = await Promise.all([listOf(MEARN, '&data->>mgr=eq.' + enc(a.id)), listOf(MPAYO, '&data->>mgr=eq.' + enc(a.id))]);
  const by = k => (x, y) => String(y[k]).localeCompare(String(x[k]));
  const rows = [];
  for (const p of partners.sort(by('created'))) {
    const [students, earns, pays] = p.code ? await Promise.all([listOf(STU, '&data->>aff=eq.' + enc(p.id)), listOf(EARN, '&data->>aff=eq.' + enc(p.id)), listOf(PAYO, '&data->>aff=eq.' + enc(p.id))]) : [[], [], []];
    const f = figures(0, students, earns), mine = mearns.filter(e => e.aff === p.id);
    rows.push(Object.assign(full ? { id: p.id } : {}, { ref: p.ref || '', name: p.name || '', phone: p.phone || '', email: p.email || '', area: p.area || '', status: p.status, created: p.created || '', since: p.mgrAt || '',
      students: f.students, buyers: f.buyers, sales: f.sales, commission: f.commission, mine: sum(mine, 'commission'),
      /* the partner's sales by course, never by student; the partner's withdrawals without the number they were sent to */
      earnings: earns.sort(by('at')).map(e => ({ product: e.product, amount: e.amount, refunded: e.refunded || 0, commission: e.commission, at: e.at })),
      payouts: pays.sort(by('at')).map(x => ({ amount: x.amount, status: x.status, at: x.at, decidedAt: x.decidedAt || '' })) }));
  }
  return { mcode: a.manager === true ? a.mcode || '' : '', mrate: a.mrate == null ? s.mrate : a.mrate, payMethod: a.payMethod, payNumber: a.payNumber, partners: rows,
    totals: { partners: rows.length, approved: rows.filter(r => r.status === 'approved').length, pending: rows.filter(r => r.status === 'pending').length, rejected: rows.filter(r => r.status === 'rejected').length,
      active: rows.filter(r => r.sales > 0).length, students: rows.reduce((n, r) => n + r.students, 0), buyers: rows.reduce((n, r) => n + r.buyers, 0), sales: sum(rows, 'sales'), partnerCommission: sum(rows, 'commission') },
    balance: mBalanceOf(mearns, mpays),
    earnings: mearns.sort(by('at')).map(e => ({ partner: e.affName, product: e.product, amount: e.amount, refunded: e.refunded || 0, rate: e.rate, commission: e.commission, at: e.at })),
    payouts: mpays.sort(by('at')).map(mpayView) };
}
/* the manager's own page */
const mgrDash = async uid => {
  const a = await getRow(COL, uid); if (!isManager(a)) throw fail(403, 'NOT_MANAGER');
  return Object.assign({ name: a.name }, await mgrData(a, await settings(), false));
};
/* admin: record a payment the admin has just sent. kind 'partner' = partner commission, 'manager' = manager commission.
   Never more than is owed; the transfer reference is required. A partner's own waiting request is decided with decidePayout() instead. */
const payDirect = async (kind, id, amount, ref, by) => {
  const a = await getRow(COL, String(id || '')); if (!a) throw fail(404, 'NOT_FOUND');
  const tx = str(ref, 200); if (tx.length < 3) throw fail(400, 'REF_REQUIRED');
  const amt = round2(Number(amount)); if (!isFinite(amt) || amt <= 0) throw fail(400, 'BAD_AMOUNT');
  const now = new Date().toISOString();
  if (kind === 'manager') {
    const [mearns, mpays] = await Promise.all([listOf(MEARN, '&data->>mgr=eq.' + enc(a.id)), listOf(MPAYO, '&data->>mgr=eq.' + enc(a.id))]);
    if (amt > mBalanceOf(mearns, mpays).available + 0.005) throw fail(400, 'OVER_BALANCE');
    const row = { id: 'mpo_' + crypto.randomBytes(6).toString('hex'), mgr: a.id, name: a.name, amount: amt, payMethod: a.payMethod, payNumber: a.payNumber, status: 'paid', at: now, decidedAt: now, decidedBy: by, ref: tx };
    await putRow(MPAYO, row.id, row, by);
    await mail('mgrPaid', { name: a.name, email: a.email, amount: amt, text: tx, payMethod: a.payMethod, payNumber: a.payNumber, id: row.id });
    return Object.assign(mpayView(row), { kind: 'manager', mgr: a.id, name: a.name });
  }
  if (kind !== 'partner') throw fail(400, 'BAD_REQUEST');
  const [earns, pays] = await Promise.all([listOf(EARN, '&data->>aff=eq.' + enc(a.id)), listOf(PAYO, '&data->>aff=eq.' + enc(a.id))]);
  if (pays.some(p => p.status === 'pending')) throw fail(409, 'PENDING_EXISTS');   /* decide the partner's own request first, so nothing is paid twice */
  if (amt > balanceOf(earns, pays).available + 0.005) throw fail(400, 'OVER_BALANCE');
  /* month is left empty: a payment the admin started does not use up the partner's own once-a-month request */
  const row = { id: 'po_' + crypto.randomBytes(6).toString('hex'), aff: a.id, name: a.name, code: a.code, amount: amt, payMethod: a.payMethod, payNumber: a.payNumber, month: '', status: 'paid', at: now, decidedAt: now, decidedBy: by, ref: tx, reason: '', byAdmin: true };
  await putRow(PAYO, row.id, row, by);
  await mail('payoutPaid', { name: a.name, email: a.email, amount: amt, text: tx, payMethod: a.payMethod, payNumber: a.payNumber, id: row.id });
  return Object.assign(payView(row), { kind: 'partner', aff: a.id, name: a.name, code: a.code });
};

module.exports = { DEF, settings, saveSettings, blocked, isPartner, apply, mine, adminList, adminListFull, adminDetail, decide, setRate, fileUrl, fail, byCode, visit, tag, onPaid, onRefund, dash,
  balanceOf, cannotAsk, requestPayout, decidePayout, adminPayouts, promote, setManager, setMrate, mgrDash, managerPublic, payDirect, isManager };
