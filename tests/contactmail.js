/* A saved contact message is also e-mailed to hello@chaatro.com; a mail problem never loses the message, and bots send nothing. */
const path = require('path'), ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const mock = (f, exports) => { const p = require.resolve(path.join(ROOT, f)); require.cache[p] = { id: p, filename: p, loaded: true, exports }; };
let INS = true, MAILOK = true, sent = [];
process.env.RESEND_API_KEY = 'test-key';
mock('api/_sb.js', { on: () => true, rest: async () => [], restPage: async () => ({ total: 0 }), verifyUser: async () => null, insertRow: async () => INS, patchRows: async () => true, signUpload: async () => '' });
mock('api/_fetch.js', { timedFetch: async (url, o) => { sent.push(JSON.parse(o.body)); if (!MAILOK) throw new Error('mail down'); return { ok: true, status: 200, json: async () => ({}), text: async () => '' }; } });
const forms = require(path.join(ROOT, 'api/forms.js'));
const call = async data => { let code = 0, body = null; const res = { setHeader() {}, status(c) { code = c; return this; }, json(b) { body = b; return this; } };
  await forms({ method: 'POST', headers: { 'content-type': 'application/json' }, query: {}, body: { type: 'contact', data, files: [] } }, res); return { code, body }; };
const D = { name: 'Rahim <b>', phone: '01711111111', email: 'r@x.com', topic: 's', message: 'Hello\n<a href="http://bad">x</a>' };
(async () => {
  let g = await call(D); const m = sent[0] || {};
  ok('one mail to hello@chaatro.com', g.code === 200 && sent.length === 1 && m.to[0] === 'hello@chaatro.com', [g, sent.length]);
  ok('"Reply" answers the sender', m.reply_to === 'r@x.com', m.reply_to);
  ok('the details are in it, and typed HTML stays plain text', /01711111111/.test(m.html) && /About a course/.test(m.html) && !/<a href="http:\/\/bad/.test(m.html) && !/Rahim <b>/.test(m.html), m.html);
  sent = []; await call(Object.assign({}, D, { email: '' }));
  ok('without an e-mail, "Reply" goes to the support address', sent[0] && sent[0].reply_to === 'hello@chaatro.com', sent[0] && sent[0].reply_to);
  sent = []; await call(Object.assign({}, D, { website: 'spam' }));
  ok('a bot that fills the hidden field sends nothing', sent.length === 0, sent.length);
  sent = []; INS = false; g = await call(D);
  ok('a message that could not be saved is not mailed, and the visitor is told', g.code === 503 && sent.length === 0, [g.code, sent.length]);
  INS = true; MAILOK = false; g = await call(D);
  ok('a mail problem does not fail a saved message', g.code === 200 && g.body.ok, g);
  console.log(fail ? fail + ' failed' : 'all ' + pass + ' passed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL crash', e.stack); process.exit(1); });
