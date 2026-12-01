/* The "course room": attendance, shared files and group messages of one course.
   Used by the student side (api/me.js) and the teacher side (api/teacher.js). Every function takes the verified
   caller and re-checks that they belong to the course: a student must have PAID for it, a teacher must OWN it.
   Files live in the private "form-files" bucket under course/<course id>/...; the browser only ever gets a
   short-lived signed link, and only for a path inside a course the caller belongs to. */
const SB = require('../api/_sb');
const SUBS = require('./subs');
const enc = encodeURIComponent;
const fail = (status, code) => Object.assign(new Error(code), { status, code });
const CID = /^[A-Za-z0-9_-]{1,80}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUCKET = 'form-files', MAXB = 5 * 1048576;
const EXT = { pdf: 1, doc: 1, docx: 1, ppt: 1, pptx: 1, xls: 1, xlsx: 1, jpg: 1, jpeg: 1, png: 1, webp: 1, txt: 1, zip: 1 };
const isProd = () => String(process.env.VERCEL_ENV || '').trim() === 'production';
const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, n);

/* who is the caller in this course? 't' (owns it), 's' (paid for it) or null */
const roleIn = async (who, cid) => {
  if (!CID.test(String(cid || ''))) throw fail(400, 'BAD_COURSE');
  const c = await SB.rest('admin_records?collection=eq.courses&id=eq.' + enc(cid) + '&deleted_at=is.null&select=data&limit=1');
  if (c === null) throw fail(503, 'DB_ERROR');
  if (c[0] && c[0].data && c[0].data.teacher === who.user.id) return 't';
  const o = await SB.rest('orders?user_id=eq.' + enc(who.user.id) + '&status=eq.SUCCESS&cid=eq.' + enc(cid) + (isProd() ? '&sandbox=eq.false' : '') + '&select=txn&limit=1');
  if (o === null) throw fail(503, 'DB_ERROR');
  return o.length ? 's' : null;
};
/* A student whose instalment is overdue loses this course until they pay: no class link, no files, no
   messages. The teacher of the course is never affected, and the student's other courses are untouched.
   SUB_DUE (not FORBIDDEN) so the portal can say why and offer the payment screen. */
const need = async (who, cid, only) => {
  const r = await roleIn(who, cid); if (!r || (only && r !== only)) throw fail(403, 'FORBIDDEN');
  if (r === 's' && (await SUBS.lockedSet(who.user.id)).has(cid)) throw fail(402, 'SUB_DUE');
  return r;
};
const pathOk = (cid, p) => typeof p === 'string' && CID.test(cid) && p.startsWith('course/' + cid + '/') && /^[a-z0-9]{8,40}\.[a-z0-9]{2,5}$/.test(p.slice(('course/' + cid + '/').length));

/* ---------- files ---------- */
/* a signed upload link for one new file of this course. kind 'file' (teacher only) or 'chat' / 'notice' attachments. */
const uploadLink = async (who, cid, raw, kind) => {
  await need(who, cid, kind === 'chat' ? null : 't');
  const name = clean(raw && raw.name, 120), size = Number(raw && raw.size), ext = (name.split('.').pop() || '').toLowerCase();
  if (!name || !EXT[ext]) throw fail(400, 'BAD_FILE_TYPE');
  if (!(size > 0 && size <= MAXB)) throw fail(400, 'FILE_TOO_BIG');
  const path = 'course/' + cid + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12) + '.' + ext;
  const url = await SB.signUpload(BUCKET, path);
  if (!url) throw fail(503, 'SIGN_FAILED');
  return { url, file: { name, size, path } };
};
const fileOf = (cid, f) => { if (!f) return null; const name = clean(f.name, 120), size = Number(f.size) || 0, path = String(f.path || ''); if (!name || !pathOk(cid, path) || size > MAXB) throw fail(400, 'BAD_FILE'); return { name, size, path }; };
const downloadLink = async (who, cid, path) => { await need(who, cid); if (!pathOk(cid, path)) throw fail(400, 'BAD_PATH'); const url = await SB.signDownload(BUCKET, path, 120); if (!url) throw fail(503, 'SIGN_FAILED'); return { url }; };

const listFiles = async (who, cid) => {
  await need(who, cid);
  const r = await SB.rest('course_files?course_id=eq.' + enc(cid) + '&select=id,name,size,path,created_at&order=created_at.desc&limit=300');
  return r || [];   /* empty until the table exists */
};
/* The teacher may give the file its own heading ("Chapter 3 worksheet") instead of whatever the file happened to be
   called on their computer. That heading is what both sides see; the real file type still comes from the stored path. */
const addFile = async (who, cid, raw, title) => {
  await need(who, cid, 't');
  const f = fileOf(cid, raw); if (!f) throw fail(400, 'BAD_FILE');
  const head = clean(title, 120);
  const w = await SB.write('POST', 'course_files', { course_id: cid, name: head || f.name, size: f.size, path: f.path, uploaded_by: who.user.id });
  if (!w.ok) throw fail(503, 'DB_ERROR');
  return { id: w.rows[0] && w.rows[0].id };
};
const removeFile = async (who, cid, id) => {
  await need(who, cid, 't'); if (!UUID.test(String(id || ''))) throw fail(400, 'BAD_ID');
  const w = await SB.write('DELETE', 'course_files?id=eq.' + enc(id) + '&course_id=eq.' + enc(cid));
  if (!w.ok) throw fail(503, 'DB_ERROR');
  return { id };
};

