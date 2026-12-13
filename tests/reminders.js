/* Instalment reminders: 7-2 days before, the day before, and when the course closes - each once, even if the cron missed a day. */
const path = require('path').join(__dirname, '..') + '/';
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
let TODAY = '2026-12-13'; const add = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
let rows = [], claims = new Set(), sentMails = [], mailOk = true, deleted = 0;
const mock = (rel, exp) => { const f = require.resolve(path + rel); require.cache[f] = { id: f, filename: f, loaded: true, exports: exp }; };
mock('server/catalog.js', { load: async () => ({ courses: [{ id: 'c1' }] }), todayDhaka: () => TODAY });
mock('server/subs.js', { stateForCourses: async () => rows, addDays: add });
mock('server/mail.js', { on: () => true, dueSoon: async a => { sentMails.push(a); return mailOk; } });
mock('api/_sb.js', { write: async (m, p, b) => {
  if (m === 'POST') { if (claims.has(b.id)) return { ok: false, status: 409, rows: [] }; claims.add(b.id); return { ok: true, status: 201, rows: [b] }; }
  if (m === 'DELETE') { deleted++; const id = /id=eq\.([^&]+)/.exec(p)[1]; claims.delete(id); return { ok: true, status: 200, rows: [] }; }
  return { ok: true, status: 200, rows: [] }; } });
process.env.CRON_SECRET = 's';
const cron = require(path + 'server/admin/mailcron.js');
const run = async () => { let out; await cron({ headers: { authorization: 'Bearer s' } }, { setHeader() {}, status() { return this; }, json(b) { out = b; return this; } }); return out; };
const st = (n, extra) => Object.assign({ student_id: 'u' + n, cid: 'c1', title: 'T', amount: 1200, nextDue: add(TODAY, n), done: false, blocked: false, overdue: n <= 0, locked: n <= 0, daysLate: Math.max(0, -n) }, extra || {});
(async () => {
  rows = [st(7), st(3), st(2), st(1), st(0), st(-1), st(-14), st(-15), st(8)];
  let r = await run(); const by = {}; sentMails.forEach(m => { by[m.userId] = m.stage; });
  ok('7, 3 and 2 days before: the early mail', by.u7 === 'early' && by.u3 === 'early' && by.u2 === 'early', by);
  ok('1 day before: the tomorrow mail', by.u1 === 'tomorrow', by);
  ok('due day and up to 14 days late: the closed mail', by.u0 === 'late' && by['u-1'] === 'late' && by['u-14'] === 'late', by);
  ok('15 days late and 8 days ahead: nothing', !by['u-15'] && !by.u8, by);
  const n1 = sentMails.length; r = await run();
  ok('running again the same day sends nothing', sentMails.length === n1 && r.sent === 0, r);
  const due = add(TODAY, 3); rows = [st(3)]; sentMails = []; claims.clear(); await run(); const a1 = sentMails.length;
  TODAY = add(TODAY, 1); rows = [st(2, { nextDue: due, student_id: 'u3' })]; await run();   /* the next day: the same instalment */
  ok('the same instalment is not mailed again on a later day of the early window', a1 === 1 && sentMails.length === 1, [a1, sentMails.length]);
  rows = [st(1, { nextDue: due, student_id: 'u3' })]; TODAY = add(TODAY, 1); await run();
  ok('but the day-before mail still comes, once', sentMails.length === 2 && sentMails[1].stage === 'tomorrow', sentMails.map(m => m.stage));
  rows = [st(-1, { blocked: true }), st(0, { done: true }), st(5, { nextDue: '' })]; sentMails = []; claims.clear(); await run();
  ok('blocked, fully paid or without a due date: nothing', sentMails.length === 0, sentMails);
  rows = [st(-2, { overdue: false, locked: false })]; sentMails = []; claims.clear(); await run();
  ok('inside an admin-granted grace period: no closed mail yet', sentMails.length === 0, sentMails);
  rows = [st(1)]; sentMails = []; claims.clear(); mailOk = false; await run(); const d1 = deleted;
  mailOk = true; await run();
  ok('a failed send gives the claim back, and the next run sends it', d1 === 1 && sentMails.length === 2 && sentMails[1].stage === 'tomorrow', [d1, sentMails.length]);
  /* paying an instalment is never stopped by the "two courses at the same time" check (that check is for buying a course) */
  const src = require('fs').readFileSync(path + 'api/eps/init.js', 'utf8');
  ok('the same-time check skips an instalment payment', /pr\.course && pr\.course\.id && String\(b\.kind \|\| ''\) !== 'sub'\) \{\s*try \{\s*const live = [^\n]*\s*const ords/.test(src), 0);
  ok('the pay-now button opens that course\'s instalment page', /#s-paysub-/.test(require('fs').readFileSync(path + 'server/mail.js', 'utf8')), 0);
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
