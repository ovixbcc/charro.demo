/* Loads the real site (index.html + every script) in a headless DOM, signs in a fake user, answers the API calls
   with canned data, opens every page of a portal and reports anything that throws. */
const { JSDOM, VirtualConsole } = require('jsdom'); const fs = require('fs'), path = require('path');
const ROOT = require('path').join(__dirname, '..');
const mode = process.argv[2] || process.env.TEST_MODE || 'student';       // student | pending | teacher
const errors = [];
const vc = new VirtualConsole(); vc.on('jsdomError', e => errors.push('PAGE ERROR: ' + (e.detail && e.detail.message || e.message))); vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ').slice(0, 200)));
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/<script[^>]*src="https?:[^"]*"[^>]*><\/script>/g, '');
const dom = new JSDOM(html.replace(/<script[^>]*src="[^"]*"[^>]*><\/script>/g, ''), { url: 'https://staging.chaatro.com/#home', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc });
const w = dom.window; w.addEventListener('error', e => errors.push('SCRIPT ' + (w.__cur||'') + ': ' + e.message));
w.scrollTo = () => {}; w.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
/* jsdom leaves out a few things every real browser has; the site is allowed to rely on them */
if (!w.TextEncoder) { const u = require('util'); w.TextEncoder = u.TextEncoder; w.TextDecoder = u.TextDecoder; }
if (!w.structuredClone) w.structuredClone = o => JSON.parse(JSON.stringify(o));
const UID = '11111111-1111-4111-8111-111111111111';
const role = process.env.ROLE || (mode === 'teacher' ? 'teacher' : 'student'); const PHONE = mode === 'nophone' ? '' : '01711111111';
/* MANYCOURSES=<n> builds a catalogue of n live courses by one teacher, for the home grid checks */
const MANY = +(process.env.MANYCOURSES || 0);
const manyCat = n => {
  const tid = '11111111-1111-4111-8111-111111111111';
  return {
    courses: Array.from({ length: n }, (_, i) => ({
      id: 'mc' + (i + 1), teacher: tid, state: 'live', subject: 'math', program: 'ssc', kind: 'regular',
      medium: 'em', formats: ['group'], base: 3000, months: 3, cpw: 2, weeks: 12, start: '2027-01-10',
      seats: 7, days: ['sat'], time: { bn: '৭টা', en: '7:00 PM' },
      title: { bn: 'কোর্স ' + (i + 1), en: 'Course ' + (i + 1) }, short: { bn: 'বিবরণ', en: 'About' },
      rating: 5, reviews: 2, enrolled: 3, featured: false, thumb: '', topics: [],
      plans: { group: [{ key: 'full', m: 0, actual: 3000, disc: 2700 }] } })),
    teachers: [{ id: tid, n: { bn: 'করিম', en: 'Karim' }, inst: { bn: 'ঢাবি', en: 'BUET' }, inst2: { bn: '', en: '' },
      dept: { bn: 'সিএসই', en: 'CSE' }, yr: { bn: '', en: '' }, subs: ['math'], exp: 3,
      bio: { bn: 'বিবরণ', en: 'bio' }, rating: 5, reviews: 2, students: 10, badges: [], feat: {}, certs: [], co: [], web: {} }],
  };
};

const API = {
  '/api/config': { ok: false },
  '/api/public': { ok: true, site: [], holidays: (() => { const t = new Date(Date.now() + 6 * 3600000); const d = n => { const x = new Date(t); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }; const m = t.toISOString().slice(0, 8); return [{ id: 'h1', name: 'Victory Day', date: m + '16' }, { id: 'h2', name: 'ঈদুল ফিতর', date: m + '17' }]; })() },
  '/api/catalog?coupon': { ok: true, valid: true, code: 'SAVE10', type: 'pct', v: 10, bn: '১০% ছাড়', en: '10% off' },
  '/api/catalog': { ok: true, courses: MANY ? manyCat(MANY).courses : (process.env.CAT ? JSON.parse(process.env.CAT).courses : []), teachers: MANY ? manyCat(MANY).teachers : (process.env.CAT ? JSON.parse(process.env.CAT).teachers : []), bundles: [], programs: [], ctypes: [], subjects: [], coupons: [], mine: { courses: [], teachers: [] } },
  '/api/me': { ok: true, id: UID, email: 'stu@example.com', role, level: role === 'admin' ? (process.env.LEVEL || 'super') : null, name: 'Test User', phone: PHONE, joined: '2026-11-30T00:00:00Z', photo: '', guardianName: '', guardianPhone: '', teacherPending: mode === 'pending', teacherStatus: mode === 'pending' ? 'pending' : null, bought: process.env.BOUGHT === '1' },
  '/api/me?inbox=tickets': { ok: true, tickets: [{ id: 'tk1', subject: 'Help', cat: 'Other', status: 'open', date: '2026-11-30', msgs: [{ from: 'u', text: 'hi', at: '2026-11-30 10:00' }] }] },
  '/api/me?inbox=refcode': { ok: true, refcode: 'CHT-ABCDE' }, '/api/me?inbox=wallet': { ok: true, wallet: +(process.env.WALLET || 0), earned: 0, spent: 0, paidout: 0 },
  '/api/me?sessions': (() => { const td = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10); const ad = n => { const t = new Date(td + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
    const mk = (id, date, o) => Object.assign({ id, course_id: 'c1', title: '', date, start_time: '19:00', duration_min: 60, status: 'scheduled', join_source: 'manual', reviewed: false, needsReview: false, locked: false, canJoin: false, today: date === td, hasLink: true, opensAt: '', join_url: null, payLocked: process.env.SUBDUE === '1' }, o || {});
    return { ok: true, sessions: [mk('s0', ad(-3), { reviewed: true, ended: true, attended: true }), mk('sa', ad(-1), { needsReview: true, ended: true }), mk('s1', td, { opensAt: '18:55' }), mk('s2', ad(2)), mk('s3', ad(4), { hasLink: false }), mk('s4', ad(7)), mk('s5', td, { course_id: 'c2', canJoin: true, join_url: 'https://zoom.us/j/9', start_time: '10:00' })] }; })(),
  '/api/me?view=courses': { ok: true, courses: [{ cid: 'c1', title: 'Math course', titleBn: 'গণিত কোর্স', titleEn: 'Math course', teacher: 'Mr T', teacherInst: 'Dhaka University', fmt: 'group', plan: 'full', kind: 'course', days: ['sat','mon'], time: { bn: '৭টা', en: '7:00 PM' }, at: '2026-11-01T00:00:00Z', thumb: 'data:image/png;base64,AAAA', medium: 'em', subject: 'math', program: 'ssc', courseKind: 'regular', weeks: 12, cpw: 2, off: false, sub: process.env.SUBDUE === '1' ? { m: 1, total: 12, paid: 1, amount: 500, nextDue: '2026-02-10', graceTo: '', daysLate: 125, done: false, overdue: true, blocked: false, locked: true } : null }, { cid: 'c2', title: 'No thumb', titleBn: '', titleEn: 'No thumb', teacher: '', fmt: 'one', plan: 'full', kind: 'course', days: [], time: '', at: '2026-11-02T00:00:00Z', thumb: '', medium: '', subject: 'other', subjectOther: 'Statistics', program: 'skill', courseKind: 'crash', off: true, sub: process.env.SUBDUE === '1' ? { m: 1, total: 6, paid: 3, amount: 900, nextDue: '2099-01-05', graceTo: '', daysLate: 0, done: false, overdue: false, blocked: false, locked: false } : null }] },
  '/api/me?view=payments': { ok: true, payments: [{ ref: 'CHT-1', product: 'Math', amount: 4500, currency: 'BDT', status: 'SUCCESS', gateway: 'EPS', at: '2026-11-01T00:00:00Z', kind: 'course' }] },
  '/api/me?view=policies': { ok: true, policies: [{ title: 'Refund', body: 'text', date: '2026-11-01' }] },
  '/api/me?view=application': { ok: true, application: { ref: 'CHT-T-777', name: 'Test User', phone: '01711111111', email: 'stu@example.com', district: 'ঢাকা', institution: 'Dhaka University · Notre Dame College', dept: 'CSE', status: 'student', year: '3rd', subjects: ['math','other'], subjectsOther: 'Statistics', programs: ['jsc','skill'], formats: ['group'], versions: ['bangla','em'], experience: 2, video: '', bio: 'A long enough biography text for the test.', review: 'pending', at: '2026-11-30T10:00:00Z', files: [{ key: 'cv', name: 'my-cv.pdf', size: 1000 }, { key: 'photo', name: 'me.jpg', size: 900 }] } },
  '/api/me?view=blogs': { ok: true, blogs: [{ id: 'brx1', by: 's', uid: UID, author: 'Test User', status: 'rejected', note: 'Too short', date: '2026-11-28', title: 'My first post', topic: 'Study tips', cat: 'study', cover: '', blocks: [{ h: 'A', sub: '', p: 'Text', img: '' }] }] },
  '/api/public?reviews': { ok: true, reviews: [{ rating: 5, text: 'স্যার খুব সুন্দর বোঝান, এখন অঙ্ক ভালো লাগে।', name: 'Rahim', course: 'zz1', teacher: 'tz', date: '2026-11-28' }, { rating: 4, text: 'Classes are well organised and the mentor is patient.', name: 'Karima', course: 'zz1', teacher: 'tz', date: '2026-11-27' }] },
  '/api/public?blogs': process.env.BLOGS ? { ok: true, blogs: JSON.parse(process.env.BLOGS) } : { ok: true, blogs: [{ id: 'pub1', date: '2026-11-20', title: 'Published one', topic: 'Topic', cat: 'exam', cover: '', author: 'Rahim', by: 's', blocks: [{ h: 'H', sub: '', p: 'Para one', img: '' }] }] },
  '/api/me?view=notices': { ok: true, notices: [{ cid: 'c1', title: 'Notice', body: 'b', date: '2026-11-02' }] },
  '/api/teacher': mode === 'teacher' ? { ok: true, teacher: { id: UID, name: 'Test User' }, stats: { courses: 2, liveCourses: 1, students: 7, enrollments: 8, sales: 31500, salesMonth: 9000, orders: 9, sharePct: 30, shareFrom: 'teacher', earned: 22050, company: 9450, paid: 10000, due: 12050, requested: 5000,
    perCourse: [{ cid: 'c1', title: { bn: 'গণিত', en: 'Math' }, state: 'live', students: 6, sales: 27000, earned: 18900, company: 8100 },
                { cid: 'c2', title: 'Physics', state: 'off', students: 2, sales: 4500, earned: 3150, company: 1350 }],
    payments: [{ at: '2026-11-20', cid: 'c1', course: { bn: 'গণিত', en: 'Math' }, name: 'Arif', fmt: 'one', plan: 'full', amount: 5000, ref: 'O1' },
               { at: '2026-11-18', cid: 'c1', course: { bn: 'গণিত', en: 'Math' }, name: 'Mitu', fmt: 'group', plan: 'month', amount: 500, ref: 'O2' }],
    atRisk: [{ name: 'Mitu', cid: 'c1', course: { bn: 'গণিত', en: 'Math' }, paid: 1, total: 12, amount: 500, nextDue: '2026-02-10', graceTo: '', daysLate: 125, locked: true, blocked: false },
             { name: 'Rakib', cid: 'c2', course: 'Physics', paid: 3, total: 6, amount: 900, nextDue: '2099-01-05', graceTo: '', daysLate: 0, locked: false, blocked: false }] }, requests: [{ id: 'cr1', version: 1, data: { id: 'cr1', title: 'Draft course', status: 'draft', date: '2026-11-29' } }, { id: 'cr2', version: 1, data: { id: 'cr2', title: 'In review course', status: 'review', date: '2026-11-30', program: 'other', programOther: 'Olympiad', subject: 'math', kind: 'regular', medium: 'bangla', weeks: 12, cpw: 2, days: ['sat'], time: '7:00 PM', formats: ['group'], plans: {}, desc: 'old **desc**' } }], courses: process.env.TCOURSES ? JSON.parse(process.env.TCOURSES) : [{ id: 'c1', title: { bn: 'গণিত', en: 'Math' }, state: 'live', days: ['sat', 'mon'], time: '7:00 PM', start: '2026-12-01', weeks: 12, enrolled: 6 }, { id: 'c9', title: 'No schedule yet', state: 'live', days: [], time: '', enrolled: 0 }], web: { tagline: 'Maths mentor with 10 years of experience', edu: [{ t: 'BSc in Mathematics', o: 'Dhaka University', y: '2014-2018', d: 'CGPA 3.8' }], teach: [{ t: 'Senior mentor', o: 'Notre Dame College', y: '2019-now', d: '' }], work: [], certs: [{ t: 'IELTS 8.0', o: 'British Council', y: '2023' }], co: ['Debate club moderator'], interests: ['Astronomy'], hobbies: ['Chess'], special: ['Olympiad coaching', 'HSC Maths'] }, profile: { video: '', bio: 'bio text here', institution: 'Dhaka University · Notre Dame College', dept: 'CSE', year: '3rd', district: 'ঢাকা', status: 'student', subjects: ['math'], programs: ['jsc'], formats: ['group'], versions: ['bangla'], subjectsOther: '', experience: 2, ref: 'CHT-T-1', appliedAt: '2026-11-01', files: [{ key: 'cv', name: 'cv.pdf', size: 1000 }] }, coupons: [], payout: { method: 'mobile', walletType: 'bkash', walletNo: '01711111111' }, payoutReqs: [], payouts: [], notices: [], tickets: [], refcode: 'CHT-TTTTT', refBalance: 0 } : { __status: 403, ok: false, code: 'FORBIDDEN' },
};
const calls = [];
w.fetch = async (u, o) => {
  u = String(u).replace(/^https?:\/\/[^/]+/, ''); calls.push((o && o.method || 'GET') + ' ' + u);
  if (/supabase\.co\/storage/.test(String(u)) || /\/storage\/v1\//.test(String(u))) { calls.push('STORAGE PUT'); return { ok: true, status: 200, json: async () => ({}), text: async () => '' }; }
  let bd = null; try { bd = o && o.body && typeof o.body === 'string' ? JSON.parse(o.body) : null; } catch (e) {}
  if (bd && bd.op === 'room') { calls.push('ROOM ' + bd.act + ' ' + (bd.cid || bd.session_id || ''));
    const R = { list: { ok: true, role: mode === 'teacher' ? 't' : 's', files: [{ id: 'f1', name: 'Chapter 1.pdf', size: 2400000, path: 'course/c1/abcdefgh12.pdf', created_at: '2026-11-29T10:00:00Z' }], messages: [{ id: 'm1', mine: false, role: 't', name: 'Mr T', body: 'Welcome <b>all</b>', file: null, at: '2026-11-29T12:00:00Z' }, { id: 'm2', mine: true, role: 's', name: 'Test User', body: '', file: { name: 'hw.png', size: 90000, path: 'course/c1/zzzzzzzz11.png' }, at: '2026-11-30T12:00:00Z' }] },
      counts: { ok: true, counts: { c1: { total: 12, fresh: 3, last: '2026-11-30T12:00:00Z' } } }, attendance: { ok: true, joined: new Proxy({}, { get: (t, k) => (typeof k === 'string' && k !== 'then' ? ['Rahim', 'Karim'] : undefined) }), attended: [] },
      attend: { ok: true }, upload: { ok: true, url: 'https://x.supabase.co/storage/v1/up', file: { name: 'a.pdf', size: 10, path: 'course/c1/qqqqqqqq11.pdf' } }, download: { ok: true, url: 'https://x.supabase.co/dl' }, addfile: { ok: true, id: 'f2' }, delfile: { ok: true }, send: { ok: true, id: 'm3' } };
    const h2 = R[bd.act] || { __status: 400, ok: false }; const st2 = h2.__status || 200; return { ok: st2 === 200, status: st2, json: async () => h2, text: async () => '' }; }
  let hit = API[u]; if (!hit) { const k = Object.keys(API).filter(k => u.startsWith(k)).sort((a, b) => b.length - a.length)[0]; hit = k && API[k]; }
  /* the admin panel reads its records through /api/admin/data; empty lists are enough to draw every page */
  /* ADMROWS={"<collection>":[{id,data}],...} puts real admin_records into a page; ADMORDERS=[order,...] paid orders */
  /* ADMBAL={tid:{earned,...}} answers the payout page's single-ledger balances */
  if (!hit && /^\/api\/admin\/data\?balances=1/.test(u)) hit = { ok: true, rows: process.env.ADMBAL ? JSON.parse(process.env.ADMBAL) : {}, failed: 0 };
  if (!hit && /^\/api\/admin\/data/.test(u)) {
    const m = /[?&]c=([a-z_]+)/.exec(u), c = m ? m[1] : '';
    const all = process.env.ADMROWS ? JSON.parse(process.env.ADMROWS) : {};
    const rows = (c && all[c]) || [];
    hit = { ok: true, rows, total: rows.length };
  }
  if (!hit && /^\/api\/admin\/orders/.test(u) && process.env.ADMORDERS) {
    const page = +((/[?&]page=(\d+)/.exec(u) || [])[1] || 1), all = JSON.parse(process.env.ADMORDERS);
    hit = { ok: true, page, size: 50, total: all.length, orders: page === 1 ? all : [] };
  }
  if (!hit && /^\/api\/admin\//.test(u)) {
    /* every admin endpoint, answered empty but in the shape each page expects */
    const tr = process.env.ADMTEACH ? JSON.parse(process.env.ADMTEACH) : [];
    const paged = { total: 0, rows: [] }, tpaged = { total: tr.length, rows: tr };
    hit = { ok: true, page: 1, size: 20, total: 0, rows: [], q: '',
      applications: paged, teachers: tpaged, students: [], orders: [], sessions: [], reviews: [],
      summary: {}, analytics: {}, series: [], checked: 0, paid: 0, failed: 0, mismatched: 0,
      level: 'super', range: { from: '2026-11-01', to: '2026-12-01', span: 30 },
      students: { new: 0, prevNew: 0, paying: 0, repeat: 0, enrollments: 0, installments: 0 },
      payments: { success: 0, failed: 0, pending: 0, gross: 0, prevGross: 0, refunds: 0 },
      ops: { pendingReqs: 0, openTickets: 0 },
      money: { gross: 0, partial: 0, pending: 0, recent: [], company: 0, teachers: 0, paidOut: 0, due: 0, dueTotal: 0 },
      courses: { total: 0, rows: [] }, teachersStat: { total: 0, approved: 0, pending: 0 } };
  }
  if (!hit && /^\/api\/admin\/sessions/.test(u)) hit = mode === 'teacher' ? { ok: true, sessions: (() => { const td = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10); const ad = n => { const t = new Date(td + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }; return [-2, 0, 2, 5, 9, 16].map((n, i) => ({ id: 'x' + i, course_id: 'c1', date: ad(n), start_time: '19:00', duration_min: 60, status: 'scheduled', join_url: 'https://meet.google.com/abc', join_source: 'manual' })); })(), zoom: { configured: false }, rows: [], policies: [] } : { __status: 403, ok: false, code: 'FORBIDDEN' };
  if (!hit) { hit = { __status: 404, ok: false }; }
  const st = hit.__status || 200; return { ok: st === 200, status: st, json: async () => hit, text: async () => JSON.stringify(hit), headers: { get: () => null } };
};
/* LANG=en|bn picks the language the site starts in, the same way a visitor's own choice would */
if (process.env.LANG === 'en' || process.env.LANG === 'bn') { try { w.localStorage.setItem('chaatro-lang', process.env.LANG); } catch (e) {} }
const srcs = [...html.matchAll(/<script[^>]*src="(js\/[^"]+)"/g)].map(m => m[1].split('?')[0]);
/* the portal scripts are fetched on demand by js/portal-loader.js (only for a signed-in person or a portal page): a visitor never has them, everyone else gets them in the loader's order */
if (mode !== 'visitor') { const L = JSON.parse(/var LIST = (\[[^\]]*\])/.exec(fs.readFileSync(path.join(ROOT, 'js/portal-loader.js'), 'utf8'))[1]); L.forEach(f => srcs.push(f)); }
for (const s of srcs) {
  let code = fs.readFileSync(path.join(ROOT, s), 'utf8');
  if (s.endsWith('supabase-auth.js')) code = code.replace(/\}\)\(\);\s*$/, '; window.__A = A; })();');
  const el = w.document.createElement('script'); el.textContent = code + '\n//# sourceURL=' + s; w.__cur = s; w.document.body.appendChild(el);
}
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(300);
  const A = w.CHAUTH;
  /* sign in: bypass Google, feed the role from the canned /api/me */
  A.token = async () => 'tok'; A.settled = true; A.provisional = false;
  if (mode !== 'visitor') A.user = { id: UID, email: 'stu@example.com', name: 'Test User', avatar: '' }; A._rid = null;
  A.orders = async () => [];
  if (mode !== 'visitor') await A.loadRole(); w.dispatchEvent(new w.Event('chauth'));
  await sleep(300);
  const L = mode === 'visitor' ? null : A.letter();
  const out = { mode, role: A.role, letter: L, home: mode === 'visitor' ? '' : A.home() };
  const visit = async hash => {
    const before = errors.length;
    w.location.hash = hash; w.dispatchEvent(new w.HashChangeEvent('hashchange')); await sleep(250);
    if (w.PX && w.PX.refresh) { try { w.PX.refresh(); } catch (e) { errors.push('refresh ' + hash + ': ' + e.message); } } await sleep(250);
    const body = w.document.querySelector('.pt-body'); const txt = (body ? body.textContent : w.document.getElementById('app').textContent).replace(/\s+/g, ' ').trim();
    return { hash, shell: (w.document.querySelector('.pt') || {}).className || 'NO PORTAL', len: txt.length, text: txt.slice(0, +process.argv[4] || 110), forms: body ? body.querySelectorAll('form').length : 0, newErrors: errors.slice(before) };
  };
  const pages = (process.argv[3] || process.env.TEST_HASHES || '').split(',').filter(Boolean);
  out.pages = []; for (const p of pages) out.pages.push(await visit(p));
  if (process.env.AFTER) { try { out.after = await w.eval('(async()=>{' + process.env.AFTER + '})()'); } catch (e) { out.after = 'AFTER FAILED: ' + e.message; } }
  out.posts = calls.filter(c => c.startsWith('POST'));
  out.errors = errors; out.apiCalls = [...new Set(calls)].slice(0, 40);
  w.__out = out; console.log(JSON.stringify(out, null, 1)); process.exit(0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
