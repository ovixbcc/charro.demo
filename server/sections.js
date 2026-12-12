/* Course sections.
   A section is one more batch of a course: its own class days, time, start date, class link, seats and students.
   Every section is stored as a normal record in collection "courses" (id <course>_s2, <course>_s3 ...) carrying
   data.parent = the first course's id and data.secNo. The FIRST section is the course itself (secNo 1, no parent).
   Because a section is a full course record, everything built per course keeps working per section with no change:
   class calendar, class links, Zoom, payments (orders.cid), seats, "My courses", reviews, the course room.
   What a section does NOT own comes from its course when read: title, description, price, program, subject, weeks...
   (overlay), so the price and the words are always the same in every section. */
const SB = require('../api/_sb');
const { check, ID } = require('../api/admin/_collections');
const enc = encodeURIComponent;
const fail = (status, code) => Object.assign(new Error(code), { status, code });
const MAX = 20, DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAYS = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'];
/* what a section keeps for itself; everything else follows the course */
const OWN = ['id', 'parent', 'secNo', 'days', 'slots', 'slots2', 'time', 'start', 'state'];

/* class size of one section: a 1-to-1 course takes one student, a group course its class size */
const capacity = c => (Array.isArray(c && c.formats) && c.formats[0] === 'one') ? 1 : (Number(c && c.seats) || 0);

/* section data -> full course data: the course's fields with the section's own on top. A section follows its course being switched off. */
const expand = (d, p) => {
  if (!d || !d.parent || !p) return d;
  const o = Object.assign({}, p);
  OWN.forEach(k => { if (d[k] !== undefined) o[k] = d[k]; else if (k === 'slots' || k === 'slots2') delete o[k]; });
  o.featured = false; o.rating = d.rating || 0; o.reviews = d.reviews || 0; o.enrolled = d.enrolled || 0;
  o.state = p.state === 'live' ? d.state : 'off';
  return o;
};
/* a list of course data objects -> the same list with every section expanded from its course (a section whose course is missing is dropped) */
const expandAll = arr => {
  const byId = new Map(arr.map(c => [c.id, c]));
  return arr.map(c => c && c.parent ? (byId.has(c.parent) ? expand(c, byId.get(c.parent)) : null) : c).filter(Boolean);
};
const isSection = c => !!(c && c.parent);

const hh = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '')); if (!m || +m[1] > 23 || +m[2] > 59) return null; return String(+m[1]).padStart(2, '0') + ':' + m[2]; };
const label = t => { const m = /^(\d{2}):(\d{2})$/.exec(t); let h = +m[1]; const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return h + ':' + m[2] + ' ' + ap; };
const todayBD = () => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);

/* check what a person typed for a new section */
const GAP_MIN = 30;   /* minutes of rest between two classes on the same day */
const mins = t => { const m = /^(\d{2}):(\d{2})$/.exec(String(t || '')); return m ? +m[1] * 60 + +m[2] : null; };
const cleanInput = (raw, past, dur) => {
  raw = raw || {};
  const days = DAYS.filter(d => Array.isArray(raw.days) && raw.days.includes(d));
  if (!days.length) throw fail(400, 'BAD_DAYS');
  const time = hh(raw.time); if (!time) throw fail(400, 'BAD_TIME');
  const start = String(raw.start || ''); if (!DATE.test(start) || (!past && start < todayBD())) throw fail(400, 'BAD_START');
  let slots; if (raw.slots && typeof raw.slots === 'object') { slots = {}; days.forEach(d => { const s = hh(raw.slots[d]); if (s && s !== time) slots[d] = s; }); if (!Object.keys(slots).length) slots = undefined; }
  /* an optional second class on a class day: it must start after the first one has ended plus the rest gap, and end the same day */
  let slots2; const L = Math.min(300, Math.max(15, Math.round(+dur) || 60));
  if (raw.slots2 && typeof raw.slots2 === 'object') {
    slots2 = {};
    days.forEach(d => {
      const b = hh(raw.slots2[d]); if (!b) return;
      const a = mins((slots && slots[d]) || time), bm = mins(b);
      if (a == null || bm < a + L + GAP_MIN || bm + L > 24 * 60) throw fail(400, 'BAD_SECOND');
      slots2[d] = b;
    });
    if (!Object.keys(slots2).length) slots2 = undefined;
  }
  return { days, time, start, slots, slots2 };
};

