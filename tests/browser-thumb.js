/* Course thumbnails in a real browser: whatever the uploaded shape, the card shows a 16:9 box with nothing drawn over
   the picture; a course without a thumbnail keeps the drawn artwork and its labels. */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (!path.extname(p)) p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const two = s => ({ bn: s, en: s });
const svg = (w, h) => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#369"/></svg>`);
const T = { id: '22222222-2222-4222-8222-222222222222', n: two('Nusrat Jahan'), inst: two('BUET'), inst2: two(''), dept: two('CSE'), yr: two(''), subs: [], exp: 2, bio: two('x'), rating: 0, reviews: 0, stu: 0, badges: {}, color: '#8C52FF' };
const mk = (id, thumb) => ({ id, pid: '10000' + id.slice(1), teacher: T.id, state: 'live', subject: 'math', program: 'ssc', kind: 'regular', medium: 'bm', formats: ['group'], base: 3000, months: 1, cpw: 1, weeks: 4, start: '2027-01-16', seats: 7, days: ['sat'], time: two('7 PM'), title: two('Course ' + id), short: two('x'), long: two('x'), syllabus: [], rating: 0, reviews: 0, enrolled: 0, thumb });
const courses = [mk('c1', svg(1280, 720)), mk('c2', svg(800, 800)), mk('c3', '')];
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
  let bad = 0; const ok = (name, cond, extra) => { if (cond) console.log('PASS', name); else { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
  for (const vp of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    const w = vp.width, ctx = await br.newContext({ viewport: vp });
    await ctx.route('**/*', rt => { const u = new URL(rt.request().url()); if (u.protocol === 'data:') return rt.continue(); if (u.hostname !== '127.0.0.1') return rt.abort(); if (!u.pathname.startsWith('/api/')) return rt.continue();
      const a = u.pathname === '/api/catalog' ? { ok: true, courses, teachers: [T], sections: [] } : { ok: true, site: [], holidays: [], reviews: [], blogs: [], webinars: [] };
      return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(a) }); });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    for (const h of ['#home', '#courses']) {
      await pg.goto(base + '/' + h); await pg.waitForTimeout(1800);
      const cards = await pg.evaluate(() => [...document.querySelectorAll('#app article.cc .cc-top')].map(a => { const r = a.getBoundingClientRect(), shown = s => { const e = a.querySelector(s); return !!e && getComputedStyle(e).display !== 'none'; }; return { thumb: !!a.querySelector('.cc-thumb'), ratio: r.width / r.height, h: r.height, over: ['.cc-code', '.cc-prog', '.cc-emb', '.cc-shade'].filter(shown).length }; }));
      const t = cards.filter(c => c.thumb), plain = cards.filter(c => !c.thumb);
      ok(w + ' ' + h + ': wide and square thumbnails both sit in a 16:9 box', t.length === 2 && t.every(c => Math.abs(c.ratio - 16 / 9) < 0.03), cards);
      ok(w + ' ' + h + ': nothing is drawn over a thumbnail', t.length === 2 && t.every(c => c.over === 0), cards);
      ok(w + ' ' + h + ': a course without a thumbnail keeps its artwork labels', plain.length === 1 && plain[0].over === 4, cards);
    }
    ok(w + ': no page errors', !errs.length, errs.slice(0, 3)); await ctx.close();
  }
  console.log(bad ? bad + ' failed' : 'all passed'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
