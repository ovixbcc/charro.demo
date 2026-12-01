/* Searching the admin lists: by student / teacher id, phone, e-mail, order or transaction id;
   a date range; and how many rows a page. Checks the filters that reach the database, and that
   nothing a person types can become a database instruction. */
const path = require('path'), ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };

const FIND = require(path.join(ROOT, 'server/admin/_find.js'));

/* every path the handlers ask for, so each check can look at what the filter became */
let asked = [], NOCOL = null;      /* NOCOL: a column name the database does not have yet */
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => true,
  rest: async p => { asked.push(p); if (NOCOL && p.indexOf(NOCOL) >= 0) return null; if (/^profiles\?short_id=eq\.20007/.test(p)) return [{ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' }]; if (/^profiles\?short_id=/.test(p)) return []; return []; },
  restPage: async (p, from, to) => { asked.push(p + ' [' + from + '-' + to + ']'); if (NOCOL && p.indexOf(NOCOL) >= 0) return null; return { total: 1, rows: [{ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', short_id: 20007, full_name: 'Rahim', email: 'r@x.com', phone: '01711', role: 'student', created_at: '2026-11-05T06:00:00Z' }] }; },
  write: async () => ({ ok: true }), patchRows: async () => true, insertRow: async () => ({ ok: true }), verifyUser: async () => null } };
const authPath = require.resolve(path.join(ROOT, 'api/_auth.js'));
require.cache[authPath] = { id: authPath, filename: authPath, loaded: true, exports: {
  requireRole: async () => ({ id: 'admin1', role: 'admin', level: 'super' }) } };

const run = async (mod, query) => {
  asked = [];
  const handler = require(path.join(ROOT, 'server/admin/' + mod));
  let body = null, code = 0;
  const res = { setHeader() {}, status(c) { code = c; return this; }, json(j) { body = j; return this; } };
  await handler({ method: 'GET', query }, res);
  return { body, code, asked: asked.join('\n') };
};

(async () => {
  /* ---------- how many rows a page ---------- */
  ok('a page is 10 rows unless another size is asked for', FIND.size(undefined) === 10 && FIND.size('') === 10, FIND.size(undefined));
  ok('the sizes the panel offers are all accepted',
    [10, 50, 100, 500, 1000, 2000].every(x => FIND.size(String(x)) === x), FIND.SIZES);
  ok('a size nobody offered falls back to 10, so a hand-made link cannot ask for everything',
    FIND.size('999999') === 10 && FIND.size('37') === 10 && FIND.size('-5') === 10, [FIND.size('999999'), FIND.size('37')]);

  /* ---------- what a typed search may contain ---------- */
  ok('a search keeps letters, numbers and @ . _ + -', FIND.term('Rahim.Ali+1@x.com-07') === 'Rahim.Ali+1@x.com-07', FIND.term('Rahim.Ali+1@x.com-07'));
  ok('Bangla typing survives', FIND.term('রহিম') === 'রহিম', FIND.term('রহিম'));
  ok('a comma cannot get through — it would end one condition and start another',
    FIND.term('a,b') === 'ab' && FIND.term('x,or=(id.eq.1)').indexOf(',') < 0, FIND.term('x,or=(id.eq.1)'));
  ok('brackets, quotes and stars cannot get through either',
    ['(', ')', '"', "'", '*', '%'].every(c => FIND.term('a' + c + 'b') === 'ab'), FIND.term('a(b)"c*d'));
  ok('a very long search is cut short', FIND.term('x'.repeat(300)).length === 80, FIND.term('x'.repeat(300)).length);

  /* ---------- the date range ---------- */
  const span = FIND.range({ from: '2026-11-01', to: '2026-11-30' }, 'created_at');
  ok('a date range covers from the first morning to the last midnight, Dhaka time',
    span.indexOf('gte.2026-11-01T00:00:00%2B06:00') > 0 && span.indexOf('lte.2026-11-30T23:59:59%2B06:00') > 0, span);
  ok('only one of the two dates is fine', FIND.range({ from: '2026-11-01' }, 'created_at').indexOf('lte') < 0, FIND.range({ from: '2026-11-01' }, 'created_at'));
  ok('anything that is not a date is ignored', FIND.range({ from: "2026-11-01' or 1=1", to: 'today' }, 'created_at') === '', FIND.range({ from: 'x', to: 'y' }, 'created_at'));

  /* ---------- students ---------- */
  let r = await run('students.js', { q: '20007' });
  ok('a student id is looked up as a number, not as text', /short_id=eq\.20007/.test(r.asked) && !/full_name\.ilike/.test(r.asked), r.asked.split('\n')[0]);
  r = await run('students.js', { q: '01711111111' });
  ok('a phone number is searched in the name, e-mail and phone columns', /phone\.ilike/.test(r.asked) && /full_name\.ilike/.test(r.asked), r.asked.split('\n')[0]);
  r = await run('students.js', { q: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' });
  ok('a whole account id is matched exactly, because a uuid cannot be matched as text',
    /id=eq\.aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/.test(r.asked) && !/ilike/.test(r.asked), r.asked.split('\n')[0]);
  r = await run('students.js', { from: '2026-11-01', to: '2026-11-30' });
  ok('students can be listed by the dates they joined', /created_at=gte/.test(r.asked) && /created_at=lte/.test(r.asked), r.asked.split('\n')[0]);
  ok('and the dates are echoed back, so the panel can show what it searched', r.body.from === '2026-11-01' && r.body.to === '2026-11-30', [r.body.from, r.body.to]);
  r = await run('students.js', { size: '2000' });
  ok('a 2000-row page is allowed', / \[0-1999\]/.test(r.asked), r.asked.split('\n')[0]);
  ok('the short id is sent to the panel', r.body.students[0].sid === 20007, r.body.students && r.body.students[0]);

  /* the orders of the students on the page are asked for in chunks, never as one impossible URL */
  r = await run('students.js', {});
  ok('a student row carries their orders', /^orders\?user_id=in\./m.test(r.asked), r.asked.split('\n').filter(x => /orders/.test(x))[0]);

  /* before the short-id column exists, the list still works and a short-id search says so plainly */
  NOCOL = 'short_id';
  r = await run('students.js', {});
  ok('the CRM still opens before the student-id column is added', r.code === 200 && r.body.ok === true, r.code);
  r = await run('students.js', { q: '20007' });
  ok('and a student-id search then returns nothing rather than everyone', r.code === 200 && r.body.total === 0 && r.body.noShortId === true, r.body);
  NOCOL = null;

  /* ---------- orders / payments ---------- */
  r = await run('orders.js', { q: 'TXN123' });
  ok('a transaction id is searched in the order id, transaction id, phone, e-mail and name',
    ['order_id', 'txn', 'customer_phone', 'customer_email', 'customer_name'].every(c => r.asked.indexOf(c + '.ilike') > 0), r.asked.split('\n')[0]);
  r = await run('orders.js', { q: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' });
  ok('a payment can be found by the buyer’s account id', /user_id=eq\.aaaaaaaa/.test(r.asked), r.asked.split('\n')[0]);
  r = await run('orders.js', { from: '2026-11-01', to: '2026-11-30', status: 'paid' });
  ok('payments can be listed by date, and the status filter still applies',
    /created_at=gte/.test(r.asked) && /created_at=lte/.test(r.asked) && /status=eq\.SUCCESS/.test(r.asked), r.asked.split('\n')[0]);
  r = await run('orders.js', { size: '1000', page: '2' });
  ok('a 1000-row page, and page 2 starts where page 1 ended', / \[1000-1999\]/.test(r.asked), r.asked.split('\n')[0]);
  r = await run('orders.js', { q: '20007' });
  ok('a student id on the payments page finds whose account it is, then their payments',
    /profiles\?short_id=eq\.20007/.test(r.asked) && /user_id=eq\.aaaaaaaa/.test(r.asked), r.asked.split('\n')[0]);
  ok('a phone number is never mistaken for a student id',
    (await run('orders.js', { q: '01711111111' })).asked.indexOf('short_id') < 0, (await run('orders.js', { q: '01711111111' })).asked.split('\n')[0]);

  r = await run('orders.js', { q: '29999' });
  ok('a student id nobody has shows no payments rather than all of them', /order_id=eq\.__no_such_order__/.test(r.asked), r.asked.split('\n')[1]);
  NOCOL = 'short_id';
  r = await run('orders.js', { q: '20007' });
  ok('before the student-id column exists that search falls back to the plain text one',
    /order_id\.ilike/.test(r.asked) && !/__no_such_order__/.test(r.asked), r.asked.split('\n')[1]);
  NOCOL = null;

  r = await run('orders.js', { q: 'a,b)or=(amount.gt.0' });
  ok('a search that tries to add its own condition reaches the database as plain text',
    r.asked.indexOf('amount.gt.0') > 0 && r.asked.indexOf('%2Camount') < 0 && r.asked.indexOf(')or=(') < 0, r.asked.split('\n')[0]);

  /* ---------- teachers ---------- */
  r = await run('teachers.js', { view: 'names' });
  ok('the teacher name list is still fetched whole when no size is asked for', / \[0-499\]/.test(r.asked), r.asked.split('\n')[0]);
  ok('and it now carries the teacher id, e-mail and joining date',
    r.body.teachers.rows[0].sid === 20007 && 'email' in r.body.teachers.rows[0] && 'joined' in r.body.teachers.rows[0], r.body.teachers.rows[0]);
  r = await run('teachers.js', { view: 'names', q: '20007' });
  ok('a teacher id is looked up as a number', /short_id=eq\.20007/.test(r.asked), r.asked.split('\n')[0]);
  r = await run('teachers.js', { view: 'names', from: '2026-10-01', to: '2026-10-31' });
  ok('teachers can be listed by the dates they joined', /created_at=gte\.2026-10-01/.test(r.asked), r.asked.split('\n')[0]);
  NOCOL = 'short_id';
  r = await run('teachers.js', { view: 'names' });
  ok('the teacher list still works before the teacher-id column is added', r.code === 200 && r.body.ok === true && r.body.teachers.rows.length === 1, r.code);
  NOCOL = null;
  r = await run('teachers.js', { q: 'Rahim', from: '2026-10-01' });
  ok('an application can be searched by name, phone, e-mail or reference, within a date range',
    /teacher_applications/.test(r.asked) && /full_name\.ilike/.test(r.asked) && /created_at=gte/.test(r.asked), r.asked.split('\n')[0]);

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) process.exit(1);
})();
