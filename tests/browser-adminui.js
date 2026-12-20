/* The admin panel's shared look in a real browser: one style for every form control, labels above their boxes, section cards coloured
   by what they hold, and the same quick date buttons (Today / 7 days / 30 days / This month) on every page with a From / To pair. */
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

  /* ================= the admin panel's shared look ================= */
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = new Date(), ago = n => { const d = new Date(today); d.setDate(d.getDate() - n); return d; };
  const adminAt = async h => { const o = await open('admin', 'super', h, true); await o.pg.setViewportSize({ width: 1366, height: 900 }); await o.pg.waitForTimeout(1300); o.reqs = []; o.pg.on('request', r => { const u = new URL(r.url()); if (u.pathname.startsWith('/api/')) o.reqs.push(u.pathname + u.search); }); return o; };
  const quick = pg => pg.evaluate(() => Array.from(document.querySelectorAll('.pt-main .dq .dq-b')).filter(b => b.getBoundingClientRect().width > 0).map(b => b.textContent.trim()));
  let o;

  /* ---- form controls, labels and card colours (Affiliate partners) ---- */
  o = await adminAt('#a-affiliates');
  /* the page has four sections now (Partners, Affiliate managers, Payments, Settings): the cards and the drop-down are collected from each */
  const st = await o.pg.evaluate(async () => {
    const go = async v => { document.querySelector('[data-afa=view][data-view=' + v + ']').click(); await new Promise(r => setTimeout(r, 250)); };
    const cardsOf = () => Array.from(document.querySelectorAll('.pt-main .pc')).map(c => ({ t: (c.querySelector('header h3') || {}).textContent || '', k: (c.className.match(/pc-k-\w+/) || [''])[0], edge: getComputedStyle(c).borderLeftWidth, head: getComputedStyle(c.querySelector('header')).backgroundColor, bg: getComputedStyle(c).backgroundColor }));
    const selEl = document.querySelector('.pt-main .pc select'), selLook0 = getComputedStyle(selEl).appearance || getComputedStyle(selEl).webkitAppearance, selH0 = Math.round(selEl.getBoundingClientRect().height);
    let all = cardsOf(); await go('payments'); all = all.concat(cardsOf()); await go('settings'); all = all.concat(cardsOf());
    const box = document.querySelector('[data-aff=srate]'), lab = box.closest('label'), cap = lab.querySelector('small'), sel = { fake: true };
    const save = lab.parentElement.querySelector('.btn'), cs = getComputedStyle(box), r = e => e.getBoundingClientRect();
    const cards = all;
    return { radius: cs.borderTopLeftRadius, bw: cs.borderTopWidth, h: Math.round(r(box).height), capAbove: r(cap).bottom <= r(box).top + 1 && Math.abs(r(cap).left - r(box).left) < 3, saveLine: Math.abs(r(save).bottom - r(box).bottom), selLook: selLook0, selH: selH0, cards };
  });
  ok('a number box has the shared look (rounded, thin border, 40px high)', st.radius === '10px' && /^1(\.5)?px$/.test(st.bw) && st.h === 40, st);
  ok('the label sits right above its box, on the same left edge', st.capAbove, st);
  ok('the Save button stands on the same bottom line as the boxes', st.saveLine <= 2, st.saveLine);
  ok('a drop-down has the same height and its own arrow, not the browser default', st.selLook === 'none' && st.selH === 40, st);
  const kind = t => (st.cards.find(c => c.t.indexOf(t) === 0) || {}).k;
  ok('card colour by meaning: Settings blue, Withdrawal requests amber', kind('Settings') === 'pc-k-set' && kind('Withdrawal requests') === 'pc-k-wait', st.cards.map(c => c.t + ':' + c.k));
  ok('every card has a coloured left edge and a heading strip darker than its body', st.cards.length >= 3 && st.cards.every(c => c.edge === '5px' && c.head !== c.bg && c.head !== 'rgba(0, 0, 0, 0)'), st.cards);
  ok('different sections get different heading colours', new Set(st.cards.map(c => c.head)).size >= 3, st.cards.map(c => c.head));
  ok('no page error (affiliates)', !o.errs.length, o.errs.slice(0, 2)); await o.ctx.close();

  /* ---- quick dates: Intro classes (boxes + a Search button) ---- */
  o = await adminAt('#a-demo');
  ok('Demo classes: the four quick date buttons are there', (await quick(o.pg)).join('|') === 'Today|7 days|30 days|This month', await quick(o.pg));
  await o.pg.click('.pt-main .dq [data-dq="7"]'); await o.pg.waitForTimeout(900);
  const dq = o.reqs.filter(x => /^\/api\/admin\/demo/.test(x)).pop() || '';
  ok('Demo classes: "7 days" searches from 6 days ago to today', dq.indexOf('from=' + iso(ago(6))) > 0 && dq.indexOf('to=' + iso(today)) > 0, dq);
  ok('Demo classes: the two date boxes show the range', await o.pg.evaluate(a => document.querySelector('[data-dmf=afrom]').value === a[0] && document.querySelector('[data-dmf=ato]').value === a[1], [iso(ago(6)), iso(today)]));
  const lay = await o.pg.evaluate(() => { const r = e => e.getBoundingClientRect(), a = document.querySelector('[data-dmf=afrom]'), b = document.querySelector('[data-dmf=astatus]'), q = document.querySelector('[data-dmf=aq]'); return [r(a).bottom, r(b).bottom, r(q).bottom, r(a).height, r(b).height, r(q).height].map(Math.round); });
  ok('Demo classes: search box, drop-down and date box are the same height on one line', lay[0] === lay[1] && lay[1] === lay[2] && lay[3] === lay[4] && lay[4] === lay[5], lay);
  ok('no page error (demo)', !o.errs.length, o.errs.slice(0, 2)); await o.ctx.close();

  /* ---- quick dates: Payments (a search form) ---- */
  o = await adminAt('#a-payments');
  { const q = await quick(o.pg); ok('Payments: every search bar has the same four quick date buttons', q.length >= 4 && q.length % 4 === 0 && q.every((x, i) => x === ['Today', '7 days', '30 days', 'This month'][i % 4]), q); }
  await o.pg.locator('.pt-main .fbar .dq [data-dq="month"]').locator('visible=true').first().click(); await o.pg.waitForTimeout(900);
  const first = new Date(today.getFullYear(), today.getMonth(), 1), pq = o.reqs.filter(x => /from=/.test(x)).pop() || '';
  ok('Payments: "This month" searches from the 1st to today', pq.indexOf('from=' + iso(first)) > 0 && pq.indexOf('to=' + iso(today)) > 0, pq || o.reqs.slice(-4));
  ok('no page error (payments)', !o.errs.length, o.errs.slice(0, 2)); await o.ctx.close();

  /* ---- quick dates: Dashboard sources (boxes that search by themselves) ---- */
  o = await adminAt('#a-home');
  ok('Dashboard: the same four quick date buttons in Sources', (await quick(o.pg)).join('|') === 'Today|7 days|30 days|This month', await quick(o.pg));
  await o.pg.click('.pt-main [data-dqbox] [data-dq="30"]'); await o.pg.waitForTimeout(1200);
  const sq = o.reqs.filter(x => /from=/.test(x)).pop() || '';
  ok('Dashboard: "30 days" asks for 29 days ago to today', sq.indexOf('from=' + iso(ago(29))) > 0 && sq.indexOf('to=' + iso(today)) > 0, sq || o.reqs.slice(-4));
  ok('Dashboard: both boxes keep the range after the page redraws', await o.pg.evaluate(a => document.querySelector('input[data-adsrc=from]').value === a[0] && document.querySelector('input[data-adsrc=to]').value === a[1], [iso(ago(29)), iso(today)]));
  ok('Dashboard: no card says "Teacher"', !/Teacher/.test(await o.pg.locator('.pt-main').innerText()));
  await o.ctx.close();

  /* ---- "Edit as": the second button beside "View as", armed by the first press, started by the second ---- */
  o = await adminAt('#a-students');
  const ea = await o.pg.evaluate(async () => {
    const calls = []; window.CHAUTH.startViewAs = async (uid, edit) => { calls.push([uid, !!edit]); return { ok: true }; };
    const host = document.createElement('p'); host.id = 'va-test'; host.innerHTML = window.PX.viewAsBtn('11111111-1111-4111-8111-111111111111', 'teacher'); document.querySelector('.pt-main').appendChild(host);
    const btns = Array.from(host.querySelectorAll('button')), labels = btns.map(b => b.textContent.trim()), ed = host.querySelector('[data-edit]');
    ed.click(); await new Promise(r => setTimeout(r, 150));
    const armed = { text: ed.textContent, cls: ed.classList.contains('is-armed'), calls: calls.length };
    ed.click(); await new Promise(r => setTimeout(r, 200));
    const after = calls.slice();
    host.querySelector('button:not([data-edit])').disabled = false; host.querySelector('button:not([data-edit])').click(); await new Promise(r => setTimeout(r, 200));
    return { labels, armed, after, all: calls, stu: (() => { const d = document.createElement('p'); d.innerHTML = window.PX.viewAsBtn('22222222-2222-4222-8222-222222222222', 'student'); return Array.from(d.querySelectorAll('button')).map(b => b.textContent.trim()); })() };
  });
  ok('a super admin sees "View as mentor" and "Edit as mentor"', ea.labels.length === 2 && /View as mentor/.test(ea.labels[0]) && /Edit as mentor/.test(ea.labels[1]), ea.labels);
  ok('a student has "View as student" only, no edit button', ea.stu.length === 1 && /View as student/.test(ea.stu[0]), ea.stu);
  ok('the first press on "Edit as" only asks to confirm; nothing starts', ea.armed.calls === 0 && ea.armed.cls && /Press again/.test(ea.armed.text), ea.armed);
  ok('the second press starts edit mode for that account', ea.after.length === 1 && ea.after[0][1] === true && /^1111/.test(ea.after[0][0]), ea.after);
  ok('"View as" still starts the read-only mode at once', ea.all.length === 2 && ea.all[1][1] === false, ea.all);
  await o.ctx.close();

  console.log(bad ? bad + ' failed' : 'all passed'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