/* ---------- messages ---------- */
const listMessages = async (who, cid) => {
  await need(who, cid);
  const r = await SB.rest('course_messages?course_id=eq.' + enc(cid) + '&select=id,user_id,role,name,body,file,created_at&order=created_at.desc&limit=200');
  return (r || []).reverse().map(m => ({ id: m.id, mine: m.user_id === who.user.id, role: m.role, name: m.name || '', body: m.body || '', file: m.file || null, at: m.created_at }));
};
const sendMessage = async (who, cid, raw) => {
  const role = await need(who, cid);
  const body = clean(raw && raw.body, 2000), file = raw && raw.file ? fileOf(cid, raw.file) : null;
  if (!body && !file) throw fail(400, 'EMPTY');
  const w = await SB.write('POST', 'course_messages', { course_id: cid, user_id: who.user.id, role, name: clean(who.name || who.user.name || who.user.email, 120), body, file });
  if (!w.ok) throw fail(503, 'DB_ERROR');
  return { id: w.rows[0] && w.rows[0].id };
};
/* per course: how many messages there are, when the last one came, and how many are newer than `seen[cid]` (ISO time) */
const messageCounts = async (who, cids, seen) => {
  cids = (cids || []).filter(c => CID.test(c)).slice(0, 60); const out = {};
  cids.forEach(c => { out[c] = { total: 0, fresh: 0, last: '' }; });
  if (!cids.length) return out;
  const r = await SB.rest('course_messages?course_id=in.(' + cids.map(enc).join(',') + ')&select=course_id,user_id,created_at&order=created_at.desc&limit=5000');
  (r || []).forEach(m => { const o = out[m.course_id]; if (!o) return; o.total++; if (!o.last) o.last = m.created_at; const s = seen && seen[m.course_id]; if (m.user_id !== who.user.id && (!s || m.created_at > s)) o.fresh++; });
  return out;
};

/* ---------- attendance ---------- */
/* the student opened the Join link of a class: remember it once */
const attend = async (who, sid) => {
  if (!UUID.test(String(sid || ''))) throw fail(400, 'BAD_ID');
  const s = await SB.rest('class_sessions?id=eq.' + enc(sid) + '&select=course_id,date,status,start_time,duration_min&limit=1');
  if (s === null) throw fail(503, 'DB_ERROR'); if (!s.length) throw fail(404, 'NOT_FOUND');
  if ((await roleIn(who, s[0].course_id)) !== 's') throw fail(403, 'FORBIDDEN');
  const today = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
  if (s[0].date !== today || s[0].status !== 'scheduled') throw fail(400, 'NOT_TODAY');
  if (!require('./_classes').linkOpen(s[0], today)) throw fail(400, 'NOT_OPEN');
  const w = await SB.write('POST', 'class_attendance', { session_id: sid, student_id: who.user.id, course_id: s[0].course_id });
  if (!w.ok && w.status !== 409) throw fail(503, 'DB_ERROR');   /* 409 = already recorded */
  return { ok: true };
};
/* the session ids this student attended */
const myAttendance = async who => {
  const r = await SB.rest('class_attendance?student_id=eq.' + enc(who.user.id) + '&select=session_id,joined_at&limit=5000');
  return r || [];
};
/* for a teacher: session id -> the names of the students who joined (their own courses only) */
const attendanceOf = async (who, cids) => {
  cids = (cids || []).filter(c => CID.test(c)).slice(0, 60); if (!cids.length) return {};
  const r = await SB.rest('class_attendance?course_id=in.(' + cids.map(enc).join(',') + ')&select=session_id,student_id&limit=10000');
  if (!r) return {};
  const ids = [...new Set(r.map(x => x.student_id))].filter(x => UUID.test(x)), names = {};
  for (let i = 0; i < ids.length; i += 150) { const p = await SB.rest('profiles?id=in.(' + ids.slice(i, i + 150).join(',') + ')&select=id,full_name'); (p || []).forEach(x => { names[x.id] = x.full_name || ''; }); }
  const out = {}; r.forEach(x => { (out[x.session_id] = out[x.session_id] || []).push(names[x.student_id] || '—'); });
  return out;
};

/* one entry point for both portals. side: 's' (from /api/me) or 't' (from /api/teacher); myCids: the caller's own courses */
const handle = async (who, b, side, myCids) => {
  const act = b && b.act, cid = String((b && b.cid) || '');
  if (act === 'counts') return { counts: await messageCounts(who, myCids, (b && b.seen && typeof b.seen === 'object') ? b.seen : {}) };
  if (act === 'attendance') return side === 't' ? { joined: await attendanceOf(who, myCids) } : { attended: await myAttendance(who) };
  if (act === 'attend') return attend(who, b && b.session_id);
  if (act === 'list') { const role = await need(who, cid); const [files, messages] = await Promise.all([listFiles(who, cid), listMessages(who, cid)]); return { role, files, messages }; }
  if (act === 'upload') return uploadLink(who, cid, b && b.file, b && b.kind === 'chat' ? 'chat' : 'file');
  if (act === 'download') return downloadLink(who, cid, b && b.path);
  if (act === 'addfile') return addFile(who, cid, b && b.file, b && b.title);
  if (act === 'delfile') return removeFile(who, cid, b && b.id);
  if (act === 'send') return sendMessage(who, cid, b);
  throw fail(400, 'BAD_BODY');
};

module.exports = { handle, fail, roleIn, uploadLink, downloadLink, listFiles, addFile, removeFile, listMessages, sendMessage, messageCounts, attend, myAttendance, attendanceOf, fileOf, MAXB };
