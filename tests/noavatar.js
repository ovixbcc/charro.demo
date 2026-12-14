/* A signed-in request must not read the profile picture (a whole image in the row) unless it is the profile call that shows it:
   reading it every time used up the database's data allowance. */
const path = require('path'), ROOT = path.join(__dirname, '..');
let bad = 0; const ok = (n, c, x) => { if (c) console.log('PASS', n); else { bad++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const urls = [];
const sp = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sp] = { id: sp, filename: sp, loaded: true, exports: { on: () => true, verifyUser: async () => ({ id: '11111111-1111-1111-1111-111111111111', email: 'a@b.c', name: 'A' }), rest: async u => { urls.push(u); return [{ role: 'student', full_name: 'A', avatar: 'data:image/png;base64,AAAA' }]; } } };
const { identify } = require(path.join(ROOT, 'api/_auth.js'));
const req = { headers: { authorization: 'Bearer x' } };
(async () => {
  let w = await identify(req); const a = urls.filter(u => u.startsWith('profiles?id=')).join(' ');
  ok('a normal signed-in request does not ask for the avatar column', !/avatar/.test(a) && w.ok === true && w.photo !== undefined && w.name === 'A', a);
  ok('and it still reads the role, name and guardian columns', /select=role,admin_level,full_name,phone,created_at,guardian_name,guardian_phone/.test(a), a);
  urls.length = 0; w = await identify(req, { photo: true }); const b = urls.filter(u => u.startsWith('profiles?id=')).join(' ');
  ok('the profile call asks for it and gets the picture', /,avatar,guardian_name/.test(b) && w.photo === 'data:image/png;base64,AAAA', b);
  const src = require('fs').readFileSync(path.join(ROOT, 'api/me.js'), 'utf8');
  ok('only the plain GET /api/me (no query) asks for the picture', /identify\(req, \{ photo: req\.method === 'GET' && !\(req\.query && Object\.keys\(req\.query\)\.length\) \}\)/.test(src));
  const room = require('fs').readFileSync(path.join(ROOT, 'js/portal-room.js'), 'utf8'), sched = require('fs').readFileSync(path.join(ROOT, 'js/portal-student-live.js'), 'utf8');
  ok('the room and schedule refresh do nothing while the tab is hidden', /setInterval\(\(\) => \{ if \(document\.hidden\) return;/.test(room) && /setInterval\(\(\) => \{ if \(document\.hidden \|\|/.test(sched));
  console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
