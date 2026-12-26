/* Free introductory (demo) classes: a mentor's times and link, booking by a student, several students in one time, the one-hour cut-off,
   cancel (student and mentor), reschedule, the 15-minute link rule, who joined -> done / cancelled, the e-mails, the 15-minute reminder, the admin list. */
const path = require('path'), ROOT = path.join(__dirname, '..');
process.chdir(ROOT);
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const TID = '11111111-1111-4111-8111-111111111111', S1 = '22222222-2222-4222-8222-222222222222', S2 = '33333333-3333-4333-8333-333333333333', S3 = '44444444-4444-4444-8444-444444444444';

/* a clock the test moves: 2026-12-16 (Wednesday) 10:00 Bangladesh time = 04:00 UTC */
let NOW = Date.parse('2026-12-16T10:00:00+06:00');
Date.now = () => NOW;

/* an in-memory admin_records */
const ROWS = []; let PHONE = {};
const parse = p => { const [, qs] = p.split('?'); const o = []; (qs || '').split('&').forEach(x => { const i = x.indexOf('='); if (i > 0) o.push([decodeURIComponent(x.slice(0, i)), decodeURIComponent(x.slice(i + 1))]); }); return o; };
const match = (r, q) => q.every(([k, v]) => {
  if (k === 'collection') return v === 'eq.' + r.collection;
  if (k === 'id') return v === 'eq.' + r.id;
  if (k.startsWith('data->>')) { const f = k.slice(7), got = String(r.data[f]); if (v.startsWith('eq.')) return got === v.slice(3); if (v.startsWith('in.(')) return v.slice(4, -1).split(',').includes(got); return true; }
  return true;
});
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => true,
  rest: async p => {
    if (p.startsWith('profiles?')) { const id = (/id=eq\.([^&]+)/.exec(p) || [])[1]; return [{ full_name: id === TID ? 'Rahim Sir' : id === S1 ? 'Student One' : 'Student Two', email: (id === TID ? 'rahim' : id === S1 ? 's1' : 's2') + '@x.com', phone: PHONE[id] || '' }]; }
    if (p.startsWith('admin_records?')) { const q = parse(p); return ROWS.filter(r => match(r, q)).map(r => ({ data: r.data, version: r.version })); }
    return [];
  },
  write: async (m, p, body) => {
    if (m === 'POST') { ROWS.push({ collection: body.collection, id: body.id, data: body.data, version: 1 }); return { ok: true, rows: [{ version: 1 }] }; }
    if (m === 'PATCH') { const q = parse(p), r = ROWS.find(x => match(x, q.filter(([k]) => k !== 'version'))); const vq = q.find(([k]) => k === 'version'); if (!r || (vq && vq[1] !== 'eq.' + r.version)) return { ok: true, rows: [] }; r.data = body.data; r.version = body.version; return { ok: true, rows: [{ version: r.version }] }; }
    return { ok: true, rows: [] };
  },
  patchRows: async (p, body) => { const id = (/id=eq\.([^&]+)/.exec(p) || [])[1]; if (body.phone) PHONE[id] = body.phone; return true; },
} };
/* every mail that would be sent */
const MAILS = [];
process.env.RESEND_API_KEY = 'test-key';
const tfPath = require.resolve(path.join(ROOT, 'api/_fetch.js'));
require.cache[tfPath] = { id: tfPath, filename: tfPath, loaded: true, exports: { timedFetch: async (u, o) => { const b = JSON.parse(o.body); MAILS.push({ to: b.to[0], subject: b.subject, html: b.html, key: o.headers['Idempotency-Key'] }); return { ok: true, status: 200, text: async () => '' }; } } };
const K = { load: async () => ({ courses: [{ id: 'c1', teacher: TID, title: { bn: 'পদার্থ', en: 'Physics' } }, { id: 'c9', teacher: S2, title: { en: 'Other' } }] }) };
const DM = require(path.join(ROOT, 'server/demo.js'));
const T = { id: TID, name: 'Rahim Sir', email: 'rahim@x.com' }, U1 = { id: S1, name: 'Student One', email: 's1@x.com' }, U2 = { id: S2, name: 'Student Two', email: 's2@x.com' }, U3 = { id: S3, name: 'Student Three', email: 's3@x.com' };
const err = async f => { try { await f(); return ''; } catch (e) { return e.code || String(e); } };

