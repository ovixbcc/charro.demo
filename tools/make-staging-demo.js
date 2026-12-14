/* Builds supabase/staging-demo-large.sql (and the drawn mentor pictures img/seed/m01..m30.svg) for the STAGING project only.
   Run:  node tools/make-staging-demo.js
   Everything is invented; it is checked against the same record shapes the admin panel enforces (api/admin/_collections.js). */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const { check } = require(path.join(ROOT, 'api/admin/_collections.js'));

/* ---- a small deterministic random generator, so the file is the same every time ---- */
let seed = 20261214;
const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const pick = a => a[Math.floor(rnd() * a.length)];
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const q = s => "'" + String(s).replace(/'/g, "''") + "'";
const json = o => q(JSON.stringify(o)) + '::jsonb';
const TODAY = '2026-12-14';
const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const addMonths = (d, n) => { const [y, m, dd] = d.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1 + n, 1)); const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); t.setUTCDate(Math.min(dd, last)); return t.toISOString().slice(0, 10); };
const pad = (n, w = 2) => String(n).padStart(w, '0');
const uid = (p, n) => p + pad(n, 4) + '-0000-4000-8000-' + pad(n, 12);

/* ---- pictures: flat-art portraits, drawn from shapes, nobody's photograph ---- */
const SKIN = ['#f1c9a5', '#e0ac82', '#c68a5f', '#a96b43', '#8d5530'];
const HAIR = ['#1d1a18', '#2e2420', '#45312a', '#5c4636', '#7a6a5c'];
const BG = [['#cfe8dc', '#7fbfa6'], ['#d9e4f5', '#8aa9d6'], ['#f6e3c8', '#e2b270'], ['#ecd6e8', '#c093bd'], ['#dcefd0', '#97c27b'], ['#f3d5d0', '#d98e84']];
const CLOTH = ['#1f6f5c', '#34527a', '#8a3b4d', '#5b4a8a', '#b9772e', '#3d6e8c', '#2f5d3a', '#7a4b2a'];
const drawFace = (n, female, hijab) => {
  const skin = SKIN[n % SKIN.length], hair = HAIR[(n * 3) % HAIR.length], bg = BG[n % BG.length], cl = CLOTH[(n * 5) % CLOTH.length];
  const glasses = n % 3 === 1, style = n % 4;
  let back = '', front = '';
  if (hijab) {
    const hj = ['#2d4d6b', '#6b2d4a', '#2d6b55', '#4d3a6b', '#6b5a2d'][n % 5];
    back = `<path d="M80 24C54 24 42 44 42 70v22c0 16 6 28 14 36h48c8-8 14-20 14-36V70c0-26-12-46-38-46z" fill="${hj}"/>`;
    front = `<path d="M30 160c2-22 22-34 50-34s48 12 50 34z" fill="${hj}"/><path d="M58 70c0-12 10-20 22-20s22 8 22 20v8H58z" fill="${hj}"/>`;
  } else if (female) {
    back = style % 2 ? `<path d="M80 26c-26 0-38 20-38 44 0 24 4 46 10 62h56c6-16 10-38 10-62 0-24-12-44-38-44z" fill="${hair}"/>` : `<circle cx="80" cy="30" r="14" fill="${hair}"/>`;
    front = `<path d="M54 66c4-18 16-26 26-26s24 8 26 26c-10-8-18-12-26-12s-16 4-26 12z" fill="${hair}"/>`;
  } else {
    front = style === 0 ? `<path d="M56 62c0-16 10-26 24-26s24 10 24 26c-8-6-16-8-24-8s-16 2-24 8z" fill="${hair}"/>`
      : style === 1 ? `<path d="M54 64c-2-20 10-30 26-30s28 10 26 30c-4-8-12-14-26-14S58 56 54 64z" fill="${hair}"/>`
      : style === 2 ? `<path d="M56 60c2-14 12-22 24-22s22 8 24 22c-6-4-14-6-24-6s-18 2-24 6z" fill="${hair}"/>`
      : `<path d="M58 56c4-10 12-14 22-14s18 4 22 14c-8-2-14-3-22-3s-14 1-22 3z" fill="${hair}"/>`;
  }
  const g = glasses ? '<g fill="none" stroke="#2b2b2b" stroke-width="2.4"><circle cx="68" cy="82" r="8"/><circle cx="92" cy="82" r="8"/><path d="M76 82h8"/></g>' : '';
  const beard = !female && !hijab && n % 5 === 2 ? `<path d="M62 92c2 16 10 22 18 22s16-6 18-22c-4 6-10 8-18 8s-14-2-18-8z" fill="${hair}" opacity=".9"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160" role="img" aria-label="Drawn portrait">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg[0]}"/><stop offset="1" stop-color="${bg[1]}"/></linearGradient><clipPath id="c"><circle cx="80" cy="80" r="80"/></clipPath></defs>
  <g clip-path="url(#c)"><rect width="160" height="160" fill="url(#g)"/>${back}
  <path d="M26 160c2-24 24-36 54-36s52 12 54 36z" fill="${cl}"/>${hijab ? '' : `<path d="M64 124l16 16 16-16" fill="none" stroke="#ffffff" stroke-width="3" opacity=".6"/>`}
  <rect x="70" y="104" width="20" height="24" rx="8" fill="${skin}"/>
  <ellipse cx="80" cy="84" rx="26" ry="30" fill="${skin}"/><ellipse cx="54" cy="86" rx="4" ry="7" fill="${skin}"/><ellipse cx="106" cy="86" rx="4" ry="7" fill="${skin}"/>${front}${beard}
  <circle cx="69" cy="84" r="2.6" fill="#2b2b2b"/><circle cx="91" cy="84" r="2.6" fill="#2b2b2b"/><path d="M62 76q7-4 13 0M85 76q7-4 13 0" fill="none" stroke="#2b2b2b" stroke-width="2" stroke-linecap="round"/>${g}
  <path d="M72 100q8 7 16 0" fill="none" stroke="#9a4b3f" stroke-width="2.6" stroke-linecap="round"/></g></svg>\n`;
};

