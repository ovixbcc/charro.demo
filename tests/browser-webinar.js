/* Webinars in a real browser:
   - the menu always has "Webinars"; /webinars lists the live webinars as cards with their thumbnails;
   - each webinar has its own page (/webinar/<name>-<id>) with the thumbnail, the details, the registration form and share buttons;
   - never the joining link in public; a visitor registers without any login;
   - the home page strip appears only when a webinar is coming;
   - registering: name and e-mail are in the boxes when logged in, phone and location are optional, mistakes are explained;
   - a registered person sees "You are registered", and the Join button once the link is out;
   - the mentor's portal lists names only; the admin's page creates a card, lists everyone, downloads the list, sends the link. */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.ico': 'image/x-icon', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/' || p === '/webinars' || /^\/(bn\/)?webinar\//.test(p)) p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const UID = '11111111-1111-4111-8111-111111111111';
const start = h => new Date(Date.now() + h * 3600000).toISOString();
const W = (hex, title, h, o) => Object.assign({ id: 'wb_' + hex, path: '/webinar/' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + hex, thumb: '/webinar-img/' + hex + '?v=abc', title, desc: 'What we will cover.\nWho it is for.', date: '2027-01-10', time: '20:00', dur: 60, mentorName: 'Asif Hossain', mentor: 'm1', status: 'open', regs: 12, start: start(h), state: 'upcoming' }, o || {});
const A1 = 'aaaaaaaaa1', A2 = 'aaaaaaaaa2', OLD = 'bbbbbbbbb1', PEN = 'ccccccccc1';
const S = { list: [W(A1, 'SSC 2027 Physics roadmap', 30), W(A2, 'Idea to product in 9 classes', 80, { mentorName: 'Sabuj K Mandal', regs: 0 })], mine: {}, posts: [], admin: [], host: [], fail: '', mailCalls: 0, imgs: 0, guest: [] };
const OVERW = W(OLD, 'An old webinar', -50, { over: true, end: start(-49) });
let ROLE = 'student', LEVEL = null;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
/* the webinar page with a video, the host's picture and institutions */
const EXTRA = { video: 'dQw4w9WgXcQ', mentorPhoto: '', mentorInsts: ['First University', 'Second College'] };
const AROW = (w, o) => Object.assign({}, w, { link: 'https://meet.google.com/abc-defg-hij', mailMin: 60, over: false, linkOut: false, hostMailed: '', created: '', mailed: 0, reason: '', byMentor: false }, o || {});
const api = (u, rq) => {
  const post = rq.method() === 'POST' ? JSON.parse(rq.postData() || '{}') : {}, q = u.searchParams;
  if (u.pathname === '/api/public' && q.get('webinars') !== null && q.get('one') !== null) { const w = S.list.concat([OVERW]).find(x => x.id === 'wb_' + q.get('one')); return { ok: true, webinar: w ? Object.assign({ over: false, end: start(31) }, w, w.id === 'wb_' + A1 ? EXTRA : {}) : null }; }
  if (u.pathname === '/api/public' && q.get('webinars') !== null) return { ok: true, webinars: S.list };
  if (u.pathname === '/api/me' && q.get('webinars')) return { ok: true, mine: S.mine, name: 'Sadia Islam (Google)', phone: '' };
  if (u.pathname === '/api/me' && q.get('webhost')) return { ok: true, webinars: [Object.assign({}, S.list[0], { over: false, link: 'https://meet.google.com/abc-defg-hij', names: ['Sadia Islam', 'Sakib Hasan', 'Shuvo Roy'], regs: 3, reason: '', mailMin: 60 }),
    Object.assign(W(PEN, 'My waiting webinar', 100), { status: 'pending', over: false, link: 'https://meet.google.com/pen-ding-xyz', names: [], regs: 0, reason: '', mailMin: 60 }),
    Object.assign(W('ddddddddd1', 'My rejected webinar', 120), { status: 'rejected', over: false, link: 'https://meet.google.com/rej-ect-xyz', names: [], regs: 0, reason: 'Please use a clearer thumbnail.', mailMin: 60 })] };
  if (u.pathname === '/api/me' && post.op === 'websave') { S.host.push(post); if (!post.thumb && !post.id) return { ok: false, code: 'NEEDS_THUMB', __s: 400 }; return { ok: true, row: {} }; }
  if (u.pathname === '/api/forms' && post.type === 'webreg') { S.guest.push(post.data); if (S.fail) return { ok: false, code: S.fail, __s: 400 }; return { ok: true }; }
  if (u.pathname === '/api/me' && post.op === 'webreg') { S.posts.push(post); if (S.fail) return { ok: false, code: S.fail, __s: 400 }; S.mine[post.wid] = { name: post.name, phone: post.phone, district: post.district, at: new Date().toISOString(), link: '' }; return { ok: true, reg: Object.assign({ fresh: true }, S.mine[post.wid]) }; }
  if (u.pathname === '/api/admin/webinars' && rq.method() === 'GET' && q.get('regs')) return { ok: true, id: q.get('regs'), title: 'x', regs: [{ uid: 'u1', name: 'Sadia Islam', email: 'sadia@example.com', phone: '01712345678', district: 'Rajshahi', avatar: '', at: start(-5), mailed: '' }, { uid: 'u2', name: 'Sakib, "the" Hasan', email: 'sakib@example.com', phone: '01812345678', district: 'Dhaka', avatar: '', at: start(-4), mailed: start(-1) }] };
  if (u.pathname === '/api/admin/webinars' && rq.method() === 'GET') return { ok: true, rows: [AROW(S.list[0], { regs: 2, mailed: 1 }), AROW(OVERW, { over: true, regs: 40, mailed: 40 }), AROW(W(PEN, 'Mentor made webinar', 100, { mentorName: 'Sabuj K Mandal' }), { status: 'pending', byMentor: true, regs: 0 })], mentors: [{ id: 'm1', name: 'Asif Hossain' }, { id: 'm2', name: 'Sabuj K Mandal' }] };
  if (u.pathname === '/api/admin/webinars') { S.admin.push(post);
    if (post.op === 'save' && !/^https:\/\/(meet\.google\.com|([a-z0-9-]+\.)?zoom\.us)\//.test(post.link || '')) return { ok: false, code: 'BAD_LINK', __s: 400 };
    if (post.op === 'save' && !post.id && !post.thumb) return { ok: false, code: 'NEEDS_THUMB', __s: 400 };
    if (post.op === 'decide' && post.what === 'reject' && String(post.reason || '').length < 5) return { ok: false, code: 'REASON_REQUIRED', __s: 400 };
    if (post.op === 'mail') { S.mailCalls++; return S.mailCalls === 1 ? { ok: true, sent: 1, failed: 0, left: 1 } : { ok: true, sent: 1, failed: 0, left: 0 }; }
    return { ok: true, row: {}, done: true }; }
  if (u.pathname === '/api/me' && !u.search) return { ok: true, id: UID, email: 'sadia@example.com', role: ROLE, level: LEVEL, name: 'Sadia Islam', phone: '', joined: '2026-11-30T00:00:00Z', photo: '' };
  if (u.pathname === '/api/teacher') return { ok: true, status: 'approved', courses: [], requests: [], students: [], profile: {}, web: {}, earnings: {}, checks: {} };
  if (/^\/api\/catalog/.test(u.pathname)) return { ok: true, courses: [], teachers: [], sections: [] };
  if (/^\/api\/public/.test(u.pathname)) return { ok: true, site: [], holidays: [], reviews: [], blogs: [] };
  if (/^\/api\/admin\//.test(u.pathname)) return { ok: true, page: 1, size: 20, total: 0, rows: [], summary: {}, counts: {} };
  return { ok: true };
};
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
  let bad = 0; const ok = (name, cond, extra) => { if (cond) console.log('PASS', name); else { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
  const open = async (role, level, url, signedIn, vp) => {
    ROLE = role; LEVEL = level;
    const ctx = await br.newContext({ viewport: vp || { width: 1280, height: 900 }, acceptDownloads: true });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
    await ctx.route('**/*', async rt => { const rq = rt.request(), u = new URL(rq.url()); if (u.hostname !== '127.0.0.1') return rt.abort();
      if (u.pathname.startsWith('/webinar-img/')) { S.imgs++; return rt.fulfill({ status: 200, contentType: 'image/png', body: PNG }); }
      if (!u.pathname.startsWith('/api/')) return rt.continue();
      const a = api(u, rq); return rt.fulfill({ status: a.__s || 200, contentType: 'application/json', body: JSON.stringify(a) }); });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
    const path0 = url[0] === '/' ? url : '/#home';
    await pg.goto(base + path0); await pg.waitForTimeout(700);
    if (signedIn) await pg.evaluate(async uid => { const A = window.CHAUTH; A.token = async () => 'tok'; A.settled = true; A.provisional = false; A.user = { id: uid, email: 'sadia@example.com', name: 'Sadia Islam', phone: '', avatar: '' }; A._rid = null; A.orders = async () => []; await A.loadRole(); window.dispatchEvent(new Event('chauth')); }, UID);
    if (url[0] === '#' && url !== '#home') await pg.evaluate(h => { location.hash = h; }, url);
    await pg.waitForTimeout(2200);
    return { pg, errs, ctx };
  };
  const txt = async pg => pg.locator('#app').innerText();
  const P1 = S.list[0].path;

  /* ---- a visitor: home, the list, one webinar ---- */
  let { pg, errs, ctx } = await open('visitor', null, '#home', false);
  let home = await pg.locator('.wb-home').innerText();
  ok('home page: a "Free webinars" strip shows the coming webinars with their thumbnails', await pg.locator('.wb-home .wb-card').count() === 2 && await pg.locator('.wb-home .wb-card .wb-thumb img').count() === 2 && /SSC 2027 Physics roadmap/.test(home) && /Asif Hossain/.test(home) && !/people registered|Be the first/.test(home), home.slice(0, 300));
  const side = sel => pg.evaluate(q => { const c = Array.from(document.querySelectorAll(q)).map(e => e.getBoundingClientRect()); return c.length === 2 && Math.abs(c[0].top - c[1].top) < 2 && c[0].width >= 280 && c[1].left >= c[0].right && Math.abs(c[0].width - c[1].width) < 2; }, sel);
  ok('home page: the cards sit side by side, each a full card wide (no squeezed columns)', await side('.wb-home .wb-card'));
  ok('home page: the webinars are inside ONE card, with a "View all webinars" button to /webinars', await pg.locator('.wb-home .wb-box').count() === 1 && await pg.locator('.wb-home .wb-box .wb-slider .wb-card').count() === 2 && /View all webinars/.test(await pg.locator('.wb-home [data-wb-all]').innerText()) && await pg.locator('.wb-home [data-wb-all]').getAttribute('href') === '/webinars');
  ok('home page: the webinar card comes after the suggested courses, not at the top', await pg.evaluate(() => { const w = document.querySelector('.wb-home'), r = document.querySelector('.sec-filter'); return { w: !!w, r: !!r, below: !!w && !!r && r.getBoundingClientRect().bottom <= w.getBoundingClientRect().top + 1, link: document.querySelectorAll('a[href="/webinars"]').length }; }).then(x => { if (!(x.w && x.link >= 1 && (!x.r || x.below))) console.log('  got', JSON.stringify(x)); return x.w && x.link >= 1 && (!x.r || x.below); }));
  ok('home page order: mentors, then the course list, then the webinars', await pg.evaluate(() => { const m = document.querySelector('#app .tcard'), c = document.querySelector('.sec-filter'), w = document.querySelector('.wb-home'); if (!c) return true; const top = e => e.getBoundingClientRect().top; return (!m || top(m) < top(c)) && top(c) < top(w); }));
  ok('home page (in the code): the webinar card is placed right after the mentors, before the reviews', (a => a.indexOf('CHWEB.homeSection()') > a.indexOf("sechead(t('brt_t')") && a.indexOf('CHWEB.homeSection()') < a.indexOf("sechead(t('rev_t')") && a.split('CHWEB.homeSection()').length === 2)(require('fs').readFileSync(require('path').join(ROOT, 'js/app.js'), 'utf8')));
  ok('the top menu ALWAYS has Webinars, pointing at /webinars; so does the footer', await pg.locator('header nav a[href="/webinars"]').count() === 1 && await pg.locator('#ft .ft-links a[href="/webinars"]').count() === 1);
  await pg.click('header nav a[href="/webinars"]'); await pg.waitForSelector('#web-root .wbn-grid', { timeout: 8000 });
  let t = await txt(pg);
  ok('the menu link opens /webinars without a reload, and is marked as the current page', await pg.evaluate(() => location.pathname) === '/webinars' && await pg.locator('header nav a[href="/webinars"]').getAttribute('aria-current') === 'page');
  ok('/webinars: one card for each live webinar, with thumbnail, date, time and mentor, and no head-count', await pg.locator('#web-root .wb-card').count() === 2 && (await pg.locator('#web-root .wb-card .wb-thumb img').first().getAttribute('src')) === S.list[0].thumb && /Free webinars/.test(t) && /SSC 2027 Physics roadmap/.test(t) && /\(Bangladesh time\)/.test(t) && /Mentor: Asif Hossain/.test(t) && !/people registered|Be the first/.test(t), t.slice(0, 400));
  ok('/webinars: the cards sit side by side in a grid', await side('#web-root .wb-card'));
  ok('each card links to the webinar\'s own page', await pg.locator('#web-root .wb-card >> nth=0 >> h3 a').getAttribute('href') === P1 && await pg.locator('#web-root .wb-card >> nth=0 >> a.btn').getAttribute('href') === P1);
  ok('the page title is set for the list', /Free webinars/.test(await pg.title()));
  await pg.click('#web-root .wb-card >> nth=0 >> a.btn'); await pg.waitForSelector('.wb-one', { timeout: 8000 }); await pg.waitForTimeout(600);
  t = await txt(pg);
  ok('a webinar\'s own page opens at its own address', await pg.evaluate(() => location.pathname) === P1);
  ok('…with the thumbnail large at the top, the title as the heading, time, mentor, description', await pg.locator('.wb-one img.wb-hero').getAttribute('src') === S.list[0].thumb && await pg.locator('.wb-one img.wb-hero').getAttribute('alt') === 'SSC 2027 Physics roadmap' && await pg.locator('.wb-one h1').innerText() === 'SSC 2027 Physics roadmap' && /\(Bangladesh time\)/.test(t) && /60 min/.test(t) && /Mentor: Asif Hossain/.test(t) && /What we will cover\./.test(t), t.slice(0, 400));
  ok('…and no head-count for visitors, on the page', !/people registered|Be the first/.test(await pg.locator('.wb-one').innerText()));
  ok('…the host with a square picture box, the name and both institutions', await pg.locator('.wb-one .wb-face').evaluate(e => e.offsetWidth === e.offsetHeight) && (await pg.locator('.wb-one .wb-inst').allInnerTexts()).join('|') === 'First University|Second College');
  ok('…in this order: picture, host, about card, video, form, share', await pg.evaluate(() => { const y = ['.wb-hero', '.wb-who', '.wb-about', '.wb-video', '[data-wb-act]', '.wb-share'].map(s => document.querySelector('.wb-one ' + s).getBoundingClientRect().top); return y.every((v, i) => !i || v > y[i - 1]); }));
  ok('…the YouTube video is as wide as the picture and plays only when pressed', await pg.locator('.wb-one iframe').count() === 0 && await pg.evaluate(() => Math.abs(document.querySelector('.wb-video .vp').offsetWidth - document.querySelector('.wb-hero').offsetWidth) < 4));
  ok('…the browser title and description are this webinar\'s', /SSC 2027 Physics roadmap – Free webinar/.test(await pg.title()) && /Asif Hossain/.test(await pg.locator('meta[name="description"]').getAttribute('content')));
  ok('NO joining link anywhere in public', !/meet\.google|zoom\.us/.test(await pg.content()));
  ok('a visitor sees the form at once, with no Google login anywhere on it', await pg.locator('.wb-one [data-google], .wb-one [data-wb-login]').count() === 0 && await pg.locator('form[data-wb-guest]').count() === 1 && !/Google/.test(await pg.locator('.wb-one').innerText()));
  ok('…only name and e-mail are required; phone and location are marked optional', await pg.locator('form[data-wb-guest] [required]').count() === 2 && await pg.locator('form[data-wb-guest] .wb-optional').count() === 2);
  ok('…without a login there is an e-mail box, and it must be filled', await pg.locator('form[data-wb-guest] input[name=email][type=email][required]').count() === 1 && !(await pg.locator('form[data-wb-guest] input[name=website]').boundingBox().then(b => b && b.x > 0)));
  await pg.fill('form[data-wb-guest] input[name=name]', 'Rima Akter'); await pg.fill('form[data-wb-guest] input[name=phone]', '01612345678'); await pg.fill('form[data-wb-guest] input[name=district]', 'Khulna');
  await pg.click('form[data-wb-guest] button[type=submit]'); await pg.waitForTimeout(300);
  ok('…without the e-mail address nothing is sent, and it says why', S.guest.length === 0 && /valid e-mail address/.test(await pg.locator('[data-wb-err]').innerText()));
  await pg.evaluate(() => window.dispatchEvent(new Event('chauth'))); await pg.waitForTimeout(700);
  ok('…a redraw keeps what was typed', await pg.locator('form[data-wb-guest] input[name=name]').inputValue() === 'Rima Akter' && await pg.locator('form[data-wb-guest] input[name=phone]').inputValue() === '01612345678' && await pg.locator('form[data-wb-guest] input[name=district]').inputValue() === 'Khulna');
  await pg.fill('form[data-wb-guest] input[name=email]', 'rima@example.com');
  S.fail = 'BUSY'; await pg.click('form[data-wb-guest] button[type=submit]'); await pg.waitForTimeout(600);
  ok('…a refusal is explained and what was typed stays', /Many people are registering/.test(await pg.locator('[data-wb-err]').innerText()) && await pg.locator('form[data-wb-guest] input[name=email]').inputValue() === 'rima@example.com' && await pg.locator('form[data-wb-guest] button[type=submit]').isEnabled());
  if (process.env.SHOT_G) await pg.locator('.wb-one').screenshot({ path: process.env.SHOT_G });
  S.fail = ''; S.guest.length = 0; await pg.click('form[data-wb-guest] button[type=submit]'); await pg.waitForTimeout(700);
  ok('…then it is sent with the e-mail address, and the page says the link will be e-mailed there', S.guest.length === 1 && S.guest[0].email === 'rima@example.com' && S.guest[0].phone === '01612345678' && S.guest[0].district === 'Khulna' && !S.guest[0].website && /You are registered/.test(await txt(pg)) && /rima@example\.com/.test(await pg.locator('[data-wb-guest-done]').innerText()) && await pg.locator('form[data-wb-guest]').count() === 0, S.guest);
  const shareHref = await pg.locator('.wb-share a >> nth=0').getAttribute('href'), wa = await pg.locator('.wb-share a >> nth=1').getAttribute('href');
  ok('share buttons carry this webinar\'s full address (Facebook, WhatsApp, copy)', shareHref === 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(base + P1) && wa.includes(encodeURIComponent('SSC 2027 Physics roadmap ' + base + P1)) && await pg.locator('[data-wb-copy]').getAttribute('data-wb-copy') === base + P1, [shareHref, wa]);
  await pg.click('[data-wb-copy]'); await pg.waitForTimeout(300);
  ok('"Copy link" says it copied', await pg.locator('[data-wb-copy]').getAttribute('aria-label') === 'Copied');
  ok('the share buttons are icons with names', await pg.locator('.wb-share .wb-sh svg').count() === 3 && (await pg.locator('.wb-share .wb-sh').evaluateAll(e => e.map(x => x.textContent.trim()))).join('') === '');
  ok('the thumbnail pictures were really requested from /webinar-img/', S.imgs >= 2, S.imgs);
  ok('no sideways scroll (1280)', await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await pg.click('.wb-back a'); await pg.waitForSelector('#web-root .wbn-grid', { timeout: 8000 });
  ok('"All webinars" goes back to the list', await pg.evaluate(() => location.pathname) === '/webinars');
  ok('no page errors (visitor)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();

  /* opening a shared link directly */
  ({ pg, errs, ctx } = await open('visitor', null, P1, false));
  await pg.waitForSelector('.wb-one h1', { timeout: 8000 });
  ok('a shared link opens straight on that webinar', await pg.locator('.wb-one h1').innerText() === 'SSC 2027 Physics roadmap' && await pg.locator('.wb-one img.wb-hero').count() === 1);
  await ctx.close();
  ({ pg, errs, ctx } = await open('visitor', null, '/webinar/some-old-title-' + A1, false));
  await pg.waitForSelector('.wb-one h1', { timeout: 8000 });
  ok('an address with old words still finds the webinar by its id', await pg.locator('.wb-one h1').innerText() === 'SSC 2027 Physics roadmap');
  await ctx.close();
  ({ pg, errs, ctx } = await open('visitor', null, OVERW.path, false)); await pg.waitForSelector('.wb-one', { timeout: 8000 }); await pg.waitForTimeout(500);
  ok('a finished webinar\'s link still opens, says it is over, and offers no registration', /This webinar is over/.test(await txt(pg)) && await pg.locator('[data-wb-login], [data-wb-open], form[data-wb-form]').count() === 0 && await pg.locator('.wb-one h1').innerText() === 'An old webinar');
  await ctx.close();
  ({ pg, errs, ctx } = await open('visitor', null, '/webinar/nothing-0000000000', false)); await pg.waitForTimeout(800);
  ok('an unknown webinar says so and points to the list', /This webinar was not found/.test(await txt(pg)) && await pg.locator('#web-root a[href="/webinars"]').count() >= 1);
  ok('no page errors (direct links)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();
  ({ pg, errs, ctx } = await open('visitor', null, '#webinars', false)); await pg.waitForTimeout(600);
  ok('the old #webinars address still opens the list', await pg.locator('#web-root .wb-card').count() === 2);
  await ctx.close();

  /* many webinars: the home card slides left and right and shows them all */
  const two = S.list; S.list = two.concat(['3', '4', '5', '6', '7'].map(n => W('eeeeeeeee' + n, 'Extra webinar number ' + n, 100 + Number(n))));
  ({ pg, errs, ctx } = await open('visitor', null, '#home', false));
  const sl = () => pg.evaluate(() => { const s = document.querySelector('[data-wb-slider]'), b = document.querySelector('.wb-box').getBoundingClientRect(), c = Array.from(s.querySelectorAll('.wb-card')).map(e => e.getBoundingClientRect()); return { n: c.length, left: Math.round(s.scrollLeft), over: s.scrollWidth > s.clientWidth + 50, oneRow: c.every(r => Math.abs(r.top - c[0].top) < 2), w: Math.round(c[0].width), inBox: b.width <= window.innerWidth && s.getBoundingClientRect().right <= b.right + 1, page: document.documentElement.scrollWidth <= window.innerWidth + 1 }; });
  let st = await sl();
  ok('home card: ALL coming webinars are in it (7), in one row that is wider than the card', st.n === 7 && st.oneRow && st.over && st.left === 0 && st.w >= 280, st);
  ok('home card: the row scrolls inside the card; the page itself does not scroll sideways', st.inBox && st.page, st);
  await pg.click('[data-wb-slide="1"]'); await pg.waitForTimeout(900); const st2 = await sl();
  ok('home card: the right arrow slides to the next webinar', st2.left >= st.w - 5, st2);
  await pg.click('[data-wb-slide="-1"]'); await pg.waitForTimeout(900);
  ok('home card: the left arrow slides back', (await sl()).left === 0);
  await pg.evaluate(() => { document.querySelector('[data-wb-slider]').scrollLeft = 99999; }); await pg.waitForTimeout(400);
  ok('home card: scrolling to the end reaches the last webinar', await pg.evaluate(() => { const s = document.querySelector('[data-wb-slider]').getBoundingClientRect(), l = Array.from(document.querySelectorAll('[data-wb-slider] .wb-card')).pop().getBoundingClientRect(); return l.right <= s.right + 2 && l.left >= s.left; }));
  if (process.env.SHOT_H) await pg.locator('.wb-home').screenshot({ path: process.env.SHOT_H });
  await pg.click('.wb-home [data-wb-all]'); await pg.waitForSelector('#web-root .wbn-grid', { timeout: 8000 });
  ok('"View all webinars" opens the full list with every webinar', await pg.evaluate(() => location.pathname) === '/webinars' && await pg.locator('#web-root .wb-card').count() === 7);
  ok('no page errors (home card)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();
  ({ pg, errs, ctx } = await open('visitor', null, '#home', false, { width: 390, height: 800 }));
  st = await sl();
  ok('phone: the card fits the screen, one webinar shows with the next peeking in, swipe scrolls the row, no arrows', st.n === 7 && st.over && st.page && st.inBox && st.w < 340 && st.w > 240 && await pg.locator('.wb-arrow').first().isHidden(), st);
  if (process.env.SHOT_HP) await pg.locator('.wb-home').screenshot({ path: process.env.SHOT_HP });
  await ctx.close(); S.list = [two[0]];
  ({ pg, errs, ctx } = await open('visitor', null, '#home', false));
  ok('one webinar only: the card shows it without arrows', await pg.locator('.wb-home .wb-card').count() === 1 && await pg.locator('.wb-arrow').count() === 0 && await pg.locator('.wb-home [data-wb-all]').count() === 1);
  await ctx.close(); S.list = two;

  /* no webinar at all */
  const keep = S.list; S.list = [];
  ({ pg, errs, ctx } = await open('visitor', null, '#home', false));
  ok('no coming webinar: no strip on the home page, but the menu link stays', await pg.locator('.wb-home').count() === 0 && await pg.locator('header nav a[href="/webinars"]').count() === 1);
  await pg.click('header nav a[href="/webinars"]'); await pg.waitForTimeout(1200);
  ok('…and the page says so kindly', /No webinar is scheduled right now/.test(await txt(pg)));
  await ctx.close(); S.list = keep;

  /* ---- a signed-in person registers on the webinar's page ---- */
  const WID = 'wb_' + A1;
  ({ pg, errs, ctx } = await open('student', null, P1, true));
  await pg.waitForSelector('[data-wb-open="' + WID + '"]', { timeout: 8000 });
  ok('signed in: a "Register for free" button, no form yet', /Register for free/.test(await pg.locator('[data-wb-open="' + WID + '"]').innerText()) && await pg.locator('form[data-wb-form]').count() === 0);
  await pg.click('[data-wb-open="' + WID + '"]'); await pg.waitForSelector('form[data-wb-form="' + WID + '"]');
  ok('the form: the account name and e-mail are filled in and can be changed, phone and location are there', await pg.locator('form[data-wb-form] input[name=name]').inputValue() === 'Sadia Islam (Google)' && await pg.locator('form[data-wb-form] input[name=name]').isEditable() && await pg.locator('form[data-wb-form] input[name=email]').inputValue() === 'sadia@example.com' && await pg.locator('form[data-wb-form] input[name=phone]').count() === 1 && await pg.locator('form[data-wb-form] input[name=district]').count() === 1 && await pg.locator('form[data-wb-form] select[name=district]').count() === 0);
  ok('…no Google block, and the form says who sees what', await pg.locator('.wb-me').count() === 0 && /mentor sees your name only/.test(await pg.locator('form[data-wb-form]').innerText()));
  ok('…the thumbnail stays on the page above the form', await pg.locator('.wb-one img.wb-hero').isVisible());
  ok('an empty e-mail address is explained, nothing is sent', await pg.locator('form[data-wb-form] input[name=email]').fill('').then(async () => { await pg.click('form[data-wb-form] button[type=submit]'); await pg.waitForTimeout(300); return /valid e-mail address/.test(await pg.locator('[data-wb-err]').innerText()) && S.posts.length === 0; }));
  await pg.fill('form[data-wb-form] input[name=email]', 'sadia@example.com'); await pg.fill('form[data-wb-form] input[name=phone]', '123'); await pg.click('form[data-wb-form] button[type=submit]'); await pg.waitForTimeout(300);
  ok('a wrong phone number is explained, nothing is sent', /valid mobile number/.test(await pg.locator('[data-wb-err]').innerText()) && S.posts.length === 0);
  await pg.fill('form[data-wb-form] input[name=phone]', '01712-345678');
  await pg.fill('form[data-wb-form] input[name=name]', 'Sadia Islam'); await pg.fill('form[data-wb-form] input[name=district]', 'Rajshahi');
  S.fail = 'CLOSED'; await pg.click('form[data-wb-form] button[type=submit]'); await pg.waitForTimeout(900);
  ok('a refusal from the server is explained and what was typed stays', /Registration for this webinar is closed/.test(await pg.locator('[data-wb-err]').innerText()) && await pg.locator('form[data-wb-form] input[name=name]').inputValue() === 'Sadia Islam' && await pg.locator('form[data-wb-form] input[name=phone]').inputValue() === '01712345678' && await pg.locator('form[data-wb-form] input[name=district]').inputValue() === 'Rajshahi');
  S.fail = ''; S.posts.length = 0; await pg.click('form[data-wb-form] button[type=submit]'); await pg.waitForTimeout(1000);
  ok('registering sends the corrected name, the phone without spaces and the e-mail', S.posts.length === 1 && S.posts[0].wid === WID && S.posts[0].name === 'Sadia Islam' && S.posts[0].phone === '01712345678' && S.posts[0].district === 'Rajshahi' && S.posts[0].email === 'sadia@example.com', S.posts);
  t = await pg.locator('.wb-one').innerText();
  ok('then the page says "You are registered", that the link comes by e-mail, and no head-count is shown', /You are registered/.test(t) && /joining link will be e-mailed to you \(sadia@example\.com\)/.test(t) && !/people registered|person registered|Be the first/.test(t) && await pg.locator('.wb-one form').count() === 0 && await pg.locator('[data-wb-join]').count() === 0, t.slice(0, 400));
  await pg.click('.wb-one [data-wb-open="' + WID + '"]'); await pg.waitForSelector('form[data-wb-form="' + WID + '"]');
  ok('"Correct my details" opens the form with what was saved', await pg.locator('form[data-wb-form] input[name=phone]').inputValue() === '01712345678' && await pg.locator('form[data-wb-form] input[name=district]').inputValue() === 'Rajshahi' && /Save/.test(await pg.locator('form[data-wb-form] button[type=submit]').innerText()));
  await pg.click('.wb-back a'); await pg.waitForSelector('#web-root .wbn-grid', { timeout: 8000 });
  ok('on the list the card of a registered webinar says so; the other still offers registration', /Registered/.test(await pg.locator('[data-wb="' + WID + '"] a.btn').innerText()) && /Register for free/.test(await pg.locator('[data-wb="wb_' + A2 + '"] a.btn').innerText()));
  ok('no page errors (registering)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();

  /* the link is out */
  S.mine = { [WID]: { name: 'Sadia Islam', phone: '01712345678', district: 'Rajshahi', at: start(-3), link: 'https://meet.google.com/abc-defg-hij' } };
  ({ pg, errs, ctx } = await open('student', null, P1, true, { width: 390, height: 800 }));
  await pg.waitForSelector('[data-wb-join]', { timeout: 8000 });
  ok('once the link is out, the registered person has a "Join the webinar" button to the Meet link in a new tab', await pg.locator('[data-wb-join]').getAttribute('href') === 'https://meet.google.com/abc-defg-hij' && await pg.locator('[data-wb-join]').getAttribute('target') === '_blank' && /noopener/.test(await pg.locator('[data-wb-join]').getAttribute('rel')));
  ok('phone: the webinar page fits (no sideways scroll) and the thumbnail spans the width', await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1) && await pg.evaluate(() => { const r = document.querySelector('.wb-hero').getBoundingClientRect(); return r.width > 300 && r.width <= window.innerWidth; }));
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT, fullPage: true });
  await pg.evaluate(() => { history.pushState(null, '', '/webinars'); window.dispatchEvent(new PopStateEvent('popstate')); }); await pg.waitForTimeout(900);
  ok('phone: the list fits too, and the menu (opened) has Webinars', await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1) && await pg.locator('a[href="/webinars"]').count() >= 1);
  await ctx.close(); S.mine = {};
  ({ pg, errs, ctx } = await open('visitor', null, '/webinars', false));
  if (process.env.SHOT_L) await pg.screenshot({ path: process.env.SHOT_L, fullPage: false });
  await ctx.close();

  /* ---- the mentor's portal ---- */
  ({ pg, errs, ctx } = await open('teacher', null, '#t-webinars', true)); await pg.waitForTimeout(1200);
  await pg.waitForSelector('[data-wbm="' + WID + '"]', { timeout: 15000 });
  t = await pg.locator('[data-wbm="' + WID + '"]').innerText();
  ok('mentor portal: the live webinar with its thumbnail, time, head-count, page link and a button to open it', /SSC 2027 Physics roadmap/.test(t) && /3 registered/.test(t) && t.includes(base + P1) && await pg.locator('[data-wbm="' + WID + '"] img.wbp-thumb').count() === 1 && await pg.locator('[data-wbm="' + WID + '"] a.btn-p').getAttribute('href') === 'https://meet.google.com/abc-defg-hij', t);
  await pg.click('[data-wbm-open="' + WID + '"]'); await pg.waitForTimeout(300);
  const names = await pg.locator('.wbp-names li').allInnerTexts();
  ok('mentor portal: "Who registered" lists NAMES only', names.join('|') === 'Sadia Islam|Sakib Hasan|Shuvo Roy' && /Only names are shown here/.test(await pg.locator('.wbp-det').innerText()), names);
  ok('mentor portal: no phone number, e-mail or district anywhere on the page', !/01[3-9]\d{8}|@example\.com|Rajshahi/.test(await pg.locator('.pt-main').innerText()));
  const pe = await pg.locator('[data-wbm="wb_' + PEN + '"]').innerText(), rj = await pg.locator('[data-wbm="wb_ddddddddd1"]').innerText();
  ok('mentor portal: a waiting webinar says it waits (no page link, no list); a rejected one shows the reason and "Correct and send again"', /Waiting for approval/.test(pe) && !pe.includes('/webinar/') && await pg.locator('[data-wbm="wb_' + PEN + '"] [data-wbm-open]').count() === 0 && await pg.locator('[data-wbm="wb_' + PEN + '"] [data-wbm-edit]').count() === 1 && /Not approved/.test(rj) && /Please use a clearer thumbnail\./.test(rj) && /Correct and send again/.test(rj), [pe, rj]);
  ok('mentor portal: an approved webinar has no Edit button', await pg.locator('[data-wbm="' + WID + '"] [data-wbm-edit]').count() === 0);
  await pg.click('[data-wbm-new]'); await pg.waitForSelector('form[data-wbmf]');
  ok('mentor portal: "Create a webinar" opens a form: title, description, thumbnail, date, time, length, link (no mentor or status box)', (await pg.locator('form[data-wbmf] [name]').evaluateAll(els => els.map(e => e.name))).join() === 'title,desc,thumb,video,date,time,dur,link' && await pg.locator('form[data-wbmf] [data-wbthumb]').count() === 1 && /Send for approval/.test(await pg.locator('form[data-wbmf] button[type=submit]').innerText()));
  await pg.fill('form[data-wbmf] [name=title]', 'Admission maths shortcuts'); await pg.fill('form[data-wbmf] [name=desc]', 'Fast methods.'); await pg.fill('form[data-wbmf] [name=date]', '2027-03-01'); await pg.fill('form[data-wbmf] [name=time]', '21:00'); await pg.fill('form[data-wbmf] [name=link]', 'https://meet.google.com/new-abcd-xyz');
  await pg.click('form[data-wbmf] button[type=submit]'); await pg.waitForTimeout(800);
  ok('mentor portal: without a thumbnail the form explains and keeps what was typed', /thumbnail picture \(required\)/.test(await pg.locator('form[data-wbmf] [data-wbmsg]').innerText()) && await pg.locator('form[data-wbmf] [name=title]').inputValue() === 'Admission maths shortcuts');
  /* a real picture, big enough to need shrinking */
  const bigPng = await pg.evaluate(() => { const c = document.createElement('canvas'); c.width = 2400; c.height = 1350; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 2400, 1350); gr.addColorStop(0, '#6C3BE0'); gr.addColorStop(1, '#FFB300'); g.fillStyle = gr; g.fillRect(0, 0, 2400, 1350); g.fillStyle = '#fff'; g.font = 'bold 160px sans-serif'; g.fillText('Webinar', 200, 700); return c.toDataURL('image/png').split(',')[1]; });
  await pg.setInputFiles('form[data-wbmf] [data-wbthumb]', { name: 'cover.png', mimeType: 'image/png', buffer: Buffer.from(bigPng, 'base64') });
  await pg.waitForFunction(() => { const i = document.querySelector('form[data-wbmf] input[name=thumb]'); return i && i.value.length > 100; }, null, { timeout: 10000 });
  const dim = await pg.evaluate(() => new Promise(r => { const im = new Image(); im.onload = () => r({ w: im.width, h: im.height, len: document.querySelector('form[data-wbmf] input[name=thumb]').value.length, shown: !document.querySelector('form[data-wbmf] [data-wbthp]').hidden }); im.src = document.querySelector('form[data-wbmf] input[name=thumb]').value; }));
  ok('mentor portal: the chosen picture is made smaller in the browser (1200 wide, 16:9 kept) and previewed', dim.w === 1200 && dim.h === 675 && dim.len < 520000 && dim.shown, dim);
  await pg.click('form[data-wbmf] button[type=submit]'); await pg.waitForTimeout(1200);
  const hs = S.host.filter(p => p.thumb).pop();
  ok('mentor portal: sending for approval posts the card with the picture', hs && hs.op === 'websave' && !hs.id && hs.title === 'Admission maths shortcuts' && hs.date === '2027-03-01' && hs.time === '21:00' && hs.link === 'https://meet.google.com/new-abcd-xyz' && /^data:image\/jpeg;base64,/.test(hs.thumb) && !('mentor' in hs) && !('status' in hs) && await pg.locator('form[data-wbmf]').count() === 0, hs && Object.keys(hs));
  await pg.click('[data-wbm-edit="wb_ddddddddd1"]'); await pg.waitForSelector('form[data-wbmf="wb_ddddddddd1"]');
  ok('mentor portal: a rejected webinar opens for correction with its values and its current picture', await pg.locator('form[data-wbmf] [name=title]').inputValue() === 'My rejected webinar' && await pg.locator('form[data-wbmf] [name=link]').inputValue() === 'https://meet.google.com/rej-ect-xyz' && /webinar-img\/ddddddddd1/.test(await pg.locator('form[data-wbmf] [data-wbthp]').getAttribute('src')));
  await pg.click('form[data-wbmf] button[type=submit]'); await pg.waitForTimeout(1000);
  ok('mentor portal: sending it again keeps the old picture (no new one is posted)', (x => x && x.id === 'wb_ddddddddd1' && x.thumb === undefined)(S.host[S.host.length - 1]));
  ok('mentor portal: Webinars is a tab under Classes', await pg.locator('.pt-subs a[href="#t-webinars"]').count() === 1 && await pg.locator('.pt-side nav a[href="#t-schedule"][aria-current="page"]').count() === 1);
  if (process.env.SHOT_M) await pg.screenshot({ path: process.env.SHOT_M, fullPage: true });
  ok('no page errors (mentor)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();

  /* ---- the admin ---- */
  ({ pg, errs, ctx } = await open('admin', 'super', '#a-webinars', true)); await pg.waitForTimeout(800);
  await pg.waitForSelector('[data-wbrow="' + WID + '"]', { timeout: 15000 });
  t = await pg.locator('.pt-main').innerText();
  ok('admin: a "Waiting for approval" box lists the mentor\'s webinar with thumbnail, mentor, time and link', /Waiting for approval \(1\)/.test(t) && (x => /Mentor made webinar/.test(x) && /Sabuj K Mandal/.test(x) && /meet\.google\.com/.test(x))(await pg.locator('[data-wbpend="wb_' + PEN + '"]').innerText()) && await pg.locator('[data-wbpend="wb_' + PEN + '"] img.wbp-thumb').count() === 1 && await pg.locator('[data-wbrow="wb_' + PEN + '"]').count() === 0);
  await pg.click('[data-wbpend] [data-wba=rejask]'); await pg.waitForSelector('[data-wbreason]');
  await pg.click('[data-wbpend] [data-wba=reject]'); await pg.waitForTimeout(800);
  ok('admin: rejecting without a reason is explained', /reason for rejecting/.test(await pg.locator('[data-wbpend]').innerText()) && await pg.locator('[data-wbreason]').count() === 1);
  await pg.fill('[data-wbreason]', 'Please use a clearer thumbnail.'); await pg.click('[data-wbpend] [data-wba=reject]'); await pg.waitForTimeout(1000);
  ok('admin: rejecting sends the reason', S.admin.some(p => p.op === 'decide' && p.what === 'reject' && p.id === 'wb_' + PEN && p.reason === 'Please use a clearer thumbnail.'));
  await pg.click('[data-wbpend] [data-wba=approve]'); await pg.waitForTimeout(1000);
  ok('admin: "Approve and make live" sends the approval', S.admin.some(p => p.op === 'decide' && p.what === 'approve' && p.id === 'wb_' + PEN));
  ok('admin: coming and finished webinars, with thumbnail, page link, Meet link, mentor, registrations and how many got the link', /Coming webinars/.test(t) && /Finished, cancelled and not approved/.test(t) && (x => /SSC 2027 Physics roadmap/.test(x) && /Mentor: Asif Hossain/.test(x) && /meet\.google\.com\/abc-defg-hij/.test(x) && x.includes(base + P1) && /2 registered/.test(x) && /Link e-mailed to: 1 · left 1/.test(x))(await pg.locator('[data-wbrow="' + WID + '"]').innerText()) && await pg.locator('[data-wbrow="' + WID + '"] img.wbp-thumb').count() === 1, await pg.locator('[data-wbrow="' + WID + '"]').innerText());
  ok('admin: a finished webinar cannot be edited or mailed', await pg.locator('[data-wbrow="wb_' + OLD + '"] [data-wba=edit]').count() === 0 && await pg.locator('[data-wbrow="wb_' + OLD + '"] [data-wba=mail]').count() === 0 && await pg.locator('[data-wbrow="wb_' + OLD + '"] [data-wba=regs]').count() === 1);
  await pg.click('[data-wba=new]'); await pg.waitForSelector('form[data-wbf]');
  ok('admin: the new-webinar form asks title, description, thumbnail, date, time, length, mentor, link, minutes before, status', (await pg.locator('form[data-wbf] [name]').evaluateAll(els => els.map(e => e.name))).join() === 'title,desc,thumb,video,date,time,dur,mentor,link,mailMin,status' && (await pg.locator('form[data-wbf] select[name=mentor] option').allInnerTexts()).join('|') === 'Choose a mentor|Asif Hossain|Sabuj K Mandal');
  await pg.fill('form[data-wbf] [name=title]', 'HSC Chemistry: organic in one hour'); await pg.fill('form[data-wbf] [name=desc]', 'For HSC 2027.'); await pg.fill('form[data-wbf] [name=date]', '2027-02-01'); await pg.fill('form[data-wbf] [name=time]', '19:30');
  await pg.selectOption('form[data-wbf] [name=mentor]', 'm2'); await pg.fill('form[data-wbf] [name=link]', 'https://example.com/room');
  await pg.click('form[data-wbf] button[type=submit]'); await pg.waitForTimeout(800);
  ok('admin: a link that is not Meet or Zoom is explained and the form keeps what was typed', /Google Meet or Zoom link/.test(await pg.locator('[data-wbmsg]').innerText()) && await pg.locator('form[data-wbf] [name=title]').inputValue() === 'HSC Chemistry: organic in one hour');
  await pg.fill('form[data-wbf] [name=link]', 'https://us02web.zoom.us/j/123456789'); await pg.click('form[data-wbf] button[type=submit]'); await pg.waitForTimeout(800);
  ok('admin: a new webinar without a thumbnail is refused with a reason', /thumbnail picture \(required\)/.test(await pg.locator('[data-wbmsg]').innerText()));
  await pg.setInputFiles('form[data-wbf] [data-wbthumb]', { name: 'cover.png', mimeType: 'image/png', buffer: Buffer.from(bigPng, 'base64') });
  await pg.waitForFunction(() => { const i = document.querySelector('form[data-wbf] input[name=thumb]'); return i && i.value.length > 100; }, null, { timeout: 10000 });
  await pg.click('form[data-wbf] button[type=submit]'); await pg.waitForTimeout(1200);
  const sv = S.admin.filter(p => p.op === 'save').pop();
  ok('admin: creating sends the whole card with the picture', sv && !sv.id && sv.title === 'HSC Chemistry: organic in one hour' && sv.date === '2027-02-01' && sv.time === '19:30' && String(sv.dur) === '60' && sv.mentor === 'm2' && sv.link === 'https://us02web.zoom.us/j/123456789' && String(sv.mailMin) === '60' && sv.status === 'open' && /^data:image\/jpeg;base64,/.test(sv.thumb) && await pg.locator('form[data-wbf]').count() === 0, sv && Object.keys(sv));
  await pg.click('[data-wbrow="' + WID + '"] [data-wba=edit]'); await pg.waitForSelector('form[data-wbf="' + WID + '"]');
  ok('admin: Edit opens the card with its values and its current thumbnail', await pg.locator('form[data-wbf] [name=title]').inputValue() === 'SSC 2027 Physics roadmap' && await pg.locator('form[data-wbf] [name=link]').inputValue() === 'https://meet.google.com/abc-defg-hij' && await pg.locator('form[data-wbf] [name=mentor]').inputValue() === 'm1' && (await pg.locator('form[data-wbf] [data-wbthp]').getAttribute('src')) === S.list[0].thumb);
  await pg.click('[data-wba=cancel]'); await pg.waitForTimeout(300);
  await pg.click('[data-wbrow="' + WID + '"] [data-wba=regs]'); await pg.waitForSelector('[data-wbrow="' + WID + '"] .wbp-det table', { timeout: 8000 });
  t = await pg.locator('[data-wbrow="' + WID + '"] .wbp-det').innerText();
  ok('admin: "Who registered" shows name, phone, e-mail and district for everyone', /Sadia Islam/.test(t) && /01712345678/.test(t) && /sadia@example\.com/.test(t) && /Rajshahi/.test(t) && /Not yet/.test(t) && /2 registered/.test(t), t.slice(0, 300));
  const [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 15000 }), pg.click('[data-wba=csv]')]);
  const csvText = fs.readFileSync(await dl.path(), 'utf8');
  ok('admin: the list downloads as a CSV with every column, quotes kept safe', dl.suggestedFilename() === 'webinar-' + WID + '-registrations.csv' && /"Name","Phone","E-mail","Location"/.test(csvText) && /"Sadia Islam","01712345678","sadia@example\.com","Rajshahi"/.test(csvText) && /"Sakib, ""the"" Hasan"/.test(csvText), csvText.slice(0, 200));
  await pg.click('[data-wbrow="' + WID + '"] [data-wba=mail]'); await pg.waitForTimeout(300);
  ok('admin: "E-mail the link now" asks to press again first', S.mailCalls === 0 && /Press again/.test(await pg.locator('[data-wbrow="' + WID + '"] [data-wba=mail]').innerText()));
  await pg.click('[data-wbrow="' + WID + '"] [data-wba=mail]'); await pg.waitForTimeout(2500);
  ok('admin: the second press sends, repeating until nobody is left, and says how many went', S.mailCalls === 2 && /Link e-mailed to: 2/.test(await pg.locator('[data-wbrow="' + WID + '"]').innerText()), [S.mailCalls]);
  await pg.click('[data-wbrow="wb_' + OLD + '"] [data-wba=del]'); await pg.waitForTimeout(300);
  ok('admin: Delete asks to press again first', !S.admin.some(p => p.op === 'delete'));
  await pg.click('[data-wbrow="wb_' + OLD + '"] [data-wba=del]'); await pg.waitForTimeout(900);
  ok('admin: the second press deletes that webinar', S.admin.some(p => p.op === 'delete' && p.id === 'wb_' + OLD));
  ok('admin: the menu has Webinars, and the page does not scroll sideways', await pg.locator('.pt-side a[href="#a-webinars"]').count() >= 1 && await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  if (process.env.SHOT_A) await pg.screenshot({ path: process.env.SHOT_A, fullPage: true });
  ok('no page errors (admin)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();
  /* an accounts admin has no access */
  ({ pg, errs, ctx } = await open('admin', 'accounts', '#a-webinars', true)); await pg.waitForTimeout(800);
  ok('an accounts-level admin cannot open the Webinars page', await pg.locator('[data-wbrow]').count() === 0 && await pg.locator('[data-wba=new]').count() === 0);
  await ctx.close();

  console.log(bad ? bad + ' failed' : 'all passed'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
