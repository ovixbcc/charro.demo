/* GET /api/public -> { ok, site } : the admin-saved content the whole website and the student & teacher panels may read.
   Public, read-only. The server reads the safe collections with its service key (the admin_records table is not
   publicly readable) and returns only fields that are safe for everyone to see. It never writes and never serves a
   secret. The public parts may be cached for a minute. This endpoint grows as each surface is connected; adding a
   collection here must not add a new serverless function (the Hobby plan allows 12). */
const SB = require('./_sb');
const C = require('../server/content');

module.exports = async (req, res) => {
  if (req.method !== 'GET') { res.setHeader('Cache-Control', 'no-store'); return res.status(405).json({ ok: false, code: 'METHOD' }); }
  /* teacher onboarding photo: redirect to a short-lived signed URL (the storage bucket is private) */
  const tphoto = req.query && req.query.tphoto;
  if (tphoto) {
    if (!SB.on()) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).end(); }
    try {
      const url = await C.teacherPhotoUrl(String(tphoto));
      if (!url) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).end(); }
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.writeHead(302, { Location: url }); return res.end();
    } catch (e) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).end(); }
  }
  if (!SB.on()) { res.setHeader('Cache-Control', 'no-store'); return res.status(200).json({ ok: true, site: [] }); }
  if (req.query && req.query.reviews != null) {   /* the newest student reviews for the home page */
    try { const reviews = await C.publicReviews(30);   /* the home page shows ten; a few spare so the row still fills after the one-per-student-per-course rule */ res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=600'); return res.status(200).json({ ok: true, reviews }); }
    catch (e) { res.setHeader('Cache-Control', 'no-store'); return res.status(e.status || 503).json({ ok: false, code: e.code || 'DB_ERROR' }); }
  }
  if (req.query && req.query.blogs != null) {   /* the published blog posts (asked for separately: they can carry pictures) */
    try { const blogs = await C.blogs(); res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300'); return res.status(200).json({ ok: true, blogs }); }
    catch (e) { res.setHeader('Cache-Control', 'no-store'); return res.status(e.status || 503).json({ ok: false, code: e.code || 'DB_ERROR' }); }
  }
  try {
    const d = await C.publicContent();
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    res.status(200).json(Object.assign({ ok: true }, d));
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(e.status || 503).json({ ok: false, code: e.code || 'DB_ERROR' });
  }
};
