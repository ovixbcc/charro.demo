/* "Not applied yet": accounts that signed in from the Become a Mentor page (profiles.mentor_intent) but have not sent the
   application and have never paid for a course. They are not real students, so the Students CRM leaves them out and the
   Mentors CRM lists them on their own tab. Once an application is saved (or a course is bought) the account drops out of this list.
   Returns null when the database cannot be read, [] when there is nobody. If the mentor_intent column does not exist yet the
   read fails the same way, so every caller treats null as "nothing to separate" and carries on. */
const SB = require('../../api/_sb');
const enc = encodeURIComponent;
const LIMIT = 200;

module.exports = async (limit) => {
  const COLS = 'id,full_name,email,phone,created_at';
  const WITH = 'id,short_id,full_name,email,phone,created_at,attribution';
  const q = 'profiles?role=eq.student&mentor_intent=eq.true&order=created_at.desc&limit=' + LIMIT + '&select=';
  let rows = await SB.rest(q + WITH);
  if (rows === null) rows = await SB.rest(q + 'id,short_id,full_name,email,phone,created_at');
  if (rows === null) rows = await SB.rest(q + COLS);
  if (!Array.isArray(rows)) return null;
  if (!rows.length) return [];
  const gone = new Set();
  for (let i = 0; i < rows.length; i += 100) {
    const ids = rows.slice(i, i + 100).map(r => enc(r.id)).join(',');
    const [apps, paid] = await Promise.all([
      SB.rest('teacher_applications?user_id=in.(' + ids + ')&select=user_id'),
      SB.rest('orders?user_id=in.(' + ids + ')&status=eq.SUCCESS&cid=not.is.null&select=user_id'),
    ]);
    if (!Array.isArray(apps) || !Array.isArray(paid)) return null;
    apps.concat(paid).forEach(x => gone.add(x.user_id));
  }
  return rows.filter(r => !gone.has(r.id)).map(r => ({ id: r.id, sid: r.short_id || null, name: r.full_name || '', email: r.email || '', phone: String(r.phone || '').trim(), joined: r.created_at, attribution: r.attribution || null, source: require('../attribution').sourceOf(r.attribution).label }));
};
