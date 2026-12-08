/* EPS returns here (success/fail/cancel). The URL is NOT trusted: the status is re-checked with EPS on the server and saved on the order,
   so the order becomes SUCCESS even if the student closes the browser right after paying. */
const E = require('../_eps');
const SB = require('../_sb');
const REF = require('../../server/referral');
module.exports = async (req, res) => {
  const q = req.query || {}, txn = String(q.MerchantTransactionId || q.merchantTransactionId || q.merchantTransactionID || '').replace(/[^A-Za-z0-9_-]/g, '');
  if (txn) { try { const c = E.cfg(); if (!E.missing(c).length) { const d = await E.check(c, await E.getToken(c), txn); const st = E.statusOf(d); await SB.updateOrder(txn, { status: st }); if (st === 'SUCCESS') { try { await REF.settle(txn); } catch (e2) { console.error('referral settle failed', String(e2.message || e2)); } await require('../../server/mail').receipt(txn); } } } catch (e) { console.error('EPS return check failed', String(e.message || e)); } }
  res.setHeader('Cache-Control', 'no-store'); res.statusCode = 302; res.setHeader('Location', '/#eps-return' + (txn ? '-' + txn : '')); res.end();
};
