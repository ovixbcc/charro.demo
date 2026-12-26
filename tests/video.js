/* Class video (server/video.js): where a class happens. The admin's site-wide choice per kind of class, one course's own
   choice, the engine behind the classroom, who may change what, and that a mentor's saved link is never lost. */
const path = require('path'), fs = require('fs'), ROOT = path.join(__dirname, '..');
process.chdir(ROOT);
let pass = 0, bad = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { bad++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const ROWS = [];
const put = (f, x) => { const p = require.resolve(path.join(ROOT, f)); require.cache[p] = { id: p, filename: p, loaded: true, exports: x }; };
let dbDown = false;
put('api/_sb.js', {
  on: () => true,
  rest: async p => {
    if (dbDown) return null;
    const col = (/collection=eq\.([a-z_]+)/.exec(p) || [])[1], id = (/[?&]id=eq\.([^&]+)/.exec(p) || [])[1], ids = (/id=in\.\(([^)]*)\)/.exec(p) || [])[1];
    return ROWS.filter(r => r.collection === col && (!id || r.id === id) && (!ids || ids.split(',').includes(r.id))).map(r => ({ id: r.id, data: JSON.parse(JSON.stringify(r.data)), version: r.version }));
  },
  write: async (m, p, b) => {
    if (m === 'POST') { ROWS.push({ collection: b.collection, id: b.id, data: b.data, version: 1 }); return { ok: true, status: 201, rows: [{ version: 1 }] }; }
    const col = (/collection=eq\.([a-z_]+)/.exec(p) || [])[1], id = (/[?&]id=eq\.([^&]+)/.exec(p) || [])[1], ver = (/version=eq\.(\d+)/.exec(p) || [])[1];
    const r = ROWS.find(x => x.collection === col && x.id === id);
    if (!r || (ver && +ver !== r.version)) return { ok: true, status: 200, rows: [] };
    r.data = b.data; r.version = b.version; return { ok: true, status: 200, rows: [{ version: r.version }] };
  },
  patchRows: async () => true,
});
let WHO = null;
put('api/_auth.js', { requireRole: async (req, res, roles, levels) => { if (!WHO || !roles.includes(WHO.role) || (levels && !levels.includes(WHO.level))) { res.status(403).json({ ok: false, code: 'FORBIDDEN' }); return null; } return WHO; }, identify: async () => WHO });
const VID = require(path.join(ROOT, 'server/video.js')), H = require(path.join(ROOT, 'server/admin/video.js'));
const call = async (method, body) => { let out = {}; const res = { setHeader() {}, status(s) { out.s = s; return res; }, json(j) { out.j = j; return res; } }; await H({ method, body, query: {} }, res); return out; };
const code = async f => { try { await f(); return 'OK'; } catch (e) { return e.code; } };
const sup = { role: 'admin', level: 'super', user: { id: 'u1' } }, aca = { role: 'admin', level: 'academic', user: { id: 'u2' } }, acc = { role: 'admin', level: 'accounts', user: { id: 'u3' } };
const one = { formats: ['one'] }, grp = { formats: ['g7'], seats: 7 };
const R = (o) => Object.assign({ id: 's1', course_id: 'c1', status: 'scheduled', join_url: 'https://meet.google.com/abc', join_source: 'manual' }, o || {});

