/* Affiliate managers (server/affiliate.js, "AFFILIATE MANAGERS"): a manager is an approved partner whom an admin promoted.
   Checked here: promoting and taking it back, the manager code and link, a new partner landing under the manager (code in the
   application, or put there by the admin), the manager's commission (rate, first paid order only, only after the partner came under
   the manager, refunds), what a manager may and may not see, what a partner sees of their manager, and recording payments. */
const path = require('path'), ROOT = path.join(__dirname, '..');
process.chdir(ROOT);
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const id = n => String(n).repeat(8) + '-' + String(n).repeat(4) + '-4' + String(n).repeat(3) + '-8' + String(n).repeat(3) + '-' + String(n).repeat(12);
const MG = id(1), P1 = id(2), P2 = id(3), P3 = id(4), S1 = id(5), S2 = id(6), S3 = id(7), S4 = id(8), ADM = id(9), MG2 = id(0);
const ORD = [], ROWS = [], ROLE = { [ADM]: 'admin' };
[MG, P1, P2, P3, S1, S2, S3, S4, MG2].forEach(x => { ROLE[x] = 'student'; });
const parse = p => { const [, qs] = p.split('?'); const o = []; (qs || '').split('&').forEach(x => { const i = x.indexOf('='); if (i > 0) o.push([decodeURIComponent(x.slice(0, i)), decodeURIComponent(x.slice(i + 1))]); }); return o; };
const match = (r, q) => q.every(([k, v]) => k === 'collection' ? v === 'eq.' + r.collection : k === 'id' ? v === 'eq.' + r.id : k.startsWith('data->>') ? String(r.data[k.slice(7)]) === v.slice(3) : true);
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => true,
  rest: async p => {
    const uid = (/(?:user_)?id=eq\.([^&]+)/.exec(p) || [])[1];
    if (p.startsWith('profiles?')) return ROLE[uid] ? [{ role: ROLE[uid] }] : [];
    if (p.startsWith('teacher_applications?')) return [];
    if (p.startsWith('orders?txn=eq.')) { const t = decodeURIComponent((/txn=eq\.([^&]+)/.exec(p) || [])[1]); return ORD.filter(x => x.txn === t); }
    if (p.startsWith('orders?') && /txn=neq\./.test(p)) { const t = decodeURIComponent((/txn=neq\.([^&]+)/.exec(p) || [])[1]); return ORD.filter(x => x.user_id === uid && x.txn !== t && ['SUCCESS', 'REFUNDED'].includes(x.status) && x.amount > 0); }
    if (p.startsWith('orders?')) return [];
    if (p.startsWith('admin_records?')) { const q = parse(p); return ROWS.filter(r => match(r, q)).map(r => ({ id: r.id, data: r.data, version: r.version })); }
    return [];
  },
  write: async (m, p, body) => {
    if (m === 'POST' && ROWS.some(r => r.collection === body.collection && r.id === body.id)) return { ok: false, status: 409, rows: [] };
    if (m === 'POST') { ROWS.push({ collection: body.collection, id: body.id, data: body.data, version: 1 }); return { ok: true, status: 201, rows: [{ version: 1 }] }; }
    const q = parse(p), r = ROWS.find(x => match(x, q.filter(([k]) => k !== 'version'))); const vq = q.find(([k]) => k === 'version');
    if (!r || (vq && vq[1] !== 'eq.' + r.version)) return { ok: true, status: 200, rows: [] };
    r.data = body.data; r.version = body.version; return { ok: true, status: 200, rows: [{ version: r.version }] };
  },
  patchRows: async (p, patch) => { const uid = (/id=eq\.([^&]+)/.exec(p) || [])[1], from = (/role=eq\.([a-z]+)/.exec(p) || [])[1]; if (ROLE[uid] === from) ROLE[uid] = patch.role; return true; },
  signUpload: async (b, pth) => 'https://up.example/' + pth, signDownload: async (b, pth) => 'https://dl.example/' + pth,
} };
const MAILS = [];
process.env.RESEND_API_KEY = 'test'; process.env.ADMIN_NOTIFY = 'boss@chaatro.com';
const tfPath = require.resolve(path.join(ROOT, 'api/_fetch.js'));
require.cache[tfPath] = { id: tfPath, filename: tfPath, loaded: true, exports: { timedFetch: async (u, o) => { const b = JSON.parse(o.body); MAILS.push({ to: b.to[0], subject: b.subject, html: b.html }); return { ok: true, text: async () => '' }; } } };
const AF = require(path.join(ROOT, 'server/affiliate.js'));
const NAMES = { [MG]: 'Mina Manager', [P1]: 'Parvez One', [P2]: 'Poly Two', [P3]: 'Pintu Three', [MG2]: 'Second Manager' };
const user = uid => ({ id: uid, email: (NAMES[uid] || 'x').split(' ')[0].toLowerCase() + '@x.com', name: NAMES[uid], avatar: 'https://lh3.example/' + uid.slice(0, 2) + '.jpg' });
const form = (uid, o) => Object.assign({ name: NAMES[uid], phone: '0171234567' + uid[0], area: 'Rajshahi', payMethod: 'bkash', payNumber: '0181234567' + uid[0], nid: '123456789' + uid[0], agree: true }, o || {});
const files = [{ key: 'nidFront', name: 'f.jpg', size: 2000 }, { key: 'nidBack', name: 'b.jpg', size: 2000 }];
const code = async f => { try { await f(); return 'OK'; } catch (e) { return e.code || String(e); } };
const rowOf = uid => ROWS.find(r => r.collection === 'affiliates' && r.id === uid).data;
const col = c => ROWS.filter(r => r.collection === c).map(r => r.data);
let T0 = Date.parse('2026-12-01T00:00:00Z');
const order = (txn, uid, amount, minutes) => { ORD.push({ txn, user_id: uid, amount, status: 'SUCCESS', cid: 'c1', product: 'Physics batch', customer_name: 'Stu', created_at: new Date(Date.now() + (minutes || 0) * 60000).toISOString() }); };
const student = async (uid, partnerCode, name) => AF.tag({ id: uid, name }, 'student', partnerCode, name);

