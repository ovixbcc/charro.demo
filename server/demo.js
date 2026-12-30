/* Free introductory ("demo") classes.

   A mentor switches the feature on, picks up to 10 weekly times (day + time + 15 or 30 minutes) and pastes one Google Meet or Zoom link.
   A signed-in student (or parent) picks one of the coming times on the mentor's profile, gives a phone number and the course they care about.
   Several students may book the same time (it is one class for all of them).

   Everything lives in admin_records, so no database change is needed:
     demo_settings   id = mentor id     { id, on, link, slots:[{ id, day 0-6 (Sun=0), time 'HH:MM', mins 15|30 }] }
     demo_bookings   id = 'dm'+random   { id, tid, tname, sid, sname, semail, temail, phone, cid, ctitle, date, time, mins,
                                           status 'booked'|'cancelled', by, why, tj, sj (when the mentor / student pressed Join), rem (reminder sent), created }
   A booking is never moved to "done" by a job: its state is worked out when it is read (see effective()):
     booked, class over, both pressed Join   -> done
     booked, class over, someone never came  -> cancelled (why: mentor / student / nobody came)
   All times are Bangladesh time (UTC+6). The class link is only ever given out by join() ("Join now" on the dashboard), from 15 minutes before the class, so every join is counted; the mentor never gets the student's phone or e-mail. */
const crypto = require('crypto');
const SB = require('../api/_sb');
const MAIL = require('./mail');
const VID = require('./video');
const CLS = require('./_classes');

const enc = encodeURIComponent;
const SET = 'demo_settings', BK = 'demo_bookings';
const MAX_SLOTS = 10, DAYS_AHEAD = 14, CLOSE_MIN = 60, OPEN_MIN = 15, AFTER_MIN = 30, MAX_UPCOMING = 5;
const BD = 6 * 3600000;
const fail = (status, code) => Object.assign(new Error(code), { status, code });

const bdDate = ms => new Date(ms + BD).toISOString().slice(0, 10);
const startMs = (date, time) => Date.parse(date + 'T' + time + ':00+06:00');
const endMs = b => startMs(b.date, b.time) + (b.mins || 15) * 60000;
const dow = date => new Date(date + 'T00:00:00Z').getUTCDay();
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/, DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LINK = /^https:\/\/(meet\.google\.com\/[a-z0-9-]{3,}[^\s]*|([a-z0-9-]+\.)?zoom\.us\/[^\s]{3,})$/i;
const rid = n => crypto.randomBytes(n).toString('hex');

/* ---------- storage ---------- */
const keyOf = (c, id) => 'admin_records?collection=eq.' + c + '&id=eq.' + enc(id);
const getRow = async (c, id) => {
  const r = await SB.rest(keyOf(c, id) + '&deleted_at=is.null&select=data,version&limit=1');
  if (r === null) throw fail(503, 'DB_ERROR');
  return r[0] || null;
};
/* create, or replace with the version check; one retry when two writes meet */
const putRow = async (c, id, data, by) => {
  for (let i = 0; i < 2; i++) {
    const cur = await SB.rest(keyOf(c, id) + '&select=version&limit=1');
    if (cur === null) throw fail(503, 'DB_ERROR');
    const stamp = by ? { updated_by: by, updated_at: new Date().toISOString() } : { updated_at: new Date().toISOString() };
    const w = cur.length
      ? await SB.write('PATCH', keyOf(c, id) + '&version=eq.' + cur[0].version + '&select=version', Object.assign({ data, deleted_at: null, version: cur[0].version + 1 }, stamp))
      : await SB.write('POST', 'admin_records?select=version', Object.assign({ collection: c, id, data }, stamp));
    if (w.ok && (cur.length ? w.rows.length : true)) return true;
    if (!w.ok && w.status !== 409) throw fail(503, 'DB_ERROR');
  }
  throw fail(409, 'CONFLICT');
};

