/* The course ids a student has PAID for. A normal order carries the course (or section) id in `cid`. A bundle order
   carries the BUNDLE's id and kind 'bundle': it covers every course listed in that bundle, so those courses are
   returned here and the bundle id itself is not (it is not a course). The live site never counts a sandbox order. */
const SB = require('../api/_sb');
const enc = encodeURIComponent;
const isProd = () => String(process.env.VERCEL_ENV || '').trim() === 'production';

/* -> array of course ids, or null when the orders could not be read */
const paidCids = async userId => {
  const rows = await SB.rest('orders?user_id=eq.' + enc(userId) + '&status=eq.SUCCESS' + (isProd() ? '&sandbox=eq.false' : '') + '&select=cid,kind');
  if (!Array.isArray(rows)) return null;
  const out = new Set(), bundleIds = new Set();
  rows.forEach(r => { if (!r || !r.cid) return; if (r.kind === 'bundle') bundleIds.add(r.cid); else out.add(r.cid); });
  if (bundleIds.size) {
    const b = await SB.rest('admin_records?collection=eq.bundles&deleted_at=is.null&id=in.(' + [...bundleIds].map(enc).join(',') + ')&select=id,data');
    (Array.isArray(b) ? b : []).forEach(x => { const l = x && x.data && x.data.courses; (Array.isArray(l) ? l : []).forEach(id => { if (typeof id === 'string' && id) out.add(id); }); });
  }
  return [...out];
};

module.exports = { paidCids };
