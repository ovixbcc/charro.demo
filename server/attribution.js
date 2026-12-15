/* Where a visitor came from (marketing attribution).
   The browser keeps two small records (js/tracking.js): the FIRST source ever seen and the LAST source that had a utm / fbclid / gclid.
   It sends them as { first: {...}, last: {...} } with a mentor application, a contact or institution form, the first sign-in and every checkout.
   The browser is not trusted: clean() keeps known keys only, strings only, 200 characters each, nothing else.
   sourceOf() turns the saved record into the words the admin panel shows. */
const KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid', 'referrer', 'landing', 'at'];
const MAX = 200;

const cleanOne = o => {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const r = {};
  for (const k of KEYS) {
    const v = o[k];
    if (typeof v !== 'string') continue;
    const s = v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, MAX);
    if (s) r[k] = s;
  }
  return Object.keys(r).length ? r : null;
};

/* -> { first?, last? } or null when there is nothing worth saving */
const clean = raw => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const first = cleanOne(raw.first), last = cleanOne(raw.last), r = {};
  if (first) r.first = first;
  if (last) r.last = last;
  return first || last ? r : null;
};

const norm = s => String(s || '').trim().toLowerCase().slice(0, 60);

/* last touch decides. { source, campaign, label }: source is the group key (utm_source, "facebook ad", "google ad" or "direct") */
const sourceOf = a => {
  const l = a && typeof a === 'object' && a.last && typeof a.last === 'object' ? a.last : {};
  const camp = norm(l.utm_campaign);
  if (l.utm_source) { const s = norm(l.utm_source); return { source: s, campaign: camp, label: String(l.utm_source).slice(0, 60) + (l.utm_campaign ? ' / ' + String(l.utm_campaign).slice(0, 60) : '') }; }
  if (l.fbclid) return { source: 'facebook ad', campaign: camp, label: 'Facebook ad' + (l.utm_campaign ? ' / ' + String(l.utm_campaign).slice(0, 60) : '') };
  if (l.gclid) return { source: 'google ad', campaign: camp, label: 'Google ad' + (l.utm_campaign ? ' / ' + String(l.utm_campaign).slice(0, 60) : '') };
  return { source: 'direct', campaign: '', label: 'Direct' };
};

/* The admin "Source" filter value -> a PostgREST filter on a column that holds this JSON (profiles, orders, teacher_applications).
   Values: "direct", "facebook ad", "google ad", or a utm_source such as "instagram" (matched without regard to upper/lower case).
   Mirrors sourceOf(): utm_source first, then fbclid, then gclid, otherwise direct. Returns '' for "no filter". */
const col = (c, k) => encodeURI(c + '->last->>' + k);
const like = v => String(v).replace(/[\\%_*(),]/g, m => (m === '*' || m === '(' || m === ')' || m === ',' ? '' : '\\' + m));
const filter = (src, c) => {
  const v = String(src || '').trim().toLowerCase().slice(0, 60); c = c || 'attribution';
  if (!v) return '';
  const none = k => '&' + col(c, k) + '=is.null';
  if (v === 'direct') return none('utm_source') + none('fbclid') + none('gclid');
  if (v === 'facebook ad') return none('utm_source') + '&' + col(c, 'fbclid') + '=not.is.null';
  if (v === 'google ad') return none('utm_source') + none('fbclid') + '&' + col(c, 'gclid') + '=not.is.null';
  return '&' + col(c, 'utm_source') + '=ilike.' + encodeURIComponent(like(v));
};

module.exports = { clean, sourceOf, filter, KEYS };
