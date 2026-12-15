/* Admin → Payouts: three tables (total with a teacher-wise search, due with page numbers, done)
   and Subscriptions & Payments as one section that can be read package by package. */
const { execFileSync } = require('child_process');
const path = require('path');
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };

/* 8 teachers: t1..t8 earn money, the first six are still owed, two are settled */
const TEACH = Array.from({ length: 8 }, (_, i) => ({ id: 'tt' + (i + 1), name: 'Mentor ' + (i + 1), email: 't' + (i + 1) + '@x.com', joined: '2026-10-01T00:00:00Z' }));
/* sync reverses the list, so tt8 gets pid 1001 … tt1 gets pid 1008 */
const flags = {};
TEACH.forEach((t, i) => { flags[t.id] = { id: t.id, name: t.name, share: null, banned: false, note: '', earned: 1000 * (i + 1) }; });
const BAL = {}; TEACH.forEach((t, i) => { BAL[t.id] = { earned: 1000 * (i + 1), paid: 0, due: 0, over: 0, sharePct: 35 }; });
const ADMROWS = {
  teacher_flags: TEACH.map(t => ({ id: t.id, data: flags[t.id] })),
  teacher_payouts: TEACH.map(t => ({ id: t.id, data: { id: t.id, method: 'wallet', walletType: 'bkash', walletNo: '0171000000' + t.id.slice(-1) } })),
  /* tt7 and tt8 are paid in full (7000 and 8000); the rest still have money owed */
  payouts: [
    { id: 'p1', data: { id: 'p1', tid: 'tt7', name: 'Mentor 7', amount: 7000, method: 'bKash', ref: 'TX7', date: '2026-11-10', source: 'request', note: 'full' } },
    { id: 'p2', data: { id: 'p2', tid: 'tt8', name: 'Mentor 8', amount: 8000, method: 'bKash', ref: 'TX8', date: '2026-11-11', source: 'admin', note: 'full' } },
    { id: 'p3', data: { id: 'p3', tid: 'tt1', name: 'Mentor 1', amount: 400, method: 'Cash', ref: 'TX1', date: '2026-11-12', source: 'admin', note: 'part' } },
  ],
  payout_requests: [
    { id: 'r1', data: { id: 'r1', tid: 'tt2', name: 'Mentor 2', amount: 1500, status: 'pending', date: '2026-11-20', ref: '' } },
    { id: 'r2', data: { id: 'r2', tid: 'tt7', name: 'Mentor 7', amount: 7000, status: 'paid', date: '2026-11-09', ref: 'TX7' } },
    { id: 'r3', data: { id: 'r3', tid: 'tt3', name: 'Mentor 3', amount: 999, status: 'rejected', date: '2026-11-08', ref: '' } },
  ],
  sub_flags: [],
};
/* the admin panel reads courses from its own records, and months() needs each course's plan lengths */
/* paid orders across every package: one-time, monthly, 3-month, 6-month */
const ord = (i, plan, m, cid) => ({ orderId: 'o' + i, txn: 'tx' + i, uid: 'u' + i, name: 'Student ' + i, phone: '0181000000' + i, email: 's' + i + '@x.com',
  product: 'Course ' + cid, kind: m ? 'sub' : 'course', cid, fmt: i % 2 ? 'one' : 'group', plan, amount: 1000 + i * 10, status: 'SUCCESS', sandbox: false, at: '2026-11-0' + (i % 9 + 1) + 'T10:00:00Z' });