/* ---- people ---- */
const MENTORS = [
  ['Rafiqul Hasan', 'm', 'hmath', 'ssc'], ['Nusrat Sultana', 'f', 'english', 'hsc'], ['Tanvir Mahmud', 'm', 'ict', 'hsc'], ['Sharmin Nahar', 'f', 'biology', 'medical'],
  ['Mahmudul Karim', 'm', 'accounting', 'hsc'], ['Farhana Akter', 'f', 'physics', 'du'], ['Imran Hossain', 'm', 'gk', 'gst-uni'], ['Sadia Afrin', 'h', 'chemistry', 'medical'],
  ['Jahidul Islam', 'm', 'math', 'jsc'], ['Mehjabin Rahman', 'f', 'bangla', 'ssc'], ['Arman Chowdhury', 'm', 'physics', 'buet'], ['Tahmina Khatun', 'h', 'english', 'ielts'],
  ['Ziaul Haque', 'm', 'economics', 'du'], ['Lamia Tabassum', 'f', 'math', 'ssc'], ['Rashed Khan', 'm', 'chemistry', 'hsc'], ['Nabila Karim', 'f', 'biology', 'hsc'],
  ['Shafiul Alam', 'm', 'bangla', 'gst-uni'], ['Rumana Parvin', 'h', 'ict', 'skill'], ['Mizanur Reza', 'm', 'hmath', 'buet'], ['Anika Tahsin', 'f', 'english', 'secondary'],
];
const APPLICANTS = [
  ['Kamrul Hasan', 'm', 'pending'], ['Sumaiya Jannat', 'f', 'pending'], ['Delwar Hossain', 'm', 'pending'], ['Puja Rani Das', 'f', 'pending'], ['Asif Iqbal', 'm', 'pending'],
  ['Tasfia Noor', 'h', 'pending'], ['Raihan Kabir', 'm', 'pending'], ['Moushumi Akter', 'f', 'rejected'], ['Faisal Ahmed', 'm', 'rejected'], ['Sanjida Yeasmin', 'f', 'rejected'],
];
const INTENT = ['Shakil Mahmud', 'Rabeya Basri', 'Tuhin Sarkar', 'Nasima Begum', 'Ovik Roy', 'Shamim Reza', 'Jui Akter', 'Habibur Rahman'];
const FIRST = ['Arif', 'Mitu', 'Sabbir', 'Nadia', 'Rifat', 'Tasnim', 'Shuvo', 'Oyshi', 'Hasan', 'Mim', 'Rakib', 'Jarin', 'Sajid', 'Tanha', 'Fahim', 'Samia', 'Naeem', 'Labiba', 'Zubair', 'Ruhi', 'Adnan', 'Maisha', 'Tamim', 'Sumi', 'Imtiaz', 'Orpita', 'Rony', 'Afia', 'Sohan', 'Barsha'];
const LAST = ['Islam', 'Ahmed', 'Rahman', 'Hossain', 'Khan', 'Chowdhury', 'Sarker', 'Akter', 'Mia', 'Begum', 'Roy', 'Uddin'];
const STUDENTS = []; for (let i = 0; i < 100; i++) STUDENTS.push(FIRST[i % FIRST.length] + ' ' + LAST[(Math.floor(i / FIRST.length) * 5 + i) % LAST.length]);
const DISTRICT = ['Dhaka', 'Chattogram', 'Rajshahi', 'Khulna', 'Sylhet', 'Barishal', 'Cumilla', 'Mymensingh', 'Rangpur', 'Bogura'];
const INST = ['Bangladesh University of Engineering and Technology', 'University of Dhaka', 'Jahangirnagar University', 'Rajshahi University', 'Shahjalal University of Science and Technology', 'Chittagong University', 'Khulna University', 'Dhaka Medical College'];
const DEPT = ['Computer Science and Engineering', 'Mathematics', 'Physics', 'Chemistry', 'English', 'Bangla', 'Economics', 'Accounting', 'Zoology', 'Public Administration'];

