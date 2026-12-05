/* "View as": a super admin looks at the site exactly as one teacher or student sees it, read-only.
   Nothing about the person's own login is touched: the server hands the admin a short-lived signed pass for that one account.
   Every endpoint that asks "who is this?" (api/_auth.js identify) understands the pass, and the same place refuses anything that
   would change data, move money or touch a password. The pass lasts 30 minutes and dies at once if the admin stops being a super admin. */
const crypto = require('crypto');
const SB = require('./_sb');
const TTL = 30 * 60 * 1000;
const PRE = 'va1.';
const key = () => { const k = SB.ev('SUPABASE_SERVICE_ROLE_KEY') || SB.ev('SUPABASE_SERVICE_KEY') || ''; return k ? crypto.createHash('sha256').update('chaatro-viewas|' + k).digest() : null; };
const b64 = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const sig = (k, s) => b64(crypto.createHmac('sha256', k).update(s).digest());

/* -> a pass string, or '' when the server has no secret to sign with */
const mint = (by, target, now) => {
  const k = key(); if (!k) return '';
  const exp = (now || Date.now()) + TTL;
  const body = b64(JSON.stringify({ by, uid: target.id, email: target.email || '', name: target.name || '', exp }));
  return PRE + body + '.' + sig(k, PRE + body);
};
/* -> { id, email, name, viewAs:{by, exp} } | null */
const open = (token, now) => {
  try {
    if (typeof token !== 'string' || token.indexOf(PRE) !== 0) return null;
    const k = key(); if (!k) return null;
    const [body, mac] = token.slice(PRE.length).split('.'); if (!body || !mac) return null;
    const want = sig(k, PRE + body);
    if (want.length !== mac.length || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(mac))) return null;
    const p = JSON.parse(Buffer.from(body.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
    if (!p || !/^[0-9a-f-]{36}$/i.test(p.uid || '') || !/^[0-9a-f-]{36}$/i.test(p.by || '') || !(p.exp > (now || Date.now()))) return null;
    return { id: p.uid, email: p.email || '', name: p.name || '', viewAs: { by: p.by, exp: p.exp } };
  } catch (e) { return null; }
};

/* The only things a pass may do: read pages (GET) and open the course room (list / counts / attendance / download).
   Paying, requesting a payout, editing a profile, sending a message, uploading, submitting a form: all refused. */
const ROOM_READS = ['list', 'counts', 'attendance', 'download'];
const allowed = req => {
  const url = String((req && req.url) || '').split('?')[0];
  if (/^\/api\/eps\//.test(url)) return false;
  const m = String((req && req.method) || 'GET').toUpperCase();
  if (m === 'GET') return true;
  if (m !== 'POST' || !/^\/api\/(me|teacher)$/.test(url)) return false;
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  return !!(b && b.op === 'room' && ROOM_READS.includes(b.act));
};
module.exports = { mint, open, allowed, TTL };
