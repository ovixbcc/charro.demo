/* The e-mail before a class (server/classmail.js): who gets it, when, once only, what the button is; and the one address
   /classroom?c=<course> that the button opens, for a class in the classroom and for a class on the mentor's own link. */
const path = require('path'), fs = require('fs'), ROOT = path.join(__dirname, '..');
process.chdir(ROOT);
let pass = 0, bad = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { bad++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const put = (f, x) => { const p = require.resolve(path.join(ROOT, f)); require.cache[p] = { id: p, filename: p, loaded: true, exports: x }; };
process.env.RESEND_API_KEY = 'test'; process.env.SUPABASE_URL = 'https://x.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
const T1 = '11111111-1111-4111-8111-111111111111', S1 = '22222222-2222-4222-8222-222222222222', S2 = '33333333-3333-4333-8333-333333333333', S3 = '44444444-4444-4444-8444-444444444444';
const NOW0 = Date.parse('2026-12-28T18:40:00+06:00'); let NOW = NOW0; const RD = Date; global.Date = class extends RD { constructor(...a) { super(...(a.length ? a : [NOW])); } static now() { return NOW; } };
const D = { sessions: [], orders: [], recs: [], hol: [], pol: null, tokens: [] };
const MAILS = [], CANCELS = [];
put('api/_fetch.js', { timedFetch: async (u, o) => {
  if (/api\.resend\.com/.test(u)) { if (/\/cancel$/.test(u)) { CANCELS.push(u.split('/').slice(-2)[0]); return { ok: true, status: 200, json: async () => ({}), text: async () => '' }; }
    const b = JSON.parse(o.body), id = 'aaaaaaaa-0000-4000-8000-' + String(MAILS.length + 1).padStart(12, '0'); MAILS.push({ id, to: b.to[0], subject: b.subject, html: b.html, at: b.scheduled_at || '', key: o.headers['Idempotency-Key'] }); return { ok: true, status: 200, json: async () => ({ id }), text: async () => '' }; }
  if (/api\.daily\.co/.test(u)) { if (/meeting-tokens/.test(u)) { D.tokens.push(JSON.parse(o.body).properties); return { ok: true, status: 200, json: async () => ({ token: 'tok' }), text: async () => '' }; } return { ok: true, status: 200, json: async () => ({ url: 'https://c.daily.co/r' }), text: async () => '' }; }
  return { ok: false, status: 404, text: async () => '' }; } });
put('api/_sb.js', {
  on: () => true, ev: n => process.env[n] || '',
  rest: async p => {
    if (p.startsWith('class_sessions?date=in.')) { const ds = /date=in\.\(([^)]*)\)/.exec(p)[1].split(','); return D.sessions.filter(s => s.status === 'scheduled' && ds.includes(s.date)); }
    if (p.startsWith('class_sessions?course_id=eq.')) { const cid = decodeURIComponent(/course_id=eq\.([^&]+)/.exec(p)[1]); return /date=lt\./.test(p) ? [] : D.sessions.filter(s => s.course_id === cid && s.status === 'scheduled'); }
    if (p.startsWith('session_reviews')) return [];
    if (p.startsWith('admin_records?collection=eq.class_mail')) { const m = /[?&]id=eq\.([^&]+)/.exec(p), sd = /data->>sid=eq\.([^&]+)/.exec(p); return D.recs.filter(r => r.collection === 'class_mail' && (!m || r.id === decodeURIComponent(m[1])) && (!sd || r.data.sid === decodeURIComponent(sd[1]))); }
    if (p.startsWith('admin_records?collection=eq.video_settings')) return D.pol ? [{ data: D.pol, version: 1 }] : [];
    if (p.startsWith('admin_records?collection=eq.bundles')) return [{ id: 'b1', data: { courses: ['g1', 'zz'] } }];
    if (p.startsWith('admin_records?collection=eq.holidays')) return D.hol.map(d => ({ id: d, data: { date: d } }));
    if (p.startsWith('admin_records?collection=eq.courses')) return [{ id: 'g1', data: { teacher: T1, title: { bn: 'গণিত', en: 'Math <b>batch</b>' }, formats: ['g7'] } }, { id: 'o1', data: { teacher: T1, title: { en: 'Physics 1-to-1' }, formats: ['one'] } }];
    if (p.startsWith('admin_records?collection=eq.sections')) return [];
    if (p.startsWith('orders?kind=eq.bundle')) return D.orders.filter(o => o.kind === 'bundle' && o.status === 'SUCCESS');
    if (p.startsWith('orders?cid=eq.')) { const cid = decodeURIComponent(/cid=eq\.([^&]+)/.exec(p)[1]); return D.orders.filter(o => o.cid === cid && o.kind !== 'bundle' && o.status === 'SUCCESS'); }
    if (p.startsWith('orders?user_id=eq.')) { const u = decodeURIComponent(/user_id=eq\.([^&]+)/.exec(p)[1]); return D.orders.filter(o => o.user_id === u && o.status === 'SUCCESS'); }
    if (p.startsWith('profiles?id=in.')) return [{ id: T1, full_name: 'Rahim Uddin', email: 'mentor@x.com' }, { id: S1, full_name: 'Sadia Islam', email: 's1@x.com' }, { id: S2, full_name: 'Tania', email: 's2@x.com' }, { id: S3, full_name: 'No Mail', email: '' }].filter(x => p.includes(x.id));
    return [];
  },
  write: async (m, p, b) => { if (m === 'POST' && p === 'admin_records') { if (D.recs.some(r => r.collection === b.collection && r.id === b.id)) return { ok: false, status: 409, rows: [] }; D.recs.push(b); return { ok: true, status: 201, rows: [b] }; } return { ok: true, status: 200, rows: [{}] }; },
  patchRows: async (p, b) => { const m = /collection=eq\.class_mail&id=eq\.([^&]+)/.exec(p); if (m) { const r = D.recs.find(x => x.id === decodeURIComponent(m[1])); if (r) Object.assign(r, b); } return true; }, insertRow: async () => true,
});
const CM = require(path.join(ROOT, 'server/classmail.js'));
const ses = (id, cid, time, o) => Object.assign({ id, course_id: cid, date: '2026-12-28', start_time: time, duration_min: 60, status: 'scheduled', join_url: null }, o || {});
const reset = () => { MAILS.length = 0; CANCELS.length = 0; D.recs = []; D.tokens = []; };

