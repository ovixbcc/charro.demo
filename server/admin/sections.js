/* Admin: add a section to any live course, change a section's days / time / start date, or delete a section.
   POST /api/admin/sections { op:'add', parent, data:{days,time,start} } | { op:'edit', id, data } | { op:'delete', id }
   Deleting (super and academic admins): never the first section (that is the course itself), and never a section that has
   students; see server/sections.js. */
const { requireRole } = require('../../api/_auth');
const SEC = require('../sections');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, code: 'METHOD' });
  const who = await requireRole(req, res, ['admin'], ['super', 'academic', 'dev']); if (!who) return;
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  if (!b || !['add', 'edit', 'delete'].includes(b.op)) return res.status(400).json({ ok: false, code: 'BAD_BODY' });
  try {
    if (b.op === 'delete') {
      if (who.viewAs) return res.status(403).json({ ok: false, code: 'VIEW_ONLY' });
      if (!['super', 'academic'].includes(who.level)) return res.status(403).json({ ok: false, code: 'FORBIDDEN' });
      return res.status(200).json(Object.assign({ ok: true }, await SEC.remove(b.id, who.user.id)));
    }
    const r = b.op === 'add' ? await SEC.add(b.parent, b.data, { admin: true }) : await SEC.update(b.id, b.data, { admin: true });
    return res.status(200).json(Object.assign({ ok: true }, r));
  } catch (e) { return res.status(e.status || 503).json(Object.assign({ ok: false, code: e.code || 'DB_ERROR' }, e.extra || {})); }
};
