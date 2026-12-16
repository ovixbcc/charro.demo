/* Affiliate partners, step 1: who may apply, what the form must carry, what the applicant may see, the admin's decision, the role change,
   one partner's own commission and the settings. */
const path = require('path'), ROOT = path.join(__dirname, '..');
process.chdir(ROOT);
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const U1 = '11111111-1111-4111-8111-111111111111', U2 = '22222222-2222-4222-8222-222222222222', U3 = '33333333-3333-4333-8333-333333333333', ADM = '99999999-9999-4999-8999-999999999999';

const ORD = [];
const ROWS = [], ROLE = { [U1]: 'student', [U2]: 'student', [U3]: 'student', [ADM]: 'admin' }, APPS = {}, ORDERS = {};
let SQL_DONE = true;
const parse = p => { const [, qs] = p.split('?'); const o = []; (qs || '').split('&').forEach(x => { const i = x.indexOf('='); if (i > 0) o.push([decodeURIComponent(x.slice(0, i)), decodeURIComponent(x.slice(i + 1))]); }); return o; };
const match = (r, q) => q.every(([k, v]) => k === 'collection' ? v === 'eq.' + r.collection : k === 'id' ? v === 'eq.' + r.id : k.startsWith('data->>') ? String(r.data[k.slice(7)]) === v.slice(3) : true);
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => true,
  rest: async p => {
    const id = (/(?:user_)?id=eq\.([^&]+)/.exec(p) || [])[1];
    if (p.startsWith('profiles?')) return ROLE[id] ? [{ role: ROLE[id] }] : [];
    if (p.startsWith('teacher_applications?')) return (APPS[id] || []).map(s => ({ review_status: s }));
    if (p.startsWith('orders?txn=eq.')) { const t = decodeURIComponent((/txn=eq\.([^&]+)/.exec(p) || [])[1]); return ORD.filter(x => x.txn === t); }
    if (p.startsWith('orders?') && /txn=neq\./.test(p)) { const t = decodeURIComponent((/txn=neq\.([^&]+)/.exec(p) || [])[1]); return ORD.filter(x => x.user_id === id && x.txn !== t && ['SUCCESS', 'REFUNDED'].includes(x.status) && x.amount > 0); }
    if (p.startsWith('orders?')) return ORDERS[id] ? [{ txn: 't1' }] : [];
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
  patchRows: async (p, patch) => { const id = (/id=eq\.([^&]+)/.exec(p) || [])[1], from = (/role=eq\.([a-z]+)/.exec(p) || [])[1]; if (patch.role === 'affiliate' && !SQL_DONE) return false; if (ROLE[id] === from) ROLE[id] = patch.role; return true; },
  signUpload: async (b, pth) => 'https://up.example/' + pth,
  signDownload: async (b, pth) => 'https://dl.example/' + pth,
} };
const MAILS = [];
const mailPath = require.resolve(path.join(ROOT, 'server/mail.js'));
process.env.RESEND_API_KEY = 'test'; process.env.ADMIN_NOTIFY = 'boss@chaatro.com';
const tfPath = require.resolve(path.join(ROOT, 'api/_fetch.js'));
require.cache[tfPath] = { id: tfPath, filename: tfPath, loaded: true, exports: { timedFetch: async (u, o) => { const b = JSON.parse(o.body); MAILS.push({ to: b.to[0], subject: b.subject, html: b.html }); return { ok: true, text: async () => '' }; } } };
const AF = require(path.join(ROOT, 'server/affiliate.js'));
const user = (id, avatar) => ({ id, email: id.slice(0, 4) + '@x.com', name: 'Karim Uddin', avatar: avatar === undefined ? 'https://lh3.example/p.jpg' : avatar });
const form = o => Object.assign({ name: 'Karim Uddin', phone: '01712345678', area: 'Rajshahi', payMethod: 'bkash', payNumber: '01712345678', nid: '1234567890', agree: true }, o || {});
const files = (...k) => k.map(x => ({ key: x, name: x + '.jpg', size: 2000 }));
const code = async f => { try { await f(); return 'OK'; } catch (e) { return e.code || String(e); } };

