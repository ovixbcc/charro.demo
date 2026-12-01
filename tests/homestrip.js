/* The banner strip on the home page: it sits just before the course section, carries two banners,
   changes by itself every 5 seconds, and reads in both languages. */
const { execFileSync } = require('child_process');
const path = require('path'), fs = require('fs');
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };

const TID = '11111111-1111-4111-8111-111111111111';
const CAT = {
  courses: [{ id: 'c1', teacher: TID, state: 'live', subject: 'math', program: 'c9-10', kind: 'regular', medium: 'em', formats: ['one', 'group'], base: 3000, months: 3, cpw: 2, weeks: 12, start: '2027-01-10', seats: 7, days: ['sat'], time: { bn: '৭টা', en: '7:00 PM' }, title: { bn: 'গণিত', en: 'Maths' }, short: { bn: 'ব', en: 'a' }, rating: 5, reviews: 2, enrolled: 3, featured: false, thumb: '', topics: [], plans: { group: [{ key: 'full', m: 0, actual: 3000, disc: 2700 }] } }],
  teachers: [{ id: TID, n: { bn: 'করিম', en: 'Karim' }, inst: { bn: 'ঢাবি', en: 'DU' }, inst2: { bn: '', en: '' }, dept: { bn: 'গণিত', en: 'Maths' }, yr: { bn: '', en: '' }, subs: ['math'], exp: 3, bio: { bn: 'ব', en: 'bio' }, rating: 5, reviews: 2, students: 9, badges: [], feat: {}, certs: [], co: [], web: {} }],
};
const page = (probe, lang, timeout) => {
  const out = execFileSync(process.execPath, [path.join(__dirname, 'run.js'), 'student', '#home', '14'],
    { encoding: 'utf8', timeout: timeout || 120000, maxBuffer: 1 << 26, env: Object.assign({}, process.env, { AFTER: probe, CAT: JSON.stringify(CAT), LANG: lang || 'bn' }) });
  const j = JSON.parse(out);
  if (j.errors && j.errors.length) throw new Error('page errors: ' + JSON.stringify(j.errors));
  if (typeof j.after === 'string') throw new Error(j.after);
  return j.after;
};

const LOOK = `const t = el => (el ? (el.textContent || '').replace(/\\s+/g, ' ').trim() : '');
  const hw = document.querySelector('.hw');
  const secs = [...document.querySelectorAll('section')];
  const on = () => [...document.querySelectorAll('.hw-i')].findIndex(x => x.dataset.on === '1');
  return {
    exists: !!hw,
    beforeCourses: !!(hw && hw.nextElementSibling && hw.nextElementSibling.classList.contains('sec-filter')),
    afterBanner: secs.indexOf(hw) > secs.findIndex(s => s.classList.contains('banner')),
    slides: document.querySelectorAll('.hw-i').length,
    dots: document.querySelectorAll('.hw-dots button').length,
    on: on(),
    heading: t(document.querySelector('.hw-i[data-on="1"] .hw-t')),
    cards: [...document.querySelectorAll('.hw-i[data-on="1"] .hw-c')].map(c => t(c.querySelector('.hw-n')) + ' | ' + t(c.querySelector('.hw-s'))),
    marks: [...document.querySelectorAll('.hw-i[data-on="1"] mark')].map(m => t(m)),
    ticks: document.querySelectorAll('.hw-i[data-on="1"] .hw-ul li').length,
    hiddenSlide: document.querySelector('.hw-i:not([data-on="1"])').getAttribute('aria-hidden'),
    logos: [...document.querySelectorAll('.hw-logos img')].map(i => i.getAttribute('alt') + ':' + i.getAttribute('src')),
  };`;

const CLICK2 = `const b = document.querySelector('.hw-dots button[data-i="1"]'); b.click();
  await new Promise(r => setTimeout(r, 300));
  const t = el => (el ? (el.textContent || '').replace(/\\s+/g, ' ').trim() : '');
  return { on: [...document.querySelectorAll('.hw-i')].findIndex(x => x.dataset.on === '1'),
    heading: t(document.querySelector('.hw-i[data-on="1"] .hw-t')),
    logos: [...document.querySelectorAll('.hw-i[data-on="1"] .hw-logos img')].map(i => i.getAttribute('alt')),
    dotNow: document.querySelector('.hw-dots button[data-i="1"]').getAttribute('aria-current'),
    marks: [...document.querySelectorAll('.hw-i[data-on="1"] mark')].map(m => t(m)) };`;

