/* GET /api/catalog  ->  { ok, courses, teachers, bundles, programs, ctypes, mine }
   Public. Only courses whose state is "live" and whose teacher is approved, with the teacher's PUBLIC facts
   (name, university, department, year, subjects, experience, bio). Never phone, e-mail, district, documents.
   With a valid login (Authorization: Bearer <token>) "mine" also holds the courses that student has PAID for (even if switched off later). */
const SB = require('./_sb');
const K = require('../server/catalog');
const TH = require('./_throttle');
module.exports = async (req, res) => {
  if (req.method !== 'GET') { res.setHeader('Cache-Control', 'no-store'); return res.status(405).json({ ok: false, code: 'METHOD' }); }
  if (!SB.on()) { res.setHeader('Cache-Control', 'no-store'); return res.status(200).json({ ok: true, courses: [], teachers: [], bundles: [], programs: [], ctypes: [], subjects: [], mine: { courses: [], teachers: [] } }); }
  /* check one typed coupon code against one course or bundle (no list of codes is ever sent to the browser) */
  const q = req.query || {};
  if (q.coupon != null) {
    res.setHeader('Cache-Control', 'no-store');
    /* a coupon code is worth money, so guessing is rationed: far more than anyone types, far less than a script wants */
    const t = TH.check(req, 'coupon', { per: 20, all: 400, every: 600000 });
    if (t) return res.status(429).json({ ok: false, code: t, valid: false });
    try { return res.status(200).json(Object.assign({ ok: true }, await K.couponCheck(q.coupon, String(q.cid || ''), String(q.bid || '')))); }
    catch (e) { return res.status(e.status || 503).json({ ok: false, code: e.code || 'DB_ERROR' }); }
  }
  try {
    const v = await K.publicView();
    let mine = { courses: [], teachers: [] }, user = null;
    const m = /^Bearer\s+(.+)$/i.exec(String(req.headers.authorization || ''));
    if (m) {
      user = await SB.verifyUser(m[1].trim());
      if (!user) { res.setHeader('Cache-Control', 'no-store'); return res.status(401).json({ ok: false, code: 'AUTH_INVALID' }); }
      mine = await K.ownView(user.id, String(process.env.VERCEL_ENV || '') !== 'production', v.courses.concat(v.sections || []));
    }
    /* the public part may be cached for a minute; anything for a logged-in student never is */
    res.setHeader('Cache-Control', user ? 'private, no-store' : 'public, s-maxage=60, stale-while-revalidate=300');
    res.status(200).json({ ok: true, courses: v.courses, sections: v.sections || [], teachers: v.teachers, bundles: v.bundles, programs: v.programs, ctypes: v.ctypes, subjects: v.subjects || [], mine });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(e.status || 503).json({ ok: false, code: e.code || 'DB_ERROR' });
  }
};
