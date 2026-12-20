/* POST /api/admin/viewas   (super admin only)
   { uid }            -> { ok, token, exp, user:{id,name,email,role} }   a 30-minute read-only pass for one teacher or student
   { uid, edit:true } -> the same, but the pass may also change things; for a MENTOR only (a student can be viewed, never edited): api/_viewas.js EDIT_OPS
   { exit:true, uid } -> { ok }                                         only writes the "stopped viewing" line in the log
   Every start and stop is written to admin_history (collection 'viewas_log') with who looked at whom. Admins cannot be viewed. */
const SB = require('../../api/_sb');
const { requireRole } = require('../../api/_auth');
const VA = require('../../api/_viewas');
const UUID = /^[0-9a-f-]{36}$/i;

const log = (who, target, event) => SB.insertRow('admin_history', {
  collection: 'viewas_log', record_id: 'va' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), action: 'create',
  data: { event, by: who.user.id, byName: who.name || who.user.email || '', target: target.id, targetName: target.name || '', targetRole: target.role || '', at: new Date().toISOString() },
  reason: (event === 'start' ? 'Viewing as ' : event === 'start-edit' ? 'Editing as ' : 'Stopped viewing as ') + (target.name || target.id), by_user: who.user.id });

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, code: 'METHOD' });
  const who = await requireRole(req, res, ['admin'], ['super']); if (!who) return;
  if (who.viewAs) return res.status(403).json({ ok: false, code: 'VIEW_ONLY' });
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  const uid = b && b.uid;
  if (!UUID.test(String(uid || ''))) return res.status(400).json({ ok: false, code: 'BAD_ID' });
  const rows = await SB.rest('profiles?id=eq.' + encodeURIComponent(uid) + '&select=id,role,full_name,email&limit=1');
  if (rows === null) return res.status(503).json({ ok: false, code: 'DB_ERROR' });
  const p = rows[0];
  if (!p) return res.status(404).json({ ok: false, code: 'NOT_FOUND' });
  if (p.role !== 'student' && p.role !== 'teacher') return res.status(403).json({ ok: false, code: 'NOT_VIEWABLE' });   /* never another admin */
  const target = { id: p.id, role: p.role, name: p.full_name || '', email: p.email || '' };
  if (b.exit === true) { try { await log(who, target, 'stop'); } catch (e) { /* the log is best-effort on exit */ } return res.status(200).json({ ok: true }); }
  const edit = b.edit === true;
  if (edit && p.role !== 'teacher') return res.status(403).json({ ok: false, code: 'NOT_EDITABLE' });   /* edit mode is for a mentor's portal only */
  const token = VA.mint(who.user.id, target, undefined, edit);
  if (!token) return res.status(503).json({ ok: false, code: 'NOT_CONFIGURED' });
  /* no pass without a log line: if the line cannot be written, nothing is handed out */
  const w = await log(who, target, edit ? 'start-edit' : 'start');
  if (!w) return res.status(503).json({ ok: false, code: 'LOG_FAILED' });
  return res.status(200).json({ ok: true, token, edit, exp: Date.now() + VA.TTL, user: { id: target.id, name: target.name, email: target.email, role: target.role } });
};