(async () => {
  /* ----- the mentor's settings ----- */
  ok('settings start empty and off', JSON.stringify(await DM.getSettings(TID)) === JSON.stringify({ on: false, link: '', slots: [] }));
  ok('cannot switch on without a link', await err(() => DM.saveSettings(TID, { on: true, link: '', slots: [{ day: 3, time: '12:00', mins: 15 }] })) === 'NO_LINK');
  ok('cannot switch on without a time', await err(() => DM.saveSettings(TID, { on: true, link: 'https://meet.google.com/abc-defg-hij', slots: [] })) === 'NO_SLOTS');
  ok('only Google Meet or Zoom links', await err(() => DM.saveSettings(TID, { on: false, link: 'https://evil.example.com/x', slots: [] })) === 'BAD_LINK');
  ok('an http link is refused', await err(() => DM.saveSettings(TID, { on: false, link: 'http://meet.google.com/abc-defg-hij', slots: [] })) === 'BAD_LINK');
  ok('only 15 or 30 minutes', await err(() => DM.saveSettings(TID, { on: false, link: '', slots: [{ day: 1, time: '10:00', mins: 45 }] })) === 'BAD_SLOT');
  ok('a bad time is refused', await err(() => DM.saveSettings(TID, { on: false, link: '', slots: [{ day: 1, time: '25:00', mins: 15 }] })) === 'BAD_SLOT');
  const eleven = Array.from({ length: 11 }, (_, i) => ({ day: i % 7, time: String(8 + Math.floor(i / 7)).padStart(2, '0') + ':00', mins: 15 }));
  ok('up to 10 times a week, not 11', await err(() => DM.saveSettings(TID, { on: false, link: '', slots: eleven })) === 'TOO_MANY_SLOTS');
  const ten = await DM.saveSettings(TID, { on: false, link: '', slots: eleven.slice(0, 10) });
  ok('ten times are accepted', ten.slots.length === 10);
  ok('the same day and time twice counts once', (await DM.saveSettings(TID, { on: false, link: '', slots: [{ day: 1, time: '10:00', mins: 15 }, { day: 1, time: '10:00', mins: 30 }] })).slots.length === 1);
  /* Wednesday 10:00 now: Wednesday 11:00 is bookable (60 minutes ahead is the cut-off), Wednesday 10:30 is not */
  const S = await DM.saveSettings(TID, { on: true, link: 'https://meet.google.com/abc-defg-hij', slots: [{ day: 3, time: '10:30', mins: 15 }, { day: 3, time: '11:00', mins: 30 }, { day: 4, time: '09:00', mins: 15 }] });
  ok('switched on', S.on === true && S.slots.length === 3);
  ok('a zoom link is fine too', (await DM.saveSettings(TID, Object.assign({}, S, { link: 'https://us02web.zoom.us/j/123456789?pwd=abc' }))).link.includes('zoom.us'));
  await DM.saveSettings(TID, S);

  /* ----- what a student sees ----- */
  const av = await DM.availability(TID, K);
  ok('the student sees times and the mentor\'s courses', av.on && av.courses.length === 1 && av.courses[0].id === 'c1' && av.slots.length > 0, av);
  ok('a time less than one hour away is not offered', !av.slots.some(x => x.date === '2026-12-16' && x.time === '10:30'), av.slots.slice(0, 3));
  ok('a time exactly one hour away is offered', av.slots.some(x => x.date === '2026-12-16' && x.time === '11:00'));
  ok('only the next 14 days', av.slots.every(x => x.date <= '2026-12-30'));
  ok('the days match the weekly days', av.slots.every(x => x.time === '09:00' ? new Date(x.date).getUTCDay() === 4 : new Date(x.date).getUTCDay() === 3));

  /* ----- booking ----- */
  ok('a phone number is needed', await err(() => DM.book(U1, { tid: TID, date: '2026-12-16', time: '11:00', cid: 'c1', phone: '123' }, K)) === 'BAD_PHONE');
  ok('a time that is not on offer is refused', await err(() => DM.book(U1, { tid: TID, date: '2026-12-16', time: '12:00', cid: 'c1', phone: '01712345678' }, K)) === 'SLOT_GONE');
  ok('a time less than an hour away is refused', await err(() => DM.book(U1, { tid: TID, date: '2026-12-16', time: '10:30', cid: 'c1', phone: '01712345678' }, K)) === 'SLOT_GONE');
  ok('a course of another mentor is refused', await err(() => DM.book(U1, { tid: TID, date: '2026-12-16', time: '11:00', cid: 'c9', phone: '01712345678' }, K)) === 'BAD_COURSE');
  ok('a mentor cannot book their own class', await err(() => DM.book(T, { tid: TID, date: '2026-12-16', time: '11:00', cid: 'c1', phone: '01712345678' }, K)) === 'OWN_CLASS');
  const b1 = await DM.book(U1, { tid: TID, date: '2026-12-16', time: '11:00', cid: 'c1', phone: '01712345678' }, K);
  { const mb = await DM.mine(T, 't'); ok('a mentor sees no student phone or e-mail in the list', mb.length > 0 && mb.every(x => !x.phone && !x.semail && x.sname)); const ob = await DM.one(T, b1.id); ok('a mentor sees no student phone or e-mail on one booking', !ob.phone && !ob.semail);
    const sb = await DM.one(U1, b1.id); ok('the student still sees their own details', !!sb.phone); }
  ok('booked', b1.status === 'booked' && b1.mins === 30 && b1.sname === 'Student One' && b1.ctitle.en === 'Physics', b1);
  ok('the number is kept on an account that had none', PHONE[S1] === '01712345678');
  ok('both people got an e-mail at once', MAILS.length === 2 && MAILS.some(m => m.to === 's1@x.com') && MAILS.some(m => m.to === 'rahim@x.com'), MAILS.map(m => m.to));
  ok('the mails send both people to their dashboard and never carry the class link', MAILS.every(m => /Go to dashboard/.test(m.html) && /#s-home|#t-demo/.test(m.html) && !/meet\.google\.com|zoom\.us/.test(m.html)));
  ok('the mentor mail has no phone or student e-mail', MAILS.filter(m => m.to === 'rahim@x.com').every(m => !/01712345678|s1@x\.com|Phone/.test(m.html)));
  ok('the mails say the time in Bangladesh time', /11:00 AM \(Bangladesh time\)/.test(MAILS[0].html), MAILS[0].html.slice(0, 80));
  ok('the same student cannot book the same mentor twice', await err(() => DM.book(U1, { tid: TID, date: '2026-12-17', time: '09:00', cid: 'c1', phone: '01712345678' }, K)) === 'ALREADY_BOOKED');
  const b2 = await DM.book(U2, { tid: TID, date: '2026-12-16', time: '11:00', cid: 'c1', phone: '+8801812345678' }, K);
  ok('several students can book the same time', b2.status === 'booked' && b2.id !== b1.id);
  ok('the mentor sees both', (await DM.mine(T, 't')).length === 2);
  ok('a student sees only their own', (await DM.mine(U1, 's')).length === 1);
  ok('a stranger cannot open a booking', await err(() => DM.one({ id: 'zzz' }, b1.id)) === 'FORBIDDEN');
  ok('a booking id that does not exist is not found', await err(() => DM.one(U1, 'dm000000000000')) === 'NOT_FOUND');

  /* ----- the link ----- */
  ok('the link is hidden before 15 minutes', await err(() => DM.join(U1, b1.id)) === 'NOT_OPEN');
  ok('a stranger cannot join', await err(() => DM.join({ id: 'zzz' }, b1.id)) === 'FORBIDDEN');
  NOW = Date.parse('2026-12-16T10:44:00+06:00');
  ok('still hidden at 16 minutes before', await err(() => DM.join(U1, b1.id)) === 'NOT_OPEN');
  ok('the booking is not "open" yet', (await DM.mine(U1, 's'))[0].open === false);
  NOW = Date.parse('2026-12-16T10:45:00+06:00');
  ok('open exactly 15 minutes before', (await DM.mine(U1, 's'))[0].open === true);
  const j1 = await DM.join(U1, b1.id);
  ok('the student gets the link', /meet\.google\.com|zoom\.us/.test(j1.link), j1);
  ok('the class is still booked before its time', (await DM.mine(U1, 's'))[0].status === 'booked');
  ok('the link is given only by Join (not in the list or the booking)', !(await DM.mine(U1, 's'))[0].link && !(await DM.one(U1, b1.id)).link);
  ok('the mentor copy has no student phone or e-mail', (await DM.mine(T, 't')).every(x => !x.phone && !x.semail));
  await DM.join(T, b1.id);
  /* ----- reminder ----- */
  const before = MAILS.length;
  const t1 = await DM.tick();
  ok('the reminder goes to both people, once', t1.sent >= 1 && MAILS.length - before >= 2, [t1, MAILS.length - before]);
  const after = MAILS.length;
  await DM.tick();
  ok('a second run sends nothing more', MAILS.length === after);
  ok('the reminder sends both to the dashboard to press Join now, without the raw link', MAILS.slice(before).every(m => /#s-home|#t-demo/.test(m.html) && /Join now/.test(m.html) && !/meet\.google\.com|zoom\.us/.test(m.html)));

  /* ----- done / cancelled by who came ----- */
  NOW = Date.parse('2026-12-16T11:30:00+06:00');
  ok('while the class runs it is still booked', (await DM.mine(U1, 's'))[0].status === 'booked');
  NOW = Date.parse('2026-12-16T12:10:00+06:00');
  const done = await DM.mine(U1, 's');
  ok('both joined -> done', done[0].status === 'done', done[0]);
  const other = (await DM.mine(U2, 's'))[0];
  ok('the student who never joined -> cancelled, nobody joined', other.status === 'cancelled' && other.why === 'nobody joined' && other.by === 'system', other);
  const adm = await DM.adminList({});
  ok('the admin list has both', adm.length === 2 && adm.some(r => r.status === 'done') && adm.some(r => r.status === 'cancelled'));
  ok('the admin can filter by status', (await DM.adminList({ status: 'done' })).length === 1 && (await DM.adminList({ status: 'cancelled' })).length === 1);
  ok('the admin can search by name, phone or mentor', (await DM.adminList({ q: 'student two' })).length === 1 && (await DM.adminList({ q: '+88018' })).length === 1 && (await DM.adminList({ q: 'rahim' })).length === 2);
  ok('the admin can filter by dates', (await DM.adminList({ from: '2026-12-17' })).length === 0);
  ok('a class that is over cannot be cancelled', await err(() => DM.cancel(T, b1.id)) === 'NOT_ACTIVE');

  /* ----- only the mentor came ----- */
  NOW = Date.parse('2026-12-16T10:00:00+06:00');
  await DM.saveSettings(TID, Object.assign({}, S, { slots: S.slots.concat([{ day: 5, time: '16:00', mins: 15 }]) }));
  const b3 = await DM.book(U3, { tid: TID, date: '2026-12-17', time: '09:00', cid: 'c1', phone: '01712345678' }, K);
  NOW = Date.parse('2026-12-17T08:50:00+06:00');
  await DM.join(T, b3.id);
  NOW = Date.parse('2026-12-17T09:50:00+06:00');
  const only = (await DM.mine(T, 't')).find(x => x.id === b3.id);
  ok('only the mentor joined -> cancelled, the student did not join', only.status === 'cancelled' && only.why === 'student did not join', only);


  /* ----- cancel ----- */
  NOW = Date.parse('2026-12-17T10:00:00+06:00');
  const n0 = MAILS.length;
  const b4 = await DM.book(U3, { tid: TID, date: '2026-12-18', time: '16:00', cid: 'c1', phone: '01812345678' }, K).catch(e => e.code);
  ok('Friday time can be booked', b4 && b4.status === 'booked', b4);
  const c4 = await DM.cancel(U3, b4.id);
  ok('the student cancels', c4.status === 'cancelled' && c4.by === 'student');
  ok('a cancel mail goes to both', MAILS.length - n0 >= 4 && MAILS.slice(-2).every(m => /cancelled/i.test(m.subject)), MAILS.slice(-2).map(m => m.subject));
  ok('a cancelled booking cannot be cancelled again', await err(() => DM.cancel(U3, b4.id)) === 'NOT_ACTIVE');
  ok('a stranger cannot cancel', await err(() => DM.cancel({ id: 'zzz' }, b4.id)) === 'FORBIDDEN');
  const b5 = await DM.book(U3, { tid: TID, date: '2026-12-18', time: '16:00', cid: 'c1', phone: '01812345678' }, K);
  ok('after a cancel the student can book again', b5.status === 'booked');
  const c5 = await DM.cancel(T, b5.id);
  ok('the mentor cancels', c5.status === 'cancelled' && c5.by === 'mentor');

  /* ----- reschedule ----- */
  const b6 = await DM.book(U3, { tid: TID, date: '2026-12-18', time: '16:00', cid: 'c1', phone: '01812345678' }, K);
  ok('a student cannot reschedule', await err(() => DM.resched(U3, b6.id, '2026-12-19', '10:00')) === 'FORBIDDEN');
  ok('a time in the past is refused', await err(() => DM.resched(T, b6.id, '2026-12-17', '09:00')) === 'BAD_TIME');
  const n1 = MAILS.length;
  const r6 = await DM.resched(T, b6.id, '2026-12-19', '10:30');
  ok('the mentor moves it', r6.date === '2026-12-19' && r6.time === '10:30' && r6.status === 'booked', r6);
  ok('both are told', MAILS.length - n1 === 2 && /changed/i.test(MAILS[MAILS.length - 1].subject));
  ok('the move mail names the new and the old time', /10:30 AM/.test(MAILS[MAILS.length - 2].html) && /4:00 PM/.test(MAILS[MAILS.length - 2].html));

  /* ----- the public flag ----- */
  await DM.saveSettings(TID, Object.assign({}, S, { on: false }));
  ok('switched off: students see nothing', (await DM.availability(TID, K)).on === false);
  ok('switched off: a new booking is refused', await err(() => DM.book(U1, { tid: TID, date: '2026-12-24', time: '11:00', cid: 'c1', phone: '01712345678' }, K)) === 'NOT_OFFERED');
  ok('switched off: the booked class stays', (await DM.mine(U3, 's')).some(x => x.id === b6.id && x.status === 'booked'));


  /* ----- an intro class is held where its course is held (the admin's "Class video" setting; server/video.js) ----- */
  {
    const T2 = '55555555-5555-4555-8555-555555555555', U4 = { id: '66666666-6666-4666-8666-666666666666', name: 'Student Four', email: 's4@x.com' };
    process.env.DAILY_API_KEY = 'k'; NOW = Date.parse('2026-12-16T10:00:00+06:00');
    ROWS.push({ collection: 'courses', id: 'g1', data: { id: 'g1', teacher: T2, title: 'Group physics', formats: ['g7'], seats: 7 }, version: 1 });
    const K2 = { load: async () => ({ courses: [{ id: 'g1', teacher: T2, title: 'Group physics', formats: ['g7'], seats: 7 }] }) };
    ok('a mentor whose courses run in the classroom needs no link', (await DM.needsLink(T2)) === false && (await DM.needsLink(TID)) === true);
    const st = await DM.saveSettings(T2, { on: true, link: '', slots: [{ day: 3, time: '12:00', mins: 15 }] });
    ok('...and can switch intro classes on without one', st.on === true && st.link === '');
    ok('...which students can then book', (await DM.availability(T2, K2)).on === true);
    const bk = await DM.book(U4, { tid: T2, date: '2026-12-16', time: '12:00', cid: 'g1', phone: '01712345678' }, K2);
    NOW = Date.parse('2026-12-16T11:40:00+06:00');
    ok('before 15 minutes the classroom is closed, and says when it opens', await (async () => { try { await DM.roomEntry(U4, bk.id); } catch (e) { return e.code === 'NOT_OPEN' && e.extra.opensAt === '11:45'; } })());
    NOW = Date.parse('2026-12-16T11:50:00+06:00');
    const j = await DM.join(U4, bk.id);
    ok('Join gives the classroom page of this booking, not a Meet link', j.link === '/classroom?d=' + bk.id, j);
    const es = await DM.roomEntry(U4, bk.id), et = await DM.roomEntry({ id: T2 }, bk.id);
    ok('the student enters as a guest, the mentor as host, in the same room', es.host === false && et.host === true && es.room === et.room && /^d-[0-9a-f]{12}-202612161200$/.test(es.room), [es, et]);
    ok('pressing Join in the classroom counts both as present', (b => !!b.sj && !!b.tj)(ROWS.find(r => r.collection === 'demo_bookings' && r.id === bk.id).data));
    ok('a stranger gets no room', await err(() => DM.roomEntry({ id: 'zzz' }, bk.id)) === 'FORBIDDEN');
    NOW = Date.parse('2026-12-16T12:50:00+06:00'); ok('the room is closed 30 minutes after the class', await err(() => DM.roomEntry(U4, bk.id)) === 'CLASS_OVER');
    /* the admin moves group courses back to the mentor's own link */
    NOW = Date.parse('2026-12-16T13:00:00+06:00');
    ROWS.push({ collection: 'video_settings', id: 'main', data: { one: 'link', group: 'link', webinar: 'link', engine: 'daily' }, version: 1 });
    ok('back on "own link": a link is needed again, and with none saved the class is not offered', (await DM.needsLink(T2)) === true && (await DM.availability(T2, K2)).on === false && await err(() => DM.saveSettings(T2, { on: true, link: '', slots: [{ day: 3, time: '12:00', mins: 15 }] })) === 'NO_LINK');
    ROWS.splice(ROWS.findIndex(r => r.collection === 'video_settings'), 1); delete process.env.DAILY_API_KEY;
  }
  console.log(fail ? fail + ' failed, ' + pass + ' passed' : pass + ' passed, 0 failed');
  process.exit(fail ? 1 : 0);
})();
