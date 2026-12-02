/* The program list order: cadet college first, then SSC, HSC, PSC, IELTS ...; courses follow it by default. */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const data = fs.readFileSync(path.join(root, 'js/data.js'), 'utf8'), app = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
const ids = new Function(data + ';return PROGRAMS.map(p => p.id)')();
let fails = 0; const ok = (n, c, d) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  ' + JSON.stringify(d))); if (!c) fails++; };
ok('cadet college is first, then SSC, HSC, PSC, IELTS', ids.slice(0, 5).join() === 'cadet,ssc,hsc,psc,ielts', ids.slice(0, 5));
ok('no program was lost or added', ids.length === 26 && new Set(ids).size === 26, ids.length);
ok('the default course order follows the program list', /progRank\(a\) - progRank\(b\)\) \|\| \(b\.featured - a\.featured\)/.test(app));
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
