/* The top banner on the home page: four slides (the cadet college admission one comes first), turning every 4 seconds,
   and after the last one it comes back to the first. */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
let fails = 0; const ok = (n, c, d) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  ' + JSON.stringify(d))); if (!c) fails++; };
ok('the slide list has four slides, the cadet one first', /k: 's4', cls: 'sl-4', pic: 'img\/slide-s4\.webp'/.test(src) && src.indexOf("k: 's4'") < src.indexOf("k: 's1'"));
ok('the top banner turns every 4 seconds', /showSlide\(slide \+ 1\), 4000\)/.test(src));
ok('the dot animation below it loops every 12 seconds', /const DUR = 12\b/.test(fs.readFileSync(path.join(root, 'js/homeanim.js'), 'utf8')));
ok('the photo ships with the site', fs.existsSync(path.join(root, 'img/slide-s4.webp')) && fs.statSync(path.join(root, 'img/slide-s4.webp')).size > 20000);
const i18n = fs.readFileSync(path.join(root, 'js/i18n.js'), 'utf8');
ok('the slide has its words in both languages', ['e', 't', 'd', 'c'].every(x => new RegExp("add\\('s4_" + x + "', '[^']+', '[^']+'\\)").test(i18n)));
ok('the words are about the cadet college', /ক্যাডেট কলেজ অ্যাডমিশনের প্রস্তুতি/.test(i18n) && !/ক্যারিয়ার অ্যাডমিশনের সেরা/.test(i18n));
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
