/* Affiliate partners in a real browser: the small footer link, the application page (login prompt, the form and its checks, sending with the
   NID pictures), waiting / refused / approved states, the admin's Affiliate partners page (approve, reject with a reason, own rate, settings). */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || require('path').join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.ico': 'image/x-icon', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const UID = '11111111-1111-4111-8111-111111111111';
const tid = 't1';
const mkCourse = (i, o) => Object.assign({ id: 'c' + i, teacher: tid, state: 'live', subject: 'math', program: 'ssc', kind: 'regular', medium: 'em', formats: ['group', 'one'], base: 3000, months: 3, cpw: 2, weeks: 12, start: '2027-01-10', seats: 7, days: ['sat', 'mon', 'wed'], time: { bn: '৭টা', en: '7:00 PM' },
  title: { bn: 'এইচএসসি আইসিটি সম্পূর্ণ কোর্স ' + i, en: "What's new on AI — a very long course title for testing " + i }, short: { bn: 'বিবরণ বিবরণ', en: 'A longer course summary that goes on for a while so we can see wrapping.' },
  rating: 4.6, reviews: 3, enrolled: 7, featured: i < 3, thumb: '', video: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', topics: ['Topic one', 'Topic two'],
  plans: { group: [{ key: 'full', m: 0, actual: 3000, disc: 2700 }, { key: 'month', m: 1, actual: 1000, disc: 900 }], one: [{ key: 'full', m: 0, actual: 6000, disc: 5400 }] } }, o || {});
