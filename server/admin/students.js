/* GET /api/admin/students?q=&page=1&size=20   (admin only: 401 not logged in, 403 not an allowed admin)
   Returns real registered students (profiles.role = 'student', newest first) with each student's orders.
   Allowed admin levels mirror the portal's permission matrix: super, accounts, academic. */
const SB = require('../../api/_sb');
const { requireRole } = require('../../api/_auth');
const num = (v, d, lo, hi) => { const n = parseInt(v, 10); return isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ ok: false, code: 'METHOD' });
  const who = await requireRole(req, res, ['admin'], ['super', 'accounts', 'academic']); if (!who) return;

  const q = String((req.query && req.query.q) || '').replace(/[^\p{L}\p{N}@._ -]/gu, '').trim().slice(0, 60);
  const size = num(req.query && req.query.size, 20, 5, 50), page = num(req.query && req.query.page, 1, 1, 100000), from = (page - 1) * size;
  const filt = q ? '&or=(' + encodeURIComponent('full_name.ilike.*' + q + '*,email.ilike.*' + q + '*') + ')' : '';
  const base = 'profiles?role=eq.student' + filt + '&order=created_at.desc&select=';
  /* phone column may not be applied yet: try with it, fall back without so the CRM never breaks */
  let pg = await SB.restPage(base + 'id,full_name,email,phone,role,created_at', from, from + size - 1);
  if (!pg) pg = await SB.restPage(base + 'id,full_name,email,role,created_at', from, from + size - 1);
  if (!pg) return res.status(503).json({ ok: false, code: 'DB_ERROR' });

  const ids = pg.rows.map(r => r.id);
  let orders = [];
  if (ids.length) {
    const cols = 'user_id,txn,order_id,kind,cid,fmt,plan,product,amount,currency,status,sandbox,created_at,customer_phone';
    const base = 'orders?user_id=in.(' + ids.join(',') + ')&order=created_at.desc&limit=2000&select=';
    orders = (await SB.rest(base + cols)) || (await SB.rest(base + 'user_id,txn,order_id,product,amount,currency,status,sandbox,created_at'));
    if (!orders) return res.status(503).json({ ok: false, code: 'DB_ERROR' });
  }
  const by = {}, phoneOf = {};
  orders.forEach(o => { (by[o.user_id] = by[o.user_id] || []).push({ txn: o.txn, orderId: o.order_id, kind: o.kind || null, cid: o.cid || null, fmt: o.fmt || null, plan: o.plan || null, product: o.product || '', amount: Number(o.amount), currency: o.currency || 'BDT', status: o.status, sandbox: !!o.sandbox, at: o.created_at }); if (!phoneOf[o.user_id] && o.customer_phone) phoneOf[o.user_id] = o.customer_phone; });
  res.status(200).json({ ok: true, total: pg.total, page, size, q, students: pg.rows.map(r => ({ id: r.id, name: r.full_name || '', email: r.email || '', phone: (r.phone && String(r.phone).trim()) || phoneOf[r.id] || '', role: r.role, joined: r.created_at, orders: by[r.id] || [] })) });
};
