/* The on-site classroom: a live video class that runs INSIDE the website (the page /classroom), on Daily.co.
   A course uses it when its class link is "<site>/classroom?c=<course id>" (saved from "Set class link"); everything else about
   the class (schedule, 15-minute rule, reviews, attendance, instalments) stays exactly as it is for a Zoom / Meet link.
   The browser never sees the Daily key. It gets a room address and a pass (token) that is only good for that one room and
   that one class, after these checks: the course's own mentor, a super/academic admin, or a student who paid for the course,
   has no overdue instalment and no class review waiting; and only from 15 minutes before the class to 30 minutes after it.
   Off until DAILY_API_KEY is set in Vercel. "test" is a practice room for any signed-in account; it never exists on the live site. */
const SB = require('../api/_sb');
const TF = require('../api/_fetch');
const CLS = require('./_classes');
const ROOM = require('./course');
const SUBS = require('./subs');
const enc = encodeURIComponent;
const API = 'https://api.daily.co/v1';
const ev = n => String(process.env[n] || '').trim().replace(/^["']|["']$/g, '').trim();
const isProd = () => ev('VERCEL_ENV') === 'production';
const fail = (status, code, extra) => Object.assign(new Error(code), { status, code, extra });
const CID = /^[A-Za-z0-9_-]{1,80}$/;
const enabled = () => !!ev('DAILY_API_KEY');
const TEST_MIN = 60;                 /* a practice pass ends by itself after this many minutes, so a forgotten tab cannot run up minutes */
const linkFor = (origin, cid) => origin + '/classroom?c=' + enc(cid);
const usesClassroom = (url, cid) => { const m = /^https:\/\/[^/?#]+\/classroom\?c=([A-Za-z0-9_-]{1,80})$/.exec(String(url || '')); return !!m && (!cid || m[1] === cid); };

const daily = async (method, path, body) => {
  let r; try {
    r = await TF.timedFetch(API + path, { method, headers: Object.assign({ Authorization: 'Bearer ' + ev('DAILY_API_KEY') }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
  } catch (e) { throw fail(502, 'ROOM_FAILED'); }
  let j = null; try { j = await r.json(); } catch (e) { /* no body */ }
  if (r.status === 401 || r.status === 403) { console.error('daily key refused', r.status); throw fail(502, 'KEY_REFUSED'); }
  return { ok: r.ok, status: r.status, j };
};
/* the private room of one class: made the first time somebody enters, found again after that */
const roomFor = async (name, exp) => {
  const props = { exp, eject_at_room_exp: true, enable_chat: true, enable_screenshare: true, enable_prejoin_ui: true, enable_people_ui: true, enable_hand_raising: true, enable_network_ui: true };
  const got = await daily('GET', '/rooms/' + enc(name));
  if (got.ok && got.j && got.j.url) {
    /* the class was moved or made longer after the room was made */
    const have = Number(got.j.config && got.j.config.exp) || 0;
    if (have !== exp) { const u = await daily('POST', '/rooms/' + enc(name), { properties: { exp } }); if (!u.ok) throw fail(502, 'ROOM_FAILED'); }
    return got.j.url;
  }
  const made = await daily('POST', '/rooms', { name, privacy: 'private', properties: props });
  if (made.ok && made.j && made.j.url) return made.j.url;
  const again = await daily('GET', '/rooms/' + enc(name));      /* two people entered at the same moment: the other one made it */
  if (again.ok && again.j && again.j.url) return again.j.url;
  console.error('daily room failed', made.status, made.j && made.j.info);
  throw fail(502, 'ROOM_FAILED');
};
const pass = async (room, who, host, exp) => {
  const t = await daily('POST', '/meeting-tokens', { properties: { room_name: room, is_owner: !!host, user_name: String(who.name || who.user.name || 'Guest').slice(0, 60), user_id: String(who.user.id).slice(0, 36), exp, eject_at_token_exp: true } });
  if (!t.ok || !t.j || !t.j.token) { console.error('daily token failed', t.status, t.j && t.j.info); throw fail(502, 'ROOM_FAILED'); }
  return t.j.token;
};
const titleOf = t => (t && typeof t === 'object') ? { bn: String(t.bn || t.en || ''), en: String(t.en || t.bn || '') } : { bn: String(t || ''), en: String(t || '') };

const enterTest = async who => {
  if (isProd()) throw fail(404, 'NOT_FOUND');
  const day = CLS.todayBD(), exp = Math.floor(Date.now() / 1000) + TEST_MIN * 60;
  /* one room a day, so two phones opened at different times meet in the same place */
  const room = 'chaatro-test-' + day, dayEnd = Math.floor(Date.parse(day + 'T23:59:00+06:00') / 1000) + 2 * 3600;
  const url = await roomFor(room, dayEnd);
  const host = who.role === 'teacher' || who.role === 'admin';
  return { url, token: await pass(room, who, host, exp), host, test: true, title: { bn: 'টেস্ট ক্লাসরুম', en: 'Test classroom' }, minutes: TEST_MIN };
};

const enter = async (who, b) => {
  if (!enabled()) throw fail(503, 'NOT_SET_UP');
  const cid = String((b && b.cid) || '');
  if (cid === 'test') return enterTest(who);
  if (!CID.test(cid)) throw fail(400, 'BAD_COURSE');
  const staff = who.role === 'admin' && ['super', 'academic'].includes(who.level);
  const role = staff ? 'a' : await ROOM.roleIn(who, cid);
  if (!role) throw fail(403, 'FORBIDDEN');
  if (role === 's' && (await SUBS.lockedSet(who.user.id)).has(cid)) throw fail(402, 'SUB_DUE');

  const today = CLS.todayBD();
  const rows = await SB.rest('class_sessions?course_id=eq.' + enc(cid) + '&date=eq.' + today + '&status=eq.scheduled&select=id,date,start_time,duration_min,join_url&order=start_time.asc');
  if (!Array.isArray(rows)) throw fail(503, 'DB_ERROR');
  const hol = await CLS.holidaySet();
  const mine = hol.has(today) ? [] : rows.filter(r => usesClassroom(r.join_url, cid));
  if (!mine.length) throw fail(400, 'NO_CLASS_TODAY');
  const s = mine.find(r => CLS.linkOpen(r, today));
  if (!s) { const next = mine.find(r => !CLS.ended(r, today)); throw next ? fail(400, 'NOT_OPEN', { opensAt: CLS.opensAt(next) }) : fail(400, 'CLASS_OVER'); }

  if (role === 's') {   /* same rule as the schedule (api/me.js): an earlier class without a review keeps the next one closed */
    const past = await SB.rest('class_sessions?course_id=eq.' + enc(cid) + '&date=lt.' + today + '&status=neq.cancelled&select=id&limit=2000');
    const rv = await SB.rest('session_reviews?student_id=eq.' + enc(who.user.id) + '&select=session_id&limit=5000');
    if (!Array.isArray(past) || !Array.isArray(rv)) throw fail(503, 'DB_ERROR');
    const done = new Set(rv.map(x => x.session_id));
    if (past.some(x => !done.has(x.id))) throw fail(403, 'REVIEW_DUE');
  }
  /* the room closes with the link: 30 minutes after the class (a class with no time: the end of the day) */
  const st = CLS.toMin(s.start_time);
  const exp = st == null ? Math.floor(Date.parse(today + 'T23:59:00+06:00') / 1000)
    : Math.floor(Date.parse(today + 'T00:00:00+06:00') / 1000) + (st + (s.duration_min || 60) + 30) * 60;
  const room = 'c-' + String(s.id).replace(/[^A-Za-z0-9]/g, '');
  const url = await roomFor(room, exp);
  const token = await pass(room, who, role !== 's', exp);
  if (role === 's') { try { await ROOM.attend(who, s.id); } catch (e) { /* attendance never keeps a student out */ } }
  let c = {}; try { c = (await CLS.coursesById([cid]))[cid] || {}; } catch (e) { /* the title is a nicety */ }
  return { url, token, host: role !== 's', test: false, title: titleOf(c.title), ends: exp };
};

module.exports = { enter, enabled, linkFor, usesClassroom, isProd };
