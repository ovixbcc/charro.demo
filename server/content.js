/* Public / panel content saved by the admin panel (table admin_records), read with the server key and served
   read-only to the website and the student & teacher panels through api/public.js. Only collections that are
   safe for everyone (or for logged-in students / teachers) to see are read here, and only their safe fields.
   Nothing in this file ever writes. Secrets never live in these collections: the gateway record, for example,
   holds only the on/off switches and display names — the EPS keys and passwords stay in server env vars.

   This file grows one collection at a time as each public surface is connected. Right now it serves:
   - site   : the website settings (brand, top bar, nav, texts, slides), assembled in the browser. */
const SB = require('../api/_sb');
const fail = (status, code) => Object.assign(new Error(code), { status, code });

/* every saved (not deleted, not tombstoned) record of one collection -> array of its data objects.
   null from the database is an error, never silently an empty list. */
const records = async name => {
  const out = [];
  for (let from = 0; from < 5000; from += 1000) {
    const r = await SB.restPage('admin_records?collection=eq.' + name + '&deleted_at=is.null&select=id,data&order=created_at.asc', from, from + 999);
    if (!r) throw fail(503, 'DB_ERROR');
    r.rows.forEach(x => { if (x && x.data && typeof x.data === 'object' && !x.data.removed) out.push(x.data); });
    if (r.rows.length < 1000) break;
  }
  return out;
};

/* the website settings as the admin saved them: one record per part (brand, bar, nav, texts, slide_*).
   Served raw; js/site-config.js assembles them into the shape the site reads. No secrets here. */
const site = () => records('site');

/* everything the public endpoint serves in one shot (cached briefly upstream) */
const publicContent = async () => {
  const [siteRows] = await Promise.all([site()]);
  return { site: siteRows };
};

module.exports = { publicContent, records, fail };
