/* The bar above each admin table, in a real DOM: search, date range, rows a page, and the page numbers. */
const { execFileSync } = require('child_process');
const path = require('path');
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };

const TEACH = Array.from({ length: 14 }, (_, i) => ({ id: 'tt' + (i + 1), sid: 20000 + (i + 1), name: 'Teacher ' + (i + 1), email: 't' + (i + 1) + '@x.com', joined: '2026-' + (i < 7 ? '09' : '10') + '-1' + (i % 7 + 1) + 'T00:00:00Z' }));
const flags = {}; TEACH.forEach((t, i) => { flags[t.id] = { id: t.id, name: t.name, share: null, banned: false, note: '', earned: 1000 * (i + 1) }; });
/* 23 manual payments, so 10 a page means three pages */
const manual = Array.from({ length: 23 }, (_, i) => ({ id: 'mp' + i, date: '2026-11-' + String(i % 28 + 1).padStart(2, '0'), name: 'Student ' + i, contact: '0181000' + String(1000 + i), course: 'Course ' + (i % 3), amount: 500 + i, method: 'bKash', ref: 'MREF' + i, note: '', status: 'confirmed' }));
const ADMROWS = {
  teacher_flags: TEACH.map(t => ({ id: t.id, data: flags[t.id] })),
  teacher_payouts: [], payouts: [], payout_requests: [], sub_flags: [],
  manual_payments: manual.map(m => ({ id: m.id, data: m })),
  courses: [],
};
/* 17 paid orders: 5 one-time and 12 monthly, spread over two months */
const ord = (i, m) => ({ orderId: 'ORD' + i, txn: 'TXN' + i, uid: 'uu' + i, name: 'Payer ' + i, phone: '0171000' + String(1000 + i), email: 'p' + i + '@x.com',
  product: 'Course ' + (i % 3), kind: m ? 'sub' : 'course', cid: 'c' + (i % 3), fmt: 'group', plan: m ? 'month' : 'full', amount: 1000 + i,
  status: 'SUCCESS', sandbox: false, at: (i < 9 ? '2026-10-' : '2026-11-') + String(i % 28 + 1).padStart(2, '0') + 'T10:00:00Z' });
const ADMORDERS = Array.from({ length: 17 }, (_, i) => ord(i, i >= 5));

const page = (hash, probe) => {
  const out = execFileSync(process.execPath, [path.join(__dirname, 'run.js'), 'student', hash, '16'],
    { encoding: 'utf8', timeout: 180000, maxBuffer: 1 << 26, env: Object.assign({}, process.env, {
      AFTER: probe, ROLE: 'admin', ADMROWS: JSON.stringify(ADMROWS), ADMORDERS: JSON.stringify(ADMORDERS), ADMTEACH: JSON.stringify(TEACH) }) });
  const j = JSON.parse(out);
  if (j.errors && j.errors.length) throw new Error('page errors: ' + JSON.stringify(j.errors));
  if (typeof j.after === 'string') throw new Error(j.after);
  return j.after;
};

/* look at the card that holds a given bar */
const CARD = `const t = el => (el ? (el.textContent || '').replace(/\\s+/g, ' ').trim() : '');
  const cardOf = k => { const f = document.querySelector('form[data-k="' + k + '"]'); return f && (f.closest('.pc') || f.parentElement); };
  const look = k => { const c = cardOf(k); if (!c) return null; const f = c.querySelector('form[data-k="' + k + '"]');
    return { rows: [...c.querySelectorAll('.ptbl tbody tr')].filter(r => !r.querySelector('.pempty')).map(r => t(r)),
      sizes: [...f.querySelectorAll('select[name=size] option')].map(o => o.value),
      size: f.elements.size.value, hasQ: !!f.elements.q, hasFrom: !!f.elements.from, hasTo: !!f.elements.to,
      ph: f.elements.q.getAttribute('placeholder'), count: t(f.querySelector('.adm-count')),
      pages: [...c.querySelectorAll('.pgr-b')].map(b => t(b)), clear: !!c.querySelector('[data-ad$=clr]') }; };`;

const LOOK = k => CARD + ` return look('${k}');`;

/* type into a bar and submit it */
const FIND = (k, q, from, to, size) => CARD + `
  const f = document.querySelector('form[data-k="${k}"]');
  f.elements.q.value = ${JSON.stringify(q || '')};
  if (f.elements.from) f.elements.from.value = ${JSON.stringify(from || '')};
  if (f.elements.to) f.elements.to.value = ${JSON.stringify(to || '')};
  if (${JSON.stringify(size || '')}) f.elements.size.value = ${JSON.stringify(size || '')};
  f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  await new Promise(r => setTimeout(r, 400));
  return look('${k}');`;

const GOPAGE = (k, p) => CARD + `
  const b = [...document.querySelectorAll('[data-ad=cpage][data-k="${k}"]')].find(x => t(x) === ${JSON.stringify(p)});
  b.click(); await new Promise(r => setTimeout(r, 400));
  const o = look('${k}'); o.on = t(document.querySelector('[data-ad=cpage][data-k="${k}"][aria-selected=true]')); return o;`;

