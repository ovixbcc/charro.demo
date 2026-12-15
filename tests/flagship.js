/* Flagship Mentor: a mentor whose own company share is exactly 10% is marked in the public catalog; nobody else is; the number itself is never published. */
const path = require('path'), ROOT = path.join(__dirname, '..');
let bad = 0; const ok = (n, c, x) => { if (c) console.log('PASS', n); else { bad++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } };
const ID = n => '0000000' + n + '-0000-4000-8000-000000000001';
const flags = { [ID(1)]: 10, [ID(2)]: 15, [ID(3)]: null, [ID(4)]: '10', [ID(5)]: 100 };
const SB = { rest: async p => {
  if (p.startsWith('profiles?id=in') && p.includes('avatar=not.is.null')) return [];
  if (p.startsWith('profiles?')) return Object.keys(flags).map(id => ({ id, full_name: 'M ' + id.slice(7, 8), avatar_url: '' }));
  if (p.startsWith('teacher_applications?')) return [];
  if (p.includes('collection=eq.teacher_web')) return [];
  if (p.includes('collection=eq.teacher_flags')) return Object.keys(flags).filter(id => flags[id] !== undefined).map(id => ({ id, data: { id, share: flags[id] } }));
  return []; } };
require.cache[path.join(ROOT, 'api/_sb.js')] = { id: 'x', filename: 'x', loaded: true, exports: SB };
const CAT = require(path.join(ROOT, 'server/catalog.js'));
(async () => {
  const f = CAT.publicTeachers || (CAT._t && CAT._t.publicTeachers);
  if (!f) { ok('publicTeachers is exported for tests', false); process.exit(1); }
  const t = await f(Object.keys(flags), []);
  ok('10 is a flagship mentor', t[ID(1)].flagship === true);
  ok('"10" typed as text also counts', t[ID(4)].flagship === true);
  ok('15, no custom share, and 100 are not', !t[ID(2)].flagship && !t[ID(3)].flagship && !t[ID(5)].flagship);
  ok('the share number is never in the public data', !JSON.stringify(t).includes('"share"'));
  console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
