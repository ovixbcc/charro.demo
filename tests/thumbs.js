/* Uploaded program / subject pictures leave /api/catalog and are served one by one as real images. */
const path = require('path'), ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const DATA = 'data:image/png;base64,' + PNG;
const REC = { programs: [{ id: 'cadet', code: 'CAD', bn: 'ক্যাডেট', en: 'Cadet', s: { bn: 'ক', en: 'Cadet' }, thumb: DATA }, { id: 'p2', code: 'P2', bn: 'খ', en: 'Two', thumb: 'https://x.googleusercontent.com/a' }], subjects: [{ id: 'sb1', code: 'M', bn: 'গণিত', en: 'Math', thumb: DATA }], course_types: [], courses: [], bundles: [], coupons: [], featured: [] };
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => true,
  rest: async p => { const m = /collection=eq\.([a-z_]+)/.exec(p); if (!m) return []; const idm = /data->>id=eq\.([^&]+)/.exec(p); let rows = (REC[m[1]] || []).map(d => ({ data: d })); if (idm) rows = rows.filter(r => r.data.id === decodeURIComponent(idm[1])); return rows; },
  restPage: async p => { const m = /collection=eq\.([a-z_]+)/.exec(p); return { rows: (REC[m && m[1]] || []).map(d => ({ data: d })), total: 0 }; } } };
const K = require(path.join(ROOT, 'server/catalog.js'));
const pub = require(path.join(ROOT, 'api/public.js'));
const get = async q => { let code = 0, body = null; const h = {}; const res = { setHeader(k, v) { h[k] = v; }, status(c) { code = c; return this; }, end(b) { body = b; return this; }, json(b) { body = b; return this; } }; await pub({ method: 'GET', headers: {}, query: q }, res); return { code, body, h }; };
(async () => {
  const v = await K.publicView(), json = JSON.stringify(v);
  const cad = v.programs.find(p => p.id === 'cadet'), p2 = v.programs.find(p => p.id === 'p2'), sb = v.subjects.find(s => s.id === 'sb1');
  ok('no picture text is left in the public catalog', !/data:image/.test(json), json.length);
  ok('program picture became a short address with a fingerprint', /^\/api\/public\?thumb=programs\.cadet&v=[a-z0-9]+$/.test(cad.thumb), cad.thumb);
  ok('subject picture became a short address', /^\/api\/public\?thumb=subjects\.sb1&v=/.test(sb.thumb), sb.thumb);
  ok('an https picture (Google) is left as it is', p2.thumb === 'https://x.googleusercontent.com/a', p2.thumb);
  const q = new URL('http://x' + cad.thumb).searchParams;
  let r = await get({ thumb: q.get('thumb'), v: q.get('v') });
  ok('the address serves the real image', r.code === 200 && r.h['Content-Type'] === 'image/png' && Buffer.isBuffer(r.body) && r.body.equals(Buffer.from(PNG, 'base64')), [r.code, r.h]);
  ok('with the right fingerprint it is cached for a year', /max-age=31536000/.test(r.h['Cache-Control']), r.h);
  r = await get({ thumb: q.get('thumb'), v: 'old' });
  ok('with an old fingerprint it is cached only briefly', r.code === 200 && /max-age=300/.test(r.h['Cache-Control']), r.h);
  for (const bad of ['programs.nope', 'users.x', 'programs.../../x', 'programs.p2']) { r = await get({ thumb: bad }); ok('refused: ' + JSON.stringify(bad), r.code === 404, r.code); }
  const rec = JSON.stringify(REC);
  ok('the saved records are untouched', rec.includes('data:image/png') && REC.programs[0].thumb === DATA, 1);
  console.log(fail ? fail + ' failed' : 'all ' + pass + ' passed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL crash', e); process.exit(1); });
