/* "Teacher" is called "Mentor" everywhere a person can read it; the become-a-mentor banner and slide are for visitors who are not signed in. */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
let fails = 0; const ok = (n, c, d) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  ' + JSON.stringify(d))); if (!c) fails++; };
const rd = f => fs.readFileSync(path.join(root, f), 'utf8');
/* one exception, named by the owner (31 Dec 2026): the cadet course page is called "... by Ex-Cadet Teachers" */
const i18n = rd('js/i18n.js').replace(/^add\('nc_ct'.*$/m, ''), app = rd('js/app.js');
ok('no Bangla "টিচার" in the site text', !/টিচার/.test(i18n + app + rd('js/policies.js') + rd('js/portal-teacher-live.js')));
ok('no English "Teacher" word in the site text', !/\bTeachers?\b/.test(i18n) && !/\bTeachers?\b/.test(rd('js/policies.js')));
ok('the join button says Become a Mentor', /add\('nav_become', 'বিকাম এ মেন্টর', 'Become a Mentor'\)/.test(i18n));
ok('the bottom banner is drawn only when nobody is signed in', /\$\{authUser\(\) \? '' : sec\('', '', `<div class="mban">/.test(app));
ok('the signed-in call-to-action has no mentor button', !/authUser\(\) \? `<a class="btn btn-w" href="#courses">[^`]*become-teacher/.test(app));
ok('someone who signed in to become a mentor and has not applied yet keeps a way back to the form on every page', /const applying = \(\) => !!\(window\.CHAUTH && CHAUTH\.wantsApply && CHAUTH\.wantsApply\(\)\)/.test(app) && /\$\{siteBar\(\)\}\$\{applyBar\(r\)\}/.test(app) && /\|\| applying\(\) \? `<a class="btn btn-p btn-sm becomet" href="#become-teacher"/.test(app) && /if \(applying\(\)\) return `<a href="#become-teacher">/.test(app));
ok('the top nav button and the hero slide hide for a signed-in account', /navOn\('become'\) && !authUser\(\)/.test(app) && /x\.go === '#become-teacher' && authUser\(\)/.test(app));
ok('mail says mentor', !rd('server/mail.js').split('\n').filter(l => !/^\s*\/\*/.test(l)).join('\n').replace(/teacherApproved|teacherRejected|teacherId/g, '').match(/teacher/i));
const tl = rd('js/portal-teacher-live.js');
ok('the mentor menu tab, corner button and page heading say Launch your first course', /onboard: \[T\('প্রথম কোর্স লঞ্চ করুন', 'Launch your first course'\)/.test(tl) && /k: 'onboard', l: PAGES\(\)\.onboard\[0\]/.test(tl) && /Launch your first course ↗/.test(tl) && /<h1>Launch your first course<\/h1>/.test(tl));
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