const ADMORDERS = [ord(1, 'full', 0, 'c1'), ord(2, 'full', 0, 'c2'), ord(3, 'month', 1, 'c3'), ord(4, 'month', 1, 'c3'), ord(5, 'month', 1, 'c4'), ord(6, 'q3', 3, 'c5'), ord(7, 'h6', 6, 'c6')];
/* the courses the 3-month and 6-month plans belong to, so months() can read the plan length */
const CAT = {
  courses: [3, 4, 5, 6].map(i => ({ id: 'c' + i, teacher: 'tt1', state: 'live', subject: 'math', program: 'ssc', kind: 'regular', medium: 'em', formats: ['one', 'group'], base: 3000, months: 6, cpw: 2, weeks: 24, start: '2027-01-10', seats: 7, days: ['sat'], time: { bn: '৭টা', en: '7:00 PM' }, title: { bn: 'কোর্স ' + i, en: 'Course c' + i }, short: { bn: 'ব', en: 'a' }, rating: 5, reviews: 1, enrolled: 1, featured: false, thumb: '', topics: [],
    plans: { one: [{ key: 'month', m: 1, actual: 1000, disc: 900 }, { key: 'q3', m: 3, actual: 3000, disc: 2700 }, { key: 'h6', m: 6, actual: 6000, disc: 5400 }], group: [{ key: 'month', m: 1, actual: 1000, disc: 900 }, { key: 'q3', m: 3, actual: 3000, disc: 2700 }, { key: 'h6', m: 6, actual: 6000, disc: 5400 }] } })),
  teachers: [{ id: 'tt1', n: { bn: 'মেন্টর ১', en: 'Mentor 1' }, inst: { bn: 'ঢাবি', en: 'DU' }, inst2: { bn: '', en: '' }, dept: { bn: 'গণিত', en: 'Math' }, yr: { bn: '', en: '' }, subs: ['math'], exp: 3, bio: { bn: 'ব', en: 'bio' }, rating: 5, reviews: 1, students: 4, badges: [], feat: {}, certs: [], co: [], web: {} }],
};

ADMROWS.courses = CAT.courses.map(c => ({ id: c.id, data: c }));
ADMROWS.manual_payments = [{ id: 'mp1', data: { id: 'mp1', name: 'Walk In', contact: '01711112222', cid: '', course: 'Math', amount: 500, discount: 0, method: 'Cash', ref: 'MREF1', note: '', date: '2026-11-20', status: 'confirmed', voidReason: '' } }];

const page = (hash, probe, extra) => {
  const out = execFileSync(process.execPath, [path.join(__dirname, 'run.js'), 'student', hash, '16'],
    { encoding: 'utf8', timeout: 180000, maxBuffer: 1 << 26, env: Object.assign({}, process.env, {
      AFTER: probe, ROLE: 'admin', ADMROWS: JSON.stringify(ADMROWS), ADMORDERS: JSON.stringify(ADMORDERS), ADMBAL: JSON.stringify(BAL), ADMTEACH: JSON.stringify(TEACH), CAT: JSON.stringify(CAT) }, extra || {}) });
  const j = JSON.parse(out);
  if (j.errors && j.errors.length) throw new Error('page errors: ' + JSON.stringify(j.errors));
  if (typeof j.after === 'string') throw new Error(j.after);
  return j.after;
};

const txt = el => (el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '');
const LOOK_PO = `const t = el => (el ? (el.textContent || '').replace(/\\s+/g, ' ').trim() : '');
  const cards = [...document.querySelectorAll('.pc')].filter(c => c.querySelector('header h3'));
  const by = name => cards.find(c => new RegExp(name).test(t(c.querySelector('header h3'))));
  const rowsOf = c => c ? [...c.querySelectorAll('.ptbl tbody tr')].filter(r => !r.querySelector('.pempty')).map(r => t(r)) : null;
  const total = by('Payout total'), due = by('Payout due'), done = by('Payout done');
  return {
    titles: cards.map(c => t(c.querySelector('header h3'))),
    totalRows: rowsOf(total),
    hasSearch: !!(total && total.querySelector('[data-poq]')),
    kpis: total ? [...total.querySelectorAll('.kpi')].map(k => t(k)) : null,
    dueTables: due ? [...due.querySelectorAll('.ptbl')].length : 0,
    dueRows: due ? [...due.querySelectorAll('.ptbl')].slice(-1)[0].querySelectorAll('tbody tr').length : 0,
    dueNames: due ? [...due.querySelectorAll('.ptbl')].slice(-1)[0].querySelectorAll('tbody tr') : null,
    dueText: due ? [...[...due.querySelectorAll('.ptbl')].slice(-1)[0].querySelectorAll('tbody tr')].map(r => t(r)) : null,
    reqText: due ? [...[...due.querySelectorAll('.ptbl')][0].querySelectorAll('tbody tr')].map(r => t(r)) : null,
    duePages: due ? [...due.querySelectorAll('.pgr-b')].map(b => t(b)) : null,
    doneRows: rowsOf(done),
    donePages: done ? [...done.querySelectorAll('.pgr-b')].map(b => t(b)) : null,
  };`;

