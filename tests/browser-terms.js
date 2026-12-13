/* Real-browser check of the new by-student payment term: an admin makes a group with it, and what is saved on the server is complete. */
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || require('path').join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.ico': 'image/x-icon', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const UID = '11111111-1111-4111-8111-111111111111';
const tid = 't1';
const mkCourse = (i, o) => Object.assign({ id: 'c' + i, teacher: tid, state: 'live', subject: 'math', program: 'ssc', kind: 'regular', medium: 'em', formats: ['group', 'one'], base: 3000, months: 3, cpw: 2, weeks: 12, start: '2027-01-10', seats: 7, days: ['sat', 'mon', 'wed'], time: { bn: '৭টা', en: '7:00 PM' },
  title: { bn: 'এইচএসসি আইসিটি সম্পূর্ণ কোর্স ' + i, en: "What's new on AI — a very long course title for testing " + i }, short: { bn: 'বিবরণ বিবরণ', en: 'A longer course summary that goes on for a while so we can see wrapping.' },
  rating: 4.6, reviews: 3, enrolled: 7, featured: i < 3, thumb: '', topics: ['Topic one', 'Topic two'],
  plans: { group: [{ key: 'full', m: 0, actual: 3000, disc: 2700 }, { key: 'month', m: 1, actual: 1000, disc: 900 }], one: [{ key: 'full', m: 0, actual: 6000, disc: 5400 }] } }, o || {});
