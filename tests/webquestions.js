/* A webinar's custom questions (server/webquestions.js, server/webinar.js): what a mentor may ask, the eight answer types and
   their limits, answering with the registration, who sees the answers (the host mentor: names and answers, never a phone number
   or an e-mail address; the admin: everything), and that an approved webinar's questions are closed to the mentor. */
const path = require('path'), fs = require('fs'), ROOT = path.join(__dirname, '..');
process.chdir(ROOT);
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };
const id = n => String(n).repeat(8) + '-' + String(n).repeat(4) + '-4' + String(n).repeat(3) + '-8' + String(n).repeat(3) + '-' + String(n).repeat(12);
const ADM = id(9), MEN = id(1), MEN2 = id(2), S1 = id(3), S2 = id(4), S3 = id(5);
const PROF = { [ADM]: { role: 'admin', full_name: 'Boss', email: 'boss@x.com' }, [MEN]: { role: 'teacher', full_name: 'Asif Hossain', email: 'asif@x.com' }, [MEN2]: { role: 'teacher', full_name: 'Zara Mentor', email: 'zara@x.com' },
  [S1]: { role: 'student', full_name: 'Sadia', email: 's1@x.com' }, [S2]: { role: 'student', full_name: 'Sakib', email: 's2@x.com' }, [S3]: { role: 'student', full_name: 'Shuvo', email: 's3@x.com' } };
const ROWS = [];
const parse = p => { const [, qs] = p.split('?'); const o = []; (qs || '').split('&').forEach(x => { const i = x.indexOf('='); if (i > 0) o.push([decodeURIComponent(x.slice(0, i)), decodeURIComponent(x.slice(i + 1))]); }); return o; };
const match = (r, q) => q.every(([k, v]) => k === 'collection' ? v === 'eq.' + r.collection : k === 'id' ? v === 'eq.' + r.id : k.startsWith('data->>') ? String(r.data[k.slice(7)]) === v.slice(3) : true);
const sbPath = require.resolve(path.join(ROOT, 'api/_sb.js'));
require.cache[sbPath] = { id: sbPath, filename: sbPath, loaded: true, exports: {
  on: () => true,
  rest: async p => {
    if (p.startsWith('profiles?role=eq.teacher')) return Object.keys(PROF).filter(k => PROF[k].role === 'teacher').map(k => ({ id: k, full_name: PROF[k].full_name }));
    if (p.startsWith('profiles?')) { const uid = (/id=eq\.([^&]+)/.exec(p) || [])[1]; return PROF[uid] ? [PROF[uid]] : []; }
    if (p.startsWith('admin_records?')) { const q = parse(p); return ROWS.filter(r => match(r, q)).map(r => ({ id: r.id, data: JSON.parse(JSON.stringify(r.data)), version: r.version })); }
    return [];
  },
  write: async (m, p, body) => {
    if (m === 'POST' && ROWS.some(r => r.collection === body.collection && r.id === body.id)) return { ok: false, status: 409, rows: [] };
    if (m === 'POST') { ROWS.push({ collection: body.collection, id: body.id, data: body.data, version: 1 }); return { ok: true, status: 201, rows: [{ version: 1 }] }; }
    const q = parse(p), r = ROWS.find(x => match(x, q.filter(([k]) => k !== 'version'))); const vq = q.find(([k]) => k === 'version');
    if (!r || (vq && vq[1] !== 'eq.' + r.version)) return { ok: true, status: 200, rows: [] };
    r.data = body.data; r.version = body.version; return { ok: true, status: 200, rows: [{ version: r.version }] };
  },
} };
const MAILS = []; let MAILFAIL = null;
process.env.RESEND_API_KEY = 'test'; process.env.ADMIN_NOTIFY = 'boss@chaatro.com';
const tfPath = require.resolve(path.join(ROOT, 'api/_fetch.js'));
require.cache[tfPath] = { id: tfPath, filename: tfPath, loaded: true, exports: { timedFetch: async (u, o) => { const b = JSON.parse(o.body); if (MAILFAIL && MAILFAIL(b.to[0])) return { ok: false, status: 500, text: async () => 'no' }; MAILS.push({ to: b.to[0], subject: b.subject, html: b.html }); return { ok: true, text: async () => '' }; } } };
const WB = require(path.join(ROOT, 'server/webinar.js'));
const code = async f => { try { await f(); return 'OK'; } catch (e) { return e.code || String(e); } };
const user = uid => ({ id: uid, email: PROF[uid].email, name: PROF[uid].full_name, avatar: 'https://lh3.example/' + uid.slice(0, 2) + '.jpg' });
/* Dhaka date and time `mins` minutes from now */
const at = mins => { const d = new Date(Date.now() + mins * 60000 + 6 * 3600000); return { date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 16) }; };
const LINKV = 'https://meet.google.com/abc-defg-hij';
const PICV = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const card = o => Object.assign({ title: 'SSC Physics roadmap', desc: 'How to prepare', dur: 60, mentor: MEN, link: LINKV, mailMin: 60, thumb: PICV }, at(24 * 60), o || {});
const regs = () => ROWS.filter(r => r.collection === 'webinar_regs').map(r => r.data);
const rd0 = f => fs.readFileSync(path.join(ROOT, f), 'utf8');


