/* GET  /api/me  (Authorization: Bearer <access token>)  ->  { ok, id, email, role, level, name, phone }
   GET  /api/me?inbox=tickets                            ->  { ok, tickets:[...] }   (the signed-in user's support tickets)
   POST /api/me  { op:'profile', name, phone }           ->  save the user's own display name + phone (after Google sign-in)
   POST /api/me  { op:'ticket', data:{subject,cat,msg} } ->  open a support ticket
   POST /api/me  { op:'ticketreply', id, text }          ->  reply to the user's own ticket
   The browser uses the role only to decide which portal to open; every protected API re-checks the role itself (api/_auth.js).
   Support tickets are scoped to the signed-in user: a user only ever reads or writes their own (server/support.js). */
const { identify } = require('./_auth');
const SUP = require('../server/support');
const REF = require('../server/referral');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ ok: false, code: 'METHOD' });
  const w = await identify(req);
  if (!w.ok) return res.status(w.status).json({ ok: false, code: w.code });
  const fail = (st, code) => res.status(st).json({ ok: false, code });

  if (req.method === 'GET') {
    if (req.query && req.query.inbox === 'tickets') {
      try { return res.status(200).json({ ok: true, tickets: await SUP.myTickets(w.user.id) }); }
      catch (e) { return fail(e.status || 503, e.code || 'DB_ERROR'); }
    }
    if (req.query && req.query.inbox === 'refcode') {
      try { const c = await REF.getOrCreateCode(w.user.id, w.role === 'teacher' ? 't' : 's', w.user.name || w.user.email || ''); return res.status(200).json({ ok: true, refcode: (c && c.id) || '' }); }
      catch (e) { return fail(e.status || 503, e.code || 'DB_ERROR'); }
    }
    if (req.query && req.query.ref) {
      try { const v = await REF.validateForBuyer(String(req.query.ref), w.user.id); return res.status(200).json({ ok: true, valid: v.valid, disc: v.disc }); }
      catch (e) { return fail(e.status || 503, e.code || 'DB_ERROR'); }
    }
    if (req.query && req.query.inbox === 'wallet') {
      try { const l = await REF.ledgerOf(w.user.id); return res.status(200).json({ ok: true, wallet: l.balance, earned: l.earned, spent: l.spent, paidout: l.paidout }); }
      catch (e) { return fail(e.status || 503, e.code || 'DB_ERROR'); }
    }
    return res.status(200).json({ ok: true, id: w.user.id, email: w.user.email, role: w.role, level: w.level, name: w.name || '', phone: w.phone || '' });
  }

  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  const op = b && b.op;

  /* Save the signed-in user's own display name + phone (collected after Google sign-in).
     Service role writes the row, so it works for students and teachers alike; a user can only ever change their own row here. */
  if (op === 'profile') {
    const SB = require('./_sb');
    const name = String((b && b.name) || '').trim().replace(/\s+/g, ' ');
    const phoneRaw = String((b && b.phone) || '').trim();
    if (name.length < 2 || name.length > 120) return fail(400, 'BAD_NAME');
    const bd = /^01[3-9]\d{8}$/.test(phoneRaw);           // Bangladesh, canonical 01XXXXXXXXX
    const intl = /^\+\d{6,15}$/.test(phoneRaw);           // any other country, +<dial><number>
    if (!bd && !intl) return fail(400, 'BAD_PHONE');
    const id = encodeURIComponent(w.user.id);
    let ok = await SB.patchRows('profiles?id=eq.' + id, { full_name: name, phone: phoneRaw });
    let phoneSaved = ok === true;
    if (ok !== true) {   /* phone column may not be added yet: at least persist the name so nothing is lost */
      ok = await SB.patchRows('profiles?id=eq.' + id, { full_name: name });
      phoneSaved = false;
    }
    if (ok !== true) return fail(503, 'DB_ERROR');
    return res.status(200).json({ ok: true, name, phone: phoneRaw, phoneSaved });
  }

  if (!['ticket', 'ticketreply'].includes(op)) return fail(400, 'BAD_BODY');
  const by = w.role === 'teacher' ? 't' : 's';
  try {
    if (op === 'ticket') {
      const r = await SUP.createTicket(w.user.id, w.user.name || w.user.email || '', by, (b && b.data) || {});
      return res.status(200).json(Object.assign({ ok: true }, r));
    }
    const r = await SUP.replyTicket(w.user.id, b && b.id, b && b.text);
    return res.status(200).json(Object.assign({ ok: true }, r));
  } catch (e) { return fail(e.status || 503, e.code || 'DB_ERROR'); }
};
