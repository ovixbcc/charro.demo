/* The home banner "Next Cadet by Ex-Cadets" in a real browser (desktop and phone), and who counts as a cadet mentor. */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..');
const C = require(path.join(ROOT, 'server/catalog.js'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (!path.extname(p)) p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
let bad = 0; const ok = (name, cond, extra) => { if (cond) console.log('PASS', name); else { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
const two = s => ({ bn: s, en: s });
const mentor = (n, name, cadet) => ({ id: n + n + n + n + n + n + n + n + '-2222-4222-8222-222222222222', n: two(name), inst: two('BUET'), inst2: two(''), dept: two('CSE'), yr: two(''), subs: [], exp: 2, bio: two('I teach maths.'), rating: 0, reviews: 0, stu: 0, badges: {}, color: '#8C52FF', video: '', web: { tagline: 'Mentor', edu: [{ t: 'HSC', o: cadet ? 'Jhenidah Cadet Collage' : 'Dhaka College' }] }, photo: '', cadet });
const T = [mentor('1', 'Rafi Cadet', true), mentor('2', 'Nusrat Civil', false)];
const course = (id, program, teacher) => ({ id, program, subject: 'math', teacher, title: two('Course ' + id), formats: ['group'], free: true, seats: 7, state: 'live', kind: 'regular', start: '2027-01-10', time: '20:00', dur: 60, enrolled: 0, reviews: 0, rating: 0, fromPrice: 0, medium: 'bn', days: [], secs: [] });
const K = [course('c1', 'cadet', T[0].id), course('c2', 'ssc', T[1].id)];

(async () => {
  /* who is a cadet mentor */
  const app = (institution, institution2) => ({ institution, institution2, video_url: 'https://youtu.be/abc12345678', bio: 'I teach mathematics.' });
  const web = edu => ({ tagline: 'Mentor', edu: edu || [{ t: 'BSc', o: 'BUET' }] });
  const yes = [[app('Rajshahi Cadet College'), web()], [app('BUET', 'barisal cadet collage'), web()], [app('ঝিনাইদহ ক্যাডেট কলেজ'), web()], [app('BUET'), web([{ t: 'SSC', o: 'Comilla Cadet College' }])], [app('BUET'), web([{ t: 'HSC, Sylhet Cadet-College', o: '' }])]];
  ok('a cadet college in either institution or in education counts, whatever stands before it', yes.every(x => C.isCadetMentor(x[0], x[1])), yes.map(x => C.isCadetMentor(x[0], x[1])));
  ok('no cadet college, or only "cadet coaching", does not count', !C.isCadetMentor(app('BUET', 'Dhaka College'), web()) && !C.isCadetMentor(app('Uttara Cadet Coaching'), web()));
  ok('an incomplete profile is not listed', !C.isCadetMentor(Object.assign(app('Pabna Cadet College'), { video_url: '' }), web()) && !C.isCadetMentor(app('Pabna Cadet College'), { tagline: '', edu: [] }) && !C.isCadetMentor(app('Pabna Cadet College'), {}));

  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
  for (const vp of [{ width: 1280, height: 900 }, { width: 900, height: 900 }, { width: 390, height: 844 }, { width: 320, height: 700 }]) {
    const w = vp.width, ctx = await br.newContext({ viewport: vp });
    await ctx.route('**/*', rt => { const u = new URL(rt.request().url()); if (u.hostname !== '127.0.0.1') return rt.abort();
      if (!u.pathname.startsWith('/api/')) return rt.continue();
      const a = u.pathname === '/api/catalog' ? { ok: true, courses: K, teachers: T, sections: [] } : { ok: true, site: [], holidays: [], reviews: [], blogs: [], webinars: [] };
      return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(a) }); });
    if (w < 1000) await ctx.addInitScript(() => { try { if (!localStorage.getItem('chaatro-lang')) localStorage.setItem('chaatro-lang', 'bn'); } catch (e) {} });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(base + '/'); await pg.waitForSelector('#app .ncb'); await pg.waitForSelector('#boot-splash', { state: 'detached' }).catch(() => {}); await pg.waitForTimeout(800);
    ok(w + ': the banner sits between the slider and "Browse by program"', await pg.evaluate(() => { const b = document.querySelector('#app .ncb-sec'); return b.previousElementSibling.matches('section.banner') && !!b.nextElementSibling.querySelector('.pcard'); }));
    const m = await pg.evaluate(() => { const r = e => e.getBoundingClientRect(), b = [...document.querySelectorAll('.ncb-b a')], card = document.querySelector('.ncb'), sl = r(document.querySelector('#app .slides')), c = r(card); return { a: [r(b[0]).width, r(b[0]).height, r(b[1]).width, r(b[1]).height], size: b.map(x => getComputedStyle(x).fontSize), h: c.height, side: [c.left - sl.left, c.right - sl.right], radius: parseFloat(getComputedStyle(card).borderTopLeftRadius), border: parseFloat(getComputedStyle(card).borderLeftWidth), photo: !!card.querySelector('img'), bottom: Math.max(r(b[0]).bottom, r(b[1]).bottom) + scrollY, fit: b.every(x => x.scrollWidth <= x.clientWidth + 1), page: document.documentElement.scrollWidth, text: card.innerText }; });
    ok(w + ': two equal buttons, same text size, nothing cut off', Math.abs(m.a[0] - m.a[2]) < 1 && Math.abs(m.a[1] - m.a[3]) < 1 && m.a[1] >= 44 && m.size[0] === m.size[1] && m.fit, m);
    ok(w + ': a slim bordered box, as wide as the slider, with no photo', !m.photo && m.h <= (w > 860 ? 100 : 130) && Math.abs(m.side[0]) < 1 && Math.abs(m.side[1]) < 1 && m.border > 0 && m.radius > 0 && m.page <= w, m);
    if (w === 1280 || w === 390) ok(w + ': both buttons are on the first screen', m.bottom <= vp.height, m.bottom);
    ok(w + ': the words are in the chosen language', /NEXT CADETS/i.test(m.text) && (w < 1000 ? /এক্সক্লুসিভ/.test(m.text) && /ক্যাডেট কোর্স/.test(m.text) && /ক্যাডেট মেন্টর/.test(m.text) : /Exclusive mentorship program/.test(m.text) && /Cadet courses/.test(m.text) && /Cadet mentors/.test(m.text)), m.text);
    if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT + w + '.png' , fullPage: true });
    await pg.click('.ncb-b a >> nth=0'); await pg.waitForTimeout(900);
    ok(w + ': "Cadet courses" opens only the cadet courses, with the filters', /\/courses\/cadet$/.test(pg.url()) && await pg.locator('#results article.cc').count() === 1 && await pg.locator('#filter select').count() > 2, { url: pg.url(), n: await pg.locator('#results > *').count() });
    const bnw = w < 1000, head = () => pg.evaluate(() => { const s = document.querySelector('#app .ncs'), h = document.querySelector('#app .phead h1'); return { strip: !!s && /NEXT CADETS/.test(s.textContent), h1: h && h.textContent, title: document.title, chips: document.querySelectorAll('#app .chips').length, grad: h && getComputedStyle(h.closest('.wrap')).backgroundImage.includes('gradient'), wide: document.documentElement.scrollWidth }; });
    let hd = await head();
    ok(w + ': the cadet course page has the program banner, its own heading and no program buttons', hd.strip && hd.h1 === (bnw ? 'ক্যাডেট অ্যাডমিশন অনলাইন কোর্স, এক্স-ক্যাডেট টিচারদের' : 'Cadet Admission Online Courses by Ex-Cadet Teachers') && hd.title.startsWith(hd.h1) && hd.chips === 0 && hd.grad && hd.wide <= w, hd);
    await pg.click('#app [data-act="reset"]'); await pg.waitForTimeout(600);
    ok(w + ': "Clear filters" stays on cadet courses', await pg.locator('#results article.cc').count() === 1 && (await head()).chips === 0);
    await pg.goBack(); await pg.waitForSelector('.ncb'); await pg.waitForTimeout(500);
    await pg.click('.ncb-b a >> nth=1'); await pg.waitForTimeout(900);
    let t = await pg.locator('#app').innerText();
    ok(w + ': "Cadet mentors" lists only cadet mentors', /\/mentors\/cadet$/.test(pg.url()) && await pg.locator('#tresults .tcard').count() === 1 && /Rafi Cadet/.test(t) && !/Nusrat Civil/.test(t), { url: pg.url(), t: t.slice(0, 200) });
    const want = w < 1000 ? 'ঝিনাইদহ ক্যাডেট কলেজ' : 'Jhenaidah Cadet College';
    const opts = await pg.locator('select[data-tf="inst"] option').allInnerTexts();
    ok(w + ': the institution list holds only cadet colleges, tidily spelled', opts.length === 2 && opts[1] === want, opts);
    ok(w + ': the mentor card names the cadet college', (await pg.locator('#tresults .tcard').innerText()).includes(want));
    await pg.selectOption('select[data-tf="inst"]', want); await pg.waitForTimeout(300);
    ok(w + ': choosing the college keeps its mentor', await pg.locator('#tresults .tcard').count() === 1);
    ok(w + ': the mentor page has the program banner', (await head()).strip);
    await pg.reload(); await pg.waitForSelector('#tresults .tcard'); await pg.waitForTimeout(500);
    ok(w + ': the same list after a reload', await pg.locator('#tresults .tcard').count() === 1);
    await pg.click('.ncb-all a'); await pg.waitForTimeout(900);
    ok(w + ': "All mentors" shows everyone', /\/mentors$/.test(pg.url()) && await pg.locator('#tresults .tcard').count() === 2, pg.url());
    ok(w + ': no page errors', !errs.length, errs.slice(0, 3)); await ctx.close();
  }
  console.log(bad ? bad + ' failed' : 'all passed'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
