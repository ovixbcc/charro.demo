/* Affiliate managers in a real browser:
   - a manager's portal has two tabs, "Affiliate partner" and "Affiliate manager"; an ordinary partner has none;
   - the manager tab: link, code, QR, partners (name, phone, e-mail, status, figures, details), own commission, payments received;
   - a partner sees a "Your manager" card with picture, name, e-mail and phone;
   - a manager's link fills the "Manager code" box of the partner application, and the code is sent with it;
   - the admin's Affiliate partners page: sections Partners / Affiliate managers / Payments / Settings, the Edit panel
     (promote, put under a manager, manager rate), the managers list, paying partner and manager commission. */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.ico': 'image/x-icon', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const UID = '11111111-1111-4111-8111-111111111111';
const S = { manager: true, myManager: null, mgrQ: 0, affQ: [], sent: [], posts: [], det: [] };
const DASH = () => ({ ok: true, manager: S.manager, myManager: S.myManager, code: 'ABC2345', name: 'Mina Manager', rate: 5, minPayout: 200, payDays: 7, payMethod: 'bkash', payNumber: '01711111111', balance: { earned: 150, paid: 0, waiting: 0, available: 150 }, cannotAsk: '', payouts: [],
  visits: 12, buyers: 1, sales: 3000, commission: 150, students: [{ name: 'Sara Islam', at: '2026-12-17T10:00:00Z', bought: true }], earnings: [{ name: 'Sara Islam', product: 'Math course', amount: 3000, refunded: 0, rate: 5, commission: 150, at: '2026-12-18T10:00:00Z' }] });
const MGR = { ok: true, name: 'Mina Manager', mcode: 'MGABC234', mrate: 2.5, payMethod: 'bkash', payNumber: '01711111111',
  partners: [{ ref: 'CHT-A-1', name: 'Parvez One', phone: '01722222222', email: 'parvez@example.com', area: 'Bogura', status: 'approved', created: '2026-12-10T10:00:00Z', since: '2026-12-10T10:00:00Z', students: 4, buyers: 2, sales: 8000, commission: 400, mine: 200,
      earnings: [{ product: 'Physics batch', amount: 5000, refunded: 0, commission: 250, at: '2026-12-15T10:00:00Z' }, { product: 'ICT course', amount: 3000, refunded: 0, commission: 150, at: '2026-12-16T10:00:00Z' }], payouts: [{ amount: 300, status: 'paid', at: '2026-12-17T10:00:00Z', decidedAt: '2026-12-18T10:00:00Z' }] },
    { ref: 'CHT-A-2', name: 'Poly Two', phone: '01733333333', email: 'poly@example.com', area: 'Natore', status: 'pending', created: '2026-12-19T10:00:00Z', since: '2026-12-19T10:00:00Z', students: 0, buyers: 0, sales: 0, commission: 0, mine: 0, earnings: [], payouts: [] }],
  totals: { partners: 2, approved: 1, pending: 1, rejected: 0, active: 1, students: 4, buyers: 2, sales: 8000, partnerCommission: 400 }, balance: { earned: 200, paid: 120, waiting: 0, available: 80 },
  earnings: [{ partner: 'Parvez One', product: 'Physics batch', amount: 5000, refunded: 0, rate: 2.5, commission: 125, at: '2026-12-15T10:00:00Z' }, { partner: 'Parvez One', product: 'ICT course', amount: 3000, refunded: 0, rate: 2.5, commission: 75, at: '2026-12-16T10:00:00Z' }],
  payouts: [{ id: 'mpo1', amount: 120, status: 'paid', at: '2026-12-18T10:00:00Z', ref: 'BKASH 9A7XX', payMethod: 'bkash', payNumber: '01711111111' }] };
const prow = (id, name, o) => Object.assign({ id, ref: 'CHT-A-' + id, name, email: id + '@example.com', phone: '0171111111' + id.slice(-1), area: 'Rajshahi', payMethod: 'bkash', payNumber: '0181111111' + id.slice(-1), nid: '1234567890', avatar: '', files: ['nidFront', 'nidBack'], status: 'approved', reason: '', code: 'AAA234' + id.slice(-1).toUpperCase().replace(/[^2-9A-Z]/, '2'), rate: null, effRate: 5, created: '2026-12-10T10:00:00Z', decidedAt: '',
  manager: false, mcode: '', mrate: null, effMrate: 2.5, mgr: '', mgrName: '', mgrAt: '', visits: 3, students: 2, buyers: 1, sales: 2000, commission: 100, balance: { earned: 100, paid: 0, waiting: 0, available: 100 } }, o || {});
