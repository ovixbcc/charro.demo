/* A course's classes come from the course itself: its start date, weekdays, class time and length in weeks.
   reconcile() keeps the class_sessions rows in step with that, so nobody has to "schedule" anything:
   - every class date from today onward that the course calls for exists (holidays set by the admin are skipped),
   - automatically created FUTURE classes the course no longer calls for (days changed, a new holiday) are removed,
   - a new class starts with the course's current class link.
   Classes a person created by hand (created_by is set), past classes, cancelled classes and anything already
   reviewed are never touched. Used by the student schedule (api/me.js) and the teacher/admin schedule. */
const SB = require('../api/_sb');
const ZOOM = require('./_zoom');
const SEC = require('./sections');
const enc = encodeURIComponent;
/* a make-up class is an ordinary class row whose title starts with "makeup:" (no extra column needed) */
const MK = /^makeup:/i;
const isMakeup = s => !!(s && MK.test(String(s.title || '')));
const cleanTitle = t => String(t || '').replace(MK, '').trim();
const DM = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const todayBD = () => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
const addDays = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };

/* the course's class time as "HH:MM" (24h). Accepts {bn,en}, "7:00 PM", "10AM", "19:30". null when it cannot be read. */
const hhmm = t => {
  if (t && typeof t === 'object') t = t.en || t.bn || '';
  const s = String(t == null ? '' : t).trim();
  let m = /^(\d{1,2})(?::(\d{2}))?\s*([AaPp])\.?[Mm]?\.?$/.exec(s);
  if (m) { let h = (+m[1]) % 12; if (/[Pp]/.test(m[3])) h += 12; return String(h).padStart(2, '0') + ':' + (m[2] || '00'); }
  m = /^(\d{1,2}):(\d{2})$/.exec(s);
  return m && +m[1] < 24 ? String(+m[1]).padStart(2, '0') + ':' + m[2] : null;
};
const toMin = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm(s) || '')); return m ? (+m[1]) * 60 + (+m[2]) : null; };

/* every class date the course calls for: `weeks` weeks from `start`, on its weekdays */
const courseDates = (c, start) => {
  const days = new Set((Array.isArray(c.days) ? c.days : []).map(d => DM[d]).filter(x => x != null));
  const weeks = Math.min(104, Math.max(1, parseInt(c.weeks, 10) || 12));
  const out = []; if (!days.size || !DATE.test(start)) return out;
  for (let i = 0; i < weeks * 7; i++) { const d = addDays(start, i); if (days.has(new Date(d + 'T00:00:00Z').getUTCDay())) out.push(d); }
  return out;
};

const holidaySet = async () => {
  const rows = await SB.rest('admin_records?collection=eq.holidays&deleted_at=is.null&select=data');
  return new Set((Array.isArray(rows) ? rows : []).map(r => r.data && r.data.date).filter(Boolean));
};
/* id -> course data for the given course ids */
const coursesById = async cids => {
  const out = {}; if (!cids.length) return out;
  const rows = await SB.rest('admin_records?collection=eq.courses&deleted_at=is.null&id=in.(' + cids.map(enc).join(',') + ')&select=id,data');
  (Array.isArray(rows) ? rows : []).forEach(r => { out[r.id] = r.data || {}; });
  /* a section follows its course for everything but its own days / time / start date */
  const need = [...new Set(Object.values(out).map(c => c && c.parent).filter(x => x && !out[x]))];
  if (need.length) {
    const pr = await SB.rest('admin_records?collection=eq.courses&deleted_at=is.null&id=in.(' + need.map(enc).join(',') + ')&select=id,data');
    const par = {}; (Array.isArray(pr) ? pr : []).forEach(r => { par[r.id] = r.data || {}; });
    Object.keys(out).forEach(id => { const c = out[id]; if (c && c.parent) out[id] = SEC.expand(c, par[c.parent] || out[c.parent]); });
  }
  return out;
};