/* ---------- a mentor's settings ---------- */
/* needLink = false when every course of the mentor runs in the site's classroom (server/video.js): then no Meet / Zoom link is asked for */
const cleanSettings = (raw, needLink) => {
  const r = raw && typeof raw === 'object' ? raw : {};
  const link = String(r.link == null ? '' : r.link).trim().slice(0, 300);
  if (link && !LINK.test(link)) throw fail(400, 'BAD_LINK');
  const seen = new Set(), slots = [];
  (Array.isArray(r.slots) ? r.slots : []).forEach(x => {
    const day = Number(x && x.day), time = String((x && x.time) || ''), mins = Number(x && x.mins);
    if (!(Number.isInteger(day) && day >= 0 && day <= 6) || !TIME.test(time) || ![15, 30].includes(mins)) throw fail(400, 'BAD_SLOT');
    const k = day + time; if (seen.has(k)) return; seen.add(k);
    slots.push({ id: /^[a-z0-9]{2,12}$/.test(String((x && x.id) || '')) ? x.id : rid(3), day, time, mins });
  });
  if (slots.length > MAX_SLOTS) throw fail(400, 'TOO_MANY_SLOTS');
  const on = r.on === true;
  if (on && !link && needLink !== false) throw fail(400, 'NO_LINK');
  if (on && !slots.length) throw fail(400, 'NO_SLOTS');
  return { on, link, slots };
};
const getSettings = async tid => {
  const r = await getRow(SET, tid), d = (r && r.data) || {};
  return { on: d.on === true, link: d.link || '', slots: Array.isArray(d.slots) ? d.slots : [] };
};
/* An intro class is held where its course is held. Does this mentor have a course that runs on the mentor's own link?
   Only then is a Meet / Zoom link needed. (With no course yet, the link is asked for, as before.) */
const needsLink = async tid => {
  const rows = await SB.rest("admin_records?collection=eq.courses&deleted_at=is.null&data->>teacher=eq." + enc(tid) + '&select=id,data&limit=500');
  const cs = (Array.isArray(rows) ? rows : []).map(r => r.data || {}).filter(c => !c.parent);
  if (!cs.length) return true;
  const pol = await VID.settings();
  return cs.some(c => VID.modeOf(c, pol) !== 'room');
};
const roomOf = async (b, pol) => { let c = {}; try { c = (await CLS.coursesById([b.cid]))[b.cid] || {}; } catch (e) { /* then it is the mentor's link */ } return VID.modeOf(c, pol) === 'room'; };
const saveSettings = async (tid, raw) => {
  const d = cleanSettings(raw, await needsLink(tid));
  await putRow(SET, tid, Object.assign({ id: tid }, d), tid);
  return d;
};

/* the bookable times of one mentor: every weekly slot for the next 14 days, minus the ones that start in less than an hour */
const occurrences = (s, now) => {
  const out = [], today = bdDate(now);
  for (let i = 0; i <= DAYS_AHEAD; i++) {
    const date = bdDate(now + i * 86400000), wd = dow(date);
    (s.slots || []).forEach(x => { if (x.day === wd && startMs(date, x.time) >= now + CLOSE_MIN * 60000) out.push({ date, time: x.time, mins: x.mins }); });
  }
  void today;
  return out.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
};

