const E = require('../_eps');
const SB = require('../_sb');
const P = require('../_price');
const REF = require('../../server/referral');
const { identify } = require('../_auth');
const SUBS = require('../../server/subs');
const K = require('../../server/catalog');
const SEC = require('../../server/sections');
const ATTR = require('../../server/attribution');
const clean = v => String(v || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 20) || null;
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ ok: false, error: 'Method not allowed' }); return; }
  const c = E.cfg(), miss = E.missing(c);
  if (miss.length) { res.status(503).json({ ok: false, code: 'NOT_CONFIGURED', error: 'EPS is not configured on the server. Missing: ' + miss.join(', ') }); return; }
  /* Production must not run sandbox payments: they are not real money. Staging/preview deployments are unaffected. */
  if (String(process.env.VERCEL_ENV || '') === 'production' && c.sandbox) { res.status(503).json({ ok: false, code: 'SANDBOX_BLOCKED', error: 'Online payment is not open yet. Please try again later.' }); return; }
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } } b = b || {};
  /* Bangladesh numbers stay 01XXXXXXXXX; any other country arrives as +<dial><number> and is kept in that form. */
  const rawPh = String(b.phone || '').trim(), phDigits = rawPh.replace(/\D/g, '');
  const isBd = !rawPh.startsWith('+') || /^\+?880/.test(rawPh);
  const phone = isBd ? phDigits.replace(/^88/, '') : '+' + phDigits;
  if (isBd ? !/^01\d{9}$/.test(phone) : !/^\+\d{6,15}$/.test(phone)) { res.status(400).json({ ok: false, error: 'Enter a valid mobile number' }); return; }
  /* A purchase must be made while logged in: the token is verified on the server and the order is tied to that
     account (orders.user_id), and the e-mail is taken from the account. Guest checkout is not allowed. */
  /* Only a student account buys courses. An admin and a teacher never do: an admin portal has no "My courses" at
     all (the money would go and the course would be nowhere), and a teacher's sales are their own earnings. The role
     is read from the database (profiles.role), never from the browser; if the role cannot be read, nothing is sold. */
  const w = await identify(req);
  if (!w.ok && w.code === 'ROLE_LOOKUP_FAILED') { res.status(503).json({ ok: false, code: 'ROLE_LOOKUP_FAILED', error: 'We could not check your account just now. Please try again in a moment.' }); return; }
  if (!w.ok || !w.user) { res.status(401).json({ ok: false, code: 'LOGIN_REQUIRED', error: 'Please log in to buy a course.' }); return; }
  /* An admin never buys, and neither does an affiliate partner (a partner's account is kept apart from student accounts). A verified mentor may buy any course except their own (api/_price.js refuses OWN_COURSE). */
  if (w.role === 'admin' || w.role === 'affiliate' || w.role === 'professional') {   /* a professional's account is kept apart from student accounts too */
    res.status(403).json({ ok: false, code: 'ROLE_CANNOT_BUY', error: 'This account cannot buy a course. Please use a student account.' }); return;
  }
  const user = w.user;
  /* The purchase page is where a buyer may give their name and mobile number for the first time: when the profile has
     no phone yet, the (already validated) checkout number is saved on it, so the account has one from then on.
     A number that is already on the profile is never replaced from here. Never blocks a payment. */
  try {
    const pf0 = await SB.rest('profiles?id=eq.' + encodeURIComponent(user.id) + '&select=phone,full_name');
    if (Array.isArray(pf0) && pf0[0] && !String(pf0[0].phone || '').trim()) {
      const patch = { phone };
      const nm0 = String(b.name || '').trim().replace(/\s+/g, ' ').slice(0, 120);
      if (!String(pf0[0].full_name || '').trim() && nm0.length >= 2 && !/[<>]/.test(nm0)) patch.full_name = nm0;
      await SB.patchRows('profiles?id=eq.' + encodeURIComponent(user.id), patch);
    }
  } catch (e) { /* ignore */ }
  let pr; try { pr = await P.price(b, user.id); } catch (e) { res.status(e.status || 400).json({ ok: false, code: e.code, error: e.message }); return; }
  /* the same course cannot be bought twice: one paid enrollment per course per account (monthly instalments use kind 'sub') */
  if (String(b.kind || '') === 'course' && pr.course && pr.course.id) {
    const live0 = String(process.env.VERCEL_ENV || '') === 'production';
    const had = await SB.rest('orders?user_id=eq.' + encodeURIComponent(user.id) + '&status=eq.SUCCESS&cid=eq.' + encodeURIComponent(pr.course.id) + (live0 ? '&sandbox=eq.false' : '') + '&select=txn&limit=1');
    if (Array.isArray(had) && had.length) { res.status(409).json({ ok: false, code: 'ALREADY_ENROLLED', error: 'You are already enrolled in this course.' }); return; }
  }
  /* a class has a fixed number of seats (a group class: its size, e.g. 7; a 1-to-1 class: 1). A student whose payment is in progress holds a seat for a short time,
     so a seat cannot be sold twice. A bundle needs a free seat in each of its courses. (If this cannot be checked, the student is let through.) */
  const seatMsg = (r) => r.code === 'SEATS_HELD'
    ? { code: 'SEATS_HELD', error: 'The last seat is held for another student who is paying right now. Please try again in a few minutes.' }
    : { code: 'SEATS_FULL', error: 'All seats in this section are taken.' };
  let K0 = null;
  if (['course', 'bundle'].includes(String(b.kind || '')) && (pr.course || pr.bundle)) {
    try {
      K0 = await K.load();
      const no = await K.seatCheck(K0, pr, user.id);
      if (no) { res.status(409).json(Object.assign({ ok: false }, seatMsg(no))); return; }
    } catch (e) { /* ignore */ }
  }
  /* paying an instalment of a course that is already fully paid would take money for nothing */
  if (String(b.kind || '') === 'sub' && pr.course && pr.course.id) {
    try {
      const d = await SUBS.dueFor(user.id, pr.course.id);
      if (!d) { res.status(409).json({ ok: false, code: 'NOT_INSTALMENT', error: 'This course is not paid in instalments.' }); return; }
      if (d.payable === false) { res.status(409).json({ ok: false, code: 'PAID_IN_FULL', error: 'Every instalment of this course is already paid.' }); return; }
    } catch (e) { /* if this cannot be checked, let the payment through rather than refusing a paying student */ }
  }
  /* a student cannot enroll in two courses whose classes fall at the same time (shared weekday + overlapping time).
     Fail-open: any lookup problem never blocks a purchase. */
  /* Not for an instalment ('sub'): that course is already the student's, and a clash found now must never stop them paying for it. */
  if (pr.course && pr.course.id && String(b.kind || '') !== 'sub') {
    try {
      const live = String(process.env.VERCEL_ENV || '') === 'production';
      const ords = await SB.rest('orders?user_id=eq.' + encodeURIComponent(user.id) + '&status=eq.SUCCESS' + (live ? '&sandbox=eq.false' : '') + '&select=cid');
      const mineCids = [...new Set((ords || []).map(o => o && o.cid).filter(Boolean))].filter(id => id !== pr.course.id);
      if (mineCids.length) {
        const rows = await SB.rest('admin_records?collection=eq.courses&deleted_at=is.null&id=in.(' + mineCids.map(encodeURIComponent).join(',') + ')&select=data');
        const DM = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
        const toMin = s => { if (s && typeof s === 'object') s = s.en || s.bn || ''; s = String(s == null ? '' : s).trim(); let mm = /^(\d{1,2})(?::(\d{2}))?\s*([AaPp])\.?[Mm]?\.?$/.exec(s); if (mm) { let h = (+mm[1]) % 12; if (/[Pp]/.test(mm[3])) h += 12; return h * 60 + (+(mm[2] || 0)); } mm = /^(\d{1,2}):(\d{2})$/.exec(s); if (mm) return (+mm[1]) * 60 + (+mm[2]); return null; };
        const sched = c => ({ days: (c.days || []).map(d => DM[d]).filter(x => x != null), start: toMin(c.time), dur: 60 });
        const a = sched(pr.course);
        const clash = x => { if (a.start == null || x.start == null) return false; if (!a.days.some(d => x.days.includes(d))) return false; return a.start < x.start + x.dur && x.start < a.start + a.dur; };
        const hit = (rows || []).map(r => r.data).find(cd => cd && clash(sched(cd)));
        if (hit) { const tl = hit.title && (hit.title.en || hit.title.bn) || hit.title || ''; res.status(409).json({ ok: false, code: 'TIME_CONFLICT', error: 'This clashes with a course you are already enrolled in at the same time' + (tl ? ': ' + String(tl).slice(0, 80) : '') + '.' }); return; }
      }
    } catch (e) { /* fail open */ }
  }
  /* Referral + wallet. A course purchase is never blocked by a referral/wallet problem (it is a bonus, not a gate). */
  let refInfo = null, walletApplied = 0, bonus = 0;
  if (b.ref) {
    try {
      const vr = await REF.validateForBuyer(b.ref, user.id);
      if (vr.valid && vr.owner) {
        const disc = vr.disc.type === 'pct' ? Math.round(pr.amount * vr.disc.v / 100) : Math.min(vr.disc.v, pr.amount);
        if (disc > 0) pr.amount = Math.max(0, pr.amount - disc);
        refInfo = { ref: String(b.ref).trim().toUpperCase(), ownerUid: vr.owner.uid, ownerRole: vr.owner.role };
      }
    } catch (e) { /* ignore */ }
  }
  /* the referrer's bonus is based on the course price after the new-student discount, before any wallet is used */
  if (pr.free) refInfo = null;   /* a free course earns nobody a referral bonus */
  if (refInfo) { try { bonus = REF.calcBonus(await REF.bonusConfig(refInfo.ownerRole), pr.amount); } catch (e) { /* ignore */ } }
  /* a STUDENT may pay part of a course from their referral wallet; never drive the charged amount below 1 */
  if (+b.wallet > 0) {
    try {
      let role = 's'; const pf = await SB.rest('profiles?id=eq.' + encodeURIComponent(user.id) + '&select=role');
      if (pf && pf[0] && pf[0].role === 'teacher') role = 't';
      if (role === 's') { const bal = await REF.spendableOf(user.id); walletApplied = Math.max(0, Math.min(Math.round(+b.wallet), Math.round(bal), Math.max(0, Math.round(pr.amount) - 1))); if (walletApplied > 0) pr.amount = Math.max(0, pr.amount - walletApplied); }
    } catch (e) { /* ignore */ }
  }
  const amount = Math.round(pr.amount * 100) / 100;
  if (!(amount >= 0) || amount > 500000) { res.status(400).json({ ok: false, error: 'Invalid amount' }); return; }
  const name = String(b.name || (user && user.name) || '').trim().slice(0, 80); if (!name) { res.status(400).json({ ok: false, error: 'Name is required' }); return; }
  /* Nothing left to pay — a 100% coupon, or a referral discount as large as the price. There is no payment to make,
     so the gateway is skipped and the enrollment is recorded straight away. Every figure here was worked out on the
     server (api/_price.js plus the checks above), so a zero can only come from a real, approved discount. */
  if (amount <= 0) {
    const ftxn = 'FREE' + Date.now() + Math.floor(100 + Math.random() * 900);
    const saved = await SB.insertOrder({ order_id: String(b.orderId || '').slice(0, 40) || ftxn, txn: ftxn, customer_name: name, customer_phone: phone, customer_email: String((user && user.email) || '').trim() || null,
      user_id: user.id, kind: String(b.kind || '').slice(0, 12) || null, cid: pr.course ? pr.course.id : (pr.bundle ? pr.bundle.id : null),
      fmt: pr.course ? clean(b.fmt) : null, plan: pr.course ? clean(b.plan) : null, product: String(b.product || 'Chaatro course').slice(0, 100),
      amount: 0, currency: 'BDT', gateway: 'free', sandbox: !!c.sandbox, status: 'SUCCESS', attribution: ATTR.clean(b.attribution) });
    if (saved !== true) { res.status(503).json({ ok: false, code: 'SAVE_FAILED', error: 'Could not record the enrollment. Please try again.' }); return; }
    /* two students taking the last seat at the same moment: the one who came first keeps it, the other is cancelled here */
    if (K0) { try { const no = await K.seatCheck(K0, pr, user.id); if (no) { await SB.updateOrder(ftxn, { status: 'CANCEL' }); res.status(409).json(Object.assign({ ok: false }, seatMsg(no))); return; } } catch (e) { /* ignore */ } }
    /* the referrer's bonus and the coupon's use count are recorded the same way a paid order records them */
    if ((bonus > 0 && refInfo) || pr.coupon) {
      try {
        await REF.recordPending(ftxn, { coupon: pr.coupon || '', buyer: user.id, ref: refInfo ? refInfo.ref : '', ownerUid: refInfo ? refInfo.ownerUid : '', ownerRole: refInfo ? refInfo.ownerRole : '', bonus: refInfo ? bonus : 0, wallet: 0, order: String(b.orderId || '').slice(0, 40) || ftxn });
        await REF.settle(ftxn);
      } catch (e) { console.error('free enrollment settle failed', ftxn, String(e.message || e)); }
    }
    res.status(200).json({ ok: true, txn: ftxn, free: true });
    return;
  }
  const txn = 'TXN' + Date.now() + Math.floor(100 + Math.random() * 900), o = E.origin(req);
  try {
    const token = await E.getToken(c);
    const d = await E.initialize(c, token, txn, {
      merchantId: c.mid, storeId: c.sid, CustomerOrderId: String(b.orderId || 'CHT-' + txn.slice(-6)).slice(0, 40), merchantTransactionId: txn, transactionTypeId: 1, totalAmount: amount,
      successUrl: o + '/api/eps/return', failUrl: o + '/api/eps/return', cancelUrl: o + '/api/eps/return',
      customerName: name, customerEmail: String((user && user.email) || b.email || '').trim() || 'customer@chaatro.com', customerAddress: String(b.address || 'Dhaka').slice(0, 120), customerCity: 'Dhaka', customerState: 'Dhaka', customerPostcode: '1200', customerCountry: 'BD', customerPhone: phone.replace(/^\+/, ''),
      productName: String(b.product || 'Chaatro course').slice(0, 100), productProfile: 'general', productCategory: 'Education',
    });
    const url = d.RedirectURL || d.redirectURL || d.redirectUrl;
    if (!url) {
      /* the gateway's own words go to the server log, not to the buyer: they mean nothing to a student and can
         describe our setup. The buyer gets a plain message and the transaction id to quote to Support. */
      console.error('EPS init failed', txn, JSON.stringify(d).slice(0, 500));
      res.status(502).json({ ok: false, code: 'GATEWAY', txn, error: 'The payment could not be started just now. Please try again in a few minutes, or contact hello@chaatro.com with this id: ' + txn }); return;
    }
    await SB.insertOrder({ order_id: String(b.orderId || '').slice(0, 40) || txn, txn, customer_name: name, customer_phone: phone, user_id: user ? user.id : null, kind: String(b.kind || '').slice(0, 12) || null, cid: pr.course ? pr.course.id : (pr.bundle ? pr.bundle.id : null), fmt: pr.course ? clean(b.fmt) : null, plan: pr.course ? clean(b.plan) : null, customer_email: String((user && user.email) || b.email || '').trim() || null, product: (String(b.product || '').slice(0, 90) + (pr.unverified ? ' [price not verified]' : '')).slice(0, 100), amount, sandbox: c.sandbox, status: 'PENDING', attribution: ATTR.clean(b.attribution) });
    /* the same race for a paid order: the seat check ran before the gateway call, so look again now that this order is saved. The later student is cancelled and never gets the payment page. */
    if (K0) { try { const no = await K.seatCheck(K0, pr, user.id); if (no) { await SB.updateOrder(txn, { status: 'CANCEL' }); res.status(409).json(Object.assign({ ok: false }, seatMsg(no))); return; } } catch (e) { /* ignore */ } }
    /* remember what to settle when the payment succeeds (referrer bonus + wallet spend). Never block the redirect on this. */
    if ((bonus > 0 && refInfo) || walletApplied > 0 || pr.coupon) { try { await REF.recordPending(txn, { coupon: pr.coupon || '', buyer: user.id, ref: refInfo ? refInfo.ref : '', ownerUid: refInfo ? refInfo.ownerUid : '', ownerRole: refInfo ? refInfo.ownerRole : '', bonus: refInfo ? bonus : 0, wallet: walletApplied, order: String(b.orderId || '').slice(0, 40) || txn }); } catch (e) { /* ignore */ } }
    res.status(200).json({ ok: true, txn, redirectUrl: url });
  } catch (e) { res.status(502).json({ ok: false, error: String(e.message || e) }); }
};