/* search first, then press Clear: the button only exists once something has been typed */
const CLEARIT = k => CARD + `
  const f = document.querySelector('form[data-k="${k}"]');
  f.elements.q.value = 'TXN12'; f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  await new Promise(r => setTimeout(r, 400));
  const narrowed = look('${k}').rows.length;
  document.querySelector('[data-ad=cfindclr][data-k="${k}"]').click();
  await new Promise(r => setTimeout(r, 400));
  const o = look('${k}'); o.narrowed = narrowed; return o;`;

(() => {
  /* ---------- manual payments: 23 entries, 10 a page ---------- */
  let r = page('#a-payments', LOOK('manual'));
  ok('manual payments show 10 rows a page', r.rows.length === 10, r.rows.length);
  ok('with page numbers for the rest', r.pages.filter(x => /^[0-9১-৯]+$/.test(x)).length === 3, r.pages);
  ok('the bar offers 10, 50, 100, 500, 1000 and 2000',
    r.sizes.join(',') === '10,50,100,500,1000,2000', r.sizes);
  ok('it has a search box and both dates', r.hasQ && r.hasFrom && r.hasTo, r);
  ok('and it says how many were found', /23/.test(r.count), r.count);
  ok('no Clear button before anything is typed', r.clear === false, r.clear);

  r = page('#a-payments', FIND('manual', '01810001005'));
  ok('a manual payment can be found by the student’s phone', r.rows.length === 1 && /Student 5/.test(r.rows[0]), r.rows);
  ok('and a Clear button appears', r.clear === true, r.clear);
  r = page('#a-payments', FIND('manual', 'MREF7'));
  ok('or by its reference', r.rows.length === 1 && /MREF7/.test(r.rows[0]), r.rows);
  r = page('#a-payments', FIND('manual', '', '2026-11-01', '2026-11-05'));
  ok('or by a date range alone', r.rows.length === 5 && /5/.test(r.count), [r.rows.length, r.count]);
  r = page('#a-payments', FIND('manual', 'nobody-at-all'));
  ok('a search that matches nothing says so instead of showing everything', r.rows.length === 0, r.rows);
  r = page('#a-payments', FIND('manual', '', '', '', '50'));
  ok('asking for 50 a page shows all 23 at once and drops the page numbers', r.rows.length === 23 && !r.pages.length, [r.rows.length, r.pages]);

  r = page('#a-payments', GOPAGE('manual', '3'));
  ok('page 3 shows the last three', r.rows.length === 3 && r.on === '3', [r.rows.length, r.on]);

  /* ---------- payments by package ---------- */
  r = page('#a-payments', LOOK('subpay'));
  ok('the package table also shows 10 a page', r.rows.length === 10, r.rows.length);
  ok('and names what can be searched there', /transaction/i.test(r.ph) && /student/i.test(r.ph), r.ph);
  r = page('#a-payments', FIND('subpay', 'TXN12'));
  ok('a payment can be found by its transaction id', r.rows.length === 1 && /TXN12/.test(r.rows[0]), r.rows);
  r = page('#a-payments', FIND('subpay', 'uu3'));
  ok('or by the payer’s account id', r.rows.length === 1 && /Payer 3/.test(r.rows[0]), r.rows);
  r = page('#a-payments', FIND('subpay', '', '2026-11-01', '2026-11-30'));
  ok('or by the month it was paid in', r.rows.length === 8 && /8/.test(r.count), [r.rows.length, r.count]);
  r = page('#a-payments', CLEARIT('subpay'));
  ok('Clear brings everything back', r.narrowed === 1 && r.rows.length === 10 && /17/.test(r.count) && r.clear === false, [r.narrowed, r.rows.length, r.count, r.clear]);

  /* ---------- subscriptions ---------- */
  r = page('#a-payments', LOOK('subs'));
  ok('the subscription table has its own bar', r.hasQ && r.hasFrom, r);
  r = page('#a-payments', FIND('subs', 'Payer 9'));
  ok('a subscriber can be found by name', r.rows.length === 1 && /Payer 9/.test(r.rows[0]), r.rows);

  /* ---------- teachers CRM ---------- */
  r = page('#a-teachers', LOOK('tch'));
  ok('the teachers CRM shows 10 a page out of 14', r.rows.length === 10 && /14/.test(r.count), [r.rows.length, r.count]);
  ok('and offers a teacher-id search', /id/i.test(r.ph), r.ph);
  r = page('#a-teachers', FIND('tch', '20007'));
  ok('a teacher can be found by their teacher id', r.rows.length === 1 && /20007/.test(r.rows[0]), r.rows);
  r = page('#a-teachers', FIND('tch', 'Teacher 3'));
  ok('or by name', r.rows.some(x => /Teacher 3/.test(x)), r.rows);
  r = page('#a-teachers', FIND('tch', '', '2026-10-01', '2026-10-31'));
  ok('or by the month they joined', r.rows.length === 7 && /7/.test(r.count), [r.rows.length, r.count]);

  /* ---------- students CRM: the server does the paging, the bar carries the same controls ---------- */
  r = page('#a-students', LOOK('students'));
  ok('the students CRM has the search, both dates and the size choice', r.hasQ && r.hasFrom && r.hasTo && r.size === '10', r);
  ok('and says what can be searched', /id/i.test(r.ph) && /phone/i.test(r.ph), r.ph);

  /* ---------- the gateway order list ---------- */
  r = page('#a-payments', LOOK('payments'));
  ok('the gateway order list has one too', r.hasQ && r.hasFrom && r.hasTo && r.size === '10', r);

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) process.exit(1);
})();
