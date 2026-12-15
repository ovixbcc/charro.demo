/* Step 2 of the marketing upgrade: where did each visitor come from. Browser capture (first / last touch, 90 days), server cleaning,
   the profile write-once op, forms / checkout wiring, and the admin Sources summary + source filters. */
const fs = require('fs'), path = require('path'), Module = require('module'), { JSDOM } = require('jsdom');
const root = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(root, f), 'utf8');
let fails = 0; const ok = (n, c, d) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  ' + JSON.stringify(d))); if (!c) fails++; };
const tick = (ms = 30) => new Promise(r => setTimeout(r, ms));
const code = rd('js/tracking.js');
async function boot(url, opts) {
  opts = opts || {};
  const dom = new JSDOM('<!doctype html><html><head><script></script></head><body></body></html>', { url: 'https://chaatro.com/' + (url || ''), referrer: opts.referrer || undefined, runScripts: 'outside-only' });
  const w = dom.window;
  w.fetch = () => Promise.resolve({ json: () => Promise.resolve({ ok: true }) });
  if (opts.store) Object.keys(opts.store).forEach(k => w.localStorage.setItem(k, opts.store[k]));
  if (opts.cookie) w.document.cookie = opts.cookie;
  w.eval(code); await tick();
  return w;
}
const A = require('../server/attribution');
(async () => {
  /* ---- browser ---- */
  let w = await boot('?utm_source=Facebook&utm_medium=cpc&utm_campaign=Dec%20Sale&fbclid=AbC#home', { referrer: 'https://l.facebook.com/x?y=1' });
  let a = w.MP.attribution();
  ok('first and last touch are both recorded on the first visit', a.first && a.last && a.first.utm_source === 'Facebook' && a.last.utm_campaign === 'Dec Sale' && a.last.fbclid === 'AbC' && a.last.utm_medium === 'cpc', a);
  ok('the outside page and the landing page are noted', a.first.referrer === 'l.facebook.com/x' && a.first.landing === '/#home', a.first);
  w = await boot('#home?utm_source=insta&gclid=G1');
  a = w.MP.attribution();
  ok('parameters inside the # part are read too', a.last && a.last.utm_source === 'insta' && a.last.gclid === 'G1', a);
  ok('the landing page never keeps a query or a token from the # part', a.last.landing === '/#home', a.last);
  w = await boot('#access_token=SECRET&type=recovery');
  a = w.MP.attribution();
  ok('a sign-in token in the address is never stored', JSON.stringify(a).indexOf('SECRET') < 0 && a.first && a.first.landing === '/', a);
  /* a plain visit keeps the old last touch, and first stays first */
  const stored = JSON.stringify({ first: { utm_source: 'old', at: new Date(Date.now() - 5 * 86400000).toISOString() }, last: { utm_source: 'ads', utm_campaign: 'c1', at: new Date(Date.now() - 2 * 86400000).toISOString() } });
  w = await boot('#home', { store: { chaatro_attr: stored } });
  a = w.MP.attribution();
  ok('a plain visit does not overwrite last touch, and first touch stays', a.first.utm_source === 'old' && a.last.utm_source === 'ads' && a.last.utm_campaign === 'c1', a);
  w = await boot('?utm_source=newer#home', { store: { chaatro_attr: stored } });
  a = w.MP.attribution();
  ok('a visit with a source replaces last touch only', a.first.utm_source === 'old' && a.last.utm_source === 'newer', a);
  const stale = JSON.stringify({ first: { utm_source: 'ancient', at: new Date(Date.now() - 100 * 86400000).toISOString() }, last: { utm_source: 'ancient', at: new Date(Date.now() - 91 * 86400000).toISOString() } });
  w = await boot('#home', { store: { chaatro_attr: stale } });
  a = w.MP.attribution();
  ok('records older than 90 days are dropped', a.first && a.first.utm_source === undefined && !a.last, a);
  w = await boot('?utm_source=' + 'x'.repeat(500) + '#home');
  ok('a very long value is cut to 200 characters', w.MP.attribution().last.utm_source.length === 200);
  w.location.hash = '#courses?utm_campaign=later'; await tick();
  ok('a route change with a source is picked up', w.MP.attribution().last.utm_campaign === 'later', w.MP.attribution());
  w = await boot('?utm_source=staff#home', { cookie: 'chaatro_internal=1' });
  ok('a staff browser keeps nothing', !w.MP.attribution().first && !w.MP.attribution().last, w.MP.attribution());
  w = await boot('?utm_source=a#home', { store: { chaatro_attr: '{broken' } });
  ok('a broken stored record never breaks the page', w.MP.attribution().last.utm_source === 'a');

  /* ---- server cleaning ---- */
  const dirty = A.clean({ first: { utm_source: 's', evil: 'x', fbclid: 5, utm_term: 'a\u0000b' }, last: { utm_source: 'y'.repeat(999) }, junk: 1 });
  ok('only known keys, only strings, max 200', dirty && dirty.first.utm_source === 's' && !('evil' in dirty.first) && !('fbclid' in dirty.first) && dirty.first.utm_term === 'ab' && dirty.last.utm_source.length === 200 && !('junk' in dirty), dirty);
  ok('nothing useful -> null', A.clean(null) === null && A.clean('x') === null && A.clean({ first: {}, last: [] }) === null);
  ok('source label: utm, Facebook ad, Google ad, Direct', A.sourceOf({ last: { utm_source: 'Insta', utm_campaign: 'Eid' } }).label === 'insta / eid' || A.sourceOf({ last: { utm_source: 'Insta', utm_campaign: 'Eid' } }).label.toLowerCase() === 'insta / eid');
  ok('fbclid -> Facebook ad, gclid -> Google ad, none -> Direct', A.sourceOf({ last: { fbclid: '1' } }).label === 'Facebook ad' && A.sourceOf({ last: { gclid: '1' } }).label === 'Google ad' && A.sourceOf({ first: { utm_source: 'a' } }).label === 'Direct' && A.sourceOf(null).label === 'Direct');
  ok('filter strings are escaped and well-formed', /^&attribution-%3Elast-%3E%3Eutm_source=ilike\./.test(A.filter('insta')) && A.filter('') === '' && !/[(),*]/.test(A.filter('a),b(*')));

  /* ---- wiring in the code ---- */
  ok('forms save the cleaned attribution and retry without it', /clean\(b\.attribution\)/.test(rd('api/forms.js')) && /delete row\.attribution/.test(rd('api/forms.js')) && /if \(attr\) row\.attribution = attr/.test(rd('api/forms.js')));
  const init = rd('api/eps/init.js');
  ok('both order inserts (free and paid) carry attribution', (init.match(/attribution: ATTR\.clean\(b\.attribution\)/g) || []).length === 2, init.match(/attribution/g));
  const app = rd('js/app.js');
  ok('the form body and both checkout bodies send attribution', /type, data, attribution: attrOf\(\)/.test(app) && /attribution: attrOf\(\), kind: 'course'/.test(app) && /attribution: attrOf\(\), kind: 'bundle'/.test(app));
  ok('the p2p checkout sends attribution', /attribution: \(window\.MP/.test(rd('js/portal-p2p.js')));
  ok('first sign-in posts it once (not for admins)', /op: 'attribution'/.test(rd('js/supabase-auth.js')) && /role === 'admin'/.test(rd('js/supabase-auth.js')));
  const op = rd('api/me.js');
  ok('the profile op writes only once (attribution is null) and skips admins', /attribution=is\.null/.test(op) && /w\.role === 'admin'/.test(op));
  const sb = rd('api/_sb.js');
  ok('an order still saves when the attribution column is missing', /'attribution' in row/.test(sb));

  /* ---- admin summary + filters (server, with a stubbed database) ---- */
  const dbRows = {
    profiles: [{ id: 'p1', attribution: { last: { utm_source: 'facebook', utm_campaign: 'eid' } } }, { id: 'p2', attribution: { last: { fbclid: 'z' } } }, { id: 'p3', attribution: null }, { id: 'p4', attribution: { last: { utm_source: 'facebook', utm_campaign: 'eid' } } }],
    teacher_applications: [{ id: 'a1', review_status: 'approved', attribution: { last: { utm_source: 'facebook', utm_campaign: 'eid' } } }, { id: 'a2', review_status: 'pending', attribution: null }],
    orders: [{ order_id: 'o1', amount: 1000, attribution: { last: { utm_source: 'facebook', utm_campaign: 'eid' } } }, { order_id: 'o2', amount: 500, attribution: { last: { gclid: 'g' } } }],
  };
  const seen = [];
  const page = async (p) => { seen.push(p); const t = p.split('?')[0]; const rows = (dbRows[t] || []).map(r => Object.assign({}, r)); return { rows, total: rows.length }; };
  const SBm = { restPage: page, rest: async () => [] };
  const orig = Module._load;
  Module._load = function (req, parent, ...r) {
    const f = (parent && parent.filename) || '';
    if (/server[\\/]admin[\\/]sources\.js$/.test(f)) { if (req === '../../api/_sb') return SBm; if (req === '../../api/_auth') return { requireRole: async () => ({ level: 'super' }) }; if (req === '../_net') return { restPage: page }; }
    return orig.call(this, req, parent, ...r);
  };
  const S = require('../server/admin/sources');
  let out, code2 = 200;
  await S({ method: 'GET', query: { from: '2026-12-01', to: '2026-12-15' }, headers: {} }, { setHeader() {}, status(c) { code2 = c; return { json: j => { out = j; } }; } });
  const fb = out.sources.find(x => x.label === 'facebook'), fba = out.sources.find(x => x.label === 'Facebook ad'), ga = out.sources.find(x => x.label === 'Google ad'), dr = out.sources.find(x => x.label === 'Direct');
  ok('Sources: sign-ups, applications, approved, paid and revenue per source', out.ok && fb.signups === 2 && fb.applied === 1 && fb.approved === 1 && fb.paid === 1 && fb.revenue === 1000 && fba.signups === 1 && ga.paid === 1 && ga.revenue === 500 && dr.signups === 1 && dr.applied === 1, out.sources);
  ok('Sources: per campaign and totals', out.campaigns.length === 1 && out.campaigns[0].label === 'facebook / eid' && out.campaigns[0].signups === 2 && out.totals.signups === 4 && out.totals.revenue === 1500 && out.totals.paid === 2, [out.campaigns, out.totals]);
  ok('Sources: the date range is applied to every table', seen.filter(p => /created_at=gte\.2026-12-01/.test(p)).length >= 3, seen);

  /* admin UI */
  const live = rd('js/portal-admin-live.js'), real = rd('js/portal-admin-real.js');
  ok('Source column in students, payments, applications and Not applied yet', live.includes("T('সোর্স', 'Source')}</th><th>${T('অর্ডার'") && live.includes("T('সোর্স', 'Source')}</th><th>${T('কোর্স / পণ্য'") && live.includes("${esc(a.source || 'Direct')}") && real.includes("esc(t.source || 'Direct')"));
  ok('source filters are sent to the server and a Sources card is on the home page', /&source=/.test(live) && /data-adf="source"/.test(live) && /sourcesCard\(\)/.test(live) && /api\/admin\/sources/.test(live));
  ok('the router knows the sources op', /sources: require\('\.\.\/\.\.\/server\/admin\/sources'\)/.test(rd('api/admin/[op].js')));
  console.log(fails ? fails + ' FAILED' : 'attribution.js: all passed.'); process.exit(fails ? 1 : 0);
})();
