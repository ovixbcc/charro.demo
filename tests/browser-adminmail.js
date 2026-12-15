/* Real-browser check of the admin's phone & photo box in the Mentors CRM "Open" box: it shows the number on file, saves a new one, and changes the picture. */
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


const MID = '00000000-0000-4000-8000-0000000000a1', N1 = '00000000-0000-4000-8000-0000000000b1', N2 = '00000000-0000-4000-8000-0000000000b2', SID = '00000000-0000-4000-8000-0000000000c1';
const POSTS = [];
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  let bad = 0; const ok = (name, cond, extra) => { if (cond) console.log('PASS', name); else { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
  const run = async (level, hash) => {
    ROLE = 'admin';
    const ctx = await br.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.route('**/*', async rt => { const rq = rt.request(), u = new URL(rq.url()); if (u.hostname !== '127.0.0.1') return rt.abort(); if (u.pathname.startsWith('/api/')) {
      let a;
      if (u.pathname === '/api/admin/mail') { const b = JSON.parse(rq.postData() || '{}'); POSTS.push(b); a = { ok: true, to: 'x@example.com', files: (b.files || []).length }; }
      else if (u.pathname === '/api/admin/teachers' && u.searchParams.get('view') === 'notapplied') a = { ok: true, notApplied: { total: 2, rows: [{ id: N1, sid: 20011, name: 'Nila Akter', email: 'nila@example.com', phone: '', joined: '2026-12-10T05:00:00Z' }, { id: N2, sid: 20012, name: 'Omar Faruk', email: 'omar@example.com', phone: '01711111111', joined: '2026-12-11T05:00:00Z' }] } };
      else if (u.pathname === '/api/admin/teachers') a = { ok: true, teachers: { total: 1, rows: [{ id: MID, sid: 20001, name: 'Mr T', email: 't@example.com', phone: '01822222222', joined: '2026-11-01' }] }, applications: { total: 0, rows: [] } };
      else if (u.pathname === '/api/admin/students') a = { ok: true, total: 1, page: 1, size: 10, students: [{ id: SID, sid: 20021, name: 'Sara Student', email: 'sara@example.com', phone: '01911111111', role: 'student', joined: '2026-12-01T00:00:00Z', orders: [] }] };
      else if (u.pathname === '/api/admin/data') a = { ok: true, rows: [], next: null, done: [] };
      else { a = answer(u.pathname + u.search); if (u.pathname === '/api/me' && !u.search && a && a.ok) a.level = level; }
      return rt.fulfill({ status: a.__s || 200, contentType: 'application/json', body: JSON.stringify(a) }); } return rt.continue(); });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
    await pg.goto(base + '/#home'); await pg.waitForTimeout(600);
    await pg.evaluate(async uid => { const A = window.CHAUTH; A.token = async () => 'tok'; A.settled = true; A.provisional = false; A.user = { id: uid, email: 'adm@example.com', name: 'Admin', avatar: '' }; A._rid = null; A.orders = async () => []; await A.loadRole(); window.dispatchEvent(new Event('chauth')); }, UID);
    await pg.evaluate(h => { location.hash = h; }, hash); await pg.waitForTimeout(2500);
    return { pg, errs, ctx };
  };
  let { pg, errs, ctx } = await run('super', '#a-teachers');
  ok('the Mentors CRM has four tabs including Not applied yet', await pg.evaluate(() => [...document.querySelectorAll('.ptabs [data-k="tg"]')].map(b => b.dataset.v).join()) === 'list,na,groups,mg');
  ok('an approved mentor row has an Email button', !!(await pg.$('[data-pa="mailopen"][data-id="' + MID + '"]')));
  await pg.click('.ptabs [data-k="tg"][data-v="na"]'); await pg.waitForTimeout(1500);
  const txt = await pg.evaluate(() => document.querySelector('main, #app, body').innerText);
  ok('Not applied yet lists the two people with their e-mail and an Email button each', /Nila Akter/.test(txt) && /omar@example.com/.test(txt) && (await pg.$$('[data-pa="mailopen"]')).length === 2, txt.slice(0, 200));
  ok('the tab shows its count', await pg.evaluate(() => /Not applied yet \(2\)|এখনো আবেদন করেননি \([২2]\)/.test(document.querySelector('.ptabs').innerText)));
  await pg.click('[data-pa="mailopen"][data-id="' + N1 + '"]'); await pg.waitForTimeout(500);
  ok('the Email box opens for that person', await pg.evaluate(() => { const b = document.querySelector('#pmodal .mail-box'); return !!b && /Nila Akter/.test(b.innerText) && /nila@example.com/.test(b.innerText); }));
  await pg.click('#pmodal [data-pa="mailsend"]'); await pg.waitForTimeout(300);
  ok('an empty form is not sent and says why', !POSTS.length && (await pg.evaluate(() => document.querySelector('#pmodal [data-mb-msg]').textContent)).length > 0);
  await pg.fill('#pmodal [data-mb-sub]', 'Please apply again'); await pg.fill('#pmodal [data-mb-msg-in]', 'Hello Nila,\n\nPlease send your application: https://www.chaatro.com/#become');
  const PDF = Buffer.from('%PDF-1.4 hello'), EXE = Buffer.from('MZ....');
  await pg.setInputFiles('#pmodal [data-pc="mailfile"]', [{ name: 'Guide.pdf', mimeType: 'application/pdf', buffer: PDF }, { name: 'virus.exe', mimeType: 'application/octet-stream', buffer: EXE }]); await pg.waitForTimeout(600);
  ok('a PDF is attached, an .exe is refused with a message', await pg.evaluate(() => { const l = document.querySelector('#pmodal [data-mb-files]').innerText; return /Guide\.pdf/.test(l) && !/virus/.test(l) && document.querySelector('#pmodal [data-mb-msg]').textContent.length > 0; }));
  await pg.setInputFiles('#pmodal [data-pc="mailfile"]', [{ name: 'b.png', mimeType: 'image/png', buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2]) }, { name: 'c.png', mimeType: 'image/png', buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 3]) }, { name: 'd.png', mimeType: 'image/png', buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 4]) }]); await pg.waitForTimeout(600);
  ok('no more than 3 files are kept', (await pg.$$('#pmodal [data-pa="mailrm"]')).length === 3);
  await pg.click('#pmodal [data-pa="mailrm"][data-i="2"]'); await pg.waitForTimeout(200);
  ok('a file can be removed again', (await pg.$$('#pmodal [data-pa="mailrm"]')).length === 2);
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT });
  await pg.evaluate(() => { const b = document.querySelector('#pmodal [data-pa="mailsend"]'); b.click(); b.click(); }); await pg.waitForTimeout(900);
  ok('Send posts the account id, subject, message and the files once (a double click is one mail)', POSTS.length === 1 && POSTS[0].id === N1 && POSTS[0].subject === 'Please apply again' && /chaatro\.com\/#become/.test(POSTS[0].message) && POSTS[0].files.length === 2 && POSTS[0].files[0].name === 'Guide.pdf' && Buffer.from(POSTS[0].files[0].data, 'base64').equals(PDF) && /^[A-Za-z0-9_-]{8,60}$/.test(POSTS[0].key) && !('email' in POSTS[0]) && !('to' in POSTS[0]), POSTS[0] && Object.keys(POSTS[0]));
  ok('the box closes after sending', !(await pg.$('#pmodal .mail-box')));
  ok('no page errors', !errs.length, [...new Set(errs)].slice(0, 3));
  await ctx.close();
  ({ pg, errs, ctx } = await run('super', '#a-students'));
  ok('the Students CRM has an Email button on the row', !!(await pg.$('[data-pa="mailopen"][data-id="' + SID + '"]')));
  await ctx.close();
  ({ pg, errs, ctx } = await run('accounts', '#a-students'));
  ok('an Accounts level admin gets no Email button', (await pg.$$('[data-pa="mailopen"]')).length === 0 && !!(await pg.$('[data-ad="stuview"]')));
  ok('no page errors (accounts run)', !errs.length, [...new Set(errs)].slice(0, 3));
  console.log(bad ? bad + ' failed' : 'all passed'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
