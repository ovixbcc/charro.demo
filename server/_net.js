/* Money after refunds. A partly refunded order stays a paid order (the student keeps the course), but the money
   that went back must not count as revenue. These read orders like SB.rest / SB.restPage do, with each row's
   "amount" already reduced by refunded_amount. Before supabase/refunds.sql has been run the column does not exist,
   so the plain query is used instead and nothing changes. */
const SB = require('../api/_sb');
const withCol = path => path.replace(/select=([^&]*)/, (m, c) => (c === '*' || /refunded_amount/.test(c) ? m : 'select=' + c + ',refunded_amount'));
const net = o => { if (o && o.refunded_amount != null) { o.amount = Math.max(0, Number(o.amount || 0) - Number(o.refunded_amount || 0)); } return o; };
const rest = async path => { let r = await SB.rest(withCol(path)); if (r === null) r = await SB.rest(path); if (Array.isArray(r)) r.forEach(net); return r; };
const restPage = async (path, lo, hi) => { let r = await SB.restPage(withCol(path), lo, hi); if (!r) r = await SB.restPage(path, lo, hi); if (r && Array.isArray(r.rows)) r.rows.forEach(net); return r; };
module.exports = { rest, restPage, net };
