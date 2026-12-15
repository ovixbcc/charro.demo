/* Cadet College page, editable from the admin (Website settings -> Cadet page).
   Part 1 (no browser): the shared text maker, the saved-record rules, the server page (title, description, H1, lead, facts box,
     sections, FAQ items, FAQPage data made from the same items, hero picture, Bangla page), the picture address, fallbacks
     (nothing saved / database down = the built-in text), and that typed text can never become HTML.
   Part 2 (real browser): the admin editor opens with the current text, a section and a question can be added and removed,
     saving sends the right record, and the website draws the saved text.
   node tests/cadetpage.js */
const path = require('path'), http = require('http'), fs = require('fs');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + (got === undefined ? '' : '  got: ' + JSON.stringify(got).slice(0, 300))); } };

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const DATA = 'data:image/png;base64,' + PNG;
const REC = {
  id: 'cadet', img: DATA,
  bn: { title: 'ক্যাডেট ভর্তি গাইড', desc: 'বাংলা বর্ণনা', h1: 'ক্যাডেট কলেজ ভর্তি', lead: 'বাংলা লিড', alt: 'ক্লাসের ছবি', updated: '2026-12-10', facts: ['ক্লাস ৬ থেকে ৮'], sections: [{ h: 'বাংলা সেকশন', p: 'লেখা **মোটা**' }], faq: [{ q: 'বাংলা প্রশ্ন?', a: 'বাংলা উত্তর' }] },
  en: { title: 'Cadet College Admission Guide', desc: 'A custom English description for the Cadet page that is long enough.', h1: 'Cadet admission', lead: 'Custom lead', alt: 'A live class', updated: '2026-12-10',
    facts: ['Classes 6 to 8', 'Live, small groups'], sections: [{ h: 'Why us', p: 'We teach **well**.\n\n- Point one\n- Point two' }, { h: 'Second', p: 'Plain text & more, 5 < 6' }],
    faq: [{ q: 'First question?', a: 'First answer' }, { q: 'Second "quoted" question?', a: 'Answer with **bold**' }, { q: 'Third?', a: 'Third answer' }] },
};
let DB = { cadet: REC }, DBDOWN = false, SBON = true;
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => SBON,
  rest: async p => {
    if (DBDOWN) throw new Error('db down');
    const m = /collection=eq\.([a-z_]+)/.exec(p); if (!m) return [];
    if (m[1] === 'site') { const idm = /data->>id=eq\.([^&]+)/.exec(p); const k = idm && decodeURIComponent(idm[1]); return DB[k] ? [{ data: DB[k] }] : []; }
    return [];
  },
  restPage: async p => { const m = /collection=eq\.([a-z_]+)/.exec(p); return { rows: m && m[1] === 'site' ? Object.keys(DB).map(k => ({ data: DB[k] })) : [], total: 0 }; } } };

const call = query => new Promise(resolve => {
  const h = require('../api/public');
  const res = { _h: {}, statusCode: 200, setHeader(k, v) { this._h[k] = v; }, status(c) { this.statusCode = c; return this; }, send(b) { resolve({ code: this.statusCode, h: this._h, body: String(b) }); }, json(b) { resolve({ code: this.statusCode, h: this._h, body: JSON.stringify(b) }); }, end(b) { resolve({ code: this.statusCode, h: this._h, body: b }); }, writeHead(c, hh) { this.statusCode = c; Object.assign(this._h, hh || {}); } };
  Promise.resolve(h({ method: 'GET', query }, res));
});
const ld = html => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));

