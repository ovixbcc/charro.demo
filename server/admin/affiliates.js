/* /api/admin/affiliates   (admin: super and accounts levels)
   GET                         -> { ok, rows, settings }   every affiliate application / partner, newest first
   GET  ?detail=<id>           -> { ok, partner, visits, students, buyers, sales, commission, students:[…], earnings:[…] }
   GET  ?file=<key>&id=<id>    -> { ok, url }              a 60-second link to an applicant's NID picture or photo
   POST { op:'decide', id, dec:'approve'|'reject', reason } -> { ok, row }
   POST { op:'rate', id, rate }        one partner's own commission % ('' = back to the default)
   POST { op:'settings', rate, minPayout, payDays }   the default commission %, the smallest withdrawal, the days of the month a withdrawal may be asked
   POST { op:'payout', id, dec:'paid'|'reject', text }   mark a withdrawal request paid (text = the transfer reference) or reject it (text = the reason)
   See server/affiliate.js for the rules. */
const { requireRole } = require('../../api/_auth');
const AF = require('../affiliate');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const who = await requireRole(req, res, ['admin'], ['super', 'accounts']); if (!who) return;
  try {
    if (req.method === 'GET') {
      const q = req.query || {};
      if (q.file) return res.status(200).json({ ok: true, url: await AF.fileUrl(String(q.id || ''), String(q.file)), expiresIn: 60 });
      if (q.detail) return res.status(200).json(Object.assign({ ok: true }, await AF.adminDetail(String(q.detail))));
      return res.status(200).json(Object.assign({ ok: true }, await AF.adminListFull()));
    }
    if (req.method !== 'POST') return res.status(405).json({ ok: false, code: 'METHOD' });
    if (who.viewAs) return res.status(403).json({ ok: false, code: 'VIEW_ONLY' });
    let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
    if (!b || typeof b !== 'object') return res.status(400).json({ ok: false, code: 'BAD_REQUEST' });
    if (b.op === 'decide') return res.status(200).json({ ok: true, row: await AF.decide(String(b.id || ''), b.dec, b.reason, who.user.id) });
    if (b.op === 'rate') return res.status(200).json({ ok: true, row: await AF.setRate(String(b.id || ''), b.rate, who.user.id) });
    if (b.op === 'payout') return res.status(200).json({ ok: true, payout: await AF.decidePayout(b.id, b.dec, b.text, who.user.id) });
    if (b.op === 'settings') return res.status(200).json({ ok: true, settings: await AF.saveSettings(b, who.user.id) });
    return res.status(400).json({ ok: false, code: 'BAD_REQUEST' });
  } catch (e) { return res.status(e.status || 503).json({ ok: false, code: e.code || 'DB_ERROR' }); }
};
