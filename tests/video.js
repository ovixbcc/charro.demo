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
  const S = (o, g, w) => ({ types: { one: o, group: g }, webinar: w });
  ok('first run: 1-to-1 on the mentor\'s link, group and webinars in the classroom (Daily.co)', pol.types.one === 'link' && pol.types.group === 'daily' && pol.webinar === 'daily', pol);
  ok('settings saved in the earlier shape are still understood', await (async () => { ROWS.push({ collection: 'video_settings', id: 'main', data: { one: 'room', group: 'link', webinar: 'room', engine: 'daily' }, version: 1 }); const p = await VID.settings(); ROWS.pop(); return p.types.one === 'daily' && p.types.group === 'link' && p.webinar === 'daily'; })());
  ok('without the engine\'s key no class is sent to the classroom', VID.modeOf(grp, pol) === 'link' && VID.webinarMode(pol) === 'link' && !VID.ready(pol));
  ok('...and the saved link is shown untouched', VID.apply([R()], { c1: grp }, pol)[0].join_url === 'https://meet.google.com/abc');
  ok('...and a platform with no key cannot be newly picked', await code(() => VID.saveSettings(S('daily', 'daily', 'daily'), 'u1')) === 'ENGINE_OFF');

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
  ok('a strange value is refused', await code(() => VID.saveSettings(S('x', 'daily', 'daily'))) === 'BAD_MODE' && await code(() => VID.saveSettings(S('link', 'daily', 'meet'))) === 'BAD_MODE' && await code(() => VID.saveSettings({ types: { one: 'link' }, webinar: 'daily' })) === 'BAD_MODE' && await code(() => VID.saveSettings({ types: { one: 'link', group: 'daily', '../x': 'link' }, webinar: 'daily' })) === 'BAD_MODE');
  ok('Zoom cannot be picked while it is not connected', await code(() => VID.saveSettings(S('link', 'zoom', 'daily'))) === 'ENGINE_OFF' && await code(() => VID.saveSettings(S('link', 'daily', 'zoom'))) === 'ENGINE_OFF');
  ok('the platforms list says which is connected', (() => { const e = VID.engines(); return e.find(x => x.id === 'daily').on === true && e.find(x => x.id === 'zoom').on === false; })());
  await VID.saveSettings(S('daily', 'link', 'link'), 'u1'); pol = await VID.settings();
  ok('a saved choice is read back', pol.types.one === 'daily' && pol.types.group === 'link' && pol.webinar === 'link', pol);
  ok('...and applies at once: group back on the mentor\'s link, 1-to-1 in the classroom', VID.modeOf(grp, pol) === 'link' && VID.modeOf(one, pol) === 'room' && VID.webinarMode(pol) === 'link');
  ok('...with the mentor\'s saved link shown again, nothing lost', VID.apply([R()], { c1: grp }, pol)[0].join_url === 'https://meet.google.com/abc');
  await VID.saveSettings(S('link', 'daily', 'daily'), 'u1');
  ok('saving twice keeps one settings row', ROWS.filter(r => r.collection === 'video_settings').length === 1);
  dbDown = true; pol = await VID.settings(); dbDown = false;
  ok('settings that cannot be read fall back to the defaults (a class is never lost over it)', pol.types.group === 'daily' && pol.types.one === 'link');

  /* ---- class types the admin added ---- */
  ROWS.push({ collection: 'course_types', id: 'ct1', data: { id: 'ct1', bn: 'গ্রুপ অফ ৩', en: 'Group of 3', seats: 3 }, version: 1 }, { collection: 'course_types', id: 'ct2', data: { id: 'ct2', en: 'Gone', seats: 5, removed: true }, version: 1 });
  let list = await VID.typeList(await VID.settings());
  ok('every class type is listed, with the ones the admin added and without removed ones', JSON.stringify(list.map(x => x.id)) === '["one","group","ct1"]' && list[2].en === 'Group of 3' && list[2].choice === 'daily', list);
  await VID.saveSettings({ types: { one: 'link', group: 'daily', ct1: 'link' }, webinar: 'daily' }, 'u1'); pol = await VID.settings();
  const three = { formats: ['ct1'], seats: 3 };
  ok('an added type can have its own platform', VID.modeOf(three, pol) === 'link' && VID.modeOf(grp, pol) === 'room', pol);
  ok('...and one with none saved follows group or 1-to-1 by its number of seats', VID.modeOf({ formats: ['ct9'], seats: 4 }, pol) === 'room');

  /* ---- Zoom, once the company keys are in ---- */
  Object.assign(process.env, { ZOOM_ACCOUNT_ID: 'a', ZOOM_CLIENT_ID: 'b', ZOOM_CLIENT_SECRET: 'c', ZOOM_HOST_EMAIL: 'host@x.com' });
  ok('with its four keys Zoom is connected', VID.engines().find(x => x.id === 'zoom').on === true);
  await VID.saveSettings({ types: { one: 'zoom', group: 'daily' }, webinar: 'zoom' }, 'u1'); pol = await VID.settings();
  ok('a type set to Zoom goes through /classroom, on Zoom; the others are as they were', VID.modeOf(one, pol) === 'room' && VID.engineFor(one, pol).name === 'zoom' && VID.engineFor(grp, pol).name === 'daily' && VID.webinarChoice(pol) === 'zoom', pol);
  ok('the class button leads to /classroom, not straight to Zoom', VID.apply([R()], { c1: one }, pol)[0].join_url === '/classroom?c=c1');
  delete process.env.ZOOM_HOST_EMAIL;
  ok('if the keys are taken out again, those classes fall back to the mentor\'s own link', VID.modeOf(one, pol) === 'link' && VID.webinarMode(pol) === 'link' && VID.apply([R()], { c1: one }, pol)[0].join_url === 'https://meet.google.com/abc');
  delete process.env.ZOOM_ACCOUNT_ID; delete process.env.ZOOM_CLIENT_ID; delete process.env.ZOOM_CLIENT_SECRET;
  await VID.saveSettings({ types: { one: 'link', group: 'daily' }, webinar: 'daily' }, 'u1');

  /* ---- one course's own choice ---- */
  ROWS.push({ collection: 'courses', id: 'c1', data: { title: 'Math', teacher: 't1', formats: ['g7'] }, version: 3 });
  await VID.setCourse('c1', 'link', 'u1');
  const c1 = () => ROWS.find(r => r.collection === 'courses' && r.id === 'c1');
  ok('a course can be told to differ, and the rest of the course is untouched', c1().data.video === 'link' && c1().data.title === 'Math' && c1().data.teacher === 't1' && c1().version === 4, c1());
  await VID.setCourse('c1', '', 'u1'); ok('...and told to follow the site setting again', !('video' in c1().data));
  ok('a strange course id, value or missing course is refused', await code(() => VID.setCourse('../x', 'room')) === 'BAD_COURSE' && await code(() => VID.setCourse('c1', 'zoom')) === 'BAD_MODE' && await code(() => VID.setCourse('nope', 'room')) === 'NOT_FOUND');

  /* ---- who may do what ---- */
  WHO = aca; let r = await call('GET');
  ok('an academic admin can read the page but is told saving is not theirs', r.s === 200 && r.j.settings.types.group === 'daily' && Array.isArray(r.j.types) && r.j.canSave === false && Array.isArray(r.j.engines), r);
  r = await call('POST', { op: 'save', types: { one: 'daily', group: 'daily' }, webinar: 'daily' }); ok('...and cannot save the site-wide choice', r.s === 403 && r.j.code === 'FORBIDDEN', r);
  r = await call('POST', { op: 'course', id: 'c1', video: 'room' }); ok('...but can set one course', r.s === 200 && c1().data.video === 'room', r);
  WHO = acc; r = await call('GET'); ok('an accounts admin has no access', r.s === 403);
  WHO = sup; r = await call('POST', { op: 'save', types: { one: 'daily', group: 'daily' }, webinar: 'link' }); ok('a super admin saves', r.s === 200 && r.j.settings.types.one === 'daily' && r.j.settings.webinar === 'link', r);
  r = await call('POST', { op: 'save', types: { one: 'zoom', group: 'daily' }, webinar: 'link' }); ok('...but not a platform that is not connected', r.s === 400 && r.j.code === 'ENGINE_OFF', r);
  WHO = Object.assign({ viewAs: { by: 'x' } }, sup); r = await call('POST', { op: 'save', types: { one: 'link', group: 'link' }, webinar: 'link' }); ok('nothing is saved while "viewing as" someone', r.s === 403 && r.j.code === 'VIEW_ONLY');
  WHO = sup; r = await call('GET'); process.env.VERCEL_ENV = 'production'; const live = await call('GET'); delete process.env.VERCEL_ENV;
  ok('the test room is offered on staging only', r.j.test === true && live.j.test === false);

  /* ---- wiring ---- */
  const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
  ok('the admin endpoint is registered without a new serverless function', /video: require\('\.\.\/\.\.\/server\/admin\/video'\)/.test(rd('api/admin/[op].js')) && fs.readdirSync(path.join(ROOT, 'api')).filter(f => f.endsWith('.js') && !f.startsWith('_')).length + fs.readdirSync(path.join(ROOT, 'api/admin')).length <= 12);
  ok('the page script is in the on-demand list and the admin menu', /"js\/portal-video\.js"/.test(rd('js/portal-loader.js')) && /\['video', '[^']+', 'Class settings'/.test(rd('js/portal-admin.js')) && /sec === 'video' \? \(PX\.videoAdmin/.test(rd('js/portal-admin-live.js')));
  ok('the student schedule and the mentor/admin schedule both go through the rule', /VID\.apply\(rows, await CLS\.coursesById\(cids\), await VID\.settings\(\)\)/.test(rd('api/me.js')) && /shown = VID\.apply\(rows, cmap, pol\)/.test(rd('server/admin/sessions.js')));
  ok('the classroom asks the rule, and the engine by name', /VID\.inRoom\(/.test(rd('server/classroom.js')) && /VID\.engineFor\(c, pol\)/.test(rd('server/classroom.js')) && !/api\.daily\.co/.test(rd('server/classroom.js')) && !/api\.daily\.co/.test(rd('server/video.js')));
  ok('the engine is never named to mentors or students', !/Daily/i.test(rd('js/portal-classlink.js').replace(/\/\*[\s\S]*?\*\//g, '')) && !/Daily\.co|Zoom/.test(rd('js/portal-student-live.js')));
  console.log('\n' + pass + ' passed, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})();
