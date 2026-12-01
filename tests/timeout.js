/* Every outbound call must give up rather than hang: a dead gateway must not hold a request open. */
const path = require('path'), ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };

const TF = require(path.join(ROOT, 'api/_fetch.js'));

(async () => {
  /* a far end that never answers */
  const realFetch = global.fetch;
  global.fetch = (url, o) => new Promise((resolve, reject) => {
    if (o && o.signal) o.signal.addEventListener('abort', () => { const e = new Error('aborted'); e.name = 'AbortError'; reject(e); });
  });
  const t0 = Date.now();
  let err = null;
  try { await TF.timedFetch('https://nowhere.invalid/x', {}, 1000); } catch (e) { err = e; }
  const took = Date.now() - t0;
  ok('a call that never answers gives up', !!err, err);
  ok('and it gives up at the deadline, not later', took >= 900 && took < 2500, took);
  ok('the failure is recognisable as a timeout', TF.isTimeout(err), err && err.name);

  /* a far end that answers normally is untouched */
  global.fetch = async () => ({ ok: true, status: 200, json: async () => ({ hi: 1 }) });
  const r = await TF.timedFetch('https://example.test/x', {}, 1000);
  ok('a normal answer comes back unchanged', r && r.ok && r.status === 200, r && r.status);

  /* a real refusal is not mistaken for a timeout */
  global.fetch = async () => { throw new Error('ECONNREFUSED'); };
  err = null; try { await TF.timedFetch('https://example.test/x', {}, 1000); } catch (e) { err = e; }
  ok('a refused connection is not called a timeout', !!err && !TF.isTimeout(err), err && err.message);

  /* a caller's own signal is respected */
  global.fetch = async (u, o) => ({ ok: true, mine: o.signal === SIG });
  const SIG = new AbortController().signal;
  const r2 = await TF.timedFetch('https://example.test/x', { signal: SIG }, 1000);
  ok("the caller's own signal is left in place", r2 && r2.mine === true, r2);

  global.fetch = realFetch;

  /* and the three modules that talk to the outside world all go through the wrapper */
  const fs = require('fs');
  ['api/_sb.js', 'api/_eps.js', 'server/_zoom.js'].forEach(f => {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    const bare = (src.match(/(?<![.\w])fetch\(/g) || []).length;
    ok(f + ' makes no call without a deadline', bare === 0 && src.indexOf('TF.timedFetch(') > 0, { bare });
  });

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
