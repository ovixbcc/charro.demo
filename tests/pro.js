/* Professional services, step 1: the settings, who may apply, what the form must carry, what the applicant may see, the admin's
   decision and the role change, and the walls between a professional, a mentor and an affiliate partner. */
const path = require('path'), ROOT = path.join(__dirname, '..');
process.chdir(ROOT);
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const U1 = '11111111-1111-4111-8111-111111111111', U2 = '22222222-2222-4222-8222-222222222222', U3 = '33333333-3333-4333-8333-333333333333', ADM = '99999999-9999-4999-8999-999999999999';

const ORD = [];
const ROWS = [], ROLE = { [U1]: 'student', [U2]: 'student', [U3]: 'student', [ADM]: 'admin' }, APPS = {}, ORDERS = {};
let SQL_DONE = true;
const parse = p => { const [, qs] = p.split('?'); const o = []; (qs || '').split('&').forEach(x => { const i = x.indexOf('='); if (i > 0) o.push([decodeURIComponent(x.slice(0, i)), decodeURIComponent(x.slice(i + 1))]); }); return o; };
const match = (r, q) => q.every(([k, v]) => k === 'collection' ? v === 'eq.' + r.collection : k === 'id' ? v === 'eq.' + r.id : k.startsWith('data->>') ? String(r.data[k.slice(7)]) === v.slice(3) : true);
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => true,
  rest: async p => {
    const id = (/(?:user_)?id=eq\.([^&]+)/.exec(p) || [])[1];
    if (p.startsWith('profiles?')) return ROLE[id] ? [{ role: ROLE[id] }] : [];
    if (p.startsWith('teacher_applications?')) return (APPS[id] || []).map(s => ({ review_status: s }));
    if (p.startsWith('orders?txn=eq.')) { const t = decodeURIComponent((/txn=eq\.([^&]+)/.exec(p) || [])[1]); return ORD.filter(x => x.txn === t); }
    if (p.startsWith('orders?') && /txn=neq\./.test(p)) { const t = decodeURIComponent((/txn=neq\.([^&]+)/.exec(p) || [])[1]); return ORD.filter(x => x.user_id === id && x.txn !== t && ['SUCCESS', 'REFUNDED'].includes(x.status) && x.amount > 0); }
    if (p.startsWith('orders?')) return ORDERS[id] ? [{ txn: 't1' }] : [];
    if (p.startsWith('admin_records?')) { const q = parse(p); return ROWS.filter(r => match(r, q)).map(r => ({ id: r.id, data: r.data, version: r.version })); }
    return [];
  },
  write: async (m, p, body) => {
    if (m === 'POST' && ROWS.some(r => r.collection === body.collection && r.id === body.id)) return { ok: false, status: 409, rows: [] };
    if (m === 'POST') { ROWS.push({ collection: body.collection, id: body.id, data: body.data, version: 1 }); return { ok: true, status: 201, rows: [{ version: 1 }] }; }
    const q = parse(p), r = ROWS.find(x => match(x, q.filter(([k]) => k !== 'version'))); const vq = q.find(([k]) => k === 'version');
    if (!r || (vq && vq[1] !== 'eq.' + r.version)) return { ok: true, status: 200, rows: [] };
    r.data = body.data; r.version = body.version; return { ok: true, status: 200, rows: [{ version: r.version }] };
  },
  patchRows: async (p, patch) => { const id = (/id=eq\.([^&]+)/.exec(p) || [])[1], from = (/role=eq\.([a-z]+)/.exec(p) || [])[1]; if ((patch.role === 'affiliate' || patch.role === 'professional') && !SQL_DONE) return false; if (ROLE[id] === from) ROLE[id] = patch.role; return true; },
  signUpload: async (b, pth) => 'https://up.example/' + pth,
  signDownload: async (b, pth) => 'https://dl.example/' + pth,
} };
const MAILS = [];
const mailPath = require.resolve(path.join(ROOT, 'server/mail.js'));
process.env.RESEND_API_KEY = 'test'; process.env.ADMIN_NOTIFY = 'boss@chaatro.com';
const tfPath = require.resolve(path.join(ROOT, 'api/_fetch.js'));
require.cache[tfPath] = { id: tfPath, filename: tfPath, loaded: true, exports: { timedFetch: async (u, o) => { const b = JSON.parse(o.body); MAILS.push({ to: b.to[0], subject: b.subject, html: b.html }); return { ok: true, text: async () => '' }; } } };
const PR = require(path.join(ROOT, 'server/pro.js')), AF = require(path.join(ROOT, 'server/affiliate.js'));
const user = (id, avatar) => ({ id, email: id.slice(0, 4) + '@x.com', name: 'Dr Rahim', avatar: avatar === undefined ? 'https://lh3.example/p.jpg' : avatar });
const form = o => Object.assign({ name: 'Dr Rahim Uddin', phone: '01712345678', district: 'Dhaka', profession: 'doctor', specialty: 'Child health (Paediatrics)', licence: 'A-12345', years: 8,
  bio: 'I have worked as a paediatrician for eight years in two Dhaka hospitals and I enjoy explaining things simply to parents.', agree: true }, o || {});
