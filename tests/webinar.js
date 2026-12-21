/* Webinars (server/webinar.js): the admin's card, registering with phone and district, what the public, the host mentor and the
   admin may each see, the joining link (never public; e-mailed before the start, then shown to the registered person),
   and the reminder run. */
const path = require('path'), fs = require('fs'), ROOT = path.join(__dirname, '..');
process.chdir(ROOT);
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const id = n => String(n).repeat(8) + '-' + String(n).repeat(4) + '-4' + String(n).repeat(3) + '-8' + String(n).repeat(3) + '-' + String(n).repeat(12);
const ADM = id(9), MEN = id(1), MEN2 = id(2), S1 = id(3), S2 = id(4), S3 = id(5);
const PROF = { [ADM]: { role: 'admin', full_name: 'Boss', email: 'boss@x.com' }, [MEN]: { role: 'teacher', full_name: 'Asif Hossain', email: 'asif@x.com' }, [MEN2]: { role: 'teacher', full_name: 'Zara Mentor', email: 'zara@x.com' },
  [S1]: { role: 'student', full_name: 'Sadia', email: 's1@x.com' }, [S2]: { role: 'student', full_name: 'Sakib', email: 's2@x.com' }, [S3]: { role: 'student', full_name: 'Shuvo', email: 's3@x.com' } };
const ROWS = [];
const parse = p => { const [, qs] = p.split('?'); const o = []; (qs || '').split('&').forEach(x => { const i = x.indexOf('='); if (i > 0) o.push([decodeURIComponent(x.slice(0, i)), decodeURIComponent(x.slice(i + 1))]); }); return o; };
const match = (r, q) => q.every(([k, v]) => k === 'collection' ? v === 'eq.' + r.collection : k === 'id' ? v === 'eq.' + r.id : k.startsWith('data->>') ? String(r.data[k.slice(7)]) === v.slice(3) : true);
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => true,
  rest: async p => {
    if (p.startsWith('profiles?role=eq.teacher')) return Object.keys(PROF).filter(k => PROF[k].role === 'teacher').map(k => ({ id: k, full_name: PROF[k].full_name }));
    if (p.startsWith('profiles?')) { const uid = (/id=eq\.([^&]+)/.exec(p) || [])[1]; return PROF[uid] ? [PROF[uid]] : []; }
    if (p.startsWith('admin_records?')) { const q = parse(p); return ROWS.filter(r => match(r, q)).map(r => ({ id: r.id, data: JSON.parse(JSON.stringify(r.data)), version: r.version })); }
    return [];
  },
  write: async (m, p, body) => {
    if (m === 'POST' && ROWS.some(r => r.collection === body.collection && r.id === body.id)) return { ok: false, status: 409, rows: [] };
    if (m === 'POST') { ROWS.push({ collection: body.collection, id: body.id, data: body.data, version: 1 }); return { ok: true, status: 201, rows: [{ version: 1 }] }; }
    const q = parse(p), r = ROWS.find(x => match(x, q.filter(([k]) => k !== 'version'))); const vq = q.find(([k]) => k === 'version');
    if (!r || (vq && vq[1] !== 'eq.' + r.version)) return { ok: true, status: 200, rows: [] };
    r.data = body.data; r.version = body.version; return { ok: true, status: 200, rows: [{ version: r.version }] };
  },
} };
const MAILS = []; let MAILFAIL = null;
process.env.RESEND_API_KEY = 'test'; process.env.ADMIN_NOTIFY = 'boss@chaatro.com';
const tfPath = require.resolve(path.join(ROOT, 'api/_fetch.js'));
require.cache[tfPath] = { id: tfPath, filename: tfPath, loaded: true, exports: { timedFetch: async (u, o) => { const b = JSON.parse(o.body); if (MAILFAIL && MAILFAIL(b.to[0])) return { ok: false, status: 500, text: async () => 'no' }; MAILS.push({ to: b.to[0], subject: b.subject, html: b.html }); return { ok: true, text: async () => '' }; } } };
const WB = require(path.join(ROOT, 'server/webinar.js'));
const code = async f => { try { await f(); return 'OK'; } catch (e) { return e.code || String(e); } };
const user = uid => ({ id: uid, email: PROF[uid].email, name: PROF[uid].full_name, avatar: 'https://lh3.example/' + uid.slice(0, 2) + '.jpg' });
/* Dhaka date and time `mins` minutes from now */
const at = mins => { const d = new Date(Date.now() + mins * 60000 + 6 * 3600000); return { date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 16) }; };
const LINKV = 'https://meet.google.com/abc-defg-hij';
const card = o => Object.assign({ title: 'SSC Physics roadmap', desc: 'How to prepare', dur: 60, mentor: MEN, link: LINKV, mailMin: 60 }, at(24 * 60), o || {});
const regs = () => ROWS.filter(r => r.collection === 'webinar_regs').map(r => r.data);

