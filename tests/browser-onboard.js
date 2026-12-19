/* The mentor's "Ready to launch courses" checklist in a real browser. A mentor typed the whole Web profile, never pressed Save,
   pressed Submit, and only saw "Please complete every item above": the page must say which items are missing, take the mentor to
   each one, and warn that typing is not saved until Save is pressed. */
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

/* the mentor's stored data, as the server holds it */
const DB = { video: '', bio: 'I teach physics and higher math.', web: { tagline: '', edu: [] }, intro: '', submitted: false, posts: [], failProfile: '' };
const YT = /^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i;
const checks = () => ({ video: YT.test(DB.video), bio: DB.bio.length >= 10, headline: !!DB.web.tagline, edu: (DB.web.edu || []).length >= 1, drive: /^https:\/\/drive\.google\.com\//.test(DB.intro) });
const TH = (method, post) => {
  if (method === 'GET') { const ch = checks(), complete = Object.keys(ch).every(k => ch[k]);
    return { ok: true, teacher: { id: UID, name: 'Asif' }, stats: { courses: 0, liveCourses: 0, students: 0, enrollments: 0, sales: 0, salesMonth: 0, orders: 0, sharePct: 30, earned: 0, company: 0, paid: 0, due: 0, requested: 0, perCourse: [], payments: [], atRisk: [] }, requests: [], courses: [],
      web: DB.web, profile: { video: DB.video, bio: DB.bio, subjects: [], programs: [], formats: [], versions: [], files: [] }, coupons: [], payout: {}, payoutReqs: [], payouts: [], notices: [], tickets: [], refcode: 'X', refBalance: 0,
      content: { intro: DB.intro, courses: [], submitted: DB.submitted }, onboard: { checks: ch, complete, submitted: DB.submitted, ready: complete && DB.submitted } }; }
  DB.posts.push(post);
  if (post.op === 'web') { DB.web = post.data; return { ok: true, saved: true, version: 2 }; }
  if (post.op === 'profile') { if (DB.failProfile) return { ok: false, code: DB.failProfile, __s: 400 }; DB.video = post.data.video; if (post.data.bio) DB.bio = post.data.bio; return { ok: true }; }
  if (post.op === 'content') { DB.intro = post.data.intro; return { ok: true, saved: true, version: 2 }; }
  if (post.op === 'onsubmit') { const ch = checks(); if (!Object.keys(ch).every(k => ch[k])) return { ok: false, code: 'INCOMPLETE', checks: ch, __s: 400 }; DB.submitted = true; return { ok: true, submitted: true }; }
  return null;
};
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
  let bad = 0; const ok = (name, cond, extra) => { if (cond) console.log('PASS', name); else { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
  const open = async (role, level, hash, signedIn) => {
    ROLE = role;
    const ctx = await br.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.route('**/*', async rt => { const rq = rt.request(), u = new URL(rq.url()); if (u.hostname !== '127.0.0.1') return rt.abort(); if (u.pathname.startsWith('/api/')) {
      let a; const post = rq.method() === 'POST' ? JSON.parse(rq.postData() || '{}') : {};
      if (u.pathname === '/api/teacher' && (a = TH(rq.method(), post))) { /* answered by this test */ }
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

  let { pg, errs, ctx } = await open('teacher', null, '#t-profile', true); await pg.waitForTimeout(800);
  const rows = () => pg.evaluate(() => Array.from(document.querySelectorAll('.obc-i')).map(li => ({ k: li.dataset.obk, ok: li.classList.contains('ok'), no: li.classList.contains('no'), mark: li.querySelector('span').textContent, missing: !!li.querySelector('.obc-m'), fix: !!li.querySelector('[data-tl=obfix]') })));
  const errText = () => pg.evaluate(() => (document.querySelector('[data-tlobe]') || {}).textContent || '');
  let r0 = await rows();
  ok('the checklist has its five items', r0.map(x => x.k).join() === 'video,bio,headline,edu,drive', r0);
  ok('a done item shows a tick and no button', r0[1].ok && r0[1].mark === '✓' && !r0[1].fix && !r0[1].missing, r0[1]);
  ok('every missing item is marked in red, says "Missing" and has its own "Fix this" button', r0.filter(x => x.k !== 'bio').every(x => x.no && x.mark === '✕' && x.missing && x.fix), r0);

  /* ---- the reported case: everything typed, Save never pressed, Submit pressed ---- */
  await pg.fill('form[data-tlweb] [name=tagline]', 'Interested to interact with new people.');
  await pg.fill('form[data-tlweb] [name=video]', 'https://youtu.be/Tr76hvPz6Qk?si=ZQBqNWHEXC-5kUh_');
  ok('typing shows "not saved yet" beside the Save button', await pg.evaluate(() => { const u = document.querySelector('[data-tlwebu]'); return !!u && !u.hidden && u.getBoundingClientRect().height > 0; }));
  await pg.click('[data-tl=onsubmit]'); await pg.waitForTimeout(500);
  ok('Submit with unsaved typing does not go to the server', !DB.posts.some(p => p.op === 'onsubmit'));
  ok('…and says the Web profile is not saved yet', /not saved yet/.test(await errText()) && /Save/.test(await errText()), await errText());
  ok('the typed text is still in the boxes', await pg.inputValue('form[data-tlweb] [name=tagline]') === 'Interested to interact with new people.');

  /* ---- a row with a school but no degree is not dropped in silence ---- */
  await pg.click('form[data-tlweb] .wb-add[data-k=edu], form[data-tlweb] [data-tl=wbadd][data-k=edu]').catch(async () => { await pg.locator('form[data-tlweb] [data-tl=wbadd]').first().click(); });
  await pg.waitForTimeout(200);
  await pg.fill('.wb[data-wb=edu] .wb-row .wb-o', 'Barishal Cadet College');
  await pg.click('form[data-tlweb] button[type=submit]'); await pg.waitForTimeout(500);
  ok('Save refuses a row whose first box is empty and names the section', /Educational qualifications/.test(await pg.evaluate(() => document.querySelector('[data-tlwebe]').textContent)) && !DB.posts.some(p => p.op === 'web'), await pg.evaluate(() => document.querySelector('[data-tlwebe]').textContent));
  await pg.fill('.wb[data-wb=edu] .wb-row .wb-t', 'Higher Secondary');

  /* ---- the video and bio part fails: the reason stays on the page after it is drawn again ---- */
  DB.failProfile = 'BAD_VIDEO';
  await pg.click('form[data-tlweb] button[type=submit]'); await pg.waitForTimeout(1500);
  await pg.evaluate(() => { const m = document.querySelector('.okp, .modal'); const b = document.querySelector('.okp button, .okp-x, [data-ok-close]'); if (b) b.click(); });
  ok('a refused video link is reported beside Save, and stays there', /intro video link was not accepted/.test(await pg.evaluate(() => (document.querySelector('form[data-tlweb] [data-tlwebe]') || {}).textContent || '')), await pg.evaluate(() => (document.querySelector('form[data-tlweb] [data-tlwebe]') || {}).textContent));
  r0 = await rows();
  ok('after that save: headline and education are ticked, the video is still missing', r0.find(x => x.k === 'headline').ok && r0.find(x => x.k === 'edu').ok && r0.find(x => x.k === 'video').no, r0);

  /* ---- Submit now: the server's answer names what is missing ---- */
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(200);
  await pg.evaluate(() => document.querySelector('[data-tl=onsubmit]').click()); await pg.waitForTimeout(900);
  const e1 = await errText();
  ok('Submit names the missing items (video and Drive link), not the done ones', /Still missing/.test(e1) && /YouTube link of your intro video/.test(e1) && /Google Drive link/.test(e1) && !/headline|educational/i.test(e1), e1);
  ok('the old vague sentence is gone', !/complete every item above/i.test(e1));

  /* ---- "Fix this" takes the mentor to the box ---- */
  await pg.evaluate(() => document.querySelector('[data-tl=obfix][data-k=video]').click()); await pg.waitForTimeout(700);
  ok('"Fix this" on the video puts the cursor in the video box', await pg.evaluate(() => document.activeElement && document.activeElement.name === 'video'));
  DB.failProfile = '';
  await pg.fill('form[data-tlweb] [name=video]', 'https://m.youtube.com/watch?v=Tr76hvPz6Qk');
  await pg.click('form[data-tlweb] button[type=submit]'); await pg.waitForTimeout(1500);
  await pg.keyboard.press('Escape'); await pg.evaluate(() => { const b = document.querySelector('.okp button'); if (b) b.click(); }); await pg.waitForTimeout(300);
  ok('a phone-style m.youtube.com link is accepted', (await rows()).find(x => x.k === 'video').ok, DB.video);
  await pg.evaluate(() => document.querySelector('[data-tl=obfix][data-k=drive]').click()); await pg.waitForTimeout(900);
  ok('"Fix this" on the Drive link opens Mentor’s Content with the cursor in the link box', await pg.evaluate(() => document.activeElement && document.activeElement.name === 'intro'), await pg.evaluate(() => document.activeElement && (document.activeElement.name || document.activeElement.tagName)));
  await pg.fill('[name=intro]', 'https://drive.google.com/file/d/abc123/view');
  await pg.evaluate(() => { const f = document.querySelector('[name=intro]').closest('form'); f.requestSubmit(); }); await pg.waitForTimeout(1500);
  await pg.keyboard.press('Escape'); await pg.evaluate(() => { const b = document.querySelector('.okp button'); if (b) b.click(); }); await pg.waitForTimeout(300);
  r0 = await rows();
  ok('everything is ticked now and no "Fix this" button is left', r0.length === 5 && r0.every(x => x.ok && !x.fix), r0);
  await pg.evaluate(() => document.querySelector('[data-tl=onsubmit]').click()); await pg.waitForTimeout(900);
  ok('Submit goes through', DB.submitted === true);
  /* ---- the course form: a second and a third subject ---- */
  await pg.keyboard.press('Escape'); await pg.evaluate(() => { const b = document.querySelector('.okp button'); if (b) b.click(); location.hash = '#t-new'; }); await pg.waitForTimeout(1500);
  const sf = await pg.evaluate(() => { const g = n => document.querySelector('form select[name=' + n + ']'), a = g('subject'), b = g('subject2'), c = g('subject3'); if (!a || !b || !c) return { missing: [!!a, !!b, !!c] };
    const opts = e => Array.from(e.options).map(o => o.value); const r = e => e.getBoundingClientRect();
    return { first2: b.options[0].textContent, noOther: !opts(b).includes('other') && !opts(c).includes('other'), many: opts(b).length > 5, empty: b.value === '' && c.value === '', order: r(a).top <= r(b).top && r(b).top <= r(c).top, label2: document.querySelector('label[for=' + b.id + ']').textContent, label3: document.querySelector('label[for=' + c.id + ']').textContent,
      clean: JSON.stringify([PX.moreSubs('math', ['physics', 'math', '', 'physics', 'other', 'chemistry', 'biology']), PX.moreSubs('math', ['', '']), PX.moreSubs('math', undefined)]) }; });
  ok('the course form has "Second subject" and "Third subject", both optional and empty at first', sf.empty && /Second subject \(optional\)/.test(sf.label2) && /Third subject \(optional\)/.test(sf.label3) && /None/.test(sf.first2), sf);
  ok('they list the real subjects (no "Other") and sit after the main Subject', sf.noOther && sf.many && sf.order, sf);
  ok('what is sent: the main subject again, blanks, repeats and "other" are dropped, at most two kept', sf.clean === '[["physics","chemistry"],[],[]]', sf.clean);
  if (process.env.SHOT) { await pg.locator('form select[name=subject3]').scrollIntoViewIfNeeded(); await pg.screenshot({ path: process.env.SHOT, type: 'png' }); }
  ok('no page error', !errs.length, errs.slice(0, 3));
  await ctx.close(); await br.close(); srv.close();
  console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
