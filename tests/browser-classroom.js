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
      if (u.hostname !== '127.0.0.1') return rt.abort();
      if (u.pathname.startsWith('/js/vendor/daily-')) return rt.fulfill({ contentType: 'text/javascript', body: DAILY });
      if (!u.pathname.startsWith('/api/')) return rt.continue();
      const post = rq.method() === 'POST' ? JSON.parse(rq.postData() || '{}') : null; if (post) S.posts.push(post);
      if (u.pathname === '/api/config') return js({ ok: true, url: 'https://s.example', anonKey: 'k', env: 'preview' });
      if (post && post.op === 'classroom') return js(S.room.body, S.room.status);
      if (u.pathname === '/api/admin/sessions') { if (post) { S.link = { mode: 'shared', url: 'https://staging.chaatro.com/classroom?c=c1' }; return js({ ok: true }); }
        if (u.searchParams.get('zoom')) return js({ ok: true, configured: false, classroom: S.on, classroomTest: S.on });
        return js({ ok: true, links: { c1: S.link }, sessions: [{ id: 's1', course_id: 'c1', date: td, start_time: '19:00', status: 'scheduled', join_url: S.link.url || null }] }); }
      if (u.pathname === '/api/me') return js({ ok: true, id: UID, email: 'm@x.com', role, name: 'Rahim', phone: '' });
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
  const bx = await pg.locator('#cr-main iframe').boundingBox(); ok('the class fills the page under the bar', bx.width === 390 && bx.height > 680 && Math.round(bx.y + bx.height) === 780, bx);
  await pg.evaluate(() => window.__fire('left-meeting')); await pg.waitForSelector('text=You left the class'); ok('the frame is gone after leaving', await pg.locator('#cr-main iframe').count() === 0);
  await pg.evaluate(() => { window.__join = null; }); await pg.click('text=Rejoin'); await pg.waitForFunction(() => window.__join); ok('rejoin works', true);
  ok('no page errors', !pg.errs.length, pg.errs); await pg.context().close();
  for (const c of ['NOT_SET_UP', 'KEY_REFUSED', 'SUB_DUE', 'REVIEW_DUE', 'FORBIDDEN', 'NO_CLASS_TODAY', 'CLASS_OVER', 'VIEW_ONLY', 'SOMETHING_NEW']) { S.room = { status: 400, body: { ok: false, code: c } }; pg = await open('/classroom?c=c1', true, 'student'); await pg.waitForSelector('.cr-box h1'); ok(c + ' is explained', (await txt(pg)).length > 40, await txt(pg)); if (c === 'NOT_SET_UP') await shot(pg, 'notset.png'); await pg.context().close(); }

  pg = await open('/#t-classlink', true, 'teacher'); await pg.waitForSelector('select[data-cl="cid"]'); await pg.selectOption('select[data-cl="cid"]', 'c1'); await pg.waitForSelector('[data-cl-form="classroom"]');
  ok('the test room link is there', await pg.locator('a[href="/classroom?c=test"]').count() === 1); S.posts = [];
  await pg.click('[data-cl-form="classroom"] button'); await pg.waitForSelector('text=Active now: ছাত্র.com classroom');
  ok('turning it on asks the server, which builds the link', S.posts.some(p => p.op === 'setlink' && p.classroom === true && !p.join_url), S.posts);
  ok('the default link box stays empty', (await pg.inputValue('input[name="url"]')) === ''); ok('no page errors in the portal', !pg.errs.length, pg.errs); await shot(pg, 'card.png'); await pg.context().close();
  S.on = false; S.link = { mode: '', url: '' }; pg = await open('/#t-classlink', true, 'teacher'); await pg.waitForSelector('select[data-cl="cid"]'); await pg.selectOption('select[data-cl="cid"]', 'c1'); await pg.waitForSelector('[data-cl-form="shared"]');
  ok('no card where the classroom is off (the live site)', await pg.locator('[data-cl-form="classroom"]').count() === 0);
  await br.close(); srv.close(); console.log((n - bad) + ' passed, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e.message); console.log('0 passed, 1 failed'); process.exit(1); });
