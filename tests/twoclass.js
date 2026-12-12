/* Two classes on the same day: the optional second time (slots2) in the section rules and in the class schedule. */
const path = require('path').join(__dirname, '..') + '/';
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
let rows = [];
const today = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
const add = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const course = { id: 'c1', data: { state: 'live', teacher: 't1', days: ['sat'], time: { bn: 'x', en: '5:00 PM' }, slots: { sat: '17:00' }, slots2: { sat: '19:00' }, dur: 60, start: add(today, 1), weeks: 3 } };
const SB = {
  rest: async p => { if (p.startsWith('admin_records?collection=eq.holidays')) return []; if (p.startsWith('admin_records?collection=eq.courses')) return [course]; if (p.startsWith('class_sessions?course_id=eq.c1')) return rows.slice(); return []; },
  write: async (m, p, b) => { if (m === 'POST') b.forEach((r, i) => rows.push(Object.assign({ id: 'id' + rows.length + '_' + i, created_by: null }, r))); if (m === 'DELETE') { const ids = (/in\.\((.*)\)/.exec(p) || [])[1]; rows = rows.filter(r => !String(ids).split(',').includes(r.id)); } return []; },
  patchRows: async (p, patch) => { const one = /id=eq\.([^&]+)/.exec(p); rows.forEach(r => { if (one && r.id !== one[1]) return; Object.assign(r, patch); }); }
};
require.cache[require.resolve(path + 'api/_sb.js')] = { id: 'x', filename: 'x', loaded: true, exports: SB };
const C = require(path + 'server/_classes.js');
const SEC = require(path + 'server/sections.js');
const by = () => { const m = {}; rows.forEach(r => { (m[r.date] = m[r.date] || []).push(r.start_time); }); Object.values(m).forEach(a => a.sort()); return m; };
(async () => {
  await C.reconcile(['c1']);
  let m = by(), days = Object.keys(m);
  ok('every class day gets two classes at the two times', days.length > 0 && days.every(d => m[d].length === 2 && m[d][0] === '17:00' && m[d][1] === '19:00'), m);
  const n = rows.length; await C.reconcile(['c1']);
  ok('running again adds nothing (no duplicates)', rows.length === n, rows.length);
  delete course.data.slots2; await C.reconcile(['c1']); m = by();
  ok('removing the second time removes the second class of every day, keeps the first', Object.keys(m).every(d => m[d].length === 1 && m[d][0] === '17:00'), m);
  course.data.slots2 = { sat: '21:30' }; await C.reconcile(['c1']); m = by();
  ok('adding it back creates the second class again, at its time', Object.keys(m).every(d => m[d].length === 2 && m[d][1] === '21:30'), m);
  course.data.slots2 = { sat: '20:00' }; await C.reconcile(['c1']); m = by();
  ok('changing the second time moves the second class only', Object.keys(m).every(d => m[d].length === 2 && m[d][0] === '17:00' && m[d][1] === '20:00'), m);
  /* section input rules */
  const ci = (o, dur) => { try { return SEC.cleanInput(Object.assign({ days: ['sat'], time: '17:00', start: add(today, 2) }, o), false, dur); } catch (e) { return { err: e.message || e.code }; } };
  let r = ci({ slots2: { sat: '19:00' } }, 60);
  ok('a second class 2 hours later is accepted', r.slots2 && r.slots2.sat === '19:00', r);
  r = ci({ slots2: { sat: '18:30' } }, 60);
  ok('exactly class length + 30 min gap is accepted', r.slots2 && r.slots2.sat === '18:30', r);
  r = ci({ slots2: { sat: '18:15' } }, 60);
  ok('a gap shorter than 30 minutes is refused', r.err && /BAD_SECOND/.test(String(r.err)), r);
  r = ci({ slots2: { sat: '16:00' } }, 60);
  ok('a second class before the first is refused', r.err && /BAD_SECOND/.test(String(r.err)), r);
  r = ci({ slots2: { sat: '23:30' } }, 60);
  ok('a second class that would run past midnight is refused', r.err && /BAD_SECOND/.test(String(r.err)), r);
  r = ci({}, 60);
  ok('no second time = single class as before', !r.err && r.slots2 === undefined, r);
  r = ci({ slots2: { mon: '20:00' } }, 60);
  ok('a second time on a day that is not a class day is ignored', !r.err && r.slots2 === undefined, r);
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
