/* /api/admin/account — an admin reads and corrects the two things about an account that its owner may not change alone:
   the phone number on file, and the profile picture.

   GET  ?id=<account id>            -> { ok, id, role, name, email, phone, phoneFrom, photo }
   POST { id, phone }               -> sets the phone number on the account
   POST { id, avatar: <data URL> }  -> replaces the picture (a small JPG/PNG/WebP the browser has already shrunk)
   POST { id, name }                -> corrects the person's name (SUPER admin only). A mentor's name on the public site is this name.

   Who: Super and Academic admins only, on student and mentor accounts only (never another admin).
   A phone number on file is locked for its owner (supabase/phone-lock.sql); the server may change it, and does so here only.
   A verified mentor's public picture is the photo from the approved application (a private file): the new picture replaces
   that file, so it shows everywhere the old one did. Every change is written to the decision log (admin_history). */
const SB = require('../../api/_sb');
const { requireRole } = require('../../api/_auth');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUCKET = 'form-files', PATH = /^[a-z]+\/[A-Z0-9-]+\/[a-zA-Z]+-\d+\.[a-z0-9]{2,5}$/;
const IMG = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/;
const BD = /^(?:\+?88)?(01[3-9]\d{8})$/;
const enc = encodeURIComponent;
const fail = (res, s, code) => res.status(s).json({ ok: false, code });

/* '017 1111-1111' -> '01711111111'; a number from another country keeps its + and digits. '' when it is not a phone number. */
/* a person's name: one line, 2 to 80 characters, no markup. '' when it is not a usable name. */
const cleanName = raw => { const s = String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim(); return s.length >= 2 && s.length <= 80 && !/[<>{}\[\]\\|`]/.test(s) && /\p{L}/u.test(s) ? s : ''; };
const cleanPhone = raw => { const s = String(raw == null ? '' : raw).replace(/[\s\-().]/g, ''); const bd = BD.exec(s); if (bd) return bd[1]; return /^\+?\d{7,15}$/.test(s) ? s : ''; };

const load = async id => {
  let p = await SB.rest('profiles?id=eq.' + enc(id) + '&select=id,role,full_name,email,phone,avatar,avatar_url&limit=1');
  if (p === null) p = await SB.rest('profiles?id=eq.' + enc(id) + '&select=id,role,full_name,email,phone,avatar_url&limit=1');
  if (!Array.isArray(p)) return null;
  if (!p[0]) return false;
  const u = p[0];
  let app = null;
  if (u.role === 'teacher') { const a = await SB.rest('teacher_applications?user_id=eq.' + enc(id) + '&review_status=eq.approved&select=id,phone,files&order=created_at.desc&limit=1'); app = Array.isArray(a) && a[0] ? a[0] : null; }
  const pf = app && Array.isArray(app.files) ? app.files.find(f => f && f.key === 'photo' && PATH.test(String(f.path || ''))) : null;
  return { u, app, photoPath: pf ? String(pf.path) : '' };
};

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return fail(res, 405, 'METHOD'); }
  const who = await requireRole(req, res, ['admin'], ['super', 'academic']); if (!who) return;
  const b = req.method === 'POST' ? (req.body && typeof req.body === 'object' ? req.body : {}) : {};
  const id = String((req.method === 'POST' ? b.id : (req.query || {}).id) || '').trim();
  if (!UUID.test(id)) return fail(res, 400, 'BAD_ID');
  const x = await load(id);
  if (x === null) return fail(res, 503, 'DB_ERROR');
  if (x === false) return fail(res, 404, 'NOT_FOUND');
  if (!['student', 'teacher'].includes(x.u.role)) return fail(res, 403, 'NOT_EDITABLE');   /* never another admin's account */

  if (req.method === 'GET') {
    const own = String(x.u.phone || '').trim(), fromApp = x.app ? String(x.app.phone || '').trim() : '';
    let photo = '';
    if (x.photoPath) photo = (await SB.signDownload(BUCKET, x.photoPath, 600)) || '';
    if (!photo) photo = IMG.test(String(x.u.avatar || '')) ? x.u.avatar : (/^https:\/\//.test(String(x.u.avatar_url || '')) ? x.u.avatar_url : '');
    return res.status(200).json({ ok: true, id, role: x.u.role, name: x.u.full_name || '', email: x.u.email || '', phone: own || fromApp, phoneFrom: own ? 'account' : fromApp ? 'application' : '', photo });
  }

  const log = async data => { try { await SB.insertRow('admin_history', { collection: 'account_edits', record_id: id, action: 'update', by_user: who.user.id, data: Object.assign({ name: x.u.full_name || '', role: x.u.role }, data) }); } catch (e) { console.error('account log', String(e.message || e)); } };

  if (b.name !== undefined) {
    if (who.level !== 'super') return fail(res, 403, 'FORBIDDEN');   /* a name is who the person is: only a Super admin corrects it */
    if (who.viewAs) return fail(res, 403, 'VIEW_ONLY');
    const name = cleanName(b.name); if (!name) return fail(res, 400, 'BAD_NAME');
    const was = String(x.u.full_name || '');
    if (await SB.patchRows('profiles?id=eq.' + enc(id), { full_name: name }) !== true) return fail(res, 503, 'DB_ERROR');
    /* a mentor's approved application carries the name too (the admin lists read it): keep the two the same; not fatal if it fails */
    if (x.app && x.app.id) { try { await SB.patchRows('teacher_applications?id=eq.' + enc(x.app.id), { full_name: name }); } catch (e) { /* the account itself is corrected */ } }
    await log({ name: was, newName: name, was });
    return res.status(200).json({ ok: true, name });
  }
  if (b.phone !== undefined) {
    const phone = cleanPhone(b.phone); if (!phone) return fail(res, 400, 'BAD_PHONE');
    if (await SB.patchRows('profiles?id=eq.' + enc(id), { phone }) !== true) return fail(res, 503, 'DB_ERROR');
    await log({ phone, was: String(x.u.phone || '') });
    return res.status(200).json({ ok: true, phone });
  }
  if (b.avatar !== undefined) {
    const raw = String(b.avatar || '').trim(), m = IMG.exec(raw);
    if (!m || raw.length > 300000) return fail(res, 400, 'BAD_IMAGE');
    if (x.photoPath) {
      /* a verified mentor: the public picture is the application's photo file, so that file is what changes */
      if (await SB.putObject(BUCKET, x.photoPath, Buffer.from(m[2], 'base64'), m[1]) !== true) return fail(res, 503, 'UPLOAD_FAILED');
    } else if (await SB.patchRows('profiles?id=eq.' + enc(id), { avatar: raw }) !== true) return fail(res, 503, 'DB_ERROR');
    await log({ photo: true });
    return res.status(200).json({ ok: true, photo: x.photoPath ? ((await SB.signDownload(BUCKET, x.photoPath, 600)) || '') : raw });
  }
  return fail(res, 400, 'NOTHING');
};
module.exports.cleanPhone = cleanPhone;
module.exports.cleanName = cleanName;
