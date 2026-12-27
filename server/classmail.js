/* The e-mail before a class: half an hour before every scheduled class of a course, the mentor and every student who paid for
   the course get one mail with a button that goes straight into the class.

   The button is always <site>/classroom?c=<course>: that page checks who it is (login), then opens the classroom, or passes the
   person on to the mentor's own Meet / Zoom link when the class is held there (server/classroom.js). So the mail never carries
   a raw meeting link, and the same rules apply as on the dashboard (paid, no overdue instalment, no review waiting).

   HOW THE TIME IS KEPT. Nothing on this site runs every few minutes for certain: the GitHub job that calls it is often hours
   late. So a run does not wait for the half hour: it hands the mails of every class of the next 14 hours to the mail service
   NOW, each with the time it must go out (start minus 30 minutes); the mail service sends them on time. A class that is
   already inside its half hour is mailed at once.
   Runs: the reminder job (server/admin/mailcron.js ?demo=1), the daily job, and right after a make-up class is created.

   ONCE ONLY. Before the mails of a class are handed over, a row is written in admin_records (collection class_mail, id =
   class id + date + time). A second run finds the row and does nothing. A class moved to another time gets a new row, so it is
   mailed again for the new time.

   CHANGES. Each run first looks at the mails still waiting: when the class was cancelled, deleted, moved, or the day became a
   holiday, the waiting mails are cancelled. Cancelling or deleting a class does the same at once (forget). */
const SB = require('../api/_sb');
const CLS = require('./_classes');
const MAIL = require('./mail');
const VID = require('./video');
const enc = encodeURIComponent;
const BEFORE_MIN = 30;        /* the mail goes out this long before the class */
const LATE_MIN = 10;          /* a class first seen up to this long after its start is still mailed */
const AHEAD_MIN = 14 * 60;    /* mails are handed to the mail service this far ahead */
const COL = 'class_mail';
const isProd = () => String(process.env.VERCEL_ENV || '').trim() === 'production';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const bd = ms => new Date(ms + 6 * 3600000).toISOString().slice(0, 10);
const startOf = r => { const m = CLS.toMin(r.start_time); return m == null ? null : Date.parse(r.date + 'T00:00:00+06:00') + m * 60000; };
const keyOf = r => String(r.id) + '_' + r.date + '_' + String(r.start_time || '').replace(/[^0-9]/g, '').slice(0, 4);

/* the people of one course: everyone with a successful payment for it, directly or through a bundle */
const studentsOf = async cid => {
  const ok = '&status=eq.SUCCESS' + (isProd() ? '&sandbox=eq.false' : '') + '&select=user_id&limit=2000';
  const ids = new Set();
  const direct = await SB.rest('orders?cid=eq.' + enc(cid) + ok);
  (Array.isArray(direct) ? direct : []).forEach(r => { if (r && r.user_id) ids.add(r.user_id); });
  const bundles = await SB.rest('admin_records?collection=eq.bundles&deleted_at=is.null&select=id,data&limit=500');
  const mineB = (Array.isArray(bundles) ? bundles : []).filter(b => Array.isArray(b.data && b.data.courses) && b.data.courses.includes(cid)).map(b => b.id);
  if (mineB.length) {
    const viaB = await SB.rest('orders?kind=eq.bundle&cid=in.(' + mineB.map(enc).join(',') + ')' + ok);
    (Array.isArray(viaB) ? viaB : []).forEach(r => { if (r && r.user_id) ids.add(r.user_id); });
  }
  return [...ids].filter(x => UUID.test(String(x)));
};
const people = async ids => {
  if (!ids.length) return {};
  const r = await SB.rest('profiles?id=in.(' + ids.map(enc).join(',') + ')&select=id,full_name,email&limit=2000');
  const out = {}; (Array.isArray(r) ? r : []).forEach(p => { out[p.id] = { name: p.full_name || '', email: p.email || '' }; });
  return out;
};
const rowKey = id => 'admin_records?collection=eq.' + COL + '&id=eq.' + enc(id);
/* claim a class: true only for the run that gets to write its row */
const claim = async (id, data) => {
  const had = await SB.rest(rowKey(id) + '&select=id&limit=1');
  if (!Array.isArray(had) || had.length) return false;   /* already handled (or the log cannot be read: better no mail than two) */
  const w = await SB.write('POST', 'admin_records', { collection: COL, id, data });
  return !!(w && w.ok);
};
/* cancel the mails of one log row that are still waiting, and mark the row */
const cancelRow = async row => {
  const d = row.data || {}; let n = 0;
  for (const id of (Array.isArray(d.ids) ? d.ids : [])) { if (await MAIL.cancelKept(id)) n++; }
  await SB.patchRows(rowKey(row.id), { data: Object.assign({}, d, { cancelled: new Date().toISOString() }) });
  return n;
};
/* the rows whose mails may still be waiting (the class has not started) */
const waiting = async (now, sid) => {
  const r = await SB.rest('admin_records?collection=eq.' + COL + '&deleted_at=is.null' + (sid ? '&data->>sid=eq.' + enc(sid) : '') + '&select=id,data&order=updated_at.desc&limit=500');
  return (Array.isArray(r) ? r : []).filter(x => x.data && !x.data.cancelled && Number(x.data.st) > now);
};
/* a class was cancelled or deleted: its waiting mails must not go out */
const forget = async sid => { try { let n = 0; for (const row of await waiting(Date.now(), String(sid))) n += await cancelRow(row); return n; } catch (e) { return 0; } };