const SEARCH = `const q = document.querySelector('[data-poq]'); q.value = 'Mentor 3';
  q.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 60));
  const box = document.querySelector('.po-total');
  const vis = [...box.querySelectorAll('.ptbl tbody tr')].filter(r => r.style.display !== 'none');
  q.value = 'Mentor 9'; q.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 60));
  const none = [...box.querySelectorAll('.ptbl tbody tr')].filter(r => r.style.display !== 'none');
  return { shown: vis.map(r => (r.textContent || '').replace(/\\s+/g, ' ').trim()), noneLeft: none.length, noteShown: !box.querySelector('[data-ponone]').hidden };`;

const PAGE2 = `const b = [...document.querySelectorAll('.pgr-b')].find(x => x.textContent.trim() === '2');
  b.click(); await new Promise(r => setTimeout(r, 400));
  const t = el => (el ? (el.textContent || '').replace(/\\s+/g, ' ').trim() : '');
  const due = [...document.querySelectorAll('.pc')].find(c => /Payout due/.test(t(c.querySelector('header h3'))));
  const tbl = [...due.querySelectorAll('.ptbl')].slice(-1)[0];
  return { rows: [...tbl.querySelectorAll('tbody tr')].map(r => t(r)),
    on: t([...due.querySelectorAll('.pgr-b[aria-selected="true"]')][0]) };`;

const LOOK_SP = `const t = el => (el ? (el.textContent || '').replace(/\\s+/g, ' ').trim() : '');
  const cards = [...document.querySelectorAll('.pc')].filter(c => c.querySelector('header h3'));
  const strip = document.querySelector('.mstrip:not(.subst)'), fl = document.querySelector('.pay-fl'), body = document.querySelector('.pt-body');
  const kids = body ? [...body.querySelectorAll(':scope > *, :scope > div > *')] : [];
  return {
    side: [...document.querySelectorAll('.pt-side a, .pt-side .pt-grp-h')].map(a => t(a)),
    titles: cards.map(c => t(c.querySelector('header h3'))),
    tabs: [...document.querySelectorAll('.ptabs button')].map(b => t(b)),
    selects: fl ? [...fl.querySelectorAll('select')].map(x => x.dataset.adf) : [],
    labels: fl ? [...fl.querySelectorAll('label')].map(l => t(l)) : [],
    statusOpts: fl ? [...fl.querySelectorAll('select[data-adf=status] option')].map(o => t(o)) : [],
    strip: { text: t(strip), first: !!strip && !!fl && !!(strip.compareDocumentPosition(fl) & 4), beforeFilters: !!strip && !!fl && !!(strip.compareDocumentPosition(fl) & 4) },
    manualChips: strip ? [...strip.querySelectorAll('.chip')].filter(c => /Added manually/.test(t(c))).length : 0,
    hasSubst: !!document.querySelector('.mstrip.subst'),
  };`;

const TAB = v => `const b = [...document.querySelectorAll('.ptabs button')].find(x => x.dataset.v === '${v}');
  b.click(); await new Promise(r => setTimeout(r, 400));
  const t = el => (el ? (el.textContent || '').replace(/\\s+/g, ' ').trim() : '');
  const cards = [...document.querySelectorAll('.pc')].filter(c => c.querySelector('header h3'));
  const by = name => cards.find(c => new RegExp(name).test(t(c.querySelector('header h3'))));
  const pay = by('Payments by package'), sub = by('Subscriptions & class status');
  return { titles: cards.map(c => t(c.querySelector('header h3'))),
    payRows: pay ? [...pay.querySelectorAll('.ptbl tbody tr')].filter(r => !r.querySelector('.pempty')).map(r => t(r)) : null,
    subRows: sub ? [...sub.querySelectorAll('.ptbl tbody tr')].filter(r => !r.querySelector('.pempty')).map(r => t(r)) : null };`;

