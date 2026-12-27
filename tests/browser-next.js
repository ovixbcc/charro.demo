/* The "next class" card at the top of the mentor and the student dashboard, in a real browser: the class, the countdown, the big
   Start / Join button that is off until 15 minutes before the class, the red note for a missing class link, and the phone layout. */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
const UID = '11111111-1111-4111-8111-111111111111';
const SUPA = `window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{access_token:'t',user:{id:'${UID}',email:'m@x.com',user_metadata:{full_name:'Rahim'}}}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>({})},from:()=>{const o={select:()=>o,eq:()=>o,order:async()=>({data:[]})};return o;}})};`;
/* Bangladesh date and HH:MM `mins` minutes from now */
const at = mins => { const d = new Date(Date.now() + mins * 60000 + 6 * 3600000).toISOString(); return { date: d.slice(0, 10), time: d.slice(11, 16) }; };
const S = { t: [], s: [], video: {}, links: {}, posts: [] };
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
  let bad = 0, n = 0; const ok = (name, c, x) => { n++; if (!c) { bad++; console.log('FAIL', name, x === undefined ? '' : JSON.stringify(x)); } };
  const open = async (role, vp) => {
    const ctx = await br.newContext({ viewport: vp || { width: 1280, height: 800 } });
    await ctx.route('**/*', rt => { const rq = rt.request(), u = new URL(rq.url()), js = b => rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (/supabase-js/.test(u.href)) return rt.fulfill({ contentType: 'text/javascript', body: SUPA });
      if (u.hostname !== '127.0.0.1') return rt.abort();
      if (!u.pathname.startsWith('/api/')) return rt.continue();
      const post = rq.method() === 'POST' ? JSON.parse(rq.postData() || '{}') : null; if (post) S.posts.push(post);
      if (post && post.op === 'room' && post.act === 'counts') return js({ ok: true, counts: S.counts || {} });
      if (post && post.op === 'demoget') return js({ ok: true, settings: { on: true, link: '', slots: [] }, needLink: false, max: 10, bookings: S.intro || [] });
      if (post && post.op === 'demojoin') return js({ ok: true, link: '/classroom?d=' + post.id });
      if (u.pathname === '/api/me' && u.searchParams.has('webhost')) return js({ ok: true, room: true, webinars: S.web || [] });
      if (u.pathname === '/api/config') return js({ ok: true, url: 'https://s.example', anonKey: 'k', env: 'preview' });
      if (u.pathname === '/api/admin/sessions') return js(u.searchParams.get('zoom') ? { ok: true, configured: false } : { ok: true, links: S.links, video: S.video, sessions: S.t });
      if (u.pathname === '/api/me' && u.searchParams.has('sessions')) return js({ ok: true, sessions: S.s });
      if (u.pathname === '/api/me' && u.searchParams.get('view') === 'notices') return js({ ok: true, notices: [{ id: 'n1', cid: 'c1', title: 'Exam on Friday', body: 'Chapter 3', date: '2026-12-20' }] });
      if (u.pathname === '/api/me' && u.searchParams.get('view') === 'courses') return js({ ok: true, courses: [{ cid: 'c1', title: 'Math', titleBn: 'গণিত', titleEn: 'Math', teacher: 'Mr T', fmt: 'group', plan: 'full', kind: 'course' }] });
      if (u.pathname === '/api/me' && !u.search) return js({ ok: true, id: UID, email: 'm@x.com', role, name: 'Rahim', phone: '01711111111' });
      if (u.pathname === '/api/teacher') return js({ ok: true, status: 'approved', courses: [{ id: 'c1', teacher: UID, title: { bn: 'গণিত', en: 'Math <b>batch</b>' }, state: 'live', status: 'approved', days: ['sat'], time: '7:00 PM', video: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' }, { id: 'c2', teacher: UID, title: { bn: 'পদার্থ', en: 'Physics 1-to-1' }, state: 'live', status: 'approved', days: ['sun'], time: '8:00 PM', formats: ['one'] }], requests: [], students: [], profile: { name: 'Rahim Uddin' }, web: {}, earnings: {}, checks: {}, notices: S.notices || [], stats: { students: 9, liveCourses: 2, sales: 45000, orders: 9, salesMonth: 12000, earned: 27000, sharePct: 40, paid: 20000, due: 7000, requested: 0, perCourse: [{ id: 'c1', title: { bn: 'গণিত', en: 'Math' }, state: 'live', students: 7, sales: 35000 }, { id: 'c2', title: { bn: 'পদার্থ', en: 'Physics' }, state: 'live', students: 2, sales: 10000 }] } });
      return js({ ok: true, courses: [], teachers: [], sections: [], site: [], holidays: [], reviews: [], blogs: [], rows: [], bookings: [], webinars: [] }); });
    const pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.errs = errs; await pg.goto(base + (role === 'teacher' ? '/#t-home' : '/#s-home')); return pg;
  };
  const shot = async (pg, f) => { if (process.env.SHOTS) await pg.screenshot({ path: path.join(process.env.SHOTS, f) }); };
  const row = (id, cid, w, o) => Object.assign({ id, course_id: cid, date: w.date, start_time: w.time, duration_min: 60, status: 'scheduled', join_url: '/classroom?c=' + cid, join_source: 'room' }, o || {});

  /* ---- mentor ---- */
  S.video = { c1: { mode: 'room', one: false, own: '' }, c2: { mode: 'link', one: true, own: '' } }; S.links = {};
  S.t = [row('a', 'c1', at(5)), row('b', 'c1', at(3 * 24 * 60)), row('z', 'c1', at(-5 * 60), { date: at(-26 * 60).date }), row('c', 'c2', at(26 * 60), { join_url: null, join_source: 'manual' })];
  let pg = await open('teacher'); await pg.waitForSelector('[data-nx]');
  ok('mentor: the card is the first thing under the buttons, above the numbers', await pg.evaluate(() => { const nx = document.querySelector('[data-nx]'), k = document.querySelector('.kpis'); return !!k && nx.getBoundingClientRect().top < k.getBoundingClientRect().top; }));
  ok('mentor: it names the nearest class that is not over, as plain text', (await pg.locator('[data-nx] h3').innerText()) === 'Math <b>batch</b>');
  ok('mentor: five minutes before, the big Start button is live and opens the classroom', (await pg.getAttribute('[data-nx-go]', 'href')) === '/classroom?c=c1' && (await pg.locator('[data-nx-go]').innerText()) === 'Start class' && /Starts in [45] min/.test(await pg.locator('[data-nx-count]').innerText()), await pg.locator('[data-nx]').innerText());
  ok('mentor: a 1-to-1 course with classes coming and no link gets a red note that leads to the link page', await pg.locator('[data-nx-nolink]').count() === 1 && /Physics 1-to-1/.test(await pg.locator('[data-nx-nolink]').innerText()) && (await pg.getAttribute('[data-nx-nolink] a', 'href')) === '#t-classlink');
  ok('mentor: no page errors', !pg.errs.length, pg.errs); await shot(pg, 'next-mentor.png'); await pg.context().close();
  S.t = [row('a', 'c1', at(3 * 60))]; S.links = { c2: { mode: 'shared', url: 'https://meet.google.com/abc' } }; pg = await open('teacher'); await pg.waitForSelector('[data-nx]');
  ok('mentor: hours before, the button is there but off, and says when it opens', await pg.locator('[data-nx-wait]').isDisabled() && await pg.locator('[data-nx-go][href]').count() === 0 && /Starts in 2 h 5\d min|Starts in 3 h 0 min/.test(await pg.locator('[data-nx-count]').innerText()) && /15 minutes before/.test(await pg.locator('[data-nx] .nx-a').innerText()), await pg.locator('[data-nx]').innerText());
  ok('mentor: with the link saved the red note is gone', await pg.locator('[data-nx-nolink]').count() === 0); await pg.context().close();
  S.t = [row('c', 'c2', at(5), { join_url: null, join_source: 'manual' })]; S.links = {}; pg = await open('teacher'); await pg.waitForSelector('[data-nx]');
  ok('mentor: a class with no link shows "Add the class link" instead of a dead Start button', await pg.locator('[data-nx-go]').count() === 0 && (await pg.getAttribute('[data-nx] .nx-a a', 'href')) === '#t-classlink'); await pg.context().close();
  S.t = []; pg = await open('teacher'); await pg.waitForSelector('[data-nx]');
  ok('mentor: with no class coming the card says so', /No class coming up/.test(await pg.locator('[data-nx]').innerText())); await pg.context().close();

  /* ---- the mentor's menu: seven items, the other pages as tabs ---- */
  S.t = [row('a', 'c1', at(3 * 60))]; S.video = { c1: { mode: 'room', one: false, own: '' }, c2: { mode: 'link', one: true, own: '' } };
  pg = await open('teacher'); await pg.waitForSelector('[data-nx]');
  ok('menu: ten items, with Write a blog, Support and Policies on their own', JSON.stringify(await pg.locator('.pt-side nav a').allInnerTexts()) === JSON.stringify(['Dashboard', 'My courses', 'Classes', 'Students', 'Course room', 'Earnings', 'Profile & verification', 'Write a blog', 'Support', 'Policies']), await pg.locator('.pt-side nav a').allInnerTexts());
  await pg.goto(base + '/#t-notices'); await pg.waitForSelector('.pt-subs');
  ok('menu: an old address still opens its page, under its item, with its own heading', (await pg.locator('.pt-side nav a[aria-current="page"]').innerText()) === 'Course room' && (await pg.locator('.pt-top h1').innerText()) === 'Notices & results' && (await pg.locator('.pt-subs a[aria-current="page"]').innerText()) === 'Notices & results');
  ok('menu: the tabs list the pages of that item', JSON.stringify(await pg.locator('.pt-subs a').allInnerTexts()) === JSON.stringify(['Messages', 'Notices & results', 'Course files']));
  await pg.click('.pt-side nav a:has-text("Classes")'); await pg.waitForSelector('.pt-subs a:has-text("Make-up class")');
  ok('menu: Classes holds schedule, class link, make-up, intro class and webinars', JSON.stringify(await pg.locator('.pt-subs a').allInnerTexts()) === JSON.stringify(['Schedule', 'Set class link', 'Make-up class', 'Intro class (free)', 'Webinars']), await pg.locator('.pt-subs a').allInnerTexts());
  await pg.click('.pt-subs a:has-text("Webinars")'); await pg.waitForFunction(() => location.hash === '#t-webinars' && document.querySelector('.pt-top h1').textContent === 'Webinars');
  ok('menu: a tab opens its page', (await pg.locator('.pt-top h1').innerText()) === 'Webinars' && (await pg.locator('.pt-side nav a[aria-current="page"]').innerText()) === 'Classes');
  ok('menu: no page errors', !pg.errs.length, pg.errs); await shot(pg, 'menu.png'); await pg.context().close();
  S.video = { c1: { mode: 'room', one: false, own: '' }, c2: { mode: 'room', one: true, own: 'room' } }; pg = await open('teacher', { width: 390, height: 780 }); await pg.waitForSelector('[data-nx]'); await pg.goto(base + '/#t-schedule'); await pg.waitForSelector('.pt-subs');
  ok('menu: with every course in the classroom there is no class-link tab', !(await pg.locator('.pt-subs a').allInnerTexts()).includes('Set class link') && (await pg.locator('.pt-subs a').count()) === 4, await pg.locator('.pt-subs a').allInnerTexts());
  ok('menu: the tabs fit a phone (they slide, the page does not)', await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)); await shot(pg, 'menu-m.png'); await pg.context().close();

  /* ---- every kind of class can be started from the home page: course, make-up, intro, webinar ---- */
  { const a5 = at(5), a90 = at(90), a200 = at(200), d2 = at(2 * 24 * 60), d9 = at(9 * 24 * 60);
    S.t = [row('a', 'c1', a5), row('m', 'c1', a90, { makeup: true }), row('far', 'c1', d9), row('nl', 'c2', d2, { join_url: null, join_source: 'manual' })]; S.posts = [];
    S.intro = [{ id: 'dmabc123', status: 'booked', date: a5.date, time: a5.time, mins: 15, open: true, sname: 'Sadia', ctitle: { bn: 'গণিত', en: 'Math' } }, { id: 'dmold', status: 'done', date: a5.date, time: a5.time, mins: 15, sname: 'X', ctitle: { en: 'Math' } }];
    S.web = [{ id: 'wb_1', title: 'Physics <i>webinar</i>', status: 'open', over: false, date: a200.date, time: a200.time, dur: 60, join: 'https://staging.chaatro.com/classroom?w=wb_1' }, { id: 'wb_2', title: 'Waiting', status: 'pending', date: a200.date, time: a200.time, dur: 60 }];
    pg = await open('teacher'); await pg.waitForSelector('[data-dh="classes"] [data-cls="wb"]'); await pg.waitForSelector('[data-dh="classes"] [data-cls="in"]');
    const kinds = await pg.locator('[data-dh="classes"] .dh-kind').allInnerTexts();
    ok('all classes: course class, make-up, intro class and webinar are all listed, soonest first, a week ahead only', kinds.length === 5 && ['Class', 'Make-up', 'Intro class', 'Webinar'].every(k => kinds.includes(k)) && kinds[kinds.length - 1] === 'Class' && !/Waiting/.test(await pg.locator('[data-dh="classes"]').innerText()), kinds);
    ok('all classes: it sits right under the next-class card', await pg.evaluate(() => { const t = q => document.querySelector(q).getBoundingClientRect().top; return t('[data-nx]') < t('[data-dh="classes"]') && t('[data-dh="classes"]') < t('[data-dh="courses"]'); }));
    ok('all classes: a class that is open has a live Start link; one that is not yet has the button off', (await pg.getAttribute('[data-cls="cl"] [data-cls-go]', 'href')) === '/classroom?c=c1' && await pg.locator('[data-cls="mk"] [data-cls-wait]').isDisabled() && await pg.locator('[data-cls="wb"] [data-cls-wait]').isDisabled());
    ok('all classes: a class with no link offers "Add the link"', (await pg.locator('[data-cls="cl"] a[href="#t-classlink"]').count()) === 1);
    ok('all classes: the webinar title is plain text', /Physics <i>webinar<\/i>/.test(await pg.locator('[data-cls="wb"]').innerText()));
    await pg.evaluate(() => { window.open = u => { window.__opened = u; return null; }; }); await pg.click('[data-cls="in"] [data-dm="join"]'); await pg.waitForTimeout(500);
    ok('all classes: Start on an intro class asks the server for its room', S.posts.some(p => p.op === 'demojoin' && p.id === 'dmabc123'), S.posts);
    ok('all classes: no page errors', !pg.errs.length, pg.errs); await shot(pg, 'home-classes.png'); await pg.context().close();
    pg = await open('teacher', { width: 390, height: 780 }); await pg.waitForSelector('[data-dh="classes"] [data-cls="wb"]');
    ok('all classes: fits a phone', await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)); await pg.context().close();
    S.t = []; S.intro = []; S.web = []; pg = await open('teacher'); await pg.waitForSelector('[data-dh="classes"]'); await pg.waitForTimeout(600);
    ok('all classes: with none it says so', /No class in the next 7 days/.test(await pg.locator('[data-dh="classes"]').innerText())); await pg.context().close(); }

  /* ---- the home page: greeting, courses as picture cards, unread messages, notices ---- */
  S.counts = { c1: { total: 5, fresh: 2, last: '2026-12-26T10:00:00Z' } }; S.t = [row('a', 'c1', at(3 * 60))];
  S.notices = [{ id: 'n1', cid: 'c1', title: 'Exam on Friday', body: 'Chapter 3 and 4. <b>Bring</b> a calculator.', date: '2026-12-20' }, { id: 'n2', cid: 'c2', title: 'Class moved', body: 'New time 8 PM', date: '2026-12-25' }];
  pg = await open('teacher'); await pg.waitForSelector('[data-dh="courses"] .dh-c'); await pg.waitForSelector('[data-dh="unread"] .dh-list');
  const order = await pg.evaluate(() => ['[data-dh-hello]', '[data-nx]', '[data-dh="courses"]', '[data-dh="unread"]', '[data-dh="notices"]', '.kpis'].map(q => Math.round(document.querySelector(q).getBoundingClientRect().top)));
  ok('mentor home: greeting, next class, my courses, then messages and notices, then the numbers', order[0] < order[1] && order[1] < order[2] && order[2] < order[3] && order[3] <= order[4] && order[4] < order[5] && /Rahim/.test(await pg.locator('[data-dh-hello] h2').innerText()), order);
  ok('mentor home: each course is a picture card that opens its room', JSON.stringify(await pg.locator('.dh-c').evaluateAll(a => a.map(x => x.getAttribute('href')))) === JSON.stringify(['#t-course-c1', '#t-course-c2']) && await pg.locator('[data-dh-course="c1"] .dh-play').count() === 1 && /7 student/.test(await pg.locator('[data-dh-course="c1"]').innerText()));
  ok('mentor home: a course with unread messages carries the number', (await pg.locator('[data-dh-course="c1"] .dh-pic em').innerText()) === '2' && await pg.locator('[data-dh-course="c2"] .dh-pic em').count() === 0);
  ok('mentor home: unread messages are listed by course', /Math <b>batch<\/b>/.test(await pg.locator('[data-dh="unread"] .dh-list li').innerText()) && /2 new/.test(await pg.locator('[data-dh="unread"] .dh-list li').innerText()) && (await pg.getAttribute('[data-dh="unread"] .dh-list a', 'href')) === '#t-messages');
  ok('mentor home: the latest notices, newest first, as plain text', JSON.stringify(await pg.locator('[data-dh="notices"] .dh-list b').allInnerTexts()) === JSON.stringify(['Class moved', 'Exam on Friday']) && /<b>Bring<\/b>/.test(await pg.locator('[data-dh="notices"]').innerText()));
  ok('mentor home: no page errors', !pg.errs.length, pg.errs); await shot(pg, 'home-mentor.png'); await pg.context().close();
  pg = await open('teacher', { width: 390, height: 780 }); await pg.waitForSelector('[data-dh="notices"]');
  ok('mentor home: fits a phone', await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)); await shot(pg, 'home-mentor-m.png'); await pg.context().close();
  S.counts = {}; S.notices = []; pg = await open('teacher'); await pg.waitForSelector('[data-dh="unread"] .dh-ok');
  ok('mentor home: with nothing unread and no notice it says so', /read every message/.test(await pg.locator('[data-dh="unread"]').innerText()) && /not posted a notice/.test(await pg.locator('[data-dh="notices"]').innerText())); await pg.context().close();

  /* ---- unread messages: the red number in the menu ---- */
  S.counts = { c1: { total: 5, fresh: 2, last: '2026-12-26T10:00:00Z' }, c2: { total: 1, fresh: 1, last: '2026-12-26T10:00:00Z' } }; S.t = [row('a', 'c1', at(3 * 60))];
  pg = await open('teacher'); await pg.waitForSelector('.pt-side nav em[data-unread]');
  ok('mentor: Course room shows how many messages are unread, across the courses', (await pg.locator('.pt-side nav a[href="#t-messages"] em').innerText()) === '3');
  await pg.goto(base + '/#t-messages'); await pg.waitForSelector('[data-rm="open"]'); await pg.click('[data-rm="open"][data-cid="c1"]'); await pg.waitForSelector('[data-rm-room]');
  ok('mentor: an opened course links to its full room (files, notices, classes)', (await pg.getAttribute('[data-rm-room]', 'href')) === '#t-course-c1');
  ok('mentor: reading a course takes its messages off the number', await pg.waitForFunction(() => { const e = document.querySelector('.pt-side nav a[href="#t-messages"] em'); return e && e.textContent === '1'; }, null, { timeout: 5000 }).then(() => true, () => false), await pg.locator('.pt-side nav a[href="#t-messages"]').innerText());
  await pg.context().close();
  S.s = []; pg = await open('student'); await pg.waitForSelector('.pt-side nav a[href="#s-messages"] em');
  ok('student: Messages shows the unread number too', (await pg.locator('.pt-side nav a[href="#s-messages"] em').innerText()) === '3'); await pg.context().close();
  S.counts = {}; pg = await open('teacher'); await pg.waitForSelector('[data-nx]'); await pg.waitForTimeout(500);
  ok('mentor: with nothing unread there is no number', await pg.locator('.pt-side nav em').count() === 0); await pg.context().close();

  /* ---- student ---- */
  const srow = (id, w, o) => Object.assign({ id, course_id: 'c1', title: '', date: w.date, start_time: w.time, duration_min: 60, status: 'scheduled', join_source: 'room', reviewed: false, needsReview: false, locked: false, payLocked: false, canJoin: false, attended: false, ended: false, today: w.date === at(0).date, hasLink: true, opensAt: '', join_url: null }, o || {});
  S.s = [srow('a', at(5), { canJoin: true, join_url: '/classroom?c=c1' })]; S.posts = [];
  pg = await open('student', { width: 390, height: 780 }); await pg.waitForSelector('[data-nx]');
  ok('student: the Join button is live, opens the classroom, and fits the phone', (await pg.getAttribute('[data-nx-go]', 'href')) === '/classroom?c=c1' && (await pg.locator('[data-nx-go]').innerText()) === 'Join class' && await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1 && document.querySelector('[data-nx-go]').getBoundingClientRect().width > 300));
  await pg.evaluate(() => { document.querySelector('[data-nx-go]').addEventListener('click', e => e.preventDefault()); }); await pg.click('[data-nx-go]'); await pg.waitForTimeout(300);
  ok('student: pressing it counts the student as present', S.posts.some(p => p.op === 'room' && p.act === 'attend' && p.session_id === 'a'), S.posts);
  ok('student: no page errors', !pg.errs.length, pg.errs); await shot(pg, 'next-student-m.png'); await pg.context().close();
  S.counts = { c1: { total: 4, fresh: 4, last: '2026-12-26T10:00:00Z' } }; S.s = [srow('a', at(120), { opensAt: '18:45' })]; pg = await open('student'); await pg.waitForSelector('[data-dh="notices"] .dh-list'); await pg.waitForSelector('[data-dh="unread"] .dh-list');
  ok('student home: greeting, next class, my courses, unread messages and notices', await pg.evaluate(() => { const t = q => document.querySelector(q).getBoundingClientRect().top; return t('[data-dh-hello]') < t('[data-nx]') && t('[data-nx]') < t('[data-dh="courses"]') && t('[data-dh="courses"]') < t('[data-dh="unread"]'); }) && await pg.locator('[data-dh="courses"] .myc').count() === 1 && /4 new/.test(await pg.locator('[data-dh="unread"]').innerText()) && /Exam on Friday/.test(await pg.locator('[data-dh="notices"]').innerText()));
  ok('student home: no page errors', !pg.errs.length, pg.errs); await shot(pg, 'home-student.png'); await pg.context().close(); S.counts = {};
  S.s = [srow('a', at(120), { opensAt: '18:45' })]; pg = await open('student'); await pg.waitForSelector('[data-nx]');
  ok('student: before the time the button is off and says when it opens', await pg.locator('[data-nx-wait]').isDisabled() && /6:45 PM/.test(await pg.locator('[data-nx] .nx-a').innerText())); await pg.context().close();
  S.s = [srow('a', at(5), { payLocked: true })]; pg = await open('student'); await pg.waitForSelector('[data-nx]');
  ok('student: an overdue instalment shows Pay instead of Join', await pg.locator('[data-nx-go]').count() === 0 && (await pg.getAttribute('[data-nx] .nx-a a', 'href')) === '#s-paysub-c1'); await pg.context().close();
  S.s = [srow('a', at(5), { locked: true })]; pg = await open('student'); await pg.waitForSelector('[data-nx]');
  ok('student: a review that is due shows that instead', /Review the previous class/.test(await pg.locator('[data-nx] .nx-a').innerText())); await pg.context().close();
  S.s = [srow('a', at(60), { hasLink: false })]; pg = await open('student'); await pg.waitForSelector('[data-nx]');
  ok('student: with no link yet it says the mentor has not added it', /has not added the class link/.test(await pg.locator('[data-nx] .nx-a').innerText())); await pg.context().close();
  await br.close(); srv.close(); console.log(bad ? (n - bad) + ' passed, ' + bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e.message); console.log('0 passed, 1 failed'); process.exit(1); });
