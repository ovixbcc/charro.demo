/* A teacher's public profile carries the posts they wrote and an admin published; a course card shows one price;
   and a first-time visitor sees the site in English. */
const { execFileSync } = require('child_process'); const path = require('path');
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const T1 = '11111111-1111-4111-8111-111111111111', T2 = '22222222-2222-4222-8222-222222222222';
const tch = (id, en) => ({ id, n: { bn: en, en }, inst: { bn: 'DU', en: 'DU' }, inst2: { bn: '', en: '' }, dept: { bn: '', en: '' }, yr: { bn: '', en: '' }, subs: ['math'], exp: 3, bio: { bn: 'b', en: 'bio' }, rating: 5, reviews: 1, students: 3, badges: [], feat: {}, certs: [], co: [], web: {} });
const crs = (id, teacher, formats) => ({ id, teacher, state: 'live', subject: 'math', program: 'c9-10', kind: 'regular', medium: 'em', formats, base: 3000, months: 3, cpw: 2, weeks: 12, start: '2027-01-10', seats: 7, days: ['sat'], time: { bn: '7', en: '7:00 PM' }, title: { bn: id, en: id }, short: { bn: 'a', en: 'a' }, rating: 5, reviews: 1, enrolled: 2, featured: false, thumb: '', topics: [],
  plans: Object.fromEntries(formats.map(f => [f, [{ key: 'full', m: 0, actual: 3000, disc: 2700 }]])) });
const CAT = { courses: [crs('c1', T1, ['group', 'one']), crs('c2', T2, ['one'])], teachers: [tch(T1, 'Karim'), tch(T2, 'Rahim')] };
const post = (id, by, tid, title) => ({ id, date: '2026-11-20', title, topic: 'About ' + title, cat: 'other', cover: '', author: 'X', by, tid, blocks: [{ h: 'H', sub: '', p: 'Some words here.', img: '' }] });
const BLOGS = [post('b1', 't', T1, 'Karim on algebra'), post('b2', 't', T2, 'Rahim on tenses'), post('b3', 's', '', 'A student post'), post('b4', 'a', '', 'Admin news')];
const page = (hash, probe, extra) => { const out = execFileSync(process.execPath, [path.join(__dirname, 'run.js'), 'student', hash, '14'], { encoding: 'utf8', timeout: 120000, env: Object.assign({}, process.env, { AFTER: probe, CAT: JSON.stringify(CAT), BLOGS: JSON.stringify(BLOGS) }, extra || {}) });
  const j = JSON.parse(out); if (j.errors && j.errors.length) throw new Error(JSON.stringify(j.errors)); if (typeof j.after === 'string') throw new Error(j.after); return j.after; };
const LOOK = `await new Promise(r => setTimeout(r, 600)); const t = el => (el ? el.textContent.replace(/\\s+/g, ' ').trim() : '');
  const b = document.querySelector('.tp-blog'); const heads = [...document.querySelectorAll('.tp-main .blk > h2')].map(t);
  return { has: !!b, title: b ? t(b.querySelector('h2')) : '', posts: b ? [...b.querySelectorAll('.bc h3')].map(t) : [], heads,
    prices: [...document.querySelectorAll('.cc-price')].map(p => p.children.length), lang: document.documentElement.lang, nav: t(document.querySelector('#hd nav')) };`;
(() => {
  const a = page('#teacher-' + T1, LOOK);
  ok('a teacher who has published posts gets a blog section on their profile', a.has, a.heads);
  ok('it is titled Blog & articles', a.title === 'Blog & articles', a.title);
  ok('it lists only that teacher’s own posts', a.posts.length === 1 && /Karim on algebra/.test(a.posts[0]), a.posts);
  ok('and it comes after the courses', a.heads.indexOf('Blog & articles') > a.heads.findIndex(h => /course/i.test(h)), a.heads);
  ok('a course saved with two class types still shows one price on its card', a.prices.length > 0 && a.prices.every(n => n === 1), a.prices);
  ok('a first-time visitor sees the site in English', a.lang === 'en' && /Courses/.test(a.nav), [a.lang, a.nav.slice(0, 60)]);
  const b = page('#teacher-' + T2, LOOK);
  ok('another teacher sees their own post, not the first one’s', b.posts.length === 1 && /Rahim on tenses/.test(b.posts[0]), b.posts);
  const c = page('#teacher-' + T1, LOOK, { BLOGS: '[]' });
  ok('a teacher with no published post gets no empty heading', c.has === false, c.heads);
  const d = page('#teacher-' + T1, LOOK, { LANG: 'bn' });
  ok('someone who chose Bangla keeps Bangla', d.lang === 'bn' && d.title === 'ব্লগ ও আর্টিকেল', [d.lang, d.title]);
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); if (fail) process.exit(1);
})();
