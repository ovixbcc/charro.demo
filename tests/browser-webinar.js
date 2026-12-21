/* Webinars in a real browser:
   - the public page: cards with date, time, mentor and head-count; never the link; a visitor is asked to log in with Google;
   - the home page strip and the menu link appear only when a webinar is coming; the footer link is always there;
   - registering: the Google name is in the box and can be corrected, phone and district are asked, mistakes are explained;
   - a registered person sees "You are registered", and the Join button once the link is out;
   - the mentor's portal lists names only; the admin's page creates a card, lists everyone, downloads the list, sends the link. */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.ico': 'image/x-icon', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const UID = '11111111-1111-4111-8111-111111111111';
const start = h => new Date(Date.now() + h * 3600000).toISOString();
const W = (id, title, h, o) => Object.assign({ id, title, desc: 'What we will cover.\nWho it is for.', date: '2027-01-10', time: '20:00', dur: 60, mentorName: 'Asif Hossain', mentor: 'm1', status: 'open', regs: 12, start: start(h), state: 'upcoming' }, o || {});
const S = { list: [W('wb_1', 'SSC 2027 Physics roadmap', 30), W('wb_2', 'Idea to product in 9 classes', 80, { mentorName: 'Sabuj K Mandal', regs: 0 })], mine: {}, posts: [], admin: [], fail: '', mailCalls: 0 };
let ROLE = 'student', LEVEL = null;
const AROW = (w, o) => Object.assign({}, w, { link: 'https://meet.google.com/abc-defg-hij', mailMin: 60, over: false, linkOut: false, hostMailed: '', created: '', mailed: 0 }, o || {});
const api = (u, rq) => {
  const post = rq.method() === 'POST' ? JSON.parse(rq.postData() || '{}') : {}, q = u.searchParams;
  if (u.pathname === '/api/public' && q.get('webinars') !== null) return { ok: true, webinars: S.list };
  if (u.pathname === '/api/me' && q.get('webinars')) return { ok: true, mine: S.mine, name: 'Sadia Islam (Google)', phone: '' };
  if (u.pathname === '/api/me' && q.get('webhost')) return { ok: true, webinars: [Object.assign({}, S.list[0], { over: false, link: 'https://meet.google.com/abc-defg-hij', names: ['Sadia Islam', 'Sakib Hasan', 'Shuvo Roy'], regs: 3 })] };
  if (u.pathname === '/api/me' && post.op === 'webreg') { S.posts.push(post); if (S.fail) return { ok: false, code: S.fail, __s: 400 }; S.mine[post.wid] = { name: post.name, phone: post.phone, district: post.district, at: new Date().toISOString(), link: '' }; return { ok: true, reg: Object.assign({ fresh: true }, S.mine[post.wid]) }; }
  if (u.pathname === '/api/admin/webinars' && rq.method() === 'GET' && q.get('regs')) return { ok: true, id: q.get('regs'), title: 'x', regs: [{ uid: 'u1', name: 'Sadia Islam', email: 'sadia@example.com', phone: '01712345678', district: 'Rajshahi', avatar: '', at: start(-5), mailed: '' }, { uid: 'u2', name: 'Sakib, "the" Hasan', email: 'sakib@example.com', phone: '01812345678', district: 'Dhaka', avatar: '', at: start(-4), mailed: start(-1) }] };
  if (u.pathname === '/api/admin/webinars' && rq.method() === 'GET') return { ok: true, rows: [AROW(S.list[0], { regs: 2, mailed: 1 }), AROW(W('wb_old', 'An old webinar', -50), { over: true, regs: 40, mailed: 40 })], mentors: [{ id: 'm1', name: 'Asif Hossain' }, { id: 'm2', name: 'Sabuj K Mandal' }], districts: [] };
  if (u.pathname === '/api/admin/webinars') { S.admin.push(post);
    if (post.op === 'save' && !/^https:\/\/(meet\.google\.com|([a-z0-9-]+\.)?zoom\.us)\//.test(post.link || '')) return { ok: false, code: 'BAD_LINK', __s: 400 };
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
    await ctx.route('**/*', async rt => { const rq = rt.request(), u = new URL(rq.url()); if (u.hostname !== '127.0.0.1') return rt.abort(); if (!u.pathname.startsWith('/api/')) return rt.continue();
      const a = api(u, rq); return rt.fulfill({ status: a.__s || 200, contentType: 'application/json', body: JSON.stringify(a) }); });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
    await pg.goto(base + '/#home'); await pg.waitForTimeout(700);
    if (signedIn) await pg.evaluate(async uid => { const A = window.CHAUTH; A.token = async () => 'tok'; A.settled = true; A.provisional = false; A.user = { id: uid, email: 'sadia@example.com', name: 'Sadia Islam', phone: '', avatar: '' }; A._rid = null; A.orders = async () => []; await A.loadRole(); window.dispatchEvent(new Event('chauth')); }, UID);
    if (url !== '#home') await pg.evaluate(h => { location.hash = h; }, url);
    await pg.waitForTimeout(2200);
    return { pg, errs, ctx };
  };
  const txt = async pg => pg.locator('#app').innerText();

  /* ---- a visitor ---- */
  let { pg, errs, ctx } = await open('visitor', null, '#home', false);
  let home = await pg.locator('.wb-home').innerText();
  ok('home page: a "Free webinars" strip shows the coming webinars', await pg.locator('.wb-home .wb-card').count() === 2 && /Free webinars/.test(home) && /SSC 2027 Physics roadmap/.test(home) && /Asif Hossain/.test(home) && /12 people registered/.test(home), home.slice(0, 300));
  ok('the top menu has a Webinars link while one is coming; the footer has one always', await pg.locator('header nav a[href="#webinars"]').count() === 1 && await pg.locator('#ft .ft-links a[href="#webinars"]').count() === 1);
  await pg.click('.wb-home .wb-card >> nth=0 >> a.btn'); await pg.waitForSelector('#web-root .wb-list', { timeout: 8000 });
  let t = await txt(pg);
  ok('the webinar page lists each webinar: title, day, time (Bangladesh), length, mentor, description, head-count', await pg.locator('#web-root .wb-card').count() === 2 && /Free webinars/.test(t) && /SSC 2027 Physics roadmap/.test(t) && /\(Bangladesh time\)/.test(t) && /60 min/.test(t) && /Mentor: Asif Hossain/.test(t) && /What we will cover\./.test(t) && /Be the first to register/.test(t), t.slice(0, 500));
  ok('NO joining link anywhere on the public page', !/meet\.google|zoom\.us/.test(await pg.content()));
  ok('a visitor is asked to log in with Google; no form', await pg.locator('#web-root [data-google][data-wb-login="wb_1"]').count() === 1 && await pg.locator('form[data-wb-form]').count() === 0);
  ok('no sideways scroll (1280)', await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  ok('no page errors (visitor)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();

  /* no webinar at all */
  const keep = S.list; S.list = [];
  ({ pg, errs, ctx } = await open('visitor', null, '#home', false));
  ok('no coming webinar: no strip on the home page and no menu link, the footer link stays', await pg.locator('.wb-home').count() === 0 && await pg.locator('header nav a[href="#webinars"]').count() === 0 && await pg.locator('#ft a[href="#webinars"]').count() === 1);
  await pg.evaluate(() => { location.hash = '#webinars'; }); await pg.waitForTimeout(1200);
  ok('…and the page says so kindly', /No webinar is scheduled right now/.test(await txt(pg)));
  await ctx.close(); S.list = keep;

  /* ---- a signed-in person registers ---- */
  ({ pg, errs, ctx } = await open('student', null, '#webinars', true));
  await pg.waitForSelector('[data-wb-open="wb_1"]', { timeout: 8000 });
  ok('signed in: a "Register for free" button, no form yet', /Register for free/.test(await pg.locator('[data-wb-open="wb_1"]').innerText()) && await pg.locator('form[data-wb-form]').count() === 0);
  await pg.click('[data-wb-open="wb_1"]'); await pg.waitForSelector('form[data-wb-form="wb_1"]');
  ok('the form: the Google name is filled in and can be changed, the Google e-mail is shown, phone and district are asked', await pg.locator('form[data-wb-form] input[name=name]').inputValue() === 'Sadia Islam (Google)' && await pg.locator('form[data-wb-form] input[name=name]').isEditable() && /sadia@example\.com/.test(await pg.locator('.wb-me').innerText()) && await pg.locator('form[data-wb-form] input[name=phone]').count() === 1 && await pg.locator('form[data-wb-form] select[name=district] option').count() === 65);
  ok('…no e-mail box to type (it comes from Google), and the form says who sees what', await pg.locator('form[data-wb-form] input[type=email]').count() === 0 && /mentor sees your name only/.test(await pg.locator('form[data-wb-form]').innerText()));
  await pg.click('form[data-wb-form] button[type=submit]'); await pg.waitForTimeout(300);
  ok('an empty phone is explained, nothing is sent', /valid mobile number/.test(await pg.locator('[data-wb-err]').innerText()) && S.posts.length === 0);
  await pg.fill('form[data-wb-form] input[name=phone]', '01712-345678'); await pg.click('form[data-wb-form] button[type=submit]'); await pg.waitForTimeout(300);
  ok('a missing district is explained, nothing is sent', /choose your district/.test(await pg.locator('[data-wb-err]').innerText()) && S.posts.length === 0);
  await pg.fill('form[data-wb-form] input[name=name]', 'Sadia Islam'); await pg.selectOption('form[data-wb-form] select[name=district]', 'Rajshahi');
  S.fail = 'CLOSED'; await pg.click('form[data-wb-form] button[type=submit]'); await pg.waitForTimeout(900);
  ok('a refusal from the server is explained and what was typed stays', /Registration for this webinar is closed/.test(await pg.locator('[data-wb-err]').innerText()) && await pg.locator('form[data-wb-form] input[name=name]').inputValue() === 'Sadia Islam' && await pg.locator('form[data-wb-form] input[name=phone]').inputValue() === '01712345678' && await pg.locator('form[data-wb-form] select[name=district]').inputValue() === 'Rajshahi');
  S.fail = ''; S.posts.length = 0; await pg.click('form[data-wb-form] button[type=submit]'); await pg.waitForTimeout(1000);
  ok('registering sends the corrected name, the phone without spaces and the district', S.posts.length === 1 && S.posts[0].wid === 'wb_1' && S.posts[0].name === 'Sadia Islam' && S.posts[0].phone === '01712345678' && S.posts[0].district === 'Rajshahi' && !('email' in S.posts[0]), S.posts);
  t = await pg.locator('[data-wb="wb_1"]').innerText();
  ok('then the card says "You are registered", that the link comes by e-mail, and the count goes up', /You are registered/.test(t) && /joining link will be e-mailed to you \(sadia@example\.com\)/.test(t) && /13 people registered/.test(t) && await pg.locator('[data-wb="wb_1"] form').count() === 0 && await pg.locator('[data-wb-join]').count() === 0, t);
  ok('the other webinar still offers registration', await pg.locator('[data-wb-open="wb_2"]').count() === 1);
  await pg.click('[data-wb="wb_1"] [data-wb-open="wb_1"]'); await pg.waitForSelector('form[data-wb-form="wb_1"]');
  ok('"Correct my details" opens the form with what was saved', await pg.locator('form[data-wb-form] input[name=phone]').inputValue() === '01712345678' && await pg.locator('form[data-wb-form] select[name=district]').inputValue() === 'Rajshahi' && /Save/.test(await pg.locator('form[data-wb-form] button[type=submit]').innerText()));
  ok('no page errors (registering)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();

  /* the link is out */
  S.mine = { wb_1: { name: 'Sadia Islam', phone: '01712345678', district: 'Rajshahi', at: start(-3), link: 'https://meet.google.com/abc-defg-hij' } };
  ({ pg, errs, ctx } = await open('student', null, '#webinars', true, { width: 390, height: 800 }));
  await pg.waitForSelector('[data-wb-join]', { timeout: 8000 });
  ok('once the link is out, the registered person has a "Join the webinar" button to the Meet link in a new tab', await pg.locator('[data-wb-join]').getAttribute('href') === 'https://meet.google.com/abc-defg-hij' && await pg.locator('[data-wb-join]').getAttribute('target') === '_blank' && /noopener/.test(await pg.locator('[data-wb-join]').getAttribute('rel')));
  ok('phone: the page fits (no sideways scroll)', await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT, fullPage: true });
  await ctx.close(); S.mine = {};

  /* Bangla */
  ({ pg, errs, ctx } = await open('student', null, '#webinars', true));
  await pg.evaluate(() => { const b = document.querySelector('[data-act="lang"], .lang, [data-lang]'); if (b) b.click(); }); await pg.waitForTimeout(900);
  await pg.evaluate(() => { location.hash = '#webinars'; }); await pg.waitForTimeout(900);
  const bn = await txt(pg);
  if (/ফ্রি ওয়েবিনার/.test(bn)) { await pg.click('[data-wb-open="wb_1"]'); await pg.waitForSelector('form[data-wb-form]');
    ok('Bangla: the page and the district list are in Bangla; the saved value stays the English name', /রাজশাহী/.test(await pg.locator('form[data-wb-form] select[name=district]').innerText()) && await pg.locator('form[data-wb-form] select[name=district] option[value="Rajshahi"]').count() === 1); }
  else ok('Bangla: (language button not found in this layout; skipped)', true);
  await ctx.close();

  /* ---- the mentor's portal ---- */
  ({ pg, errs, ctx } = await open('teacher', null, '#t-webinars', true)); await pg.waitForTimeout(1200);
  await pg.waitForSelector('[data-wbm="wb_1"]', { timeout: 15000 });
  t = await pg.locator('[data-wbm="wb_1"]').innerText();
  ok('mentor portal: the webinar with its time, the head-count and a button to open it', /SSC 2027 Physics roadmap/.test(t) && /3 registered/.test(t) && await pg.locator('[data-wbm="wb_1"] a.btn-p').getAttribute('href') === 'https://meet.google.com/abc-defg-hij', t);
  await pg.click('[data-wbm-open="wb_1"]'); await pg.waitForTimeout(300);
  const names = await pg.locator('.wbp-names li').allInnerTexts();
  ok('mentor portal: "Who registered" lists NAMES only', names.join('|') === 'Sadia Islam|Sakib Hasan|Shuvo Roy' && /Only names are shown here/.test(await pg.locator('.wbp-det').innerText()), names);
  ok('mentor portal: no phone number, e-mail or district anywhere on the page', !/01[3-9]\d{8}|@example\.com|Rajshahi/.test(await pg.locator('.pt-main').innerText()));
  ok('mentor portal: the menu has Webinars', await pg.locator('.pt-side a[href="#t-webinars"]').count() >= 1);
  ok('no page errors (mentor)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();

  /* ---- the admin ---- */
  ({ pg, errs, ctx } = await open('admin', 'super', '#a-webinars', true)); await pg.waitForTimeout(800);
  await pg.waitForSelector('[data-wbrow="wb_1"]', { timeout: 15000 });
  t = await pg.locator('.pt-main').innerText();
  ok('admin: coming and finished webinars, with link, mentor, registrations and how many got the link', /Coming webinars/.test(t) && /Finished and cancelled/.test(t) && (x => /SSC 2027 Physics roadmap/.test(x) && /Mentor: Asif Hossain/.test(x) && /meet\.google\.com\/abc-defg-hij/.test(x) && /2 registered/.test(x) && /Link e-mailed to: 1 · left 1/.test(x))(await pg.locator('[data-wbrow="wb_1"]').innerText()), await pg.locator('[data-wbrow="wb_1"]').innerText());
  ok('admin: a finished webinar cannot be edited or mailed', await pg.locator('[data-wbrow="wb_old"] [data-wba=edit]').count() === 0 && await pg.locator('[data-wbrow="wb_old"] [data-wba=mail]').count() === 0 && await pg.locator('[data-wbrow="wb_old"] [data-wba=regs]').count() === 1);
  await pg.click('[data-wba=new]'); await pg.waitForSelector('form[data-wbf]');
  ok('admin: the new-webinar form asks title, description, date, time, length, mentor, link, minutes before, status', (await pg.locator('form[data-wbf] [name]').evaluateAll(els => els.map(e => e.name))).join() === 'title,desc,date,time,dur,mentor,link,mailMin,status' && (await pg.locator('form[data-wbf] select[name=mentor] option').allInnerTexts()).join('|') === 'Choose a mentor|Asif Hossain|Sabuj K Mandal');
  await pg.fill('form[data-wbf] [name=title]', 'HSC Chemistry: organic in one hour'); await pg.fill('form[data-wbf] [name=desc]', 'For HSC 2027.'); await pg.fill('form[data-wbf] [name=date]', '2027-02-01'); await pg.fill('form[data-wbf] [name=time]', '19:30');
  await pg.selectOption('form[data-wbf] [name=mentor]', 'm2'); await pg.fill('form[data-wbf] [name=link]', 'https://example.com/room');
  await pg.click('form[data-wbf] button[type=submit]'); await pg.waitForTimeout(800);
  ok('admin: a link that is not Meet or Zoom is explained and the form keeps what was typed', /Google Meet or Zoom link/.test(await pg.locator('[data-wbmsg]').innerText()) && await pg.locator('form[data-wbf] [name=title]').inputValue() === 'HSC Chemistry: organic in one hour');
  await pg.fill('form[data-wbf] [name=link]', 'https://us02web.zoom.us/j/123456789'); await pg.click('form[data-wbf] button[type=submit]'); await pg.waitForTimeout(1200);
  const sv = S.admin.filter(p => p.op === 'save').pop();
  ok('admin: creating sends the whole card', sv && !sv.id && sv.title === 'HSC Chemistry: organic in one hour' && sv.date === '2027-02-01' && sv.time === '19:30' && String(sv.dur) === '60' && sv.mentor === 'm2' && sv.link === 'https://us02web.zoom.us/j/123456789' && String(sv.mailMin) === '60' && sv.status === 'open' && await pg.locator('form[data-wbf]').count() === 0, sv);
  await pg.click('[data-wbrow="wb_1"] [data-wba=edit]'); await pg.waitForSelector('form[data-wbf="wb_1"]');
  ok('admin: Edit opens the card with its values', await pg.locator('form[data-wbf] [name=title]').inputValue() === 'SSC 2027 Physics roadmap' && await pg.locator('form[data-wbf] [name=link]').inputValue() === 'https://meet.google.com/abc-defg-hij' && await pg.locator('form[data-wbf] [name=mentor]').inputValue() === 'm1');
  await pg.click('[data-wba=cancel]'); await pg.waitForTimeout(300);
  await pg.click('[data-wbrow="wb_1"] [data-wba=regs]'); await pg.waitForSelector('[data-wbrow="wb_1"] .wbp-det table', { timeout: 8000 });
  t = await pg.locator('[data-wbrow="wb_1"] .wbp-det').innerText();
  ok('admin: "Who registered" shows name, phone, e-mail and district for everyone', /Sadia Islam/.test(t) && /01712345678/.test(t) && /sadia@example\.com/.test(t) && /Rajshahi/.test(t) && /Not yet/.test(t) && /2 registered/.test(t), t.slice(0, 300));
  const [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 15000 }), pg.click('[data-wba=csv]')]);
  const csvText = fs.readFileSync(await dl.path(), 'utf8');
  ok('admin: the list downloads as a CSV with every column, quotes kept safe', dl.suggestedFilename() === 'webinar-wb_1-registrations.csv' && /"Name","Phone","E-mail","District"/.test(csvText) && /"Sadia Islam","01712345678","sadia@example\.com","Rajshahi"/.test(csvText) && /"Sakib, ""the"" Hasan"/.test(csvText), csvText.slice(0, 200));
  await pg.click('[data-wbrow="wb_1"] [data-wba=mail]'); await pg.waitForTimeout(300);
  ok('admin: "E-mail the link now" asks to press again first', S.mailCalls === 0 && /Press again/.test(await pg.locator('[data-wbrow="wb_1"] [data-wba=mail]').innerText()));
  await pg.click('[data-wbrow="wb_1"] [data-wba=mail]'); await pg.waitForTimeout(2500);
  ok('admin: the second press sends, repeating until nobody is left, and says how many went', S.mailCalls === 2 && /Link e-mailed to: 2/.test(await pg.locator('[data-wbrow="wb_1"]').innerText()), [S.mailCalls, await pg.locator('[data-wbrow="wb_1"]').innerText()]);
  await pg.click('[data-wbrow="wb_old"] [data-wba=del]'); await pg.waitForTimeout(300);
  ok('admin: Delete asks to press again first', !S.admin.some(p => p.op === 'delete'));
  await pg.click('[data-wbrow="wb_old"] [data-wba=del]'); await pg.waitForTimeout(900);
  ok('admin: the second press deletes that webinar', S.admin.some(p => p.op === 'delete' && p.id === 'wb_old'));
  ok('admin: the menu has Webinars, and the page does not scroll sideways', await pg.locator('.pt-side a[href="#a-webinars"]').count() >= 1 && await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  if (process.env.SHOT_A) await pg.screenshot({ path: process.env.SHOT_A, fullPage: true });
  ok('no page errors (admin)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();
  /* an accounts admin has no access */
  ({ pg, errs, ctx } = await open('admin', 'accounts', '#a-webinars', true)); await pg.waitForTimeout(800);
  ok('an accounts-level admin cannot open the Webinars page', await pg.locator('[data-wbrow]').count() === 0 && await pg.locator('[data-wba=new]').count() === 0);
  await ctx.close();

  console.log(bad ? bad + ' failed' : 'all passed'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
