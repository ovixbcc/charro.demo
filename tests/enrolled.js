/* Students CRM: Enrolled / Not enrolled (a free course counts), and the small "Become a mentor" link at the bottom of the student portal. */
const path = require('path'), fs = require('fs'), ROOT = path.join(__dirname, '..');
let bad = 0; const ok = (n, c, x) => { if (c) console.log('PASS', n); else { bad++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } };
const ap = require.resolve(path.join(ROOT, 'api/_auth.js'));
require.cache[ap] = { id: ap, filename: ap, loaded: true, exports: { requireRole: async () => ({ user: { id: 'a' }, level: 'super' }) } };
const studs = ['s1', 's2', 's3', 's4', 's5'].map((id, i) => ({ id, short_id: 20001 + i, full_name: 'Stu ' + id, email: id + '@x.com', phone: '', role: 'student', created_at: '2026-12-0' + (5 - i) + 'T00:00:00Z' }));
const orders = [{ user_id: 's1' }, { user_id: 's1' }, { user_id: 's3' }];   /* s3 got a free course: a SUCCESS order too */
const urls = [];
const sp = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sp] = { id: sp, filename: sp, loaded: true, exports: { on: () => true,
  rest: async u => { urls.push(u); if (/mentor_intent=eq\.true/.test(u)) return []; if (/^orders\?user_id=in/.test(u)) return orders.filter(o => u.includes(o.user_id)).map(o => Object.assign({ txn: 't', order_id: 'o', amount: 0, currency: 'BDT', status: 'SUCCESS', created_at: '2026-12-01T00:00:00Z' }, o)); return []; },
  restPage: async u => { urls.push(u); if (/^orders\?status=eq\.SUCCESS&cid=not\.is\.null/.test(u)) return { rows: orders, total: orders.length };
    if (/^profiles\?/.test(u)) { const m = /&id=in\.\(([^)]*)\)/.exec(u); let rows = studs; if (m) rows = m[1].split(',').map(id => studs.find(s => s.id === id)).filter(Boolean); return { rows, total: rows.length }; }
    return { rows: [], total: 0 }; } } };
const H = require(path.join(ROOT, 'server/admin/students.js'));
const call = async query => { let code = 200, out; const res = { setHeader() {}, status(c) { code = c; return this; }, json(b) { out = b; } }; await H({ method: 'GET', headers: {}, query }, res); return { code, out }; };
(async () => {
  let r = await call({ enrolled: 'yes' });
  ok('Enrolled = has a successful course order (free included): s1 and s3', r.code === 200 && r.out.total === 2 && r.out.students.map(s => s.id).join() === 's1,s3', r.out);
  r = await call({ enrolled: 'no' });
  ok('Not enrolled = the rest, newest first', r.out.total === 3 && r.out.students.map(s => s.id).join() === 's2,s4,s5', r.out);
  r = await call({ enrolled: 'no', page: '2' });
  ok('a page past the end is empty but keeps the group total', r.out.total === 3 && r.out.students.length === 0, r.out);
  r = await call({});
  ok('no filter = everyone, as before', r.out.total === 5 && r.out.students.length === 5, r.out);
  ok('the order lookup uses only successful course orders', urls.some(u => /^orders\?status=eq\.SUCCESS&cid=not\.is\.null/.test(u)));
  const live = fs.readFileSync(path.join(ROOT, 'js/portal-admin-live.js'), 'utf8');
  ok('the Students CRM has All / Enrolled / Not enrolled tabs and sends enrolled=yes|no', /data-v="students"|data-k="students" data-v/.test(live) && /enrolled=yes/.test(live) && /enrolled=no/.test(live) && /free courses count/.test(live));
  const core = fs.readFileSync(path.join(ROOT, 'js/portal-core.js'), 'utf8'), app = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
  ok('student portal: a small Become a mentor link at the very bottom, only for a student who has not applied', /pt-bm" href="#become-teacher" data-act="becomement"/.test(core) && /role === 's' && window\.CHAUTH && CHAUTH\.user && CHAUTH\.role === 'student' && !CHAUTH\.teacherStatus/.test(core) && core.indexOf('data-act="logout"') < core.indexOf('pt-bm'));
  ok('clicking it notes the interest and opens the application form', /act === 'becomement'/.test(app) && /op: 'mentor_intent'/.test(app.slice(app.indexOf("act === 'becomement'"), app.indexOf("act === 'becomement'") + 700)) && /chaatro_goform/.test(app.slice(app.indexOf("act === 'becomement'"), app.indexOf("act === 'becomement'") + 300)));
  console.log(bad ? bad + ' FAILED' : 'enrolled.js: all passed.'); process.exit(bad ? 1 : 0);
})();
