/* Real-browser check of the admin's "View course": a course waiting for approval opens as the website's own course page with an admin bar,
   it is never listed or sold, and Approve / Reject from the bar decide the request back on the Courses page. */
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || require('path').join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.ico': 'image/x-icon', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const UID = '11111111-1111-4111-8111-111111111111';
const tid = 't1';
const mkCourse = (i, o) => Object.assign({ id: 'c' + i, teacher: tid, state: 'live', subject: 'math', program: 'ssc', kind: 'regular', medium: 'em', formats: ['group', 'one'], base: 3000, months: 3, cpw: 2, weeks: 12, start: '2027-01-10', seats: 7, days: ['sat', 'mon', 'wed'], time: { bn: '৭টা', en: '7:00 PM' },
  title: { bn: 'এইচএসসি আইসিটি সম্পূর্ণ কোর্স ' + i, en: "What's new on AI — a very long course title for testing " + i }, short: { bn: 'বিবরণ বিবরণ', en: 'A longer course summary that goes on for a while so we can see wrapping.' },
  rating: 4.6, reviews: 3, enrolled: 7, featured: i < 3, thumb: '', topics: ['Topic one', 'Topic two'],
  plans: { group: [{ key: 'full', m: 0, actual: 3000, disc: 2700 }, { key: 'month', m: 1, actual: 1000, disc: 900 }], one: [{ key: 'full', m: 0, actual: 6000, disc: 5400 }] } }, o || {});
const SECS = [{ id: 'c1', no: 1, days: ['sat', 'mon'], time: { bn: '৭টা', en: '7:00 PM' }, slots: null, start: '2027-01-10', cap: 7, left: 5, full: false }, { id: 'c1_s2', no: 2, days: ['tue', 'thu'], time: { bn: '৮টা', en: '8:30 PM' }, slots: null, start: '2027-01-12', cap: 7, left: 0, full: true }, { id: 'c1_s3', no: 3, days: ['fri'], time: { bn: '৯টা', en: '9:00 AM' }, slots: null, start: '2027-01-15', cap: 7, left: 7, full: false }];
const CAT = { ok: true, sections: [mkCourse(1, { id: 'c1_s2', parent: 'c1', secNo: 2, days: ['tue', 'thu'] })], courses: [1, 2, 3, 4].map(i => mkCourse(i, i === 1 ? { secs: SECS } : {})), teachers: [{ id: tid, n: { bn: 'মাহমুদুল হাসান', en: 'Mahmudul Hasan' }, inst: { bn: 'ঢাকা বিশ্ববিদ্যালয়', en: 'University of Dhaka' }, inst2: { bn: 'রাজশাহী কলেজ', en: 'Rajshahi College' }, dept: { bn: 'হিসাববিজ্ঞান', en: 'Accounting and Information Systems' }, yr: { bn: '', en: '' }, subs: ['math'], exp: 9, bio: { bn: 'মাহমুদুল হাসান University of Dhaka-এ Accounting and Information Systems বিভাগে পড়ছেন এবং ৯ বছর ধরে পড়াচ্ছেন।', en: 'bio' }, rating: 4.6, reviews: 3, students: 7, badges: ['id', 'edu', 'cv'], feat: {}, certs: [], co: [], web: { tagline: 'Tagline', edu: [{ t: 'BSc', o: 'Dhaka University', y: '2014', d: 'CGPA' }], special: ['A', 'B'], interests: ['x'], hobbies: ['y'] } }], bundles: [], programs: [], ctypes: [], subjects: [], coupons: [], mine: { courses: [], teachers: [] } };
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

