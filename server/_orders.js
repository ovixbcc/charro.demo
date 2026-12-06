/* Making a half-finished payment finish by itself.
   EPS redirects the browser back to /api/eps/return, which asks EPS for the real status and saves it. But if the
   student closes the tab, loses the network or the phone dies right after paying, that return never happens and the
   order stays PENDING: money taken, no enrollment. So we ask EPS again later:
     - whenever the student opens their portal (their own pending orders only), and
     - when an admin presses "Re-check pending payments".
   Nothing here trusts the browser: the status always comes from EPS, and the referral/wallet settlement is the same
   one the return handler uses (it is written once per transaction, so running it twice changes nothing). */
const SB = require('../api/_sb');
const E = require('../api/_eps');
const REF = require('./referral');
const enc = encodeURIComponent;
const isProd = () => String(process.env.VERCEL_ENV || '').trim() === 'production';
/* a payment that just started is left alone for two minutes, so this never races the browser's own return */
const SETTLE_WAIT_MS = 2 * 60 * 1000;
const MAX_AGE_DAYS = 30;

/* ask EPS about one transaction and save what it says. -> { txn, status, changed, amount, mismatch } */
const recheck = async (c, token, o) => {
  const out = { txn: o.txn, status: o.status, changed: false, mismatch: false };
  let d; try { d = await E.check(c, token, o.txn); } catch (e) { out.error = String(e.message || e).slice(0, 200); return out; }
  const st = E.statusOf(d);
  if (st === 'UNKNOWN' || st === o.status) { out.status = st; return out; }
  /* what EPS says was paid should match what we charged; a real gap is reported, never silently accepted as correct */
  const paid = E.amountOf(d), want = Number(o.amount);
  if (st === 'SUCCESS' && paid != null && isFinite(paid) && Math.abs(paid - want) > 1) {
    out.mismatch = true; out.paid = paid;
    console.error('order amount mismatch', o.txn, 'charged', want, 'gateway says', paid);
  }
  const saved = await SB.updateOrder(o.txn, { status: st });
  if (saved === false) { out.error = 'DB_ERROR'; return out; }
  out.status = st; out.changed = true;
  if (st === 'SUCCESS') { try { await REF.settle(o.txn); } catch (e) { console.error('referral settle failed', o.txn, String(e.message || e)); } await require('./mail').receipt(o.txn); }
  return out;
};

/* Re-check the PENDING orders this query finds. userId: that student's own orders; null: every pending order (admin).
   -> { checked, paid, failed, mismatched, rows } . Never throws: a payment problem must not break the page. */
const reconcilePending = async (userId, limit) => {
  const out = { checked: 0, paid: 0, failed: 0, mismatched: 0, rows: [] };
  try {
    if (!SB.on()) return out;
    const c = E.cfg(); if (E.missing(c).length) return out;
    const since = new Date(Date.now() - MAX_AGE_DAYS * 86400000).toISOString();
    const q = 'orders?status=eq.PENDING&created_at=gte.' + enc(since)
      + (userId ? '&user_id=eq.' + enc(userId) : '')
      + (isProd() ? '&sandbox=eq.false' : '')
      + '&select=txn,amount,status,created_at,user_id,cid&order=created_at.desc&limit=' + Math.min(50, Math.max(1, limit || 10));
    const rows = await SB.rest(q);
    if (!Array.isArray(rows) || !rows.length) return out;
    const ripe = rows.filter(o => o.txn && Date.now() - Date.parse(o.created_at) > SETTLE_WAIT_MS);
    if (!ripe.length) return out;
    const token = await E.getToken(c);
    for (const o of ripe) {
      const r = await recheck(c, token, o);
      out.checked++; out.rows.push(r);
      if (r.changed && r.status === 'SUCCESS') out.paid++;
      else if (r.changed) out.failed++;
      if (r.mismatch) out.mismatched++;
    }
  } catch (e) { console.error('reconcilePending failed', String(e.message || e)); }
  return out;
};

module.exports = { reconcilePending, SETTLE_WAIT_MS };
