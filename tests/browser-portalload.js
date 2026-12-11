/* The portal scripts (about 1.1 MB) load only for a signed-in person or a portal page, in the right order.
   A visitor on the public pages never downloads them. Real browser; the sign-in and the API are faked.
   ROOT=$PWD node tests/browser-portalload.js */
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const UID = '11111111-1111-4111-8111-111111111111';
const LIST = JSON.parse(/var LIST = (\[[^\]]*\])/.exec(fs.readFileSync(path.join(ROOT, 'js/portal-loader.js'), 'utf8'))[1]);
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
const FAKE = `
  window.supabase = { createClient: () => {
    const session = { access_token: 'tok', user: { id: '${UID}', email: 'stu@example.com', user_metadata: { full_name: 'Test User' } } };
    return { auth: { getSession: async () => ({ data: { session }, error: null }),
      onAuthStateChange: cb => { setTimeout(() => cb('SIGNED_IN', session), 150); return { data: { subscription: {} } }; }, signOut: async () => ({}) }, from: () => ({}) }; } };`;
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const open = async (signedIn) => {
    const ctx = await br.newContext({ viewport: { width: 1000, height: 800 } }), got = [];
    await ctx.route('**/*', rt => {
      const rq = rt.request(), u = new URL(rq.url()); if (u.hostname !== '127.0.0.1') return rt.abort();
      if (u.pathname.startsWith('/api/')) {
        const full = u.pathname + u.search; let a = { ok: true };
        if (full === '/api/config') a = signedIn ? { ok: true, url: 'http://127.0.0.1:1', anonKey: 'k', env: 'staging' } : { ok: false };
        else if (u.pathname === '/api/me' && !u.search && rq.method() === 'GET') a = { ok: true, id: UID, email: 'stu@example.com', role: 'student', level: null, name: 'Test User', phone: '01711111111', joined: '2026-12-01', teacherPending: false, teacherStatus: null, bought: false };
        else if (/^\/api\/catalog/.test(full)) a = { ok: true, courses: [], teachers: [], sections: [], bundles: [], programs: [], subjects: [], ctypes: [] };
        return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(a) });
      }
      return rt.continue();
    });
    const pg = await ctx.newPage(), errs = [];
    pg.on('pageerror', e => errs.push(e.message)); pg.on('request', r => { const u = new URL(r.url()); if (/\/js\/[^/]+\.js$/.test(u.pathname)) got.push(u.pathname.slice(1)); });
    if (signedIn) await pg.addInitScript(FAKE);
    return { ctx, pg, got, errs };
  };
  const portalHits = got => got.filter(x => /^js\/portal-/.test(x) && x !== 'js/portal-loader.js');

  /* 1. a visitor reads the public pages: no portal script at all */
  { const v = await open(false);
    for (const u of ['/', '/#courses', '/#become-teacher', '/#blog', '/#faq']) { await v.pg.goto(base + u); await v.pg.waitForTimeout(900); }
    await v.pg.waitForTimeout(2500);
    ok(portalHits(v.got).length === 0, 'a visitor downloaded portal scripts: ' + portalHits(v.got).slice(0, 4));
    ok(v.got.includes('js/app.js') && v.got.includes('js/portal-loader.js'), 'the public site itself loads');
    ok(await v.pg.evaluate(() => !!window.CHPORTAL && !window.PX), 'the portal code is not on the page for a visitor');
    ok(v.errs.length === 0, 'visitor page errors: ' + v.errs.slice(0, 2));
    /* a visitor who opens a portal address goes to the login page, still without the portal code */
    await v.pg.goto(base + '/#s-home'); await v.pg.waitForTimeout(1500);
    ok(/#login/.test(await v.pg.evaluate(() => location.hash)), 'a visitor on #s-home is sent to the login page');
    ok(portalHits(v.got).length === 0, 'and still no portal script: ' + portalHits(v.got).slice(0, 3));
    await v.ctx.close(); }

  /* 2. a signed-in student opens the dashboard: everything loads, in the right order, and the portal draws */
  { const s = await open(true);
    await s.pg.goto(base + '/#s-home'); await s.pg.waitForTimeout(4000);
    const hits = portalHits(s.got);
    ok(hits.length === LIST.length, 'the student got ' + hits.length + ' of ' + LIST.length + ' portal scripts');
    const order = await s.pg.evaluate(() => [].map.call(document.querySelectorAll('script[data-portal]'), x => x.getAttribute('src')));
    ok(JSON.stringify(order) === JSON.stringify(LIST), 'the scripts run in the loader\'s order');
    ok(await s.pg.evaluate(() => !!document.querySelector('.pt-main, .pt-side')), 'the student portal is drawn');
    ok(await s.pg.evaluate(() => window.CHPORTAL.ready()), 'the loader reports ready');
    ok(s.errs.length === 0, 'student page errors: ' + s.errs.slice(0, 2));
    await s.ctx.close(); }

  /* 3. a signed-in person reading a public page gets the portal code quietly afterwards, without the page changing */
  { const s = await open(true);
    await s.pg.goto(base + '/#faq'); await s.pg.waitForTimeout(500);
    const h1a = await s.pg.evaluate(() => (document.querySelector('#app h1') || {}).textContent);
    await s.pg.waitForTimeout(5000);
    ok(portalHits(s.got).length === LIST.length, 'a signed-in person on a public page still gets the portal code (idle): ' + portalHits(s.got).length);
    ok(h1a === await s.pg.evaluate(() => (document.querySelector('#app h1') || {}).textContent) && /faq/.test(await s.pg.evaluate(() => location.hash + location.pathname)), 'the public page they are reading does not change');
    await s.pg.evaluate(() => { location.hash = '#s-home'; }); await s.pg.waitForTimeout(1500);
    ok(await s.pg.evaluate(() => !!document.querySelector('.pt-main, .pt-side')), 'then #s-home opens straight away');
    ok(s.errs.length === 0, 'page errors: ' + s.errs.slice(0, 2));
    await s.ctx.close(); }

  await br.close(); srv.close();
  console.log(bad ? bad + ' of ' + n + ' FAILED' : 'Portal code loads only when needed (' + n + ' checks)'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.message); process.exit(1); });
