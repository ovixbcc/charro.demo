/* A student's (or teacher's) own blog posts. They live in admin_records collection "blog_posts" — the same place the
   admin Blog page reads — so a post sent from here shows up in the admin's "Pending" list, and the admin publishes
   or rejects it there. The writer may only ever create or change their OWN posts (data.uid), may only set them to
   'pending' or 'withdrawn', and can no longer change a post once it is published. */
const SB = require('../api/_sb');
const K = require('./catalog');
const { check, ID } = require('../api/admin/_collections');
const fail = (status, code) => Object.assign(new Error(code), { status, code });
const stamp = uid => ({ updated_by: uid, updated_at: new Date().toISOString() });
const key = id => 'admin_records?collection=eq.blog_posts&id=eq.' + encodeURIComponent(id);
const CATS = ['admission', 'study', 'exam', 'career', 'parent', 'tech', 'story', 'other'];

const mine = async uid => {
  const r = await SB.rest('admin_records?collection=eq.blog_posts&deleted_at=is.null&data->>uid=eq.' + encodeURIComponent(uid) + '&select=id,data&order=created_at.desc&limit=100');
  if (r === null) throw fail(503, 'DB_ERROR');
  return r.map(x => x.data).filter(Boolean);
};
const own = async (uid, id) => {
  if (typeof id !== 'string' || !ID.test(id)) throw fail(400, 'BAD_BODY');
  const r = await SB.rest(key(id) + '&deleted_at=is.null&select=id,data,version');
  if (r === null) throw fail(503, 'DB_ERROR'); if (!r.length) throw fail(404, 'NOT_FOUND');
  if (!r[0].data || r[0].data.uid !== uid) throw fail(403, 'FORBIDDEN');
  return r[0];
};
const patch = async (uid, row, data) => {
  const v = check('blog_posts', data); if (!v.ok) throw fail(400, 'BAD_DATA');
  const w = await SB.write('PATCH', key(row.id) + '&version=eq.' + row.version + '&deleted_at=is.null&select=version', Object.assign({ data: v.data, version: row.version + 1 }, stamp(uid)));
  if (!w.ok) throw fail(503, 'DB_ERROR'); if (!w.rows.length) throw fail(409, 'CONFLICT');
  return { id: row.id };
};
/* create a post, or change one of your own that is not published; either way it goes (back) to the admin as pending */
const save = async (who, by, raw) => {
  const uid = who.user.id, s = (x, n) => String(x == null ? '' : x).trim().slice(0, n);
  const blocks = (Array.isArray(raw && raw.blocks) ? raw.blocks : []).slice(0, 30).map(b => ({ h: s(b && b.h, 160), sub: s(b && b.sub, 200), p: s(b && b.p, 30000), img: typeof (b && b.img) === 'string' ? b.img : '' })).filter(b => b.h || b.sub || b.p || b.img);
  const body = { by, uid, author: s(who.name || who.user.name || who.user.email, 120), status: 'pending', date: K.todayDhaka(), title: s(raw && raw.title, 140), topic: s(raw && raw.topic, 200), cat: CATS.includes(raw && raw.cat) ? raw.cat : 'other', cover: typeof (raw && raw.cover) === 'string' ? raw.cover : '', note: '', blocks };
  if (!body.title || !body.topic || !blocks.some(b => b.p)) throw fail(400, 'BAD_DATA');
  if (raw && raw.id) {
    const row = await own(uid, String(raw.id));
    if (row.data.status === 'published') throw fail(409, 'PUBLISHED');
    return patch(uid, row, Object.assign({ id: row.id }, body));
  }
  const id = 'br' + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36);
  const v = check('blog_posts', Object.assign({ id }, body)); if (!v.ok) throw fail(400, 'BAD_DATA');
  const w = await SB.write('POST', 'admin_records?select=version', Object.assign({ collection: 'blog_posts', id, data: v.data }, stamp(uid)));
  if (!w.ok || !w.rows.length) throw fail(503, 'DB_ERROR');
  return { id };
};
const withdraw = async (uid, id) => { const row = await own(uid, id); if (row.data.status !== 'pending') throw fail(409, 'NOT_PENDING'); return patch(uid, row, Object.assign({}, row.data, { status: 'withdrawn' })); };
const remove = async (uid, id) => {
  const row = await own(uid, id); if (row.data.status === 'published') throw fail(409, 'PUBLISHED');
  const w = await SB.write('PATCH', key(row.id) + '&version=eq.' + row.version + '&deleted_at=is.null&select=version', Object.assign({ deleted_at: new Date().toISOString(), version: row.version + 1 }, stamp(uid)));
  if (!w.ok) throw fail(503, 'DB_ERROR'); if (!w.rows.length) throw fail(409, 'CONFLICT');
  return { id: row.id };
};
module.exports = { mine, save, withdraw, remove, fail };
