/* Builds supabase/staging-demo-test.sql: a compact, complete set of test data for the STAGING project only.
   Run:  node tools/make-staging-test.js [YYYY-MM-DD]      (the date the data is built around; today in Bangladesh when left out)
   10 mentors, 20 courses (one of them a second section), 50 students in every payment state, mentor applications, live classes on every day,
   20 free intro classes, webinars, affiliates and a manager, professionals, institutions, coupons, bundles, tickets, blogs, notices.
   Everything is invented. Records are checked against the shapes the admin panel enforces (api/admin/_collections.js). */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const { check, has } = require(path.join(ROOT, 'api/admin/_collections.js'));
const TODAY = /^\d{4}-\d{2}-\d{2}$/.test(process.argv[2] || '') ? process.argv[2] : new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
const SITE = 'https://staging.chaatro.com';
const q = s => s === null ? 'null' : "'" + String(s).replace(/'/g, "''") + "'", J = o => q(JSON.stringify(o)) + '::jsonb';
const pad = (n, w = 2) => String(n).padStart(w, '0');
const day = n => { const x = new Date(TODAY + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const months = (d, n) => { const [y, m, dd] = d.split('-').map(Number), last = new Date(Date.UTC(y, m + n, 0)).getUTCDate(); return new Date(Date.UTC(y, m - 1 + n, Math.min(dd, last))).toISOString().slice(0, 10); };
const at = (n, hm) => day(n) + 'T' + (hm || '10:00') + ':00.000Z';
const uid = (p, n) => p + pad(n, 4) + '-0000-4000-8000-' + pad(n, 12);
const M = i => uid('da1a', i), S = i => uid('da2a', i), AP = i => uid('da3a', i), VI = i => uid('da4a', i), AF = i => uid('da5a', i), PR = i => uid('da6a', i);
const mail = (k, i) => `${k}${pad(i)}@seed.chaatro.test`;
const two = (bn, en) => ({ bn, en });

/* ---------- records ---------- */
const recs = [], ids = {};
const put = (coll, id, data) => {
  if (has(coll)) { const r = check(coll, data); if (!r.ok) throw new Error('shape refused: ' + coll + ' ' + id + ' at ' + r.field); data = r.data; }
  recs.push(`(${q(coll)}, ${q(id)}, ${J(data)})`); (ids[coll] = ids[coll] || []).push(id);
};

/* ---------- people ---------- */
const MEN = [['Rafiqul Hasan', 'hmath', 'ssc', 1], ['Nusrat Sultana', 'english', 'hsc', 2], ['Tanvir Mahmud', 'ict', 'hsc', 3], ['Sharmin Nahar', 'biology', 'medical', 4], ['Mahmudul Karim', 'math', 'cadet', 5],
  ['Farhana Akter', 'physics', 'du', 6], ['Imran Hossain', 'gk', 'cadet', 7], ['Sadia Afrin', 'chemistry', 'medical', 8], ['Jahidul Islam', 'physics', 'buet', 9], ['Mehjabin Rahman', 'bangla', 'ssc', 10]];
const APPS = [['Kamrul Hasan', 'pending'], ['Sumaiya Jannat', 'pending'], ['Delwar Hossain', 'pending'], ['Puja Rani Das', 'pending'], ['Asif Iqbal', 'pending'], ['Tasfia Noor', 'pending'], ['Raihan Kabir', 'pending'], ['Moushumi Akter', 'rejected'], ['Faisal Ahmed', 'rejected'], ['Sanjida Yeasmin', 'rejected']];
const VIS = ['Shakil Mahmud', 'Rabeya Basri', 'Tuhin Sarkar', 'Nasima Begum'];
const AFF = ['Habibur Rahman', 'Jui Akter', 'Ovik Roy', 'Shamim Reza', 'Rokeya Begum', 'Biplob Saha'];
const PRO = [['Dr. Ayesha Siddiqua', 'doctor'], ['Mahfuz Anam Khan', 'digital-marketing'], ['Tania Hoque', 'psychologist'], ['Engr. Sohel Rana', 'engineer'], ['Adv. Kaniz Fatema', 'lawyer'], ['Rubel Mia', 'design']];
const F = ['Arif', 'Mitu', 'Sabbir', 'Nadia', 'Rifat', 'Tasnim', 'Shuvo', 'Oyshi', 'Hasan', 'Mim', 'Rakib', 'Jarin', 'Sajid', 'Tanha', 'Fahim', 'Samia', 'Naeem', 'Labiba', 'Zubair', 'Ruhi', 'Adnan', 'Maisha', 'Tamim', 'Sumi', 'Imtiaz'], LN = ['Islam', 'Ahmed', 'Rahman', 'Hossain', 'Khan', 'Chowdhury', 'Sarker'];
const STU = Array.from({ length: 50 }, (_, i) => F[i % 25] + ' ' + LN[(i * 3 + Math.floor(i / 25)) % 7]);
const DIS = ['Dhaka', 'Chattogram', 'Rajshahi', 'Khulna', 'Sylhet', 'Barishal', 'Cumilla', 'Mymensingh', 'Rangpur', 'Bogura'];
const INS = ['Bangladesh University of Engineering and Technology', 'University of Dhaka', 'Jahangirnagar University', 'Dhaka Medical College', 'Rajshahi University'];
const DEP = ['Mathematics', 'English', 'Computer Science and Engineering', 'Medicine', 'Physics'];
const SUB = { bangla: ['বাংলা', 'Bangla'], english: ['ইংরেজি', 'English'], math: ['গণিত', 'Math'], hmath: ['উচ্চতর গণিত', 'Higher Math'], physics: ['পদার্থবিজ্ঞান', 'Physics'], chemistry: ['রসায়ন', 'Chemistry'], biology: ['জীববিজ্ঞান', 'Biology'], ict: ['আইসিটি', 'ICT'], gk: ['সাধারণ জ্ঞান', 'General Knowledge'] };
const PRG = { cadet: ['ক্যাডেট কলেজ ভর্তি', 'Cadet Admission'], ssc: ['এসএসসি', 'SSC'], hsc: ['এইচএসসি', 'HSC'], du: ['ঢাবি ভর্তি', 'DU Admission'], buet: ['বুয়েট ভর্তি', 'BUET Admission'], medical: ['মেডিকেল ভর্তি', 'Medical Admission'] };
const mPhone = i => '0171200' + pad(i * 91, 4), sPhone = i => '0182100' + pad(i * 37, 4);
const acc = [];
MEN.forEach((m, i) => acc.push([M(i + 1), m[0], mail('mentor', i + 1), mPhone(i + 1), 60])); STU.forEach((n, i) => acc.push([S(i + 1), n, mail('student', i + 1), sPhone(i + 1), 70]));
APPS.forEach((a, i) => acc.push([AP(i + 1), a[0], mail('applicant', i + 1), '', 8])); VIS.forEach((n, i) => acc.push([VI(i + 1), n, mail('visitor', i + 1), '', 4]));
AFF.forEach((n, i) => acc.push([AF(i + 1), n, mail('partner', i + 1), '0161300' + pad(i * 53 + 11, 4), 45])); PRO.forEach((p, i) => acc.push([PR(i + 1), p[0], mail('professional', i + 1), '0151400' + pad(i * 47 + 13, 4), 20]));

/* ---------- 20 courses ----------
   1-10: a class EVERY day, one mentor each, spread from 9:00 to 22:30, so a class is open at almost any hour of the day.
   11-19: two or three days a week, running for a while, with instalment students. 20: a second section of course 11. */
const DAYS = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'], TM = ['09:00', '10:30', '12:00', '13:30', '15:00', '16:30', '18:00', '19:30', '21:00', '22:30'];
const t12 = t => { const h = +t.slice(0, 2); return (h % 12 || 12) + t.slice(2) + (h < 12 ? ' AM' : ' PM'); };
const C = [];
const course = (n, mi, subj, prog, fmt, days, tm, start, mo, base, o) => {
  const slots = {}; days.forEach(d => { slots[d] = tm; });
  const full = base * mo, per = Math.round(base * 1.1 / 10) * 10, plan = [{ key: 'full', m: 0, actual: Math.round(full * 1.25 / 10) * 10, disc: full }, { key: 'month', m: 1, actual: Math.round(per * 1.25 / 10) * 10, disc: per }];
  if (mo >= 6) plan.push({ key: 'm3', m: 3, actual: Math.round(per * 3.2 / 10) * 10, disc: Math.round(per * 2.8 / 10) * 10 });
  const s = SUB[subj], p = PRG[prog], c = Object.assign({ id: `dx-${subj}-${pad(n)}`, state: 'live', pid: 3000 + n, program: prog, subject: subj, kind: n % 5 === 0 ? 'crash' : 'regular', medium: 'bangla', teacher: M(mi), base, months: mo, cpw: days.length, weeks: mo * 4 + 1, start,
    seats: fmt === 'one' ? 1 : 7, formats: [fmt], rating: 0, reviews: 0, enrolled: 0, featured: n % 4 === 1, thumb: '', days, slots, dur: 60, time: two(t12(tm), t12(tm)), title: two(`${s[0]} — ${p[0]}`, `${s[1]} — ${p[1]}`),
    short: two(`${p[0]}-এর জন্য ${s[0]} লাইভ কোর্স। নিয়মিত পরীক্ষা, নোট আর গ্রুপ মেসেজে প্রশ্নের উত্তর। (টেস্ট ডেটা)`, `A live ${s[1]} course for ${p[1]} with regular tests, notes and a group chat for questions. (Test data)`),
    plans: { [fmt]: plan }, topics: [{ t: 'Chapter 1', subs: ['Basic ideas', 'Worked examples'] }, { t: 'Chapter 2', subs: ['Practice set', 'Chapter test'] }] }, o || {});
  C.push(c); return c;
};
MEN.forEach((m, i) => course(i + 1, i + 1, m[1], m[2], i === 3 || i === 8 ? 'one' : 'group', DAYS.slice(), TM[i], day(-5), 3, 1200 + i * 100));
const SECOND = [['math', 'ssc'], ['english', 'cadet'], ['ict', 'ssc'], ['chemistry', 'hsc'], ['gk', 'du'], ['hmath', 'buet'], ['bangla', 'cadet'], ['biology', 'hsc'], ['physics', 'hsc']];
SECOND.forEach(([s, p], i) => { const n = i + 11, d0 = i % 7; course(n, i + 1, s, p, i === 6 ? 'one' : 'group', [0, 2, 4].slice(0, i % 2 ? 2 : 3).map(k => DAYS[(d0 + k) % 7]), TM[(i + 5) % 10], day(-68 - i), i % 3 === 0 ? 6 : 4, 900 + i * 100); });
{ const p = C[10], d = p.days.map(x => DAYS[(DAYS.indexOf(x) + 1) % 7]), sl = {}; d.forEach(x => { sl[x] = TM[8]; }); C.push(Object.assign({}, p, { id: p.id + '_s2', parent: p.id, secNo: 2, pid: 3020, days: d, slots: sl, time: two(t12(TM[8]), t12(TM[8])), start: day(-10), featured: false })); }
/* class link: courses 1-14 use the on-site classroom, 15-17 a (not working) Meet link, 18-19 have none yet */
const linkOf = (c, i) => i < 14 || i === 19 ? `${SITE}/classroom?c=${c.id}` : i < 17 ? `https://meet.google.com/demo-class-${i + 1}` : null;

/* ---------- payments: every state ---------- */
const orders = [], notes = {}, flags = []; let on = 0; const enrolled = {};
const order = (s, ci, plan, amount, status, when, x) => {
  on++; const c = C[ci], txn = 'DEMOTXN' + pad(on, 5), o = Object.assign({ txn, s, cid: c.id, amount, status, when, product: c.title.en }, x || {}); orders.push(o); if (status === 'SUCCESS') (enrolled[c.id] = enrolled[c.id] || new Set()).add(s);
  o.sql = `(${q('DEMO-' + pad(on, 5))}, ${q(txn)}, ${q(S(s))}, ${q(c.id)}, ${q(plan === 'full' ? 'course' : 'sub')}, ${q(plan)}, ${q(c.formats[0])}, ${q(STU[s - 1])}, ${q(sPhone(s))}, ${q(mail('student', s))}, ${q(c.title.en)}, ${amount}, ${q(status)}, true, ${q(when + 'T05:00:00Z')}, ${o.refund || 0}, ${o.refund ? q(when + 'T12:00:00Z') : 'null'}, ${o.refund ? q('Asked for a refund (demo)') : 'null'}, ${o.refund ? q('RF-' + pad(on, 4)) : 'null'})`;
  return o;
};
const P = (ci, key) => C[ci].plans[C[ci].formats[0]].find(p => p.key === key);
const note = (s, t) => { notes[s] = notes[s] ? notes[s] + ' ' + t : t; };
let s = 0;
/* 1-26: in the daily courses (three in each group, so there are free seats to buy); course 4 is a taken 1-to-1, course 9 an empty one */
[0, 1, 2, 4, 5, 6, 7, 9].forEach((ci, k) => { for (let j = 0; j < 3; j++) { s++; if (j === 1) { order(s, ci, 'month', P(ci, 'month').disc, 'SUCCESS', day(-6)); note(s, 'Monthly plan, first instalment paid.'); } else { order(s, ci, 'full', P(ci, 'full').disc, 'SUCCESS', day(-7 - k)); note(s, 'Paid in full; has a class every day.'); } } });
s++; order(s, 3, 'full', P(3, 'full').disc, 'SUCCESS', day(-8)); note(s, '1-to-1 student.'); s++; order(s, 16, 'full', P(16, 'full').disc, 'SUCCESS', day(-66)); note(s, '1-to-1 student, long-running course.');
/* 27-40: instalment students in the running courses */
const inst = (kind, ci, n, late, x) => { s++; const key = kind === 'quarter' ? 'm3' : 'month', p = P(ci, key), step = p.m, first = day(0) && months(day(-(late || 0)), -(n - (kind === 'ontime' || kind === 'quarter' ? 1 : 0)) * step); for (let i = 0; i < n; i++) order(s, ci, key, p.disc, 'SUCCESS', months(first, i * step));
  if (x) flags.push(Object.assign({ id: S(s) + '__' + C[ci].id, name: STU[s - 1], course: C[ci].title.en, blocked: false, note: '', uid: S(s), cid: C[ci].id, at: TODAY }, x)); return s; };
note(inst('ontime', 10, 2, 5), 'Monthly, on time.'); note(inst('ontime', 11, 2, 12), 'Monthly, on time.'); note(inst('ontime', 12, 3, 24), 'Monthly, next instalment due within a week.'); note(inst('quarter', 13, 1, 20), 'Pays every three months.'); note(inst('ontime', 14, 2, 25), 'Monthly, instalment due soon.');
note(inst('overdue', 10, 2, 3), 'OVERDUE 3 days: the class is closed.'); note(inst('overdue', 11, 1, 10), 'OVERDUE 10 days: the class is closed.'); note(inst('overdue', 15, 2, 6), 'OVERDUE: the class is closed.');
note(inst('overdue', 12, 2, 2, { graceTo: day(4), note: 'Asked for a few more days.' }), 'Overdue, but given extra days by the admin.'); note(inst('overdue', 13, 1, 2, { waived: 1, note: 'One instalment forgiven.' }), 'One instalment forgiven.'); note(inst('ontime', 15, 2, 8, { blocked: true, note: 'Closed by hand: payment dispute.' }), 'Course closed by hand.');
note(inst('done', 17, 4, 0), 'All instalments paid.'); note(inst('ontime', 18, 2, 9), 'Monthly, on time.');
s++; order(s, 19, 'full', P(19, 'full').disc, 'SUCCESS', day(-12)); order(s, 1, 'full', P(1, 'full').disc, 'SUCCESS', day(-7)); note(s, 'Two courses: one is Section 2.');
/* 41-47: payments that did not end in an enrolment */
[['PENDING', 'Payment never finished.'], ['PENDING', 'Payment never finished.'], ['FAILED', 'Payment failed.'], ['CANCEL', 'Cancelled at the gateway.'], ['UNKNOWN', 'Gateway gave no clear answer.']].forEach(([st, t], i) => { s++; order(s, i, 'full', P(i, 'full').disc, st, day(-1 - i)); note(s, t); });
s++; order(s, 2, 'full', P(2, 'full').disc, 'REFUNDED', day(-9), { refund: P(2, 'full').disc }); note(s, 'Full refund.');
s++; { const f = P(5, 'full').disc; order(s, 5, 'full', f, 'SUCCESS', day(-10), { refund: Math.round(f * 0.3) }); note(s, 'Part refund (30%), still enrolled.'); }
/* 48-50: never bought anything */
[48, 49, 50].forEach(n => note(n, n === 50 ? 'Blocked account, no course.' : 'Signed up, no course yet.'));
C.forEach((c, i) => { c.enrolled = enrolled[c.id] ? enrolled[c.id].size : 0; c.reviews = c.enrolled && i % 3 !== 2 ? c.enrolled : 0; c.rating = c.reviews ? 4.4 + (i % 5) / 10 : 0; put('courses', c.id, c); });
flags.forEach(f => put('sub_flags', f.id, f));
STU.forEach((n, i) => put('student_notes', S(i + 1), { id: S(i + 1), name: n, note: 'Demo: ' + notes[i + 1], blocked: i === 49 }));

/* ---------- mentors ---------- */
MEN.forEach((m, i) => { const id = M(i + 1), sb = SUB[m[1]], h = 'https://www.';
  put('teacher_web', id, { id, tagline: `${sb[1]} mentor for ${PRG[m[2]][1]}`, edu: [{ t: DEP[i % 5], o: INS[i % 5], y: '4th year', d: 'Running' }, { t: 'HSC', o: 'Dhaka College', y: '2020', d: 'GPA 5.00' }], work: [{ t: 'Teacher', o: 'Local coaching centre', y: '2021-now', d: 'Batch and 1-to-1 classes' }], teach: [{ t: sb[1], o: 'Online', y: (i % 5 + 2) + ' years', d: '100+ students' }],
    certs: [{ t: 'Teaching skills workshop', o: 'Demo Institute', y: '2024' }], co: ['Debate club'], interests: ['Teaching', 'Reading'], hobbies: ['Cricket', 'Travel'], special: ['Chapter tests', 'Question bank practice'], social: i === 9 ? {} : { facebook: h + 'facebook.com/chaatro.demo.mentor' + (i + 1), linkedin: h + 'linkedin.com/in/chaatro-demo-mentor-' + (i + 1) } });
  put('teacher_content', id, { id, intro: 'https://drive.google.com/file/d/demo-intro-' + (i + 1) + '/view', courses: C.filter(c => c.teacher === id && !c.parent).map(c => ({ cid: c.id, url: 'https://drive.google.com/file/d/demo-' + c.id + '/view' })), submitted: true, submittedAt: day(-40) });
  put('teacher_flags', id, { id, name: m[0], share: i === 0 ? 10 : i === 1 ? 25 : null, banned: false, note: i === 0 ? 'Own share 10%: shows the Flagship Mentor tag' : i === 1 ? 'Own company share 25%' : '', phone: mPhone(i + 1) });
  put('teacher_payouts', id, { id, tid: id, method: i % 2 ? 'mobile' : 'bank', accName: m[0], accNo: i % 2 ? '' : '000000' + pad(i + 1, 4), bankName: i % 2 ? '' : 'Demo Bank', branch: i % 2 ? '' : 'Dhanmondi', routing: '', walletType: i % 2 ? 'bkash' : '', walletNo: i % 2 ? mPhone(i + 1) : '' }); });
[['dxg-pct', { name: 'Demo: 20% to company', kind: 'pct', pct: 20 }, [3]], ['dxg-tier', { name: 'Demo: 40% first, then 30%', kind: 'tier', first: 40, next: 30 }, [4, 5]], ['dxg-amt', { name: 'Demo: company keeps 150', kind: 'amt', amt: 150 }, [6]], ['dxg-tfix', { name: 'Demo: mentor gets fixed 800', kind: 'tfix', tfix: 800 }, [7]], ['dxg-stu', { name: 'Demo: by student 60% then 85%', kind: 'stu', fMode: 'pct', fVal: 60, nMode: 'pct', nVal: 85 }, [8]]].forEach(([id, d, m]) => put('teacher_groups', id, Object.assign({ id }, d, { members: m.map(M) })));
[1, 2, 3].forEach(i => put('payout_requests', 'dxpr-' + i, { id: 'dxpr-' + i, tid: M(i), name: MEN[i - 1][0], amount: 500 * i, note: 'Monthly payout', status: i === 3 ? 'rejected' : 'pending', ref: '', date: day(-i), decidedAt: i === 3 ? day(-1) : '' }));
[1, 2, 5].forEach((i, n) => put('payouts', 'dxpo-' + (n + 1), { id: 'dxpo-' + (n + 1), tid: M(i), name: MEN[i - 1][0], amount: 400 + n * 100, method: n % 2 ? 'bKash' : 'Bank transfer', ref: 'TRXDEMO' + (n + 1), date: day(-15 - n), note: 'Demo payout', voided: n === 2, voidReason: n === 2 ? 'Entered twice by mistake' : '' }));
/* courses waiting for the admin, sent back, or still a draft */
[['review', 1, 'chemistry', 'ssc'], ['review', 5, 'english', 'hsc'], ['review', 8, 'math', 'buet'], ['draft', 2, 'gk', 'ssc'], ['rejected', 6, 'ict', 'du']].forEach(([st, mi, sb, pg], n) => { const id = 'dxr-' + (n + 1), days = ['sat', 'mon'];
  put('course_requests', id, { id, tid: M(mi), title: `${SUB[sb][1]} for ${PRG[pg][1]} (new)`, program: pg, subject: sb, kind: 'regular', medium: 'bangla', weeks: 12, cpw: 2, days, slots: { sat: '20:00', mon: '20:00' }, dur: 60, time: '8:00 PM', formats: [n % 2 ? 'one' : 'group'], desc: 'A new live course with two classes a week, weekly tests and notes. This text is test data so the approval page has something to show in the description box.', video: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'.replace('dQw4w9WgXcQ', 'aaaaaaaaaaa'), plans: { [n % 2 ? 'one' : 'group']: [{ key: 'full', m: 0, actual: 4500, disc: 3600 }, { key: 'month', m: 1, actual: 1600, disc: 1300 }] }, topics: [{ t: 'Chapter 1', subs: ['Part A', 'Part B'] }], start: day(14), date: day(-n), status: st, reason: st === 'rejected' ? 'Please add a longer description and a clearer title.' : '' }); });

/* ---------- 20 free intro classes ---------- */
const bookable = [1, 2, 3, 5, 6, 8, 10], dow = d => new Date(d + 'T00:00:00Z').getUTCDay();
bookable.forEach(i => put('demo_settings', M(i), { id: M(i), on: true, link: 'https://meet.google.com/demo-intro-' + pad(i), slots: [0, 2, 4, 6].map((d, k) => ({ id: 'dm' + i + 'x' + k, day: (d + i) % 7, time: k % 2 ? '20:15' : '17:15', mins: k % 2 ? 30 : 15 })) }));
const DM = [];
const demo = (st, n, x) => { const k = DM.length, mi = bookable[k % 7], set = [0, 2, 4, 6].map((d, j) => ({ d: (d + mi) % 7, t: j % 2 ? '20:15' : '17:15', m: j % 2 ? 30 : 15 })); let off = n, sl; const step = n < 0 ? -1 : 1; for (;;) { sl = set.find(y => y.d === dow(day(off))); if (sl) break; off += step; }
  const c = C.find(y => y.teacher === M(mi)), si = 50 - k, ap = at(off, '14:00'); DM.push(1); put('demo_bookings', 'dmde' + pad(k + 1, 10), Object.assign({ id: 'dmde' + pad(k + 1, 10), tid: M(mi), tname: MEN[mi - 1][0], temail: mail('mentor', mi), sid: S(si), sname: STU[si - 1], semail: mail('student', si), phone: sPhone(si), cid: c.id, ctitle: c.title, date: day(off), time: sl.t, mins: sl.m, status: 'booked', by: '', why: '', tj: null, sj: null, rem: true, created: at(Math.min(-1, off - 3)) }, x ? x(ap) : {})); };
for (let i = 1; i <= 8; i++) demo('upcoming', i <= 6 ? i : i - 5);
for (let i = 1; i <= 6; i++) demo('done', -i, a => ({ tj: a, sj: a }));
[-2, -4].forEach(n => demo('mentor absent', n, a => ({ sj: a }))); [-3].forEach(n => demo('student absent', n, a => ({ tj: a }))); demo('nobody', -5);
demo('cancelled', 3, () => ({ status: 'cancelled', by: 'student' })); demo('cancelled', 5, () => ({ status: 'cancelled', by: 'mentor' }));

/* ---------- webinars ---------- */
const COV = JSON.parse(fs.readFileSync(path.join(__dirname, 'demo-webinar-covers.json'), 'utf8'));
const hash = v => { let h = 5381; for (let i = 0; i < v.length; i++) h = ((h << 5) + h + v.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
[['Cadet College Admission: how to start', 5, 3, '20:00', 'open', 12], ['SSC Physics in one evening', 9, 6, '19:00', 'open', 5], ['Medical admission: a six-month plan', 8, 10, '21:00', 'closed', 8], ['HSC ICT: common mistakes', 3, 8, '18:00', 'pending', 0], ['English speaking for beginners', 2, 12, '20:30', 'rejected', 0], ['DU admission question patterns', 6, -4, '20:00', 'open', 15], ['Bangla grammar crash class', 10, 5, '17:00', 'cancelled', 3]].forEach(([title, mi, off, time, status, regs], n) => {
  const id = 'wb_de' + pad(n + 1, 8), cov = COV[n % 3], past = off < 0;
  put('webinars', id, { id, title, desc: 'A free live session with time for questions. (Test data)', date: day(off), time, dur: 60, mentor: M(mi), mentorName: MEN[mi - 1][0], link: 'https://meet.google.com/demo-webinar-' + (n + 1), mailMin: 60, status, reason: status === 'rejected' ? 'Please use a clearer thumbnail.' : '', thumbV: hash(cov), hostMailed: past ? at(off) : '', created: at(-8), by: M(mi), byMentor: n % 2 === 1 || status === 'rejected' });
  put('webinar_thumbs', id, { id, thumb: cov });
  for (let k = 0; k < regs; k++) { const si = (n * 7 + k) % 50 + 1; put('webinar_regs', id + '_' + S(si), { id: id + '_' + S(si), wid: id, uid: S(si), name: STU[si - 1], email: mail('student', si), phone: sPhone(si), district: DIS[k % 10], avatar: '', at: at(-6), mailed: past ? at(off) : '' }); }
});

/* ---------- affiliates: 1 is a manager, 2-3 its partners, 4-5 waiting, 6 rejected ---------- */
const CODE = ['DEMAAAA', 'DEMBBBB', 'DEMCCCC'];
AFF.forEach((n, i) => { const st = i < 3 ? 'approved' : i < 5 ? 'pending' : 'rejected';
  put('affiliates', AF(i + 1), Object.assign({ id: AF(i + 1), ref: 'CHT-A-9000' + (i + 1), name: n, email: mail('partner', i + 1), phone: '0161300' + pad(i * 53 + 11, 4), area: DIS[i], payMethod: ['bkash', 'nagad', 'bank'][i % 3], payNumber: '0161300' + pad(i * 53 + 11, 4), nid: '000000000' + (i + 1), avatar: '', files: [], status: st, reason: st === 'rejected' ? 'The NID picture could not be read.' : '', code: CODE[i] || '', rate: i === 1 ? 8 : null, created: at(-40 + i), decidedAt: st === 'pending' ? '' : at(-38 + i), decidedBy: '', mgr: i === 1 || i === 2 || i === 3 ? AF(1) : '', mgrAt: i === 1 || i === 2 || i === 3 ? at(-37) : '' }, i === 0 ? { manager: true, mcode: 'MGDEMAAA', mrate: null, promotedAt: at(-37) } : {})); });
[140, 62, 18].forEach((n, i) => put('affiliate_visits', AF(i + 1), { id: AF(i + 1), n }));
const sum = {}, msum = [0];
[[1, 1], [2, 1], [3, 1], [48, 1], [4, 2], [5, 2], [6, 2], [7, 2], [49, 2], [8, 3], [9, 3]].forEach(([si, a]) => {
  put('affiliate_students', S(si), { id: S(si), aff: AF(a), code: CODE[a - 1], name: STU[si - 1], at: at(-15) });
  const o = orders.find(x => x.s === si && x.status === 'SUCCESS'); if (!o) return;
  const rate = a === 2 ? 8 : 5, com = Math.round(o.amount * rate) / 100, id = 'earn_' + o.txn; sum[a] = (sum[a] || 0) + com;
  put('affiliate_earnings', id, { id, txn: o.txn, aff: AF(a), sid: S(si), sname: STU[si - 1], product: o.product, cid: o.cid, amount: o.amount, rate, commission: com, refunded: 0, at: o.when + 'T05:00:00.000Z' });
  if (a > 1) { const mc = Math.round(o.amount * 2.5) / 100; msum[0] += mc; put('affiliate_mgr_earnings', 'm' + id, { id: 'm' + id, txn: o.txn, mgr: AF(1), aff: AF(a), affName: AFF[a - 1], product: o.product, amount: o.amount, rate: 2.5, commission: mc, refunded: 0, at: o.when + 'T05:00:00.000Z' }); }
});
[[1, 'paid', 200], [2, 'pending', 300], [3, 'rejected', 200]].forEach(([a, status, amount], n) => put('affiliate_payouts', 'po_de' + pad(n + 1, 10), { id: 'po_de' + pad(n + 1, 10), aff: AF(a), name: AFF[a - 1], code: CODE[a - 1], amount, payMethod: 'bkash', payNumber: '01613000011', month: day(-2).slice(0, 7), status, at: at(-3), decidedAt: status === 'pending' ? '' : at(-2), decidedBy: '', ref: status === 'paid' ? 'BKDEMO01' : '', reason: status === 'rejected' ? 'Wrong wallet number.' : '' }));
put('affiliate_mgr_payouts', 'mpo_de0000000001', { id: 'mpo_de0000000001', mgr: AF(1), name: AFF[0], amount: 100, payMethod: 'bkash', payNumber: '01613000011', status: 'paid', at: at(-2), decidedAt: at(-2), decidedBy: '', ref: 'BKDEMO02' });

/* ---------- professionals ---------- */
put('pro_settings', 'main', { id: 'main', on: true, share: 40, refund: { fullHours: 48, fullPct: 100, midHours: 24, midPct: 90, latePct: 70 }, professions: [] });
PRO.forEach(([n, p], i) => { const st = i < 2 ? 'approved' : i < 5 ? 'pending' : 'rejected'; put('professionals', PR(i + 1), { id: PR(i + 1), ref: 'CHT-P-9000' + (i + 1), name: n, email: mail('professional', i + 1), phone: '0151400' + pad(i * 47 + 13, 4), district: DIS[i], profession: p, specialty: ['Child health', 'Facebook and Google ads', 'Exam stress counselling', 'Civil structure design', 'Family law', 'Logo and brand design'][i], licence: ['doctor', 'psychologist', 'lawyer'].includes(p) ? 'DEMO-000' + (i + 1) : '', years: 3 + i, bio: 'An invented professional for testing the application, approval and profile pages.', avatar: '', files: [], status: st, reason: st === 'rejected' ? 'Please send clearer certificates.' : '', share: null, created: at(-12 + i), decidedAt: st === 'pending' ? '' : at(-6), decidedBy: '' }); });

/* ---------- money helpers, support, content ---------- */
const coup = (code, o) => put('coupons', code, Object.assign({ id: code, code, type: 'pct', v: 10, scope: '', by: 'admin', active: true, uses: 0, limit: 500, expiry: day(120), status: 'approved' }, o));
coup('TESTFREE', { v: 100 }); coup('DEMO20', { v: 20 }); coup('DEMO300', { type: 'flat', v: 300, scope: C[0].id }); coup('DEMOOLD', { expiry: day(-3) }); coup('DEMOWAIT', { scope: 't:' + M(2), by: M(2), status: 'pending' }); coup('DEMOBUNDLE', { v: 15, scope: 'bundles' });
put('bundles', 'dxb-1', { id: 'dxb-1', courses: [C[4].id, C[6].id], disc: 15, active: true, by: 'super', title: two('ক্যাডেট প্রস্তুতি বান্ডেল', 'Cadet preparation bundle'), desc: two('গণিত ও সাধারণ জ্ঞান একসাথে।', 'Math and General Knowledge together.') });
put('bundles', 'dxb-2', { id: 'dxb-2', courses: [C[1].id, C[2].id], disc: 20, active: true, by: 'super', title: two('এইচএসসি বান্ডেল', 'HSC bundle'), desc: two('ইংরেজি ও আইসিটি।', 'English and ICT.') });
[['student', 1, 'Payment', 'open'], ['student', 33, 'Payment', 'open'], ['student', 5, 'Class', 'progress'], ['mentor', 2, 'Technical', 'open'], ['mentor', 7, 'Payment', 'closed']].forEach(([k, i, cat, status], n) => { const t = k === 'mentor', id = 'dxtk' + (n + 1); put('support_tickets', id, { id, tid: t ? M(i) : S(i), by: t ? 't' : 's', name: t ? MEN[i - 1][0] : STU[i - 1], subject: ['Receipt not received', 'My class is closed', 'Cannot hear the mentor', 'How do I add a file?', 'Payout question'][n], cat, status, date: day(-n), msgs: [{ from: 'u', text: 'This is a demo support message.', at: day(-n) + ' 10:00' }].concat(status === 'open' ? [] : [{ from: 'a', text: 'Thank you, we are checking.', at: day(-n) + ' 11:00' }]) }); });
C.slice(0, 10).forEach((c, i) => put('course_notices', 'dxn-' + (i + 1), { id: 'dxn-' + (i + 1), cid: c.id, tid: c.teacher, title: i % 2 ? 'Chapter 1 test result' : 'Test this Friday', body: i % 2 ? 'Marks are ready. Ask in the group if anything is unclear.' : 'Chapter 1 test on Friday, 30 minutes, 20 marks.', date: day(-1 - i % 3) }));
[['t', 1, 'published', 'How to revise maths in 30 days', 'exam'], ['t', 2, 'published', 'Five habits for better English', 'study'], ['t', 5, 'published', 'Cadet college: what parents ask', 'admission'], ['t', 6, 'pending', 'Physics problems made simple', 'study'], ['s', 3, 'pending', 'My first month of online classes', 'story'], ['s', 8, 'rejected', 'Test post', 'other']].forEach(([by, i, status, title, cat], n) => { const id = 'dxbl' + (n + 1); put('blog_posts', id, { id, by, uid: by === 't' ? M(i) : S(i), author: by === 't' ? MEN[i - 1][0] : STU[i - 1], status, date: day(-2 - n), title, topic: 'A short demo article', cat, cover: '', note: status === 'rejected' ? 'Please write a little more.' : '', blocks: [{ h: 'Start small', sub: '', p: 'This is test text for the blog page. Pick one chapter, read it once, then solve ten problems from it.', img: '' }, { h: 'Keep going', sub: '', p: 'Do the same every day for a week and note what you got wrong.', img: '' }] }); });
[0, 1, 4, 5, 7, 9].forEach((ci, n) => put('reviews', 'dxrv-' + (n + 1), { id: 'dxrv-' + (n + 1), by: 's', name: two(STU[n], STU[n]), from: two(DIS[n], DIS[n]), course: C[ci].id, teacher: C[ci].teacher, rating: 4 + n % 2, text: two('ক্লাস খুব গোছানো, বোঝানোর ধরন ভালো।', 'Well organised classes and clear explanations.'), date: day(-3 - n) }));
put('announcements', 'dxan-1', { id: 'dxan-1', title: 'Welcome to the staging site', body: 'Everything you see here is test data.', aud: 'all', active: true, date: TODAY });
put('holidays', 'dxh-1', { id: 'dxh-1', name: 'Demo holiday (no classes)', date: day(10) });
[1, 2, 27].forEach((i, n) => put('manual_payments', 'dxmp-' + (n + 1), { id: 'dxmp-' + (n + 1), name: STU[i - 1], contact: sPhone(i), cid: C[n].id, course: C[n].title.en, amount: 1000, discount: 0, method: 'bKash', ref: n === 1 ? 'BKDEMO77' : '', note: 'Demo entry', date: day(-n), status: ['pending', 'confirmed', 'voided'][n], voidReason: n === 2 ? 'Entered by mistake' : '' }));
[['CHT-DEMS2', S(1), 's', STU[0]], ['CHT-DEMT2', M(2), 't', MEN[1][0]]].forEach(([id, u, role, name]) => put('referral_codes', id, { id, uid: u, role, name }));
[[S(1), 's', 'earn', 300], [S(1), 's', 'spend', 100], [M(2), 't', 'earn', 250]].forEach(([u, role, kind, amount], n) => put('referral_earnings', 'dxre-' + (n + 1), { id: 'dxre-' + (n + 1), uid: u, role, kind, amount, order: 'DEMO', note: 'Demo entry', at: at(-4) }));

/* ---------- the file ---------- */
const appRow = (k, i, user, name, em, ph, sub, prog, rs, days) => `(${q(uid(k, i))}, ${q(user)}, ${q('CHT-T-' + (k === 'da7a' ? 91000 + i : 92000 + i))}, ${q(name)}, ${q(ph)}, ${q(em)}, ${q(DIS[i % 10])}, ${q(INS[i % 5])}, 'Dhaka College', ${q(DEP[i % 5])}, ${q(i % 3 ? 'student' : 'graduate')}, ${q(i % 3 ? '4th year' : 'Graduate')}, array[${q(sub)}, 'math']::text[], array[${q(prog)}]::text[], array['group','one']::text[], array['bangla','english']::text[], ${i % 6 + 1}, ${q(`${name} teaches ${SUB[sub][1]} for ${PRG[prog][1]}. Breaks every chapter into small parts, gives a short test each week and answers questions after class. This profile is invented for testing.`)}, ${q(rs)}, '[]'::jsonb, now() - interval '${days} days')`;
const sk = Object.keys(SUB), pk = Object.keys(PRG);
const apps = MEN.map((m, i) => appRow('da7a', i + 1, M(i + 1), m[0], mail('mentor', i + 1), mPhone(i + 1), m[1], m[2], 'approved', 55)).concat(APPS.map((a, i) => appRow('da8a', i + 1, AP(i + 1), a[0], mail('applicant', i + 1), '0191300' + pad((i + 1) * 77, 4), sk[i % 9], pk[i % 6], a[1], i + 1)));
const list = a => a.join(',\n'), inIds = a => a.map(q).join(', '), like = p => `${p}%`;
const sessRows = C.map((c, i) => `(${q(c.id)}, ${q(c.teacher)}, ${q(c.start)}::date, array[${c.days.map(d => ({ sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 })[d]).join(',')}]::int[], ${q(Object.values(c.slots)[0])}, ${linkOf(c, i) ? q(linkOf(c, i)) : 'null'}::text)`);
/* students who have NOT reviewed their classes, so "a review is waiting" can be seen */
const LAZY = [3, 9, 15];
const out = `-- ============================================================================
--  Chaatro: TEST DATA FOR STAGING ONLY.  NEVER RUN THIS ON THE LIVE PROJECT.
--  Supabase project: chaatro-staging (its address has "taybgeqnyvpfycwenqzl" in it). Paste the whole file into SQL Editor and press Run once.
--  Generated by tools/make-staging-test.js for ${TODAY}; do not edit by hand.
--
--  Only adds, never changes or deletes what is already there. Safe to run twice. If anything fails, nothing at all is added.
--  Demo e-mails end in @seed.chaatro.test (no mail is ever sent to them). To remove everything: supabase/staging-demo-test-remove.sql
-- ============================================================================
begin;

-- stop at once on the live database: it has real (not sandbox) payments
do $$ begin
  if exists (select 1 from public.orders where sandbox = false and status = 'SUCCESS') then
    raise exception 'STOPPED: this database has real payments, so it looks like the LIVE site. Nothing was added.';
  end if;
end $$;

-- account types and columns the newer features need (nothing happens when they are already there)
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('student','teacher','admin','institution','affiliate','professional'));
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists mentor_intent boolean not null default false;
alter table public.teacher_applications add column if not exists institution2 text;
alter table public.teacher_applications add column if not exists versions text[] not null default '{}';
alter table public.orders add column if not exists refunded_amount numeric(12,2) not null default 0;
alter table public.orders add column if not exists refunded_at timestamptz;
alter table public.orders add column if not exists refund_reason text;
alter table public.orders add column if not exists refund_ref text;
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check check (status in ('PENDING','SUCCESS','FAILED','CANCEL','UNKNOWN','REFUNDED'));

-- 1) accounts (no password: they fill the screens, nobody signs in with them)
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
${list(acc.map(a => `(${q(a[0])}, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', ${q(a[2])}, '', now(), '{"provider":"email","providers":["email"]}'::jsonb, ${J({ full_name: a[1] })}, now() - interval '${a[4]} days', now())`))}
on conflict (id) do nothing;
insert into public.profiles (id, full_name, email) select id, raw_user_meta_data ->> 'full_name', email from auth.users where email like '%@seed.chaatro.test' and id::text like 'da_a%' on conflict (id) do nothing;
update public.profiles p set phone = v.phone from (values
${list(acc.filter(a => a[3]).map(a => `(${q(a[0])}::uuid, ${q(a[3])})`))}
) as v(id, phone) where p.id = v.id and coalesce(p.phone, '') = '';
update public.profiles set role = 'teacher', avatar_url = '/img/seed/m' || right(split_part(id::text, '-', 1), 2) || '.svg' where id in (${inIds(MEN.map((_, i) => M(i + 1)))});
update public.profiles set role = 'affiliate' where id in (${inIds([1, 2, 3].map(AF))});
update public.profiles set role = 'professional' where id in (${inIds([1, 2].map(PR))});
update public.profiles set mentor_intent = true where id in (${inIds(APPS.map((_, i) => AP(i + 1)).concat(VIS.map((_, i) => VI(i + 1))))});

-- 2) mentor applications: 10 approved, 7 waiting, 3 rejected
insert into public.teacher_applications (id, user_id, ref, full_name, phone, email, district, institution, institution2, dept, status, year, subjects, programs, formats, versions, experience_years, bio, review_status, files, created_at) values
${list(apps)}
on conflict do nothing;

-- 3) courses, profiles, payouts, intro classes, webinars, affiliates, professionals, coupons, tickets, blogs ...
insert into public.admin_records (collection, id, data) values
${list(recs)}
on conflict (collection, id) do nothing;

-- 4) payments in every state
insert into public.orders (order_id, txn, user_id, cid, kind, plan, fmt, customer_name, customer_phone, customer_email, product, amount, status, sandbox, created_at, refunded_amount, refunded_at, refund_reason, refund_ref) values
${list(orders.map(o => o.sql))}
on conflict (txn) do nothing;

-- 5) classes: from each course's start to a week from now (the site adds the later ones by itself)
insert into public.class_sessions (id, course_id, teacher_id, date, start_time, duration_min, join_url, join_source, status)
select md5(v.cid || d::date::text)::uuid, v.cid, v.tid, d::date, v.tm, 60, v.link, 'manual', 'scheduled'
from (values
${list(sessRows)}
) as v(cid, tid, start, days, tm, link)
cross join lateral generate_series(v.start, (now() at time zone 'Asia/Dhaka')::date + 7, interval '1 day') as d
where extract(dow from d)::int = any (v.days)
  and not exists (select 1 from public.class_sessions x where x.course_id = v.cid and x.date = d::date)
on conflict (id) do nothing;
-- one make-up class and one cancelled class
insert into public.class_sessions (id, course_id, teacher_id, title, date, start_time, duration_min, join_url, join_source, status)
values (md5('dx-makeup')::uuid, ${q(C[0].id)}, ${q(M(1))}, 'makeup:Extra practice', (now() at time zone 'Asia/Dhaka')::date + 2, '20:30', 60, ${q(linkOf(C[0], 0))}, 'manual', 'scheduled') on conflict (id) do nothing;
update public.class_sessions set status = 'cancelled' where course_id = ${q(C[2].id)} and date = (now() at time zone 'Asia/Dhaka')::date + 3 and status = 'scheduled';

-- 6) attendance and class reviews of the past classes (three students have reviews waiting on purpose)
insert into public.class_attendance (session_id, student_id, course_id, joined_at)
select s.id, o.user_id, s.course_id, (s.date + s.start_time::time) at time zone 'Asia/Dhaka' + interval '3 minutes'
from public.class_sessions s join (select distinct user_id, cid from public.orders where status = 'SUCCESS' and order_id like 'DEMO-%') o on o.cid = s.course_id
where s.date < (now() at time zone 'Asia/Dhaka')::date and s.status <> 'cancelled' and ('x' || substr(md5(s.id::text || o.user_id::text), 1, 4))::bit(16)::int % 7 <> 0
on conflict do nothing;
insert into public.session_reviews (session_id, student_id, rating, text, review_status, created_at)
select s.id, o.user_id, 4 + n.k % 2, (array['Very clear class.', 'Good examples today.', 'The pace was right for me.', 'I liked the practice problems.'])[1 + n.k % 4], (array['approved', 'approved', 'pending', 'approved', 'rejected', 'pending'])[1 + n.k % 6], (s.date + 1)::timestamptz
from public.class_sessions s join (select distinct user_id, cid from public.orders where status = 'SUCCESS' and order_id like 'DEMO-%') o on o.cid = s.course_id
cross join lateral (select ('x' || substr(md5(o.user_id::text || s.id::text), 1, 4))::bit(16)::int as k) n
where s.date < (now() at time zone 'Asia/Dhaka')::date and s.status <> 'cancelled' and o.user_id not in (${inIds(LAZY.map(S))})
on conflict (session_id, student_id) do nothing;

-- 7) course group messages
insert into public.course_messages (id, course_id, user_id, role, name, body, created_at)
select md5('dxm' || o.cid || o.user_id::text)::uuid, o.cid, o.user_id, 's', o.customer_name, 'Sir, can we go over question 4 again?', now() - interval '2 days' from public.orders o where o.status = 'SUCCESS' and o.order_id like 'DEMO-%' and o.cid in (${inIds(C.slice(0, 10).map(c => c.id))}) on conflict (id) do nothing;
insert into public.course_messages (id, course_id, user_id, role, name, body, created_at) values
${list(C.slice(0, 10).map((c, i) => `(md5('dxmt' || ${q(c.id)})::uuid, ${q(c.id)}, ${q(c.teacher)}, 't', ${q(MEN[i][0])}, 'Yes, we will start with it in the next class.', now() - interval '1 day')`))}
on conflict (id) do nothing;

-- 8) website messages and institution applications
insert into public.contact_messages (id, name, phone, topic, message) values
${list([1, 2, 3, 4].map(i => `(${q(uid('da9a', i))}, ${q(STU[40 + i])}, ${q(sPhone(40 + i))}, ${q(['Course', 'Payment', 'Mentor', 'Other'][i - 1])}, 'Demo message from the contact form.')`))}
on conflict (id) do nothing;
insert into public.institution_applications (id, ref, name, type, est_students, address, contact_person, designation, phone, email, requirements, review_status) values
${list([['Demo Model School', 'school', 120, 'pending'], ['Demo Ideal College', 'college', 300, 'pending'], ['Demo Coaching Centre', 'coaching', 60, 'rejected']].map((x, i) => `(${q(uid('dbaa', i + 1))}, 'CHT-I-9000${i + 1}', ${q(x[0])}, ${q(x[1])}, ${x[2]}, 'Dhaka', 'Demo Contact', 'Principal', '0131500000${i + 1}', 'institution0${i + 1}@seed.chaatro.test', 'Group classes for class 9 and 10', ${q(x[3])})`))}
on conflict do nothing;

commit;

-- what is in the database now
select 'mentors' as item, count(*) from public.profiles where role = 'teacher' and id::text like 'da1a%'
union all select 'students', count(*) from public.profiles where id::text like 'da2a%'
union all select 'mentor applications', count(*) from public.teacher_applications where ref like 'CHT-T-9%'
union all select 'courses', count(*) from public.admin_records where collection = 'courses' and id like 'dx-%'
union all select 'payments', count(*) from public.orders where order_id like 'DEMO-%'
union all select 'classes today', count(*) from public.class_sessions where course_id like 'dx-%' and date = (now() at time zone 'Asia/Dhaka')::date
union all select 'intro classes', count(*) from public.admin_records where collection = 'demo_bookings' and id like 'dmde%';
`;
fs.writeFileSync(path.join(ROOT, 'supabase/staging-demo-test.sql'), out);
const own = Object.keys(ids).filter(c => c !== 'pro_settings').map(c => `  (collection = ${q(c)} and id in (${inIds(ids[c])}))`).join('\n  or\n');
fs.writeFileSync(path.join(ROOT, 'supabase/staging-demo-test-remove.sql'), `-- Chaatro STAGING ONLY: removes exactly what supabase/staging-demo-test.sql added, and nothing else. Run the whole file once.
begin;
delete from public.class_sessions where course_id like 'dx-%';   -- attendance and class reviews go with them
delete from public.course_messages where course_id like 'dx-%';
delete from public.course_files where course_id like 'dx-%';
delete from public.orders where order_id like 'DEMO-%';
delete from public.teacher_applications where id::text like 'da7a%' or id::text like 'da8a%';
delete from public.contact_messages where id::text like 'da9a%';
delete from public.institution_applications where id::text like 'dbaa%';
delete from public.admin_records where
${own};
delete from auth.users where id::text ~ '^da[1-6]a' and email like '%@seed.chaatro.test';   -- the profiles go with them
commit;
`);
if (s !== 47) throw new Error('students used: ' + s);
console.log(TODAY, 'courses', C.length, 'orders', orders.length, 'records', recs.length, 'bookings', DM.length, 'bytes', out.length, JSON.stringify(Object.fromEntries(Object.entries(ids).map(([k, v]) => [k, v.length]))));
