/* GET /api/admin/students?q=&page=1&size=10&from=&to=   (admin only: 401 not logged in, 403 not an allowed admin)
   q matches the name, e-mail, phone or a whole account id; from / to are Dhaka days, inclusive, on when they joined.
   Returns real registered students (profiles.role = 'student', newest first) with each student's orders.
   Allowed admin levels mirror the portal's permission matrix: super, accounts, academic. */
const SB = require('../../api/_sb');
const { requireRole } = require('../../api/_auth');
const FIND = require('./_find');
const INTENT = require('./_intent');
const ATTR = require('../attribution');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ ok: false, code: 'METHOD' });
  const who = await requireRole(req, res, ['admin'], ['super', 'accounts', 'academic']); if (!who) return;

  const qy = req.query || {};
  const q = FIND.term(qy.q);
  const size = FIND.size(qy.size), page = FIND.page(qy.page), from = (page - 1) * size;
  const span = FIND.range(qy, 'created_at');
  /* a student id (20001) is matched as a number, a whole account uuid on its own; ilike cannot match either */
  const byId = FIND.isShort(q) ? '&short_id=eq.' + FIND.shortOf(q) : FIND.idEq('id', q);
  const withPhone = byId || (q ? FIND.ilike(['full_name', 'email', 'phone'], q) : '');
  const noPhone = byId || (q ? FIND.ilike(['full_name', 'email'], q) : '');
  /* course / section filter: only students with a paid order for that course (or that one section) */
  const CID = /^[A-Za-z0-9_-]{1,60}$/, course = CID.test(String(qy.course || '')) ? String(qy.course) : '', sec = CID.test(String(qy.sec || '')) ? String(qy.sec) : '';
  let only = '';
  if (course || sec) {
    let cids = [sec || course];
    if (!sec) { const kids = await SB.rest('admin_records?collection=eq.courses&deleted_at=is.null&data->>parent=eq.' + encodeURIComponent(course) + '&select=id'); if (Array.isArray(kids)) cids = cids.concat(kids.map(k => k.id)); }
    const live = String(process.env.VERCEL_ENV || '').trim() === 'production';
    const os = await SB.rest('orders?cid=in.(' + cids.map(encodeURIComponent).join(',') + ')&status=eq.SUCCESS' + (live ? '&sandbox=eq.false' : '') + '&select=user_id&limit=2000');
    if (os === null) return res.status(503).json({ ok: false, code: 'DB_ERROR' });
    const uids = [...new Set(os.map(o => o.user_id).filter(Boolean))].slice(0, 400);
    if (!uids.length) return res.status(200).json({ ok: true, total: 0, page, size, q, course, sec, from: FIND.day(qy.from), to: FIND.day(qy.to), students: [] });
    only = '&id=in.(' + uids.join(',') + ')';
  }
  /* mentors who have not applied yet are listed on the Mentors CRM, not here (a failed lookup just leaves the list as it was) */
  const na = await INTENT().catch(() => null);
  const notNa = na && na.length ? '&id=not.in.(' + na.map(x => x.id).join(',') + ')' : '';
  const srcF = ATTR.filter(qy.source);   /* optional filter by where they came from */
  /* Enrolled = has at least one successful course order, FREE courses included (a free order is a SUCCESS order); test payments never count on the live site.
     Not enrolled = signed up, never got into a course. The lists are worked out here, in memory, because the browser may not send thousands of ids. */
  const enr = String(qy.enrolled || '') === 'yes' ? 'yes' : String(qy.enrolled || '') === 'no' ? 'no' : '';
  let idsF = '', enrTotal = null;
  const baseNoIds = 'profiles?role=eq.student' + span + only + notNa + srcF;
  if (enr) {
    const live = String(process.env.VERCEL_ENV || '').trim() === 'production';
    const all = async path => { const out = []; for (let lo = 0; lo < 20000; lo += 1000) { const r = await SB.restPage(path, lo, lo + 999); if (!r) return null; out.push(...r.rows); if (r.rows.length < 1000) break; } return out; };
    const [os, ps] = await Promise.all([all('orders?status=eq.SUCCESS&cid=not.is.null' + (live ? '&sandbox=eq.false' : '') + '&order=created_at.asc&select=user_id'),
      all(baseNoIds + '&order=created_at.desc&select=id' + withPhone)]);
    if (!os || !ps) return res.status(503).json({ ok: false, code: 'DB_ERROR' });
    const have = new Set(os.map(o => o.user_id).filter(Boolean));
    const want = ps.filter(p => have.has(p.id) === (enr === 'yes')).map(p => p.id);
    enrTotal = want.length;
    const pageIds = want.slice(from, from + size);
    if (!pageIds.length) return res.status(200).json({ ok: true, total: enrTotal, page, size, q, course, sec, enrolled: enr, from: FIND.day(qy.from), to: FIND.day(qy.to), students: [] });
    idsF = '&id=in.(' + pageIds.join(',') + ')';
  }
  const base = baseNoIds + idsF + '&order=created_at.desc&select=';
  const rf = enr ? 0 : from;
  /* short_id and phone may not be applied yet: ask for them, then fall back, so the CRM never breaks */
  let pg = await SB.restPage(base + 'id,short_id,full_name,email,phone,role,created_at,attribution' + withPhone, rf, rf + size - 1);
  /* before the attribution column exists the list still opens (a source filter then finds nothing, honestly) */
  if (!pg && !srcF) pg = await SB.restPage(base + 'id,short_id,full_name,email,phone,role,created_at' + withPhone, rf, rf + size - 1);
  if (!pg) pg = await SB.restPage(base + 'id,full_name,email,phone,role,created_at' + withPhone, rf, rf + size - 1);
  if (!pg) pg = await SB.restPage(base + 'id,full_name,email,role,created_at' + noPhone, rf, rf + size - 1);
  if (pg && enrTotal !== null) pg.total = enrTotal;
  /* a search for a student id cannot work before that column exists: say so rather than show everyone */
  if (!pg && FIND.isShort(q)) return res.status(200).json({ ok: true, total: 0, page, size, q, noShortId: true, from: FIND.day(qy.from), to: FIND.day(qy.to), students: [] });
  if (!pg) return res.status(503).json({ ok: false, code: 'DB_ERROR' });

  const ids = pg.rows.map(r => r.id);
  let orders = [];
  for (let i = 0; i < ids.length; i += 100) {
    const part = ids.slice(i, i + 100);
    const cols = 'user_id,txn,order_id,kind,cid,fmt,plan,product,amount,currency,status,sandbox,created_at,customer_phone';
    const base = 'orders?user_id=in.(' + part.join(',') + ')&order=created_at.desc&limit=2000&select=';
    const got = (await SB.rest(base + cols)) || (await SB.rest(base + 'user_id,txn,order_id,product,amount,currency,status,sandbox,created_at'));
    if (!got) return res.status(503).json({ ok: false, code: 'DB_ERROR' });
    orders = orders.concat(got);
  }
  const by = {}, phoneOf = {};
  orders.forEach(o => { (by[o.user_id] = by[o.user_id] || []).push({ txn: o.txn, orderId: o.order_id, kind: o.kind || null, cid: o.cid || null, fmt: o.fmt || null, plan: o.plan || null, product: o.product || '', amount: Number(o.amount), currency: o.currency || 'BDT', status: o.status, sandbox: !!o.sandbox, at: o.created_at }); if (!phoneOf[o.user_id] && o.customer_phone) phoneOf[o.user_id] = o.customer_phone; });
  res.status(200).json({ ok: true, total: pg.total, page, size, q, course, sec, enrolled: enr, from: FIND.day(qy.from), to: FIND.day(qy.to), students: pg.rows.map(r => ({ id: r.id, sid: r.short_id || null, name: r.full_name || '', email: r.email || '', phone: (r.phone && String(r.phone).trim()) || phoneOf[r.id] || '', role: r.role, joined: r.created_at, source: ATTR.sourceOf(r.attribution).label, orders: by[r.id] || [] })) });
};
