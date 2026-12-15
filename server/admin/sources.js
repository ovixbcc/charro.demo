/* GET /api/admin/sources?from=&to=      (admin only; levels super, accounts, academic; the money numbers only for super + accounts)
   "Where do our people come from?" For a date range (Dhaka days, inclusive), per source and per campaign (the LAST touch each
   person or order carries, see server/attribution.js):
     signups   = new accounts (students, mentors, institutions; never staff)
     applied   = mentor applications sent
     approved  = mentor applications approved
     paid      = paid orders (live: real payments only, never test ones)    revenue = their money after refunds, in BDT
   Read only. A table that has no attribution column yet counts as "nobody has a source": everything shows as Direct until the SQL is run. */
const SB = require('../../api/_sb');
const NET = require('../_net');
const { requireRole } = require('../../api/_auth');
const FIND = require('./_find');
const ATTR = require('../attribution');
const CAP = 5000;   /* rows read per table; "partial" tells the panel when a range was bigger than that */

const readAll = async (read, path) => {
  const out = []; let partial = false;
  for (let lo = 0; lo < CAP; lo += 1000) {
    const r = await read(path, lo, lo + 999);
    if (!r) return null;
    out.push(...r.rows);
    if (r.rows.length < 1000) return { rows: out, partial };
  }
  return { rows: out, partial: true };
};
/* the same read, without the attribution column when it does not exist yet */
const both = async (read, base, cols, withA) => (await readAll(read, base + cols + ',attribution' + withA)) || (await readAll(read, base + cols + withA));

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ ok: false, code: 'METHOD' });
  const who = await requireRole(req, res, ['admin'], ['super', 'accounts', 'academic']); if (!who) return;
  const money = ['super', 'accounts'].includes(who.level), q = req.query || {};
  const live = String(process.env.VERCEL_ENV || '').trim() === 'production';
  const span = FIND.range(q, 'created_at');
  const rd = (p, lo, hi) => SB.restPage(p, lo, hi), rn = (p, lo, hi) => NET.restPage(p, lo, hi);
  const [pro, app, ord] = await Promise.all([
    both(rd, 'profiles?role=in.(student,teacher,institution)' + span + '&order=created_at.desc&select=id', '', ''),
    both(rd, 'teacher_applications?order=created_at.desc&select=id', ',review_status', span),
    money ? both(rn, 'orders?status=eq.SUCCESS' + (live ? '&sandbox=eq.false' : '') + span + '&order=created_at.desc&select=order_id', ',amount', '') : { rows: [], partial: false },
  ]);
  if (!pro || !app || !ord) return res.status(503).json({ ok: false, code: 'DB_ERROR' });
  const bySrc = {}, byCamp = {};
  const bump = (list, key, label, field, add) => { const e = list[key] = list[key] || { key, label, signups: 0, applied: 0, approved: 0, paid: 0, revenue: 0 }; e[field] += add == null ? 1 : add; };
  const put = (row, field, add) => { const s = ATTR.sourceOf(row.attribution), src = s.source;
    bump(bySrc, src, s.label.split(' / ')[0] === 'Direct' ? 'Direct' : (src === 'facebook ad' ? 'Facebook ad' : src === 'google ad' ? 'Google ad' : src), field, add);
    if (s.campaign) bump(byCamp, src + ' / ' + s.campaign, src + ' / ' + s.campaign, field, add); };
  pro.rows.forEach(r => put(r, 'signups'));
  app.rows.forEach(r => { put(r, 'applied'); if (r.review_status === 'approved') put(r, 'approved'); });
  ord.rows.forEach(r => { put(r, 'paid'); put(r, 'revenue', Number(r.amount) || 0); });
  const list = o => Object.keys(o).map(k => o[k]).sort((a, b) => (b.revenue - a.revenue) || (b.paid - a.paid) || (b.signups - a.signups) || (b.applied - a.applied));
  res.status(200).json({ ok: true, from: FIND.day(q.from), to: FIND.day(q.to), money, partial: !!(pro.partial || app.partial || ord.partial),
    totals: { signups: pro.rows.length, applied: app.rows.length, approved: app.rows.filter(r => r.review_status === 'approved').length, paid: ord.rows.length, revenue: ord.rows.reduce((a, r) => a + (Number(r.amount) || 0), 0) },
    sources: list(bySrc), campaigns: list(byCamp) });
};
