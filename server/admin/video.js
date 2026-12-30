/* /api/admin/video   (admin) — "Class settings": where classes happen. See server/video.js for the rules.
   GET                                   -> { ok, settings:{ types, webinar }, types:[{ id, bn, en, seats, choice }], engines:[{ id, label, on }], test }   (super and academic)
   POST { op:'save', types:{ <type id>: 'daily'|'zoom'|'link' }, webinar }   the site-wide choice (super admin only)
   POST { op:'course', id, video:'room'|'link'|'' }  one course's own choice; '' = follow the site-wide choice (super and academic) */
const { requireRole } = require('../../api/_auth');
const VID = require('../video');
const isProd = () => String(process.env.VERCEL_ENV || '').trim() === 'production';

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const who = await requireRole(req, res, ['admin'], ['super', 'academic']); if (!who) return;
  try {
    if (req.method === 'GET') {
      const pol = await VID.settings();
      return res.status(200).json({ ok: true, settings: pol, types: await VID.typeList(pol), engines: VID.engines(), ready: VID.ready(), test: VID.on('daily') && !isProd(), canSave: who.level === 'super' });
    }
    if (req.method !== 'POST') return res.status(405).json({ ok: false, code: 'METHOD' });
    if (who.viewAs) return res.status(403).json({ ok: false, code: 'VIEW_ONLY' });
    let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
    if (!b || typeof b !== 'object') return res.status(400).json({ ok: false, code: 'BAD_REQUEST' });
    if (b.op === 'save') {
      if (who.level !== 'super') return res.status(403).json({ ok: false, code: 'FORBIDDEN' });
      return res.status(200).json({ ok: true, settings: await VID.saveSettings(b, who.user.id) });
    }
    if (b.op === 'course') return res.status(200).json(Object.assign({ ok: true }, await VID.setCourse(String(b.id || ''), b.video == null ? '' : String(b.video), who.user.id)));
    return res.status(400).json({ ok: false, code: 'BAD_REQUEST' });
  } catch (e) { return res.status(e.status || 503).json({ ok: false, code: e.code || 'DB_ERROR' }); }
};
