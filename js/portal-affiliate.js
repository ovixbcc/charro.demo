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
    BAD_MIN: ['সর্বনিম্ন উত্তোলন ০ থেকে ১,০০,০০০ টাকার মধ্যে হতে হবে।', 'The smallest withdrawal must be between 0 and 100,000 taka.'],
    MENTOR_CANNOT_APPLY: ['এই অ্যাকাউন্ট মেন্টর হিসেবে আবেদন করেছে, তাই অ্যাফিলিয়েট হতে পারবে না।', 'This account has applied as a mentor, so it cannot be an affiliate.'],
    STUDENT_CANNOT_APPLY: ['এই অ্যাকাউন্ট দিয়ে কোর্স কেনা হয়েছে, তাই অ্যাফিলিয়েট হতে পারবে না।', 'This account has bought a course, so it cannot be an affiliate.'],
    ROLE_CANNOT_APPLY: ['এই অ্যাকাউন্ট মেন্টর বা অ্যাডমিন, তাই অ্যাফিলিয়েট হতে পারবে না।', 'This account is a mentor or an admin, so it cannot be an affiliate.'],
    NO_ACCOUNT: ['অ্যাকাউন্টটি পাওয়া যায়নি।', 'The account was not found.'],
    VIEW_ONLY: ['“View as” অবস্থায় কিছু বদলানো যায় না।', 'Nothing can be changed while viewing as someone else.'],
  };
  const errText = c => (ERR[c] ? T(ERR[c][0], ERR[c][1]) : T('এখন করা গেল না। আবার চেষ্টা করুন।', 'That did not work. Please try again.'));
  const PAYN = { bkash: 'bKash', nagad: 'Nagad', rocket: 'Rocket', bank: 'Bank' };

  const D = { loaded: false, loading: false, err: '', rows: [], settings: { rate: 5, minPayout: 200 }, tab: 'pending', msg: '', rej: '' };
  const load = async () => {
    if (D.loading) return; D.loading = true; D.err = '';
    const r = await call('/api/admin/affiliates'); D.loading = false;
    if (r.status === 200 && r.j && r.j.ok) { D.rows = r.j.rows || []; D.settings = r.j.settings || D.settings; D.loaded = true; }
    else D.err = r.status === 403 ? T('এই অংশে প্রবেশাধিকার নেই।', 'No access to this section.') : errText(r.j && r.j.code);
    if (here()) PX.refresh();
  };
  const chip = s => (s === 'approved' ? UI.chip(T('অনুমোদিত', 'Approved'), 'ok') : s === 'rejected' ? UI.chip(T('বাতিল', 'Rejected'), 'bad') : UI.chip(T('অপেক্ষায়', 'Waiting'), 'warn'));
  const day = iso => (iso ? new Date(iso).toLocaleDateString(T('bn-BD', 'en-GB'), { day: 'numeric', month: 'short', year: 'numeric' }) : '');

  const row = r => {
    const fileBtn = (k, l) => (r.files.includes(k) ? `<button type="button" class="btn btn-o btn-sm" data-afa="file" data-id="${esc(r.id)}" data-key="${k}">${l}</button>` : '');
    const acts = r.status === 'approved'
      ? `<button type="button" class="btn btn-o btn-sm" data-afa="rejask" data-id="${esc(r.id)}">${T('পার্টনারশিপ বাতিল', 'End partnership')}</button>`
      : `<button type="button" class="btn btn-p btn-sm" data-afa="approve" data-id="${esc(r.id)}">${T('অনুমোদন', 'Approve')}</button> <button type="button" class="btn btn-o btn-sm" data-afa="rejask" data-id="${esc(r.id)}">${T('বাতিল', 'Reject')}</button>`;
    const rejBox = D.rej === r.id ? `<div class="af-rej"><input data-aff="reason" maxlength="300" placeholder="${T('বাতিলের কারণ (আবেদনকারী দেখবেন)', 'Reason (the applicant will see it)')}"><button type="button" class="btn btn-p btn-sm" data-afa="reject" data-id="${esc(r.id)}">${T('নিশ্চিত করুন', 'Confirm')}</button><button type="button" class="btn btn-o btn-sm" data-afa="rejno">${T('থাক', 'Cancel')}</button></div>` : '';
    return `<div class="af-row" data-afrow="${esc(r.id)}">
      <div class="af-who">${r.avatar ? `<img src="${esc(r.avatar)}" alt="" referrerpolicy="no-referrer">` : `<span class="af-ph">${esc((r.name || '?').charAt(0).toUpperCase())}</span>`}
        <div><b>${esc(r.name)}</b> ${chip(r.status)}<small>${esc(r.email)} · ${esc(r.phone)} · ${esc(r.area)}</small><small>${T('রেফারেন্স', 'Ref')}: ${esc(r.ref)} · ${T('আবেদন', 'Applied')}: ${esc(day(r.created))}${r.code ? ' · ' + T('কোড', 'Code') + ': <b>' + esc(r.code) + '</b>' : ''}</small>${r.status === 'rejected' && r.reason ? `<small class="err">${T('কারণ', 'Reason')}: ${esc(r.reason)}</small>` : ''}</div></div>
      <div class="af-kyc"><small>${T('এনআইডি নম্বর', 'NID number')}</small><b>${esc(r.nid)}</b><div>${fileBtn('nidFront', T('সামনের ছবি', 'Front'))} ${fileBtn('nidBack', T('পেছনের ছবি', 'Back'))} ${fileBtn('photo', T('নিজের ছবি', 'Photo'))}</div></div>
      <div class="af-pay"><small>${T('পেমেন্ট', 'Payment')}</small><b>${esc(PAYN[r.payMethod] || r.payMethod)}</b><span>${esc(r.payNumber)}</span></div>
      <div class="af-rate"><small>${T('কমিশন %', 'Commission %')}</small><div><input type="number" min="0" max="50" step="0.5" data-aff="rate" data-id="${esc(r.id)}" value="${r.rate == null ? '' : esc(r.rate)}" placeholder="${esc(D.settings.rate)}"><button type="button" class="btn btn-o btn-sm" data-afa="rate" data-id="${esc(r.id)}">${T('সেভ', 'Save')}</button></div><small>${r.rate == null ? T('ডিফল্ট হার চলছে', 'Using the default') : T('নিজস্ব হার', 'Own rate')}</small></div>
      <div class="af-acts">${acts}</div>${rejBox}</div>`;
  };

  PX.affAdmin = () => {
    if (!D.loaded && !D.err) { setTimeout(load, 0); return `<div class="card adm-msg">${T('লোড হচ্ছে…', 'Loading…')}</div>`; }
    if (!D.loaded) return `<div class="card adm-msg">${esc(D.err)}</div>`;
    const c = { pending: D.rows.filter(r => r.status === 'pending').length, approved: D.rows.filter(r => r.status === 'approved').length, rejected: D.rows.filter(r => r.status === 'rejected').length };
    const kp = `<div class="kpis">${UI.kpi(T('অপেক্ষায়', 'Waiting'), n(c.pending), '', c.pending ? 'warn' : '')}${UI.kpi(T('অনুমোদিত পার্টনার', 'Approved partners'), n(c.approved), '', 'ok')}${UI.kpi(T('বাতিল', 'Rejected'), n(c.rejected))}${UI.kpi(T('ডিফল্ট কমিশন', 'Default commission'), n(D.settings.rate) + '%')}</div>`;
    const set = UI.card(T('সেটিংস', 'Settings'), `<div class="af-set"><label class="tfl"><small>${T('ডিফল্ট কমিশন (%)', 'Default commission (%)')}</small><input type="number" min="0" max="50" step="0.5" data-aff="srate" value="${esc(D.settings.rate)}"></label>
      <label class="tfl"><small>${T('সর্বনিম্ন উত্তোলন (টাকা)', 'Smallest withdrawal (taka)')}</small><input type="number" min="0" max="100000" step="50" data-aff="smin" value="${esc(D.settings.minPayout)}"></label>
      <button type="button" class="btn btn-p btn-sm" data-afa="settings">${T('সেভ করুন', 'Save')}</button></div>
      <p class="soft">${T('কমিশন হিসাব হয় শিক্ষার্থী আসলে যত টাকা পরিশোধ করেছে তার উপর, ছাত্র.com-এর অংশ থেকে। যে পার্টনারের নিজস্ব হার নেই, তার জন্য ডিফল্ট হার চলে।', 'Commission is counted on what the student actually paid, out of Chaatro.com\'s own share. A partner without an own rate gets the default.')}</p>`);
    const tabs = [['pending', T('অপেক্ষায়', 'Waiting')], ['approved', T('অনুমোদিত', 'Approved')], ['rejected', T('বাতিল', 'Rejected')]];
    const list = D.rows.filter(r => r.status === D.tab);
    const body = `<div class="af-tabs">${tabs.map(([k, l]) => `<button type="button" class="btn btn-sm ${D.tab === k ? 'btn-p' : 'btn-o'}" data-afa="tab" data-tab="${k}">${l} (${n(c[k])})</button>`).join('')}</div>`
      + (D.msg ? `<p class="err" role="alert">${esc(D.msg)}</p>` : '')
      + (list.length ? list.map(row).join('') : UI.empty(T('এখানে কেউ নেই।', 'Nobody here.')));
    return kp + set + UI.card(T('অ্যাফিলিয়েট পার্টনার', 'Affiliate partners'), body)
      + `<p class="soft">${T('আবেদনের লিংক: সাইটের একদম নিচে “অ্যাফিলিয়েট পার্টনার হোন”, অথবা /become-affiliate। এনআইডির ছবির লিংক ৬০ সেকেন্ড খোলা থাকে।', 'Application link: “Become an affiliate partner” at the very bottom of the site, or /become-affiliate. A link to an NID picture stays open for 60 seconds.')}</p>`;
  };

  const val = sel => { const el = document.querySelector(sel); return el ? el.value : ''; };
  const done = (r, keepRej) => { if (r.status === 200 && r.j && r.j.ok) { D.msg = ''; if (!keepRej) D.rej = ''; D.loaded = false; load(); return true; } D.msg = errText(r.j && r.j.code); PX.refresh(); return false; };
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('[data-afa]'); if (!b || !here()) return;
    const a = b.getAttribute('data-afa'), id = b.getAttribute('data-id') || '';
    if (a === 'tab') { D.tab = b.getAttribute('data-tab'); D.msg = ''; D.rej = ''; PX.refresh(); return; }
    if (a === 'rejask') { D.rej = id; D.msg = ''; PX.refresh(); return; }
    if (a === 'rejno') { D.rej = ''; PX.refresh(); return; }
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
    else if (a === 'settings') { const r = await call('/api/admin/affiliates', { op: 'settings', rate: val('[data-aff=srate]'), minPayout: val('[data-aff=smin]') }); if (done(r) && PX.toast) PX.toast(T('সেটিংস সেভ হয়েছে', 'Settings saved')); }
    b.disabled = false;
  });
  window.addEventListener('hashchange', () => { if (!here()) { D.loaded = false; D.msg = ''; D.rej = ''; } });
})();
