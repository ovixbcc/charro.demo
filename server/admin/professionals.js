/* /api/admin/professionals   (admin: super and academic levels)
   GET                        -> { ok, rows, settings }   every professional application, newest first, and the section's settings
   GET  ?file=<n>&id=<id>     -> { ok, url }              a 60-second link to one of an applicant's files (ID document, certificate, photo)
   POST { op:'decide', id, dec:'approve'|'reject', reason } -> { ok, row }
   POST { op:'share', id, share }      Chaatro's % for one professional ('' = back to the default)
   POST { op:'settings', on, share, refund:{ fullHours, fullPct, midHours, midPct, latePct }, professions:[{ id, en, bn, licence, on }] }
   See server/pro.js for the rules. */
const { requireRole } = require('../../api/_auth');
const PR = require('../pro');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const who = await requireRole(req, res, ['admin'], ['super', 'academic']); if (!who) return;
  try {
    if (req.method === 'GET') {
      const q = req.query || {};
      if (q.file !== undefined) return res.status(200).json({ ok: true, url: await PR.fileUrl(String(q.id || ''), String(q.file)), expiresIn: 60 });
      return res.status(200).json(Object.assign({ ok: true }, await PR.adminList()));
    }
    if (req.method !== 'POST') return res.status(405).json({ ok: false, code: 'METHOD' });
    if (who.viewAs) return res.status(403).json({ ok: false, code: 'VIEW_ONLY' });
    let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
    if (!b || typeof b !== 'object') return res.status(400).json({ ok: false, code: 'BAD_REQUEST' });
    if (b.op === 'decide') return res.status(200).json({ ok: true, row: await PR.decide(String(b.id || ''), b.dec, b.reason, who.user.id) });
    if (b.op === 'share') return res.status(200).json({ ok: true, row: await PR.setShare(String(b.id || ''), b.share, who.user.id) });
    if (b.op === 'settings') return res.status(200).json({ ok: true, settings: await PR.saveSettings(b, who.user.id) });
    return res.status(400).json({ ok: false, code: 'BAD_REQUEST' });
  } catch (e) { return res.status(e.status || 503).json({ ok: false, code: e.code || 'DB_ERROR' }); }
};
