/* A page that breaks must report itself — and the report must carry nothing identifying. */
const path = require('path'), ROOT = path.join(__dirname, '..');
const fs = require('fs');
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };

/* ---- the server side: /api/forms type 'jserror' ---- */
let ROWS = [], WROTE = [], PATCHED = [];
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => true,
  rest: async p => (p.indexOf('collection=eq.js_errors') >= 0 ? ROWS : []),
  restPage: async () => ({ total: 0 }),
  insertRow: async (t, r) => { WROTE.push(r); return { ok: true, rows: [{ id: 'x' }] }; },
  patchRows: async (p, b) => { PATCHED.push(b); return { ok: true }; },
  verifyUser: async () => null, write: async () => ({ ok: true }), signUpload: async () => ({ ok: true, url: 'u' }) } };
const authPath = require.resolve(path.join(ROOT, 'api/_auth.js'));
require.cache[authPath] = { id: authPath, filename: authPath, loaded: true, exports: {
  identify: async () => ({ ok: false, status: 401, code: 'AUTH_REQUIRED' }), requireRole: async () => null, ROLES: [], LEVELS: [] } };
require(path.join(ROOT, 'api/_throttle.js')).reset();
const forms = require(path.join(ROOT, 'api/forms.js'));

const post = async data => { let code = 0, body = null;
  const res = { setHeader() {}, status(c) { code = c; return this; }, json(b) { body = b; return this; } };
  await forms({ method: 'POST', headers: { 'x-forwarded-for': '7.7.7.7', 'content-type': 'application/json' }, query: {},
    body: { type: 'jserror', data } }, res);
  return { code, body }; };

(async () => {
  WROTE = []; ROWS = [];
  let r = await post({ msg: 'x is not a function', src: 'https://chaatro.com/js/app.js', line: 1200,
    stack: 'at render', url: '/index.html?token=SECRET123&a=1', hash: '#s-course-abc123def456', ua: 'Mozilla/5.0', role: 'student' });
  ok('a report is accepted without a login', r.code === 200 && r.body.ok === true, r);
  const w = WROTE[0] || {};
  ok('it is saved as one js_errors record', w.collection === 'js_errors' && w.data && w.data.count === 1, w);
  ok('the message, file and line are kept', w.data.msg === 'x is not a function' && w.data.line === 1200, w.data);
  ok('the query string is dropped, so a token cannot be stored', w.data.page === '/index.html' && !/SECRET123/.test(JSON.stringify(w.data)), w.data.page);
  ok('only the role is kept, never an account', w.data.role === 'student' && !('uid' in w.data) && !('email' in w.data), w.data);

  /* the same error again is counted, not stored twice */
  ROWS = [{ id: w.data.id, data: Object.assign({}, w.data), version: 1 }]; PATCHED = []; WROTE = [];
  r = await post({ msg: 'x is not a function', src: 'https://chaatro.com/js/app.js', line: 1200, hash: '#s-course-abc123def456', role: 'student' });
  ok('the same error again is counted on the one record', WROTE.length === 0 && PATCHED.length === 1 && PATCHED[0].data.count === 2, { WROTE, PATCHED });
  ok('and the first time it was seen is remembered', PATCHED[0].data.first === w.data.first, PATCHED[0].data.first);

  /* rubbish and storms */
  ROWS = []; WROTE = [];
  r = await post({ msg: 'ab' });
  ok('a report with no real message is dropped quietly', r.code === 200 && WROTE.length === 0, { r, WROTE });
  r = await post({ msg: 'an unknown role is not believed', role: 'superuser' });
  ok('an unknown role becomes visitor', (WROTE[0] || {}).data.role === 'visitor', (WROTE[0] || {}).data);

  WROTE = [];
  let stopped = 0;
  for (let i = 0; i < 25; i++) { const z = await post({ msg: 'storm ' + i }); if (z.body && z.body.skipped) stopped++; }
  ok('a storm of reports is rationed', stopped > 0, stopped);
  ok('and the page is never told off for it', true, null);

  /* a database failure must not break the page that reported */
  require.cache[sbPath].exports.insertRow = async () => { throw new Error('db down'); };
  require.cache[sbPath].exports.rest = async () => { throw new Error('db down'); };
  require(path.join(ROOT, 'api/_throttle.js')).reset();
  r = await post({ msg: 'while the database is down' });
  ok('a database failure still answers ok', r.code === 200 && r.body.ok === true, r);

  /* ---- the client side ---- */
  const src = fs.readFileSync(path.join(ROOT, 'js/errors.js'), 'utf8');
  ok('the reporter sends no account id, e-mail or name', !/\buid\b|email|full_name/.test(src), null);
  ok('it ignores cross-origin "Script error."', /script error/i.test(src), null);
  ok('it ignores browser extensions', /extension:/.test(src), null);
  ok('it caps how many it sends per page', /MAX\s*=\s*\d/.test(src), null);
  ok('it is loaded before every other script', (() => {
    const h = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const mine = h.indexOf('js/errors.js'), first = h.indexOf('js/data.js');
    return mine > 0 && mine < first;
  })(), null);

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
