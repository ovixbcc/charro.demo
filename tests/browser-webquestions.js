/* A webinar's custom questions in a real browser:
   - the webinar's page shows a visitor the form with the questions, an e-mail box that must be filled, and the Google button;
   - a logged-in visitor gets the form with every answer type; a required answer and the word limit are checked before sending;
   - the answers go with the registration; what the server refuses is explained with the question's number, and nothing typed is lost;
   - the mentor's form: add, remove and reorder questions, options for a choice, at most ten; what is sent;
   - the mentor sees each name with the answers (shown as text, never as markup); the admin sees the questions before approving,
     the answers in the list and in the download, and can remove a question. */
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

/* ---- this test's own data: the first webinar has four custom questions ---- */
const QS = [{ id: 'q000001', text: 'Which class are you in?', type: 'choice', required: true, options: ['Class 9', 'Class 10', 'SSC candidate'] }, { id: 'q000002', text: 'What do you want to learn?', type: 'short', required: false },
  { id: 'q000003', text: 'How confident are you in physics?', type: 'scale5', required: true }, { id: 'q000004', text: 'Which subjects do you need help with?', type: 'multi', required: false, options: ['Physics', 'Chemistry', 'Maths'] },
  { id: 'q000005', text: 'Have you joined a webinar before?', type: 'yesno', required: false }, { id: 'q000006', text: 'How many hours do you study a day?', type: 'number', required: false }, { id: 'q000007', text: 'Tell us about your goal', type: 'long', required: false }, { id: 'q000008', text: 'Rate your English', type: 'scale10', required: false }];
