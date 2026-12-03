/* reconcile() against an in-memory fake of the database */
const path=require('path').join(__dirname,'..')+'/';
let PASS = 0, FAIL = 0;
{ const real = console.log; console.log = (...a) => { const line = a.map(String).join(' ');
    if (/^\d+\)/.test(line)) { if (/\btrue\b/.test(line) && !/\bfalse\b/.test(line)) PASS++; else FAIL++; }
    real.apply(console, a); }; }
let rows=[], writes=[];
const today=new Date(Date.now()+6*3600000).toISOString().slice(0,10);
const add=(d,n)=>{const t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)};
const course={ id:'c1', data:{ state:'live', teacher:'t1', days:['sat','mon','wed'], time:{bn:'x',en:'7:00 PM'}, start:add(today,-10), weeks:4 } };
let holidays=[];
const SB={
  rest: async p=>{ if(p.startsWith('admin_records?collection=eq.holidays')) return holidays.map(d=>({data:{date:d}}));
    if(p.startsWith('admin_records?collection=eq.courses')) return [course];
    if(p.startsWith('class_sessions?course_id=eq.c1')) return rows.slice().sort((a,b)=>a.date.localeCompare(b.date)); return []; },
  write: async (m,p,b)=>{ writes.push(m); if(m==='POST'){ b.forEach(r=>rows.push(Object.assign({id:'id'+rows.length+Math.random(),created_by:null},r))); } if(m==='DELETE'){ const ids=/in\.\((.*)\)/.exec(p)[1].split(','); rows=rows.filter(r=>!ids.includes(r.id)); } return {ok:true,rows:[]}; },
  patchRows: async (p,patch)=>{ const one=/id=eq\.([^&]+)/.exec(p); rows.forEach(r=>{ if(one&&r.id!==one[1]) return; if(!r.created_by&&r.status==='scheduled'&&r.date>today) Object.assign(r,patch); }); return true; },
};
require.cache[require.resolve(path+'api/_sb.js')]={id:'x',filename:'x',loaded:true,exports:SB};
const C=require(path+'server/_classes.js');
(async()=>{
  await C.reconcile(['c1']);
  const n1=rows.length; console.log('1) created', n1, 'classes; none in the past:', rows.every(r=>r.date>=today), '| time', rows[0].start_time, '| first', rows[0].date, 'last', rows[rows.length-1].date);
  await C.reconcile(['c1']); console.log('2) run again -> still', rows.length, '(no duplicates:', rows.length===n1, ')');
  rows.forEach(r=>{ if(r.date>=today) r.join_url='https://zoom.us/j/1'; }); // teacher link on one upcoming class
  const victim=rows.filter(r=>r.date>today)[1].date; holidays=[victim];
  await C.reconcile(['c1']); console.log('3) holiday on', victim, '-> class removed:', !rows.some(r=>r.date===victim), '| total', rows.length);
  course.data.days=['sat','mon','wed','fri']; course.data.time='8:00 PM';
  await C.reconcile(['c1']); const fri=rows.filter(r=>new Date(r.date+'T00:00:00Z').getUTCDay()===5);
  console.log('4) course gains Friday + new time -> friday classes:', fri.length, '| new ones carry the link:', fri.every(r=>r.join_url==='https://zoom.us/j/1'), '| future time now', rows.filter(r=>r.date>today)[0].start_time);
  course.data.days=['sat']; await C.reconcile(['c1']);
  console.log('5) course reduced to Saturday -> only saturdays left in the future:', rows.filter(r=>r.date>today).every(r=>new Date(r.date+'T00:00:00Z').getUTCDay()===6), '| total', rows.length);
  /* classes added by hand: kept only while they match the course's own days and time */
  const sat = d => new Date(d+'T00:00:00Z').getUTCDay()===6;
  let nextSat = add(today,1); while(!sat(nextSat)) nextSat = add(nextSat,1);
  let nextTue = add(today,1); while(new Date(nextTue+'T00:00:00Z').getUTCDay()!==2) nextTue = add(nextTue,1);
  const courseTime = '20:00';
  rows.push({id:'strayDay',date:nextTue,status:'scheduled',created_by:'teacher',start_time:courseTime,join_url:null});
  rows.push({id:'strayTime',date:add(nextSat,7),status:'scheduled',created_by:'teacher',start_time:'09:00',join_url:null});
  rows.push({id:'pastByHand',date:add(today,-3),status:'scheduled',created_by:'teacher',start_time:'09:00',join_url:null});
  rows.push({id:'todayByHand',date:today,status:'scheduled',created_by:'teacher',start_time:'09:00',join_url:null});
  rows.push({id:'cancelledByHand',date:nextTue,status:'cancelled',created_by:'teacher',start_time:'09:00',join_url:null});
  await C.reconcile(['c1']);
  const has = id => rows.some(r=>r.id===id);
  console.log('6) hand-made class on a day the course does not use -> removed:', !has('strayDay'));
  console.log('7) hand-made class at the wrong time -> removed:', !has('strayTime'));
  console.log('8) a past hand-made class is left alone:', has('pastByHand'));
  console.log("9) today's hand-made class is left alone:", has('todayByHand'));
  console.log('10) a cancelled one is left alone:', has('cancelledByHand'));
  const okSat = rows.filter(r=>r.date>today && r.status==='scheduled');
  console.log('11) every future class is now a Saturday at the course time:', okSat.every(r=>sat(r.date) && r.start_time===courseTime), '| future count', okSat.length);
  const before = rows.length;
  await C.reconcile(['c1']);
  console.log('12) running again changes nothing:', rows.length===before);
  /* per-day times: Saturday 19:30, Wednesday 20:00, 90 minutes each */
  rows=[]; course.data.days=['sat','wed']; course.data.time='8:00 PM'; course.data.slots={sat:'19:30',wed:'20:00'}; course.data.dur=90; course.data.start=add(today,-3);
  await C.reconcile(['c1']);
  const dn=d=>['sun','mon','tue','wed','thu','fri','sat'][new Date(d+'T00:00:00Z').getUTCDay()];
  const fut=rows.filter(r=>r.date>today);
  console.log('14) each weekday has its own time:', fut.length>0 && fut.every(r=>r.start_time===(dn(r.date)==='sat'?'19:30':'20:00')), '| length 90:', rows.every(r=>r.duration_min===90));
  course.data.slots={sat:'18:00',wed:'20:00'};
  await C.reconcile(['c1']);
  console.log('15) change only Saturday -> Saturdays move, Wednesdays stay:', rows.filter(r=>r.date>today).every(r=>r.start_time===(dn(r.date)==='sat'?'18:00':'20:00')));
  /* a course with no days or time: nothing is deleted, because there is no schedule to compare against */
  course.data.days=[]; course.data.time=''; course.data.slots={};
  rows.push({id:'onlyByHand',date:add(today,4),status:'scheduled',created_by:'teacher',start_time:'09:00',join_url:null});
  await C.reconcile(['c1']);
  console.log('13) course without days/time -> hand-made class kept:', rows.some(r=>r.id==='onlyByHand'));
  console.log('\n' + PASS + ' passed, ' + FAIL + ' failed');
  process.exit(FAIL ? 1 : 0);
})();
