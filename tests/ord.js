const path=require('path'), ROOT=path.join(__dirname,'..');
let PASS2 = 0, FAIL2 = 0;
{ const real = console.log; console.log = (...a) => { const line = a.map(String).join(' ');
    if (/^PASS\b/.test(line)) PASS2++; else if (/^FAIL\b/.test(line)) FAIL2++;
    real.apply(console, a); }; }
const now=Date.now(), old=new Date(now-10*60000).toISOString(), fresh=new Date(now-10000).toISOString();
let orders=[{txn:'T1',amount:5000,status:'PENDING',created_at:old,user_id:'u1',cid:'c1'},
            {txn:'T2',amount:3000,status:'PENDING',created_at:old,user_id:'u1',cid:'c2'},
            {txn:'T3',amount:1000,status:'PENDING',created_at:fresh,user_id:'u1',cid:'c3'},
            {txn:'T4',amount:9000,status:'PENDING',created_at:old,user_id:'u2',cid:'c4'}];
const patched=[], settled=[];
const SB={ on:()=>true,
  rest:async q=>{ const uid=/user_id=eq\.([^&]+)/.exec(q); let r=orders.filter(o=>o.status==='PENDING'); if(uid)r=r.filter(o=>o.user_id===uid[1]); return r; },
  updateOrder:async(txn,p)=>{patched.push([txn,p.status]);const o=orders.find(x=>x.txn===txn);o.status=p.status;return true;} };
const realEps0=require(path.join(ROOT,'api/_eps.js'));
const EPS={ cfg:()=>({sandbox:true}), missing:()=>[], getToken:async()=>'tok',
  check:async(c,t,txn)=>({T1:{transactionStatus:'SUCCESS',totalAmount:5000},T2:{transactionStatus:'FAILED'},T4:{transactionStatus:'SUCCESS',totalAmount:10}}[txn]||{transactionStatus:'PENDING'}) };
const REF={ settle:async txn=>{settled.push(txn);} };
require.cache[path.join(ROOT,'api/_sb.js')]={id:'a',filename:'a',loaded:true,exports:SB};
require.cache[path.join(ROOT,'server/referral.js')]={id:'b',filename:'b',loaded:true,exports:REF};
require.cache[path.join(ROOT,'api/_eps.js')]={id:'c',filename:'c',loaded:true,exports:Object.assign({},realEps0,EPS)};
const O=require(path.join(ROOT,'server/_orders.js'));
(async()=>{
  const r=await O.reconcilePending('u1',10);
  const t=(n,c)=>console.log((c?'PASS ':'FAIL ')+n);
  t('only this student, only ripe orders checked (2)', r.checked===2);
  t('one became paid', r.paid===1 && orders.find(o=>o.txn==='T1').status==='SUCCESS');
  t('one became failed', r.failed===1 && orders.find(o=>o.txn==='T2').status==='FAILED');
  t('too-fresh order left alone', orders.find(o=>o.txn==='T3').status==='PENDING');
  t('other student untouched', orders.find(o=>o.txn==='T4').status==='PENDING');
  t('referral settled only for the paid one', settled.length===1 && settled[0]==='T1');
  const r2=await O.reconcilePending(null,50);
  t('admin run catches the other student', orders.find(o=>o.txn==='T4').status==='SUCCESS');
  t('amount mismatch reported', r2.mismatched===1);
  const r3=await O.reconcilePending('u1',10);
  t('nothing left to change', r3.checked===0 && r3.paid===0);
  SB.rest=async()=>null; const r4=await O.reconcilePending('u1',10);
  t('db error is survived quietly', r4.checked===0);
  EPS.missing=()=>['EPS_USERNAME']; const r5=await O.reconcilePending('u1',10);
  t('no gateway config: does nothing', r5.checked===0);
  console.log('\n' + PASS2 + ' passed, ' + FAIL2 + ' failed');
  process.exit(FAIL2 ? 1 : 0);
})();
