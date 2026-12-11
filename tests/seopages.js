/* Search-engine pages: /about /faq /contact /how-it-works /policies/<name>.
   Part 1 (no browser): the real api/public.js handler returns a full page with its own title, canonical address,
   structured data and the real text in the first HTML; an unknown policy is a 404 kept out of Google; a failure
   sends the visitor to the old #-address.
   Part 2 (real browser): the pages open from their clean address, the site takes over, links change page without a
   reload, the back button works, and the old #about / #policy-terms links still work.
   node tests/seopages.js */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };

const call = (query) => new Promise(resolve => {
  const h = require('../api/public');
  const res = { _h: {}, statusCode: 200, setHeader(k, v) { this._h[k.toLowerCase()] = v; }, status(c) { this.statusCode = c; return this; }, send(b) { resolve({ code: this.statusCode, h: this._h, body: String(b) }); }, json(b) { resolve({ code: this.statusCode, h: this._h, body: JSON.stringify(b) }); }, end(b) { resolve({ code: this.statusCode, h: this._h, body: String(b || '') }); }, writeHead(c, hh) { this.statusCode = c; Object.keys(hh || {}).forEach(k => { this._h[k.toLowerCase()] = hh[k]; }); } };
  Promise.resolve(h({ method: 'GET', query }, res));
});