const ADM = { settings: { rate: 5, mrate: 2.5, minPayout: 200, payDays: 7 },
  rows: [prow('u1', 'Mina Manager', { manager: true, mcode: 'MGABC234', code: 'ABC2345', team: { partners: 2, approved: 1, pending: 1, active: 1, students: 4, sales: 8000, partnerCommission: 400 }, mbalance: { earned: 200, paid: 120, waiting: 0, available: 80 }, balance: { earned: 150, paid: 0, waiting: 0, available: 150 } }),
    prow('u2', 'Parvez One', { mgr: 'u1', mgrName: 'Mina Manager', balance: { earned: 400, paid: 300, waiting: 0, available: 100 } }), prow('u3', 'Free Partner', { balance: { earned: 90, paid: 0, waiting: 90, available: 0 } }), prow('u4', 'Waiting Person', { status: 'pending', code: '', balance: null, commission: 0 })],
  payouts: [{ id: 'po1', aff: 'u2', name: 'Parvez One', code: 'AAA2342', amount: 300, status: 'paid', at: '2026-12-17T10:00:00Z', decidedAt: '2026-12-18T10:00:00Z', payMethod: 'bkash', payNumber: '01811111112', ref: 'TX PARTNER 1', reason: '' },
    { id: 'po2', aff: 'u3', name: 'Free Partner', code: 'AAA2343', amount: 90, status: 'pending', at: '2026-12-19T10:00:00Z', decidedAt: '', payMethod: 'bkash', payNumber: '01811111113', ref: '', reason: '' }],
  owed: { earned: 740, paid: 300, waiting: 90, available: 350 }, mpayouts: [{ id: 'mpo1', mgr: 'u1', name: 'Mina Manager', amount: 120, status: 'paid', at: '2026-12-18T10:00:00Z', ref: 'BKASH 9A7XX', payMethod: 'bkash', payNumber: '01811111111' }], mowed: { earned: 200, paid: 120, waiting: 0, available: 80 },
  totals: { visits: 9, students: 6, buyers: 3, sales: 6000, commission: 300 } };