const files = (...k) => k.map(x => ({ key: x, name: x + (x === 'photo' ? '.jpg' : '.pdf'), size: 2000 }));
const code = async f => { try { await f(); return 'OK'; } catch (e) { return e.code || String(e); } };
const SET_OK = { on: true, share: 40, refund: { fullHours: 48, fullPct: 100, midHours: 24, midPct: 90, latePct: 70 }, professions: PR.DEF_PROFESSIONS };

(async () => {
  /* ---- settings ---- */
  let s = await PR.settings();
  ok('before anything is saved: the section is closed, Chaatro keeps 40%', s.on === false && s.share === 40, s);
  ok('default refund rules: 48h+ 100%, 24-48h 90%, under 24h 70%', JSON.stringify(s.refund) === '{"fullHours":48,"fullPct":100,"midHours":24,"midPct":90,"latePct":70}', s.refund);
  ok('the starting professions include doctor, engineer, psychologist and digital marketing', ['doctor', 'engineer', 'psychologist', 'digital-marketing'].every(x => s.professions.some(p => p.id === x && p.on)), s.professions.map(p => p.id));
  ok('a doctor is asked for a BMDC number, an engineer for none', /BMDC/.test(s.professions.find(p => p.id === 'doctor').licence) && s.professions.find(p => p.id === 'engineer').licence === '');
  ok('while closed, nobody can apply', (await code(() => PR.apply(user(U1), 'student', form(), files('idDoc', 'cert')))) === 'CLOSED');
  ok('the public is told it is closed', (await PR.publicInfo()).on === false);
  ok('a share above 90% is refused', (await code(() => PR.saveSettings(Object.assign({}, SET_OK, { share: 95 }), ADM))) === 'BAD_SHARE');
  ok('a later cancellation can never pay back more than an earlier one', (await code(() => PR.saveSettings(Object.assign({}, SET_OK, { refund: { fullHours: 48, fullPct: 80, midHours: 24, midPct: 90, latePct: 70 } }), ADM))) === 'BAD_REFUND');
  ok('the middle limit cannot be longer than the full-refund limit', (await code(() => PR.saveSettings(Object.assign({}, SET_OK, { refund: { fullHours: 24, fullPct: 100, midHours: 48, midPct: 90, latePct: 70 } }), ADM))) === 'BAD_REFUND');
  ok('an empty professions list is refused', (await code(() => PR.saveSettings(Object.assign({}, SET_OK, { professions: [] }), ADM))) === 'BAD_PROFESSIONS');
  s = await PR.saveSettings(Object.assign({}, SET_OK, { share: 35, professions: PR.DEF_PROFESSIONS.concat([{ en: 'Yoga Trainer', bn: 'যোগ প্রশিক্ষক', licence: '' }, { id: 'doctor', en: 'Dup' }, { en: '' }, { id: 'lawyer2', en: 'Old one', on: false }]) }), ADM);
  ok('settings are saved: open, 35%', s.on === true && s.share === 35, s);
  ok('a new profession gets an id from its name; a repeat and a nameless one are dropped', s.professions.some(p => p.id === 'yoga-trainer') && s.professions.filter(p => p.id === 'doctor').length === 1 && s.professions.every(p => p.en), s.professions.map(p => p.id));
  const pub = await PR.publicInfo();
  ok('the public sees only the professions that are switched on', pub.on === true && pub.professions.some(p => p.id === 'yoga-trainer') && !pub.professions.some(p => p.id === 'lawyer2'), pub.professions.map(p => p.id));
  await PR.saveSettings(SET_OK, ADM);

  /* ---- who may apply ---- */
  ok('a plain account may apply', (await PR.blocked(U1, 'student')) === '');
  ok('a mentor account may not', (await PR.blocked(U1, 'teacher')) === 'MENTOR_CANNOT_APPLY');
  ok('an affiliate partner may not', (await PR.blocked(U1, 'affiliate')) === 'AFFILIATE_CANNOT_APPLY');
  ok('an admin may not', (await PR.blocked(ADM, 'admin')) === 'ROLE_CANNOT_APPLY');
  APPS[U3] = ['pending'];
  ok('someone with a mentor application waiting may not', (await PR.blocked(U3, 'student')) === 'MENTOR_CANNOT_APPLY');
  APPS[U3] = ['rejected'];
  ok('someone whose mentor application was rejected may', (await PR.blocked(U3, 'student')) === '');
  ROWS.push({ collection: 'affiliates', id: U3, data: { id: U3, status: 'pending' }, version: 1 });
  ok('someone with an affiliate application waiting may not', (await PR.blocked(U3, 'student')) === 'AFFILIATE_CANNOT_APPLY');
  ROWS.pop();

  /* ---- the form ---- */
  ok('an unknown profession is refused', (await code(() => PR.apply(user(U1), 'student', form({ profession: 'astrologer' }), files('idDoc', 'cert')))) === 'BAD_PROFESSION');
  ok('a doctor without a registration number is refused', (await code(() => PR.apply(user(U1), 'student', form({ licence: '' }), files('idDoc', 'cert')))) === 'LICENCE_REQUIRED');
  ok('a short "about" is refused', (await code(() => PR.apply(user(U1), 'student', form({ bio: 'I am a doctor.' }), files('idDoc', 'cert')))) === 'INVALID');
  ok('a wrong phone number is refused', (await code(() => PR.apply(user(U1), 'student', form({ phone: '12345' }), files('idDoc', 'cert')))) === 'INVALID');
  ok('the terms must be agreed', (await code(() => PR.apply(user(U1), 'student', form({ agree: false }), files('idDoc', 'cert')))) === 'MUST_AGREE');
  ok('the ID document and a certificate are needed', (await code(() => PR.apply(user(U1), 'student', form(), files('idDoc')))) === 'FILES_REQUIRED');
  ok('with no Google picture a photo is needed', (await code(() => PR.apply(user(U1, ''), 'student', form(), files('idDoc', 'cert')))) === 'PHOTO_REQUIRED');
  ok('a program file is refused', (await code(() => PR.apply(user(U1), 'student', form(), [{ key: 'idDoc', name: 'x.exe', size: 10 }, { key: 'cert', name: 'c.pdf', size: 10 }]))) === 'BAD_FILE');
  ok('a file over 5 MB is refused', (await code(() => PR.apply(user(U1), 'student', form(), [{ key: 'idDoc', name: 'x.pdf', size: 6 * 1048576 }, { key: 'cert', name: 'c.pdf', size: 10 }]))) === 'BAD_FILE');
  ok('a mentor is refused even with a perfect form', (await code(() => PR.apply(user(U1), 'teacher', form(), files('idDoc', 'cert')))) === 'MENTOR_CANNOT_APPLY');
  MAILS.length = 0;
  const out = await PR.apply(user(U1), 'student', form(), files('idDoc', 'cert', 'cert', 'photo'));
  ok('a good application is taken and gets a CHT-P reference', /^CHT-P-\d{5}$/.test(out.ref), out.ref);
  ok('an upload address comes back for each file, with its type', out.uploads.length === 4 && out.uploads.every(u => /^https:\/\/up\.example\/professional\/CHT-P-\d{5}\//.test(u.url)) && out.uploads[0].mime === 'application/pdf' && out.uploads[3].mime === 'image/jpeg', out.uploads);
  ok('two certificates get two different file paths', new Set(out.uploads.map(u => u.url)).size === 4);
  ok('the applicant and the admins are both written to', MAILS.some(m => m.to === 'boss@chaatro.com' && /New professional application/.test(m.subject) && /Doctor/.test(m.html)) && MAILS.some(m => /received your professional application/.test(m.subject)), MAILS.map(m => m.to + ':' + m.subject + ':' + String(m.html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(-260)));
  ok('a second application while one is waiting is refused', (await code(() => PR.apply(user(U1), 'student', form(), files('idDoc', 'cert')))) === 'ALREADY_APPLIED');
  const me = await PR.mine(U1);
  ok('the applicant sees the state and the reference, never the registration number or the files', me.status === 'pending' && me.ref === out.ref && !('licence' in me) && !('files' in me) && !/A-12345/.test(JSON.stringify(me)), me);
  ok('an engineer needs no registration number', /^CHT-P-/.test((await PR.apply(user(U2), 'student', form({ profession: 'engineer', licence: '', specialty: 'Structural design' }), files('idDoc', 'cert'))).ref));

  /* ---- the walls between the three kinds of account ---- */
  ok('a professional applicant cannot apply as an affiliate partner', (await AF.blocked(U1, 'student')) === 'ROLE_CANNOT_APPLY');
  ok('isPro is true for an applicant', (await PR.isPro(U1)) === true && (await PR.isPro(U3)) === false);
  const forms = require('fs').readFileSync(path.join(ROOT, 'api/forms.js'), 'utf8'), init = require('fs').readFileSync(path.join(ROOT, 'api/eps/init.js'), 'utf8');
  ok('the mentor form refuses a professional and a professional applicant', /wf\.role === 'professional'\) return bad\(res, 403, 'PROFESSIONAL_CANNOT_APPLY'\)/.test(forms) && /server\/pro'\)\.isPro\(u\.id\)/.test(forms));
  ok('a professional account cannot buy a course', /w\.role === 'professional'/.test(init));
  ok('the server knows the new role', require(path.join(ROOT, 'api/_auth.js')).ROLES ? require(path.join(ROOT, 'api/_auth.js')).ROLES.includes('professional') : /'professional'\]/.test(require('fs').readFileSync(path.join(ROOT, 'api/_auth.js'), 'utf8')));

  /* ---- the admin ---- */
  let L = await PR.adminList();
  ok('the admin list shows both applications, with the registration number and the file names', L.rows.length === 2 && L.rows.find(r => r.id === U1).licence === 'A-12345' && L.rows.find(r => r.id === U1).files.length === 4 && L.settings.share === 40, L.rows.map(r => r.ref));
  ok('a file link is a 60-second download link to that file', /^https:\/\/dl\.example\/professional\/CHT-P-\d{5}\/cert-1\.pdf$/.test(await PR.fileUrl(U1, 2)), await PR.fileUrl(U1, 2));
  ok('a file that does not exist gives NOT_FOUND', (await code(() => PR.fileUrl(U1, 9))) === 'NOT_FOUND');
  ok('rejecting needs a reason', (await code(() => PR.decide(U2, 'reject', '', ADM))) === 'REASON_REQUIRED');
  SQL_DONE = false;
  ok('before the role SQL is run, approving says so and changes nothing', (await code(() => PR.decide(U1, 'approve', '', ADM))) === 'ROLE_SQL_NEEDED' && ROLE[U1] === 'student' && (await PR.mine(U1)).status === 'pending');
  SQL_DONE = true; MAILS.length = 0;
  const a = await PR.decide(U1, 'approve', '', ADM);
  ok('approving makes the account a professional', a.status === 'approved' && ROLE[U1] === 'professional', [a.status, ROLE[U1]]);
  ok('…and writes to them', MAILS.some(m => /professional account is approved/.test(m.subject)));
  ok('approving twice changes nothing', (await PR.decide(U1, 'approve', '', ADM)).status === 'approved' && ROLE[U1] === 'professional');
  ok('an approved professional cannot apply again', (await code(() => PR.apply(user(U1), 'professional', form(), files('idDoc', 'cert')))) === 'ALREADY_PROFESSIONAL');
  const rj = await PR.decide(U2, 'reject', 'The certificate is not readable', ADM);
  ok('a rejection carries its reason to the applicant', rj.status === 'rejected' && (await PR.mine(U2)).reason === 'The certificate is not readable' && ROLE[U2] === 'student');
  ok('a rejected applicant may apply again', /^CHT-P-/.test((await PR.apply(user(U2), 'student', form({ profession: 'engineer', licence: '' }), files('idDoc', 'cert'))).ref));
  ok('one professional can get their own share', (await PR.setShare(U1, 30, ADM)).effShare === 30 && (await PR.setShare(U1, '', ADM)).effShare === 40);
  ok('a share above 90% is refused for one professional too', (await code(() => PR.setShare(U1, 95, ADM))) === 'BAD_SHARE');
  await PR.decide(U1, 'reject', 'Left the platform', ADM);
  ok('taking the approval back makes the account a plain account again', ROLE[U1] === 'student' && (await PR.mine(U1)).status === 'rejected');

  /* ---- the admin endpoint ---- */
  const H = require(path.join(ROOT, 'server/admin/professionals.js')).toString();
  ok('the admin endpoint is for super and academic admins, and view-as cannot change anything', /\['super', 'academic'\]/.test(H) && /who\.viewAs\) return res\.status\(403\)/.test(H));
  ok('it is registered with the other admin operations', /professionals: require\('\.\.\/\.\.\/server\/admin\/professionals'\)/.test(require('fs').readFileSync(path.join(ROOT, 'api/admin/[op].js'), 'utf8')));
  ok('the role SQL keeps every earlier role and adds the new one', /'student','teacher','admin','institution','affiliate','professional'/.test(require('fs').readFileSync(path.join(ROOT, 'supabase/professional-role.sql'), 'utf8')));
  { const rd = f => require('fs').readFileSync(path.join(ROOT, f), 'utf8');
    ok('the public answer carries only a yes/no for "is the section open", and a failed read counts as closed', /let proOpen = false; try \{ proOpen = \(await require\('\.\.\/server\/pro'\)\.publicInfo\(\)\)\.on === true; \} catch \(e\) \{ proOpen = false; \}/.test(rd('api/public.js')) && /Object\.assign\(\{ ok: true, proOpen \}, d\)/.test(rd('api/public.js')));
    ok('the footer link shows only while the section is open', /window\.CHPROOPEN \? `[^`]*href="#become-professional"/.test(rd('js/app.js')) && /window\.CHPROOPEN = j\.proOpen === true/.test(rd('js/site-config.js'))); }

  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
