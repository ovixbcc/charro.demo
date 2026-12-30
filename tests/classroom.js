/* The on-site classroom: who gets a pass, when, for which room; the key never leaves the server; the test room never exists on live. */
const path = require('path'), ROOT = path.join(__dirname, '..');
const BD = d => new Date((d || Date.now()) + 6 * 3600000), td = BD().toISOString().slice(0, 10);
const TCH = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', STU = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', OUT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', SID = '22222222-2222-4222-8222-222222222222';
/* a fixed "now": 15:00 in Bangladesh today, so the 15-minute rule is tested the same way at any hour */
const REAL = Date.now, NOW = Date.parse(td + 'T15:00:00+06:00'); Date.now = () => NOW;
const D = { rows: [], past: [], reviews: [], hol: [], att: [], pol: null, course: {} };
const cls = (time, o) => Object.assign({ id: SID, course_id: 'c1', date: td, status: 'scheduled', start_time: time, duration_min: 60, join_url: 'https://staging.chaatro.com/classroom?c=c1' }, o || {});
const SB = {
  rest: async p => {
    if (p.startsWith('admin_records?collection=eq.zoom_meetings')) return (D.zoomRows || []).filter(r => p.includes(encodeURIComponent(r.id))).map(r => ({ data: r.data }));
    if (p.startsWith('admin_records?collection=eq.holidays')) return D.hol.map(d => ({ data: { date: d } }));
    if (p.startsWith('admin_records?collection=eq.video_settings')) return D.pol ? [{ data: D.pol, version: 1 }] : [];
    if (p.startsWith('admin_records?collection=eq.courses')) return /c1/.test(p) ? [{ id: 'c1', data: Object.assign({ teacher: TCH, title: { bn: 'গণিত', en: 'Math' } }, D.course) }] : [];
    if (p.startsWith('orders?')) return p.includes(STU) ? [{ cid: 'c1', kind: 'course' }] : [];
    if (p.startsWith('class_sessions?id=')) return D.rows;
    if (p.startsWith('class_sessions?') && p.includes('date=lt.')) return D.past;
    if (p.startsWith('class_sessions?')) return D.rows;
    if (p.startsWith('session_reviews?')) return D.reviews;
    return []; },
  write: async (m, p, b) => { if (b && b.collection === 'zoom_meetings') (D.zoomRows || (D.zoomRows = [])).push(b); if (p === 'class_attendance') D.att.push(b); return { ok: true, status: 201, rows: [b] }; }, patchRows: async () => true,
};
const put = (f, x) => { const p = require.resolve(path.join(ROOT, f)); require.cache[p] = { id: p, filename: p, loaded: true, exports: x }; };
put('api/_sb.js', SB); let LOCKED = new Set(); put('server/subs.js', { lockedSet: async () => LOCKED });
/* a small stand-in for Daily */
let rooms = {}, calls = [], keyOk = true, race = false;
const reply = (status, j) => ({ ok: status < 400, status, json: async () => j });
let zcalls = [], zkey = true;
put('api/_fetch.js', { timedFetch: async (u, o) => {
  if (u.startsWith('https://zoom.us/oauth/token')) return zkey ? reply(200, { access_token: 'zt', expires_in: 3600 }) : reply(401, {});
  if (u.startsWith('https://api.zoom.us/v2')) { const p = u.slice(22); zcalls.push({ m: o.method, p, b: o.body ? JSON.parse(o.body) : null });
    return o.method === 'POST' ? reply(201, { id: 999, join_url: 'https://zoom.us/j/999' }) : reply(200, { start_url: 'https://zoom.us/s/999?zak=1' }); }
  const p = u.replace('https://api.daily.co/v1', ''), b = o.body ? JSON.parse(o.body) : null; calls.push({ m: o.method, p, b, auth: o.headers.Authorization });
  if (!keyOk) return reply(401, {});
  if (p === '/rooms') { if (race) { race = false; rooms[b.name] = { url: 'https://x.daily.co/' + b.name, config: { exp: b.properties.exp } }; return reply(400, { info: 'exists' }); } rooms[b.name] = { url: 'https://x.daily.co/' + b.name, privacy: b.privacy, config: b.properties }; return reply(200, rooms[b.name]); }
  if (p.startsWith('/rooms/')) { const r = rooms[decodeURIComponent(p.slice(7))]; if (!r) return reply(404, {}); if (o.method === 'POST') Object.assign(r.config, b.properties); return reply(200, r); }
  if (p === '/meeting-tokens') return reply(200, { token: 'tok' }); return reply(500, {}); } });
