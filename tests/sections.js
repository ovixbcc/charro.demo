/* Course sections: a teacher adds another batch (live at once, no approval), every batch keeps its own days/time/start,
   price and words follow the course, a group batch holds 7 and a 1-to-1 batch holds 1, a full batch cannot be bought. */
const path = require('path'), ROOT = path.join(__dirname, '..');
process.chdir(ROOT);
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const T1 = '11111111-1111-4111-8111-111111111111', T2 = '22222222-2222-4222-8222-222222222222';
const base = { teacher: T1, state: 'live', subject: 'math', program: 'ssc', kind: 'regular', medium: 'bangla', base: 3000, months: 3, cpw: 2, weeks: 12, rating: 0, reviews: 0, enrolled: 0, topics: [],
  short: { bn: 'বিবরণ', en: 'About' }, days: ['sat'], time: { bn: '7:00 PM', en: '7:00 PM' }, start: '2027-01-10' };
const G = Object.assign({}, base, { id: 'cg', pid: 1, formats: ['group'], seats: 7, title: { bn: 'গ্রুপ', en: 'Group course' } });
const O = Object.assign({}, base, { id: 'co-1on1', pid: 2, formats: ['one'], seats: 1, title: { bn: 'একজন', en: 'One course' } });
const REC = [G, O].map(d => ({ id: d.id, data: d }));
let ORDERS = [];
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => true,
  rest: async p => {
    if (p.startsWith('profiles?') && p.indexOf('role=eq.teacher') >= 0) return [{ id: T1 }];
    if (p.startsWith('profiles?')) return [{ id: T1, full_name: 'A Teacher' }];
    if (p.startsWith('orders?')) return ORDERS;
    if (p.indexOf('collection=eq.courses') >= 0) {
      const m = /[?&]id=eq\.([^&]+)/.exec(p);
      return m ? REC.filter(r => r.id === decodeURIComponent(m[1])) : REC.map(r => ({ id: r.id, data: r.data }));
    }
    return [];
  },
  restPage: async p => ({ rows: p.indexOf('collection=eq.courses') >= 0 ? REC.map(r => ({ id: r.id, data: r.data })) : [], total: 0 }),
  write: async (m, p, body) => { if (m === 'POST' && p.startsWith('admin_records')) { REC.push({ id: body.id, data: body.data }); return { ok: true, rows: [{ version: 1 }] }; } return { ok: true, rows: [] }; },
  patchRows: async () => true, insertRow: async () => ({ ok: true, rows: [] }), verifyUser: async () => null } };
const SEC = require(path.join(ROOT, 'server/sections.js'));
const K = require(path.join(ROOT, 'server/catalog.js'));
const code = async f => { try { await f(); return 'ok'; } catch (e) { return e.code || String(e.message); } };
const future = n => { const d = new Date(Date.now() + 6 * 3600000 + n * 86400000); return d.toISOString().slice(0, 10); };

(async () => {
  ok('a group course holds its batch size, a 1-to-1 course holds one student', SEC.capacity(G) === 7 && SEC.capacity(O) === 1, [SEC.capacity(G), SEC.capacity(O)]);

  const mine = { tid: T1 }, other = { tid: T2 };
  const inp = { days: ['mon', 'wed'], time: '20:30', start: future(5) };
  ok('another teacher cannot add a section to this course', (await code(() => SEC.add('cg', inp, other))) === 'FORBIDDEN');
  ok('a section needs at least one class day', (await code(() => SEC.add('cg', Object.assign({}, inp, { days: [] }), mine))) === 'BAD_DAYS');
  ok('a section needs a real time', (await code(() => SEC.add('cg', Object.assign({}, inp, { time: '25:00' }), mine))) === 'BAD_TIME');
  ok('a section cannot start in the past', (await code(() => SEC.add('cg', Object.assign({}, inp, { start: '2020-01-01' }), mine))) === 'BAD_START');
  const r = await SEC.add('cg', inp, mine);
  ok('the owner adds a section: it is section 2 of the course', r.id === 'cg_s2' && r.secNo === 2, r);
  const rec = REC.find(x => x.id === 'cg_s2').data;
  ok('it is live at once and keeps its own days, time and start date', rec.state === 'live' && rec.parent === 'cg' && rec.days.join() === 'mon,wed' && /8:30 PM/.test(rec.time.en) && rec.start === inp.start, rec);
  ok('and it carries the course\'s price, title and teacher', rec.base === 3000 && rec.title.en === 'Group course' && rec.teacher === T1, rec);
  const r3 = await SEC.add('cg', Object.assign({}, inp, { days: ['fri'] }), { admin: true });
  ok('an admin can add the next section: section 3', r3.id === 'cg_s3', r3);
  const r1 = await SEC.add('co-1on1', inp, mine);
  ok('a 1-to-1 course gets sections too', r1.id === 'co-1on1_s2', r1);

  /* the price follows the course: change it on the course, the section shows the new one */
  G.base = 3500;
  const all = SEC.expandAll(REC.map(x => x.data));
  ok('a section shows the course\'s current price while keeping its own days', all.find(x => x.id === 'cg_s2').base === 3500 && all.find(x => x.id === 'cg_s2').days.join() === 'mon,wed');
  G.base = 3000;
  G.state = 'off';
  ok('switching the course off switches its sections off', SEC.expandAll(REC.map(x => x.data)).find(x => x.id === 'cg_s2').state === 'off');
  G.state = 'live';

  /* what the website receives */
  let v = await K.publicView();
  const cg = v.courses.find(c => c.id === 'cg');
  ok('the list shows the course once; its sections are not listed on their own', v.courses.filter(c => /^cg/.test(c.id)).length === 1 && !v.courses.some(c => c.parent), v.courses.map(c => c.id));
  ok('the course carries every section, numbered', cg.secs.map(s => s.no).join() === '1,2,3' && cg.secs[1].id === 'cg_s2', cg.secs);
  ok('each group section has 7 seats and none is full yet', cg.secs.every(s => s.cap === 7 && s.left === 7 && !s.full), cg.secs);
  ok('every section is also sent as a full course (the checkout needs it)', v.sections.some(s => s.id === 'cg_s2' && s.title.en === 'Group course'));

  /* 7 students fill section 2 only */
  ORDERS = Array.from({ length: 7 }, (_, i) => ({ user_id: 'u' + i, kind: 'course', cid: 'cg_s2', fmt: 'group' }));
  v = await K.publicView(); const s2 = v.courses.find(c => c.id === 'cg').secs;
  ok('after seven students section 2 is full and the others stay open', s2[1].full && !s2[0].full && !s2[2].full && s2[1].left === 0, s2);
  ORDERS = [{ user_id: 'u1', kind: 'course', cid: 'co-1on1', fmt: 'one' }];
  v = await K.publicView(); const o = v.courses.find(c => c.id === 'co-1on1').secs;
  ok('one student fills a 1-to-1 section; its next section is open', o[0].full && !o[1].full && o[1].cap === 1, o);
  ORDERS = [];

  /* titles for the teacher's own lists */
  const lab = SEC.labelled(REC.map(x => x.data).filter(c => c.teacher === T1));
  ok('the teacher\'s lists tell the sections apart', lab.find(c => c.id === 'cg').title.en === 'Group course · Section 1' && lab.find(c => c.id === 'cg_s3').title.en === 'Group course · Section 3', lab.map(c => c.title.en));

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL (threw) ' + e.stack); process.exit(1); });