(async () => {
  process.env.DAILY_API_KEY = 'k';
  D.orders = [{ user_id: S1, cid: 'g1', status: 'SUCCESS' }, { user_id: S2, cid: 'b1', kind: 'bundle', status: 'SUCCESS' }, { user_id: S3, cid: 'g1', status: 'SUCCESS' }, { user_id: '55555555-5555-4555-8555-555555555555', cid: 'g1', status: 'FAILED' }];
  /* ---- when: the mails are handed to the mail service ahead, each with the time it must go out ---- */
  D.sessions = [ses('s1', 'g1', '19:00')]; reset();
  NOW = Date.parse('2026-12-28T03:00:00+06:00'); let r = await CM.tick();
  ok('16 hours before: nothing yet', r.classMails === 0 && MAILS.length === 0, r);
  NOW = Date.parse('2026-12-28T09:00:00+06:00'); r = await CM.tick();
  ok('hours before: the mentor and every paying student are handed over (a bundle buyer too)', r.classes === 1 && r.classMails === 3 && JSON.stringify(MAILS.map(m => m.to).sort()) === JSON.stringify(['mentor@x.com', 's1@x.com', 's2@x.com']), [r, MAILS.map(m => m.to)]);
  ok('...each to go out exactly half an hour before the class (18:30 Dhaka)', MAILS.every(m => m.at === '2026-12-28T12:30:00.000Z'), MAILS.map(m => m.at));
  ok('someone whose payment failed, or with no e-mail address, gets nothing', MAILS.length === 3);
  const mm = MAILS.find(m => m.to === 'mentor@x.com'), sm = MAILS.find(m => m.to === 's1@x.com');
  ok('the button goes to the class\'s own address on this site, never a raw meeting link', /href="https:\/\/staging\.chaatro\.com\/classroom\?c=g1"/.test(sm.html) && /href="https:\/\/staging\.chaatro\.com\/classroom\?c=g1"/.test(mm.html) && !/meet\.google|zoom\.us|daily\.co/.test(sm.html + mm.html));
  ok('the mentor is told to start, the student to join, with the time', />Start the class</.test(mm.html) && />Join the class</.test(sm.html) && /7:00 PM/.test(sm.html) && /7:00 PM/.test(sm.subject) && /Hello Sadia,/.test(sm.html) && /Hello Rahim,/.test(mm.html));
  ok('the course name is plain text in the mail', /Math &lt;b&gt;batch&lt;\/b&gt;/.test(sm.html) && !/<b>batch<\/b>/.test(sm.html));
  ok('each mail has its own once-only key', new Set(MAILS.map(m => m.key)).size === 3 && MAILS.every(m => /^class-s1_2026-12-28_1900-/.test(m.key)));
  ok('the word a visitor never sees is not in the mail', !/teacher/i.test(sm.html + mm.html + sm.subject + mm.subject));
  ok('the log keeps the mail ids, so they can be cancelled', D.recs.length === 1 && D.recs[0].data.ids.length === 3 && D.recs[0].data.sid === 's1');
  r = await CM.tick(); NOW += 4 * 3600000; const r2 = await CM.tick();
  ok('later runs send nothing more for the same class', r.classMails === 0 && r2.classMails === 0 && MAILS.length === 3 && CANCELS.length === 0);
  /* the class changes after its mails were handed over */
  D.sessions = [ses('s1', 'g1', '20:00')]; r = await CM.tick();
  ok('a class moved to another time: the waiting mails are cancelled and new ones go out for the new time', r.classCancelled === 3 && CANCELS.length === 3 && r.classMails === 3 && MAILS.slice(3).every(m => m.at === '2026-12-28T13:30:00.000Z' && /8:00 PM/.test(m.subject)), [r, CANCELS.length]);
  CANCELS.length = 0; D.hol = ['2026-12-28']; r = await CM.tick(); D.hol = [];
  ok('the day becomes a holiday: the waiting mails are cancelled', r.classCancelled === 3 && r.classMails === 0, r);
  reset(); D.sessions = [ses('s1', 'g1', '19:00')]; NOW = Date.parse('2026-12-28T09:00:00+06:00'); await CM.tick(); const n = await CM.forget('s1');
  ok('cancelling a class cancels its waiting mails at once', n === 3 && CANCELS.length === 3 && !!D.recs[0].data.cancelled, [n, CANCELS]);
  ok('...and a second cancel does nothing', (await CM.forget('s1')) === 0);
  reset(); NOW = Date.parse('2026-12-28T18:45:00+06:00'); r = await CM.tick();
  ok('a class first seen inside its half hour is mailed at once (no waiting time)', r.classMails === 3 && MAILS.every(m => m.at === ''), MAILS.map(m => m.at));
  reset(); NOW = Date.parse('2026-12-28T19:08:00+06:00'); r = await CM.tick();
  ok('a run that comes late (8 minutes after the start) still mails', r.classMails === 3);
  reset(); NOW = Date.parse('2026-12-28T19:15:00+06:00'); r = await CM.tick();
  ok('...but not a quarter of an hour after', r.classMails === 0);
  reset(); D.sessions = [ses('s9', 'g1', '08:00', { date: '2026-12-29' })]; NOW = Date.parse('2026-12-28T21:00:00+06:00'); r = await CM.tick();
  ok('tomorrow morning\'s class is handed over the evening before', r.classMails === 3 && MAILS.every(m => m.at === '2026-12-29T01:30:00.000Z'), MAILS.map(m => m.at));
  /* ---- which classes ---- */
  NOW = Date.parse('2026-12-28T18:35:00+06:00');
  reset(); D.sessions = [ses('s2', 'o1', '19:00')]; r = await CM.tick();
  ok('a 1-to-1 class with no link saved gets no "join" mail (nobody could join)', r.classMails === 0 && D.recs.length === 0, r);
  reset(); D.sessions = [ses('s2', 'o1', '19:00', { join_url: 'https://meet.google.com/abc-defg-hij' })]; D.orders.push({ user_id: S1, cid: 'o1', status: 'SUCCESS' }); r = await CM.tick();
  ok('a 1-to-1 class on the mentor\'s Meet link is mailed, still with the site\'s address', r.classMails === 2 && MAILS.every(m => /classroom\?c=o1/.test(m.html) && !/meet\.google/.test(m.html)), [r, MAILS.map(m => m.to)]);
  reset(); D.sessions = [ses('s3', 'g1', '19:00', { makeup: true }), ses('s4', 'g1', '19:00', { status: 'cancelled' }), ses('s5', 'g1', null)]; r = await CM.tick();
  ok('a make-up class is mailed like any class; a cancelled class and one with no time are not', r.classes === 1 && D.recs.length === 1 && D.recs[0].data.sid === 's3', [r, D.recs.map(x => x.id)]);
  reset(); D.hol = ['2026-12-28']; D.sessions = [ses('s1', 'g1', '19:00')]; r = await CM.tick(); D.hol = [];
  ok('nothing on a holiday', r.classMails === 0);
  reset(); delete process.env.RESEND_API_KEY; r = await CM.tick(); process.env.RESEND_API_KEY = 'test';
  ok('with mail switched off nothing is claimed, so it can go out once mail is on', r.classMails === 0 && D.recs.length === 0);

  /* ---- the address the button opens ---- */
  const C = require(path.join(ROOT, 'server/classroom.js'));
  put('server/course.js', Object.assign({}, require(path.join(ROOT, 'server/course.js')), {}));
  const who = (id, role) => ({ role, level: null, user: { id, name: 'N', email: 'n@x.com' }, name: 'N' });
  const code = async f => { try { await f(); return 'OK'; } catch (e) { return e.code; } };
  NOW = Date.parse('2026-12-28T18:50:00+06:00'); D.sessions = [ses('s1', 'g1', '19:00')];
  let e = await C.enter(who(T1, 'teacher'), { cid: 'g1' });
  ok('group class: the mentor lands in the classroom, as host', !!e.token && e.host === true && !e.redirect, e);
  e = await C.enter(who(S1, 'student'), { cid: 'g1' }); ok('...and a paying student too, as a guest', !!e.token && e.host === false);
  D.sessions = [ses('s2', 'o1', '19:00', { join_url: 'https://meet.google.com/abc-defg-hij' })];
  e = await C.enter(who(S1, 'student'), { cid: 'o1' });
  ok('1-to-1 class on the mentor\'s link: the student is passed on to that link, with the class to be counted present', e.redirect === 'https://meet.google.com/abc-defg-hij' && e.session === 's2' && e.host === false && !e.token, e);
  e = await C.enter(who(T1, 'teacher'), { cid: 'o1' }); ok('...and so is the mentor', e.redirect === 'https://meet.google.com/abc-defg-hij' && e.host === true);
  ok('...but nobody who did not pay', (await code(() => C.enter(who(S2, 'student'), { cid: 'o1' }))) === 'FORBIDDEN');
  NOW = Date.parse('2026-12-28T18:30:00+06:00'); ok('...and not before 15 minutes', (await code(() => C.enter(who(S1, 'student'), { cid: 'o1' }))) === 'NOT_OPEN');
  NOW = Date.parse('2026-12-28T18:50:00+06:00'); D.sessions = [ses('s2', 'o1', '19:00', { join_url: 'javascript:alert(1)' })];
  ok('a saved link that is not an https address is never passed on', (await code(() => C.enter(who(S1, 'student'), { cid: 'o1' }))) === 'NO_CLASS_TODAY');
  delete process.env.DAILY_API_KEY; D.sessions = [ses('s2', 'o1', '19:00', { join_url: 'https://meet.google.com/abc-defg-hij' })];
  e = await C.enter(who(S1, 'student'), { cid: 'o1' }); ok('the pass-on works even when the classroom itself is switched off', e.redirect === 'https://meet.google.com/abc-defg-hij');
  ok('...while the practice room says it is not set up', (await code(() => C.enter(who(S1, 'student'), { cid: 'test' }))) === 'NOT_SET_UP');

  /* ---- wiring ---- */
  const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
  ok('the reminder job and the daily job both run the class reminders', (rd('server/admin/mailcron.js').match(/require\('\.\.\/classmail'\)\.tick\(\)/g) || []).length === 2);
  ok('cancelling or deleting a class cancels its mails, and a new make-up class is handed over at once', (rd('server/admin/sessions.js').match(/require\('\.\.\/classmail'\)\.forget\(id\)/g) || []).length === 2 && /require\('\.\.\/classmail'\)\.tick\(\)/.test(rd('server/admin/sessions.js')));
  ok('the classroom page follows the pass-on and counts the student present first', /j\.redirect && \/\^https:/.test(rd('js/classroom.js')) && /act: 'attend', session_id: j\.session/.test(rd('js/classroom.js')) && /location\.replace\(j\.redirect\)/.test(rd('js/classroom.js')));
  console.log('\n' + pass + ' passed, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL crashed ' + (e.stack || e)); process.exit(1); });
