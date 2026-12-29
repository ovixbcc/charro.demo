/* /api/admin/webinars   (admin: super and academic levels)
   GET                      -> { ok, rows, mentors, districts }   every webinar, the newest first, and the mentors to pick a host from
   GET  ?regs=<webinar id>  -> { ok, id, title, regs }             everyone registered, with phone, e-mail and district
   POST { op:'save', id?, title, desc, date, time, dur, mentor, link, mailMin, status, questions? }   create (no id) or change a webinar card
   POST { op:'decide', id, what:'approve'|'reject', reason }      a mentor's webinar that waits for approval
   POST { op:'delete', id }                                        take a webinar off every list
   POST { op:'mail', id }   -> { ok, sent, failed, left }          send the joining link now to whoever has not had it; repeat while left > 0
   See server/webinar.js for the rules. */
const { requireRole } = require('../../api/_auth');
const WB = require('../webinar');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const who = await requireRole(req, res, ['admin'], ['super', 'academic']); if (!who) return;
  try {
    if (req.method === 'GET') {
      const q = req.query || {};
      if (q.regs !== undefined) return res.status(200).json(Object.assign({ ok: true }, await WB.adminRegs(String(q.regs))));
      return res.status(200).json(Object.assign({ ok: true }, await WB.adminList()));
    }
    if (req.method !== 'POST') return res.status(405).json({ ok: false, code: 'METHOD' });
    if (who.viewAs) return res.status(403).json({ ok: false, code: 'VIEW_ONLY' });
    let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
    if (!b || typeof b !== 'object') return res.status(400).json({ ok: false, code: 'BAD_REQUEST' });
    if (b.op === 'save') return res.status(200).json({ ok: true, row: await WB.save(b, who.user.id) });
    if (b.op === 'decide') return res.status(200).json({ ok: true, row: await WB.decide(String(b.id || ''), b.what, b.reason, who.user.id) });
    if (b.op === 'delete') return res.status(200).json({ ok: true, done: await WB.remove(String(b.id || ''), who.user.id) });
    if (b.op === 'mail') return res.status(200).json(Object.assign({ ok: true }, await WB.mailNow(String(b.id || ''))));
    return res.status(400).json({ ok: false, code: 'BAD_REQUEST' });
  } catch (e) { return res.status(e.status || 503).json(Object.assign({ ok: false, code: e.code || 'DB_ERROR' }, e.extra || {})); }
};
