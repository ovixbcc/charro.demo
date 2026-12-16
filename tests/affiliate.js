/* Affiliate partners, step 1: who may apply, what the form must carry, what the applicant may see, the admin's decision, the role change,
   one partner's own commission and the settings. */
const path = require('path'), ROOT = path.join(__dirname, '..');
process.chdir(ROOT);
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const U1 = '11111111-1111-4111-8111-111111111111', U2 = '22222222-2222-4222-8222-222222222222', U3 = '33333333-3333-4333-8333-333333333333', ADM = '99999999-9999-4999-8999-999999999999';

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
    if (p.startsWith('orders?')) return ORDERS[id] ? [{ txn: 't1' }] : [];
    if (p.startsWith('admin_records?')) { const q = parse(p); return ROWS.filter(r => match(r, q)).map(r => ({ id: r.id, data: r.data, version: r.version })); }
    return [];
  },
  write: async (m, p, body) => {
    if (m === 'POST') { ROWS.push({ collection: body.collection, id: body.id, data: body.data, version: 1 }); return { ok: true, status: 201, rows: [{ version: 1 }] }; }
    const q = parse(p), r = ROWS.find(x => match(x, q.filter(([k]) => k !== 'version'))); const vq = q.find(([k]) => k === 'version');
    if (!r || (vq && vq[1] !== 'eq.' + r.version)) return { ok: true, status: 200, rows: [] };
    r.data = body.data; r.version = body.version; return { ok: true, status: 200, rows: [{ version: r.version }] };
  },
  patchRows: async (p, patch) => { const id = (/id=eq\.([^&]+)/.exec(p) || [])[1], from = (/role=eq\.([a-z]+)/.exec(p) || [])[1]; if (patch.role === 'affiliate' && !SQL_DONE) return false; if (ROLE[id] === from) ROLE[id] = patch.role; return true; },
  signUpload: async (b, pth) => 'https://up.example/' + pth,
  signDownload: async (b, pth) => 'https://dl.example/' + pth,
} };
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
