/* Referral codes. Every signed-in student and teacher gets ONE shareable code, stored in admin_records
   collection "referral_codes" (id = the code). get-or-create is idempotent: the same user always gets the
   same code back. codeOwner(code) looks up who a code belongs to (used later when a code is redeemed). */
const SB = require('./_sb');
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

/* validate a code for a buyer: it must exist and NOT be the buyer's own (no self-referral). Returns the discount config too. */
const validateForBuyer = async (code, buyerUid) => {
  const owner = await codeOwner(code);
  const disc = await discountConfig();
  const valid = !!(owner && owner.uid && owner.uid !== buyerUid && disc.v > 0);
  return { valid, owner: valid ? owner : null, disc };
};

/* the taka discount to subtract from `base` for a valid referral on this purchase (0 if invalid or no config). */
const discountFor = async (code, buyerUid, base) => {
  if (!(base > 0)) return { amount: 0, owner: null };
  const { valid, owner, disc } = await validateForBuyer(code, buyerUid);
  if (!valid) return { amount: 0, owner: null };
  const amt = disc.type === 'pct' ? Math.round(base * disc.v / 100) : Math.min(disc.v, base);
  return { amount: Math.max(0, Math.min(base, amt)), owner };
};

module.exports = { getOrCreateCode, codeOwner, discountConfig, validateForBuyer, discountFor, fail };
