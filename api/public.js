/* GET /api/public -> { ok, site } : the admin-saved content the whole website and the student & teacher panels may read.
   Public, read-only. The server reads the safe collections with its service key (the admin_records table is not
   publicly readable) and returns only fields that are safe for everyone to see. It never writes and never serves a
   secret. The public parts may be cached for a minute. This endpoint grows as each surface is connected; adding a
   collection here must not add a new serverless function (the Hobby plan allows 12). */
const SB = require('./_sb');
const C = require('../server/content');

module.exports = async (req, res) => {
  if (req.method !== 'GET') { res.setHeader('Cache-Control', 'no-store'); return res.status(405).json({ ok: false, code: 'METHOD' }); }
  /* search-engine pages (/about, /faq, /contact, /how-it-works, /policies/<name>): the normal page with its own title, text and structured data already in it.
     Reached through the rewrites in vercel.json; it never reads the database. Any failure sends the visitor to the old #-address so nothing breaks. */
  const pg = req.query && req.query.page;
  /* pages made from the live catalog: the course and mentor lists and one page for each course and each mentor */
  if (req.query && /^(courses|course|mentors|mentor|blog|post|category|webinars|webinar)$/.test(String(req.query.page))) {
    const bnL = req.query.lang === 'bn', kind = String(req.query.page), param = String((req.query && req.query.slug) || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 200);
    try {
      const P = require('../server/pages');
      const r = await P.renderData(kind, param, req.query.lang === 'bn' ? 'bn' : 'en');
      if (!r) { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Cache-Control', 'public, s-maxage=60'); return res.status(404).send(P.notFound()); }
      const want = kind === 'course' ? '/course/' + param : kind === 'mentor' ? '/mentor/' + param : kind === 'post' ? '/blog/' + param : kind === 'category' ? '/courses/' + param : kind === 'webinar' ? '/webinar/' + param : r.path;
      if (want !== r.path) { res.setHeader('Cache-Control', 'public, s-maxage=60'); res.writeHead(301, { Location: (bnL ? '/bn' : '') + r.path }); return res.end(); }   /* an old or shortened name goes to the right address */
      res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
      return res.status(200).send(r.html);
    } catch (e) {
      res.setHeader('Cache-Control', 'no-store'); res.writeHead(302, { Location: '/#' + (kind === 'mentors' ? 'teachers' : kind === 'courses' || kind === 'category' ? 'courses' : kind === 'blog' ? 'blog' : kind === 'webinars' || kind === 'webinar' ? 'webinars' : kind === 'post' ? 'post-' : kind === 'mentor' ? 'teacher-' : 'course-') }); return res.end();
    }
  }
  /* the sitemap search engines read (live host only: the staging address has no sitemap, and its robots file says "Disallow: /") */
  if (pg === 'sitemap') {
    let r = null;
    try { r = await require('../server/pages').sitemap(); } catch (e) { r = null; }
    if (!r) { res.setHeader('Cache-Control', 'no-store'); return res.status(503).end(); }
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', r.full ? 'public, s-maxage=3600, stale-while-revalidate=86400' : 'public, s-maxage=60');
    return res.status(200).send(r.xml);
  }
  if (pg) {
    const name = String(pg).replace(/[^a-z-]/g, ''), slug = String((req.query && req.query.slug) || '').replace(/[^a-z0-9-]/g, '');
    try {
      const P = require('../server/pages');
      const rec = name === 'cadet-college-admission' && SB.on() ? await C.cadetPart() : null;   /* the admin's Cadet page text (null = built-in text) */
      const html = P.render(name, slug, req.query.lang === 'bn' ? 'bn' : 'en', rec);
      if (!html) { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Cache-Control', 'public, s-maxage=300'); return res.status(404).send(P.notFound()); }
      res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
      return res.status(200).send(html);
    } catch (e) {
      res.setHeader('Cache-Control', 'no-store'); res.writeHead(302, { Location: '/#' + (name === 'policy' && slug ? 'policy-' + slug : name || 'home') }); return res.end();
    }
  }
  /* a teacher's own uploaded picture (a small image stored on the profile row): served as an image, mentors only */
  const apic = req.query && req.query.avatar;
  if (apic) {
    const id = String(apic);
    if (!SB.on() || !/^[0-9a-f-]{36}$/i.test(id)) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).end(); }
    try {
      /* only a teacher's picture, or a student's who has an approved review on the site (their picture sits beside it) */
      let r = await SB.rest('profiles?id=eq.' + encodeURIComponent(id) + '&role=eq.teacher&select=avatar&limit=1');
      if (!(Array.isArray(r) && r[0])) {
        const rv = await SB.rest('session_reviews?student_id=eq.' + encodeURIComponent(id) + '&review_status=eq.approved&select=session_id&limit=1');
        r = Array.isArray(rv) && rv[0] ? await SB.rest('profiles?id=eq.' + encodeURIComponent(id) + '&select=avatar&limit=1') : [];
      }
      const m = Array.isArray(r) && r[0] && /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/.exec(String(r[0].avatar || ''));
      if (!m) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).end(); }
      res.setHeader('Content-Type', m[1]); res.setHeader('Cache-Control', 'public, max-age=300');
      return res.status(200).end(Buffer.from(m[2], 'base64'));
    } catch (e) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).end(); }
  }
  /* a picture the admin uploaded for a program, subject or course (kept as base64 text on the record): served as a real image so the catalog stays small */
  const thq = req.query && req.query.thumb;
  if (thq) {
    const m = /^(programs|subjects|courses|site|reviews)\.([A-Za-z0-9_-]{1,80})$/.exec(String(thq));
    if (!SB.on() || !m) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).end(); }
    try {
      const r = await SB.rest('admin_records?collection=eq.' + m[1] + '&deleted_at=is.null&data->>id=eq.' + encodeURIComponent(m[2]) + '&select=data&limit=1');
      const d = Array.isArray(r) && r[0] && r[0].data, pic = d && (m[1] === 'site' ? (d.id === 'cadet' ? d.img : '') : m[1] === 'reviews' ? d.photo : d.thumb), mm = d && !d.removed && /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/.exec(String(pic || ''));
      if (!mm) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).end(); }
      const same = String(req.query.v || '') === require('../server/catalog').picHash(pic);   /* the address carries a fingerprint: while it matches, the picture may be kept for a year */
      res.setHeader('Content-Type', mm[1]); res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', same ? 'public, max-age=31536000, s-maxage=31536000, immutable' : 'public, max-age=300');
      return res.status(200).end(Buffer.from(mm[2], 'base64'));
    } catch (e) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).end(); }
  }
  /* a webinar's thumbnail (/webinar-img/<id>, see vercel.json): a real picture at an address outside /api/, so link previews and search engines may fetch it */
  const wimg = req.query && req.query.wimg;
  if (wimg) {
    try {
      const f = SB.on() ? await require('../server/webinar').thumbFile(String(wimg).slice(0, 80)) : null;
      if (!f) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).end(); }
      res.setHeader('Content-Type', f.mime); res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', String(req.query.v || '') === f.v ? 'public, max-age=31536000, s-maxage=31536000, immutable' : 'public, max-age=300');
      return res.status(200).end(f.buf);
    } catch (e) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).end(); }
  }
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
  if (req.query && req.query.webinars != null) {   /* the coming webinars: title, time, host and how many registered. Never the link, never who registered. */
    try {
      const WB = require('../server/webinar');
      if (req.query.one != null) {   /* one webinar's card for its own page (it still answers after it is over, so a shared link does not break) */
        const w = await WB.publicOne(String(req.query.one).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 120)); res.setHeader('Cache-Control', 'public, s-maxage=20, stale-while-revalidate=60'); return res.status(200).json({ ok: true, webinar: w });
      }
      const d = await WB.publicList(); res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=120'); return res.status(200).json(Object.assign({ ok: true }, d)); }
    catch (e) { res.setHeader('Cache-Control', 'no-store'); return res.status(e.status || 503).json({ ok: false, code: e.code || 'DB_ERROR' }); }
  }
  if (req.query && req.query.blogs != null) {   /* the published blog posts (asked for separately: they can carry pictures) */
    try { const blogs = await C.blogs(); res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300'); return res.status(200).json({ ok: true, blogs }); }
    catch (e) { res.setHeader('Cache-Control', 'no-store'); return res.status(e.status || 503).json({ ok: false, code: e.code || 'DB_ERROR' }); }
  }
  try {
    const d = await C.publicContent();
    /* is the professional-services section open? Only this yes/no is public: the footer shows "Become a professional" while it is.
       A failed read counts as closed, so the link never shows by mistake. */
    let proOpen = false; try { proOpen = (await require('../server/pro').publicInfo()).on === true; } catch (e) { proOpen = false; }
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    res.status(200).json(Object.assign({ ok: true, proOpen }, d));
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(e.status || 503).json({ ok: false, code: e.code || 'DB_ERROR' });
  }
};
