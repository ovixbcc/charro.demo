/* The home page animation is switched off for now; switched on here, so it keeps working. In a real browser: it replaces the old two-banner strip, moves by itself, shows one caption
   at a time in the chosen language, and stands still on its last scene for anyone who asks for less motion. */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (!path.extname(p)) p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const two = s => ({ bn: s, en: s });
const T = { id: '22222222-2222-4222-8222-222222222222', n: two('Nusrat Jahan'), inst: two('BUET'), inst2: two(''), dept: two('CSE'), yr: two(''), subs: [], exp: 2, bio: two('x'), rating: 0, reviews: 0, stu: 0, badges: {}, color: '#8C52FF' };
const C = { id: 'c1', pid: '100001', teacher: T.id, state: 'live', subject: 'math', program: 'ssc', kind: 'regular', medium: 'bm', formats: ['group'], base: 3000, months: 1, cpw: 1, weeks: 4, start: '2027-01-16', seats: 7, days: ['sat'], time: two('7 PM'), title: two('A course'), short: two('x'), long: two('x'), syllabus: [], rating: 0, reviews: 0, enrolled: 0 };
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
  let bad = 0; const ok = (name, cond, extra) => { if (cond) console.log('PASS', name); else { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
  for (const [vp, motion] of [[{ width: 1280, height: 900 }, 'no-preference'], [{ width: 390, height: 844 }, 'no-preference'], [{ width: 390, height: 844 }, 'reduce']]) {
    const w = vp.width + (motion === 'reduce' ? ' less motion' : ''), ctx = await br.newContext({ viewport: vp, reducedMotion: motion });
    await ctx.route('**/*', rt => { const u = new URL(rt.request().url()); if (u.hostname !== '127.0.0.1') return rt.abort(); if (!u.pathname.startsWith('/api/')) return rt.continue();
      const a = u.pathname === '/api/catalog' ? { ok: true, courses: [C], teachers: [T], sections: [] } : { ok: true, site: [], holidays: [], reviews: [], blogs: [], webinars: [] };
      return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(a) }); });
    const off = await ctx.newPage(); await off.goto(base + '/#home'); await off.waitForTimeout(1500);
    ok(w + ': the section is switched off: the home page has no animation', await off.evaluate(() => !!document.querySelector('#filter') && !document.querySelector('.ha, .ha-sec')));
    await off.close(); await ctx.addInitScript(() => { window.CHAATRO_HOME_ANIM = true; });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(base + '/#home'); await pg.waitForTimeout(1800); await pg.locator('.ha').scrollIntoViewIfNeeded(); await pg.waitForTimeout(400);
    const look = () => pg.evaluate(() => ({ on: [...document.querySelectorAll('.ha-cap.on')].map(e => e.textContent), dots: [...document.querySelectorAll('.ha svg circle')].length, html: document.querySelector('.ha svg').innerHTML, old: !!document.querySelector('.hw-w'), bg: getComputedStyle(document.querySelector('.ha-sec')).backgroundColor, wide: document.documentElement.scrollWidth - innerWidth }));
    const a = await look(); await pg.waitForTimeout(700); const b = await look();
    ok(w + ': the animation is there instead of the old strip, on white', a.dots > 10 && !a.old && a.bg === 'rgb(255, 255, 255)', [a.dots, a.old, a.bg]);
    ok(w + ': one caption at a time', a.on.length === 1, a.on);
    ok(w + ': nothing makes the page wider than the screen', a.wide <= 0, a.wide);
    if (motion === 'reduce') ok(w + ': it stands still on the last scene', a.html === b.html && /সঠিক মেন্টর|right mentor/.test(a.on[0]), a.on);
    else {
      ok(w + ': it moves by itself', a.html !== b.html);
      const caps = await pg.evaluate(() => [1, 4, 6, 9, 11].map(t => { CHHA.seek(t); return document.querySelector('.ha-cap.on').textContent; }));
      ok(w + ': the five captions come in turn over 12 seconds', new Set(caps).size === 5 && /১:১|1:1/.test(caps[2]) && /১:৭|1:7/.test(caps[3]), caps);
    }
    ok(w + ': its words are Bangla even on the English site, and the mentor dot says "right mentor"', await pg.evaluate(() => document.documentElement.lang !== 'bn' && /সঠিক মেন্টর/.test(document.querySelector('.ha svg').textContent) && !/Mentor|Parent|child/.test(document.querySelector('.ha').textContent)));
    await pg.click('.ha button[data-act="hafind"]'); await pg.waitForTimeout(900);
    ok(w + ': the button takes the visitor down to the mentor finder', await pg.evaluate(() => { const r = document.querySelector('#filter').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }));
    await pg.goto(base + '/#teachers'); await pg.waitForTimeout(800); await pg.goto(base + '/#home'); await pg.waitForTimeout(900);
    ok(w + ': it is drawn again after leaving and coming back', (await look()).dots > 10);
    ok(w + ': no page errors', !errs.length, errs.slice(0, 3)); await ctx.close();
  }
  console.log(bad ? bad + ' failed' : 'all passed'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
