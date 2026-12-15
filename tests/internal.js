/* Staff browsers are never measured: an admin sign-in marks the browser with a cookie; with the cookie neither Meta Pixel nor GA4/GTM loads, even after sign-out. */
const fs = require('fs'), path = require('path'), { JSDOM } = require('jsdom');
const root = path.join(__dirname, '..');
const code = fs.readFileSync(path.join(root, 'js/tracking.js'), 'utf8'), auth = fs.readFileSync(path.join(root, 'js/supabase-auth.js'), 'utf8');
let fails = 0; const ok = (n, c, d) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  ' + JSON.stringify(d))); if (!c) fails++; };
const tick = (ms = 30) => new Promise(r => setTimeout(r, ms));
async function boot(url, pre) {
  const dom = new JSDOM('<!doctype html><html><head><script></script></head><body></body></html>', { url: 'https://staging.chaatro.com/' + (url || ''), runScripts: 'outside-only' });
  const w = dom.window, calls = [], logs = [], fetched = [];
  w.fetch = u => { fetched.push(u); return Promise.resolve({ json: () => Promise.resolve({ ok: true, metaPixelId: '878787625252008', gtmId: 'GTM-ABC1234' }) }); };
  w.console.log = function () { logs.push([].slice.call(arguments).map(String).join(' ')); };
  w.fbq = function () { calls.push([].slice.call(arguments)); };
  if (pre) pre(w);
  w.eval(code); await tick();
  return { w, calls, logs, fetched, scripts: () => [...w.document.querySelectorAll('script[src]')].map(x => x.src) };
}
(async () => {
  let t = await boot('#home');
  ok('a normal visitor is measured (config fetched, pixel starts)', t.fetched.length === 1 && t.calls.some(c => c[0] === 'init'), [t.fetched, t.calls]);
  t.w.MP.internal(true);
  ok('an admin sign-in sets the chaatro_internal cookie for 2 years on the site and its sub-domains', /chaatro_internal=1/.test(t.w.document.cookie), t.w.document.cookie);
  t.calls.length = 0; t.w.MP.track('Purchase', { value: 5 }, 'purchase-1'); t.w.MP.lead('contact', 'z'); await tick();
  ok('from then on nothing is sent from this page', t.calls.length === 0, t.calls);
  t.w.document.cookie = 'chaatro_internal=1; Path=/';
  t = await boot('#home', w => { w.document.cookie = 'chaatro_internal=1; Path=/'; });
  ok('with the cookie (e.g. after sign-out, a new visit) the config is not even fetched', t.fetched.length === 0, t.fetched);
  ok('the pixel and Tag Manager scripts are never added', t.scripts().length === 0 && !t.calls.length, [t.scripts(), t.calls]);
  t.w.MP.track('PageView'); t.w.MP.purchase('T1', 900, 'c1'); t.w.MP.registered({ id: 'u', created_at: new Date().toISOString() });
  ok('events are dropped', t.calls.length === 0 && !(t.w.dataLayer || []).length, [t.calls, t.w.dataLayer]);
  t = await boot('#home', w => { w.localStorage.setItem('chaatro_internal', '1'); });
  ok('the localStorage copy also keeps the browser out (if cookies are dropped)', t.fetched.length === 0);
  t = await boot('?track_internal=1#home');
  ok('?track_internal=1 marks any browser by hand', t.fetched.length === 0 && /chaatro_internal=1/.test(t.w.document.cookie), [t.fetched, t.w.document.cookie]);
  t = await boot('?track_internal=0#home', w => { w.document.cookie = 'chaatro_internal=1; Path=/'; w.localStorage.setItem('chaatro_internal', '1'); });
  ok('?track_internal=0 removes the mark again (measured as a normal visitor)', t.fetched.length === 1 && !/chaatro_internal=1/.test(t.w.document.cookie), [t.fetched, t.w.document.cookie]);
  t = await boot('?track_debug=1#home', w => { w.document.cookie = 'chaatro_internal=1; Path=/'; });
  t.w.MP.lead('mentor', 'CHT-T-9');
  ok('staff can still test with ?track_debug=1: events are printed, nothing is sent', t.logs.join('\n').includes('Meta Pixel -> Lead') && t.calls.length === 0 && t.fetched.length === 0, [t.logs, t.calls]);
  ok('only an admin role marks the browser, only when the role was read without error', /role === 'admin' && !err && window\.MP && MP\.internal\) MP\.internal\(true\)/.test(auth));
  ok('nothing removes the mark on sign-out', !/internal\(false\)|chaatro_internal/.test(auth));
  console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
})();