const SUB = { bangla: 'বাংলা', english: 'ইংরেজি', math: 'গণিত', hmath: 'উচ্চতর গণিত', physics: 'পদার্থবিজ্ঞান', chemistry: 'রসায়ন', biology: 'জীববিজ্ঞান', ict: 'আইসিটি', accounting: 'হিসাববিজ্ঞান', economics: 'অর্থনীতি', gk: 'সাধারণ জ্ঞান' };
const SUBEN = { bangla: 'Bangla', english: 'English', math: 'Math', hmath: 'Higher Math', physics: 'Physics', chemistry: 'Chemistry', biology: 'Biology', ict: 'ICT', accounting: 'Accounting', economics: 'Economics', gk: 'General Knowledge' };
const PRG = { ssc: ['এসএসসি', 'SSC'], hsc: ['এইচএসসি', 'HSC'], jsc: ['জেএসসি', 'JSC'], du: ['ঢাবি ভর্তি', 'DU Admission'], buet: ['বুয়েট ভর্তি', 'BUET Admission'], medical: ['মেডিকেল ভর্তি', 'Medical Admission'], 'gst-uni': ['গুচ্ছ ভর্তি', 'GST Admission'], ielts: ['আইইএলটিএস', 'IELTS'], skill: ['স্কিল', 'Skill'], secondary: ['মাধ্যমিক', 'Secondary'] };
const DAYS = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'];
const TIMES = [['09:00', 'সকাল ৯টা', '9:00 AM'], ['11:00', 'সকাল ১১টা', '11:00 AM'], ['16:00', 'বিকাল ৪টা', '4:00 PM'], ['17:30', 'বিকাল ৫:৩০', '5:30 PM'], ['20:00', 'রাত ৮টা', '8:00 PM'], ['21:00', 'রাত ৯টা', '9:00 PM']];

const out = [], rec = (coll, _ignored, data) => {
  const r = check(coll, data); if (!r.ok) throw new Error('shape refused: ' + coll + ' ' + data.id + ' at ' + r.field);
  out.push(`insert into public.admin_records (collection, id, data) values (${q(coll)}, ${q(r.data.id)}, ${json(r.data)}) on conflict (collection, id) do nothing;`);
};

/* ---- accounts ---- */
const accounts = [];   /* [id, name, email, kind] */
const mentorId = i => uid('cccc', i + 1), studId = i => uid('dddd', i + 1), appId = i => uid('eeee', i + 1), intId = i => uid('ffff', i + 1);
MENTORS.forEach((m, i) => accounts.push([mentorId(i), m[0], `mentor${pad(i + 1)}@seed.chaatro.test`, 'mentor']));
STUDENTS.forEach((n, i) => accounts.push([studId(i), n, `learner${pad(i + 1, 3)}@seed.chaatro.test`, 'student']));
APPLICANTS.forEach((a, i) => accounts.push([appId(i), a[0], `applicant${pad(i + 1)}@seed.chaatro.test`, 'applicant']));
INTENT.forEach((n, i) => accounts.push([intId(i), n, `visitor${pad(i + 1)}@seed.chaatro.test`, 'intent']));

/* pictures */
const pics = {};
MENTORS.forEach((m, i) => { const n = i + 1; fs.writeFileSync(path.join(ROOT, `img/seed/m${pad(n)}.svg`), drawFace(n, m[1] !== 'm', m[1] === 'h')); pics[mentorId(i)] = `/img/seed/m${pad(n)}.svg`; });
APPLICANTS.forEach((a, i) => { const n = 21 + i; fs.writeFileSync(path.join(ROOT, `img/seed/m${pad(n)}.svg`), drawFace(n, a[1] !== 'm', a[1] === 'h')); pics[appId(i)] = `/img/seed/m${pad(n)}.svg`; });

