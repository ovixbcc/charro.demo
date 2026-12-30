/* The on-site classroom in a real browser: the page asks for a login, says why a class is closed, shows the class inside the page,
   and comes back cleanly after leaving; the camera policy lets the video frame work; the mentor's "Set class link" card. */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; if (p === '/classroom') p = '/classroom.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
const UID = '11111111-1111-4111-8111-111111111111';
const SUPA = signed => `window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:${signed ? `{access_token:'t',user:{id:'${UID}',email:'m@x.com',user_metadata:{full_name:'Rahim'}}}` : 'null'}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>({})},from:()=>{const o={select:()=>o,eq:()=>o,order:async()=>({data:[]})};return o;}})};`;
const DAILY = `window.Daily={createFrame:(el,o)=>{const h={},f=document.createElement('iframe');f.src='about:blank';el.appendChild(f);const c={on:(k,g)=>{h[k]=g;return c;},join:async a=>{window.__join=a;},destroy:async()=>{f.remove();}};window.__fire=(k,e)=>h[k]&&h[k](e);window.__opts=o;return c;}};`;
const S = { room: { status: 200, body: { ok: true, url: 'https://x.daily.co/c-1', token: 'tok', host: false, title: { bn: 'গণিত', en: '<b>Math</b> batch' } } }, posts: [], link: { mode: '', url: '' }, on: true };
const td = new Date(Date.now() + 6 * 3600000 + 86400000).toISOString().slice(0, 10);
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
  let bad = 0, n = 0; const ok = (name, c, x) => { n++; if (!c) { bad++; console.log('FAIL', name, x === undefined ? '' : JSON.stringify(x)); } };
  const open = async (url, signed, role, vp) => {
    const ctx = await br.newContext({ viewport: vp || { width: 1280, height: 800 } });
    await ctx.route('**/*', rt => { const rq = rt.request(), u = new URL(rq.url()), js = (b, s) => rt.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (/supabase-js/.test(u.href)) return rt.fulfill({ contentType: 'text/javascript', body: SUPA(signed) });
      if (u.hostname === 'zoom.us') return rt.fulfill({ contentType: 'text/html', body: '<p>zoom stand-in</p>' });
      if (u.hostname !== '127.0.0.1') return rt.abort();
      if (u.pathname.startsWith('/js/vendor/daily-')) return rt.fulfill({ contentType: 'text/javascript', body: DAILY });
      if (!u.pathname.startsWith('/api/')) return rt.continue();
      const post = rq.method() === 'POST' ? JSON.parse(rq.postData() || '{}') : null; if (post) S.posts.push(post);
      if (u.pathname === '/api/config') return js({ ok: true, url: 'https://s.example', anonKey: 'k', env: 'preview' });
      if (post && post.op === 'classroom') return js(S.room.body, S.room.status);
      if (u.pathname === '/api/admin/video') return js(post ? { ok: true, settings: { types: post.types, webinar: post.webinar } } : { ok: true, settings: { types: { one: 'link', group: 'daily' }, webinar: 'daily' }, types: [{ id: 'one', bn: '১-টু-১', en: '1-to-1', seats: 1, choice: 'link' }, { id: 'group', bn: 'গ্রুপ অফ ৭', en: 'Group of 7', seats: 7, choice: 'daily' }, { id: 'ct1', bn: 'গ্রুপ অফ ৩', en: 'Group of 3', seats: 3, choice: 'daily' }], engines: [{ id: 'daily', label: 'Daily.co', on: true }, { id: 'zoom', label: 'Zoom', on: S.zoom === true }], ready: true, test: true, canSave: true });
      if (u.pathname === '/api/admin/sessions') { if (post) { if (post.join_url) S.link = { mode: 'shared', url: post.join_url }; return js({ ok: true }); }
        if (u.searchParams.get('zoom')) return js({ ok: true, configured: false, classroom: S.on, classroomTest: S.on });
        return js({ ok: true, links: { c1: S.link }, video: { c1: S.video }, sessions: [{ id: 's1', course_id: 'c1', date: td, start_time: '19:00', status: 'scheduled', join_url: S.link.url || null }] }); }
      if (u.pathname === '/api/me') return js({ ok: true, id: UID, email: 'm@x.com', role, level: role === 'admin' ? 'super' : null, name: 'Rahim', phone: '' });
      if (u.pathname === '/api/teacher') return js({ ok: true, status: 'approved', courses: [{ id: 'c1', teacher: UID, title: { bn: 'গণিত', en: 'Math' }, state: 'live', status: 'approved', days: ['sat'], time: '7:00 PM' }], requests: [], students: [], profile: {}, web: {}, earnings: {}, checks: {} });
      return js({ ok: true, courses: [], teachers: [], sections: [], site: [], holidays: [], reviews: [], blogs: [], rows: [] }); });
    const pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.errs = errs; await pg.goto(base + url); return pg;
  };
  const txt = pg => pg.locator('#cr-main').innerText(); const shot = async (pg, f) => { if (process.env.SHOTS) await pg.screenshot({ path: path.join(process.env.SHOTS, f) }); };

  let pg = await open('/classroom?c=c1', false, 'student'); await pg.waitForSelector('text=Log in first');
  ok('a visitor is asked to log in, nothing is requested', !S.posts.length); await pg.context().close();

  S.room = { status: 400, body: { ok: false, code: 'NOT_OPEN', opensAt: '18:45' } }; pg = await open('/classroom?c=c1', true, 'student', { width: 390, height: 780 });
  await pg.waitForSelector('text=The class is not open yet'); ok('it says when the class opens', /6:45 PM/.test(await txt(pg)), await txt(pg)); ok('Daily is not fetched while closed', await pg.evaluate(() => !window.Daily)); await shot(pg, 'closed-m.png');
  S.room = { status: 200, body: { ok: true, url: 'https://x.daily.co/c-1', token: 'tok', host: false, title: { bn: 'গণিত', en: '<b>Math</b> batch' } } };
  await pg.click('text=Try again'); await pg.waitForFunction(() => window.__join);
  ok('it joins with the pass from the server', JSON.stringify(await pg.evaluate(() => window.__join)) === JSON.stringify({ url: 'https://x.daily.co/c-1', token: 'tok' }));
  ok('the course name is plain text', (await pg.locator('#cr-title').innerText()) === '<b>Math</b> batch');
  ok('a course class has a link to that course\'s room, opening beside the class', (await pg.getAttribute('#cr-room', 'href')) === '/#s-course-c1' && (await pg.getAttribute('#cr-room', 'target')) === '_blank');
  const bx = await pg.locator('#cr-main iframe').boundingBox(); ok('the class fills the page under the bar', bx.width === 390 && bx.height > 680 && Math.round(bx.y + bx.height) === 780, bx);
  await pg.evaluate(() => window.__fire('left-meeting')); await pg.waitForSelector('text=You left the class'); ok('the frame is gone after leaving', await pg.locator('#cr-main iframe').count() === 0);
  await pg.evaluate(() => { window.__join = null; }); await pg.click('text=Rejoin'); await pg.waitForFunction(() => window.__join); ok('rejoin works', true);
  ok('no page errors', !pg.errs.length, pg.errs); await pg.context().close();
  for (const c of ['NOT_SET_UP', 'KEY_REFUSED', 'SUB_DUE', 'REVIEW_DUE', 'FORBIDDEN', 'NO_CLASS_TODAY', 'CLASS_OVER', 'VIEW_ONLY', 'SOMETHING_NEW']) { S.room = { status: 400, body: { ok: false, code: c } }; pg = await open('/classroom?c=c1', true, 'student'); await pg.waitForSelector('.cr-box h1'); ok(c + ' is explained', (await txt(pg)).length > 40, await txt(pg)); if (c === 'NOT_SET_UP') await shot(pg, 'notset.png'); await pg.context().close(); }

  /* Set class link, as the mentor sees it. The admin's "Class video" setting decides (server/video.js): the server says 'room' or 'link'. */
  const pick = async role => { const p = await open(role === 'admin' ? '/#a-video' : '/#t-classlink', true, role); if (role !== 'admin') { await p.waitForSelector('select[data-cl="cid"]'); await p.selectOption('select[data-cl="cid"]', 'c1'); } return p; };
  S.video = { mode: 'room', one: false, own: '' }; pg = await pick('teacher'); await pg.waitForSelector('[data-cl-room]');
  ok('a course in the classroom: the mentor is told there is nothing to set', /do not need to set any link/.test(await pg.locator('.pt-body').innerText()) && await pg.locator('text=Active now: ছাত্র.com classroom').count() === 1);
  ok('...with a button that opens this course\'s classroom, and the test room', (await pg.getAttribute('[data-cl-room]', 'href')) === '/classroom?c=c1' && await pg.locator('a[href="/classroom?c=test"]').count() === 1);
  ok('...and no link box, no Zoom form, no per-course switch', await pg.locator('input[name="url"]').count() === 0 && await pg.locator('[data-cl-form="zoom"]').count() === 0 && await pg.locator('[data-cl-form="video"]').count() === 0);
  ok('the video company is never named to the mentor', !/daily/i.test(await pg.locator('.pt-body').innerText()));
  ok('no page errors in the portal', !pg.errs.length, pg.errs); await shot(pg, 'card.png'); await pg.context().close();
  S.video = { mode: 'link', one: true, own: '' }; S.link = { mode: '', url: '' }; S.posts = []; pg = await pick('teacher'); await pg.waitForSelector('[data-cl-form="shared"]');
  ok('a 1-to-1 course on the mentor\'s own link: one box, for the Google Meet link', await pg.locator('text=Google Meet link').count() >= 1 && (await pg.getAttribute('input[name="url"]', 'placeholder')) === 'https://meet.google.com/…' && await pg.locator('[data-cl-room]').count() === 0 && await pg.locator('[data-cl-form="zoom"]').count() === 0);
  await pg.fill('input[name="url"]', 'https://meet.google.com/abc-defg-hij'); await pg.click('[data-cl-form="shared"] button');
  await pg.waitForFunction(() => true); await pg.waitForTimeout(400);
  ok('saving it sends the link to the server', S.posts.some(p => p.op === 'setlink' && p.join_url === 'https://meet.google.com/abc-defg-hij' && !p.classroom), S.posts);
  await shot(pg, 'meet.png'); await pg.context().close();
  S.video = { mode: 'link', one: false, own: '' }; S.link = { mode: 'zoom', url: '' }; pg = await pick('teacher'); await pg.waitForSelector('[data-cl-form="shared"]');
  ok('a mentor whose course already runs on Zoom auto still sees that form', await pg.locator('[data-cl-form="zoom"]').count() === 1); await pg.context().close();
  /* the admin's Class video page */
  S.posts = []; pg = await pick('admin'); await pg.waitForSelector('[data-vid-form]');
  ok('Class settings: every class type and webinars, each with three choices, what is saved ticked', await pg.locator('.vid-row').count() === 4 && await pg.locator('.vid-row input[type=radio]').count() === 12 && await pg.isChecked('input[name="v_t_one"][value="link"]') && await pg.isChecked('input[name="v_t_group"][value="daily"]') && await pg.isChecked('input[name="v_t_ct1"][value="daily"]') && await pg.isChecked('input[name="v_webinar"][value="daily"]') && /Group of 3/.test(await pg.locator('.pt-body').innerText()));
  ok('...Zoom that is not connected cannot be picked', await pg.isDisabled('input[name="v_t_one"][value="zoom"]') && /not connected yet/i.test(await pg.locator('.pt-body').innerText()));
  await pg.check('input[name="v_t_one"][value="daily"]'); await pg.check('input[name="v_t_ct1"][value="link"]'); await pg.click('[data-vid-form] button[type=submit]'); await pg.waitForSelector('[data-vid-note]');
  ok('...saving sends every choice', S.posts.some(p => p.op === 'save' && p.types.one === 'daily' && p.types.group === 'daily' && p.types.ct1 === 'link' && p.webinar === 'daily'), S.posts);
  ok('...and it fits a phone screen', await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  ok('no page errors on the admin page', !pg.errs.length, pg.errs); await shot(pg, 'video-admin.png'); await pg.context().close();
  S.zoom = true; pg = await pick('admin'); await pg.waitForSelector('[data-vid-form]');
  ok('with the Zoom keys in, Zoom can be picked for any type', await pg.isEnabled('input[name="v_t_one"][value="zoom"]') && await pg.isEnabled('input[name="v_webinar"][value="zoom"]'));
  await pg.setViewportSize({ width: 390, height: 800 }); await pg.waitForTimeout(300); ok('...and the three choices stack on a phone', await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)); await shot(pg, 'video-admin-m.png'); await pg.context().close(); S.zoom = false;
  S.video = { mode: 'room', platform: 'zoom', one: false, own: '' }; S.link = { mode: '', url: '' }; pg = await pick('teacher'); await pg.waitForSelector('[data-cl-room]');
  ok('a course on Zoom: the mentor is told there is nothing to set', /held on Zoom/.test(await pg.locator('.pt-body').innerText()) && await pg.locator('input[name="url"]').count() === 0 && await pg.locator('text=Active now: Zoom').count() === 1); await pg.context().close();
  S.room = { status: 200, body: { ok: true, engine: 'zoom', redirect: 'https://zoom.us/j/999', host: false, session: 's1' } }; S.posts = []; pg = await open('/classroom?c=c1', true, 'student'); await pg.waitForSelector('text=zoom stand-in');
  ok('a Zoom class: the page counts the student present and passes them on to Zoom', pg.url() === 'https://zoom.us/j/999' && S.posts.some(p => p.op === 'room' && p.act === 'attend' && p.session_id === 's1'), [pg.url(), S.posts]); await pg.context().close();
  S.room = { status: 200, body: { ok: true, url: 'https://x.daily.co/w-1', token: 'tok', host: false, webinar: true, title: { bn: 'ক', en: 'Guest classroom' } } }; S.posts = [];
  pg = await open('/classroom?w=wb_0123456789&k=g' + 'a'.repeat(24) + '.' + 'b'.repeat(32), false, 'student'); await pg.waitForFunction(() => window.__join);
  ok('a personal webinar link needs no login: the key is sent to the public endpoint', S.posts.length === 1 && S.posts[0].type === 'webjoin' && S.posts[0].data.wid === 'wb_0123456789' && /^g/.test(S.posts[0].data.k), S.posts); await pg.context().close();
  await br.close(); srv.close(); console.log((n - bad) + ' passed, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e.message); console.log('0 passed, 1 failed'); process.exit(1); });
