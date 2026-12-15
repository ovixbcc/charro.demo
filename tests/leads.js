/* Step 1 of the marketing upgrade: a saved form is one Meta event + one GA4 generate_lead (once per ref, never on failure); ?track_debug=1 prints every event, even on staging. */
const fs = require('fs'), path = require('path'), { JSDOM } = require('jsdom');
const root = path.join(__dirname, '..');
const code = fs.readFileSync(path.join(root, 'js/tracking.js'), 'utf8'), appSrc = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
let fails = 0; const ok = (n, c, d) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  ' + JSON.stringify(d))); if (!c) fails++; };
const tick = (ms = 30) => new Promise(r => setTimeout(r, ms));
async function boot(cfg, url, stub = true) {
  const dom = new JSDOM('<!doctype html><html><head><script></script></head><body></body></html>', { url: 'https://chaatro.com/' + (url || ''), runScripts: 'outside-only' });
  const w = dom.window, calls = [], logs = [];
  w.fetch = () => Promise.resolve({ json: () => Promise.resolve(cfg) });
  w.console.log = function () { logs.push([].slice.call(arguments).map(String).join(' ')); };
  if (stub) w.fbq = function () { calls.push([].slice.call(arguments)); };
  w.eval(code); await tick();
  return { w, calls, logs, leads: () => calls.filter(c => c[0] === 'track' && (c[1] === 'Lead' || c[1] === 'Contact')), dl: () => (w.dataLayer || []).filter(x => x.event === 'generate_lead') };
}
(async () => {
  let t = await boot({ ok: true, metaPixelId: '878787625252008', gtmId: 'GTM-ABC1234' }, '#home');
  t.w.MP.lead('mentor', 'CHT-T-12345'); t.w.MP.lead('mentor', 'CHT-T-12345');
  let l = t.leads();
  ok('mentor application: one Meta Lead named "Mentor application" with event ID lead-<ref>', l.length === 1 && l[0][1] === 'Lead' && l[0][2].content_name === 'Mentor application' && l[0][3].eventID === 'lead-CHT-T-12345', l);
  ok('the GA4-only key never reaches Meta', l.length === 1 && !Object.keys(l[0][2]).some(k => k[0] === '_'), l);
  ok('GA4 generate_lead with lead_type mentor, once', t.dl().length === 1 && t.dl()[0].lead_type === 'mentor' && t.dl()[0].event_id === 'lead-CHT-T-12345', t.dl());
  t.w.MP.lead('institution', 'CHT-I-777');
  l = t.leads();
  ok('institution: Meta Lead "Institution application", id lead-<ref>', l.length === 2 && l[1][2].content_name === 'Institution application' && l[1][3].eventID === 'lead-CHT-I-777', l);
  ok('institution: GA4 lead_type institution', t.dl().length === 2 && t.dl()[1].lead_type === 'institution', t.dl());
  t.w.MP.lead('contact', 'x1'); t.w.MP.lead('contact');
  l = t.leads();
  ok('contact: Meta Contact "Contact form" with an event ID contact-…', l.length === 4 && l[2][1] === 'Contact' && /^contact-/.test(l[2][3].eventID) && l[2][2].content_name === 'Contact form', l);
  ok('a contact message with no reference gets its own random ID', l[3][3].eventID !== l[2][3].eventID && /^contact-[a-z0-9]{6,}$/.test(l[3][3].eventID), l[3]);
  ok('GA4 lead_type contact', t.dl().length === 4 && t.dl()[2].lead_type === 'contact', t.dl());
  const n = t.calls.length;
  t.w.MP.lead('mentor', ''); t.w.MP.lead('nonsense', 'a'); t.w.MP.lead(null, null); t.w.MP.lead('mentor', '<script>'.slice(0, 0));
  ok('a missing reference or an unknown kind sends nothing, and never throws', t.calls.length === n);

  /* the page code: only a saved form counts */
  const i = appSrc.indexOf('const j = await r.json()'), body = appSrc.slice(i, appSrc.indexOf('finally { if (!keep) subBusy.hide(); }', i));
  const lead = body.indexOf('MP.lead('), fail = body.indexOf('return { ok: false, msg };');
  ok('MP.lead is called after the failure return, so errors (ALREADY_APPLIED, TOO_MANY, invalid…) never count', lead > fail && fail > 0, [lead, fail]);
  ok('the bots\' pretend success is not counted', /j\.ref !== 'CHT-X-00000'/.test(body));
  ok('the call is wrapped so a tracking problem cannot break the form', /try \{ if \(window\.MP[^\n]*MP\.lead\([^\n]*\} catch/.test(body));

  /* staging: no IDs at all */
  t = await boot({ ok: true, metaPixelId: null, gtmId: null }, '');
  t.w.MP.lead('mentor', 'CHT-T-1');
  ok('without ?track_debug nothing is printed and nothing is sent', t.logs.length === 0 && t.calls.length === 0, [t.logs, t.calls]);
  t = await boot({ ok: true, metaPixelId: null, gtmId: null }, '?track_debug=1#home');
  t.w.MP.lead('mentor', 'CHT-T-1'); t.w.MP.purchase('TX1', 900, 'c1');
  const out = t.logs.join('\n');
  ok('debug on staging prints the Meta event with name, params and event ID', /Meta Pixel -> Lead \{"content_name":"Mentor application"\} event ID: lead-CHT-T-1/.test(out), out);
  ok('debug prints the GA4 dataLayer event too', /GA4 dataLayer -> \{"event":"generate_lead","lead_type":"mentor","event_id":"lead-CHT-T-1"\}/.test(out), out);
  ok('debug shows other events (PageView, Purchase) and still sends nothing', /Meta Pixel -> PageView/.test(out) && /Meta Pixel -> Purchase/.test(out) && /"event":"purchase"/.test(out) && t.calls.length === 0, out);
  t = await boot({ ok: true, metaPixelId: null, gtmId: null }, '#home?track_debug=1');
  t.w.MP.lead('contact', 'c9');
  ok('the switch also works inside the # part', /Meta Pixel -> Contact/.test(t.logs.join('\n')), t.logs);
  t.w.MP.lead('contact', 'c10'); const dbg1 = t.logs.length;
  const sw = await boot({ ok: true, metaPixelId: null }, '?track_debug=1');
  ok('the switch is remembered for the tab (so route changes keep printing)', sw.w.sessionStorage.getItem('chaatro_track_debug') === '1');
  console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
})();
