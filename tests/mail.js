/* E-mail: nothing is sent without a key, a receipt goes once to the buyer, free orders get none, an approval carries the
   whole onboarding guide, a rejection and a live course each get their own message, the daily reminder is locked
   behind CRON_SECRET, and a failing provider never throws into the caller. */
const path = require('path'), ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const t = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); c ? pass++ : fail++; };

const DB = {
  orders: { T1: { txn: 'T1', user_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', amount: 2500, cid: 'c1', gateway: 'eps', status: 'SUCCESS' },
            TF: { txn: 'TF', user_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', amount: 0, cid: 'c1', gateway: 'free', status: 'SUCCESS' },
            TP: { txn: 'TP', user_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', amount: 900, cid: 'c1', gateway: 'eps', status: 'PENDING' } },
};
const SB = { on: () => true, rest: async q => {
  let m;
  if ((m = /^orders\?txn=eq\.([^&]+)/.exec(q))) return DB.orders[m[1]] ? [DB.orders[m[1]]] : [];
  if (/^profiles\?id=eq\./.test(q)) return [{ full_name: 'Rahim Uddin', email: 'rahim@example.com' }];
  if (/^admin_records\?collection=eq\.courses/.test(q)) return [{ data: { title: { bn: 'পদার্থবিজ্ঞান', en: 'Physics <b>X</b>' } } }];
  return [];
} };
require.cache[path.join(ROOT, 'api/_sb.js')] = { id: 'a', filename: 'a', loaded: true, exports: SB };

const calls = []; let status = 200;
global.fetch = async (url, o) => { calls.push({ url, o, body: JSON.parse(o.body) }); return { ok: status === 200, status, text: async () => 'x' }; };

const MAIL = require(path.join(ROOT, 'server/mail.js'));
(async () => {
  delete process.env.RESEND_API_KEY;
  t('no key: receipt sends nothing', (await MAIL.receipt('T1')) === false && calls.length === 0);

  process.env.RESEND_API_KEY = 're_test'; process.env.MAIL_FROM = 'Chaatro <no-reply@chaatro.com>';
  t('receipt goes to the buyer', (await MAIL.receipt('T1')) === true && calls.length === 1 && calls[0].body.to[0] === 'rahim@example.com');
  const c = calls[0];
  t('sent through Resend from the Chaatro address', /api\.resend\.com\/emails$/.test(c.url) && c.body.from === 'Chaatro <no-reply@chaatro.com>' && /Bearer re_test/.test(c.o.headers.Authorization));
  t('same payment, same Idempotency-Key (never two receipts)', c.o.headers['Idempotency-Key'] === 'receipt-T1');
  t('English only, with amount, transaction and the small logo', !/[\u0980-\u09F2]/.test(c.body.html + c.body.subject) && /Payment received/.test(c.body.html) && /৳2,500/.test(c.body.html) && /T1/.test(c.body.html) && /img\/logo\.png/.test(c.body.html) && c.body.text.length > 20);
  t('a course title is escaped, never raw HTML', !/<b>X<\/b>/.test(c.body.html) && /Physics &lt;b&gt;X&lt;\/b&gt;/.test(c.body.html));
  t('a free order gets no receipt', (await MAIL.receipt('TF')) === false && calls.length === 1);
  t('an unpaid order gets no receipt', (await MAIL.receipt('TP')) === false && calls.length === 1);
  t('an unknown payment gets no receipt', (await MAIL.receipt('NOPE')) === false && calls.length === 1);

  await MAIL.teacherApproved({ appId: 'app1', email: 'teach@example.com', name: 'Sumon Das' });
  const a = calls[calls.length - 1];
  t('approval: one mail, to the applicant, keyed by the application', a.body.to[0] === 'teach@example.com' && a.o.headers['Idempotency-Key'] === 'tapproved-app1');
  t('approval carries the whole onboarding guide (7 steps, English only)', (a.body.html.match(/<li /g) || []).length === 7 && /Connect Zoom/.test(a.body.html) && /Complete your profile/.test(a.body.html) && !/[\u0980-\u09F2]/.test(a.body.html));
  await MAIL.teacherRejected({ appId: 'app2', email: 'teach@example.com', name: 'Sumon' });
  const r = calls[calls.length - 1];
  t('rejection: its own message, no guide', /Update on your Chaatro teacher application/.test(r.body.subject) && !/<li /.test(r.body.html));
  await MAIL.courseLive({ cid: 'c1', teacherId: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', version: 3 });
  const l = calls[calls.length - 1];
  t('course live: to the teacher with the course link', l.body.to[0] === 'rahim@example.com' && /#course-c1/.test(l.body.html) && l.o.headers['Idempotency-Key'] === 'live-c1-3');
  await MAIL.dueSoon({ userId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', cid: 'c1', title: { bn: 'ক', en: 'K' }, amount: 1200, date: '2026-12-20' });
  const d = calls[calls.length - 1];
  t('reminder: amount and date in the mail, one key per instalment', /৳1,200/.test(d.body.html) && /2026-12-20/.test(d.body.html) && d.o.headers['Idempotency-Key'] === 'due-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa-c1-2026-12-20');

  const n = calls.length;
  t('a bad address is refused before any call', (await MAIL.send({ to: 'not-an-address', subject: 's', html: '<p>x</p>' })) === false && calls.length === n);
  status = 500;
  let threw = false, res; try { res = await MAIL.receipt('T1'); } catch (e) { threw = true; }
  t('a failing provider never throws; the answer is just false', !threw && res === false);
  status = 200;

  /* the daily reminder is locked */
  const cron = require(path.join(ROOT, 'server/admin/mailcron.js'));
  const run = async (auth, secret) => { if (secret === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = secret;
    let out = { code: 0 }; const rs = { setHeader() {}, status(c) { out.code = c; return this; }, json(b) { out.body = b; return this; } };
    await cron({ headers: auth ? { authorization: auth } : {} }, rs); return out; };
  t('cron without a secret set: 401', (await run('Bearer x', undefined)).code === 401);
  t('cron with no header: 401', (await run('', 's3cret')).code === 401);
  t('cron with a wrong secret: 401', (await run('Bearer nope', 's3cret')).code === 401);

  /* the sample mail: needs the secret, sends the five messages to one address, never keyed (so it can be repeated) */
  const run2 = async (query, secret) => { process.env.CRON_SECRET = secret; let out = { code: 0 }; const rs = { setHeader() {}, status(c) { out.code = c; return this; }, json(b) { out.body = b; return this; } };
    await cron({ headers: {}, query }, rs); return out; };
  const before = calls.length;
  t('sample mail without the secret: 401, nothing sent', (await run2({ preview: 'me@example.com' }, 's3cret')).code === 401 && calls.length === before);
  const pvr = await run2({ preview: 'me@example.com, you@example.com', secret: 's3cret' }, 's3cret');
  t('sample mail with the secret: five messages to each of the two addresses, never keyed', pvr.code === 200 && pvr.body.sent === 10 && calls.length === before + 10 && calls.slice(before).filter(x => x.body.to[0] === 'me@example.com').length === 5 && calls.slice(before).filter(x => x.body.to[0] === 'you@example.com').length === 5 && calls.slice(before).every(x => !x.o.headers['Idempotency-Key']));

  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
