/* The on-site classroom: a live video class that runs INSIDE the website (the page /classroom).
   Which classes run here, and on which video engine (Daily.co today), is decided in server/video.js from the admin's
   "Class settings"; a course whose saved class link is "<site>/classroom?c=<course id>" also runs here. Everything else about
   the class (schedule, 15-minute rule, reviews, attendance, instalments) stays exactly as it is for a Zoom / Meet link.
   The browser never sees the engine's key. It gets a room address and a pass (token) that is only good for that one room and
   that one class, after these checks: the course's own mentor, a super/academic admin, or a student who paid for the course,
   has no overdue instalment and no class review waiting; and only from 15 minutes before the class to 30 minutes after it.
   Off until the engine's key is set in Vercel. "test" is a practice room for any signed-in account; it never exists on the live site. */
const SB = require('../api/_sb');
const VID = require('./video');
const CLS = require('./_classes');
const ROOM = require('./course');
const SUBS = require('./subs');
const enc = encodeURIComponent;
const ev = n => String(process.env[n] || '').trim().replace(/^["']|["']$/g, '').trim();
const isProd = () => ev('VERCEL_ENV') === 'production';
const fail = (status, code, extra) => Object.assign(new Error(code), { status, code, extra });
const CID = /^[A-Za-z0-9_-]{1,80}$/;
/* true when the engine the admin picked (Daily.co today) has its key in Vercel */
const enabled = () => VID.ready();
const TEST_MIN = 60;                 /* a practice pass ends by itself after this many minutes, so a forgotten tab cannot run up minutes */
const linkFor = (origin, cid) => origin + '/classroom?c=' + enc(cid);
const usesClassroom = (url, cid) => { const m = /^https:\/\/[^/?#]+\/classroom\?c=([A-Za-z0-9_-]{1,80})$/.exec(String(url || '')); return !!m && (!cid || m[1] === cid); };

const titleOf = t => (t && typeof t === 'object') ? { bn: String(t.bn || t.en || ''), en: String(t.en || t.bn || '') } : { bn: String(t || ''), en: String(t || '') };

const enterTest = async (who, pol) => {
  if (isProd()) throw fail(404, 'NOT_FOUND');
  const day = CLS.todayBD(), exp = Math.floor(Date.now() / 1000) + TEST_MIN * 60;
  /* one room a day, so two phones opened at different times meet in the same place */
  const room = 'chaatro-test-' + day, dayEnd = Math.floor(Date.parse(day + 'T23:59:00+06:00') / 1000) + 2 * 3600;
  const host = who.role === 'teacher' || who.role === 'admin';
  return openOn(VID.engineOf('daily'), { room, who, host, exp, roomExp: dayEnd }, { test: true, title: { bn: 'টেস্ট ক্লাসরুম', en: 'Test classroom' }, minutes: TEST_MIN });
};

const webinarRoomName = wid => 'w-' + wid.replace(/[^A-Za-z0-9]/g, '');
/* open one class on one platform and hand back what the classroom page needs: a room and a pass (Daily.co), or the address
   to go on to (Zoom). */
const openOn = async (eng, args, extra) => {
  if (!eng.enabled()) throw fail(503, 'NOT_SET_UP');
  const o = await eng.open(args.room, args.who, args.host, args.exp, args.roomExp || args.exp, args.opt);
  return Object.assign({ engine: eng.name, host: args.host, test: false }, o.redirect ? { redirect: o.redirect } : { url: o.url, token: o.token }, extra);
};

/* a webinar held in the classroom: server/webinar.js says who may go in and until when. The audience comes in with camera
   and microphone off (they can switch them on); the host mentor and the admins are hosts. */
const enterWebinar = async (who, wid, pol) => {
  if (!/^wb_[0-9a-f]{6,20}$/.test(wid)) throw fail(400, 'BAD_COURSE');
  const e = await require('./webinar').roomEntry(who, wid);
  return openOn(VID.engineOf(VID.webinarChoice(pol)), { room: webinarRoomName(wid), who, host: e.host, exp: e.exp, opt: { quiet: !e.host, topic: e.title, start: e.start, minutes: e.minutes, mentor: e.mentor } },
    { webinar: true, title: { bn: e.title, en: e.title }, ends: e.exp });
};

/* the same webinar for a person who registered without logging in: the personal key in their e-mail is their pass.
   They come in under the name they registered with, never as a host. */
const enterGuest = async (wid, k) => {
  const pol = await VID.settings();
  if (!/^wb_[0-9a-f]{6,20}$/.test(wid)) throw fail(400, 'BAD_COURSE');
  const e = await require('./webinar').guestEntry(wid, k);
  const who = { user: { id: e.uid }, name: e.name, role: 'guest' };
  return openOn(VID.engineOf(VID.webinarChoice(pol)), { room: webinarRoomName(wid), who, host: false, exp: e.exp, opt: { quiet: true, topic: e.title, start: e.start, minutes: e.minutes } },
    { webinar: true, title: { bn: e.title, en: e.title }, ends: e.exp });
};

/* a free intro class held in the classroom: server/demo.js says who may go in and until when */
const enterDemo = async (who, did, pol) => {
  if (!/^dm[0-9a-f]{6,20}$/.test(did)) throw fail(400, 'BAD_COURSE');
  const e = await require('./demo').roomEntry(who.user, did);
  return openOn(VID.engineFor(e.course, pol), { room: e.room, who, host: e.host, exp: e.exp, opt: { topic: 'Intro class', start: e.start, minutes: e.minutes, mentor: e.host } },
    { title: { bn: 'ইন্ট্রো ক্লাস (ফ্রি)', en: 'Intro class (free)' }, ends: e.exp });
};

const enter = async (who, b) => {
  const pol = await VID.settings();
  const cid = String((b && b.cid) || '');
  const needRoom = () => { if (!VID.ready(pol)) throw fail(503, 'NOT_SET_UP'); };
  if (cid === 'test') { if (!VID.engineOf('daily').enabled()) throw fail(503, 'NOT_SET_UP'); return enterTest(who, pol); }
  if (b && b.wid) { needRoom(); return enterWebinar(who, String(b.wid), pol); }
  if (b && b.did) { needRoom(); return enterDemo(who, String(b.did), pol); }
  if (!CID.test(cid)) throw fail(400, 'BAD_COURSE');
  const staff = who.role === 'admin' && ['super', 'academic'].includes(who.level);
  const role = staff ? 'a' : await ROOM.roleIn(who, cid);
  if (!role) throw fail(403, 'FORBIDDEN');
  if (role === 's' && (await SUBS.lockedSet(who.user.id)).has(cid)) throw fail(402, 'SUB_DUE');

  const today = CLS.todayBD();
  const rows = await SB.rest('class_sessions?course_id=eq.' + enc(cid) + '&date=eq.' + today + '&status=eq.scheduled&select=id,date,start_time,duration_min,join_url&order=start_time.asc');
  if (!Array.isArray(rows)) throw fail(503, 'DB_ERROR');
  const hol = await CLS.holidaySet();
  let c = {}; try { c = (await CLS.coursesById([cid]))[cid] || {}; } catch (e) { /* without the course only a saved classroom link counts */ }
  /* /classroom?c=<course> is the ONE address of a course's class (the reminder e-mail carries it): a class held in the
     classroom opens here; a class held on the mentor's own Meet / Zoom link is passed on to that link, after the same checks. */
  const here = r => VID.inRoom(Object.assign({ course_id: cid }, r), c, pol);
  const mine = hol.has(today) ? [] : rows.filter(r => here(r) || /^https:\/\//.test(String(r.join_url || '')));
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
  if (!here(s)) return { redirect: s.join_url, session: s.id, host: role !== 's', title: titleOf(c.title) };   /* the mentor's own link; the page counts the student as present, then goes there */
  needRoom();
  const eng = VID.engineFor(c, pol);
  /* the room closes with the link: 30 minutes after the class (a class with no time: the end of the day) */
  const st = CLS.toMin(s.start_time);
  const exp = st == null ? Math.floor(Date.parse(today + 'T23:59:00+06:00') / 1000)
    : Math.floor(Date.parse(today + 'T00:00:00+06:00') / 1000) + (st + (s.duration_min || 60) + 30) * 60;
  const room = 'c-' + String(s.id).replace(/[^A-Za-z0-9]/g, '');
  const startAt = st == null ? Date.now() : Date.parse(today + 'T00:00:00+06:00') + st * 60000;
  const out = await openOn(eng, { room, who, host: role !== 's', exp, opt: { topic: titleOf(c.title).en || cid, start: startAt, minutes: s.duration_min || 60, mentor: role === 't' } }, { title: titleOf(c.title), ends: exp });
  if (out.redirect) return Object.assign(out, { session: s.id });   /* Zoom: the page counts the student as present, then goes there */
  if (role === 's') { try { await ROOM.attend(who, s.id); } catch (e) { /* attendance never keeps a student out */ } }
  return out;
};

module.exports = { enter, enterGuest, enabled, linkFor, usesClassroom, isProd };