const WQ = require(path.join(ROOT, 'server/webquestions.js'));
const ex = async f => { try { await f(); return null; } catch (e) { return e; } };
const Q = (text, type, more) => Object.assign({ text, type }, more || {});
(async () => {
  /* ---- the list of questions ---- */
  ok('no questions is fine', WQ.clean(undefined).length === 0 && WQ.clean([]).length === 0 && WQ.clean('').length === 0);
  ok('eight answer types', WQ.TYPES.join() === 'short,long,number,scale5,scale10,choice,multi,yesno');
  const all8 = WQ.clean([Q('Which class are you in?', 'choice', { options: ['Class 9', ' Class 10 ', 'Class 9', ''], required: true }), Q('Why do you want to join?', 'long'), Q('Your school', 'short', { required: true }), Q('How many hours do you study?', 'number'),
    Q('How confident are you in maths?', 'scale5'), Q('Rate your English', 'scale10'), Q('Which subjects?', 'multi', { options: ['Physics', 'Chemistry', 'Maths'] }), Q('Have you joined before?', 'yesno')]);
  ok('each question gets its own id; options are tidied and repeated ones dropped', all8.length === 8 && new Set(all8.map(q => q.id)).size === 8 && all8.every(q => /^q[0-9a-f]{6}$/.test(q.id)) && all8[0].options.join('|') === 'Class 9|Class 10' && all8[0].required === true && all8[1].required === false && !('options' in all8[1]), all8[0]);
  ok('an id that is already there is kept; a repeated or a strange one is replaced', (r => r[0].id === 'qabc123' && r[1].id !== 'qabc123' && /^q[0-9a-f]{6}$/.test(r[2].id))(WQ.clean([Q('First question', 'short', { id: 'qabc123' }), Q('Second question', 'short', { id: 'qabc123' }), Q('Third question', 'short', { id: '<script>' })])));
  let e = await ex(() => WQ.clean(Array.from({ length: 11 }, (x, i) => Q('Question number ' + i, 'short'))));
  ok('at most ten questions', e && e.code === 'BAD_QUESTIONS' && e.extra.why === 'count' && e.status === 400, e && e.extra);
  e = await ex(() => WQ.clean([Q('Good question', 'short'), Q('abc', 'short')]));
  ok('a question needs its text, and the error says which one', e && e.code === 'BAD_QUESTIONS' && e.extra.at === 1 && e.extra.why === 'text', e && e.extra);
  e = await ex(() => WQ.clean([Q('Good question', 'essay')]));
  ok('an unknown answer type is refused', e && e.extra.why === 'type');
  e = await ex(() => WQ.clean([Q('Pick one of these', 'choice', { options: ['Only one'] })]));
  ok('a choice needs at least two options', e && e.extra.why === 'options' && e.extra.at === 0);
  e = await ex(() => WQ.clean([Q('Pick one of these', 'multi', { options: Array.from({ length: 11 }, (x, i) => 'Option ' + i) })]));
  ok('…and at most ten', e && e.extra.why === 'options');
  ok('a list that is not a list is refused', (await ex(() => WQ.clean('hello'))).code === 'BAD_QUESTIONS' && (await ex(() => WQ.clean([null]))).code === 'BAD_QUESTIONS');
  ok('a question is cut at 200 letters and carries nothing else', (q => q.text.length === 200 && Object.keys(q).sort().join() === 'id,required,text,type')(WQ.clean([Object.assign(Q('x'.repeat(400), 'short'), { evil: '<b>', required: 'yes' })])[0]));

  /* ---- answers ---- */
  const [qc, ql, qs, qn, q5, q10, qm, qy] = all8;
  const good = { [qc.id]: 'Class 10', [ql.id]: 'I want to learn physics well.', [qs.id]: 'Dhaka College', [qn.id]: '৩.৫', [q5.id]: '4', [q10.id]: 10, [qm.id]: ['Maths', 'Physics'], [qy.id]: 'yes' };
  const a = WQ.answers(all8, good);
  ok('good answers are kept, numbers as numbers (Bangla digits too), several choices in the mentor\'s order', a[qc.id] === 'Class 10' && a[qn.id] === 3.5 && a[q5.id] === 4 && a[q10.id] === 10 && a[qm.id].join() === 'Physics,Maths' && a[qy.id] === 'yes' && a[qs.id] === 'Dhaka College', a);
  const bad = async (over, why, q) => { const x = await ex(() => WQ.answers(all8, Object.assign({}, good, over))); return !!x && x.code === 'BAD_ANSWER' && x.extra.why === why && x.extra.q === q.id && x.status === 400; };
  ok('a required question must be answered', await bad({ [qc.id]: '' }, 'required', qc) && await bad({ [qs.id]: '   ' }, 'required', qs));
  ok('a question that is not required may stay empty, and is then not saved', (x => !(ql.id in x) && !(qm.id in x) && !(qy.id in x))(WQ.answers(all8, Object.assign({}, good, { [ql.id]: '', [qm.id]: [], [qy.id]: undefined }))));
  ok('a short text: 20 words at most', await bad({ [qs.id]: Array(21).fill('word').join(' ') }, 'words', qs) && WQ.answers(all8, Object.assign({}, good, { [qs.id]: Array(20).fill('word').join(' ') }))[qs.id].split(' ').length === 20);
  ok('a long text: 100 words at most', await bad({ [ql.id]: Array(101).fill('word').join(' ') }, 'words', ql) && !!WQ.answers(all8, Object.assign({}, good, { [ql.id]: Array(100).fill('word').join(' ') }))[ql.id]);
  ok('a text may not be one endless word either', await bad({ [qs.id]: 'x'.repeat(201) }, 'words', qs));
  ok('a written answer may not carry a phone number', await bad({ [qs.id]: 'call me 01712345678' }, 'contact', qs) && await bad({ [ql.id]: 'my number is 017-1234 5678 ok' }, 'contact', ql) && await bad({ [qs.id]: '০১৭১২৩৪৫৬৭৮' }, 'contact', qs) && await bad({ [qs.id]: '+880 1712 345678' }, 'contact', qs));
  ok('…or an e-mail address', await bad({ [qs.id]: 'write to sadia@gmail.com' }, 'contact', qs));
  ok('…but a year or a roll number is fine', WQ.answers(all8, Object.assign({}, good, { [qs.id]: 'SSC 2027, roll 123456' }))[qs.id] === 'SSC 2027, roll 123456');
  ok('a number must be a number, and never as long as a phone number', await bad({ [qn.id]: 'five' }, 'number', qn) && await bad({ [qn.id]: '01712345678' }, 'number', qn) && await bad({ [qn.id]: '1e5' }, 'number', qn) && WQ.answers(all8, Object.assign({}, good, { [qn.id]: '1,200' }))[qn.id] === 1200 && WQ.answers(all8, Object.assign({}, good, { [qn.id]: 0 }))[qn.id] === 0);
  ok('a scale stays inside its range, whole numbers only', await bad({ [q5.id]: 6 }, 'scale', q5) && await bad({ [q5.id]: 0 }, 'scale', q5) && await bad({ [q10.id]: 11 }, 'scale', q10) && await bad({ [q5.id]: 2.5 }, 'scale', q5) && WQ.answers(all8, Object.assign({}, good, { [q10.id]: '৭' }))[q10.id] === 7);
  ok('a choice must be one of the options', await bad({ [qc.id]: 'Class 12' }, 'option', qc) && await bad({ [qc.id]: ['Class 9'] }, 'option', qc) && await bad({ [qm.id]: ['Maths', 'Biology'] }, 'option', qm) && await bad({ [qy.id]: 'maybe' }, 'option', qy));
  ok('an answer to a question that does not exist is dropped', !('qzzzzzz' in WQ.answers(all8, Object.assign({ qzzzzzz: 'hi', __proto__: { x: 1 } }, good))));
  ok('answers as plain words, in the questions\' order', WQ.show(all8, a).join('|') === 'Class 10|I want to learn physics well.|Dhaka College|3.5|4|10|Physics, Maths|Yes' && WQ.show(all8, {}).every(x => x === '') && WQ.show(all8, null).length === 8);

  /* ---- on a webinar ---- */
  const mine = [Q('Which class are you in?', 'choice', { options: ['Class 9', 'Class 10'], required: true }), Q('What do you want to learn?', 'short')];
  ok('a mentor\'s wrong question stops the webinar from being saved', (x => x && x.code === 'BAD_QUESTIONS' && x.extra.at === 0)(await ex(() => WB.hostSave(MEN, card({ questions: [Q('Pick', 'choice')] })))));
  const hw = await WB.hostSave(MEN, card({ questions: mine }));
  ok('a mentor creates a webinar with questions; it waits for approval', hw.status === 'pending' && hw.questions.length === 2 && hw.questions[0].options.length === 2 && hw.people.length === 0, hw);
  const ids = hw.questions.map(q => q.id);
  const hw2 = await WB.hostSave(MEN, card({ id: hw.id, thumb: undefined, questions: [Object.assign({}, hw.questions[1], { text: 'What do you most want to learn?' }), hw.questions[0], Q('Your school name', 'short')] }));
  ok('before approval the mentor can change, reorder and add questions; the ids stay', hw2.questions.length === 3 && hw2.questions[0].id === ids[1] && hw2.questions[0].text === 'What do you most want to learn?' && hw2.questions[1].id === ids[0], hw2.questions);
  ok('a form that sends no questions leaves them as they are', (await WB.hostSave(MEN, card({ id: hw.id, thumb: undefined }))).questions.length === 3);
  ok('…and an empty list removes them all', (await WB.hostSave(MEN, card({ id: hw.id, thumb: undefined, questions: [] }))).questions.length === 0);
  await WB.hostSave(MEN, card({ id: hw.id, thumb: undefined, questions: mine }));
  ok('the admin\'s list shows the waiting webinar with its questions', (r => r && r.status === 'pending' && r.questions.length === 2)((await WB.adminList()).rows.find(x => x.id === hw.id)));
  ok('not public yet: no page, no registering', (await WB.publicOne(hw.id.replace('wb_', ''))) === null && (await code(() => WB.register(user(S1), hw.id, { phone: '01712345678', district: 'Dhaka' }))) === 'NOT_FOUND');
  await WB.decide(hw.id, 'approve', '', ADM);
  ok('after approval the mentor cannot change the questions (or anything else)', (await code(() => WB.hostSave(MEN, card({ id: hw.id, thumb: undefined, questions: [] })))) === 'LOCKED');
  const pg = await WB.publicOne(hw.id.replace('wb_', '')), qq = pg.questions;
  ok('the webinar\'s page shows the questions to everyone', qq.length === 2 && qq[0].text === 'Which class are you in?' && qq[0].required === true && qq[0].options.join() === 'Class 9,Class 10' && qq[1].type === 'short');
  ok('…and so does the public list', (await WB.publicList()).webinars.find(x => x.id === hw.id).questions.length === 2);

  /* ---- registering ---- */
  const base = { name: 'Sadia Islam', phone: '01712345678', district: 'Dhaka' };
  e = await ex(() => WB.register(user(S1), hw.id, base));
  ok('registering without the required answer is refused, and nothing is saved', e && e.code === 'BAD_ANSWER' && e.extra.q === qq[0].id && e.extra.why === 'required' && regs().length === 0, e && e.extra);
  e = await ex(() => WB.register(user(S1), hw.id, Object.assign({ answers: { [qq[0].id]: 'Class 10', [qq[1].id]: 'phone me on 01812345678' } }, base)));
  ok('a phone number inside an answer is refused', e && e.code === 'BAD_ANSWER' && e.extra.why === 'contact' && regs().length === 0);
  const r1 = await WB.register(user(S1), hw.id, Object.assign({ answers: { [qq[0].id]: 'Class 10', [qq[1].id]: 'Vectors and motion' } }, base));
  ok('with good answers the registration is saved with them', r1.fresh === true && r1.answers[qq[0].id] === 'Class 10' && regs().length === 1 && regs()[0].answers[qq[1].id] === 'Vectors and motion' && regs()[0].phone === '01712345678', r1);
  await WB.register(user(S2), hw.id, { phone: '01812345678', district: 'Bogura', answers: { [qq[0].id]: 'Class 9' } });
  ok('a wrong phone number is still refused', (await code(() => WB.register(user(S3), hw.id, { name: 'Shuvo', phone: '123', district: 'Dhaka', answers: { [qq[0].id]: 'Class 9' } }))) === 'BAD_PHONE');
  ok('a registered person gets their own answers back, and can correct them', (await WB.mine(S1))[hw.id].answers[qq[1].id] === 'Vectors and motion' && (await WB.register(user(S1), hw.id, Object.assign({ answers: { [qq[0].id]: 'Class 9' } }, base))).fresh === false && regs().find(r => r.uid === S1).answers[qq[0].id] === 'Class 9' && !(qq[1].id in regs().find(r => r.uid === S1).answers));

  /* ---- who sees what ---- */
  const host = (await WB.hostList(MEN)).webinars.find(x => x.id === hw.id), hj = JSON.stringify(await WB.hostList(MEN));
  ok('the host mentor sees each name with the answers', host.people.length === 2 && host.people[0].name === 'Sadia Islam' && host.people[0].answers.join('|') === 'Class 9|' && host.people[1].name === 'Sakib' && host.people[1].answers[0] === 'Class 9' && host.names.join() === 'Sadia Islam,Sakib', host.people);
  ok('…and NEVER a phone number, an e-mail address, a district or an account id', !/01[3-9]\d{8}|@x\.com|Bogura|lh3\.example/.test(hj) && !hj.includes(S1) && !hj.includes(S2), hj.slice(0, 400));
  ok('another mentor sees none of it', !JSON.stringify(await WB.hostList(MEN2)).includes('Sadia'));
  const ar = await WB.adminRegs(hw.id);
  ok('the admin sees everything: phone, e-mail, district and the answers, with the questions', ar.questions.length === 2 && ar.regs.length === 2 && ar.regs[0].phone === '01712345678' && ar.regs[0].email === 's1@x.com' && ar.regs[0].answers[0] === 'Class 9' && ar.regs[1].district === 'Bogura');

  /* ---- the admin can still change them ---- */
  const cur = (await WB.adminList()).rows.find(x => x.id === hw.id);
  const sv = await WB.save({ id: hw.id, title: cur.title, desc: cur.desc, date: cur.date, time: cur.time, dur: cur.dur, mentor: MEN, link: cur.link, mailMin: cur.mailMin, status: 'open', questions: [cur.questions[0]] }, ADM);
  ok('an admin can delete a question after approval', sv.questions.length === 1 && sv.questions[0].id === qq[0].id);
  ok('…the answers to the question that stays are still there', (await WB.adminRegs(hw.id)).regs[1].answers.join() === 'Class 9');
  ok('an admin save that sends no questions keeps them', (await WB.save({ id: hw.id, title: cur.title, date: cur.date, time: cur.time, dur: cur.dur, mentor: MEN, link: cur.link, status: 'open' }, ADM)).questions.length === 1);
  ok('a webinar without questions registers as before', (await (async () => { const w = await WB.save(card({ title: 'No questions here' }, at(30 * 60)), ADM); const r = await WB.register(user(S3), w.id, { name: 'Shuvo', phone: '01912345678', district: 'Sylhet' }); return w.questions.length === 0 && r.fresh === true && Object.keys(r.answers).length === 0; })()));

  /* ---- the requests carry the place of the mistake ---- */
  ok('the mentor\'s and the registering request pass on which question is wrong', (rd0('api/me.js').match(/e\.extra \|\| \{\}/g) || []).length >= 3 && /e\.extra \|\| \{\}/.test(rd0('server/admin/webinars.js')));
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