/* ---------- bookings ---------- */
/* what a booking is right now (see the top of this file) */
const effective = (b, now) => {
  if (b.status === 'cancelled') return { status: 'cancelled', why: b.why || '', by: b.by || '' };
  /* a class is held when both people pressed Join (on Chaatro: the page button, or the Join button in the 15-minute e-mail, which opens the same page) */
  if (now > endMs(b) + AFTER_MIN * 60000) {
    if (b.tj && b.sj) return { status: 'done', why: '', by: '' };
    return { status: 'cancelled', why: b.sj ? 'mentor did not join' : b.tj ? 'student did not join' : 'nobody joined', by: 'system' };
  }
  return { status: 'booked', why: '', by: '' };
};
const view = (b, now) => {
  const e = effective(b, now), st = startMs(b.date, b.time);
  return { id: b.id, tid: b.tid, tname: b.tname, sid: b.sid, sname: b.sname, semail: b.semail, phone: b.phone, cid: b.cid, ctitle: b.ctitle,
    date: b.date, time: b.time, mins: b.mins, status: e.status, why: e.why, by: e.by, tj: !!b.tj, sj: !!b.sj, created: b.created,
    open: e.status === 'booked' && now >= st - OPEN_MIN * 60000 && now <= endMs(b) + AFTER_MIN * 60000, upcoming: e.status === 'booked' };
};
/* the student's contact details stay with the student and the admin: a mentor's copy of a booking has none */
const noContact = v => Object.assign({}, v, { semail: '', phone: '' });
const readBookings = async filter => {
  const r = await SB.rest('admin_records?collection=eq.' + BK + '&deleted_at=is.null' + filter + '&select=data,version&order=created_at.desc&limit=1000');
  if (r === null) throw fail(503, 'DB_ERROR');
  return r.map(x => Object.assign({}, x.data, { _v: x.version }));
};
const oneBooking = async id => {
  if (!/^dm[0-9a-f]{12}$/.test(String(id || ''))) throw fail(404, 'NOT_FOUND');
  const r = await getRow(BK, id); if (!r) throw fail(404, 'NOT_FOUND');
  return r.data;
};
const save = (b, by) => putRow(BK, b.id, b, by);

const profileOf = async id => {
  if (!UUID.test(String(id || ''))) return null;
  const r = await SB.rest('profiles?id=eq.' + enc(id) + '&select=full_name,email,phone&limit=1');
  return Array.isArray(r) && r[0] ? { name: r[0].full_name || '', email: r[0].email || '', phone: r[0].phone || '' } : null;
};
const phoneOk = v => /^01[3-9]\d{8}$/.test(v) || /^\+\d{6,15}$/.test(v);

/* what the booking window shows to a signed-in student: the times, and which of this mentor's live courses to pick from */
const availability = async (tid, K) => {
  if (!UUID.test(String(tid || ''))) throw fail(404, 'NOT_FOUND');
  const [s, k] = await Promise.all([getSettings(tid), K.load()]);
  /* a course can be picked when its intro class has somewhere to happen: the site's classroom, or the mentor's saved link */
  const pol = await VID.settings();
  const courses = (k.courses || []).filter(c => c.teacher === tid && !c.parent && (s.link || VID.modeOf(c, pol) === 'room')).map(c => ({ id: c.id, title: c.title }));
  if (!s.on || !s.slots.length || !courses.length) return { on: false, slots: [], courses: [] };
  return { on: true, slots: occurrences(s, Date.now()), courses };
};

const book = async (user, b, K) => {
  const tid = String((b && b.tid) || ''), date = String((b && b.date) || ''), time = String((b && b.time) || ''), cid = String((b && b.cid) || '');
  const phone = String((b && b.phone) || '').trim();
  if (!UUID.test(tid) || !DATE.test(date) || !TIME.test(time)) throw fail(400, 'BAD_REQUEST');
  if (!phoneOk(phone)) throw fail(400, 'BAD_PHONE');
  if (tid === user.id) throw fail(403, 'OWN_CLASS');
  /* every look-up at once: one after the other they took long enough for the booking to time out */
  const now = Date.now();
  const [s, k, all, sp, tp, pol] = await Promise.all([getSettings(tid), K.load(), readBookings('&data->>sid=eq.' + enc(user.id)), profileOf(user.id), profileOf(tid), VID.settings()]);
  if (!s.on) throw fail(409, 'NOT_OFFERED');
  const occ = occurrences(s, now).find(o => o.date === date && o.time === time);
  if (!occ) throw fail(409, 'SLOT_GONE');
  const course = (k.courses || []).find(c => c.id === cid && c.teacher === tid && !c.parent);
  if (!course) throw fail(400, 'BAD_COURSE');
  if (!s.link && VID.modeOf(course, pol) !== 'room') throw fail(409, 'NOT_OFFERED');
  const mine = all.filter(x => effective(x, now).status === 'booked');
  if (mine.some(x => x.tid === tid)) throw fail(409, 'ALREADY_BOOKED');
  if (mine.length >= MAX_UPCOMING) throw fail(409, 'TOO_MANY');
  const row = { id: 'dm' + rid(6), tid, tname: (tp && tp.name) || 'Mentor', temail: (tp && tp.email) || '', sid: user.id,
    sname: String(user.name || (sp && sp.name) || 'Student').slice(0, 120), semail: user.email || (sp && sp.email) || '', phone,
    cid, ctitle: { bn: (course.title && (course.title.bn || course.title.en)) || '', en: (course.title && (course.title.en || course.title.bn)) || '' },
    date, time, mins: occ.mins, status: 'booked', by: '', why: '', tj: null, sj: null, rem: false, created: new Date(now).toISOString() };
  await save(row, user.id);
  /* a number is kept on the account only when it has none (a number already there is never replaced from here) */
  await Promise.all([
    (async () => { try { if (sp && !sp.phone) await SB.patchRows('profiles?id=eq.' + enc(user.id), { phone }); } catch (e) { /* the booking holds the number anyway */ } })(),
    MAIL.demoMail('booked', row)]);
  return view(row, now);
};

