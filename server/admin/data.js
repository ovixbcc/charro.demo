/* Admin panel storage (table admin_records). Served at /api/admin/data through api/admin/[op].js.
   Admins only; each collection lists the admin levels that may read and write it (see _collections.js).
   GET  /api/admin/data?c=courses&from=0           -> { ok, rows:[{id,data,version}], total, next }
   POST /api/admin/data { ops:[{op:'create'|'update'|'delete', c, id, data, version, reason}] }
        -> { ok:true, done:[{c,id,version}] }  |  { ok:false, code:'CONFLICT'|'BAD_DATA'|..., done:[...] }   (stops at the first failure)
   "delete" only hides the record. Every write is copied to admin_history by a database trigger.
   GET  /api/admin/data?history=1   -> the decision log: the latest changes (who, when, what, why), without the saved data itself.
        Only levels that may open the settings, and only for collections they may read.
   GET  /api/admin/data?inbox=messages|institutions  -> messages and organisation applications sent through the website forms. */
const SB = require('../../api/_sb');
const { requireRole } = require('../../api/_auth');
const { C, check, has, ID } = require('../../api/admin/_collections');
const PAGE = 20, PAGE_BYTES = 3000000, MAX_OPS = 25, ALL = ['super', 'accounts', 'academic', 'dev'];
const int = (v, d) => { const n = parseInt(v, 10); return isFinite(n) && n >= 0 ? n : d; };
const key = (c, id) => 'admin_records?collection=eq.' + c + '&id=eq.' + id;
const HISTORY = ['super', 'dev'], LAST = 100;

/* what people sent through the website forms (saved by /api/forms). Read only here; the newest 200. */
const INBOX = {
  messages: { who: ['super', 'accounts', 'academic'], path: 'contact_messages?select=*&order=created_at.desc',
    map: r => ({ id: r.id, name: r.name || '', phone: r.phone || '', email: r.email || '', topic: r.topic || '', message: r.message || '', at: r.created_at }) },
  institutions: { who: ['super', 'academic'], path: 'institution_applications?select=ref,name,type,est_students,address,contact_person,designation,phone,email,requirements,review_status,created_at&order=created_at.desc',
    map: r => ({ ref: r.ref, name: r.name || '', type: r.type || '', est: r.est_students || 0, address: r.address || '', contact: r.contact_person || '', desig: r.designation || '', phone: r.phone || '', email: r.email || '', msg: r.requirements || '', review: r.review_status, at: r.created_at }) },
};
const inbox = async (res, kind) => {
  const r = await SB.restPage(INBOX[kind].path, 0, 199);
  if (!r) return res.status(503).json({ ok: false, code: 'DB_ERROR' });
  res.status(200).json({ ok: true, total: r.total, rows: r.rows.map(INBOX[kind].map) });
};

/* a short readable name of a record, from the few fields asked from the database */
const word = v => { if (v && v.charAt(0) === '{') { try { const o = JSON.parse(v); return String(o.bn || o.en || ''); } catch (e) { return ''; } } return v || ''; };
const history = async (res, level) => {
  const names = Object.keys(C).filter(c => C[c].read.includes(level));
  const rows = await SB.rest('admin_history?collection=in.(' + names.join(',') + ')&select=id,collection,record_id,action,reason,by_user,at,t:data->>title,n:data->>name,c:data->>code,b:data->>bn,gone:data->>removed&order=id.desc&limit=' + LAST);
  if (rows === null) return res.status(503).json({ ok: false, code: 'DB_ERROR' });
  const ids = [...new Set(rows.map(r => r.by_user).filter(x => /^[0-9a-f-]{36}$/i.test(x || '')))];
  const people = ids.length ? await SB.rest('profiles?id=in.(' + ids.join(',') + ')&select=id,full_name,email') : [];
  if (people === null) return res.status(503).json({ ok: false, code: 'DB_ERROR' });
  const who = {}; people.forEach(p => { who[p.id] = p.full_name || p.email || ''; });
  res.status(200).json({ ok: true, next: null, rows: rows.map(r => ({ id: String(r.id), data: { id: String(r.id), c: r.collection, record: r.record_id, title: String(word(r.t) || word(r.n) || r.b || r.c || '').slice(0, 200), action: r.gone === 'true' ? 'delete' : r.action, reason: r.reason || '', by: who[r.by_user] || '', at: r.at } })) });
};

