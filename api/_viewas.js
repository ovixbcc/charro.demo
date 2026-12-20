/* "View as": a super admin looks at the site exactly as one teacher or student sees it, read-only.
   "Edit as mentor" (owner's decisions, 20 Dec 2026): the same pass with edit:1 lets the super admin also work in a MENTOR's portal as
   the mentor would: profile, courses, class notes, and the payout account and payout requests. It is given for mentors only, never for
   a student. Every such change is written to the log first (who, whose account, what). Still shut: paying through the gateway,
   every application form, joining a class in the mentor's name.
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
const mint = (by, target, now, edit) => {
  const k = key(); if (!k) return '';
  const exp = (now || Date.now()) + TTL;
  const body = b64(JSON.stringify(Object.assign({ by, uid: target.id, email: target.email || '', name: target.name || '', exp }, edit ? { edit: 1 } : {})));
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
    return { id: p.uid, email: p.email || '', name: p.name || '', viewAs: { by: p.by, exp: p.exp, edit: p.edit === 1 } };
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
/* What an EDIT pass may do beyond reading. A list of what is allowed, so anything added later stays shut until it is put here.
   Left out on purpose:
     money            /api/eps/* (a payment would be charged to the admin's own card), affpayout
     consent          every form (/api/forms: mentor, affiliate and professional applications), review (an opinion in the person's name)
     attendance       demojoin (pressing Join counts the person as present in an intro class)
     student things   demobook (booking an intro class is a student's act), afftag, attribution
   The mentor's payout account and payout requests ARE allowed (the owner asked for them): the money itself is still only paid out by
   an admin from the admin panel, under the same never-more-than-earned rule. */
const EDIT_OPS = {
  '/api/me': ['profile', 'avatar', 'room', 'ticket', 'blog', 'blogwd', 'blogdel'],   /* the parts of a mentor's portal that are served from here */
  '/api/teacher': ['profile', 'web', 'content', 'onsubmit', 'submit', 'withdraw', 'delete', 'addsection', 'editsection', 'coupon', 'notice', 'noticedel',
    'room', 'ticket', 'ticketreply', 'demoget', 'demosave', 'democancel', 'demoresched', 'payout', 'payoutreq', 'refpayout'],
};
/* -> null (refused) | { log } where log is '' for plain reading and a short label ('teacher:web') for a change that must be logged */
const allowedEdit = req => {
  if (allowed(req)) return { log: '' };
  const url = String((req && req.url) || '').split('?')[0], m = String((req && req.method) || 'GET').toUpperCase();
  if (m !== 'POST' || !EDIT_OPS[url]) return null;
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  const op = b && typeof b.op === 'string' ? b.op : '';
  if (!EDIT_OPS[url].includes(op)) return null;
  const act = op === 'room' && typeof b.act === 'string' ? ':' + b.act.replace(/[^a-z0-9_-]/gi, '').slice(0, 30) : '';
  const id = String((b && (b.id || b.cid || (b.data && b.data.id))) || '').replace(/[^\w.-]/g, '').slice(0, 60);
  return { log: url.slice(5) + ':' + op + act, id };
};
/* one line per change made through an edit pass; the change is not allowed when the line cannot be written */
const logEdit = (user, what, id) => SB.insertRow('admin_history', {
  collection: 'viewas_log', record_id: 'va' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), action: 'update',
  data: { event: 'edit', by: user.viewAs.by, target: user.id, targetName: user.name || '', what, id: id || '', at: new Date().toISOString() },
  reason: 'Edited as ' + (user.name || user.id) + ': ' + what + (id ? ' (' + id + ')' : ''), by_user: user.viewAs.by });
module.exports = { mint, open, allowed, allowedEdit, logEdit, EDIT_OPS, TTL };