(async () => {
  /* ---- no engine key: everything stays on the mentor's own link ---- */
  delete process.env.DAILY_API_KEY;
  let pol = await VID.settings();
  ok('first run: 1-to-1 on the mentor\'s link, group and webinars in the classroom, Daily.co engine', pol.one === 'link' && pol.group === 'room' && pol.webinar === 'room' && pol.engine === 'daily', pol);
  ok('without the engine\'s key no class is sent to the classroom', VID.modeOf(grp, pol) === 'link' && VID.webinarMode(pol) === 'link' && !VID.ready(pol));
  ok('...and the saved link is shown untouched', VID.apply([R()], { c1: grp }, pol)[0].join_url === 'https://meet.google.com/abc');
  ok('...and the engine cannot be saved', await code(() => VID.saveSettings({ one: 'link', group: 'room', webinar: 'room', engine: 'daily' }, 'u1')) === 'ENGINE_OFF');

  /* ---- the key is in: the defaults apply ---- */
  process.env.DAILY_API_KEY = 'k';
  ok('group course -> classroom; 1-to-1 course -> mentor\'s link', VID.modeOf(grp, pol) === 'room' && VID.modeOf(one, pol) === 'link');
  const shown = VID.apply([R(), R({ id: 's2', course_id: 'c2' }), R({ id: 's3', status: 'cancelled' })], { c1: grp, c2: one }, pol);
  ok('a group class gets the classroom address', shown[0].join_url === '/classroom?c=c1' && shown[0].join_source === 'room', shown[0]);
  ok('a 1-to-1 class keeps the mentor\'s Meet link', shown[1].join_url === 'https://meet.google.com/abc' && shown[1].join_source === 'manual');
  ok('a cancelled class is left alone', shown[2].join_url === 'https://meet.google.com/abc');
  ok('a group class with NO link saved still opens in the classroom', VID.apply([R({ join_url: null })], { c1: grp }, pol)[0].join_url === '/classroom?c=c1');
  ok('a 1-to-1 class with no link saved has no link', VID.apply([R({ join_url: null, course_id: 'c2' })], { c2: one }, pol)[0].join_url === null);
  ok('the rows handed in are not changed (nothing is rewritten)', (() => { const a = [R()]; VID.apply(a, { c1: grp }, pol); return a[0].join_url === 'https://meet.google.com/abc'; })());
  ok('a link saved earlier as the site\'s own classroom counts as the classroom', VID.isRoomUrl('https://staging.chaatro.com/classroom?c=c1', 'c1') && VID.isRoomUrl('/classroom?c=c1') && !VID.isRoomUrl('https://evil.com/x/classroom?c=c1x/y') && !VID.isRoomUrl('https://zoom.us/j/1'));
  ok('a course\'s own choice wins both ways', VID.modeOf(Object.assign({ video: 'link' }, grp), pol) === 'link' && VID.modeOf(Object.assign({ video: 'room' }, one), pol) === 'room');

  /* ---- saving ---- */
  ok('a strange value is refused', await code(() => VID.saveSettings({ one: 'x', group: 'room', webinar: 'room', engine: 'daily' })) === 'BAD_MODE' && await code(() => VID.saveSettings({ one: 'link', group: 'room', webinar: 'room', engine: 'meet' })) === 'BAD_ENGINE');
  ok('Zoom cannot be picked while it is not connected', await code(() => VID.saveSettings({ one: 'link', group: 'room', webinar: 'room', engine: 'zoom' })) === 'ENGINE_OFF');
  ok('the engines list says which is connected', (() => { const e = VID.engines(); return e.find(x => x.id === 'daily').on === true && e.find(x => x.id === 'zoom').on === false; })());
  await VID.saveSettings({ one: 'room', group: 'link', webinar: 'link', engine: 'daily' }, 'u1'); pol = await VID.settings();
  ok('a saved choice is read back', pol.one === 'room' && pol.group === 'link' && pol.webinar === 'link', pol);
  ok('...and applies at once: group back on the mentor\'s link, 1-to-1 in the classroom', VID.modeOf(grp, pol) === 'link' && VID.modeOf(one, pol) === 'room' && VID.webinarMode(pol) === 'link');
  ok('...with the mentor\'s saved link shown again, nothing lost', VID.apply([R()], { c1: grp }, pol)[0].join_url === 'https://meet.google.com/abc');
  await VID.saveSettings({ one: 'link', group: 'room', webinar: 'room', engine: 'daily' }, 'u1');
  ok('saving twice keeps one settings row', ROWS.filter(r => r.collection === 'video_settings').length === 1);
  dbDown = true; pol = await VID.settings(); dbDown = false;
  ok('settings that cannot be read fall back to the defaults (a class is never lost over it)', pol.group === 'room' && pol.one === 'link');

  /* ---- one course's own choice ---- */
  ROWS.push({ collection: 'courses', id: 'c1', data: { title: 'Math', teacher: 't1', formats: ['g7'] }, version: 3 });
  await VID.setCourse('c1', 'link', 'u1');
  const c1 = () => ROWS.find(r => r.collection === 'courses' && r.id === 'c1');
  ok('a course can be told to differ, and the rest of the course is untouched', c1().data.video === 'link' && c1().data.title === 'Math' && c1().data.teacher === 't1' && c1().version === 4, c1());
  await VID.setCourse('c1', '', 'u1'); ok('...and told to follow the site setting again', !('video' in c1().data));
  ok('a strange course id, value or missing course is refused', await code(() => VID.setCourse('../x', 'room')) === 'BAD_COURSE' && await code(() => VID.setCourse('c1', 'zoom')) === 'BAD_MODE' && await code(() => VID.setCourse('nope', 'room')) === 'NOT_FOUND');

  /* ---- who may do what ---- */
  WHO = aca; let r = await call('GET');
  ok('an academic admin can read the page but is told saving is not theirs', r.s === 200 && r.j.settings.group === 'room' && r.j.canSave === false && Array.isArray(r.j.engines), r);
  r = await call('POST', { op: 'save', one: 'room', group: 'room', webinar: 'room', engine: 'daily' }); ok('...and cannot save the site-wide choice', r.s === 403 && r.j.code === 'FORBIDDEN', r);
  r = await call('POST', { op: 'course', id: 'c1', video: 'room' }); ok('...but can set one course', r.s === 200 && c1().data.video === 'room', r);
  WHO = acc; r = await call('GET'); ok('an accounts admin has no access', r.s === 403);
  WHO = sup; r = await call('POST', { op: 'save', one: 'room', group: 'room', webinar: 'link', engine: 'daily' }); ok('a super admin saves', r.s === 200 && r.j.settings.one === 'room' && r.j.settings.webinar === 'link', r);
  r = await call('POST', { op: 'save', one: 'room', group: 'room', webinar: 'link', engine: 'zoom' }); ok('...but not an engine that is not connected', r.s === 400 && r.j.code === 'ENGINE_OFF', r);
  WHO = Object.assign({ viewAs: { by: 'x' } }, sup); r = await call('POST', { op: 'save', one: 'link', group: 'link', webinar: 'link', engine: 'daily' }); ok('nothing is saved while "viewing as" someone', r.s === 403 && r.j.code === 'VIEW_ONLY');
  WHO = sup; r = await call('GET'); process.env.VERCEL_ENV = 'production'; const live = await call('GET'); delete process.env.VERCEL_ENV;
  ok('the test room is offered on staging only', r.j.test === true && live.j.test === false);

  /* ---- wiring ---- */
  const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
  ok('the admin endpoint is registered without a new serverless function', /video: require\('\.\.\/\.\.\/server\/admin\/video'\)/.test(rd('api/admin/[op].js')) && fs.readdirSync(path.join(ROOT, 'api')).filter(f => f.endsWith('.js') && !f.startsWith('_')).length + fs.readdirSync(path.join(ROOT, 'api/admin')).length <= 12);
  ok('the page script is in the on-demand list and the admin menu', /"js\/portal-video\.js"/.test(rd('js/portal-loader.js')) && /\['video', '[^']+', 'Class video'/.test(rd('js/portal-admin.js')) && /sec === 'video' \? \(PX\.videoAdmin/.test(rd('js/portal-admin-live.js')));
  ok('the student schedule and the mentor/admin schedule both go through the rule', /VID\.apply\(rows, await CLS\.coursesById\(cids\), await VID\.settings\(\)\)/.test(rd('api/me.js')) && /shown = VID\.apply\(rows, cmap, pol\)/.test(rd('server/admin/sessions.js')));
  ok('the classroom asks the rule, and the engine by name', /VID\.inRoom\(/.test(rd('server/classroom.js')) && /VID\.engineOf\(pol\)/.test(rd('server/classroom.js')) && !/api\.daily\.co/.test(rd('server/classroom.js')) && !/api\.daily\.co/.test(rd('server/video.js')));
  ok('the engine is never named to mentors or students', !/Daily/i.test(rd('js/portal-classlink.js').replace(/\/\*[\s\S]*?\*\//g, '')) && !/Daily\.co|Zoom/.test(rd('js/portal-student-live.js')));
  console.log('\n' + pass + ' passed, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})();
