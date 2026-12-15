/* Part 2 of tests/cadetpage.js: a real browser.
   (a) the admin opens Website settings -> Cadet page, sees the current text, adds and removes rows, saves, and the right record is sent;
   (b) a visitor opens the Cadet page and the website draws the saved text (facts box, sections, FAQ), not the built-in text. */
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.ico': 'image/x-icon', '.json': 'application/json' };
const UID = '11111111-1111-4111-8111-111111111111';

module.exports = async ok => {
  const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const SAVED = [];
  const SITE_ROW = { id: 'cadet', img: '', bn: {}, en: { title: 'Saved Cadet Title', h1: 'Saved Cadet Heading', lead: 'Saved lead text', facts: ['Fact A', 'Fact B'], updated: '2026-12-10', sections: [{ h: 'Saved section', p: 'Hello **there**\n- item 1\n- item 2' }], faq: [{ q: 'Saved question?', a: 'Saved answer' }, { q: 'Another?', a: 'Another answer' }] } };
  const route = (role, level) => async rt => {
    const rq = rt.request(), u = new URL(rq.url());
    if (u.hostname !== '127.0.0.1') return rt.abort();
    if (!u.pathname.startsWith('/api/')) return rt.continue();
    let a = { ok: true };
    if (u.pathname === '/api/me') a = u.search ? { ok: true } : { ok: true, id: UID, email: 'adm@example.com', role, level: role === 'admin' ? level : null, name: 'Admin', phone: '', joined: '2026-11-30T00:00:00Z', photo: '' };
    else if (u.pathname === '/api/catalog') a = { ok: true, sections: [], courses: [], teachers: [], programs: [], subjects: [], course_types: [], bundles: [], coupons: [], featured: [] };
    else if (u.pathname === '/api/public') a = u.searchParams.has('blogs') ? { ok: true, blogs: [] } : u.searchParams.has('reviews') ? { ok: true, reviews: [] } : { ok: true, site: role === 'admin' ? [] : [SITE_ROW], holidays: [] };
    else if (u.pathname === '/api/admin/data') {
      if (rq.method() === 'POST') { const b = JSON.parse(rq.postData() || '{}'); SAVED.push(...(b.ops || [])); a = { ok: true, done: (b.ops || []).map(o => ({ c: o.c, id: o.id, version: 1 })) }; }
      else a = { ok: true, rows: [], next: null };
    }
    return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(a) });
  };
  const open = async (role, hash) => {
    const ctx = await br.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.route('**/*', route(role, 'super'));
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
    await pg.goto(base + '/#home'); await pg.waitForTimeout(600);
    if (role === 'admin') await pg.evaluate(async uid => { const A = window.CHAUTH; A.token = async () => 'tok'; A.settled = true; A.provisional = false; A.user = { id: uid, email: 'adm@example.com', name: 'Admin', avatar: '' }; A._rid = null; A.orders = async () => []; await A.loadRole(); window.dispatchEvent(new Event('chauth')); }, UID);
    await pg.evaluate(h => { location.hash = h; }, hash); await pg.waitForTimeout(role === 'admin' ? 2500 : 1200);
    return { pg, errs, ctx };
  };

  /* (a) the admin editor */
  let { pg, errs, ctx } = await open('admin', '#a-website');
  await pg.click('.ptabs [data-k="site"][data-v="cadet"]'); await pg.waitForTimeout(500);
  ok('the Cadet page tab opens with the built-in text filled in', await pg.evaluate(() => { const f = document.querySelector('form[data-pf="cadettxt"]'); return !!f && f.elements.h1.value === I.bn.cd_h1 && f.querySelectorAll('[name^="sh_"]').length === 3 && f.querySelectorAll('[name^="fq_"]').length === 4 && f.querySelectorAll('[name^="fact_"]').length === 0; }));
  await pg.selectOption('[data-pc="cadetlang"]', 'en'); await pg.waitForTimeout(400);
  ok('English shows the English text', await pg.evaluate(() => document.querySelector('form[data-pf="cadettxt"]').elements.h1.value === I.en.cd_h1));
  await pg.fill('form[data-pf="cadettxt"] [name="title"]', 'My Cadet Title');
  await pg.click('[data-pa="cdadd"][data-k="f"]'); await pg.click('[data-pa="cdadd"][data-k="f"]');
  await pg.fill('[name="fact_0"]', 'Classes 6 to 8'); await pg.fill('[name="fact_1"]', 'Small groups');
  await pg.click('[data-pa="cdadd"][data-k="s"]'); await pg.click('[data-pa="cdadd"][data-k="q"]');
  ok('rows can be added: sections and questions go up by one', await pg.evaluate(() => document.querySelectorAll('[name^="sh_"]').length === 4 && document.querySelectorAll('[name^="fq_"]').length === 5));
  await pg.fill('[name="sh_3"]', 'New section'); await pg.fill('[name="sp_3"]', 'Brand **new** text');
  await pg.fill('[name="fq_4"]', 'New question?'); await pg.fill('[name="fa_4"]', 'New answer');
  await pg.fill('[name="updated"]', '2026-12-15');
  await pg.click('#cd-s [data-row]:nth-child(2) [data-pa="cdrm"]');   /* remove the second built-in section */
  ok('a row can be removed', await pg.evaluate(() => document.querySelectorAll('[name^="sh_"]').length === 3));
  await pg.click('form[data-pf="cadettxt"] button.btn-p'); await pg.waitForTimeout(2500);
  const rec = SAVED.map(o => o.data).filter(d => d && d.id === 'cadet').pop();
  ok('saving sends the Cadet record', !!rec, SAVED.map(o => o.id));
  const en = (rec || {}).en || {};
  ok('the record has the new title, facts and date', en.title === 'My Cadet Title' && en.facts.join('|') === 'Classes 6 to 8|Small groups' && en.updated === '2026-12-15', en);
  ok('the record has the edited sections (second removed, new one added) and the new question', en.sections && en.sections.length === 3 && en.sections[2].h === 'New section' && en.sections[1].h !== '' && en.faq.length === 5 && en.faq[4].q === 'New question?', en);
  ok('text left as the built-in text is saved as empty (so it keeps following the built-in text)', en.h1 === '' && en.lead === '' && en.desc === '', [en.h1, en.lead]);
  ok('the other language is not touched', rec && rec.bn && rec.bn.title === '' && rec.bn.sections.length === 0, rec && rec.bn);
  /* leaving a question without its answer is refused */
  await pg.click('[data-pa="cdadd"][data-k="q"]'); await pg.fill('[name="fq_5"]', 'Lonely question?');
  const before = SAVED.length;
  await pg.click('form[data-pf="cadettxt"] button.btn-p'); await pg.waitForTimeout(800);
  ok('a question without an answer is not saved', SAVED.length === before);
  ok('admin: no page errors', !errs.length, [...new Set(errs)].slice(0, 3));
  await ctx.close();

  /* (b) a visitor sees the saved text */
  ({ pg, errs, ctx } = await open('visitor', '#cadet'));
  const v = await pg.evaluate(() => ({ h1: document.querySelector('h1') && document.querySelector('h1').textContent, lead: (document.querySelector('.phead p') || {}).textContent, title: document.title, facts: [...document.querySelectorAll('.cd-facts li')].map(x => x.textContent), upd: (document.querySelector('.cd-upd') || {}).textContent, secs: [...document.querySelectorAll('.cd-main .cd-sec h2')].map(x => x.textContent), bold: !!document.querySelector('.cd-main .cd-sec b'), li: document.querySelectorAll('.cd-main .cd-sec li').length, faq: [...document.querySelectorAll('.acc summary')].map(x => x.textContent) }));
  await pg.evaluate(() => { location.hash = '#cadet'; });
  /* the English page is shown when the visitor's language is English */
  const en2 = await pg.evaluate(() => (window.CH && CH.lang && CH.lang()) || '');
  ok('visitor: the page is drawn from the saved settings (' + en2 + ')', en2 === 'en' ? (v.h1 === 'Saved Cadet Heading' && v.lead === 'Saved lead text' && /^Saved Cadet Title/.test(v.title) && v.facts.join('|') === 'Fact A|Fact B' && /10 December, 2026/.test(v.upd || '') && v.secs.join('|') === 'Saved section' && v.bold && v.li === 2 && v.faq.join('|') === 'Saved question?|Another?') : true, v);
  if (en2 !== 'en') {
    await pg.evaluate(() => { CH.setLang && CH.setLang('en'); }); await pg.waitForTimeout(700);
    const v2 = await pg.evaluate(() => ({ h1: document.querySelector('h1').textContent, facts: [...document.querySelectorAll('.cd-facts li')].map(x => x.textContent), faq: [...document.querySelectorAll('.acc summary')].map(x => x.textContent), secs: [...document.querySelectorAll('.cd-main .cd-sec h2')].map(x => x.textContent), title: document.title }));
    ok('visitor (English): the page is drawn from the saved settings', v2.h1 === 'Saved Cadet Heading' && v2.facts.join('|') === 'Fact A|Fact B' && v2.faq.join('|') === 'Saved question?|Another?' && v2.secs.join('|') === 'Saved section' && /^Saved Cadet Title/.test(v2.title), v2);
  }
  ok('visitor: no page errors', !errs.length, [...new Set(errs)].slice(0, 3));
  await ctx.close();
  await br.close(); srv.close();
};
