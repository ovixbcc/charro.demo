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
    OVER_BALANCE: ['পরিমাণ পাওনার চেয়ে বেশি।', 'The amount is more than what is owed.'],
    BAD_AMOUNT: ['সঠিক পরিমাণ লিখুন।', 'Please enter a valid amount.'],
    PENDING_EXISTS: ['এই পার্টনারের একটি উত্তোলনের অনুরোধ অপেক্ষায় আছে। আগে সেটির সিদ্ধান্ত দিন।', 'This partner has a withdrawal request waiting. Decide that one first.'],
    NOT_APPROVED: ['শুধু অনুমোদিত পার্টনারকে ম্যানেজার করা যায়।', 'Only an approved partner can be made a manager.'],
    NOT_MANAGER: ['যাকে বেছেছেন তিনি এখন ম্যানেজার নন।', 'The person you picked is not a manager now.'],
    IS_MANAGER: ['একজন ম্যানেজারকে অন্য ম্যানেজারের অধীনে দেওয়া যায় না।', 'A manager cannot be put under another manager.'],
    SELF: ['কাউকে নিজের ম্যানেজার করা যায় না।', 'Nobody can be their own manager.'],
    VIEW_ONLY: ['“View as” অবস্থায় কিছু বদলানো যায় না।', 'Nothing can be changed while viewing as someone else.'],
  };
  const errText = c => (ERR[c] ? T(ERR[c][0], ERR[c][1]) : T('এখন করা গেল না। আবার চেষ্টা করুন।', 'That did not work. Please try again.'));
  const PAYN = { bkash: 'bKash', nagad: 'Nagad', rocket: 'Rocket', bank: 'Bank' };

  const D = { loaded: false, loading: false, err: '', rows: [], totals: null, settings: { rate: 5, minPayout: 200 }, tab: 'pending', msg: '', rej: '', q: '', open: '', det: null, pays: [], owed: null, pact: '', view: 'partners', edit: '', mopen: '', mdet: null, mpays: [], mowed: null, pay: '' };
  const money = x => '৳' + n(Math.round(Number(x) || 0).toLocaleString('en-US'));
  const load = async () => {
    if (D.loading) return; D.loading = true; D.err = '';
    const r = await call('/api/admin/affiliates'); D.loading = false;
    if (r.status === 200 && r.j && r.j.ok) { D.rows = r.j.rows || []; D.pays = r.j.payouts || []; D.owed = r.j.owed || null; D.mpays = r.j.mpayouts || []; D.mowed = r.j.mowed || null; D.totals = r.j.totals || null; D.settings = r.j.settings || D.settings; D.loaded = true; if (!D.rows.some(x => x.status === D.tab) && D.rows.some(x => x.status === 'approved') && D.tab === 'pending' && !D.rows.some(x => x.status === 'pending')) D.tab = 'approved'; }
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
      ? `${r.code ? `<button type="button" class="btn btn-p btn-sm" data-afa="kit" data-id="${esc(r.id)}" aria-expanded="${D.kit === r.id}">${D.kit === r.id ? T('QR ও পোস্টার বন্ধ করুন', 'Hide QR & poster') : T('QR ও পোস্টার', 'QR & poster')}</button> ` : ''}<button type="button" class="btn btn-o btn-sm" data-afa="edit" data-id="${esc(r.id)}" aria-expanded="${D.edit === r.id}">${D.edit === r.id ? T('এডিট বন্ধ করুন', 'Close edit') : '✎ ' + T('এডিট', 'Edit')}</button> <button type="button" class="btn btn-o btn-sm" data-afa="rejask" data-id="${esc(r.id)}">${T('পার্টনারশিপ বাতিল', 'End partnership')}</button>`
      : `<button type="button" class="btn btn-p btn-sm" data-afa="approve" data-id="${esc(r.id)}">${T('অনুমোদন', 'Approve')}</button> <button type="button" class="btn btn-o btn-sm" data-afa="rejask" data-id="${esc(r.id)}">${T('বাতিল', 'Reject')}</button>`;
    const rejBox = D.rej === r.id ? `<div class="af-rej"><input data-aff="reason" maxlength="300" placeholder="${T('বাতিলের কারণ (আবেদনকারী দেখবেন)', 'Reason (the applicant will see it)')}"><button type="button" class="btn btn-p btn-sm" data-afa="reject" data-id="${esc(r.id)}">${T('নিশ্চিত করুন', 'Confirm')}</button><button type="button" class="btn btn-o btn-sm" data-afa="rejno">${T('থাক', 'Cancel')}</button></div>` : '';
    return `<div class="af-row" data-afrow="${esc(r.id)}">
      <div class="af-who">${r.avatar ? `<img src="${esc(r.avatar)}" alt="" referrerpolicy="no-referrer">` : `<span class="af-ph">${esc((r.name || '?').charAt(0).toUpperCase())}</span>`}
        <div><b>${esc(r.name)}</b> ${chip(r.status)}${r.manager ? ` <span class="af-badge">${T('অ্যাফিলিয়েট ম্যানেজার', 'Affiliate manager')}</span>` : ''}${r.mgr ? `<small>${T('ম্যানেজার', 'Manager')}: <b>${esc(r.mgrName || '—')}</b></small>` : ''}<small>${esc(r.email)} · ${esc(r.phone)} · ${esc(r.area)}</small><small>${T('রেফারেন্স', 'Ref')}: ${esc(r.ref)} · ${T('আবেদন', 'Applied')}: ${esc(day(r.created))}${r.code ? ' · ' + T('কোড', 'Code') + ': <b>' + esc(r.code) + '</b>' : ''}</small>${r.status === 'rejected' && r.reason ? `<small class="err">${T('কারণ', 'Reason')}: ${esc(r.reason)}</small>` : ''}</div></div>
      <div class="af-kyc"><small>${T('এনআইডি নম্বর', 'NID number')}</small><b>${esc(r.nid)}</b><div>${fileBtn('nidFront', T('সামনের ছবি', 'Front'))} ${fileBtn('nidBack', T('পেছনের ছবি', 'Back'))} ${fileBtn('photo', T('নিজের ছবি', 'Photo'))}</div></div>
      <div class="af-pay"><small>${T('পেমেন্ট', 'Payment')}</small><b>${esc(PAYN[r.payMethod] || r.payMethod)}</b><span>${esc(r.payNumber)}</span></div>
      <div class="af-rate"><small>${T('কমিশন %', 'Commission %')}</small><div><input type="number" min="0" max="50" step="0.5" data-aff="rate" data-id="${esc(r.id)}" value="${r.rate == null ? '' : esc(r.rate)}" placeholder="${esc(D.settings.rate)}"><button type="button" class="btn btn-o btn-sm" data-afa="rate" data-id="${esc(r.id)}">${T('সেভ', 'Save')}</button></div><small>${r.rate == null ? T('ডিফল্ট হার চলছে', 'Using the default') : T('নিজস্ব হার', 'Own rate')}</small></div>
      ${r.status === 'approved' || r.students ? `<div class="af-det"><div class="af-figs"><span>${T('লিংক খোলা', 'Link opened')}: <b>${n(r.visits || 0)}</b></span><span>${T('রেজিস্ট্রেশন', 'Sign-ups')}: <b>${n(r.students || 0)}</b></span><span>${T('কোর্স কিনেছে', 'Buyers')}: <b>${n(r.buyers || 0)}</b></span><span>${T('মোট বিক্রি', 'Total sales')}: <b>${money(r.sales)}</b></span><span>${T('কমিশন', 'Commission')}: <b>${money(r.commission)}</b></span>${r.balance ? `<span>${T('পরিশোধিত', 'Paid out')}: <b>${money(r.balance.paid)}</b></span><span>${T('বাকি', 'Still owed')}: <b>${money(r.balance.available + r.balance.waiting)}</b></span>` : ''}
        <button type="button" class="btn btn-o btn-sm" data-afa="detail" data-id="${esc(r.id)}">${D.open === r.id ? T('বিস্তারিত বন্ধ করুন', 'Hide details') : T('শিক্ষার্থী ও পেমেন্ট দেখুন', 'See students and payments')}</button></div>${D.open === r.id ? detail() : ''}</div>` : ''}
      <div class="af-acts">${acts}</div>${rejBox}${r.status === 'approved' && D.edit === r.id ? editBox(r) : ''}${r.status === 'approved' && r.code && D.kit === r.id ? kit(r) : ''}</div>`;
  };

  /* the Edit panel of an approved partner: whose partner they are, and making them an affiliate manager (or an ordinary partner again) */
  const managers = () => D.rows.filter(x => x.manager && x.status === 'approved');
  const mlink = code => (window.CHAFF && CHAFF.mlinkOf ? CHAFF.mlinkOf(code) : location.origin + '/?m=' + encodeURIComponent(code) + '#become-affiliate');
  const editBox = r => {
    const under = r.manager ? `<p class="soft">${T('ইনি নিজেই ম্যানেজার, তাই অন্য ম্যানেজারের অধীনে দেওয়া যায় না।', 'This person is a manager, so they cannot be put under another manager.')}</p>`
      : `<div class="af-inl"><select data-aff="mgr" data-id="${esc(r.id)}" aria-label="${T('ম্যানেজার', 'Manager')}"><option value="">${T('কোনো ম্যানেজার নেই', 'No manager')}</option>${managers().filter(m => m.id !== r.id).map(m => `<option value="${esc(m.id)}"${r.mgr === m.id ? ' selected' : ''}>${esc(m.name)} (${esc(m.mcode)})</option>`).join('')}</select><button type="button" class="btn btn-p btn-sm" data-afa="mgrsave" data-id="${esc(r.id)}">${T('সেভ', 'Save')}</button></div>
        <small>${managers().length ? T('ম্যানেজার বদলালে নতুন ম্যানেজার শুধু এর পরের বিক্রি থেকে কমিশন পাবেন।', 'After a change, the new manager earns only on sales made from then on.') : T('এখনো কোনো ম্যানেজার নেই। আগে কোনো পার্টনারকে ম্যানেজার করুন।', 'There is no manager yet. Make a partner a manager first.')}</small>`;
    const team = r.team ? n(r.team.partners) : n(0);
    const role = r.manager
      ? `<p><span class="af-badge">${T('অ্যাফিলিয়েট ম্যানেজার', 'Affiliate manager')}</span> ${T('কোড', 'Code')}: <b>${esc(r.mcode)}</b> · ${T('পার্টনার', 'Partners')}: <b>${team}</b></p>
         <div class="af-inl"><input type="number" min="0" max="50" step="0.5" data-aff="mrate" data-id="${esc(r.id)}" value="${r.mrate == null ? '' : esc(r.mrate)}" placeholder="${esc(D.settings.mrate)}" aria-label="${T('ম্যানেজার কমিশন %', 'Manager commission %')}"><button type="button" class="btn btn-o btn-sm" data-afa="mrate" data-id="${esc(r.id)}">${T('হার সেভ', 'Save rate')}</button></div>
         <small>${r.mrate == null ? T('ম্যানেজার কমিশন: ডিফল্ট ', 'Manager commission: the default ') + n(D.settings.mrate) + '%' : T('ম্যানেজার কমিশন: নিজস্ব হার ', 'Manager commission: own rate ') + n(r.mrate) + '%'}</small>
         <p><button type="button" class="btn btn-o btn-sm" data-afa="demote" data-id="${esc(r.id)}">${D.dem === r.id ? T('নিশ্চিত? আবার চাপুন', 'Sure? Press again') : T('আবার সাধারণ পার্টনার করুন', 'Make an ordinary partner again')}</button></p>
         <small>${T('সাধারণ পার্টনার করলে ম্যানেজার লিংক বন্ধ হবে এবং নতুন ম্যানেজার কমিশন হবে না। আগের পাওনা থেকে যাবে।', 'As an ordinary partner the manager link stops working and no new manager commission is added. What is already owed stays.')}</small>`
      : `<p>${T('ইনি এখন সাধারণ পার্টনার।', 'This person is an ordinary partner now.')}</p><p><button type="button" class="btn btn-p btn-sm" data-afa="promote" data-id="${esc(r.id)}">★ ${T('অ্যাফিলিয়েট ম্যানেজার করুন', 'Promote to affiliate manager')}</button></p>
         <small>${T('ম্যানেজার হলে তিনি একটি ম্যানেজার লিংক ও কোড পাবেন, তাঁর পোর্টালে “অ্যাফিলিয়েট ম্যানেজার” ট্যাব আসবে, আর তাঁর পার্টনারদের বিক্রিতে ', 'As a manager they get a manager link and code, an “Affiliate manager” tab in their portal, and ') + n(D.settings.mrate) + T('% কমিশন পাবেন। তিনি পার্টনারও থাকবেন।', '% commission on their partners\' sales. They stay a partner too.')}</small>`;
    return `<div class="af-edit" data-afedit="${esc(r.id)}"><div><h4>${T('কার পার্টনার', 'Whose partner')}</h4>${under}</div><div><h4>${T('অ্যাফিলিয়েট ম্যানেজার', 'Affiliate manager')}</h4>${role}</div></div>`;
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
  /* ---------- the "Affiliate managers" section ---------- */
  const mgrDetail = () => {
    const d = D.mdet; if (!d) return `<p class="soft">${T('লোড হচ্ছে…', 'Loading…')}</p>`;
    if (d.err) return `<p class="err">${esc(d.err)}</p>`;
    const m = d.asManager; if (!m) return `<p class="soft">${T('ম্যানেজারের তথ্য নেই।', 'No manager data.')}</p>`;
    const link = m.mcode ? mlink(m.mcode) : '';
    const st = s => (s === 'approved' ? UI.chip(T('অনুমোদিত', 'Approved'), 'ok') : s === 'rejected' ? UI.chip(T('বাতিল', 'Rejected'), 'bad') : UI.chip(T('অপেক্ষায়', 'Waiting'), 'warn'));
    const ps = m.partners.length ? UI.tbl([T('পার্টনার', 'Partner'), T('যোগাযোগ', 'Contact'), T('অবস্থা', 'Status'), T('শিক্ষার্থী', 'Students'), T('কিনেছে', 'Bought'), T('বিক্রি', 'Sales'), T('পার্টনারের কমিশন', "Partner's commission"), T('ম্যানেজারের কমিশন', "Manager's commission")],
      m.partners.map(p => [`<b>${esc(p.name)}</b><br><small>${esc(p.area)} · ${esc(day(p.created))}</small>`, `${esc(p.phone)}<br><small>${esc(p.email)}</small>`, st(p.status), n(p.students), n(p.buyers), money(p.sales), money(p.commission), `<b>${money(p.mine)}</b>`]))
      : UI.empty(T('এই ম্যানেজারের অধীনে এখনো কোনো পার্টনার নেই।', 'No partner is under this manager yet.'));
    const es = m.earnings.length ? UI.tbl([T('তারিখ', 'Date'), T('পার্টনার', 'Partner'), T('কোর্স', 'Course'), T('পরিশোধ', 'Paid'), T('ম্যানেজারের কমিশন', "Manager's commission")],
      m.earnings.map(e => [esc(day(e.at)), `<b>${esc(e.partner)}</b>`, esc(e.product), money(e.amount) + (e.refunded > 0 ? `<br><small class="err">${T('রিফান্ড', 'Refunded')}: ${money(e.refunded)}</small>` : ''), `<b>${money(e.commission)}</b> <small>(${n(e.rate)}%)</small>`]))
      : UI.empty(T('এখনো কোনো ম্যানেজার কমিশন হয়নি।', 'No manager commission yet.'));
    return (link ? `<div class="af-mkit"><canvas data-afk="mqr" data-link="${esc(link)}" aria-label="QR"></canvas><div><small>${T('ম্যানেজারের লিংক', "Manager's link")}</small><div class="af-kit-link"><input readonly value="${esc(link)}" aria-label="${T('ম্যানেজারের লিংক', "Manager's link")}"><button type="button" class="btn btn-o btn-sm" data-afa="kcopy">${T('কপি', 'Copy')}</button></div><span>${T('ম্যানেজার কোড', 'Manager code')}: <b>${esc(m.mcode)}</b></span><span><button type="button" class="btn btn-o btn-sm" data-afa="mqr" data-code="${esc(m.mcode)}">${T('QR ডাউনলোড (PNG)', 'Download QR (PNG)')}</button></span></div></div>` : '')
      + `<h4>${T('এই ম্যানেজারের পার্টনার', "This manager's partners")}</h4>${ps}<h4>${T('ম্যানেজার কমিশনের হিস্ট্রি', 'Manager commission history')}</h4>${es}`;
  };
  const loadMgr = async id => {
    D.mdet = null; const r = await call('/api/admin/affiliates?detail=' + encodeURIComponent(id));
    if (D.mopen !== id) return;
    D.mdet = r.status === 200 && r.j && r.j.ok ? r.j : { err: errText(r.j && r.j.code) };
    if (here()) PX.refresh();
  };
  const fillMqr = () => { const cv = document.querySelector('canvas[data-afk=mqr]:not([data-ready])'); if (cv && window.CHAFF && CHAFF.drawQrText) CHAFF.drawQrText(cv, cv.getAttribute('data-link')); };
  const mgrView = () => {
    const ms = D.rows.filter(r => r.manager || r.team), live = managers();
    const tot = (k, sub) => ms.reduce((a, r) => a + (Number(sub ? (r[sub] || {})[k] : r[k]) || 0), 0);
    const kp = `<div class="kpis">${UI.kpi(T('ম্যানেজার', 'Managers'), n(live.length), '', 'ok')}${UI.kpi(T('ম্যানেজারদের পার্টনার', "Managers' partners"), n(tot('partners', 'team')))}${UI.kpi(T('তাদের বিক্রি', 'Their sales'), money(tot('sales', 'team')))}${UI.kpi(T('ম্যানেজার কমিশন', 'Manager commission'), money(D.mowed ? D.mowed.earned : 0), '', 'warn')}${UI.kpi(T('ম্যানেজারদের বাকি', 'Still owed to managers'), money(D.mowed ? D.mowed.available : 0), '', D.mowed && D.mowed.available > 0 ? 'bad' : '')}</div>`;
    const tbl = ms.length ? ms.map(r => { const t = r.team || {}, b = r.mbalance || { earned: 0, paid: 0, available: 0 };
      return `<div class="af-row" data-afmrow="${esc(r.id)}"><div class="af-who">${r.avatar ? `<img src="${esc(r.avatar)}" alt="" referrerpolicy="no-referrer">` : `<span class="af-ph">${esc((r.name || '?').charAt(0).toUpperCase())}</span>`}
          <div><b>${esc(r.name)}</b> ${r.manager ? `<span class="af-badge">${T('ম্যানেজার', 'Manager')}</span>` : UI.chip(T('এখন ম্যানেজার নন', 'Not a manager now'), '')}<small>${esc(r.email)} · ${esc(r.phone)} · ${esc(r.area)}</small><small>${r.mcode ? T('ম্যানেজার কোড', 'Manager code') + ': <b>' + esc(r.mcode) + '</b> · ' : ''}${T('কমিশন', 'Commission')}: <b>${n(r.effMrate)}%</b></small></div></div>
        <div class="af-pay"><small>${T('পার্টনার', 'Partners')}</small><b>${n(t.partners || 0)}</b><span>${n(t.approved || 0)} ${T('অনুমোদিত', 'approved')} · ${n(t.pending || 0)} ${T('অপেক্ষায়', 'waiting')} · ${n(t.active || 0)} ${T('সক্রিয়', 'active')}</span></div>
        <div class="af-pay"><small>${T('পার্টনারদের বিক্রি', "Partners' sales")}</small><b>${money(t.sales)}</b><span>${n(t.students || 0)} ${T('শিক্ষার্থী', 'students')}</span></div>
        <div class="af-pay"><small>${T('ম্যানেজার কমিশন', 'Manager commission')}</small><b>${money(b.earned)}</b><span>${T('পরিশোধিত', 'Paid')}: ${money(b.paid)} · ${T('বাকি', 'Owed')}: <b>${money(b.available)}</b></span></div>
        <div class="af-acts"><button type="button" class="btn btn-o btn-sm" data-afa="mdetail" data-id="${esc(r.id)}" aria-expanded="${D.mopen === r.id}">${D.mopen === r.id ? T('বিস্তারিত বন্ধ করুন', 'Hide details') : T('লিংক, পার্টনার ও কমিশন দেখুন', 'See link, partners and commission')}</button></div>
        ${D.mopen === r.id ? `<div class="af-det">${mgrDetail()}</div>` : ''}</div>`; }).join('')
      : UI.empty(T('এখনো কোনো অ্যাফিলিয়েট ম্যানেজার নেই।', 'There is no affiliate manager yet.'));
    return kp + UI.card(T('অ্যাফিলিয়েট ম্যানেজার', 'Affiliate managers'), tbl)
      + `<p class="soft">${T('ম্যানেজার বানাতে: “পার্টনার” ট্যাবে অনুমোদিত পার্টনারের “এডিট” চেপে “অ্যাফিলিয়েট ম্যানেজার করুন” চাপুন। ম্যানেজারের লিংক বা কোড দিয়ে যে আবেদন করবে সে নিজে থেকেই তাঁর পার্টনার হবে।', 'To make a manager: in the “Partners” tab press “Edit” on an approved partner, then “Promote to affiliate manager”. Whoever applies through the manager\'s link or code becomes that manager\'s partner automatically.')}</p>`;
  };
  /* ---------- the "Payments" section: partner commission and manager commission in one place ---------- */
  const payView = () => {
    const due = [];
    D.rows.forEach(r => {
      if (r.balance && (r.balance.earned > 0 || r.balance.paid > 0)) due.push({ kind: 'partner', r, b: r.balance });
      if (r.mbalance && (r.mbalance.earned > 0 || r.mbalance.paid > 0)) due.push({ kind: 'manager', r, b: r.mbalance });
    });
    due.sort((x, y) => (y.b.available - x.b.available) || String(x.r.name).localeCompare(String(y.r.name)));
    const kchip = k => (k === 'manager' ? `<span class="af-badge">${T('ম্যানেজার কমিশন', 'Manager commission')}</span>` : UI.chip(T('পার্টনার কমিশন', 'Partner commission'), ''));
    const act = x => { const key = x.kind + ':' + x.r.id;
      if (x.b.available <= 0) return `<small class="soft">${x.b.waiting > 0 ? T('অনুরোধ অপেক্ষায় (উপরে)', 'Request waiting (above)') : T('কিছু বাকি নেই', 'Nothing owed')}</small>`;
      if (x.kind === 'partner' && x.b.waiting > 0) return `<small class="soft">${T('আগে উপরের অনুরোধের সিদ্ধান্ত দিন', 'Decide the request above first')}</small>`;
      return D.pay === key ? `<div class="af-payin"><input type="number" min="1" step="1" max="${esc(x.b.available)}" value="${esc(x.b.available)}" data-aff="pamt" aria-label="${T('পরিমাণ', 'Amount')}"><input type="text" maxlength="200" data-aff="pref" placeholder="${T('রেফারেন্স (যেমন bKash TrxID)', 'Reference (e.g. bKash TrxID)')}" aria-label="${T('রেফারেন্স', 'Reference')}"><button type="button" class="btn btn-p btn-sm" data-afa="paysend" data-kind="${x.kind}" data-id="${esc(x.r.id)}">${T('পরিশোধিত চিহ্ন দিন', 'Mark as paid')}</button><button type="button" class="btn btn-o btn-sm" data-afa="paycancel">${T('থাক', 'Cancel')}</button></div>`
        : `<button type="button" class="btn btn-p btn-sm" data-afa="payopen" data-key="${esc(key)}">${T('পে করুন', 'Pay')}</button>`; };
    const owed = due.length ? UI.tbl([T('নাম', 'Name'), T('ধরন', 'Type'), T('মোট কমিশন', 'Commission'), T('পরিশোধিত', 'Paid'), T('বাকি', 'Owed'), T('কোথায় পাঠাবেন', 'Send to'), ''],
      due.map(x => [`<b>${esc(x.r.name)}</b><br><small>${esc(x.kind === 'manager' ? x.r.mcode || '' : x.r.code || '')}</small>`, kchip(x.kind), money(x.b.earned), money(x.b.paid), `<b>${money(x.b.available + (x.b.waiting || 0))}</b>`, `${esc(PAYN[x.r.payMethod] || x.r.payMethod)}<br><b>${esc(x.r.payNumber)}</b>`, act(x)]))
      : UI.empty(T('এখনো কারও কোনো কমিশন হয়নি।', 'Nobody has earned a commission yet.'));
    const hist = D.pays.filter(p => p.status === 'paid').map(p => Object.assign({ kind: 'partner' }, p)).concat(D.mpays.map(p => Object.assign({ kind: 'manager' }, p))).sort((a, b) => String(b.decidedAt || b.at).localeCompare(String(a.decidedAt || a.at))).slice(0, 60);
    const h = hist.length ? UI.tbl([T('তারিখ', 'Date'), T('নাম', 'Name'), T('ধরন', 'Type'), T('পরিমাণ', 'Amount'), T('যেখানে পাঠানো হয়েছে', 'Sent to'), T('রেফারেন্স', 'Reference')],
      hist.map(p => [esc(day(p.decidedAt || p.at)), `<b>${esc(p.name)}</b>`, kchip(p.kind), `<b>${money(p.amount)}</b>`, esc((PAYN[p.payMethod] || p.payMethod || '') + ' · ' + (p.payNumber || '')), `<small>${esc(p.ref)}</small>`]))
      : UI.empty(T('এখনো কোনো পেমেন্ট করা হয়নি।', 'No payment has been made yet.'));
    const po = D.owed || { paid: 0, waiting: 0, available: 0 }, mo = D.mowed || { paid: 0, available: 0 };
    const kp = `<div class="kpis">${UI.kpi(T('পার্টনারদের বাকি', 'Owed to partners'), money(po.available + po.waiting), '', po.available + po.waiting > 0 ? 'warn' : '')}${UI.kpi(T('ম্যানেজারদের বাকি', 'Owed to managers'), money(mo.available), '', mo.available > 0 ? 'warn' : '')}${UI.kpi(T('পার্টনারদের পরিশোধিত', 'Paid to partners'), money(po.paid), '', 'ok')}${UI.kpi(T('ম্যানেজারদের পরিশোধিত', 'Paid to managers'), money(mo.paid), '', 'ok')}</div>`;
    return kp + payCard() + UI.card(T('কমিশনের হিসাব ও পেআউট', 'Commission and payouts'), owed
      + `<p class="soft">${T('সাইট নিজে টাকা পাঠায় না। আপনি bKash/ব্যাংক থেকে উপরের নম্বরে টাকা পাঠিয়ে “পে করুন” চেপে পরিমাণ ও রেফারেন্স লিখুন। তখন পার্টনার বা ম্যানেজার নিজের পোর্টালে পেমেন্টটি দেখবেন।', 'The site sends no money itself. Send it from bKash / bank to the number shown, then press “Pay” and enter the amount and the reference. The partner or manager then sees the payment in their own portal.')}</p>`)
      + UI.card(T('পেমেন্টের হিস্ট্রি', 'Payment history'), h);
  };
  PX.affAdmin = () => {
    if (D.view === 'managers' && D.mopen) setTimeout(fillMqr, 0);
    if (D.kit) setTimeout(fillKit, 0);   /* the panel is drawn again on every refresh: fill its QR and poster each time */
    if (!D.loaded && !D.err) { setTimeout(load, 0); return `<div class="card adm-msg">${T('লোড হচ্ছে…', 'Loading…')}</div>`; }
    if (!D.loaded) return `<div class="card adm-msg">${esc(D.err)}</div>`;
    const c = { pending: D.rows.filter(r => r.status === 'pending').length, approved: D.rows.filter(r => r.status === 'approved').length, rejected: D.rows.filter(r => r.status === 'rejected').length };
    const kp = `<div class="kpis">${UI.kpi(T('অপেক্ষায়', 'Waiting'), n(c.pending), '', c.pending ? 'warn' : '')}${UI.kpi(T('অনুমোদিত পার্টনার', 'Approved partners'), n(c.approved), '', 'ok')}${UI.kpi(T('বাতিল', 'Rejected'), n(c.rejected))}${UI.kpi(T('ডিফল্ট কমিশন', 'Default commission'), n(D.settings.rate) + '%')}</div>`
      + (D.totals ? `<div class="kpis">${UI.kpi(T('মোট রেজিস্ট্রেশন', 'All sign-ups'), n(D.totals.students))}${UI.kpi(T('কোর্স কিনেছে', 'Buyers'), n(D.totals.buyers))}${UI.kpi(T('অ্যাফিলিয়েট বিক্রি', 'Affiliate sales'), money(D.totals.sales))}${UI.kpi(T('মোট কমিশন', 'Total commission'), money(D.totals.commission), '', 'warn')}</div>` : '');
    const set = UI.card(T('সেটিংস', 'Settings'), `<div class="af-set"><label class="tfl"><small>${T('ডিফল্ট কমিশন (%)', 'Default commission (%)')}</small><input type="number" min="0" max="50" step="0.5" data-aff="srate" value="${esc(D.settings.rate)}"></label>
      <label class="tfl"><small>${T('সর্বনিম্ন উত্তোলন (টাকা)', 'Smallest withdrawal (taka)')}</small><input type="number" min="0" max="100000" step="50" data-aff="smin" value="${esc(D.settings.minPayout)}"></label>
      <label class="tfl"><small>${T('মাসের প্রথম কত দিনে উত্তোলন (০ = যেকোনো দিন)', 'Withdrawal in the first N days (0 = any day)')}</small><input type="number" min="0" max="31" step="1" data-aff="sdays" value="${esc(D.settings.payDays == null ? 7 : D.settings.payDays)}"></label>
      <label class="tfl"><small>${T('ম্যানেজারের ডিফল্ট কমিশন (%)', 'Default manager commission (%)')}</small><input type="number" min="0" max="50" step="0.5" data-aff="smrate" value="${esc(D.settings.mrate == null ? 2.5 : D.settings.mrate)}"></label>
      <button type="button" class="btn btn-p btn-sm" data-afa="settings">${T('সেভ করুন', 'Save')}</button></div>
      <p class="soft">${T('ম্যানেজারের কমিশন হিসাব হয় তাঁর পার্টনারদের শিক্ষার্থীর প্রথম পেমেন্টের উপর, এটাও ছাত্র.com-এর অংশ থেকে; পার্টনারের কমিশন থেকে কিছু কাটা হয় না।', 'A manager\'s commission is counted on the first payment of their partners\' students, also out of Chaatro.com\'s own share; nothing is taken from the partner\'s commission.')}</p>
      <p class="soft">${T('কমিশন হিসাব হয় শিক্ষার্থী আসলে যত টাকা পরিশোধ করেছে তার উপর, ছাত্র.com-এর অংশ থেকে। যে পার্টনারের নিজস্ব হার নেই, তার জন্য ডিফল্ট হার চলে।', 'Commission is counted on what the student actually paid, out of Chaatro.com\'s own share. A partner without an own rate gets the default.')}</p>`);
    const tabs = [['pending', T('অপেক্ষায়', 'Waiting')], ['approved', T('অনুমোদিত', 'Approved')], ['rejected', T('বাতিল', 'Rejected')]];
    const ql = D.q.trim().toLowerCase();
    const list = D.rows.filter(r => r.status === D.tab && (!ql || [r.name, r.email, r.phone, r.code, r.ref, r.area].some(v => String(v || '').toLowerCase().includes(ql))));
    const tt = D.totals;
    const body = `<div class="af-tabs">${tabs.map(([k, l]) => `<button type="button" class="btn btn-sm ${D.tab === k ? 'btn-p' : 'btn-o'}" data-afa="tab" data-tab="${k}">${l} (${n(c[k])})</button>`).join('')}</div>`
      + `<div class="af-set"><label class="tfl"><small>${T('পার্টনার খুঁজুন (নাম, কোড, ফোন, ইমেইল)', 'Find a partner (name, code, phone, e-mail)')}</small><input data-aff="q" value="${esc(D.q)}" placeholder="${T('যেমন: ABC2345', 'e.g. ABC2345')}"></label><label class="tfl"><small>${T('অথবা বেছে নিন', 'Or pick one')}</small><select data-aff="pick"><option value="">${T('সব পার্টনার', 'All partners')}</option>${D.rows.filter(r => r.status === 'approved').map(r => `<option value="${esc(r.code)}"${D.q === r.code ? ' selected' : ''}>${esc(r.name)} (${esc(r.code)})</option>`).join('')}</select></label></div>`
      + (D.msg ? `<p class="err" role="alert">${esc(D.msg)}</p>` : '')
      + (list.length ? list.map(row).join('') : UI.empty(T('এখানে কেউ নেই।', 'Nobody here.')));
    const top = `<div class="ptabs af-top" role="tablist">${[['partners', T('পার্টনার', 'Partners') + ' (' + n(D.rows.length) + ')'], ['managers', T('অ্যাফিলিয়েট ম্যানেজার', 'Affiliate managers') + ' (' + n(managers().length) + ')'], ['payments', T('পেমেন্ট', 'Payments') + (D.pays.some(p => p.status === 'pending') ? ' (' + n(D.pays.filter(p => p.status === 'pending').length) + ')' : '')], ['settings', T('সেটিংস', 'Settings')]].map(([k, l]) => `<button type="button" role="tab" aria-selected="${D.view === k}" data-afa="view" data-view="${k}">${l}</button>`).join('')}</div>`;
    const msg = D.msg && D.view !== 'partners' ? `<p class="err" role="alert">${esc(D.msg)}</p>` : '';
    if (D.view === 'managers') return top + msg + mgrView();
    if (D.view === 'payments') return top + msg + payView();
    if (D.view === 'settings') return top + msg + set;
    return top + kp + UI.card(T('অ্যাফিলিয়েট পার্টনার', 'Affiliate partners'), body)
      + `<p class="soft">${T('আবেদনের লিংক: সাইটের একদম নিচে “অ্যাফিলিয়েট পার্টনার হোন”, অথবা /become-affiliate। এনআইডির ছবির লিংক ৬০ সেকেন্ড খোলা থাকে।', 'Application link: “Become an affiliate partner” at the very bottom of the site, or /become-affiliate. A link to an NID picture stays open for 60 seconds.')}</p>`;
  };

  const val = sel => { const el = document.querySelector(sel); return el ? el.value : ''; };
  const done = (r, keepRej) => { if (r.status === 200 && r.j && r.j.ok) { D.msg = ''; if (!keepRej) D.rej = ''; D.loaded = false; load(); return true; } D.msg = errText(r.j && r.j.code); PX.refresh(); return false; };
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('[data-afa]'); if (!b || !here()) return;
    const a = b.getAttribute('data-afa'), id = b.getAttribute('data-id') || '';
    if (a === 'tab') { D.tab = b.getAttribute('data-tab'); D.msg = ''; D.rej = ''; PX.refresh(); return; }
    if (a === 'view') { D.view = b.getAttribute('data-view'); D.msg = ''; D.pay = ''; D.pact = ''; PX.refresh(); return; }
    if (a === 'edit') { D.edit = D.edit === id ? '' : id; D.dem = ''; D.msg = ''; PX.refresh(); return; }
    if (a === 'mdetail') { if (D.mopen === id) { D.mopen = ''; D.mdet = null; PX.refresh(); } else { D.mopen = id; D.mdet = null; PX.refresh(); loadMgr(id); } return; }
    if (a === 'mqr') { const cv = b.closest('.af-mkit').querySelector('canvas[data-ready]'); if (cv && window.CHAFF) CHAFF.savePng(cv, 'chaatro-manager-qr-' + b.getAttribute('data-code') + '.png'); return; }
    if (a === 'payopen') { D.pay = b.getAttribute('data-key'); D.msg = ''; PX.refresh(); return; }
    if (a === 'paycancel') { D.pay = ''; D.msg = ''; PX.refresh(); return; }
    if (a === 'demote' && D.dem !== id) { D.dem = id; PX.refresh(); setTimeout(() => { if (D.dem === id) { D.dem = ''; if (here()) PX.refresh(); } }, 6000); return; }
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
    else if (a === 'promote') { const r = await call('/api/admin/affiliates', { op: 'promote', id, on: true }); if (done(r) && PX.toast) PX.toast(T('এখন অ্যাফিলিয়েট ম্যানেজার', 'Now an affiliate manager')); }
    else if (a === 'demote') { D.dem = ''; const r = await call('/api/admin/affiliates', { op: 'promote', id, on: false }); if (done(r) && PX.toast) PX.toast(T('এখন সাধারণ পার্টনার', 'Now an ordinary partner')); }
    else if (a === 'mgrsave') { const r = await call('/api/admin/affiliates', { op: 'mgr', id, mgr: val('[data-aff=mgr][data-id="' + id + '"]') }); if (done(r) && PX.toast) PX.toast(T('ম্যানেজার সেভ হয়েছে', 'Manager saved')); }
    else if (a === 'mrate') { const r = await call('/api/admin/affiliates', { op: 'mrate', id, rate: val('[data-aff=mrate][data-id="' + id + '"]') }); if (done(r) && PX.toast) PX.toast(T('কমিশন সেভ হয়েছে', 'Commission saved')); }
    else if (a === 'paysend') { const r = await call('/api/admin/affiliates', { op: 'pay', kind: b.getAttribute('data-kind'), id, amount: val('[data-aff=pamt]'), ref: val('[data-aff=pref]') }); if (r.status === 200 && r.j && r.j.ok) D.pay = ''; if (done(r) && PX.toast) PX.toast(T('পেমেন্ট সেভ হয়েছে', 'Payment recorded')); }
    else if (a === 'settings') { const r = await call('/api/admin/affiliates', { op: 'settings', rate: val('[data-aff=srate]'), mrate: val('[data-aff=smrate]'), minPayout: val('[data-aff=smin]'), payDays: val('[data-aff=sdays]') }); if (done(r) && PX.toast) PX.toast(T('সেটিংস সেভ হয়েছে', 'Settings saved')); }
    b.disabled = false;
  });
  document.addEventListener('change', e => { const el = e.target.closest && e.target.closest('[data-aff=pick]'); if (!el || !here()) return; D.q = el.value; if (el.value) D.tab = 'approved'; PX.refresh(); });
  document.addEventListener('keydown', e => { const el = e.target.closest && e.target.closest('[data-aff=q]'); if (!el || !here() || e.key !== 'Enter') return; e.preventDefault(); D.q = el.value; PX.refresh(); });
  document.addEventListener('focusout', e => { const el = e.target.closest && e.target.closest('[data-aff=q]'); if (!el || !here() || D.q === el.value) return; D.q = el.value; PX.refresh(); });
  window.addEventListener('hashchange', () => { if (!here()) { D.loaded = false; D.msg = ''; D.rej = ''; D.open = ''; D.det = null; D.edit = ''; D.mopen = ''; D.mdet = null; D.pay = ''; } });
})();
