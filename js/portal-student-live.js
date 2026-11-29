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

  /* ---------- live class schedule (real classes of the student's paid courses) + the review-gate ---------- */
  const L = o => esc(window.CH ? CH.L(o) : o);
  const cname = cid => { const c = (typeof COURSES !== 'undefined' && CH.byId) ? CH.byId(COURSES, cid) : null; return c ? L(c.title) : esc(cid); };
  const SC = { loaded: false, loading: false, rows: [], err: '' };
  const loadSched = async () => {
    if (SC.loading) return; SC.loading = true; SC.err = '';
    const r = await api('/api/me?sessions=1');
    SC.loading = false;
    if (r.status === 200 && r.j && r.j.ok) { SC.rows = r.j.sessions || []; SC.loaded = true; }
    else SC.err = r.status === 401 ? 'login' : 'load';
    if (/^#s-schedule/.test(location.hash) && PX.refresh) PX.refresh();
  };
  const schedView = () => {
    if (!SC.loaded && !SC.err && !SC.loading) setTimeout(loadSched, 0);
    if (SC.loading || (!SC.loaded && !SC.err)) return UI.card(T('ক্লাস শিডিউল', 'Class schedule'), `<p class="soft">${T('লোড হচ্ছে…', 'Loading…')}</p>`);
    if (SC.err) return UI.card(T('ক্লাস শিডিউল', 'Class schedule'), `<div class="alert bad"><div><p>${SC.err === 'login' ? T('সেশন শেষ। আবার লগইন করুন।', 'Session expired. Please log in again.') : T('লোড করা যায়নি।', 'Could not load.')} <button class="btn btn-o btn-sm" type="button" data-sl="schretry">${T('আবার চেষ্টা', 'Retry')}</button></p></div></div>`);
    const rows = SC.rows || [];
    if (!rows.length) return UI.card(T('ক্লাস শিডিউল', 'Class schedule'), UI.empty(T('আপনার কোনো ক্লাস নেই। কোর্সে এনরোল করলে ক্লাসগুলো এখানে দেখাবে।', 'No classes yet. Once you enrol in a course, your classes appear here.')));
    const today = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
    const list = rows.map(s => {
      const when = fd(s.date) + (s.start_time ? ' · ' + (PX.t24to12(s.start_time) || s.start_time) : '');
      let right;
      if (s.status === 'cancelled') right = UI.chip(T('বাতিল', 'Cancelled'), 'bad');
      else if (s.locked) right = UI.chip('🔒 ' + T('আগের ক্লাসের রিভিউ দিন', 'Review the previous class'), 'warn');
      else if (s.needsReview) right = `<form data-slrev="1" data-id="${esc(s.id)}" class="srev"><select name="rating" aria-label="${T('রেটিং', 'Rating')}">${[5, 4, 3, 2, 1].map(i => `<option value="${i}">${i} ★</option>`).join('')}</select><input name="text" placeholder="${T('মন্তব্য (ঐচ্ছিক)', 'Comment (optional)')}" autocomplete="off"><button class="btn btn-p btn-sm" type="submit">${T('রিভিউ দিন', 'Review')}</button></form>`;
      else if (s.canJoin) right = `<a class="btn btn-p btn-sm" href="${esc(s.join_url)}" target="_blank" rel="noopener">${T('ক্লাসে যোগ দিন', 'Join class')}</a>`;
      else if (s.reviewed) right = UI.chip(T('রিভিউ হয়েছে', 'Reviewed'), 'ok');
      else if (s.date < today) right = UI.chip(T('হয়ে গেছে', 'Done'), 'ok');
      else right = UI.chip(T('আসন্ন', 'Upcoming'), 'info') + ` <small class="soft">${T('লিংক ক্লাসের সময় আসবে', 'Link appears at class time')}</small>`;
      return `<div class="srow ${s.needsReview ? 'srow-rev' : ''}"><div class="srow-m"><b>${cname(s.course_id)}</b>${s.title ? ` — ${esc(s.title)}` : ''}<small>${when}</small></div><div class="srow-a">${right}</div></div>`;
    }).join('');
    return UI.card(T('ক্লাস শিডিউল', 'Class schedule'), list + `<p class="soft">${T('প্রতিটি ক্লাসের পর রিভিউ দিতে হবে — আগের ক্লাসের রিভিউ না দিলে পরের ক্লাস খুলবে না।', 'You must review each class — the next class stays locked until you review the previous one.')}</p>`);
  };
  const origSched = PX.sec.s.schedule;
  PX.sec.s.schedule = (...a) => isLive() ? schedView() : (origSched ? origSched(...a) : '');

  /* a small "upcoming classes + join" card at the top of the student dashboard (home) */
  const upcomingCard = () => {
    if (!SC.loaded && !SC.err && !SC.loading) setTimeout(loadSched, 0);
    if (!SC.loaded) return '';
    const today = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
    const up = (SC.rows || []).filter(s => s.status !== 'cancelled' && s.date >= today).slice(0, 3);
    if (!up.length) return '';
    const items = up.map(s => {
      const when = fd(s.date) + (s.start_time ? ' · ' + (PX.t24to12(s.start_time) || s.start_time) : '');
      let act;
      if (s.locked) act = UI.chip('🔒 ' + T('আগের ক্লাসের রিভিউ দিন', 'Review the previous class'), 'warn');
      else if (s.canJoin) act = `<a class="btn btn-p btn-sm" href="${esc(s.join_url)}" target="_blank" rel="noopener">${T('যোগ দিন', 'Join')}</a>`;
      else act = `<small class="soft">${T('লিংক ক্লাসের সময়ে', 'Link at class time')}</small>`;
      return `<div class="srow"><div class="srow-m"><b>${cname(s.course_id)}</b>${s.title ? ` — ${esc(s.title)}` : ''}<small>${when}</small></div><div class="srow-a">${act}</div></div>`;
    }).join('');
    return UI.card(T('আসন্ন ক্লাস', 'Upcoming classes'), items + `<p class="soft"><a href="#s-schedule">${T('সব ক্লাস দেখুন', 'See all classes')} →</a></p>`);
  };
  const origHome = PX.sec.s.home;
  PX.sec.s.home = (...a) => isLive() ? (upcomingCard() + (origHome ? origHome(...a) : '')) : (origHome ? origHome(...a) : '');

  document.addEventListener('click', e => {
    if (!isLive()) return;
    if (e.target.closest && e.target.closest('[data-sl="retry"]')) { S.data = null; S.err = ''; load(); }
    else if (e.target.closest && e.target.closest('[data-sl="schretry"]')) { SC.loaded = false; SC.err = ''; loadSched(); }
  });
  /* submit a class review (unlocks the next class) */
  document.addEventListener('submit', async e => {
    if (!(isLive() && /^#s-schedule/.test(location.hash))) return;
    const f = e.target.closest && e.target.closest('form[data-slrev]'); if (!f) return;
    e.preventDefault();
    const btn = f.querySelector('button[type=submit]');
    const rating = +(f.elements.rating && f.elements.rating.value) || 0;
    const text = (f.elements.text && f.elements.text.value || '').trim();
    if (!(rating >= 1 && rating <= 5)) { if (PX.toast) PX.toast(T('রেটিং দিন।', 'Pick a rating.')); return; }
    if (btn) btn.disabled = true;
    const r = await api('/api/me', { op: 'review', session_id: f.dataset.id, rating, text });
    if (btn) btn.disabled = false;
    if (r.status === 200 && r.j && r.j.ok) { if (PX.toast) PX.toast(T('রিভিউ জমা হয়েছে — পরের ক্লাস খুলে গেছে।', 'Review saved — the next class is unlocked.')); SC.loaded = false; loadSched(); }
    else { const c = r.j && r.j.code; if (PX.toast) PX.toast(c === 'NOT_ENROLLED' ? T('আপনি এই কোর্সে এনরোল নন।', 'You are not enrolled in this course.') : c === 'NOT_YET' ? T('ক্লাসটি এখনো হয়নি।', 'This class has not happened yet.') : T('রিভিউ জমা হয়নি। আবার চেষ্টা করুন।', 'Could not save the review. Please try again.')); }
  });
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
  window.addEventListener('chauth', () => { S.data = null; S.err = ''; R.code = null; R.wallet = null; SC.loaded = false; SC.loading = false; SC.rows = []; SC.err = ''; });
})();
