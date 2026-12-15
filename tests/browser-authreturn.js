/* Real-browser mobile fit check: opens every page at phone widths and reports any element that sticks out past the screen. */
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
const PUBLIC = [['home', '#home'], ['courses', '#courses'], ['teachers', '#teachers'], ['become-teacher', '#become-teacher'], ['how', '#how-it-works'], ['about', '#about'], ['faq', '#faq'], ['blog', '#blog'], ['contact', '#contact'], ['login', '#login'], ['signup', '#signup'], ['course', '#course-c1'], ['course-menu', '#course-c1', 'menu'], ['teacher', '#teacher-' + tid], ['post', '#post-pub1'], ['checkout', '#checkout-c1'], ['policy', '#policy-terms']];
const PORTAL = { student: ['s-home', 's-courses', 's-classes', 's-payments', 's-profile', 's-support', 's-settings', 's-wallet', 's-notices', 's-blogs'], teacher: ['t-home', 't-onboard', 't-courses', 't-classes', 't-students', 't-earnings', 't-profile', 't-coupons', 't-support', 't-notices', 't-reviews', 't-payout'], admin: ['a-home', 'a-courses', 'a-teachers', 'a-students', 'a-orders', 'a-payments', 'a-classes', 'a-reviews', 'a-settings', 'a-analytics', 'a-support', 'a-blogs', 'a-refunds'] };
const PROBE = (W) => {
  const out = [];
  const clipped = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(s.overflowX) && p.getBoundingClientRect().width <= W + 1) return true; } return false; };
  document.querySelectorAll('body *').forEach(el => { const r = el.getBoundingClientRect(); if (!r.width || !r.height) return; const cs = getComputedStyle(el); if (cs.position === 'fixed' && r.right <= W + 1) return; if (r.left < -900) return; if (r.right > W + 2 || r.left < -2) { if (clipped(el)) return; out.push({ tag: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : ''), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width) }); } });
  const hdr = document.querySelector('#hd'), hr = hdr && hdr.getBoundingClientRect();
  return { W, sw: document.documentElement.scrollWidth, bsw: document.body.scrollWidth, hdr: hr ? Math.round(hr.width) : null, app: (() => { const a = document.getElementById('app'); return a ? Math.round(a.getBoundingClientRect().width) : null; })(), over: out.slice(0, 6), n: out.length };
};

/* Real-browser check of coming back from Google: while the sign-in finishes the page shows only "Please wait" — the home page
   is never drawn on the way — and the person lands once on the page they started from (course / checkout / own dashboard).
   A person without a mobile number is asked for it on the "Please wait" page, and only then is the destination opened.
   Google and Supabase are faked: the fake library wipes the tokens from the address like the real one does. */
