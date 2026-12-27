/* Live support tab for a REAL signed-in student (CHAUTH.role === 'student'). The rest of the student portal is still
   sample data, but Support is wired to the database: tickets are loaded from and saved to /api/me, and the admin sees
   and replies to them in the admin Support panel (same two-way thread as the teacher tickets). */
(function () {
  'use strict';
  /* read window.PX into the local name FIRST: testing the local `PX` before its own declaration throws, and that
     silently stopped this whole file from ever running. */
  const A = window.CHAUTH, PX = window.PX; if (!A || !PX || !PX.sec || !PX.sec.s) return;
  const UI = PX.ui;
  const T = (b, e) => (window.CH && CH.lang() === 'bn' ? b : e);
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = x => (window.CH ? CH.num(x) : String(x));
  const fd = s => (PX.fd ? PX.fd(s) : esc(s));
  /* the student side is live for a student, and for a teacher who switched to their student account */
  const isLive = () => !!(A.user && (A.role === 'student' || A.role === 'teacher') && A.letter && A.letter() === 's');
  const OK = (m, o) => (window.CHOK ? window.CHOK(m, o) : (PX.toast && PX.toast(m)));   /* the shared done-popup */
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
    const form = UI.card(T('নতুন সাপোর্ট টিকিট', 'New support ticket'), `<form data-sls="1" class="fgrid">${UI.fi({ name: 'cat', label: T('বিভাগ', 'Category'), half: 1, opts: [['Payment', T('পেমেন্ট', 'Payment')], ['Class', T('ক্লাস', 'Class')], ['Technical', T('টেকনিক্যাল', 'Technical')], ['Other', T('অন্যান্য', 'Other')]] })}${UI.fi({ name: 'subject', label: T('বিষয়', 'Subject'), half: 1 })}${UI.fi({ name: 'msg', label: T('বিস্তারিত', 'Details'), rows: 4 })}<div class="fld"><small class="err" data-slse role="alert"></small><button class="btn btn-p btn-sm" type="submit">${T('টিকিট খুলুন', 'Open ticket')}</button></div></form><p class="soft">${T('জরুরি হলে ইমেইল করুন:', 'For anything urgent, email:')} <b>hello@chaatro.com</b></p>`);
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
    if (/^#s-(refer|paysub)/.test(location.hash) && PX.refresh) PX.refresh();
  };
  const walletCard = () => UI.card(T('আমার রেফারেল ওয়ালেট', 'My referral wallet'),
    `<div class="refbox"><div class="wbal">${money(R.wallet || 0)}</div></div>
     <p class="soft">${T('কেউ আপনার কোড দিয়ে কোর্স কিনলে আপনি বোনাস পাবেন, যা এখানে জমা হয়। পরের কোর্স কেনার সময় চেকআউটে এই ব্যালেন্স দিয়ে দাম কমাতে পারবেন।', 'When someone buys a course with your code you earn a bonus, collected here. Use this balance at checkout to reduce the price of your next course.')}</p>`);
  const referView = () => { if (R.wallet === null && !R.loading) setTimeout(loadRef, 0); return (PX.referCard ? PX.referCard(R.code) : '') + walletCard(); };
  const origRefer = PX.sec.s.refer;
  PX.sec.s.refer = (...a) => isLive() ? referView() : (origRefer ? origRefer(...a) : '');

  /* ---------- live class schedule (real classes of the student's paid courses) + the review-gate ---------- */
  const L = o => esc(window.CH ? CH.L(o) : o);
  const cname = cid => {
    const mine = SV.courses.d ? SV.courses.d.find(x => x.cid === cid) : null;
    if (mine) return esc(myTitle(mine));
    if (!SV.courses.d && !SV.courses.l && !SV.courses.e) setTimeout(() => svLoad('courses'), 0);   /* fetch the names once */
    const c = (typeof COURSES !== 'undefined' && CH.byId) ? CH.byId(COURSES, cid) : null;
    return c ? L(c.title) : T('কোর্স', 'Course');
  };
  const SC = { loaded: false, loading: false, rows: [], err: '', day: '' };
  /* the link opens 15 minutes before the class; until then say when (or that the teacher has not given one yet) */
  const waitTxt = s => `<small class="soft">${!s.hasLink ? T('মেন্টর এখনো ক্লাস লিংক দেননি', 'The mentor has not added the class link yet')
    : s.opensAt ? T('লিংক খুলবে ', 'Link opens at ') + (PX.t24to12(s.opensAt) || s.opensAt) + T(' (ক্লাসের ১৫ মিনিট আগে)', ' (15 minutes before class)')
    : T('লিংক ক্লাস শুরুর ১৫ মিনিট আগে খুলবে', 'Link opens 15 minutes before the class')}</small>`;
  /* while a class is due today, look again every minute so the Join button appears by itself */
  setInterval(() => { if (document.hidden || !isLive() || !SC.loaded || SC.loading || !/^#s-(home|schedule|course)/.test(location.hash)) return; const td = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10); if ((SC.rows || []).some(x => x.date === td && x.status === 'scheduled')) loadSched(); }, 60000);
  const loadSched = async () => {
    if (SC.loading) return; SC.loading = true; SC.err = '';
    const r = await api('/api/me?sessions=1');
    SC.loading = false;
    if (r.status === 200 && r.j && r.j.ok) { SC.rows = r.j.sessions || []; SC.loaded = true; }
    else SC.err = r.status === 401 ? 'login' : 'load';
    if (/^#s-(schedule|home|course)/.test(location.hash) && PX.refresh && !document.querySelector('.pt-body input:focus, .pt-body select:focus')) PX.refresh();
  };
  const schedView = () => {
    if (!SC.loaded && !SC.err && !SC.loading) setTimeout(loadSched, 0);
    if (SC.loading || (!SC.loaded && !SC.err)) return UI.card(T('ক্লাস শিডিউল', 'Class schedule'), `<p class="soft">${T('লোড হচ্ছে…', 'Loading…')}</p>`);
    if (SC.err) return UI.card(T('ক্লাস শিডিউল', 'Class schedule'), `<div class="alert bad"><div><p>${SC.err === 'login' ? T('সেশন শেষ। আবার লগইন করুন।', 'Session expired. Please log in again.') : T('লোড করা যায়নি।', 'Could not load.')} <button class="btn btn-o btn-sm" type="button" data-sl="schretry">${T('আবার চেষ্টা', 'Retry')}</button></p></div></div>`);
    const rows = SC.rows || [];
    if (!rows.length) return UI.card(T('ক্লাস শিডিউল', 'Class schedule'), UI.empty(T('আপনার কোনো ক্লাস নেই। কোর্সে এনরোল করলে ক্লাসগুলো এখানে দেখাবে।', 'No classes yet. Once you enroll in a course, your classes appear here.')));
    const today = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
    const row = s => {
      const when = fd(s.date) + (s.start_time ? ' · ' + (PX.t24to12(s.start_time) || s.start_time) : '');
      let right;
      if (s.status === 'cancelled') right = UI.chip(T('বাতিল', 'Cancelled'), 'bad');
      else if (s.payLocked) right = UI.chip('🔒 ' + T('কিস্তি বাকি', 'Instalment due'), 'bad') + ' <a class="lnk" href="#s-paysub-' + esc(s.course_id) + '">' + T('পরিশোধ করুন', 'Pay now') + '</a>';
      else if (s.locked) right = UI.chip('🔒 ' + T('আগের ক্লাসের রিভিউ দিন', 'Review the previous class'), 'warn');
      else if (s.needsReview && !s.canJoin) right = `<form data-slrev="1" data-id="${esc(s.id)}" class="srev"><select name="rating" aria-label="${T('রেটিং', 'Rating')}">${[5, 4, 3, 2, 1].map(i => `<option value="${i}">${i} ★</option>`).join('')}</select><input name="text" placeholder="${T('মন্তব্য (ঐচ্ছিক)', 'Comment (optional)')}" autocomplete="off"><button class="btn btn-p btn-sm" type="submit">${T('রিভিউ দিন', 'Review')}</button></form>`;
      else if (s.canJoin) right = `<a class="btn btn-p btn-sm" data-sl="join" data-id="${esc(s.id)}" href="${esc(s.join_url)}" target="_blank" rel="noopener">${T('ক্লাসে যোগ দিন', 'Join class')}</a>`;
      else if (s.reviewed) right = UI.chip(T('রিভিউ হয়েছে', 'Reviewed'), 'ok');
      else if (s.date < today) right = UI.chip(T('হয়ে গেছে', 'Done'), 'ok');
      else right = UI.chip(s.today ? T('আজ', 'Today') : T('আসন্ন', 'Upcoming'), s.today ? 'warn' : 'info') + ' ' + waitTxt(s);
      return `<div class="srow ${s.needsReview ? 'srow-rev' : ''}"><div class="srow-m"><b>${cname(s.course_id)}</b>${s.makeup ? ' ' + UI.chip(T('মেকআপ ক্লাস', 'Make-up class'), 'mk') : ''}${s.title ? ` — ${esc(s.title)}` : ''}<small>${when}</small></div><div class="srow-a">${right}</div></div>`;
    };
    /* month grid: every day the student's courses have a class; click a day to see its classes and the Join button */
    if (!SC.calInit) { SC.calInit = true; PX.S.cal = { y: +today.slice(0, 4), mo: +today.slice(5, 7) - 1 }; }   /* open on the current month */
    const cal = PX.S.cal;
    const sel = SC.day || today, byDay = {}; rows.forEach(x => { (byDay[x.date] = byDay[x.date] || []).push(x); });
    const first = new Date(Date.UTC(cal.y, cal.mo, 1)), lead = (first.getUTCDay() + 1) % 7, dim = new Date(Date.UTC(cal.y, cal.mo + 1, 0)).getUTCDate(), cells = [];
    for (let k = 0; k < lead; k++) cells.push('<div class="cal-c off"></div>');
    for (let d = 1; d <= dim; d++) {
      const key = cal.y + '-' + String(cal.mo + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0'), ds = byDay[key] || [];
      const hol = (window.CHHOL || []).find(h => h && h.date === key);
      cells.push(`<button type="button" class="cal-c cal-b ${key === today ? 'today' : ''}${key === sel ? ' sel' : ''}${hol ? ' holiday' : ''}" data-sl="schday" data-d="${key}"${hol ? ` title="${T('ছুটি', 'Holiday')}: ${esc(hol.name)}"` : ''}><span class="cal-d">${n(d)}</span>${hol ? `<span class="cal-e holiday">${T('ছুটি', 'Holiday')}</span><span class="cal-e holiday hol-n" title="${esc(hol.name)}">${esc(hol.name)}</span>` : ''}${ds.slice(0, 3).map(x => `<span class="cal-e ${x.makeup && x.status !== 'cancelled' ? 'mk ' : ''}${x.status === 'cancelled' ? 'cancelled' : x.date < today ? 'done' : 'upcoming'}">${x.makeup ? T('মেকআপ · ', 'Makeup · ') : ''}${x.start_time ? esc(PX.t24to12(x.start_time) || x.start_time) + ' ' : ''}${cname(x.course_id)}</span>`).join('')}${ds.length > 3 ? `<span class="cal-e">+${n(ds.length - 3)}</span>` : ''}</button>`);
    }
    const MON = [['জানুয়ারি', 'January'], ['ফেব্রুয়ারি', 'February'], ['মার্চ', 'March'], ['এপ্রিল', 'April'], ['মে', 'May'], ['জুন', 'June'], ['জুলাই', 'July'], ['আগস্ট', 'August'], ['সেপ্টেম্বর', 'September'], ['অক্টোবর', 'October'], ['নভেম্বর', 'November'], ['ডিসেম্বর', 'December']];
    const grid = `<div class="cal"><div class="cal-h"><button class="btn btn-o btn-sm" data-pa="calp" aria-label="prev">${CH.ic('left')}</button><b>${T(MON[cal.mo][0], MON[cal.mo][1])} ${n(cal.y)}</b><button class="btn btn-o btn-sm" data-pa="caln" aria-label="next">${CH.ic('right')}</button></div>
      <div class="cal-g">${[0, 1, 2, 3, 4, 5, 6].map(k => `<div class="cal-w">${UI.dayName ? UI.dayName(k) : ''}</div>`).join('')}${cells.join('')}</div></div>`;
    const dayRows = byDay[sel] || [];
    const dayCard = UI.card(fd(sel) + (sel === today ? ' · ' + T('আজ', 'Today') : ''), dayRows.length ? dayRows.map(row).join('') : UI.empty(T('এই দিনে কোনো ক্লাস নেই।', 'No class on this day.')));
    const due = rows.filter(x => x.needsReview), next = rows.filter(x => x.status !== 'cancelled' && x.date >= today).slice(0, 8);
    return UI.card(T('ক্লাস ক্যালেন্ডার', 'Class calendar'), grid + `<p class="soft">${T('যেকোনো দিনে ক্লিক করলে সেদিনের ক্লাস ও “ক্লাসে যোগ দিন” বাটন নিচে দেখাবে।', 'Click any day to see its classes and the “Join class” button below.')}</p>`)
      + dayCard
      + (due.length ? UI.card(T('রিভিউ বাকি', 'Reviews due') + ' (' + n(due.length) + ')', due.map(row).join('')) : '')
      + UI.card(T('আসন্ন ক্লাস', 'Upcoming classes'), (next.length ? next.map(row).join('') : UI.empty(T('কোনো আসন্ন ক্লাস নেই।', 'No upcoming classes.'))) + `<p class="soft">${T('প্রতিটি ক্লাসের পর রিভিউ দিতে হবে — আগের ক্লাসের রিভিউ না দিলে পরের ক্লাস খুলবে না।', 'You must review each class — the next class stays locked until you review the previous one.')}</p>`);
  };
  const origSched = PX.sec.s.schedule;
  PX.sec.s.schedule = (...a) => isLive() ? schedView() : (origSched ? origSched(...a) : '');

  /* a small "upcoming classes + join" card at the top of the student dashboard (home) */
  /* the top of the dashboard: the next class with one big Join button (js/portal-next.js draws it) */
  const nextCard = () => {
    const NX = PX.nextClass; if (!NX) return '';
    if (!SC.loaded && !SC.err && !SC.loading) setTimeout(loadSched, 0);
    if (!SC.loaded || !(SC.rows || []).length) return '';
    const s = NX.pick(SC.rows);
    if (!s) return NX.none('s', T('নতুন ক্লাস ঠিক হলে এখানে দেখাবে।', 'When a new class is set it shows here.'));
    const block = s.payLocked ? `<a class="btn btn-p" href="#s-paysub-${esc(s.course_id)}">${T('কিস্তি পরিশোধ করুন', 'Pay the instalment')}</a><small class="soft">🔒 ${T('কিস্তি বাকি থাকায় ক্লাসটি বন্ধ আছে', 'The class is closed until the instalment is paid')}</small>`
      : s.locked ? `<a class="btn btn-p" href="#s-schedule">${T('আগের ক্লাসের রিভিউ দিন', 'Review the previous class')}</a><small class="soft">🔒 ${T('রিভিউ দিলে এই ক্লাস খুলে যাবে', 'This class opens once you review the earlier one')}</small>` : '';
    return NX.card({ who: 's', title: cname(s.course_id), date: s.date, time: s.start_time || '', mins: s.duration_min || 60, makeup: !!s.makeup,
      href: s.canJoin ? s.join_url : (s.hasLink ? '#' : ''), open: !!s.canJoin, opensAt: s.opensAt || '', block, attrs: `data-sl="join" data-id="${esc(s.id)}"`,
      noLink: `<small class="soft">${T('মেন্টর এখনো ক্লাস লিংক দেননি', 'The mentor has not added the class link yet')}</small>` });
  };
  const upcomingCard = () => {
    if (!SC.loaded && !SC.err && !SC.loading) setTimeout(loadSched, 0);
    if (!SC.loaded) return '';
    const today = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
    const up = (SC.rows || []).filter(s => s.status !== 'cancelled' && s.date >= today).slice(0, 3);
    if (!up.length) return '';
    const items = up.map(s => {
      const when = fd(s.date) + (s.start_time ? ' · ' + (PX.t24to12(s.start_time) || s.start_time) : '');
      let act;
      if (s.payLocked) act = UI.chip('🔒 ' + T('কিস্তি বাকি', 'Instalment due'), 'bad') + ' <a class="lnk" href="#s-paysub-' + esc(s.course_id) + '">' + T('পরিশোধ করুন', 'Pay now') + '</a>';
      else if (s.locked) act = UI.chip('🔒 ' + T('আগের ক্লাসের রিভিউ দিন', 'Review the previous class'), 'warn');
      else if (s.canJoin) act = `<a class="btn btn-p btn-sm" data-sl="join" data-id="${esc(s.id)}" href="${esc(s.join_url)}" target="_blank" rel="noopener">${T('যোগ দিন', 'Join')}</a>`;
      else act = waitTxt(s);
      return `<div class="srow"><div class="srow-m"><b>${cname(s.course_id)}</b>${s.makeup ? ' ' + UI.chip(T('মেকআপ ক্লাস', 'Make-up class'), 'mk') : ''}${s.title ? ` — ${esc(s.title)}` : ''}<small>${when}</small></div><div class="srow-a">${act}</div></div>`;
    }).join('');
    return UI.card(T('আসন্ন ক্লাস', 'Upcoming classes'), items + `<p class="soft"><a href="#s-schedule">${T('সব ক্লাস দেখুন', 'See all classes')} →</a></p>`);
  };
  /* ---------- the rest of the student portal, live ---------- */
  const mny = v => '৳' + n(Math.round(+v || 0));
  const todayBD = () => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
  const SV = { courses: { d: null, l: false, e: '' }, payments: { d: null, l: false, e: '' }, policies: { d: null, l: false, e: '' }, notices: { d: null, l: false, e: '' } };
  const svLoad = async k => { const x = SV[k]; if (x.l) return; x.l = true; x.e = ''; const r = await api('/api/me?view=' + k); x.l = false; if (r.status === 200 && r.j && r.j.ok) x.d = r.j[k] || []; else x.e = r.status === 401 ? 'login' : 'load'; if (PX.refresh) PX.refresh(); };
  const errCard = (title, er, rk) => UI.card(title, `<div class="alert bad"><div><p>${er === 'login' ? T('সেশন শেষ। আবার লগইন করুন।', 'Session expired. Please log in again.') : T('লোড করা যায়নি।', 'Could not load.')} <button class="btn btn-o btn-sm" type="button" data-sl="${rk}">${T('আবার চেষ্টা', 'Retry')}</button></p></div></div>`);
  const svNeed = (k, title) => { const x = SV[k]; if (!x.d && !x.e && !x.l) setTimeout(() => svLoad(k), 0); if (x.e) return errCard(title, x.e, 'sv-' + k); if (!x.d) return UI.card(title, `<p class="soft">${T('লোড হচ্ছে…', 'Loading…')}</p>`); return null; };
  const courseTitle = cid => cname(cid);
  const sessionRow = s2 => {
    const today = todayBD(), when = fd(s2.date) + (s2.start_time ? ' · ' + (PX.t24to12(s2.start_time) || s2.start_time) : '');
    let right;
    if (s2.status === 'cancelled') right = UI.chip(T('বাতিল', 'Cancelled'), 'bad');
    else if (s2.payLocked) right = UI.chip('🔒 ' + T('কিস্তি বাকি', 'Instalment due'), 'bad') + ' <a class="lnk" href="#s-paysub-' + esc(s2.course_id) + '">' + T('পরিশোধ করুন', 'Pay now') + '</a>';
    else if (s2.locked) right = UI.chip('🔒 ' + T('আগের ক্লাসের রিভিউ দিন', 'Review the previous class'), 'warn');
    else if (s2.needsReview && !s2.canJoin) right = `<form data-slrev="1" data-id="${esc(s2.id)}" class="srev"><select name="rating" aria-label="${T('রেটিং', 'Rating')}">${[5, 4, 3, 2, 1].map(i => `<option value="${i}">${i} ★</option>`).join('')}</select><input name="text" placeholder="${T('মন্তব্য (ঐচ্ছিক)', 'Comment (optional)')}" autocomplete="off"><button class="btn btn-p btn-sm" type="submit">${T('রিভিউ দিন', 'Review')}</button></form>`;
    else if (s2.canJoin) right = `<a class="btn btn-p btn-sm" data-sl="join" data-id="${esc(s2.id)}" href="${esc(s2.join_url)}" target="_blank" rel="noopener">${T('ক্লাসে যোগ দিন', 'Join class')}</a>`;
    else if (s2.reviewed) right = UI.chip(T('রিভিউ হয়েছে', 'Reviewed'), 'ok');
    else if (s2.date < today) right = UI.chip(T('হয়ে গেছে', 'Done'), 'ok');
    else right = UI.chip(s2.today ? T('আজ', 'Today') : T('আসন্ন', 'Upcoming'), s2.today ? 'warn' : 'info') + ' ' + waitTxt(s2);
    return `<div class="srow ${s2.needsReview ? 'srow-rev' : ''}"><div class="srow-m"><b>${courseTitle(s2.course_id)}</b>${s2.title ? ` — ${esc(s2.title)}` : ''}<small>${when}</small></div><div class="srow-a">${right}</div></div>`;
  };
  const noticeRow = x => `<article class="post"><header><b>${esc(x.title)}</b></header><p style="white-space:pre-wrap">${esc(x.body)}</p>${x.file && x.file.path && PX.room ? PX.room.fileLink(x.cid, x.file) : ''}<small class="soft">${courseTitle(x.cid)} · ${fd(x.date)}</small></article>`;
  /* ---- "My courses": the same look as a course on the website (thumbnail, name, teacher, tags) ---- */
  const bnL = () => !!(window.CH && CH.lang() === 'bn');
  const myTitle = c => (bnL() ? (c.titleBn || c.titleEn) : (c.titleEn || c.titleBn)) || c.title || T('কোর্স', 'Course');
  const MED = { bangla: ['বাংলা ভার্সন', 'Bangla version'], english: ['ইংলিশ ভার্সন', 'English version'], em: ['ইংলিশ মিডিয়াম', 'English medium'] };
  const DAYN = { sat: ['শনি', 'Sat'], sun: ['রবি', 'Sun'], mon: ['সোম', 'Mon'], tue: ['মঙ্গল', 'Tue'], wed: ['বুধ', 'Wed'], thu: ['বৃহঃ', 'Thu'], fri: ['শুক্র', 'Fri'] };
  const nameIn = (arr, id) => { try { const x = (arr || []).find(y => y.id === id); return x ? (bnL() ? x.bn : x.en) : ''; } catch (e) { return ''; } };
  const fmtName = f => (typeof CTYPES !== 'undefined' && nameIn(CTYPES, f)) || (f === 'one' ? T('১-টু-১', '1-to-1') : f || '');
  const subjName = c => [(c.subject === 'other' && c.subjectOther) ? c.subjectOther : (typeof SUBJECTS !== 'undefined' ? nameIn(SUBJECTS, c.subject) : '')].concat(typeof SUBJECTS !== 'undefined' ? (Array.isArray(c.subjectsMore) ? c.subjectsMore : []).filter(x => x && x !== c.subject).slice(0, 2).map(x => nameIn(SUBJECTS, x)) : []).filter(Boolean).join(', ');
  const progName = c => (c.program === 'other' && c.programOther) ? c.programOther : (typeof PROGRAMS !== 'undefined' ? nameIn(PROGRAMS, c.program) : '');
  const timeTxt = c => { const tm = c.time && typeof c.time === 'object' ? (bnL() ? c.time.bn : c.time.en) || c.time.en || c.time.bn : c.time; return tm || ''; };
  const whenTxt = c => PX.dayTimes(c) || [(c.days || []).map(d => (DAYN[d] ? T(DAYN[d][0], DAYN[d][1]) : d)).join(', '), timeTxt(c)].filter(Boolean).join(' · ');
  const myTags = c => [c.fmt && fmtName(c.fmt), c.courseKind === 'crash' && T('ক্র্যাশ কোর্স', 'Crash course'), c.medium && MED[c.medium] && T(MED[c.medium][0], MED[c.medium][1]), progName(c), subjName(c)].filter(Boolean).map(x => `<span class="tag">${esc(x)}</span>`).join('');
  const myArt = c => (c.thumb && /^(data:image\/|https:\/\/|\/api\/public\?thumb=)/.test(c.thumb)) ? `<img src="${esc(c.thumb)}" alt="" loading="lazy">` : `<span class="myc-ph">${esc((subjName(c) || myTitle(c)).trim().charAt(0).toUpperCase())}</span>`;
  const courseCardMini = c => `<a class="myc" href="#s-course-${esc(c.cid)}"><span class="myc-top">${myArt(c)}${c.off ? `<em class="myc-off">${T('নতুন ভর্তি বন্ধ', 'Closed to new students')}</em>` : ''}</span>
    <span class="myc-body"><span class="tags">${myTags(c)}</span><b class="myc-t">${esc(myTitle(c))}</b>${c.teacher ? `<small class="myc-tr">${CH.ic('user')}<span>${esc(c.teacher)}${c.teacherInst ? `<i class="myc-inst">${esc(c.teacherInst)}</i>` : ''}</span></small>` : ''}${whenTxt(c) ? `<small class="myc-w">${CH.ic('calendar')}${esc(whenTxt(c))}</small>` : ''}${c.sub && !c.sub.done && subLine(c) ? `<small class="myc-sub">${subLine(c)}</small>` : ''}</span></a>`;
  const soonCard = (title, msg) => UI.card(title, UI.empty(msg));

  /* intro (demo) classes still to come: the course, the time and a Join button that opens the mentor's class link */
  const INTRO = { d: null, l: false };
  const introCard = () => {
    if (!INTRO.d && !INTRO.l && window.CHDEMO) { INTRO.l = true; CHDEMO.upcoming(d => { const ch = JSON.stringify(d) !== JSON.stringify(INTRO.d || []); INTRO.d = d; INTRO.l = false; if (ch) PX.refresh(); }); if (!INTRO.t) INTRO.t = setInterval(() => { INTRO.d && CHDEMO.upcoming(d => { if (JSON.stringify(d) !== JSON.stringify(INTRO.d)) { INTRO.d = d; if (/^#s-(home|courses)/.test(location.hash)) PX.refresh(); } }); }, 60000); }
    const d = INTRO.d || []; if (!d.length) return '';
    return UI.card(T('ইন্ট্রো ক্লাস (বাকি আছে)', 'Intro classes still to come'), d.map(b => `<div class="dm-row2"><div><b>${L(b.ctitle)}</b><small>${esc(b.tname)} · ${esc(CHDEMO.fmt(b))}</small></div><button type="button" class="btn btn-p btn-sm" data-dm-join="${esc(b.id)}" ${b.open ? '' : 'disabled'}>${T('এখনই যোগ দিন', 'Join now')}</button><a class="lnk" href="#demo-${esc(b.id)}">${T('বিস্তারিত', 'Details')}</a>${b.open ? '' : `<small class="mute dm-hint">${T('ক্লাসের ১৫ মিনিট আগে বাটনটি চালু হবে।', 'The button turns on 15 minutes before the class.')}</small>`}<small class="err" data-dm-perr role="alert"></small></div>`).join(''));
  };
  /* dashboard summary: each box is a link to its own page */
  const kl = (href, html) => `<a class="kpi-l" href="${href}">${html}</a>`;
  const dashCards = () => {
    const cs = SV.courses.d; if (!cs) return '';
    const px = SV.payments; if (!px.d && !px.e && !px.l) setTimeout(() => svLoad('payments'), 0);
    const paid = (px.d || []).filter(x => x.status === 'SUCCESS'), total = paid.reduce((a, x) => a + (Number(x.amount) || 0), 0);
    const dues = subsOf().filter(c => c.sub.nextDue).sort((a, b) => String(a.sub.nextDue).localeCompare(String(b.sub.nextDue))), nx = dues[0];
    const late = subsOf().some(c => c.sub.overdue || c.sub.locked), intro = (INTRO.d || []).length;
    return `<div class="kpis">`
      + kl('#s-courses', UI.kpi(T('এনরোল করা কোর্স', 'Courses enrolled'), n(cs.length), T('আমার কোর্স দেখুন →', 'See my courses →')))
      + kl('#s-pay', UI.kpi(T('মোট পরিশোধ', 'Total paid'), px.d ? mny(total) : '…', px.d ? T(n(paid.length) + 'টি পেমেন্ট →', n(paid.length) + ' payment(s) →') : ''))
      + kl(nx ? '#s-paysub-' + esc(nx.cid) : '#s-pay', UI.kpi(T('পরের পেমেন্ট', 'Next payment'), nx ? fd(nx.sub.nextDue) : T('বাকি নেই', 'Nothing due'), nx ? esc(myTitle(nx)) : '', late ? 'bad' : nx ? 'warn' : 'ok'))
      + (intro ? kl('#demo', UI.kpi(T('ইন্ট্রো ক্লাস বাকি', 'Intro classes to come'), n(intro), T('দেখুন →', 'See them →'))) : '')
      + `</div>`;
  };
  const filesShortcut = () => { const cs = SV.courses.d || []; if (!cs.length) return '';
    return UI.card(T('কোর্সের ফাইল', 'Course files'), cs.slice(0, 5).map(c => `<div class="srow"><div class="srow-m"><b>${esc(myTitle(c))}</b><small>${T('মেন্টরের শেয়ার করা ফাইল', 'Files shared by the mentor')}</small></div><div class="srow-a"><a class="btn btn-o btn-sm" href="#s-course-${esc(c.cid)}" data-scfiles="${esc(c.cid)}">${T('ফাইল খুলুন', 'Open files')}</a></div></div>`).join('')); };
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('[data-scfiles]'); if (a) { PX.S.tab = PX.S.tab || {}; PX.S.tab['sc' + a.dataset.scfiles] = 'files'; } }, true);
  const liveHome = () => {
    const H = PX.home, w = svNeed('courses', T('আমার কোর্স', 'My courses'));
    /* the home page, top to bottom: greeting, next class, my courses as picture cards, unread messages and notices side by
       side, then the numbers and the lists that were here before */
    if (H && !w && (SV.courses.d || []).length) {
      const cs = SV.courses.d, fresh = PX.room && PX.room.fresh ? PX.room.fresh() : {};
      if (!SV.notices.d && !SV.notices.e && !SV.notices.l) setTimeout(() => svLoad('notices'), 0);
      const cards = H.wrap('courses', 'book', T('আমার কোর্স', 'My courses') + ' <span class="dh-n">' + n(cs.length) + '</span>', `<a class="dh-more" href="#s-courses">${T('সব দেখুন', 'View all')}</a>`, `<div class="mc-g">${cs.map(courseCardMini).join('')}</div>`);
      const un = H.unread(cs.map(c => ({ title: esc(myTitle(c)), n: fresh[c.cid] || 0, href: '#s-messages' })), !!(PX.room && PX.room.ready && PX.room.ready()), '#s-messages');
      const nt = H.notices((SV.notices.d || []).slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).map(x => ({ title: x.title, course: courseTitle(x.cid), date: fd(x.date), body: x.body })), !!SV.notices.d || !!SV.notices.e, '#s-notices', T('মেন্টর এখনো কোনো নোটিশ দেননি।', 'Your mentors have not posted a notice yet.'));
      const me = (A.user && A.user.name) || '';
      return [H.hello(String(me).split(' ')[0], T('আজকের ক্লাস, কোর্স ও বার্তা এক নজরে।', 'Today\'s class, your courses and messages at a glance.')), subBanner(), nextCard(), cards, H.two(un, nt), dashCards(), introCard(), upcomingCard(), filesShortcut()].join('');
    }
    const parts = [subBanner(), nextCard(), dashCards(), introCard(), upcomingCard()];
    if (w) parts.push(w);
    else { const cs = SV.courses.d || []; parts.push(UI.card(T('আমার কোর্স', 'My courses') + (cs.length ? ' (' + n(cs.length) + ')' : ''), cs.length ? `<div class="mc-g">${cs.map(courseCardMini).join('')}</div>` : noCourse(), cs.length ? `<a class="lnk" href="#s-courses">${T('সব দেখুন', 'View all')}</a>` : '')); }
    parts.push(filesShortcut());
    return parts.join('');
  };
  /* a student with no course yet: say so, and give the two next steps (the intro button only when some mentor offers intro classes) */
  const noCourse = () => UI.empty(T('আপনি এখনো কোনো কোর্সে এনরোল করেননি।', 'You have not enrolled in any course yet.')) +
    `<div class="pempty-b"><a class="btn btn-p" href="/courses">${T('কোর্স দেখুন', 'Explore courses')}</a>` +
    (window.CH && CH.anyIntro && CH.anyIntro() ? `<a class="btn btn-o" href="#courses-intro">${T('ফ্রি ইন্ট্রো ক্লাস বুক করুন', 'Book a free intro class')}</a>` : '') + `</div>`;
  const coursesView = () => { const w = svNeed('courses', T('আমার কোর্স', 'My courses')); if (w) return w; const cs = SV.courses.d || []; return subBanner() + introCard() + UI.card(T('আমার কোর্স', 'My courses'), cs.length ? `<div class="mc-g">${cs.map(courseCardMini).join('')}</div>` : noCourse()); };
  const courseDetail = cid => {
    if (!SC.loaded && !SC.err && !SC.loading) setTimeout(loadSched, 0);
    const c = (SV.courses.d || []).find(x => x.cid === cid);
    const back = `<a class="lnk back" href="#s-courses">${T('← আমার কোর্স', '← My courses')}</a>`;
    const head = c
      ? `<div class="card myc-head"><div class="myc-hart">${myArt(c)}</div><div class="myc-hb"><div class="tags">${myTags(c)}</div><h2>${esc(myTitle(c))}</h2>
          ${c.teacher ? `<p class="myc-tr">${CH.ic('user')}<span>${T('মেন্টর', 'Mentor')}: <b>${esc(c.teacher)}</b>${c.teacherInst ? `<i class="myc-inst">${esc(c.teacherInst)}</i>` : ''}</span></p>` : ''}
          ${whenTxt(c) ? `<p class="myc-w">${CH.ic('calendar')}<span>${T('ক্লাসের সময়', 'Class time')}: <b>${esc(whenTxt(c))}</b></span></p>` : ''}
          ${c.weeks ? `<p class="myc-w">${CH.ic('clock')}<span>${n(c.weeks)} ${T('সপ্তাহ', 'weeks')}${c.cpw ? ' · ' + T('সপ্তাহে ', '') + n(c.cpw) + T('টি ক্লাস', ' classes a week') : ''}</span></p>` : ''}</div></div>`
      : UI.card(courseTitle(cid), '');
    let cls;
    if (SC.err) cls = errCard(T('ক্লাস', 'Classes'), SC.err, 'schretry');
    else if (!SC.loaded) cls = UI.card(T('ক্লাস', 'Classes'), `<p class="soft">${T('লোড হচ্ছে…', 'Loading…')}</p>`);
    else { const rows = (SC.rows || []).filter(x => x.course_id === cid); cls = UI.card(T('এই কোর্সের ক্লাস', "This course's classes"), rows.length ? rows.map(sessionRow).join('') : UI.empty(T('এখনো ক্লাস যোগ হয়নি।', 'No classes added yet.'))); }
    let notices; const nw = svNeed('notices', T('নোটিশ ও রেজাল্ট', 'Notices & results'));
    if (nw) notices = nw; else { const list = (SV.notices.d || []).filter(x => x.cid === cid); notices = UI.card(T('নোটিশ ও রেজাল্ট', 'Notices & results'), list.length ? list.map(noticeRow).join('') : UI.empty(T('এই কোর্সে কোনো নোটিশ নেই।', 'No notices for this course.'))); }
    /* the course's sections as tabs; Files and Chat join them when they are connected */
    const tk = 'sc' + cid, tab = (PX.S.tab && PX.S.tab[tk]) || 'classes';
    const tabs = UI.tabs(tk, [['classes', T('ক্লাস', 'Classes')], ['notices', T('নোটিশ', 'Notices')], ['files', T('ফাইল', 'Files')], ['chat', T('মেসেজ', 'Messages')], ['reviews', T('রিভিউ', 'Reviews')]], tab);
    let body = cls;
    if (tab === 'notices') body = notices;
    else if (tab === 'files') body = PX.room ? PX.room.filesCard(cid, false) : '';
    else if (tab === 'chat') body = PX.room ? PX.room.chatCard(cid) : '';
    else if (tab === 'reviews') {
      /* every class of this course that has finished: give the review here, or see that it was given */
      const done = SC.loaded ? (SC.rows || []).filter(x => x.course_id === cid && x.status !== 'cancelled' && (x.ended || x.reviewed || x.needsReview)).reverse() : [];
      body = UI.card(T('ক্লাস রিভিউ', 'Class reviews'), `<p class="soft">${T('প্রতিটি ক্লাস শেষ হলে এখানে তার রিভিউ দিন। আগের দিনের ক্লাসের রিভিউ না দিলে পরের ক্লাস খুলবে না।', 'Review each class here once it has finished. The next class stays locked until an earlier day\'s class is reviewed.')}</p>`
        + (!SC.loaded ? `<p class="soft">${T('লোড হচ্ছে…', 'Loading…')}</p>` : done.length ? done.map(sessionRow).join('') : UI.empty(T('এখনো কোনো ক্লাস শেষ হয়নি। ক্লাস শেষ হলে এখানে রিভিউ দিতে পারবেন।', 'No class has finished yet. Once a class ends you can review it here.'))));
    }
    return back + head + tabs + body;
  };
  const payView = () => { const w = svNeed('payments', T('পেমেন্ট', 'Payments')); if (w) return w; const ps = SV.payments.d || []; const stC = st => st === 'SUCCESS' ? UI.chip(T('সফল', 'Paid'), 'ok') : st === 'PENDING' ? UI.chip(T('অপেক্ষমাণ', 'Pending'), 'warn') : st === 'FAILED' ? UI.chip(T('ব্যর্থ', 'Failed'), 'bad') : UI.chip(esc(st), ''); return UI.card(T('পেমেন্ট হিস্ট্রি', 'Payment history'), ps.length ? UI.tbl([T('তারিখ', 'Date'), T('কী কেনা হয়েছে', 'Item'), T('পরিমাণ', 'Amount'), T('অবস্থা', 'Status')], ps.map(p => [fd(String(p.at || '').slice(0, 10)), esc(p.product || '—'), mny(p.amount), stC(p.status)])) : UI.empty(T('এখনো কোনো পেমেন্ট নেই।', 'No payments yet.'))); };
  const noticesView = () => { const w = svNeed('notices', T('নোটিশ ও রেজাল্ট', 'Notices & results')); if (w) return w; const ns = SV.notices.d || []; return UI.card(T('নোটিশ ও রেজাল্ট', 'Notices & results'), ns.length ? ns.map(noticeRow).join('') : UI.empty(T('এখনো কোনো নোটিশ নেই।', 'No notices yet.'))); };
  const policiesView = () => { const w = svNeed('policies', T('পলিসি', 'Policies')); if (w) return w; const ps = SV.policies.d || []; return UI.card(T('পলিসি ও নীতিমালা', 'Policies'), ps.length ? ps.map(p => `<details class="pol"><summary>${esc(p.title)}</summary><p style="white-space:pre-wrap">${esc(p.body)}</p>${p.date ? `<small>${T('হালনাগাদ', 'Updated')}: ${fd(p.date)}</small>` : ''}</details>`).join('') : UI.empty(T('এখনো কোনো পলিসি প্রকাশ করা হয়নি।', 'No policies have been published yet.'))); };
  /* the profile page: everything on file is shown; "Edit" opens the form. The e-mail comes from the Google account
     and is never editable. The mobile number is required for every account. */
  let profEdit = false;
  const kv = (label, val, note) => `<div><dt>${label}</dt><dd>${val || '—'}${note ? ` <small class="mute">${note}</small>` : ''}</dd></div>`;
  const profileView = () => {
    const u = A.user || {};
    const joined = u.joined ? fd(String(u.joined).slice(0, 10)) : '';
    if (!profEdit) {
      return UI.card(T('আমার প্রোফাইল', 'My profile'),
        (PX.photoBlock ? PX.photoBlock() : '')
        + `<dl class="adm-kv">${kv(T('নাম', 'Name'), esc(u.name || ''))}`
        + kv(T('ইমেইল', 'Email'), esc(u.email || ''), T('(পরিবর্তন করা যায় না)', '(cannot be changed)'))
        + kv(T('মোবাইল নম্বর', 'Mobile number'), u.phone ? esc(u.phone) : `<b class="err">${T('দেওয়া হয়নি', 'Not provided')}</b>`)
        + kv(T('প্যারেন্টস কন্ট্যাক্ট — নাম', "Parent's contact — name"), esc(u.guardianName || ''))
        + kv(T('প্যারেন্টস কন্ট্যাক্ট — নম্বর', "Parent's contact — number"), esc(u.guardianPhone || ''))
        + (joined ? kv(T('যোগদান', 'Joined'), joined) : '')
        + `</dl><div class="fld"><button class="btn btn-p btn-sm" type="button" data-slprofed="1">${T('এডিট করুন', 'Edit')}</button></div>`) + (PX.switchBlock ? PX.switchBlock() : '');
    }
    return UI.card(T('প্রোফাইল এডিট', 'Edit profile'), `<form data-slprof="1" class="fgrid">`
      + UI.fi({ name: 'name', label: T('নাম', 'Name'), half: 1, val: u.name || '' })
      + (u.phone ? `<div class="fld half"><label>${T('মোবাইল নম্বর', 'Mobile number')}</label><p class="soft">${esc(u.phone)} <small>(${T('পরিবর্তন করা যায় না', 'cannot be changed')})</small></p><input type="hidden" name="phone" value="${esc(u.phone)}"></div>`
        : UI.fi({ name: 'phone', label: T('মোবাইল নম্বর', 'Mobile number'), half: 1, val: '', ph: '01XXXXXXXXX' }))
      + `<div class="fld full"><label>${T('ইমেইল', 'Email')}</label><p class="soft">${esc(u.email || '')} <small>(${T('পরিবর্তন করা যায় না', 'cannot be changed')})</small></p></div>`
      + UI.fi({ name: 'gname', label: T('প্যারেন্টস কন্ট্যাক্ট — নাম (বাবা বা মা) — ঐচ্ছিক', "Parent's contact — name (father or mother) — optional"), half: 1, val: u.guardianName || '' })
      + UI.fi({ name: 'gphone', label: T('প্যারেন্টস কন্ট্যাক্ট — নম্বর — ঐচ্ছিক', "Parent's contact — number — optional"), half: 1, val: u.guardianPhone || '', ph: '01XXXXXXXXX' })
      + `<div class="fld full"><small class="err" data-slprofe role="alert"></small><button class="btn btn-p btn-sm" type="submit">${T('সেভ করুন', 'Save')}</button> <button class="btn btn-o btn-sm" type="button" data-slprofed="0">${T('বাতিল', 'Cancel')}</button></div></form>`);
  };
  const exploreView = () => UI.card(T('আরও কোর্স', 'Explore courses'), `<p class="soft">${T('সব কোর্স দেখতে ', 'To browse all courses ')}<a href="#courses">${T('এখানে ক্লিক করুন', 'click here')}</a>।</p>`);


  /* ================= instalments (monthly courses) =================
     A course bought on a monthly plan is paid one instalment at a time. The server (server/subs.js) decides when
     the next one is due and closes that course when it is late; here we tell the student, and take the payment.
     The amount is fixed by the plan and worked out on the server — the browser never sends a price. A coupon and
     the student's referral wallet are the only things that can bring it down. */
  const subsOf = () => (SV.courses.d || []).filter(c => c.sub && !c.sub.done);
  const dueSoon = x => !!(x.sub.nextDue && !x.sub.overdue && !x.sub.blocked && daysTo(x.sub.nextDue) <= 7);
  const daysTo = d => Math.round((new Date(String(d).slice(0, 10) + 'T00:00:00Z') - new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00Z')) / 86400000);
  const needPay = () => subsOf().filter(c => c.sub.locked || dueSoon(c));

  /* the line on a course card and in the banner */
  const subLine = c => {
    const x = c.sub;
    if (x.blocked) return `<em class="sub-bad">${CH.ic('close')}${T('এই কোর্সটি আপাতত বন্ধ রাখা হয়েছে — সাপোর্টে যোগাযোগ করুন।', 'This course has been put on hold — please contact Support.')}</em>`;
    if (x.overdue) return `<em class="sub-bad">${CH.ic('clock')}${T('কিস্তির সময় পার হয়েছে' + (x.daysLate ? ' (' + n(x.daysLate) + ' দিন)' : '') + ' — পরিশোধ না করা পর্যন্ত এই কোর্সের ক্লাস বন্ধ।', 'Instalment overdue' + (x.daysLate ? ' by ' + x.daysLate + ' day(s)' : '') + ' — this course is closed until it is paid.')}</em>`;
    if (x.graceTo && daysTo(x.graceTo) >= 0) return `<em class="sub-warn">${CH.ic('clock')}${T('অ্যাডমিন ' + fd(x.graceTo) + ' পর্যন্ত সময় দিয়েছেন।', 'The admin has given you until ' + fd(x.graceTo) + '.')}</em>`;
    if (dueSoon(c)) return `<em class="sub-warn">${CH.ic('clock')}${T('পরের কিস্তি ' + fd(x.nextDue) + '-এ', 'Next instalment on ' + fd(x.nextDue))}</em>`;
    return '';
  };

  /* the notice at the top of the dashboard and My courses */
  const subBanner = () => {
    const list = needPay(); if (!list.length) return '';
    const late = list.filter(c => c.sub.locked);
    const title = late.length
      ? T('কিস্তি বাকি — ক্লাস বন্ধ আছে', 'Instalment due — classes are closed')
      : T('কিস্তির সময় হচ্ছে', 'An instalment is coming up');
    return UI.card(title, `<p class="soft">${late.length
      ? T('চালিয়ে যেতে অনুগ্রহ করে পেমেন্ট সম্পূর্ণ করুন। নিচের কোর্সের কিস্তি পরিশোধ করলে সাথে সাথেই ওই কোর্সের ক্লাস, ফাইল ও মেসেজ আবার খুলে যাবে। আপনার অন্য কোর্সগুলো স্বাভাবিকভাবেই চলছে।', 'Please complete the payment to continue. Pay the instalment below and that course’s classes, files and messages open again straight away. Your other courses are running normally.')
      : T('সময়মতো পরিশোধ করলে ক্লাস বন্ধ হবে না।', 'Pay on time and your classes will not be interrupted.')}</p>
      <div class="sub-rows">${list.map(c => `<div class="sub-row"><span><b>${esc(myTitle(c))}</b>${subLine(c)}</span>
        <span class="sub-act"><b class="sub-amt">${mny(c.sub.amount)}</b><a class="btn btn-p btn-sm" href="#s-paysub-${esc(c.cid)}">${T('কিস্তি পরিশোধ করুন', 'Pay instalment')}</a></span></div>`).join('')}</div>`);
  };

  /* ---- the payment screen ---- */
  const PS = { cid: '', code: '', codeOk: null, codeErr: false, useWallet: false, err: '', busy: false };
  const payPanel = cid => {
    const c = (SV.courses.d || []).find(x => x.cid === cid);
    const back = `<a class="lnk back" href="#s-courses">${T('← আমার কোর্স', '← My courses')}</a>`;
    if (!c || !c.sub) { const w = svNeed('courses', T('কিস্তি পরিশোধ', 'Pay instalment')); if (w) return back + w;
      return back + UI.card(T('কিস্তি পরিশোধ', 'Pay instalment'), UI.empty(T('এই কোর্সটি কিস্তিতে কেনা নয়।', 'This course is not paid in instalments.'))); }
    if (c.sub.done) return back + UI.card(T('কিস্তি পরিশোধ', 'Pay instalment'), UI.empty(T('এই কোর্সের সব কিস্তি পরিশোধ করা হয়ে গেছে।', 'Every instalment of this course is already paid.')));
    if (PS.cid !== cid) { PS.cid = cid; PS.code = ''; PS.codeOk = null; PS.codeErr = false; PS.useWallet = false; PS.err = ''; }
    if (R.wallet === null && !R.loading) setTimeout(loadRef, 0);

    const base = Math.max(0, Math.round(c.sub.amount));
    const cpCut = PS.codeOk ? (PS.codeOk.type === 'pct' ? Math.round(base * PS.codeOk.v / 100) : Math.min(PS.codeOk.v, base)) : 0;
    const afterCp = Math.max(0, base - cpCut);
    const bal = Math.max(0, Math.round(R.wallet || 0));
    const canUse = bal > 0 ? Math.min(bal, Math.max(0, afterCp - 1)) : 0;   /* always leave at least ৳1 to charge */
    const used = PS.useWallet ? canUse : 0;
    const pay = Math.max(0, afterCp - used);

    return back + UI.card(T('কিস্তি পরিশোধ', 'Pay instalment'), `
      <div class="sub-pay">
        <p class="soft">${esc(myTitle(c))} — ${T('কিস্তি', 'instalment')} ${n(c.sub.paid + 1)} / ${n(c.sub.total)}${c.sub.nextDue ? ' · ' + T('সময়', 'due') + ' ' + fd(c.sub.nextDue) : ''}</p>
        <dl class="sum">
          <div><dt>${T('কিস্তির নির্ধারিত টাকা', 'Fixed instalment amount')}</dt><dd>${mny(base)}</dd></div>
          ${cpCut ? `<div class="ok"><dt>${T('কুপন', 'Coupon')} (${esc(PS.codeOk.code)})</dt><dd>− ${mny(cpCut)}</dd></div>` : ''}
          ${used ? `<div class="ok"><dt>${T('ওয়ালেট থেকে', 'From your wallet')}</dt><dd>− ${mny(used)}</dd></div>` : ''}
          <div class="tot"><dt>${T('এখন দিতে হবে', 'To pay now')}</dt><dd>${mny(pay)}</dd></div>
        </dl>
        <div class="coupon"><label for="sub-cp">${T('কুপন কোড (থাকলে)', 'Coupon code (if you have one)')}</label>
          <div class="cp-row"><input id="sub-cp" type="text" value="${esc(PS.code)}" placeholder="" autocomplete="off" autocapitalize="characters" data-subcp="in">
            <button class="btn btn-o btn-sm" type="button" data-subcp="go">${T('যোগ করুন', 'Apply')}</button></div>
          <small class="${PS.codeOk ? 'okm' : PS.codeErr ? 'err' : 'hint'}" role="status">${PS.codeOk ? '✓ ' + esc(CH.L(PS.codeOk) || PS.codeOk.code) : PS.codeErr ? T('কুপনটি এই কোর্সে চলবে না।', 'That coupon does not apply to this course.') : T('কুপন না থাকলে ফাঁকা রাখুন।', 'Leave it empty if you have none.')}</small></div>
        ${bal > 0 ? `<label class="wallet-opt"><input type="checkbox" data-subw="1" ${PS.useWallet ? 'checked' : ''}><span>${T('রেফারেল ওয়ালেট ব্যবহার করুন', 'Use my referral wallet')} <b>${mny(bal)}</b>${canUse < bal ? ` <small class="mute">${T('(এই কিস্তিতে সর্বোচ্চ ' + mny(canUse) + ')', '(up to ' + mny(canUse) + ' here)')}</small>` : ''}</span></label>`
          : `<p class="soft">${T('আপনার ওয়ালেটে এখন কোনো ব্যালেন্স নেই। বন্ধুদের রেফার করে বোনাস জমালে পরের কিস্তিতে কাজে লাগবে।', 'Your wallet is empty right now. Refer a friend and the bonus can go towards a future instalment.')} <a href="#s-refer">${T('রেফার করুন', 'Refer a friend')}</a></p>`}
        <p class="soft sub-fix">${T('কিস্তির টাকা নির্ধারিত — এটি বদলানো যায় না। শুধু কুপন ও ওয়ালেটের ব্যালেন্স দিয়ে কমানো যায়।', 'The instalment amount is fixed and cannot be changed. Only a coupon and your wallet balance can bring it down.')}</p>
        <small class="err" data-sube role="alert">${esc(PS.err)}</small>
        <button class="btn btn-p btn-lg btn-block" type="button" data-subpay="${esc(cid)}" ${PS.busy ? 'disabled' : ''}>${PS.busy ? T('নেওয়া হচ্ছে…', 'Redirecting…') : T('পেমেন্ট করুন', 'Pay now')}${CH.ic('arrow')}</button>
      </div>`);
  };
  PX.sec.s.paysub = cid => (isLive() ? payPanel(String(cid || '')) : '');

  /* coupon, wallet tick and the payment itself */
  document.addEventListener('click', async e => {
    const cp = e.target.closest('[data-subcp="go"]');
    if (cp) {
      const box = cp.closest('.sub-pay'), inp = box && box.querySelector('[data-subcp="in"]');
      PS.code = inp ? inp.value.trim().toUpperCase() : '';
      PS.codeOk = null; PS.codeErr = false;
      if (PS.code && window.CHCAT && CHCAT.checkCoupon) { const r = await CHCAT.checkCoupon(PS.code, { cid: PS.cid }); PS.codeOk = r || null; PS.codeErr = !r; }
      PX.refresh(); return;
    }
    const wk = e.target.closest('[data-subw]');
    if (wk) { PS.useWallet = !!wk.checked; PX.refresh(); return; }
    const go = e.target.closest('[data-subpay]');
    if (!go) return;
    const cid = go.getAttribute('data-subpay'), c = (SV.courses.d || []).find(x => x.cid === cid);
    if (!c || !c.sub || PS.busy) return;
    PS.err = ''; PS.busy = true; PX.refresh();
    try {
      const u = A.user || {}, oid = 'SUB-' + String(100000 + Math.floor(Math.random() * 899999));
      const base = Math.max(0, Math.round(c.sub.amount));
      const cpCut = PS.codeOk ? (PS.codeOk.type === 'pct' ? Math.round(base * PS.codeOk.v / 100) : Math.min(PS.codeOk.v, base)) : 0;
      const canUse = Math.max(0, Math.min(Math.round(R.wallet || 0), Math.max(0, base - cpCut - 1)));
      const body = { kind: 'sub', cid, fmt: c.fmt, plan: c.plan, orderId: oid, name: u.name || '', phone: u.phone || '',
        code: PS.codeOk ? PS.codeOk.code : '', wallet: PS.useWallet ? canUse : 0,
        product: myTitle(c) + ' — ' + T('কিস্তি', 'instalment') + ' ' + (c.sub.paid + 1) + '/' + c.sub.total };
      const h = await (window.CHEPS ? CHEPS.headers() : { 'Content-Type': 'application/json' });
      const r = await fetch('/api/eps/init', { method: 'POST', headers: h, body: JSON.stringify(body) });
      const j = await r.json().catch(() => null);
      if (!j || !j.ok) throw new Error((j && j.error) || T('পেমেন্ট শুরু করা গেল না।', 'The payment could not be started.'));
      if (j.free) { PS.busy = false; SV.courses.d = null; svLoad('courses'); SC.loaded = false;
        OK(T('কিস্তিটি নিশ্চিত হয়েছে — কোর্সটি আবার খুলে গেছে।', 'The instalment is confirmed — the course is open again.'), { title: T('পরিশোধ সম্পন্ন', 'Paid') }); PX.refresh(); return; }
      try { localStorage.setItem('chaatro_eps_pending', JSON.stringify({ kind: 'sub', txn: j.txn, cid, oid, at: Date.now() })); } catch (x) {}
      location.href = j.redirectUrl;
    } catch (x) { PS.busy = false; PS.err = x.message || String(x); PX.refresh(); }
  });

  const ov = (k, fn) => { const o = PX.sec.s[k]; PX.sec.s[k] = (...a) => isLive() ? fn(...a) : (o ? o(...a) : ''); };
  ov('home', liveHome);
  ov('courses', coursesView);
  ov('course', courseDetail);
  ov('pay', payView);
  ov('notices', noticesView);
  ov('policies', policiesView);
  ov('profile', profileView);
  ov('explore', exploreView);
  /* attendance: real data. A class counts as "present" when the student opened its Join link; every finished class counts. */
  const attView = () => {
    const title = T('উপস্থিতি', 'Attendance'), none = UI.card(title, UI.empty(T('এখনো কোনো ডেটা নেই।', 'There is no data yet.')));
    if (!SC.loaded && !SC.err && !SC.loading) setTimeout(loadSched, 0);
    if (SC.err) return errCard(title, SC.err, 'schretry');
    if (!SC.loaded) return UI.card(title, `<p class="soft">${T('লোড হচ্ছে…', 'Loading…')}</p>`);
    const done = (SC.rows || []).filter(x => x.status !== 'cancelled' && (x.ended || x.attended));
    if (!done.length) return none;
    const by = {}; done.forEach(x => { (by[x.course_id] = by[x.course_id] || []).push(x); });
    const pct = (p, t) => (t ? Math.round(p * 100 / t) : 0);
    const allP = done.filter(x => x.attended).length;
    const top = `<div class="kpis">${UI.kpi(T('মোট ক্লাস হয়েছে', 'Classes held'), n(done.length))}${UI.kpi(T('উপস্থিত', 'Present'), n(allP))}${UI.kpi(T('অনুপস্থিত', 'Absent'), n(done.length - allP))}${UI.kpi(T('উপস্থিতির হার', 'Attendance'), n(pct(allP, done.length)) + '%')}</div>`;
    return top + Object.keys(by).map(cid => { const rs = by[cid].slice().reverse(), p = rs.filter(x => x.attended).length;
      return UI.card(cname(cid) + ' — ' + n(p) + '/' + n(rs.length) + ' (' + n(pct(p, rs.length)) + '%)', UI.tbl([T('তারিখ', 'Date'), T('সময়', 'Time'), T('অবস্থা', 'Status')], rs.map(x => [fd(x.date), x.start_time ? esc(PX.t24to12(x.start_time) || x.start_time) : '—', x.attended ? UI.chip(T('উপস্থিত', 'Present'), 'ok') : UI.chip(T('অনুপস্থিত', 'Absent'), 'bad')]))); }).join('')
      + `<p class="soft">${T('“ক্লাসে যোগ দিন” বাটনে ক্লিক করলে আপনার উপস্থিতি নিজে থেকেই গণনা হয়।', 'Your attendance is counted automatically when you click “Join class”.')}</p>`;
  };
  ov('attendance', attView);
  if (PX.room) PX.room.use('s', b => api('/api/me', Object.assign({ op: 'room' }, b)));
  ov('messages', () => { if (!PX.room) return soonCard(T('মেসেজ', 'Messages'), T('মেসেজ লোড করা যায়নি।', 'Messages could not be loaded.')); const w = svNeed('courses', T('মেসেজ', 'Messages')); if (w) return w; return PX.room.inbox((SV.courses.d || []).map(c => ({ cid: c.cid, title: myTitle(c) }))); });

  /* ---- blog: a real student's post is saved on the server and waits for the admin's approval ---- */
  const BL = { loaded: false, loading: false, err: '' };
  const blogLoad = async () => {
    if (BL.loading) return; BL.loading = true; BL.err = '';
    const r = await api('/api/me?view=blogs'); BL.loading = false;
    if (r.status === 200 && r.j && r.j.ok) { const all = PX.DB.blogReq, keep = all.filter(x => x.by !== 's'); all.length = 0; (r.j.blogs || []).forEach(x => all.push(Object.assign({ note: '', blocks: [], cover: '' }, x, { by: 's' }))); keep.forEach(x => all.push(x)); BL.loaded = true; }
    else BL.err = r.status === 401 ? 'login' : 'load';
    if (/^#s-blog/.test(location.hash) && PX.refresh) PX.refresh();
  };
  const origBlog = PX.sec.s.blog;
  if (origBlog) PX.sec.s.blog = (...a) => {
    if (!isLive()) return origBlog(...a);
    if (!BL.loaded && !BL.err && !BL.loading) setTimeout(blogLoad, 0);
    if (BL.err) return errCard(T('ব্লগ', 'Blog'), BL.err, 'blretry');
    if (!BL.loaded) return UI.card(T('ব্লগ', 'Blog'), `<p class="soft">${T('লোড হচ্ছে…', 'Loading…')}</p>`);
    return origBlog(...a);
  };
  const blogDone = (r, okMsg, title) => {
    if (r.status === 200 && r.j && r.j.ok) { BL.loaded = false; if (PX.S.blog) PX.S.blog.mode = 'list'; if (okMsg) OK(okMsg, { title }); if (PX.refresh) PX.refresh(); return true; }
    const c = r.j && r.j.code; if (PX.toast) PX.toast(c === 'PUBLISHED' ? T('প্রকাশিত লেখা আর বদলানো যায় না।', 'A published post can no longer be changed.') : c === 'BAD_DATA' ? T('লেখাটি সেভ করা যায়নি — শিরোনাম, টপিক ও লেখা দেখে নিন (ছবি খুব বড় হলে ছোট ছবি দিন)।', 'Could not save — check the title, topic and text (use a smaller picture if it is very large).') : T('করা যায়নি। আবার চেষ্টা করুন।', 'Could not do this. Please try again.'));
    return false;
  };
  const origBlogSave = PX.FORMS.blogsave;
  if (origBlogSave) PX.FORMS.blogsave = function (f, d) {
    if (!(isLive() && PX.S.role === 's')) return origBlogSave.call(this, f, d);
    const er = f.querySelector('#bl-err');
    const blocks = Array.from(f.querySelectorAll('.bl-sec')).map(x => ({ h: x.querySelector('[data-k=h]').value.trim(), sub: x.querySelector('[data-k=sub]').value.trim(), p: x.querySelector('[data-k=p]').value.trim(), img: x.querySelector('.bl-img input[type=hidden]').value })).filter(b => b.h || b.sub || b.p || b.img);
    if (!(d.title || '').trim() || !(d.topic || '').trim()) { er.textContent = T('শিরোনাম ও টপিক লিখুন', 'Enter a title and a topic'); return; }
    if (!blocks.some(b => b.p)) { er.textContent = T('অন্তত একটি সেকশনে লেখা দিন', 'Add text to at least one section'); return; }
    const btn = f.querySelector('button[name=go]'); if (btn) btn.disabled = true;
    api('/api/me', { op: 'blog', data: { id: d.id || '', title: d.title.trim(), topic: d.topic.trim(), cat: d.cat, cover: (f.querySelector('input[name=cover]') || {}).value || '', blocks } }).then(r => { if (btn) btn.disabled = false; blogDone(r, T('আপনার লেখাটি অ্যাডমিনের কাছে পাঠানো হয়েছে। অনুমোদন হলে সাইটের ব্লগে প্রকাশ হবে।', 'Your post has been sent to the admin. Once approved it appears on the site blog.'), T('লেখা জমা হয়েছে', 'Post submitted')); });
  };
  ['blgwd', 'blgrm'].forEach(k => { const o = PX.ACT[k]; if (!o) return; PX.ACT[k] = function (a) {
    if (!(isLive() && PX.S.role === 's')) return o.call(this, a);
    api('/api/me', { op: k === 'blgwd' ? 'blogwd' : 'blogdel', id: a.dataset.id }).then(r => { if (blogDone(r) && PX.toast) PX.toast(k === 'blgwd' ? T('রিকোয়েস্ট প্রত্যাহার হয়েছে', 'Request withdrawn') : T('মুছে ফেলা হয়েছে', 'Deleted')); });
  }; });

  /* save the student's own name + phone */
  document.addEventListener('submit', async e => {
    if (!(isLive() && /^#s-profile/.test(location.hash))) return;
    const f = e.target.closest && e.target.closest('form[data-slprof]'); if (!f) return;
    e.preventDefault();
    const er = f.querySelector('[data-slprofe]'), btn = f.querySelector('button[type=submit]');
    const name = (f.elements.name && f.elements.name.value || '').trim(), phone = (f.elements.phone && f.elements.phone.value || '').trim();
    if (name.length < 2) { if (er) er.textContent = T('নাম দিন।', 'Enter your name.'); return; }
    if (!phone) { if (er) er.textContent = T('মোবাইল নম্বর দিন — এটি বাধ্যতামূলক।', 'Enter your mobile number — it is required.'); return; }
    if (btn) btn.disabled = true;
    const gname = (f.elements.gname && f.elements.gname.value || '').trim(), gphone = (f.elements.gphone && f.elements.gphone.value || '').trim();
    if (gphone && !/^01[3-9]\d{8}$/.test(gphone) && !/^\+\d{6,15}$/.test(gphone)) { if (btn) btn.disabled = false; if (er) er.textContent = T('অভিভাবকের নম্বরটি ঠিক নয় (যেমন 01XXXXXXXXX)।', "The parent's number is not valid (e.g. 01XXXXXXXXX)."); return; }
    const res = A.saveProfile ? await A.saveProfile(name, phone, { guardianName: gname, guardianPhone: gphone }) : { ok: false };
    if (btn) btn.disabled = false;
    if (res.ok && res.guardianSaved === false && (gname || gphone)) { if (er) er.textContent = T('নাম ও ফোন সেভ হয়েছে, কিন্তু অভিভাবকের তথ্য এখনো সেভ করা যাচ্ছে না।', "Name and phone were saved, but the parent's details cannot be saved yet."); return; }
    if (res.ok) { profEdit = false; OK(T('আপনার প্রোফাইল সফলভাবে সেভ হয়েছে।', 'Your profile has been saved successfully.'), { title: T('প্রোফাইল সেভ হয়েছে', 'Profile saved') }); if (PX.refresh) PX.refresh(); }
    else if (er) er.textContent = res.code === 'BAD_GUARDIAN_PHONE' || res.code === 'BAD_GUARDIAN' ? T('অভিভাবকের তথ্য ঠিক নয়।', "The parent's details are not valid.") : res.code === 'BAD_PHONE' ? T('মোবাইল নম্বরটি ঠিক নয় (যেমন 01XXXXXXXXX)।', 'Invalid mobile number (e.g. 01XXXXXXXXX).') : T('সেভ করা যায়নি। আবার চেষ্টা করুন।', 'Could not save. Please try again.');
  });

  document.addEventListener('click', e => {
    if (!isLive()) return;
    const ed = e.target.closest && e.target.closest('[data-slprofed]');
    if (ed) { profEdit = ed.getAttribute('data-slprofed') === '1'; if (PX.refresh) PX.refresh(); return; }
    const jn = e.target.closest && e.target.closest('[data-sl="join"]');
    if (jn) { const row = (SC.rows || []).find(x => x.id === jn.dataset.id); if (row && !row.attended) { row.attended = true; api('/api/me', { op: 'room', act: 'attend', session_id: jn.dataset.id }); } return; }   /* the link opens as usual */
    const dy = e.target.closest && e.target.closest('[data-sl="schday"]');
    if (dy) { SC.day = dy.dataset.d; if (PX.refresh) PX.refresh(); return; }
    if (e.target.closest && e.target.closest('[data-sl="retry"]')) { S.data = null; S.err = ''; load(); }
    else if (e.target.closest && e.target.closest('[data-sl="schretry"]')) { SC.loaded = false; SC.err = ''; loadSched(); }
    else if (e.target.closest && e.target.closest('[data-sl="blretry"]')) { BL.err = ''; blogLoad(); }
    else { const sv = e.target.closest && e.target.closest('[data-sl^="sv-"]'); if (sv) { const k = sv.dataset.sl.slice(3); if (SV[k]) { SV[k].d = null; SV[k].e = ''; svLoad(k); } } }
  });
  /* submit a class review (unlocks the next class) */
  document.addEventListener('submit', async e => {
    if (!(isLive() && /^#s-(schedule|course)/.test(location.hash))) return;
    const f = e.target.closest && e.target.closest('form[data-slrev]'); if (!f) return;
    e.preventDefault();
    const btn = f.querySelector('button[type=submit]');
    const rating = +(f.elements.rating && f.elements.rating.value) || 0;
    const text = (f.elements.text && f.elements.text.value || '').trim();
    if (!(rating >= 1 && rating <= 5)) { if (PX.toast) PX.toast(T('রেটিং দিন।', 'Pick a rating.')); return; }
    if (btn) btn.disabled = true;
    const r = await api('/api/me', { op: 'review', session_id: f.dataset.id, rating, text });
    if (btn) btn.disabled = false;
    if (r.status === 200 && r.j && r.j.ok) { OK(T('আপনার রিভিউ সফলভাবে জমা হয়েছে — পরের ক্লাস খুলে গেছে।', 'Your review has been received — the next class is unlocked.'), { title: T('রিভিউ জমা হয়েছে', 'Review submitted') }); SC.loaded = false; loadSched(); }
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
      if (r.status === 200 && r.j && r.j.ok) { OK(T('আপনার টিকিট সফলভাবে গ্রহণ করা হয়েছে। সাপোর্ট টিম শিগগিরই উত্তর দেবে।', 'Your ticket has been successfully received. Support will reply soon.'), { title: T('টিকিট জমা হয়েছে', 'Ticket submitted') }); S.data = null; load(); }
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
  window.addEventListener('chauth', () => { S.data = null; S.err = ''; R.code = null; R.wallet = null; SC.loaded = false; SC.loading = false; SC.rows = []; SC.err = ''; Object.keys(SV).forEach(k => { SV[k].d = null; SV[k].e = ''; SV[k].l = false; }); });
})();
