/* Referral codes. Every signed-in student and teacher gets ONE shareable code, stored in admin_records
   collection "referral_codes" (id = the code). get-or-create is idempotent: the same user always gets the
   same code back. codeOwner(code) looks up who a code belongs to (used later when a code is redeemed). */
const SB = require('../api/_sb');
const { check } = require('../api/admin/_collections');

const fail = (status, code) => Object.assign(new Error(code), { status, code });
const stamp = userId => ({ updated_by: userId, updated_at: new Date().toISOString() });
/* no I/O/0/1 so a shared code is easy to read out */
const rnd = () => { let s = ''; const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; for (let i = 0; i < 5; i++) s += a[Math.floor(Math.random() * a.length)]; return s; };

const getOrCreateCode = async (uid, role, name) => {
  if (!uid) throw fail(400, 'BAD_BODY');
  const ex = await SB.rest('admin_records?collection=eq.referral_codes&deleted_at=is.null&data->>uid=eq.' + uid + '&select=data&limit=1');
  if (ex === null) throw fail(503, 'DB_ERROR');
  if (ex.length) return ex[0].data;
  for (let i = 0; i < 6; i++) {
    const code = 'CHT-' + rnd();
    const data = { id: code, uid, role: role === 't' ? 't' : 's', name: String(name || '').slice(0, 200) };
    const v = check('referral_codes', data); if (!v.ok) throw fail(400, 'BAD_DATA');
    const r = await SB.write('POST', 'admin_records?select=version', Object.assign({ collection: 'referral_codes', id: code, data: v.data }, stamp(uid)));
    if (r.ok && r.rows.length) return v.data;
    if (r.status !== 409) throw fail(503, 'DB_ERROR');   /* 409 = that code already exists, try another */
  }
  throw fail(503, 'DB_ERROR');
};

const codeOwner = async code => {
  if (typeof code !== 'string' || !/^CHT-[A-Z0-9]{5}$/.test(String(code || '').trim().toUpperCase())) return null;
  const r = await SB.rest('admin_records?collection=eq.referral_codes&id=eq.' + encodeURIComponent(String(code).trim().toUpperCase()) + '&deleted_at=is.null&select=data&limit=1');
  if (r === null) throw fail(503, 'DB_ERROR');
  return r.length ? r[0].data : null;
};

/* the admin-set discount a NEW student gets for using a referral code (referral record id='disc'). Default: none. */
const discountConfig = async () => {
  const r = await SB.rest('admin_records?collection=eq.referral&id=eq.disc&deleted_at=is.null&select=data&limit=1');
  if (r === null) throw fail(503, 'DB_ERROR');
  const d = r.length ? r[0].data : null;
  return { type: d && d.type === 'fixed' ? 'fixed' : 'pct', v: d && +d.v > 0 ? +d.v : 0 };
};

/* Has this buyer bought anything before? The referral discount is a welcome gift for a NEW student, so it counts
   only on their first purchase; without this the same person could use a code on every course they ever buy. */
const hasBought = async uid => {
  if (!uid) return false;
  const live = String(process.env.VERCEL_ENV || '').trim() === 'production';
  const r = await SB.rest('orders?user_id=eq.' + encodeURIComponent(uid) + '&status=eq.SUCCESS' + (live ? '&sandbox=eq.false' : '') + '&select=txn&limit=1');
  return Array.isArray(r) && r.length > 0;
};

/* validate a code for a buyer: it must exist, NOT be the buyer's own (no self-referral), and the buyer must not have
   bought before. Returns the discount config too, and why it was refused. */
const validateForBuyer = async (code, buyerUid) => {
  const owner = await codeOwner(code);
  const disc = await discountConfig();
  if (!(owner && owner.uid && disc.v > 0)) return { valid: false, owner: null, disc, why: 'BAD_CODE' };
  if (owner.uid === buyerUid) return { valid: false, owner: null, disc, why: 'OWN_CODE' };
  if (await hasBought(buyerUid)) return { valid: false, owner: null, disc, why: 'NOT_NEW' };
  return { valid: true, owner, disc };
};

/* Wallet money already promised to a purchase that is still being paid for. Two checkout pages open at once would
   otherwise each see the whole balance and spend it twice. */