const tick = async now => {
  now = now || Date.now();
  const none = { classes: 0, classMails: 0, classCancelled: 0 };
  if (!MAIL.on()) return none;
  const days = [...new Set([bd(now), bd(now + AHEAD_MIN * 60000)])];
  const rows = await SB.rest('class_sessions?date=in.(' + days.join(',') + ')&status=eq.scheduled&select=id,course_id,date,start_time,duration_min,join_url&order=date.asc,start_time.asc&limit=2000');
  if (!Array.isArray(rows)) return none;
  const hol = await CLS.holidaySet();
  const live = rows.filter(r => !hol.has(r.date) && startOf(r) != null);
  /* 1) mails still waiting for a class that is no longer there as it was: cancel them */
  let cancelled = 0;
  try { const keys = new Set(live.map(keyOf)); for (const row of await waiting(now)) if (!keys.has(row.id)) cancelled += await cancelRow(row); } catch (e) { /* the next run tries again */ }
  /* 2) classes whose mail time falls inside the window */
  const due = live.filter(r => { const st = startOf(r); return st - BEFORE_MIN * 60000 <= now + AHEAD_MIN * 60000 && now <= st + LATE_MIN * 60000; });
  if (!due.length) return { classes: 0, classMails: 0, classCancelled: cancelled };
  const pol = await VID.settings(), cmap = await CLS.coursesById([...new Set(due.map(r => r.course_id))]);
  let classes = 0, sent = 0;
  for (const r of due) {
    const c = cmap[r.course_id]; if (!c) continue;
    /* a class nobody could join (no classroom and no link saved) gets no "join" mail; it is looked at again on the next run */
    if (!VID.inRoom(r, c, pol) && !/^https:\/\//.test(String(r.join_url || ''))) continue;
    const st = startOf(r), key = keyOf(r), at = st - BEFORE_MIN * 60000;
    let mine = false; try { mine = await claim(key, { sid: String(r.id), st, at: new Date(now).toISOString(), ids: [] }); } catch (e) { mine = false; }
    if (!mine) continue;
    classes++;
    const sids = await studentsOf(r.course_id), tid = UUID.test(String(c.teacher || '')) ? c.teacher : '';
    const P = await people([...new Set(sids.concat(tid ? [tid] : []))]);
    const title = (c.title && (c.title.en || c.title.bn)) || 'your course', link = VID.origin() + VID.roomPath(r.course_id), ids = [];
    const one = async (uid, mentor) => { const p = P[uid]; if (!p || !p.email) return;
      const id = await MAIL.classMail({ to: p.email, name: p.name, mentor, title, time: r.start_time, mins: r.duration_min || 60, link, at, key: 'class-' + key + '-' + uid });
      if (id) { sent++; if (id !== 'sent' && id !== 'seed') ids.push(id); } };
    if (tid) await one(tid, true);
    for (const sid of sids) if (sid !== tid) await one(sid, false);
    if (ids.length) { try { await SB.patchRows(rowKey(key), { data: { sid: String(r.id), st, at: new Date(now).toISOString(), ids } }); } catch (e) { /* the mails still go out; only a later cancel would miss them */ } }
  }
  return { classes, classMails: sent, classCancelled: cancelled };
};

module.exports = { tick, forget, studentsOf, keyOf, BEFORE_MIN, LATE_MIN, AHEAD_MIN };
