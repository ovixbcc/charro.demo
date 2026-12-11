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

(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const widths = (process.env.WIDTHS || '360,390,430').split(',').map(Number); let bad = 0; const only = process.env.ONLY;
  for (const role of ['visitor', 'student', 'teacher', 'admin']) {
    ROLE = role; const list = role === 'visitor' ? PUBLIC : PORTAL[role].map(h => [h, '#' + h]);
    for (const wd of widths) {
      const ctx = await br.newContext({ viewport: { width: wd, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      await ctx.route('**/*', async rt => { const u = new URL(rt.request().url()); if (u.hostname !== '127.0.0.1') return rt.abort(); if (u.pathname.startsWith('/api/')) { const a = answer(u.pathname + u.search); return rt.fulfill({ status: a.__s || 200, contentType: 'application/json', body: JSON.stringify(a) }); } return rt.continue(); });
      const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 4).join(' | ')));
      await pg.goto(base + '/#home'); await pg.waitForTimeout(500);
      if (role !== 'visitor') await pg.evaluate(async uid => { const A = window.CHAUTH; A.token = async () => 'tok'; A.settled = true; A.provisional = false; A.user = { id: uid, email: 'stu@example.com', name: 'Test User', avatar: '' }; A._rid = null; A.orders = async () => []; await A.loadRole(); window.dispatchEvent(new Event('chauth')); }, UID);
      for (const [name, hash, mode] of list) {
        if (only && !name.includes(only)) continue;
        await pg.evaluate(h => { location.hash = h; }, hash); await pg.waitForTimeout(700);
        if (mode === 'menu') { await pg.evaluate(() => { const b = document.querySelector('[data-act="menu"]'); b && b.click(); }); await pg.waitForTimeout(300); }
        const r = await pg.evaluate(PROBE, wd);
        const sick = r.n > 0 || r.sw > r.W + 1 || r.bsw > r.W + 1 || (r.hdr && r.hdr < r.W - 1) || (r.app && r.app < r.W - 40 && role === 'visitor');
        if (sick) { bad++; console.log('FAIL', role, wd, name, JSON.stringify(r)); if (process.env.SHOT) await pg.screenshot({ path: `/tmp/${role}-${name}-${wd}.png` }); }
        if (mode === 'menu') await pg.evaluate(() => { const b = document.querySelector('[data-act="menu"]'); b && b.click(); });
      }
      if (errs.length) console.log('page errors', role, wd, [...new Set(errs)].slice(0, 3));
      await ctx.close();
    }
  }
  console.log(bad ? bad + ' pages stick out' : 'Every page fits on every phone width'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