(() => {
  /* ---------- payouts: three tables ---------- */
  const r = page('#a-payouts', LOOK_PO);
  ok('the payout page has the three sections asked for',
    r.titles.some(x => /Payout total/.test(x)) && r.titles.some(x => /Payout due/.test(x)) && r.titles.some(x => /Payout done/.test(x)), r.titles);

  /* 1 — total */
  ok('the total table lists every mentor', r.totalRows.length === 8, r.totalRows && r.totalRows.length);
  ok('and it can be searched teacher-wise', r.hasSearch, r.hasSearch);
  ok('the totals add up (earned 36,000 · paid 15,400 · due 20,600)',
    /36,000/.test(r.kpis.join(' ')) && /15,400/.test(r.kpis.join(' ')) && /20,600/.test(r.kpis.join(' ')), r.kpis);

  const s = page('#a-payouts', SEARCH);
  ok('searching a mentor’s name leaves only that mentor', s.shown.length === 1 && /Mentor 3/.test(s.shown[0]), s.shown);
  ok('a name nobody has leaves the table empty and says so', s.noneLeft === 0 && s.noteShown === true, s);

  /* 2 — due: only teachers still owed, five to a page */
  ok('the due table shows five rows by default', r.dueRows === 5, r.dueRows);
  ok('and page numbers 1 2 3 …', (r.duePages || []).filter(x => /^[0-9১-৯]+$/.test(x)).length >= 2, r.duePages);
  ok('a mentor paid in full is not in the due list',
    !r.dueText.some(x => /Mentor 7|Mentor 8/.test(x)), r.dueText);
  ok('a mentor paid in part keeps their remainder in the due list',
    page('#a-payouts', PAGE2).rows.some(x => /Mentor 1ID/.test(x) && /৳600/.test(x)), null);
  ok('the biggest amount owed comes first', /Mentor 6/.test(r.dueText[0]), r.dueText[0]);
  ok('an open request shows on the mentor’s due row', r.dueText.some(x => /Requested/.test(x)), r.dueText);

  const p2 = page('#a-payouts', PAGE2);
  ok('page 2 shows the next mentors', p2.rows.length === 1 && p2.on === '2', p2);

  /* requests: done ones say Paid, open ones get a pay button */
  ok('a pending request has a payment option', r.reqText.some(x => /Pay now/.test(x)), r.reqText);
  ok('a completed request says Paid', r.reqText.some(x => /Mentor 7.*Paid/.test(x)), r.reqText);
  ok('a rejected request offers neither', !r.reqText.some(x => /Mentor 3.*Pay now/.test(x)), r.reqText);

  /* 3 — done */
  ok('every completed payout is in the done table', r.doneRows.length === 3, r.doneRows && r.doneRows.length);
  ok('and each says Paid', r.doneRows.filter(x => /Paid/.test(x)).length === 3, r.doneRows);

  /* ---------- subscriptions & payments: one section ---------- */
  const sp = page('#a-payments', LOOK_SP);
  ok('the sidebar has one money section, not two',
    sp.side.filter(x => x === 'Subscriptions & payments').length === 1 && !sp.side.includes('Payments') && !sp.side.includes('Subscriptions'), sp.side.filter(x => /Payment|Subscription/.test(x)));
  ok('one filterable payments table replaces the old separate tables', !sp.titles.some(x => /Payments by package/.test(x)) && sp.hasSubst && sp.strip.first, sp);
  ok('there are no more status tabs; the status is a dropdown beside the search', sp.tabs.length === 0 && sp.selects.length === 5 && sp.selects.includes('source'), sp.tabs);
  ok('status offers All, Paid, Pending, Failed, Cancelled and Refunded', ['All statuses', 'Paid', 'Pending', 'Failed', 'Cancelled', 'Refunded'].every(x => sp.statusOpts.some(o => o.indexOf(x) === 0)), sp.statusOpts);
  ok('there are also course, mentor and payment-type dropdowns', sp.labels.some(x => /^Course/.test(x)) && sp.labels.some(x => /^Mentor/.test(x)) && sp.labels.some(x => /^Payment type/.test(x)), sp.labels);
  ok('manual payments are a slim strip above the table, not a card below it', sp.strip.first && sp.strip.beforeFilters && /Manual payments/.test(sp.strip.text), sp.strip);
  ok('the strip says every entry was added by hand', /added by hand/.test(sp.strip.text) && /Added manually/.test(sp.strip.text), sp.strip.text);
  ok('the class-status table is kept (its Decide buttons), collapsed under the table', sp.hasSubst, 0);

  /* the old link still works and lands on the same merged page */
  const old = page('#a-subs', LOOK_SP);
  ok('the old Subscriptions link lands on the same merged section', old.hasSubst && old.selects.length === 5, old);

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) process.exit(1);
})();
