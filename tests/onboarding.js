/* Mentor onboarding: private Drive links, "profile ready", and the gates on a new course / a new section.
   Also: the Drive links and the KYC never appear in what the public site is given. */
const path = require('path'), ROOT = path.join(__dirname, '..');
process.chdir(ROOT);
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const TID = '11111111-1111-4111-8111-111111111111';
const DB = [];   /* admin_records */
let APP = { video_url: '', bio: '' };
const q = p => { const o = {}; p.split('?')[1].split('&').forEach(x => { const i = x.indexOf('='); o[decodeURIComponent(x.slice(0, i))] = decodeURIComponent(x.slice(i + 1)); }); return o; };
const rows = p => { const o = q(p); return DB.filter(r => (!o.collection || r.collection === o.collection.replace('eq.', '')) && (!o.id || r.id === o.id.replace('eq.', '')) && !(o.deleted_at === 'is.null' && r.deleted_at)); };
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => true,
  restPage: async (p, from) => ({ rows: from > 0 ? [] : rows(p).map(r => ({ id: r.id, data: r.data })) }),
  rest: async p => {
    if (p.startsWith('teacher_applications')) return [APP];
    if (p.startsWith('admin_records')) {
      const o = q(p);
      if (o['data->>teacher']) return DB.filter(r => r.collection === 'courses' && r.data.teacher === o['data->>teacher'].replace('eq.', '')).map(r => ({ id: r.id, data: r.data }));
      if (o['data->>tid']) return DB.filter(r => r.collection === o.collection.replace('eq.', '') && r.data.tid === o['data->>tid'].replace('eq.', '')).map(r => ({ id: r.id, data: r.data, version: r.version }));
      return rows(p).map(r => ({ id: r.id, data: r.data, version: r.version, deleted_at: r.deleted_at || null }));
    }
    return [];
  },
  write: async (m, p, body) => {
    if (m === 'POST' && p.startsWith('admin_records')) { DB.push({ collection: body.collection, id: body.id, data: body.data, version: 1 }); return { ok: true, rows: [{ version: 1 }] }; }
    if (m === 'PATCH' && p.startsWith('admin_records')) { const r = rows(p)[0]; if (!r) return { ok: true, rows: [] }; r.data = body.data; r.version = body.version; return { ok: true, rows: [{ version: r.version }] }; }
    return { ok: true, rows: [{ user_id: TID }] };
  }, patchRows: async () => true, insertRow: async () => ({ ok: true, rows: [] }), verifyUser: async () => null } };
const SRV = require(path.join(ROOT, 'server/teacher.js'));
const K = require(path.join(ROOT, 'server/catalog.js'));
const code = async f => { try { await f(); return 'ok'; } catch (e) { return e.code || String(e.message); } };
const DRIVE = 'https://drive.google.com/drive/folders/1AbCdEf';
const course = { title: 'My course', program: 'ssc', subject: 'math', kind: 'regular', medium: 'bangla', weeks: 12, cpw: 2, days: ['sat'], formats: ['one'], desc: Array(60).fill('word').join(' '), video: 'https://youtu.be/abc', thumb: 'data:image/png;base64,AAAA', start: '2027-01-10', time: '', plans: {}, topics: [{ t: 'Algebra', subs: ['Sets'] }] };

