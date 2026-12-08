/* Skill subjects sit beside the school ones, in two groups, and the teacher application no longer asks for a video link. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
let fails = 0; const ok = (n, c, d) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  ' + JSON.stringify(d))); if (!c) fails++; };
const B = vm.runInContext(fs.readFileSync(path.join(root, 'js/data.js'), 'utf8') + '\n;({ SUBJECTS })', vm.createContext({}), { timeout: 2000 });
const S = B.SUBJECTS, sk = S.filter(s => s.grp === 'skill');
ok('25 skill subjects', sk.length === 25, sk.length);
ok('every id and code is unique', new Set(S.map(s => s.id)).size === S.length && new Set(S.map(s => s.code)).size === S.length, S.length);
ok('each has Bangla and English names', sk.every(s => s.bn && s.en), sk.filter(s => !s.bn || !s.en).map(s => s.id));
['freelancing', 'video-editing', 'digital-marketing', 'personal-consultancy', 'financial-consultancy', 'hr-od'].forEach(i => ok('has ' + i, sk.some(s => s.id === i)));
ok('school subjects are not marked as skills', S.filter(s => s.grp !== 'skill').length >= 8 && !S.some(s => s.id === 'other' && s.grp), 0);
const app = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8'), forms = fs.readFileSync(path.join(root, 'api/forms.js'), 'utf8');
ok('the form groups subjects as Academic and Skills', /grp_acad/.test(app) && /grp_skill/.test(app));
ok('the pick list has a search box', /mp-q/.test(app) && /function mpFilter/.test(app));
ok('the application form has no video field', !/name="video"|video_url/.test(app) && !/video_url/.test(forms));
const live = fs.readFileSync(path.join(root, 'js/portal-teacher-live.js'), 'utf8') + fs.readFileSync(path.join(root, 'js/portal-admin-live.js'), 'utf8');
ok('no "Video link" on the application views', !/Video link/.test(live));
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
