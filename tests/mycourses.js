/* "My Courses" in the top menu: never for a visitor, an admin or while nobody is signed in; a student's opens the
   courses they enrolled in, a mentor's opens the courses they teach. Logging out takes it away again. */
const { execFileSync } = require('child_process'); const path = require('path');
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const LOOK = `const wait = ms => new Promise(r => setTimeout(r, ms)); await wait(300);
  const links = () => [...document.querySelectorAll('#hd #nav > a')].map(a => [a.getAttribute('href'), a.textContent.trim()]);
  const out = { nav: links() };
  CHAUTH.user = null; CHAUTH.role = null; CHAUTH.roleLoaded = false; window.dispatchEvent(new Event('chauth')); await wait(100);
  out.afterLogout = links();
  return out;`;
const look = (mode, env) => {
  const j = JSON.parse(execFileSync(process.execPath, [path.join(__dirname, 'run.js'), mode, '#home', '14'], { encoding: 'utf8', timeout: 120000, env: Object.assign({}, process.env, { LANG: 'en', AFTER: LOOK }, env || {}) }));
  if (j.errors && j.errors.length) throw new Error(JSON.stringify(j.errors)); if (typeof j.after === 'string') throw new Error(j.after); return j.after;
};
const mine = nav => nav.filter(x => /my courses/i.test(x[1])).map(x => x[0]);
const v = look('visitor');
ok('a visitor sees the menu without My Courses', v.nav.length >= 4 && !mine(v.nav).length, v.nav);
const s = look('student');
ok('a student sees it once, and it opens their enrolled courses', mine(s.nav).join() === '#s-courses', s.nav);
ok('it goes away when the student logs out', !mine(s.afterLogout).length && s.afterLogout.length >= 4, s.afterLogout);
const t = look('teacher');
ok('a mentor sees it once, and it opens the courses they teach', mine(t.nav).join() === '#t-courses', t.nav);
ok('it goes away when the mentor logs out', !mine(t.afterLogout).length, t.afterLogout);
const p = look('pending');
ok('an applicant under review goes to the mentor side', mine(p.nav).join() === '#t-courses', p.nav);
const a = look('student', { ROLE: 'admin' });
ok('an admin has no My Courses page, so no link', !mine(a.nav).length, a.nav);
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
