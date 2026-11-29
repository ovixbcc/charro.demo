/* GET /api/admin/file?path=teacher/CHT-T-12345/cv-0.pdf   (admin only; levels super + academic)
   Returns { url, expiresIn:60 }: a 60-second signed link to a file that belongs to a saved teacher application.
   The path must match a file really recorded on an application, so this cannot be used to read other storage objects. */
const SB = require('../../api/_sb');
const { requireRole } = require('../../api/_auth');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ ok: false, code: 'METHOD' });
  const who = await requireRole(req, res, ['admin'], ['super', 'academic']); if (!who) return;
  const path = String((req.query && req.query.path) || '');
  if (!/^teacher\/CHT-T-\d{4,8}\/[a-zA-Z]+-\d+\.[a-z]{3,4}$/.test(path)) return res.status(400).json({ ok: false, code: 'BAD_PATH' });
  const hit = await SB.rest('teacher_applications?select=id&files=cs.' + encodeURIComponent(JSON.stringify([{ path }])) + '&limit=1');
  if (hit === null) return res.status(503).json({ ok: false, code: 'DB_ERROR' });
  if (!hit.length) return res.status(404).json({ ok: false, code: 'NOT_FOUND' });
  const url = await SB.signDownload('form-files', path, 60);
  if (!url) return res.status(503).json({ ok: false, code: 'SIGN_FAILED' });
  res.status(200).json({ ok: true, url, expiresIn: 60 });
};