const C = require(path.join(ROOT, 'server/classroom.js'));
const who = (id, role, level) => ({ user: { id, email: 'x@x.com' }, name: 'Rahim', role, level });
const T = who(TCH, 'teacher'), S = who(STU, 'student'), O = who(OUT, 'student'), A = who(OUT, 'admin', 'super'), ACC = who(OUT, 'admin', 'accounts');
let pass = 0, bad = 0; const reset = () => { rooms = {}; calls = []; LOCKED = new Set(); Object.assign(D, { rows: [cls('15:00')], past: [], reviews: [], hol: [], att: [] }); };
const t = async (name, fn, want) => { let got; try { const r = await fn(); got = typeof want === 'function' ? (want(r) ? 'OK' : 'BAD ' + JSON.stringify(r)) : 'expected ' + want; } catch (e) { got = e.code === want ? 'OK' : 'threw ' + (e.code || e.stack); } got === 'OK' ? pass++ : bad++; if (got !== 'OK') console.log('FAIL', name, '->', got); };
const E = (w, cid) => C.enter(w, { cid: cid || 'c1' });
const tok = () => calls.filter(c => c.p === '/meeting-tokens').pop().b.properties;
(async () => {
  reset(); delete process.env.DAILY_API_KEY; process.env.VERCEL_ENV = 'preview';
  await t('off without a key', () => E(S), 'NOT_SET_UP'); await t('nothing was sent to Daily', async () => calls.length, n => n === 0);
  process.env.DAILY_API_KEY = 'secret-key';
  await t('a student who paid gets in, not as host', () => E(S), r => r.token === 'tok' && r.host === false && r.title.en === 'Math' && !JSON.stringify(r).includes('secret-key'));
  await t('the pass is for that one room, ends 30 minutes after the class, and throws people out', async () => tok(), p => p.room_name === 'c-' + SID.replace(/-/g, '') && p.is_owner === false && p.exp === (NOW / 1000) + 90 * 60 && p.eject_at_token_exp === true && p.user_id === STU);
  await t('the room is private and closes by itself', async () => Object.values(rooms)[0], r => r.privacy === 'private' && r.config.eject_at_room_exp === true);
  await t('attendance is noted', async () => D.att, a => a.length === 1 && a[0].student_id === STU);
  await t('the mentor is the host, in the same room', () => E(T), r => r.host === true && tok().is_owner === true && Object.keys(rooms).length === 1);
  await t('the mentor is not marked as a student', async () => D.att.length, n => n === 1);
  await t('a super admin may enter', () => E(A), r => r.host === true);
  await t('an accounts admin may not', () => E(ACC), 'FORBIDDEN'); await t('someone who did not buy may not', () => E(O), 'FORBIDDEN');
  await t('a strange course id is refused', () => E(S, 'c1/../x'), 'BAD_COURSE');
  LOCKED = new Set(['c1']); await t('an overdue instalment keeps the student out', () => E(S), 'SUB_DUE'); await t('...but not the mentor', () => E(T), r => r.host);
  reset(); D.past = [{ id: 'p1' }]; await t('an unreviewed earlier class keeps it closed', () => E(S), 'REVIEW_DUE'); D.reviews = [{ session_id: 'p1' }]; await t('...open after the review', () => E(S), r => !!r.token);
  reset(); D.rows = [cls('15:15')]; await t('opens 15 minutes before', () => E(S), r => !!r.token);
  D.rows = [cls('15:16')]; await t('not 16 minutes before; says when', async () => { try { await E(S); } catch (e) { return e; } }, e => e.code === 'NOT_OPEN' && e.extra.opensAt === '15:01'); await t('nor for the mentor', () => E(T), 'NOT_OPEN');
  D.rows = [cls('13:29')]; await t('closed 31 minutes after the end', () => E(S), 'CLASS_OVER');
  D.rows = []; await t('no class today', () => E(S), 'NO_CLASS_TODAY');
  /* where a class happens: the admin's "Class video" setting (server/video.js), a course's own choice, or a saved classroom link */
  const Z = () => [cls('15:00', { join_url: 'https://zoom.us/j/1' })];
  D.rows = Z(); await t('group course, site setting "classroom" (the default): the room opens even with a Zoom link saved', () => E(S), r => !!r.token && r.engine === 'daily');
  D.pol = { one: 'link', group: 'link', webinar: 'link', engine: 'daily' }; D.rows = Z(); await t('group course, site setting "mentor\'s own link": a Zoom link never opens a room (the person is passed on to that link)', () => E(S), r => !r.token && !r.url && r.redirect === 'https://zoom.us/j/1');
  D.rows = [cls('15:00')]; await t('...but a course whose saved link is the classroom still opens it', () => E(S), r => !!r.token);
  D.rows = Z(); D.course = { video: 'room' }; await t('...and so does a course the admin set to "always classroom"', () => E(S), r => !!r.token);
  D.pol = null; D.course = { video: 'link' }; D.rows = Z(); await t('a course the admin set to "always own link" never opens a room', () => E(S), r => !r.token && !r.url && r.redirect === 'https://zoom.us/j/1');
  D.course = { formats: ['one'] }; D.rows = Z(); await t('1-to-1 course, default setting: the mentor\'s own link, no room', () => E(S), r => !r.token && !r.url && r.redirect === 'https://zoom.us/j/1');
  D.pol = { one: 'room', group: 'room', webinar: 'room', engine: 'daily' }; await t('1-to-1 course once the admin picks "classroom" for 1-to-1: the room opens', () => E(S), r => !!r.token);
  D.pol = { one: 'room', group: 'room', webinar: 'room', engine: 'zoom' }; D.course = {}; D.rows = [cls('15:00')]; await t('Zoom chosen but not connected: the mentor\'s own link is used instead', async () => { D.rows = Z(); return E(S); }, r => !r.token && r.redirect === 'https://zoom.us/j/1');
  /* Zoom connected: one meeting per class, the mentor gets the host link, everybody else the join link */
  Object.assign(process.env, { ZOOM_ACCOUNT_ID: 'acc', ZOOM_CLIENT_ID: 'cid', ZOOM_CLIENT_SECRET: 'zoom-secret', ZOOM_HOST_EMAIL: 'host@x.com' });
  reset(); D.zoomRows = []; D.pol = { types: { one: 'link', group: 'zoom' }, webinar: 'zoom' };
  await t('group on Zoom: a student is passed to the join link, with the session to be counted', () => E(S), r => r.engine === 'zoom' && r.redirect === 'https://zoom.us/j/999' && r.session === SID && !r.token && !/zoom-secret|start_url|\/s\/999/.test(JSON.stringify(r)));
  await t('...one meeting was made, under the company host', async () => zcalls.filter(c => c.m === 'POST' && /\/meetings$/.test(c.p)), m => m.length === 1 && m[0].p === '/users/host%40x.com/meetings' && m[0].b.settings.join_before_host === true && m[0].b.topic === 'Math');
  await t('the mentor of the class gets the host link, of the same meeting', () => E(T), r => r.redirect === 'https://zoom.us/s/999?zak=1' && zcalls.filter(c => c.m === 'POST' && /\/meetings$/.test(c.p)).length === 1);
  await t('an admin does not get the host link', () => E(A), r => r.redirect === 'https://zoom.us/j/999');
  await t('someone who did not buy still gets nothing', () => E(O), 'FORBIDDEN');
  zkey = false; reset(); D.zoomRows = []; process.env.ZOOM_CLIENT_ID = 'cid2'; await t('a key Zoom refuses is reported as such', () => E(S), 'ZOOM_KEY_REFUSED'); zkey = true;
  delete process.env.ZOOM_ACCOUNT_ID; delete process.env.ZOOM_CLIENT_ID; delete process.env.ZOOM_CLIENT_SECRET; delete process.env.ZOOM_HOST_EMAIL;
  D.pol = null; D.course = {};
  reset(); D.hol = [td]; await t('no class on a holiday', () => E(S), 'NO_CLASS_TODAY');
  reset(); await E(S); D.rows = [cls('15:00', { duration_min: 90 })]; await t('a class made longer keeps its room open longer', () => E(S), () => Object.values(rooms)[0].config.exp === NOW / 1000 + 120 * 60);
  reset(); race = true; await t('two people at the same moment share one room', () => E(S), r => !!r.token);
  keyOk = false; await t('a wrong key is reported as such', () => E(S), 'KEY_REFUSED'); keyOk = true;
  reset(); await t('test room: any signed-in account, for 60 minutes', () => E(O, 'test'), r => r.test && !r.host && tok().exp === NOW / 1000 + 3600);
  await t('test room: a mentor is host', () => E(T, 'test'), r => r.host && Object.keys(rooms).length === 1);
  /* a webinar in the classroom: server/webinar.js decides who and when; the audience starts with camera and microphone off */
  let WBE = { id: 'wb_abc123def0', title: 'Physics webinar', host: false, exp: NOW / 1000 + 5400 };
  put('server/webinar.js', { roomEntry: async () => { if (WBE.code) throw Object.assign(new Error(WBE.code), { status: 403, code: WBE.code }); return WBE; } });
  reset(); await t('a registered person enters a webinar as audience, camera and microphone off', () => C.enter(S, { wid: 'wb_abc123def0' }), r => r.webinar && !r.host && r.title.en === 'Physics webinar' && tok().start_video_off === true && tok().start_audio_off === true && tok().is_owner === false && tok().room_name === 'w-wbabc123def0');
  WBE.host = true; await t('the host enters the same room with camera allowed', () => C.enter(T, { wid: 'wb_abc123def0' }), r => r.host && tok().start_video_off === undefined && Object.keys(rooms).length === 1);
  WBE.code = 'NOT_REGISTERED'; await t('someone not registered gets no pass', () => C.enter(O, { wid: 'wb_abc123def0' }), 'NOT_REGISTERED');
  await t('a strange webinar id is refused', () => C.enter(S, { wid: '../x' }), 'BAD_COURSE');
  process.env.VERCEL_ENV = 'production'; await t('no test room on the live site', () => E(A, 'test'), 'NOT_FOUND');
  const V = require(path.join(ROOT, 'vercel.json')), pol = s => V.headers.filter(h => h.source === s).flatMap(h => h.headers).find(h => h.key === 'Permissions-Policy').value;
  await t('camera is allowed on /classroom only', async () => 1, () => /camera=\(self/.test(pol('/classroom')) && /camera=\(\)/.test(pol('/((?!classroom).*)')) && !V.headers.find(h => h.source === '/(.*)' && h.headers.some(x => x.key === 'Permissions-Policy')));
  Date.now = REAL; console.log(pass + ' passed, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})();