S.list[0].questions = QS;
const X = { fail: null };
const api = (u, rq) => {
  const post = rq.method() === 'POST' ? JSON.parse(rq.postData() || '{}') : {}, q = u.searchParams;
  if (u.pathname === '/api/me' && post.op === 'webreg') { S.posts.push(post); if (X.fail) return Object.assign({ ok: false, __s: 400 }, X.fail); S.mine[post.wid] = { name: post.name, phone: post.phone, district: post.district, answers: post.answers || {}, at: new Date().toISOString(), link: '' }; return { ok: true, reg: Object.assign({ fresh: true }, S.mine[post.wid]) }; }
  if (u.pathname === '/api/me' && q.get('webhost')) return { ok: true, webinars: [Object.assign({}, S.list[0], { over: false, link: 'https://meet.google.com/abc-defg-hij', regs: 2, reason: '', mailMin: 60, names: ['Sadia Islam', 'Sakib Hasan'],
      people: [{ name: 'Sadia Islam', answers: ['Class 10', 'Vectors <b>and</b> motion', '4', 'Physics, Maths', 'Yes', '3.5', '', '8'] }, { name: 'Sakib Hasan', answers: ['Class 9', '', '2', '', '', '', '', ''] }] }),
    Object.assign(W(PEN, 'My waiting webinar', 100), { status: 'pending', over: false, link: 'https://meet.google.com/pen-ding-xyz', names: [], people: [], regs: 0, reason: '', mailMin: 60, questions: QS.slice(0, 2) })] };
  if (u.pathname === '/api/me' && post.op === 'websave') { S.host.push(post); if (X.fail) return Object.assign({ ok: false, __s: 400 }, X.fail); return { ok: true, row: {} }; }
  if (u.pathname === '/api/admin/webinars' && rq.method() === 'GET' && q.get('regs')) return { ok: true, id: q.get('regs'), title: 'x', questions: QS.slice(0, 3), regs: [{ uid: 'u1', name: 'Sadia Islam', email: 'sadia@example.com', phone: '01712345678', district: 'Rajshahi', avatar: '', at: start(-5), mailed: '', answers: ['Class 10', 'Vectors, "and" motion', '4'] }, { uid: 'u2', name: 'Sakib Hasan', email: 'sakib@example.com', phone: '01812345678', district: 'Dhaka', avatar: '', at: start(-4), mailed: '', answers: ['', '', ''] }] };
  if (u.pathname === '/api/admin/webinars' && rq.method() === 'GET') return { ok: true, rows: [AROW(S.list[0], { regs: 2, mailed: 1 }), AROW(W(PEN, 'Mentor made webinar', 100, { mentorName: 'Sabuj K Mandal' }), { status: 'pending', byMentor: true, regs: 0, questions: QS.slice(0, 2) })], mentors: [{ id: 'm1', name: 'Asif Hossain' }], districts: [], room: false };
  if (u.pathname === '/api/admin/webinars') { S.admin.push(post); return { ok: true, row: {}, done: true }; }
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


  /* ---- a visitor who is not logged in ---- */
  let { pg, errs, ctx } = await open('visitor', null, P1, false);
  let act = await pg.locator('[data-wb-act]').innerText();
  ok('visitor: the webinar page shows the mentor\'s questions', await pg.locator('[data-wb-qs] [data-wbq]').count() === 8 && /Questions from the mentor/.test(act) && /1\. Which class are you in\?/.test(act) && /3\. How confident are you in physics\?/.test(act), act.slice(0, 300));
  ok('visitor: they can be answered without logging in (every box is on)', await pg.evaluate(() => { const f = Array.from(document.querySelectorAll('[data-wb-qs] input, [data-wb-qs] select, [data-wb-qs] textarea')); return f.length >= 8 && f.every(x => !x.disabled); }));
  ok('visitor: one form with a required e-mail box, a submit button, and "Log in with Google" as the other way', await pg.locator('[data-wb-act] form[data-wb-guest]').count() === 1 && await pg.locator('[data-wb-act] button[type=submit]').count() === 1 && await pg.locator('[data-wb-act] input[name=email][required]').count() === 1 && await pg.locator('[data-wb-act] [data-wb-login][data-google]').count() === 1);
  ok('visitor: a webinar without questions shows no question block', await (async () => { await pg.goto(base + S.list[1].path); await pg.waitForTimeout(1500); return await pg.locator('[data-wb-qs]').count() === 0 && await pg.locator('[data-wb-login]').count() === 1; })());
  ok('visitor: no page errors', !errs.length, errs.slice(0, 3)); await ctx.close();

  /* ---- logged in: the form ---- */
  ({ pg, errs, ctx } = await open('student', null, P1, true));
  ok('logged in: the form is there at once, with the questions and a submit button', await pg.locator('form[data-wb-form] [data-wb-qs] [data-wbq]').count() === 8 && await pg.locator('form[data-wb-form] button[type=submit]').count() === 1 && await pg.evaluate(() => Array.from(document.querySelectorAll('form[data-wb-form] [data-wb-qs] input, form[data-wb-form] [data-wb-qs] select, form[data-wb-form] [data-wb-qs] textarea')).every(x => !x.disabled)));
  ok('logged in: each answer type has the right kind of box', await pg.evaluate(() => { const f = document.querySelector('form[data-wb-form]'), g = n => f.querySelector('[name="q_' + n + '"]');
    return g('q000001').tagName === 'SELECT' && g('q000001').options.length === 4 && g('q000002').tagName === 'INPUT' && g('q000003').options.length === 6 && f.querySelectorAll('input[type=checkbox][name="q_q000004"]').length === 3 && f.querySelectorAll('input[type=radio][name="q_q000005"]').length === 2 && g('q000006').getAttribute('inputmode') === 'decimal' && g('q000007').tagName === 'TEXTAREA' && g('q000008').options.length === 11; }));
  ok('logged in: the note says the mentor sees the name and the answers', /mentor sees your name and your answers/.test(await pg.locator('form[data-wb-form] .af-note').innerText()));
  await pg.fill('form[data-wb-form] input[name=phone]', '01712345678'); await pg.selectOption('form[data-wb-form] select[name=district]', 'Rajshahi');
  await pg.click('form[data-wb-form] button[type=submit]'); await pg.waitForTimeout(400);
  ok('a required question left empty: explained with its number, nothing sent', S.posts.length === 0 && /Question 1: please answer/.test(await pg.locator('[data-wb-err]').innerText()), await pg.locator('[data-wb-err]').innerText());
  await pg.selectOption('[name="q_q000001"]', 'Class 10'); await pg.fill('[name="q_q000002"]', Array(21).fill('word').join(' ')); await pg.selectOption('[name="q_q000003"]', '4');
  await pg.click('form[data-wb-form] button[type=submit]'); await pg.waitForTimeout(400);
  ok('a short answer over 20 words: explained, nothing sent', S.posts.length === 0 && /Question 2: use 20 words at most/.test(await pg.locator('[data-wb-err]').innerText()));
  await pg.fill('[name="q_q000002"]', 'call 01812345678'); await pg.check('input[name="q_q000004"][value="Physics"]'); await pg.check('input[name="q_q000004"][value="Maths"]'); await pg.check('input[name="q_q000005"][value="yes"]'); await pg.fill('[name="q_q000006"]', '3.5');
  X.fail = { code: 'BAD_ANSWER', q: 'q000002', why: 'contact' };
  await pg.click('form[data-wb-form] button[type=submit]'); await pg.waitForTimeout(900);
  ok('the server refuses a phone number in an answer: explained with the question\'s number', S.posts.length === 1 && /Question 2: do not write a phone number/.test(await pg.locator('[data-wb-err]').innerText()), await pg.locator('[data-wb-err]').innerText());
  ok('…and everything that was typed is still in the form', await pg.evaluate(() => { const f = document.querySelector('form[data-wb-form]'); return f.elements.phone.value === '01712345678' && f.elements.district.value === 'Rajshahi' && f.querySelector('[name="q_q000001"]').value === 'Class 10' && f.querySelector('[name="q_q000002"]').value === 'call 01812345678' && f.querySelector('[name="q_q000003"]').value === '4' && f.querySelectorAll('input[name="q_q000004"]:checked').length === 2 && f.querySelector('input[name="q_q000005"]:checked').value === 'yes' && f.querySelector('[name="q_q000006"]').value === '3.5'; }));
  X.fail = null; await pg.fill('[name="q_q000002"]', 'Vectors and motion');
  await pg.click('form[data-wb-form] button[type=submit]'); await pg.waitForTimeout(900);
  const sent = S.posts[S.posts.length - 1];
  ok('good answers go with the registration', S.posts.length === 2 && sent.op === 'webreg' && sent.phone === '01712345678' && sent.answers.q000001 === 'Class 10' && sent.answers.q000002 === 'Vectors and motion' && sent.answers.q000003 === '4' && sent.answers.q000004.join() === 'Physics,Maths' && sent.answers.q000005 === 'yes' && sent.answers.q000006 === '3.5' && !('q000007' in sent.answers) && !('q000008' in sent.answers), sent);
  ok('…and the page says "You are registered"', /You are registered/.test(await pg.locator('[data-wb-act]').innerText()));
  await pg.click('[data-wb-open]'); await pg.waitForTimeout(400);
  ok('"Correct my details" brings the earlier answers back', await pg.evaluate(() => { const f = document.querySelector('form[data-wb-form]'); return !!f && f.querySelector('[name="q_q000001"]').value === 'Class 10' && f.querySelector('[name="q_q000002"]').value === 'Vectors and motion' && f.querySelectorAll('input[name="q_q000004"]:checked').length === 2; }));
  ok('logged in: no page errors', !errs.length, errs.slice(0, 3)); await ctx.close();

  /* ---- phone: the form fits ---- */
  S.mine = {};
  ({ pg, errs, ctx } = await open('student', null, P1, true, { width: 360, height: 760 }));
  ok('phone: the questions fit the screen (nothing wider than the page)', await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1 && Array.from(document.querySelectorAll('form[data-wb-form] [data-wbq]')).every(e => e.getBoundingClientRect().right <= window.innerWidth + 1)));
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT + '-form.png', fullPage: true });
  await ctx.close();

  /* ---- the mentor's form ---- */
  ({ pg, errs, ctx } = await open('teacher', null, '#t-webinars', true));
  await pg.click('[data-wbm-new]'); await pg.waitForTimeout(400);
  ok('mentor: the form has "Custom questions", empty at first, and says what may not be asked', await pg.locator('form[data-wbmf] [data-wbq]').count() === 1 && await pg.locator('[data-wbq-row]').count() === 0 && /Do not ask for a phone number/.test(await pg.locator('[data-wbq]').innerText()));
  await pg.fill('form[data-wbmf] input[name=title]', 'My new webinar'); await pg.fill('form[data-wbmf] input[name=date]', '2027-02-01');
  await pg.click('[data-wbq-add]'); await pg.click('[data-wbq-add]'); await pg.click('[data-wbq-add]');
  ok('mentor: "Add a question" adds numbered rows, and the title typed before is still there', await pg.locator('[data-wbq-row]').count() === 3 && (await pg.locator('[data-wbq-n]').allInnerTexts()).join() === 'Question 1,Question 2,Question 3' && await pg.inputValue('form[data-wbmf] input[name=title]') === 'My new webinar' && /3 \/ 10/.test(await pg.locator('[data-wbq-count]').innerText()));
  ok('mentor: eight answer types to choose from', await pg.locator('[data-wbq-row]').first().locator('[data-wbq-type] option').count() === 8);
  const row = i => pg.locator('[data-wbq-row]').nth(i);
  await row(0).locator('[data-wbq-text]').fill('Which class are you in?'); await row(0).locator('[data-wbq-type]').selectOption('choice');
  ok('mentor: choosing "Choose one" shows the options box; other types hide it', await row(0).locator('[data-wbq-optbox]').isVisible() && !(await row(1).locator('[data-wbq-optbox]').isVisible()));
  await row(0).locator('[data-wbq-opts]').fill('Class 9\n\n Class 10 \nSSC candidate'); await row(0).locator('[data-wbq-req]').check();
  await row(1).locator('[data-wbq-text]').fill('What do you want to learn?');
  await row(2).locator('[data-wbq-text]').fill('How confident are you?'); await row(2).locator('[data-wbq-type]').selectOption('scale10');
  await row(2).locator('[data-wbq-move="-1"]').click();
  ok('mentor: a question can be moved up; the numbers follow', await row(1).locator('[data-wbq-text]').inputValue() === 'How confident are you?' && (await pg.locator('[data-wbq-n]').allInnerTexts()).join() === 'Question 1,Question 2,Question 3');
  await row(2).locator('[data-wbq-del]').click();
  ok('mentor: a question can be removed', await pg.locator('[data-wbq-row]').count() === 2 && /2 \/ 10/.test(await pg.locator('[data-wbq-count]').innerText()));
  X.fail = { code: 'BAD_QUESTIONS', at: 1, why: 'text' };
  await pg.click('form[data-wbmf] button[type=submit]'); await pg.waitForTimeout(700);
  ok('mentor: a refused question is explained with its number, and the form keeps everything', /Question 2: write the question/.test(await pg.locator('form[data-wbmf] [data-wbmsg]').innerText()) && await pg.locator('[data-wbq-row]').count() === 2 && await row(0).locator('[data-wbq-text]').inputValue() === 'Which class are you in?');
  X.fail = null; await pg.click('form[data-wbmf] button[type=submit]'); await pg.waitForTimeout(900);
  const hs = S.host[S.host.length - 1];
  ok('mentor: the questions are sent with the webinar', hs.op === 'websave' && hs.questions.length === 2 && hs.questions[0].text === 'Which class are you in?' && hs.questions[0].type === 'choice' && hs.questions[0].required === true && hs.questions[0].options.join('|') === 'Class 9|Class 10|SSC candidate' && hs.questions[1].type === 'scale10' && hs.questions[1].required === false && !('options' in hs.questions[1]), hs.questions);
  await pg.click('[data-wbm-new]'); await pg.waitForTimeout(300);
  for (let i = 0; i < 12; i++) { if (await pg.locator('[data-wbq-add]').isDisabled()) break; await pg.click('[data-wbq-add]'); }
  ok('mentor: at most ten questions; then the button is off', await pg.locator('[data-wbq-row]').count() === 10 && await pg.locator('[data-wbq-add]').isDisabled());
  await pg.click('[data-wbm-cancel]'); await pg.waitForTimeout(300);
  ok('mentor: a waiting webinar shows its questions; editing it brings them back with their ids', /Custom questions \(2\)/.test(await pg.locator('[data-wbm="wb_' + PEN + '"]').innerText()) && await (async () => { await pg.click('[data-wbm-edit="wb_' + PEN + '"]'); await pg.waitForTimeout(400); return await pg.locator('[data-wbq-row]').count() === 2 && await row(0).getAttribute('data-qid') === 'q000001' && await row(0).locator('[data-wbq-type]').inputValue() === 'choice' && await row(0).locator('[data-wbq-opts]').inputValue() === 'Class 9\nClass 10\nSSC candidate' && await row(0).locator('[data-wbq-req]').isChecked(); })());
  await pg.click('[data-wbm-cancel]'); await pg.waitForTimeout(300);
  ok('mentor: an approved webinar has no Edit button (its questions are closed)', await pg.locator('[data-wbm="' + S.list[0].id + '"] [data-wbm-edit]').count() === 0);
  await pg.click('[data-wbm-open="' + S.list[0].id + '"]'); await pg.waitForTimeout(400);
  const det = await pg.locator('[data-wbm="' + S.list[0].id + '"] .wbp-det').innerText();
  ok('mentor: "Who registered" shows each name with the answers', /Sadia Islam/.test(det) && /Which class are you in\?\s*Class 10/.test(det) && /How confident are you in physics\?\s*4/.test(det) && /Physics, Maths/.test(det) && /Sakib Hasan/.test(det) && /Names and the answers to your questions are shown here/.test(det), det.slice(0, 400));
  ok('mentor: an answer is shown as text, never as markup', /Vectors <b>and<\/b> motion/.test(det) && await pg.locator('.wbp-det .wbq-ans b').count() === 0);
  ok('mentor: no phone number and no e-mail anywhere on the page', !/01[3-9]\d{8}|sadia@|sakib@/.test(await txt(pg)));
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT + '-mentor.png', fullPage: true });
  ok('mentor: no page errors', !errs.length, errs.slice(0, 3)); await ctx.close();

  /* ---- the admin ---- */
  ({ pg, errs, ctx } = await open('admin', 'super', '#a-webinars', true));
  ok('admin: a waiting webinar shows its questions before approving', /Custom questions \(2\)/.test(await pg.locator('[data-wbpend]').innerText()) && /Which class are you in\?/.test(await pg.locator('[data-wbpend]').innerText()) && /Class 9 \/ Class 10 \/ SSC candidate/.test(await pg.locator('[data-wbpend]').innerText()));
  await pg.click('[data-wba="regs"][data-id="' + S.list[0].id + '"]'); await pg.waitForTimeout(900);
  const tb = await pg.locator('.wbp-det').innerText();
  ok('admin: the list of registered people has an "Answers" column with each answer', /Answers/i.test(tb) && /Which class are you in\?\s*Class 10/.test(tb) && /01712345678/.test(tb) && /No answer/.test(tb), tb.slice(0, 400));
  const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('[data-wba="csv"]')]);
  const csvText = fs.readFileSync(await dl.path(), 'utf8');
  ok('admin: the download has one column per question', /"Link e-mailed at","Which class are you in\?","What do you want to learn\?","How confident are you in physics\?"/.test(csvText) && /"Rajshahi",.*"Class 10","Vectors, ""and"" motion","4"/.test(csvText), csvText.slice(0, 400));
  await pg.click('[data-wba="edit"][data-id="' + S.list[0].id + '"]'); await pg.waitForTimeout(500);
  ok('admin: editing an approved webinar shows its questions', await pg.locator('form[data-wbf] [data-wbq-row]').count() === 8);
  await pg.locator('form[data-wbf] [data-wbq-row]').nth(1).locator('[data-wbq-del]').click();
  await pg.click('form[data-wbf] button[type=submit]'); await pg.waitForTimeout(900);
  const as = S.admin[S.admin.length - 1];
  ok('admin: a question can be deleted after approval; the others keep their ids', as.op === 'save' && as.id === S.list[0].id && as.questions.length === 7 && as.questions[0].id === 'q000001' && as.questions[1].id === 'q000003', as.questions && as.questions.map(q => q.id));
  ok('admin: no page errors', !errs.length, errs.slice(0, 3)); await ctx.close();

  console.log(bad ? bad + ' failed' : 'all passed'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
