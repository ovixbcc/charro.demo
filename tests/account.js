/* /api/admin/account: an admin corrects an account's phone number and picture. Who may, on whom, what is accepted,
   where a verified mentor's picture goes, and that every change is logged. Also: the mentor list carries the phone number. */
const path = require('path'), ROOT = path.join(__dirname, '..');
let bad = 0; const ok = (n, c, x) => { if (c) console.log('PASS', n); else { bad++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const ID = n => '00000000-0000-4000-8000-00000000000' + n, STU = ID(1), TCH = ID(2), ADM = ID(3), OLD = ID(4);
const PNG = 'data:image/png;base64,' + 'A'.repeat(400);
let WHO = { ok: true, user: { id: ID(9) }, role: 'admin', level: 'super' };
const DB = { profiles: {
  [STU]: { id: STU, role: 'student', full_name: 'Stu Dent', email: 's@x.com', phone: '01711111111', avatar: null, avatar_url: 'https://lh3.googleusercontent.com/a/x' },
  [TCH]: { id: TCH, role: 'teacher', full_name: 'Men Tor', email: 't@x.com', phone: '', avatar: null, avatar_url: '' },
  [OLD]: { id: OLD, role: 'teacher', full_name: 'Old Mentor', email: 'o@x.com', phone: '01899999999', avatar: null, avatar_url: '' },
  [ADM]: { id: ADM, role: 'admin', full_name: 'Ad Min', email: 'a@x.com', phone: '', avatar: null, avatar_url: '' } },
  apps: [{ id: 'a1', user_id: TCH, review_status: 'approved', phone: '01822222222', created_at: '2026-12-01', files: [{ key: 'cv', path: 'teacher/CHT-T-12345/cv-0.pdf' }, { key: 'photo', path: 'teacher/CHT-T-12345/photo-0.jpg' }] }] };
const patches = [], puts = [], logs = [];
const sp = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sp] = { id: sp, filename: sp, loaded: true, exports: {
  on: () => true,
  rest: async p => { const m = /^profiles\?id=eq\.([^&]+)/.exec(p); if (m) { const r = DB.profiles[decodeURIComponent(m[1])]; return r ? [r] : []; }
    let a = /^teacher_applications\?user_id=eq\.([^&]+)/.exec(p); if (a) return DB.apps.filter(x => x.user_id === decodeURIComponent(a[1]) && x.review_status === 'approved');
    a = /^teacher_applications\?user_id=in\.\(([^)]+)\)/.exec(p); if (a) { const ids = a[1].split(','); return DB.apps.filter(x => ids.includes(x.user_id)); }
    return []; },
  restPage: async p => { if (/^profiles\?role=eq\.teacher/.test(p)) { const rows = Object.values(DB.profiles).filter(x => x.role === 'teacher'); return { rows, total: rows.length }; } return { rows: [], total: 0 }; },
  patchRows: async (p, patch) => { const m = /^profiles\?id=eq\.([^&]+)/.exec(p); if (m) Object.assign(DB.profiles[decodeURIComponent(m[1])], patch); patches.push([p, patch]); return true; },
  putObject: async (b, p, buf, type) => { puts.push({ b, p, n: buf.length, type }); return true; },
  signDownload: async (b, p) => 'https://signed/' + p,
  insertRow: async (t, row) => { logs.push([t, row]); return true; } } };
const ap = require.resolve(path.join(ROOT, 'api/_auth.js'));
require.cache[ap] = { id: ap, filename: ap, loaded: true, exports: { identify: async () => WHO, ROLES: [], LEVELS: [],
  requireRole: async (req, res, roles, levels) => { if (!roles.includes(WHO.role)) { res.status(403).json({ ok: false, code: 'FORBIDDEN' }); return null; } if (levels && !levels.includes(WHO.level)) { res.status(403).json({ ok: false, code: 'LEVEL' }); return null; } return WHO; } } };