/* a small stand-in for /api/admin/data: it keeps what the panel saves, so the test can see what really reached the server */
const REQ = (id, title) => ({ id, tid, title, program: 'ssc', subject: 'math', kind: 'regular', medium: 'em', weeks: 12, cpw: 2, days: ['sat', 'mon'], time: '7:00 PM', formats: ['group'], status: 'review', date: '2026-12-10', video: '', desc: 'A course waiting for the admin.', plans: { group: [{ key: 'full', m: 0, actual: 3000, disc: 2700 }] } });
const STORE = { course_requests: { nA: { data: REQ('nA', 'Waiting Course Alpha'), version: 1 }, nB: { data: REQ('nB', 'Waiting Course Beta'), version: 1 } } };
const adminData = (u, method, post) => {
  if (method === 'POST') { const done = []; ((post && post.ops) || []).forEach(o => { const col = STORE[o.c] || (STORE[o.c] = {}); if (o.op === 'delete') delete col[o.id]; else { const v = ((col[o.id] || {}).version || 0) + 1; col[o.id] = { data: o.data, version: v }; done.push({ c: o.c, id: o.id, version: v }); } }); return { ok: true, done }; }
  const c = u.searchParams.get('c'); if (!c) return { ok: true, rows: [], next: null };
  return { ok: true, rows: Object.keys(STORE[c] || {}).map(id => ({ id, data: STORE[c][id].data, version: STORE[c][id].version })), next: null };
};
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  let bad = 0; const ok = (name, cond, extra) => { if (cond) console.log('PASS', name); else { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
  ROLE = 'admin';
  const ctx = await br.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.route('**/*', async rt => { const rq = rt.request(), u = new URL(rq.url()); if (u.hostname !== '127.0.0.1') return rt.abort(); if (u.pathname.startsWith('/api/')) {
    let a;
    if (u.pathname === '/api/admin/data') { let post = null; try { post = JSON.parse(rq.postData() || 'null'); } catch (e) {} a = adminData(u, rq.method(), post); }
    else if (u.pathname === '/api/admin/teachers') a = { ok: true, teachers: { total: 1, rows: [{ id: tid, sid: 20001, name: 'Mr T', email: 't@example.com', joined: '2026-11-01' }] }, applications: { total: 0, rows: [] } };
    else a = answer(u.pathname + u.search);
    return rt.fulfill({ status: a.__s || 200, contentType: 'application/json', body: JSON.stringify(a) }); } return rt.continue(); });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
  await pg.goto(base + '/#home'); await pg.waitForTimeout(600);
  await pg.evaluate(async uid => { const A = window.CHAUTH; A.token = async () => 'tok'; A.settled = true; A.provisional = false; A.user = { id: uid, email: 'adm@example.com', name: 'Admin', avatar: '' }; A._rid = null; A.orders = async () => []; await A.loadRole(); window.dispatchEvent(new Event('chauth')); }, UID);
  const where = () => pg.evaluate(() => location.hash || (window.CH && CH.routeHash ? CH.routeHash() : ''));
  await pg.evaluate(() => { location.hash = '#a-courses'; }); await pg.waitForTimeout(2500);
  ok('the waiting course has a View course button', !!(await pg.$('[data-pa="cpv"][data-id="nA"]')));
  await pg.click('[data-pa="cpv"][data-id="nA"]'); await pg.waitForTimeout(1200);
  ok('it opens the website course page', /-pv-nA$/.test(await where()) && !!(await pg.$('.phead-c')) && !!(await pg.$('#checkout')), await where());
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT });
  ok('the page shows the course title', await pg.evaluate(() => document.querySelector('#app').innerText.includes('Waiting Course Alpha')));
  ok('the admin bar is on top with Approve, Reject and Back', !!(await pg.$('.pv-bar [data-pa="pvok"]')) && !!(await pg.$('.pv-bar [data-pa="pvno"]')) && !!(await pg.$('.pv-bar [data-pa="pvback"]')));
  ok('the previewed course is not in the live list and nothing was saved', !(await pg.evaluate(() => COURSES.some(c => /^pv-/.test(c.id)))) && !Object.keys(STORE.courses || {}).some(k => /^pv-/.test(k)), Object.keys(STORE.courses || {}));
  await pg.evaluate(() => { const b = document.querySelector('[data-act="enroll"]'); b && b.click(); }); await pg.waitForTimeout(300);
  ok('it cannot be bought from the preview', /-pv-nA$/.test(await where()), await where());
  const before = Object.keys(STORE.courses || {}).length;
  await pg.click('.pv-bar [data-pa="pvok"]');
  try { await pg.waitForSelector('#pconfirm [data-cf="ok"]', { timeout: 15000 }); } catch (e) {}
  ok('Approve goes back to the Courses page and asks the usual confirmation', (await where()) === '#a-courses' && !!(await pg.$('#pconfirm [data-cf="ok"]')) && STORE.course_requests.nA.data.status === 'review', await where());
  await pg.fill('#pconfirm textarea', 'Looks good'); await pg.click('#pconfirm [data-cf="ok"]'); await pg.waitForTimeout(3000);
  const liveA = Object.values(STORE.courses || {}).filter(x => x.data && x.data.title && /Waiting Course Alpha/.test(x.data.title.en || ''));
  ok('approving returns to the Courses page', (await where()) === '#a-courses', await where());
  ok('approving saves the course as live on the server, once', liveA.length === 1 && !/^pv-/.test(liveA[0].data.id) && !liveA[0].data.preview, Object.keys(STORE.courses || {}));
  ok('the request is marked live on the server', STORE.course_requests.nA.data.status === 'live', STORE.course_requests.nA.data.status);
  await pg.click('[data-pa="cpv"][data-id="nB"]'); await pg.waitForTimeout(1200);
  await pg.click('.pv-bar [data-pa="pvno"]'); await pg.waitForTimeout(300);
  await pg.fill('#pmodal form[data-pf="pvrej"] [name="reason"]', 'Video missing'); await pg.click('#pmodal form[data-pf="pvrej"] button[type=submit]');
  try { await pg.waitForSelector('#pconfirm [data-cf="ok"]', { timeout: 15000 }); } catch (e) {}
  ok('the reason typed on the preview is already in the confirmation box', (await pg.evaluate(() => { const t = document.querySelector('#pconfirm textarea'); return t ? t.value : 'no box'; })) === 'Video missing');
  await pg.click('#pconfirm [data-cf="ok"]'); await pg.waitForTimeout(3000);
  const rb = STORE.course_requests.nB.data;
  ok('rejecting saves the reason on the server and publishes nothing', (await where()) === '#a-courses' && rb.status === 'rejected' && rb.reason === 'Video missing' && Object.keys(STORE.courses || {}).length === before + 1, [rb.status, rb.reason, Object.keys(STORE.courses || {})]);
  await pg.evaluate(() => { location.hash = '#course-pv-nZ'; }); await pg.waitForTimeout(1200);
  ok('a preview address with nothing behind it goes back to the admin list', (await where()) === '#a-courses', await where());
  ok('no page errors', !errs.length, [...new Set(errs)].slice(0, 3));
  console.log(bad ? bad + ' failed' : 'all passed'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