(async () => {
  const K = require('../js/cadet-page.js'), P = require('../server/pages'), C = P.content();
  const IEN = C.I.en, IBN = C.I.bn;

  /* ---- the text maker ---- */
  let R = K.resolve(null, 'en', IEN);
  ok('nothing saved: the built-in title, heading and lead', R.title === IEN.cd_title && R.h1 === IEN.cd_h1 && R.lead === IEN.cd_lead, R.title);
  ok('nothing saved: three sections and four questions', R.sections.length === 3 && R.faq.length === 4 && !R.facts.length && !R.updated && !R.img, [R.sections.length, R.faq.length]);
  R = K.resolve({ en: { title: '', sections: [], faq: [{ q: 'q only', a: '' }], facts: ['', '  '], updated: 'tomorrow' } }, 'en', IEN);
  ok('empty fields, empty lists and a bad date fall back', R.title === IEN.cd_title && R.sections.length === 3 && R.faq.length === 4 && !R.facts.length && R.updated === '', R);
  R = K.resolve(REC, 'en', IEN);
  ok('saved text wins', R.title === REC.en.title && R.h1 === 'Cadet admission' && R.sections.length === 2 && R.faq.length === 3 && R.facts.length === 2 && R.updated === '2026-12-10' && R.alt === 'A live class', R);
  ok('the picture description defaults to the heading', K.resolve({ en: { h1: 'Hello' } }, 'en', IEN).alt === 'Hello');
  ok('one language does not leak into the other', K.resolve(REC, 'bn', IBN).h1 === 'ক্যাডেট কলেজ ভর্তি' && K.resolve({ en: REC.en }, 'bn', IBN).h1 === IBN.cd_h1);
  ok('the date reads well in English', K.dateText('2026-12-10', 'en') === '10 December, 2026', K.dateText('2026-12-10', 'en'));
  ok('Bangla date uses Bangla digits', K.dateText('2026-12-10', 'bn') === '১০ ডিসেম্বর ২০২৬', K.dateText('2026-12-10', 'bn'));
  const rich = K.rich('A **bold** and *it* <script>alert(1)</script>\n- one\n- two\n\nNext & more');
  ok('formatted text: bold, italic, list, paragraph', /<b>bold<\/b>/.test(rich) && /<i>it<\/i>/.test(rich) && /<ul><li>one<\/li><li>two<\/li><\/ul>/.test(rich) && /<p>Next &amp; more<\/p>/.test(rich), rich);
  ok('typed HTML never becomes HTML', !/<script/i.test(rich) && /&lt;script&gt;/.test(rich), rich);

  /* ---- the rules for a saved record ---- */
  const { check } = require('../api/admin/_collections');
  const good = JSON.parse(JSON.stringify(REC));
  ok('the saved record is accepted', check('site', good).ok === true, check('site', good));
  ok('an empty record (nothing typed yet) is accepted', check('site', { id: 'cadet', img: '', bn: { title: '', desc: '', h1: '', lead: '', alt: '', updated: '', facts: [], sections: [], faq: [] }, en: { title: '', desc: '', h1: '', lead: '', alt: '', updated: '', facts: [], sections: [], faq: [] } }).ok);
  const bad = f => { const c = JSON.parse(JSON.stringify(REC)); f(c); return check('site', c); };
  ok('a tag in the text is refused', !bad(c => { c.en.sections[0].p = 'x <script>'; }).ok);
  ok('a wrong date is refused', !bad(c => { c.en.updated = '10/12/2026'; }).ok);
  ok('too many facts are refused', !bad(c => { c.en.facts = Array(13).fill('x'); }).ok);
  ok('a non-image picture is refused', !bad(c => { c.img = 'javascript:alert(1)'; }).ok);
  ok('a missing language is refused', !bad(c => { delete c.bn; }).ok);

  /* ---- the server page ---- */
  let r = await call({ page: 'cadet-college-admission' });
  const html = r.body, L = ld(html);
  ok('the page answers 200', r.code === 200, r.code);
  ok('title and description are the saved ones', /<title>Cadet College Admission Guide<\/title>/.test(html) && html.includes('<meta name="description" content="A custom English description for the Cadet page that is long enough.">'));
  ok('H1 and lead are in the first HTML', /<h1>Cadet admission<\/h1><p>Custom lead<\/p>/.test(html));
  ok('the same address as before', html.includes('<link rel="canonical" href="https://www.chaatro.com/cadet-college-admission">'));
  ok('"at a glance" box with both facts and the date', /<aside class="cd-facts"[^>]*><h2>At a glance<\/h2><ul><li>Classes 6 to 8<\/li><li>Live, small groups<\/li><\/ul><p class="cd-upd">Last updated: <time datetime="2026-12-10">10 December, 2026<\/time>/.test(html));
  ok('every section is there with its formatted text', /<h2>Why us<\/h2><p>We teach <b>well<\/b>\.<\/p><ul><li>Point one<\/li><li>Point two<\/li><\/ul>/.test(html) && /<h2>Second<\/h2><p>Plain text &amp; more, 5 &lt; 6<\/p>/.test(html));
  ok('every FAQ item is shown', ['First question?', 'Third?'].every(q => html.includes('<h3>' + q + '</h3>')) && html.includes('<h3>Second &quot;quoted&quot; question?</h3>'));
  const faq = L.find(o => o['@type'] === 'FAQPage');
  ok('FAQPage data has exactly the FAQ items of the page', faq && faq.mainEntity.length === 3 && faq.mainEntity[1].name === 'Second "quoted" question?' && faq.mainEntity[1].acceptedAnswer.text === 'Answer with bold' && faq.mainEntity[0].name === 'First question?', faq);
  ok('a WebPage with the last-updated date is added', L.some(o => o['@type'] === 'WebPage' && o.dateModified === '2026-12-10'));
  ok('breadcrumbs use the saved heading', L.some(o => o['@type'] === 'BreadcrumbList' && o.itemListElement.some(i => i.name === 'Cadet admission')));
  const pic = /<img class="cd-hero" src="([^"]+)" alt="A live class"/.exec(html);
  ok('hero picture: a short address with a fingerprint and its alt text', pic && /^\/api\/public\?thumb=site\.cadet&amp;v=[a-z0-9]+$/.test(pic[1]), pic && pic[1]);
  ok('the page never carries the picture itself', !html.includes('base64,'), html.length);
  ok('the share preview uses the same picture', html.includes('<meta property="og:image" content="https://www.chaatro.com/api/public?thumb=site.cadet'));
  const boot = /<script type="application\/json" id="cadet-data">([\s\S]*?)<\/script>/.exec(html);
  ok('the website gets a copy of the settings to start from (no raw "<")', boot && !/<[a-z]/i.test(boot[1]) && JSON.parse(boot[1].replace(/\\u003c/g, '<')).en.h1 === 'Cadet admission');

  /* the Bangla page */
  r = await call({ page: 'cadet-college-admission', lang: 'bn' });
  ok('Bangla page: saved Bangla heading, lead, title and date', r.code === 200 && /<h1>ক্যাডেট কলেজ ভর্তি<\/h1><p>বাংলা লিড<\/p>/.test(r.body) && /<title>ক্যাডেট ভর্তি গাইড<\/title>/.test(r.body) && r.body.includes('১০ ডিসেম্বর ২০২৬'));
  ok('Bangla page: its own address and one FAQ item', r.body.includes('href="https://www.chaatro.com/bn/cadet-college-admission"') && ld(r.body).find(o => o['@type'] === 'FAQPage').mainEntity.length === 1);
  ok('Bangla page: links stay on the Bangla pages', /<a href="\/bn\/courses">/.test(r.body));

  /* fallbacks: nothing saved, the database down, no database at all -> the built-in page, never an error */
  for (const [label, set] of [['nothing saved', () => { DB = {}; }], ['database down', () => { DB = { cadet: REC }; DBDOWN = true; }], ['no database', () => { DBDOWN = false; SBON = false; }]]) {
    set(); r = await call({ page: 'cadet-college-admission' });
    ok(label + ': the built-in page (200, built-in title, 4 questions, no picture)', r.code === 200 && r.body.includes('<title>' + IEN.cd_title.replace(/&/g, '&amp;') + '</title>') && (ld(r.body).find(o => o['@type'] === 'FAQPage') || { mainEntity: [] }).mainEntity.length === 4 && !/class="cd-hero"|id="cadet-data"/.test(r.body), [r.code]);
  }
  DB = { cadet: REC }; DBDOWN = false; SBON = true;

  /* the picture address */
  const q = new URL('http://x' + pic[1].replace(/&amp;/g, '&')).searchParams;
  r = await call({ thumb: q.get('thumb'), v: q.get('v') });
  ok('the picture address serves the real image, cached for a year', r.code === 200 && r.h['Content-Type'] === 'image/png' && Buffer.isBuffer(r.body) && r.body.equals(Buffer.from(PNG, 'base64')) && /max-age=31536000/.test(r.h['Cache-Control']), [r.code, r.h]);
  for (const b of ['site.other', 'site.', 'site.../x']) { r = await call({ thumb: b }); ok('refused: ' + b, r.code === 404, r.code); }
  /* the website settings list carries a short address, not the picture */
  const pub = await call({});
  const rows = JSON.parse(pub.body).site, cadetRow = rows.find(x => x.id === 'cadet');
  ok('/api/public sends the picture as a short address', cadetRow && /^\/api\/public\?thumb=site\.cadet&v=[a-z0-9]+$/.test(cadetRow.img) && !pub.body.includes('base64,'), cadetRow && cadetRow.img);
  ok('the saved record is untouched', REC.img === DATA);

  console.log(fail ? fail + ' failed (part 1)' : 'part 1: all ' + pass + ' passed');
  if (fail) process.exit(1);
  await require('./cadetpage-browser')(ok);
  console.log(fail ? fail + ' failed' : 'all ' + pass + ' passed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL crash', e); process.exit(1); });