const H = require(path.join(ROOT, 'api/admin/[op].js'));
const call = async (op, method, query, body) => { let code = 200, out; const res = { setHeader() {}, status(c) { code = c; return this; }, json(b) { out = b; } }; await H({ method, query: Object.assign({ op }, query || {}), body, headers: {} }, res); return { code, j: out }; };
(async () => {
  let r = await call('account', 'GET', { id: STU });
  ok('a student: the phone and the Google picture are returned', r.j.ok && r.j.phone === '01711111111' && r.j.phoneFrom === 'account' && /googleusercontent/.test(r.j.photo), r.j);
  r = await call('account', 'GET', { id: TCH });
  ok('a mentor with no phone on the account: the application number is shown, and the application photo', r.j.ok && r.j.phone === '01822222222' && r.j.phoneFrom === 'application' && r.j.photo === 'https://signed/teacher/CHT-T-12345/photo-0.jpg', r.j);
  r = await call('account', 'POST', {}, { id: TCH, phone: '+880 1833-333333' });
  ok('saving a phone number puts it on the account in the usual form', r.j.ok && r.j.phone === '01833333333' && DB.profiles[TCH].phone === '01833333333', r.j);
  r = await call('account', 'POST', {}, { id: STU, phone: '+14155552671' });
  ok('a number from another country is accepted, and a number on file can be replaced by the admin', r.j.ok && DB.profiles[STU].phone === '+14155552671', r.j);
  r = await call('account', 'POST', {}, { id: STU, phone: 'call me' });
  ok('something that is not a phone number is refused', r.code === 400 && r.j.code === 'BAD_PHONE' && DB.profiles[STU].phone === '+14155552671', r);
  r = await call('account', 'POST', {}, { id: STU, avatar: PNG });
  ok('a student picture is saved on the profile', r.j.ok && DB.profiles[STU].avatar === PNG && !puts.length, r.j && r.j.ok);
  r = await call('account', 'POST', {}, { id: TCH, avatar: PNG });
  ok('a verified mentor picture replaces the application photo file', r.j.ok && puts.length === 1 && puts[0].p === 'teacher/CHT-T-12345/photo-0.jpg' && puts[0].type === 'image/png' && puts[0].b === 'form-files' && !DB.profiles[TCH].avatar, puts);
  r = await call('account', 'POST', {}, { id: STU, avatar: 'data:text/html;base64,PHNjcmlwdD4=' });
  ok('anything that is not a JPG/PNG/WebP picture is refused', r.code === 400 && r.j.code === 'BAD_IMAGE', r);
  r = await call('account', 'POST', {}, { id: STU, avatar: 'data:image/png;base64,' + 'A'.repeat(300001) });
  ok('a picture that is too large is refused', r.code === 400 && r.j.code === 'BAD_IMAGE', r.code);
  r = await call('account', 'POST', {}, { id: ADM, phone: '01711111111' });
  ok('another admin account cannot be changed here', r.code === 403 && r.j.code === 'NOT_EDITABLE' && DB.profiles[ADM].phone === '', r);
  r = await call('account', 'GET', { id: 'nope' });
  ok('a bad id is refused', r.code === 400, r);
  r = await call('account', 'GET', { id: ID(8) });
  ok('an unknown account is 404', r.code === 404, r);
  ok('every change is written to the decision log with who made it', logs.length === 4 && logs.every(l => l[0] === 'admin_history' && l[1].collection === 'account_edits' && l[1].by_user === ID(9)) && logs[0][1].data.phone === '01833333333', logs.length);
  const before = patches.length;
  WHO = { ok: true, user: { id: ID(9) }, role: 'admin', level: 'accounts' };
  r = await call('account', 'POST', {}, { id: STU, phone: '01711111111' });
  ok('an Accounts or Support level admin cannot change them', r.code === 403 && patches.length === before, r);
  WHO = { ok: true, user: { id: TCH }, role: 'teacher', level: null };
  r = await call('account', 'POST', {}, { id: TCH, phone: '01700000000' });
  ok('a mentor cannot use it on their own account', r.code === 403 && patches.length === before, r);
  WHO = { ok: true, user: { id: ID(9) }, role: 'admin', level: 'super' };
  DB.profiles[TCH].phone = '';
  r = await call('teachers', 'GET', { view: 'names' });
  const rows = (r.j.teachers || {}).rows || [], t = rows.find(x => x.id === TCH), o = rows.find(x => x.id === OLD);
  ok('the mentor list carries the phone: from the account, or from the application when the account has none', t && t.phone === '01822222222' && o && o.phone === '01899999999', rows);

  /* ---- a Super admin corrects a name ---- */
  { const keep = WHO; WHO = { ok: true, user: { id: ID(9) }, role: 'admin', level: 'super' }; const n0 = logs.length, p0 = patches.length;
    r = await call('account', 'POST', {}, { id: TCH, name: '  Md.   Rahim  Uddin ' });
    ok('name: a Super admin corrects a mentor\'s name; spaces are tidied', r.code === 200 && r.j.ok && r.j.name === 'Md. Rahim Uddin' && DB.profiles[TCH].full_name === 'Md. Rahim Uddin', r);
    ok('name: the mentor\'s approved application gets the same name', patches.slice(p0).some(x => /^teacher_applications\?id=eq\.a1/.test(x[0]) && x[1].full_name === 'Md. Rahim Uddin'), patches.slice(p0));
    ok('name: the change is logged with the old name', logs.length === n0 + 1 && logs[n0][0] === 'admin_history' && logs[n0][1].data.newName === 'Md. Rahim Uddin' && logs[n0][1].data.was === 'Men Tor', logs.slice(n0));
    r = await call('account', 'POST', {}, { id: STU, name: 'সাদিয়া ইসলাম' });
    ok('name: a student\'s name too, in Bangla', r.j.ok && DB.profiles[STU].full_name === 'সাদিয়া ইসলাম', r);
    for (const bad1 of ['', ' ', 'A', '12345', '<b>Rahim</b>', 'x'.repeat(81), 'Rahim\\Uddin']) { r = await call('account', 'POST', {}, { id: STU, name: bad1 }); ok('name: "' + bad1.slice(0, 12) + '" is refused', r.code === 400 && r.j.code === 'BAD_NAME' && DB.profiles[STU].full_name === 'সাদিয়া ইসলাম', r); }
    r = await call('account', 'POST', {}, { id: ADM, name: 'New Admin Name' }); ok('name: never another admin\'s account', r.code === 403 && DB.profiles[ADM].full_name === 'Ad Min', r);
    WHO = { ok: true, user: { id: ID(9) }, role: 'admin', level: 'academic' };
    r = await call('account', 'POST', {}, { id: STU, name: 'Someone Else' }); ok('name: an Academic admin cannot change a name', r.code === 403 && r.j.code === 'FORBIDDEN' && DB.profiles[STU].full_name === 'সাদিয়া ইসলাম', r);
    r = await call('account', 'POST', {}, { id: STU, phone: '01744444444' }); ok('name: ...but still corrects a phone number', r.j.ok === true, r);
    WHO = { ok: true, user: { id: ID(9) }, role: 'admin', level: 'super', viewAs: { by: 'x' } };
    r = await call('account', 'POST', {}, { id: STU, name: 'Someone Else' }); ok('name: nothing changes while "viewing as" someone', r.code === 403 && r.j.code === 'VIEW_ONLY', r);
    WHO = keep; }
  console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