const apply = async (o, userId) => {
  const stamp = { updated_by: userId, updated_at: new Date().toISOString(), last_reason: o.reason || null };
  if (o.op === 'create') {
    const r = await SB.write('POST', 'admin_records?select=version', Object.assign({ collection: o.c, id: o.id, data: o.data }, stamp));
    if (r.ok && r.rows.length) return { version: r.rows[0].version };
    if (r.status !== 409) return { code: 'DB_ERROR' };
    /* the id exists: bring it back only if it was deleted */
    const old = await SB.rest(key(o.c, o.id) + '&deleted_at=not.is.null&select=version');
    if (old === null) return { code: 'DB_ERROR' };
    if (!old.length) return { code: 'CONFLICT' };
    const u = await SB.write('PATCH', key(o.c, o.id) + '&version=eq.' + old[0].version + '&select=version', Object.assign({ data: o.data, deleted_at: null, version: old[0].version + 1 }, stamp));
    return !u.ok ? { code: 'DB_ERROR' } : u.rows.length ? { version: u.rows[0].version } : { code: 'CONFLICT' };
  }
  /* update / delete only succeed if nobody else changed the record since this admin loaded it */
  if (o.op === 'update' && C[o.c].lock) {   /* money records: only certain changes are allowed after saving */
    const old = await SB.rest(key(o.c, o.id) + '&version=eq.' + o.version + '&deleted_at=is.null&select=data');
    if (old === null) return { code: 'DB_ERROR' };
    if (!old.length) return { code: 'CONFLICT' };
    if (!C[o.c].lock(old[0].data, o.data)) return { code: 'LOCKED' };
  }
  const patch = o.op === 'delete' ? { deleted_at: stamp.updated_at } : { data: o.data };
  const r = await SB.write('PATCH', key(o.c, o.id) + '&version=eq.' + o.version + '&deleted_at=is.null&select=version', Object.assign(patch, stamp, { version: o.version + 1 }));
  return !r.ok ? { code: 'DB_ERROR' } : r.rows.length ? { version: r.rows[0].version } : { code: 'CONFLICT' };
};

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ ok: false, code: 'METHOD' });
  const who = await requireRole(req, res, ['admin'], ALL); if (!who) return;
  const fail = (st, code, extra) => res.status(st).json(Object.assign({ ok: false, code }, extra));
  const allowed = (c, how) => C[c][how].includes(who.level);

  if (req.method === 'GET') {
    if (req.query && req.query.history) return HISTORY.includes(who.level) ? history(res, who.level) : fail(403, 'FORBIDDEN');
    const box = req.query && req.query.inbox;
    if (box) { if (!Object.prototype.hasOwnProperty.call(INBOX, box)) return fail(400, 'BAD_INBOX'); return INBOX[box].who.includes(who.level) ? inbox(res, box) : fail(403, 'FORBIDDEN'); }
    const c = req.query && req.query.c, from = int(req.query && req.query.from, 0);
    if (!has(c)) return fail(400, 'BAD_COLLECTION');
    if (!allowed(c, 'read')) return fail(403, 'FORBIDDEN');
    const r = await SB.restPage('admin_records?collection=eq.' + c + '&deleted_at=is.null&select=id,data,version&order=created_at.asc,id.asc', from, from + PAGE - 1);
    if (!r) return fail(503, 'DB_ERROR');
    /* records with pictures are large: send only as many as fit in one reply (always at least one) */
    const rows = []; let bytes = 0;
    for (const x of r.rows) { bytes += Buffer.byteLength(JSON.stringify(x)); if (rows.length && bytes > PAGE_BYTES) break; rows.push(x); }
    const end = from + rows.length;
    return res.status(200).json({ ok: true, rows, total: r.total, next: rows.length && end < r.total ? end : null });
  }

  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  const ops = b && b.ops;
  if (!Array.isArray(ops) || !ops.length || ops.length > MAX_OPS) return fail(400, 'BAD_BODY');
  /* check everything first, so a bad request writes nothing */
  const clean = [];
  for (const o of ops) {
    if (!o || !has(o.c) || !['create', 'update', 'delete'].includes(o.op) || typeof o.id !== 'string' || !ID.test(o.id)) return fail(400, 'BAD_BODY', { done: [] });
    if (!allowed(o.c, 'write')) return fail(403, 'FORBIDDEN', { done: [] });
    /* Payout records: Accounts may CREATE (process) a payout but may not MODIFY an existing one (edit or cancel). Only Super may. */
    if (o.c === 'payouts' && o.op !== 'create' && who.level !== 'super') return fail(403, 'FORBIDDEN', { done: [] });
    if (o.op === 'delete' && !C[o.c].canDelete) return fail(400, 'NO_DELETE', { done: [] });
    if (o.op !== 'create' && !(Number.isInteger(o.version) && o.version > 0)) return fail(400, 'BAD_BODY', { done: [] });
    const item = { op: o.op, c: o.c, id: o.id, version: o.version, reason: typeof o.reason === 'string' ? o.reason.slice(0, 500) : '' };
    if (o.op !== 'delete') {
      const v = check(o.c, o.data);
      if (!v.ok) return fail(400, 'BAD_DATA', { field: v.field, done: [] });
      if (v.data.id !== o.id) return fail(400, 'BAD_DATA', { field: o.c + '.id', done: [] });
      item.data = v.data;
    }
    clean.push(item);
  }
  const done = [];
  for (const o of clean) {
    const r = await apply(o, who.user.id);
    if (r.code) return fail(r.code === 'CONFLICT' || r.code === 'LOCKED' ? 409 : 503, r.code, { at: { c: o.c, id: o.id }, done });
    done.push({ c: o.c, id: o.id, version: r.version });
  }
  res.status(200).json({ ok: true, done });
};