/* bring one course's future classes in step with the course. Never throws: a failed reconcile just leaves things as they were. */
const reconcileOne = async (cid, c, hol) => {
  try {
    if (!c || c.state === 'off') return;
    const today = todayBD();
    const rows = await SB.rest('class_sessions?course_id=eq.' + enc(cid) + '&select=id,date,title,start_time,duration_min,status,join_url,join_source,created_by&order=date.asc&limit=2000');
    if (!Array.isArray(rows)) return;
    const start = DATE.test(String(c.start || '')) ? c.start : (rows[0] ? rows[0].date : today);
    const time = hhmm(c.time);
    /* each weekday can have its own time (c.slots); a day without one uses the course's single time */
    const WD = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    const tOf = d => { const k = WD[new Date(d + 'T00:00:00Z').getUTCDay()]; return (c.slots && hhmm(c.slots[k])) || time; };
    /* a weekday can carry a SECOND class (c.slots2), later the same day: the times of that date, earliest first */
    const timesOf = d => { const k = WD[new Date(d + 'T00:00:00Z').getUTCDay()], t1 = tOf(d), t2 = c.slots2 && hhmm(c.slots2[k]); return t2 && t1 && t2 > t1 ? [t1, t2] : [t1]; };
    const dur = Number(c.dur) >= 15 ? Math.round(Number(c.dur)) : 60;
    const want = courseDates(c, start).filter(d => !hol.has(d));
    if (!want.length) return;
    const regular = rows.filter(r => !isMakeup(r)).sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : String(x.start_time || '').localeCompare(String(y.start_time || ''))));
    const wantSet = new Set(want), haveN = {};
    regular.forEach(r => { haveN[r.date] = (haveN[r.date] || 0) + 1; });
    /* Zoom-auto course: its classes carry their own meeting instead of one shared link */
    const zoomMode = regular.some(r => r.join_source === 'zoom' && r.status !== 'cancelled');
    /* the course's class link = the link on its next class that has one (else the most recent one) */
    const withLink = regular.filter(r => r.join_url && r.status !== 'cancelled' && r.join_source !== 'zoom');
    const link = ((withLink.find(r => r.date >= today) || withLink[withLink.length - 1]) || {}).join_url || null;
    const add = [];
    want.filter(d => d >= today).forEach(d => { const T = timesOf(d); for (let i = haveN[d] || 0; i < T.length; i++) add.push({ course_id: cid, teacher_id: c.teacher || null, title: null, date: d, start_time: T[i], duration_min: dur, join_source: zoomMode ? 'zoom' : 'manual', join_url: zoomMode ? null : link, status: 'scheduled' }); });
    add.splice(800);
    if (add.length) await SB.write('POST', 'class_sessions', add);
    /* Future classes the course no longer calls for go away. That now includes a class somebody added by hand:
       the schedule is meant to follow the course, so a leftover sitting on a day the course does not use, or at a
       different time (a "Tuesday 9:00 AM" on a Sat/Sun/Mon 10:30 course), is removed instead of confusing everyone.
       Today's classes and every past one are never touched: they are history and may carry attendance and reviews.
       A course with no class days or time of its own never reaches here (the `want.length` check above returns), so
       nothing is deleted while there is no schedule to compare against. A day may hold two classes (slots2); a third is a duplicate. */
    const seenN = {}, drop = [];
    regular.forEach(r => {
      if (r.status !== 'scheduled' || r.date <= today) { seenN[r.date] = (seenN[r.date] || 0) + 1; return; }
      const T = wantSet.has(r.date) ? timesOf(r.date) : [];
      const strayByHand = !!r.created_by && (!T.length || (T[0] && !T.includes(r.start_time)));
      if (!wantSet.has(r.date) || (seenN[r.date] || 0) >= T.length || strayByHand) drop.push(r.id); else seenN[r.date] = (seenN[r.date] || 0) + 1;
    });
    for (let i = 0; i < drop.length; i += 100) await SB.write('DELETE', 'class_sessions?id=in.(' + drop.slice(i, i + 100).join(',') + ')');
    if (zoomMode) await fillZoom(cid, c, today);
    /* the class time and length follow the course, day by day (the first class of a date gets the first time, the second the second) */
    const idxN = {}, upd = [];
    regular.forEach(r => {
      if (drop.includes(r.id)) return;
      const i = idxN[r.date] = (idxN[r.date] || 0) + 1, t = wantSet.has(r.date) ? timesOf(r.date)[i - 1] : null;
      if (!r.created_by && r.status === 'scheduled' && r.date > today && ((t && r.start_time !== t) || (r.duration_min && r.duration_min !== dur))) upd.push([r, t]);
    });
    for (const [r, t] of upd) await SB.patchRows('class_sessions?id=eq.' + r.id, { start_time: t || r.start_time, duration_min: dur });
  } catch (e) { console.error('class reconcile failed', cid, String(e.message || e)); }
};
/* give every upcoming Zoom-mode class that has no meeting yet its own Zoom meeting (a few per call; the rest follow on the next load) */
const fillZoom = async (cid, c, today, max) => {
  const rows = await SB.rest('class_sessions?course_id=eq.' + enc(cid) + '&status=eq.scheduled&join_source=eq.zoom&join_url=is.null&date=gte.' + today + '&select=id,date,start_time,duration_min&order=date.asc&limit=' + (max || 15));
  if (!Array.isArray(rows) || !rows.length) return { made: 0, left: 0 };
  const tid = c && c.teacher; let made = 0, code = '';
  for (let i = 0; i < rows.length; i += 5) {
    await Promise.all(rows.slice(i, i + 5).map(async r => {
      const hm = hhmm(r.start_time) || '09:00';
      const mt = await ZOOM.createMeeting(tid, { topic: (c && c.title && (c.title.en || c.title.bn || c.title)) || cid, startISO: r.date + 'T' + hm + ':00+06:00', duration: r.duration_min || 60 });
      if (!mt.ok) { code = mt.code; return; }
      const ok = await SB.patchRows('class_sessions?id=eq.' + enc(r.id) + '&join_url=is.null', { join_url: mt.join_url, zoom_meeting_id: mt.id, updated_at: new Date().toISOString() });
      if (ok === true) made++;
    }));
    if (code) break;
  }
  return { made, left: rows.length - made, code };
};
const reconcile = async cids => {
  cids = [...new Set((cids || []).filter(Boolean))].slice(0, 60);
  if (!cids.length) return;
  const [map, hol] = await Promise.all([coursesById(cids), holidaySet()]);
  await Promise.all(cids.map(cid => reconcileOne(cid, map[cid], hol)));
  return hol;
};

/* the minute of the day right now in Bangladesh */
const nowMinBD = () => { const d = new Date(Date.now() + 6 * 3600000); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
/* a class link opens 15 minutes before the class and stays open until 30 minutes after it ends (all day when no time is set) */
const linkOpen = (s, today) => {
  if (s.date !== today) return false;
  const st = toMin(s.start_time); if (st == null) return true;
  const now = nowMinBD(); return now >= st - 15 && now <= st + (s.duration_min || 60) + 30;
};
/* has this class already finished? (a class with no time counts as finished only the day after) */
const ended = (s, today) => { if (s.date < today) return true; if (s.date > today) return false; const st = toMin(s.start_time); return st != null && nowMinBD() >= st + (s.duration_min || 60); };
const opensAt = s => { const st = toMin(s.start_time); if (st == null) return ''; const m = Math.max(0, st - 15); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

module.exports = { isMakeup, cleanTitle, fillZoom, coursesById, reconcile, holidaySet, hhmm, toMin, courseDates, todayBD, linkOpen, opensAt, ended };