/* add a section to a live course. who = { tid } for a teacher (must own the course) or { admin: true } */
const add = async (parentId, raw, who) => {
  if (!ID.test(String(parentId || ''))) throw fail(400, 'BAD_BODY');
  const pr = await SB.rest('admin_records?collection=eq.courses&id=eq.' + enc(parentId) + '&deleted_at=is.null&select=data&limit=1');
  if (pr === null) throw fail(503, 'DB_ERROR');
  const p = pr[0] && pr[0].data;
  if (!p) throw fail(404, 'NOT_FOUND');
  const inp = cleanInput(raw, false, p.dur);
  if (p.parent) throw fail(400, 'NOT_A_COURSE');
  if (!who.admin && p.teacher !== who.tid) throw fail(403, 'FORBIDDEN');
  if (p.state !== 'live') throw fail(409, 'COURSE_OFF');
  const all = await SB.rest('admin_records?collection=eq.courses&deleted_at=is.null&select=id,data');
  if (all === null) throw fail(503, 'DB_ERROR');
  const kids = all.filter(r => r.data && r.data.parent === parentId);
  if (kids.length + 1 >= MAX) throw fail(409, 'TOO_MANY');
  const n = Math.max(1, ...kids.map(r => +r.data.secNo || 1)) + 1;
  const pid = Math.max(0, ...all.map(r => +(r.data && r.data.pid) || 0)) + 1;
  const data = Object.assign({}, p, { id: parentId + '_s' + n, parent: parentId, secNo: n, pid, state: 'live', days: inp.days, time: { bn: label(inp.time), en: label(inp.time) }, start: inp.start, featured: false, rating: 0, reviews: 0, enrolled: 0 });
  if (inp.slots) data.slots = inp.slots; else delete data.slots;
  if (inp.slots2) data.slots2 = inp.slots2; else delete data.slots2;
  const v = check('courses', data);
  if (!v.ok) throw fail(400, 'BAD_DATA');
  const r = await SB.write('POST', 'admin_records?select=version', { collection: 'courses', id: v.data.id, data: v.data, updated_at: new Date().toISOString() });
  if (!r.ok || !r.rows.length) throw fail(r.status === 409 ? 409 : 503, r.status === 409 ? 'CONFLICT' : 'DB_ERROR');
  try { await require('./_classes').reconcile([v.data.id]); } catch (e) { /* the class list builds itself the next time it is opened */ }
  return { id: v.data.id, secNo: n };
};

/* change a section's own days / time / start date (the first section is changed through the course itself) */
const update = async (id, raw, who) => {
  if (!ID.test(String(id || ''))) throw fail(400, 'BAD_BODY');
  const r0 = await SB.rest('admin_records?collection=eq.courses&id=eq.' + enc(id) + '&deleted_at=is.null&select=data,version&limit=1');
  if (r0 === null) throw fail(503, 'DB_ERROR');
  const d = r0[0] && r0[0].data; if (!d || !d.parent) throw fail(404, 'NOT_FOUND');
  const inp = cleanInput(raw, true, d.dur);
  if (!who.admin && d.teacher !== who.tid) throw fail(403, 'FORBIDDEN');
  const nd = Object.assign({}, d, { days: inp.days, time: { bn: label(inp.time), en: label(inp.time) }, start: inp.start });
  if (inp.slots) nd.slots = inp.slots; else delete nd.slots;
  if (inp.slots2) nd.slots2 = inp.slots2; else delete nd.slots2;
  const v = check('courses', nd); if (!v.ok) throw fail(400, 'BAD_DATA');
  const w = await SB.write('PATCH', 'admin_records?collection=eq.courses&id=eq.' + enc(id) + '&version=eq.' + r0[0].version + '&select=version', { data: v.data, version: r0[0].version + 1, updated_at: new Date().toISOString() });
  if (!w.ok) throw fail(503, 'DB_ERROR'); if (!w.rows.length) throw fail(409, 'CONFLICT');
  try { await require('./_classes').reconcile([id]); } catch (e) { /* ignore */ }
  return { id };
};

/* a list of one teacher's / one admin's courses with "· Section N" added to the title of every course that has more than one section,
   so the class schedule, class link and student lists tell the batches apart */
const labelled = arr => {
  const has = new Set(arr.filter(c => c && c.parent).map(c => c.parent));
  return arr.map(c => {
    if (!c || !c.title || !(c.parent || has.has(c.id))) return c;
    const sfx = ' · Section ' + (c.parent ? c.secNo : 1), sbn = ' · সেকশন ' + (c.parent ? c.secNo : 1);
    const t = typeof c.title === 'object' ? { bn: String(c.title.bn || '') + sbn, en: String(c.title.en || '') + sfx } : String(c.title) + sfx;
    return Object.assign({}, c, { title: t });
  });
};

module.exports = { labelled, capacity, expand, expandAll, isSection, add, update, OWN, MAX, cleanInput };
