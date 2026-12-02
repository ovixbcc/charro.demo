/* The Meta Pixel: off unless the server gives an ID (Production only); PageView on every page and every route change
   (never admin / teacher / institution pages); a purchase is counted once per order; a sign-up once per new account. */
const fs = require('fs'), path = require('path'), { JSDOM } = require('jsdom');
const root = path.join(__dirname, '..');
const code = fs.readFileSync(path.join(root, 'js/meta-pixel.js'), 'utf8');
let fails = 0; const ok = (n, c, d) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  ' + JSON.stringify(d))); if (!c) fails++; };
const tick = (ms = 30) => new Promise(r => setTimeout(r, ms));
async function boot(cfg, hash, stub = true) {
  const dom = new JSDOM('<!doctype html><html><head><script></script></head><body></body></html>', { url: 'https://chaatro.com/' + (hash || ''), runScripts: 'outside-only' });
  const w = dom.window, calls = [];
  w.fetch = () => Promise.resolve({ json: () => Promise.resolve(cfg) });
  if (stub) w.fbq = function () { calls.push([].slice.call(arguments)); };
  w.eval(code); await tick();
  return { w, calls, names: () => calls.filter(c => c[0] === 'track').map(c => c[1]) };
}
(async () => {
  /* off without an ID (staging) */
  let t = await boot({ ok: true, metaPixelId: null });
  ok('no ID: the pixel never starts', t.calls.length === 0 && !t.w.document.querySelector('script[src*="fbevents"]'), t.calls);
  t.w.MP.track('Purchase', {}); t.w.MP.purchase('T1', 500, 'c1'); await tick();
  ok('no ID: events are dropped', t.calls.length === 0);
  t = await boot({ ok: true, metaPixelId: 'abc' });
  ok('a bad ID is ignored', t.calls.length === 0);

  /* on with an ID */
  t = await boot({ ok: true, metaPixelId: '878787625252008' }, '#home');
  ok('init with the ID, then PageView for the first page', t.calls[0][0] === 'init' && t.calls[0][1] === '878787625252008' && t.names()[0] === 'PageView', t.calls);
  t.w.location.hash = '#courses'; await tick();
  t.w.location.hash = '#course-x'; await tick();
  ok('PageView again on every route change', t.names().filter(n => n === 'PageView').length === 3, t.names());
  t.w.location.hash = '#a-home'; await tick(); t.w.location.hash = '#t-courses'; await tick();
  ok('admin and teacher portal pages are not reported', t.names().filter(n => n === 'PageView').length === 3, t.names());

  /* once per page */
  t.calls.length = 0;
  t.w.MP.once('vc:c1', 'ViewContent', { value: 1 }); t.w.MP.once('vc:c1', 'ViewContent', { value: 1 });
  ok('a re-render on the same page does not repeat ViewContent', t.names().length === 1, t.names());
  t.w.location.hash = '#home'; await tick(); t.w.location.hash = '#course-c1'; await tick(); t.calls.length = 0;
  t.w.MP.once('vc:c1', 'ViewContent', { value: 1 });
  ok('coming back to the course later counts again', t.names().length === 1, t.names());

  /* purchase */
  t.calls.length = 0;
  t.w.MP.purchase('TXN9', 1500, 'c1'); t.w.MP.purchase('TXN9', 1500, 'c1');
  const p = t.calls.filter(c => c[1] === 'Purchase');
  ok('Purchase fires once per order, with value, BDT and the course', p.length === 1 && p[0][2].value === 1500 && p[0][2].currency === 'BDT' && p[0][2].content_ids[0] === 'c1', p);
  ok('Purchase carries an event id for de-duplication', p[0][3] && p[0][3].eventID === 'purchase-TXN9', p[0]);
  t.w.MP.purchase('FREE1', 0, 'c1'); t.w.MP.purchase('', 500, 'c1');
  ok('a free order or a missing order id is not a purchase', t.calls.filter(c => c[1] === 'Purchase').length === 1);
  t.w.MP.purchase('TXN10', 700, 'c2');
  ok('a different order counts', t.calls.filter(c => c[1] === 'Purchase').length === 2);

  /* sign-up */
  t.calls.length = 0; const now = Date.now(), iso = ms => new Date(ms).toISOString();
  t.w.MP.registered({ id: 'u1', created_at: iso(now - 5000), last_sign_in_at: iso(now - 4000) }); t.w.MP.registered({ id: 'u1', created_at: iso(now - 5000), last_sign_in_at: iso(now - 4000) });
  ok('a brand-new account is one CompleteRegistration, once', t.calls.filter(c => c[1] === 'CompleteRegistration').length === 1, t.calls);
  t.w.MP.registered({ id: 'u2', created_at: iso(now - 40 * 86400000), last_sign_in_at: iso(now - 1000) });
  t.w.MP.registered({ id: 'u3', created_at: iso(now - 3600000), last_sign_in_at: iso(now - 100) });
  ok('an account that logs in again is not a registration', t.calls.filter(c => c[1] === 'CompleteRegistration').length === 1);

  /* the real base code installs fbq */
  t = await boot({ ok: true, metaPixelId: '878787625252008' }, '#home', false);
  ok('the real base code loads the Facebook script and fbq', !!t.w.document.querySelector('script[src="https://connect.facebook.net/en_US/fbevents.js"]') && typeof t.w.fbq === 'function');

  /* server + wiring */
  const cfg = require(path.join(root, 'api/config.js')); const run = env => { Object.assign(process.env, env); let out; cfg({}, { setHeader() {}, status() { return { json: j => { out = j; } }; } }); return out; };
  delete process.env.NEXT_PUBLIC_META_PIXEL_ID;
  ok('api/config: no variable → pixel off', run({}).metaPixelId === null);
  ok('api/config: variable set → the ID is handed out', run({ NEXT_PUBLIC_META_PIXEL_ID: '878787625252008' }).metaPixelId === '878787625252008');
  ok('api/config: junk in the variable → off', run({ NEXT_PUBLIC_META_PIXEL_ID: 'oops<script>' }).metaPixelId === null);
  delete process.env.NEXT_PUBLIC_META_PIXEL_ID;
  const app = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8'), idx = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), ver = fs.readFileSync(path.join(root, 'api/eps/verify.js'), 'utf8'), au = fs.readFileSync(path.join(root, 'js/supabase-auth.js'), 'utf8');
  ok('ViewContent is sent from the course page', /MP\.once\('vc:' \+ c\.id, 'ViewContent'/.test(app) && /content_ids: \[c\.id\][^}]*currency: 'BDT'/.test(app));
  ok('InitiateCheckout is sent from the checkout page', /MP\.once\('ic:' \+ c\.id, 'InitiateCheckout'[^;]*currency: 'BDT'/.test(app));
  ok('Purchase is sent only inside the SUCCESS branch of the payment result', /if \(d\.status === 'SUCCESS'\) \{[^\n]*\n[^\n]*\n\s*try \{ if \(window\.MP\) MP\.purchase\(/.test(app));
  ok('sign-up is reported from the auth listener', /MP\.registered\(s\.user\)/.test(au));
  ok('the payment check hands back the course id', (ver.match(/amount: [^}]*cid \}/g) || []).length === 2);
  ok('the pixel file loads before the app', idx.indexOf('js/meta-pixel.js') > 0 && idx.indexOf('js/meta-pixel.js') < idx.indexOf('js/app.js'));
  console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
})();