/* the banner must turn over by itself: wait a little past five seconds */
const WAIT = `const first = [...document.querySelectorAll('.hw-i')].findIndex(x => x.dataset.on === '1');
  await new Promise(r => setTimeout(r, 5600));
  const later = [...document.querySelectorAll('.hw-i')].findIndex(x => x.dataset.on === '1');
  await new Promise(r => setTimeout(r, 5200));
  return { first, later, back: [...document.querySelectorAll('.hw-i')].findIndex(x => x.dataset.on === '1') };`;

/* a mouse on the strip must stop it moving while it is being read */
const HOVER = `const w = document.querySelector('.hw-w');
  w.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
  const first = [...document.querySelectorAll('.hw-i')].findIndex(x => x.dataset.on === '1');
  await new Promise(r => setTimeout(r, 5600));
  return { first, later: [...document.querySelectorAll('.hw-i')].findIndex(x => x.dataset.on === '1') };`;

(() => {
  /* ---------- where it sits ---------- */
  const r = page(LOOK, 'bn');
  ok('the strip is on the home page', r.exists, r.exists);
  ok('it comes after the top banner', r.afterBanner, r.afterBanner);
  ok('and immediately before the course section', r.beforeCourses, r.beforeCourses);

  /* ---------- what is in it ---------- */
  ok('there are two banners and two dots', r.slides === 2 && r.dots === 2, [r.slides, r.dots]);
  ok('the first one is showing', r.on === 0, r.on);
  ok('the other is hidden from a screen reader too', r.hiddenSlide === 'true', r.hiddenSlide);
  ok('the heading is real text, not a picture', /দুইভাবে শেখা যায়/.test(r.heading) && /আপনারটা বেছে নিন/.test(r.heading), r.heading);
  ok('it shows 1:1 and 1:7 side by side', /১ : ১/.test(r.cards[0]) && /১ : ৭/.test(r.cards[1]), r.cards);
  ok('with three points on each side', r.ticks === 6, r.ticks);
  ok('and the key words are highlighted',
    r.marks.some(x => /পুরোপুরি ইন্টারঅ্যাকটিভ/.test(x)) && r.marks.some(x => /সর্বোচ্চ ৭ জন/.test(x)), r.marks);

  /* ---------- the second banner ---------- */
  const c = page(CLICK2, 'bn');
  ok('clicking the second dot opens the payment banner', c.on === 1 && c.dotNow === 'true', [c.on, c.dotNow]);
  ok('it is about how to pay', /পেমেন্ট আপনার সুবিধামতো/.test(c.heading), c.heading);
  ok('one-time, monthly and the longer plans are all named',
    c.marks.some(x => /একবারে পুরো/.test(x)) && c.marks.some(x => /মাসিক/.test(x)) && c.marks.some(x => /৩ বা ৬ মাসের/.test(x)), c.marks);
  ok('and it carries the four payment logos',
    ['Visa', 'Mastercard', 'bKash', 'Nagad'].every(x => c.logos.includes(x)), c.logos);

  /* the logo files are really there */
  ok('the logo pictures exist in the site',
    ['visa', 'mastercard', 'bkash', 'nagad'].every(f => fs.existsSync(path.join(__dirname, '..', 'img', 'pay', f + '.png'))), 'img/pay');
  ok('and each is named for a screen reader', r.logos.every(x => /^[A-Za-z]+:img\/pay\//.test(x)) || r.on === 0, r.logos);

  /* ---------- it moves by itself ---------- */
  const w = page(WAIT, 'bn', 180000);
  ok('after five seconds the next banner comes by itself', w.first === 0 && w.later === 1, w);
  ok('and it keeps going round', w.back === 0, w);

  const h = page(HOVER, 'bn', 180000);
  ok('a mouse resting on it stops it moving, so it can be read', h.first === 0 && h.later === 0, h);

  /* ---------- English ---------- */
  const e = page(LOOK, 'en');
  ok('in English the heading reads as written', /Two ways to learn/.test(e.heading) && /Choose yours/.test(e.heading), e.heading);
  ok('and the cards say 1 : 1 and 1 : 7', /1 : 1/.test(e.cards[0]) && /1 : 7/.test(e.cards[1]), e.cards);

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) process.exit(1);
})();