const FAKE = (phone) => `
  window.__log = [];
  window.supabase = { createClient: () => {
    const session = { access_token: 'tok', user: { id: '${UID}', email: 'stu@example.com', user_metadata: { full_name: 'Test User' } } };
    setTimeout(() => history.replaceState(null, '', location.pathname), 120);
    return { auth: { getSession: async () => { await new Promise(r => setTimeout(r, 350)); return { data: { session }, error: null }; },
      onAuthStateChange: cb => { setTimeout(() => cb('SIGNED_IN', session), 200); setTimeout(() => cb('SIGNED_IN', session), 600); return { data: { subscription: {} } }; },
      signOut: async () => ({}) }, from: () => ({}) }; } };
  new MutationObserver(() => { const a = document.getElementById('app'); window.__log.push((location.hash || (window.CH && CH.routeHash ? CH.routeHash() : '')) + ' | ' + ((a && (a.querySelector('h1,h2') || {}).textContent) || '').trim().slice(0, 40)); }).observe(document, { childList: true, subtree: true });`;
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  let bad = 0; const fail = (...a) => { bad++; console.log('FAIL', ...a); };
  const CASES = [
    { name: 'course, has phone', ret: '#course-c1', phone: '+8801711111111', want: '#course-c1' },
    { name: 'no return page, has phone', ret: '', phone: '+8801711111111', want: '#s-home' },
    { name: 'course, no phone yet: no phone pop-up, straight to the course', ret: '#course-c1', phone: '', want: '#course-c1' },
    { name: 'dashboard, no phone yet: no phone pop-up, straight to the dashboard', ret: '', phone: '', want: '#s-home' },
    { name: 'mentor page, no phone yet: straight to the application form', ret: '#become-teacher', phone: '', want: '#become-teacher' },
    /* the account lookup can take many seconds on the live site (first request after a quiet spell): the old 12-second
       rescue then dropped everyone on the home page, which is how a mentor-to-be ended up on the student side */
    { name: 'mentor page, account lookup takes 15 s: the form opens at once', ret: '#become-teacher', phone: '', want: '#become-teacher', meDelay: 15000, early: '#become-teacher', wait: 13500 },
    { name: 'course, account lookup takes 15 s: back to the course, not the home page', ret: '#course-c1', phone: '', want: '#course-c1', meDelay: 15000, wait: 16500 },
  ];
  for (const c of CASES) {
    const ctx = await br.newContext({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true });
    let saved = false;
    await ctx.route('**/*', async rt => {
      const rq = rt.request(), u = new URL(rq.url()); if (u.hostname !== '127.0.0.1') return rt.abort();
      if (u.pathname.startsWith('/api/')) {
        const full = u.pathname + u.search; let a;
        if (full === '/api/config') a = { ok: true, url: 'http://127.0.0.1:1', anonKey: 'k', env: 'staging' };
        else if (u.pathname === '/api/me' && rq.method() === 'POST') { const b = JSON.parse(rq.postData() || '{}'); if (b.op === 'profile') { saved = true; a = { ok: true, name: b.name, phone: b.phone, phoneSaved: true }; } else a = { ok: true }; }
        else if (u.pathname === '/api/me' && !u.search && c.meDelay && (await new Promise(r => setTimeout(r, c.meDelay)), false)) a = null;
        else if (u.pathname === '/api/me' && !u.search) a = { ok: true, id: UID, email: 'stu@example.com', role: 'student', level: null, name: 'Test User', phone: saved ? '+8801799999999' : c.phone, joined: '2026-12-01' };
        else a = answer(full);
        return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(a) });
      }
      return rt.continue();
    });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.addInitScript(FAKE(c.phone));
    if (c.ret) await pg.addInitScript(r => localStorage.setItem('chaatro_return', r), c.ret);
    await pg.goto(base + '/#access_token=abc&refresh_token=def&token_type=bearer&expires_in=3600'); 
    if (c.askPhone) {
      try { await pg.waitForSelector('.m-prof form', { timeout: 6000 }); } catch (e) { fail(c.name, 'phone form never appeared'); await ctx.close(); continue; }
      const h1 = await pg.evaluate(() => location.hash);
      if (/^#(home|)$/.test(h1) && !(await pg.evaluate(() => /Please wait|অপেক্ষা/.test(document.body.innerText)))) fail(c.name, 'phone form shown over the home page, hash=' + JSON.stringify(h1));
      if (/^#(course|s-)/.test(h1)) fail(c.name, 'destination opened before the phone number was saved: ' + h1);
      if (c.slow) await pg.waitForTimeout(14000);   /* the old 12-second rescue timer sent slow typists to the home page */
      await pg.fill('#pf_name', 'Test User'); await pg.fill('#pf_phone', '1799999999'); await pg.click('.m-prof button[type=submit]');
    }
    if (c.early) { await pg.waitForTimeout(2500); const h0 = await pg.evaluate(() => (location.hash || (location.pathname === '/become-a-mentor' ? '#become-teacher' : ''))); if (h0 !== c.early) fail(c.name, 'not opened at once: after 2.5 s the page is', JSON.stringify(h0)); if (!(await pg.$('form[data-form="teacher"]'))) fail(c.name, 'the application form is not on the page'); }
    await pg.waitForTimeout(c.wait || 3500);
    if (await pg.$('.m-prof')) fail(c.name, 'a phone pop-up was shown: the number is no longer asked at sign-in');
    const end = await pg.evaluate(() => (location.hash || (location.pathname === '/become-a-mentor' ? '#become-teacher' : '')) || (window.CH && CH.routeHash ? CH.routeHash() : '')), log = await pg.evaluate(() => window.__log);
    if (end !== c.want) fail(c.name, 'ended on', JSON.stringify(end), 'wanted', c.want);
    const homeSeen = log.filter(x => /^( |#home)? ?\|/.test(x) || /^#home\b/.test(x) || /^ \|/.test(x) && /Learn|Home|হোম|Find|ছাত্র/i.test(x));
    const wrong = log.filter(x => /^#s-home /.test(x) && c.want !== '#s-home');
    if (wrong.length) fail(c.name, 'dashboard flashed first', wrong[0]);
    const homePage = log.filter(x => /^(#home)?\s?\|/.test(x) && !/Please wait|অপেক্ষা|Signing|লগইন হচ্ছে|^\s*\|\s*$/.test(x));
    if (homePage.length) fail(c.name, 'the home page was drawn on the way back:', JSON.stringify(homePage.slice(0, 2)));
    if (errs.length) fail(c.name, 'page errors', [...new Set(errs)].slice(0, 2));
    if (process.env.V) console.log(c.name, JSON.stringify(log.filter((x, i) => i === 0 || x !== log[i - 1]).slice(0, 12)));
    await ctx.close();
  }
  console.log(bad ? bad + ' problems' : 'Coming back from Google: no home flash, no phone pop-up, one jump to the right page'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
