/* Webinars after their date, in a real browser (owner, 29 Dec 2026): a finished webinar stays on the website under
   "Past webinars"; from the moment a webinar starts, its card and its page say "Not accepting any responses" and offer no
   login button, no form and no submit button; a person who registered in time still gets the Join button. */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.ico': 'image/x-icon', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/' || p === '/webinars' || /^\/(bn\/)?webinar\//.test(p)) p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const UID = '11111111-1111-4111-8111-111111111111';
const start = h => new Date(Date.now() + h * 3600000).toISOString();
const W = (hex, title, h, o) => Object.assign({ id: 'wb_' + hex, path: '/webinar/' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + hex, thumb: '/webinar-img/' + hex + '?v=abc', title, desc: 'What we will cover.\nWho it is for.', date: '2027-01-10', time: '20:00', dur: 60, mentorName: 'Asif Hossain', mentor: 'm1', status: 'open', regs: 12, start: start(h), state: 'upcoming' }, o || {});
const A1 = 'aaaaaaaaa1', A2 = 'aaaaaaaaa2', OLD = 'bbbbbbbbb1', PEN = 'ccccccccc1';
const S = { list: [W(A1, 'SSC 2027 Physics roadmap', 30), W(A2, 'Idea to product in 9 classes', 80, { mentorName: 'Sabuj K Mandal', regs: 0 })], mine: {}, posts: [], admin: [], host: [], fail: '', mailCalls: 0, imgs: 0 };
const OVERW = W(OLD, 'An old webinar', -50, { over: true, end: start(-49) });
let ROLE = 'student', LEVEL = null;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const AROW = (w, o) => Object.assign({}, w, { link: 'https://meet.google.com/abc-defg-hij', mailMin: 60, over: false, linkOut: false, hostMailed: '', created: '', mailed: 0, reason: '', byMentor: false }, o || {});
const api0 = (u, rq) => {
  const post = rq.method() === 'POST' ? JSON.parse(rq.postData() || '{}') : {}, q = u.searchParams;
  if (u.pathname === '/api/public' && q.get('webinars') !== null && q.get('one') !== null) { const w = S.list.concat([OVERW]).find(x => x.id === 'wb_' + q.get('one')); return { ok: true, webinar: w ? Object.assign({ over: false, end: start(31) }, w) : null }; }
  if (u.pathname === '/api/public' && q.get('webinars') !== null) return { ok: true, webinars: S.list };
  if (u.pathname === '/api/me' && q.get('webinars')) return { ok: true, mine: S.mine, name: 'Sadia Islam (Google)', phone: '' };
  if (u.pathname === '/api/me' && q.get('webhost')) return { ok: true, webinars: [Object.assign({}, S.list[0], { over: false, link: 'https://meet.google.com/abc-defg-hij', names: ['Sadia Islam', 'Sakib Hasan', 'Shuvo Roy'], regs: 3, reason: '', mailMin: 60 }),
    Object.assign(W(PEN, 'My waiting webinar', 100), { status: 'pending', over: false, link: 'https://meet.google.com/pen-ding-xyz', names: [], regs: 0, reason: '', mailMin: 60 }),
    Object.assign(W('ddddddddd1', 'My rejected webinar', 120), { status: 'rejected', over: false, link: 'https://meet.google.com/rej-ect-xyz', names: [], regs: 0, reason: 'Please use a clearer thumbnail.', mailMin: 60 })] };
  if (u.pathname === '/api/me' && post.op === 'websave') { S.host.push(post); if (!post.thumb && !post.id) return { ok: false, code: 'NEEDS_THUMB', __s: 400 }; return { ok: true, row: {} }; }
  if (u.pathname === '/api/me' && post.op === 'webreg') { S.posts.push(post); if (S.fail) return { ok: false, code: S.fail, __s: 400 }; S.mine[post.wid] = { name: post.name, phone: post.phone, district: post.district, at: new Date().toISOString(), link: '' }; return { ok: true, reg: Object.assign({ fresh: true }, S.mine[post.wid]) }; }
  if (u.pathname === '/api/admin/webinars' && rq.method() === 'GET' && q.get('regs')) return { ok: true, id: q.get('regs'), title: 'x', regs: [{ uid: 'u1', name: 'Sadia Islam', email: 'sadia@example.com', phone: '01712345678', district: 'Rajshahi', avatar: '', at: start(-5), mailed: '' }, { uid: 'u2', name: 'Sakib, "the" Hasan', email: 'sakib@example.com', phone: '01812345678', district: 'Dhaka', avatar: '', at: start(-4), mailed: start(-1) }] };
  if (u.pathname === '/api/admin/webinars' && rq.method() === 'GET') return { ok: true, rows: [AROW(S.list[0], { regs: 2, mailed: 1 }), AROW(OVERW, { over: true, regs: 40, mailed: 40 }), AROW(W(PEN, 'Mentor made webinar', 100, { mentorName: 'Sabuj K Mandal' }), { status: 'pending', byMentor: true, regs: 0 })], mentors: [{ id: 'm1', name: 'Asif Hossain' }, { id: 'm2', name: 'Sabuj K Mandal' }], districts: [] };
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

/* ---- this test's own data: one coming webinar, one that started ten minutes ago (still running), one that is finished ---- */
const NOW = W('eeeeeeeee1', 'Running right now', -0.17, { state: 'live', accepting: false });
const DONE = W(OLD, 'An old webinar', -50, { over: true, accepting: false, state: 'live' });
S.list = [NOW, Object.assign(S.list[0], { accepting: true })];
const api = (u, rq) => {
  const q = u.searchParams;
  if (u.pathname === '/api/public' && q.get('webinars') !== null && q.get('one') !== null) { const w = S.list.concat([DONE]).find(x => x.id === 'wb_' + q.get('one')); return { ok: true, webinar: w ? Object.assign({ over: false, end: start(1) }, w) : null }; }
  if (u.pathname === '/api/public' && q.get('webinars') !== null) return { ok: true, webinars: S.list, past: [DONE] };
  return api0(u, rq);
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


  let { pg, errs, ctx } = await open('visitor', null, '/webinars', false);
  let t = await txt(pg);
  ok('the list has the coming webinars and, below them, "Past webinars"', await pg.locator('.wb-all > .wbn-grid:not(.wb-past) .wb-card').count() === 2 && await pg.locator('[data-wb-past] .wb-card').count() === 1 && /Past webinars/.test(t) && /An old webinar/.test(await pg.locator('[data-wb-past]').innerText()), t.slice(0, 300));
  const past = await pg.locator('[data-wb-past] .wb-card').innerText();
  ok('a past card says "Not accepting any responses", is marked Finished, and offers "View details" (no Register)', /Not accepting any responses/.test(past) && /Finished/i.test(past) && /View details/.test(past) && !/Register for free/.test(past), past);
  const run = await pg.locator('.wb-card[data-wb="' + NOW.id + '"]').innerText();
  ok('a webinar that has started says the same on its card', /Not accepting any responses/.test(run) && /Live now/i.test(run) && /View details/.test(run) && !/Register for free/.test(run), run);
  const next = await pg.locator('.wb-card[data-wb="' + S.list[1].id + '"]').innerText();
  ok('a coming webinar still offers "Register for free" and has no such note', /Register for free/.test(next) && !/Not accepting/.test(next), next);
  await pg.click('[data-wb-past] .wb-card h3 a'); await pg.waitForTimeout(1500);
  let act = await pg.locator('[data-wb-act]').innerText();
  ok('a finished webinar\'s page still opens and says "Not accepting any responses"', /An old webinar/.test(await txt(pg)) && /This webinar is over/.test(act) && /Not accepting any responses/.test(act), act);
  ok('…with no login button, no form and no submit button', await pg.locator('[data-wb-act] [data-wb-login]').count() === 0 && await pg.locator('[data-wb-act] form').count() === 0 && await pg.locator('[data-wb-act] button[type=submit]').count() === 0);
  await pg.goto(base + NOW.path); await pg.waitForTimeout(1500);
  act = await pg.locator('[data-wb-act]').innerText();
  ok('a webinar that has started: its page says "Not accepting any responses", and there is nothing to register with', /Not accepting any responses/.test(act) && await pg.locator('[data-wb-act] [data-wb-login]').count() === 0 && await pg.locator('[data-wb-act] form').count() === 0, act);
  ok('visitor: no page errors', !errs.length, errs.slice(0, 3)); await ctx.close();

  ({ pg, errs, ctx } = await open('student', null, NOW.path, true));
  ok('logged in but not registered: the same note, no form', /Not accepting any responses/.test(await pg.locator('[data-wb-act]').innerText()) && await pg.locator('[data-wb-act] form').count() === 0 && await pg.locator('[data-wb-open]').count() === 0);
  await ctx.close();
  S.mine[NOW.id] = { name: 'Sadia Islam', phone: '01712345678', district: 'Dhaka', answers: {}, at: start(-20), link: 'https://meet.google.com/abc-defg-hij' };
  ({ pg, errs, ctx } = await open('student', null, NOW.path, true));
  act = await pg.locator('[data-wb-act]').innerText();
  ok('someone who registered in time still sees "You are registered" and the Join button', /You are registered/.test(act) && await pg.locator('[data-wb-join]').count() === 1 && !/Not accepting/.test(act), act);
  await pg.click('.wb-back a'); await pg.waitForTimeout(1500);   /* inside the page, so the login stays */
  ok('…and their card on the list says Join', /Join/.test(await pg.locator('.wb-card[data-wb="' + NOW.id + '"] a.btn').innerText()));
  await pg.goto(base + '/#home'); await pg.waitForTimeout(1500);
  ok('the home page strip shows the coming and running webinars only, never a finished one', await pg.locator('.wb-home .wb-card').count() === 2 && !/An old webinar/.test(await pg.locator('.wb-home').innerText()));
  if (process.env.SHOT) { await pg.goto(base + '/webinars'); await pg.waitForTimeout(1200); await pg.screenshot({ path: process.env.SHOT, fullPage: true }); }
  ok('logged in: no page errors', !errs.length, errs.slice(0, 3)); await ctx.close();

  console.log(bad ? bad + ' failed' : 'all passed'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