/* ---- courses: 46 + 4 extra sections = 50 ---- */
const courses = [];   /* data objects */
let cn = 0;
MENTORS.forEach((m, mi) => {
  const n = mi < 6 ? 3 : 2;
  for (let k = 0; k < n; k++) {
    cn++;
    const subj = k === 0 ? m[2] : pick(Object.keys(SUB)), prog = k === 0 ? m[3] : pick(Object.keys(PRG));
    const crash = rnd() < 0.25, months = crash ? int(1, 2) : int(3, 6), cpw = int(2, 4), weeks = months * 4;
    const group = rnd() < 0.8, both = group && rnd() < 0.2;
    const formats = both ? ['group', 'one'] : group ? ['group'] : ['one'];
    const base = int(18, 55) * 100, upcoming = cn % 6 === 0;
    const start = upcoming ? addDays(TODAY, int(10, 30)) : addDays(TODAY, -int(35, 150));
    const days = []; const d0 = int(0, 6); for (let j = 0; j < cpw; j++) days.push(DAYS[(d0 + j * 2) % 7]);
    const tm = pick(TIMES), slots = {}; days.forEach(d => { slots[d] = tm[0]; });
    const plans = {};
    formats.forEach(f => {
      const mult = f === 'one' ? 1.8 : 1, full = Math.round(base * months * 0.35 * mult / 50) * 50, per = Math.round(full / months / 10) * 10;
      const p = [{ key: 'full', m: 0, actual: Math.round(full * 1.1 / 10) * 10, disc: full }, { key: 'month', m: 1, actual: Math.round(per * 1.06 / 10) * 10, disc: per }];
      if (months >= 3 && rnd() < 0.5) p.push({ key: 'm3', m: 3, actual: Math.round(per * 3.1 / 10) * 10, disc: Math.round(per * 2.9 / 10) * 10 });
      plans[f] = p;
    });
    const t = { bn: `${SUB[subj]} — ${PRG[prog][0]} ${crash ? 'ক্র্যাশ কোর্স' : 'ফুল কোর্স'}`, en: `${SUBEN[subj]} — ${PRG[prog][1]} ${crash ? 'Crash Course' : 'Full Course'}` };
    courses.push({
      id: `sx-${subj}-${pad(cn)}`, state: cn % 17 === 0 ? 'off' : 'live', pid: 2000 + cn, program: prog, subject: subj, kind: crash ? 'crash' : 'regular', medium: pick(['bangla', 'english', 'em']), teacher: mentorId(mi),
      base, months, cpw, weeks, start, seats: group ? int(6, 12) : 1, formats, rating: 0, reviews: 0, enrolled: 0, featured: cn % 9 === 0, thumb: '', days, slots, time: { bn: tm[1], en: tm[2] },
      title: t, short: { bn: `${PRG[prog][0]}-এর জন্য ${SUB[subj]} কোর্স। সপ্তাহে ${cpw} দিন লাইভ ক্লাস, নিয়মিত পরীক্ষা আর কোর্সের ভেতরেই নোট। প্রশ্ন থাকলে গ্রুপ মেসেজে করা যাবে।`, en: `A ${SUBEN[subj]} course for ${PRG[prog][1]}. ${cpw} live classes a week, regular tests and the notes inside the course. Ask anything in the group chat.` },
      plans, topics: [{ t: 'অধ্যায় ১', subs: ['মূল ধারণা', 'উদাহরণ ও সমাধান'] }, { t: 'অধ্যায় ২', subs: ['অনুশীলনী', 'অধ্যায় পরীক্ষা'] }],
    });
  }
});
/* four courses get a second section (its own days, time and start date) */
[2, 9, 17, 30].forEach((ix, j) => {
  const p = courses[ix]; if (!p || p.formats[0] === 'one') return;
  const days = []; const d0 = (DAYS.indexOf(p.days[0]) + 1) % 7; for (let k = 0; k < p.days.length; k++) days.push(DAYS[(d0 + k * 2) % 7]);
  const tm = TIMES[(TIMES.findIndex(t => t[0] === Object.values(p.slots)[0]) + 2) % TIMES.length], slots = {}; days.forEach(d => { slots[d] = tm[0]; });
  courses.push(Object.assign({}, p, { id: p.id + '_s2', parent: p.id, secNo: 2, pid: p.pid + 500, days, slots, time: { bn: tm[1], en: tm[2] }, start: addDays(p.start, 3), featured: false }));
});
const C = Object.fromEntries(courses.map(c => [c.id, c]));

