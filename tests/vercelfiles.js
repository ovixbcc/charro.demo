/* Files a serverless function reads from disk must be listed in vercel.json (functions -> <file> -> includeFiles), or they are
   missing on Vercel while everything works on a developer's machine. On 16 Dec js/cadet-page.js was read by server/pages.js but
   not listed: every search-engine page redirected to the home page and /sitemap.xml answered 503. */
const fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..');
let bad = 0, n = 0; const ok = (name, cond, extra) => { n++; if (!cond) { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
const V = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
const listed = fn => { const s = ((V.functions || {})[fn] || {}).includeFiles || ''; return s.replace(/^\{|\}$/g, '').split(',').map(x => x.trim()).filter(Boolean); };

/* 1. the list server/pages.js itself declares */
const P = require(path.join(ROOT, 'server/pages.js'));
ok('server/pages.js names the files it reads', Array.isArray(P.FILES) && P.FILES.length >= 5 && P.FILES.includes('index.html'), P.FILES);
const pub = listed('api/public.js');
(P.FILES || []).forEach(f => {
  ok(f + ' exists', fs.existsSync(path.join(ROOT, f)));
  ok(f + ' is shipped with api/public.js', pub.includes(f), pub);
});

/* 2. nobody can add a read to server/pages.js without adding it to that list: no other file name may appear beside readFileSync */
const src = fs.readFileSync(path.join(ROOT, 'server/pages.js'), 'utf8');
const reads = src.split('\n').filter(l => /readFileSync\(/.test(l));
ok('server/pages.js reads files in two places only (the shell and the script list)', reads.length === 2, reads.length);
ok('neither read names a file directly', reads.every(l => !/readFileSync\([^)]*['"][^'"]+\.(js|html|json|txt|svg)['"]/.test(l)), reads);
const named = (src.match(/['"](?:js\/[\w.-]+\.js|index\.html)['"]/g) || []).map(x => x.slice(1, -1));
named.forEach(f => ok('file named in server/pages.js is in its list: ' + f, P.FILES.includes(f)));

/* 3. every file any function lists really exists */
Object.keys(V.functions || {}).forEach(fn => listed(fn).forEach(f => ok(fn + ' lists a file that exists: ' + f, fs.existsSync(path.join(ROOT, f)))));

/* 4. js/data.js is read by server/catalog.js: every function that loads the catalog must ship it */
const needsData = ['api/catalog.js', 'api/public.js', 'api/eps/init.js'];
needsData.forEach(fn => ok(fn + ' ships js/data.js', listed(fn).includes('js/data.js'), listed(fn)));

/* 5. with only the shipped files on disk, the pages really build (this is what failed on Vercel) */
{
  const os = require('os'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vf-'));
  fs.mkdirSync(path.join(tmp, 'server')); fs.mkdirSync(path.join(tmp, 'js'));
  fs.copyFileSync(path.join(ROOT, 'server/pages.js'), path.join(tmp, 'server/pages.js'));
  pub.forEach(f => fs.copyFileSync(path.join(ROOT, f), path.join(tmp, f)));
  let err = '', c = null;
  try { c = require(path.join(tmp, 'server/pages.js')).content(); } catch (e) { err = String(e.message || e); }
  ok('page content loads from the shipped files alone', !!c && !err, err);
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(bad ? bad + ' FAILED of ' + n : n + ' passed, 0 failed');
process.exit(bad ? 1 : 0);
