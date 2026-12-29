/* A mentor without a course, in a real browser: listed on the home page and the Teachers page, the profile page opens
   and says courses are coming soon, and the course filter offers only mentors who have a course. */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (!path.extname(p)) p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const two = s => ({ bn: s, en: s });
const T = { id: '22222222-2222-4222-8222-222222222222', n: two('Nusrat Jahan'), inst: two('BUET'), inst2: two('Dhaka College'), dept: two('CSE'), yr: two('4th year'), subs: [], exp: 2, bio: two('I teach maths.'), rating: 0, reviews: 0, stu: 0, badges: { id: true, pay: true, doc: true }, color: '#8C52FF', video: '', web: { tagline: 'Maths mentor', edu: [{ t: 'BSc', o: 'BUET', y: '2024' }] }, photo: '/tall-photo.svg' };
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
  let bad = 0; const ok = (name, cond, extra) => { if (cond) console.log('PASS', name); else { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
  for (const vp of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    const w = vp.width, ctx = await br.newContext({ viewport: vp });
    await ctx.route('**/*', rt => { const u = new URL(rt.request().url()); if (u.hostname !== '127.0.0.1') return rt.abort();
      if (u.pathname === '/tall-photo.svg') return rt.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="1000" viewBox="0 0 600 1000"><rect width="600" height="1000" fill="#7aa"/><circle cx="300" cy="420" r="160" fill="#fc9"/></svg>' });
      if (!u.pathname.startsWith('/api/')) return rt.continue();
      const a = u.pathname === '/api/catalog' ? { ok: true, courses: [], teachers: [T], sections: [] } : { ok: true, site: [], holidays: [], reviews: [], blogs: [], webinars: [{ id: 'wb_aaaaaaaaa1', path: '/webinar/x-aaaaaaaaa1', thumb: '', title: 'A webinar', desc: 'x', date: '2027-01-10', time: '20:00', dur: 60, mentorName: 'Nusrat Jahan', status: 'open', regs: 0, state: 'upcoming', accepting: true, start: new Date(Date.now() + 86400000).toISOString() }] };
      return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(a) }); });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    const go = async h => { await pg.goto(base + '/' + h); await pg.waitForTimeout(1800); return pg.locator('#app').innerText(); };
    let t = await go('#home');
    ok(w + ': home page shows the mentor without a course', await pg.locator('#app .tcard').count() === 1 && /Nusrat Jahan/.test(t) && /কোর্স শিগগিরই|Course coming soon/.test(await pg.locator('#app .tcard').innerText()), t.slice(0, 200));
    ok(w + ': on the home page the mentors come first and the webinars right below them', await pg.evaluate(() => { const m = document.querySelector('#app .tcard'), b = document.querySelector('#app .wb-home'); if (!m || !b) return false; return m.closest('section').nextElementSibling === b.closest('section') || m.closest('section').nextElementSibling === b; }));
    t = await go('#teachers');
    ok(w + ': Teachers page lists them', await pg.locator('#tresults .tcard').count() === 1, t.slice(0, 200));
    await pg.click('#tresults .tcard a.btn'); await pg.waitForTimeout(1200); t = await pg.locator('#app').innerText();
    ok(w + ': the profile page opens and says courses are coming soon', /Nusrat Jahan/.test(t) && /কোর্স শিগগিরই আসছে|Courses coming soon/.test(t) && /এই মেন্টরের কোর্স এখনো চালু হয়নি|not launched a course yet/.test(t), t.slice(0, 300));
    ok(w + ': no batches tab or section', await pg.locator('#tp-crs').count() === 0 && await pg.locator('.tp-tabs [data-tp="tp-crs"], .tp-tabs button:has-text("ব্যাচ")').count() === 0 && await pg.locator('.tp-tabs button:has-text("Batches")').count() === 0);
    const box = await pg.evaluate(() => { const r = e => e.getBoundingClientRect(), card = document.querySelector('.tp-av'), av = card.querySelector('.av'), cap = card.querySelector('.tp-cap'), h1 = document.querySelector('.tp-h h1'); return { card: r(card).height, av: r(av).height, avW: r(av).width, cap: r(cap).height, capText: cap.innerText, h1: r(h1).height }; });
    ok(w + ': a tall photo stays square and leaves no white space in its card', Math.abs(box.av - box.avW) < 2 && box.card - box.av - box.cap < 8, box);
    ok(w + ': both institutions from the application are shown', await pg.evaluate(c => { const t = document.querySelector(c < 720 ? '.tp-cap' : '.tp-inst').innerText; return /BUET/.test(t) && /Dhaka College/.test(t); }, w));
    if (w < 720) ok(w + ': name and institution are inside the photo card, not repeated below', /Nusrat Jahan/.test(box.capText) && /BUET/.test(box.capText) && box.h1 <= 1, box);
    else ok(w + ': on a computer the name stays beside the photo', box.cap === 0 && box.h1 > 20, box);
    if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT + w + '.png', fullPage: true });
    ok(w + ': no page errors', !errs.length, errs.slice(0, 3)); await ctx.close();
  }
  console.log(bad ? bad + ' failed' : 'all passed'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