(async () => {
  /* ---- everyone starts as a partner ---- */
  await AF.apply(user(MG), 'student', form(MG), files); await AF.decide(MG, 'approve', '', ADM);
  ok('settings: the default manager commission is 2.5%, the partner default stays 5%', (await AF.settings()).mrate === 2.5 && (await AF.settings()).rate === 5, await AF.settings());
  ok('an approved partner is not a manager by default', rowOf(MG).manager !== true && (await code(() => AF.mgrDash(MG))) === 'NOT_MANAGER');
  ok('a partner sees no manager and is not shown the manager tab', (d => d.manager === false && d.myManager === null)(await AF.dash(MG)));

  /* ---- promoting ---- */
  await AF.apply(user(P3), 'student', form(P3), files);
  ok('a waiting applicant cannot be promoted', (await code(() => AF.promote(P3, true, ADM))) === 'NOT_APPROVED');
  ok('an unknown account cannot be promoted', (await code(() => AF.promote(id(3) + 'x', true, ADM))) === 'NOT_FOUND');
  const m0 = MAILS.length, pr = await AF.promote(MG, true, ADM);
  const MC = pr.mcode;
  ok('promoting gives a manager code (MG + 6) and keeps the partner code', pr.manager === true && /^MG[A-HJ-NP-Z2-9]{6}$/.test(MC) && pr.code === rowOf(MG).code && /^[A-HJ-NP-Z2-9]{7}$/.test(pr.code), pr);
  ok('the new manager is told by e-mail, with the code', MAILS.length === m0 + 1 && /affiliate manager/.test(MAILS[m0].subject) && MAILS[m0].html.includes(MC) && MAILS[m0].to === user(MG).email, MAILS.slice(m0));
  ok('promoting again changes nothing and sends nothing', (await AF.promote(MG, true, ADM)).mcode === MC && MAILS.length === m0 + 1);
  ok('the account is still an affiliate account: no new role', ROLE[MG] === 'affiliate');
  ok('the manager\'s own partner page says so', (await AF.dash(MG)).manager === true);
  ok('the code is found for the application form: name and area only', JSON.stringify(await AF.managerPublic(MC.toLowerCase())) === JSON.stringify({ name: 'Mina Manager', area: 'Rajshahi' }) && (await AF.managerPublic('MGZZZZZZ')) === null && (await AF.managerPublic(rowOf(MG).code)) === null);

  /* ---- a new partner comes under the manager ---- */
  ok('a wrong manager code in the application is refused, nothing saved', (await code(() => AF.apply(user(P1), 'student', form(P1, { mcode: 'MGZZZZZZ' }), files))) === 'BAD_MGR_CODE' && !ROWS.some(r => r.id === P1));
  ok('a partner code is not a manager code', (await code(() => AF.apply(user(P1), 'student', form(P1, { mcode: rowOf(MG).code }), files))) === 'BAD_MGR_CODE');
  await AF.apply(user(P1), 'student', form(P1, { mcode: ' ' + MC.toLowerCase() + ' ' }), files);
  ok('with the manager\'s code the applicant is that manager\'s partner from the start', rowOf(P1).mgr === MG && !!rowOf(P1).mgrAt && rowOf(P1).status === 'pending', rowOf(P1));
  await AF.apply(user(P2), 'student', form(P2), files);
  ok('without a code the applicant has no manager', rowOf(P2).mgr === '');
  let md = await AF.mgrDash(MG);
  ok('the manager sees the waiting applicant with name, phone, e-mail, area and status', md.partners.length === 1 && md.partners[0].name === 'Parvez One' && md.partners[0].phone === form(P1).phone && md.partners[0].email === 'parvez@x.com' && md.partners[0].area === 'Rajshahi' && md.partners[0].status === 'pending' && md.totals.pending === 1, md.partners);
  await AF.decide(P1, 'approve', '', ADM); await AF.decide(P2, 'approve', '', ADM);
  ok('approving keeps the manager', rowOf(P1).mgr === MG && rowOf(P1).status === 'approved');

  /* ---- the admin moves partners ---- */
  ok('a partner cannot be put under a non-manager', (await code(() => AF.setManager(P2, P1, ADM))) === 'NOT_MANAGER');
  ok('nobody is their own manager', (await code(() => AF.setManager(MG, MG, ADM))) === 'SELF');
  ok('a manager cannot be put under a manager (one level)', await (async () => { await AF.apply(user(MG2), 'student', form(MG2), files); await AF.decide(MG2, 'approve', '', ADM); await AF.promote(MG2, true, ADM); return (await code(() => AF.setManager(MG2, MG, ADM))) === 'IS_MANAGER'; })());

  /* ---- commission ---- */
  const C1 = rowOf(P1).code, C2 = rowOf(P2).code, CM = rowOf(MG).code;
  await student(S1, C1, 'Sadia'); await student(S2, C2, 'Sakib'); await student(S3, CM, 'Shanto'); await student(S4, C1, 'Shuvo');
  order('t1', S1, 4000, 1); await AF.onPaid('t1');
  let me = col('affiliate_mgr_earnings'), pe = col('affiliate_earnings');
  ok('a sale by the manager\'s partner: the partner gets 5%, the manager 2.5% of what was paid', pe.length === 1 && pe[0].commission === 200 && me.length === 1 && me[0].mgr === MG && me[0].aff === P1 && me[0].amount === 4000 && me[0].rate === 2.5 && me[0].commission === 100 && me[0].affName === 'Parvez One', me);
  ok('the partner\'s commission is not reduced by the manager\'s', (await AF.dash(P1)).commission === 200);
  await AF.onPaid('t1');
  ok('the same payment told twice is counted once', col('affiliate_mgr_earnings').length === 1 && col('affiliate_earnings').length === 1);
  order('t1b', S1, 3000, 5); await AF.onPaid('t1b');
  ok('the student\'s second payment earns nobody anything', col('affiliate_mgr_earnings').length === 1 && col('affiliate_earnings').length === 1);
  order('t2', S2, 2000, -60); await AF.onPaid('t2');   /* paid an hour ago */
  ok('a partner with no manager: partner commission only', col('affiliate_earnings').length === 2 && col('affiliate_mgr_earnings').length === 1);
  order('t3', S3, 6000, 3); await AF.onPaid('t3');
  ok('the manager\'s own student: the partner commission only, no manager commission on top', (e => e.length === 3 && e.find(x => x.aff === MG).commission === 300)(col('affiliate_earnings')) && col('affiliate_mgr_earnings').length === 1);

  /* put P2 under the manager now: only sales from now on count */
  await AF.setManager(P2, MG, ADM);
  ok('the admin can put an existing partner under a manager', rowOf(P2).mgr === MG && !!rowOf(P2).mgrAt);
  await AF.onPaid('t2');
  ok('a sale made BEFORE the partner came under the manager earns the manager nothing, even when told again', col('affiliate_mgr_earnings').length === 1);
  await AF.setMrate(MG, 4, ADM);
  order('t4', S4, 1000, 10); await AF.onPaid('t4');
  me = col('affiliate_mgr_earnings');
  ok('the manager\'s own rate (4%) is used for later sales; earlier ones keep their rate', me.length === 2 && me[1].rate === 4 && me[1].commission === 40 && me[0].rate === 2.5, me);
  ok('a rate above 50 is refused', (await code(() => AF.setMrate(MG, 60, ADM))) === 'BAD_RATE');
  await AF.setMrate(MG, '', ADM);
  ok('an empty rate goes back to the default', rowOf(MG).mrate === null && (await AF.mgrDash(MG)).mrate === 2.5);

  /* refund */
  await AF.onRefund('t1', 2000);
  me = col('affiliate_mgr_earnings');
  ok('a half refund halves both commissions', col('affiliate_earnings').find(e => e.txn === 't1').commission === 100 && me[0].commission === 50 && me[0].refunded === 2000, me[0]);
  await AF.onRefund('t1', 4000);
  ok('a full refund takes both back completely', col('affiliate_earnings').find(e => e.txn === 't1').commission === 0 && col('affiliate_mgr_earnings')[0].commission === 0);
  await AF.onRefund('t1', 0);
  ok('(the refund is undone for the rest of the test)', col('affiliate_mgr_earnings')[0].commission === 100);

  /* ---- what the manager sees ---- */
  md = await AF.mgrDash(MG);
  const j = JSON.stringify(md);
  ok('the manager page: code, rate, two partners, totals', md.mcode === MC && md.mrate === 2.5 && md.partners.length === 2 && md.totals.partners === 2 && md.totals.approved === 2 && md.totals.active === 2 && md.totals.students === 3 && md.totals.buyers === 3 && md.totals.sales === 7000, md.totals);
  ok('each partner: students, buyers, sales, the partner\'s earnings and the manager\'s commission from them', (p => p.students === 2 && p.buyers === 2 && p.sales === 5000 && p.commission === 250 && p.mine === 140)(md.partners.find(p => p.name === 'Parvez One')) && md.partners.find(p => p.name === 'Poly Two').mine === 0, md.partners.map(p => [p.name, p.students, p.buyers, p.sales, p.commission, p.mine]));
  ok('a partner\'s earnings history is by course, with dates', md.partners.find(p => p.name === 'Parvez One').earnings.length === 2 && md.partners[0].earnings.every(e => e.product === 'Physics batch' && e.at && e.amount > 0));
  ok('the manager\'s commission list names the partner, never the student', md.earnings.length === 2 && md.earnings.every(e => e.partner === 'Parvez One') && md.balance.earned === 140 && md.balance.paid === 0 && md.balance.available === 140, md.balance);
  ok('NEVER shown to a manager: NID numbers, NID files, partners\' payout numbers, account ids, students\' names', !j.includes(form(P1).nid) && !j.includes(form(P2).nid) && !/affiliate\/CHT-A/.test(j) && !j.includes(form(P1).payNumber) && !j.includes(form(P2).payNumber) && !j.includes(P1) && !j.includes(S1) && !/Sadia|Sakib|Shuvo|Shanto/.test(j), j.slice(0, 300));
  ok('the manager does see their own payout number (where they are paid)', md.payNumber === form(MG).payNumber);
  ok('another manager sees none of these partners', (await AF.mgrDash(MG2)).partners.length === 0);
  ok('an ordinary partner cannot open a manager page', (await code(() => AF.mgrDash(P1))) === 'NOT_MANAGER');

  /* ---- what the partner sees of the manager ---- */
  const pd = await AF.dash(P1);
  ok('the partner sees the manager\'s name, e-mail, phone and picture, nothing else', JSON.stringify(pd.myManager) === JSON.stringify({ name: 'Mina Manager', email: 'mina@x.com', phone: form(MG).phone, avatar: user(MG).avatar }), pd.myManager);
  ok('the partner\'s own page says nothing of the manager\'s NID or payout number', !JSON.stringify(pd).includes(form(MG).nid) && !JSON.stringify(pd).includes(form(MG).payNumber));

  /* ---- payments ---- */
  ok('a manager payment needs a transfer reference', (await code(() => AF.payDirect('manager', MG, 100, '', ADM))) === 'REF_REQUIRED');
  ok('never more than is owed to the manager', (await code(() => AF.payDirect('manager', MG, 141, 'TX1', ADM))) === 'OVER_BALANCE');
  ok('a zero or bad amount is refused', (await code(() => AF.payDirect('manager', MG, 0, 'TX1', ADM))) === 'BAD_AMOUNT' && (await code(() => AF.payDirect('manager', MG, 'abc', 'TX1', ADM))) === 'BAD_AMOUNT');
  const m1 = MAILS.length, pay = await AF.payDirect('manager', MG, 100, 'BKASH TX 9A7', ADM);
  ok('a manager payment is recorded with amount, reference and where it was sent', pay.kind === 'manager' && pay.amount === 100 && pay.ref === 'BKASH TX 9A7' && pay.payNumber === form(MG).payNumber && pay.status === 'paid', pay);
  ok('the manager is told by e-mail', MAILS.length === m1 + 1 && /manager commission/i.test(MAILS[m1].subject) && MAILS[m1].to === 'mina@x.com' && /BKASH TX 9A7/.test(MAILS[m1].html));
  md = await AF.mgrDash(MG);
  ok('the manager sees: commission 140, paid 100 on a date, 40 still due', md.balance.earned === 140 && md.balance.paid === 100 && md.balance.available === 40 && md.payouts.length === 1 && md.payouts[0].amount === 100 && md.payouts[0].ref === 'BKASH TX 9A7' && !!md.payouts[0].at, md.balance);
  ok('the rest can be paid, and then nothing more', (await code(() => AF.payDirect('manager', MG, 40, 'TX2', ADM))) === 'OK' && (await code(() => AF.payDirect('manager', MG, 1, 'TX3', ADM))) === 'OVER_BALANCE');
  ok('a manager payment does not touch the same person\'s PARTNER balance', (b => b.earned === 300 && b.paid === 0 && b.available === 300)((await AF.dash(MG)).balance), (await AF.dash(MG)).balance);
  /* partner commission paid by the admin directly */
  ok('a partner payment: never more than owed', (await code(() => AF.payDirect('partner', P1, 251, 'TXP', ADM))) === 'OVER_BALANCE', await code(() => AF.payDirect('partner', P1, 251, 'TXP', ADM)));
  const pp = await AF.payDirect('partner', P1, 200, 'NAGAD 55', ADM);
  ok('a partner payment started by the admin is recorded as paid', pp.kind === 'partner' && pp.status === 'paid' && (await AF.dash(P1)).balance.paid === 200 && (await AF.dash(P1)).balance.available === 50, pp);
  ok('…and the partner sees it in their own withdrawal history', (h => h.length === 1 && h[0].status === 'paid' && h[0].ref === 'NAGAD 55')((await AF.dash(P1)).payouts));
  ok('…and it does not use up the partner\'s own once-a-month request', !col('affiliate_payouts').some(p => p.month));
  ok('an unknown kind is refused', (await code(() => AF.payDirect('bonus', P1, 1, 'TXX', ADM))) === 'BAD_REQUEST');
  /* a waiting request must be decided first */
  ROWS.push({ collection: 'affiliate_payouts', id: 'po_wait', version: 1, data: { id: 'po_wait', aff: P2, name: 'Poly Two', amount: 50, status: 'pending', month: '2026-12', at: new Date().toISOString(), payMethod: 'bkash', payNumber: 'x' } });
  ok('a partner with a waiting request is paid through that request, not twice', (await code(() => AF.payDirect('partner', P2, 10, 'TXY', ADM))) === 'PENDING_EXISTS');

  /* ---- the admin's lists ---- */
  const L = await AF.adminListFull(), lm = L.rows.find(r => r.id === MG), lp = L.rows.find(r => r.id === P1);
  ok('admin list: the manager row has the code, the team figures and the manager balance', lm.manager === true && lm.mcode === MC && lm.team.partners === 2 && lm.team.approved === 2 && lm.team.sales === 7000 && lm.mbalance.earned === 140 && lm.mbalance.paid === 140 && lm.mbalance.available === 0, lm.team);
  ok('admin list: a partner row names its manager', lp.mgr === MG && lp.mgrName === 'Mina Manager' && lp.manager === false && lp.mcode === '');
  ok('admin list: manager payments and what is owed to managers', L.mpayouts.length === 2 && L.mpayouts.every(p => p.name === 'Mina Manager') && L.mowed.earned === 140 && L.mowed.paid === 140 && L.settings.mrate === 2.5, L.mowed);
  const AD = await AF.adminDetail(MG);
  ok('admin detail of a manager: the team with account ids, earnings, payments', AD.asManager && AD.asManager.partners.length === 2 && AD.asManager.partners.every(p => p.id) && AD.asManager.earnings.length === 2 && AD.asManager.payouts.length === 2 && AD.partner.effMrate === 2.5);
  ok('admin detail of an ordinary partner: no manager part, the manager\'s name', (d => d.asManager === null && d.partner.mgrName === 'Mina Manager')(await AF.adminDetail(P1)));
  ok('settings: the default manager commission can be changed and is kept with the others', (s => s.mrate === 3 && s.rate === 5 && s.minPayout === 200)(await AF.saveSettings({ rate: 5, mrate: 3, minPayout: 200, payDays: 7 }, ADM)) && (await AF.saveSettings({ rate: 5, minPayout: 200 }, ADM)).mrate === 3);
  ok('…a bad default is refused', (await code(() => AF.saveSettings({ rate: 5, mrate: 80, minPayout: 200 }, ADM))) === 'BAD_RATE');

  /* ---- taking it back ---- */
  await AF.promote(MG, false, ADM);
  ok('an ordinary partner again: no manager page, the code stops working, partners no longer see a manager', rowOf(MG).manager === false && (await code(() => AF.mgrDash(MG))) === 'NOT_MANAGER' && (await AF.managerPublic(MC)) === null && (await AF.dash(P1)).myManager === null && (await AF.dash(MG)).manager === false);
  ok('…the application form refuses the old code', (await code(() => AF.apply(user(P3), 'student', form(P3, { mcode: MC }), files))) !== 'OK');
  const S5 = id(5).replace(/5/, 'a'); ROLE[S5] = 'student'; await student(S5, C1, 'Late'); order('t9', S5, 1000, 20); await AF.onPaid('t9');
  ok('…no new manager commission, the partner still earns', col('affiliate_mgr_earnings').length === 2 && col('affiliate_earnings').some(e => e.txn === 't9'));
  ok('…what was earned and paid stays on record', (await AF.adminDetail(MG)).asManager.earnings.length === 2);
  const again = await AF.promote(MG, true, ADM);
  ok('promoted again: the same code, the same partners', again.mcode === MC && (await AF.mgrDash(MG)).partners.length === 2);
  await AF.decide(MG, 'reject', 'left the programme', ADM);
  ok('a manager whose partnership is ended is no manager: no page, no commission, no card', (await code(() => AF.mgrDash(MG))) !== 'OK' && (await AF.dash(P1)).myManager === null && AF.isManager(rowOf(MG)) === false);

  /* ---- the wiring ---- */
  const fs = require('fs'), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
  ok('admin ops: promote, mgr, mrate, pay; still super and accounts only; refused in "View as"', ["'promote'", "'mgr'", "'mrate'", "'pay'"].every(x => rd('server/admin/affiliates.js').includes('b.op === ' + x)) && /\['super', 'accounts'\]/.test(rd('server/admin/affiliates.js')) && rd('server/admin/affiliates.js').indexOf('VIEW_ONLY') < rd('server/admin/affiliates.js').indexOf("b.op === 'promote'"));
  ok('the manager page is served to affiliate accounts only', /req\.query\.affmgr[\s\S]{0,140}w\.role !== 'affiliate'[\s\S]{0,200}mgrDash\(w\.user\.id\)/.test(rd('api/me.js')));
  ok('no promotion from the public side: no form type and no /api/me operation promotes', !/promote/.test(rd('api/forms.js')) && !/promote|setManager|payDirect/.test(rd('api/me.js')));
  ok('the manager\'s e-mails do not use the old word for a mentor', !/teacher/i.test((rd('server/mail.js').match(/promoted: \{[\s\S]*?mgrPaid: \{[\s\S]*?\},\n/) || [''])[0]));
  ok('still at most 12 serverless functions', (() => { const walk = d => fs.readdirSync(d, { withFileTypes: true }).reduce((a, e) => a + (e.isDirectory() ? walk(path.join(d, e.name)) : (/^_/.test(e.name) || !/\.js$/.test(e.name) ? 0 : 1)), 0); return walk(path.join(ROOT, 'api')); })() <= 12);

  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