(async () => {
  ok('only a Google Drive / Docs https link is accepted', SRV.driveOk(DRIVE) && SRV.driveOk('https://docs.google.com/document/d/x') && !SRV.driveOk('http://drive.google.com/x') && !SRV.driveOk('https://evil.com/drive.google.com/') && !SRV.driveOk('javascript:alert(1)') && !SRV.driveOk('https://youtu.be/x'), 0);
  ok('a mentor with nothing done is not ready', (await SRV.onboarding(TID)).ready === false, 0);
  ok('a new course is refused until onboarding is done', (await code(() => SRV.createOne(TID, Object.assign({ id: 'cr1' }, course), 'draft'))) === 'ONBOARD_REQUIRED', 0);
  ok('a bad link is refused', (await code(() => SRV.saveContent(TID, { intro: 'https://example.com/x' }))) === 'BAD_LINK', 0);
  ok('a link for a course that is not theirs is refused', (await code(() => SRV.saveContent(TID, { intro: DRIVE, courses: [{ cid: 'someone-elses', url: DRIVE }] }))) === 'BAD_SCOPE', 0);
  await SRV.saveContent(TID, { intro: DRIVE });
  ok('submitting an incomplete profile is refused', (await code(() => SRV.submitOnboarding(TID))) === 'INCOMPLETE', 0);
  APP = { video_url: 'https://youtu.be/intro', bio: 'I teach mathematics for ten years.' };
  DB.push({ collection: 'teacher_web', id: TID, data: { id: TID, tagline: 'Maths mentor', edu: [{ t: 'BSc', o: '', y: '', d: '' }] }, version: 1 });
  const o1 = await SRV.onboarding(TID);
  ok('everything filled but not submitted is complete, not ready', o1.complete && !o1.ready, o1);
  ok('a new course is still refused before Submit', (await code(() => SRV.requireReady(TID))) === 'ONBOARD_REQUIRED', 0);
  await SRV.submitOnboarding(TID);
  ok('after Submit the mentor is ready', (await SRV.onboarding(TID)).ready === true, 0);
  const dr = await code(() => SRV.createOne(TID, Object.assign({ id: 'cr1' }, course), 'draft')); ok('a draft of a new course can be saved now', dr === 'ok', dr);
  ok('a new course cannot be sent straight for approval', (await code(() => SRV.createOne(TID, Object.assign({ id: 'cr2' }, course), 'review'))) === 'NEEDS_DRAFT_FIRST', 0);
  const v = DB.find(r => r.id === 'cr1').version;
  ok('a new course without a YouTube link is refused, even as a draft', (await code(() => SRV.createOne(TID, Object.assign({ id: 'cr3' }, course, { video: '' }), 'draft'))) === 'NEEDS_VIDEO', 0);
  ok('and a link that is not YouTube is refused too', (await code(() => SRV.createOne(TID, Object.assign({ id: 'cr3' }, course, { video: 'https://example.com/v' }), 'draft'))) === 'NEEDS_VIDEO', 0);
  for (const [what, patch, want] of [['thumbnail', { thumb: '' }, 'NEEDS_THUMB'], ['start date', { start: '' }, 'NEEDS_START'], ['content heading', { topics: [] }, 'NEEDS_TOPICS'], ['description (too short)', { desc: 'too short' }, 'BAD_DESC']]) {
    ok('a new course without its ' + what + ' is refused, even as a draft', (await code(() => SRV.createOne(TID, Object.assign({ id: 'cr3' }, course, patch), 'draft'))) === want, what);
    ok('and saving the draft again without its ' + what + ' is refused', (await code(() => SRV.updateOne(TID, 'cr1', v, Object.assign({}, course, patch), 'draft'))) === want, what);
  }
  ok('saving a draft again without the YouTube link is refused', (await code(() => SRV.updateOne(TID, 'cr1', v, Object.assign({}, course, { video: '' }), 'draft'))) === 'NEEDS_VIDEO', 0);
  ok('sending it for approval without its Drive link is refused', (await code(() => SRV.updateOne(TID, 'cr1', v, course, 'review'))) === 'NEEDS_DRIVE', 0);
  ok('and without its YouTube video is refused', (await code(() => SRV.updateOne(TID, 'cr1', v, Object.assign({}, course, { video: '' }), 'review'))) === 'NEEDS_VIDEO', 0);
  await SRV.saveContent(TID, { intro: DRIVE, courses: [{ cid: 'cr1', url: DRIVE + '2' }] });
  ok('with the video and the Drive link it goes to approval', (await code(() => SRV.updateOne(TID, 'cr1', v, course, 'review'))) === 'ok', 0);
  /* editing a LIVE course is not a new course: no gate */
  DB.push({ collection: 'course_requests', id: 'crLive', data: Object.assign({}, course, { id: 'crLive', tid: TID, status: 'draft', liveId: 'c1', date: '2026-01-01' }), version: 1 });
  DB.find(r => r.collection === 'teacher_content').data.submitted = false;
  ok('an edit of an already-live course is never blocked', (await code(() => SRV.updateOne(TID, 'crLive', 1, course, 'review'))) === 'ok', 0);

  /* privacy: nothing of Mentor's Content or the KYC reaches the public payload */
  DB.push({ collection: 'courses', id: 'c1', data: { id: 'c1', teacher: TID, state: 'live', pid: 1, program: 'ssc', subject: 'math' }, version: 1 });
  let pub = ''; try { pub = JSON.stringify(await K.publicView()); } catch (e) { pub = 'ERR ' + e.message; }
  ok('the public payload holds no Drive link', pub.indexOf('drive.google') < 0 && pub.indexOf('teacher_content') < 0 && !/^ERR/.test(pub), pub.slice(0, 80));
  const src = require('fs').readFileSync(path.join(ROOT, 'server/catalog.js'), 'utf8') + require('fs').readFileSync(path.join(ROOT, 'api/public.js'), 'utf8') + require('fs').readFileSync(path.join(ROOT, 'api/catalog.js'), 'utf8');
  ok('no public code reads the teacher_content collection', src.indexOf('teacher_content') < 0, 0);
  /* ---- a course may name up to two more subjects beside its main one ---- */
  {
    DB.find(r => r.collection === 'teacher_content').data.submitted = true;   /* onboarding done, as a mentor creating a course has */
    const saved = id => (DB.find(r => r.collection === 'course_requests' && r.id === id) || { data: {} }).data;
    ok('a course with two more subjects is saved with them', (await code(() => SRV.createOne(TID, Object.assign({ id: 'cm1' }, course, { subjectsMore: ['physics', 'chemistry'] }), 'draft'))) === 'ok' && JSON.stringify(saved('cm1').subjectsMore) === '["physics","chemistry"]', saved('cm1').subjectsMore);
    ok('the main subject again, "other", blanks and repeats are dropped; at most two are kept', (await code(() => SRV.createOne(TID, Object.assign({ id: 'cm2' }, course, { subjectsMore: ['math', 'other', '', 'physics', 'physics', 'chemistry', 'biology'] }), 'draft'))) === 'ok' && JSON.stringify(saved('cm2').subjectsMore) === '["physics","chemistry"]', saved('cm2').subjectsMore);
    ok('a course with one subject still saves, with an empty list', (await code(() => SRV.createOne(TID, Object.assign({ id: 'cm3' }, course), 'draft'))) === 'ok' && JSON.stringify(saved('cm3').subjectsMore) === '[]' && saved('cm3').subject === 'math', saved('cm3').subjectsMore);
    ok('something that is not a subject id is refused', (await code(() => SRV.createOne(TID, Object.assign({ id: 'cm4' }, course, { subjectsMore: ['<b>x</b>'] }), 'draft'))) === 'BAD_DATA', 0);
    /* the live course and the request must both allow the list, or an approved course would lose its extra subjects */
    const shapes = require('fs').readFileSync(path.join(ROOT, 'api/admin/_collections.js'), 'utf8').split('\n').filter(l => /^\s*(courses|course_requests): /.test(l) && l.indexOf('subject: id') > 0);
    ok('both the course and the course request allow up to two more subjects', shapes.length === 2 && shapes.every(l => l.indexOf('subjectsMore: opt(arr(id, 0, 2))') > 0), shapes.length);
  }
  /* a course stores its owner in "teacher" (the public catalog reads it too): the lookups that find a mentor's courses must filter on that same field */
  const fsx = require('fs'); const owners = ['server/teacher.js', 'server/admin/orders.js', 'server/admin/sessions.js'].map(f => fsx.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  ok('a mentor\'s courses are looked up by the "teacher" field, never "mentor"', owners.indexOf('data->>teacher=eq.') >= 0 && owners.indexOf('data->>mentor') < 0, 0);
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL (threw) ' + e.stack); process.exit(1); });
