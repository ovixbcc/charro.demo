/* GET /api/admin/demo?q=&status=&from=&to=   (admin: super and academic levels) -> { ok, rows, counts }
   Every free introductory (demo) class, newest class first. status: upcoming | done | cancelled | (all). q matches the student's name,
   e-mail or phone, the mentor's name, or the booking id. Read only. See server/demo.js for what each state means. */
const { requireRole } = require('../../api/_auth');
const DM = require('../demo');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ ok: false, code: 'METHOD' });
  const who = await requireRole(req, res, ['admin'], ['super', 'academic']); if (!who) return;
  try {
    const all = await DM.adminList({});
    const rows = await DM.adminList(req.query || {});
    const counts = { all: all.length, upcoming: all.filter(r => r.upcoming).length, done: all.filter(r => r.status === 'done').length, cancelled: all.filter(r => r.status === 'cancelled').length };
    return res.status(200).json({ ok: true, rows, counts });
  } catch (e) { return res.status(e.status || 503).json({ ok: false, code: e.code || 'DB_ERROR' }); }
};