const SECS = [{ id: 'c1', no: 1, days: ['sat', 'mon'], time: { bn: '৭টা', en: '7:00 PM' }, slots: null, start: '2027-01-10', cap: 7, left: 5, full: false }, { id: 'c1_s2', no: 2, days: ['tue', 'thu'], time: { bn: '৮টা', en: '8:30 PM' }, slots: null, start: '2027-01-12', cap: 7, left: 0, full: true }, { id: 'c1_s3', no: 3, days: ['fri'], time: { bn: '৯টা', en: '9:00 AM' }, slots: null, start: '2027-01-15', cap: 7, left: 7, full: false }];
const CAT = { ok: true, sections: [mkCourse(1, { id: 'c1_s2', parent: 'c1', secNo: 2, days: ['tue', 'thu'] })], courses: [1, 2, 3, 4].map(i => mkCourse(i, i === 1 ? { secs: SECS } : {})), teachers: [{ id: tid, demo: true, n: { bn: 'মাহমুদুল হাসান', en: 'Mahmudul Hasan' }, inst: { bn: 'ঢাকা বিশ্ববিদ্যালয়', en: 'University of Dhaka' }, inst2: { bn: 'রাজশাহী কলেজ', en: 'Rajshahi College' }, dept: { bn: 'হিসাববিজ্ঞান', en: 'Accounting and Information Systems' }, yr: { bn: '', en: '' }, subs: ['math'], exp: 9, bio: { bn: 'মাহমুদুল হাসান University of Dhaka-এ Accounting and Information Systems বিভাগে পড়ছেন এবং ৯ বছর ধরে পড়াচ্ছেন।', en: 'bio' }, rating: 4.6, reviews: 3, students: 7, badges: ['id', 'edu', 'cv'], feat: {}, certs: [], co: [], web: { tagline: 'Tagline', edu: [{ t: 'BSc', o: 'Dhaka University', y: '2014', d: 'CGPA' }], special: ['A', 'B'], interests: ['x'], hobbies: ['y'] } }], bundles: [], programs: [], ctypes: [], subjects: [], coupons: [], mine: { courses: [], teachers: [] } };
let ROLE = 'visitor';
const me = () => ({ ok: true, id: UID, email: 'stu@example.com', role: ROLE, level: ROLE === 'admin' ? 'super' : null, name: 'Test User With A Long Name', phone: '01711111111', joined: '2026-11-30T00:00:00Z', photo: '', guardianName: '', guardianPhone: '' });
const answer = u => {
  if (/^\/api\/catalog\?coupon/.test(u)) return { ok: true, valid: false };
  if (/^\/api\/catalog/.test(u)) return CAT;
  if (/^\/api\/me$/.test(u) || /^\/api\/me\?$/.test(u)) return me();
  if (/^\/api\/public\?reviews/.test(u)) return { ok: true, reviews: [{ rating: 5, text: 'স্যার খুব সুন্দর বোঝান', name: 'Rahim', course: 'c1', teacher: tid, date: '2026-11-28' }] };
  if (/^\/api\/public\?blogs/.test(u)) return { ok: true, blogs: [{ id: 'pub1', date: '2026-11-20', title: 'Published one with a title that is rather long', topic: 'Topic', cat: 'exam', cover: '', author: 'Rahim', by: 's', blocks: [{ h: 'H', sub: '', p: 'Para one', img: '' }] }] };
  if (/^\/api\/public/.test(u)) return { ok: true, site: [], holidays: [] };
  if (/^\/api\/me\?view=courses/.test(u)) return { ok: true, courses: [{ cid: 'c1', title: 'Math course', titleBn: 'গণিত কোর্স', titleEn: 'Math course', teacher: 'Mr T', teacherInst: 'Dhaka University', fmt: 'group', plan: 'full', kind: 'course', days: ['sat', 'mon'], time: { bn: '৭টা', en: '7:00 PM' }, at: '2026-11-01T00:00:00Z', thumb: '', medium: 'em', subject: 'math', program: 'ssc', courseKind: 'regular', weeks: 12, cpw: 2, off: false, sub: null }] };
  if (/^\/api\/me\?sessions/.test(u)) return { ok: true, sessions: [] };
  if (/^\/api\/teacher/.test(u)) return ROLE === 'teacher' ? { ok: true, teacher: { id: UID, name: 'T' }, stats: { courses: 1, liveCourses: 1, students: 7, enrollments: 8, sales: 31500, salesMonth: 9000, orders: 9, sharePct: 30, earned: 22050, company: 9450, paid: 10000, due: 12050, requested: 0, perCourse: [{ cid: 'c1', title: { bn: 'গণিত', en: 'Math' }, state: 'live', students: 6, sales: 27000, earned: 18900, company: 8100 }], payments: [], atRisk: [] }, requests: [], courses: [{ id: 'c1', title: { bn: 'গণিত', en: 'Math' }, state: 'live', days: ['sat'], time: '7:00 PM', start: '2026-12-01', weeks: 12, enrolled: 6 }], web: {}, profile: {}, coupons: [], payout: {}, payoutReqs: [], payouts: [], notices: [], tickets: [], refcode: 'X', refBalance: 0 } : { ok: false, code: 'FORBIDDEN', __s: 403 };
  if (/^\/api\/admin\//.test(u)) return { ok: true, page: 1, size: 20, total: 0, rows: [], applications: { total: 0, rows: [] }, teachers: { total: 0, rows: [] }, students: [], orders: [], sessions: [], reviews: [], summary: {}, range: { from: '2026-11-01', to: '2026-12-01', span: 30 }, money: { recent: [] }, courses: { total: 0, rows: [] } };
  return { ok: true };
};



const AFF = { wd: [], asked: false, closed: false, pays: [{ id: 'po9', aff: 'u2', name: 'Old Partner', code: 'XYZ2345', amount: 500, status: 'pending', at: '2027-01-02T10:00:00Z', payMethod: 'bank', payNumber: 'DBBL 123', ref: '', reason: '' }], visits: [], tags: [], detQ: [], me: { aff: { status: 'none' } }, sent: [], up: [], fileQ: [], posts: [], settings: { rate: 5, minPayout: 200 },
  rows: [{ id: 'u1', ref: 'CHT-A-11111', name: 'Karim Uddin', email: 'karim@example.com', phone: '01711111111', area: 'Rajshahi', payMethod: 'bkash', payNumber: '01711111111', nid: '1234567890', avatar: '', files: ['nidFront', 'nidBack'], status: 'pending', reason: '', code: '', rate: null, effRate: 5, created: '2026-12-16T10:00:00Z' },
    { id: 'u2', ref: 'CHT-A-22222', name: 'Old Partner', email: 'old@example.com', phone: '01811111111', area: 'Khulna', payMethod: 'bank', payNumber: 'DBBL 123', nid: '1990123456789', avatar: '', files: ['nidFront', 'nidBack', 'photo'], status: 'approved', reason: '', code: 'XYZ2345', rate: 7, effRate: 7, created: '2026-12-10T10:00:00Z', visits: 12, students: 2, buyers: 1, sales: 3000, commission: 150 }] };
const ST = { settings: { on: false, link: '', slots: [] }, saved: [], booked: [], adminQ: [] };
const BK = [{ id: 'dm1', tid: UID, tname: 'Mr T', sid: 's1', sname: 'Sara Student', semail: '', phone: '', cid: 'c1', ctitle: { bn: 'গণিত', en: 'Math course' }, date: '2027-01-05', time: '17:00', mins: 15, status: 'booked', why: '', by: '', tj: false, sj: false, open: false, upcoming: true },
  { id: 'dm2', tid: UID, tname: 'Mr T', sid: 's2', sname: 'Old Student', semail: '', phone: '', cid: 'c1', ctitle: { bn: 'গণিত', en: 'Math course' }, date: '2026-12-01', time: '10:00', mins: 30, status: 'done', why: '', by: '', tj: true, sj: true, open: false, upcoming: false }];
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
  let bad = 0; const ok = (name, cond, extra) => { if (cond) console.log('PASS', name); else { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
  const open = async (role, level, hash, signedIn) => {
    ROLE = role;
    const ctx = await br.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.route('**/*', async rt => { const rq = rt.request(), u = new URL(rq.url()); if (u.hostname !== '127.0.0.1') return rt.abort(); if (u.pathname.startsWith('/api/')) {
      let a; const post = rq.method() === 'POST' ? JSON.parse(rq.postData() || '{}') : {};
      if (u.pathname === '/api/me' && u.searchParams.get('affdash')) a = { ok: true, code: 'ABC2345', name: 'Karim Uddin', rate: 5, minPayout: 200, payDays: 7, payMethod: 'bkash', payNumber: '01711111111', balance: AFF.asked ? { earned: 150, paid: 0, waiting: 150, available: 0 } : { earned: 150, paid: 0, waiting: 0, available: 150 }, cannotAsk: AFF.asked ? 'PENDING_EXISTS' : AFF.closed ? 'WINDOW_CLOSED' : '', payouts: AFF.asked ? [{ id: 'po1', amount: 150, status: 'pending', at: '2027-01-03T10:00:00Z', payMethod: 'bkash', payNumber: '01711111111' }] : [], visits: 12, buyers: 1, sales: 3000, commission: 150, students: [{ name: 'Sara Islam', at: '2026-12-17T10:00:00Z', bought: true }, { name: 'Rafi Ahmed', at: '2026-12-18T10:00:00Z', bought: false }], earnings: [{ name: 'Sara Islam', product: 'Math course · Group', amount: 3000, refunded: 0, rate: 5, commission: 150, at: '2026-12-17T11:00:00Z' }] };
      else if (u.pathname === '/api/forms' && post.type === 'affvisit') { AFF.visits.push(post.data.code); a = { ok: true }; }
      else if (u.pathname === '/api/me' && post.op === 'afftag') { AFF.tags.push(post.code); a = { ok: true, tagged: true }; }
      else if (u.pathname === '/api/me' && post.op === 'affpayout') { AFF.wd.push(post.amount); if (+post.amount > 150) a = { ok: false, code: 'OVER_BALANCE', __s: 400 }; else { AFF.asked = true; a = { ok: true, payout: { id: 'po1' } }; } }
      else if (u.pathname === '/api/admin/affiliates' && rq.method() === 'GET' && u.searchParams.get('detail')) { AFF.detQ.push(u.searchParams.get('detail')); a = { ok: true, partner: AFF.rows[1], visits: 12, buyers: 1, sales: 3000, commission: 150, students: [{ id: 's1', name: 'Sara Islam', at: '2026-12-17T10:00:00Z', bought: true }], earnings: [{ name: 'Sara Islam', product: 'Math course · Group', amount: 3000, refunded: 0, rate: 5, commission: 150, at: '2026-12-17T11:00:00Z', txn: 'TXN123', sid: 's1' }] }; }
      else if (u.pathname === '/api/me' && u.searchParams.get('aff')) a = Object.assign({ ok: true, hasPhoto: true, name: 'Karim Uddin', phone: '01711111111', blocked: '' }, AFF.me);
      else if (u.pathname === '/api/forms' && post.type === 'affiliate') { AFF.sent.push(post); a = { ok: true, ref: 'CHT-A-12345', uploads: post.files.map(f => ({ key: f.key, url: base + '/api/upload-' + f.key, mime: 'image/jpeg' })) }; }
      else if (u.pathname.startsWith('/api/upload-')) { AFF.up.push(u.pathname); a = { ok: true }; }
      else if (u.pathname === '/api/admin/affiliates' && rq.method() === 'GET' && u.searchParams.get('file')) { AFF.fileQ.push(u.search); a = { ok: true, url: base + '/img/logo.png' }; }
      else if (u.pathname === '/api/admin/affiliates' && rq.method() === 'GET') a = { ok: true, rows: AFF.rows, settings: AFF.settings, payouts: AFF.pays, owed: { earned: 650, paid: 0, waiting: 500, available: 150 } };
      else if (u.pathname === '/api/admin/affiliates') { AFF.posts.push(post); if (post.op === 'decide' && post.dec === 'reject' && !post.reason) a = { ok: false, code: 'REASON_REQUIRED', __s: 400 }; else { if (post.op === 'decide') { const r = AFF.rows.find(x => x.id === post.id); r.status = post.dec === 'approve' ? 'approved' : 'rejected'; if (post.dec === 'approve') r.code = 'ABC2345'; } if (post.op === 'payout' && !post.text) { a = { ok: false, code: 'REF_REQUIRED', __s: 400 }; return rt.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify(a) }); } if (post.op === 'payout') { const p = AFF.pays.find(x => x.id === post.id); p.status = post.dec === 'paid' ? 'paid' : 'rejected'; p.ref = post.text; p.decidedAt = '2027-01-04T10:00:00Z'; } if (post.op === 'settings') AFF.settings = { rate: +post.rate, minPayout: +post.minPayout, payDays: +post.payDays }; a = { ok: true }; } }
      else if (u.pathname === '/api/teacher' && post.op === 'demoget') a = { ok: true, settings: ST.settings, max: 10, bookings: BK };
      else if (u.pathname === '/api/teacher' && post.op === 'demosave') { ST.saved.push(post.data); ST.settings = post.data; a = { ok: true, settings: post.data }; }
      else if (u.pathname === '/api/teacher' && post.op === 'democancel') { a = { ok: true, booking: BK[0] }; ST.cancelled = post.id; }
      else if (u.pathname === '/api/admin/demo') { ST.adminQ.push(u.search); a = { ok: true, rows: BK.map((x, i) => Object.assign({}, x, { phone: i ? '01922222222' : '01911111111', semail: 'x@example.com' })), counts: { all: 2, upcoming: 1, done: 1, cancelled: 0 } }; }
      else if (u.pathname === '/api/me' && u.searchParams.get('demo')) a = { ok: true, on: true, slots: [{ date: '2027-01-05', time: '17:00', mins: 15 }, { date: '2027-01-05', time: '18:00', mins: 30 }, { date: '2027-01-07', time: '09:00', mins: 15 }], courses: [{ id: 'c1', title: { bn: 'গণিত', en: 'Math course' } }] };
      else if (u.pathname === '/api/me' && u.searchParams.get('demoid')) a = { ok: true, booking: Object.assign({}, BK[0], { side: 's' }) };
      else if (u.pathname === '/api/me' && u.searchParams.get('demomine')) a = { ok: true, bookings: BK };
      else if (u.pathname === '/api/me' && post.op === 'demobook') { ST.booked.push(post); a = { ok: true, booking: Object.assign({}, BK[0], { date: post.date, time: post.time }) }; }
      else { a = answer(u.pathname + u.search); if (u.pathname === '/api/me' && !u.search && a && a.ok) a.level = level; }
      return rt.fulfill({ status: a.__s || 200, contentType: 'application/json', body: JSON.stringify(a) }); } return rt.continue(); });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
    await pg.goto(base + '/#home'); await pg.waitForTimeout(600);
    if (signedIn) await pg.evaluate(async uid => { const A = window.CHAUTH; A.token = async () => 'tok'; A.settled = true; A.provisional = false; A.user = { id: uid, email: 'stu@example.com', name: 'Student', phone: '01711111111', avatar: '' }; A._rid = null; A.orders = async () => []; await A.loadRole(); window.dispatchEvent(new Event('chauth')); }, UID);
    await pg.evaluate(h => { location.hash = h; }, hash); await pg.waitForTimeout(2500);
    return { pg, errs, ctx };
  };

  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  const pic = n => ({ name: n, mimeType: 'image/png', buffer: PNG });

  /* ---- the footer link and a visitor ---- */
  let { pg, errs, ctx } = await open('visitor', null, '#home', false);
  ok('the footer has a small affiliate link at the very bottom, and the top menu has none', await pg.locator('#ft .ft-aff a[href="#become-affiliate"]').count() === 1 && await pg.locator('header a[href="#become-affiliate"]').count() === 0);
  await pg.evaluate(() => { location.hash = '#become-affiliate'; }); await pg.waitForTimeout(900);
  ok('a visitor is asked to log in with Google, and sees no form', await pg.locator('#aff-root [data-google]').count() === 1 && await pg.locator('form[data-af-form]').count() === 0, (await pg.locator('#app').innerText()).slice(0, 200));
  ok('no page errors (visitor)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();

  /* ---- a plain account applies ---- */
  AFF.me = { aff: { status: 'none' } };
  ({ pg, errs, ctx } = await open('student', null, '#become-affiliate', true));
  ok('a signed-in plain account sees the form with the NID fields', await pg.locator('form[data-af-form] input[name=nid]').count() === 1 && await pg.locator('input[name=nidFront]').count() === 1 && await pg.locator('input[name=nidBack]').count() === 1);
  ok('with a Google picture no photo is asked', await pg.locator('input[name=photo]').count() === 0);
  ok('the form carries the terms to read before agreeing', await pg.locator('form[data-af-form] details.af-terms summary').count() === 1 && /first payment/i.test(await pg.locator('form[data-af-form] details.af-terms').textContent()) && /read and accept the affiliate partner terms/i.test(await pg.locator('.af-agree').innerText()));
  { const p3 = await ctx.newPage(); await p3.goto(base + '/#affiliate-terms'); await p3.waitForTimeout(900); const tt = await p3.locator('#aff-root').innerText();
    ok('the terms have their own page', /Affiliate partner terms/.test(tt) && /Commission/.test(tt) && /What is not allowed/.test(tt) && /Withdrawing commission/.test(tt), tt.slice(0, 120)); await p3.close(); }
  await pg.click('form[data-af-form] button[type=submit]'); await pg.waitForTimeout(300);
  ok('sending without the NID pictures is stopped on the page', /both the front and the back/i.test(await pg.locator('[data-af-err]').innerText()) && AFF.sent.length === 0);
  await pg.fill('input[name=area]', 'Rajshahi Sadar'); await pg.fill('input[name=payNumber]', '01711111111'); await pg.fill('input[name=nid]', '1234567890');
  await pg.setInputFiles('input[name=nidFront]', pic('front.png')); await pg.setInputFiles('input[name=nidBack]', pic('back.png'));
  await pg.click('form[data-af-form] button[type=submit]'); await pg.waitForTimeout(300);
  ok('the terms must be ticked', /accept the terms/i.test(await pg.locator('[data-af-err]').innerText()) && AFF.sent.length === 0);
  await pg.check('input[name=agree]'); await pg.click('form[data-af-form] button[type=submit]'); await pg.waitForTimeout(1500);
  ok('the application is sent with the details and both pictures', AFF.sent.length === 1 && AFF.sent[0].data.nid === '1234567890' && AFF.sent[0].data.area === 'Rajshahi Sadar' && AFF.sent[0].files.map(f => f.key).join() === 'nidFront,nidBack', AFF.sent[0]);
  ok('both pictures are uploaded', AFF.up.length === 2, AFF.up);
  ok('the page then says the application was received, with the reference', /Application received/.test(await pg.locator('#aff-root').innerText()) && /CHT-A-12345/.test(await pg.locator('#aff-root').innerText()));
  ok('no page errors (applying)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();

  /* ---- no Google picture: a photo is asked ---- */
  AFF.me = { aff: { status: 'none' }, hasPhoto: false };
  ({ pg, errs, ctx } = await open('student', null, '#become-affiliate', true));
  ok('without a Google picture the form asks for a photo', await pg.locator('input[name=photo][required]').count() === 1); await ctx.close();

  /* ---- waiting, refused, rejected ---- */
  AFF.me = { aff: { status: 'pending', ref: 'CHT-A-12345' } };
  ({ pg, errs, ctx } = await open('student', null, '#become-affiliate', true));
  ok('a waiting applicant sees "received", not the form', /Application received/.test(await pg.locator('#aff-root').innerText()) && await pg.locator('form[data-af-form]').count() === 0); await ctx.close();
  AFF.me = { aff: { status: 'none' }, blocked: 'MENTOR_CANNOT_APPLY' };
  ({ pg, errs, ctx } = await open('teacher', null, '#become-affiliate', true));
  ok('a mentor account is told to use a separate account', /mentor account cannot become an affiliate/i.test(await pg.locator('#aff-root').innerText()) && await pg.locator('form[data-af-form]').count() === 0); await ctx.close();
  AFF.me = { aff: { status: 'rejected', reason: 'NID picture is not readable' } };
  ({ pg, errs, ctx } = await open('student', null, '#become-affiliate', true));
  ok('a rejected applicant sees the reason and the form again', /NID picture is not readable/.test(await pg.locator('#aff-root').innerText()) && await pg.locator('form[data-af-form]').count() === 1); await ctx.close();

  /* ---- an approved partner ---- */
  AFF.me = { aff: { status: 'approved', code: 'ABC2345' } };
  ({ pg, errs, ctx } = await open('affiliate', null, '#become-affiliate', true));
  await pg.waitForTimeout(1200);
  { const tx = await pg.locator('#aff-root').innerText();
    ok('an approved partner is taken to the partner page with the code', (await pg.evaluate(() => location.hash)) === '#affiliate' && /ABC2345/.test(tx), await pg.evaluate(() => location.hash));
    ok('partner page: link, figures, sales and students by name', /\?a=ABC2345/.test(await pg.locator('[data-af-link]').inputValue()) && /Link opened/.test(tx) && /12/.test(tx) && /Sara Islam/.test(tx) && /Math course/.test(tx) && /Rafi Ahmed/.test(tx) && /150/.test(tx), tx.slice(0, 300));
    ok('partner page: the QR code is drawn', await pg.locator('canvas[data-af-qr][data-ready]').count() === 1 && await pg.evaluate(() => document.querySelector('canvas[data-af-qr]').width > 100));
    const [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 5000 }).catch(() => null), pg.click('[data-af-qrdl]')]);
    ok('partner page: the QR code downloads as a picture', !!dl && /chaatro-affiliate-ABC2345\.png/.test(dl.suggestedFilename()));
    await pg.waitForSelector('[data-af-bn][data-ready]', { timeout: 8000 }).catch(() => {});
    const bn = await pg.evaluate(() => { const b = document.querySelector('[data-af-bn] .bn-art'); if (!b) return null; const root = b.firstElementChild, foot = root.lastElementChild, body = root.children[root.children.length - 2]; const s = +(/scale\(([\d.]+)\)/.exec(b.style.transform) || [])[1];
      return { name: (b.querySelector('[data-bn-name]') || {}).textContent, qr: !!b.querySelector('[data-bn-qr] svg path'), logo: !!b.querySelector('[data-bn-logo] svg path'), scale: s, bodyBottom: Math.round((body.getBoundingClientRect().bottom - root.getBoundingClientRect().top) / s), footTop: Math.round((foot.getBoundingClientRect().top - root.getBoundingClientRect().top) / s), w: Math.round(document.querySelector('.bn-fit').getBoundingClientRect().width) }; });
    ok('partner page: the banner preview carries this partner\'s name, QR code and the logo', !!bn && bn.name === 'Karim Uddin' && bn.qr && bn.logo && bn.w > 200 && bn.w <= 342, bn);
    ok('partner page: nothing on the banner runs under its footer strip', !!bn && bn.bodyBottom + 8 <= bn.footTop && bn.footTop === 1276, bn);
    { const out = await pg.evaluate(async () => { const p = await CHBANNER._picture('Karim Uddin', location.origin + '/?a=ABC2345'); const buf = new Uint8Array(await p.blob.arrayBuffer()); const pdf = CHBANNER._pdfBytes(buf, p.w, p.h); const head = String.fromCharCode.apply(null, pdf.subarray(0, 8)), tail = String.fromCharCode.apply(null, pdf.subarray(pdf.length - 6)); let b = ''; for (let i = 0; i < buf.length; i += 0x8000) b += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000)); return { w: p.w, h: p.h, kb: Math.round(buf.length / 1024), head, tail, jpg: btoa(b) }; });
      ok('the banner picture is print size (2700 x 3375) and is wrapped in a PDF', out.w === 2700 && out.h === 3375 && out.kb > 150 && /^%PDF-1\.4/.test(out.head) && /%%EOF/.test(out.tail), { w: out.w, h: out.h, kb: out.kb, head: out.head });
      if (process.env.SHOT4) require('fs').writeFileSync(process.env.SHOT4, Buffer.from(out.jpg, 'base64')); }
    { const [d2] = await Promise.all([pg.waitForEvent('download', { timeout: 15000 }).catch(() => null), pg.click('[data-af-bndl]')]);
      ok('the banner downloads as a PDF named after the partner code', !!d2 && /chaatro-affiliate-banner-ABC2345\.pdf/.test(d2.suggestedFilename()));
      if (d2 && process.env.SHOT5) await d2.saveAs(process.env.SHOT5); }
    ok('partner page: the withdrawal card shows the balance and where the money goes', /Available now/.test(tx) && /bKash · 01711111111/.test(tx) && await pg.locator('[data-af-amt]').inputValue() === '150');
    await pg.fill('[data-af-amt]', '900'); await pg.click('[data-af-wd]'); await pg.waitForTimeout(600);
    ok('partner page: asking for more than the balance shows the reason', /more than your balance/i.test(await pg.locator('[data-af-werr]').innerText()) && !AFF.asked);
    await pg.fill('[data-af-amt]', '150'); await pg.click('[data-af-wd]'); await pg.waitForTimeout(1500);
    const t2 = await pg.locator('#aff-root').innerText();
    ok('partner page: a withdrawal is asked and then shown as waiting, with no second button', AFF.wd.join() === '900,150' && /withdrawal request waiting/i.test(t2) && /Waiting/.test(t2) && await pg.locator('[data-af-wd]').count() === 0, t2.slice(0, 200));
    if (process.env.SHOT2) await pg.screenshot({ path: process.env.SHOT2, fullPage: true }); }
  ok('the partner\'s home is the partner page', await pg.evaluate(() => CHAUTH.home()) === '#affiliate');
  await pg.evaluate(() => { location.hash = '#s-home'; }); await pg.waitForTimeout(1500);
  ok('a partner has no student portal', /No access to this portal/i.test(await pg.locator('#app').innerText()), (await pg.locator('#app').innerText()).slice(0, 160));
  await pg.evaluate(() => { location.hash = '#checkout-c1'; }); await pg.waitForTimeout(1200);
  ok('a partner cannot buy a course', /affiliate partner account cannot buy/i.test(await pg.locator('#app').innerText()), (await pg.locator('#app').innerText()).slice(0, 300));
  ok('no page errors (partner)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();

  /* ---- a visitor opens a partner's link, then logs in ---- */
  { const c2 = await br.newContext({ viewport: { width: 1280, height: 900 } }); ROLE = 'student';
    await c2.route('**/*', async rt => { const rq = rt.request(), u = new URL(rq.url()); if (u.hostname !== '127.0.0.1') return rt.abort(); if (u.pathname.startsWith('/api/')) { const post = rq.method() === 'POST' ? JSON.parse(rq.postData() || '{}') : {}; let a;
      if (u.pathname === '/api/forms' && post.type === 'affvisit') { AFF.visits.push(post.data.code); a = { ok: true }; } else if (u.pathname === '/api/me' && post.op === 'afftag') { AFF.tags.push(post.code); a = { ok: true, tagged: true }; } else a = answer(u.pathname + u.search);
      return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(a) }); } return rt.continue(); });
    const p2 = await c2.newPage(); await p2.goto(base + '/?a=abc2345'); await p2.waitForTimeout(900);
    ok('opening a partner link counts one visit and remembers the code', AFF.visits.join() === 'ABC2345' && await p2.evaluate(() => CHAFF.code()) === 'ABC2345', AFF.visits);
    await p2.goto(base + '/?a=abc2345'); await p2.waitForTimeout(700);
    ok('the same browser opening it again is not counted twice', AFF.visits.length === 1);
    await p2.goto(base + '/?a=XYZ2345'); await p2.waitForTimeout(700);
    ok('the first partner keeps the visitor', await p2.evaluate(() => CHAFF.code()) === 'ABC2345');
    ok('nothing is sent about the account before login', AFF.tags.length === 0);
    await p2.evaluate(async uid => { const A = window.CHAUTH; A.token = async () => 'tok'; A.settled = true; A.provisional = false; A.user = { id: uid, email: 'stu@example.com', name: 'Student' }; A._rid = null; A.orders = async () => []; await A.loadRole(); window.dispatchEvent(new CustomEvent('chauth')); }, UID);
    await p2.waitForTimeout(900);
    ok('after login the server is told whose student this is, once', AFF.tags.join() === 'ABC2345', AFF.tags);
    await p2.evaluate(() => window.dispatchEvent(new CustomEvent('chauth'))); await p2.waitForTimeout(500);
    ok('it is not sent again', AFF.tags.length === 1); await c2.close(); }

  /* ---- the admin ---- */
  ({ pg, errs, ctx } = await open('admin', 'super', '#a-affiliates', true)); await pg.waitForTimeout(1200);
  let at = await pg.locator('#app').innerText();
  ok('admin: the page lists the waiting applicant with the NID number and settings', /Karim Uddin/.test(at) && /1234567890/.test(at) && /Default commission/.test(at), at.slice(0, 300));
  await pg.click('[data-afa=view][data-view=settings]'); await pg.waitForTimeout(300);
  ok('admin: the Settings section has the default commission and the smallest withdrawal', await pg.locator('[data-aff=srate]').inputValue() === '5' && await pg.locator('[data-aff=smin]').inputValue() === '200' && await pg.locator('.af-row').count() === 0);
  await pg.click('[data-afa=view][data-view=partners]'); await pg.waitForTimeout(300);
  ok('admin: a waiting applicant has no "QR & poster" button', await pg.locator('[data-afa=kit]').count() === 0);
  ok('admin: the menu has Affiliate partners', await pg.locator('a[href="#a-affiliates"]').count() >= 1);
  await pg.click('[data-afa=view][data-view=payments]'); await pg.waitForTimeout(300); at = await pg.locator('#app').innerText();
  ok('admin: the waiting withdrawal request is listed with where to send the money', /Withdrawal requests \(1\)/.test(at) && /DBBL 123/.test(at) && /500/.test(at), at.slice(0, 400));
  await pg.click('[data-afa=payask][data-dec=paid]'); await pg.waitForTimeout(300);
  await pg.click('[data-afa=paydo]'); await pg.waitForTimeout(600);
  ok('admin: marking paid without a reference is refused', /transfer reference/i.test(await pg.locator('#app').innerText()) && AFF.pays[0].status === 'pending');
  await pg.fill('[data-aff=ptext]', 'DBBL ref 7788'); await pg.click('[data-afa=paydo]'); await pg.waitForTimeout(1200);
  at = await pg.locator('#app').innerText();
  ok('admin: with the reference it is marked paid and moves to earlier requests', AFF.pays[0].status === 'paid' && AFF.posts.some(p => p.op === 'payout' && p.dec === 'paid' && p.text === 'DBBL ref 7788') && /Earlier requests/.test(at) && /DBBL ref 7788/.test(at), at.slice(0, 300));
  await pg.click('[data-afa=view][data-view=partners]'); await pg.waitForTimeout(300);
  await pg.click('[data-afa=file][data-key=nidFront]'); await pg.waitForTimeout(600);
  ok('admin: the NID picture button asks the server for a short link', AFF.fileQ.length === 1 && /id=u1/.test(AFF.fileQ[0]) && /file=nidFront/.test(AFF.fileQ[0]), AFF.fileQ);
  await pg.click('[data-afa=rejask][data-id=u1]'); await pg.waitForTimeout(300);
  await pg.click('[data-afa=reject][data-id=u1]'); await pg.waitForTimeout(600);
  ok('admin: rejecting without a reason is refused with a message', /reason for rejecting/i.test(await pg.locator('#app').innerText()) && AFF.rows[0].status === 'pending');
  await pg.click('[data-afa=rejno]'); await pg.waitForTimeout(200);
  await pg.click('[data-afa=approve][data-id=u1]'); await pg.waitForTimeout(1200);
  ok('admin: Approve sends the decision', AFF.posts.some(p => p.op === 'decide' && p.id === 'u1' && p.dec === 'approve') && AFF.rows[0].status === 'approved');
  await pg.click('[data-afa=tab][data-tab=approved]'); await pg.waitForTimeout(400);
  at = await pg.locator('#app').innerText();
  ok('admin: the approved list shows both partners and their codes', /Karim Uddin/.test(at) && /Old Partner/.test(at) && /XYZ2345/.test(at), at.slice(0, 200));
  ok('admin: each partner row shows sign-ups, buyers, sales and commission', /Sign-ups: 2/.test(at) && /Buyers: 1/.test(at) && /3,000/.test(at) && /150/.test(at), at.slice(200, 700));
  await pg.click('[data-afa=detail][data-id=u2]'); await pg.waitForTimeout(900);
  at = await pg.locator('#app').innerText();
  ok('admin: details list the partner\'s students and payment history', AFF.detQ.join() === 'u2' && /Payment history/.test(at) && /Sara Islam/.test(at) && /TXN123/.test(at) && /Students who came through this partner/.test(at), at.slice(0, 200));
  await pg.selectOption('[data-aff=pick]', 'XYZ2345'); await pg.waitForTimeout(500);
  at = await pg.locator('#app').innerText();
  ok('admin: picking a partner shows only that partner', await pg.locator('.af-row').count() === 1 && /Old Partner/.test(await pg.locator('.af-row').innerText()));
  await pg.selectOption('[data-aff=pick]', ''); await pg.waitForTimeout(400);
  await pg.fill('[data-aff=rate][data-id=u2]', '8'); await pg.click('[data-afa=rate][data-id=u2]'); await pg.waitForTimeout(900);
  ok('admin: one partner\'s own commission is sent', AFF.posts.some(p => p.op === 'rate' && p.id === 'u2' && String(p.rate) === '8'), AFF.posts);
  await pg.click('[data-afa=view][data-view=settings]'); await pg.waitForTimeout(300);
  await pg.fill('[data-aff=srate]', '6'); await pg.fill('[data-aff=smin]', '300'); await pg.fill('[data-aff=sdays]', '10'); await pg.click('[data-afa=settings]'); await pg.waitForTimeout(900);
  ok('admin: the default commission, smallest withdrawal and the window are saved', AFF.posts.some(p => p.op === 'settings' && String(p.rate) === '6' && String(p.minPayout) === '300' && String(p.payDays) === '10'), AFF.posts);
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT, fullPage: true });
  /* ---- admin: an approved partner's QR and poster, the very ones the partner sees ---- */
  ({ pg, errs, ctx } = await open('admin', 'super', '#a-affiliates', true)); await pg.waitForTimeout(1200);
  const libs = []; pg.on('request', r => { const u = r.url(); if (/qrcode\.js|affiliate-banner/.test(u)) libs.push(u.split('/').pop()); });
  await pg.click('[data-afa=tab][data-tab=approved]'); await pg.waitForTimeout(400);
  ok('admin: every approved partner has a "QR & poster" button', await pg.locator('[data-afa=kit]').count() === AFF.rows.filter(r => r.status === 'approved').length && /QR & poster/.test(await pg.locator('[data-afa=kit]').first().innerText()));
  ok('admin: the QR and poster code is not fetched before a panel is opened', libs.length === 0, libs);
  const kitOf = async id => {
    await pg.click(`[data-afa=kit][data-id=${id}]`); await pg.waitForSelector('canvas[data-afk=qr][data-ready]', { timeout: 15000 }); await pg.waitForSelector('[data-afk=bn] .bn-art', { timeout: 20000 }); await pg.waitForTimeout(500);
    return pg.evaluate(() => { const box = document.querySelector('[data-afkit]'), cv = box.querySelector('canvas'), link = box.querySelector('[data-afk=link]').value;
      /* read the canvas back module by module and compare it with a QR made from the link */
      const q = window.qrcode(0, 'M'); q.addData(link); q.make(); const nm = q.getModuleCount(), cell = 8, pad = 32, c = cv.getContext('2d'); let same = cv.width === nm * cell + pad * 2;
      for (let r = 0; r < nm && same; r++) for (let k = 0; k < nm; k++) { const d = c.getImageData(pad + k * cell + 4, pad + r * cell + 4, 1, 1).data; if ((d[0] < 128) !== q.isDark(r, k)) { same = false; break; } }
      const art = box.querySelector('[data-afk=bn] .bn-art'); return { link, same, panels: document.querySelectorAll('[data-afkit]').length, fitW: Math.round(box.querySelector('.bn-fit').getBoundingClientRect().width), artW: Math.round(art.getBoundingClientRect().width), posterName: (art.querySelector('[data-bn-name]') || {}).textContent || '', posterQr: !!art.querySelector('[data-bn-qr] svg, [data-bn-qr] img, [data-bn-qr] canvas') || (art.querySelector('[data-bn-qr]') || { innerHTML: '' }).innerHTML.length > 50, own: window.CHAFF.linkOf(box.querySelector('canvas').getAttribute('data-code')) }; });
  };
  let k2 = await kitOf('u2');
  ok('admin: the panel shows the partner\'s own link (site address + ?a=code)', k2.link === base + '/?a=XYZ2345' && k2.link === k2.own, k2.link);
  ok('admin: the QR on screen is the QR of exactly that link', k2.same);
  ok('admin: the poster preview carries the partner\'s name and a QR', /Old Partner/.test(k2.posterName) && k2.posterQr, k2);
  ok('admin: the poster preview is scaled to fit its box (not spilling over the page)', k2.fitW <= 302 && k2.fitW >= 200 && Math.abs(k2.artW - k2.fitW) <= 3, [k2.fitW, k2.artW]);
  ok('admin: both helper scripts were fetched once the panel opened', libs.includes('qrcode.js') && libs.some(x => /affiliate-banner\.js/.test(x)), libs);
  let [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 30000 }), pg.click('[data-afa=kpdf]')]);
  const pdfPath = await dl.path(), pdfHead = fs.readFileSync(pdfPath).slice(0, 5).toString();
  if (process.env.KEEP) fs.copyFileSync(pdfPath, process.env.KEEP + '/poster-XYZ2345.pdf');
  ok('admin: "Download poster (PDF)" saves chaatro-poster-<code>.pdf, a real PDF', dl.suggestedFilename() === 'chaatro-poster-XYZ2345.pdf' && pdfHead === '%PDF-' && fs.statSync(pdfPath).size > 50000, [dl.suggestedFilename(), pdfHead]);
  [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 15000 }), pg.click('[data-afa=kqr]')]);
  if (process.env.KEEP) fs.copyFileSync(await dl.path(), process.env.KEEP + '/qr-XYZ2345.png');
  ok('admin: "Download QR (PNG)" saves a PNG named after the code', dl.suggestedFilename() === 'chaatro-qr-XYZ2345.png' && fs.readFileSync(await dl.path()).slice(1, 4).toString() === 'PNG', dl.suggestedFilename());
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await pg.click('[data-afa=kcopy]'); await pg.waitForTimeout(300);
  ok('admin: Copy says "Copied"', /Copied/.test(await pg.locator('[data-afa=kcopy]').innerText()));
  /* the second approved partner: its own link, QR and name; only one panel open at a time */
  await pg.click('[data-afa=kit][data-id=u2]'); await pg.waitForTimeout(300);
  ok('admin: the button closes the panel again', await pg.locator('[data-afkit]').count() === 0);
  k2 = await kitOf('u1');
  ok('admin: the other partner gets their own link, QR and name on the poster', k2.link === base + '/?a=ABC2345' && k2.same && /Karim Uddin/.test(k2.posterName) && k2.panels === 1, k2);
  ok('admin: opening a panel sends nothing to the server', !AFF.posts.some(p => /kit|qr|poster/i.test(JSON.stringify(p))));
  ok('no page errors (admin)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();
  ({ pg, errs, ctx } = await open('admin', 'academic', '#a-affiliates', true)); await pg.waitForTimeout(800);
  ok('admin (academic level): no access to affiliate partners', !/Karim Uddin/.test(await pg.locator('#app').innerText())); await ctx.close();

  console.log(bad ? bad + ' failed' : 'all passed'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
