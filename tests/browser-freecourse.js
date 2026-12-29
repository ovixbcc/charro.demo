/* A free course in a real browser: the tick on the course form, the card, the course page and the checkout. */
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
const T2 = Object.assign({}, CAT.teachers[0], { id: 't2', demo: false, n: { bn: 'অন্য মেন্টর', en: 'Other Mentor' } });
let DEMO = true, MORE = [], ROLE = 'student', CAT_WAIT = 0, CAT_FAILS = 0, CAT_CALLS = 0, CAT_PUBLIC_ONLY = false;
const cat = () => Object.assign({}, CAT, { sections: [], courses: [mkCourse(1, { free: true }), mkCourse(2), mkCourse(3, { teacher: 't2', subjectsMore: MORE }), mkCourse(4, { teacher: 't2' })], teachers: [Object.assign({}, CAT.teachers[0], { demo: DEMO }), T2] });
const answer = u => {
  if (/^\/api\/catalog\?coupon/.test(u)) return { ok: true, valid: false };
  if (/^\/api\/catalog/.test(u)) return cat();
  if (/^\/api\/me\??$/.test(u)) return { ok: true, id: UID, email: 'stu@example.com', role: ROLE, level: ROLE === 'admin' ? 'super' : null, name: 'Test Student', phone: '01711111111', joined: '2026-11-30T00:00:00Z', photo: '', guardianName: '', guardianPhone: '' };
  if (/^\/api\/me\?view=courses/.test(u)) return { ok: true, courses: [] };
  if (/^\/api\/me\?sessions/.test(u)) return { ok: true, sessions: [] };
  if (/^\/api\/me\?demomine/.test(u)) return { ok: true, bookings: [] };
  if (/^\/api\/public/.test(u)) return { ok: true, site: [], holidays: [], reviews: [], blogs: [] };
  return { ok: true, rows: [], courses: [], orders: [], sessions: [], files: [] };
};
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
  let bad = 0; const ok = (name, cond, extra) => { if (cond) console.log('PASS', name); else { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
  const open = async (hash, w, h) => {
    const ctx = await br.newContext({ viewport: { width: w || 1280, height: h || 900 } });
    await ctx.route('**/*', async rt => { const rq = rt.request(), u = new URL(rq.url()); if (u.hostname !== '127.0.0.1') return rt.abort(); if (u.pathname === '/api/catalog' && !u.search) { CAT_CALLS++; if (CAT_WAIT) await new Promise(r => setTimeout(r, CAT_WAIT)); if (CAT_PUBLIC_ONLY && rq.headers().authorization) return rt.fulfill({ status: 500, contentType: 'application/json', body: '{"ok":false}' }); if (CAT_FAILS > 0) { CAT_FAILS--; return rt.fulfill({ status: 500, contentType: 'application/json', body: '{"ok":false}' }); } }
      if (u.pathname.startsWith('/api/')) return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer(u.pathname + u.search)) }); return rt.continue(); });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(base + '/#home'); await pg.waitForTimeout(600);
    await pg.evaluate(async uid => { const A = window.CHAUTH; A.token = async () => 'tok'; A.settled = true; A.provisional = false; A.user = { id: uid, email: 'stu@example.com', name: 'Student', phone: '01711111111', avatar: '' }; A._rid = null; A.orders = async () => []; await A.loadRole(); window.dispatchEvent(new Event('chauth')); }, UID);
    await pg.evaluate(h2 => { location.hash = h2; }, hash); await pg.waitForTimeout(2500);
    return { pg, errs, ctx };
  };
  let pass = 0;
  const C0 = { id: 'c1' };
  for (const [w, h] of [[1280, 900], [390, 844]]) {
    ROLE = 'student';
    const { pg, errs, ctx } = await open('#courses', w, h);
    const card = await pg.evaluate(() => [...document.querySelectorAll('#results .cc')].map(c => c.querySelector('.pr-new') && c.querySelector('.pr-new').textContent));
    ok(w + ': the card of the free course says Free, the others keep their price', card.filter(x => /^(Free|ফ্রি)$/.test(x)).length === 1 && card.length > 1, card);
    await pg.evaluate(id => { location.hash = '#course-' + id; }, C0.id); await pg.waitForTimeout(1500);
    const box = await pg.evaluate(() => { const b = document.querySelector('#checkout'); return b && { t: b.innerText, plans: b.querySelectorAll('input[name=plan]').length, coupon: !!b.querySelector('#cpn'), btn: (b.querySelector('[data-act=enroll]') || {}).textContent }; });
    ok(w + ': the course page shows no price plan and no coupon, only "Enrol for free"', box && box.plans === 0 && !box.coupon && /free|ফ্রি/i.test(box.btn || '') && !/৳/.test(box.t), box);
    await pg.click('#checkout [data-act=enroll]'); await pg.waitForTimeout(1200);
    const co = await pg.evaluate(() => { const f = document.querySelector('#ck-wrap'); return f && { t: f.innerText, coupon: !!f.querySelector('#cpn, #refcode'), pay: !!f.querySelector('.pay-logos'), btn: (f.querySelector('button[type=submit]') || {}).textContent }; });
    ok(w + ': checkout has no payment, coupon or referral boxes', co && !co.coupon && !co.pay && /free|ফ্রি/i.test(co.btn || '') && !/৳/.test(co.t), co);
    ok(w + ': no page error', !errs.length, errs.slice(0, 3)); await ctx.close();
  }
  {
    ROLE = 'teacher';
    const { pg, ctx } = await open('#t-new', 1280, 900); await pg.waitForTimeout(800);
    const st = () => pg.evaluate(() => { const b = document.querySelector('#pf-blocks'), n = document.querySelector('.pf-free-note'); return b && { dim: getComputedStyle(b).opacity, note: getComputedStyle(n).display, above: !!(document.querySelector('.pf-free').compareDocumentPosition(b) & 4) }; });
    const a = await st();
    ok('the course form has the Free tick above the pricing, off at first', a && a.above && a.dim === '1' && a.note === 'none', a);
    await pg.check('input[name=free]'); const b = await st();
    ok('ticking it greys the pricing and says why', b && +b.dim < 1 && b.note !== 'none', b);
    await ctx.close();
  }
  await br.close(); srv.close();
  console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
