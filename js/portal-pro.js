/* Professional services in the admin panel: PX.proAdmin() draws the "Professional services" page.
     - the settings: the section's on/off switch, Chaatro's share, the cancellation refund rules, the list of professions
     - every application: details, the registration number, buttons that open the documents (60-second links), approve, reject (with a reason),
       and one professional's own share
   Server: /api/admin/professionals (see server/admin/professionals.js and server/pro.js). Admin levels: super and academic. */
(function () {
  'use strict';
  const A = window.CHAUTH; if (!A || !window.PX) return;
  const PX = window.PX, UI = PX.ui;
  const T = (b, e) => (window.CH && CH.lang() === 'bn' ? b : e);
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = x => (window.CH ? CH.num(x) : String(x));
  const here = () => /^#a-professionals/.test(location.hash);
  const call = async (path, body) => {
    try {
      const tk = await A.token(); if (!tk) return { status: 401, j: null };
      const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: Object.assign({ Authorization: 'Bearer ' + tk }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
      return { status: r.status, j: await r.json().catch(() => null) };
    } catch (e) { return { status: 0, j: null }; }
  };
  const ERR = {
    ROLE_SQL_NEEDED: ['ডেটাবেসে নতুন অ্যাকাউন্ট টাইপ এখনো চালু হয়নি। Supabase-এ supabase/professional-role.sql ফাইলটি একবার চালান, তারপর আবার অনুমোদন করুন।', 'The database does not allow the new account type yet. Run supabase/professional-role.sql once in Supabase, then approve again.'],
    REASON_REQUIRED: ['বাতিলের কারণ লিখুন (কমপক্ষে ৩ অক্ষর)।', 'Please write the reason for rejecting (at least 3 letters).'],
    BAD_SHARE: ['ছাত্র.com-এর অংশ ০ থেকে ৯০ শতাংশের মধ্যে হতে হবে।', "Chaatro's share must be between 0 and 90 percent."],
    BAD_REFUND: ['ফেরতের নিয়ম ঠিক নয়: ঘণ্টা ০–৭২০, শতাংশ ০–১০০, আর দেরিতে বাতিলে কখনো বেশি ফেরত নয়।', 'The refund rules are not right: hours 0–720, percent 0–100, and a later cancellation never pays back more.'],
    BAD_PROFESSIONS: ['অন্তত একটি পেশা রাখুন।', 'Keep at least one profession.'],
    MENTOR_CANNOT_APPLY: ['এই অ্যাকাউন্ট মেন্টর বা মেন্টর আবেদনকারী, তাই প্রফেশনাল হতে পারবে না।', 'This account is a mentor or a mentor applicant, so it cannot be a professional.'],
    AFFILIATE_CANNOT_APPLY: ['এই অ্যাকাউন্ট অ্যাফিলিয়েট পার্টনার, তাই প্রফেশনাল হতে পারবে না।', 'This account is an affiliate partner, so it cannot be a professional.'],
    ROLE_CANNOT_APPLY: ['এই ধরনের অ্যাকাউন্ট প্রফেশনাল হতে পারবে না।', 'This kind of account cannot be a professional.'],
    NO_ACCOUNT: ['অ্যাকাউন্টটি পাওয়া যায়নি।', 'The account was not found.'],
    VIEW_ONLY: ['“View as” অবস্থায় কিছু বদলানো যায় না।', 'Nothing can be changed while viewing as someone else.'],
  };
  const errText = c => (ERR[c] ? T(ERR[c][0], ERR[c][1]) : T('এখন করা গেল না। আবার চেষ্টা করুন।', 'That did not work. Please try again.'));
  const FKEY = { idDoc: ['পরিচয়পত্র', 'ID document'], cert: ['সার্টিফিকেট', 'Certificate'], photo: ['ছবি', 'Photo'] };

  const D = { loaded: false, loading: false, err: '', rows: [], settings: null, tab: 'pending', msg: '', smsg: '', rej: '', q: '' };
  const load = async () => {
    if (D.loading) return; D.loading = true; D.err = '';
    const r = await call('/api/admin/professionals'); D.loading = false;
    if (r.status === 200 && r.j && r.j.ok) { D.rows = r.j.rows || []; D.settings = r.j.settings; D.loaded = true; if (D.tab === 'pending' && !D.rows.some(x => x.status === 'pending') && D.rows.some(x => x.status === 'approved')) D.tab = 'approved'; }
    else D.err = r.status === 403 ? T('এই অংশে প্রবেশাধিকার নেই।', 'No access to this section.') : errText(r.j && r.j.code);
    if (here()) PX.refresh();
  };
  const chip = s => (s === 'approved' ? UI.chip(T('অনুমোদিত', 'Approved'), 'ok') : s === 'rejected' ? UI.chip(T('বাতিল', 'Rejected'), 'bad') : UI.chip(T('অপেক্ষায়', 'Waiting'), 'warn'));
  const day = iso => (iso ? new Date(iso).toLocaleDateString(T('bn-BD', 'en-GB'), { day: 'numeric', month: 'short', year: 'numeric' }) : '');
  const profName = id => { const p = ((D.settings || {}).professions || []).find(x => x.id === id); return p ? T(p.bn, p.en) : id; };
  const num = (name, label, v, max, unit) => `<label class="tfl"><small>${label}</small><input type="number" min="0" max="${max}" step="${unit === '%' ? '0.5' : '1'}" data-pro="${name}" value="${esc(v)}" inputmode="decimal"></label>`;

  const settingsCard = () => {
    const s = D.settings, r = s.refund;
    /* one profession per line: English name | Bangla name | label of the registration number (empty = none asked) | on/off */
    const lines = s.professions.map(p => [p.en, p.bn, p.licence || '', p.on ? 'on' : 'off'].join(' | ')).join('\n');
    return UI.card(T('সেটিংস', 'Settings'), `
      <div class="pro-on ${s.on ? 'is-on' : ''}"><label class="pro-sw"><input type="checkbox" data-pro="on" ${s.on ? 'checked' : ''}> <b>${T('প্রফেশনাল সার্ভিস চালু', 'Professional services are open')}</b></label>
        <small>${s.on ? T('চালু আছে: মানুষ আবেদন করতে পারছে।', 'Open: people can apply.') : T('বন্ধ আছে: আবেদনের পেজে “শিগগিরই আসছে” দেখায়, কেউ আবেদন করতে পারে না।', 'Closed: the application page says "Coming soon" and nobody can apply.')}</small></div>
      <h4>${T('টাকার ভাগ', 'Money')}</h4>
      <div class="af-set">${num('share', T('প্রতিটি বুকিং থেকে ছাত্র.com রাখবে (%)', 'Chaatro keeps from each booking (%)'), s.share, 90, '%')}</div>
      <h4>${T('বাতিল করলে ফেরত', 'Refund when a booking is cancelled')}</h4>
      <div class="af-set">${num('fullHours', T('পুরো ফেরত: কত ঘণ্টা বা তার বেশি আগে', 'Full refund: this many hours or more before'), r.fullHours, 720)}${num('fullPct', T('তখন ফেরত (%)', 'Refund then (%)'), r.fullPct, 100, '%')}
        ${num('midHours', T('মাঝের ধাপ: কত ঘণ্টা বা তার বেশি আগে', 'Middle step: this many hours or more before'), r.midHours, 720)}${num('midPct', T('তখন ফেরত (%)', 'Refund then (%)'), r.midPct, 100, '%')}
        ${num('latePct', T('তার চেয়ে দেরিতে বাতিলে ফেরত (%)', 'Refund when cancelled later than that (%)'), r.latePct, 100, '%')}</div>
      <p class="mute">${T(`এখন: ${n(r.fullHours)} ঘণ্টা বা বেশি আগে ${n(r.fullPct)}%, ${n(r.midHours)}–${n(r.fullHours)} ঘণ্টা আগে ${n(r.midPct)}%, ${n(r.midHours)} ঘণ্টার কম আগে ${n(r.latePct)}%।`,
        `Now: ${r.fullHours} hours or more before ${r.fullPct}%, ${r.midHours} to ${r.fullHours} hours before ${r.midPct}%, less than ${r.midHours} hours before ${r.latePct}%.`)}</p>
      <h4>${T('পেশার তালিকা', 'Professions')}</h4>
      <label class="tfl pro-list"><small>${T('প্রতি লাইনে একটি: ইংরেজি নাম | বাংলা নাম | রেজিস্ট্রেশন নম্বরের লেবেল (না লাগলে খালি) | on বা off', 'One per line: English name | Bangla name | label of the registration number (empty if none) | on or off')}</small>
        <textarea rows="${Math.min(14, s.professions.length + 2)}" data-pro="professions" spellcheck="false">${esc(lines)}</textarea></label>
      <div class="af-acts"><button type="button" class="btn btn-p btn-sm" data-proa="ssave">${T('সেটিংস সংরক্ষণ', 'Save settings')}</button></div>
      ${D.smsg ? `<p class="err" role="alert">${esc(D.smsg)}</p>` : ''}
      <p class="mute">${T('ছাত্র.com-এর অংশ একজন প্রফেশনালের জন্য আলাদা করা যায় (নিচে তার সারিতে)। ফেরতের নিয়ম বুকিং চালু হলে কাজে লাগবে।', "Chaatro's share can be set per professional (in their row below). The refund rules come into use when bookings open.")}</p>`);
  };
  const row = r => {
    const files = (r.files || []).map(f => `<button type="button" class="btn btn-o btn-sm" data-proa="file" data-id="${esc(r.id)}" data-i="${f.i}" title="${esc(f.name)}">${T((FKEY[f.key] || [f.key])[0], (FKEY[f.key] || ['', f.key])[1])}${f.key === 'cert' ? ' ' + n((r.files.filter(x => x.key === 'cert').indexOf(f)) + 1) : ''}</button>`).join(' ');
    const acts = r.status === 'pending'
      ? `<button type="button" class="btn btn-p btn-sm" data-proa="approve" data-id="${esc(r.id)}">${T('অনুমোদন', 'Approve')}</button> <button type="button" class="btn btn-o btn-sm" data-proa="rejask" data-id="${esc(r.id)}">${T('বাতিল', 'Reject')}</button>`
      : r.status === 'approved' ? `<button type="button" class="btn btn-o btn-sm" data-proa="rejask" data-id="${esc(r.id)}">${T('অনুমোদন তুলে নিন', 'Take the approval back')}</button>`
      : `<small class="mute">${T('কারণ: ', 'Reason: ')}${esc(r.reason)}</small>`;
    const rejBox = D.rej === r.id ? `<div class="af-rej"><label class="tfl"><small>${T('কারণ (আবেদনকারী এটি দেখবেন)', 'Reason (the applicant will see this)')}</small><input data-pro="reason" maxlength="300"></label>
        <button type="button" class="btn btn-p btn-sm" data-proa="reject" data-id="${esc(r.id)}">${T('নিশ্চিত করুন', 'Confirm')}</button> <button type="button" class="btn btn-o btn-sm" data-proa="rejno">${T('থাক', 'Cancel')}</button></div>` : '';
    return `<div class="af-row pro-row" data-proid="${esc(r.id)}">
      <div class="af-who">${r.avatar ? `<img src="${esc(r.avatar)}" alt="" referrerpolicy="no-referrer">` : `<span class="af-ph">${UI.avatar ? '' : ''}</span>`}<div><b>${esc(r.name)}</b> ${chip(r.status)}
        <small>${esc(r.email)} · ${esc(r.phone)} · ${esc(r.district)}</small><small>${T('রেফ: ', 'Ref: ')}${esc(r.ref)} · ${T('আবেদন: ', 'Applied: ')}${esc(day(r.created))}</small></div></div>
      <div><small>${T('পেশা', 'Profession')}</small><b>${esc(profName(r.profession))}</b><small>${esc(r.specialty)} · ${n(r.years)} ${T('বছর', 'years')}</small>${r.licence ? `<small>${T('রেজিস্ট্রেশন নম্বর: ', 'Registration number: ')}<b>${esc(r.licence)}</b></small>` : ''}</div>
      <div><small>${T('কাগজপত্র', 'Documents')}</small><div class="pro-files">${files || '—'}</div></div>
      <div><small>${T('ছাত্র.com-এর অংশ %', "Chaatro's share %")}</small><div class="af-rate"><input type="number" min="0" max="90" step="0.5" data-pro="rshare" value="${r.share == null ? '' : esc(r.share)}" placeholder="${esc(r.effShare)}" aria-label="${T('ছাত্র.com-এর অংশ', "Chaatro's share")}">
        <button type="button" class="btn btn-o btn-sm" data-proa="share" data-id="${esc(r.id)}">${T('সেভ', 'Save')}</button></div><small>${r.share == null ? T('ডিফল্ট ব্যবহার হচ্ছে', 'Using the default') : T('নিজস্ব হার', 'Own rate')}</small></div>
      <details class="pro-bio"><summary>${T('নিজের সম্পর্কে যা লিখেছেন', 'What they wrote about themselves')}</summary><p>${esc(r.bio)}</p></details>
      <div class="af-acts">${acts}</div>${rejBox}</div>`;
  };

  PX.proAdmin = () => {
    if (!D.loaded && !D.err) { setTimeout(load, 0); return `<div class="card adm-msg">${T('লোড হচ্ছে…', 'Loading…')}</div>`; }
    if (!D.loaded) return `<div class="card adm-msg">${esc(D.err)}</div>`;
    const c = { pending: D.rows.filter(r => r.status === 'pending').length, approved: D.rows.filter(r => r.status === 'approved').length, rejected: D.rows.filter(r => r.status === 'rejected').length };
    const kp = `<div class="kpis">${UI.kpi(T('অপেক্ষায়', 'Waiting'), n(c.pending), '', c.pending ? 'warn' : '')}${UI.kpi(T('অনুমোদিত প্রফেশনাল', 'Approved professionals'), n(c.approved), '', 'ok')}${UI.kpi(T('বাতিল', 'Rejected'), n(c.rejected))}${UI.kpi(T('অবস্থা', 'Section'), D.settings.on ? T('চালু', 'Open') : T('বন্ধ', 'Closed'), '', D.settings.on ? 'ok' : 'warn')}</div>`;
    const q = D.q.trim().toLowerCase();
    const list = D.rows.filter(r => r.status === D.tab && (!q || [r.name, r.email, r.phone, r.ref, r.specialty, profName(r.profession)].join(' ').toLowerCase().includes(q)));
    const tabs = `<div class="af-tabs">${[['pending', T('অপেক্ষায়', 'Waiting')], ['approved', T('অনুমোদিত', 'Approved')], ['rejected', T('বাতিল', 'Rejected')]].map(x => `<button type="button" class="btn ${D.tab === x[0] ? 'btn-p' : 'btn-o'} btn-sm" data-proa="tab" data-tab="${x[0]}">${x[1]} (${n(c[x[0]])})</button>`).join('')}</div>`;
    const find = `<div class="af-set"><label class="tfl"><small>${T('খুঁজুন (নাম, রেফারেন্স, ফোন, ইমেইল, পেশা)', 'Find (name, reference, phone, e-mail, profession)')}</small><input type="search" data-pro="q" value="${esc(D.q)}" placeholder="CHT-P-12345"></label></div>`;
    const apps = UI.card(T('আবেদন ও প্রফেশনাল', 'Applications and professionals'), tabs + find + (D.msg ? `<p class="err" role="alert">${esc(D.msg)}</p>` : '') + (list.length ? list.map(row).join('') : UI.empty(T('এখানে কিছু নেই।', 'Nothing here.'))));
    return kp + settingsCard() + apps + `<p class="mute">${T('আবেদনের পেজ: সাইটের ঠিকানার শেষে /become-professional। কাগজপত্রের লিংক ৬০ সেকেন্ড খোলা থাকে।', 'Application page: /become-professional after the site address. A link to a document stays open for 60 seconds.')}</p>`;
  };

  document.addEventListener('input', e => { const el = e.target.closest && e.target.closest('[data-pro="q"]'); if (!el || !here()) return; D.q = el.value; clearTimeout(D.qt); D.qt = setTimeout(() => { const pos = el.selectionStart; PX.refresh(); const again = document.querySelector('[data-pro="q"]'); if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (x) {} } }, 250); });
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('[data-proa]'); if (!b || !here()) return;
    e.preventDefault(); const a = b.dataset.proa, id = b.dataset.id || '';
    if (a === 'tab') { D.tab = b.dataset.tab; D.msg = ''; D.rej = ''; PX.refresh(); return; }
    if (a === 'rejask') { D.rej = id; D.msg = ''; PX.refresh(); return; }
    if (a === 'rejno') { D.rej = ''; PX.refresh(); return; }
    if (a === 'file') { const w = window.open('', '_blank'); const r = await call('/api/admin/professionals?id=' + encodeURIComponent(id) + '&file=' + encodeURIComponent(b.dataset.i));
      if (r.status === 200 && r.j && r.j.ok && r.j.url) { if (w) w.location = r.j.url; else location.href = r.j.url; } else { if (w) w.close(); D.msg = T('ফাইলটি খোলা গেল না (হয়তো আপলোড হয়নি)।', 'The file could not be opened (it may not have been uploaded).'); PX.refresh(); } return; }
    if (a === 'ssave') {
      const g = k => (document.querySelector('[data-pro="' + k + '"]') || {}).value;
      const professions = String(g('professions') || '').split('\n').map(l => l.split('|').map(x => x.trim())).filter(p => p[0]).map(p => { const old = D.settings.professions.find(o => o.en.toLowerCase() === p[0].toLowerCase()); return { id: old ? old.id : '', en: p[0], bn: p[1] || p[0], licence: p[2] || '', on: !/^off$/i.test(p[3] || '') }; });
      const body = { op: 'settings', on: !!(document.querySelector('[data-pro="on"]') || {}).checked, share: g('share'), refund: { fullHours: g('fullHours'), fullPct: g('fullPct'), midHours: g('midHours'), midPct: g('midPct'), latePct: g('latePct') }, professions };
      b.disabled = true; const r = await call('/api/admin/professionals', body); b.disabled = false;
      if (r.status === 200 && r.j && r.j.ok) { D.settings = r.j.settings; D.smsg = T('সেভ হয়েছে।', 'Saved.'); D.rows.forEach(x => { if (x.share == null) x.effShare = D.settings.share; }); } else D.smsg = errText(r.j && r.j.code);
      PX.refresh(); return;
    }
    const box = b.closest('[data-proid]');
    const body = a === 'approve' ? { op: 'decide', id, dec: 'approve' } : a === 'reject' ? { op: 'decide', id, dec: 'reject', reason: ((box && box.querySelector('[data-pro="reason"]')) || {}).value || '' }
      : a === 'share' ? { op: 'share', id, share: ((box && box.querySelector('[data-pro="rshare"]')) || {}).value } : null;
    if (!body) return;
    b.disabled = true; const r = await call('/api/admin/professionals', body); b.disabled = false;
    if (r.status === 200 && r.j && r.j.ok && r.j.row) { const i = D.rows.findIndex(x => x.id === id); if (i >= 0) D.rows[i] = r.j.row; D.msg = ''; D.rej = ''; }
    else D.msg = errText(r.j && r.j.code);
    PX.refresh();
  });
})();