const reservedOf = async uid => {
  if (!uid) return 0;
  const rows = await SB.rest('admin_records?collection=eq.referral_pending&deleted_at=is.null&data->>buyer=eq.' + encodeURIComponent(uid) + '&select=data&limit=50');
  if (!Array.isArray(rows)) return 0;
  const want = rows.map(r => r.data).filter(d => d && +d.wallet > 0 && d.id);
  if (!want.length) return 0;
  const ids = want.map(d => String(d.id)).filter(x => /^[A-Za-z0-9_-]{1,80}$/.test(x)).slice(0, 50);
  if (!ids.length) return 0;
  const ords = await SB.rest('orders?txn=in.(' + ids.map(encodeURIComponent).join(',') + ')&select=txn,status');
  if (!Array.isArray(ords)) return 0;
  const stillPaying = new Set(ords.filter(o => o.status === 'PENDING').map(o => o.txn));
  return want.filter(d => stillPaying.has(String(d.id))).reduce((a, d) => a + (+d.wallet || 0), 0);
};
/* what the buyer may actually put towards a purchase right now */
const spendableOf = async uid => Math.max(0, (await balanceOf(uid)) - (await reservedOf(uid)));

/* the taka discount to subtract from `base` for a valid referral on this purchase (0 if invalid or no config). */
const discountFor = async (code, buyerUid, base) => {
  if (!(base > 0)) return { amount: 0, owner: null };
  const { valid, owner, disc } = await validateForBuyer(code, buyerUid);
  if (!valid) return { amount: 0, owner: null };
  const amt = disc.type === 'pct' ? Math.round(base * disc.v / 100) : Math.min(disc.v, base);
  return { amount: Math.max(0, Math.min(base, amt)), owner };
};

/* ---------- referrer bonus + wallet ledger ---------- */
const stampAt = () => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 16).replace('T', ' ');   /* Dhaka time */

/* the bonus a referrer earns when their code is used. role = the CODE OWNER's role: 's' -> referral id 's', 't' -> id 't'. */
const bonusConfig = async role => {
  const key = role === 't' ? 't' : 's';
  const r = await SB.rest('admin_records?collection=eq.referral&id=eq.' + key + '&deleted_at=is.null&select=data&limit=1');
  if (r === null) throw fail(503, 'DB_ERROR');
  const d = r.length ? r[0].data : null;
  return { type: d && d.type === 'fixed' ? 'fixed' : 'pct', v: d && +d.v > 0 ? +d.v : 0 };
};
const calcBonus = (cfg, base) => { if (!cfg || !(cfg.v > 0) || !(base > 0)) return 0; const a = cfg.type === 'pct' ? base * cfg.v / 100 : cfg.v; return Math.max(0, Math.round(a)); };

/* a user's referral money = sum(earn) - sum(spend) - sum(payout). Students spend on courses; mentors cash out. */
const ledgerOf = async uid => {
  const empty = { earned: 0, spent: 0, paidout: 0, balance: 0 };
  if (!uid) return empty;
  const r = await SB.rest('admin_records?collection=eq.referral_earnings&deleted_at=is.null&data->>uid=eq.' + encodeURIComponent(uid) + '&select=data');
  if (r === null) throw fail(503, 'DB_ERROR');
  let earned = 0, spent = 0, paidout = 0;
  r.forEach(row => { const d = row.data || {}, a = +d.amount || 0; if (d.kind === 'earn') earned += a; else if (d.kind === 'spend') spent += a; else if (d.kind === 'payout') paidout += a; });
  return { earned, spent, paidout, balance: Math.max(0, earned - spent - paidout) };
};
const balanceOf = async uid => (await ledgerOf(uid)).balance;

/* write one ledger row. idKey is deterministic (earn_<txn> / spend_<txn> / payout_<id>) so a repeated call is a no-op (409). */
const addLedger = async (idKey, uid, role, kind, amount, order, note, actingUid) => {
  if (!uid || !(amount > 0)) return false;
  const data = { id: idKey, uid, role: role === 't' ? 't' : 's', kind, amount: Math.round(amount), order: String(order || '').slice(0, 60), at: stampAt() };
  if (note) data.note = String(note).slice(0, 200);
  const v = check('referral_earnings', data); if (!v.ok) throw fail(400, 'BAD_DATA');
  const r = await SB.write('POST', 'admin_records?select=version', Object.assign({ collection: 'referral_earnings', id: idKey, data: v.data }, stamp(actingUid || uid)));
  if (r.ok && r.rows.length) return true;
  if (r.status === 409) return false;   /* already recorded */
  throw fail(503, 'DB_ERROR');
};