/* who may act on a booking: its student or its mentor */
const side = (user, b) => b.sid === user.id ? 's' : b.tid === user.id ? 't' : null;

const cancel = async (user, id) => {
  const b = await oneBooking(id), who = side(user, b), now = Date.now();
  if (!who) throw fail(403, 'FORBIDDEN');
  if (effective(b, now).status !== 'booked') throw fail(409, 'NOT_ACTIVE');
  if (who === 's' && now >= startMs(b.date, b.time)) throw fail(409, 'TOO_LATE');
  b.status = 'cancelled'; b.by = who === 's' ? 'student' : 'mentor'; b.why = ''; b.cancelledAt = new Date(now).toISOString();
  await save(b, user.id);
  await MAIL.demoMail('cancelled', b);
  return view(b, now);
};

/* a mentor moves one booking to another date and time (any free choice, at least 30 minutes from now) */
const resched = async (user, id, date, time) => {
  const b = await oneBooking(id), now = Date.now();
  if (b.tid !== user.id) throw fail(403, 'FORBIDDEN');
  if (effective(b, now).status !== 'booked') throw fail(409, 'NOT_ACTIVE');
  if (!DATE.test(String(date)) || !TIME.test(String(time))) throw fail(400, 'BAD_REQUEST');
  const st = startMs(date, time);
  if (!(st >= now + 30 * 60000) || st > now + 60 * 86400000) throw fail(400, 'BAD_TIME');
  b.before = { date: b.date, time: b.time }; b.date = date; b.time = time; b.rem = false; b.tj = null; b.sj = null;
  await save(b, user.id);
  await MAIL.demoMail('moved', b);
  return view(b, now);
};

/* Join: records who pressed it and gives the link, but only from 15 minutes before the class until 30 minutes after it ends */
const join = async (user, id) => {
  const b = await oneBooking(id), who = side(user, b), now = Date.now();
  if (!who) throw fail(403, 'FORBIDDEN');
  if (effective(b, now).status !== 'booked') throw fail(409, 'NOT_ACTIVE');
  const st = startMs(b.date, b.time);
  if (now < st - OPEN_MIN * 60000) throw Object.assign(fail(409, 'NOT_OPEN'), { opensAt: new Date(st - OPEN_MIN * 60000).toISOString() });
  if (now > endMs(b) + AFTER_MIN * 60000) throw fail(409, 'CLOSED');
  /* held where its course is held: the classroom page of this booking, or the mentor's own link */
  const room = await roomOf(b, await VID.settings()), s = room ? null : await getSettings(b.tid);
  if (!room && !s.link) throw fail(409, 'NO_LINK');
  const f = who === 's' ? 'sj' : 'tj';
  if (!b[f]) { b[f] = new Date(now).toISOString(); try { await save(b, user.id); } catch (e) { /* still let them in */ } }
  return { link: room ? '/classroom?d=' + enc(b.id) : s.link };
};
/* the classroom of an intro class (used by server/classroom.js): the same people and the same hours as join(). Every student
   who booked the same time of the same mentor shares one room, because it is one class for all of them. */