let ROLE = 'affiliate', LEVEL = null, AFFME = { aff: { status: 'approved', code: 'ABC2345' } };
const api = (u, rq, base) => {
  const post = rq.method() === 'POST' ? JSON.parse(rq.postData() || '{}') : {}, q = u.searchParams;
  if (u.pathname === '/api/me' && q.get('affdash')) return DASH();
  if (u.pathname === '/api/me' && q.get('affmgr')) { S.mgrQ++; return S.manager ? MGR : { ok: false, code: 'NOT_MANAGER', __s: 403 }; }
  if (u.pathname === '/api/me' && q.get('aff')) { S.affQ.push(u.search); return Object.assign({ ok: true, hasPhoto: true, name: 'New Person', phone: '01711111111', blocked: '', mgr: q.get('m') === 'MGABC234' ? { name: 'Mina Manager', area: 'Rajshahi' } : q.get('m') ? null : undefined }, AFFME); }
  if (u.pathname === '/api/forms' && post.type === 'affiliate') { S.sent.push(post); if (post.data.mcode && post.data.mcode !== 'MGABC234') return { ok: false, code: 'BAD_MGR_CODE', __s: 400 }; return { ok: true, ref: 'CHT-A-12345', uploads: post.files.map(f => ({ key: f.key, url: base + '/api/upload-' + f.key, mime: 'image/jpeg' })) }; }
  if (u.pathname === '/api/admin/affiliates' && rq.method() === 'GET' && q.get('detail')) { S.det.push(q.get('detail')); return { ok: true, partner: ADM.rows[0], asManager: Object.assign({}, MGR, { partners: MGR.partners.map((p, i) => Object.assign({ id: 'p' + i }, p)) }), balance: ADM.rows[0].balance, payouts: [], visits: 1, buyers: 1, sales: 1, commission: 1, students: [], earnings: [] }; }
  if (u.pathname === '/api/admin/affiliates' && rq.method() === 'GET') return Object.assign({ ok: true }, ADM);
  if (u.pathname === '/api/admin/affiliates') { S.posts.push(post);
    if (post.op === 'pay' && !(String(post.ref || '').length >= 3)) return { ok: false, code: 'REF_REQUIRED', __s: 400 };
    if (post.op === 'promote') { const r = ADM.rows.find(x => x.id === post.id); r.manager = post.on; r.mcode = post.on ? 'MGNEW234' : ''; }
    if (post.op === 'mgr') { const r = ADM.rows.find(x => x.id === post.id); r.mgr = post.mgr; r.mgrName = post.mgr ? ADM.rows.find(x => x.id === post.mgr).name : ''; }
    return { ok: true, row: {}, payment: {} }; }
  if (u.pathname.startsWith('/api/upload-')) return { ok: true };
  if (u.pathname === '/api/me' && !u.search) return { ok: true, id: UID, email: 'me@example.com', role: ROLE, level: LEVEL, name: 'Mina Manager', phone: '01711111111', joined: '2026-11-30T00:00:00Z', photo: '' };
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
      const a = api(u, rq, base); return rt.fulfill({ status: a.__s || 200, contentType: 'application/json', body: JSON.stringify(a) }); });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
    await pg.goto(base + (url[0] === '#' ? '/#home' : url)); await pg.waitForTimeout(700);
    if (signedIn) await pg.evaluate(async uid => { const A = window.CHAUTH; A.token = async () => 'tok'; A.settled = true; A.provisional = false; A.user = { id: uid, email: 'me@example.com', name: 'Mina Manager', phone: '01711111111', avatar: '' }; A._rid = null; A.orders = async () => []; await A.loadRole(); window.dispatchEvent(new Event('chauth')); }, UID);
    if (url[0] === '#') await pg.evaluate(h => { location.hash = h; }, url);
    await pg.waitForTimeout(2200);
    return { pg, errs, ctx };
  };
  const txt = async pg => pg.locator('#app').innerText();

  /* ---- a manager's portal ---- */
  let { pg, errs, ctx } = await open('affiliate', null, '#affiliate', true);
  let t = await txt(pg);
  ok('a manager\'s page has two tabs: Affiliate partner and Affiliate manager', await pg.locator('[data-af-tab]').count() === 2 && /Affiliate partner/.test(await pg.locator('[data-af-tab=partner]').innerText()) && /Affiliate manager/.test(await pg.locator('[data-af-tab=manager]').innerText()));
  ok('it opens on the partner tab with the partner\'s own figures, link and code', await pg.locator('[data-af-tab=partner]').getAttribute('aria-selected') === 'true' && /Sara Islam/.test(t) && /ABC2345/.test(t) && /Withdraw commission/.test(t) && S.mgrQ === 0, t.slice(0, 200));
  await pg.click('[data-af-tab=manager]'); await pg.waitForSelector('[data-af-mcode]', { timeout: 8000 }); await pg.waitForSelector('canvas[data-af-mqr][data-ready]', { timeout: 15000 });
  t = await txt(pg);
  ok('the manager tab shows the manager link and code', await pg.locator('[data-af-mlink]').inputValue() === base + '/?m=MGABC234#become-affiliate' && await pg.locator('[data-af-mcode]').innerText() === 'MGABC234', await pg.locator('[data-af-mlink]').inputValue());
  ok('…the totals: partners, active, students, sales, own commission, paid and still due', /Your partners\s*2/.test(t) && /1 approved · 1 waiting/.test(t) && /Partners' sales\s*৳8,000/.test(t) && /Your manager commission\s*৳200\s*2\.5%/.test(t) && /Paid to you\s*৳120/.test(t) && /Still due\s*৳80/.test(t), t.slice(0, 500));
  const r1 = await pg.locator('[data-af-prow]').nth(0).innerText(), r2 = await pg.locator('[data-af-prow]').nth(1).innerText();
  ok('…each partner with name, phone, e-mail, area, status and figures', /Parvez One/.test(r1) && /01722222222/.test(r1) && /parvez@example\.com/.test(r1) && /Bogura/.test(r1) && /Approved/.test(r1) && /৳8,000/.test(r1) && /৳400/.test(r1) && /৳200/.test(r1) && /Poly Two/.test(r2) && /Being checked/.test(r2), r1);
  ok('…a partner\'s details are closed until asked for', await pg.locator('[data-af-pd="0"]').isHidden());
  await pg.click('[data-af-pdet="0"]'); await pg.waitForTimeout(200);
  const dt = await pg.locator('[data-af-pd="0"]').innerText();
  ok('…Details opens that partner\'s earnings history and withdrawal history', await pg.locator('[data-af-pd="0"]').isVisible() && /Earnings history/.test(dt) && /Physics batch/.test(dt) && /৳5,000/.test(dt) && /Withdrawal history/.test(dt) && /৳300/.test(dt) && /Paid/.test(dt) && await pg.locator('[data-af-pd="1"]').isHidden(), dt);
  ok('…the manager\'s own commission, sale by sale, by partner', /Your manager commission[\s\S]*Parvez One[\s\S]*Physics batch[\s\S]*৳125/.test(t));
  ok('…the payments made to the manager: date, amount, where, reference', (x => /৳120/.test(x) && /bKash · 01711111111/.test(x) && /BKASH 9A7XX/.test(x) && /18 Dec 2026/.test(x))(await pg.locator('[data-af-mpaid]').innerText()), await pg.locator('[data-af-mpaid]').innerText());
  ok('…no withdraw button, no student names, no partner payout numbers in the manager tab', await pg.locator('[data-af-wd]').count() === 0 && !/Sara Islam/.test(t) && !/0181/.test(t));
  const qr = await pg.evaluate(() => { const c = document.querySelector('canvas[data-af-mqr]'); return { w: c.width, ready: c.hasAttribute('data-ready') }; });
  ok('…the manager QR is drawn', qr.ready && qr.w > 100, qr);
  const [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 15000 }), pg.click('[data-af-mqrdl]')]);
  ok('…and downloads as chaatro-manager-<code>.png', dl.suggestedFilename() === 'chaatro-manager-MGABC234.png', dl.suggestedFilename());
  await pg.waitForSelector('.af-ptbl', { timeout: 10000 });
  ok('the partners table fits its card at 1280 (no sideways scrolling inside it)', await pg.evaluate(() => { const w = document.querySelector('.af-ptbl').closest('.tbl-w'); return w.scrollWidth <= w.clientWidth + 1; }));
  if (process.env.SHOT_M) await pg.screenshot({ path: process.env.SHOT_M, fullPage: true });
  ok('the manager tab stays inside the page (no sideways scroll at 1280)', await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await pg.click('[data-af-tab=partner]'); await pg.waitForTimeout(900);
  ok('back on the partner tab the partner page is there again', /Sara Islam/.test(await txt(pg)) && await pg.locator('[data-af-wd]').count() === 1 && await pg.locator('[data-af-mcode]').count() === 0);
  ok('no page errors (manager)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();

  /* a phone */
  ({ pg, errs, ctx } = await open('affiliate', null, '#affiliate', true, { width: 390, height: 800 }));
  await pg.click('[data-af-tab=manager]'); await pg.waitForSelector('[data-af-mcode]', { timeout: 8000 });
  ok('phone: the two tabs fit and the page does not scroll sideways', await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1) && await pg.evaluate(() => Array.from(document.querySelectorAll('[data-af-tab]')).every(b => b.getBoundingClientRect().height >= 44)));
  await ctx.close();

  /* ---- an ordinary partner, under a manager ---- */
  S.manager = false; S.myManager = { name: 'Mina Manager', email: 'mina@example.com', phone: '01799999999', avatar: '' }; S.mgrQ = 0;
  ({ pg, errs, ctx } = await open('affiliate', null, '#affiliate', true));
  t = await pg.locator('[data-af-mymgr]').innerText();
  ok('an ordinary partner has no tabs and never asks for the manager page', await pg.locator('[data-af-tab]').count() === 0 && S.mgrQ === 0);
  ok('the partner sees "Your manager" with name, phone and e-mail', /Your manager/.test(t) && /Mina Manager/.test(t) && /01799999999/.test(t) && /mina@example\.com/.test(t), t);
  ok('…with no picture on the account, the first letter stands in', await pg.locator('[data-af-mymgr] .af-mgr-ini').innerText() === 'M');
  await ctx.close();
  S.myManager.avatar = base + '/img/logo.png';
  ({ pg, errs, ctx } = await open('affiliate', null, '#affiliate', true));
  ok('…with a picture, the picture is shown', await pg.locator('[data-af-mymgr] img.af-mgr-pic').count() === 1 && (await pg.locator('[data-af-mymgr] img').getAttribute('src')).endsWith('/img/logo.png'));
  ok('no page errors (partner)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();
  S.myManager = null;
  ({ pg, errs, ctx } = await open('affiliate', null, '#affiliate', true));
  ok('a partner with no manager sees no manager card', await pg.locator('[data-af-mymgr]').count() === 0); await ctx.close();

  /* ---- a manager's link: the application form ---- */
  AFFME = { aff: { status: 'none' } }; S.affQ = [];
  ({ pg, errs, ctx } = await open('student', null, '/?m=mgabc234', true));
  await pg.waitForSelector('form[data-af-form]', { timeout: 8000 });
  ok('a manager link opens the partner application', await pg.evaluate(() => location.hash) === '#become-affiliate');
  ok('…the "Manager code" box is filled and the manager is named', await pg.locator('input[name=mcode]').inputValue() === 'MGABC234' && /Your manager: Mina Manager \(Rajshahi\)/.test(await pg.locator('[data-af-mgrnote]').innerText()) && S.affQ.some(q => /m=MGABC234/.test(q)), [await pg.locator('[data-af-mgrnote]').innerText(), S.affQ]);
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64'), pic = n => ({ name: n, mimeType: 'image/png', buffer: PNG });
  const fill = async () => { await pg.fill('input[name=name]', 'New Person'); await pg.fill('input[name=phone]', '01712345678'); await pg.fill('input[name=area]', 'Pabna'); await pg.fill('input[name=payNumber]', '01712345678'); await pg.fill('input[name=nid]', '1234567890');
    await pg.setInputFiles('input[name=nidFront]', pic('f.png')); await pg.setInputFiles('input[name=nidBack]', pic('b.png')); await pg.check('input[name=agree]'); };
  await fill(); await pg.fill('input[name=mcode]', 'mgwrong1'); await pg.click('form[data-af-form] button[type=submit]'); await pg.waitForTimeout(900);
  ok('…a wrong code is explained and the form stays', /manager code is not right/i.test(await pg.locator('[data-af-err]').innerText()) && await pg.locator('form[data-af-form]').count() === 1, await pg.locator('[data-af-err]').innerText());
  await pg.fill('input[name=mcode]', 'mgabc234'); await pg.click('form[data-af-form] button[type=submit]'); await pg.waitForTimeout(1500);
  ok('…the right code is sent with the application (in capitals)', S.sent.length === 2 && S.sent[1].data.mcode === 'MGABC234' && /Application received/.test(await txt(pg)), S.sent.map(x => x.data.mcode));
  ok('no page errors (application)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();
  ({ pg, errs, ctx } = await open('student', null, '#become-affiliate', true));
  await pg.waitForSelector('form[data-af-form]', { timeout: 8000 });
  ok('without a manager link the box is empty and optional', await pg.locator('input[name=mcode]').inputValue() === '' && !(await pg.locator('input[name=mcode]').getAttribute('required')) && /leave it empty/i.test(await pg.locator('[data-af-mgrnote]').innerText()));
  await ctx.close();

  /* ---- the admin ---- */
  ({ pg, errs, ctx } = await open('admin', 'super', '#a-affiliates', true)); await pg.waitForTimeout(800);
  const views = await pg.locator('[data-afa=view]').allInnerTexts();
  ok('admin: four sections: Partners, Affiliate managers, Payments, Settings', views.length === 4 && /^Partners \(4\)/.test(views[0]) && /^Affiliate managers \(1\)/.test(views[1]) && /^Payments \(1\)/.test(views[2]) && /^Settings/.test(views[3]), views);
  await pg.click('[data-afa=tab][data-tab=approved]'); await pg.waitForTimeout(300);
  let row = await pg.locator('[data-afrow=u1]').innerText();
  ok('admin: a manager is marked in the partners list; a partner shows whose partner they are', /Affiliate manager/.test(row) && /Manager: Mina Manager/.test(await pg.locator('[data-afrow=u2]').innerText()) && !/Manager:/.test(await pg.locator('[data-afrow=u3]').innerText()), row.slice(0, 200));
  ok('admin: every approved partner has an Edit button; a waiting applicant has none', await pg.locator('[data-afa=edit]').count() === 3);
  await pg.click('[data-afa=edit][data-id=u3]'); await pg.waitForTimeout(300);
  let ed = await pg.locator('[data-afedit=u3]').innerText();
  ok('admin: Edit opens a panel with "Promote to affiliate manager" and the manager picker', /Promote to affiliate manager/.test(ed) && /Whose partner/.test(ed) && (await pg.locator('[data-aff=mgr][data-id=u3] option').allInnerTexts()).join('|') === 'No manager|Mina Manager (MGABC234)', ed);
  await pg.selectOption('[data-aff=mgr][data-id=u3]', 'u1'); await pg.click('[data-afa=mgrsave][data-id=u3]'); await pg.waitForTimeout(1200);
  ok('admin: putting a partner under a manager is sent, and the row then names the manager', S.posts.some(p => p.op === 'mgr' && p.id === 'u3' && p.mgr === 'u1') && /Manager: Mina Manager/.test(await pg.locator('[data-afrow=u3]').innerText()), S.posts);
  await pg.click('[data-afa=promote][data-id=u3]'); await pg.waitForTimeout(1200);
  ok('admin: Promote is sent for that partner', S.posts.some(p => p.op === 'promote' && p.id === 'u3' && p.on === true), S.posts);
  ed = await pg.locator('[data-afedit=u3]').innerText();
  ok('admin: the panel then shows the manager code, the rate box and the way back', /MGNEW234/.test(ed) && await pg.locator('[data-aff=mrate][data-id=u3]').count() === 1 && /Make an ordinary partner again/.test(ed) && /cannot be put under another manager/.test(ed), ed);
  await pg.fill('[data-aff=mrate][data-id=u3]', '3'); await pg.click('[data-afa=mrate][data-id=u3]'); await pg.waitForTimeout(1000);
  ok('admin: a manager\'s own commission is sent', S.posts.some(p => p.op === 'mrate' && p.id === 'u3' && String(p.rate) === '3'));
  await pg.click('[data-afa=demote][data-id=u3]'); await pg.waitForTimeout(300);
  ok('admin: taking it back asks to press again first', !S.posts.some(p => p.op === 'promote' && p.on === false) && /Press again/.test(await pg.locator('[data-afa=demote][data-id=u3]').innerText()));
  await pg.click('[data-afa=demote][data-id=u3]'); await pg.waitForTimeout(1200);
  ok('admin: the second press makes them an ordinary partner again', S.posts.some(p => p.op === 'promote' && p.id === 'u3' && p.on === false));

  if (process.env.SHOT_E) await pg.screenshot({ path: process.env.SHOT_E, fullPage: true });
  await pg.click('[data-afa=view][data-view=managers]'); await pg.waitForTimeout(400);
  t = await txt(pg);
  ok('admin: Affiliate managers lists each manager with code, partners, sales, commission, paid and owed', await pg.locator('[data-afmrow]').count() === 1 && (x => /Mina Manager/.test(x) && /MGABC234/.test(x) && /2\.5%/.test(x) && /1 approved · 1 waiting · 1 active/.test(x) && /৳8,000/.test(x) && /৳200/.test(x) && /Paid: ৳120/.test(x) && /Owed: ৳80/.test(x))(await pg.locator('[data-afmrow=u1]').innerText()), await pg.locator('[data-afmrow=u1]').innerText());
  ok('admin: …and no partner rows or settings in this section', await pg.locator('[data-afrow]').count() === 0 && await pg.locator('[data-aff=srate]').count() === 0);
  await pg.click('[data-afa=mdetail][data-id=u1]'); await pg.waitForSelector('canvas[data-afk=mqr][data-ready]', { timeout: 15000 });
  const md = await pg.locator('[data-afmrow=u1] .af-det').innerText();
  ok('admin: a manager\'s details: link, code, partners with contact, commission history', S.det.includes('u1') && await pg.locator('[data-afmrow=u1] .af-mkit input').inputValue() === base + '/?m=MGABC234#become-affiliate' && /Parvez One/.test(md) && /01722222222/.test(md) && /Poly Two/.test(md) && /Physics batch/.test(md) && /৳125/.test(md), md.slice(0, 300));
  const [d2] = await Promise.all([pg.waitForEvent('download', { timeout: 15000 }), pg.click('[data-afa=mqr]')]);
  ok('admin: the manager QR downloads', d2.suggestedFilename() === 'chaatro-manager-qr-MGABC234.png', d2.suggestedFilename());

  await pg.click('[data-afa=view][data-view=payments]'); await pg.waitForTimeout(400);
  t = await txt(pg);
  ok('admin: Payments shows partner commission and manager commission together, with where to send', /Partner commission/.test(t) && /Manager commission/.test(t) && /Owed to partners\s*৳440/.test(t) && /Owed to managers\s*৳80/.test(t) && /01811111111/.test(t) && /Withdrawal requests \(1\)/.test(t), t.slice(0, 500));
  ok('admin: the payment history has both kinds', (x => /TX PARTNER 1/.test(x) && /BKASH 9A7XX/.test(x))(t));
  ok('admin: a partner with a waiting request has no Pay button; the others owed money have one', await pg.locator('[data-afa=payopen]').count() === 3 && await pg.locator('[data-afa=payopen][data-key="partner:u3"]').count() === 0 && await pg.locator('[data-afa=payopen][data-key="manager:u1"]').count() === 1);
  await pg.click('[data-afa=payopen][data-key="manager:u1"]'); await pg.waitForTimeout(300);
  ok('admin: Pay opens the amount (what is owed) and a reference box', await pg.locator('[data-aff=pamt]').inputValue() === '80' && await pg.locator('[data-aff=pref]').count() === 1);
  await pg.click('[data-afa=paysend]'); await pg.waitForTimeout(900);
  ok('admin: without a reference the payment is refused with a reason', /transfer reference/i.test(await txt(pg)) && await pg.locator('[data-aff=pref]').count() === 1);
  await pg.fill('[data-aff=pamt]', '50'); await pg.fill('[data-aff=pref]', 'BKASH TRX 77'); await pg.click('[data-afa=paysend]'); await pg.waitForTimeout(1200);
  ok('admin: a manager payment is sent with kind, person, amount and reference', S.posts.some(p => p.op === 'pay' && p.kind === 'manager' && p.id === 'u1' && String(p.amount) === '50' && p.ref === 'BKASH TRX 77'), S.posts.filter(p => p.op === 'pay'));
  await pg.click('[data-afa=payopen][data-key="partner:u2"]'); await pg.waitForTimeout(300);
  await pg.fill('[data-aff=pref]', 'NAGAD 123'); await pg.click('[data-afa=paysend]'); await pg.waitForTimeout(1200);
  ok('admin: a partner payment is sent as partner commission', S.posts.some(p => p.op === 'pay' && p.kind === 'partner' && p.id === 'u2' && String(p.amount) === '100' && p.ref === 'NAGAD 123'), S.posts.filter(p => p.op === 'pay'));
  await pg.click('[data-afa=view][data-view=settings]'); await pg.waitForTimeout(300);
  ok('admin: Settings has the default manager commission (2.5)', await pg.locator('[data-aff=smrate]').inputValue() === '2.5');
  await pg.fill('[data-aff=smrate]', '3'); await pg.click('[data-afa=settings]'); await pg.waitForTimeout(900);
  ok('admin: …and it is saved with the other settings', S.posts.some(p => p.op === 'settings' && String(p.mrate) === '3' && String(p.rate) === '5'));
  ok('admin: no sideways scroll in any section', await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  if (process.env.SHOT) { await pg.click('[data-afa=view][data-view=payments]'); await pg.waitForTimeout(300); await pg.screenshot({ path: process.env.SHOT, fullPage: true }); }
  ok('no page errors (admin)', !errs.length, [...new Set(errs)].slice(0, 3)); await ctx.close();

  console.log(bad ? bad + ' failed' : 'all passed'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
