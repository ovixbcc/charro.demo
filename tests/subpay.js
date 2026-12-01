/* The student's side of an instalment: the notice, the lock on the schedule, and the payment screen.
   Each check boots the real site in a headless DOM through run.js and reads the finished page. */
const { execFileSync } = require('child_process');
const path = require('path');
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };

const page = (hash, probe, env) => {
  const out = execFileSync(process.execPath, [path.join(__dirname, 'run.js'), 'student', hash, '12'],
    { encoding: 'utf8', timeout: 120000, env: Object.assign({}, process.env, { AFTER: probe }, env || {}) });
  const j = JSON.parse(out);
  if (j.errors && j.errors.length) throw new Error('page errors: ' + JSON.stringify(j.errors));
  if (typeof j.after === 'string') throw new Error(j.after);
  return j.after;
};
const DUE = { SUBDUE: '1', WALLET: '300' };
const txt = 'const m=document.querySelector(".pt-main")||document.body; const t=(m.textContent||"").replace(/\\s+/g," ");';

(async () => {
  /* ---- the notice ---- */
  let r = page('#s-home', txt + 'return { notice: /Instalment due|কিস্তি বাকি/.test(t), payLink: !!document.querySelector("a[href=\\"#s-paysub-c1\\"]"), amount: /৳\\s?500/.test(t) };', DUE);
  ok('the dashboard says an instalment is due, with the amount and a link', r.notice && r.payLink && r.amount, r);

  r = page('#s-courses', txt + 'return { notice: /Instalment due|কিস্তি বাকি/.test(t), late: /125/.test(t) };', DUE);
  ok('My courses says the same, and how late it is', r.notice && r.late, r);

  r = page('#s-home', txt + 'return { notice: /Instalment due|কিস্তি বাকি/.test(t), payLink: !!document.querySelector("a[href^=\\"#s-paysub-\\"]") };', {});
  ok('a student with nothing due sees no notice at all', !r.notice && !r.payLink, r);

  /* ---- the schedule ---- */
  r = page('#s-schedule', txt + 'return { due: /Instalment due|কিস্তি বাকি/.test(t), pay: !!document.querySelector("a[href^=\\"#s-paysub-\\"]"), join: !!document.querySelector("[data-sl=join]") };', DUE);
  ok('a locked class says the instalment is due and offers to pay', r.due && r.pay, r);
  ok('and offers no Join button', !r.join, r);

  /* ---- the payment screen ---- */
  const P = txt + 'const tot=t.match(/(?:To pay now|এখন দিতে হবে)\\s*৳\\s?([\\d,]+)/); return { coupon: !!document.querySelector("#sub-cp"), wallet: !!document.querySelector("[data-subw]"), payBtn: !!document.querySelector("[data-subpay]"), fixedNote: /fixed|নির্ধারিত/.test(t), toPay: tot?tot[1]:null, which: /1 \\/ 12|১ \\/ ১২/.test(t) };';
  r = page('#s-paysub-c1', P, DUE);
  ok('the payment screen has a coupon box, the wallet and a Pay button', r.coupon && r.wallet && r.payBtn, r);
  ok('it says the amount is fixed', r.fixedNote, r);
  ok('it charges exactly the plan amount', r.toPay === '500', r.toPay);

  const W = txt + 'const w=document.querySelector("[data-subw]"); w.click(); await new Promise(x=>setTimeout(x,400));' +
    'const t2=((document.querySelector(".pt-main")||document.body).textContent||"").replace(/\\s+/g," ");' +
    'const tot=t2.match(/(?:To pay now|এখন দিতে হবে)\\s*৳\\s?([\\d,]+)/); const wl=t2.match(/(?:From your wallet|ওয়ালেট থেকে)\\s*−?\\s*৳\\s?([\\d,]+)/);' +
    'return { used: wl?wl[1]:null, toPay: tot?tot[1]:null, stillTicked: document.querySelector("[data-subw]").checked };';
  r = page('#s-paysub-c1', W, DUE);
  ok('the wallet balance comes off the instalment', r.used === '300' && r.toPay === '200', r);
  ok('and the tick survives the redraw', r.stillTicked === true, r);

  r = page('#s-paysub-c1', P, { SUBDUE: '1', WALLET: '0' });
  ok('with an empty wallet there is no wallet tick, and the full amount stands', !r.wallet && r.toPay === '500', r);

  r = page('#s-paysub-c9', txt + 'return { t: t.slice(0, 160) };', DUE);
  ok('asking to pay for a course that is not on instalments says so', /not paid in instalments|কিস্তিতে কেনা নয়/.test(r.t), r);

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL (threw) ' + e.message); process.exit(1); });
