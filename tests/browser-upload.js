/* The mentor application's files in a real browser: a large phone-camera picture is made small before it is sent, the picture goes
   first, every file carries the type the server named (even when the phone reports none), and a failed upload is tried again. */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.txt': 'text/plain' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const UID = '11111111-1111-4111-8111-111111111111';
const SMIME = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };

(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
  let bad = 0; const ok = (name, cond, extra) => { if (cond) console.log('PASS', name); else { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };

  /* plan: how each upload address answers, try by try ('ok' | 500 | 400 | 'drop' | 'dup') */
  const run = async (plan, photoFile) => {
    const S = { sent: null, puts: [] };
    const ctx = await br.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.route('**/*', async rt => {
      const rq = rt.request(), u = new URL(rq.url()); if (u.hostname !== '127.0.0.1') return rt.abort();
      if (u.pathname.startsWith('/up/')) {
        const key = u.pathname.slice(4), n = S.puts.filter(x => x.key === key).length, body = rq.postDataBuffer() || Buffer.alloc(0), head = body.slice(0, 600).toString('latin1');
        S.puts.push({ key, type: (head.match(/Content-Type: ([^\r\n]+)/i) || [])[1] || '', file: (head.match(/filename="([^"]*)"/) || [])[1] || '', size: body.length });
        const how = (plan[key] || [])[n] || 'ok';
        if (how === 'drop') return rt.abort('connectionreset');
        if (how === 'dup') return rt.fulfill({ status: 400, contentType: 'application/json', body: '{"statusCode":"409","error":"Duplicate","message":"The resource already exists"}' });
        if (how === 'ok') return rt.fulfill({ status: 200, contentType: 'application/json', body: '{"Key":"x"}' });
        return rt.fulfill({ status: how, contentType: 'application/json', body: '{"error":"x"}' });
      }
      if (!u.pathname.startsWith('/api/')) return rt.continue();
      let a = { ok: true };
      const post = rq.method() === 'POST' ? JSON.parse(rq.postData() || '{}') : {};
      if (u.pathname === '/api/forms' && post.type === 'teacher') { S.sent = post; a = { ok: true, ref: 'CHT-T-12345', uploads: post.files.map((f, i) => ({ key: f.key, url: base + '/up/' + f.key, mime: SMIME[f.name.split('.').pop().toLowerCase()] })) }; }
      else if (/^\/api\/catalog/.test(u.pathname)) a = { ok: true, courses: [], teachers: [], sections: [] };
      else if (u.pathname === '/api/me' && !u.search) a = { ok: true, id: UID, email: 'stu@example.com', role: 'visitor', level: null, name: 'Test User', phone: '01711111111', joined: '2026-11-30T00:00:00Z', photo: '' };
      else if (/^\/api\/public/.test(u.pathname)) a = { ok: true, site: [], holidays: [], reviews: [], blogs: [] };
      return rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(a) });
    });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(base + '/#home'); await pg.waitForTimeout(600);
    await pg.evaluate(async uid => { const A = window.CHAUTH; A.token = async () => 'tok'; A.settled = true; A.provisional = false; A.user = { id: uid, email: 'stu@example.com', name: 'Student', phone: '01711111111', avatar: '' }; A._rid = null; A.orders = async () => []; await A.loadRole(); window.dispatchEvent(new Event('chauth')); }, UID);
    await pg.evaluate(() => { location.hash = '#become-teacher'; }); await pg.waitForSelector('form[data-form=teacher]', { timeout: 15000 });
    /* a 2400x3200 picture full of noise: about the weight of a phone-camera photo */
    const big = photoFile || Buffer.from(await pg.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 2400; c.height = 3200; const x = c.getContext('2d'), d = x.createImageData(2400, 3200);
      for (let i = 0; i < d.data.length; i += 4) { d.data[i] = Math.random() * 255; d.data[i + 1] = Math.random() * 255; d.data[i + 2] = Math.random() * 255; d.data[i + 3] = 255; } x.putImageData(d, 0, 0);
      const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.95)); const buf = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode.apply(null, buf.subarray(i, i + 32768)); return btoa(s);
    }), 'base64');
    const PDF = Buffer.from('%PDF-1.4\n' + 'x'.repeat(2000));
    await pg.setInputFiles('#u-photo', photoFile ? { name: 'me.png', mimeType: '', buffer: big } : { name: 'IMG_2041.JPG', mimeType: 'image/jpeg', buffer: big });
    await pg.setInputFiles('#u-cv', { name: 'cv.pdf', mimeType: '', buffer: PDF });           /* a phone that reports no type */
    await pg.setInputFiles('#u-idDoc', { name: 'nid.pdf', mimeType: 'application/octet-stream', buffer: PDF });
    await pg.waitForFunction(() => document.querySelectorAll('#fl-photo li').length === 1, null, { timeout: 15000 });
    const shown = await pg.evaluate(() => document.querySelector('#fl-photo li').textContent);
    await pg.evaluate(() => {
      const f = document.querySelector('form[data-form=teacher]'), set = (n, v) => { const e = f.elements[n]; if (e && 'value' in e) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); } };
      set('fullName', 'Test Mentor'); set('institution', 'Dhaka University'); set('dept', 'Physics'); set('bio', 'I have been teaching physics and higher math to college students for five years now and I enjoy explaining hard topics in simple words.');
      ['district', 'status'].forEach(n => { const e = f.elements[n]; e.value = e.options[1].value; e.dispatchEvent(new Event('change', { bubbles: true })); });
      const ph = f.querySelector('input[name=phone], input[type=tel]'); if (ph) { ph.value = '01711111111'; ph.dispatchEvent(new Event('input', { bubbles: true })); }
      ['programs', 'subjects'].forEach(n => { const c = Array.from(f.querySelectorAll('input[name=' + n + ']')).find(x => x.value !== 'other'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); });
      f.elements.agree.checked = true;
    });
    await pg.click('form[data-form=teacher] button[type=submit]');
    /* a signed-in applicant is taken to the portal; the confirmation popup stays on top and carries the reference and any warning */
    await pg.waitForSelector('.okp-ref', { timeout: 30000 }).catch(() => {});
    const done = await pg.evaluate(() => { const d = document.querySelector('.okp-ref'); return d ? d.parentElement.textContent : 'NOT DONE: ' + Array.from(document.querySelectorAll('form[data-form=teacher] .err')).map(e => e.id + '=' + e.textContent).filter(x => !/=$/.test(x)).join(' | '); });
    await ctx.close();
    return { S, shown, done, errs, bigSize: big.length };
  };

  /* ---- 1. everything works at the first try ---- */
  {
    const { S, shown, done, errs, bigSize } = await run({});
    ok('the test picture is as heavy as a phone photo (over 3 MB)', bigSize > 3 * 1048576, bigSize);
    ok('the form went through', /CHT-T-12345/.test(done), done.slice(0, 300));
    const ph = S.sent && S.sent.files.find(f => f.key === 'photo');
    ok('the large picture is accepted and listed as a small .jpg', /IMG_2041\.jpg/.test(shown) && /KB/.test(shown), shown);
    ok('the server is told the small size, well under 1 MB', ph && ph.size < 1048576 && /\.jpg$/.test(ph.name), ph);
    ok('the picture is first in the list sent to the server', S.sent && S.sent.files[0].key === 'photo', S.sent && S.sent.files.map(f => f.key));
    ok('the picture is uploaded first, then the CV and the ID', S.puts.map(p => p.key).join() === 'photo,cv,idDoc', S.puts.map(p => p.key));
    ok('the picture goes as image/jpeg and is small', S.puts[0] && S.puts[0].type === 'image/jpeg' && S.puts[0].size < 1048576, S.puts[0]);
    ok('a CV the phone gave no type for still goes as a PDF', S.puts[1] && S.puts[1].type === 'application/pdf' && S.puts[1].file === 'cv.pdf', S.puts[1]);
    ok('an ID with a wrong type from the phone goes as a PDF', S.puts[2] && S.puts[2].type === 'application/pdf', S.puts[2]);
    ok('no "did not upload" warning', !/did not upload|আপলোড হয়নি/.test(done), done.slice(0, 300));
    ok('no page error', !errs.length, errs);
  }
  /* ---- 2. uploads fail at first and are tried again ---- */
  {
    const { S, done } = await run({ photo: [500, 'drop', 'ok'], cv: ['drop', 'dup'], idDoc: [400] });
    const n = k => S.puts.filter(p => p.key === k).length;
    ok('the picture is tried three times and arrives', n('photo') === 3, n('photo'));
    ok('a CV whose first answer was lost counts as arrived when the store says it is already there', n('cv') === 2, n('cv'));
    ok('a file the store refuses outright is not sent again', n('idDoc') === 1, n('idDoc'));
    ok('only the refused file is reported as not uploaded', /1 file\(s\) did not upload|১টি ফাইল আপলোড হয়নি/.test(done), done.slice(0, 400));
  }
  /* ---- 3. all three tries fail ---- */
  {
    const { S, done } = await run({ photo: [500, 500, 500] });
    ok('after three failed tries the picture is given up on', S.puts.filter(p => p.key === 'photo').length === 3);
    ok('the applicant is told one file did not upload', /1 file\(s\) did not upload|১টি ফাইল আপলোড হয়নি/.test(done), done.slice(0, 400));
    ok('the other files still go up', S.puts.some(p => p.key === 'cv') && S.puts.some(p => p.key === 'idDoc'));
  }
  /* ---- 4. a small picture is left as it is ---- */
  {
    const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
    const { S, shown, done } = await run({}, PNG);
    ok('a tiny PNG keeps its name', /me\.png/.test(shown), shown);
    ok('a tiny PNG with no type from the phone goes as image/png', S.puts[0] && S.puts[0].key === 'photo' && S.puts[0].type === 'image/png', S.puts[0]);
    ok('and the form goes through', /CHT-T-12345/.test(done), done.slice(0, 300));
  }
  await br.close(); srv.close();
  console.log(bad ? bad + ' FAILED' : 'All upload checks passed.');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
