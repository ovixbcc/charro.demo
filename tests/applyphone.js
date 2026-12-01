/* A teacher who gave a phone number on the application form is not asked for it again (api/me falls back to it). */
const path = require('path'), Module = require('module');
const root = path.join(__dirname, '..');
let patched = [], rows = {};
const SBmock = { rest: async p => { if (p.startsWith('teacher_applications')) return rows.app; if (p.startsWith('orders')) return []; return []; }, patchRows: async (p, b) => { patched.push([p, b]); return true; }, verifyUser: async () => null };
const AUTHmock = { identify: async () => ({ ok: true, user: { id: '11111111-1111-4111-8111-111111111111', email: 'a@b.c' }, role: rows.role, level: null, name: 'N', phone: rows.phone, joined: '', photo: '', guardianName: '', guardianPhone: '' }) };
const orig = Module._load;
Module._load = function (req, parent, ...r) {
  const f = parent && parent.filename || '';
  if (/api[\\/]me\.js$/.test(f)) { if (req === './_auth') return AUTHmock; if (req === './_sb') return SBmock; if (/server\/(support|referral|course|blog|_orders|subs|_classes)$/.test(req)) return new Proxy({}, { get: () => async () => [] }); }
  return orig.call(this, req, parent, ...r);
};
const me = require('../api/me.js');
let fails = 0; const ok = (n, c, d) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  ' + JSON.stringify(d))); if (!c) fails++; };
const call = async () => { let out; await me({ method: 'GET', query: {}, headers: {} }, { setHeader() {}, status() { return { json: j => { out = j; } }; } }); return out; };
(async () => {
  rows = { role: 'teacher', phone: '', app: [{ phone: '01711111111' }] }; patched = [];
  let j = await call();
  ok('no phone on the account, one on the application: it is used', j && j.phone === '01711111111', j);
  ok('and it is kept on the account', patched.length === 1 && patched[0][1].phone === '01711111111', patched);
  rows = { role: 'teacher', phone: '01822222222', app: [{ phone: '01711111111' }] }; patched = [];
  j = await call();
  ok('a phone already on the account wins and nothing is rewritten', j.phone === '01822222222' && !patched.length, [j, patched]);
  rows = { role: 'student', phone: '', app: [] }; patched = [];
  j = await call();
  ok('no application at all: still empty, so the popup asks as before', j.phone === '', j);
  console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
})();