(async () => {
  /* ---- the admin's card ---- */
  ok('a card needs a title', (await code(() => WB.save(card({ title: 'ab' }), ADM))) === 'BAD_TITLE');
  ok('…a real date and time', (await code(() => WB.save(card({ date: '2026-13-45' }), ADM))) === 'BAD_TIME' && (await code(() => WB.save(card({ time: '25:00' }), ADM))) === 'BAD_TIME');
  ok('…a time that has not passed', (await code(() => WB.save(card(at(-300)), ADM))) === 'IN_PAST');
  ok('…a sensible length', (await code(() => WB.save(card({ dur: 5 }), ADM))) === 'BAD_DURATION');
  ok('…a Google Meet or Zoom link, https only', (await code(() => WB.save(card({ link: 'http://meet.google.com/abc' }), ADM))) === 'BAD_LINK' && (await code(() => WB.save(card({ link: 'https://evil.example/meet.google.com/x' }), ADM))) === 'BAD_LINK' && (await code(() => WB.save(card({ link: 'javascript:alert(1)' }), ADM))) === 'BAD_LINK');
  ok('…a host who is a mentor', (await code(() => WB.save(card({ mentor: S1 }), ADM))) === 'BAD_MENTOR' && (await code(() => WB.save(card({ mentor: '' }), ADM))) === 'BAD_MENTOR');
  const w1 = await WB.save(card(), ADM);
  ok('a webinar is created open, with the mentor\'s name from the account', /^wb_[0-9a-f]{10}$/.test(w1.id) && w1.status === 'open' && w1.mentorName === 'Asif Hossain' && w1.regs === 0 && w1.link === LINKV, w1);
  ok('a Zoom link is accepted too', (await code(() => WB.save(card({ title: 'Zoom one', link: 'https://us02web.zoom.us/j/123456789?pwd=abc', mentor: MEN2 }, at(48 * 60)), ADM))) === 'OK');

  /* ---- the public list ---- */
  let pl = await WB.publicList();
  ok('the public list shows the coming webinars, the nearest first', pl.webinars.length === 2 && pl.webinars[0].id === w1.id && pl.webinars[0].title === 'SSC Physics roadmap' && pl.webinars[0].mentorName === 'Asif Hossain' && pl.webinars[0].state === 'upcoming');
  ok('the public list NEVER has a link, a mail setting or a person', !/meet\.google|zoom\.us|mailMin|@x\.com|01[3-9]\d{8}/.test(JSON.stringify(pl)), JSON.stringify(pl).slice(0, 300));

  /* ---- registering ---- */
  ok('a bad phone number is refused', (await code(() => WB.register(user(S1), w1.id, { name: 'Sadia', phone: '12345', district: 'Dhaka' }))) === 'BAD_PHONE');
  ok('a district must be one of the 64', (await code(() => WB.register(user(S1), w1.id, { name: 'Sadia', phone: '01712345678', district: 'Atlantis' }))) === 'BAD_DISTRICT' && WB.DISTRICTS.length === 64 && new Set(WB.DISTRICTS).size === 64);
  ok('an unknown webinar is refused', (await code(() => WB.register(user(S1), 'wb_nope', { phone: '01712345678', district: 'Dhaka' }))) === 'NOT_FOUND');
  const m0 = MAILS.length, r1 = await WB.register(user(S1), w1.id, { name: '  Sadia Islam ', phone: '017-1234 5678', district: 'Rajshahi' });
  ok('registering saves the corrected name, the phone, the district, the Google e-mail and picture', (d => d.name === 'Sadia Islam' && d.phone === '01712345678' && d.district === 'Rajshahi' && d.email === 's1@x.com' && d.avatar === user(S1).avatar && d.wid === w1.id && d.uid === S1 && d.mailed === '')(regs()[0]), regs()[0]);
  ok('a day before the start the answer and the confirmation carry NO link', r1.link === '' && r1.fresh === true && MAILS.length === m0 + 1 && MAILS[m0].to === 's1@x.com' && /You are registered/.test(MAILS[m0].subject) && !/meet\.google/.test(MAILS[m0].html) && /60 minutes/.test(MAILS[m0].html), MAILS[m0]);
  ok('with no name typed the Google name is used', (await WB.register(user(S2), w1.id, { phone: '01812345678', district: 'Dhaka' })).name === 'Sakib');
  const m1 = MAILS.length, again = await WB.register(user(S1), w1.id, { name: 'Sadia I.', phone: '01712345678', district: 'Bogura' });
  ok('registering again corrects the details: one registration, no second mail', regs().length === 2 && again.fresh === false && regs()[0].name === 'Sadia I.' && regs()[0].district === 'Bogura' && MAILS.length === m1);
  ok('the list counts registrations', (await WB.publicList()).webinars[0].regs === 2);
  ok('my registrations: details, and no link yet', (m => m[w1.id] && m[w1.id].district === 'Bogura' && m[w1.id].link === '' && Object.keys(m).length === 1)(await WB.mine(S1)) && Object.keys(await WB.mine(S3)).length === 0);

  /* ---- what the host mentor sees ---- */
  const host = await WB.hostList(MEN), hj = JSON.stringify(host);
  ok('the host sees the webinar, the count, the link and the NAMES', host.webinars.length === 1 && host.webinars[0].regs === 2 && host.webinars[0].link === LINKV && JSON.stringify(host.webinars[0].names) === JSON.stringify(['Sadia I.', 'Sakib']), host);
  ok('the host NEVER sees a phone number, an e-mail, a district, a picture or an account id', !/01712345678|01812345678|@x\.com|Bogura|Dhaka|lh3\.example/.test(hj) && !hj.includes(S1) && !hj.includes(S2), hj);
  ok('another mentor sees only their own webinar', (h => h.webinars.length === 1 && h.webinars[0].title === 'Zoom one' && h.webinars[0].names.length === 0)(await WB.hostList(MEN2)));
  ok('a student has no host list', (await WB.hostList(S1)).webinars.length === 0);

  /* ---- what the admin sees ---- */
  const al = await WB.adminList(), ar = await WB.adminRegs(w1.id);
  ok('the admin list: every webinar with link, counts and the mentors to choose from', al.rows.length === 2 && al.rows.find(x => x.id === w1.id).regs === 2 && al.rows.find(x => x.id === w1.id).mailed === 0 && al.mentors.length === 2 && al.mentors[0].name === 'Asif Hossain' && al.districts.length === 64);
  ok('the admin sees everyone with name, phone, e-mail, district and picture', ar.regs.length === 2 && ar.regs[0].phone === '01712345678' && ar.regs[0].email === 's1@x.com' && ar.regs[0].district === 'Bogura' && !!ar.regs[0].avatar && !!ar.regs[0].at, ar.regs[0]);

  /* ---- the reminder run ---- */
  let t = await WB.tick();
  ok('a day before, the reminder run sends nothing', t.webinars === 0 && t.webinarMails === 0 && regs().every(r => !r.mailed));
  /* move the webinar to 30 minutes from now: the link is due */
  const m2 = MAILS.length; await WB.save(Object.assign(card(), { id: w1.id }, at(30)), ADM);
  ok('moving the time keeps the registrations', regs().length === 2);
  t = await WB.tick();
  const sent = MAILS.slice(m2);
  ok('30 minutes before, everyone registered gets ONE mail with the link', t.webinars === 1 && t.webinarMails === 2 && sent.filter(x => /Starting soon/.test(x.subject)).map(x => x.to).sort().join() === 's1@x.com,s2@x.com' && sent.filter(x => /Starting soon/.test(x.subject)).every(x => x.html.includes(LINKV)), sent.map(x => [x.to, x.subject]));
  ok('…and the host mentor gets the link and the head-count', sent.some(x => x.to === 'asif@x.com' && /Your webinar starts soon/.test(x.subject) && x.html.includes(LINKV) && /Registered so far: <b>2<\/b>/.test(x.html)));
  const m3 = MAILS.length; t = await WB.tick();
  ok('the next run sends nothing more', t.webinarMails === 0 && t.webinarLeft === 0 && MAILS.length === m3 && regs().every(r => r.mailed));
  ok('now the registered person sees the link on their page; nobody else does', (await WB.mine(S1))[w1.id].link === LINKV && !/meet\.google/.test(JSON.stringify(await WB.publicList())) && Object.keys(await WB.mine(S3)).length === 0);
  const m4 = MAILS.length, late = await WB.register(user(S3), w1.id, { name: 'Shuvo', phone: '01912345678', district: 'Sylhet' });
  ok('someone who registers after the link went out gets it at once, on screen and by mail', late.link === LINKV && MAILS.length === m4 + 1 && /Your joining link/.test(MAILS[m4].subject) && MAILS[m4].html.includes(LINKV) && !!regs().find(r => r.uid === S3).mailed);
  ok('…so the reminder run has nothing left for them', (await WB.tick()).webinarMails === 0);
  /* a mail that fails is tried again */
  ROWS.filter(r => r.collection === 'webinar_regs').forEach(r => { r.data.mailed = ''; r.data.round = 5; });
  MAILFAIL = to => to === 's2@x.com'; t = await WB.tick(); MAILFAIL = null;
  ok('a mail that fails is not marked as sent', t.webinarMails === 2 && t.webinarLeft === 1 && regs().find(r => r.uid === S2).mailed === '');
  ok('…and goes with the next run', (await WB.tick()).webinarMails === 1 && regs().every(r => r.mailed));
  /* the admin's button */
  ROWS.filter(r => r.collection === 'webinar_regs').forEach(r => { r.data.mailed = ''; r.data.round = 9; });
  const mn = await WB.mailNow(w1.id);
  ok('"E-mail the link now" sends to whoever has not had it and reports what is left', mn.sent === 3 && mn.left === 0 && (await WB.mailNow(w1.id)).sent === 0);
  /* a new link reaches everyone again */
  const m5 = MAILS.length; await WB.save(Object.assign(card(), { id: w1.id, link: 'https://meet.google.com/new-link-xyz' }, at(30)), ADM);
  ok('changing the link makes the e-mail due for everyone again', regs().every(r => r.mailed === ''));
  t = await WB.tick();
  ok('…and the new link is what goes out', t.webinarMails === 3 && MAILS.slice(m5).filter(x => /Starting soon/.test(x.subject)).every(x => x.html.includes('new-link-xyz')));

  /* ---- closing, cancelling, the end ---- */
  await WB.save(Object.assign(card(), { id: w1.id, link: 'https://meet.google.com/new-link-xyz', status: 'closed' }, at(30)), ADM);
  PROF[id(6)] = { role: 'student', full_name: 'New One', email: 'n@x.com' };
  ok('registration closed: nobody new, but a registered person can still correct details', (await code(() => WB.register(user(id(6)), w1.id, { phone: '01712345670', district: 'Dhaka' }))) === 'CLOSED' && (await code(() => WB.register(user(S1), w1.id, { name: 'Sadia', phone: '01712345678', district: 'Dhaka' }))) === 'OK');
  await WB.save(Object.assign(card(), { id: w1.id, link: 'https://meet.google.com/new-link-xyz', status: 'cancelled' }, at(30)), ADM);
  ok('cancelled: off the public list, no registration, no link, no reminder', !(await WB.publicList()).webinars.some(x => x.id === w1.id) && (await code(() => WB.register(user(S1), w1.id, { phone: '01712345678', district: 'Dhaka' }))) === 'CANCELLED' && (await WB.mine(S1))[w1.id].link === '' && (await WB.tick()).webinars === 0 && (await code(() => WB.mailNow(w1.id))) === 'CANCELLED');
  /* a webinar that is over */
  const row = ROWS.find(r => r.collection === 'webinars' && r.id === w1.id); Object.assign(row.data, { status: 'open' }, at(-200));
  ok('over: off the public list, no registration, no link', !(await WB.publicList()).webinars.some(x => x.id === w1.id) && (await code(() => WB.register(user(id(6)), w1.id, { phone: '01712345670', district: 'Dhaka' }))) === 'OVER' && (await WB.mine(S1))[w1.id].link === '' && (await WB.adminList()).rows.find(x => x.id === w1.id).over === true);
  ok('…the host and the admin still see who registered', (await WB.hostList(MEN)).webinars[0].names.length === 3 && (await WB.adminRegs(w1.id)).regs.length === 3);
  Object.assign(row.data, at(-20));
  ok('while it is running it shows as live and can still be joined', (await WB.publicList()).webinars.find(x => x.id === w1.id).state === 'live' && (await WB.mine(S1))[w1.id].link.includes('new-link-xyz'));
  await WB.remove(w1.id, ADM);
  ok('deleted: gone from every list; the registrations stay in the records', !(await WB.adminList()).rows.some(x => x.id === w1.id) && (await WB.hostList(MEN)).webinars.length === 0 && (await code(() => WB.adminRegs(w1.id))) === 'NOT_FOUND' && regs().length === 3);

  /* ---- the wiring ---- */
  const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
  ok('the admin endpoint: super and academic admins only, nothing changes in "View as"', /requireRole\(req, res, \['admin'\], \['super', 'academic'\]\)/.test(rd('server/admin/webinars.js')) && rd('server/admin/webinars.js').indexOf('VIEW_ONLY') < rd('server/admin/webinars.js').indexOf("b.op === 'save'") && /webinars: require\('\.\.\/\.\.\/server\/admin\/webinars'\)/.test(rd('api/admin/[op].js')));
  ok('the host list is served to mentor accounts only', /req\.query\.webhost[\s\S]{0,200}w\.role !== 'teacher'[\s\S]{0,200}hostList\(w\.user\.id\)/.test(rd('api/me.js')));
  ok('registering needs a login, uses the verified account, and is refused in "View as"', /op === 'webreg'[\s\S]{0,160}w\.viewAs[\s\S]{0,300}register\(\{ id: w\.user\.id, email: w\.user\.email/.test(rd('api/me.js')));
  ok('the public endpoint serves only the public list', /req\.query\.webinars != null[\s\S]{0,200}publicList\(\)/.test(rd('api/public.js')) && !/adminRegs|hostList|mine\(/.test(rd('api/public.js')));
  ok('the reminder run is part of the existing 5-minute job', /require\('\.\.\/webinar'\)\.tick\(\)/.test(rd('server/admin/mailcron.js')));
  ok('the page script and the server use the same 64 districts', (() => { const m = /var DIS = (\[\[.*?\]\]);/.exec(rd('js/webinar.js')); const l = JSON.parse(m[1]); return l.length === 64 && l.map(x => x[1]).sort().join() === WB.DISTRICTS.slice().sort().join() && l.every(x => x[0] && x[0] !== x[1]); })());
  ok('the webinar e-mails do not use the old word for a mentor', !/teacher/i.test((rd('server/mail.js').match(/const webinarMail = [\s\S]*?\n};\n/) || [''])[0]));
  ok('/webinars opens the page, the page script is loaded, the portal script is in the on-demand list', /"source": "\/webinars",\s*"destination": "\/#webinars"/.test(rd('vercel.json')) && /<script src="js\/webinar\.js"><\/script>/.test(rd('index.html')) && /"js\/portal-webinar\.js"/.test(rd('js/portal-loader.js')));
  ok('still at most 12 serverless functions', (() => { const walk = d => fs.readdirSync(d, { withFileTypes: true }).reduce((a, e) => a + (e.isDirectory() ? walk(path.join(d, e.name)) : (/^_/.test(e.name) || !/\.js$/.test(e.name) ? 0 : 1)), 0); return walk(path.join(ROOT, 'api')); })() <= 12);

  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