const roomEntry = async (user, id) => {
  const b = await oneBooking(String(id || '')), who = side(user, b), now = Date.now();
  if (!who) throw fail(403, 'FORBIDDEN');
  if (effective(b, now).status !== 'booked') throw fail(400, 'CLASS_OVER');
  const st = startMs(b.date, b.time), until = endMs(b) + AFTER_MIN * 60000;
  if (now < st - OPEN_MIN * 60000) { const d = new Date(st - OPEN_MIN * 60000 + BD); throw Object.assign(fail(400, 'NOT_OPEN'), { extra: { opensAt: bdDate(now) === b.date ? d.toISOString().slice(11, 16) : '' } }); }
  if (now > until) throw fail(400, 'CLASS_OVER');
  const pol = await VID.settings();
  let course = {}; try { course = (await CLS.coursesById([b.cid]))[b.cid] || {}; } catch (e) { course = {}; }
  if (VID.modeOf(course, pol) !== 'room') throw fail(404, 'NOT_FOUND');
  const f = who === 's' ? 'sj' : 'tj';
  if (!b[f]) { b[f] = new Date(now).toISOString(); try { await save(b, user.id); } catch (e) { /* still let them in */ } }
  return { host: who === 't', exp: Math.floor(until / 1000), course, start: st, minutes: Math.round((endMs(b) - st) / 60000), room: 'd-' + String(b.tid).replace(/[^A-Za-z0-9]/g, '').slice(0, 12) + '-' + b.date.replace(/-/g, '') + b.time.replace(':', '') };
};

const mine = async (user, role) => {
  const now = Date.now();
  const rows = await readBookings('&data->>' + (role === 't' ? 'tid' : 'sid') + '=eq.' + enc(user.id));
  const out = rows.map(b => view(b, now)).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  if (role === 't') return out.map(noContact);
  return out;
};
const one = async (user, id) => {
  const b = await oneBooking(id); if (!side(user, b)) throw fail(403, 'FORBIDDEN');
  const sd = side(user, b), v = view(b, Date.now());
  return Object.assign(sd === 't' ? noContact(v) : v, { side: sd });
};

/* the admin's list: every booking, newest class first; filters are applied here (q = name, e-mail, phone, mentor) */
const adminList = async q => {
  const now = Date.now();
  const rows = (await readBookings('')).map(b => view(b, now));
  const s = String(q.q || '').trim().toLowerCase(), st = String(q.status || ''), from = String(q.from || ''), to = String(q.to || '');
  return rows.filter(b => (!st || (st === 'upcoming' ? b.upcoming : b.status === st))
      && (!from || b.date >= from) && (!to || b.date <= to)
      && (!s || [b.sname, b.semail, b.phone, b.tname, b.id].some(x => String(x || '').toLowerCase().includes(s))))
    .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)).slice(0, 500);
};

/* the reminder run (every few minutes): 15 minutes before a class, once per booking, to the student and the mentor */
const tick = async () => {
  const now = Date.now(), today = bdDate(now), tomorrow = bdDate(now + 86400000);
  const rows = await readBookings('&data->>status=eq.booked&data->>date=in.(' + today + ',' + tomorrow + ')');
  let sent = 0;
  for (const b of rows) {
    if (b.rem) continue;
    const st = startMs(b.date, b.time);
    if (st - now > OPEN_MIN * 60000 || now > st) continue;
    const ok = await MAIL.demoMail('reminder', b);
    if (ok) { b.rem = true; try { await save(b, null); } catch (e) { /* the mail key stops a second one */ } sent++; }
  }
  return { checked: rows.length, sent };
};

module.exports = { needsLink, roomEntry, noContact, MAX_SLOTS, DAYS_AHEAD, getSettings, saveSettings, cleanSettings, occurrences, availability, book, cancel, resched, join, mine, one, adminList, tick, effective, view, startMs, bdDate };
