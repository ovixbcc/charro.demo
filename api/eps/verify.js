/* GET /api/eps/verify?txn=...  ->  { ok, txn, status, amount }
   The payment-result page asks this after the buyer comes back from EPS. It answers only about the caller's OWN
   order (an admin may ask about any), so a guessed transaction id tells a stranger nothing. A transaction that
   needs no gateway (a 100% discount, recorded as paid at once) is answered from our own record, and an order that
   is already SUCCESS is never downgraded by a later "unknown" answer from the gateway. */
const E = require('../_eps');
const SB = require('../_sb');
const REF = require('../../server/referral');
const { identify } = require('../_auth');
const enc = encodeURIComponent;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const fail = (st, code, error) => res.status(st).json({ ok: false, code, error: error || code });
  if (req.method !== 'GET') return fail(405, 'METHOD');
  const txn = String((req.query || {}).txn || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80);
  if (!txn) return fail(400, 'BAD_TXN', 'Missing transaction id');
  if (!SB.on()) return fail(503, 'NOT_CONFIGURED', 'Payments are not configured');

  const rows = await SB.rest('orders?txn=eq.' + enc(txn) + '&select=txn,user_id,status,amount,gateway&limit=1');
  if (rows === null) return fail(503, 'DB_ERROR');
  const o = rows[0];
  if (!o) return fail(404, 'NOT_FOUND', 'No such transaction');

  /* only the buyer (or an admin) may ask about a payment */
  const w = await identify(req);
  const me = w.ok ? w.user.id : null;
  const isAdmin = !!(w.ok && w.role === 'admin');
  if (!isAdmin && (!me || o.user_id !== me)) return fail(403, 'FORBIDDEN', 'This payment belongs to another account');

  /* which course/bundle this order was for (the buyer's Pixel Purchase event names it); optional, never fails the check */
  let cid = null; try { const x = await SB.rest('orders?txn=eq.' + enc(txn) + '&select=cid&limit=1'); if (Array.isArray(x) && x[0] && x[0].cid) cid = String(x[0].cid); } catch (e) { /* ignore */ }

  /* nothing to ask the gateway: either there was no payment, or it is already settled */
  if (o.gateway === 'free' || o.status === 'SUCCESS') return res.status(200).json({ ok: true, txn, status: o.status, amount: Number(o.amount), cid });

  const c = E.cfg(); if (E.missing(c).length) return fail(503, 'NOT_CONFIGURED', 'EPS is not configured');
  try {
    const d = await E.check(c, await E.getToken(c), txn);
    const st = E.statusOf(d);
    /* only a definite answer is saved; "unknown" leaves the order as it is so a hiccup cannot undo a payment */
    if (st !== 'UNKNOWN' && st !== o.status) {
      await SB.updateOrder(txn, { status: st });
      if (st === 'SUCCESS') { try { await REF.settle(txn); } catch (e) { console.error('referral settle failed', txn, String(e.message || e)); } await require('../../server/mail').receipt(txn); }
    }
    res.status(200).json({ ok: true, txn, status: st === 'UNKNOWN' ? o.status : st, amount: E.amountOf(d), cid });
  } catch (e) { fail(502, 'GATEWAY', String(e.message || e)); }
};
