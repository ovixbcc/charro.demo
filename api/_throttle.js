/* How often one visitor may ask the same open endpoint something.

   /api/catalog?coupon=XXXX answers whether a typed code is real. Nothing stopped a script from walking
   the whole keyspace and collecting every working coupon, which is money. The public forms already count
   what they have saved and refuse politely; a coupon check saves nothing, so there is nothing to count —
   this keeps a short tally in the function's own memory instead.

   It is deliberately simple: a sliding window per caller and a second one for everyone together. Vercel
   may run several copies of a function, so a determined attacker gets a few windows rather than one. That
   still turns "a million guesses in a minute" into something slow and obvious, which is the point.

   It never gets in a real person's way: the per-caller limit is far above anything a human types, and any
   problem at all lets the request through. */
const BUCKETS = new Map();        /* key -> [timestamps] */
const GLOBAL = '*';
const MAX_KEYS = 5000;            /* keep the map small: a flood of fake addresses must not grow it for ever */

const ipOf = req => {
  const h = (req && req.headers) || {};
  const fwd = String(h['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || String(h['x-real-ip'] || '').trim() || 'unknown';
};

/* returns true when the caller has had enough for now */
const tooMany = (key, limit, windowMs) => {
  const now = Date.now(), cut = now - windowMs;
  let hits = BUCKETS.get(key);
  if (!hits) { if (BUCKETS.size >= MAX_KEYS) BUCKETS.clear(); hits = []; BUCKETS.set(key, hits); }
  while (hits.length && hits[0] < cut) hits.shift();
  if (hits.length >= limit) return true;
  hits.push(now);
  return false;
};

/* one call per request. { per, every, all } = per-caller limit, the window in ms, and the limit for everyone.
   -> '' when the request may go ahead, or a reason code to refuse with. */
const check = (req, name, o) => {
  try {
    const every = (o && o.every) || 600000;                       /* ten minutes */
    const per = (o && o.per) || 20, all = (o && o.all) || 400;
    if (tooMany(name + '|' + GLOBAL, all, every)) return 'BUSY';
    if (tooMany(name + '|' + ipOf(req), per, every)) return 'TOO_MANY';
    return '';
  } catch (e) { return ''; }                                      /* never refuse a real person over a bug here */
};

const reset = () => BUCKETS.clear();                              /* for the tests */
module.exports = { check, reset, ipOf };
