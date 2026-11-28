/* GET /api/admin/teachers?page=1&size=20   (admin only; levels super + academic)
   Returns the saved teacher applications (newest first, all saved fields, status) and, separately, approved teachers (profiles.role = 'teacher').
   Files are NOT linked here: the admin asks /api/admin/file for a short-lived link per file. */
const SB = require('./../_sb');
const { requireRole } = require('./../_auth');
const num = (v, d, lo, hi) => { const n = parseInt(v, 10); return isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ ok: false, code: 'METHOD' });
  const who = await requireRole(req, res, ['admin'], ['super', 'academic']); if (!who) return;

  const size = num(req.query && req.query.size, 20, 5, 50), page = num(req.query && req.query.page, 1, 1, 100000), from = (page - 1) * size;
  const apps = await SB.restPage('teacher_applications?select=*&order=created_at.desc', from, from + size - 1);
  const tch = await SB.restPage('profiles?role=eq.teacher&select=id,full_name,email,created_at&order=created_at.desc', 0, 99);
  if (!apps || !tch) return res.status(503).json({ ok: false, code: 'DB_ERROR' });
  res.status(200).json({
    ok: true, page, size,
    applications: { total: apps.total, rows: apps.rows.map(a => ({ id: a.id, ref: a.ref, name: a.full_name, phone: a.phone, email: a.email, district: a.district, institution: a.institution, dept: a.dept, status: a.status, year: a.year, subjects: a.subjects || [], programs: a.programs || [], formats: a.formats || [], experience: a.experience_years, video: a.video_url, bio: a.bio, referral: a.referral, review: a.review_status, at: a.created_at, files: (a.files || []).map(f => ({ key: f.key, name: f.name, size: f.size, path: f.path })) })) },
    teachers: { total: tch.total, rows: tch.rows.map(t => ({ id: t.id, name: t.full_name || '', email: t.email || '', joined: t.created_at })) },
  });
};
