/* POST /api/admin/mail   { id, subject, message, files?: [{ name, data }], key? }
   An admin writes to ONE student or mentor from the Mentors CRM / Students CRM (and the "Not applied yet" tab).

   - Who: Super and Academic admins. The address is read from the account itself (never typed by the browser), student and mentor accounts only.
   - The message is plain text. Up to 3 attachments, 3 MB together, PDF / picture / Word / Excel only; each file's first bytes must match its type.
   - Sent through Resend from the shared sender, Reply-To = the admin who sent it, so the answer comes back to a person.
   - Every send is written to the decision log (admin_history, collection admin_emails): who wrote to whom, the subject, the file names.
   - key: one value per press of the Send button, so a double click or a retry cannot send the same mail twice. */
const SB = require('../../api/_sb');
const { requireRole } = require('../../api/_auth');
const MAIL = require('../mail');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const MAX_FILES = 3, MAX_BYTES = 3000000, MAX_MSG = 5000, MAX_SUBJECT = 150;
const enc = encodeURIComponent;
const fail = (res, s, code) => res.status(s).json({ ok: false, code });

/* the first bytes a real file of each type starts with */
const MAGIC = {
  pdf: b => b.slice(0, 4).toString('latin1') === '%PDF',
  png: b => b[0] === 0x89 && b.slice(1, 4).toString('latin1') === 'PNG',
  jpg: b => b[0] === 0xff && b[1] === 0xd8, jpeg: b => b[0] === 0xff && b[1] === 0xd8,
  webp: b => b.slice(0, 4).toString('latin1') === 'RIFF' && b.slice(8, 12).toString('latin1') === 'WEBP',
  docx: b => b[0] === 0x50 && b[1] === 0x4b, xlsx: b => b[0] === 0x50 && b[1] === 0x4b,
  doc: b => b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0, xls: b => b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0,
};
const B64 = /^[A-Za-z0-9+/]+=*$/;

/* a file name that is safe to put in a mail: letters, digits, space . _ - only, with its extension kept */
const cleanName = n => { const s = String(n || '').split(/[\\/]/).pop().replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80); return s; };

const readFiles = list => {
  if (list === undefined || list === null) return { files: [], total: 0 };
  if (!Array.isArray(list) || list.length > MAX_FILES) return { code: 'TOO_MANY_FILES' };
  let total = 0; const files = [];
  for (const f of list) {
    const name = cleanName(f && f.name), ext = (name.split('.').pop() || '').toLowerCase(), data = String((f && f.data) || '');
    if (!name || name.indexOf('.') < 0 || !MAGIC[ext]) return { code: 'BAD_FILE_TYPE' };
    if (!data || !B64.test(data) || data.length % 4 === 1) return { code: 'BAD_FILE' };
    const buf = Buffer.from(data, 'base64');
    if (!buf.length) return { code: 'BAD_FILE' };
    total += buf.length; if (total > MAX_BYTES) return { code: 'FILES_TOO_BIG' };
    if (!MAGIC[ext](buf)) return { code: 'BAD_FILE_TYPE' };
    files.push({ filename: name, content: data, bytes: buf.length });
  }
  return { files, total };
};

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return fail(res, 405, 'METHOD'); }
  const who = await requireRole(req, res, ['admin'], ['super', 'academic']); if (!who) return;
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  b = b && typeof b === 'object' ? b : {};
  const id = String(b.id || '').trim();
  const subject = String(b.subject || '').replace(/[\r\n]+/g, ' ').trim(), message = String(b.message || '').trim();
  if (!UUID.test(id)) return fail(res, 400, 'BAD_ID');
  if (subject.length < 2 || subject.length > MAX_SUBJECT) return fail(res, 400, 'BAD_SUBJECT');
  if (message.length < 2 || message.length > MAX_MSG) return fail(res, 400, 'BAD_MESSAGE');
  const fl = readFiles(b.files); if (fl.code) return fail(res, 400, fl.code);
  if (!MAIL.on()) return fail(res, 503, 'MAIL_OFF');

  const p = await SB.rest('profiles?id=eq.' + enc(id) + '&select=id,role,full_name,email&limit=1');
  if (!Array.isArray(p)) return fail(res, 503, 'DB_ERROR');
  if (!p[0]) return fail(res, 404, 'NOT_FOUND');
  if (!['student', 'teacher'].includes(p[0].role)) return fail(res, 403, 'NOT_EDITABLE');   /* never an admin's or an institution's account */
  const to = String(p[0].email || '').trim(); if (!EMAIL.test(to)) return fail(res, 422, 'NO_EMAIL');

  const me = String((who.user && who.user.email) || '').trim();
  const key = /^[A-Za-z0-9_-]{8,60}$/.test(String(b.key || '')) ? 'admmail-' + id + '-' + b.key : null;
  const ok = await MAIL.custom({ to, subject, text: message, replyTo: EMAIL.test(me) ? me : '', attachments: fl.files.map(f => ({ filename: f.filename, content: f.content })), key });
  if (!ok) return fail(res, 502, 'SEND_FAILED');

  /* the decision log; a logging problem never turns a sent mail into an error */
  try { await SB.insertRow('admin_history', { collection: 'admin_emails', record_id: id, action: 'create', by_user: (who.user && who.user.id) || null,
    data: { to, name: p[0].full_name || '', role: p[0].role, subject, chars: message.length, files: fl.files.map(f => f.filename + ' (' + f.bytes + ' bytes)'), from: me } }); } catch (e) { console.error('mail log', String(e.message || e)); }
  res.status(200).json({ ok: true, to, files: fl.files.length });
};
module.exports.MAX_BYTES = MAX_BYTES;
module.exports.readFiles = readFiles;
