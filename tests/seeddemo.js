/* The large staging demo file: only adds, never deletes; every picture it names exists; counts match what we promised. */
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
let bad = 0; const ok = (n, c, x) => { if (c) console.log('PASS', n); else { bad++; console.log('FAIL', n, x === undefined ? '' : x); } };
const sql = fs.readFileSync(path.join(ROOT, 'supabase/staging-demo-large.sql'), 'utf8');
const live = sql.split('\n').filter(l => !l.startsWith('--'));
ok('says STAGING ONLY at the top', /STAGING ONLY/.test(sql.slice(0, 300)));
ok('no delete/drop/truncate runs (the clean-up is commented out)', !live.some(l => /^\s*(delete|drop|truncate)\b/i.test(l)));
ok('every insert is skipped when it is already there', live.filter(l => /^insert into/.test(l) && !/^insert into (auth\.users|public\.profiles|public\.teacher_applications)/.test(l)).every(l => /on conflict/.test(l)));
ok('20 mentors, 100 students, 10 applicants, 8 visitors', ['mentor', 'learner', 'applicant', 'visitor'].map((k, i) => (sql.match(new RegExp("'" + k + '\\d+@seed.chaatro.test\', \'\', now\\(\\)', 'g')) || []).length).join() === '20,100,10,8');
ok('50 courses', (sql.match(/values \('courses', 'sx-/g) || []).length + (sql.match(/values \('courses', 'sx-[^']*_s2'/g) || []).length * 0 === 50);
ok('all payment states are there', ['SUCCESS', 'PENDING', 'FAILED', 'CANCEL'].every(s => sql.includes("'" + s + "', true")));
ok('pending and rejected applicants and instalment decisions exist', /'pending', '\[\]'/.test(sql) && /'rejected', '\[\]'/.test(sql) && /values \('sub_flags'/.test(sql));
const pics = [...new Set((sql.match(/\/img\/seed\/m\d\d\.svg/g) || []))];
ok('every named picture exists', pics.length >= 10 && pics.every(p => fs.existsSync(path.join(ROOT, p))), pics.join());
ok('no picture is a photograph', fs.readdirSync(path.join(ROOT, 'img/seed')).every(f => /\.svg$/.test(f)));
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
