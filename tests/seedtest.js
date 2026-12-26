/* The compact staging test data: only adds, stops on the live database, promises what it says; and no mail ever goes to its invented accounts. */
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
let bad = 0, n = 0; const ok = (t, c, x) => { n++; if (!c) { bad++; console.log('FAIL', t, x === undefined ? '' : x); } };
const sql = fs.readFileSync(path.join(ROOT, 'supabase/staging-demo-test.sql'), 'utf8'), rm = fs.readFileSync(path.join(ROOT, 'supabase/staging-demo-test-remove.sql'), 'utf8');
ok('says STAGING ONLY', /STAGING ONLY/.test(sql.slice(0, 300)) && /STAGING ONLY/.test(rm.slice(0, 200)));
ok('stops where real payments exist, before anything is added', sql.indexOf('raise exception') > 0 && sql.indexOf('raise exception') < sql.indexOf('insert into'));
ok('nothing is deleted', !/^\s*(delete|truncate|drop table)\b/im.test(sql));
const c = re => (sql.match(re) || []).length;
ok('10 mentors, 50 students', c(/'mentor\d\d@seed\.chaatro\.test', '', now\(\)/g) === 10 && c(/'student\d\d@seed\.chaatro\.test', '', now\(\)/g) === 50);
ok('20 courses, 20 intro classes', c(/^\('courses', 'dx-/gm) === 20 && c(/^\('demo_bookings', 'dmde/gm) === 20);
ok('every payment state', ['SUCCESS', 'PENDING', 'FAILED', 'CANCEL', 'UNKNOWN', 'REFUNDED'].every(s => sql.includes("'" + s + "', true,")));
ok('the removal only names the test data', !/delete from public\.(orders|class_sessions|profiles|admin_records)\s*;/i.test(rm) && !/pro_settings/.test(rm));
(async () => {
  let calls = 0; const f = path.join(ROOT, 'api/_fetch.js'); require.cache[f] = { id: f, filename: f, loaded: true, exports: { timedFetch: async () => { calls++; return { ok: true, status: 200, text: async () => '', json: async () => ({}) }; } } };
  process.env.RESEND_API_KEY = 'x'; process.env.MAIL_FROM = 'a@chaatro.com'; const M = require(path.join(ROOT, 'server/mail.js'));
  const a = await M.custom({ to: 'student01@seed.chaatro.test', subject: 's', text: 't' }), k = calls; await M.custom({ to: 'real@gmail.com', subject: 's', text: 't' });
  ok('no mail to an invented account, still answers sent', a === true && k === 0, [a, k]); ok('a real address still gets its mail', calls === 1, calls);
  console.log((n - bad) + ' passed, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})();
