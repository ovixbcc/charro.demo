/* Real-browser check of the admin's phone & photo box in the Mentors CRM "Open" box: it shows the number on file, saves a new one, and changes the picture. */
const { chromium } = require('playwright');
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


const MID = '00000000-0000-4000-8000-0000000000a1';
const ACC = { name: 'Mr T', phone: '01822222222', photo: '', posts: [] };
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
  let bad = 0; const ok = (name, cond, extra) => { if (cond) console.log('PASS', name); else { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
  const run = async level => {
    ROLE = 'admin';
    const ctx = await br.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.route('**/*', async rt => { const rq = rt.request(), u = new URL(rq.url()); if (u.hostname !== '127.0.0.1') return rt.abort(); if (u.pathname.startsWith('/api/')) {
      let a;
      if (u.pathname === '/api/admin/account') { if (rq.method() === 'POST') { const b = JSON.parse(rq.postData() || '{}'); ACC.posts.push(b); if (b.name !== undefined) { if (String(b.name).trim().length < 2) a = { __s: 400, ok: false, code: 'BAD_NAME' }; else { ACC.name = String(b.name).trim(); a = { ok: true, name: ACC.name }; } } else if (b.phone !== undefined) { if (!/^01\d{9}$/.test(b.phone)) a = { __s: 400, ok: false, code: 'BAD_PHONE' }; else { ACC.phone = b.phone; a = { ok: true, phone: b.phone }; } } else { ACC.photo = b.avatar; a = { ok: true, photo: b.avatar }; } } else a = { ok: true, id: MID, role: 'teacher', name: ACC.name, email: 't@example.com', phone: ACC.phone, phoneFrom: 'application', photo: ACC.photo }; }
      else if (u.pathname === '/api/admin/teachers' && u.searchParams.get('view') === 'profile') a = { ok: true, profiles: { [MID]: { pct: 80, submitted: false, checks: { video: true, bio: true, headline: true, edu: true, drive: false } } } };
      else if (u.pathname === '/api/admin/teachers') a = { ok: true, teachers: { total: 1, rows: [{ id: MID, sid: 20001, name: 'Mr T', email: 't@example.com', phone: ACC.phone, joined: '2026-11-01' }] }, applications: { total: 0, rows: [] } };
      else if (u.pathname === '/api/admin/data') a = { ok: true, rows: [], next: null, done: [] };
      else { a = answer(u.pathname + u.search); if (u.pathname === '/api/me' && !u.search && a && a.ok) a.level = level; }
      return rt.fulfill({ status: a.__s || 200, contentType: 'application/json', body: JSON.stringify(a) }); } return rt.continue(); });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
    await pg.goto(base + '/#home'); await pg.waitForTimeout(600);
    await pg.evaluate(async uid => { const A = window.CHAUTH; A.token = async () => 'tok'; A.settled = true; A.provisional = false; A.user = { id: uid, email: 'adm@example.com', name: 'Admin', avatar: '' }; A._rid = null; A.orders = async () => []; await A.loadRole(); window.dispatchEvent(new Event('chauth')); }, UID);
    await pg.evaluate(() => { location.hash = '#a-teachers'; }); await pg.waitForTimeout(2500);
    return { pg, errs, ctx };
  };
  let { pg, errs, ctx } = await run('super');
  const row = await pg.locator('table tbody tr').first().innerText();
  ok('the Mentors CRM shows the profile percentage and what is missing', /80%/.test(row) && /Drive link/.test(row), row);
  const rows = () => pg.locator('[data-pa="tchview"]').count();
  await pg.getByRole('button', { name: /^Complete \(0\)/ }).or(pg.getByRole('tab', { name: /^Complete \(0\)/ })).first().click(); await pg.waitForTimeout(600);
  ok('the "Complete" filter hides a mentor whose profile is not complete', await rows() === 0);
  await pg.getByRole('button', { name: /^Not complete \(1\)/ }).or(pg.getByRole('tab', { name: /^Not complete \(1\)/ })).first().click(); await pg.waitForTimeout(600);
  ok('the "Not complete" filter shows them', await rows() === 1);
  await pg.click('[data-pa="tchview"]'); await pg.waitForTimeout(1200);
  ok('the View box lists each item', /Profile: 80%/i.test(await pg.locator('#pmodal').innerText()) && await pg.locator('#pmodal .pc-list li').count() === 6);
  ok('the View box shows the phone number the mentor gave', await pg.evaluate(() => document.querySelector('#pmodal .prof-kv').innerText.includes('01822222222')));
  ok('the Open box has the admin phone & photo box, filled with the number on file', (await pg.evaluate(() => { const i = document.querySelector('#pmodal .acct-box [data-acct-phone]'); return i ? i.value + '|' + i.disabled : 'none'; })) === '01822222222|false');
  await pg.fill('#pmodal .acct-box [data-acct-phone]', 'hello'); await pg.click('#pmodal [data-pa="acctphone"]'); await pg.waitForTimeout(600);
  ok('a wrong number shows a message and is not saved', ACC.phone === '01822222222' && /valid phone/i.test(await pg.evaluate(() => document.querySelector('#pmodal [data-acct-msg]').textContent)));
  await pg.fill('#pmodal .acct-box [data-acct-phone]', '01733333333'); await pg.click('#pmodal [data-pa="acctphone"]'); await pg.waitForTimeout(600);
  ok('a new number is saved on the server and confirmed', ACC.phone === '01733333333' && /saved/i.test(await pg.evaluate(() => document.querySelector('#pmodal [data-acct-msg]').textContent)), ACC.phone);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAFElEQVQYlWP8z8Dwn4EIwDiqEF8hAHGnBAE/3bwmAAAAAElFTkSuQmCC', 'base64');
  await pg.setInputFiles('#pmodal [data-pc="acctphoto"]', { name: 'me.png', mimeType: 'image/png', buffer: png }); await pg.waitForTimeout(1500);
  ok('a new picture is sent as a small image and shown in the box', /^data:image\/(jpeg|png|webp);base64,/.test(ACC.photo) && ACC.photo.length < 300000 && !!(await pg.$('#pmodal [data-acct-ph] img')), ACC.photo.slice(0, 30));
  /* a Super admin corrects the name */
  ok('a Super admin gets a Name box, filled with the name on file', (await pg.evaluate(() => { const i = document.querySelector('#pmodal .acct-box [data-acct-name]'); return i ? i.value + '|' + i.disabled : 'none'; })) === 'Mr T|false');
  await pg.fill('#pmodal .acct-box [data-acct-name]', 'x'); await pg.click('#pmodal [data-pa="acctname"]'); await pg.waitForTimeout(600);
  ok('a name that is too short shows a message and is not saved', ACC.name === 'Mr T' && /proper name/i.test(await pg.evaluate(() => document.querySelector('#pmodal [data-acct-msg]').textContent)));
  await pg.fill('#pmodal .acct-box [data-acct-name]', 'Md. Rahim Uddin'); await pg.click('#pmodal [data-pa="acctname"]'); await pg.waitForTimeout(600);
  ok('a new name is saved on the server and confirmed', ACC.name === 'Md. Rahim Uddin' && /Name saved/i.test(await pg.evaluate(() => document.querySelector('#pmodal [data-acct-msg]').textContent)) && ACC.posts.some(p => p.name === 'Md. Rahim Uddin' && p.id), ACC.name);
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT });
  ok('no page errors', !errs.length, [...new Set(errs)].slice(0, 3));
  await ctx.close();
  ({ pg, errs, ctx } = await run('academic'));
  await pg.click('[data-pa="tchview"]'); await pg.waitForTimeout(1200);
  ok('an Academic admin gets the phone & photo box but no Name box', !!(await pg.$('#pmodal .acct-box [data-acct-phone]')) && !(await pg.$('#pmodal .acct-box [data-acct-name]')));
  await ctx.close();
  ({ pg, errs, ctx } = await run('accounts'));
  const has = await pg.evaluate(() => { const b = document.querySelector('[data-pa="tchview"]'); if (b) b.click(); return !!b; }); await pg.waitForTimeout(800);
  ok('an Accounts level admin does not get the box', !(await pg.$('.acct-box')), has);
  ok('no page errors (second run)', !errs.length, [...new Set(errs)].slice(0, 3));
  console.log(bad ? bad + ' failed' : 'all passed'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
