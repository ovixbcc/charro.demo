/* The home page order: the cadet college first, then the program with more courses; the subject with more courses;
   the teacher with more courses (then more students); and courses by program, then the most enrolled. */
const { execFileSync } = require('child_process');
const path = require('path');
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const T = n => `11111111-1111-4111-8111-11111111111${n}`;
const teacher = (n, name, students) => ({ id: T(n), n: { bn: name, en: name }, inst: { bn: 'x', en: 'x' }, inst2: { bn: '', en: '' }, dept: { bn: 'd', en: 'd' }, yr: { bn: '', en: '' }, subs: ['math'], exp: 3, bio: { bn: 'b', en: 'b' }, rating: 5, reviews: 2, students, badges: [], feat: {}, certs: [], co: [], web: {} });
const course = (id, tn, subject, program, enrolled, featured) => ({ id, teacher: T(tn), state: 'live', subject, program, kind: 'regular', medium: 'em', formats: ['one'], base: 3000, months: 3, cpw: 2, weeks: 12, start: '2027-01-10', seats: 7, days: ['sat'], time: { bn: '৭টা', en: '7:00 PM' }, title: { bn: id, en: id }, short: { bn: 'ব', en: 'a' }, rating: 5, reviews: 2, enrolled, featured: !!featured, thumb: '', topics: [], plans: { one: [{ key: 'full', m: 0, actual: 3000, disc: 2700 }] } });
const CAT = {
  teachers: [Object.assign(teacher(1, 'OneCourse', 500), { since: 3 }), Object.assign(teacher(2, 'ThreeCourses', 10), { since: 1 }), Object.assign(teacher(3, 'TwoCourses', 50), { since: 2 })],
  courses: [
    course('ssc-a', 2, 'math', 'ssc', 10), course('ssc-b', 2, 'math', 'ssc', 90), course('ssc-c', 2, 'physics', 'ssc', 40),
    course('hsc-a', 3, 'physics', 'hsc', 5), course('hsc-b', 3, 'english', 'hsc', 5),
    course('cadet-a', 1, 'math', 'cadet', 1),
  ],
};
const page = (probe, hash) => {
  const out = execFileSync(process.execPath, [path.join(__dirname, 'run.js'), 'student', hash || '#home', '14'],
    { encoding: 'utf8', timeout: 120000, maxBuffer: 1 << 26, env: Object.assign({}, process.env, { AFTER: probe, CAT: JSON.stringify(CAT), LANG: 'en' }) });
  const j = JSON.parse(out);
  if (j.errors && j.errors.length) throw new Error('page errors: ' + JSON.stringify(j.errors));
  if (typeof j.after === 'string') throw new Error(j.after);
  return j.after;
};
const LOOK = `const t = el => (el ? (el.textContent || '').replace(/\\s+/g, ' ').trim() : '');
  return {
    chips: [...document.querySelectorAll('.chip[data-pick="program"]')].map(c => c.dataset.val),
    pcards: [...document.querySelectorAll('.pcard')].map(c => c.dataset.val),
    subjects: [...document.querySelectorAll('#f-subject option')].map(o => o.value),
    teachers: [...document.querySelectorAll('.scr-t1')].map(c => t(c).slice(0, 14)),
    courses: [...document.querySelectorAll('#results .pc, #results .cc, #results article, #results > *')].map(c => (t(c).match(/(ssc|hsc|cadet)-[a-c]/) || [''])[0]).filter(Boolean),
  };`;
const j = page(LOOK);
ok('programs: cadet first, then the one with more courses (SSC 3, HSC 2)', j.chips.slice(0, 4).join() === 'all,cadet,ssc,hsc', j.chips.slice(0, 5));
ok('the program row on the home page follows the same order', j.pcards.slice(0, 3).join() === 'cadet,ssc,hsc', j.pcards.slice(0, 4));
ok('subjects: math (3) then physics (2) then english (1)', j.subjects.slice(0, 4).join() === 'all,math,physics,english', j.subjects.slice(0, 5));
ok('mentors: the most recently approved first, whatever their course count', /OneCourse/.test(j.teachers[0]) && /TwoCourses/.test(j.teachers[1]) && /ThreeCourses/.test(j.teachers[2]), j.teachers);
ok('courses: cadet first, then SSC (most enrolled first), then HSC', j.courses.slice(0, 6).join() === 'cadet-a,ssc-b,ssc-c,ssc-a,hsc-a,hsc-b', j.courses);
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