/* ---- enrolments and payments ---- */
const orders = [], flags = [], who = {};   /* who[studentIndex] = [{cid, state}] */
const seatsLeft = {}; courses.forEach(c => { seatsLeft[c.id] = c.seats; });
const payOf = (c, f, key) => (c.plans[f].find(p => p.key === key) || c.plans[f][0]);
let ono = 0;
const enrolled = {};
const addOrder = (s, c, f, key, label, amount, status, when) => {
  ono++; if (status === 'SUCCESS') (enrolled[c.id] = enrolled[c.id] || new Set()).add(s);
  orders.push(`insert into public.orders (order_id, txn, user_id, cid, kind, plan, fmt, customer_name, customer_phone, customer_email, product, amount, status, sandbox, created_at) values (${q('SEEDX-' + pad(ono, 5))}, ${q('SEEDXTXN' + pad(ono, 6))}, ${q(studId(s))}, ${q(c.id)}, ${q(key === 'full' ? 'course' : 'sub')}, ${q(key)}, ${q(f)}, ${q(STUDENTS[s])}, ${q('0182' + pad(1000000 + s * 37, 7))}, ${q(`learner${pad(s + 1, 3)}@seed.chaatro.test`)}, ${q(label)}, ${amount}, ${q(status)}, true, ${q(when + 'T10:00:00Z')}::timestamptz) on conflict (txn) do nothing;`);
};
const SCEN = ['full', 'ontime', 'overdue', 'unpaid', 'full', 'ontime', 'quarter', 'done', 'overdue', 'failed'];
let sc = 0;
const stats = {};
STUDENTS.forEach((nm, s) => {
  const k = s % 7 === 0 ? 4 : s % 3 === 0 ? 3 : s % 2 === 0 ? 2 : 1;
  const mine = new Set();
  for (let t = 0; t < k; t++) {
    let c, tries = 0;
    do { c = courses[int(0, courses.length - 1)]; tries++; } while ((mine.has(c.id) || mine.has(c.parent || '') || mine.has(c.id + '_s2') || seatsLeft[c.id] < 1 || c.state === 'off') && tries < 60);
    if (tries >= 60) continue;
    mine.add(c.id);
    const f = c.formats[0], opts = c.plans[f], upcoming = c.start > TODAY;
    let scen = SCEN[sc++ % SCEN.length];
    if (upcoming && !['full', 'unpaid', 'failed'].includes(scen)) scen = 'full';
    const month = opts.find(p => p.key === 'month'), q3 = opts.find(p => p.key === 'm3');
    if (scen === 'quarter' && !q3) scen = 'ontime';
    const step = scen === 'quarter' ? 3 : 1, plan = scen === 'quarter' ? q3 : month, total = Math.ceil(c.months / step);
    if (['ontime', 'overdue', 'quarter', 'done'].includes(scen) && total < 2) scen = 'full';
    stats[scen] = (stats[scen] || 0) + 1;
    if (scen === 'full') { addOrder(s, c, f, 'full', 'full course', opts[0].disc, 'SUCCESS', upcoming ? addDays(TODAY, -int(0, 6)) : addDays(c.start, int(-10, 20) > 0 ? int(1, 20) : -int(1, 9))); seatsLeft[c.id]--; }
    else if (scen === 'unpaid' || scen === 'failed') addOrder(s, c, f, 'full', 'full course', opts[0].disc, scen === 'unpaid' ? 'PENDING' : pick(['FAILED', 'CANCEL']), addDays(TODAY, -int(1, 12)));
    else {
      let p, first;
      if (scen === 'done') { p = total; first = addMonths(TODAY, -(total - 1) * step); first = addDays(first, -int(2, 20)); }
      else if (scen === 'ontime' || scen === 'quarter') { p = int(1, Math.max(1, total - 1)); first = addDays(addMonths(TODAY, -(p - 1) * step), -int(2, 20)); }
      else { p = int(1, total - 1); first = addDays(addMonths(TODAY, -p * step), -int(2, 24)); }
      for (let i = 0; i < p; i++) { const when = addMonths(first, i * step); addOrder(s, c, f, plan.key, 'instalment ' + (i + 1), plan.disc, 'SUCCESS', when > TODAY ? TODAY : when); }
      seatsLeft[c.id]--;
      if (scen === 'overdue' && stats.overdue % 3 === 0) {
        const e = stats.overdue % 2 === 0 ? { grace: true } : stats.overdue % 5 === 0 ? { waived: 1 } : { blocked: true };
        flags.push([studId(s) + '__' + c.id, { id: studId(s) + '__' + c.id, name: nm, course: c.title.en, blocked: !!e.blocked, note: e.blocked ? 'Closed by hand — payment dispute.' : e.waived ? 'One instalment forgiven.' : 'Asked for a few more days.', uid: studId(s), cid: c.id, graceTo: e.grace ? addDays(TODAY, 3) : undefined, waived: e.waived, at: TODAY }]);
      }
    }
    (who[s] = who[s] || []).push(c.id);
  }
});
courses.forEach(c => { c.enrolled = enrolled[c.id] ? enrolled[c.id].size : 0; c.reviews = c.enrolled ? int(0, c.enrolled) : 0; c.rating = c.reviews ? Math.round((3.8 + rnd() * 1.2) * 10) / 10 : 0; });

