/* The pages a REAL admin gets where the sample page made up data or claimed to send things:
   payouts, subscriptions, schedule requests, support, teachers, student notes, manual payments and data export.
   Everything here is read from, or saved to, the database through portal-admin-sync.js (which loads before use).
   Nothing here sends money, e-mail or SMS, creates a login or changes an online order.
   The demo portal keeps the original pages. Loads after the original admin pages and before portal-admin-sync.js. */
(function () {
  'use strict';
  const PX = window.PX, A_ = window.CHAUTH; if (!PX || !A_) return;
  const { T, n, mny, esc, fd, ic } = PX, UI = PX.ui, DB = PX.DB, A = PX.ACT, F = PX.FORMS, L = CH.L;
  const real = () => !!(PX.realAdmin && PX.realAdmin());
  const may = c => !!(PX.adminSync && PX.adminSync.may(c));
  const sees = c => !!(PX.adminSync && PX.adminSync.sees(c));
  const today = () => PX.realDate();
  const day = iso => { const t = Date.parse(iso); return isFinite(t) ? new Date(t + 6 * 3600000).toISOString().slice(0, 10) : ''; };
  const date = d => (/^\d{4}-\d{2}-\d{2}$/.test(d || '') ? fd(d) : '—');
  const val = (o, k) => String((o && o[k]) || '').trim();
  /* the database refuses text that looks like an HTML tag, so such a "<" is written as "‹" */
  const cut = (v, max) => String(v || '').replace(/<(?=[a-zA-Z/!?])/g, '‹').trim().slice(0, max);
  const whole = v => (/^\d{1,8}$/.test(String(v).trim()) ? +v : NaN);
  const course = id => COURSES.concat(DB.offList || []).find(c => c.id === id);
  const teach = id => TEACHERS.find(t => t.id === id);
  const teachName = id => { const t = teach(id); return t ? L(t.n) : '—'; };
  const realTeachers = () => TEACHERS.filter(t => t.pid);
  const roCard = c => (may(c) ? '' : `<div class="alert warn ro-b">${ic('shield')}<div><b>${T('রিড-অনলি অ্যাক্সেস', 'Read-only access')}</b><p>${T('আপনি এই অংশটি দেখতে পারবেন, কিন্তু কিছু বদলাতে পারবেন না।', 'You can view this section but not change anything.')}</p></div></div>`);
  const small = x => (x ? `<small class="adm-sm">${esc(x)}</small>` : '');
  const btn = (act, text, attrs, kind) => `<button type="button" class="btn ${kind || 'btn-o'} btn-sm" data-pa="${act}" ${attrs || ''}>${text}</button>`;
  const table = (head, rows, empty) => (rows.length ? UI.tbl(head, rows) : UI.empty(empty));
  /* পাতা নম্বর (১ ২ ৩ ৪…): কোন পাতা দেখা হচ্ছে তা PX.S.tab[key]-এ থাকে */
  const PGSZ = 5, PGSZ2 = 10;
  const pgNum = (key, pages) => { const v = parseInt(PX.S.tab[key], 10); return Math.min(Math.max(1, pages), isFinite(v) && v > 0 ? v : 1); };
  const pgWin = (cur, pages) => { const a = []; if (pages <= 9) { for (let i = 1; i <= pages; i++) a.push(i); return a; } let e = Math.min(pages, Math.max(1, cur - 3) + 6), st = Math.max(1, e - 6); if (st > 1) a.push(1, 0); for (let i = st; i <= e; i++) a.push(i); if (e < pages) a.push(0, pages); return a; };
  /* mode 'find' pages a table filtered in the browser (PX.S.find), anything else pages one kept in PX.S.tab */
  const pager = (key, cur, pages, total, mode) => {
    const count = `<span class="pgr-c">${pages > 1 ? T(`মোট ${n(total)}টির মধ্যে পাতা ${n(cur)}/${n(pages)}`, `Page ${cur} of ${pages} · ${total} rows`) : T(`মোট ${n(total)}টি`, `${total} in total`)}</span>`;
    if (pages <= 1) return total ? `<div class="pgr">${count}</div>` : '';
    const at = p => (mode === 'find' ? `data-ad="cpage" data-k="${key}" data-p="${p}"` : `data-pa="tab" data-k="${key}" data-v="${p}"`);
    const b = p => p === 0 ? '<span class="pgr-g">…</span>' : `<button type="button" role="tab" class="pgr-b" aria-selected="${p === cur}" aria-label="${T('পাতা ', 'Page ')}${n(p)}" ${at(p)}>${n(p)}</button>`;
    const arrow = (to, lab, sym) => `<button type="button" class="pgr-b" aria-label="${lab}" ${at(to)}>${sym}</button>`;
    return `<div class="pgr" role="tablist">${cur > 1 ? arrow(cur - 1, T('আগের পাতা', 'Previous page'), '‹') : ''}${pgWin(cur, pages).map(b).join('')}${cur < pages ? arrow(cur + 1, T('পরের পাতা', 'Next page'), '›') : ''}${count}</div>`;
  };
  /* one list, filtered by what was typed in its own bar and cut to the page being looked at */
  const findRows = (k, list, keyOf, dateOf) => {
    const f = UI.findOf(k), q = String(f.q || '').trim().toLowerCase();
    const all = list.filter(x => {
      if (q && !String(keyOf(x) || '').toLowerCase().includes(q)) return false;
      const d = dateOf ? String(dateOf(x) || '').slice(0, 10) : '';
      if (f.from && (!d || d < f.from)) return false;
      if (f.to && (!d || d > f.to)) return false;
      return true;
    });
    const size = UI.SIZES.includes(+f.size) ? +f.size : 10;
    const pages = Math.max(1, Math.ceil(all.length / size));
    const page = Math.min(Math.max(1, +f.page || 1), pages);
    return { all, rows: all.slice((page - 1) * size, page * size), page, pages, size, total: all.length, q: f.q, f };
  };
  const findBar = (k, ph, count, dates) => UI.filterBar({ k, ph, f: UI.findOf(k), count, dates: dates !== false, max: today(), countLabel: T('মিলেছে', 'Found') });
  const findPager = (k, r) => pager(k, r.page, r.pages, r.total, 'find');
  const submit = text => `<div class="fld"><small class="err" role="alert"></small><button class="btn btn-p">${text}</button></div>`;
  const bad = (f, msg) => { const e = f.querySelector('.err'); if (e) e.textContent = msg; };
  /* replace a page only for a real admin */
  const page = (k, view) => { const orig = PX.sec.a[k]; PX.sec.a[k] = (...a) => (real() ? view(orig, ...a) : orig(...a)); };
  const done = msg => { PX.closeModal(); PX.toast(msg); PX.refresh(); };
  /* a handler that changes something runs only for a level that may save it */
  const writer = (c, fn) => (...a) => { if (real() && may(c)) return fn(...a); };
  /* the reason typed in a form is written into the saved change history */
  const note = reason => { (DB.audit = DB.audit || []).unshift({ at: new Date().toISOString().slice(0, 16).replace('T', ' '), role: 'a', act: 'void', label: '', reason }); };
  const stampNow = () => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 16).replace('T', ' ');   /* Dhaka time, for remark logs */

  const METHODS = () => [['bKash', T('বিকাশ', 'bKash')], ['Nagad', T('নগদ', 'Nagad')], ['Rocket', T('রকেট', 'Rocket')], ['Upay', T('উপায়', 'Upay')], ['Bank transfer', T('ব্যাংক ট্রান্সফার', 'Bank transfer')], ['GPay', 'GPay'], ['Cash', T('ক্যাশ', 'Cash')], ['Other', T('অন্যান্য', 'Other')]];
  const method = k => (METHODS().find(x => x[0] === k) || [k, k])[1];
  const refUsed = (list, ref, self) => list.some(x => x.id !== self && !x.voided && x.status !== 'voided' && x.ref && x.ref.toLowerCase() === ref.toLowerCase());

  /* ================= payouts ================= */
  const voidChip = reason => UI.chip(T('বাতিল', 'Cancelled'), 'bad') + small(reason);
  /* a teacher's saved payout account (from admin_records "teacher_payouts"), admin-entered earnings and the amount due */
  const accOf = id => (DB.tpayAcc || {})[id] || null;
  const WAL = { bkash: 'bKash', nagad: 'Nagad', rocket: 'Rocket', upay: 'Upay', gpay: 'GPay' };
  const accLine = a => a ? (a.method === 'bank' ? [a.bankName, a.accName, a.accNo, a.branch, a.routing ? T('রাউটিং ', 'Routing ') + a.routing : ''].filter(Boolean).join(' · ') : ((WAL[a.walletType] || String(a.walletType || '').toUpperCase()) + ' · ' + a.walletNo)) : '';
  const earnedOf = id => { const f = (DB.tflags || {})[id]; return f && +f.earned || 0; };
  const paidOf = id => DB.payouts.filter(p => p.tid === id && !p.voided).reduce((a, p) => a + (+p.amount || 0), 0);
  const dueOf = id => Math.max(0, earnedOf(id) - paidOf(id));
  const methodFor = acc => !acc ? '' : acc.method === 'bank' ? 'Bank transfer' : (WAL[acc.walletType] || 'Other');
  const isSuper = () => A_.level === 'super';   /* only a Super Admin may modify (edit / cancel) a recorded payout */
  /* a readable teacher name for a payout row, from the directory, their saved account, or the payout record itself */
  const nameOf = id => { const t = teach(id); if (t && t.pid) return L(t.n); const a = accOf(id); if (a && a.accName) return a.accName; const p = DB.payouts.find(x => x.tid === id); return p ? p.name : '—'; };
  const srcLabel = s => s === 'request' ? T('টিচার রিকোয়েস্ট', 'Teacher request') : s === 'admin' ? T('অ্যাডমিন-তৈরি', 'Admin-created') : '—';
  /* the record-a-payout dialog; reqId links it to a teacher's payout request (marked paid when the payout is recorded) */
  const poModal = (tid, reqId, amt) => {
    const t = teach(tid), acc = accOf(tid);
    PX.modal(`${T('পেআউট রেকর্ড', 'Record a payout')} — ${esc(t ? L(t.n) : tid)}`,
      `<dl class="sum"><div><dt>${T('মোট বাকি', 'Total due')}</dt><dd>${mny(dueOf(tid))}</dd></div><div><dt>${T('পরিশোধিত', 'Paid so far')}</dt><dd>${mny(paidOf(tid))}</dd></div></dl>
      <h4 class="sub">${T('টিচারের পে-আউট অ্যাকাউন্ট', 'Teacher payout account')}</h4>${acc ? `<p>${esc(accLine(acc))}</p>` : `<div class="alert warn"><div><p>${T('টিচার এখনো পে-আউট অ্যাকাউন্ট সেভ করেননি।', 'The teacher has not saved a payout account yet.')}</p></div></div>`}
      <p class="soft">${T('টাকা আগে নিজে পাঠান, তারপর রেফারেন্সসহ এখানে লিখে রাখুন। এখান থেকে কোনো টাকা যায় না।', 'Send the money yourself first, then record it here with the reference. No money is sent from this page.')}</p>
      <form data-pf="rpo" data-tid="${esc(tid)}" data-req="${esc(reqId || '')}" class="fgrid">
        ${UI.fi({ name: 'date', label: T('পেআউট তারিখ', 'Payout date'), type: 'date', val: today(), half: 1, req: 1 })}
        ${UI.fi({ name: 'amount', label: T('পরিমাণ ৳', 'Amount ৳'), type: 'number', val: amt || '', half: 1, req: 1, min: 1 })}
        ${UI.fi({ name: 'method', label: T('পেআউট মেথড', 'Payout method'), half: 1, req: 1, val: methodFor(acc), opts: METHODS() })}
        ${UI.fi({ name: 'ref', label: T('পেআউট রেফারেন্স (ট্রানজেকশন আইডি)', 'Payout reference (transaction ID)'), half: 1, req: 1 })}
        ${UI.fi({ name: 'note', label: T('নোট', 'Note'), rows: 2, req: 1 })}${submit(T('পেআউট সম্পন্ন করুন', 'Payout'))}</form>`, 1);
  };
  const stC = s => s === 'paid' ? UI.chip(T('পরিশোধিত', 'Paid'), 'ok') : s === 'approved' ? UI.chip(T('অনুমোদিত', 'Approved'), 'ok') : s === 'rejected' ? UI.chip(T('বাতিল', 'Rejected'), 'bad') : UI.chip(T('অপেক্ষমাণ', 'Pending'), 'warn');
  page('payouts', () => {
    const ids = realTeachers().map(t => t.id);
    DB.payouts.forEach(p => { if (!ids.includes(p.tid)) ids.push(p.tid); });
    Object.keys(DB.tpayAcc || {}).forEach(id => { if (!ids.includes(id)) ids.push(id); });
    /* pending-first payout requests */
    const reqs = (DB.payoutReqs || []).slice().sort((a, b) => (a.status === 'pending' ? -1 : 0) - (b.status === 'pending' ? -1 : 0));
    const pend = reqs.filter(r => r.status === 'pending');
    const reqOf = id => pend.filter(r => r.tid === id).reduce((a, r) => a + (+r.amount || 0), 0);
    const nameCell = id => { const t = teach(id); return `<b class="nm">${esc(nameOf(id))}</b>` + (t && t.pid ? small('ID ' + t.pid) : ''); };
    const accCell = id => { const acc = accOf(id); return acc ? esc(accLine(acc)) : UI.chip(T('নেই', 'None'), 'warn'); };
    const acts = id => { const t = teach(id); return may('payouts') && t && t.pid ? btn('earnset', T('আয়', 'Earned'), `data-tid="${esc(id)}"`) + ' ' + btn('rpoform', T('পেআউট', 'Pay out'), `data-tid="${esc(id)}"`, 'btn-p') : ''; };
    const HEAD = [T('টিচার', 'Teacher'), T('পে-আউট অ্যাকাউন্ট', 'Payout account'), T('আয়', 'Earned'), T('পরিশোধিত', 'Paid'), T('বাকি', 'Due')];

    /* ---- 1. পেআউট টোটাল: সব টিচার, নাম বা আইডি দিয়ে খুঁজে টিচারভিত্তিক দেখা যায় ---- */
    const totEarned = ids.reduce((a, id) => a + earnedOf(id), 0), totPaid = ids.reduce((a, id) => a + paidOf(id), 0), totDue = ids.reduce((a, id) => a + dueOf(id), 0);
    const totRows = ids.slice().sort((a, b) => dueOf(b) - dueOf(a) || earnedOf(b) - earnedOf(a)).map(id => [nameCell(id), accCell(id), mny(earnedOf(id)), mny(paidOf(id)), `<b>${mny(dueOf(id))}</b>`, acts(id)]);
    const card1 = UI.card(T('পেআউট টোটাল', 'Payout total'),
      `<div class="kpis">${UI.kpi(T('মোট আয় (টিচারের প্রাপ্য)', 'Total earned'), mny(totEarned))}${UI.kpi(T('মোট পরিশোধিত', 'Total paid'), mny(totPaid), '', 'ok')}${UI.kpi(T('মোট বাকি', 'Total due'), mny(totDue), '', totDue ? 'warn' : '')}${UI.kpi(T('টিচার', 'Teachers'), n(ids.length))}</div>
      <div class="fld po-q"><label for="po-q">${T('টিচার খুঁজুন', 'Search teacher')}</label><input id="po-q" type="text" data-poq placeholder="${T('নাম বা টিচার আইডি', 'Name or Teacher ID')}" autocomplete="off"></div>
      <div class="po-total">${table(HEAD.concat(['']), totRows, T('এখনো কোনো টিচার নেই', 'No teacher yet'))}<p class="soft" data-ponone hidden>${T('এই নামে কোনো টিচার পাওয়া যায়নি।', 'No teacher matches that search.')}</p></div>
      <p class="soft">${T('“আয়” অ্যাডমিন বসায় (এডিট করা যায়); বাকি = আয় − পরিশোধিত। পরিশোধিত স্বয়ংক্রিয়ভাবে পে-আউট রেকর্ড থেকে হিসাব হয়।', 'You set “Earned” (editable); Due = Earned − Paid. Paid is summed automatically from the payout records.')}</p>`);

    /* ---- 2. পেআউট ডিউ: যাদের টাকা এখনো বাকি, পাতায় ৫টি ---- */
    const dueIds = ids.filter(id => dueOf(id) > 0).sort((a, b) => dueOf(b) - dueOf(a));
    const dPages = Math.max(1, Math.ceil(dueIds.length / PGSZ)), dPg = pgNum('podue', dPages);
    const dueRows = dueIds.slice((dPg - 1) * PGSZ, dPg * PGSZ).map(id => [nameCell(id), accCell(id), mny(earnedOf(id)), mny(paidOf(id)), `<b>${mny(dueOf(id))}</b>`,
      reqOf(id) ? UI.chip(T('রিকোয়েস্ট ', 'Requested ') + mny(reqOf(id)), 'warn') : '—', acts(id)]);
    const reqRows = reqs.map(r => { const acc = accOf(r.tid); return [date(r.date), `<b class="nm">${esc(nameOf(r.tid) !== '—' ? nameOf(r.tid) : (r.name || r.tid))}</b>`, mny(r.amount), acc ? esc(accLine(acc)) : UI.chip(T('অ্যাকাউন্ট নেই', 'No account'), 'warn'), stC(r.status), esc(r.ref || '—'),
      r.status === 'pending' ? (may('payouts') ? btn('preqok', T('পেমেন্ট করুন', 'Pay now'), `data-id="${esc(r.id)}"`, 'btn-p') + ' ' + btn('preqno', T('বাতিল', 'Reject'), `data-id="${esc(r.id)}"`, 'btn-o danger') : '')
        : (r.status === 'rejected' ? '—' : UI.chip(T('পরিশোধিত', 'Paid'), 'ok'))]; });
    const card2 = UI.card(T('পেআউট ডিউ', 'Payout due'),
      `<h4 class="sub">${T('টিচারের পাঠানো পেআউট রিকোয়েস্ট', 'Payout requests from teachers')}</h4>` +
      table([T('তারিখ', 'Date'), T('টিচার', 'Teacher'), T('পরিমাণ', 'Amount'), T('অ্যাকাউন্ট', 'Account'), T('অবস্থা', 'Status'), T('রেফারেন্স', 'Reference'), ''], reqRows, T('এখনো কোনো পে-আউট রিকোয়েস্ট আসেনি।', 'No payout request yet.')) +
      `<h4 class="sub">${T('যাদের পেআউট এখনো বাকি', 'Teachers still owed')}</h4>` +
      table(HEAD.concat([T('রিকোয়েস্ট', 'Requested'), '']), dueRows, T('কারও পেআউট বাকি নেই।', 'No payout is due right now.')) + pager('podue', dPg, dPages, dueIds.length) +
      `<p class="soft">${T('পেআউট সম্পন্ন হলে টিচার এই তালিকা থেকে সরে “পেআউট ডান”-এ চলে যায়। কিছু টাকা এখনো বাকি থাকলে বাকিটা নিয়ে এখানেই থাকে।', 'Once a payout is recorded the teacher leaves this list for “Payout done”. If money is still owed, the remainder keeps them here.')}</p>`);

    /* ---- 3. পেআউট ডান: যে পেআউটগুলো হয়ে গেছে ---- */
    const done_ = DB.payouts.slice();
    const nPages = Math.max(1, Math.ceil(done_.length / PGSZ2)), nPg = pgNum('podone', nPages);
    const hist = done_.slice((nPg - 1) * PGSZ2, nPg * PGSZ2).map(p => [date(p.date), `<b class="nm">${esc(p.name)}</b>`, mny(p.amount), esc(method(p.method)), esc(p.ref), srcLabel(p.source), p.voided ? voidChip(p.voidReason) : UI.chip(T('পরিশোধিত', 'Paid'), 'ok'),
      btn('rpoview', T('বিস্তারিত', 'View'), `data-id="${esc(p.id)}"`) + (!p.voided && isSuper() ? ' ' + btn('rpoedit', T('এডিট', 'Edit'), `data-id="${esc(p.id)}"`) + ' ' + btn('rpovoid', T('বাতিল', 'Cancel'), `data-id="${esc(p.id)}"`, 'btn-o danger') : '')]);
    const card3 = UI.card(T('পেআউট ডান', 'Payout done'), PX.exportTop('a', 'payouts') +
      table([T('তারিখ', 'Date'), T('টিচার', 'Teacher'), T('পরিমাণ', 'Amount'), T('মেথড', 'Method'), T('রেফারেন্স', 'Reference'), T('উৎস', 'Source'), T('অবস্থা', 'Status'), ''], hist, T('এখনো কোনো পেআউট রেকর্ড নেই', 'No payout recorded yet')) + pager('podone', nPg, nPages, done_.length) +
      `<p class="soft">${isSuper() ? T('সুপার অ্যাডমিন রেকর্ড এডিট বা বাতিল করতে পারেন; বাতিল করলে মোট হিসাব থেকে বাদ যায়, তালিকায় থাকে।', 'A Super Admin can edit or cancel a record; cancelling removes it from the totals but keeps it in the list.') : T('অ্যাকাউন্টস রোল পেআউট তৈরি করতে পারে, কিন্তু রেকর্ড বদলাতে পারে না — শুধু সুপার অ্যাডমিন পারে।', 'The Accounts role can create payouts but cannot modify records — only a Super Admin can.')}</p>`);

    const createBtn = may('payouts') ? `<div class="po-actions">${btn('rpocreate', T('＋ নতুন পেআউট তৈরি করুন', '＋ Create payout'), '', 'btn-p')}</div>` : '';
    return roCard('payouts') + createBtn + card1 + card2 + card3;
  });
  /* Create payout: find the teacher by ID or name, then record the payout (source = admin) */
  A.rpocreate = writer('payouts', () => {
    const list = realTeachers().map(t => t.id);
    (DB.payoutReqs || []).forEach(r => { if (!list.includes(r.tid)) list.push(r.tid); });
    Object.keys(DB.tpayAcc || {}).forEach(id => { if (!list.includes(id)) list.push(id); });
    const rowsH = list.map(id => { const t = teach(id), acc = accOf(id), key = (nameOf(id) + ' ' + (t && t.pid ? t.pid : '') + ' ' + id).toLowerCase();
      return `<div class="rpo-row" data-k="${esc(key)}"><div><b>${esc(nameOf(id))}</b>${t && t.pid ? small('ID ' + t.pid) : ''}<div class="adm-sm soft">${acc ? esc(accLine(acc)) : T('পে-আউট অ্যাকাউন্ট নেই', 'No payout account')}</div></div><div class="rpo-right"><span><b>${mny(dueOf(id))}</b> ${T('বাকি', 'due')}</span>${btn('rposel', T('নির্বাচন', 'Select'), `data-tid="${esc(id)}"`, 'btn-p')}</div></div>`; }).join('');
    PX.modal(T('নতুন পেআউট — টিচার খুঁজুন', 'Create payout — find a teacher'),
      `<div class="fld"><input type="text" data-rpoq placeholder="${T('টিচার আইডি বা নাম দিয়ে খুঁজুন', 'Search by Teacher ID or name')}" autocomplete="off" aria-label="${T('টিচার খুঁজুন', 'Search teacher')}"></div><div class="rpo-list">${rowsH || UI.empty(T('কোনো টিচার নেই', 'No teacher found'))}</div>`);
  });
  A.rposel = writer('payouts', a => { const id = a.dataset.tid; poModal(id, '', dueOf(id) || ''); });
  /* View a payout record in detail (any payout-level admin); Edit is Super-only */
  const detailHtml = p => `<dl class="sum"><div><dt>${T('টিচার', 'Teacher')}</dt><dd>${esc(p.name)}</dd></div><div><dt>${T('পরিমাণ', 'Amount')}</dt><dd>${mny(p.amount)}</dd></div><div><dt>${T('মেথড', 'Method')}</dt><dd>${esc(method(p.method))}</dd></div><div><dt>${T('রেফারেন্স', 'Reference')}</dt><dd>${esc(p.ref)}</dd></div><div><dt>${T('তারিখ', 'Date')}</dt><dd>${date(p.date)}</dd></div><div><dt>${T('উৎস', 'Source')}</dt><dd>${srcLabel(p.source)}</dd></div><div><dt>${T('অবস্থা', 'Status')}</dt><dd>${p.voided ? T('বাতিল', 'Cancelled') : T('পরিশোধিত', 'Paid')}</dd></div><div><dt>${T('নোট', 'Note')}</dt><dd>${esc(p.note || '—')}</dd></div>${p.voided ? `<div><dt>${T('বাতিলের কারণ', 'Cancel reason')}</dt><dd>${esc(p.voidReason || '')}</dd></div>` : ''}</dl>`;
  A.rpoview = a => { const p = DB.payouts.find(x => x.id === a.dataset.id); if (p) PX.modal(T('পেআউট বিস্তারিত', 'Payout detail'), detailHtml(p)); };
  A.rpoedit = writer('payouts', a => { if (!isSuper()) return; const p = DB.payouts.find(x => x.id === a.dataset.id); if (!p || p.voided) return;
    PX.modal(T('পেআউট এডিট', 'Edit payout') + ' — ' + esc(p.name),
      `<form data-pf="rpoedit" data-id="${esc(p.id)}" class="fgrid">${UI.fi({ name: 'date', label: T('তারিখ', 'Date'), type: 'date', val: p.date, half: 1, req: 1 })}${UI.fi({ name: 'amount', label: T('পরিমাণ ৳', 'Amount ৳'), type: 'number', val: p.amount, half: 1, req: 1, min: 1 })}${UI.fi({ name: 'method', label: T('মেথড', 'Method'), half: 1, req: 1, val: p.method, opts: METHODS() })}${UI.fi({ name: 'ref', label: T('রেফারেন্স', 'Reference'), half: 1, req: 1, val: p.ref })}${UI.fi({ name: 'note', label: T('নোট', 'Note'), rows: 2, req: 1, val: p.note || '' })}${submit(T('পরিবর্তন সংরক্ষণ', 'Save changes'))}</form>`); });
  F.rpoedit = writer('payouts', (f, d) => {
    if (!isSuper()) return bad(f, T('শুধু সুপার অ্যাডমিন এডিট করতে পারেন', 'Only a Super Admin can edit'));
    const p = DB.payouts.find(x => x.id === f.dataset.id); if (!p || p.voided) return bad(f, T('রেকর্ড পাওয়া যায়নি', 'Record not found'));
    const amount = whole(d.amount), ref = cut(d.ref, 120), nt = cut(d.note, 1000);
    if (!d.date || d.date > today()) return bad(f, T('তারিখ আজকের বা আগের হতে হবে', 'Date cannot be in the future'));
    if (!(amount >= 1 && amount <= 1e7)) return bad(f, T('পরিমাণ পূর্ণ সংখ্যায় দিন', 'Enter a whole amount'));
    if (!ref) return bad(f, T('রেফারেন্স দিন', 'Enter the reference'));
    if (!nt) return bad(f, T('নোট দিন', 'Enter a note'));
    if (refUsed(DB.payouts, ref, p.id)) return bad(f, T('এই রেফারেন্স আগেই ব্যবহৃত', 'This reference is already used'));
    Object.assign(p, { amount, method: d.method, ref, date: d.date, note: nt });
    done(T('পেআউট আপডেট হয়েছে', 'Payout updated'));
  });
  A.rpoform = writer('payouts', a => { const t = teach(a.dataset.tid); if (!t) return; poModal(t.id, '', dueOf(t.id) || ''); });
  A.preqok = writer('payouts', a => { const r = (DB.payoutReqs || []).find(x => x.id === a.dataset.id); if (!r || r.status !== 'pending') return; poModal(r.tid, r.id, r.amount); });
  A.preqno = writer('payouts', a => { const r = (DB.payoutReqs || []).find(x => x.id === a.dataset.id); if (!r || r.status !== 'pending') return; r.status = 'rejected'; r.decidedAt = today(); done(T('রিকোয়েস্ট বাতিল হয়েছে', 'Request rejected')); });
  A.earnset = writer('payouts', a => { const t = teach(a.dataset.tid); if (!t) return; PX.modal(`${T('আয় সেট করুন', 'Set earned')} — ${esc(L(t.n))}`, `<form data-pf="earnsave" data-tid="${esc(t.id)}" class="fgrid">${UI.fi({ name: 'earned', label: T('মোট আয় ৳ (টিচারের প্রাপ্য)', 'Total earned ৳ (teacher payable)'), type: 'number', val: earnedOf(t.id), min: 0, req: 1 })}<div class="fld"><small class="soft">${T('বাকি = আয় − পরিশোধিত। পরিশোধিত স্বয়ংক্রিয়ভাবে হিসাব হয়।', 'Due = earned − paid. Paid is summed automatically.')}</small></div>${submit(T('সংরক্ষণ', 'Save'))}</form>`); });
  F.earnsave = writer('payouts', (f, d) => { const t = teach(f.dataset.tid); if (!t) return; const v = whole(d.earned); if (!(v >= 0)) return bad(f, T('সঠিক অঙ্ক দিন (পূর্ণ সংখ্যা)', 'Enter a valid whole amount')); DB.tflags[f.dataset.tid] = DB.tflags[f.dataset.tid] || { id: f.dataset.tid, name: cut(L(t.n), 200) || '—', share: null, banned: false, note: '' }; DB.tflags[f.dataset.tid].earned = v; done(T('আয় সংরক্ষিত হয়েছে', 'Earned saved')); });
  F.rpo = writer('payouts', (f, d) => {
    const tid = f.dataset.tid, t = teach(tid), amount = whole(d.amount), ref = cut(d.ref, 120), reqId = f.dataset.req;
    if (!tid) return;
    const nm = cut(t ? L(t.n) : ((accOf(tid) || {}).accName || (((DB.payoutReqs || []).find(x => x.id === reqId) || {}).name) || tid), 200) || '—';
    if (!d.date || d.date > today()) return bad(f, T('পেআউট তারিখ আজকের বা আগের হতে হবে', 'Payout date cannot be in the future'));
    if (!(amount >= 1 && amount <= 1e7)) return bad(f, T('পরিমাণ পূর্ণ সংখ্যায় দিন (১ থেকে ১ কোটি)', 'Enter a whole amount from 1 to 10,000,000'));
    if (!ref) return bad(f, T('রেফারেন্স দিন', 'Enter the reference'));
    if (!cut(d.note, 1000)) return bad(f, T('নোট দিন', 'Enter a note'));
    if (refUsed(DB.payouts, ref)) return bad(f, T('এই রেফারেন্স আগেই ব্যবহৃত', 'This reference is already used'));
    PX.confirm('accept', `${nm} — ${mny(amount)} · ${ref}`, () => {
      const rec = { id: 'po' + PX.newId(), tid, name: nm, amount, method: d.method, ref, date: d.date, note: cut(d.note, 1000), voided: false, voidReason: '' };
      Object.assign(rec, reqId ? { source: 'request', reqId } : { source: 'admin' });
      DB.payouts.unshift(rec);
      if (reqId) { const r = (DB.payoutReqs || []).find(x => x.id === reqId); if (r && r.status === 'pending') { r.status = 'paid'; r.ref = ref; r.decidedAt = today(); } }
      done(T('পেআউট সম্পন্ন হয়েছে', 'Payout completed'));
    });
  });
  const voidForm = (form, id, text) => PX.modal(T('এন্ট্রি বাতিল', 'Cancel this entry'), `<p>${text}</p><p class="soft">${T('বাতিল করলে আর ফেরানো যাবে না।', 'This cannot be undone.')}</p><form data-pf="${form}" data-id="${esc(id)}" class="fgrid">${UI.fi({ name: 'reason', label: T('বাতিলের কারণ', 'Reason'), rows: 2, req: 1 })}${submit(T('বাতিল নিশ্চিত করুন', 'Confirm cancel'))}</form>`);
  A.rpovoid = writer('payouts', a => { const p = DB.payouts.find(x => x.id === a.dataset.id); if (p && !p.voided) voidForm('rpovoid', p.id, `<b>${esc(p.name)}</b> · ${mny(p.amount)} · ${esc(p.ref)}`); });
  F.rpovoid = writer('payouts', (f, d) => {
    const p = DB.payouts.find(x => x.id === f.dataset.id), why = cut(d.reason, 500); if (!p || p.voided) return;
    if (why.length < 3) return bad(f, T('কারণ লিখুন (কমপক্ষে ৩ অক্ষর)', 'Write a reason (at least 3 characters)'));
    p.voided = true; p.voidReason = why; note(why); done(T('এন্ট্রি বাতিল হয়েছে', 'Entry cancelled'));
  });

  /* ================= manual payments (shown under the online orders) ================= */
  const mpChip = p => (p.status === 'voided' ? voidChip(p.voidReason) : p.status === 'confirmed' ? UI.chip(T('নিশ্চিত', 'Confirmed'), 'ok') : UI.chip(T('অপেক্ষমাণ', 'Pending'), 'warn'));
  const manualCard = () => {
    const l = DB.manualPays, ok = l.filter(p => p.status === 'confirmed');
    /* searched on the student's name, contact (phone or e-mail), course and reference, within a date range */
    const r = findRows('manual', l, p => [p.name, p.contact, p.course, p.ref, p.note].filter(Boolean).join(' '), p => p.date);
    const rows = r.rows.map(p => [date(p.date), `<b class="nm">${esc(p.name)}</b>${small(p.contact)}`, esc(p.course), mny(p.amount) + (p.discount ? small(T('ছাড় ', 'Discount ') + mny(p.discount)) : ''), esc(method(p.method)) + small(p.ref) + small(p.note), mpChip(p),
      may('manual_payments') && p.status !== 'voided' ? (p.status === 'pending' ? btn('rmpok', T('নিশ্চিত করুন', 'Confirm'), `data-id="${esc(p.id)}"`, 'btn-p') + ' ' : '') + btn('rmpvoid', T('বাতিল', 'Cancel'), `data-id="${esc(p.id)}"`) : '']);
    return UI.card(T('ম্যানুয়াল পেমেন্ট (গেটওয়ের বাইরে)', 'Manual payments (outside the gateway)'), `<div class="bar-t"><span class="soft">${T('নিশ্চিত মোট', 'Confirmed total')}: <b>${mny(ok.reduce((a, p) => a + p.amount, 0))}</b></span><span class="bar-b">${may('manual_payments') ? btn('rmpform', ic('plus') + ' ' + T('নতুন এন্ট্রি', 'New entry'), '', 'btn-p') : ''} ${PX.exportBtns('a', 'manual')}</span></div>` +
      findBar('manual', T('স্টুডেন্টের নাম, ফোন, ইমেইল বা রেফারেন্স', 'Student name, phone, e-mail or reference'), r.total) +
      table([T('তারিখ', 'Date'), T('স্টুডেন্ট', 'Student'), T('কোর্স / পণ্য', 'Course / item'), T('পরিমাণ', 'Amount'), T('মাধ্যম ও রেফারেন্স', 'Method and reference'), T('অবস্থা', 'Status'), ''], rows,
        r.q || r.f.from || r.f.to ? T('এই খোঁজে কিছু মেলেনি', 'Nothing matches that search') : T('এখনো কোনো ম্যানুয়াল এন্ট্রি নেই', 'No manual entry yet')) + findPager('manual', r));
  };
  A.rmpform = writer('manual_payments', () => PX.modal(T('ম্যানুয়াল পেমেন্ট এন্ট্রি', 'Manual payment entry'), `<form data-pf="rmp" class="fgrid">
    ${UI.fi({ name: 'name', label: T('স্টুডেন্টের নাম', 'Student name'), req: 1, half: 1 })}
    ${UI.fi({ name: 'contact', label: T('ফোন বা ইমেইল', 'Phone or e-mail'), half: 1 })}
    ${UI.fi({ name: 'cid', label: T('কোর্স', 'Course'), opts: [['', T('— তালিকায় নেই (নিচে লিখুন) —', '— not listed (type below) —')]].concat(COURSES.map(c => [c.id, L(c.title)])) })}
    ${UI.fi({ name: 'other', label: T('কোর্স বা পণ্যের নাম (তালিকায় না থাকলে)', 'Course or item name (if not listed)') })}
    ${UI.fi({ name: 'amount', label: T('পাওয়া টাকা ৳', 'Amount received ৳'), type: 'number', req: 1, half: 1, min: 1 })}
    ${UI.fi({ name: 'discount', label: T('ছাড় ৳ (ঐচ্ছিক)', 'Discount ৳ (optional)'), type: 'number', half: 1, min: 0 })}
    ${UI.fi({ name: 'method', label: T('মাধ্যম', 'Method'), half: 1, opts: METHODS() })}
    ${UI.fi({ name: 'date', label: T('তারিখ', 'Date'), type: 'date', val: today(), half: 1, req: 1 })}
    ${UI.fi({ name: 'ref', label: T('রেফারেন্স (নিশ্চিত করার আগে লাগবে)', 'Reference (needed to confirm)') })}
    ${UI.fi({ name: 'note', label: T('নোট (ঐচ্ছিক)', 'Note (optional)'), rows: 2 })}${submit(T('যোগ করুন', 'Add'))}</form>`, 1));
  F.rmp = writer('manual_payments', (f, d) => {
    const c = d.cid ? course(d.cid) : null, name = cut(d.name, 120), item = c ? cut(L(c.title), 260) : cut(d.other, 260), amount = whole(d.amount), disc = val(d, 'discount') ? whole(d.discount) : 0, ref = cut(d.ref, 120);
    if (!name) return bad(f, T('স্টুডেন্টের নাম দিন', 'Enter the student name'));
    if (!item) return bad(f, T('কোর্স বেছে নিন অথবা নাম লিখুন', 'Choose a course or type its name'));
    if (!(amount >= 1 && amount <= 1e7)) return bad(f, T('পরিমাণ পূর্ণ সংখ্যায় দিন (১ থেকে ১ কোটি)', 'Enter a whole amount from 1 to 10,000,000'));
    if (!(disc >= 0 && disc <= 1e7)) return bad(f, T('ছাড় পূর্ণ সংখ্যায় দিন', 'Enter the discount as a whole number'));
    if (!d.date || d.date > today()) return bad(f, T('তারিখ আজকের বা আগের হতে হবে', 'The date cannot be in the future'));
    if (ref && refUsed(DB.manualPays, ref)) return bad(f, T('এই রেফারেন্স আগেই ব্যবহৃত', 'This reference is already used'));
    DB.manualPays.unshift({ id: 'mp' + PX.newId(), name, contact: cut(d.contact, 200), cid: c ? c.id : '', course: item, amount, discount: disc, method: d.method, ref, note: cut(d.note, 1000), date: d.date, status: 'pending', voidReason: '' });
    done(T('এন্ট্রি যোগ হয়েছে (অপেক্ষমাণ)', 'Entry added (pending)'));
  });
  A.rmpok = writer('manual_payments', a => {
    const p = DB.manualPays.find(x => x.id === a.dataset.id); if (!p || p.status !== 'pending') return;
    PX.modal(T('পেমেন্ট নিশ্চিত করুন', 'Confirm payment'), `<p><b>${esc(p.name)}</b> · ${esc(p.course)}</p><form data-pf="rmpok" data-id="${esc(p.id)}" class="fgrid">
      ${UI.fi({ name: 'amount', label: T('পাওয়া টাকা ৳', 'Amount received ৳'), type: 'number', val: p.amount, req: 1, half: 1, min: 1 })}
      ${UI.fi({ name: 'method', label: T('মাধ্যম', 'Method'), val: p.method, half: 1, opts: METHODS() })}
      ${UI.fi({ name: 'ref', label: T('রেফারেন্স (কমপক্ষে ৪ অক্ষর)', 'Reference (at least 4 characters)'), val: p.ref, req: 1 })}
      <div class="fld"><small class="soft">${T('নিশ্চিত করার পর পরিমাণ ও রেফারেন্স আর বদলানো যাবে না।', 'After confirming, the amount and reference cannot be changed.')}</small></div>${submit(T('নিশ্চিত করুন', 'Confirm'))}</form>`);
  });
  F.rmpok = writer('manual_payments', (f, d) => {
    const p = DB.manualPays.find(x => x.id === f.dataset.id), amount = whole(d.amount), ref = cut(d.ref, 120); if (!p || p.status !== 'pending') return;
    if (!(amount >= 1 && amount <= 1e7)) return bad(f, T('পরিমাণ পূর্ণ সংখ্যায় দিন', 'Enter a whole amount'));
    if (ref.length < 4) return bad(f, T('রেফারেন্স দিন (কমপক্ষে ৪ অক্ষর)', 'Enter the reference (at least 4 characters)'));
    if (refUsed(DB.manualPays, ref, p.id)) return bad(f, T('এই রেফারেন্স আগেই ব্যবহৃত', 'This reference is already used'));
    Object.assign(p, { amount, method: d.method, ref, status: 'confirmed' }); done(T('পেমেন্ট নিশ্চিত হয়েছে', 'Payment confirmed'));
  });
  A.rmpvoid = writer('manual_payments', a => { const p = DB.manualPays.find(x => x.id === a.dataset.id); if (p && p.status !== 'voided') voidForm('rmpvoid', p.id, `<b>${esc(p.name)}</b> · ${mny(p.amount)} · ${esc(p.course)}`); });
  F.rmpvoid = writer('manual_payments', (f, d) => {
    const p = DB.manualPays.find(x => x.id === f.dataset.id), why = cut(d.reason, 500); if (!p || p.status === 'voided') return;
    if (why.length < 3) return bad(f, T('কারণ লিখুন (কমপক্ষে ৩ অক্ষর)', 'Write a reason (at least 3 characters)'));
    p.status = 'voided'; p.voidReason = why; note(why); done(T('এন্ট্রি বাতিল হয়েছে', 'Entry cancelled'));
  });

  /* ================= student notes (a column of the live student list) ================= */
  const stuCell = u => {
    const x = DB.stuNotes[u.id] || {};
    return (x.blocked ? UI.chip(T('ব্লক চিহ্ন', 'Block mark'), 'bad') + ' ' : '') + (x.note ? small(x.note.length > 80 ? x.note.slice(0, 80) + '…' : x.note) : '') +
      (may('student_notes') ? btn('rsnform', x.note || x.blocked ? T('বদলান', 'Edit') : T('নোট', 'Note'), `data-id="${esc(u.id)}" data-name="${esc(u.name || u.email || '')}"`) : x.note || x.blocked ? '' : '—');
  };
  A.rsnform = writer('student_notes', a => {
    const x = DB.stuNotes[a.dataset.id] || {};
    PX.modal(`${T('স্টুডেন্ট নোট', 'Student note')} — ${esc(a.dataset.name)}`, `<form data-pf="rsn" data-id="${esc(a.dataset.id)}" data-name="${esc(a.dataset.name)}" class="fgrid">${UI.fi({ name: 'note', label: T('নোট (শুধু অ্যাডমিন দেখবে)', 'Note (admins only)'), rows: 4, val: x.note || '' })}
      <label class="ck"><input type="checkbox" name="blocked" value="1" ${x.blocked ? 'checked' : ''}><span>${T('ব্লক চিহ্ন দিন (এখনো কার্যকর নয়)', 'Mark as blocked (no effect yet)')}</span></label>${submit(T('সংরক্ষণ', 'Save'))}</form>`);
  });
  F.rsn = writer('student_notes', (f, d) => {
    const id = f.dataset.id, prev = DB.stuNotes[id] || {};
    const rec = { id, name: cut(f.dataset.name, 200), note: cut(d.note, 3000), blocked: !!(d.blocked || []).length };
    const phone = cut(d.phone, 40); if (phone) rec.phone = phone; else if (prev.phone) rec.phone = prev.phone;
    const remarks = (prev.remarks || []).slice(), rm = cut(d.remark, 2000);
    if (rm) remarks.unshift({ at: stampNow(), text: rm });
    if (remarks.length) rec.remarks = remarks.slice(0, 100);
    DB.stuNotes[id] = rec; done(T('সংরক্ষিত হয়েছে', 'Saved'));
  });

  /* ================= teachers ================= */
  const groupOf = id => DB.tgroups.find(g => g.members.includes(id));
  page('teachers', orig => {
    const tab = PX.S.tab.tg || 'list';
    if (tab === 'groups') return orig();
    /* searched on the teacher id, name or e-mail, within the dates they joined */
    const r = findRows('tch', realTeachers(), t => [t.pid, L(t.n), t.n && t.n.en, t.email].filter(Boolean).join(' '), t => day(t.joined));
    const rows = r.rows.map(t => {
      const x = DB.tflags[t.id] || {}, g = groupOf(t.id), custom = typeof x.share === 'number';
      return [PX.idc(t.pid), `<b class="nm">${esc(L(t.n))}</b>`, esc(t.email || '—'), t.joined ? date(day(t.joined)) : '—', custom ? UI.chip(T('কাস্টম ', 'Custom ') + n(x.share) + '%', 'warn') : g ? UI.chip(esc(g.name), 'info') : `<small class="soft">${T('ডিফল্ট', 'Default')}</small>`,
        n(COURSES.filter(c => c.teacher === t.id).length), (x.banned ? UI.chip(T('ব্যান চিহ্ন', 'Ban mark'), 'bad') : UI.chip(T('সক্রিয়', 'Active'), 'ok')) + small(x.note), btn('tchview', T('ভিউ', 'View'), `data-id="${esc(t.id)}"`)];
    });
    return roCard('teacher_flags') + UI.tabs('tg', [['list', T('সব টিচার', 'All teachers')], ['groups', T('গ্রুপ ও পেমেন্ট টার্ম', 'Groups & payment terms')]], tab) +
      UI.card(T('অনুমোদিত টিচার', 'Approved teachers'), PX.exportTop('a', 'teachers') +
        findBar('tch', T('টিচার আইডি, নাম বা ইমেইল', 'Teacher id, name or e-mail'), r.total) +
        table([T('আইডি', 'ID'), T('নাম', 'Name'), T('ইমেইল', 'Email'), T('যোগ দিয়েছেন', 'Joined'), T('পেমেন্ট টার্ম', 'Payment term'), T('কোর্স', 'Courses'), T('অবস্থা', 'Status'), ''], rows,
          r.q || r.f.from || r.f.to ? T('এই খোঁজে কোনো টিচার মেলেনি', 'No teacher matches that search') : T('এখনো কোনো অনুমোদিত টিচার নেই। "টিচার আবেদন" পেজে অনুমোদন করলে এখানে আসবে।', 'No approved teacher yet. Approve one on the "Teacher applications" page.')) + findPager('tch', r));
  });
  A.rtfform = writer('teacher_flags', a => {
    const t = teach(a.dataset.id); if (!t) return; const x = DB.tflags[t.id] || {};
    PX.modal(esc(L(t.n)), `<form data-pf="rtf" data-id="${esc(t.id)}" class="fgrid">${UI.fi({ name: 'share', label: T('এই টিচারের কোম্পানি শেয়ার % (খালি = গ্রুপ বা ডিফল্ট)', 'Company share % for this teacher (empty = group or default)'), val: typeof x.share === 'number' ? x.share : '' })}
      ${UI.fi({ name: 'note', label: T('নোট (শুধু অ্যাডমিন দেখবে)', 'Note (admins only)'), rows: 3, val: x.note || '' })}
      <label class="ck"><input type="checkbox" name="banned" value="1" ${x.banned ? 'checked' : ''}><span>${T('ব্যান চিহ্ন দিন (এখনো কার্যকর নয়)', 'Mark as banned (no effect yet)')}</span></label>${submit(T('সংরক্ষণ', 'Save'))}</form>`);
  });
  F.rtf = writer('teacher_flags', (f, d) => {
    const t = teach(f.dataset.id), raw = val(d, 'share'), share = raw === '' ? null : Number(raw); if (!t) return;
    if (share !== null && !(share >= 0 && share <= 100)) return bad(f, T('শেয়ার ০ থেকে ১০০ এর মধ্যে দিন', 'Share must be from 0 to 100'));
    const prev = DB.tflags[t.id] || {};
    const rec = { id: t.id, name: cut(L(t.n), 200), share, banned: !!(d.banned || []).length, note: cut(d.note, 1000) };
    if (typeof prev.earned === 'number') rec.earned = prev.earned;   /* keep the admin-set earned amount (set on the Payouts page) */
    const phone = cut(d.phone, 40); if (phone) rec.phone = phone; else if (prev.phone) rec.phone = prev.phone;
    const remarks = (prev.remarks || []).slice(), rm = cut(d.remark, 2000);
    if (rm) remarks.unshift({ at: stampNow(), text: rm });
    if (remarks.length) rec.remarks = remarks.slice(0, 100);
    DB.tflags[t.id] = rec; done(T('সংরক্ষিত', 'Saved'));
  });
  /* teacher profile: details + courses + editable flags/notes with an update remark (earnings & payouts live on the Payouts page) */
  A.tchview = a => {
    const t = teach(a.dataset.id); if (!t) return; const x = DB.tflags[t.id] || {}, g = groupOf(t.id);
    const cs = COURSES.filter(c => c.teacher === t.id);
    const term = typeof x.share === 'number' ? T('কাস্টম ', 'Custom ') + n(x.share) + '%' : g ? esc(g.name) : T('ডিফল্ট', 'Default');
    const kvs = `<dl class="prof-kv">${[[T('আইডি', 'ID'), PX.idc(t.pid)], [T('নাম', 'Name'), esc(L(t.n))], [T('ইমেইল', 'Email'), esc(t.email || '—')], [T('ফোন', 'Phone'), esc(x.phone || '—')], [T('যোগ দিয়েছেন', 'Joined'), t.joined ? date(day(t.joined)) : '—'], [T('পেমেন্ট টার্ম', 'Payment term'), term], [T('অবস্থা', 'Status'), x.banned ? UI.chip(T('ব্যান চিহ্ন', 'Ban mark'), 'bad') : UI.chip(T('সক্রিয়', 'Active'), 'ok')]].map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('')}</dl>`;
    const courses = cs.length ? `<ul class="prof-enr">${cs.map(c => `<li><b>${esc(L(c.title))}</b> <small>${c.state === 'live' ? T('লাইভ', 'Live') : T('বন্ধ', 'Off')}</small></li>`).join('')}</ul>` : `<p class="mute">${T('কোনো কোর্স নেই।', 'No courses.')}</p>`;
    const remarks = (x.remarks || []).length ? `<ul class="prof-rem">${x.remarks.map(r => `<li><small>${esc(r.at)}</small> ${esc(r.text)}</li>`).join('')}</ul>` : `<p class="mute">${T('কোনো রিমার্ক নেই।', 'No remarks yet.')}</p>`;
    const form = may('teacher_flags')
      ? `<form data-pf="rtf" data-id="${esc(t.id)}" class="fgrid"><div class="fld half"><label for="rtf-ph">${T('ফোন', 'Phone')}</label><input id="rtf-ph" name="phone" type="text" value="${esc(x.phone || '')}"></div><div class="fld half"><label for="rtf-sh">${T('কোম্পানি শেয়ার % (খালি = ডিফল্ট)', 'Company share % (empty = default)')}</label><input id="rtf-sh" name="share" type="number" value="${typeof x.share === 'number' ? x.share : ''}"></div><div class="fld"><label class="ck"><input type="checkbox" name="banned" value="1" ${x.banned ? 'checked' : ''}> ${T('ব্যান চিহ্ন দিন', 'Mark as banned')}</label></div><div class="fld"><label for="rtf-note">${T('অ্যাডমিন নোট', 'Admin note')}</label><textarea id="rtf-note" name="note" rows="3">${esc(x.note || '')}</textarea></div><div class="fld"><label for="rtf-rm">${T('আপডেট রিমার্ক (ঐচ্ছিক)', 'Update remark (optional)')}</label><input id="rtf-rm" name="remark" type="text"></div><div class="fld"><small class="err" role="alert"></small><button class="btn btn-p btn-sm">${T('সংরক্ষণ', 'Save')}</button></div></form>`
      : `<p class="mute">${T('আপনার লেভেলে এডিট করার অনুমতি নেই।', 'Your level cannot edit this.')}</p>`;
    PX.modal(L(t.n),
      kvs + `<h4 class="sub">${T('কোর্স', 'Courses')} (${n(cs.length)})</h4>${courses}` +
      `<p class="soft">${T('আয় ও পে-আউটের বিস্তারিত “পেআউট ও আয়” পেজে।', 'Earnings & payout details are on the “Payouts & earnings” page.')}</p>` +
      `<h4 class="sub">${T('শেয়ার, চিহ্ন ও নোট', 'Share, mark & note')}</h4>${form}` +
      `<h4 class="sub">${T('রিমার্ক লগ', 'Remark log')}</h4>${remarks}`);
  };

  /* ================= site errors: what broke in a visitor's browser ================= */
  page('errors', () => {
    const rows = (DB.jsErrors || []).slice().sort((x, y) => (+y.count || 1) - (+x.count || 1) || String(y.at).localeCompare(String(x.at)));
    const WHO = { visitor: T('ভিজিটর', 'Visitor'), student: T('স্টুডেন্ট', 'Student'), teacher: T('টিচার', 'Teacher'), admin: T('অ্যাডমিন', 'Admin') };
    const where = e => [e.page, e.hash].filter(Boolean).join(' ') || '—';
    const src = e => (e.src ? String(e.src).split('/').pop() + (e.line ? ':' + n(e.line) : '') : '—');
    const body = rows.length ? UI.tbl(
      [T('কতবার', 'Times'), T('এরর', 'Error'), T('কোন পেজে', 'Where'), T('কোন ফাইলে', 'File'), T('কে দেখেছে', 'Seen by'), T('প্রথম', 'First'), T('শেষ', 'Last'), ''],
      rows.map(e => [n(+e.count || 1), `<b class="nm">${esc(String(e.msg || '').slice(0, 140))}</b>${e.stack ? small(String(e.stack).split('\n')[0].slice(0, 120)) : ''}`,
        esc(where(e)), esc(src(e)), esc(WHO[e.role] || e.role || '—'), date(String(e.first || '').slice(0, 10)), date(String(e.at || '').slice(0, 10)),
        may('js_errors') ? btn('jserrdel', T('মুছুন', 'Clear'), `data-id="${esc(e.id)}"`) : ''])) : UI.empty(T('এখনো কোনো এরর আসেনি — এটাই ভালো খবর।', 'No errors have come in — which is the good news.'));
    return UI.card(T('সাইটের এরর', 'Site errors'), `<p class="soft">${T('কোনো ভিজিটরের ব্রাউজারে পেজ ভেঙে গেলে তা এখানে জমা হয়। একই এরর বারবার হলে একটি সারিতেই গণনা হয়। স্টুডেন্টের নাম, ইমেইল বা অ্যাকাউন্ট কিছুই রাখা হয় না।', 'When a page breaks in a visitor’s browser it is collected here. The same error is counted on one row. No name, e-mail or account is kept.')}</p>` + body);
  });
  A.jserrdel = writer('js_errors', a => {
    const e = (DB.jsErrors || []).find(x => x.id === a.dataset.id); if (!e) return;
    PX.confirm('del', String(e.msg || '').slice(0, 120), () => {
      const i = DB.jsErrors.indexOf(e); if (i >= 0) DB.jsErrors.splice(i, 1); done(T('মুছে ফেলা হয়েছে', 'Cleared'));
    });
  });

  /* ================= subscriptions: made from successful payments ================= */
  /* months between payments for an order's plan; 0 = paid once */
  const months = o => { if (o.plan === 'month') return 1; const c = course(o.cid), opts = c && c.plans && c.plans[o.fmt], p = opts && opts.find(x => x.key === o.plan); return p ? p.m : o.kind === 'sub' ? 1 : 0; };
  const hash = s => { let a = 2166136261, b = 5381; for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 16777619) >>> 0; b = (Math.imul(b, 33) + s.charCodeAt(i)) >>> 0; } return a.toString(36) + b.toString(36); };
  const addDaysD = (d, k) => { const t = new Date(String(d).slice(0, 10) + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); };
  const addMonths = (d, m) => { const [y, mo, dd] = d.split('-').map(Number), last = new Date(Date.UTC(y, mo - 1 + m + 1, 0)).getUTCDate(); return new Date(Date.UTC(y, mo - 1 + m, Math.min(dd, last))).toISOString().slice(0, 10); };
  const subscriptions = () => {
    const by = new Map();
    DB.subOrders.slice().sort((a, b) => String(a.at).localeCompare(String(b.at))).forEach(o => {
      const m = months(o); if (!m) return;
      /* the id an admin's decision is saved under: the account and the course, so server/subs.js finds it.
         An old order with no account id falls back to the hashed contact, as before. */
      const who = String(o.phone || o.email || o.name || '').trim().toLowerCase();
      const id = o.uid ? o.uid + '__' + o.cid : 's_' + hash([who, o.cid, o.fmt, o.sandbox ? 'test' : 'live'].join('|'));
      const x = by.get(id) || { id, count: 0 }; Object.assign(x, { uid: o.uid || '', cid: o.cid || '', name: o.name, phone: o.phone, email: o.email, course: o.product || o.cid, amount: o.amount, m, last: day(o.at), sandbox: o.sandbox }); x.count++; by.set(id, x);
    });
    return [...by.values()].map(x => Object.assign(x, { next: x.last ? addMonths(x.last, x.m) : '' })).sort((a, b) => String(a.next).localeCompare(String(b.next)));
  };
  /* প্ল্যানের নাম: ০ মাস = একবারে পুরো টাকা, ১ = মাসিক, বাকিগুলো যত মাসে একবার */
  const planLab = m => m === 0 ? T('একবারে পুরো', 'One-time') : m === 1 ? T('মাসিক', 'Monthly') : T(n(m) + ' মাসে একবার', 'Every ' + m + ' months');
  const fmtLab = f => f === 'one' ? T('১-টু-১', 'One-to-one') : f === 'group' ? T('গ্রুপ', 'Group') : (f ? esc(f) : '—');
  /* সাবস্ক্রিপশন ও স্টুডেন্ট পেমেন্ট — একই পাতায়, প্যাকেজ ধরে ধরে দেখা যায় */
  const subsPayView = () => {
    const orders = DB.subOrders.slice().sort((a, b) => String(b.at).localeCompare(String(a.at)));
    const ms = []; orders.forEach(o => { const m = months(o); if (!ms.includes(m)) ms.push(m); });
    ms.sort((a, b) => a - b);
    const cur = PX.S.tab.spf || 'all', sel = cur === 'all' ? null : +cur.slice(1);
    const mine = o => sel === null || months(o) === sel;
    const subsList = subscriptions();
    const closedNow = subsList.filter(x => { const f = DB.subFlags[x.id] || {}; const waived = Math.max(0, +f.waived || 0); const nextReal = waived && x.last ? addMonths(x.next, waived * x.m) : x.next; return f.blocked || (nextReal && nextReal <= today() && !(f.graceTo && f.graceTo >= today())); }).length;
    const tabs = UI.tabs('spf', [['all', T('সব প্যাকেজ', 'All packages') + ' (' + n(orders.length) + ')']].concat(ms.map(m => ['m' + m, planLab(m) + ' (' + n(orders.filter(o => months(o) === m).length) + ')'])), cur);

    /* searched on the payer's name, phone, e-mail, account id, order id or transaction id, within a date range */
    const pk = o => [o.name, o.phone, o.email, o.uid, o.orderId, o.txn, o.product, o.cid].filter(Boolean).join(' ');
    const pr = findRows('subpay', orders.filter(mine), pk, o => day(o.at));
    const payRows = pr.rows.map(o => [date(day(o.at)), `<b class="nm">${esc(o.name || '—')}</b>${small([o.phone, o.email].filter(Boolean).join(' · '))}`,
      esc(o.product || o.cid || '—'), planLab(months(o)), fmtLab(o.fmt), mny(o.amount), PX.idc(String(o.orderId || '—')) + small(o.txn), o.sandbox ? UI.chip(T('পরীক্ষা', 'Test'), 'warn') : UI.chip(T('লাইভ', 'Live'), 'ok')]);
    const payCard = UI.card(T('প্যাকেজ অনুযায়ী পেমেন্ট', 'Payments by package'), tabs +
      findBar('subpay', T('স্টুডেন্ট আইডি, ফোন, ইমেইল, অর্ডার বা ট্রানজেকশন আইডি', 'Student id, phone, e-mail, order or transaction id'), pr.total) +
      table([T('তারিখ', 'Date'), T('স্টুডেন্ট', 'Student'), T('কোর্স', 'Course'), T('প্যাকেজ', 'Package'), T('ফরম্যাট', 'Format'), T('পরিমাণ', 'Amount'), T('অর্ডার / ট্রানজেকশন', 'Order / transaction'), T('ধরন', 'Mode')], payRows,
        pr.q || pr.f.from || pr.f.to ? T('এই খোঁজে কিছু মেলেনি', 'Nothing matches that search') : T('এই প্যাকেজে এখনো কোনো পেমেন্ট নেই', 'No payment in this package yet')) + findPager('subpay', pr));

    const sk = x => [x.name, x.phone, x.email, x.uid, x.course, x.cid].filter(Boolean).join(' ');
    const sr = findRows('subs', subsList.filter(x => sel === null || x.m === sel), sk, x => x.last);
    const rows = sr.rows.map(x => {
      const f = DB.subFlags[x.id] || {};
      /* an instalment forgiven by an admin counts as paid, so the real next due date moves with it */
      const waived = Math.max(0, +f.waived || 0);
      const nextReal = waived && x.last ? addMonths(x.next, waived * x.m) : x.next;
      const inGrace = f.graceTo && f.graceTo >= today();
      const late = nextReal && nextReal <= today() && !inGrace;
      const state = f.blocked ? UI.chip(T('হাতে বন্ধ করা', 'Closed by hand'), 'bad')
        : late ? UI.chip(T('ক্লাস বন্ধ', 'Classes closed'), 'bad')
        : inGrace ? UI.chip(T(f.graceTo + ' পর্যন্ত সময় দেওয়া', 'Extended to ' + f.graceTo), 'warn')
        : UI.chip(T('চালু', 'Open'), 'ok');
      return [`<b class="nm">${esc(x.name || '—')}</b>${small([x.phone, x.email].filter(Boolean).join(' · '))}`, esc(x.course), planLab(x.m) + ' · ' + mny(x.amount), n(x.count) + (waived ? ' + ' + n(waived) + T(' মাফ', ' waived') : ''), date(x.last),
        date(nextReal) + ' ' + state, x.sandbox ? UI.chip(T('পরীক্ষা', 'Test'), 'warn') : UI.chip(T('লাইভ', 'Live'), 'ok'),
        small(f.note) + (may('sub_flags') ? btn('rsfform', T('সিদ্ধান্ত নিন', 'Decide'), `data-id="${esc(x.id)}"`) : '')];
    });
    const subCard = sel === 0 ? '' : UI.card(T('সাবস্ক্রিপশন ও ক্লাসের অবস্থা', 'Subscriptions & class status'),
      findBar('subs', T('স্টুডেন্ট আইডি, নাম, ফোন, ইমেইল বা কোর্স', 'Student id, name, phone, e-mail or course'), sr.total) +
      table([T('স্টুডেন্ট', 'Student'), T('কোর্স', 'Course'), T('প্যাকেজ', 'Package'), T('পেমেন্ট', 'Payments'), T('শেষ পেমেন্ট', 'Last payment'), T('পরের ডিউ (আনুমানিক)', 'Next due (estimate)'), T('ধরন', 'Mode'), T('নোট', 'Note')], rows,
        sr.q || sr.f.from || sr.f.to ? T('এই খোঁজে কিছু মেলেনি', 'Nothing matches that search') : T('এই প্যাকেজে এখনো কোনো কিস্তির পেমেন্ট নেই', 'No instalment payment in this package yet')) + findPager('subs', sr));

    return roCard('sub_flags') +
      `<div class="kpis">${UI.kpi(T('প্যাকেজ', 'Packages'), n(ms.length))}${UI.kpi(T('সফল পেমেন্ট', 'Paid payments'), n(orders.length))}${UI.kpi(T('চলমান সাবস্ক্রিপশন', 'Active subscriptions'), n(subsList.length))}${UI.kpi(T('ক্লাস বন্ধ আছে', 'Classes closed'), n(closedNow), '', closedNow ? 'bad' : '')}</div>` +
      payCard + subCard;
  };
  page('subs', subsPayView);
  A.rsfform = writer('sub_flags', a => {
    const s = subscriptions().find(x => x.id === a.dataset.id); if (!s) return; const x = DB.subFlags[s.id] || {};
    const waived = Math.max(0, +x.waived || 0);
    const nextReal = waived && s.last ? addMonths(s.next, waived * s.m) : s.next;
    /* an extension may run to at most 7 days past the due date: anything longer should be a waived instalment */
    const maxGrace = nextReal ? addDaysD(nextReal, 7) : '';
    const noAcct = !s.uid;
    PX.modal(`${esc(s.name || '—')} — ${esc(s.course)}`, `<form data-pf="rsf" data-id="${esc(s.id)}" class="fgrid">
      <p class="soft full">${T('পরের কিস্তির সময়', 'Next instalment due')}: <b>${esc(nextReal || '—')}</b>${waived ? ' · ' + T(n(waived) + 'টি কিস্তি মাফ করা হয়েছে', n(waived) + ' instalment(s) forgiven') : ''}</p>
      ${noAcct ? `<p class="soft full">${T('এই পেমেন্টটি পুরোনো — কোন অ্যাকাউন্টের তা জানা নেই, তাই এখান থেকে ক্লাস খোলা বা বন্ধ করা যাবে না। শুধু নোট রাখা যাবে।', 'This payment is an old one with no account id on it, so classes cannot be opened or closed from here. Only a note can be kept.')}</p>` : ''}
      ${noAcct ? '' : UI.fi({ name: 'graceTo', label: T('এই তারিখ পর্যন্ত ক্লাস চালু রাখুন (সর্বোচ্চ ৭ দিন)', 'Keep classes open until (at most 7 days)'), type: 'date', val: x.graceTo || '', half: 1, max: maxGrace, min: nextReal || '' })}
      ${noAcct ? '' : UI.fi({ name: 'waived', label: T('কত কিস্তি মাফ করবেন', 'Instalments to forgive'), type: 'number', val: String(waived), half: 1, min: 0, max: 60 })}
      ${UI.fi({ name: 'note', label: T('কারণ / নোট (শুধু অ্যাডমিন দেখবে)', 'Reason / note (admins only)'), rows: 3, val: x.note || '' })}
      ${noAcct ? '' : `<label class="ck full"><input type="checkbox" name="blocked" value="1" ${x.blocked ? 'checked' : ''}><span>${T('এই কোর্সটি হাতে বন্ধ রাখুন (কিস্তি দেওয়া থাকলেও)', 'Close this course by hand (even if the instalments are paid)')}</span></label>`}
      <p class="soft full">${T('মাফ করা কিস্তি পরিশোধিত হিসেবে গণ্য হয়, তাই পরের সময় এগিয়ে যায়। সময় বাড়ালে স্টুডেন্ট ওই তারিখ পর্যন্ত ক্লাস করতে পারবে।', 'A forgiven instalment counts as paid, so the next due date moves forward. An extension lets the student keep attending until that date.')}</p>
      ${submit(T('সংরক্ষণ', 'Save'))}</form>`);
  });
  F.rsf = writer('sub_flags', (f, d) => {
    const s = subscriptions().find(x => x.id === f.dataset.id); if (!s) return;
    const old = DB.subFlags[s.id] || {};
    const waived = Math.max(0, Math.min(60, parseInt(d.waived, 10) || 0));
    const nextReal = waived && s.last ? addMonths(s.next, waived * s.m) : s.next;
    /* never let an extension run past 7 days after the due date, whatever the browser sent */
    let graceTo = /^\d{4}-\d{2}-\d{2}$/.test(String(d.graceTo || '')) ? String(d.graceTo) : '';
    if (graceTo && nextReal && graceTo > addDaysD(nextReal, 7)) graceTo = addDaysD(nextReal, 7);
    DB.subFlags[s.id] = { id: s.id, name: cut(s.name, 200), course: cut(s.course, 260),
      blocked: !!(d.blocked || []).length, note: cut(d.note, 1000),
      uid: s.uid || old.uid || '', cid: s.cid || old.cid || '',
      graceTo, waived, at: today() };
    done(T('সংরক্ষিত', 'Saved'));
  });

  /* ================= schedule ================= */
  const tm12 = t => { const [h, m] = String(t).split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m || 0).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  page('schedule', () => {
    const form = may('reschedules') ? UI.card(T('সরাসরি রিশিডিউল', 'Direct reschedule'), COURSES.length ? `<form data-pf="rrs" class="fgrid">
      ${UI.fi({ name: 'cid', label: T('কোর্স', 'Course'), req: 1, opts: [['', T('— কোর্স বেছে নিন —', '— choose a course —')]].concat(COURSES.map(c => [c.id, L(c.title)])) })}
      ${UI.fi({ name: 'curDate', label: T('বর্তমান ক্লাসের তারিখ', 'Current class date'), type: 'date', req: 1, half: 1 })}${UI.fi({ name: 'curTime', label: T('বর্তমান সময়', 'Current time'), type: 'time', half: 1 })}
      ${UI.fi({ name: 'newDate', label: T('নতুন তারিখ', 'New date'), type: 'date', req: 1, half: 1 })}${UI.fi({ name: 'newTime', label: T('নতুন সময়', 'New time'), type: 'time', req: 1, half: 1 })}
      ${UI.fi({ name: 'reason', label: T('কারণ', 'Reason'), rows: 2, req: 1 })}${submit(T('রিশিডিউল সেভ করুন', 'Save reschedule'))}</form>` : UI.empty(T('কোনো কোর্স নেই', 'No course'))) : '';
    const rows = DB.resched.map(r => [esc(r.name), esc(teachName(r.tid)), date(r.curDate) + (r.curTime ? ' · ' + esc(r.curTime) : ''), `<b>${date(r.newDate)} · ${esc(r.newTime)}</b>`, esc(r.reason), date(r.date), may('reschedules') ? btn('rrsdel', ic('trash') + ' ' + T('মুছুন', 'Delete'), `data-id="${esc(r.id)}"`) : '']);
    return roCard('reschedules') + UI.card(T('টিচারের পাঠানো অনুরোধ', 'Requests from teachers'), UI.empty(T('টিচার প্যানেল ডেটাবেজে যুক্ত হলে অনুরোধ এখানে আসবে', 'Requests will appear here once the teacher panel is connected to the database'))) + form +
      UI.card(T('সেভ করা রিশিডিউল', 'Saved reschedules'), table([T('কোর্স', 'Course'), T('টিচার', 'Teacher'), T('আগের সময়', 'Was'), T('নতুন সময়', 'New time'), T('কারণ', 'Reason'), T('সেভের তারিখ', 'Saved on'), ''], rows, T('এখনো কোনো রিশিডিউল নেই', 'No reschedule yet')));
  });
  F.rrs = writer('reschedules', (f, d) => {
    const c = d.cid ? course(d.cid) : null, why = cut(d.reason, 500);
    if (!c) return bad(f, T('কোর্স বেছে নিন', 'Choose a course'));
    if (!d.curDate) return bad(f, T('বর্তমান ক্লাসের তারিখ দিন', 'Enter the current class date'));
    if (!d.newDate || d.newDate < today()) return bad(f, T('নতুন তারিখ আজ বা পরের দিন হতে হবে', 'The new date must be today or later'));
    if (!d.newTime) return bad(f, T('নতুন সময় দিন', 'Enter the new time'));
    const cur = d.curTime ? tm12(d.curTime) : '', next = tm12(d.newTime);
    if (d.newDate === d.curDate && next === cur) return bad(f, T('বর্তমান সময়ের মতোই', 'Same as the current time'));
    if (!why) return bad(f, T('কারণ লিখুন', 'Enter a reason'));
    PX.confirm('accept', `${L(c.title)} — ${d.newDate} ${next}`, () => {
      DB.resched.unshift({ id: 'rs' + PX.newId(), cid: c.id, tid: c.teacher || '', name: cut(L(c.title), 260) || c.id, curDate: d.curDate, curTime: cur, newDate: d.newDate, newTime: next, reason: why, status: 'approved', via: 'admin', date: today() });
      done(T('রিশিডিউল সেভ হয়েছে', 'Reschedule saved'));
    });
  });
  A.rrsdel = writer('reschedules', a => { const r = DB.resched.find(x => x.id === a.dataset.id); if (r) PX.confirm('del', `${r.name} — ${r.newDate} ${r.newTime}`, () => { const i = DB.resched.findIndex(x => x.id === r.id); if (i >= 0) DB.resched.splice(i, 1); done(T('মুছে ফেলা হয়েছে', 'Deleted')); }); });

  /* ================= support: messages from the website contact form ================= */
  const ST = () => ({ open: [T('নতুন', 'New'), 'warn'], progress: [T('চলমান', 'In progress'), 'info'], closed: [T('সমাধান', 'Closed'), 'ok'] });
  const tkChip = s => UI.chip((ST()[s] || [s])[0], (ST()[s] || [])[1]);
  const when = iso => { const d = new Date(iso); return isNaN(d) ? '—' : esc(d.toLocaleString(CH.lang() === 'bn' ? 'bn-BD' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })); };
  page('support', (orig, arg) => {
    if (arg) {
      const t = DB.tickets.find(x => x.id === arg), back = `<p><a class="btn btn-o btn-sm" href="#a-support">← ${T('সব বার্তা', 'All messages')}</a></p>`;
      if (!t) return back + UI.card('', UI.empty(T('বার্তা পাওয়া যায়নি', 'Message not found')));
      const status = may('tickets') ? `<div class="btns">${Object.keys(ST()).filter(s => s !== t.status).map(s => btn('rtkst', T('অবস্থা: ', 'Set: ') + ST()[s][0], `data-id="${esc(t.id)}" data-v="${s}"`)).join(' ')}</div>` : '';
      const notes = t.notes.map(x => `<div class="row-i"><div><b>${esc(x.by || '—')}</b><small>${when(x.at)}</small><p class="adm-pre">${esc(x.text)}</p></div></div>`).join('') || UI.empty(T('কোনো নোট নেই', 'No notes'));
      return roCard('tickets') + back + UI.card(`${esc(t.name)} · ${esc(t.subject)}`, `<div class="tk-meta">${tkChip(t.status)} <span>${T('ফোন', 'Phone')}: <a class="lnk" href="tel:${esc(String(t.phone).replace(/[^\d+]/g, ''))}">${esc(t.phone)}</a></span> · <span>${when(t.at)}</span></div><p class="adm-pre">${esc(t.text)}</p>${status}`) +
        UI.card(T('অ্যাডমিনের নোট', 'Admin notes'), notes + (may('tickets') ? `<form data-pf="rtknote" data-id="${esc(t.id)}" class="fgrid">${UI.fi({ name: 'text', label: T('নতুন নোট (প্রেরকের কাছে যায় না)', 'New note (not sent to the sender)'), rows: 3, req: 1 })}${submit(T('নোট রাখুন', 'Save note'))}</form>` : ''));
    }
    const f = PX.S.tab.tkf || 'all', count = s => DB.tickets.filter(t => s === 'all' || t.status === s).length, l = DB.tickets.filter(t => f === 'all' || t.status === f);
    return roCard('tickets') + UI.tabs('tkf', [['all', T('সব', 'All') + ' (' + n(count('all')) + ')']].concat(Object.keys(ST()).map(s => [s, ST()[s][0] + ' (' + n(count(s)) + ')'])), f) +
      UI.card(T('যোগাযোগ ফর্মের বার্তা (সর্বশেষ ২০০টি)', 'Contact form messages (latest 200)'), PX.exportTop('a', 'tickets') + table([T('তারিখ', 'Date'), T('নাম', 'Name'), T('ফোন', 'Phone'), T('বিষয়', 'Topic'), T('বার্তা', 'Message'), T('অবস্থা', 'Status'), ''],
        l.map(t => [date(t.date), `<b class="nm">${esc(t.name)}</b>`, esc(t.phone), esc(t.subject), esc(t.text.length > 90 ? t.text.slice(0, 90) + '…' : t.text), tkChip(t.status) + (t.notes.length ? small(n(t.notes.length) + T('টি নোট', ' notes')) : ''), `<a class="btn btn-o btn-sm" href="#a-support-${esc(t.id)}">${T('খুলুন', 'Open')}</a>`]), T('কোনো বার্তা নেই', 'No messages'))) +
      teacherTicketsCard();
  });
  /* teacher & student support tickets (from the portals): a two-way thread the admin can reply to and set status on */
  const byLabel = t => t.by === 's' ? T('স্টুডেন্ট', 'Student') : T('টিচার', 'Teacher');
  const teacherTicketsCard = () => UI.card(T('টিচার ও স্টুডেন্ট সাপোর্ট টিকিট', 'Teacher & student support tickets'),
    table([T('তারিখ', 'Date'), T('কে', 'From'), T('নাম', 'Name'), T('বিষয়', 'Subject'), T('বিভাগ', 'Category'), T('বার্তা', 'Messages'), T('অবস্থা', 'Status'), ''],
      (DB.stickets || []).map(t => [date(t.date), UI.chip(byLabel(t), t.by === 's' ? 'info' : ''), `<b class="nm">${esc(t.name || t.tid)}</b>`, esc(t.subject), esc(t.cat || '—'), n((t.msgs || []).length), tkChip(t.status), btn('stkopen', T('খুলুন / রিপ্লাই', 'Open / reply'), `data-id="${esc(t.id)}"`, 'btn-p')]),
      T('কোনো সাপোর্ট টিকিট নেই।', 'No support tickets.')));
  A.stkopen = writer('support_tickets', a => {
    const t = (DB.stickets || []).find(x => x.id === a.dataset.id); if (!t) return;
    const thread = (t.msgs || []).map(m => `<div class="tk-msg ${m.from === 'u' ? 'me' : 'ad'}"><small>${m.from === 'u' ? esc(t.name || T('টিচার', 'Teacher')) : T('সাপোর্ট', 'Support')} · ${esc(m.at || '')}</small><p class="adm-pre">${esc(m.text)}</p></div>`).join('');
    const stBtns = Object.keys(ST()).filter(s => s !== t.status).map(s => btn('stkst', T('অবস্থা: ', 'Set: ') + ST()[s][0], `data-id="${esc(t.id)}" data-v="${s}"`)).join(' ');
    PX.modal(`${esc(t.subject)} — ${esc(t.name || t.tid)}`, `<div class="tk-meta">${tkChip(t.status)} <span>${esc(t.cat || '')}</span> · <span>${date(t.date)}</span></div><div class="tk-msgs adm-tkmsgs">${thread}</div>${t.status === 'closed' ? `<p class="soft">${T('টিকিটটি সমাধান হয়েছে।', 'This ticket is closed.')}</p>` : `<form data-pf="stkreply" data-id="${esc(t.id)}" class="fgrid">${UI.fi({ name: 'text', label: T('টিচারকে রিপ্লাই দিন', 'Reply to the teacher'), rows: 3, req: 1 })}${submit(T('রিপ্লাই পাঠান', 'Send reply'))}</form>`}<div class="btns" style="margin-top:.6rem">${stBtns}</div>`, 1);
  });
  F.stkreply = writer('support_tickets', (f, d) => {
    const t = (DB.stickets || []).find(x => x.id === f.dataset.id), text = cut(d.text, 3000); if (!t) return;
    if (!text) return bad(f, T('রিপ্লাই লিখুন', 'Write a reply'));
    if (t.status === 'closed') return bad(f, T('টিকিটটি সমাধান হয়েছে', 'This ticket is closed'));
    t.msgs = (t.msgs || []).concat([{ from: 'a', text, at: new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 16).replace('T', ' ') }]).slice(-100);
    if (t.status === 'open') t.status = 'progress';
    done(T('রিপ্লাই পাঠানো হয়েছে', 'Reply sent'));
  });
  A.stkst = writer('support_tickets', a => { const t = (DB.stickets || []).find(x => x.id === a.dataset.id); if (t && ST()[a.dataset.v]) { t.status = a.dataset.v; done(T('অবস্থা বদলানো হয়েছে', 'Status changed')); } });
  A.rtkst = writer('tickets', a => { const t = DB.tickets.find(x => x.id === a.dataset.id); if (t && ST()[a.dataset.v]) { t.status = a.dataset.v; done(T('অবস্থা বদলানো হয়েছে', 'Status changed')); } });
  F.rtknote = writer('tickets', (f, d) => {
    const t = DB.tickets.find(x => x.id === f.dataset.id), text = cut(d.text, 2000); if (!t) return;
    if (!text) return bad(f, T('নোট লিখুন', 'Write a note'));
    if (t.notes.length >= 100) return bad(f, T('এক বার্তায় সর্বোচ্চ ১০০টি নোট', 'At most 100 notes per message'));
    t.notes.push({ id: 'n' + PX.newId(), at: new Date().toISOString(), text, by: cut((A_.user && (A_.user.name || A_.user.email)) || '', 200) });
    done(T('নোট সংরক্ষিত', 'Note saved'));
  });

  /* ================= data export: always read fresh from the database ================= */
  const get = async url => {
    const tk = await A_.token(); if (!tk) throw 401;
    const r = await fetch(url, { headers: { Authorization: 'Bearer ' + tk }, cache: 'no-store' }), j = await r.json().catch(() => null);
    if (!r.ok || !j || !j.ok) throw r.status; return j;
  };
  const pages = async (url, pick) => { const out = []; for (let p = 1; p <= 200; p++) { const x = pick(await get(url + (url.includes('?') ? '&' : '?') + 'size=50&page=' + p)); out.push(...x.rows); if (out.length >= x.total || !x.rows.length) return out; } throw new Error('too many rows'); };
  const saved = async c => { const out = []; for (let from = 0; ;) { const j = await get('/api/admin/data?c=' + c + '&from=' + from); out.push(...j.rows.map(r => r.data)); if (j.next == null) return out; from = j.next; } };
  const stamp = iso => { const t = Date.parse(iso); return isFinite(t) ? new Date(t + 6 * 3600000).toISOString().slice(0, 16).replace('T', ' ') : ''; };
  const byId = l => { const o = {}; l.forEach(x => { o[x.id] = x; }); return o; };
  const yes = v => (v ? 'Yes' : '');
  const HELP = ['super', 'accounts', 'academic'], ACAD = ['super', 'academic'], MONEY = ['super', 'accounts'];
  const SETS = [
    { k: 'students', who: HELP, bn: 'স্টুডেন্ট', en: 'Students', head: ['Name', 'E-mail', 'Joined', 'Orders', 'Successful orders', 'Paid online, live (BDT)', 'Block mark', 'Admin note'],
      rows: async () => { const [list, notes] = await Promise.all([pages('/api/admin/students', j => ({ rows: j.students, total: j.total })), saved('student_notes')]), x = byId(notes); return list.map(u => { const ok = u.orders.filter(o => o.status === 'SUCCESS'), f = x[u.id] || {}; return [u.name, u.email, stamp(u.joined), u.orders.length, ok.length, ok.filter(o => !o.sandbox).reduce((a, o) => a + o.amount, 0), yes(f.blocked), f.note || '']; }); } },
    { k: 'teachers', who: ACAD, bn: 'টিচার', en: 'Teachers', head: ['Name', 'E-mail', 'Joined', 'Custom share %', 'Ban mark', 'Admin note'],
      rows: async () => { const [j, flags] = await Promise.all([get('/api/admin/teachers?page=1&size=5'), saved('teacher_flags')]), x = byId(flags); return j.teachers.rows.map(t => { const f = x[t.id] || {}; return [t.name, t.email, stamp(t.joined), typeof f.share === 'number' ? f.share : '', yes(f.banned), f.note || '']; }); } },
    { k: 'applications', who: ACAD, bn: 'টিচার আবেদন', en: 'Teacher applications', head: ['Application no.', 'Name', 'Phone', 'E-mail', 'District', 'Institution', 'Department', 'Year', 'Applied', 'Status'],
      rows: async () => (await pages('/api/admin/teachers', j => j.applications)).map(a => [a.ref, a.name, a.phone, a.email, a.district, a.institution, a.dept, a.year, stamp(a.at), a.review]) },
    { k: 'payments', who: MONEY, bn: 'অনলাইন পেমেন্ট', en: 'Online payments', head: ['Date', 'Order ID', 'Transaction', 'Buyer', 'Phone', 'E-mail', 'Item', 'Amount (BDT)', 'Status', 'Mode'],
      rows: async () => (await pages('/api/admin/orders?status=all', j => ({ rows: j.orders, total: j.total }))).map(o => [stamp(o.at), o.orderId, o.txn, o.name, o.phone, o.email, o.product, o.amount, o.status, o.sandbox ? 'Test' : 'Live']) },
    { k: 'manual', who: MONEY, bn: 'ম্যানুয়াল পেমেন্ট', en: 'Manual payments', head: ['Date', 'Student', 'Contact', 'Course', 'Amount (BDT)', 'Discount (BDT)', 'Method', 'Reference', 'Status', 'Cancel reason', 'Note'],
      rows: async () => (await saved('manual_payments')).map(p => [p.date, p.name, p.contact, p.course, p.amount, p.discount, p.method, p.ref, p.status, p.voidReason, p.note]) },
    { k: 'payouts', who: MONEY, bn: 'টিচার পেআউট', en: 'Teacher payouts', head: ['Date', 'Teacher', 'Amount (BDT)', 'Method', 'Reference', 'Cancelled', 'Cancel reason', 'Note'],
      rows: async () => (await saved('payouts')).map(p => [p.date, p.name, p.amount, p.method, p.ref, yes(p.voided), p.voidReason, p.note]) },
    { k: 'tickets', who: HELP, bn: 'যোগাযোগ বার্তা', en: 'Contact messages', head: ['Date', 'Name', 'Phone', 'Topic', 'Message', 'Status', 'Admin notes'],
      rows: async () => { const [j, t] = await Promise.all([get('/api/admin/data?inbox=messages'), saved('tickets')]), x = byId(t), TP = { s: 'About a course', t: 'Wants to teach', p: 'Payment', o: 'Other' }; return j.rows.map(m => { const s = x['cm_' + m.id] || {}; return [stamp(m.at), m.name, m.phone, TP[m.topic] || m.topic, m.message, s.status || 'open', (s.notes || []).map(z => z.text).join(' | ')]; }); } },
    { k: 'institutions', who: ACAD, bn: 'ওআরজি সাবস্ক্রিপশন', en: 'Organisations', head: ['ID', 'Name', 'Type', 'Contact', 'Phone', 'E-mail', 'Address', 'Seats', 'Courses', 'Status', 'Applied'],
      rows: async () => { const [j, s] = await Promise.all([get('/api/admin/data?inbox=institutions'), saved('institutions')]), x = byId(s), web = j.rows.map(a => x[a.ref] || { id: a.ref, name: a.name, type: a.type, contact: a.contact, phone: a.phone, email: a.email, address: a.address, seats: 0, cids: [], status: a.review, at: day(a.at) }), seen = new Set(j.rows.map(a => a.ref)); return s.filter(i => !seen.has(i.id)).concat(web).map(i => [i.id, i.name, i.type, i.contact, i.phone, i.email, i.address, i.seats, i.cids.join(' | '), i.status, i.at]); } },
    { k: 'courses', who: ['super', 'academic', 'dev'], bn: 'কোর্স', en: 'Courses', head: ['Course ID', 'Title', 'State', 'Price (BDT)', 'Seats', 'Start', 'Changed by admin'],
      rows: async () => { const x = byId(await saved('courses')), all = new Map(); COURSES.concat(DB.offList || []).forEach(c => all.set(c.id, c)); Object.keys(x).forEach(id => all.set(id, x[id])); return [...all.values()].map(c => [c.pid, L(c.title), x[c.id] ? x[c.id].state : 'live', c.base, c.seats, c.start, yes(x[c.id])]); } },
    { k: 'coupons', who: ['super', 'accounts', 'dev'], bn: 'কুপন', en: 'Coupons', head: ['Code', 'Type', 'Value', 'Applies to', 'Used', 'Limit', 'Expiry', 'Active'],
      rows: async () => (await saved('coupons')).map(c => [c.code, c.type, c.v, c.scope || 'All', c.uses, c.limit, c.expiry, c.active ? 'Yes' : 'No']) },
    { k: 'reviews', who: ACAD, bn: 'রিভিউ (অ্যাডমিনে সেভ করা)', en: 'Reviews saved by admin', head: ['Date', 'Name', 'From', 'Course', 'Rating', 'Review'],
      rows: async () => (await saved('reviews')).map(r => [r.date, L(r.name), L(r.from), r.course, r.rating, L(r.text)]) },
  ];
  const mine = () => SETS.filter(s => s.who.includes(A_.level));
  const alias = { payoutlog: 'payouts', messages: 'tickets' };
  let busy = false;
  const download = async (keys, fmt) => {
    const list = mine().filter(s => keys.includes(s.k)); if (!list.length || busy) return;
    busy = true; A_.notify(T('ডেটাবেজ থেকে ফাইল তৈরি হচ্ছে…', 'Preparing the file from the database…'));
    try {
      const sheets = []; for (const s of list) sheets.push({ name: s.en, head: s.head, rows: await s.rows() });
      const file = 'chaatro-' + (list.length > 1 ? 'all-data' : list[0].k) + '-' + today();
      if (fmt === 'pdf') { XL.pdfTable(sheets[0].name, 'Generated ' + today() + ' · ' + sheets[0].rows.length + ' rows', sheets[0].head, sheets[0].rows); A_.notify(T('প্রিন্ট ডায়ালগে "Save as PDF" বেছে নিন', 'In the print dialog choose "Save as PDF"')); }
      else { XL.save(XL.xlsx(sheets), file + '.xlsx'); A_.notify(T('Excel ফাইল ডাউনলোড হচ্ছে', 'Downloading the Excel file')); }
    } catch (e) { if (typeof e !== 'number') console.error('admin export', e); A_.notify(e === 403 ? T('এই ডেটা ডাউনলোডের অনুমতি নেই।', 'You are not allowed to download this.') : e === 401 ? T('সেশন শেষ। আবার লগইন করুন।', 'Session expired. Please log in again.') : T('ফাইল তৈরি করা যায়নি। আবার চেষ্টা করুন।', 'Could not make the file. Please try again.'), true); }
    busy = false;
  };
  const exdl = A.exdl, exall = A.exall, exportUI = PX.exportUI, exportBtns = PX.exportBtns;
  A.exdl = a => (real() && a.dataset.role === 'a' ? download([alias[a.dataset.k] || a.dataset.k], a.dataset.fmt) : exdl(a));
  A.exall = a => (real() && a.dataset.role === 'a' ? download(mine().map(s => s.k), 'xlsx') : exall(a));
  PX.exportUI = role => (!(real() && role === 'a') ? exportUI(role) : `<div class="alert adm-db"><div><b>${T('Excel (.xlsx) ও PDF ডাউনলোড', 'Download as Excel (.xlsx) or PDF')}</b><p>${T('বোতাম চাপলে ডেটাবেজ থেকে তখনকার তথ্য নিয়ে ফাইল তৈরি হয়। ফাইলে মানুষের ফোন ও ইমেইল থাকে, তাই সাবধানে রাখুন।', 'Each button makes a file from what is in the database at that moment. The files contain phone numbers and e-mail addresses, so keep them safe.')}</p></div></div>` +
    UI.card(T('ডেটাবেস', 'Databases'), `<div class="btns" style="margin-bottom:.8rem"><button class="btn btn-p btn-sm" data-pa="exall" data-role="a">${ic('download')} ${T('সব ডেটা — একটি Excel ফাইলে', 'All data — one Excel workbook')}</button></div>` + table([T('ডেটাবেস', 'Database'), ''], mine().map(s => [`<b>${T(s.bn, s.en)}</b>`, exportBtns('a', s.k)]), '—')));

  /* ================= analytics dashboard ================= */
  const AN = { data: null, loading: false, err: '', key: '30d', from: '', to: '' };
  const addD = (d, k) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); };
  const anDates = () => {
    const to = today();
    if (AN.key === 'custom' && AN.from && AN.to) return { from: AN.from, to: AN.to };
    if (AN.key === 'month') return { from: to.slice(0, 8) + '01', to };
    const map = { '7d': 6, '30d': 29, '90d': 89 }; return { from: addD(to, -(map[AN.key] != null ? map[AN.key] : 29)), to };
  };
  async function anLoad() {
    if (AN.loading) return; AN.loading = true; AN.err = '';
    const r = anDates();
    try { AN.data = await get('/api/admin/analytics?from=' + r.from + '&to=' + r.to); }
    catch (e) { AN.err = e === 401 ? 'login' : e === 403 ? 'forbidden' : 'load'; AN.data = null; }
    AN.loading = false; if (/^#a-analytics/.test(location.hash) && PX.refresh) PX.refresh();
  }
  const delta = (cur, prev) => { if (!prev) return ''; const p = Math.round((cur - prev) / prev * 1000) / 10; return ` <span class="an-d ${p >= 0 ? 'up' : 'down'}">${p >= 0 ? '▲' : '▼'} ${Math.abs(p)}%</span>`; };
  const kpi = (label, value, sub) => `<div class="an-kpi"><span class="an-kpi-l">${label}</span><b class="an-kpi-v">${value}</b>${sub ? `<span class="an-kpi-s">${sub}</span>` : ''}</div>`;
  const barChart = (series, showOut) => {
    const w = 680, h = 170, pad = 22, m = series.length || 1, max = Math.max(1, ...series.map(s => Math.max(+s.in || 0, showOut ? (+s.out || 0) : 0))), bw = (w - pad * 2) / m;
    const bars = series.map((s, i) => { const x = pad + i * bw, ih = (+s.in || 0) / max * (h - pad * 2); let r = `<rect x="${(x + bw * (showOut ? 0.12 : 0.2)).toFixed(1)}" y="${(h - pad - ih).toFixed(1)}" width="${(bw * (showOut ? 0.34 : 0.6)).toFixed(1)}" height="${Math.max(0, ih).toFixed(1)}" rx="2" fill="var(--p)"></rect>`;
      if (showOut) { const oh = (+s.out || 0) / max * (h - pad * 2); r += `<rect x="${(x + bw * 0.52).toFixed(1)}" y="${(h - pad - oh).toFixed(1)}" width="${(bw * 0.34).toFixed(1)}" height="${Math.max(0, oh).toFixed(1)}" rx="2" fill="var(--ink)" opacity=".45"></rect>`; } return r; }).join('');
    return `<svg viewBox="0 0 ${w} ${h}" class="an-chart" preserveAspectRatio="none" role="img" aria-label="daily"><line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="var(--line)"/>${bars}</svg>`;
  };
  const rankList = (items, nameOf2, valOf, money2) => { if (!items || !items.length) return UI.empty(T('কোনো ডেটা নেই', 'No data')); const max = Math.max(1, ...items.map(valOf)); return '<div class="an-rank">' + items.map(x => `<div class="an-rk"><div class="an-rk-top"><span class="an-rk-n">${esc(nameOf2(x))}</span><span class="an-rk-v">${money2 ? mny(valOf(x)) : n(valOf(x))}</span></div><div class="an-rk-bar"><i style="width:${Math.round(valOf(x) / max * 100)}%"></i></div></div>`).join('') + '</div>'; };
  page('analytics', () => {
    if (!AN.data && !AN.err && !AN.loading) setTimeout(anLoad, 0);
    const rb = [['7d', T('৭ দিন', '7 days')], ['30d', T('৩০ দিন', '30 days')], ['90d', T('৯০ দিন', '90 days')], ['month', T('এই মাস', 'This month')]];
    const ctrl = `<div class="an-ctrl">${rb.map(r => `<button type="button" class="btn btn-sm ${AN.key === r[0] ? 'btn-p' : 'btn-o'}" data-pa="anrange" data-k="${r[0]}">${r[1]}</button>`).join('')}<form data-pf="ancustom" class="an-custom"><input type="date" name="from" value="${esc(AN.from || '')}" aria-label="from"><span>→</span><input type="date" name="to" value="${esc(AN.to || '')}" aria-label="to"><button class="btn ${AN.key === 'custom' ? 'btn-p' : 'btn-o'} btn-sm">${T('কাস্টম', 'Custom')}</button></form></div>`;
    const head = UI.card(T('অ্যানালিটিক্স', 'Analytics'), ctrl + (AN.data ? `<p class="soft">${fd(AN.data.range.from)} – ${fd(AN.data.range.to)} · ${n(AN.data.range.span)} ${T('দিন', 'days')}</p>` : ''));
    if (AN.err) return head + UI.card('', `<div class="alert bad"><div><p>${AN.err === 'forbidden' ? T('এই অংশ দেখার অনুমতি নেই।', 'Not allowed to view this.') : AN.err === 'login' ? T('সেশন শেষ — আবার লগইন করুন।', 'Session expired — log in again.') : T('লোড করা যায়নি।', 'Could not load.')} <button class="btn btn-o btn-sm" data-pa="anretry">${T('আবার চেষ্টা', 'Retry')}</button></p></div></div>`);
    if (AN.loading || !AN.data) return head + UI.card('', `<p class="soft" style="text-align:center;padding:30px">${T('লোড হচ্ছে…', 'Loading…')}</p>`);
    const d = AN.data, money = d.money, S2 = d.students, P = d.payments;
    /* KPI row */
    const tiles = [];
    if (money) tiles.push(kpi(T('মোট আয় (IN)', 'Revenue (IN)'), mny(money.in), delta(money.in, money.prevIn)));
    if (money && money.out != null) tiles.push(kpi(T('পেআউট (OUT)', 'Payouts (OUT)'), mny(money.out)));
    if (money && money.net != null) tiles.push(kpi(T('নিট (IN−OUT)', 'Net (IN−OUT)'), mny(money.net)));
    tiles.push(kpi(T('নতুন স্টুডেন্ট', 'New students'), n(S2.new), delta(S2.new, S2.prevNew)));
    tiles.push(kpi(T('এনরোলমেন্ট', 'Enrolments'), n(S2.enrolments)));
    tiles.push(kpi(T('পেমেন্ট সাকসেস', 'Payment success'), P.rate + '%', n(P.success) + '/' + n(P.success + P.failed + P.cancel)));
    if (money) tiles.push(kpi(T('এভারেজ অর্ডার', 'Avg order'), mny(money && d.pricing ? d.pricing.aov : 0)));
    const kpis = UI.card('', `<div class="an-kpis">${tiles.join('')}</div>`);
    /* chart + source */
    const chartCard = money ? UI.card(T('দৈনিক আয়', 'Daily revenue') + (money.out != null ? ' / ' + T('পেআউট', 'payouts') : ''), barChart(d.series || [], money.out != null) + `<p class="an-legend"><span class="an-sw in"></span>${T('আয়', 'IN')}${money.out != null ? `  <span class="an-sw out"></span>${T('পেআউট', 'OUT')}` : ''}</p>`) : '';
    const src = money ? UI.card(T('আয়ের উৎস', 'Revenue by source'), rankList([['course', T('কোর্স', 'Courses')], ['bundle', T('বান্ডল', 'Bundles')], ['sub', T('ইনস্টলমেন্ট', 'Instalments')], ['manual', T('ম্যানুয়াল', 'Manual')]].map(s => ({ name: s[1], v: money.bySource[s[0]] || 0 })).filter(x => x.v > 0).sort((a, b) => b.v - a.v), x => x.name, x => x.v, true)) : '';
    /* sales */
    const sales = d.sales || {};
    const topC = UI.card(T('টপ-সেলিং কোর্স', 'Top-selling courses'), rankList(sales.topCourses, x => x.title, x => (money ? x.r : x.c), !!money));
    const topT = UI.card(T('টপ-পারফর্মিং টিচার', 'Top-performing teachers'), rankList(sales.topTeachers, x => x.name, x => (money ? x.r : x.c), !!money));
    const fmt = sales.byFormat || { one: {}, group: {} };
    const fmtCard = UI.card(T('ফরম্যাট ভাগ', 'Format split'), `<div class="an-kpis">${kpi(T('ওয়ান-টু-ওয়ান', 'One-to-one'), n(fmt.one.c || 0), money ? mny(fmt.one.r || 0) : '')}${kpi(T('গ্রুপ', 'Group'), n(fmt.group.c || 0), money ? mny(fmt.group.r || 0) : '')}</div>`);
    /* payments ops */
    const payCard = UI.card(T('পেমেন্ট অপারেশন', 'Payment operations'), `<div class="an-kpis">${kpi(T('সফল', 'Success'), n(P.success))}${kpi(T('ব্যর্থ', 'Failed'), n(P.failed))}${kpi(T('বাতিল', 'Cancel'), n(P.cancel))}${kpi(T('পেন্ডিং', 'Pending'), n(P.pending))}${kpi(T('সাকসেস রেট', 'Success rate'), P.rate + '%')}</div>`);
    /* referral + ops */
    const refCard = d.referral ? UI.card(T('রেফারেল', 'Referral'), `<div class="an-kpis">${kpi(T('বোনাস দেওয়া', 'Bonus earned'), mny(d.referral.earned))}${kpi(T('ওয়ালেট ব্যবহৃত', 'Wallet used'), mny(d.referral.spent))}${kpi(T('রেফারেল পেআউট', 'Referral paid out'), mny(d.referral.paidout))}</div>`) : '';
    const opsTiles = [kpi(T('পেন্ডিং পেআউট রিকোয়েস্ট', 'Pending payout requests'), n(d.ops.pendingReqs)), kpi(T('খোলা সাপোর্ট টিকিট', 'Open support tickets'), n(d.ops.openTickets))];
    if (d.ops.dueTotal != null) opsTiles.unshift(kpi(T('মোট বকেয়া পেআউট', 'Total payout due'), mny(d.ops.dueTotal)));
    const opsCard = UI.card(T('অপারেশনাল', 'Operational'), `<div class="an-kpis">${opsTiles.join('')}</div>`);
    let out = head + kpis;
    if (chartCard) out += chartCard;
    out += `<div class="an-two">${topC}${topT}</div>`;
    out += `<div class="an-two">${fmtCard}${payCard}</div>`;
    if (money) out += `<div class="an-two">${src}${refCard || ''}</div>`;
    out += opsCard;
    return out;
  });
  A.anrange = a => { AN.key = a.dataset.k; AN.data = null; anLoad(); };
  A.anretry = () => { AN.data = null; AN.err = ''; anLoad(); };
  F.ancustom = (f, d) => { if (d.from && d.to) { AN.key = 'custom'; AN.from = d.from; AN.to = d.to; AN.data = null; anLoad(); } else bad(f, T('দুটো তারিখ দিন', 'Pick both dates')); };
  window.addEventListener('chauth', () => { AN.data = null; AN.err = ''; });

  /* the bars that filter a table in the browser: search, date range, rows a page, and its page numbers */
  document.addEventListener('submit', e => {
    const f = e.target.closest('form[data-ad=cfind]'); if (!f) return;
    e.preventDefault(); e.stopPropagation();
    const k = f.dataset.k, st = UI.findOf(k), el = f.elements;
    const day = v => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');
    st.q = String((el.q && el.q.value) || '').trim().slice(0, 80);
    st.from = day(el.from && el.from.value); st.to = day(el.to && el.to.value);
    if (st.from && st.to && st.from > st.to) { const x = st.from; st.from = st.to; st.to = x; }
    const sz = parseInt((el.size && el.size.value) || '', 10); st.size = UI.SIZES.includes(sz) ? sz : 10;
    st.page = 1; PX.refresh();
  }, true);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-ad=cfindclr],[data-ad=cpage]'); if (!b) return;
    const st = UI.findOf(b.dataset.k);
    if (b.dataset.ad === 'cfindclr') { st.q = ''; st.from = ''; st.to = ''; st.page = 1; }
    else { const p = parseInt(b.dataset.p, 10); if (!(p >= 1)) return; st.page = p; }
    PX.refresh();
  }, true);

  /* live teacher-wise filter on the Payout total table (by name or Teacher ID) */
  document.addEventListener('input', e => {
    const q = e.target.closest && e.target.closest('[data-poq]'); if (!q) return;
    const box = document.querySelector('.po-total'); if (!box) return;
    const v = (q.value || '').trim().toLowerCase();
    let shown = 0;
    box.querySelectorAll('.ptbl tbody tr').forEach(r => { const hit = !v || (r.textContent || '').toLowerCase().includes(v); r.style.display = hit ? '' : 'none'; if (hit) shown++; });
    const none = box.querySelector('[data-ponone]'); if (none) none.hidden = !!shown;
  });

  /* live filter for the Create-payout teacher search (by name or Teacher ID) */
  document.addEventListener('input', e => {
    const q = e.target.closest && e.target.closest('[data-rpoq]'); if (!q) return;
    const v = (q.value || '').trim().toLowerCase();
    document.querySelectorAll('.rpo-list .rpo-row').forEach(r => { r.style.display = (!v || (r.dataset.k || '').includes(v)) ? '' : 'none'; });
  });

  /* ================= class schedule (admin: any course) ================= */
  const post = async (url, body) => { const tk = await A_.token(); if (!tk) throw 401; const r = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const j = await r.json().catch(() => null); if (!r.ok || !j || !j.ok) throw (j && j.code) || r.status; return j; };
  const errCls = e => e === 'HOLIDAY' ? T('ওই দিন ছুটি — ছুটির দিনে ক্লাস রাখা যায় না।', 'That day is a holiday — no class can be scheduled on it.') : e === 'TIME_CONFLICT' ? T('এই সময়ে টিচারের আরেকটি ক্লাস আছে।', 'The teacher already has a class at this time.') : e === 'ZOOM_NOT_CONFIGURED' ? T('Zoom কনফিগার করা নেই।', 'Zoom is not configured.') : e === 'ZOOM_AUTH' ? T('Zoom চাবি ঠিক নয়।', 'Zoom credentials rejected.') : e === 'ZOOM_FAILED' ? T('Zoom মিটিং তৈরি করা যায়নি।', 'Could not create the Zoom meeting.') : e === 403 ? T('এই কাজের অনুমতি নেই।', 'Not allowed.') : e === 401 ? T('সেশন শেষ। আবার লগইন করুন।', 'Session expired.') : T('কাজটি হয়নি। আবার চেষ্টা করুন।', 'Could not complete. Please try again.');
  const CDMAP = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
  const clsDates = c => { const days = (c.days || []).map(d => CDMAP[d]).filter(x => x != null); if (!days.length) return []; const start = c.start && /^\d{4}-\d{2}-\d{2}$/.test(c.start) ? new Date(c.start + 'T00:00:00Z') : new Date(); const weeks = Math.min(52, Math.max(1, +c.weeks || 12)); const end = new Date(start.getTime()); end.setUTCDate(end.getUTCDate() + weeks * 7); const out = []; for (let d = new Date(start.getTime()); d < end; d.setUTCDate(d.getUTCDate() + 1)) { if (days.includes(d.getUTCDay())) out.push(d.toISOString().slice(0, 10)); } return out; };
  const SES = { coursesLoaded: false, coursesLoading: false, coursesErr: '', courses: [], course: '', loaded: false, loading: false, err: '', rows: [], zoom: null };
  async function sesCoursesLoad() { if (SES.coursesLoading) return; SES.coursesLoading = true; SES.coursesErr = ''; try { const cs = await saved('courses'); SES.courses = cs.filter(c => c && c.id).sort((a, b) => String(L(a.title)).localeCompare(String(L(b.title)))); SES.coursesLoaded = true; } catch (e) { SES.coursesErr = e === 401 ? 'login' : e === 403 ? 'forbidden' : 'load'; } SES.coursesLoading = false; if (/^#a-classes/.test(location.hash) && PX.refresh) PX.refresh(); }
  async function sesLoad() { if (SES.loading || !SES.course) return; SES.loading = true; SES.err = ''; const course = SES.courses.find(c => c.id === SES.course); try { const [sj, zj] = await Promise.all([get('/api/admin/sessions?course_id=' + encodeURIComponent(SES.course)), course && course.teacher ? get('/api/admin/sessions?zoom=1&teacher_id=' + encodeURIComponent(course.teacher)).catch(() => ({ configured: false })) : Promise.resolve({ configured: false })]); SES.rows = sj.sessions || []; SES.zoom = zj; SES.loaded = true; } catch (e) { SES.err = e === 401 ? 'login' : e === 403 ? 'forbidden' : 'load'; } SES.loading = false; if (/^#a-classes/.test(location.hash) && PX.refresh) PX.refresh(); }
  page('classes', () => {
    if (!SES.coursesLoaded && !SES.coursesErr && !SES.coursesLoading) setTimeout(sesCoursesLoad, 0);
    if (SES.coursesErr) return UI.card(T('ক্লাস শিডিউল', 'Class schedule'), `<div class="alert bad"><div><p>${SES.coursesErr === 'forbidden' ? T('অনুমতি নেই।', 'Not allowed.') : SES.coursesErr === 'login' ? T('সেশন শেষ।', 'Session expired.') : T('লোড করা যায়নি।', 'Could not load.')} <button class="btn btn-o btn-sm" data-pa="clsretry">${T('আবার চেষ্টা', 'Retry')}</button></p></div></div>`);
    if (!SES.coursesLoaded) return UI.card(T('ক্লাস শিডিউল', 'Class schedule'), `<p class="soft" style="text-align:center;padding:24px">${T('লোড হচ্ছে…', 'Loading…')}</p>`);
    if (!SES.courses.length) return UI.card(T('ক্লাস শিডিউল', 'Class schedule'), UI.empty(T('কোনো লাইভ কোর্স নেই।', 'No live courses yet.')));
    const opts = [['', T('— কোর্স বাছুন —', '— pick a course —')]].concat(SES.courses.map(c => [c.id, L(c.title)]));
    const picker = UI.card(T('ক্লাস শিডিউল', 'Class schedule'), `<form data-pf="clspick" class="fgrid">${UI.fi({ name: 'course_id', label: T('কোন কোর্স', 'Which course'), val: SES.course, opts })}${submit(T('খুলুন', 'Open'))}</form>`);
    if (!SES.course) return picker;
    if (SES.err) return picker + UI.card('', `<div class="alert bad"><div><p>${SES.err === 'forbidden' ? T('অনুমতি নেই।', 'Not allowed.') : SES.err === 'login' ? T('সেশন শেষ।', 'Session expired.') : T('লোড করা যায়নি।', 'Could not load.')} <button class="btn btn-o btn-sm" data-pa="clsretry">${T('আবার চেষ্টা', 'Retry')}</button></p></div></div>`);
    if (SES.loading || !SES.loaded) return picker + UI.card('', `<p class="soft" style="text-align:center;padding:24px">${T('লোড হচ্ছে…', 'Loading…')}</p>`);
    const z = SES.zoom || { configured: false };
    const zoomCard = UI.card(T('টিচারের Zoom কনফিগ', 'Teacher Zoom config'), `<form data-pf="clszoom" class="fgrid">${UI.fi({ name: 'account_id', label: 'Zoom Account ID', half: 1, val: z.account_id || '' })}${UI.fi({ name: 'client_id', label: 'Client ID', half: 1, val: z.client_id || '' })}${UI.fi({ name: 'client_secret', label: 'Client Secret', type: 'password', half: 1, ph: z.configured ? '•••••• (' + T('সেভ করা', 'saved') + ')' : '' })}<div class="fld half" style="align-self:end">${z.configured ? UI.chip(T('কনফিগার ✓', 'Configured ✓'), 'ok') : UI.chip(T('কনফিগার নেই', 'Not configured'), '')}</div>${submit(T('Zoom সেভ', 'Save Zoom'))}</form><p class="soft">${T('এই কোর্সের টিচারের জন্য Zoom চাবি সেট হবে। Secret কখনো ফেরত দেখানো হয় না।', "Sets the Zoom credentials for this course's teacher. The secret is never shown back.")}</p>`);
    const addForm = UI.card(T('নতুন ক্লাস যোগ', 'Add a class'), `<form data-pf="clsadd" class="fgrid">${UI.fi({ name: 'title', label: T('শিরোনাম (ঐচ্ছিক)', 'Title (optional)'), half: 1 })}${UI.fi({ name: 'date', label: T('তারিখ', 'Date'), type: 'date', half: 1 })}${UI.fi({ name: 'start_time', label: T('সময়', 'Time'), half: 1, opts: [['', T('— সময় বাছুন —', '— pick time —')]].concat(PX.timeSlots()) })}${UI.fi({ name: 'duration_min', label: T('সময়কাল (মিনিট)', 'Duration (min)'), type: 'number', half: 1, val: 60, min: 1 })}${UI.fi({ name: 'join_mode', label: T('লিংক কীভাবে', 'Link'), half: 1, opts: [['manual', T('লিংক দেব', 'Paste a link')], ['zoom', T('Zoom অটো', 'Zoom auto')]] })}${UI.fi({ name: 'join_url', label: T('লিংক (ম্যানুয়াল হলে)', 'Link (if manual)'), half: 1, ph: 'https://…' })}${submit(T('ক্লাস যোগ', 'Add class'))}</form>`);
    const genForm = UI.card(T('কোর্সের শিডিউল থেকে ক্লাস তৈরি', 'Generate from course schedule'), `<form data-pf="clsgen" class="fgrid">${UI.fi({ name: 'join_mode', label: T('লিংক কীভাবে', 'Link'), half: 1, opts: [['manual', T('ডিফল্ট লিংক (নিচে)', 'Default link (below)')], ['zoom', T('Zoom অটো (এক রুম)', 'Zoom auto (one room)')]] })}${UI.fi({ name: 'join_url', label: T('ডিফল্ট লিংক', 'Default link'), half: 1, ph: 'https://…' })}${submit(T('ক্লাস তৈরি করুন', 'Generate classes'))}</form><p class="soft">${T('কোর্সের দিন ও সময় ধরে ক্লাস তৈরি হবে; আগে থেকে থাকা বা সময়-সংঘর্ষের তারিখ বাদ যাবে।', 'Classes are created from the course days and time; dates already present or clashing are skipped.')}</p>`);
    const chip = s => s.status === 'cancelled' ? UI.chip(T('বাতিল', 'Cancelled'), 'bad') : s.date < today() ? UI.chip(T('হয়ে গেছে', 'Done'), 'ok') : s.date === today() ? UI.chip(T('আজ', 'Today'), 'warn') : UI.chip(T('আসন্ন', 'Upcoming'), 'info');
    const rows = SES.rows.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const listCard = UI.card(T('ক্লাস', 'Classes'), table([T('তারিখ', 'Date'), T('সময়', 'Time'), T('লিংক', 'Link'), T('অবস্থা', 'Status'), ''], rows.map(s => [fd(s.date), esc(PX.t24to12(s.start_time) || s.start_time || '—'), s.join_url ? `<a href="${esc(s.join_url)}" target="_blank" rel="noopener">${T('লিংক', 'Link')}</a>` : (s.join_source === 'zoom' ? 'Zoom' : '—'), chip(s), s.status === 'cancelled' ? '' : btn('clscancel', T('বাতিল', 'Cancel'), `data-id="${esc(s.id)}"`, 'btn-o danger')]), T('কোনো ক্লাস নেই।', 'No classes yet.')));
    return picker + zoomCard + addForm + genForm + listCard;
  });
  A.clsretry = () => { if (!real()) return; if (!SES.coursesLoaded) { SES.coursesErr = ''; sesCoursesLoad(); } else { SES.err = ''; SES.loaded = false; sesLoad(); } };
  F.clspick = (f, d) => { if (!real()) return; SES.course = d.course_id || ''; SES.loaded = false; SES.rows = []; SES.zoom = null; SES.err = ''; if (SES.course) sesLoad(); else PX.refresh(); };
  F.clsadd = async (f, d) => {
    if (!real() || !SES.course) return;
    const mode = d.join_mode === 'zoom' ? 'zoom' : 'manual';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date || '')) return bad(f, T('তারিখ দিন।', 'Enter a date.'));
    if (mode === 'manual' && d.join_url && !/^https?:\/\//i.test(d.join_url)) return bad(f, T('সঠিক লিংক দিন।', 'Enter a valid link.'));
    try { await post('/api/admin/sessions', { op: 'create', course_id: SES.course, date: d.date, start_time: d.start_time || '', duration_min: +d.duration_min || 60, title: d.title || '', join_source: mode, join_url: mode === 'manual' ? (d.join_url || '') : '' }); A_.notify(T('ক্লাস যোগ হয়েছে।', 'Class added.'), false); SES.loaded = false; sesLoad(); } catch (e) { bad(f, errCls(e)); }
  };
  F.clsgen = async (f, d) => {
    if (!real() || !SES.course) return;
    const course = SES.courses.find(c => c.id === SES.course); if (!course) return;
    const mode = d.join_mode === 'zoom' ? 'zoom' : 'manual';
    if (mode === 'manual' && d.join_url && !/^https?:\/\//i.test(d.join_url)) return bad(f, T('সঠিক লিংক দিন।', 'Enter a valid link.'));
    const dates = clsDates(course); if (!dates.length) return bad(f, T('কোর্সে ক্লাসের দিন/শুরুর তারিখ নেই।', 'Course has no class days / start date.'));
    try { const j = await post('/api/admin/sessions', { op: 'generate', course_id: SES.course, dates, start_time: PX.t12to24(course.time) || '', duration_min: 60, join_url: mode === 'manual' ? (d.join_url || '') : '', zoom: mode === 'zoom' }); A_.notify(T(n(j.added) + 'টি ক্লাস তৈরি হয়েছে' + (j.skipped ? ', ' + n(j.skipped) + 'টি বাদ' : '') + '।', j.added + ' class(es) created' + (j.skipped ? ', ' + j.skipped + ' skipped' : '') + '.'), false); SES.loaded = false; sesLoad(); } catch (e) { bad(f, errCls(e)); }
  };
  F.clszoom = async (f, d) => {
    if (!real() || !SES.course) return;
    const course = SES.courses.find(c => c.id === SES.course); if (!course || !course.teacher) return bad(f, T('কোর্সের টিচার পাওয়া যায়নি।', 'Course teacher not found.'));
    if (!d.account_id || !d.client_id) return bad(f, T('Account ID ও Client ID দিন।', 'Enter the Account ID and Client ID.'));
    const body = { op: 'zoomcfg', teacher_id: course.teacher, account_id: d.account_id, client_id: d.client_id }; if (d.client_secret) body.client_secret = d.client_secret;
    try { await post('/api/admin/sessions', body); A_.notify(T('Zoom কনফিগ সেভ হয়েছে।', 'Zoom config saved.'), false); SES.loaded = false; sesLoad(); } catch (e) { bad(f, errCls(e)); }
  };
  A.clscancel = a => { if (!real()) return; PX.modal(T('ক্লাস বাতিল করবেন?', 'Cancel this class?'), `<p>${T('স্টুডেন্টরা দেখবে ক্লাসটি বাতিল হয়েছে।', 'Students will see this class as cancelled.')}</p><div class="btns adm-confirm"><button class="btn btn-o" type="button" data-pa="close">${T('ফিরে যান', 'Go back')}</button><button class="btn btn-p" type="button" data-pa="clsdocancel" data-id="${esc(a.dataset.id)}">${T('হ্যাঁ, বাতিল করুন', 'Yes, cancel')}</button></div>`); };
  A.clsdocancel = async a => { if (!real()) return; PX.closeModal(); try { await post('/api/admin/sessions', { op: 'cancel', id: a.dataset.id }); A_.notify(T('ক্লাস বাতিল হয়েছে।', 'Class cancelled.'), false); SES.loaded = false; sesLoad(); } catch (e) { A_.notify(errCls(e), true); } };
  window.addEventListener('chauth', () => { SES.coursesLoaded = false; SES.coursesLoading = false; SES.courses = []; SES.course = ''; SES.loaded = false; SES.loading = false; SES.rows = []; SES.zoom = null; SES.err = ''; SES.coursesErr = ''; });

  PX.adminReal = { manualCard, stuCell, subsPackages: subsPayView };

  /* এক অ্যাডমিনের বাম মেনুতে “পেমেন্ট” আর “সাবস্ক্রিপশন” দুটো আলাদা নয় — একটাই সেকশন */
  (function () {
    const prev = PX.nav.a;
    PX.nav.a = () => {
      const list = prev();
      if (!real()) return list;
      return list.filter(x => x.k !== 'subs').map(x => x.k === 'payments'
        ? Object.assign({}, x, { l: T('সাবস্ক্রিপশন ও পেমেন্ট', 'Subscriptions & payments'), i: 'repeat', also: (x.also || []).concat(['subs']) })
        : x);
    };
  })();
})();
