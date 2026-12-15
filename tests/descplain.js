/* The course description box is plain text: no bold / italic / bullet-list buttons, only the word counter. Old descriptions that carry marks still show as before. */
const fs = require('fs'), path = require('path');
let bad = 0; const ok = (n, c, x) => { if (c) console.log('PASS', n); else { bad++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const t = fs.readFileSync(path.join(__dirname, '../js/portal-teacher.js'), 'utf8');
const a = t.indexOf('for="pf-desc"'), box = t.slice(a, t.indexOf('PX.ccBuilder', a));
ok('the description field is still there with its word counter', a > 0 && /<textarea id="pf-desc" name="desc"/.test(box) && /data-wc/.test(box));
ok('no bold, italic or list button above the box', !/data-rt="/.test(t) && !/rt-bar"><button/.test(t));
ok('the hint no longer talks about B, I or lists', !/বোল্ড|ইটালিক|Bullet|italic/i.test(box.replace(/placeholder="[^"]*"/, '')), box.slice(0, 80));
ok('the mark-adding click handler is gone', !/closest\('\[data-rt\]'\)/.test(t));
const app = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');
ok('already saved descriptions with marks are still shown formatted', /const rich = txt =>/.test(app));
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
