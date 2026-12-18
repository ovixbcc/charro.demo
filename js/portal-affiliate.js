/* Affiliate partners in the admin panel: PX.affAdmin() draws the "Affiliate partners" page.
     - the default commission % and the smallest withdrawal (settings)
     - every application / partner: details, NID number, buttons that open the NID pictures (60-second links), approve, reject (with a reason),
       and one partner's own commission %
   Server: /api/admin/affiliates (see server/admin/affiliates.js and server/affiliate.js). Admin levels: super and accounts. */
(function () {
  'use strict';
  const A = window.CHAUTH; if (!A || !window.PX) return;
  const PX = window.PX, UI = PX.ui;
  const T = (b, e) => (window.CH && CH.lang() === 'bn' ? b : e);
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = x => (window.CH ? CH.num(x) : String(x));
  const here = () => /^#a-affiliates/.test(location.hash);
  const call = async (path, body) => {
    try {
      const tk = await A.token(); if (!tk) return { status: 401, j: null };
      const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: Object.assign({ Authorization: 'Bearer ' + tk }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
      return { status: r.status, j: await r.json().catch(() => null) };
    } catch (e) { return { status: 0, j: null }; }
  };
  const ERR = {
    ROLE_SQL_NEEDED: ['ডেটাবেসে নতুন অ্যাকাউন্ট টাইপ এখনো চালু হয়নি। Supabase-এ supabase/affiliate-role.sql ফাইলটি একবার চালান, তারপর আবার অনুমোদন করুন।', 'The database does not allow the new account type yet. Run supabase/affiliate-role.sql once in Supabase, then approve again.'],
    REASON_REQUIRED: ['বাতিলের কারণ লিখুন (কমপক্ষে ৩ অক্ষর)।', 'Please write the reason for rejecting (at least 3 letters).'],
    BAD_RATE: ['কমিশন ০ থেকে ৫০ শতাংশের মধ্যে হতে হবে।', 'The commission must be between 0 and 50 percent.'],
    REF_REQUIRED: ['পরিশোধের রেফারেন্স লিখুন (যেমন bKash TrxID)।', 'Please write the transfer reference (e.g. the bKash TrxID).'],
    ALREADY_DECIDED: ['এই অনুরোধের সিদ্ধান্ত আগেই হয়ে গেছে।', 'This request was already decided.'],
    BAD_DAYS: ['দিনের সংখ্যা ০ থেকে ৩১-এর মধ্যে হতে হবে।', 'The number of days must be between 0 and 31.'],
    BAD_MIN: ['সর্বনিম্ন উত্তোলন ০ থেকে ১,০০,০০০ টাকার মধ্যে হতে হবে।', 'The smallest withdrawal must be between 0 and 100,000 taka.'],
    MENTOR_CANNOT_APPLY: ['এই অ্যাকাউন্ট মেন্টর হিসেবে আবেদন করেছে, তাই অ্যাফিলিয়েট হতে পারবে না।', 'This account has applied as a mentor, so it cannot be an affiliate.'],
    STUDENT_CANNOT_APPLY: ['এই অ্যাকাউন্ট দিয়ে কোর্স কেনা হয়েছে, তাই অ্যাফিলিয়েট হতে পারবে না।', 'This account has bought a course, so it cannot be an affiliate.'],
    ROLE_CANNOT_APPLY: ['এই অ্যাকাউন্ট মেন্টর বা অ্যাডমিন, তাই অ্যাফিলিয়েট হতে পারবে না।', 'This account is a mentor or an admin, so it cannot be an affiliate.'],
    NO_ACCOUNT: ['অ্যাকাউন্টটি পাওয়া যায়নি।', 'The account was not found.'],
    VIEW_ONLY: ['“View as” অবস্থায় কিছু বদলানো যায় না।', 'Nothing can be changed while viewing as someone else.'],
  };
  const errText = c => (ERR[c] ? T(ERR[c][0], ERR[c][1]) : T('এখন করা গেল না। আবার চেষ্টা করুন।', 'That did not work. Please try again.'));
  const PAYN = { bkash: 'bKash', nagad: 'Nagad', rocket: 'Rocket', bank: 'Bank' };

  const D = { loaded: false, loading: false, err: '', rows: [], totals: null, settings: { rate: 5, minPayout: 200 }, tab: 'pending', msg: '', rej: '', q: '', open: '', det: null, pays: [], owed: null, pact: '' };
  const money = x => '৳' + n(Math.round(Number(x) || 0).toLocaleString('en-US'));
  const load = async () => {
    if (D.loading) return; D.loading = true; D.err = '';
    const r = await call('/api/admin/affiliates'); D.loading = false;
    if (r.status === 200 && r.j && r.j.ok) { D.rows = r.j.rows || []; D.pays = r.j.payouts || []; D.owed = r.j.owed || null; D.totals = r.j.totals || null; D.settings = r.j.settings || D.settings; D.loaded = true; if (!D.rows.some(x => x.status === D.tab) && D.rows.some(x => x.status === 'approved') && D.tab === 'pending' && !D.rows.some(x => x.status === 'pending')) D.tab = 'approved'; }
    else D.err = r.status === 403 ? T('এই অংশে প্রবেশাধিকার নেই।', 'No access to this section.') : errText(r.j && r.j.code);
    if (here()) PX.refresh();
  };
  const chip = s => (s === 'approved' ? UI.chip(T('অনুমোদিত', 'Approved'), 'ok') : s === 'rejected' ? UI.chip(T('বাতিল', 'Rejected'), 'bad') : UI.chip(T('অপেক্ষায়', 'Waiting'), 'warn'));
  const day = iso => (iso ? new Date(iso).toLocaleDateString(T('bn-BD', 'en-GB'), { day: 'numeric', month: 'short', year: 'numeric' }) : '');

  /* QR and poster of an approved partner, drawn with the partner page's own code (window.CHAFF) so both always match.
     The QR library and the poster code are fetched only when a panel is opened. */
  const kit = r => { const link = window.CHAFF ? CHAFF.linkOf(r.code) : '';
    return `<div class="af-det af-kit" data-afkit="${esc(r.id)}"><div class="af-kit-l"><small>${T('পার্টনারের লিংক', "Partner's link")}</small><div class="af-kit-link"><input readonly value="${esc(link)}" data-afk="link" aria-label="${T('পার্টনারের লিংক', "Partner's link")}"><button type="button" class="btn btn-o btn-sm" data-afa="kcopy">${T('কপি', 'Copy')}</button></div>
        <canvas data-afk="qr" data-code="${esc(r.code)}" aria-label="QR ${esc(r.code)}"></canvas>
        <button type="button" class="btn btn-o btn-sm" data-afa="kqr" data-code="${esc(r.code)}">${T('QR ডাউনলোড (PNG)', 'Download QR (PNG)')}</button></div>
      <div class="af-kit-r"><div data-afk="bn" data-name="${esc(r.name)}" data-code="${esc(r.code)}" aria-label="${T('পোস্টারের প্রিভিউ', 'Poster preview')}"><p class="mute">${T('প্রিভিউ লোড হচ্ছে…', 'Loading the preview…')}</p></div>
        <button type="button" class="btn btn-p btn-sm" data-afa="kpdf" data-id="${esc(r.id)}">${T('পোস্টার ডাউনলোড (PDF)', 'Download poster (PDF)')}</button><small data-afk="msg" role="status"></small></div></div>`; };
  const fillKit = () => {
    if (!window.CHAFF) return;
    const cv = document.querySelector('canvas[data-afk=qr]:not([data-ready])'); if (cv) CHAFF.drawQr(cv, cv.getAttribute('data-code'));
    const box = document.querySelector('[data-afk=bn]:not([data-done])'); if (!box) return; box.setAttribute('data-done', '1');
    const no = () => { box.innerHTML = `<p class="mute">${T('প্রিভিউ দেখানো গেল না।', 'The preview could not be shown.')}</p>`; };
    CHAFF.bnLib().then(ok => { if (!box.isConnected) return; if (!ok) return no(); return window.CHBANNER.preview(box, box.getAttribute('data-name'), CHAFF.linkOf(box.getAttribute('data-code'))); }).catch(no);
  };
  const row = r => {
    const fileBtn = (k, l) => (r.files.includes(k) ? `<button type="button" class="btn btn-o btn-sm" data-afa="file" data-id="${esc(r.id)}" data-key="${k}">${l}</button>` : '');
    const acts = r.status === 'approved'
      ? `${r.code ? `<button type="button" class="btn btn-p btn-sm" data-afa="kit" data-id="${esc(r.id)}" aria-expanded="${D.kit === r.id}">${D.kit === r.id ? T('QR ও পোস্টার বন্ধ করুন', 'Hide QR & poster') : T('QR ও পোস্টার', 'QR & poster')}</button> ` : ''}<button type="button" class="btn btn-o btn-sm" data-afa="rejask" data-id="${esc(r.id)}">${T('পার্টনারশিপ বাতিল', 'End partnership')}</button>`
      : `<button type="button" class="btn btn-p btn-sm" data-afa="approve" data-id="${esc(r.id)}">${T('অনুমোদন', 'Approve')}</button> <button type="button" class="btn btn-o btn-sm" data-afa="rejask" data-id="${esc(r.id)}">${T('বাতিল', 'Reject')}</button>`;
    const rejBox = D.rej === r.id ? `<div class="af-rej"><input data-aff="reason" maxlength="300" placeholder="${T('বাতিলের কারণ (আবেদনকারী দেখবেন)', 'Reason (the applicant will see it)')}"><button type="button" class="btn btn-p btn-sm" data-afa="reject" data-id="${esc(r.id)}">${T('নিশ্চিত করুন', 'Confirm')}</button><button type="button" class="btn btn-o btn-sm" data-afa="rejno">${T('থাক', 'Cancel')}</button></div>` : '';
    return `<div class="af-row" data-afrow="${esc(r.id)}">
      <div class="af-who">${r.avatar ? `<img src="${esc(r.avatar)}" alt="" referrerpolicy="no-referrer">` : `<span class="af-ph">${esc((r.name || '?').charAt(0).toUpperCase())}</span>`}
        <div><b>${esc(r.name)}</b> ${chip(r.status)}<small>${esc(r.email)} · ${esc(r.phone)} · ${esc(r.area)}</small><small>${T('রেফারেন্স', 'Ref')}: ${esc(r.ref)} · ${T('আবেদন', 'Applied')}: ${esc(day(r.created))}${r.code ? ' · ' + T('কোড', 'Code') + ': <b>' + esc(r.code) + '</b>' : ''}</small>${r.status === 'rejected' && r.reason ? `<small class="err">${T('কারণ', 'Reason')}: ${esc(r.reason)}</small>` : ''}</div></div>
      <div class="af-kyc"><small>${T('এনআইডি নম্বর', 'NID number')}</small><b>${esc(r.nid)}</b><div>${fileBtn('nidFront', T('সামনের ছবি', 'Front'))} ${fileBtn('nidBack', T('পেছনের ছবি', 'Back'))} ${fileBtn('photo', T('নিজের ছবি', 'Photo'))}</div></div>
      <div class="af-pay"><small>${T('পেমেন্ট', 'Payment')}</small><b>${esc(PAYN[r.payMethod] || r.payMethod)}</b><span>${esc(r.payNumber)}</span></div>
      <div class="af-rate"><small>${T('কমিশন %', 'Commission %')}</small><div><input type="number" min="0" max="50" step="0.5" data-aff="rate" data-id="${esc(r.id)}" value="${r.rate == null ? '' : esc(r.rate)}" placeholder="${esc(D.settings.rate)}"><button type="button" class="btn btn-o btn-sm" data-afa="rate" data-id="${esc(r.id)}">${T('সেভ', 'Save')}</button></div><small>${r.rate == null ? T('ডিফল্ট হার চলছে', 'Using the default') : T('নিজস্ব হার', 'Own rate')}</small></div>
      ${r.status === 'approved' || r.students ? `<div class="af-det"><div class="af-figs"><span>${T('লিংক খোলা', 'Link opened')}: <b>${n(r.visits || 0)}</b></span><span>${T('রেজিস্ট্রেশন', 'Sign-ups')}: <b>${n(r.students || 0)}</b></span><span>${T('কোর্স কিনেছে', 'Buyers')}: <b>${n(r.buyers || 0)}</b></span><span>${T('মোট বিক্রি', 'Total sales')}: <b>${money(r.sales)}</b></span><span>${T('কমিশন', 'Commission')}: <b>${money(r.commission)}</b></span>${r.balance ? `<span>${T('পরিশোধিত', 'Paid out')}: <b>${money(r.balance.paid)}</b></span><span>${T('বাকি', 'Still owed')}: <b>${money(r.balance.available + r.balance.waiting)}</b></span>` : ''}
        <button type="button" class="btn btn-o btn-sm" data-afa="detail" data-id="${esc(r.id)}">${D.open === r.id ? T('বিস্তারিত বন্ধ করুন', 'Hide details') : T('শিক্ষার্থী ও পেমেন্ট দেখুন', 'See students and payments')}</button></div>${D.open === r.id ? detail() : ''}</div>` : ''}
      <div class="af-acts">${acts}</div>${rejBox}${r.status === 'approved' && r.code && D.kit === r.id ? kit(r) : ''}</div>`;
  };

  const detail = () => {
    const d = D.det; if (!d) return `<p class="soft">${T('লোড হচ্ছে…', 'Loading…')}</p>`;
    if (d.err) return `<p class="err">${esc(d.err)}</p>`;
    const pay = d.earnings.length ? UI.tbl([T('শিক্ষার্থী', 'Student'), T('কোর্স', 'Course'), T('পরিশোধ', 'Paid'), T('কমিশন', 'Commission'), T('তারিখ', 'Date'), T('ট্রানজ্যাকশন', 'Transaction')],
      d.earnings.map(e => [`<b>${esc(e.name)}</b>`, esc(e.product), money(e.amount) + (e.refunded > 0 ? `<br><small class="err">${T('রিফান্ড', 'Refunded')}: ${money(e.refunded)}</small>` : ''), `<b>${money(e.commission)}</b> <small>(${n(e.rate)}%)</small>`, esc(day(e.at)), `<small>${esc(e.txn)}</small>`]))
      : UI.empty(T('এখনো কোনো পেমেন্ট নেই।', 'No payments yet.'));
    const stu = d.students.length ? UI.tbl([T('শিক্ষার্থী', 'Student'), T('রেজিস্ট্রেশনের তারিখ', 'Signed up'), T('কোর্স কিনেছে?', 'Bought?')], d.students.map(x => [`<b>${esc(x.name)}</b>`, esc(day(x.at)), x.bought ? UI.chip(T('হ্যাঁ', 'Yes'), 'ok') : UI.chip(T('না', 'Not yet'), '')]))
      : UI.empty(T('এই পার্টনারের লিংক দিয়ে এখনো কেউ রেজিস্ট্রেশন করেনি।', 'Nobody has signed up through this partner yet.'));
    return `<h4>${T('পেমেন্ট হিস্ট্রি', 'Payment history')}</h4>${pay}<h4>${T('এই পার্টনারের মাধ্যমে আসা শিক্ষার্থী', 'Students who came through this partner')}</h4>${stu}`;
  };
  const loadDetail = async id => {
    D.det = null; const r = await call('/api/admin/affiliates?detail=' + encodeURIComponent(id));
    if (D.open !== id) return;
    D.det = r.status === 200 && r.j && r.j.ok ? r.j : { err: errText(r.j && r.j.code) };
    if (here()) PX.refresh();
  };
  /* withdrawal requests: the waiting ones first, each with Paid (needs the transfer reference) and Reject (needs a reason) */
  const payCard = () => {
    const wait = D.pays.filter(p => p.status === 'pending'), old = D.pays.filter(p => p.status !== 'pending').slice(0, 30);
    const act = p => D.pact === p.id + ':paid' ? `<div class="af-rej"><input data-aff="ptext" maxlength="200" placeholder="${T('পরিশোধের রেফারেন্স (যেমন bKash TrxID)', 'Transfer reference (e.g. bKash TrxID)')}"><button type="button" class="btn btn-p btn-sm" data-afa="paydo" data-id="${esc(p.id)}" data-dec="paid">${T('পরিশোধিত চিহ্ন দিন', 'Mark as paid')}</button><button type="button" class="btn btn-o btn-sm" data-afa="payno">${T('থাক', 'Cancel')}</button></div>`
      : D.pact === p.id + ':reject' ? `<div class="af-rej"><input data-aff="ptext" maxlength="200" placeholder="${T('বাতিলের কারণ (পার্টনার দেখবেন)', 'Reason (the partner will see it)')}"><button type="button" class="btn btn-p btn-sm" data-afa="paydo" data-id="${esc(p.id)}" data-dec="reject">${T('বাতিল নিশ্চিত করুন', 'Confirm rejection')}</button><button type="button" class="btn btn-o btn-sm" data-afa="payno">${T('থাক', 'Cancel')}</button></div>`
      : `<button type="button" class="btn btn-p btn-sm" data-afa="payask" data-id="${esc(p.id)}" data-dec="paid">${T('টাকা পাঠিয়েছি', 'I have paid')}</button> <button type="button" class="btn btn-o btn-sm" data-afa="payask" data-id="${esc(p.id)}" data-dec="reject">${T('বাতিল', 'Reject')}</button>`;
    const w = wait.length ? UI.tbl([T('পার্টনার', 'Partner'), T('পরিমাণ', 'Amount'), T('কোথায় পাঠাবেন', 'Send to'), T('অনুরোধের তারিখ', 'Asked on'), ''],
      wait.map(p => [`<b>${esc(p.name)}</b><br><small>${esc(p.code)}</small>`, `<b>${money(p.amount)}</b>`, `${esc(PAYN[p.payMethod] || p.payMethod)}<br><b>${esc(p.payNumber)}</b>`, esc(day(p.at)), act(p)]))
      : UI.empty(T('কোনো উত্তোলনের অনুরোধ অপেক্ষায় নেই।', 'No withdrawal request is waiting.'));
    const h = old.length ? `<h4 style="margin:1rem 0 .4rem">${T('আগের অনুরোধ', 'Earlier requests')}</h4>` + UI.tbl([T('পার্টনার', 'Partner'), T('পরিমাণ', 'Amount'), T('অবস্থা', 'Status'), T('তথ্য', 'Details'), T('তারিখ', 'Date')],
      old.map(p => [`<b>${esc(p.name)}</b> <small>${esc(p.code)}</small>`, money(p.amount), p.status === 'paid' ? UI.chip(T('পরিশোধিত', 'Paid'), 'ok') : UI.chip(T('বাতিল', 'Rejected'), 'bad'), `<small>${esc(p.status === 'paid' ? p.ref : p.reason)}</small>`, esc(day(p.decidedAt || p.at))])) : '';
    const o = D.owed ? `<p class="soft">${T('সব পার্টনার মিলিয়ে: এ পর্যন্ত পরিশোধ ', 'All partners together: paid so far ')}<b>${money(D.owed.paid)}</b> · ${T('অপেক্ষায় ', 'waiting ')}<b>${money(D.owed.waiting)}</b> · ${T('এখনো তোলা হয়নি ', 'not yet withdrawn ')}<b>${money(D.owed.available)}</b></p>` : '';
    return UI.card(T('উত্তোলনের অনুরোধ', 'Withdrawal requests') + (wait.length ? ' (' + n(wait.length) + ')' : ''), w + o + h
      + `<p class="soft">${T('সাইট নিজে টাকা পাঠায় না। আপনি bKash/ব্যাংকে টাকা পাঠিয়ে এখানে রেফারেন্সসহ “পরিশোধিত” চিহ্ন দিন।', 'The site sends no money itself. Send it by bKash / bank, then mark the request Paid here with the reference.')}</p>`);
  };
  PX.affAdmin = () => {
    if (D.kit) setTimeout(fillKit, 0);   /* the panel is drawn again on every refresh: fill its QR and poster each time */
    if (!D.loaded && !D.err) { setTimeout(load, 0); return `<div class="card adm-msg">${T('লোড হচ্ছে…', 'Loading…')}</div>`; }
    if (!D.loaded) return `<div class="card adm-msg">${esc(D.err)}</div>`;
    const c = { pending: D.rows.filter(r => r.status === 'pending').length, approved: D.rows.filter(r => r.status === 'approved').length, rejected: D.rows.filter(r => r.status === 'rejected').length };
    const kp = `<div class="kpis">${UI.kpi(T('অপেক্ষায়', 'Waiting'), n(c.pending), '', c.pending ? 'warn' : '')}${UI.kpi(T('অনুমোদিত পার্টনার', 'Approved partners'), n(c.approved), '', 'ok')}${UI.kpi(T('বাতিল', 'Rejected'), n(c.rejected))}${UI.kpi(T('ডিফল্ট কমিশন', 'Default commission'), n(D.settings.rate) + '%')}</div>`
      + (D.totals ? `<div class="kpis">${UI.kpi(T('মোট রেজিস্ট্রেশন', 'All sign-ups'), n(D.totals.students))}${UI.kpi(T('কোর্স কিনেছে', 'Buyers'), n(D.totals.buyers))}${UI.kpi(T('অ্যাফিলিয়েট বিক্রি', 'Affiliate sales'), money(D.totals.sales))}${UI.kpi(T('মোট কমিশন', 'Total commission'), money(D.totals.commission), '', 'warn')}</div>` : '');
    const set = UI.card(T('সেটিংস', 'Settings'), `<div class="af-set"><label class="tfl"><small>${T('ডিফল্ট কমিশন (%)', 'Default commission (%)')}</small><input type="number" min="0" max="50" step="0.5" data-aff="srate" value="${esc(D.settings.rate)}"></label>
      <label class="tfl"><small>${T('সর্বনিম্ন উত্তোলন (টাকা)', 'Smallest withdrawal (taka)')}</small><input type="number" min="0" max="100000" step="50" data-aff="smin" value="${esc(D.settings.minPayout)}"></label>
      <label class="tfl"><small>${T('মাসের প্রথম কত দিনে উত্তোলন (০ = যেকোনো দিন)', 'Withdrawal in the first N days (0 = any day)')}</small><input type="number" min="0" max="31" step="1" data-aff="sdays" value="${esc(D.settings.payDays == null ? 7 : D.settings.payDays)}"></label>
      <button type="button" class="btn btn-p btn-sm" data-afa="settings">${T('সেভ করুন', 'Save')}</button></div>
      <p class="soft">${T('কমিশন হিসাব হয় শিক্ষার্থী আসলে যত টাকা পরিশোধ করেছে তার উপর, ছাত্র.com-এর অংশ থেকে। যে পার্টনারের নিজস্ব হার নেই, তার জন্য ডিফল্ট হার চলে।', 'Commission is counted on what the student actually paid, out of Chaatro.com\'s own share. A partner without an own rate gets the default.')}</p>`);
    const tabs = [['pending', T('অপেক্ষায়', 'Waiting')], ['approved', T('অনুমোদিত', 'Approved')], ['rejected', T('বাতিল', 'Rejected')]];
    const ql = D.q.trim().toLowerCase();
    const list = D.rows.filter(r => r.status === D.tab && (!ql || [r.name, r.email, r.phone, r.code, r.ref, r.area].some(v => String(v || '').toLowerCase().includes(ql))));
    const tt = D.totals;
    const body = `<div class="af-tabs">${tabs.map(([k, l]) => `<button type="button" class="btn btn-sm ${D.tab === k ? 'btn-p' : 'btn-o'}" data-afa="tab" data-tab="${k}">${l} (${n(c[k])})</button>`).join('')}</div>`
      + `<div class="af-set"><label class="tfl"><small>${T('পার্টনার খুঁজুন (নাম, কোড, ফোন, ইমেইল)', 'Find a partner (name, code, phone, e-mail)')}</small><input data-aff="q" value="${esc(D.q)}" placeholder="${T('যেমন: ABC2345', 'e.g. ABC2345')}"></label><label class="tfl"><small>${T('অথবা বেছে নিন', 'Or pick one')}</small><select data-aff="pick"><option value="">${T('সব পার্টনার', 'All partners')}</option>${D.rows.filter(r => r.status === 'approved').map(r => `<option value="${esc(r.code)}"${D.q === r.code ? ' selected' : ''}>${esc(r.name)} (${esc(r.code)})</option>`).join('')}</select></label></div>`
      + (D.msg ? `<p class="err" role="alert">${esc(D.msg)}</p>` : '')
      + (list.length ? list.map(row).join('') : UI.empty(T('এখানে কেউ নেই।', 'Nobody here.')));
    return kp + payCard() + set + UI.card(T('অ্যাফিলিয়েট পার্টনার', 'Affiliate partners'), body)
      + `<p class="soft">${T('আবেদনের লিংক: সাইটের একদম নিচে “অ্যাফিলিয়েট পার্টনার হোন”, অথবা /become-affiliate। এনআইডির ছবির লিংক ৬০ সেকেন্ড খোলা থাকে।', 'Application link: “Become an affiliate partner” at the very bottom of the site, or /become-affiliate. A link to an NID picture stays open for 60 seconds.')}</p>`;
  };

  const val = sel => { const el = document.querySelector(sel); return el ? el.value : ''; };
  const done = (r, keepRej) => { if (r.status === 200 && r.j && r.j.ok) { D.msg = ''; if (!keepRej) D.rej = ''; D.loaded = false; load(); return true; } D.msg = errText(r.j && r.j.code); PX.refresh(); return false; };
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('[data-afa]'); if (!b || !here()) return;
    const a = b.getAttribute('data-afa'), id = b.getAttribute('data-id') || '';
    if (a === 'tab') { D.tab = b.getAttribute('data-tab'); D.msg = ''; D.rej = ''; PX.refresh(); return; }
    if (a === 'kit') { D.kit = D.kit === id ? '' : id; PX.refresh(); return; }
    if (a === 'kcopy') { const inp = b.parentElement.querySelector('input'), done = () => { b.textContent = T('কপি হয়েছে', 'Copied'); setTimeout(() => { if (b.isConnected) b.textContent = T('কপি', 'Copy'); }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(inp.value).then(done, () => { inp.select(); try { document.execCommand('copy'); done(); } catch (x) { } });
      else { inp.select(); try { document.execCommand('copy'); done(); } catch (x) { } } return; }
    if (a === 'kqr') { const cv = b.parentElement.querySelector('canvas[data-ready]'); if (cv && window.CHAFF) CHAFF.savePng(cv, 'chaatro-qr-' + b.getAttribute('data-code') + '.png'); return; }
    if (a === 'kpdf') { const r = D.rows.find(x => x.id === id), ms = b.parentElement.querySelector('[data-afk=msg]'), lb = b.textContent; if (!r || !window.CHAFF) return;
      b.disabled = true; b.textContent = T('তৈরি হচ্ছে…', 'Preparing…'); if (ms) ms.textContent = '';
      try { const ok = await CHAFF.bnLib(); if (!ok) throw new Error('lib'); const how = await window.CHBANNER.pdf(r.name, CHAFF.linkOf(r.code), 'chaatro-poster-' + r.code + '.pdf'); if (ms && how === 'print') ms.textContent = T('প্রিন্টের জানালা থেকে "Save as PDF" বেছে নিন।', 'Choose "Save as PDF" in the print window.'); }
      catch (x) { if (ms) ms.textContent = T('পোস্টার তৈরি করা গেল না। আবার চেষ্টা করুন।', 'The poster could not be made. Please try again.'); }
      if (b.isConnected) { b.disabled = false; b.textContent = lb; } return; }
    if (a === 'rejask') { D.rej = id; D.msg = ''; PX.refresh(); return; }
    if (a === 'rejno') { D.rej = ''; PX.refresh(); return; }
    if (a === 'payask') { D.pact = id + ':' + b.getAttribute('data-dec'); D.msg = ''; PX.refresh(); return; }
    if (a === 'payno') { D.pact = ''; PX.refresh(); return; }
    if (a === 'detail') { if (D.open === id) { D.open = ''; D.det = null; PX.refresh(); } else { D.open = id; D.det = null; PX.refresh(); loadDetail(id); } return; }
    if (a === 'file') {
      const w = window.open('', '_blank'); b.disabled = true;
      const r = await call('/api/admin/affiliates?id=' + encodeURIComponent(id) + '&file=' + encodeURIComponent(b.getAttribute('data-key'))); b.disabled = false;
      if (r.status === 200 && r.j && r.j.url) { if (w) w.location = r.j.url; else location.href = r.j.url; } else { if (w) w.close(); D.msg = errText(r.j && r.j.code); PX.refresh(); }
      return;
    }
    b.disabled = true;
    if (a === 'approve') { const r = await call('/api/admin/affiliates', { op: 'decide', id, dec: 'approve' }); if (done(r) && PX.toast) PX.toast(T('অনুমোদিত হয়েছে', 'Approved')); }
    else if (a === 'reject') { const r = await call('/api/admin/affiliates', { op: 'decide', id, dec: 'reject', reason: val('[data-aff=reason]') }); if (done(r, true) && PX.toast) PX.toast(T('বাতিল করা হয়েছে', 'Rejected')); }
    else if (a === 'rate') { const r = await call('/api/admin/affiliates', { op: 'rate', id, rate: val('[data-aff=rate][data-id="' + id + '"]') }); if (done(r) && PX.toast) PX.toast(T('কমিশন সেভ হয়েছে', 'Commission saved')); }
    else if (a === 'paydo') { const r = await call('/api/admin/affiliates', { op: 'payout', id, dec: b.getAttribute('data-dec'), text: val('[data-aff=ptext]') }); if (r.status === 200 && r.j && r.j.ok) D.pact = ''; if (done(r) && PX.toast) PX.toast(T('সেভ হয়েছে', 'Saved')); }
    else if (a === 'settings') { const r = await call('/api/admin/affiliates', { op: 'settings', rate: val('[data-aff=srate]'), minPayout: val('[data-aff=smin]'), payDays: val('[data-aff=sdays]') }); if (done(r) && PX.toast) PX.toast(T('সেটিংস সেভ হয়েছে', 'Settings saved')); }
    b.disabled = false;
  });
  document.addEventListener('change', e => { const el = e.target.closest && e.target.closest('[data-aff=pick]'); if (!el || !here()) return; D.q = el.value; if (el.value) D.tab = 'approved'; PX.refresh(); });
  document.addEventListener('keydown', e => { const el = e.target.closest && e.target.closest('[data-aff=q]'); if (!el || !here() || e.key !== 'Enter') return; e.preventDefault(); D.q = el.value; PX.refresh(); });
  document.addEventListener('focusout', e => { const el = e.target.closest && e.target.closest('[data-aff=q]'); if (!el || !here() || D.q === el.value) return; D.q = el.value; PX.refresh(); });
  window.addEventListener('hashchange', () => { if (!here()) { D.loaded = false; D.msg = ''; D.rej = ''; D.open = ''; D.det = null; } });
})();
