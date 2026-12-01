/* The company's share of a sale: the default, the rate saved in Settings, and a rate set for one teacher. */
const path = require('path'), ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };

const TID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
let SETTINGS = null;      /* what admin Settings has saved, or null */
let FLAGS = null;         /* the rate set for this teacher in Teachers CRM, or null */
let SALES = 10000;
let PAYOUTS = [], REQS = [];

const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => true,
  rest: async p => {
    if (p.indexOf('collection=eq.settings') >= 0) return SETTINGS == null ? [] : [{ data: { id: 'general', share: SETTINGS } }];
    if (p.indexOf('collection=eq.teacher_flags') >= 0) return FLAGS == null ? [] : [{ data: { id: TID, share: FLAGS } }];
    if (p.indexOf('collection=eq.payouts') >= 0) return PAYOUTS.map(x => ({ data: x }));
    if (p.indexOf('collection=eq.payout_requests') >= 0) return REQS.map(x => ({ data: x }));
    if (p.indexOf('collection=eq.courses') >= 0) return [{ id: 'c1', data: { id: 'c1', teacher: TID, state: 'live', title: { en: 'Math' } } }];
    if (p.startsWith('orders?')) return [{ cid: 'c1', amount: SALES, user_id: 'stu', created_at: '2026-11-01T00:00:00Z' }];
    return [];
  },
  restPage: async () => ({ total: 0 }), write: async () => ({ ok: true }), patchRows: async () => ({ ok: true }),
  insertRow: async () => ({ ok: true, rows: [{ id: 'x' }] }), verifyUser: async () => null } };

const TCH = require(path.join(ROOT, 'server/teacher.js'));

(async () => {
  /* nothing saved anywhere: the default must apply, not a refusal */
  SETTINGS = null; FLAGS = null;
  let st = await TCH.myStats(TID);
  ok('with nothing saved the default 35% applies', st.sharePct === 35 && st.shareFrom === 'default', st && { p: st.sharePct, f: st.shareFrom });
  ok('so the teacher earns 65% of the sale', st.earned === 6500, st && st.earned);
  let e = null, pay = null;
  try { pay = await TCH.payableNow(TID); } catch (x) { e = x; }
  ok('and a payout is no longer refused with NO_SHARE', !e && pay === 6500, e ? e.code : pay);

  /* a rate saved in admin Settings wins over the default */
  SETTINGS = 20; FLAGS = null;
  st = await TCH.myStats(TID);
  ok('a rate saved in Settings is used', st.sharePct === 20 && st.shareFrom === 'settings', { p: st.sharePct, f: st.shareFrom });
  ok('and the teacher earns 80%', st.earned === 8000, st.earned);

  /* a rate set for this one teacher wins over Settings — it used to be saved and then ignored */
  SETTINGS = 20; FLAGS = 50;
  st = await TCH.myStats(TID);
  ok("a rate set for this teacher beats Settings", st.sharePct === 50 && st.shareFrom === 'teacher', { p: st.sharePct, f: st.shareFrom });
  ok('and it reaches what they may withdraw, not just the display', (await TCH.payableNow(TID)) === 5000, await TCH.payableNow(TID));

  /* 0% and 100% are both real answers, and must not be mistaken for "not set" */
  SETTINGS = null; FLAGS = 0;
  st = await TCH.myStats(TID);
  ok('0% for a teacher means they keep everything', st.sharePct === 0 && st.earned === 10000, { p: st.sharePct, e: st.earned });
  FLAGS = 100;
  st = await TCH.myStats(TID);
  ok('100% means they keep nothing, and it is not read as unset', st.sharePct === 100 && st.earned === 0, { p: st.sharePct, e: st.earned });

  /* rubbish in the record falls back instead of breaking the arithmetic */
  FLAGS = 'half'; SETTINGS = null;
  st = await TCH.myStats(TID);
  ok('a nonsense rate falls back to the default', st.sharePct === 35 && st.shareFrom === 'default', { p: st.sharePct, f: st.shareFrom });
  FLAGS = 150; SETTINGS = 30;
  st = await TCH.myStats(TID);
  ok('an out-of-range rate falls back to Settings', st.sharePct === 30 && st.shareFrom === 'settings', { p: st.sharePct, f: st.shareFrom });
  FLAGS = null; SETTINGS = null;

  /* what has been paid and what is waiting both come off the payable balance */
  PAYOUTS = [{ tid: TID, amount: 2000 }];
  REQS = [{ tid: TID, amount: 1000, status: 'pending' }];
  ok('money already paid and requests waiting are deducted', (await TCH.payableNow(TID)) === 6500 - 2000 - 1000, await TCH.payableNow(TID));
  REQS = [{ tid: TID, amount: 1000, status: 'pending', note: '[REF] referral cash-out' }];
  ok('a referral cash-out is not deducted from course earnings', (await TCH.payableNow(TID)) === 6500 - 2000, await TCH.payableNow(TID));

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL (threw) ' + (e.stack || e.message)); process.exit(1); });
