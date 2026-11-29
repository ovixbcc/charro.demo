/* Shared support-ticket store (admin_records collection "support_tickets"), used by BOTH the teacher portal
   (api/teacher) and the student portal (api/me). A user only ever reads or writes their OWN tickets (enforced by
   data.tid === the signed-in user id); admins reply and set status through the admin panel (api/admin/data).
   `by` records who opened it ('t' teacher, 's' student) so the admin can tell them apart. */
const SB = require('../api/_sb');
const { check, ID } = require('../api/admin/_collections');

const fail = (status, code) => Object.assign(new Error(code), { status, code });
const stamp = userId => ({ updated_by: userId, updated_at: new Date().toISOString() });
const nowStamp = () => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
const today = () => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);

const myTickets = async uid => {
  const r = await SB.rest('admin_records?collection=eq.support_tickets&deleted_at=is.null&data->>tid=eq.' + uid + '&select=data&order=created_at.desc');
  if (r === null) throw fail(503, 'DB_ERROR');
  return r.map(x => x.data);
};

const createTicket = async (uid, name, by, raw) => {
  const subject = String((raw && raw.subject) || '').trim().slice(0, 200);
  const cat = ['Payment', 'Class', 'Technical', 'Other'].includes(raw && raw.cat) ? raw.cat : 'Other';
  const text = String((raw && raw.msg) || '').trim().slice(0, 3000);
  if (!subject || !text) throw fail(400, 'BAD_DATA');
  const id = 'tk' + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36);
  const data = { id, tid: uid, by: by === 't' ? 't' : 's', name: String(name || '').slice(0, 200) || uid, subject, cat, status: 'open', date: today(), msgs: [{ from: 'u', text, at: nowStamp() }] };
  const v = check('support_tickets', data); if (!v.ok) throw fail(400, 'BAD_DATA');
  const r = await SB.write('POST', 'admin_records?select=version', Object.assign({ collection: 'support_tickets', id, data: v.data }, stamp(uid)));
  if (!r.ok || !r.rows.length) throw fail(r.status === 409 ? 409 : 503, r.status === 409 ? 'CONFLICT' : 'DB_ERROR');
  return { id };
};

const replyTicket = async (uid, id, text) => {
  if (typeof id !== 'string' || !ID.test(id)) throw fail(400, 'BAD_BODY');
  const t = String(text || '').trim().slice(0, 3000); if (!t) throw fail(400, 'BAD_DATA');
  const r = await SB.rest('admin_records?collection=eq.support_tickets&id=eq.' + id + '&deleted_at=is.null&select=data,version');
  if (r === null) throw fail(503, 'DB_ERROR'); if (!r.length) throw fail(404, 'NOT_FOUND');
  const old = r[0]; if (old.data.tid !== uid) throw fail(403, 'FORBIDDEN');
  if (old.data.status === 'closed') throw fail(409, 'CLOSED');
  const msgs = (old.data.msgs || []).concat([{ from: 'u', text: t, at: nowStamp() }]).slice(-100);
  const data = Object.assign({}, old.data, { msgs, status: old.data.status === 'open' ? 'progress' : old.data.status });
  const v = check('support_tickets', data); if (!v.ok) throw fail(400, 'BAD_DATA');
  const w = await SB.write('PATCH', 'admin_records?collection=eq.support_tickets&id=eq.' + id + '&version=eq.' + old.version + '&deleted_at=is.null&select=version', Object.assign({ data: v.data, version: old.version + 1 }, stamp(uid)));
  if (!w.ok) throw fail(503, 'DB_ERROR'); if (!w.rows.length) throw fail(409, 'CONFLICT');
  return { id };
};

module.exports = { myTickets, createTicket, replyTicket, fail };