(async () => {
  /* ---- part 1: the server pages ---- */
  const P = require('../server/pages'), C = P.content();
  const pages = [['about', '', '/about'], ['faq', '', '/faq'], ['contact', '', '/contact'], ['how-it-works', '', '/how-it-works']].concat(C.ORDER.map(s => ['policy', s, '/policies/' + s]));
  for (const [name, slug, p] of pages) {
    const r = await call({ page: name, slug });
    ok(r.code === 200, p + ' is 200, got ' + r.code);
    ok(/text\/html/.test(r.h['content-type'] || ''), p + ' is html');
    ok(r.body.includes('<link rel="canonical" href="https://www.chaatro.com' + p + '">'), p + ' canonical');
    ok(/<title>[^<]{8,}<\/title>/.test(r.body) && !/<title>ছাত্র\.com \(Chaatro\) – Best Teachers/.test(r.body), p + ' has its own title');
    ok(/<meta name="description" content="[^"]{30,}">/.test(r.body), p + ' has a description');
    ok(/<main id="app"><div class="phead">[\s\S]*<h1>[^<]+<\/h1>/.test(r.body), p + ' has its h1 in the first HTML');
    ok(/<base href="\/">/.test(r.body), p + ' keeps relative files working (base)');
    ok(!/name="robots"/.test(r.body), p + ' is not marked noindex');
    const ld = [...r.body.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => { try { return JSON.parse(m[1]); } catch (e) { return null; } });
    ok(ld.every(Boolean), p + ' structured data is valid JSON');
    ok(ld.some(o => o && o['@type'] === 'BreadcrumbList'), p + ' has breadcrumbs');
    ok(!/<script>\s*alert|onerror=/i.test(r.body), p + ' has no injected script');
  }
  const faq = await call({ page: 'faq' });
  ok(/"@type":"FAQPage"/.test(faq.body) && (faq.body.match(/"@type":"Question"/g) || []).length === C.FAQS.length, 'faq lists every question in FAQPage');
  const bad = await call({ page: 'policy', slug: 'nope' });
  ok(bad.code === 404 && /name="robots" content="noindex"/.test(bad.body), 'unknown policy is a 404 kept out of Google');
  const inj = await call({ page: 'policy', slug: '"><script>alert(1)</script>' });
  ok(inj.code === 404 && !/alert\(1\)/.test(inj.body), 'a hostile address cannot inject anything');
  const bn = await call({ page: 'about', lang: 'bn' });
  ok(/<h1>আমাদের কথা<\/h1>/.test(bn.body), 'Bangla text is ready for /bn/ later');
  /* a failure never shows an error: the visitor is sent to the old address */
  const pg = require('../server/pages'), keep = pg.render; pg.render = () => { throw new Error('boom'); };
  const fb = await call({ page: 'about' });
  pg.render = keep;
  ok(fb.code === 302 && fb.h.location === '/#about', 'a failure falls back to the old #about address');
  /* the other things this endpoint does are untouched */
  const rv = await call({});
  ok(rv.code === 200, 'the normal /api/public call still answers');

  /* ---- vercel.json: the rewrites exist and nothing else was weakened ---- */
  const vj = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  const has = (s, d) => vj.rewrites.some(r => r.source === s && r.destination === d);
  ok(has('/about', '/api/public?page=about') && has('/faq', '/api/public?page=faq') && has('/contact', '/api/public?page=contact') && has('/how-it-works', '/api/public?page=how-it-works') && has('/policies/:slug', '/api/public?page=policy&slug=:slug'), 'vercel.json rewrites the five addresses');
  ok(vj.headers.some(h => h.source === '/api/(.*)'), 'the /api noindex header is still there');
  ok(vj.headers.some(h => (h.has || []).some(x => /staging/.test(x.value))), 'staging stays noindex');
  ok(vj.functions['api/public.js'] && /index\.html/.test(vj.functions['api/public.js'].includeFiles), 'the function ships the files it reads');

  /* ---- part 2: the real browser ---- */
  const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.txt': 'text/plain', '.xml': 'application/xml' };
  const REW = { '/about': { page: 'about' }, '/faq': { page: 'faq' }, '/contact': { page: 'contact' }, '/how-it-works': { page: 'how-it-works' } };
  const srv = http.createServer(async (q, r) => {
    const u = new URL(q.url, 'http://x'); let p = decodeURIComponent(u.pathname);
    if (p.startsWith('/api/')) { r.setHeader('content-type', 'application/json'); return r.end(JSON.stringify(p === '/api/catalog' ? { ok: true, courses: [], teachers: [], sections: [] } : p === '/api/public' ? { ok: true, site: [], holidays: [] } : { ok: true })); }
    const m = p.match(/^\/policies\/([a-z0-9-]+)$/);
    const qq = REW[p] || (m ? { page: 'policy', slug: m[1] } : null);
    if (qq) { const x = await call(qq); r.writeHead(x.code, { 'content-type': 'text/html; charset=utf-8' }); return r.end(x.body); }
    if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end('nf'); }
    r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await br.newContext({ viewport: { width: 1200, height: 800 } });
  await ctx.route('**/*', rt => { const u = new URL(rt.request().url()); if (u.hostname !== '127.0.0.1') return rt.abort(); return rt.continue(); });
  const pgx = await ctx.newPage(); const errs = []; pgx.on('pageerror', e => errs.push(e.message));
  const h1 = () => pgx.evaluate(() => (document.querySelector('#app h1') || {}).textContent || '');
  const wait = ms => pgx.waitForTimeout(ms);
  const loadsBefore = () => pgx.evaluate(() => (window.__mark = (window.__mark || 0) + 1));

  /* a page opened straight from its clean address */
  await pgx.goto(base + '/about'); await wait(1200);
  ok(/About us/.test(await h1()), '/about opens with the About page');
  ok(await pgx.evaluate(() => !!document.querySelector('#hd .logo, #hd a')), 'the site header appears on /about');
  ok(await pgx.evaluate(() => !!document.querySelector('#ft a[href="/faq"]')), 'the footer links to /faq as a real address');
  ok(await pgx.evaluate(() => /^https:\/\/.*\.(png|jpg|webp)|^\/?img\//.test((document.querySelector('#hd img') || { getAttribute: () => 'img/x' }).getAttribute('src') || 'img/x')), 'header picture path resolves');
  const imgOk = await pgx.evaluate(() => [...document.images].filter(i => i.complete && i.naturalWidth === 0 && i.src).length);
  ok(imgOk === 0, 'no broken pictures on /about (base works)');
  /* click to another clean page: no reload, address changes */
  await pgx.evaluate(() => { window.__same = 'yes'; });
  await pgx.click('#ft a[href="/faq"]'); await wait(700);
  ok(pgx.url() === base + '/faq', 'clicking FAQ changes the address to /faq: ' + pgx.url());
  ok(/FAQ/.test(await h1()), 'the FAQ page shows');
  ok(await pgx.evaluate(() => window.__same === 'yes'), 'the click did not reload the page');
  /* a policy page */
  await pgx.click('#ft a[href="/policies/terms"]'); await wait(700);
  ok(pgx.url() === base + '/policies/terms' && /Terms/.test(await h1()), 'a policy page opens at /policies/terms');
  /* to a #-page from a clean page, tidy address */
  await pgx.click('#hd a[href="#courses"]'); await wait(700);
  ok(pgx.url() === base + '/#courses', 'moving to courses gives /#courses: ' + pgx.url());
  ok(await pgx.evaluate(() => window.__same === 'yes'), 'still no reload');
  ok(!/Terms/.test(await h1()), 'the courses page replaced the policy page');
  /* back button */
  await pgx.goBack(); await wait(700);
  ok(pgx.url() === base + '/policies/terms' && /Terms/.test(await h1()), 'back returns to the policy page: ' + pgx.url());
  await pgx.goBack(); await wait(700);
  ok(pgx.url() === base + '/faq' && /FAQ/.test(await h1()), 'back returns to the FAQ page');
  await pgx.goForward(); await wait(500);
  ok(pgx.url() === base + '/policies/terms', 'forward works');
  /* old links still work */
  await pgx.goto(base + '/#about'); await wait(900);
  ok(/About us/.test(await h1()), 'the old #about link still opens About');
  await pgx.goto(base + '/#policy-terms'); await wait(900);
  ok(/Terms/.test(await h1()), 'the old #policy-terms link still opens the policy');
  await pgx.goto(base + '/#faq'); await wait(900);
  ok(/FAQ/.test(await h1()), 'the old #faq link still opens FAQ');
  /* an old hash on top of a clean path: the hash wins, address is tidied */
  await pgx.goto(base + '/about#courses'); await wait(900);
  ok(!/About us/.test(await h1()), '/about#courses shows courses, not About');
  /* home, login and the language switch */
  await pgx.goto(base + '/'); await wait(1000);
  ok(await pgx.evaluate(() => /Best Teachers Across Bangladesh/.test(document.title)), 'the home page keeps its own title');
  await pgx.goto(base + '/#login'); await wait(900);
  ok(await pgx.evaluate(() => !!document.querySelector('[data-google]')), 'the login page still has the Google button');
  await pgx.goto(base + '/contact'); await wait(1000);
  ok(await pgx.evaluate(() => !!document.querySelector('form[data-form="contact"]')), 'the contact form works on /contact');
  await pgx.click('[data-act="lang"]'); await wait(500);
  ok(pgx.url() === base + '/contact' && /যোগাযোগ/.test(await h1()), 'the language switch keeps the page: ' + pgx.url());
  ok(!errs.length, 'no page errors: ' + [...new Set(errs)].slice(0, 3).join(' | '));
  await br.close(); srv.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
