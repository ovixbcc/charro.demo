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
/* a removed row (deleted_at) disappears from the stand-in database */
require.cache[sbPath].exports.patchRows = async (p, b) => { if (b.deleted_at) { const q = parse(p); for (let i = ROWS.length - 1; i >= 0; i--) if (match(ROWS[i], q)) ROWS.splice(i, 1); } return true; };
const code = async f => { try { await f(); return 'OK'; } catch (e) { return e.code || String(e); } };
const user = uid => ({ id: uid, email: PROF[uid].email, name: PROF[uid].full_name, avatar: 'https://lh3.example/' + uid.slice(0, 2) + '.jpg' });
/* Dhaka date and time `mins` minutes from now */
const at = mins => { const d = new Date(Date.now() + mins * 60000 + 6 * 3600000); return { date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 16) }; };
const LINKV = 'https://meet.google.com/abc-defg-hij';
const PICV = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const card = o => Object.assign({ title: 'SSC Physics roadmap', desc: 'How to prepare', dur: 60, mentor: MEN, link: LINKV, mailMin: 60, thumb: PICV }, at(24 * 60), o || {});
const regs = () => ROWS.filter(r => r.collection === 'webinar_regs').map(r => r.data);
const rd0 = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

(async () => {
  /* ---- the admin's card ---- */
  ok('a card needs a title', (await code(() => WB.save(card({ title: 'ab' }), ADM))) === 'BAD_TITLE');
  ok('…a real date and time', (await code(() => WB.save(card({ date: '2026-13-45' }), ADM))) === 'BAD_TIME' && (await code(() => WB.save(card({ time: '25:00' }), ADM))) === 'BAD_TIME');
  ok('…a time that has not passed', (await code(() => WB.save(card(at(-300)), ADM))) === 'IN_PAST');
  ok('…a sensible length', (await code(() => WB.save(card({ dur: 5 }), ADM))) === 'BAD_DURATION');
  ok('…a Google Meet or Zoom link, https only', (await code(() => WB.save(card({ link: 'http://meet.google.com/abc' }), ADM))) === 'BAD_LINK' && (await code(() => WB.save(card({ link: 'https://evil.example/meet.google.com/x' }), ADM))) === 'BAD_LINK' && (await code(() => WB.save(card({ link: 'javascript:alert(1)' }), ADM))) === 'BAD_LINK');
  ok('…a host who is a mentor', (await code(() => WB.save(card({ mentor: S1 }), ADM))) === 'BAD_MENTOR' && (await code(() => WB.save(card({ mentor: '' }), ADM))) === 'BAD_MENTOR');
  ok('…a thumbnail picture, and a real one', (await code(() => WB.save(card({ thumb: '' }), ADM))) === 'NEEDS_THUMB' && (await code(() => WB.save(card({ thumb: 'data:text/html;base64,PGI+' }), ADM))) === 'BAD_THUMB' && (await code(() => WB.save(card({ thumb: 'data:image/png;base64,' + 'A'.repeat(800000) }), ADM))) === 'BAD_THUMB');
  const w1 = await WB.save(card(), ADM);
  ok('a webinar is created open, with the mentor\'s name from the account', /^wb_[0-9a-f]{10}$/.test(w1.id) && w1.status === 'open' && w1.mentorName === 'Asif Hossain' && w1.regs === 0 && w1.link === LINKV, w1);
  ok('a Zoom link is accepted too', (await code(() => WB.save(card({ title: 'Zoom one', link: 'https://us02web.zoom.us/j/123456789?pwd=abc', mentor: MEN2 }, at(48 * 60)), ADM))) === 'OK');

  /* ---- the public list ---- */
  let pl = await WB.publicList();
  ok('the public list shows the coming webinars, the nearest first', pl.webinars.length === 2 && pl.webinars[0].id === w1.id && pl.webinars[0].title === 'SSC Physics roadmap' && pl.webinars[0].mentorName === 'Asif Hossain' && pl.webinars[0].state === 'upcoming');
  ok('the public list NEVER has a link, a mail setting or a person', !/meet\.google|zoom\.us|mailMin|@x\.com|01[3-9]\d{8}/.test(JSON.stringify(pl)), JSON.stringify(pl).slice(0, 300));

  /* ---- registering ---- */
  ok('a bad phone number is refused', (await code(() => WB.register(user(S1), w1.id, { name: 'Sadia', phone: '12345', district: 'Dhaka' }))) === 'BAD_PHONE');
  ok('location is free text, so a bad phone is still the only refusal here', (await code(() => WB.register(user(S1), w1.id, { name: 'Sadia', phone: '12345', district: 'Mirpur, Dhaka' }))) === 'BAD_PHONE');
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
  ok('the admin list: every webinar with link, counts and the mentors to choose from', al.rows.length === 2 && al.rows.find(x => x.id === w1.id).regs === 2 && al.rows.find(x => x.id === w1.id).mailed === 0 && al.mentors.length === 2 && al.mentors[0].name === 'Asif Hossain');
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

  /* ---- the thumbnail and the webinar's own page ---- */
  const w2 = (await WB.adminList()).rows.find(x => x.title === 'Zoom one'), hex = w2.id.replace(/^wb_/, '');
  ok('every webinar has its own address made of the title and the id', w2.path === '/webinar/zoom-one-' + hex && /^[0-9a-f]{10}$/.test(hex), w2.path);
  ok('the thumbnail has a picture address outside /api/, with a fingerprint', /^\/webinar-img\/[0-9a-f]{10}\?v=[a-z0-9]+$/.test(w2.thumb) && !/data:/.test(JSON.stringify(await WB.adminList())) && !/data:/.test(JSON.stringify(await WB.publicList())), w2.thumb);
  const tf = await WB.thumbFile(hex);
  ok('the picture itself is served as a real image', tf && tf.mime === 'image/png' && Buffer.isBuffer(tf.buf) && tf.buf.length > 20 && tf.buf.slice(1, 4).toString() === 'PNG' && w2.thumb.endsWith('?v=' + tf.v));
  ok('an unknown or malformed picture address gives nothing', (await WB.thumbFile('0000000000')) === null && (await WB.thumbFile('../etc')) === null && (await WB.thumbFile('')) === null);
  const one = await WB.publicOne('any-old-words-' + hex);
  ok('the page is found by the id whatever words come before it', one && one.id === w2.id && one.path === w2.path && one.thumb === w2.thumb && one.over === false && !!one.end && !/zoom\.us|mailMin/.test(JSON.stringify(one)), one);
  ok('a bad address finds nothing', (await WB.publicOne('zoom-one')) === null && (await WB.publicOne('zoom-one-zzzzzzzzzz')) === null);
  ok('a Bangla title gives an address with just the id', WB.pathOf({ id: 'wb_0123456789', title: 'পদার্থবিজ্ঞান রোডম্যাপ' }) === '/webinar/0123456789');
  await WB.save({ id: w2.id, title: 'Zoom one', desc: 'x', dur: 60, mentor: MEN2, link: 'https://us02web.zoom.us/j/123456789?pwd=abc', date: w2.date, time: w2.time }, ADM);
  ok('editing without choosing a new picture keeps the old one', (await WB.adminList()).rows.find(x => x.id === w2.id).thumb === w2.thumb);
  await WB.save({ id: w2.id, title: 'Zoom one', desc: 'x', dur: 60, mentor: MEN2, link: 'https://us02web.zoom.us/j/123456789?pwd=abc', date: w2.date, time: w2.time, thumb: PICV.replace('image/png', 'image/webp') }, ADM);
  ok('a new picture changes the fingerprint, so previews pick it up', (await WB.adminList()).rows.find(x => x.id === w2.id).thumb !== w2.thumb && (await WB.thumbFile(hex)).mime === 'image/webp');

  /* ---- a mentor creates a webinar; an admin approves it ---- */
  const hc = o => Object.assign({ title: 'HSC Chemistry in one hour', desc: 'Organic basics', dur: 45, link: LINKV, thumb: PICV }, at(72 * 60), o || {});
  ok('a mentor\'s webinar needs the same things: title, time, link, thumbnail', (await code(() => WB.hostSave(MEN, hc({ thumb: '' })))) === 'NEEDS_THUMB' && (await code(() => WB.hostSave(MEN, hc({ link: 'https://example.com/x' })))) === 'BAD_LINK' && (await code(() => WB.hostSave(MEN, hc(at(-90))))) === 'IN_PAST');
  ok('only a mentor account can create one', (await code(() => WB.hostSave(S1, hc()))) === 'BAD_MENTOR');
  const ma = MAILS.length, hw = await WB.hostSave(MEN, hc({ mentor: MEN2, status: 'open' }));
  const hrow = () => ROWS.find(r => r.collection === 'webinars' && r.id === hw.id).data;
  ok('a mentor\'s webinar waits for approval, under their own name whatever the request says', hrow().status === 'pending' && hrow().mentor === MEN && hrow().mentorName === 'Asif Hossain' && hrow().byMentor === true && hw.status === 'pending');
  ok('the admins are told by e-mail', MAILS.slice(ma).some(x => x.to === 'boss@chaatro.com' && /waiting for approval/i.test(x.subject) && /HSC Chemistry/.test(x.html)), MAILS.slice(ma).map(x => [x.to, x.subject]));
  ok('while it waits it is NOT public: not in the list, no page, no registration, no reminder', !(await WB.publicList()).webinars.some(x => x.id === hw.id) && (await WB.publicOne(hw.id.replace(/^wb_/, ''))) === null && (await code(() => WB.register(user(S1), hw.id, { phone: '01712345678', district: 'Dhaka' }))) === 'NOT_FOUND' && (await code(() => WB.mailNow(hw.id))) === 'NOT_APPROVED');
  ok('the mentor sees it as waiting; the admin sees it in the list as waiting', (await WB.hostList(MEN)).webinars.some(x => x.id === hw.id && x.status === 'pending') && (await WB.adminList()).rows.some(x => x.id === hw.id && x.status === 'pending' && x.byMentor === true));
  ok('the mentor can correct it while it waits', (await code(() => WB.hostSave(MEN, hc({ id: hw.id, title: 'HSC Chemistry: organic in one hour' })))) === 'OK' && hrow().title === 'HSC Chemistry: organic in one hour' && hrow().status === 'pending' && !!hrow().thumbV);
  ok('another mentor cannot touch it', (await code(() => WB.hostSave(MEN2, hc({ id: hw.id, title: 'Hijacked title' })))) === 'NOT_FOUND' && hrow().title === 'HSC Chemistry: organic in one hour');
  ok('rejecting needs a reason', (await code(() => WB.decide(hw.id, 'reject', 'no', ADM))) === 'REASON_REQUIRED');
  const mb = MAILS.length; await WB.decide(hw.id, 'reject', 'Please use a clearer thumbnail.', ADM);
  ok('rejected: the mentor is told why, and it is still not public', hrow().status === 'rejected' && MAILS.slice(mb).some(x => x.to === 'asif@x.com' && /clearer thumbnail/.test(x.html)) && (await WB.publicOne(hw.id.replace(/^wb_/, ''))) === null && (await WB.hostList(MEN)).webinars.find(x => x.id === hw.id).reason === 'Please use a clearer thumbnail.');
  await WB.hostSave(MEN, hc({ id: hw.id, title: 'HSC Chemistry: organic in one hour' }));
  ok('corrected and sent again: waiting once more, the reason cleared', hrow().status === 'pending' && hrow().reason === '');
  ok('the admin editing a waiting webinar does not make it public by accident', await (async () => { await WB.save(Object.assign(hc({ id: hw.id, title: 'HSC Chemistry: organic in one hour', mentor: MEN, status: 'open' })), ADM); return hrow().status === 'pending'; })());
  const mc = MAILS.length, ap = await WB.decide(hw.id, 'approve', '', ADM);
  ok('approved: it is live, the mentor is told with the page link', ap.status === 'open' && (await WB.publicList()).webinars.some(x => x.id === hw.id) && !!(await WB.publicOne(hw.id.replace(/^wb_/, ''))) && MAILS.slice(mc).some(x => x.to === 'asif@x.com' && /approved/i.test(x.subject) && x.html.includes('/webinar/hsc-chemistry-organic-in-one-hour-' + hw.id.replace(/^wb_/, ''))), MAILS.slice(mc).map(x => x.subject));
  ok('it cannot be decided twice', (await code(() => WB.decide(hw.id, 'approve', '', ADM))) === 'ALREADY_DECIDED' && (await code(() => WB.decide(hw.id, 'reject', 'too late now', ADM))) === 'ALREADY_DECIDED');
  ok('after approval the mentor cannot change it; registration works', (await code(() => WB.hostSave(MEN, hc({ id: hw.id, title: 'Changed after approval' })))) === 'LOCKED' && (await code(() => WB.register(user(S1), hw.id, { phone: '01712345678', district: 'Dhaka' }))) === 'OK');
  ok('a waiting webinar whose time has passed cannot be approved', await (async () => { const x = await WB.hostSave(MEN2, hc({ title: 'Late one' })); Object.assign(ROWS.find(r => r.collection === 'webinars' && r.id === x.id).data, at(-300)); return (await code(() => WB.decide(x.id, 'approve', '', ADM))) === 'IN_PAST'; })());

  /* ---- the pages for search engines and link previews ---- */
  const P = require(path.join(ROOT, 'server/pages.js'));
  const lp = await P.renderData('webinars', '', 'en');
  ok('/webinars is a real page: title, description, a link to each live webinar', lp && lp.path === '/webinars' && /<title>Free webinars: live sessions with mentors \| ছাত্র\.com<\/title>/.test(lp.html) && lp.html.includes('href="' + ap.path + '"') && /<link rel="canonical" href="https:\/\/www\.chaatro\.com\/webinars">/.test(lp.html) && /"@type":"ItemList"/.test(lp.html) && !lp.html.includes('Late one'), lp && lp.html.slice(0, 200));
  const sp = await P.renderData('webinar', ap.path.replace('/webinar/', ''), 'en'), sh = sp ? sp.html : '';
  const meta = (re) => (re.exec(sh) || [])[1] || '';
  ok('each webinar has its own page with the title in <title> and <h1>', sp && sp.path === ap.path && /<title>HSC Chemistry: organic in one hour[^<]*<\/title>/.test(sh) && /<h1>HSC Chemistry: organic in one hour<\/h1>/.test(sh) && Array.from(meta(/<title>([^<]*)<\/title>/)).length < 62, meta(/<title>([^<]*)<\/title>/));
  ok('the preview picture is the webinar\'s thumbnail, at a full address outside /api/', /^https:\/\/www\.chaatro\.com\/webinar-img\/[0-9a-f]{10}\?v=[a-z0-9]+$/.test(meta(/<meta property="og:image" content="([^"]*)">/)) && meta(/<meta name="twitter:image" content="([^"]*)">/) === meta(/<meta property="og:image" content="([^"]*)">/) && meta(/<meta property="og:image:secure_url" content="([^"]*)">/) === meta(/<meta property="og:image" content="([^"]*)">/), meta(/<meta property="og:image" content="([^"]*)">/));
  ok('the preview title, description and address are the webinar\'s own', /HSC Chemistry/.test(meta(/<meta property="og:title" content="([^"]*)">/)) && /Organic basics/.test(meta(/<meta property="og:description" content="([^"]*)">/)) && /Asif Hossain/.test(meta(/<meta name="description" content="([^"]*)">/)) && meta(/<meta property="og:url" content="([^"]*)">/) === 'https://www.chaatro.com' + ap.path && /summary_large_image/.test(sh));
  ok('the thumbnail is on the page itself with a describing alt text', /<img src="https:\/\/www\.chaatro\.com\/webinar-img\/[0-9a-f]{10}\?v=[a-z0-9]+" alt="HSC Chemistry: organic in one hour – Asif Hossain – free webinar, ছাত্র\.com"/.test(sh));
  const ev = (() => { const m = [...sh.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(x => JSON.parse(x[1])); return m.find(o => o['@type'] === 'Event'); })();
  ok('Event data for Google: name, start and end with the Dhaka offset, online, free, the mentor, the picture', ev && ev.name === 'HSC Chemistry: organic in one hour' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\+06:00$/.test(ev.startDate) && /\+06:00$/.test(ev.endDate) && Date.parse(ev.endDate) - Date.parse(ev.startDate) === 45 * 60000 && /OnlineEventAttendanceMode/.test(ev.eventAttendanceMode) && ev.isAccessibleForFree === true && ev.offers.price === '0' && ev.offers.priceCurrency === 'BDT' && ev.performer.name === 'Asif Hossain' && /webinar-img/.test(ev.image[0]) && ev.location.url === 'https://www.chaatro.com' + ap.path, ev);
  ok('the joining link is NOT on the page', !/meet\.google\.com|zoom\.us/.test(sh));
  ok('Bangla page: Bangla address in canonical, Bangla words', (h => /<html lang="bn">/.test(h) && h.includes('<link rel="canonical" href="https://www.chaatro.com/bn' + ap.path + '">') && /ফ্রি ওয়েবিনার/.test(h))((await P.renderData('webinar', ap.path.replace('/webinar/', ''), 'bn')).html));
  ok('a webinar that waits, or an unknown one, has no page', (await P.renderData('webinar', 'late-one-' + ROWS.filter(r => r.collection === 'webinars').pop().id.replace(/^wb_/, ''), 'en')) === null && (await P.renderData('webinar', 'nothing-here', 'en')) === null);
  const sm = await P.sitemap();
  ok('the sitemap lists /webinars and each live webinar (English and Bangla), not the waiting one', sm.xml.includes('<loc>https://www.chaatro.com/webinars</loc>') && sm.xml.includes('<loc>https://www.chaatro.com' + ap.path + '</loc>') && sm.xml.includes('<loc>https://www.chaatro.com/bn' + ap.path + '</loc>') && !/late-one/.test(sm.xml));
  const vj = JSON.parse(rd0('vercel.json'));
  ok('addresses: /webinars and /webinar/<name> are served as pages, /webinar-img/<id> as the picture; no redirect to the #-page any more', ['/webinars', '/webinar/:slug', '/bn/webinars', '/bn/webinar/:slug', '/webinar-img/:id'].every(u => vj.rewrites.some(r => r.source === u)) && vj.rewrites.find(r => r.source === '/webinar-img/:id').destination === '/api/public?wimg=:id' && !vj.redirects.some(r => r.source === '/webinars'));
  ok('the picture address is not under /api/, which robots.txt closes to crawlers', /Disallow: \/api\//.test(rd0('robots-live.txt')) && !/Disallow: \/webinar/.test(rd0('robots-live.txt')));

  /* ---- the wiring ---- */
  const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
  ok('the admin endpoint: super and academic admins only, nothing changes in "View as"', /requireRole\(req, res, \['admin'\], \['super', 'academic'\]\)/.test(rd('server/admin/webinars.js')) && rd('server/admin/webinars.js').indexOf('VIEW_ONLY') < rd('server/admin/webinars.js').indexOf("b.op === 'save'") && /webinars: require\('\.\.\/\.\.\/server\/admin\/webinars'\)/.test(rd('api/admin/[op].js')));
  ok('the host list is served to mentor accounts only', /req\.query\.webhost[\s\S]{0,200}w\.role !== 'teacher'[\s\S]{0,200}hostList\(w\.user\.id\)/.test(rd('api/me.js')));
  ok('a mentor creates a webinar only through their own login: mentor accounts only, refused in "View as"', /op === 'websave'[\s\S]{0,140}w\.viewAs[\s\S]{0,160}w\.role !== 'teacher'[\s\S]{0,200}hostSave\(w\.user\.id, b\)/.test(rd('api/me.js')) && /b\.op === 'decide'/.test(rd('server/admin/webinars.js')) && !/decide\(/.test(rd('api/me.js')));
  ok('registering needs a login, uses the verified account, and is refused in "View as"', /op === 'webreg'[\s\S]{0,160}w\.viewAs[\s\S]{0,300}register\(\{ id: w\.user\.id, email: w\.user\.email/.test(rd('api/me.js')));
  ok('the public endpoint serves only the public list and one public card', /req\.query\.webinars != null[\s\S]{0,700}publicList\(\)/.test(rd('api/public.js')) && /publicOne\(/.test(rd('api/public.js')) && !/adminRegs|hostList|mine\(/.test(rd('api/public.js')));
  ok('the reminder run is part of the existing 5-minute job', /require\('\.\.\/webinar'\)\.tick\(\)/.test(rd('server/admin/mailcron.js')));
  ok('the webinar e-mails do not use the old word for a mentor', !/teacher/i.test((rd('server/mail.js').match(/const webinarMail = [\s\S]*?\n};\n/) || [''])[0]));
  ok('the page script is loaded, the portal script is in the on-demand list', /<script src="js\/webinar\.js"><\/script>/.test(rd('index.html')) && /"js\/portal-webinar\.js"/.test(rd('js/portal-loader.js')));
  ok('still at most 12 serverless functions', (() => { const walk = d => fs.readdirSync(d, { withFileTypes: true }).reduce((a, e) => a + (e.isDirectory() ? walk(path.join(d, e.name)) : (/^_/.test(e.name) || !/\.js$/.test(e.name) ? 0 : 1)), 0); return walk(path.join(ROOT, 'api')); })() <= 12);


  /* ---- webinars in the site's own classroom (the admin's "Class video" setting; server/video.js) ---- */
  {
    process.env.DAILY_API_KEY = 'k';
    ROWS.push({ collection: 'video_settings', id: 'main', data: { one: 'link', group: 'room', webinar: 'room', engine: 'daily' }, version: 1 });
    const who = (uid, role, level) => ({ role: role || PROF[uid].role, level: level || null, user: user(uid) });
    const wr = await WB.save(card(Object.assign({ title: 'Classroom webinar', link: '' }, at(10))), ADM);   /* starts in 10 minutes: the link is already out */
    const ROOMV = 'https://staging.chaatro.com/classroom?w=' + wr.id;
    ok('with webinars in the classroom a card needs no link', wr.link === '' && wr.join === ROOMV && wr.linkOut === true, wr);
    ok('…a link that IS given must still be a Meet / Zoom one', (await code(() => WB.save(card({ link: 'https://evil.example/x' }), ADM))) === 'BAD_LINK');
    ok('…and the lists tell the forms so', (await WB.adminList()).room === true && (await WB.hostList(MEN)).room === true);
    const mh = MAILS.length, rr = await WB.register(user(S1), wr.id, { name: 'Sadia', phone: '01712345678', district: 'Dhaka' });
    ok('a person who registers gets the classroom link, on the page and by e-mail', rr.link === ROOMV && MAILS.length === mh + 1 && MAILS[mh].html.includes('/classroom?w=' + wr.id) && /log in with the same account/i.test(MAILS[mh].html), [rr.link, MAILS.length - mh]);
    ok('…and sees it under "my registrations"', (await WB.mine(S1))[wr.id].link === ROOMV);
    const e1 = await WB.roomEntry(who(S1), wr.id);
    ok('the registered person may enter, as audience', e1.host === false && e1.title === 'Classroom webinar' && e1.exp > Date.now() / 1000, e1);
    ok('the host mentor and a super admin enter as hosts', (await WB.roomEntry(who(MEN), wr.id)).host === true && (await WB.roomEntry(who(ADM, 'admin', 'super'), wr.id)).host === true);
    ok('another mentor is not a host of it, and must register like anyone', (await code(() => WB.roomEntry(who(MEN2), wr.id))) === 'NOT_REGISTERED');
    ok('someone who did not register is told to, with the webinar page', await (async () => { try { await WB.roomEntry(who(S3), wr.id); } catch (e) { return e.code === 'NOT_REGISTERED' && /^\/webinar\//.test(e.extra.path); } })());
    const far = await WB.save(card(Object.assign({ title: 'Far classroom webinar', link: '' }, at(3 * 60))), ADM);
    await WB.register(user(S1), far.id, { name: 'Sadia', phone: '01712345678', district: 'Dhaka' });
    ok('the room is closed until 15 minutes before the start', await (async () => { try { await WB.roomEntry(who(S1), far.id); } catch (e) { return e.code === 'NOT_OPEN' && /^\d\d:\d\d$|^$/.test(e.extra.opensAt); } })());
    const own = await WB.save(card(Object.assign({ title: 'Meet webinar here', link: LINKV }, at(10))), ADM);
    ok('a webinar with its own Meet link keeps it and has no classroom', own.join === LINKV && (await code(() => WB.roomEntry(who(MEN), own.id))) === 'NOT_FOUND');
    ok('an unknown or waiting webinar has no classroom', (await code(() => WB.roomEntry(who(MEN), 'wb_0000000000'))) === 'NOT_FOUND');
    ROWS.find(r => r.collection === 'video_settings').data.webinar = 'link';
    ok('back on "own link": the classroom link is gone and a card needs a link again', (await WB.mine(S1))[wr.id].link === '' && (await code(() => WB.roomEntry(who(S1), wr.id))) === 'NOT_FOUND' && (await code(() => WB.save(card({ link: '' }), ADM))) === 'BAD_LINK');
    ok('…and nothing is mailed for a card with no link', (await WB.mailNow(wr.id)).sent === 0);
    ok('the public list still never shows a joining link', !/classroom\?w=/.test(JSON.stringify(await WB.publicList())));
    delete process.env.DAILY_API_KEY;
  }
  /* ---- a webinar stays on the website after its date; registration closes by itself at the start (owner, 29 Dec 2026) ---- */
  {
    const soon = await WB.save(card({ title: 'Starts in ten minutes' }, at(10)), ADM), U7 = id(7), U8 = id(8);
    PROF[U7] = { role: 'student', full_name: 'Early Bird', email: 's7@x.com' }; PROF[U8] = { role: 'student', full_name: 'Late Comer', email: 's8@x.com' };
    const pOf = async w => (await WB.publicList()).webinars.find(x => x.id === w.id);
    ok('before the start: the card says it accepts registrations, and the form is accepted', (await pOf(soon)).accepting === true && (await WB.register(user(U7), soon.id, { phone: '01712345671', district: 'Dhaka' })).fresh === true);
    const row = ROWS.find(r => r.collection === 'webinars' && r.id === soon.id);
    Object.assign(row.data, at(-5));   /* it started five minutes ago */
    const liveCard = await pOf(soon);
    ok('once it has started: still on the list (live now), but no longer accepting', !!liveCard && liveCard.state === 'live' && liveCard.accepting === false && liveCard.status === 'open', liveCard);
    ok('…a new registration is refused', (await code(() => WB.register(user(U8), soon.id, { phone: '01712345672', district: 'Dhaka' }))) === 'STARTED' && !regs().some(r => r.uid === U8));
    ok('…someone who registered before can still correct their details', (await WB.register(user(U7), soon.id, { name: 'Early B.', phone: '01712345671', district: 'Bogura' })).fresh === false);
    Object.assign(row.data, at(-3 * 24 * 60));   /* three days ago */
    const pl2 = await WB.publicList(), gone = pl2.past.find(x => x.id === soon.id);
    ok('after its date it STAYS on the website, in the list of past webinars', !!gone && gone.over === true && gone.accepting === false && gone.regs === 1 && !pl2.webinars.some(x => x.id === soon.id), gone);
    ok('…its own page still opens and says so', (o => !!o && o.over === true && o.accepting === false)(await WB.publicOne(soon.id.replace('wb_', ''))));
    ok('…nobody can register for it', (await code(() => WB.register(user(U8), soon.id, { phone: '01712345672', district: 'Dhaka' }))) === 'OVER');
    ok('…the past list never has a link or a person either', !/meet\.google|zoom\.us|@x\.com|01[3-9]\d{8}/.test(JSON.stringify(pl2.past)));
    ok('…the newest finished webinar comes first, and a cancelled or deleted one is not shown', pl2.past.every((x, i, a2) => !i || a2[i - 1].start >= x.start) && pl2.past.every(x => x.status === 'open' || x.status === 'closed'));
    ok('the page uses the same rule', /function shut\(w\)/.test(rd0('js/webinar.js')) && /Not accepting any responses/.test(rd0('js/webinar.js')) && /data-wb-past/.test(rd0('js/webinar.js')));
  }
  /* ---- registering WITHOUT logging in: the e-mail address is required ---- */
  {
    const GM = 'guest.one@example.com';
    const gd = (w, o) => Object.assign({ wid: w.id, name: 'Guest One', email: GM, phone: '01612345678', district: 'Dhaka' }, o || {});
    const mineOf = (w, em) => regs().filter(r => r.wid === w.id && r.email === em);
    const w = await WB.save(card(Object.assign({ title: 'Open to guests' }, at(24 * 60))), ADM);
    ok('without an e-mail address, or with a bad one, nothing is saved', (await code(() => WB.registerGuest(gd(w, { email: '' })))) === 'BAD_EMAIL' && (await code(() => WB.registerGuest(gd(w, { email: 'abc@x' })))) === 'BAD_EMAIL' && (await code(() => WB.registerGuest(gd(w, { email: 'a b@x.com' })))) === 'BAD_EMAIL' && !regs().some(r => r.wid === w.id));
    ok('name and phone are checked as before; a name with a web address is refused', (await code(() => WB.registerGuest(gd(w, { name: 'x' })))) === 'BAD_NAME' && (await code(() => WB.registerGuest(gd(w, { name: 'Win money www.spam.example' })))) === 'BAD_NAME' && (await code(() => WB.registerGuest(gd(w, { phone: '123' })))) === 'BAD_PHONE');
    const m = MAILS.length; await WB.registerGuest(gd(w, { email: 'Guest.One@Example.com ' }));
    ok('a visitor registers with their e-mail address; the confirmation goes to it', mineOf(w, GM).length === 1 && mineOf(w, GM)[0].guest === true && mineOf(w, GM)[0].uid === '' && MAILS.length === m + 1 && MAILS[m].to === GM && /You are registered/.test(MAILS[m].subject), MAILS[m]);
    await WB.registerGuest(gd(w, { name: 'Somebody Else', phone: '01912345678' }));
    ok('typing the same address again changes nothing and sends nothing', mineOf(w, GM).length === 1 && mineOf(w, GM)[0].name === 'Guest One' && mineOf(w, GM)[0].phone === '01612345678' && MAILS.length === m + 1);
    ok('the mentor sees the name, never the e-mail address or phone', (h => h.includes('Guest One') && !h.includes(GM) && !h.includes('01612345678'))(JSON.stringify(await WB.hostList(MEN))));
    ok('the admin sees everything, marked as without login', (r => r.guest === true && r.email === GM && r.phone === '01612345678')((await WB.adminRegs(w.id)).regs[0]));
    await WB.registerGuest(gd(w, { email: 'g2@example.com' })); await WB.registerGuest(gd(w, { email: 'g3@example.com' }));
    ok('one phone number cannot register an endless row of addresses', (await code(() => WB.registerGuest(gd(w, { email: 'g4@example.com' })))) === 'TOO_MANY');
    PROF[id(6)] = { role: 'student', full_name: 'Guest One', email: GM };
    await WB.register(user(id(6)), w.id, { phone: '01612345678', district: 'Dhaka' });
    ok('if that person later registers with Google, there is one entry, not two', mineOf(w, GM).length === 1 && mineOf(w, GM)[0].uid === id(6), mineOf(w, GM));

    /* their link: a meeting link goes as it is */
    const own = await WB.save(card(Object.assign({ title: 'Guest meet', link: LINKV }, at(30))), ADM), m2 = MAILS.length;
    await WB.registerGuest(gd(own, { email: 'm@example.com' }));
    ok('once the link is due, a visitor who registers gets it at once by e-mail', MAILS.length === m2 + 1 && MAILS[m2].html.includes(LINKV) && !!mineOf(own, 'm@example.com')[0].mailed);

    /* their link: a webinar in our own classroom carries a personal key, because they have no login */
    process.env.DAILY_API_KEY = 'k'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'server-secret';
    for (let i = ROWS.length - 1; i >= 0; i--) if (ROWS[i].collection === 'video_settings') ROWS.splice(i, 1);
    const cw = await WB.save(card(Object.assign({ title: 'Guest classroom', link: '' }, at(10))), ADM), m3 = MAILS.length;
    await WB.registerGuest(gd(cw, { email: 'c@example.com' }));
    const key = (/classroom\?w=wb_[0-9a-f]+&amp;k=(g[0-9a-f]{24}\.[0-9a-f]{32})/.exec(MAILS[m3].html) || [])[1];
    ok('the e-mail carries a personal joining link and does not ask them to log in', !!key && /no login/.test(MAILS[m3].html) && !/log in with the same account/i.test(MAILS[m3].html), MAILS[m3].html);
    const ge = await WB.guestEntry(cw.id, key);
    ok('that link opens the room under their name', ge.name === 'Guest One' && ge.title === 'Guest classroom' && ge.exp > Date.now() / 1000, ge);
    ok('a changed key, a key for another webinar or no key opens nothing', (await code(() => WB.guestEntry(cw.id, key.slice(0, -1) + (key.endsWith('0') ? '1' : '0')))) === 'NOT_REGISTERED' && (await code(() => WB.guestEntry(cw.id, ''))) === 'NOT_REGISTERED' && (await code(() => WB.guestEntry(own.id, key))) === 'NOT_FOUND');
    const far = await WB.save(card(Object.assign({ title: 'Guest far', link: '' }, at(5 * 60))), ADM); const m4 = MAILS.length;
    await WB.registerGuest(gd(far, { email: 'f@example.com' }));
    ok('a day early there is no link in the mail', !/classroom\?w=/.test(MAILS[m4].html));
    ROWS.find(r => r.collection === 'webinars' && r.id === far.id).data.mailMin = 600;
    const sent = await WB.mailNow(far.id), k2 = (/k=(g[0-9a-f]{24}\.[0-9a-f]{32})/.exec(MAILS[MAILS.length - 1].html) || [])[1];
    ok('the reminder run sends each visitor their own link', sent.sent === 1 && !!k2 && k2 !== key && (await code(() => WB.guestEntry(far.id, k2))) === 'NOT_OPEN', [sent, k2]);

    /* only the name and the e-mail address must be filled */
    const bare = await WB.save(card(Object.assign({ title: 'Name and e-mail only', link: '' }, at(10))), ADM);
    await WB.registerGuest({ wid: bare.id, name: 'No Phone', email: 'np@example.com' });
    ok('a visitor may leave phone and location empty', (r => !!r && r.phone === '' && r.district === '')(mineOf(bare, 'np@example.com')[0]));
    await WB.registerGuest({ wid: bare.id, name: 'Typed Place', email: 'place@example.com', district: '  =Mirpur 10, Dhaka ' });
    ok('a typed location is kept as written, without a leading formula sign', mineOf(bare, 'place@example.com')[0].district === 'Mirpur 10, Dhaka');
    await WB.registerGuest({ wid: bare.id, name: 'No Phone Two', email: 'np2@example.com' }); await WB.registerGuest({ wid: bare.id, name: 'No Phone Three', email: 'np3@example.com' }); await WB.registerGuest({ wid: bare.id, name: 'No Phone Four', email: 'np4@example.com' });
    ok('…and empty phones are not counted as one and the same number', mineOf(bare, 'np4@example.com').length === 1);
    await WB.registerGuest({ wid: bare.id, name: 'Abroad', email: 'uk@example.com', phone: '+447911123456' });
    ok('a WhatsApp number from another country is taken with its + code', mineOf(bare, 'uk@example.com')[0].phone === '+447911123456');
    PROF[id(7)] = { role: 'student', full_name: 'Account Person', email: 'acc@example.com' };
    const m5 = MAILS.length, ar = await WB.register(user(id(7)), bare.id, {});
    const ak = (/k=([0-9a-f-]{36}\.[0-9a-f]{32})/.exec(MAILS[m5].html) || [])[1];
    ok('logged in: nothing but the account\'s own name and address is needed, and the mail has a personal link', ar.email === 'acc@example.com' && ar.phone === '' && MAILS[m5].to === 'acc@example.com' && !!ak && /no login/.test(MAILS[m5].html), MAILS[m5]);
    ok('…which opens the room as that account', (g => g.uid === id(7) && g.name === 'Account Person')(await WB.guestEntry(bare.id, ak)));
    const m6 = MAILS.length; await WB.register(user(id(7)), bare.id, { email: 'np@example.com' });
    ok('a corrected address gets the mail again', MAILS.length === m6 + 1 && MAILS[m6].to === 'np@example.com' && regs().find(r => r.uid === id(7) && r.wid === bare.id).email === 'np@example.com');
    ok('…and typing another person\'s address does not remove their registration', regs().filter(r => r.wid === bare.id && r.name === 'No Phone').length === 1);
    ok('a bad typed address is refused for a logged-in person too', (await code(() => WB.register(user(id(7)), bare.id, { email: 'abc@x' }))) === 'BAD_EMAIL');
    delete process.env.DAILY_API_KEY; delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    ok('a webinar that is not open takes no visitor', (await code(() => WB.registerGuest({ wid: 'wb_nope' }))) === 'NOT_FOUND');
    ok('the public endpoint: trap for bots, limited tries, only ok in the answer', (f => /type === 'webreg'[\s\S]{0,80}d\.website/.test(f) && /TH\.check\(req, 'webreg'/.test(f) && /await require\('\.\.\/server\/webinar'\)\.registerGuest\(d\); return res\.status\(200\)\.json\(\{ ok: true \}\)/.test(f) && /type === 'webjoin'[\s\S]{0,120}TH\.check/.test(f))(rd0('api/forms.js')));
  }
  /* ---- an optional YouTube video, and the host's picture and institutions on the webinar's own page (30 Dec 2026) ---- */
  {
    const yt = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', CAT = require(path.join(ROOT, 'server/catalog.js')), real = CAT.publicTeachers;
    ok('a video must be a YouTube video link', (await code(() => WB.save(card({ title: 'Video bad', video: 'https://evil.example/watch?v=dQw4w9WgXcQ' }), ADM))) === 'BAD_VIDEO' && (await code(() => WB.save(card({ title: 'Video bad', video: 'https://youtube.com/@channel' }), ADM))) === 'BAD_VIDEO');
    const vw = await WB.save(card({ title: 'With a video', video: yt }), ADM), one = () => WB.publicOne(vw.id.slice(3));
    ok('the admin keeps the link as typed, the public gets the video id only', vw.videoUrl === yt && vw.video === 'dQw4w9WgXcQ' && (await one()).video === 'dQw4w9WgXcQ' && !JSON.stringify(await one()).includes(yt));
    ok('a save without the box keeps the video, an empty box removes it', (await WB.save(card({ id: vw.id, title: 'With a video' }), ADM)).videoUrl === yt && (await WB.save(card({ id: vw.id, title: 'With a video', video: '' }), ADM)).video === '');
    const hv = await WB.hostSave(MEN, card({ title: 'Mentor with video', video: 'https://youtu.be/dQw4w9WgXcQ' }));
    ok('a mentor may give a video too', hv.videoUrl === 'https://youtu.be/dQw4w9WgXcQ' && (await WB.hostList(MEN)).webinars.find(x => x.id === hv.id).videoUrl === hv.videoUrl);
    CAT.publicTeachers = async ids => ({ [ids[0]]: { photo: '/api/public?tphoto=' + ids[0], inst: { en: 'First University' }, inst2: { en: 'Second College' } } });
    let o = await one();
    ok('the webinar page carries the host\'s picture and both institutions', o.mentorPhoto === '/api/public?tphoto=' + MEN && o.mentorInsts.join('|') === 'First University|Second College', o);
    CAT.publicTeachers = async () => { throw new Error('down'); };
    o = await one();
    ok('…and still opens when they cannot be read', !!o && o.mentorPhoto === '' && o.mentorInsts.length === 0);
    CAT.publicTeachers = real;
  }
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