/* ---- build the file ---- */
const L = [];
L.push(`-- ============================================================================
--  Chaatro — LARGE demo data, for STAGING ONLY.  NEVER RUN THIS ON THE LIVE PROJECT.
--  Generated by tools/make-staging-demo.js — do not edit by hand; change the script and run it again.
--
--  Adds 20 mentors, 46 courses + 4 second sections (50), 100 students with all kinds of payments,
--  mentors on every payment-term type, 10 mentor applicants (7 pending, 3 rejected) and 8 people who
--  signed in with "Become a mentor" but never applied.
--
--  Run supabase/course-room.sql and supabase/mentor-intent.sql on this project FIRST (the check below stops the file if not).
--  It only ADDS: nothing already on staging is changed. Safe to run twice (every row has a fixed id).
--  Marked so it can be removed: e-mails end in @seed.chaatro.test, course ids start with "sx-", order ids with "SEEDX-".
--  The last section, commented out, removes all of it again.
-- ============================================================================

do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'teacher_applications' and column_name = 'institution2')
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'mentor_intent')
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'cid')
  then raise exception 'Run supabase/course-room.sql and supabase/mentor-intent.sql on this project first, then run this file again.';
  end if;
end $$;

begin;

-- 1) accounts (no password: they exist to fill the screens, not to sign in with)`);
L.push('insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values');
L.push(accounts.map(a => `  (${q(a[0])}, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', ${q(a[2])}, '', now(), '{"provider":"email","providers":["email"]}'::jsonb, ${json({ full_name: a[1] })}, now() - interval '${int(20, 90)} days', now())`).join(',\n') + '\non conflict (id) do nothing;');
L.push('\ninsert into public.profiles (id, full_name, email) values');
L.push(accounts.map(a => `  (${q(a[0])}, ${q(a[1])}, ${q(a[2])})`).join(',\n') + '\non conflict (id) do nothing;');
L.push(`\n-- roles and drawn pictures (img/seed/m01..m30.svg). Mentors = teacher; everyone else stays a student; "visitors" remember they chose Become a mentor.
update public.profiles set role = 'teacher', avatar_url = '/img/seed/m' || lpad(right(split_part(id::text, '-', 1), 2), 2, '0') || '.svg'
  where id in (${MENTORS.map((_, i) => q(mentorId(i))).join(', ')});
${APPLICANTS.map((a, i) => `update public.profiles set avatar_url = ${q(pics[appId(i)])}, mentor_intent = true where id = ${q(appId(i))};`).join('\n')}
update public.profiles set mentor_intent = true where id in (${INTENT.map((_, i) => q(intId(i))).join(', ')});`);

