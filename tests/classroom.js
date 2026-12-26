/* The on-site classroom: who gets a pass, when, for which room; the key never leaves the server; the test room never exists on live. */
const path = require('path'), ROOT = path.join(__dirname, '..');
const BD = d => new Date((d || Date.now()) + 6 * 3600000), td = BD().toISOString().slice(0, 10);
const TCH = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', STU = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', OUT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', SID = '22222222-2222-4222-8222-222222222222';
/* a fixed "now": 15:00 in Bangladesh today, so the 15-minute rule is tested the same way at any hour */
const REAL = Date.now, NOW = Date.parse(td + 'T15:00:00+06:00'); Date.now = () => NOW;
const D = { rows: [], past: [], reviews: [], hol: [], att: [] };
const cls = (time, o) => Object.assign({ id: SID, course_id: 'c1', date: td, status: 'scheduled', start_time: time, duration_min: 60, join_url: 'https://staging.chaatro.com/classroom?c=c1' }, o || {});
const SB = {
  rest: async p => {
    if (p.startsWith('admin_records?collection=eq.holidays')) return D.hol.map(d => ({ data: { date: d } }));
    if (p.startsWith('admin_records?collection=eq.courses')) return /c1/.test(p) ? [{ id: 'c1', data: { teacher: TCH, title: { bn: 'গণিত', en: 'Math' } } }] : [];
    if (p.startsWith('orders?')) return p.includes(STU) ? [{ cid: 'c1', kind: 'course' }] : [];
    if (p.startsWith('class_sessions?id=')) return D.rows;
    if (p.startsWith('class_sessions?') && p.includes('date=lt.')) return D.past;
    if (p.startsWith('class_sessions?')) return D.rows;
    if (p.startsWith('session_reviews?')) return D.reviews;
    return []; },
  write: async (m, p, b) => { if (p === 'class_attendance') D.att.push(b); return { ok: true, status: 201, rows: [b] }; }, patchRows: async () => true,
};
const put = (f, x) => { const p = require.resolve(path.join(ROOT, f)); require.cache[p] = { id: p, filename: p, loaded: true, exports: x }; };
put('api/_sb.js', SB); let LOCKED = new Set(); put('server/subs.js', { lockedSet: async () => LOCKED });
/* a small stand-in for Daily */
let rooms = {}, calls = [], keyOk = true, race = false;
const reply = (status, j) => ({ ok: status < 400, status, json: async () => j });
put('api/_fetch.js', { timedFetch: async (u, o) => {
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
  D.rows = [cls('15:00', { join_url: 'https://zoom.us/j/1' })]; await t('a course on Zoom never opens a room', () => E(S), 'NO_CLASS_TODAY');
  reset(); D.hol = [td]; await t('no class on a holiday', () => E(S), 'NO_CLASS_TODAY');
  reset(); await E(S); D.rows = [cls('15:00', { duration_min: 90 })]; await t('a class made longer keeps its room open longer', () => E(S), () => Object.values(rooms)[0].config.exp === NOW / 1000 + 120 * 60);
  reset(); race = true; await t('two people at the same moment share one room', () => E(S), r => !!r.token);
  keyOk = false; await t('a wrong key is reported as such', () => E(S), 'KEY_REFUSED'); keyOk = true;
  reset(); await t('test room: any signed-in account, for 60 minutes', () => E(O, 'test'), r => r.test && !r.host && tok().exp === NOW / 1000 + 3600);
  await t('test room: a mentor is host', () => E(T, 'test'), r => r.host && Object.keys(rooms).length === 1);
  process.env.VERCEL_ENV = 'production'; await t('no test room on the live site', () => E(A, 'test'), 'NOT_FOUND');
  const V = require(path.join(ROOT, 'vercel.json')), pol = s => V.headers.filter(h => h.source === s).flatMap(h => h.headers).find(h => h.key === 'Permissions-Policy').value;
  await t('camera is allowed on /classroom only', async () => 1, () => /camera=\(self/.test(pol('/classroom')) && /camera=\(\)/.test(pol('/((?!classroom).*)')) && !V.headers.find(h => h.source === '/(.*)' && h.headers.some(x => x.key === 'Permissions-Policy')));
  Date.now = REAL; console.log(pass + ' passed, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})();
