/* Guessing coupon codes must get expensive, without ever blocking a real person. */
const path = require('path'), ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };

const TH = require(path.join(ROOT, 'api/_throttle.js'));
const req = ip => ({ headers: { 'x-forwarded-for': ip } });
const hit = (ip, o) => TH.check(req(ip), 'coupon', o || { per: 5, all: 100, every: 600000 });

TH.reset();
let i, last = '';
for (i = 0; i < 5; i++) last = hit('1.1.1.1');
ok('the first few tries go through', last === '', last);
ok('the sixth is refused', hit('1.1.1.1') === 'TOO_MANY', hit('1.1.1.1'));
ok('someone else is unaffected', hit('2.2.2.2') === '', null);

/* a different endpoint has its own tally */
ok('another endpoint is counted separately', TH.check(req('1.1.1.1'), 'other', { per: 5 }) === '', null);

/* the window moves: an old burst must not count for ever */
TH.reset();
const realNow = Date.now;
for (i = 0; i < 5; i++) hit('3.3.3.3');
ok('that caller is refused right away', hit('3.3.3.3') === 'TOO_MANY', null);
Date.now = () => realNow() + 700000;        /* eleven minutes later */
ok('and allowed again once the window has passed', hit('3.3.3.3') === '', null);
Date.now = realNow;

/* everyone together has a ceiling too, so many fake addresses do not help */
TH.reset();
let refusedAt = 0;
for (i = 1; i <= 40; i++) { if (hit('9.9.' + i + '.1', { per: 100, all: 20, every: 600000 }) === 'BUSY') { refusedAt = i; break; } }
ok('a flood from many addresses is refused by the overall ceiling', refusedAt > 0 && refusedAt <= 25, refusedAt);

/* a caller with no address at all is still counted, not waved through */
TH.reset();
for (i = 0; i < 5; i++) TH.check({ headers: {} }, 'coupon', { per: 5 });
ok('a request with no address is counted too', TH.check({ headers: {} }, 'coupon', { per: 5 }) === 'TOO_MANY', null);

/* a real person typing a handful of codes is never touched */
TH.reset();
let blocked = false;
for (i = 0; i < 12; i++) if (hit('4.4.4.4', { per: 20, all: 400, every: 600000 })) blocked = true;
ok('twelve tries by one person — the real-world case — are all allowed', !blocked, null);

/* nothing here may ever throw */
ok('a broken request object refuses nobody', TH.check(null, 'coupon', { per: 1 }) === '' || TH.check(undefined, 'coupon') === '', null);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
