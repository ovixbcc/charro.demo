/* The approved-teacher portal API. Mentor role only (server-verified, see api/_auth.js); a teacher only ever
   reads or writes their OWN course requests and courses (enforced in server/teacher.js, never trusted from the browser).
   GET  /api/teacher  -> { ok, teacher:{id,name}, requests:[{id,data,version}], courses:[...] }
   POST /api/teacher  { op:'save'|'submit', data }                 -> create or update a draft / submit for review
        { op:'withdraw'|'delete', id, version }                    -> move a submitted request back to draft / remove a draft or rejected one
   Only admin (api/admin/data.js) may approve, reject or publish a request to the live site.
   The course form's program/subject/type lists come from the browser's own js/data.js, so this endpoint
   does not load the catalog — keeping it free of the js/data.js file dependency. */
const { requireRole } = require('./_auth');
const SRV = require('../server/teacher');
const SUP = require('../server/support');
const ROOM = require('../server/course');
const REF = require('../server/referral');
const { ID } = require('./admin/_collections');
const SEC = require('../server/sections');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ ok: false, code: 'METHOD' });
  const who = await requireRole(req, res, ['teacher']); if (!who) return;
  const fail = (st, code) => res.status(st).json({ ok: false, code });

  if (req.method === 'GET') {
    try {
      const [requests, courses, profile, web, coupons, payout, payoutReqs, payouts, notices, tickets, refcode, refBalance, content, onboard] = await Promise.all([SRV.myRequests(who.user.id), SRV.myCourses(who.user.id), SRV.myProfile(who.user.id), SRV.myWeb(who.user.id).catch(() => null), SRV.myCoupons(who.user.id), SRV.myPayout(who.user.id), SRV.myPayoutReqs(who.user.id), SRV.myPayouts(who.user.id), SRV.myNotices(who.user.id), SUP.myTickets(who.user.id), REF.getOrCreateCode(who.user.id, 't', who.user.name || who.user.email || '').catch(() => null), REF.refBalanceTeacher(who.user.id).catch(() => 0), SRV.myContent(who.user.id).catch(() => null), SRV.onboarding(who.user.id).catch(() => null)]);
      let stats = null; try { stats = await SRV.myStats(who.user.id, courses); } catch (e) { stats = null; }   /* the dashboard still opens if the numbers cannot be read */
      return res.status(200).json({ ok: true, teacher: { id: who.user.id, name: who.user.name || who.user.email || '' }, stats, requests, courses: SEC.labelled(courses.map(c => c.data)), profile, web, coupons, payout, payoutReqs, payouts, notices, tickets, refcode: (refcode && refcode.id) || '', refBalance, content, onboard });
    } catch (e) { return fail(e.status || 503, e.code || 'DB_ERROR'); }
  }

  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  const op = b && b.op;
  if (!['demoget', 'demosave', 'democancel', 'demoresched', 'demojoin', 'save', 'submit', 'withdraw', 'delete', 'profile', 'coupon', 'payout', 'payoutreq', 'refpayout', 'notice', 'noticedel', 'ticket', 'ticketreply', 'room', 'web', 'addsection', 'editsection', 'content', 'onsubmit'].includes(op)) return fail(400, 'BAD_BODY');

  try {
    if (op && op.indexOf('demo') === 0) {   /* free introductory classes (server/demo.js): the mentor's own times, link and bookings */
      const DM = require('../server/demo'), uid = who.user.id;
      if (op === 'demoget') return res.status(200).json({ ok: true, settings: await DM.getSettings(uid), needLink: await DM.needsLink(uid).catch(() => true), max: DM.MAX_SLOTS, bookings: await DM.mine(who.user, 't') });
      if (op === 'demosave') return res.status(200).json({ ok: true, settings: await DM.saveSettings(uid, b.data) });
      if (op === 'democancel') return res.status(200).json({ ok: true, booking: DM.noContact(await DM.cancel(who.user, b.id)) });
      if (op === 'demoresched') return res.status(200).json({ ok: true, booking: DM.noContact(await DM.resched(who.user, b.id, b.date, b.time)) });
      if (op === 'demojoin') return res.status(200).json(Object.assign({ ok: true }, await DM.join(who.user, b.id)));
    }
    if (op === 'content') { const r = await SRV.saveContent(who.user.id, (b && b.data) || {}); return res.status(200).json(Object.assign({ ok: true }, r)); }
    if (op === 'onsubmit') {
      let r;   /* an incomplete profile: say exactly which items are missing, so the page can point at them */
      try { r = await SRV.submitOnboarding(who.user.id); } catch (e) { if (e.code === 'INCOMPLETE') return res.status(400).json({ ok: false, code: 'INCOMPLETE', checks: e.checks || {} }); throw e; }
       return res.status(200).json(Object.assign({ ok: true }, r)); }
    if (op === 'addsection') {   /* one more batch of a live course of this teacher: live at once, no admin approval */
      await SRV.requireReady(who.user.id);   /* a new section needs the teacher onboarding finished */
      const r = await SEC.add(b.parent, b.data, { tid: who.user.id });
      return res.status(200).json(Object.assign({ ok: true }, r));
    }
    if (op === 'editsection') {
      const r = await SEC.update(b.id, b.data, { tid: who.user.id });
      return res.status(200).json(Object.assign({ ok: true }, r));
    }
    if (op === 'web') {   /* the teacher's own public profile: qualifications, experience, certifications, interests */
      const r = await SRV.saveWeb(who.user.id, (b && b.data) || {});
      return res.status(200).json(Object.assign({ ok: true }, r));
    }
    if (op === 'profile') {
      const r = await SRV.updateProfile(who.user.id, (b && b.data) || {});
      return res.status(200).json(Object.assign({ ok: true }, r));
    }
    if (op === 'coupon') {
      const r = await SRV.createCoupon(who.user.id, (b && b.data) || {});
      return res.status(200).json(Object.assign({ ok: true }, r));
    }
    if (op === 'payout') {
      const r = await SRV.savePayout(who.user.id, (b && b.data) || {});
      return res.status(200).json(Object.assign({ ok: true }, r));
    }
    if (op === 'payoutreq') {
      try { const r = await SRV.createPayoutReq(who.user.id, who.user.name || who.user.email || '', (b && b.data) || {});
        return res.status(200).json(Object.assign({ ok: true }, r));
      } catch (e) { if (e.code === 'OVER_BALANCE') return res.status(400).json({ ok: false, code: 'OVER_BALANCE', available: e.available }); throw e; }
    }
    if (op === 'refpayout') {   /* cash out referral balance: a payout request tagged [REF], capped at the withdrawable balance */
      const amount = Math.round(Number(b && b.data && b.data.amount) || 0);
      const bal = await REF.refBalanceTeacher(who.user.id);
      if (!(amount > 0)) return fail(400, 'BAD_AMOUNT');
      if (amount > bal) return fail(400, 'OVER_BALANCE');
      const note = (REF.REF_TAG + ' ' + String((b && b.data && b.data.note) || 'Referral cash-out').trim()).slice(0, 500);
      const r = await SRV.createPayoutReq(who.user.id, who.user.name || who.user.email || '', { amount, note }, { skipBalance: true });   /* checked against the referral balance just above */
      return res.status(200).json(Object.assign({ ok: true }, r));
    }
    if (op === 'room') {   /* files, group messages and attendance of this teacher's own courses */
      const mine = (await SRV.myCourses(who.user.id)).map(c => c.id);
      const r = await ROOM.handle(who, b, 't', mine);
      return res.status(200).json(Object.assign({ ok: true }, r));
    }
    if (op === 'notice') {
      const r = await SRV.createNotice(who.user.id, (b && b.data) || {});
      return res.status(200).json(Object.assign({ ok: true }, r));
    }
    if (op === 'noticedel') {
      const r = await SRV.deleteNotice(who.user.id, b && b.id);
      return res.status(200).json(Object.assign({ ok: true }, r));
    }
    if (op === 'ticket') {
      const r = await SUP.createTicket(who.user.id, who.user.name || who.user.email || '', 't', (b && b.data) || {});
      return res.status(200).json(Object.assign({ ok: true }, r));
    }
    if (op === 'ticketreply') {
      const r = await SUP.replyTicket(who.user.id, b && b.id, b && b.text);
      return res.status(200).json(Object.assign({ ok: true }, r));
    }
    if (op === 'withdraw' || op === 'delete') {
      const r = op === 'withdraw' ? await SRV.withdrawOne(who.user.id, b.id, b.version) : await SRV.deleteOne(who.user.id, b.id, b.version);
      return res.status(200).json(Object.assign({ ok: true }, r));
    }
    const d = b.data; if (!d || typeof d !== 'object') return fail(400, 'BAD_BODY');
    const status = op === 'submit' ? 'review' : 'draft';
    const id = typeof d.id === 'string' && ID.test(d.id) ? d.id : '';
    const r = id
      ? await SRV.updateOne(who.user.id, id, b.version, d, status)
      : await SRV.createOne(who.user.id, Object.assign({}, d, { id: 'cr' + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36) }), status);
    return res.status(200).json(Object.assign({ ok: true }, r));
  } catch (e) { return fail(e.status || 503, e.code || 'DB_ERROR'); }
};
