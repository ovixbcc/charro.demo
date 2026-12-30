/* The admin dashboard as a "control room", in a real browser: what waits for an admin, the search box, pinned pages, every part
   of the panel as a tile, the grouped side menu, and the phone layout. */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
const UID = '11111111-1111-4111-8111-111111111111';
const SUPA = `window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{access_token:'t',user:{id:'${UID}',email:'a@x.com',user_metadata:{full_name:'Boss'}}}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>({})},from:()=>{const o={select:()=>o,eq:()=>o,order:async()=>({data:[]})};return o;}})};`;
const S = { level: 'super', sum: {}, gets: [] };
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
  let bad = 0, n = 0; const ok = (name, c, x) => { n++; if (!c) { bad++; console.log('FAIL', name, x === undefined ? '' : JSON.stringify(x)); } };
  const mk = async vp => {
    const ctx = await br.newContext({ viewport: vp || { width: 1280, height: 900 } });
    await ctx.route('**/*', rt => { const rq = rt.request(), u = new URL(rq.url()), js = b => rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
      if (/supabase-js/.test(u.href)) return rt.fulfill({ contentType: 'text/javascript', body: SUPA });
      if (u.hostname !== '127.0.0.1') return rt.abort();
      if (!u.pathname.startsWith('/api/')) return rt.continue();
      S.gets.push(u.pathname + u.search);
      if (u.pathname === '/api/config') return js({ ok: true, url: 'https://s.example', anonKey: 'k', env: 'preview' });
      if (u.pathname === '/api/me' && !u.search) return js({ ok: true, id: UID, email: 'a@x.com', role: 'admin', level: S.level, name: 'Boss', phone: '' });
      if (u.pathname === '/api/admin/orders' && u.searchParams.get('view') === 'summary') return js(Object.assign({ ok: true, money: { gross: 50000, paid: 9, partial: false, pending: 2, recent: [] }, students: 40, teachers: 6, applications: 3, courses: 5, todo: { courseReview: 1, webinars: 0, payoutReq: 4, affApps: 0, affPayouts: 1, tickets: 2 } }, S.sum));
      return js({ ok: true, page: 1, size: 10, total: 0, rows: [], applications: { total: 0, rows: [] }, teachers: { total: 0, rows: [] }, students: [], orders: [], sessions: [], reviews: [], summary: {}, courses: [], sections: [], site: [], holidays: [], blogs: [], sources: [], range: {} }); });
    const pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.errs = errs; await pg.goto(base + '/#a-home'); return pg;
  };
  const shot = async (pg, f) => { if (process.env.SHOTS) await pg.screenshot({ path: path.join(process.env.SHOTS, f), fullPage: true }); };

  let pg = await mk(); await pg.waitForSelector('.ah-tiles');
  const todo = await pg.locator('.ah-do').evaluateAll(a => a.map(x => x.textContent.replace(/\s+/g, ' ').trim() + '>' + x.getAttribute('href')));
  ok('To do today: only what is waiting, each with its number and its page', JSON.stringify(todo) === JSON.stringify(['3Mentor applications>#a-applications', '1Courses to approve>#a-courses', '2Pending payments>#a-payments', '4Mentor payout requests>#a-payouts', '1Affiliate payouts>#a-affiliates', '2Open support tickets>#a-support']), todo);
  ok('it comes first, above the money numbers', await pg.evaluate(() => document.querySelector('.ah-todo').getBoundingClientRect().top < document.querySelector('.kpis').getBoundingClientRect().top));
  const tiles = await pg.locator('.ah-tile .ah-th b').allInnerTexts();
  ok('every part of the panel is a tile', ['Mentors', 'Courses', 'Students CRM', 'Classes', 'Money', 'Webinars & services', 'Marketing', 'Support', 'Settings'].every(t => tiles.includes(t)), tiles);
  ok('a tile lists its pages and shows what waits in it', JSON.stringify(await pg.locator('[data-ah-tile="g-classes"] li a').allInnerTexts()) === JSON.stringify(['Class schedule', 'Class settings', 'Demo classes', 'Holidays']) && (await pg.locator('[data-ah-tile="g-money"] .ah-th em').innerText()) === '7' && (await pg.locator('[data-ah-tile="g-mentors"] .ah-th em').innerText()) === '3');
  const heads = await pg.locator('.pt-side .pt-grp-h').allInnerTexts();
  ok('the side menu has the same headings instead of one long list', ['Mentors', 'Courses', 'Classes', 'Money', 'Webinars & services', 'Marketing', 'Settings'].every(h => heads.some(x => x.trim() === h)) && await pg.locator('.pt-side nav > a').count() <= 5, heads);
  /* search */
  await pg.fill('[data-ah-find]', 'vid'); await pg.waitForSelector('[data-ah-res]:not([hidden])');
  ok('search finds a page by name', (await pg.locator('[data-ah-res] [data-ah-hit]').allInnerTexts()).join('|') === 'Class settings' && (await pg.getAttribute('[data-ah-res] [data-ah-hit]', 'href')) === '#a-video');
  await pg.fill('[data-ah-find]', '01712345678'); S.gets = [];
  ok('search offers the people lists for a name or a phone number', await pg.locator('[data-ah-people="students"]').count() === 1 && await pg.locator('[data-ah-people="teachers"]').count() === 1);
  await pg.click('[data-ah-people="students"]'); await pg.waitForFunction(() => location.hash === '#a-students'); await pg.waitForTimeout(600);
  ok('...and opens Students with the words already searched', S.gets.some(g => /^\/api\/admin\/students\?.*q=01712345678/.test(g)), S.gets.filter(g => /students/.test(g)));
  await pg.goto(base + '/#a-home'); await pg.waitForSelector('.ah-tiles'); await pg.fill('[data-ah-find]', 'zzzz');
  ok('one letter is not searched; a miss still offers the people lists', await pg.locator('[data-ah-people]').count() === 2); await pg.fill('[data-ah-find]', 'z'); ok('...', await pg.locator('[data-ah-res]').isHidden());
  /* pins */
  ok('nothing is pinned at first', await pg.locator('[data-ah-pins]').count() === 0);
  await pg.click('[data-ah-pin="webinars"]'); await pg.waitForSelector('[data-ah-pins]'); await pg.click('[data-ah-pin="payouts"]'); await pg.waitForFunction(() => document.querySelectorAll('.ah-pin').length === 2);
  ok('a starred page appears in the Pinned row', JSON.stringify(await pg.locator('.ah-pin').evaluateAll(a => a.map(x => x.getAttribute('href')))) === JSON.stringify(['#a-webinars', '#a-payouts']));
  await pg.reload(); await pg.waitForSelector('[data-ah-pins]');
  ok('pins are still there after a reload', await pg.locator('.ah-pin').count() === 2 && (await pg.getAttribute('[data-ah-pin="webinars"]', 'aria-pressed')) === 'true');
  await pg.click('[data-ah-pin="webinars"]'); await pg.waitForFunction(() => document.querySelectorAll('.ah-pin').length === 1);
  ok('a second press unpins', (await pg.getAttribute('.ah-pin', 'href')) === '#a-payouts');
  await pg.click('.ah-do[href="#a-payouts"]'); await pg.waitForFunction(() => location.hash === '#a-payouts');
  ok('a To-do button opens its page, with its heading open in the menu', await pg.locator('.pt-side .pt-grp.here .pt-grp-h').innerText().then(t => t.trim() === 'Money'));
  ok('no page errors', !pg.errs.length, pg.errs); await pg.goto(base + '/#a-home'); await pg.waitForSelector('.ah-tiles'); await shot(pg, 'admhome.png'); await pg.context().close();
  /* nothing waiting; phone */
  S.sum = { applications: 0, money: { gross: 0, paid: 0, partial: false, pending: 0, recent: [] }, todo: {} };
  pg = await mk({ width: 390, height: 780 }); await pg.waitForSelector('.ah-tiles');
  ok('with nothing waiting it says so', await pg.locator('[data-ah-clear]').count() === 1 && await pg.locator('.ah-do').count() === 0);
  ok('the dashboard fits a phone', await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)); await shot(pg, 'admhome-m.png'); await pg.context().close();
  /* an academic admin: no money on the list */
  S.level = 'academic'; S.sum = { money: null, todo: { courseReview: 2, webinars: 1, tickets: 1 }, applications: 1 };
  pg = await mk(); await pg.waitForSelector('.ah-tiles');
  ok('an academic admin sees the work of that level only', JSON.stringify(await pg.locator('.ah-do').evaluateAll(a => a.map(x => x.getAttribute('href')))) === JSON.stringify(['#a-applications', '#a-courses', '#a-webinars', '#a-support']));
  ok('no page errors for an academic admin', !pg.errs.length, pg.errs); await pg.context().close();
  await br.close(); srv.close(); console.log(bad ? (n - bad) + ' passed, ' + bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e.message); console.log('0 passed, 1 failed'); process.exit(1); });