/* store what a pending order needs for settlement (id = txn); eps/init writes it, eps/return reads it on SUCCESS */
const recordPending = async (txn, d) => {
  const row = { id: String(txn || '').slice(0, 80), buyer: d.buyer, bonus: Math.round(d.bonus || 0), wallet: Math.round(d.wallet || 0), order: String(d.order || '').slice(0, 60), at: stampAt() };
  if (!row.id || !row.buyer) return false;
  if (d.ref) row.ref = String(d.ref).slice(0, 40);
  if (d.ownerUid) row.ownerUid = d.ownerUid;
  if (d.ownerRole) row.ownerRole = d.ownerRole === 't' ? 't' : 's';
  if (d.coupon) row.coupon = String(d.coupon).slice(0, 40);
  const v = check('referral_pending', row); if (!v.ok) return false;
  const r = await SB.write('POST', 'admin_records?select=version', Object.assign({ collection: 'referral_pending', id: row.id, data: v.data }, stamp(d.buyer)));
  return !!(r.ok || r.status === 409);
};

/* called from eps/return when a payment SUCCEEDS: credit the referrer, and debit the buyer's wallet if they used it. Idempotent. */
const settle = async txn => {
  const key = String(txn || '').slice(0, 80); if (!key) return;
  /* affiliate partners (server/affiliate.js): count the commission for a partner's student. A problem there never stops the rest of the settlement. */
  let aff = false; try { aff = await require('./affiliate').onPaid(key); } catch (e) { console.error('affiliate commission failed', key, String(e.message || e)); }
  const r = await SB.rest('admin_records?collection=eq.referral_pending&id=eq.' + encodeURIComponent(key) + '&deleted_at=is.null&select=data&limit=1');
  if (r === null || !r.length) return;
  const p = r[0].data || {};
  /* an affiliate partner's student: the partner's commission is the only reward for this sale, so no referral bonus is paid on it */
  if (aff) p.bonus = 0;
  if (p.bonus > 0 && p.ownerUid) await addLedger('earn_' + key, p.ownerUid, p.ownerRole || 's', 'earn', p.bonus, p.order, 'referral', p.buyer);
  if (p.wallet > 0 && p.buyer) { const bal = await balanceOf(p.buyer); const spend = Math.min(Math.round(p.wallet), Math.round(bal)); if (spend > 0) await addLedger('spend_' + key, p.buyer, 's', 'spend', spend, p.order, 'wallet used', p.buyer); }
  /* count one use of the coupon this paid order used (once per order), so the coupon's max-uses limit works */
  if (p.coupon && !p.couponCounted) {
    const pk = 'admin_records?collection=eq.referral_pending&id=eq.' + encodeURIComponent(key);
    /* mark first (only one caller wins the flip), then add the use */
    const mark = await SB.write('PATCH', pk + '&data->>couponCounted=is.null&select=id', { data: Object.assign({}, p, { couponCounted: true }) });
    if (mark.ok && mark.rows.length) {
      const c = await SB.rest('admin_records?collection=eq.coupons&deleted_at=is.null&data->>code=eq.' + encodeURIComponent(p.coupon) + '&select=id,data,version&limit=1');
      if (c && c.length) { const d = Object.assign({}, c[0].data, { uses: (+c[0].data.uses || 0) + 1 }); await SB.write('PATCH', 'admin_records?collection=eq.coupons&id=eq.' + encodeURIComponent(c[0].id) + '&select=id', { data: d, version: (c[0].version || 1) + 1 }); }
    }
  }
};

/* a teacher's withdrawable referral balance = earned − already-requested cash-outs that are not rejected.
   Referral cash-out requests are tagged with a leading "[REF]" in their note so they don't mix with ordinary payouts. */
const REF_TAG = '[REF]';
const refBalanceTeacher = async tid => {
  const l = await ledgerOf(tid);
  const r = await SB.rest('admin_records?collection=eq.payout_requests&deleted_at=is.null&data->>tid=eq.' + encodeURIComponent(tid) + '&select=data');
  let held = 0;
  if (Array.isArray(r)) r.forEach(row => { const d = row.data || {}; if (typeof d.note === 'string' && d.note.indexOf(REF_TAG) === 0 && d.status !== 'rejected') held += +d.amount || 0; });
  return Math.max(0, l.earned - l.paidout - held);
};

module.exports = { hasBought, reservedOf, spendableOf, getOrCreateCode, codeOwner, discountConfig, validateForBuyer, discountFor, bonusConfig, calcBonus, ledgerOf, balanceOf, addLedger, recordPending, settle, refBalanceTeacher, REF_TAG, fail };