(async () => {
  /* ---- who may apply ---- */
  ok('a plain account may apply', (await AF.blocked(U1, 'student')) === '');
  ok('a mentor account may not', (await AF.blocked(U1, 'teacher')) === 'ROLE_CANNOT_APPLY');
  ok('an admin account may not', (await AF.blocked(ADM, 'admin')) === 'ROLE_CANNOT_APPLY');
  APPS[U3] = ['pending']; ok('someone who applied to be a mentor may not', (await AF.blocked(U3, 'student')) === 'MENTOR_CANNOT_APPLY'); APPS[U3] = ['rejected'];
  ok('a rejected mentor applicant may', (await AF.blocked(U3, 'student')) === '');
  ORDERS[U3] = true; ok('an account that bought a course may not', (await AF.blocked(U3, 'student')) === 'STUDENT_CANNOT_APPLY');

  /* ---- the form ---- */
  ok('a short name is refused', (await code(() => AF.apply(user(U1), 'student', form({ name: 'K' }), files('nidFront', 'nidBack')))) === 'INVALID');
  ok('a bad phone is refused', (await code(() => AF.apply(user(U1), 'student', form({ phone: '12345' }), files('nidFront', 'nidBack')))) === 'INVALID');
  ok('a bad NID number is refused', (await code(() => AF.apply(user(U1), 'student', form({ nid: '12345' }), files('nidFront', 'nidBack')))) === 'BAD_NID');
  ok('13 and 17 digit NID numbers are fine', /^(OK|FILES_REQUIRED)$/.test(await code(() => AF.apply(user(U1), 'student', form({ nid: '1990123456789' }), []))));
  ok('both NID pictures are required', (await code(() => AF.apply(user(U1), 'student', form(), files('nidFront')))) === 'FILES_REQUIRED');
  ok('an unknown payment method is refused', (await code(() => AF.apply(user(U1), 'student', form({ payMethod: 'paypal' }), files('nidFront', 'nidBack')))) === 'INVALID');
  ok('the terms must be accepted', (await code(() => AF.apply(user(U1), 'student', form({ agree: false }), files('nidFront', 'nidBack')))) === 'MUST_AGREE');
  ok('a PDF is not a picture', (await code(() => AF.apply(user(U1), 'student', form(), [{ key: 'nidFront', name: 'a.pdf', size: 10 }, { key: 'nidBack', name: 'b.jpg', size: 10 }]))) === 'BAD_FILE');
  ok('no Google picture: the applicant must upload a photo', (await code(() => AF.apply(user(U1, ''), 'student', form(), files('nidFront', 'nidBack')))) === 'PHOTO_REQUIRED');
  ok('nothing was saved by the refused tries', ROWS.length === 0, ROWS.length);
  const a1 = await AF.apply(user(U1), 'student', form(), files('nidFront', 'nidBack'));
  ok('a good application is saved with a reference and two upload addresses', /^CHT-A-\d{5}$/.test(a1.ref) && a1.uploads.length === 2 && a1.uploads.every(u => /^https:\/\/up\.example\/affiliate\/CHT-A-\d{5}\/nid(Front|Back)\.jpg$/.test(u.url)), a1);
  ok('the e-mail comes from the account, not the form', ROWS[0].data.email === user(U1).email && ROWS[0].data.status === 'pending');
  ok('a second application while one waits is refused', (await code(() => AF.apply(user(U1), 'student', form(), files('nidFront', 'nidBack')))) === 'ALREADY_APPLIED');
  ok('with no Google picture and a photo, the application goes through', (await code(() => AF.apply(user(U2, ''), 'student', form({ phone: '01812345678' }), files('nidFront', 'nidBack', 'photo')))) === 'OK');

  /* ---- what the applicant sees ---- */
  const m1 = await AF.mine(U1);
  ok('the applicant sees the state only: no NID number, no files', m1.status === 'pending' && !('nid' in m1) && !('files' in m1) && !JSON.stringify(m1).includes('1234567890'), m1);
  ok('someone who never applied: none', (await AF.mine(U3)).status === 'none');
  ok('an applicant counts as a partner (kept away from the mentor form)', (await AF.isPartner(U1)) === true && (await AF.isPartner(U3)) === false);

  /* ---- the admin ---- */
  let L = await AF.adminList();
  ok('the admin list has both, with the default 5% and 200 taka', L.rows.length === 2 && L.settings.rate === 5 && L.settings.minPayout === 200 && L.rows.every(r => r.effRate === 5 && r.rate === null), L);
  ok('the admin sees the NID number and which files exist', L.rows.some(r => r.nid === '1234567890' && r.files.includes('nidFront') && r.files.includes('nidBack')));
  ok('the admin gets a short link to a file', /^https:\/\/dl\.example\/affiliate\/CHT-A-\d{5}\/nidFront\.jpg$/.test(await AF.fileUrl(U1, 'nidFront')));
  ok('a file that was not uploaded is not found', (await code(() => AF.fileUrl(U1, 'photo'))) === 'NOT_FOUND');
  ok('a rejection needs a reason', (await code(() => AF.decide(U2, 'reject', '', ADM))) === 'REASON_REQUIRED');
  const rj = await AF.decide(U2, 'reject', 'NID picture is not readable', ADM);
  ok('rejected: the account stays a plain account and sees the reason', rj.status === 'rejected' && ROLE[U2] === 'student' && (await AF.mine(U2)).reason === 'NID picture is not readable');
  ok('after a rejection the person may apply again', (await code(() => AF.apply(user(U2, ''), 'student', form({ phone: '01812345678' }), files('nidFront', 'nidBack', 'photo')))) === 'OK');

  SQL_DONE = false;
  ok('before the SQL is run, approval says so and changes nothing', (await code(() => AF.decide(U1, 'approve', '', ADM))) === 'ROLE_SQL_NEEDED' && ROLE[U1] === 'student' && (await AF.mine(U1)).status === 'pending');
  SQL_DONE = true;
  const ap = await AF.decide(U1, 'approve', '', ADM);
  ok('approved: the account becomes an affiliate with its own code', ap.status === 'approved' && ROLE[U1] === 'affiliate' && /^[A-HJ-NP-Z2-9]{7}$/.test(ap.code), ap);
  ok('approving twice keeps the same code', (await AF.decide(U1, 'approve', '', ADM)).code === ap.code);
  ok('the partner sees approved and the code', (await AF.mine(U1)).status === 'approved' && (await AF.mine(U1)).code === ap.code);
  ok('an affiliate cannot apply again', (await AF.blocked(U1, 'affiliate')) === 'ALREADY_AFFILIATE');
  ORDERS[U2] = true;
  ok('an applicant who bought a course while waiting is not approved', (await code(() => AF.decide(U2, 'approve', '', ADM))) === 'STUDENT_CANNOT_APPLY' && ROLE[U2] === 'student');

  /* ---- commission ---- */
  ok('one partner can get their own rate', (await AF.setRate(U1, 7.5, ADM)).effRate === 7.5);
  ok('a silly rate is refused', (await code(() => AF.setRate(U1, 80, ADM))) === 'BAD_RATE' && (await code(() => AF.setRate(U1, -1, ADM))) === 'BAD_RATE');
  ok('an empty rate goes back to the default', (await AF.setRate(U1, '', ADM)).effRate === 5);
  const st = await AF.saveSettings({ rate: 6, minPayout: 300 }, ADM);
  ok('the default rate and the smallest withdrawal can be changed', st.rate === 6 && st.minPayout === 300 && (await AF.adminList()).rows.find(r => r.id === U1).effRate === 6);
  ok('bad settings are refused', (await code(() => AF.saveSettings({ rate: 5, minPayout: -5 }, ADM))) === 'BAD_MIN' && (await code(() => AF.saveSettings({ rate: 99, minPayout: 200 }, ADM))) === 'BAD_RATE');

  /* ---- taking a partnership back ---- */
  const off = await AF.decide(U1, 'reject', 'Shared a false offer', ADM);
  ok('rejecting an approved partner makes the account plain again', off.status === 'rejected' && ROLE[U1] === 'student');

  /* ================= steps 2-4: link, students, commission ================= */
  const P = '55555555-5555-4555-8555-555555555555', S1 = '66666666-6666-4666-8666-666666666666', S2 = '77777777-7777-4777-8777-777777777777', S3 = '88888888-8888-4888-8888-888888888888';
  ROLE[P] = 'student'; ROLE[S1] = ROLE[S2] = ROLE[S3] = 'student';
  await AF.saveSettings({ rate: 5, minPayout: 200 }, ADM);
  await AF.apply(user(P), 'student', form({ phone: '01912345678' }), files('nidFront', 'nidBack'));
  const pc = (await AF.decide(P, 'approve', '', ADM)).code;
  ok('a wrong or unknown code counts nothing', (await AF.visit('NOPE')) === false && (await AF.visit('ZZZZZZZ')) === false);
  ok('opening the link counts a visit', (await AF.visit(pc)) === true && (await AF.visit(pc.toLowerCase())) === true);
  ok('the partner cannot be their own student', (await AF.tag({ id: P, name: 'x' }, 'affiliate', pc, 'x')).tagged === false && (await AF.tag({ id: P }, 'student', pc, 'x')).why === 'SELF');
  ok('a mentor account is never tagged', (await AF.tag({ id: S1 }, 'teacher', pc, 'T')).tagged === false);
  ok('a student who logs in after opening the link is tagged', (await AF.tag({ id: S1 }, 'student', pc, 'Sara Islam')).tagged === true);
  ok('the tag is set once: a second partner cannot take the student', (await AF.tag({ id: S1 }, 'student', ap.code, 'Sara Islam')).tagged === false);
  await AF.tag({ id: S2 }, 'student', pc, 'Rafi Ahmed');

  const order = (txn, uid, amount, status, at) => ORD.push({ txn, user_id: uid, amount, status: status || 'SUCCESS', cid: 'c1', product: 'Math course · Group', customer_name: 'X', created_at: at });
  order('T1', S1, 3000, 'SUCCESS', '2026-12-17T10:00:00Z');
  ok('a paid first order of a tagged student earns 5%', (await AF.onPaid('T1')) === true && ROWS.find(r => r.id === 'earn_T1').data.commission === 150);
  ok('counting the same payment twice changes nothing', (await AF.onPaid('T1')) === true && ROWS.filter(r => r.collection === 'affiliate_earnings').length === 1);
  order('T2', S1, 1000, 'SUCCESS', '2027-01-17T10:00:00Z');
  ok('the second instalment / a later purchase earns nothing, and still blocks the referral bonus', (await AF.onPaid('T2')) === true && !ROWS.find(r => r.id === 'earn_T2'));
  order('T3', S3, 5000, 'SUCCESS', '2026-12-17T11:00:00Z');
  ok('a student who is nobody\'s: no commission, referral works as before', (await AF.onPaid('T3')) === false && !ROWS.find(r => r.id === 'earn_T3'));
  order('T4', S2, 0, 'SUCCESS', '2026-12-17T12:00:00Z');
  ok('a free enrolment earns nothing', (await AF.onPaid('T4')) === true && !ROWS.find(r => r.id === 'earn_T4'));
  order('T5', S2, 2000, 'PENDING', '2026-12-18T12:00:00Z');
  ok('an unpaid order earns nothing', (await AF.onPaid('T5')) === true && !ROWS.find(r => r.id === 'earn_T5'));
  ORD.find(x => x.txn === 'T5').status = 'SUCCESS';
  await AF.setRate(P, 10, ADM);
  ok('a free course first does not use up the first paid order; the partner\'s own rate is used', (await AF.onPaid('T5')) === true && ROWS.find(r => r.id === 'earn_T5').data.commission === 200 && ROWS.find(r => r.id === 'earn_T5').data.rate === 10);
  ok('an earning already written keeps its old rate', ROWS.find(r => r.id === 'earn_T1').data.rate === 5);

  let d = await AF.dash(P);
  ok('the partner sees visits, students, buyers, sales and commission', d.visits === 2 && d.students.length === 2 && d.buyers === 2 && d.sales === 5000 && d.commission === 350 && d.code === pc, { v: d.visits, s: d.students.length, b: d.buyers, sales: d.sales, c: d.commission });
  ok('the partner sees names and courses only: no phone, e-mail or account id', d.students.every(x => x.name && !('id' in x)) && d.earnings.every(e => e.name && e.product && !('sid' in e) && !('txn' in e)) && !/@|017|018|019/.test(JSON.stringify(d.students) + JSON.stringify(d.earnings)), d.earnings);
  ok('someone who is not an approved partner gets no dashboard', (await code(() => AF.dash(S1))) === 'NOT_PARTNER');

  ok('a part refund shrinks the commission in proportion', (await AF.onRefund('T1', 1500)) === true && ROWS.find(r => r.id === 'earn_T1').data.commission === 75);
  ok('a full refund takes the commission back', (await AF.onRefund('T1', 3000)) === true && ROWS.find(r => r.id === 'earn_T1').data.commission === 0);
  ok('a refund of an order with no commission does nothing', (await AF.onRefund('T3', 5000)) === false);
  d = await AF.dash(P);
  ok('after the refund the figures follow', d.sales === 2000 && d.commission === 200 && d.buyers === 1, { sales: d.sales, c: d.commission, b: d.buyers });

  const AD = await AF.adminDetail(P);
  ok('the admin sees the partner with students, payments and totals', AD.partner.code === pc && AD.students.length === 2 && AD.students.every(x => x.id) && AD.earnings.length === 2 && AD.earnings.every(e => e.txn) && AD.commission === 200 && AD.visits === 2);
  const LF = await AF.adminListFull();
  ok('the admin list carries each partner\'s figures and the totals', LF.rows.find(r => r.id === P).students === 2 && LF.rows.find(r => r.id === P).commission === 200 && LF.totals.commission === 200 && LF.totals.students === 2, LF.totals);

  /* ================= step 5: withdrawals ================= */
  { const realNow = Date.now; const at = iso => { Date.now = () => Date.parse(iso); };
    const S5 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'; ROLE[S5] = 'student'; order('T7', S5, 20000, 'SUCCESS', '2026-12-20T12:00:00Z'); await AF.tag({ id: S5 }, 'student', pc, 'Tania'); await AF.onPaid('T7');   /* 10% of 20000 = 2000; with T5's 200 the partner has 2200 */
    at('2027-01-15T10:00:00+06:00');
    let dd = await AF.dash(P);
    ok('the balance is what was earned', dd.balance.earned === 2200 && dd.balance.available === 2200 && dd.balance.paid === 0, dd.balance);
    ok('after the first week of the month a withdrawal cannot be asked', dd.cannotAsk === 'WINDOW_CLOSED' && (await code(() => AF.requestPayout(P, ''))) === 'WINDOW_CLOSED');
    at('2027-02-03T10:00:00+06:00');
    ok('someone who is not a partner cannot ask', (await code(() => AF.requestPayout(S1, 100))) === 'NOT_PARTNER');
    ok('more than the balance is refused', (await code(() => AF.requestPayout(P, 5000))) === 'OVER_BALANCE');
    ok('less than the smallest withdrawal is refused', (await code(() => AF.requestPayout(P, 50))) === 'BELOW_MIN');
    const r1 = await AF.requestPayout(P, 1000);
    ok('in the first week a withdrawal is asked, with the payout details of the application', r1.status === 'pending' && r1.amount === 1000 && r1.payMethod === 'bkash' && r1.payNumber === '01712345678', r1);
    ok('a second request while one waits is refused', (await code(() => AF.requestPayout(P, 500))) === 'PENDING_EXISTS');
    dd = await AF.dash(P);
    ok('money that is asked for leaves the available balance', dd.balance.available === 1200 && dd.balance.waiting === 1000 && dd.payouts.length === 1, dd.balance);
    ok('marking paid needs the transfer reference', (await code(() => AF.decidePayout(r1.id, 'paid', '', ADM))) === 'REF_REQUIRED');
    const pd = await AF.decidePayout(r1.id, 'paid', 'bKash TrxID 9AB12CD', ADM);
    ok('the admin marks it paid with the reference', pd.status === 'paid' && pd.ref === 'bKash TrxID 9AB12CD' && pd.name === 'Karim Uddin');
    ok('a decided request cannot be decided again', (await code(() => AF.decidePayout(r1.id, 'reject', 'oops', ADM))) === 'ALREADY_DECIDED');
    ok('only one withdrawal in a month', (await code(() => AF.requestPayout(P, 500))) === 'ONCE_A_MONTH');
    at('2027-03-02T10:00:00+06:00');
    const r2 = await AF.requestPayout(P, '');
    ok('next month: an empty amount asks for everything available', r2.amount === 1200, r2);
    ok('a rejection needs a reason', (await code(() => AF.decidePayout(r2.id, 'reject', '', ADM))) === 'REASON_REQUIRED');
    await AF.decidePayout(r2.id, 'reject', 'Wrong bKash number', ADM);
    dd = await AF.dash(P);
    ok('a rejected request gives the money back and may be asked again the same month', dd.balance.available === 1200 && dd.cannotAsk === '' && dd.payouts.find(x => x.id === r2.id).reason === 'Wrong bKash number', dd.balance);
    await AF.onRefund('T7', 20000);
    dd = await AF.dash(P);
    ok('a refund after a payout never shows a negative balance, and blocks asking', dd.balance.available === 0 && dd.cannotAsk === 'BELOW_MIN', dd.balance);
    await AF.saveSettings({ rate: 5, minPayout: 200, payDays: 0 }, ADM);
    ok('the window can be opened to any day (0)', (await AF.settings()).payDays === 0 && AF.cannotAsk({ available: 500 }, [], { minPayout: 200, payDays: 0 }, new Date('2027-03-25T00:00:00Z')) === '');
    ok('bad window days are refused', (await code(() => AF.saveSettings({ rate: 5, minPayout: 200, payDays: 40 }, ADM))) === 'BAD_DAYS');
    await AF.saveSettings({ rate: 5, minPayout: 200, payDays: 7 }, ADM);
    const LP = await AF.adminListFull();
    ok('the admin sees every request with the partner, and what is still owed', LP.payouts.length === 2 && LP.payouts.every(x => x.name === 'Karim Uddin' && x.code === pc) && LP.rows.find(r => r.id === P).balance.paid === 1000 && typeof LP.owed.available === 'number', LP.owed);
    Date.now = realNow; }

  await AF.decide(P, 'reject', 'Left the programme', ADM);
  const S4 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'; ROLE[S4] = 'student'; await AF.tag({ id: S4 }, 'student', pc, 'Late');
  ok('an ended partnership tags nobody new and cannot withdraw', !ROWS.some(r => r.collection === 'affiliate_students' && r.id === S4) && (await code(() => AF.requestPayout(P, ''))) === 'NOT_PARTNER');

  /* ---- the referral bonus is skipped for a partner's student ---- */
  { const fs0 = require('fs'), ref = fs0.readFileSync(path.join(ROOT, 'server/referral.js'), 'utf8');
    ok('the settlement asks the affiliate module first and drops the referral bonus for a partner\'s student', /require\('\.\/affiliate'\)\.onPaid\(key\)/.test(ref) && /if \(aff\) p\.bonus = 0;/.test(ref));
    ok('a refund tells the affiliate module', /require\('\.\.\/affiliate'\)\.onRefund\(txn, total\)/.test(fs0.readFileSync(path.join(ROOT, 'server/admin/orders.js'), 'utf8'))); }

  /* ---- e-mails ---- */
  { const has = (to, re) => MAILS.some(m => m.to === to && re.test(m.subject));
    ok('the applicant and the reviewers are told about a new application', has(user(U1).email, /received your affiliate/i) && has('boss@chaatro.com', /New affiliate partner application/i), MAILS.slice(0, 3).map(m => m.to + ' | ' + m.subject));
    ok('approval and rejection are mailed to the applicant', has(user(U1).email, /now a Chaatro\.com affiliate partner/i) && MAILS.some(m => /NID picture is not readable/.test(m.html)));
    ok('a withdrawal request goes to the reviewers; paid and rejected go to the partner', has('boss@chaatro.com', /withdrawal request/i) && has(user(P).email, /commission has been paid/i) && MAILS.some(m => /bKash TrxID 9AB12CD/.test(m.html)) && has(user(P).email, /About your withdrawal request/i));
    ok('no mail ever carries an NID number', MAILS.every(m => !/1234567890|1990123456789/.test(m.html)), MAILS.length);
    const src = require('fs').readFileSync(path.join(ROOT, 'server/mail.js'), 'utf8'); const blk = src.slice(src.indexOf('const affiliateMail'), src.indexOf('module.exports'));
    ok('the affiliate mails do not mention the NID', !/nid/i.test(blk.replace(/An NID number or picture is never put in a mail\./, ''))); }

  /* ---- the wiring ---- */
  const fs = require('fs'), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
  ok('the role is known to the server', /'affiliate'/.test(rd('api/_auth.js')));
  ok('an affiliate account cannot start a purchase', /w\.role === 'admin' \|\| w\.role === 'affiliate'/.test(rd('api/eps/init.js')));
  ok('an affiliate cannot use the mentor form', /AFFILIATE_CANNOT_APPLY/.test(rd('api/forms.js')));
  ok('the admin endpoint is registered and limited to super and accounts', /affiliates: require/.test(rd('api/admin/[op].js')) && /\['super', 'accounts'\]/.test(rd('server/admin/affiliates.js')));
  ok('the SQL file allows the role', /'affiliate'/.test(rd('supabase/affiliate-role.sql')));
  ok('still at most 12 serverless functions', (() => { const walk = d => fs.readdirSync(d, { withFileTypes: true }).reduce((a, e) => a + (e.isDirectory() ? walk(path.join(d, e.name)) : (/^_/.test(e.name) || !/\.js$/.test(e.name) ? 0 : 1)), 0); return walk(path.join(ROOT, 'api')); })() <= 12);

  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
