/* Free introductory (demo) classes in a real browser: the button on a mentor's profile, the login prompt, the booking window and its confirmation,
   the mentor's Intro class page (switch, times, link, save, students who booked) and the admin's Demo classes list. */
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
      if (u.pathname === '/api/teacher' && post.op === 'demoget') a = { ok: true, settings: ST.settings, max: 10, bookings: BK };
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

  /* ---- a visitor on the mentor's profile ---- */
  let { pg, errs, ctx } = await open('visitor', null, '#teacher-' + tid, false);
  ok('the profile has the Book intro class button', await pg.locator('button[data-demo]').count() === 1 && /Book intro class/.test(await pg.locator('button[data-demo]').innerText()));
  await pg.click('button[data-demo]'); await pg.waitForTimeout(500);
  ok('a visitor is asked to log in first', await pg.locator('.dm-box [data-google]').count() === 1 && /Log in/i.test(await pg.locator('.dm-box').innerText()));
  ok('it is free and the booking form is not shown yet', await pg.locator('form[data-dm-form]').count() === 0);
  ok('no page errors (visitor)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();

  ({ pg, errs, ctx } = await open('visitor', null, '#checkout-c1', false)); await pg.waitForTimeout(900);
  { const o = await pg.evaluate(() => { const g = document.querySelector('.ck-wrap > .bt-form'), a = document.querySelector('.ck-wrap > .checkout'); const rg = g.getBoundingClientRect(), ra = a.getBoundingClientRect(); return { gTop: rg.top, aTop: ra.top, gW: Math.round(rg.width), aW: Math.round(ra.width) }; });
    ok('logged-out checkout: Google login box is above the course card', o.gTop < o.aTop, JSON.stringify(o));
    ok('logged-out checkout: login box and course card are the same width', Math.abs(o.gW - o.aW) <= 1, JSON.stringify(o)); }
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT });
  await ctx.close();
  ({ pg, errs, ctx } = await open('student', null, '#s-home', true)); await pg.waitForTimeout(2000);
  { const t = await pg.locator('#app').innerText(); ok('student portal: intro class still to come with a Join now button', /Math course|গণিত/.test(t) && /Join now/.test(t) && await pg.locator('.dm-row2 button[data-dm-join]').count() >= 1, t.slice(0, 200)); }
  { ok('student dashboard: summary boxes are links (courses, payments, next payment)', await pg.locator('.kpis a.kpi-l[href="#s-courses"]').count() === 1 && await pg.locator('.kpis a.kpi-l[href="#s-pay"]').count() >= 1, await pg.locator('.kpis').first().innerText().catch(() => 'none'));
    ok('student dashboard: course files shortcut', await pg.locator('[data-scfiles]').count() >= 1);
    await pg.click('.kpis a.kpi-l[href="#s-courses"]'); await pg.waitForTimeout(700);
    ok('student dashboard: the courses box opens My courses', (await pg.evaluate(() => location.hash)) === '#s-courses');
    ok('no page errors (student dashboard)', !errs.length, [...new Set(errs)].slice(0, 3)); }
  await ctx.close();
  ({ pg, errs, ctx } = await open('teacher', null, '#t-home', true)); await pg.waitForTimeout(2000);
  { const t = await pg.locator('#app').innerText();
    ok('mentor dashboard: Create course on top and linked boxes', /Create course/.test(t) && await pg.locator('.kpis a.kpi-l[href="#t-courses"]').count() >= 2 && await pg.locator('.kpis a.kpi-l[href="#t-earnings"]').count() >= 1 && await pg.locator('.kpis a.kpi-l[href="#t-students"]').count() === 1, t.slice(0, 300));
    ok('mentor with a course: no "Launch your first course"', !/Launch your first course/.test(t), t.slice(0, 200));
    await pg.click('.kpis a.kpi-l[href="#t-earnings"]'); await pg.waitForTimeout(700);
    ok('mentor dashboard: the earnings box opens the payout page', (await pg.evaluate(() => location.hash)) === '#t-earnings');
    ok('no page errors (mentor dashboard)', !errs.length, [...new Set(errs)].slice(0, 3)); }
  await ctx.close();
  ({ pg, errs, ctx } = await open('visitor', null, '#course-c1', false)); await pg.waitForTimeout(900);
  { const has = await pg.locator('.cd-hero-v .vp[data-act="ytplay"]').count();
    ok('course page has a playable video', has === 1);
    if (has) {
      await pg.click('.cd-hero-v .vp[data-act="ytplay"]'); await pg.waitForTimeout(300);
      ok('playing video is not floating while in view', await pg.locator('.vp-mini').count() === 0);
      await pg.evaluate(() => window.scrollTo(0, 1400)); await pg.waitForTimeout(600);
      const mini = () => pg.evaluate(() => { const v = document.querySelector('.vp-mini'); if (!v) return null; const r = v.getBoundingClientRect(), h = { bottom: Math.max.apply(null, Array.from(document.querySelectorAll('.hd, .sticky-tabs')).map(e => e.getBoundingClientRect()).filter(q => q.height && q.top < 140).map(q => q.bottom)) }, x = v.querySelector('.vp-x').getBoundingClientRect(), topEl = document.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2), bar = document.querySelector('.mbar'), br = bar && getComputedStyle(bar).display !== 'none' ? bar.getBoundingClientRect() : null;
        return { right: Math.round(innerWidth - r.right), underHeader: Math.round(r.top - h.bottom), w: Math.round(r.width), xFree: !!topEl && !!topEl.closest('.vp-x'), bottom: Math.round(r.bottom), barTop: br ? Math.round(br.top) : null, vw: innerWidth }; });
      const m = await mini(); const mleft = await pg.evaluate(() => { const v = document.querySelector('.vp-mini'); if (!v) return null; const r = v.getBoundingClientRect(); return { left: Math.round(r.left), bottom: Math.round(innerHeight - r.bottom) }; });
      ok('wide screen: the video floats small in the bottom-left corner (the Enroll box keeps the top-right)', !!m && !!mleft && mleft.left < 40 && mleft.bottom < 40 && m.w < 340, JSON.stringify([m, mleft]));
      if (process.env.SHOT2) await pg.screenshot({ path: process.env.SHOT2 });
      await pg.evaluate(() => window.scrollTo(0, 0)); await pg.waitForTimeout(600);
      ok('back at the top: the video returns to its place', await pg.locator('.vp-mini').count() === 0 && await pg.locator('.vp-slot iframe').count() === 1);
      await pg.evaluate(() => window.scrollTo(0, 1400)); await pg.waitForTimeout(500);
      await pg.click('.vp-mini .vp-x'); await pg.waitForTimeout(300);
      ok('the x closes the video', await pg.locator('iframe').count() === 0);
      /* on a phone the price bar sits at the bottom: the floating video must stay clear of it */
      await pg.setViewportSize({ width: 390, height: 780 }); await pg.goto(base + '/#home'); await pg.waitForTimeout(500); await pg.evaluate(() => { location.hash = '#course-c1'; }); await pg.waitForTimeout(1800);
      await pg.click('.cd-hero-v .vp[data-act="ytplay"]'); await pg.waitForTimeout(300);
      await pg.evaluate(() => window.scrollTo(0, 1600)); await pg.waitForTimeout(700);
      const mm = await mini();
      ok('phone: the floating video is in the top-right corner, under the header and the tab bar', !!mm && mm.xFree && mm.right >= 0 && mm.right < 20 && mm.underHeader >= 0 && mm.underHeader < 30 && mm.w < mm.vw * 0.55, JSON.stringify(mm));
      ok('phone: it never touches the price bar at the bottom', !!mm && mm.barTop !== null && mm.bottom < mm.barTop - 100, JSON.stringify(mm));
      if (process.env.SHOTM) await pg.screenshot({ path: process.env.SHOTM, type: 'png' });
    } }
  await ctx.close();
  ({ pg, errs, ctx } = await open('visitor', null, '#course-c1', false)); await pg.waitForTimeout(900);
  { const o = await pg.evaluate(() => { const b = document.querySelector('.intro-band'); if (!b) return null; const cs = getComputedStyle(b), sch = [...document.querySelectorAll('.blk h2')].find(h => /Batch|schedule|ব্যাচ/i.test(h.textContent)); return { bg: cs.backgroundImage, col: cs.color, icon: !!b.querySelector('.ib-ic svg'), btn: !!b.querySelector('button[data-demo][data-demo-course="c1"]'), after: sch ? !!(sch.compareDocumentPosition(b) & 4) : null }; });
    ok('course page: highlighted intro class band in the brand colour with white words, an icon and the button', !!o && /gradient/.test(o.bg) && o.col === 'rgb(255, 255, 255)' && o.icon && o.btn, JSON.stringify(o));
    ok('course page: the band comes after the schedule', !!o && o.after !== false, JSON.stringify(o));
    if (process.env.SHOT3) { await pg.locator('.intro-band').scrollIntoViewIfNeeded(); await pg.screenshot({ path: process.env.SHOT3 }); } }
  await ctx.close();
  ({ pg, errs, ctx } = await open('visitor', null, '#teacher-' + tid, false)); await pg.waitForTimeout(900);
  ok('mentor profile: the same highlighted band', await pg.locator('.tp-main .intro-band button[data-demo]').count() === 1);
  await ctx.close();
  /* ---- the course page has the same button, right after the batch and schedule, with that course already chosen ---- */
  ({ pg, errs, ctx } = await open('student', null, '#course-c1', true));
  ok('the course page has a Book intro class button inside the batch and schedule', await pg.locator('[data-cdp=sched] button[data-demo][data-demo-course="c1"]').count() === 1 && /Book intro class/.test(await pg.locator('[data-cdp=sched] button[data-demo]').innerText()));
  await pg.click('[data-cdp=sched] button[data-demo]'); await pg.waitForTimeout(900);
  ok('the window opens with this course already chosen', await pg.inputValue('select[name=cid]') === 'c1');
  ok('no page errors (course page)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();

  /* ---- a signed-in student books ---- */
  ({ pg, errs, ctx } = await open('student', null, '#teacher-' + tid, true));
  await pg.click('button[data-demo]'); await pg.waitForTimeout(900);
  ok('the booking window has phone, course and times', await pg.locator('form[data-dm-form] input[name=phone]').count() === 1 && await pg.locator('form[data-dm-form] select[name=cid] option').count() === 2 && await pg.locator('input[name=slot]').count() === 3);
  ok('the phone number is filled in from the account', await pg.inputValue('input[name=phone]') === '01711111111');
  await pg.selectOption('select[name=cid]', 'c1');
  await pg.click('form[data-dm-form] button[type=submit]'); await pg.waitForTimeout(300);
  ok('a time must be picked first', /pick a time/i.test(await pg.locator('[data-dm-err]').innerText()) && ST.booked.length === 0);
  await pg.selectOption('select[name=cid]', 'c1'); await pg.check('input[name=slot][value="2027-01-05|18:00"]', { force: true });
  await pg.click('form[data-dm-form] button[type=submit]'); await pg.waitForTimeout(900);
  ok('the booking is sent with the phone, course and time', ST.booked.length === 1 && ST.booked[0].tid === tid && ST.booked[0].cid === 'c1' && ST.booked[0].date === '2027-01-05' && ST.booked[0].time === '18:00' && ST.booked[0].phone === '01711111111', ST.booked);
  const done = await pg.locator('.okp').innerText().catch(() => '');
  ok('a "has been booked" dialog appears with Return to home', /booked/i.test(done) && /Return to home/.test(done), done);
  await pg.click('.okp a[href="#home"]'); await pg.waitForTimeout(600);
  ok('Return to home goes home', /#home$/.test(await pg.evaluate(() => location.hash)));
  await pg.evaluate(() => { location.hash = '#demo'; }); await pg.waitForTimeout(1500);
  ok('#demo lists my demo classes', /Mr T/.test(await pg.locator('#demo-root').innerText()));
  await pg.evaluate(() => { location.hash = '#demo-dm1'; }); await pg.waitForTimeout(1500);
  const one = await pg.locator('#demo-root').innerText();
  ok('one class: details and a Join button', /Mr T/.test(one) && await pg.locator('button[data-dm-join]').count() === 1 && await pg.locator('[data-dm-cancel]').count() === 1, one);
  ok('no page errors (student)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();

  /* ---- the mentor's page ---- */
  ({ pg, errs, ctx } = await open('teacher', null, '#t-demo', true));
  const t0 = await pg.locator('.pt-body').innerText();
  ok('the Intro class page opens (a tab under Classes, and the settings card)', /Introductory \(demo\) class settings/.test(t0) && await pg.locator('.pt-subs a[href="#t-demo"][aria-current="page"]').count() === 1 && (await pg.locator('.pt-side nav a[aria-current="page"]').innerText()) === 'Classes', t0.slice(0, 120));
  ok('it starts switched off with no times', /Switched off/.test(t0) && /No times yet/.test(t0));
  ok('the students who booked are listed by name only: no phone, no e-mail', /Sara Student/.test(t0) && /Old Student/.test(t0) && !/01911111111|sara@example/.test(t0) && await pg.locator('#app >> text=Phone').count() === 0);
  await pg.click('[data-dm=add]'); await pg.waitForTimeout(300); await pg.click('[data-dm=add]'); await pg.waitForTimeout(300);
  ok('two rows appear', await pg.locator('.dm-srow').count() === 2);
  const r0 = pg.locator('.dm-srow').nth(0); await r0.locator('select[data-dmf=day]').selectOption('3'); await r0.locator('input[data-dmf=time]').fill('19:30'); await r0.locator('select[data-dmf=mins]').selectOption('30');
  await pg.fill('input[data-dmf=link]', 'https://meet.google.com/abc-defg-hij'); await pg.check('input[data-dmf=on]'); await pg.waitForTimeout(400);
  ok('the typed values survive the redraw', await pg.inputValue('input[data-dmf=link]') === 'https://meet.google.com/abc-defg-hij' && await pg.locator('input[data-dmf=on]').isChecked() && await pg.locator('.dm-srow').nth(0).locator('input[data-dmf=time]').inputValue() === '19:30');
  await pg.click('[data-dm=save]'); await pg.waitForTimeout(800);
  const sv = ST.saved[0] || {};
  ok('Save sends the switch, the link and the times', sv.on === true && sv.link === 'https://meet.google.com/abc-defg-hij' && sv.slots.length === 2 && sv.slots[0].day === 3 && sv.slots[0].time === '19:30' && sv.slots[0].mins === 30, sv);
  await pg.click('[data-dm=rm][data-i="1"]'); await pg.waitForTimeout(300);
  ok('a time can be removed', await pg.locator('.dm-srow').count() === 1);
  await pg.click('[data-dm=cancel]'); await pg.waitForTimeout(800);
  ok('the mentor can cancel a booked class', ST.cancelled === 'dm1', ST.cancelled);
  ok('no page errors (mentor)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();

  /* ---- the admin's list ---- */
  ({ pg, errs, ctx } = await open('admin', 'super', '#a-demo', true));
  const at = await pg.locator('.pt-body').innerText();
  ok('the admin Demo classes page lists the bookings with student, phone, mentor', /Demo classes/.test(at) && /Sara Student/.test(at) && /01911111111/.test(at) && /Mr T/.test(at) && await pg.locator('.pt-side a[href="#a-demo"]').count() === 1, at.slice(0, 200));
  await pg.fill('input[data-dmf=aq]', 'sara'); await pg.selectOption('select[data-dmf=astatus]', 'upcoming'); await pg.waitForTimeout(1200);
  ok('search and the status filter are sent to the server', ST.adminQ.some(q => /q=sara/.test(q) && /status=upcoming/.test(q)), ST.adminQ);
  ok('no page errors (admin)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();

  /* ---- an address cut off after "teacher-" shows the mentors list, not "Page not found" ---- */
  ({ pg, errs, ctx } = await open('visitor', null, '#teacher-', false)); await pg.waitForTimeout(800);
  const nt = await pg.locator('#app').innerText();
  ok('#teacher- (no id) does not say Page not found', !/not found/i.test(nt) && /Mr T|mentor/i.test(nt), nt.slice(0, 100));
  await ctx.close();

  /* ---- a verified mentor may buy another mentor's course: the checkout opens, with a Switch entry in the profile menu ---- */
  ({ pg, errs, ctx } = await open('teacher', null, '#checkout-c1', true)); await pg.waitForTimeout(1200);
  { const hh = await pg.evaluate(() => location.hash), own = await pg.evaluate(() => { try { return !!(window.CHAUTH && CHAUTH.user); } catch (e) { return false; } });
    ok('mentor: stays on the checkout (not bounced)', hh === '#checkout-c1' && own && await pg.locator('.okp').count() === 0, hh);
    ok('mentor: can switch sides', await pg.evaluate(() => CHAUTH.canSwitch()) === true);
    await pg.click('.um-btn'); await pg.waitForTimeout(200);
    ok('mentor: the profile menu offers "Switch as a student"', /Switch as a student/.test(await pg.locator('.um-pop').innerText()));
    await pg.click('.um-pop [data-act="switchacct"]'); await pg.waitForTimeout(1200);
    ok('mentor: switching opens the student portal', (await pg.evaluate(() => location.hash)) === '#s-home' && await pg.evaluate(() => CHAUTH.letter()) === 's', await pg.evaluate(() => location.hash));
    ok('no page errors (mentor switching)', !errs.length, [...new Set(errs)].slice(0, 3)); }
  await ctx.close();

  /* ---- an admin who tries to buy is sent to their own dashboard, with a box that says so ---- */
  for (const [role, level, home, lbl] of [['admin', 'super', 'a-home', /Back to your admin dashboard/]]) {
    ({ pg, errs, ctx } = await open(role, level, '#checkout-c1', true)); await pg.waitForTimeout(1200);
    const hh = await pg.evaluate(() => location.hash), bx = await pg.locator('.okp').innerText().catch(() => '');
    ok(role + ': taken straight to the own dashboard', hh === '#' + home, hh);
    ok(role + ': the box says the course cannot be purchased', /can’t purchase this course/.test(bx) && lbl.test(bx), bx.slice(0, 120));
    await pg.click('.okp a.btn'); await pg.waitForTimeout(600);
    ok(role + ': the button goes back to the dashboard and closes the box', (await pg.evaluate(() => location.hash)) === '#' + home && await pg.locator('.okp').count() === 0);
    ok('no page errors (' + role + ' buying)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();
  }
  console.log(bad ? bad + ' failed' : 'all passed'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
