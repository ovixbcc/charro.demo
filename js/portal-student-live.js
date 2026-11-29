/* Live support tab for a REAL signed-in student (CHAUTH.role === 'student'). The rest of the student portal is still
   sample data, but Support is wired to the database: tickets are loaded from and saved to /api/me, and the admin sees
   and replies to them in the admin Support panel (same two-way thread as the teacher tickets). */
(function () {
  'use strict';
  const A = window.CHAUTH; if (!A || !window.PX || !PX.sec || !PX.sec.s) return;
  const PX = window.PX, UI = PX.ui;
  const T = (b, e) => (window.CH && CH.lang() === 'bn' ? b : e);
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = x => (window.CH ? CH.num(x) : String(x));
  const fd = s => (PX.fd ? PX.fd(s) : esc(s));
  const isLive = () => !!(A.user && A.role === 'student');
  const S = { data: null, loading: false, err: '' };

  const api = async (path, body) => {
    const tk = await A.token(); if (!tk) return { status: 401, j: null };
    const h = { Authorization: 'Bearer ' + tk }; if (body) h['Content-Type'] = 'application/json';
    try { const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); let j = null; try { j = await r.json(); } catch (e) {} return { status: r.status, j }; }
    catch (e) { return { status: 0, j: null }; }
  };
  const load = async () => {
    if (S.loading) return; S.loading = true; S.err = '';
    const r = await api('/api/me?inbox=tickets');
    S.loading = false;
    if (r.status === 200 && r.j && r.j.ok) S.data = r.j.tickets || []; else { S.data = null; S.err = r.status === 401 ? 'login' : 'load'; }
    if (/^#s-support/.test(location.hash) && PX.refresh) PX.refresh();
  };
  const stC = s => s === 'closed' ? UI.chip(T('সমাধান', 'Closed'), 'ok') : s === 'progress' ? UI.chip(T('চলমান', 'In progress'), 'info') : UI.chip(T('খোলা', 'Open'), 'warn');
  const supportView = () => {
    if (!S.data && !S.err && !S.loading) setTimeout(load, 0);
    if (S.loading || (!S.data && !S.err)) return UI.card(T('সাপোর্ট', 'Support'), `<p class="soft">${T('লোড হচ্ছে…', 'Loading…')}</p>`);
    if (S.err) return UI.card(T('সাপোর্ট', 'Support'), `<div class="alert bad"><div><p>${S.err === 'login' ? T('সেশন শেষ। আবার লগইন করুন।', 'Session expired. Please log in again.') : T('লোড করা যায়নি।', 'Could not load.')} <button class="btn btn-o btn-sm" type="button" data-sl="retry">${T('আবার চেষ্টা', 'Retry')}</button></p></div></div>`);
    const tickets = S.data || [];
    const form = UI.card(T('নতুন সাপোর্ট টিকিট', 'New support ticket'), `<form data-sls="1" class="fgrid">${UI.fi({ name: 'cat', label: T('বিভাগ', 'Category'), half: 1, opts: [['Payment', T('পেমেন্ট', 'Payment')], ['Class', T('ক্লাস', 'Class')], ['Technical', T('টেকনিক্যাল', 'Technical')], ['Other', T('অন্যান্য', 'Other')]] })}${UI.fi({ name: 'subject', label: T('বিষয়', 'Subject'), half: 1 })}${UI.fi({ name: 'msg', label: T('বিস্তারিত', 'Details'), rows: 4 })}<div class="fld"><small class="err" data-slse role="alert"></small><button class="btn btn-p btn-sm" type="submit">${T('টিকিট খুলুন', 'Open ticket')}</button></div></form><p class="soft">${T('জরুরি হলে ইমেইল করুন:', 'For anything urgent, email:')} <b>support@chaatro.com</b></p>`);
    const list = tickets.length
      ? tickets.map(t => `<div class="tk"><header class="tk-h"><b>${esc(t.subject)}</b> ${stC(t.status)}<small>${esc(t.cat)} · ${fd(t.date)}</small></header><div class="tk-msgs">${(t.msgs || []).map(m => `<div class="tk-msg ${m.from === 'u' ? 'me' : 'ad'}"><small>${m.from === 'u' ? T('আপনি', 'You') : T('সাপোর্ট', 'Support')} · ${esc(m.at || '')}</small><p>${esc(m.text)}</p></div>`).join('')}</div>${t.status === 'closed' ? `<p class="soft tk-closed">${T('এই টিকিট সমাধান হয়েছে।', 'This ticket is closed.')}</p>` : `<form class="tk-reply" data-slsr="1" data-id="${esc(t.id)}"><input name="text" placeholder="${T('উত্তর লিখুন…', 'Reply…')}" autocomplete="off"><button class="btn btn-o btn-sm" type="submit">${T('পাঠান', 'Send')}</button></form>`}</div>`).join('')
      : UI.empty(T('এখনো কোনো টিকিট নেই।', 'No tickets yet.'));
    return form + UI.card(T('আমার টিকিট', 'My tickets'), list);
  };

  const orig = PX.sec.s.support;
  PX.sec.s.support = (...a) => isLive() ? supportView() : (orig ? orig(...a) : '');

  /* Refer & Earn: the student's own referral code (via PX.referCard) + referral wallet balance */
  const R = { code: null, loading: false, wallet: null };
  const money = x => (window.CH ? CH.money(x) : '৳' + x);
  const loadRef = async () => {
    if (R.loading) return; R.loading = true;
    if (!R.code) { const r = await api('/api/me?inbox=refcode'); if (r.status === 200 && r.j && r.j.ok) R.code = r.j.refcode || ''; }
    const w = await api('/api/me?inbox=wallet'); if (w.status === 200 && w.j && w.j.ok) R.wallet = Math.round(+w.j.wallet || 0);
    R.loading = false;
    if (/^#s-refer/.test(location.hash) && PX.refresh) PX.refresh();
  };
  const walletCard = () => UI.card(T('আমার রেফারেল ওয়ালেট', 'My referral wallet'),
    `<div class="refbox"><div class="wbal">${money(R.wallet || 0)}</div></div>
     <p class="soft">${T('কেউ আপনার কোড দিয়ে কোর্স কিনলে আপনি বোনাস পাবেন, যা এখানে জমা হয়। পরের কোর্স কেনার সময় চেকআউটে এই ব্যালেন্স দিয়ে দাম কমাতে পারবেন।', 'When someone buys a course with your code you earn a bonus, collected here. Use this balance at checkout to reduce the price of your next course.')}</p>`);
  const referView = () => { if (R.wallet === null && !R.loading) setTimeout(loadRef, 0); return (PX.referCard ? PX.referCard(R.code) : '') + walletCard(); };
  const origRefer = PX.sec.s.refer;
  PX.sec.s.refer = (...a) => isLive() ? referView() : (origRefer ? origRefer(...a) : '');

  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-sl="retry"]'); if (b && isLive()) { S.data = null; S.err = ''; load(); } });
  document.addEventListener('submit', async e => {
    if (!(isLive() && /^#s-support/.test(location.hash))) return;
    const nf = e.target.closest && e.target.closest('form[data-sls]'), rf = e.target.closest && e.target.closest('form[data-slsr]');
    if (!nf && !rf) return;
    e.preventDefault();
    if (nf) {
      const er = nf.querySelector('[data-slse]'), btn = nf.querySelector('button[type=submit]');
      const data = { cat: nf.elements.cat && nf.elements.cat.value, subject: (nf.elements.subject && nf.elements.subject.value || '').trim(), msg: (nf.elements.msg && nf.elements.msg.value || '').trim() };
      if (!data.subject || !data.msg) { if (er) er.textContent = T('বিষয় ও বিস্তারিত দিন।', 'Enter a subject and details.'); return; }
      if (btn) btn.disabled = true;
      const r = await api('/api/me', { op: 'ticket', data });
      if (btn) btn.disabled = false;
      if (r.status === 200 && r.j && r.j.ok) { S.data = null; load(); }
      else if (er) er.textContent = T('টিকিট খোলা যায়নি। আবার চেষ্টা করুন।', 'Could not open the ticket. Please try again.');
    } else {
      const inp = rf.elements.text, text = (inp && inp.value || '').trim(); if (!text) return;
      const btn = rf.querySelector('button[type=submit]'); if (btn) btn.disabled = true;
      const r = await api('/api/me', { op: 'ticketreply', id: rf.dataset.id, text });
      if (btn) btn.disabled = false;
      if (r.status === 200 && r.j && r.j.ok) { S.data = null; load(); }
      else if (PX.toast) PX.toast((r.j && r.j.code) === 'CLOSED' ? T('টিকিটটি সমাধান হয়ে গেছে।', 'This ticket is already closed.') : T('পাঠানো যায়নি। আবার চেষ্টা করুন।', 'Could not send. Please try again.'));
    }
  });
  window.addEventListener('chauth', () => { S.data = null; S.err = ''; R.code = null; R.wallet = null; });
})();
