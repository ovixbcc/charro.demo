/* Server-side roles. The role is ALWAYS read from the database (profiles.role) for the user behind a verified token.
   Nothing the browser sends about roles is trusted. Roles are changed only by the owner in the Supabase dashboard (see supabase/phase1-roles.sql). */
const SB = require('./_sb');
const ROLES = ['student', 'teacher', 'admin', 'institution', 'affiliate', 'professional'];
const LEVELS = ['super', 'accounts', 'academic', 'dev'];

const bearer = req => { const m = /^Bearer\s+(\S+)/.exec(String((req.headers && req.headers.authorization) || '')); return m ? m[1] : ''; };

/* -> { user, role, level, ok:true } | { ok:false, status, code }.  A user without a profile row (or an unknown value) is a plain student: least privilege. */
async function identify(req, opts) {
  const tk = bearer(req); if (!tk) return { ok: false, status: 401, code: 'AUTH_REQUIRED' };
  const user = await SB.verifyUser(tk); if (!user) return { ok: false, status: 401, code: 'AUTH_INVALID' };
  /* a "view as" pass: still a super admin behind it, and nothing but reading is allowed */
  if (user.viewAs) {
    const by = await SB.rest('profiles?id=eq.' + encodeURIComponent(user.viewAs.by) + '&select=role,admin_level&limit=1');
    if (by === null) return { ok: false, status: 503, code: 'ROLE_LOOKUP_FAILED' };
    if (!by[0] || by[0].role !== 'admin' || by[0].admin_level !== 'super') return { ok: false, status: 401, code: 'AUTH_INVALID' };
    const VA = require('./_viewas');
    /* edit mode is for a mentor's portal only: on any other account an edit pass is worth no more than a read-only one */
    let canEdit = !!user.viewAs.edit;
    if (canEdit) {
      const tg = await SB.rest('profiles?id=eq.' + encodeURIComponent(user.id) + '&select=role&limit=1');
      if (tg === null) return { ok: false, status: 503, code: 'ROLE_LOOKUP_FAILED' };
      if (!tg[0] || tg[0].role !== 'teacher') canEdit = false;
    }
    const pass = canEdit ? VA.allowedEdit(req) : (VA.allowed(req) ? { log: '' } : null);
    if (!pass) return { ok: false, status: 403, code: 'VIEW_ONLY' };
    /* a change made in someone's name is written down before it happens; no line, no change */
    if (pass.log && !(await VA.logEdit(user, pass.log, pass.id).catch(() => false))) return { ok: false, status: 503, code: 'LOG_FAILED' };
  }
  const base = 'profiles?id=eq.' + encodeURIComponent(user.id) + '&select=role,admin_level,full_name,phone,created_at';
  /* the avatar column arrives with a later migration: ask for it, and fall back if that SQL is not applied yet,
     so every signed-in request keeps working in between */
  /* The picture is a whole image stored in the row (up to ~300 KB). Reading it on EVERY signed-in request used up the
     database's data allowance, so it is read only when the caller asks for it (opts.photo: the profile call that shows it). */
  const pic = opts && opts.photo ? ',avatar' : '';
  let rows = await SB.rest(base + pic + ',guardian_name,guardian_phone');
  if (rows === null) rows = await SB.rest(base + pic);
  if (rows === null) rows = await SB.rest(base);
  /* the role must never depend on an optional column: if phone / created_at are missing in this database, still read the role itself */
  if (rows === null) rows = await SB.rest('profiles?id=eq.' + encodeURIComponent(user.id) + '&select=role,admin_level,full_name');
  if (rows === null) rows = await SB.rest('profiles?id=eq.' + encodeURIComponent(user.id) + '&select=role,admin_level');
  if (rows === null) return { ok: false, status: 503, code: 'ROLE_LOOKUP_FAILED' };   /* never guess a higher role when the lookup fails */
  const p = Array.isArray(rows) && rows[0] ? rows[0] : {};
  const role = ROLES.includes(p.role) ? p.role : 'student';
  const level = role === 'admin' && LEVELS.includes(p.admin_level) ? p.admin_level : null;
  /* display name + phone: the saved profile wins over the Google token name (the user may have corrected it) */
  const name = (p.full_name && String(p.full_name).trim()) || user.name || '';
  const phone = (p.phone && String(p.phone).trim()) || '';
  const joined = p.created_at || '';   /* when the account was created, shown on the user's own profile page */
  const photo = (p.avatar && String(p.avatar).trim()) || '';   /* empty means: show the Google account picture */
  const guardianName = (p.guardian_name && String(p.guardian_name).trim()) || '', guardianPhone = (p.guardian_phone && String(p.guardian_phone).trim()) || '';
  return { ok: true, viewAs: user.viewAs || null, user, role, level, name, phone, joined, photo, guardianName, guardianPhone };
}

/* Use at the top of any endpoint that changes or reveals protected data:
     const who = await requireRole(req, res, ['admin']); if (!who) return;
   Optional `levels` further limits admins (e.g. ['super','accounts']).  Sends the error response itself and returns null. */
async function requireRole(req, res, roles, levels) {
  const w = await identify(req);
  if (!w.ok) { res.status(w.status).json({ ok: false, code: w.code }); return null; }
  if (!roles.includes(w.role) || (levels && w.role === 'admin' && !levels.includes(w.level))) { res.status(403).json({ ok: false, code: 'FORBIDDEN' }); return null; }
  return w;
}
module.exports = { identify, requireRole, ROLES, LEVELS };
