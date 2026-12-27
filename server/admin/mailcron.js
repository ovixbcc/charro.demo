/* GET /api/admin/mailcron  (Vercel cron, every day at 09:00 Dhaka)
   E-mails the students whose instalment is coming up or missed: one mail 7 to 2 days before, one the day before, and one when
   the course closes. Runs once a day; a row in admin_records (collection mail_log) remembers what was sent, so a skipped day
   is caught up and nothing is sent twice.
   Not an admin page: Vercel calls it with "Authorization: Bearer <CRON_SECRET>". Without CRON_SECRET set, or with
   a wrong one, it answers 401 and does nothing. */
const K = require('../catalog');
const SUBS = require('../subs');
const MAIL = require('../mail');
const crypto = require('crypto');
const SB = require('../../api/_sb');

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
  /* ?demo=1: the 15-minute reminders of free introductory classes (called every few minutes by .github/workflows/demo-reminders.yml) */
  if (q.demo) { try { const d = await require('../demo').tick(); let wb = {}; try { wb = await require('../webinar').tick(); } catch (e) { console.error('webinar tick', String(e.message || e)); }   /* the same run sends the webinar links that are due */
    let cm = {}; try { cm = await require('../classmail').tick(); } catch (e) { console.error('class mail tick', String(e.message || e)); }   /* and the reminders of course classes about to start */
    return res.status(200).json(Object.assign({ ok: true }, d, wb, cm)); } catch (e) { console.error('demo tick', String(e.message || e)); return res.status(500).json({ ok: false, code: 'ERROR' }); } }
  /* the daily run also hands over the class reminders of the coming hours (see server/classmail.js) */
  try { await require('../classmail').tick(); } catch (e) { console.error('class mail tick', String(e.message || e)); }
  try {
    const cat = await K.load();
    const cids = (cat.courses || []).map(c => c && c.id).filter(Boolean);
    const rows = await SUBS.stateForCourses(cids);
    const today = K.todayDhaka();
    const gap = d => Math.round((new Date(d + 'T00:00:00Z') - new Date(today + 'T00:00:00Z')) / 86400000);   /* days from today to d */
    let sent = 0, tried = 0;
    for (const x of rows) {
      if (x.done || !x.nextDue || x.blocked) continue;
      const g = gap(x.nextDue);
      /* 7 to 2 days before, the day before, and once the course has closed for a missed instalment (for up to 14 days) */
      const stage = g >= 2 && g <= 7 ? 'early' : g === 1 ? 'tomorrow' : (g <= 0 && x.overdue && g >= -14) ? 'late' : null;
      if (!stage) continue;
      /* each message goes once per instalment even when the cron skipped a day or runs twice: the claim row is the memory.
         A duplicate claim (409) means it was already sent; a failed send gives the claim back so the next run tries again. */
      const id = 'due' + crypto.createHash('sha1').update([stage, x.student_id, x.cid, x.nextDue].join('|')).digest('hex');
      const claim = await SB.write('POST', 'admin_records', { collection: 'mail_log', id, data: { kind: 'instalment', stage, uid: x.student_id, cid: x.cid, due: x.nextDue, at: new Date().toISOString() } });
      if (!claim.ok) { if (claim.status !== 409) console.error('mailcron claim failed', claim.status); continue; }
      tried++;
      if (await MAIL.dueSoon({ userId: x.student_id, cid: x.cid, title: x.title, amount: x.amount, date: x.nextDue, stage })) sent++;
      else await SB.write('DELETE', 'admin_records?collection=eq.mail_log&id=eq.' + encodeURIComponent(id));
    }
    res.status(200).json({ ok: true, due: tried, sent });
  } catch (e) { console.error('mailcron', String(e.message || e)); res.status(500).json({ ok: false, code: 'ERROR' }); }
};
