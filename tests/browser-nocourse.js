/* A student with no course yet: the two next-step buttons on the dashboard and on My courses, the course list that shows only courses
   with a free intro class, and the chat button that must never sit on top of a portal's side menu. */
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
const cat = () => Object.assign({}, CAT, { sections: [], courses: [mkCourse(1), mkCourse(2), mkCourse(3, { teacher: 't2', subjectsMore: MORE }), mkCourse(4, { teacher: 't2' })], teachers: [Object.assign({}, CAT.teachers[0], { demo: DEMO }), T2] });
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
  const btns = pg => pg.evaluate(() => Array.from(document.querySelectorAll('.pempty-b a')).map(a => a.textContent.trim() + ' -> ' + a.getAttribute('href')));
  const cards = pg => pg.evaluate(() => document.querySelectorAll('#results > *').length);

  /* ---- the two buttons ---- */
  {
    const { pg, errs, ctx } = await open('#s-home');
    const txt = await pg.evaluate(() => document.body.innerText);
    ok('dashboard: the "not enrolled" line is still there', /You have not enrolled in any course yet|আপনি এখনো কোনো কোর্সে এনরোল করেননি/.test(txt));
    const b = await btns(pg);
    ok('dashboard: "Explore courses" goes to /courses', b.some(x => /^(Explore courses|কোর্স দেখুন) -> \/(bn\/)?courses$/.test(x)), b);
    ok('dashboard: "Book a free intro class" goes to the intro-class list', b.some(x => /^(Book a free intro class|ফ্রি ইন্ট্রো ক্লাস বুক করুন) -> #courses-intro$/.test(x)), b);
    ok('dashboard: exactly two buttons', b.length === 2, b);
    await pg.evaluate(() => { location.hash = '#s-courses'; }); await pg.waitForTimeout(1500);
    const b2 = await btns(pg);
    ok('My courses: the same two buttons', b2.length === 2 && b2.some(x => /#courses-intro$/.test(x)) && b2.some(x => /courses$/.test(x)), b2);
    await pg.click('.pempty-b a[href="#courses-intro"]'); await pg.waitForTimeout(1500);
    ok('the intro button opens the course list', await pg.evaluate(() => location.hash === '#courses-intro' && !!document.querySelector('#results')));
    ok('only the courses whose mentor offers an intro class are listed (2 of 4)', (await cards(pg)) === 2, await cards(pg));
    ok('every listed course belongs to that mentor', await pg.evaluate(() => Array.from(document.querySelectorAll('#results > *')).every(c => /Mahmudul Hasan|মাহমুদুল হাসান/.test(c.textContent))));
    ok('a label says the list is narrowed', await pg.evaluate(() => /free intro class|ফ্রি ইন্ট্রো ক্লাস/.test((document.querySelector('#rintro') || {}).textContent || '')));
    await pg.click('#rintro button'); await pg.waitForTimeout(1200);
    ok('pressing the label shows every course again', (await cards(pg)) === 4 && await pg.evaluate(() => !document.querySelector('#rintro button')), await cards(pg));
    await pg.evaluate(() => { location.hash = '#s-home'; }); await pg.waitForTimeout(1500);
    await pg.click('.pempty-b a.btn-p'); await pg.waitForTimeout(1500);
    ok('"Explore courses" opens the full course list', (await cards(pg)) === 4 && await pg.evaluate(() => /\/courses$/.test(location.pathname) || location.hash === '#courses'), await pg.evaluate(() => location.pathname + location.hash));
    ok('no page error', !errs.length, errs);
    await ctx.close();
  }
  /* ---- no mentor offers intro classes: no dead-end button ---- */
  {
    DEMO = false;
    const { pg, ctx } = await open('#s-home');
    const b = await btns(pg);
    ok('with no intro classes on offer, only "Explore courses" shows', b.length === 1 && /courses$/.test(b[0]), b);
    await pg.evaluate(() => { location.hash = '#courses-intro'; }); await pg.waitForTimeout(1200);
    ok('the intro list is then empty and offers a way back', (await pg.evaluate(() => !!document.querySelector('#results .empty [data-act=reset]'))));
    await pg.click('#results .empty [data-act=reset]'); await pg.waitForTimeout(1200);
    ok('"reset" from the empty intro list shows every course', (await cards(pg)) === 4, await cards(pg));
    DEMO = true; await ctx.close();
  }
  /* ---- a course with two or three subjects: every name shows and the subject filter finds it by any of them ---- */
  {
    MORE = ['physics', 'chemistry', 'math', 'nosuch'];   /* the main subject again and an unknown id must not show */
    const { pg, errs, ctx } = await open('#courses');
    const tags = await pg.evaluate(() => Array.from(document.querySelectorAll('#results > *')).map(c => Array.from(c.querySelectorAll('.tags .tag')).pop().textContent.trim()));
    ok('the course card names all its subjects, main one first', tags.filter(x => x === 'Mathematics, Physics, Chemistry').length === 1 && tags.filter(x => x === 'Mathematics').length === 3, tags);
    await pg.selectOption('select[data-f=subject]', 'physics'); await pg.waitForTimeout(700);
    ok('filtering by the second subject finds that course only', (await cards(pg)) === 1 && /Mathematics, Physics, Chemistry/.test(await pg.locator('#results').innerText()), await cards(pg));
    await pg.selectOption('select[data-f=subject]', 'chemistry'); await pg.waitForTimeout(700);
    ok('filtering by the third subject finds it too', (await cards(pg)) === 1);
    await pg.selectOption('select[data-f=subject]', 'math'); await pg.waitForTimeout(700);
    ok('filtering by the main subject still shows all four', (await cards(pg)) === 4, await cards(pg));
    await pg.selectOption('select[data-f=subject]', 'all'); await pg.fill('input[data-f=q], #f-q, input[type=search]', 'chemistry').catch(() => {}); await pg.waitForTimeout(900);
    ok('searching the word "chemistry" finds the course', (await cards(pg)) === 1, await cards(pg));
    ok('no page error', !errs.length, errs);
    MORE = []; await ctx.close();
  }
  /* ---- an admin opening the home page directly: the login is known before the catalog arrives ---- */
  {
    ROLE = 'admin'; CAT_WAIT = 1500;
    const { pg, errs, ctx } = await open('#home'); await pg.waitForTimeout(1500);
    const home = await pg.evaluate(() => ({ soon: /Courses coming soon|কোর্স শিগগিরই আসছে/.test(document.body.innerText), cards: document.querySelectorAll('#app a[href*="course"], #app .ccard, #app [data-cid]').length, text: document.body.innerText.includes('What') }));
    ok('admin on the home page sees the live courses, not "Courses coming soon"', !home.soon && home.cards > 0, home);
    await pg.evaluate(() => { location.hash = '#courses'; }); await pg.waitForTimeout(900);
    ok('admin on the course list sees all four courses', (await cards(pg)) === 4, await cards(pg));
    ok('no page error', !errs.length, errs);
    ROLE = 'student'; CAT_WAIT = 0; await ctx.close();
  }
  /* ---- the catalog fails twice, then answers: the site recovers by itself ---- */
  {
    CAT_FAILS = 2; CAT_CALLS = 0; CAT_PUBLIC_ONLY = true;   /* the signed-in request keeps failing: only the public retry can bring the courses */
    const { pg, ctx } = await open('#courses');
    await pg.waitForTimeout(7000);
    ok('after two failed tries the courses appear without a reload', (await cards(pg)) === 4 && CAT_CALLS >= 3, [await cards(pg), CAT_CALLS]);
    CAT_FAILS = 0; CAT_PUBLIC_ONLY = false; await ctx.close();
  }
  /* ---- the chat button is for the home page only ---- */
  const chat = async pg => { await pg.waitForTimeout(100); return pg.evaluate(() => { const b = document.querySelector('#chaatro-support'); return b && getComputedStyle(b).display !== 'none' ? 'shown' : 'hidden'; }); };
  for (const [w, h] of [[1366, 768], [390, 800]]) {
    for (const [addr, want] of [['#home', 'shown'], ['/', 'shown'], ['/bn', 'shown'], ['/courses', 'hidden'], ['#courses', 'hidden'], ['#teachers', 'hidden'], ['#s-home', 'hidden'], ['#t-home', 'hidden']]) {
      const { pg, ctx } = await open(addr[0] === '/' ? '#home' : addr, w, h); await pg.waitForTimeout(400);
      if (addr[0] === '/') await pg.evaluate(p => { history.replaceState(null, '', p); window.chaatroTawkToggle(); }, addr);   /* a clean address: the test server has no rewrites */
      const got = await chat(pg);
      ok(w + ': the chat button is ' + want + ' on ' + addr, got === want, got);
      await ctx.close();
    }
    const { pg, ctx } = await open('#home', w, h); await chat(pg);
    await pg.evaluate(() => { location.hash = '#courses'; }); await pg.waitForTimeout(900);
    const away = await chat(pg);
    await pg.evaluate(() => { location.hash = '#home'; }); await pg.waitForTimeout(900);
    const back = await chat(pg);
    ok(w + ': it goes when the visitor leaves the home page and returns with it', away === 'hidden' && back === 'shown', [away, back]);
    await ctx.close();
  }
  /* ---- Tawk is loaded only when the button is pressed (a stand-in script is served instead of the real one) ---- */
  for (const [w, h] of [[1366, 768], [390, 800]]) {
    const { pg, ctx } = await open('#home', w, h); let loads = 0;
    const FAKE = `(function () { var A = window.Tawk_API; window.__t = []; A.hideWidget = function () { __t.push('hide'); }; A.showWidget = function () { __t.push('show'); };
      A.maximize = function () { __t.push('max'); A.onChatMaximized(); }; A.isChatMaximized = function () { return false; }; A.onBeforeLoad(); A.onLoad(); })();`;
    await pg.route('https://embed.tawk.to/**', r => { loads++; return r.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE }); });
    await pg.waitForTimeout(600);
    ok(w + ': nothing from the chat company is loaded before the button is pressed', loads === 0 && await chat(pg) === 'shown', loads);
    const box = await pg.evaluate(() => { const r = document.querySelector('#chaatro-support').getBoundingClientRect(); return [r.width, r.height, r.left]; });
    ok(w + ': the button is small and on the left', box[0] < 140 && box[1] <= 44 && box[2] < 30, box);
    await pg.click('#chaatro-support'); await pg.waitForTimeout(500);
    const t1 = await pg.evaluate(() => window.__t);
    ok(w + ': pressing it loads the chat and opens it; the button steps aside', loads === 1 && t1.includes('max') && await chat(pg) === 'hidden', t1);
    await pg.evaluate(() => { window.__t = []; window.Tawk_API.onChatMinimized(); }); 
    const t2 = await pg.evaluate(() => window.__t);
    ok(w + ': closing the chat hides the big widget and brings the small button back', t2[t2.length - 1] === 'hide' && await chat(pg) === 'shown', t2);
    await pg.evaluate(() => window.Tawk_API.onChatMessageAgent());
    ok(w + ': a reply from us puts a red dot on the button', await pg.evaluate(() => document.querySelector('#chaatro-support').hasAttribute('data-new')));
    await ctx.close();
  }
  await br.close(); srv.close();
  console.log(bad ? bad + ' FAILED' : 'All no-course and chat-button checks passed.');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