const SECS = [{ id: 'c1', no: 1, days: ['sat', 'mon'], time: { bn: '৭টা', en: '7:00 PM' }, slots: null, start: '2027-01-10', cap: 7, left: 5, full: false }, { id: 'c1_s2', no: 2, days: ['tue', 'thu'], time: { bn: '৮টা', en: '8:30 PM' }, slots: null, start: '2027-01-12', cap: 7, left: 0, full: true }, { id: 'c1_s3', no: 3, days: ['fri'], time: { bn: '৯টা', en: '9:00 AM' }, slots: null, start: '2027-01-15', cap: 7, left: 7, full: false }];
const CAT = { ok: true, sections: [mkCourse(1, { id: 'c1_s2', parent: 'c1', secNo: 2, days: ['tue', 'thu'] })], courses: [1, 2, 3, 4].map(i => mkCourse(i, i === 1 ? { secs: SECS } : {})), teachers: [{ id: tid, n: { bn: 'মাহমুদুল হাসান', en: 'Mahmudul Hasan' }, inst: { bn: 'ঢাকা বিশ্ববিদ্যালয়', en: 'University of Dhaka' }, inst2: { bn: 'রাজশাহী কলেজ', en: 'Rajshahi College' }, dept: { bn: 'হিসাববিজ্ঞান', en: 'Accounting and Information Systems' }, yr: { bn: '', en: '' }, subs: ['math'], exp: 9, bio: { bn: 'মাহমুদুল হাসান University of Dhaka-এ Accounting and Information Systems বিভাগে পড়ছেন এবং ৯ বছর ধরে পড়াচ্ছেন।', en: 'bio' }, rating: 4.6, reviews: 3, students: 7, badges: ['id', 'edu', 'cv'], feat: {}, certs: [], co: [], web: { tagline: 'Tagline', edu: [{ t: 'BSc', o: 'Dhaka University', y: '2014', d: 'CGPA' }], special: ['A', 'B'], interests: ['x'], hobbies: ['y'] } }], bundles: [], programs: [], ctypes: [], subjects: [], coupons: [], mine: { courses: [], teachers: [] } };
let ROLE = 'visitor';
const me = () => ({ ok: true, id: UID, email: 'stu@example.com', role: ROLE, level: ROLE === 'admin' ? 'super' : null, name: 'Test User With A Long Name', phone: '01711111111', joined: '2026-11-30T00:00:00Z', photo: '', guardianName: '', guardianPhone: '' });
const answer = u => {
  if (/^\/api\/catalog\?coupon/.test(u)) return { ok: true, valid: false };
  if (/^\/api\/catalog/.test(u)) return CAT;
  if (/^\/api\/me$/.test(u) || /^\/api\/me\?$/.test(u)) return me();
  if (/^\/api\/public\?reviews/.test(u)) return { ok: true, reviews: [{ rating: 5, text: 'স্যার খুব সুন্দর বোঝান', name: 'Rahim', course: 'c1', teacher: tid, date: '2026-11-28' }] };
  if (/^\/api\/public\?blogs/.test(u)) return { ok: true, blogs: [{ id: 'pub1', date: '2026-11-20', title: 'Published one with a title that is rather long', topic: 'Topic', cat: 'exam', cover: '', author: 'Rahim', by: 's', blocks: [{ h: 'H', sub: '', p: 'Para one', img: '' }] }] };
  if (/^\/api\/public/.test(u)) return { ok: true, site: [], holidays: [] };
  if (/^\/api\/me\?view=courses/.test(u)) return { ok: true, courses: [{ cid: 'c1', title: 'Math course', titleBn: 'গণিত কোর্স', titleEn: 'Math course', teacher: 'Mr T', teacherInst: 'Dhaka University', fmt: 'group', plan: 'full', kind: 'course', days: ['sat', 'mon'], time: { bn: '৭টা', en: '7:00 PM' }, at: '2026-11-01T00:00:00Z', thumb: '', medium: 'em', subject: 'math', program: 'ssc', courseKind: 'regular', weeks: 12, cpw: 2, off: false, sub: null }] };
  if (/^\/api\/me\?sessions/.test(u)) return { ok: true, sessions: [] };
  if (/^\/api\/teacher/.test(u)) return ROLE === 'teacher' ? { ok: true, teacher: { id: UID, name: 'T' }, stats: { courses: 1, liveCourses: 1, students: 7, enrollments: 8, sales: 31500, salesMonth: 9000, orders: 9, sharePct: 30, earned: 22050, company: 9450, paid: 10000, due: 12050, requested: 0, perCourse: [{ cid: 'c1', title: { bn: 'গণিত', en: 'Math' }, state: 'live', students: 6, sales: 27000, earned: 18900, company: 8100 }], payments: [], atRisk: [] }, requests: [], courses: [{ id: 'c1', title: { bn: 'গণিত', en: 'Math' }, state: 'live', days: ['sat'], time: '7:00 PM', start: '2026-12-01', weeks: 12, enrolled: 6 }], web: {}, profile: {}, coupons: [], payout: {}, payoutReqs: [], payouts: [], notices: [], tickets: [], refcode: 'X', refBalance: 0 } : { ok: false, code: 'FORBIDDEN', __s: 403 };
  if (/^\/api\/admin\//.test(u)) return { ok: true, page: 1, size: 20, total: 0, rows: [], applications: { total: 0, rows: [] }, teachers: { total: 0, rows: [] }, students: [], orders: [], sessions: [], reviews: [], summary: {}, range: { from: '2026-11-01', to: '2026-12-01', span: 30 }, money: { recent: [] }, courses: { total: 0, rows: [] } };
  return { ok: true };
};



const MID = '00000000-0000-4000-8000-0000000000a1';
const STORE = {};
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  let bad = 0; const ok = (name, cond, extra) => { if (cond) console.log('PASS', name); else { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
  ROLE = 'admin';
  const { check } = require(path.join(ROOT, 'api/admin/_collections.js'));
  const ctx = await br.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.route('**/*', async rt => { const rq = rt.request(), u = new URL(rq.url()); if (u.hostname !== '127.0.0.1') return rt.abort(); if (u.pathname.startsWith('/api/')) {
    let a;
    if (u.pathname === '/api/admin/data') { if (rq.method() === 'POST') { const post = JSON.parse(rq.postData() || '{}'), done = []; (post.ops || []).forEach(o => { const col = STORE[o.c] || (STORE[o.c] = {}); if (o.op === 'delete') delete col[o.id]; else { col[o.id] = { data: o.data, version: ((col[o.id] || {}).version || 0) + 1 }; done.push({ c: o.c, id: o.id, version: col[o.id].version }); } }); a = { ok: true, done }; }
      else { const c = u.searchParams.get('c'); a = { ok: true, rows: Object.keys(STORE[c] || {}).map(id => ({ id, data: STORE[c][id].data, version: STORE[c][id].version })), next: null }; } }
    else if (u.pathname === '/api/admin/account') a = { ok: true, id: MID, role: 'teacher', phone: '', photo: '' };
    else if (u.pathname === '/api/admin/teachers') a = { ok: true, teachers: { total: 1, rows: [{ id: MID, sid: 20001, name: 'Mr T', email: 't@example.com', phone: '', joined: '2026-11-01' }] }, applications: { total: 0, rows: [] } };
    else a = answer(u.pathname + u.search);
    return rt.fulfill({ status: a.__s || 200, contentType: 'application/json', body: JSON.stringify(a) }); } return rt.continue(); });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
  await pg.goto(base + '/#home'); await pg.waitForTimeout(600);
  await pg.evaluate(async uid => { const A = window.CHAUTH; A.token = async () => 'tok'; A.settled = true; A.provisional = false; A.user = { id: uid, email: 'adm@example.com', name: 'Admin', avatar: '' }; A._rid = null; A.orders = async () => []; await A.loadRole(); window.dispatchEvent(new Event('chauth')); }, UID);
  await pg.evaluate(() => { location.hash = '#a-teachers'; }); await pg.waitForTimeout(2500);
  await pg.evaluate(() => { PX.S.tab.tg = 'groups'; PX.refresh(); }); await pg.waitForTimeout(500);
  await pg.click('[data-pa="tgform"]'); await pg.waitForTimeout(500);
  await pg.fill('#pmodal [name="name"]', 'New students first');
  await pg.selectOption('#pmodal [name="kind"]', 'stu'); await pg.waitForTimeout(200);
  ok('choosing "By student" shows its four fields and hides the others', await pg.evaluate(() => { const f = document.querySelector('#pmodal form'); const vis = k => !f.querySelector('.tg-opt[data-k="' + k + '"]').hidden; return vis('stu') && !vis('pct') && !vis('tier') && !!f.querySelector('[name="from"]'); }));
  await pg.selectOption('#pmodal [name="fMode"]', 'amt'); await pg.fill('#pmodal [name="fVal"]', '500');
  await pg.selectOption('#pmodal [name="nMode"]', 'pct'); await pg.fill('#pmodal [name="nVal"]', '85');
  await pg.fill('#pmodal [name="from"]', '2026-12-15');
  await pg.evaluate(id => { const c = [...document.querySelectorAll('#pmodal input[name="mem"]')].find(x => x.value === id); if (c) c.checked = true; }, MID);
  await pg.click('#pmodal form[data-pf="tgroup"] button.btn-p');
  try { await pg.waitForSelector('#pconfirm [data-cf="ok"]', { timeout: 1500 }); const ta = await pg.$('#pconfirm textarea'); if (ta) await ta.fill('new term'); await pg.click('#pconfirm [data-cf="ok"]'); } catch (e) {}
  await pg.waitForTimeout(2500);
  const g = Object.values(STORE.teacher_groups || {}).map(x => x.data)[0];
  ok('the group is saved on the server with the whole term', g && g.kind === 'stu' && g.fMode === 'amt' && g.fVal === 500 && g.nMode === 'pct' && g.nVal === 85 && g.from === '2026-12-15' && g.members.join() === MID, g);
  let valid = false; try { const r = check('teacher_groups', g); valid = r === true || r == null || (r && r.ok !== false && !r.error) ? true : r; } catch (e) { valid = String(e.message || e.code || e); }
  let junk = true; try { const r = check('teacher_groups', Object.assign({}, g, { fMode: 'weird' })); junk = !(r === true || r == null || (r && r.ok !== false && !r.error)); } catch (e) { junk = true; }
  ok('the server check refuses a wrong value', junk === true, junk);
  ok('what the panel saves passes the server check', valid === true, valid);
  ok('the list describes the term in words', await pg.evaluate(() => /first course/.test(document.querySelector('#app').innerText) && /৳\s?500|500/.test(document.querySelector('#app').innerText) && /85%/.test(document.querySelector('#app').innerText)));
  await pg.click('[data-pa="tgform"]'); await pg.waitForTimeout(400);
  await pg.fill('#pmodal [name="name"]', 'Too much'); await pg.selectOption('#pmodal [name="kind"]', 'stu'); await pg.fill('#pmodal [name="fVal"]', '140'); await pg.click('#pmodal form[data-pf="tgroup"] button.btn-p'); await pg.waitForTimeout(400);
  ok('a share above 100% is refused', Object.keys(STORE.teacher_groups || {}).length === 1 && /100/.test(await pg.evaluate(() => (document.querySelector('#tg-err') || {}).textContent || '')));
  ok('no page errors', !errs.length, [...new Set(errs)].slice(0, 3));
  console.log(bad ? bad + ' failed' : 'all passed'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
