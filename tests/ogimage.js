/* Shared links: every page that has its own address shows its own preview picture; "Become a mentor" has a real address. */
const P = require('../server/pages'); const fs = require('fs'); const path = require('path');
let fails = 0; const ok = (n, c, d) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  ' + JSON.stringify(d))); if (!c) fails++; };
const meta = (h, k) => { const m = new RegExp('<meta (?:property|name)="' + k + '" content="([^"]*)">').exec(h); return m ? m[1] : null; };
(async () => {
  const h = P.render('become-mentor', '', 'en');
  ok('/become-a-mentor renders with its own preview picture', h && meta(h, 'og:image') === 'https://www.chaatro.com/img/og-become-teacher.jpg' && meta(h, 'twitter:image') === meta(h, 'og:image') && meta(h, 'og:image:width') === '1200', h && meta(h, 'og:image'));
  ok('its address, title and canonical are its own', h && meta(h, 'og:url') === 'https://www.chaatro.com/become-a-mentor' && /\/become-a-mentor"/.test(h) );
  const a = P.render('about', '', 'en');
  ok('an ordinary page keeps the site picture but not the home picture description', meta(a, 'og:image') === 'https://www.chaatro.com/img/og-share.jpg' && meta(a, 'og:image:alt') === meta(a, 'og:title'), meta(a, 'og:image:alt'));
  const bnp = P.render('become-mentor', '', 'bn');
  ok('the Bangla page works too', bnp && /og-become-teacher/.test(bnp) && /\/bn\/become-a-mentor/.test(bnp));
  /* course / mentor pages through the data path, with a stubbed catalog */
  const Module = require('module'), orig = Module._load;
  const view = { programs: [], subjects: [], sections: [], courses: [{ id: 'c1', title: { en: 'Math', bn: 'গণিত' }, teacher: 't1', thumb: '/api/public?thumb=courses.c1&v=abc12', short: { en: 'x' } }, { id: 'c2', title: { en: 'Eng', bn: 'ই' }, teacher: 't1', thumb: 'data:image/png;base64,AAAA', short: { en: 'x' } }],
    teachers: [{ id: 't1', n: { en: 'Rahim Khan', bn: 'রহিম' }, photo: 'https://lh3.googleusercontent.com/a/xyz', inst: {}, dept: {}, bio: { en: 'bio' } }] };
  Module._load = function (req, parent, ...r) { if (/server[\\/]pages\.js$/.test((parent && parent.filename) || '') && req === './catalog') return { publicView: async () => view }; return orig.call(this, req, parent, ...r); };
  delete require.cache[require.resolve('../server/pages')]; const P2 = require('../server/pages');
  const c1 = await P2.renderData('course', 'math-c1', 'en'), c2 = await P2.renderData('course', 'eng-c2', 'en'), m = await P2.renderData('mentor', 'rahim-khan-t1', 'en');
  ok('a course shows its own cover in the preview', c1 && meta(c1.html, 'og:image') === 'https://www.chaatro.com/api/public?thumb=courses.c1&amp;v=abc12' && !meta(c1.html, 'og:image:width'), c1 && meta(c1.html, 'og:image'));
  ok('a course with no usable cover keeps the site picture', c2 && meta(c2.html, 'og:image') === 'https://www.chaatro.com/img/og-share.jpg', c2 && meta(c2.html, 'og:image'));
  ok('a mentor page shows the mentor photo', m && /googleusercontent\.com\/a\/xyz/.test(meta(m.html, 'og:image') || ''), m && meta(m.html, 'og:image'));
  const v = JSON.parse(fs.readFileSync(path.join(__dirname, '../vercel.json'), 'utf8')).rewrites;
  ok('the rewrites for /become-a-mentor (en and bn) exist', v.some(r => r.source === '/become-a-mentor' && /page=become-mentor/.test(r.destination)) && v.some(r => r.source === '/bn/become-a-mentor'));
  const app = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');
  ok('the app maps #become-teacher <-> /become-a-mentor', /'\/become-a-mentor': 'become-teacher'/.test(app) && /h === 'become-teacher'\) return '\/become-a-mentor'/.test(app));
  console.log(fails ? fails + ' FAILED' : 'ogimage.js: all passed.'); process.exit(fails ? 1 : 0);
})();
