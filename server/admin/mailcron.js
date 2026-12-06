/* GET /api/admin/mailcron  (Vercel cron, every day at 09:00 Dhaka)
   E-mails every student whose next instalment falls due in exactly 7 days. Runs once a day, so each instalment gets
   one reminder; the mail's own Idempotency-Key stops a repeated run from sending it twice.
   Not an admin page: Vercel calls it with "Authorization: Bearer <CRON_SECRET>". Without CRON_SECRET set, or with
   a wrong one, it answers 401 and does nothing. */
const K = require('../catalog');
const SUBS = require('../subs');
const MAIL = require('../mail');
const crypto = require('crypto');

const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const secret = String(process.env.CRON_SECRET || '').trim();
  const q = req.query || {};
  /* a browser cannot send a header, so the sample mail (and only that) also takes the secret in the address */
  const got = String((req.headers && req.headers.authorization) || '').replace(/^Bearer\s+/i, '') || (q.preview ? String(q.secret || '') : '');
  if (!secret || !got || !same(got, secret)) return res.status(401).json({ ok: false, code: 'UNAUTHORIZED' });
  /* ?preview=a@example.com,b@example.com sends one sample of every message to each address, up to three (same secret) */
  const pv = String(q.preview || '').trim();
  if (pv) { if (!MAIL.on()) return res.status(200).json({ ok: true, sent: 0, note: 'MAIL_NOT_CONFIGURED' }); let sent = 0, of = 0; for (const to of pv.split(',').map(x => x.trim()).filter(Boolean).slice(0, 3)) { const r = await MAIL.samples(to); sent += r.filter(Boolean).length; of += r.length; } return res.status(200).json({ ok: true, sent, of }); }
  if (!MAIL.on()) return res.status(200).json({ ok: true, sent: 0, note: 'MAIL_NOT_CONFIGURED' });
  try {
    const cat = await K.load();
    const cids = (cat.courses || []).map(c => c && c.id).filter(Boolean);
    const rows = await SUBS.stateForCourses(cids);
    const target = SUBS.addDays(K.todayDhaka(), 7);
    let sent = 0, tried = 0;
    for (const x of rows) {
      if (x.done || !x.nextDue || x.nextDue !== target || x.locked || x.blocked) continue;
      tried++;
      if (await MAIL.dueSoon({ userId: x.student_id, cid: x.cid, title: x.title, amount: x.amount, date: x.nextDue })) sent++;
    }
    res.status(200).json({ ok: true, due: tried, sent });
  } catch (e) { console.error('mailcron', String(e.message || e)); res.status(500).json({ ok: false, code: 'ERROR' }); }
};