/* applications */
L.push('\n-- 2) mentor applications: the 20 approved mentors, 7 waiting for review, 3 rejected');
const appRow = (id, user, ref, name, email, ph, sub, prog, rs, days, bio) => {
  const subjects = [sub, pick(Object.keys(SUB))].filter((v, i, a) => a.indexOf(v) === i);
  return `insert into public.teacher_applications (id, user_id, ref, full_name, phone, email, district, institution, institution2, dept, status, year, subjects, programs, formats, versions, experience_years, bio, review_status, files, created_at) values (${q(id)}, ${q(user)}, ${q(ref)}, ${q(name)}, ${q(ph)}, ${q(email)}, ${q(pick(DISTRICT))}, ${q(pick(INST))}, ${q('Dhaka College')}, ${q(pick(DEPT))}, ${q(pick(['student', 'graduate']))}, ${q(pick(['3rd year', '4th year', 'Graduate']))}, array[${subjects.map(q).join(', ')}]::text[], array[${[prog].map(q).join(', ')}]::text[], array['group', 'one']::text[], array['bangla', 'english']::text[], ${int(1, 9)}, ${q(bio)}, ${q(rs)}, '[]'::jsonb, now() - interval '${days} days') on conflict (id) do nothing;`;
};
MENTORS.forEach((m, i) => L.push(appRow(uid('7ea1', i + 1), mentorId(i), 'CHT-T-SX' + pad(i + 1), m[0], `mentor${pad(i + 1)}@seed.chaatro.test`, '0171' + pad(2000000 + i * 91, 7), m[2], m[3], 'approved', int(30, 80), `${m[0]} ${int(2, 9)} বছর ধরে ${SUB[m[2]]} পড়াচ্ছেন। ক্লাসে প্রতিটি অধ্যায় ভেঙে বোঝানো আর নিয়মিত পরীক্ষার উপর জোর দেন।`)));
APPLICANTS.forEach((a, i) => { const sub = Object.keys(SUB)[(i * 3) % 11]; L.push(appRow(uid('7ea2', i + 1), appId(i), 'CHT-T-SXA' + pad(i + 1), a[0], `applicant${pad(i + 1)}@seed.chaatro.test`, '0191' + pad(3000000 + i * 77, 7), sub, Object.keys(PRG)[i % 6], a[2], int(1, 12), `${a[0]} ${SUB[sub]} পড়াতে আগ্রহী। আবেদন যাচাইয়ের অপেক্ষায়।`)); });
L.push('');
L.push('-- 3) public profiles, 4) payment terms, 5) courses, 6) reviews, 7) payouts, 8) instalment decisions (admin_records)');
/* teacher_web */
MENTORS.forEach((m, i) => rec('teacher_web', mentorId(i), { id: mentorId(i), tagline: `${SUB[m[2]]} নিয়ে ${int(3, 9)} বছরের পড়ানোর অভিজ্ঞতা`, edu: [{ t: pick(DEPT), o: pick(INST), y: pick(['3rd year', '4th year', 'Graduate']), d: 'বর্তমান' }, { t: 'উচ্চ মাধ্যমিক', o: 'Dhaka College', y: '2016', d: 'জিপিএ ৫.০০' }], work: [{ t: 'শিক্ষক', o: 'স্থানীয় কোচিং সেন্টার', y: '২০২০–বর্তমান', d: 'ব্যাচ ও ১-টু-১ ক্লাস' }], teach: [{ t: SUB[m[2]], o: 'অনলাইন', y: `${int(3, 9)} বছর`, d: `${int(1, 6)}০০+ শিক্ষার্থী` }], interests: ['শিক্ষা', 'বই পড়া'], hobbies: ['ক্রিকেট', 'রান্না'], special: ['অধ্যায়ভিত্তিক পরীক্ষা', 'প্রশ্নব্যাংক সমাধান'] }));
/* payment terms: every kind, and some mentors on none */
const GROUPS = [
  { id: 'sxg-pct', name: 'Standard 20% to company', kind: 'pct', pct: 20, members: [6, 7, 8] },
  { id: 'sxg-tier', name: 'Tiered 30% then 15%', kind: 'tier', first: 30, next: 15, members: [9, 10] },
  { id: 'sxg-amt', name: 'Company keeps 150 per payment', kind: 'amt', amt: 150, members: [11, 12] },
  { id: 'sxg-tfix', name: 'Mentor gets fixed 800 per payment', kind: 'tfix', tfix: 800, members: [13, 14] },
  { id: 'sxg-stu1', name: 'By student: 60% first course, 85% later', kind: 'stu', fMode: 'pct', fVal: 60, nMode: 'pct', nVal: 85, members: [15, 16, 17] },
  { id: 'sxg-stu2', name: 'By student: 500 first course, 90% later', kind: 'stu', fMode: 'amt', fVal: 500, nMode: 'pct', nVal: 90, members: [18], from: '2026-11-01' },
  { id: 'sxg-future', name: 'Starts next month: 10% to company', kind: 'pct', pct: 10, from: '2027-01-01', members: [19] },
];
GROUPS.forEach(g => rec('teacher_groups', g.id, Object.assign({}, g, { members: g.members.map(mentorId) })));
MENTORS.forEach((m, i) => rec('teacher_flags', mentorId(i), { id: mentorId(i), name: m[0], share: i === 4 ? 15 : i === 5 ? 25 : null, banned: false, note: i === 4 ? 'Own company share 15%' : i === 5 ? 'Own company share 25%' : '', phone: '0171' + pad(2000000 + i * 91, 7) }));
courses.forEach(c => rec('courses', c.id, c));
/* reviews */
const rv = []; courses.filter(c => c.reviews).forEach(c => { const n = Math.min(2, c.reviews); for (let i = 0; i < n; i++) rv.push([c, i]); });
rv.forEach(([c, i], n) => rec('reviews', 'sxr-' + pad(n + 1, 3), { id: 'sxr-' + pad(n + 1, 3), by: 's', name: { bn: STUDENTS[(n * 7) % 100], en: STUDENTS[(n * 7) % 100] }, from: { bn: 'ঢাকা', en: 'Dhaka' }, course: c.id, teacher: c.teacher, rating: int(4, 5), text: { bn: 'ক্লাসগুলো খুব গোছানো, বুঝিয়ে দেওয়ার ধরনটা ভালো লেগেছে।', en: 'The classes are well organised and the explanations are clear.' }, date: addDays(TODAY, -int(2, 40)) }));
/* mentors' payout accounts, requests and records */
MENTORS.slice(0, 8).forEach((m, i) => rec('teacher_payouts', 'sxtp-' + pad(i + 1), { id: mentorId(i), tid: mentorId(i), method: i % 2 ? 'mobile' : 'bank', accName: m[0], accNo: i % 2 ? '' : '2050' + pad(1000000 + i * 313, 10), bankName: i % 2 ? '' : 'Islami Bank', branch: i % 2 ? '' : 'Dhanmondi', routing: '', walletType: i % 2 ? 'bkash' : '', walletNo: i % 2 ? '0171' + pad(2000000 + i * 91, 7) : '' }));
[0, 1, 2].forEach(i => rec('payout_requests', 'sxpr-' + (i + 1), { id: 'sxpr-' + (i + 1), tid: mentorId(i), name: MENTORS[i][0], amount: 2000 * (i + 1), note: 'Monthly payout', status: 'pending', ref: '', date: addDays(TODAY, -i - 1), decidedAt: '' }));
[3, 4].forEach(i => rec('payout_requests', 'sxpr-' + (i + 1), { id: 'sxpr-' + (i + 1), tid: mentorId(i), name: MENTORS[i][0], amount: 1500, note: 'Paid by bKash', status: 'paid', ref: 'BK' + (900100 + i), date: addDays(TODAY, -9), decidedAt: addDays(TODAY, -8) }));
[0, 1, 3, 5].forEach((i, n) => rec('payouts', 'sxpo-' + (n + 1), { id: 'sxpo-' + (n + 1), tid: mentorId(i), name: MENTORS[i][0], amount: 1000 + n * 500, method: i % 2 ? 'bKash' : 'Bank transfer', ref: 'TRX' + (700200 + n), date: addDays(TODAY, -15 - n), note: 'Seed payout', voided: n === 3, voidReason: n === 3 ? 'Entered twice by mistake' : '' }));
flags.forEach(([id, d]) => { const x = Object.assign({}, d); Object.keys(x).forEach(k => x[k] === undefined && delete x[k]); rec('sub_flags', id, x); });
L.push(out.join('\n'));
L.push('\n-- 9) enrolments and payments (paid in full, monthly on time, monthly overdue, fully paid by instalments, quarterly, not paid, failed)');
L.push(orders.join('\n'));
L.push(`
commit;

-- ============================================================================
--  To remove everything this file added (staging only, run on purpose):
-- begin;
-- delete from public.orders        where order_id like 'SEEDX-%';
-- delete from public.admin_records where id like 'sx-%' or id like 'sxg-%' or id like 'sxr-%' or id like 'sxpr-%' or id like 'sxpo-%' or id like 'sxtp-%'
--    or id like 'cccc%' or id like 'dddd%' or id like 'eeee%' or id like 'ffff%';
-- delete from public.teacher_applications where ref like 'CHT-T-SX%';
-- delete from auth.users where id::text like 'cccc%' or id::text like 'dddd%' or id::text like 'eeee%' or id::text like 'ffff%';  -- profiles follow
-- commit;
`);
fs.writeFileSync(path.join(ROOT, 'supabase/staging-demo-large.sql'), L.join('\n'));
console.log('courses', courses.length, 'orders', orders.length, 'flags', flags.length, 'scenarios', JSON.stringify(stats), 'bytes', fs.statSync(path.join(ROOT, 'supabase/staging-demo-large.sql')).size);
